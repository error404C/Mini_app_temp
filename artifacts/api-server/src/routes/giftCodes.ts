import { Router } from "express";
import { db } from "@workspace/db";
import { giftCodesTable, giftCodeRedemptionsTable, usersTable, adViewsTable } from "@workspace/db";
import { eq, and, sql } from "drizzle-orm";

const router = Router();

// ── Validate a gift code (before watching ad) ─────────────────────────────────
router.post("/gift-codes/validate", async (req, res) => {
  const { telegramId, code } = req.body as { telegramId: string; code: string };
  if (!telegramId || !code) return res.status(400).json({ error: "telegramId and code are required" });

  const user = await db.query.usersTable.findFirst({ where: eq(usersTable.telegramId, telegramId) });
  if (!user) return res.status(404).json({ error: "User not found" });

  const giftCode = await db.query.giftCodesTable.findFirst({
    where: eq(giftCodesTable.code, code.trim().toUpperCase()),
  });

  if (!giftCode || !giftCode.isActive) {
    return res.status(404).json({ error: "Invalid or expired gift code" });
  }

  if (giftCode.usesCount >= giftCode.maxUses) {
    return res.status(400).json({ error: "This gift code has been fully redeemed" });
  }

  // Check if user already redeemed this code
  const alreadyRedeemed = await db.query.giftCodeRedemptionsTable.findFirst({
    where: and(
      eq(giftCodeRedemptionsTable.codeId, giftCode.id),
      eq(giftCodeRedemptionsTable.userId, user.id)
    ),
  });
  if (alreadyRedeemed) {
    return res.status(400).json({ error: "You have already redeemed this code" });
  }

  return res.json({
    ok: true,
    amount: parseFloat(giftCode.amount as string),
    code: giftCode.code,
  });
});

// ── Redeem a gift code (after watching ad) ────────────────────────────────────
router.post("/gift-codes/redeem", async (req, res) => {
  const { telegramId, code } = req.body as { telegramId: string; code: string };
  if (!telegramId || !code) return res.status(400).json({ error: "telegramId and code are required" });

  const user = await db.query.usersTable.findFirst({ where: eq(usersTable.telegramId, telegramId) });
  if (!user) return res.status(404).json({ error: "User not found" });

  const giftCode = await db.query.giftCodesTable.findFirst({
    where: eq(giftCodesTable.code, code.trim().toUpperCase()),
  });

  if (!giftCode || !giftCode.isActive) {
    return res.status(404).json({ error: "Invalid or expired gift code" });
  }

  if (giftCode.usesCount >= giftCode.maxUses) {
    return res.status(400).json({ error: "This gift code has been fully redeemed" });
  }

  const alreadyRedeemed = await db.query.giftCodeRedemptionsTable.findFirst({
    where: and(
      eq(giftCodeRedemptionsTable.codeId, giftCode.id),
      eq(giftCodeRedemptionsTable.userId, user.id)
    ),
  });
  if (alreadyRedeemed) {
    return res.status(400).json({ error: "You have already redeemed this code" });
  }

  const earned = parseFloat(giftCode.amount as string);

  // Record redemption
  await db.insert(giftCodeRedemptionsTable).values({
    codeId: giftCode.id,
    userId: user.id,
  });

  // Increment uses count
  await db.update(giftCodesTable)
    .set({ usesCount: sql`${giftCodesTable.usesCount} + 1` })
    .where(eq(giftCodesTable.id, giftCode.id));

  // Credit user
  await db.update(usersTable)
    .set({
      balance: sql`${usersTable.balance} + ${earned}`,
      totalEarned: sql`${usersTable.totalEarned} + ${earned}`,
    })
    .where(eq(usersTable.id, user.id));

  return res.json({ ok: true, earned });
});

export default router;

import { Router } from "express";
import { db } from "@workspace/db";
import { usersTable, referralsTable } from "@workspace/db";
import { desc, eq, sql } from "drizzle-orm";

const router = Router();

const TEST_IDS = ["test123"];

router.get("/leaderboard", async (req, res) => {
  const limit = Math.min(parseInt((req.query.limit as string) || "50", 10), 50);

  const topUsers = await db
    .select({
      telegramId: usersTable.telegramId,
      username: usersTable.username,
      firstName: usersTable.firstName,
      totalReferrals: sql<number>`cast(count(${referralsTable.id}) as int)`,
    })
    .from(usersTable)
    .leftJoin(referralsTable, eq(referralsTable.referrerId, usersTable.id))
    .where(eq(usersTable.isBanned, false))
    .groupBy(usersTable.id, usersTable.telegramId, usersTable.username, usersTable.firstName)
    .orderBy(desc(sql`count(${referralsTable.id})`))
    .limit(limit);

  const filtered = topUsers.filter((u) => !TEST_IDS.includes(u.telegramId));

  return res.json(
    filtered.map((u, idx) => ({
      rank: idx + 1,
      telegramId: u.telegramId,
      username: u.username,
      firstName: u.firstName,
      totalReferrals: Number(u.totalReferrals),
    }))
  );
});

export default router;

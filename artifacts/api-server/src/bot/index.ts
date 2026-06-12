import { Telegraf, Markup } from "telegraf";
import { db } from "@workspace/db";
import { settingsTable, usersTable, withdrawalsTable, requiredChannelsTable, referralsTable } from "@workspace/db";
import { eq, desc, sql, sum, and } from "drizzle-orm";
import { logger } from "../lib/logger";
import { createReadStream, existsSync } from "fs";
import { resolve, dirname } from "path";
import { fileURLToPath } from "url";

const __dirname = dirname(fileURLToPath(import.meta.url));

// In production the bundle is at <cwd>/artifacts/api-server/dist/index.mjs
// __dirname = <cwd>/artifacts/api-server/dist  →  ../start-photo.jpg = <cwd>/artifacts/api-server/start-photo.jpg
// Also check cwd-relative path as fallback
function resolveStartPhoto(): string {
  const candidates = [
    resolve(__dirname, "../start-photo.jpg"),                              // prod + dev
    resolve(process.cwd(), "artifacts/api-server/start-photo.jpg"),        // prod CWD fallback
    resolve(__dirname, "../../start-photo.jpg"),                           // legacy
  ];
  return candidates.find(p => existsSync(p)) ?? candidates[0];
}

const START_PHOTO_PATH = resolveStartPhoto();

const BOT_TOKEN = process.env.BOT_TOKEN!;
const ADMIN_ID = process.env.ADMIN_TELEGRAM_ID!;

function buildAppUrl(): string {
  const domains = process.env.REPLIT_DOMAINS ?? "";
  const first = domains.split(",")[0]?.trim();
  return first ? `https://${first}` : "https://your-app.replit.app";
}
const APP_URL = buildAppUrl();

export const bot = new Telegraf(BOT_TOKEN);

// Global safety net — prevent any unhandled rejection/exception from killing the process
process.on("uncaughtException", (err) => {
  logger.error({ err }, "uncaughtException — process kept alive");
});
process.on("unhandledRejection", (reason) => {
  logger.error({ reason }, "unhandledRejection — process kept alive");
});

async function getSetting(key: string, fallback: string): Promise<string> {
  try {
    const row = await db.query.settingsTable.findFirst({ where: eq(settingsTable.key, key) });
    return row?.value ?? fallback;
  } catch {
    return fallback;
  }
}

function envExtraAdminIds(): string[] {
  return (process.env.EXTRA_ADMIN_IDS || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
}

export async function isAdminUser(telegramId: string | number | undefined | null): Promise<boolean> {
  const sid = String(telegramId ?? "").trim();
  if (!sid) return false;
  if (sid === ADMIN_ID) return true;
  if (envExtraAdminIds().includes(sid)) return true;
  try {
    const extraRow = await db.query.settingsTable.findFirst({ where: eq(settingsTable.key, "extra_admin_ids") });
    const extraIds = extraRow?.value?.split(",").map((s) => s.trim()).filter(Boolean) || [];
    return extraIds.includes(sid);
  } catch {
    return false;
  }
}

// ── /start handler ────────────────────────────────────────────────────────────
bot.start(async (ctx) => {
  const payload = ctx.startPayload;
  const tgUser = ctx.from;
  const telegramId = String(tgUser.id);

  // Check if airdrop has ended
  const airdropEnded = await getSetting("airdrop_ended", "false");
  if (airdropEnded === "true") {
    const airdropChannel = await getSetting("airdrop_channel", "");
    const buttons: any[][] = [];
    if (airdropChannel) {
      buttons.push([Markup.button.url("📢 Join Channel for Updates", airdropChannel)]);
    }
    await ctx.reply(
      `🔔 *TONStream Rewards Airdrop Has Ended*\n\n` +
      `Thank you for being part of our community!\n\n` +
      `The current airdrop campaign has concluded. Join our official channel to stay updated on upcoming campaigns, new airdrops, and announcements.\n\n` +
      `See you in the next one! 💎`,
      {
        parse_mode: "Markdown",
        ...(buttons.length ? Markup.inlineKeyboard(buttons) : {}),
      }
    );
    return;
  }

  // Store referral payload in callback data for later
  const refPayload = payload?.startsWith("ref_") ? payload : "";

  // Send start photo — attach error listener to prevent unhandled stream crash
  try {
    if (existsSync(START_PHOTO_PATH)) {
      const stream = createReadStream(START_PHOTO_PATH);
      stream.on("error", (err) => logger.warn({ err }, "Start photo stream error (ignored)"));
      await ctx.replyWithPhoto({ source: stream });
    } else {
      logger.warn({ path: START_PHOTO_PATH }, "Start photo not found — skipping");
    }
  } catch (e) {
    logger.warn({ err: e }, "Failed to send start photo — continuing");
  }

  // Send community join message — read channels from DB
  const channels = await db.select().from(requiredChannelsTable);
  const channelLines = channels.length > 0
    ? channels.map((c, i) => `◆ [${c.title}](${c.url})`).join("\n")
    : "◆ Join our community to get started";

  await ctx.reply(
    `📢 *Join official community*\n\n${channelLines}`,
    {
      parse_mode: "Markdown",
      link_preview_options: { is_disabled: true },
      ...Markup.inlineKeyboard([
        [Markup.button.callback("💎 Continue", `continue_${telegramId}_${refPayload}`)],
      ]),
    }
  );
});

// ── Continue button handler ───────────────────────────────────────────────────
bot.action(/^continue_(\d+)_?(.*)$/, async (ctx): Promise<void> => {
  await ctx.answerCbQuery();
  const telegramId = ctx.match[1];
  const refPayload = ctx.match[2] || "";

  // Read channels from DB — enforce those with checkMembership enabled
  const dbChannels = await db.select().from(requiredChannelsTable);
  const checkChannels = dbChannels.filter((c) => c.checkMembership);

  if (checkChannels.length > 0) {
    let allJoined = true;
    for (const ch of checkChannels) {
      try {
        const member = await bot.telegram.getChatMember(ch.channelId, parseInt(telegramId));
        const status = member.status;
        if (status === "left" || status === "kicked" || status === "banned") {
          allJoined = false;
          break;
        }
      } catch {
        // If we can't check (bot not in channel etc), skip this channel
      }
    }

    if (!allJoined) {
      const channelLines = dbChannels.length > 0
        ? dbChannels.map((c) => `◆ [${c.title}](${c.url})`).join("\n")
        : "◆ Join our community to get started";
      try {
        await ctx.editMessageText(
          `📢 *Join official community*\n\n${channelLines}\n\n` +
          `⚠️ Please join all channels above first, then tap Continue again.`,
          {
            parse_mode: "Markdown",
            link_preview_options: { is_disabled: true },
            ...Markup.inlineKeyboard([
              [Markup.button.callback("💎 Continue", `continue_${telegramId}_${refPayload}`)],
            ]),
          }
        );
      } catch {}
      return;
    }
  }

  // Process referral
  if (refPayload?.startsWith("ref_")) {
    const referralCode = refPayload.slice(4);
    if (referralCode && referralCode !== telegramId) {
      try {
        const referrer = await db.query.usersTable.findFirst({ where: eq(usersTable.telegramId, referralCode) });
        if (referrer) {
          // Upsert the referred user into the DB so we have their internal id
          let referred = await db.query.usersTable.findFirst({ where: eq(usersTable.telegramId, telegramId) });
          if (!referred) {
            const [created] = await db
              .insert(usersTable)
              .values({ telegramId, username: tgUser.username || null, firstName: tgUser.first_name || null })
              .returning();
            referred = created;
          }

          // Insert referral row — skip if it already exists (duplicate guard)
          const existing = await db.query.referralsTable.findFirst({
            where: and(
              eq(referralsTable.referrerId, referrer.id),
              eq(referralsTable.referredId, referred.id)
            ),
          });
          if (!existing) {
            await db.insert(referralsTable).values({ referrerId: referrer.id, referredId: referred.id });
          }

          const referralReward = await getSetting("referral_reward", "0.005");
          await bot.telegram.sendMessage(
            referralCode,
            `🎉 Someone joined using your referral link!\n\nYou'll earn *ꘜ${parseFloat(referralReward).toFixed(4)}* once they watch their first ad. Keep sharing to earn more! 💎`,
            { parse_mode: "Markdown" }
          );
        }
      } catch (e) {
        logger.warn({ err: e }, "Referral processing failed");
      }
    }
  }

  // Edit message to welcome screen
  try {
    await ctx.editMessageText(
      `Hi! Welcome to TonStream Reward 🐣\n\n` +
      `It's simple: watch ads and earn Daily\n` +
      `Complete tasks and invite friends to boost your earnings even more.\n\n` +
      `Tap «💎 Open» to begin.`,
      {
        parse_mode: "Markdown",
        ...Markup.inlineKeyboard([
          [Markup.button.webApp("💎 Open", APP_URL)],
        ]),
      }
    );
  } catch {
    // If edit fails (e.g. photo message), send a new message
    await ctx.reply(
      `Hi! Welcome to TonStream Reward 🐣\n\n` +
      `It's simple: watch ads and earn Daily\n` +
      `Complete tasks and invite friends to boost your earnings even more.\n\n` +
      `Tap «💎 Open» to begin.`,
      {
        parse_mode: "Markdown",
        ...Markup.inlineKeyboard([
          [Markup.button.webApp("💎 Open", APP_URL)],
        ]),
      }
    );
  }
});

// ── Stats ─────────────────────────────────────────────────────────────────────
bot.action(/^stats_(.+)$/, async (ctx): Promise<void> => {
  await ctx.answerCbQuery();
  const telegramId = ctx.match[1];
  const user = await db.query.usersTable.findFirst({ where: eq(usersTable.telegramId, telegramId) });
  if (!user) {
    await ctx.reply("No account found. Open the app first to get started.");
    return;
  }
  await ctx.reply(
    `📊 *Your TONStream Stats*\n\n` +
    `💎 Balance: *ꘜ${parseFloat(user.balance as string).toFixed(4)}*\n` +
    `🏆 Total Earned: *ꘜ${parseFloat(user.totalEarned as string).toFixed(4)}*\n` +
    `📺 Ads Watched: *${user.adsWatched}*\n\n` +
    `Keep watching to climb the leaderboard! 🚀`,
    { parse_mode: "Markdown" }
  );
});

// ── Admin command ─────────────────────────────────────────────────────────────
bot.command("admin", async (ctx): Promise<void> => {
  const telegramId = String(ctx.from.id);
  if (!(await isAdminUser(telegramId))) {
    await ctx.reply("⛔ You are not authorized to use this command.");
    return;
  }

  const [usersCount] = await db.select({ count: sql<number>`count(*)` }).from(usersTable);
  const [earnings] = await db.select({ total: sum(usersTable.totalEarned) }).from(usersTable);
  const [pending] = await db
    .select({ count: sql<number>`count(*)`, total: sum(withdrawalsTable.amount) })
    .from(withdrawalsTable)
    .where(eq(withdrawalsTable.status, "pending"));

  const earnPerAd = await getSetting("earn_per_ad", "0.003");
  const referralReward = await getSetting("referral_reward", "0.005");
  const minWithdrawal = await getSetting("min_withdrawal", "0.05");
  const dailyLimit = await getSetting("daily_watch_limit", "20");
  const airdropEnded = await getSetting("airdrop_ended", "false");

  await ctx.reply(
    `🌊 *TONStream Rewards — Admin Panel*\n\n` +
    `👥 Total Users: *${usersCount.count}*\n` +
    `💎 Total Earned: *ꘜ${parseFloat((earnings.total as string) || "0").toFixed(4)}*\n` +
    `⏳ Pending Payouts: *${pending.count}* (ꘜ${parseFloat((pending.total as string) || "0").toFixed(4)})\n\n` +
    `⚙️ *Settings:*\n` +
    `• Earn per ad: *ꘜ${parseFloat(earnPerAd).toFixed(4)}*\n` +
    `• Referral reward: *ꘜ${parseFloat(referralReward).toFixed(4)}*\n` +
    `• Min withdrawal: *ꘜ${parseFloat(minWithdrawal).toFixed(2)}*\n` +
    `• Daily ad limit: *${dailyLimit}*\n` +
    `• Airdrop status: *${airdropEnded === "true" ? "🔴 Ended" : "🟢 Active"}*`,
    {
      parse_mode: "Markdown",
      ...Markup.inlineKeyboard([
        [Markup.button.webApp("🛠 Open Admin Panel", `${APP_URL}?admin=1`)],
        [Markup.button.callback("📋 Pending Payouts", "admin_pending")],
      ]),
    }
  );
});

bot.action("admin_pending", async (ctx): Promise<void> => {
  await ctx.answerCbQuery();
  const telegramId = String(ctx.from?.id);
  if (!(await isAdminUser(telegramId))) return;

  const pending = await db
    .select({
      id: withdrawalsTable.id,
      amount: withdrawalsTable.amount,
      method: withdrawalsTable.method,
      destination: withdrawalsTable.destination,
      telegramId: usersTable.telegramId,
      username: usersTable.username,
    })
    .from(withdrawalsTable)
    .innerJoin(usersTable, eq(withdrawalsTable.userId, usersTable.id))
    .where(eq(withdrawalsTable.status, "pending"))
    .orderBy(desc(withdrawalsTable.createdAt))
    .limit(10);

  if (pending.length === 0) {
    await ctx.reply("✅ No pending payouts right now.");
    return;
  }

  const lines = pending.map(
    (w, i) =>
      `${i + 1}. *@${w.username || w.telegramId}* — ꘜ${parseFloat(w.amount as string).toFixed(4)} via ${w.method}\n   → \`${w.destination}\``
  );

  await ctx.reply(`⏳ *Pending Payouts*\n\n${lines.join("\n\n")}`, { parse_mode: "Markdown" });
});

bot.action(/^approve_(\d+)$/, async (ctx): Promise<void> => {
  await ctx.answerCbQuery("Processing...");
  const telegramId = String(ctx.from?.id);
  if (!(await isAdminUser(telegramId))) return;

  const withdrawalId = parseInt(ctx.match[1]);
  const withdrawal = await db.query.withdrawalsTable.findFirst({ where: eq(withdrawalsTable.id, withdrawalId) });
  if (!withdrawal || withdrawal.status !== "pending") {
    await ctx.editMessageText("Already processed.");
    return;
  }

  await db.update(withdrawalsTable).set({ status: "completed" }).where(eq(withdrawalsTable.id, withdrawalId));

  const user = await db.query.usersTable.findFirst({ where: eq(usersTable.id, withdrawal.userId) });
  if (user) {
    await sendWithdrawalApprovedNotification(user.telegramId, parseFloat(withdrawal.amount as string), withdrawal.method, withdrawal.destination);
    await sendPaymentChannelNotification(user.telegramId, user.username, parseFloat(withdrawal.amount as string), withdrawal.method);
  }

  await ctx.editMessageText(`✅ Payout #${withdrawalId} approved and user notified.`);
});

bot.action(/^reject_(\d+)$/, async (ctx): Promise<void> => {
  await ctx.answerCbQuery("Processing...");
  const telegramId = String(ctx.from?.id);
  if (!(await isAdminUser(telegramId))) return;

  const withdrawalId = parseInt(ctx.match[1]);
  const withdrawal = await db.query.withdrawalsTable.findFirst({ where: eq(withdrawalsTable.id, withdrawalId) });
  if (!withdrawal || withdrawal.status !== "pending") {
    await ctx.editMessageText("Already processed.");
    return;
  }

  const amount = parseFloat(withdrawal.amount as string);
  await db.update(withdrawalsTable).set({ status: "rejected" }).where(eq(withdrawalsTable.id, withdrawalId));
  await db.update(usersTable).set({ balance: sql`${usersTable.balance} + ${amount}` }).where(eq(usersTable.id, withdrawal.userId));

  const user = await db.query.usersTable.findFirst({ where: eq(usersTable.id, withdrawal.userId) });
  if (user) await sendWithdrawalRejectedNotification(user.telegramId, amount);

  await ctx.editMessageText(`❌ Payout #${withdrawalId} rejected and funds returned to user.`);
});

// ── Notifications ─────────────────────────────────────────────────────────────
export async function sendWithdrawalRequestedNotification(telegramId: string, amount: number, method: string) {
  try {
    await bot.telegram.sendMessage(
      telegramId,
      `✅ *Withdrawal Request Received!*\n\n` +
      `Amount: *ꘜ${amount.toFixed(4)}*\n` +
      `Method: *${method}*\n\n` +
      `⚡ Your payment is being processed. You will receive a confirmation shortly!\n\n` +
      `Thank you for using TONStream Rewards 💎`,
      { parse_mode: "Markdown" }
    );
  } catch (e) {
    logger.error({ err: e, telegramId }, "Failed to send withdrawal notification");
  }
}

export async function sendPaymentChannelNotification(telegramId: string, username: string | null, amount: number, method: string) {
  try {
    const paymentChannelId = await getSetting("payment_channel_id", "");
    if (!paymentChannelId) return;
    await bot.telegram.sendMessage(
      paymentChannelId,
      `💸 *New Payment Sent!*\n\n` +
      `User: *${username ? `@${username}` : `#${telegramId}`}*\n` +
      `Amount: *ꘜ${amount.toFixed(4)}*\n` +
      `Method: *${method}*\n\n` +
      `#payment #withdrawal`,
      { parse_mode: "Markdown" }
    );
  } catch (e) {
    logger.warn({ err: e }, "Failed to send payment channel notification");
  }
}

export async function scheduleAutoPayNotification(
  telegramId: string,
  amount: number,
  method: string,
  destination: string,
  withdrawalId: number
) {
  setTimeout(async () => {
    try {
      const withdrawal = await db.query.withdrawalsTable.findFirst({
        where: eq(withdrawalsTable.id, withdrawalId),
      });
      if (withdrawal?.status !== "pending") return;
      await db.update(withdrawalsTable).set({ status: "completed" }).where(eq(withdrawalsTable.id, withdrawalId));
      const user = await db.query.usersTable.findFirst({ where: eq(usersTable.telegramId, telegramId) });
      await bot.telegram.sendMessage(
        telegramId,
        `💸 *TON Sent!*\n\n` +
        `Amount: *ꘜ${amount.toFixed(4)}*\n` +
        `Method: *${method}*\n` +
        `To: \`${destination}\`\n\n` +
        `Your withdrawal is complete. Keep earning with TONStream Rewards! 🌊`,
        { parse_mode: "Markdown" }
      );
      if (user) {
        await sendPaymentChannelNotification(telegramId, user.username, amount, method);
      }
    } catch (e) {
      logger.error({ err: e, telegramId }, "Failed to send auto-pay notification");
    }
  }, 2 * 60 * 1000);
}

export async function sendWithdrawalApprovedNotification(telegramId: string, amount: number, method: string, destination: string) {
  try {
    await bot.telegram.sendMessage(
      telegramId,
      `💸 *TON Sent!*\n\n` +
      `Amount: *ꘜ${amount.toFixed(4)}*\n` +
      `Method: *${method}*\n` +
      `To: \`${destination}\`\n\n` +
      `Your withdrawal is complete. Keep earning with TONStream Rewards! 🌊`,
      { parse_mode: "Markdown" }
    );
  } catch (e) {
    logger.error({ err: e, telegramId }, "Failed to send approval notification");
  }
}

export async function sendWithdrawalRejectedNotification(telegramId: string, amount: number) {
  try {
    await bot.telegram.sendMessage(
      telegramId,
      `❌ *Withdrawal Rejected*\n\n` +
      `Amount: *ꘜ${amount.toFixed(4)}* has been returned to your balance.\n\n` +
      `If you believe this is a mistake, please contact support through the app.`,
      { parse_mode: "Markdown" }
    );
  } catch (e) {
    logger.error({ err: e, telegramId }, "Failed to send rejection notification");
  }
}

export async function sendAdminWithdrawalAlert(
  telegramId: string,
  username: string | null,
  amount: number,
  method: string,
  destination: string,
  withdrawalId: number
) {
  const adminIds = [ADMIN_ID];
  try {
    const extraRow = await db.query.settingsTable.findFirst({ where: eq(settingsTable.key, "extra_admin_ids") });
    const extraIds = extraRow?.value?.split(",").map((s) => s.trim()).filter(Boolean) || [];
    adminIds.push(...extraIds);
  } catch {}

  for (const adminId of [...new Set(adminIds)]) {
    try {
      await bot.telegram.sendMessage(
        adminId,
        `🔔 *New Withdrawal Request*\n\n` +
        `User: *@${username || telegramId}* (${telegramId})\n` +
        `Amount: *ꘜ${amount.toFixed(4)}*\n` +
        `Method: *${method}*\n` +
        `Destination: \`${destination}\`\n` +
        `ID: #${withdrawalId}\n\n` +
        `⚡ Payment will be sent automatically in 2 minutes unless you act.`,
        {
          parse_mode: "Markdown",
          ...Markup.inlineKeyboard([
            [
              Markup.button.callback(`✅ Approve #${withdrawalId}`, `approve_${withdrawalId}`),
              Markup.button.callback(`❌ Reject #${withdrawalId}`, `reject_${withdrawalId}`),
            ],
          ]),
        }
      );
    } catch (e) {
      logger.error({ err: e, adminId }, "Failed to send admin alert");
    }
  }
}

// ── Broadcast ─────────────────────────────────────────────────────────────────
const BROADCAST_CHUNK_SIZE = 25;
const BROADCAST_CHUNK_DELAY_MS = 1000;

export interface BroadcastJob {
  id: string;
  total: number;
  sent: number;
  failed: number;
  status: "running" | "done";
  startedAt: number;
}

const broadcastJobs = new Map<string, BroadcastJob>();

export function getBroadcastJob(id: string): BroadcastJob | undefined {
  return broadcastJobs.get(id);
}

export async function broadcastMessage(
  message: string,
  jobId: string
): Promise<{ sent: number; failed: number }> {
  const users = await db.select({ telegramId: usersTable.telegramId }).from(usersTable);

  const job: BroadcastJob = {
    id: jobId,
    total: users.length,
    sent: 0,
    failed: 0,
    status: "running",
    startedAt: Date.now(),
  };
  broadcastJobs.set(jobId, job);

  setTimeout(() => broadcastJobs.delete(jobId), 60 * 60 * 1000);

  for (let i = 0; i < users.length; i += BROADCAST_CHUNK_SIZE) {
    const chunk = users.slice(i, i + BROADCAST_CHUNK_SIZE);

    await Promise.all(
      chunk.map(async (user) => {
        try {
          await bot.telegram.sendMessage(user.telegramId, message, { parse_mode: "Markdown" });
          job.sent++;
        } catch (e: unknown) {
          job.failed++;
          const code = (e as any)?.response?.error_code;
          if (code !== 403 && code !== 400) {
            logger.warn({ telegramId: user.telegramId, code }, "Broadcast send failed");
          }
        }
      })
    );

    if (i + BROADCAST_CHUNK_SIZE < users.length) {
      await new Promise((r) => setTimeout(r, BROADCAST_CHUNK_DELAY_MS));
    }
  }

  job.status = "done";
  return { sent: job.sent, failed: job.failed };
}

export function startBot() {
  async function launch(attempt = 1) {
    try {
      await bot.launch({ dropPendingUpdates: true });
    } catch (err: any) {
      const code = err?.response?.error_code ?? err?.code;
      const is409 = code === 409 || String(err?.message).includes("409");

      if (is409) {
        // Another instance is polling — wait and retry; the other instance will stop
        const wait = Math.min(30_000, attempt * 5_000);
        logger.warn({ attempt, wait }, "Bot 409 conflict — waiting before retry");
        await new Promise((r) => setTimeout(r, wait));
        launch(attempt + 1);
      } else {
        logger.error({ err }, "Bot launch error");
        // Retry non-409 errors after a delay too
        const wait = Math.min(60_000, attempt * 10_000);
        setTimeout(() => launch(attempt + 1), wait);
      }
    }
  }

  launch();
  logger.info("Telegram bot started (long polling)");
  process.once("SIGINT", () => bot.stop("SIGINT"));
  process.once("SIGTERM", () => bot.stop("SIGTERM"));
}

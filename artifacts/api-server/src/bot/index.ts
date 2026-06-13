import { Telegraf, Markup } from "telegraf";
import { db } from "@workspace/db";
import { settingsTable, usersTable, withdrawalsTable, requiredChannelsTable, referralsTable } from "@workspace/db";
import { eq, desc, sql, sum, and } from "drizzle-orm";
import { logger } from "../lib/logger";
import { createReadStream, existsSync } from "fs";
import { resolve, dirname } from "path";
import { fileURLToPath } from "url";

const __dirname = dirname(fileURLToPath(import.meta.url));

function resolveStartPhoto(): string {
  const candidates = [
    resolve(__dirname, "../start-photo.jpg"),
    resolve(process.cwd(), "artifacts/api-server/start-photo.jpg"),
    resolve(__dirname, "../../start-photo.jpg"),
  ];
  return candidates.find(p => existsSync(p)) ?? candidates[0];
}

const START_PHOTO_PATH = resolveStartPhoto();

const BOT_TOKEN = process.env.BOT_TOKEN!;
const ADMIN_ID = process.env.ADMIN_TELEGRAM_ID!;

// Withdrawal admin is the ONLY one who gets withdrawal alerts & approves/declines
const WITHDRAWAL_ADMIN = "6286335815";
// Other admin gets notified when 10+ new requests arrive
const OTHER_ADMIN = "7578254597";

// In-memory counter: new withdrawal requests since last action by withdrawal admin
let withdrawalRequestCount = 0;

function buildAppUrl(): string {
  const domains = process.env.REPLIT_DOMAINS ?? "";
  const first = domains.split(",")[0]?.trim();
  return first ? `https://${first}` : "https://your-app.replit.app";
}
const APP_URL = buildAppUrl();

export const bot = new Telegraf(BOT_TOKEN);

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

  const airdropEnded = await getSetting("airdrop_ended", "false");
  if (airdropEnded === "true") {
    const airdropChannel = await getSetting("airdrop_channel", "");
    const buttons: any[][] = [];
    if (airdropChannel) {
      buttons.push([Markup.button.url("📢 Join Channel for Updates", airdropChannel)]);
    }
    await ctx.reply(
      `🔔 <b>Ton Famer Airdrop Has Ended</b>\n\n` +
      `Thank you for being part of our community!\n\n` +
      `The current airdrop campaign has concluded. Join our official channel to stay updated on upcoming campaigns, new airdrops, and announcements.\n\n` +
      `See you in the next one! 💎`,
      {
        parse_mode: "HTML",
        ...(buttons.length ? Markup.inlineKeyboard(buttons) : {}),
      }
    );
    return;
  }

  const refPayload = payload?.startsWith("ref_") ? payload : "";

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

  const channels = await db.select().from(requiredChannelsTable);
  const channelLines = channels.length > 0
    ? channels.map((c) => `◆ <a href="${c.url}">${c.title}</a>`).join("\n")
    : "◆ Join our community to get started";

  await ctx.reply(
    `📢 <b>Join official community</b>\n\n${channelLines}`,
    {
      parse_mode: "HTML",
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
  const tgUser = ctx.from;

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
        // If we can't check, skip
      }
    }

    if (!allJoined) {
      const channelLines = dbChannels.length > 0
        ? dbChannels.map((c) => `◆ <a href="${c.url}">${c.title}</a>`).join("\n")
        : "◆ Join our community to get started";
      try {
        await ctx.editMessageText(
          `📢 <b>Join official community</b>\n\n${channelLines}\n\n` +
          `⚠️ Please join all channels above first, then tap Continue again.`,
          {
            parse_mode: "HTML",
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

  if (refPayload?.startsWith("ref_")) {
    const referralCode = refPayload.slice(4);
    if (referralCode && referralCode !== telegramId) {
      try {
        const referrer = await db.query.usersTable.findFirst({ where: eq(usersTable.telegramId, referralCode) });
        if (referrer) {
          let referred = await db.query.usersTable.findFirst({ where: eq(usersTable.telegramId, telegramId) });
          if (!referred) {
            const [created] = await db
              .insert(usersTable)
              .values({ telegramId, username: tgUser?.username || null, firstName: tgUser?.first_name || null })
              .returning();
            referred = created;
          }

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
            `🎉 Someone joined using your referral link!\n\nYou'll earn <b>ꘜ${parseFloat(referralReward).toFixed(4)}</b> once they watch their first ad. Keep sharing to earn more! 💎`,
            { parse_mode: "HTML" }
          );
        }
      } catch (e) {
        logger.warn({ err: e }, "Referral processing failed");
      }
    }
  }

  try {
    await ctx.editMessageText(
      `Hi! Welcome to <b>Ton Famer</b> 🌾\n\n` +
      `It's simple: watch ads and earn daily.\n` +
      `Complete tasks and invite friends to boost your earnings even more.\n\n` +
      `Tap «💎 Open» to begin.`,
      {
        parse_mode: "HTML",
        ...Markup.inlineKeyboard([
          [Markup.button.webApp("💎 Open", APP_URL)],
        ]),
      }
    );
  } catch {
    await ctx.reply(
      `Hi! Welcome to <b>Ton Famer</b> 🌾\n\n` +
      `It's simple: watch ads and earn daily.\n` +
      `Complete tasks and invite friends to boost your earnings even more.\n\n` +
      `Tap «💎 Open» to begin.`,
      {
        parse_mode: "HTML",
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

  const [refCount] = await db
    .select({ count: sql<number>`cast(count(*) as int)` })
    .from(referralsTable)
    .where(eq(referralsTable.referrerId, user.id));

  await ctx.reply(
    `📊 <b>Your Ton Famer Stats</b>\n\n` +
    `💰 Balance: <b>ꘜ${parseFloat(user.balance as string).toFixed(4)}</b>\n` +
    `🏆 Total Earned: <b>ꘜ${parseFloat(user.totalEarned as string).toFixed(4)}</b>\n` +
    `📺 Ads Watched: <b>${user.adsWatched}</b>\n` +
    `👥 Referrals: <b>${Number(refCount.count)}</b>\n\n` +
    `Keep inviting to climb the leaderboard! 🚀`,
    { parse_mode: "HTML" }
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
    `🌾 <b>Ton Famer — Admin Panel</b>\n\n` +
    `👥 Total Users: <b>${usersCount.count}</b>\n` +
    `💰 Total Earned: <b>ꘜ${parseFloat((earnings.total as string) || "0").toFixed(4)}</b>\n` +
    `⏳ Pending Payouts: <b>${pending.count}</b> (ꘜ${parseFloat((pending.total as string) || "0").toFixed(4)})\n\n` +
    `⚙️ <b>Settings:</b>\n` +
    `• Earn per ad: <b>ꘜ${parseFloat(earnPerAd).toFixed(4)}</b>\n` +
    `• Referral reward: <b>ꘜ${parseFloat(referralReward).toFixed(4)}</b>\n` +
    `• Min withdrawal: <b>ꘜ${parseFloat(minWithdrawal).toFixed(2)}</b>\n` +
    `• Daily ad limit: <b>${dailyLimit}</b>\n` +
    `• Airdrop status: <b>${airdropEnded === "true" ? "🔴 Ended" : "🟢 Active"}</b>`,
    {
      parse_mode: "HTML",
      ...Markup.inlineKeyboard([
        [Markup.button.webApp("🛠 Open Admin Panel", `${APP_URL}?admin=1`)],
        [Markup.button.callback("📋 Pending Payouts", "admin_pending")],
        [Markup.button.callback("🏆 Send Leaderboard Snapshot", "admin_leaderboard_1")],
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
      `${i + 1}. <b>@${w.username || w.telegramId}</b> — ꘜ${parseFloat(w.amount as string).toFixed(4)} via ${w.method}\n   → <code>${w.destination}</code>`
  );

  await ctx.reply(`⏳ <b>Pending Payouts</b>\n\n${lines.join("\n\n")}`, { parse_mode: "HTML" });
});

// ── Leaderboard paginated snapshot ───────────────────────────────────────────
bot.action(/^admin_leaderboard_(\d+)$/, async (ctx): Promise<void> => {
  await ctx.answerCbQuery();
  const telegramId = String(ctx.from?.id);
  if (!(await isAdminUser(telegramId))) return;

  const page = parseInt(ctx.match[1]);
  await sendLeaderboardPage(telegramId, page, false);
});

async function sendLeaderboardPage(targetId: string, page: number, edit = false) {
  const PAGE_SIZE = 15;
  const TOTAL = 30;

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
    .limit(TOTAL);

  const start = (page - 1) * PAGE_SIZE;
  const slice = topUsers.slice(start, start + PAGE_SIZE);

  if (slice.length === 0) {
    await bot.telegram.sendMessage(targetId, "No more entries.", { parse_mode: "HTML" });
    return;
  }

  const medals = ["🥇", "🥈", "🥉"];
  const lines = slice.map((u, i) => {
    const rank = start + i + 1;
    const medal = rank <= 3 ? medals[rank - 1] : `${rank}.`;
    const name = u.firstName || u.username || `#${u.telegramId}`;
    return `${medal} <b>${name}</b> — ${Number(u.totalReferrals)} referrals`;
  });

  const hasMore = start + PAGE_SIZE < Math.min(TOTAL, topUsers.length);
  const keyboard = hasMore
    ? Markup.inlineKeyboard([[Markup.button.callback(`Next Page ➡️ (${page + 1})`, `admin_leaderboard_${page + 1}`)]])
    : {};

  const header = `🏆 <b>Ton Famer Leaderboard — Page ${page}</b>\n<i>Ranked by referral count</i>\n\n`;

  await bot.telegram.sendMessage(targetId, header + lines.join("\n"), {
    parse_mode: "HTML",
    ...keyboard,
  });
}

// ── Withdrawal approve/reject (only withdrawal admin buttons) ─────────────────
bot.action(/^approve_(\d+)$/, async (ctx): Promise<void> => {
  await ctx.answerCbQuery("Processing...");
  const telegramId = String(ctx.from?.id);
  if (telegramId !== WITHDRAWAL_ADMIN && !(await isAdminUser(telegramId))) return;

  const withdrawalId = parseInt(ctx.match[1]);
  const withdrawal = await db.query.withdrawalsTable.findFirst({ where: eq(withdrawalsTable.id, withdrawalId) });
  if (!withdrawal || withdrawal.status !== "pending") {
    await ctx.editMessageText("Already processed.");
    return;
  }

  await db.update(withdrawalsTable).set({ status: "completed" }).where(eq(withdrawalsTable.id, withdrawalId));

  // Reset withdrawal request counter since withdrawal admin acted
  withdrawalRequestCount = 0;

  const user = await db.query.usersTable.findFirst({ where: eq(usersTable.id, withdrawal.userId) });
  if (user) {
    await sendWithdrawalApprovedNotification(user.telegramId, parseFloat(withdrawal.amount as string), withdrawal.method, withdrawal.destination);
  }

  await ctx.editMessageText(`✅ Payout #${withdrawalId} approved and user notified.`);
});

bot.action(/^reject_(\d+)$/, async (ctx): Promise<void> => {
  await ctx.answerCbQuery("Processing...");
  const telegramId = String(ctx.from?.id);
  if (telegramId !== WITHDRAWAL_ADMIN && !(await isAdminUser(telegramId))) return;

  const withdrawalId = parseInt(ctx.match[1]);
  const withdrawal = await db.query.withdrawalsTable.findFirst({ where: eq(withdrawalsTable.id, withdrawalId) });
  if (!withdrawal || withdrawal.status !== "pending") {
    await ctx.editMessageText("Already processed.");
    return;
  }

  const amount = parseFloat(withdrawal.amount as string);
  await db.update(withdrawalsTable).set({ status: "rejected" }).where(eq(withdrawalsTable.id, withdrawalId));
  await db.update(usersTable).set({ balance: sql`${usersTable.balance} + ${amount}` }).where(eq(usersTable.id, withdrawal.userId));

  // Reset withdrawal request counter since withdrawal admin acted
  withdrawalRequestCount = 0;

  const user = await db.query.usersTable.findFirst({ where: eq(usersTable.id, withdrawal.userId) });
  if (user) await sendWithdrawalRejectedNotification(user.telegramId, amount);

  await ctx.editMessageText(`❌ Payout #${withdrawalId} rejected and funds returned to user.`);
});

// ── Notifications ─────────────────────────────────────────────────────────────
export async function sendWithdrawalRequestedNotification(telegramId: string, amount: number, method: string) {
  try {
    await bot.telegram.sendMessage(
      telegramId,
      `✅ <b>Withdrawal Request Received!</b>\n\n` +
      `Amount: <b>ꘜ${amount.toFixed(4)}</b>\n` +
      `Method: <b>${method}</b>\n\n` +
      `⏳ Your request is pending admin review. You will be notified once it's processed.\n\n` +
      `Thank you for using Ton Famer 🌾`,
      { parse_mode: "HTML" }
    );
  } catch (e) {
    logger.error({ err: e, telegramId }, "Failed to send withdrawal notification");
  }
}

export async function sendWithdrawalApprovedNotification(telegramId: string, amount: number, method: string, destination: string) {
  try {
    await bot.telegram.sendMessage(
      telegramId,
      `💸 <b>Withdrawal Approved!</b>\n\n` +
      `Amount: <b>ꘜ${amount.toFixed(4)}</b>\n` +
      `Method: <b>${method}</b>\n` +
      `To: <code>${destination}</code>\n\n` +
      `Your withdrawal has been approved. Keep earning with Ton Famer! 🌾`,
      { parse_mode: "HTML" }
    );
  } catch (e) {
    logger.error({ err: e, telegramId }, "Failed to send approval notification");
  }
}

export async function sendWithdrawalRejectedNotification(telegramId: string, amount: number) {
  try {
    await bot.telegram.sendMessage(
      telegramId,
      `❌ <b>Withdrawal Rejected</b>\n\n` +
      `Amount: <b>ꘜ${amount.toFixed(4)}</b> has been returned to your balance.\n\n` +
      `If you believe this is a mistake, please contact support through the app.`,
      { parse_mode: "HTML" }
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
  // Increment request counter
  withdrawalRequestCount++;

  // Send alert ONLY to the withdrawal admin
  try {
    await bot.telegram.sendMessage(
      WITHDRAWAL_ADMIN,
      `🔔 <b>New Withdrawal Request</b>\n\n` +
      `User: <b>@${username || telegramId}</b> (<code>${telegramId}</code>)\n` +
      `Amount: <b>ꘜ${amount.toFixed(4)}</b>\n` +
      `Method: <b>${method}</b>\n` +
      `Destination: <code>${destination}</code>\n` +
      `ID: #${withdrawalId}`,
      {
        parse_mode: "HTML",
        ...Markup.inlineKeyboard([
          [
            Markup.button.callback(`✅ Approve #${withdrawalId}`, `approve_${withdrawalId}`),
            Markup.button.callback(`❌ Reject #${withdrawalId}`, `reject_${withdrawalId}`),
          ],
        ]),
      }
    );
  } catch (e) {
    logger.error({ err: e, adminId: WITHDRAWAL_ADMIN }, "Failed to send withdrawal admin alert");
  }

  // Notify other admin when count reaches 10 (plain text only)
  if (withdrawalRequestCount >= 10) {
    try {
      await bot.telegram.sendMessage(
        OTHER_ADMIN,
        `⚠️ There are now ${withdrawalRequestCount} new withdrawal requests pending review since the last admin action. Please check the admin panel.`
      );
      withdrawalRequestCount = 0;
    } catch (e) {
      logger.warn({ err: e }, "Failed to notify other admin at request threshold");
    }
  }
}

// Keep for backward compat with admin route approve (payment channel removed)
export async function sendPaymentChannelNotification(_telegramId: string, _username: string | null, _amount: number, _method: string) {
  // Payment channel notifications are disabled — do nothing
}

// ── Leaderboard reset (triggered from admin panel API) ────────────────────────
export async function sendLeaderboardSnapshotToAdmin() {
  await sendLeaderboardPage(WITHDRAWAL_ADMIN, 1, false);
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

export interface BroadcastOptions {
  photoUrl?: string;
  webAppButton?: boolean;
  customButtonText?: string;
  customButtonUrl?: string;
  channelId?: string;
}

const broadcastJobs = new Map<string, BroadcastJob>();

export function getBroadcastJob(id: string): BroadcastJob | undefined {
  return broadcastJobs.get(id);
}

function buildInlineKeyboard(options: BroadcastOptions) {
  const buttons: any[][] = [];
  if (options.webAppButton) {
    buttons.push([Markup.button.webApp("ꘜ Ton Famer", APP_URL)]);
  }
  if (options.customButtonText && options.customButtonUrl) {
    buttons.push([Markup.button.url(options.customButtonText, options.customButtonUrl)]);
  }
  return buttons.length ? Markup.inlineKeyboard(buttons) : {};
}

async function sendToUser(telegramId: string, message: string, options: BroadcastOptions): Promise<void> {
  const keyboard = buildInlineKeyboard(options);
  if (options.photoUrl) {
    await bot.telegram.sendPhoto(telegramId, options.photoUrl, {
      caption: message,
      parse_mode: "HTML",
      ...keyboard,
    });
  } else {
    await bot.telegram.sendMessage(telegramId, message, {
      parse_mode: "HTML",
      link_preview_options: { is_disabled: true },
      ...keyboard,
    });
  }
}

export async function broadcastMessage(
  message: string,
  jobId: string,
  options: BroadcastOptions = {}
): Promise<{ sent: number; failed: number }> {
  // Channel broadcast — single message
  if (options.channelId) {
    const job: BroadcastJob = {
      id: jobId, total: 1, sent: 0, failed: 0, status: "running", startedAt: Date.now(),
    };
    broadcastJobs.set(jobId, job);
    setTimeout(() => broadcastJobs.delete(jobId), 60 * 60 * 1000);
    try {
      await sendToUser(options.channelId, message, options);
      job.sent = 1;
    } catch (e: any) {
      job.failed = 1;
      logger.warn({ channelId: options.channelId, err: e }, "Channel broadcast failed");
    }
    job.status = "done";
    return { sent: job.sent, failed: job.failed };
  }

  // User broadcast
  const users = await db.select({ telegramId: usersTable.telegramId }).from(usersTable);

  const job: BroadcastJob = {
    id: jobId, total: users.length, sent: 0, failed: 0, status: "running", startedAt: Date.now(),
  };
  broadcastJobs.set(jobId, job);
  setTimeout(() => broadcastJobs.delete(jobId), 60 * 60 * 1000);

  for (let i = 0; i < users.length; i += BROADCAST_CHUNK_SIZE) {
    const chunk = users.slice(i, i + BROADCAST_CHUNK_SIZE);
    await Promise.all(
      chunk.map(async (user) => {
        try {
          await sendToUser(user.telegramId, message, options);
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
        const wait = Math.min(30_000, attempt * 5_000);
        logger.warn({ attempt, wait }, "Bot 409 conflict — waiting before retry");
        await new Promise((r) => setTimeout(r, wait));
        launch(attempt + 1);
      } else {
        logger.error({ err }, "Bot launch error");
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

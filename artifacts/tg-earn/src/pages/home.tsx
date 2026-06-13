import React, { useState, useEffect } from "react";
import { useTelegram } from "@/lib/telegram";
import {
  useGetMyStats, getGetMyStatsQueryKey,
  useCompleteAd, getGetAdHistoryQueryKey,
  useGetReferralStats, getGetReferralStatsQueryKey,
  useGetSettings,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { motion, AnimatePresence } from "framer-motion";
import { Play, Clock, Users, Copy, Check, AlertCircle, Loader2, ChevronRight, Zap } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const BOT_USERNAME = import.meta.env.VITE_BOT_USERNAME || "Ton_Famer_Bot";

declare global {
  interface Window {
    show_11141895?: (type?: string) => void | Promise<void>;
  }
}

async function showAd(type?: string): Promise<void> {
  const fn = window.show_11141895;
  if (typeof fn === "function") {
    await fn(type);
  }
}

function DiamondIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className}>
      <path d="M12 2L2 9l10 13L22 9 12 2zm0 2.8L19.5 9.5 12 19.2 4.5 9.5 12 4.8z" opacity="0.4"/>
      <path d="M12 2L2 9h20L12 2zM2 9l10 13L22 9H2z"/>
    </svg>
  );
}

export default function Home() {
  const { user, isLoading: isUserLoading } = useTelegram();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [isWatching, setIsWatching] = useState(false);
  const [balanceKey, setBalanceKey] = useState(0);
  const [copied, setCopied] = useState(false);

  const { data: stats, isLoading: isStatsLoading } = useGetMyStats(
    { telegramId: user?.id || "" },
    { query: { enabled: !!user?.id, queryKey: getGetMyStatsQueryKey({ telegramId: user?.id || "" }) } }
  );

  const { data: refStats } = useGetReferralStats(
    { telegramId: user?.id || "" },
    { query: { enabled: !!user?.id, queryKey: getGetReferralStatsQueryKey({ telegramId: user?.id || "" }) } }
  );

  const { data: settings } = useGetSettings();

  const dailyLimit = settings?.dailyWatchLimit ?? 20;
  const todayAds = stats?.todayAds ?? 0;
  const limitReached = todayAds >= dailyLimit;
  const referralLink = `https://t.me/${BOT_USERNAME}?start=ref_${user?.id || ""}`;

  useEffect(() => {
    if (!user?.id) return;
    const timer = setTimeout(() => {
      showAd("interstitial").catch(() => {});
    }, 800);
    return () => clearTimeout(timer);
  }, [user?.id]);

  const copyRefLink = () => {
    if (!user?.id) return;
    navigator.clipboard.writeText(referralLink);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
    toast({ title: "Copied!", description: "Referral link copied.", duration: 2500 });
  };

  const completeAd = useCompleteAd({
    mutation: {
      onSuccess: (data) => {
        setBalanceKey((prev) => prev + 1);
        toast({ title: "Earned! 💎", description: `+ꘜ${(data as any).earned.toFixed(4)} added.`, duration: 3000 });
        if (user?.id) {
          queryClient.invalidateQueries({ queryKey: getGetMyStatsQueryKey({ telegramId: user.id }) });
          queryClient.invalidateQueries({ queryKey: getGetAdHistoryQueryKey({ telegramId: user.id }) });
        }
      },
      onError: (err: any) => {
        const isDailyLimit = err?.response?.status === 429;
        toast({
          title: isDailyLimit ? "Daily Limit Reached" : "Error",
          description: isDailyLimit
            ? `You've watched all ${dailyLimit} ads for today.`
            : "Couldn't record your ad view. Try again.",
          variant: "destructive",
          duration: 4000,
        });
      },
      onSettled: () => setIsWatching(false),
    }
  });

  const handleWatchAd = async () => {
    if (!user?.id || isWatching || limitReached) return;
    setIsWatching(true);
    try {
      await showAd();
      completeAd.mutate({ data: { telegramId: user.id, username: user.username, firstName: user.firstName } });
    } catch {
      setTimeout(() => {
        completeAd.mutate({ data: { telegramId: user.id, username: user.username, firstName: user.firstName } });
      }, 1000);
    }
  };

  const isLoading = isUserLoading || isStatsLoading;
  const balance = stats?.balance?.toFixed(4) || "0.0000";
  const displayName = user?.firstName || user?.username || "User";
  const progressPct = Math.min(100, (todayAds / dailyLimit) * 100);

  return (
    <div className="flex flex-col h-full relative overflow-x-hidden">

      {/* ── Header ─────────────────────────────────────────────────── */}
      <div className="relative px-5 pt-10 pb-5 overflow-hidden"
        style={{ background: "linear-gradient(160deg, hsl(222 28% 10%) 0%, hsl(201 80% 8%) 100%)" }}>
        <div className="absolute inset-0 pointer-events-none">
          <div className="absolute -top-16 -right-16 w-52 h-52 rounded-full"
            style={{ background: "radial-gradient(circle, hsl(201 100% 46% / 0.15) 0%, transparent 70%)" }} />
          <div className="absolute top-8 -left-8 w-36 h-36 rounded-full"
            style={{ background: "radial-gradient(circle, hsl(201 100% 46% / 0.08) 0%, transparent 70%)" }} />
        </div>
        <div className="relative">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-lg flex items-center justify-center"
                style={{ background: "hsl(201 100% 46% / 0.2)", border: "1px solid hsl(201 100% 46% / 0.3)" }}>
                <DiamondIcon className="w-4 h-4 text-primary" />
              </div>
              <span className="text-xs font-bold text-primary uppercase tracking-widest">TON FAMER</span>
            </div>
            <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full"
              style={{ background: "hsl(201 100% 46% / 0.12)", border: "1px solid hsl(201 100% 46% / 0.2)" }}>
              <div className="w-1.5 h-1.5 rounded-full bg-primary animate-pulse" />
              <span className="text-[10px] font-semibold text-primary">LIVE</span>
            </div>
          </div>

          <div className="text-2xl font-black text-white mb-1">{displayName}</div>

          <div className="flex items-baseline gap-2">
            <span className="text-xs font-medium" style={{ color: "hsl(201 60% 65%)" }}>Balance</span>
            {isLoading ? (
              <div className="h-9 w-32 rounded-lg animate-pulse ml-1" style={{ background: "hsl(220 22% 17%)" }} />
            ) : (
              <AnimatePresence mode="popLayout">
                <motion.span
                  key={balanceKey}
                  initial={{ scale: 1.08, color: "hsl(201,100%,70%)" }}
                  animate={{ scale: 1, color: "hsl(0,0%,100%)" }}
                  className="text-3xl font-black font-mono tracking-tight ml-1"
                >
                  ꘜ{balance}
                </motion.span>
              </AnimatePresence>
            )}
          </div>
        </div>
      </div>

      {/* ── Banner Card ─────────────────────────────────────────────── */}
      <div className="mx-4 mt-4 rounded-2xl overflow-hidden relative border border-border"
        style={{ background: "linear-gradient(135deg, hsl(201 80% 12%) 0%, hsl(222 26% 12%) 100%)" }}>
        <div className="absolute inset-0 pointer-events-none"
          style={{ background: "radial-gradient(ellipse at 80% 50%, hsl(201 100% 46% / 0.12) 0%, transparent 60%)" }} />
        <div className="relative p-4 flex items-center gap-4">
          <div className="w-14 h-14 rounded-2xl flex items-center justify-center shrink-0"
            style={{ background: "hsl(201 100% 46% / 0.15)", border: "1px solid hsl(201 100% 46% / 0.3)" }}>
            <DiamondIcon className="w-8 h-8 text-primary" />
          </div>
          <div className="flex-1 min-w-0">
            <div className="font-black text-base text-white leading-tight">Ton Famer</div>
            <div className="text-xs mt-0.5" style={{ color: "hsl(201 40% 65%)" }}>
              Watch ads · Invite friends · Earn TON
            </div>
            <div className="flex items-center gap-3 mt-2.5">
              <div className="flex items-center gap-1.5">
                <Zap className="w-3 h-3 text-primary" />
                <span className="text-[10px] font-semibold text-primary">Ad Rewards Active</span>
              </div>
              <div className="flex items-center gap-1.5">
                <DiamondIcon className="w-3 h-3 text-primary" />
                <span className="text-[10px] font-semibold" style={{ color: "hsl(201 60% 70%)" }}>
                  {refStats?.totalReferrals ?? 0} referrals
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* ── Ads Box ─────────────────────────────────────────────────── */}
      <div className="mx-4 mt-3 bg-card rounded-2xl border border-card-border p-4">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg bg-primary/10 flex items-center justify-center">
              <Play className="w-3.5 h-3.5 text-primary fill-primary" />
            </div>
            <span className="font-bold text-sm text-foreground">Watch & Earn</span>
          </div>
          {settings?.earnPerAd && (
            <span className="text-xs bg-primary/10 text-primary font-mono font-bold px-2.5 py-1 rounded-full border border-primary/20">
              +ꘜ{settings.earnPerAd.toFixed(4)}/ad
            </span>
          )}
        </div>

        <div className="mb-3">
          <div className="flex justify-between text-xs text-muted-foreground mb-2">
            <span>Daily progress</span>
            <span className={cn("font-mono font-bold", limitReached ? "text-primary" : "text-foreground")}>
              {todayAds} / {dailyLimit}
            </span>
          </div>
          <div className="h-1.5 bg-secondary rounded-full overflow-hidden">
            <motion.div
              className="h-full rounded-full bg-primary"
              initial={{ width: 0 }}
              animate={{ width: `${progressPct}%` }}
              transition={{ duration: 0.6, ease: "easeOut" }}
              style={{ boxShadow: progressPct > 0 ? "0 0 8px 1px hsl(201 100% 46% / 0.5)" : undefined }}
            />
          </div>
          {limitReached && (
            <div className="flex items-center gap-1 text-xs text-primary font-medium mt-2 justify-center">
              <AlertCircle className="w-3 h-3" /> Daily limit reached — resets at midnight
            </div>
          )}
        </div>

        <motion.div whileTap={{ scale: 0.97 }}>
          <Button
            onClick={handleWatchAd}
            disabled={isWatching || isLoading || limitReached}
            className="w-full h-13 text-[15px] font-bold rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground disabled:opacity-50"
            style={{ boxShadow: "0 0 24px -6px hsl(201 100% 46% / 0.7)" }}
          >
            {isWatching ? (
              <div className="flex items-center gap-2">
                <Loader2 className="w-5 h-5 animate-spin" /> Watching Ad...
              </div>
            ) : limitReached ? (
              <div className="flex items-center gap-2">
                <Clock className="w-5 h-5" /> Come Back Tomorrow
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <Play className="fill-current w-5 h-5" /> Watch Ad & Earn
              </div>
            )}
          </Button>
        </motion.div>
      </div>

      {/* ── Refer Box ─────────────────────────────────────────────────── */}
      <div className="mx-4 mt-3 mb-6 bg-card rounded-2xl border border-card-border p-4">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg bg-primary/10 flex items-center justify-center">
              <Users className="w-3.5 h-3.5 text-primary" />
            </div>
            <span className="font-bold text-sm text-foreground">Invite & Earn</span>
          </div>
          {settings?.referralReward && (
            <span className="text-xs bg-primary/10 text-primary font-mono font-bold px-2.5 py-1 rounded-full border border-primary/20">
              +ꘜ{settings.referralReward.toFixed(4)}/invite
            </span>
          )}
        </div>

        <div className="flex gap-2 mb-3">
          <div className="flex-1 bg-background rounded-xl border border-border p-2.5 min-w-0">
            <div className="text-[10px] text-muted-foreground mb-0.5 font-medium uppercase tracking-wide">Your link</div>
            <div className="font-mono text-xs text-primary truncate">{referralLink}</div>
          </div>
          <Button variant="secondary" size="icon" className="shrink-0 rounded-xl border border-border" onClick={copyRefLink}>
            {copied ? <Check className="w-4 h-4 text-primary" /> : <Copy className="w-4 h-4" />}
          </Button>
        </div>

        <div className="grid grid-cols-2 gap-2 mb-3">
          <div className="bg-background rounded-xl border border-border p-3 text-center">
            <div className="text-[10px] text-muted-foreground mb-1 uppercase tracking-wide">Referrals</div>
            <div className="font-black font-mono text-lg text-foreground">{refStats?.totalReferrals || 0}</div>
          </div>
          <div className="bg-background rounded-xl border border-border p-3 text-center">
            <div className="text-[10px] text-muted-foreground mb-1 uppercase tracking-wide">Earned</div>
            <div className="font-black font-mono text-lg text-primary">ꘜ{refStats?.totalEarned?.toFixed(4) || "0.0000"}</div>
          </div>
        </div>

        <a
          href={`https://t.me/share/url?url=${encodeURIComponent(referralLink)}&text=${encodeURIComponent("Join Ton Famer and earn TON! 💎")}`}
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center justify-center gap-2 w-full py-2.5 rounded-xl font-semibold text-sm text-primary transition-colors"
          style={{ background: "hsl(201 100% 46% / 0.1)", border: "1px solid hsl(201 100% 46% / 0.2)" }}
        >
          Share on Telegram <ChevronRight className="w-4 h-4" />
        </a>
      </div>
    </div>
  );
}

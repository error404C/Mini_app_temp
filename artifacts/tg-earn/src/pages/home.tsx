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
import { Play, Clock, Users, Copy, Check, AlertCircle, Loader2, ChevronRight, Sprout } from "lucide-react";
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

  // Auto-show interstitial on page load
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
    toast({ title: "Copied!", description: "Referral link copied to clipboard.", duration: 3000 });
  };

  const completeAd = useCompleteAd({
    mutation: {
      onSuccess: (data) => {
        setBalanceKey((prev) => prev + 1);
        toast({ title: "Ad Complete! 💰", description: `You earned ꘜ${(data as any).earned.toFixed(4)}.`, duration: 3000 });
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
            ? `You've watched all ${dailyLimit} ads for today. Come back tomorrow!`
            : "Couldn't record your ad view. Please try again.",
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
      // Ad skipped or blocked
      setTimeout(() => {
        completeAd.mutate({ data: { telegramId: user.id, username: user.username, firstName: user.firstName } });
      }, 1000);
    }
  };

  const isLoading = isUserLoading || isStatsLoading;
  const balance = stats?.balance?.toFixed(4) || "0.0000";
  const displayName = user?.firstName || user?.username || "Farmer";

  return (
    <div className="flex flex-col h-full relative overflow-x-hidden">

      {/* ── Header: username + balance ─────────────────────────────── */}
      <div className="relative px-5 pt-10 pb-4 bg-gradient-to-b from-card to-background border-b border-border">
        <div className="absolute inset-0 overflow-hidden pointer-events-none">
          <div className="absolute -top-10 -right-10 w-40 h-40 bg-primary/10 rounded-full blur-3xl" />
          <div className="absolute top-0 left-0 w-32 h-32 bg-primary/5 rounded-full blur-2xl" />
        </div>
        <div className="relative">
          <div className="flex items-center gap-2 mb-1">
            <Sprout className="w-4 h-4 text-primary" />
            <span className="text-xs font-medium text-primary uppercase tracking-widest">Ton Famer</span>
          </div>
          <div className="text-2xl font-bold text-foreground truncate">{displayName}</div>
          <div className="flex items-baseline gap-1 mt-2">
            <span className="text-xs text-muted-foreground">Balance</span>
            {isLoading ? (
              <div className="h-8 w-28 bg-muted animate-pulse rounded-lg ml-1" />
            ) : (
              <AnimatePresence mode="popLayout">
                <motion.span
                  key={balanceKey}
                  initial={{ scale: 1.1, color: "hsl(var(--primary))" }}
                  animate={{ scale: 1, color: "hsl(var(--foreground))" }}
                  className="text-3xl font-black font-mono tracking-tighter ml-1"
                >
                  ꘜ{balance}
                </motion.span>
              </AnimatePresence>
            )}
          </div>
        </div>
      </div>

      {/* ── Menu / Banner picture ──────────────────────────────────── */}
      <div className="mx-4 mt-4 rounded-2xl overflow-hidden border border-border shadow-lg bg-gradient-to-br from-primary/20 via-card to-card relative" style={{ minHeight: 120 }}>
        <div className="absolute inset-0 opacity-20" style={{
          backgroundImage: "radial-gradient(circle at 30% 50%, hsl(43,96%,52%) 0%, transparent 60%), radial-gradient(circle at 80% 20%, hsl(142,71%,45%) 0%, transparent 50%)"
        }} />
        <div className="relative p-5 flex items-center gap-4">
          <div className="w-14 h-14 rounded-2xl bg-primary/20 border border-primary/30 flex items-center justify-center text-3xl shrink-0">🌾</div>
          <div>
            <div className="font-black text-lg text-foreground">Ton Famer</div>
            <div className="text-xs text-muted-foreground mt-0.5">Watch ads • Invite friends • Earn TON</div>
            <div className="flex items-center gap-1.5 mt-2">
              <div className="w-2 h-2 rounded-full bg-primary animate-pulse" />
              <span className="text-xs text-primary font-medium">Active Farming Season</span>
            </div>
          </div>
        </div>
      </div>

      {/* ── Ads Box ─────────────────────────────────────────────────── */}
      <div className="mx-4 mt-4 bg-card rounded-2xl border border-card-border p-4 shadow-sm">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <Play className="w-4 h-4 text-primary fill-primary" />
            <span className="font-bold text-sm">Watch & Earn</span>
          </div>
          {settings?.earnPerAd && (
            <span className="text-xs bg-primary/10 text-primary font-mono font-bold px-2 py-0.5 rounded-full">
              +ꘜ{settings.earnPerAd.toFixed(4)}/ad
            </span>
          )}
        </div>

        {/* Progress */}
        <div className="mb-3">
          <div className="flex justify-between text-xs text-muted-foreground mb-1.5">
            <span>Today's progress</span>
            <span className={cn("font-mono font-bold", limitReached ? "text-primary" : "text-foreground")}>
              {todayAds}/{dailyLimit}
            </span>
          </div>
          <div className="h-2 bg-secondary rounded-full overflow-hidden">
            <div
              className={cn("h-full rounded-full transition-all duration-500", limitReached ? "bg-primary" : "bg-primary")}
              style={{ width: `${Math.min(100, (todayAds / dailyLimit) * 100)}%` }}
            />
          </div>
          {limitReached && (
            <div className="flex items-center gap-1 text-xs text-primary font-medium mt-1.5 justify-center">
              <AlertCircle className="w-3 h-3" /> Daily limit reached — resets at midnight
            </div>
          )}
        </div>

        <motion.div whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.95 }}>
          <Button
            onClick={handleWatchAd}
            disabled={isWatching || isLoading || limitReached}
            className="w-full h-14 text-base font-bold rounded-xl shadow-[0_0_30px_-8px_hsl(var(--primary)/0.8)] bg-primary hover:bg-primary/90 text-primary-foreground disabled:opacity-50"
          >
            {isWatching ? (
              <div className="flex items-center gap-2">
                <Loader2 className="w-5 h-5 animate-spin" />
                Watching Ad...
              </div>
            ) : limitReached ? (
              <div className="flex items-center gap-2">
                <Clock className="w-5 h-5" />
                Come Back Tomorrow
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <Play className="fill-current w-5 h-5" />
                Watch Ad & Earn
              </div>
            )}
          </Button>
        </motion.div>
      </div>

      {/* ── Refer Box ───────────────────────────────────────────────── */}
      <div className="mx-4 mt-4 mb-6 bg-card rounded-2xl border border-card-border p-4 shadow-sm">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <Users className="w-4 h-4 text-primary" />
            <span className="font-bold text-sm">Invite & Earn</span>
          </div>
          {settings?.referralReward && (
            <span className="text-xs bg-primary/10 text-primary font-mono font-bold px-2 py-0.5 rounded-full">
              +ꘜ{settings.referralReward.toFixed(4)}/invite
            </span>
          )}
        </div>

        <div className="flex gap-2 mb-3">
          <div className="flex-1 bg-background rounded-xl border border-border p-2.5 min-w-0">
            <div className="text-xs text-muted-foreground mb-0.5">Your referral link</div>
            <div className="font-mono text-xs text-primary truncate">{referralLink}</div>
          </div>
          <Button variant="secondary" size="icon" className="shrink-0 rounded-xl" onClick={copyRefLink}>
            {copied ? <Check className="w-4 h-4 text-primary" /> : <Copy className="w-4 h-4" />}
          </Button>
        </div>

        <div className="grid grid-cols-2 gap-2 mb-3">
          <div className="bg-background rounded-xl border p-3 text-center">
            <div className="text-xs text-muted-foreground mb-0.5">Referrals</div>
            <div className="font-bold font-mono text-base">{refStats?.totalReferrals || 0}</div>
          </div>
          <div className="bg-background rounded-xl border p-3 text-center">
            <div className="text-xs text-muted-foreground mb-0.5">Earned</div>
            <div className="font-bold font-mono text-base text-primary">ꘜ{refStats?.totalEarned?.toFixed(4) || "0.0000"}</div>
          </div>
        </div>

        <a
          href={`https://t.me/share/url?url=${encodeURIComponent(referralLink)}&text=${encodeURIComponent("Join Ton Famer and earn TON by watching ads! 🌾")}`}
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center justify-center gap-2 w-full py-2.5 bg-primary/10 hover:bg-primary/20 text-primary font-semibold text-sm rounded-xl transition-colors"
        >
          Share on Telegram <ChevronRight className="w-4 h-4" />
        </a>
      </div>
    </div>
  );
}

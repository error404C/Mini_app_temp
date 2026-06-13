import React from "react";
import { useTelegram } from "@/lib/telegram";
import { useGetLeaderboard, getGetLeaderboardQueryKey } from "@workspace/api-client-react";
import { Trophy, Medal, Users } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

function DiamondIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className}>
      <path d="M12 2L2 9l10 13L22 9 12 2zm0 2.8L19.5 9.5 12 19.2 4.5 9.5 12 4.8z" opacity="0.4"/>
      <path d="M12 2L2 9h20L12 2zM2 9l10 13L22 9H2z"/>
    </svg>
  );
}

export default function Leaderboard() {
  const { user } = useTelegram();

  const { data: leaderboard, isLoading } = useGetLeaderboard(
    { limit: 50 },
    { query: { queryKey: getGetLeaderboardQueryKey({ limit: 50 }) } }
  );

  const getRankDisplay = (rank: number) => {
    switch (rank) {
      case 1: return { icon: <Trophy className="w-4 h-4 text-yellow-400" />, style: "bg-yellow-400/10 border-yellow-400/30 text-yellow-400" };
      case 2: return { icon: <Medal className="w-4 h-4 text-slate-300" />, style: "bg-slate-300/10 border-slate-300/30 text-slate-300" };
      case 3: return { icon: <Medal className="w-4 h-4 text-amber-600" />, style: "bg-amber-600/10 border-amber-600/30 text-amber-600" };
      default: return {
        icon: <span className="font-mono text-xs font-bold text-muted-foreground">{rank}</span>,
        style: "bg-card border-border text-muted-foreground"
      };
    }
  };

  const currentUserEntry = (leaderboard as any[])?.find(
    (e: any) => e.telegramId === user?.id
  );

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="relative px-5 pt-10 pb-5 overflow-hidden"
        style={{ background: "linear-gradient(160deg, hsl(222 28% 10%) 0%, hsl(201 80% 8%) 100%)" }}>
        <div className="absolute inset-0 pointer-events-none"
          style={{ background: "radial-gradient(ellipse at 70% 50%, hsl(201 100% 46% / 0.1) 0%, transparent 65%)" }} />
        <div className="relative flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl flex items-center justify-center"
            style={{ background: "hsl(201 100% 46% / 0.15)", border: "1px solid hsl(201 100% 46% / 0.3)" }}>
            <Trophy className="w-5 h-5 text-primary" />
          </div>
          <div>
            <h1 className="text-2xl font-black text-white leading-tight">Referral Rank</h1>
            <p className="text-xs mt-0.5" style={{ color: "hsl(201 40% 65%)" }}>Top inviters earn the most</p>
          </div>
        </div>
      </div>

      {/* Your Rank Card */}
      <div className="mx-4 mt-4 rounded-2xl border p-4 relative overflow-hidden"
        style={{
          background: "linear-gradient(135deg, hsl(201 60% 10%), hsl(222 26% 12%))",
          borderColor: "hsl(201 100% 46% / 0.25)"
        }}>
        <div className="absolute -right-6 -top-6 w-24 h-24 rounded-full pointer-events-none"
          style={{ background: "radial-gradient(circle, hsl(201 100% 46% / 0.15) 0%, transparent 70%)" }} />
        <div className="flex items-center justify-between relative">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-full flex items-center justify-center"
              style={{ background: "hsl(201 100% 46% / 0.12)", border: "1px solid hsl(201 100% 46% / 0.3)" }}>
              <Users className="w-5 h-5 text-primary" />
            </div>
            <div>
              <div className="text-xs text-muted-foreground font-medium">Your Position</div>
              <div className="font-black text-2xl font-mono text-primary">
                {isLoading ? (
                  <Skeleton className="h-8 w-16" />
                ) : currentUserEntry ? (
                  `#${currentUserEntry.rank}`
                ) : (
                  "—"
                )}
              </div>
            </div>
          </div>
          <div className="text-right">
            <div className="text-xs text-muted-foreground font-medium">Referrals</div>
            <div className="font-black text-2xl font-mono text-foreground">
              {isLoading ? (
                <Skeleton className="h-8 w-10" />
              ) : (
                currentUserEntry?.totalReferrals ?? 0
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Column Headers */}
      <div className="flex items-center justify-between text-[10px] font-bold text-muted-foreground uppercase tracking-widest px-7 mt-4 mb-2">
        <div>User</div>
        <div>Invites</div>
      </div>

      {/* Leaderboard List */}
      <div className="flex-1 overflow-y-auto pb-6 px-4">
        {isLoading ? (
          <div className="space-y-2">
            {[1, 2, 3, 4, 5, 6].map((i) => (
              <div key={i} className="flex items-center gap-3 bg-card/50 p-3 rounded-xl border border-border/50">
                <Skeleton className="w-9 h-9 rounded-full" />
                <div className="flex-1">
                  <Skeleton className="h-4 w-24 mb-1" />
                  <Skeleton className="h-3 w-12" />
                </div>
                <Skeleton className="h-5 w-10" />
              </div>
            ))}
          </div>
        ) : (leaderboard as any[])?.length === 0 ? (
          <div className="text-center py-12 text-muted-foreground bg-card/50 rounded-xl border border-border/50">
            <DiamondIcon className="w-8 h-8 mx-auto mb-2 text-primary/20" />
            <p className="text-sm font-medium">Leaderboard is empty.</p>
            <p className="text-xs mt-1">Be the first to invite friends!</p>
          </div>
        ) : (
          <div className="space-y-2">
            {(leaderboard as any[])?.map((entry: any) => {
              const isCurrentUser = entry.telegramId === user?.id;
              const { icon, style } = getRankDisplay(entry.rank);

              return (
                <div
                  key={entry.telegramId}
                  className={cn(
                    "flex items-center gap-3 p-3 rounded-xl border transition-all",
                    isCurrentUser
                      ? "border-primary/30"
                      : "bg-card border-card-border"
                  )}
                  style={isCurrentUser ? {
                    background: "linear-gradient(135deg, hsl(201 60% 10%), hsl(222 26% 12%))",
                    boxShadow: "0 0 16px -5px hsl(201 100% 46% / 0.3)"
                  } : undefined}
                >
                  <div className={cn("w-9 h-9 rounded-full flex items-center justify-center shrink-0 border", style)}>
                    {icon}
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className={cn(
                      "font-semibold text-sm truncate",
                      isCurrentUser ? "text-primary font-bold" : "text-foreground"
                    )}>
                      {entry.firstName || entry.username || `User ${String(entry.telegramId).slice(0, 5)}...`}
                      {isCurrentUser && (
                        <span className="ml-2 text-[9px] font-bold bg-primary/15 text-primary px-1.5 py-0.5 rounded uppercase tracking-wide">You</span>
                      )}
                    </div>
                    {entry.username && (
                      <div className="text-[11px] text-muted-foreground">@{entry.username}</div>
                    )}
                  </div>

                  <div className={cn(
                    "font-mono font-black text-sm shrink-0",
                    entry.rank <= 3 ? "text-primary" : isCurrentUser ? "text-primary" : "text-muted-foreground"
                  )}>
                    {entry.totalReferrals ?? 0}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

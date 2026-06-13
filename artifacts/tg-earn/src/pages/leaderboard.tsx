import React from "react";
import { useTelegram } from "@/lib/telegram";
import { useGetLeaderboard, getGetLeaderboardQueryKey } from "@workspace/api-client-react";
import { Trophy, Medal, Users } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

export default function Leaderboard() {
  const { user } = useTelegram();

  const { data: leaderboard, isLoading } = useGetLeaderboard(
    { limit: 50 },
    {
      query: {
        queryKey: getGetLeaderboardQueryKey({ limit: 50 }),
      },
    }
  );

  const getRankIcon = (rank: number) => {
    switch (rank) {
      case 1: return <Trophy className="w-5 h-5 text-yellow-500" />;
      case 2: return <Medal className="w-5 h-5 text-slate-300" />;
      case 3: return <Medal className="w-5 h-5 text-amber-700" />;
      default: return <span className="font-mono text-sm text-muted-foreground font-bold">{rank}</span>;
    }
  };

  const getRankStyle = (rank: number) => {
    switch (rank) {
      case 1: return "bg-yellow-500/10 border-yellow-500/30";
      case 2: return "bg-slate-300/10 border-slate-300/30";
      case 3: return "bg-amber-700/10 border-amber-700/30";
      default: return "bg-secondary text-secondary-foreground";
    }
  };

  const currentUserEntry = (leaderboard as any[])?.find(
    (e: any) => e.telegramId === user?.id
  );

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="px-5 pt-10 pb-3 border-b border-border">
        <h1 className="text-2xl font-bold flex items-center gap-2">
          Referral Rank <Trophy className="w-5 h-5 text-primary" />
        </h1>
        <p className="text-xs text-muted-foreground mt-0.5">Top inviters earn the most</p>
      </div>

      {/* Your Rank Card */}
      <div className="mx-4 mt-4 bg-card rounded-2xl border border-primary/20 p-4 shadow-sm relative overflow-hidden">
        <div className="absolute -right-4 -top-4 w-20 h-20 bg-primary/10 rounded-full blur-xl pointer-events-none" />
        <div className="flex items-center justify-between relative">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-primary/15 border border-primary/30 flex items-center justify-center">
              <Users className="w-5 h-5 text-primary" />
            </div>
            <div>
              <div className="text-xs text-muted-foreground">Your Position</div>
              <div className="font-black text-xl font-mono text-primary">
                {isLoading ? (
                  <Skeleton className="h-7 w-16" />
                ) : currentUserEntry ? (
                  `#${currentUserEntry.rank}`
                ) : (
                  "Unranked"
                )}
              </div>
            </div>
          </div>
          <div className="text-right">
            <div className="text-xs text-muted-foreground">Referrals</div>
            <div className="font-black text-xl font-mono">
              {isLoading ? (
                <Skeleton className="h-7 w-10" />
              ) : (
                currentUserEntry?.totalReferrals ?? 0
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Leaderboard List */}
      <div className="flex-1 overflow-y-auto pb-6 px-4 mt-4">
        <div className="flex items-center justify-between text-xs font-medium text-muted-foreground uppercase tracking-wider px-3 mb-2">
          <div>User</div>
          <div>Invites</div>
        </div>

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
            <p className="text-sm">Leaderboard is empty.</p>
            <p className="text-xs mt-1">Be the first to invite friends!</p>
          </div>
        ) : (
          <div className="space-y-2">
            {(leaderboard as any[])?.map((entry: any) => {
              const isCurrentUser = entry.telegramId === user?.id;

              return (
                <div
                  key={entry.telegramId}
                  className={cn(
                    "flex items-center gap-3 p-3 rounded-xl border transition-all",
                    isCurrentUser
                      ? "bg-primary/5 border-primary/30 shadow-[0_0_15px_-5px_hsl(var(--primary))]"
                      : "bg-card border-card-border hover:border-border"
                  )}
                >
                  <div className={cn(
                    "w-9 h-9 rounded-full flex items-center justify-center shrink-0 border",
                    getRankStyle(entry.rank)
                  )}>
                    {getRankIcon(entry.rank)}
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className={cn(
                      "font-medium text-sm truncate",
                      isCurrentUser ? "text-primary font-bold" : ""
                    )}>
                      {entry.firstName || entry.username || `User ${String(entry.telegramId).slice(0, 5)}...`}
                      {isCurrentUser && (
                        <span className="ml-2 text-xs bg-primary/20 text-primary px-1.5 py-0.5 rounded-sm">YOU</span>
                      )}
                    </div>
                    <div className="text-xs text-muted-foreground">
                      {entry.username ? `@${entry.username}` : ""}
                    </div>
                  </div>

                  <div className={cn(
                    "font-mono font-bold text-sm shrink-0",
                    entry.rank <= 3 ? "text-primary" : "text-muted-foreground",
                    isCurrentUser ? "text-primary" : ""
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

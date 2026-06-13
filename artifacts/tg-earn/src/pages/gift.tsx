import React, { useState } from "react";
import { useTelegram } from "@/lib/telegram";
import { useCompleteAd } from "@workspace/api-client-react";
import { getGetMyStatsQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Loader2, Tag, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";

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

export default function GiftPage() {
  const { user } = useTelegram();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const [code, setCode] = useState("");
  const [isValidating, setIsValidating] = useState(false);
  const [isWatching, setIsWatching] = useState(false);
  const [pendingCode, setPendingCode] = useState<{ code: string; amount: number } | null>(null);

  const completeAd = useCompleteAd({
    mutation: {
      onSuccess: async () => {
        if (pendingCode && user?.id) {
          await redeemCode(pendingCode.code);
        }
        if (user?.id) {
          queryClient.invalidateQueries({ queryKey: getGetMyStatsQueryKey({ telegramId: user.id }) });
        }
      },
      onSettled: () => setIsWatching(false),
    }
  });

  const redeemCode = async (codeStr: string) => {
    if (!user?.id) return;
    try {
      const res = await fetch("/api/gift-codes/redeem", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ telegramId: user.id, code: codeStr }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to redeem");
      toast({
        title: "💎 Reward Claimed!",
        description: `ꘜ${data.earned.toFixed(4)} added to your balance.`,
        duration: 4000,
      });
      setCode("");
      setPendingCode(null);
    } catch (e: any) {
      toast({ title: "Redemption Failed", description: e.message, variant: "destructive", duration: 3000 });
      setPendingCode(null);
    }
  };

  const handleClaim = async () => {
    if (!code.trim() || !user?.id || isValidating || isWatching) return;
    setIsValidating(true);

    try {
      const res = await fetch("/api/gift-codes/validate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ telegramId: user.id, code: code.trim() }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Invalid code");

      setPendingCode({ code: code.trim(), amount: data.amount });
      toast({
        title: "Code Valid! 💎",
        description: `Watch an ad to claim ꘜ${data.amount.toFixed(4)}`,
        duration: 4000,
      });

      setIsValidating(false);
      setIsWatching(true);

      try {
        await showAd("rewarded");
        completeAd.mutate({ data: { telegramId: user.id, username: user.username, firstName: user.firstName } });
      } catch {
        setTimeout(() => {
          completeAd.mutate({ data: { telegramId: user.id, username: user.username, firstName: user.firstName } });
        }, 1000);
      }
    } catch (e: any) {
      toast({ title: "Invalid Code", description: e.message, variant: "destructive", duration: 3000 });
      setIsValidating(false);
    }
  };

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="relative px-5 pt-10 pb-5 overflow-hidden"
        style={{ background: "linear-gradient(160deg, hsl(222 28% 10%) 0%, hsl(201 80% 8%) 100%)" }}>
        <div className="absolute inset-0 pointer-events-none"
          style={{ background: "radial-gradient(ellipse at 70% 50%, hsl(201 100% 46% / 0.12) 0%, transparent 65%)" }} />
        <div className="relative flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl flex items-center justify-center"
            style={{ background: "hsl(201 100% 46% / 0.15)", border: "1px solid hsl(201 100% 46% / 0.3)" }}>
            <DiamondIcon className="w-5 h-5 text-primary" />
          </div>
          <div>
            <h1 className="text-2xl font-black text-white leading-tight">Diamond Codes</h1>
            <p className="text-xs mt-0.5" style={{ color: "hsl(201 40% 65%)" }}>Redeem codes for bonus rewards</p>
          </div>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto px-4 pt-5 pb-8">
        {/* Diamond Hero */}
        <div className="flex flex-col items-center mb-6">
          <div className="relative mb-4">
            <div className="absolute inset-0 rounded-3xl blur-2xl"
              style={{ background: "hsl(201 100% 46% / 0.3)", transform: "scale(1.2)" }} />
            <div className="relative w-24 h-24 rounded-3xl flex items-center justify-center diamond-float"
              style={{
                background: "linear-gradient(135deg, hsl(201 80% 18%), hsl(222 26% 14%))",
                border: "2px solid hsl(201 100% 46% / 0.4)",
              }}>
              <DiamondIcon className="w-14 h-14 text-primary" />
            </div>
          </div>
          <div className="text-xl font-black text-foreground text-center">Enter Your Code</div>
          <div className="text-sm text-muted-foreground text-center mt-1 max-w-[260px]">
            Have a diamond code? Enter it below to claim your TON reward.
          </div>
        </div>

        {/* Code Input */}
        <div className="bg-card border border-card-border rounded-2xl p-5 space-y-4">
          <div className="flex items-center gap-2 mb-1">
            <Tag className="w-4 h-4 text-primary" />
            <span className="font-bold text-sm">Redeem Code</span>
          </div>

          <Input
            placeholder="ENTER CODE (e.g. TON2025)"
            value={code}
            onChange={e => setCode(e.target.value.toUpperCase())}
            onKeyDown={e => e.key === "Enter" && handleClaim()}
            className="bg-background font-mono uppercase text-center text-base tracking-widest h-12 border-border focus:border-primary"
            disabled={isValidating || isWatching}
          />

          <Button
            onClick={handleClaim}
            disabled={!code.trim() || isValidating || isWatching || !user?.id}
            className="w-full h-12 text-base font-bold bg-primary text-primary-foreground"
            style={{ boxShadow: "0 0 20px -5px hsl(201 100% 46% / 0.6)" }}
          >
            {isValidating ? (
              <><Loader2 className="w-5 h-5 mr-2 animate-spin" /> Validating...</>
            ) : isWatching ? (
              <><Loader2 className="w-5 h-5 mr-2 animate-spin" /> Watching Ad...</>
            ) : (
              <><DiamondIcon className="w-5 h-5 mr-2" /> Claim Reward</>
            )}
          </Button>

          <p className="text-xs text-muted-foreground text-center flex items-center justify-center gap-1">
            <Sparkles className="w-3 h-3 text-primary" />
            You'll watch a short ad before your reward is credited
          </p>
        </div>

        {/* How it works */}
        <div className="mt-4 bg-card border border-card-border rounded-2xl p-4 space-y-3">
          <div className="font-bold text-sm">How it works</div>
          {[
            { step: "1", text: "Enter a valid diamond code above" },
            { step: "2", text: "Watch a short ad to unlock your reward" },
            { step: "3", text: "TON balance is credited instantly" },
          ].map(({ step, text }) => (
            <div key={step} className="flex items-center gap-3">
              <div className="w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold text-primary shrink-0"
                style={{ background: "hsl(201 100% 46% / 0.12)", border: "1px solid hsl(201 100% 46% / 0.3)" }}>
                {step}
              </div>
              <div className="text-sm text-muted-foreground">{text}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

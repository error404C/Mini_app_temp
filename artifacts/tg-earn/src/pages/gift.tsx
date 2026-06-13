import React, { useState } from "react";
import { useTelegram } from "@/lib/telegram";
import { useCompleteAd } from "@workspace/api-client-react";
import { getGetMyStatsQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Gift, Loader2, Tag, Sparkles } from "lucide-react";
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
        title: "🎁 Gift Code Redeemed!",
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
        title: "Code Valid! 🎁",
        description: `Watch an ad to claim ꘜ${data.amount.toFixed(4)}`,
        duration: 4000,
      });

      setIsValidating(false);
      setIsWatching(true);

      try {
        await showAd("rewarded");
        completeAd.mutate({ data: { telegramId: user.id, username: user.username, firstName: user.firstName } });
      } catch {
        // Ad skipped — still credit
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
      <div className="px-5 pt-10 pb-3 border-b border-border">
        <h1 className="text-2xl font-bold flex items-center gap-2">
          Gift Codes <Gift className="w-5 h-5 text-primary" />
        </h1>
        <p className="text-xs text-muted-foreground mt-0.5">Redeem codes for bonus rewards</p>
      </div>

      <div className="flex-1 overflow-y-auto px-4 pt-6 pb-8">
        {/* Hero illustration */}
        <div className="flex flex-col items-center mb-8">
          <div className="w-24 h-24 rounded-3xl bg-primary/10 border-2 border-primary/20 flex items-center justify-center mb-4 shadow-[0_0_40px_-10px_hsl(var(--primary))]">
            <Gift className="w-12 h-12 text-primary" />
          </div>
          <div className="text-xl font-bold text-center">Enter Your Code</div>
          <div className="text-sm text-muted-foreground text-center mt-1">
            Have a gift code? Enter it below to claim your reward.
          </div>
        </div>

        {/* Code Input */}
        <div className="bg-card border border-card-border rounded-2xl p-5 shadow-sm space-y-4">
          <div className="flex items-center gap-2 mb-1">
            <Tag className="w-4 h-4 text-primary" />
            <span className="font-semibold text-sm">Redeem Code</span>
          </div>

          <Input
            placeholder="ENTER CODE (e.g. FARM2024)"
            value={code}
            onChange={e => setCode(e.target.value.toUpperCase())}
            onKeyDown={e => e.key === "Enter" && handleClaim()}
            className="bg-background font-mono uppercase text-center text-base tracking-widest h-12"
            disabled={isValidating || isWatching}
          />

          <Button
            onClick={handleClaim}
            disabled={!code.trim() || isValidating || isWatching || !user?.id}
            className="w-full h-12 text-base font-bold bg-primary text-primary-foreground shadow-[0_0_20px_-5px_hsl(var(--primary))]"
          >
            {isValidating ? (
              <><Loader2 className="w-5 h-5 mr-2 animate-spin" /> Validating...</>
            ) : isWatching ? (
              <><Loader2 className="w-5 h-5 mr-2 animate-spin" /> Watching Ad...</>
            ) : (
              <><Gift className="w-5 h-5 mr-2" /> Claim Reward</>
            )}
          </Button>

          <p className="text-xs text-muted-foreground text-center flex items-center justify-center gap-1">
            <Sparkles className="w-3 h-3 text-primary" />
            You'll watch a short ad before your reward is credited
          </p>
        </div>

        {/* How it works */}
        <div className="mt-6 bg-card border border-card-border rounded-2xl p-4 space-y-3">
          <div className="font-semibold text-sm">How it works</div>
          {[
            { step: "1", text: "Enter a valid gift code above" },
            { step: "2", text: "Watch a short ad to unlock your reward" },
            { step: "3", text: "TON balance is credited instantly" },
          ].map(({ step, text }) => (
            <div key={step} className="flex items-center gap-3">
              <div className="w-6 h-6 rounded-full bg-primary/15 border border-primary/30 flex items-center justify-center text-xs font-bold text-primary shrink-0">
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

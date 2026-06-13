import { Switch, Route, Router as WouterRouter } from "wouter";
import { QueryClient, QueryClientProvider, useQuery } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { TelegramProvider, useTelegram } from "@/lib/telegram";
import { Layout } from "@/components/layout";
import { useGetSettings } from "@workspace/api-client-react";
import { ExternalLink, Users, CheckCircle2, Loader2, RefreshCw } from "lucide-react";
import { useState, useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { motion, AnimatePresence } from "framer-motion";

const ADMIN_IDS: Set<string> = new Set([
  import.meta.env.VITE_ADMIN_TELEGRAM_ID as string,
  ...(import.meta.env.VITE_EXTRA_ADMIN_IDS as string || "").split(",").map((s: string) => s.trim()).filter(Boolean),
]);

// Pages
import Home from "@/pages/home";
import History from "@/pages/history";
import Withdraw from "@/pages/withdraw";
import Leaderboard from "@/pages/leaderboard";
import Tasks from "@/pages/tasks";
import Gift from "@/pages/gift";
import Admin from "@/pages/admin";
import NotFound from "@/pages/not-found";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: { retry: 1, refetchOnWindowFocus: false },
  },
});

function DiamondIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className}>
      <path d="M12 2L2 9l10 13L22 9 12 2zm0 2.8L19.5 9.5 12 19.2 4.5 9.5 12 4.8z" opacity="0.4"/>
      <path d="M12 2L2 9h20L12 2zM2 9l10 13L22 9H2z"/>
    </svg>
  );
}

// ── Splash Screen ─────────────────────────────────────────────────────────────
function SplashScreen({ onDone }: { onDone: () => void }) {
  const [progress, setProgress] = useState(0);
  const [fadeOut, setFadeOut] = useState(false);
  const [botPhoto, setBotPhoto] = useState<string | null>(null);
  const doneRef = useRef(false);

  useEffect(() => {
    fetch("/api/bot-photo")
      .then(r => r.ok ? r.json() : null)
      .then(d => { if (d?.url) setBotPhoto(d.url); })
      .catch(() => {});
  }, []);

  useEffect(() => {
    const duration = 2400;
    const interval = 30;
    const steps = duration / interval;
    let step = 0;
    const timer = setInterval(() => {
      step++;
      const p = Math.min(100, Math.round((step / steps) * 100));
      setProgress(p);
      if (p >= 100 && !doneRef.current) {
        doneRef.current = true;
        clearInterval(timer);
        setTimeout(() => {
          setFadeOut(true);
          setTimeout(onDone, 480);
        }, 200);
      }
    }, interval);
    return () => clearInterval(timer);
  }, [onDone]);

  const radius = 52;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (progress / 100) * circumference;

  return (
    <AnimatePresence>
      {!fadeOut ? (
        <motion.div
          key="splash"
          initial={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.48 }}
          className="fixed inset-0 z-[9999] flex flex-col items-center justify-center"
          style={{ background: "linear-gradient(170deg, hsl(222 28% 7%) 0%, hsl(201 60% 6%) 100%)" }}
        >
          {/* Background glow */}
          <div className="absolute inset-0 pointer-events-none">
            <div className="absolute top-1/3 left-1/2 -translate-x-1/2 -translate-y-1/2 w-80 h-80 rounded-full"
              style={{ background: "radial-gradient(circle, hsl(201 100% 46% / 0.15) 0%, transparent 70%)" }} />
          </div>

          <div className="relative flex flex-col items-center gap-6">
            {/* Ring + Photo/Icon */}
            <div className="relative w-32 h-32 flex items-center justify-center">
              <svg width="128" height="128" className="absolute inset-0" style={{ transform: "rotate(-90deg)" }}>
                {/* Track */}
                <circle
                  cx="64" cy="64" r={radius}
                  fill="none"
                  stroke="hsl(201 100% 46% / 0.12)"
                  strokeWidth="4"
                />
                {/* Progress arc */}
                <circle
                  cx="64" cy="64" r={radius}
                  fill="none"
                  stroke="hsl(201, 100%, 46%)"
                  strokeWidth="4"
                  strokeLinecap="round"
                  strokeDasharray={circumference}
                  strokeDashoffset={strokeDashoffset}
                  style={{
                    transition: "stroke-dashoffset 0.03s linear",
                    filter: "drop-shadow(0 0 6px hsl(201 100% 46% / 0.8))"
                  }}
                />
              </svg>

              {/* Center: bot photo or diamond */}
              <div className="relative w-20 h-20 rounded-full overflow-hidden flex items-center justify-center"
                style={{
                  background: "linear-gradient(135deg, hsl(201 60% 14%), hsl(222 28% 12%))",
                  border: "2px solid hsl(201 100% 46% / 0.3)",
                }}>
                {botPhoto ? (
                  <img src={botPhoto} alt="Bot" className="w-full h-full object-cover" />
                ) : (
                  <DiamondIcon className="w-10 h-10 text-primary diamond-float" />
                )}
              </div>
            </div>

            {/* App name */}
            <div className="flex flex-col items-center gap-1">
              <div className="text-3xl font-black tracking-tight text-white">TON FAMER</div>
              <div className="text-sm font-medium" style={{ color: "hsl(201 60% 65%)" }}>
                Watch · Invite · Earn TON
              </div>
            </div>

            {/* Progress text */}
            <div className="text-xs font-mono font-bold text-primary opacity-70">
              {progress}%
            </div>
          </div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}

// ── Airdrop Ended Screen ──────────────────────────────────────────────────────
function AirdropEndedScreen({
  channelUrl,
  isAdmin,
  onAdminBypass,
}: {
  channelUrl?: string | null;
  isAdmin?: boolean;
  onAdminBypass?: () => void;
}) {
  return (
    <div className="min-h-[100dvh] w-full bg-background flex flex-col items-center justify-center">
      <div className="w-full max-w-[428px] h-[100dvh] flex flex-col items-center justify-center relative p-8">
        <div className="absolute top-1/4 left-1/2 -translate-x-1/2 w-64 h-64 rounded-full blur-3xl pointer-events-none"
          style={{ background: "radial-gradient(circle, hsl(201 100% 46% / 0.1) 0%, transparent 70%)" }} />
        <div className="relative text-center">
          <div className="w-20 h-20 rounded-3xl flex items-center justify-center mx-auto mb-6"
            style={{ background: "hsl(201 100% 46% / 0.1)", border: "2px solid hsl(201 100% 46% / 0.2)" }}>
            <DiamondIcon className="w-10 h-10 text-primary" />
          </div>
          <h1 className="text-3xl font-black tracking-tight mb-3 text-foreground">Campaign Ended</h1>
          <p className="text-muted-foreground text-base mb-2 leading-relaxed">
            The <span className="text-primary font-semibold">Ton Famer</span> campaign has concluded.
          </p>
          <p className="text-muted-foreground text-sm mb-8">
            Thank you for participating! Stay tuned for future campaigns.
          </p>
          <div className="flex flex-col gap-3 items-center">
            {channelUrl && (
              <a
                href={channelUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 bg-primary text-primary-foreground font-bold px-6 py-3 rounded-xl hover:bg-primary/90 transition-colors"
                style={{ boxShadow: "0 0 24px -6px hsl(201 100% 46% / 0.7)" }}
              >
                <ExternalLink className="w-4 h-4" />
                Join Channel for Updates
              </a>
            )}
            {isAdmin && onAdminBypass && (
              <button
                onClick={onAdminBypass}
                className="inline-flex items-center gap-2 text-sm text-muted-foreground border border-border rounded-xl px-5 py-2.5 hover:bg-secondary transition-colors"
              >
                Open App <span className="text-xs opacity-60">(Admin only)</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

// ── Must Join Channels Screen ─────────────────────────────────────────────────
interface ChannelCheck {
  id: number;
  channelId: string;
  title: string;
  url: string;
  isJoined: boolean;
}

function MustJoinScreen({
  channels,
  onRecheck,
  isChecking,
}: {
  channels: ChannelCheck[];
  onRecheck: () => void;
  isChecking: boolean;
}) {
  return (
    <div className="min-h-[100dvh] w-full bg-background flex flex-col items-center justify-center">
      <div className="w-full max-w-[428px] h-[100dvh] flex flex-col items-center justify-center relative p-6">
        <div className="absolute top-1/4 left-1/2 -translate-x-1/2 w-72 h-72 rounded-full blur-3xl pointer-events-none"
          style={{ background: "radial-gradient(circle, hsl(201 100% 46% / 0.08) 0%, transparent 70%)" }} />
        <div className="relative w-full text-center">
          <div className="w-20 h-20 rounded-full flex items-center justify-center mx-auto mb-5"
            style={{ background: "hsl(201 100% 46% / 0.1)", border: "2px solid hsl(201 100% 46% / 0.25)" }}>
            <Users className="w-9 h-9 text-primary" />
          </div>
          <h1 className="text-2xl font-black tracking-tight mb-2">Join Our Channels</h1>
          <p className="text-muted-foreground text-sm mb-6 leading-relaxed">
            Join all channels below to access{" "}
            <span className="text-primary font-semibold">Ton Famer</span>.
          </p>

          <div className="space-y-3 mb-6 text-left">
            {channels.map((ch) => (
              <a
                key={ch.id}
                href={ch.url}
                target="_blank"
                rel="noopener noreferrer"
                className={cn(
                  "flex items-center gap-4 p-4 rounded-xl border transition-all",
                  ch.isJoined
                    ? "bg-emerald-500/5 border-emerald-500/30"
                    : "bg-card border-border hover:border-primary/40"
                )}
              >
                <div className={cn(
                  "w-10 h-10 rounded-full flex items-center justify-center shrink-0 text-lg font-bold",
                  ch.isJoined ? "bg-emerald-500/15 text-emerald-500" : "bg-primary/10 text-primary"
                )}>
                  {ch.isJoined ? <CheckCircle2 className="w-5 h-5" /> : "📢"}
                </div>
                <div className="flex-1 min-w-0">
                  <div className={cn("font-bold truncate", ch.isJoined && "text-emerald-400")}>
                    {ch.title}
                  </div>
                  <div className="text-xs text-muted-foreground truncate">{ch.channelId}</div>
                </div>
                {!ch.isJoined && <ExternalLink className="w-4 h-4 text-muted-foreground shrink-0" />}
              </a>
            ))}
          </div>

          <Button
            onClick={onRecheck}
            disabled={isChecking}
            className="w-full h-13 text-base font-bold bg-primary hover:bg-primary/90 text-primary-foreground"
            style={{ boxShadow: "0 0 24px -8px hsl(201 100% 46% / 0.7)" }}
          >
            {isChecking ? (
              <><Loader2 className="w-5 h-5 mr-2 animate-spin" /> Verifying...</>
            ) : (
              <><RefreshCw className="w-5 h-5 mr-2" /> I've Joined — Check Now</>
            )}
          </Button>
          <p className="text-xs text-muted-foreground mt-3">
            Tap all channel links above to join, then press check.
          </p>
        </div>
      </div>
    </div>
  );
}

// ── App Content (with guards) ─────────────────────────────────────────────────
function AppContent() {
  const { user } = useTelegram();
  const { data: settings } = useGetSettings();
  const [recheckKey, setRecheckKey] = useState(0);
  const [isRechecking, setIsRechecking] = useState(false);
  const [adminBypassed, setAdminBypassed] = useState(false);
  const [splashDone, setSplashDone] = useState(false);

  const isAdmin = !!user?.id && ADMIN_IDS.has(String(user.id));

  const { data: channelCheck, refetch: refetchCheck } = useQuery({
    queryKey: ["channels-check", user?.id, recheckKey],
    queryFn: async () => {
      if (!user?.id) return { allJoined: true, channels: [] };
      const res = await fetch(`/api/channels/check?telegramId=${user.id}`);
      if (!res.ok) return { allJoined: true, channels: [] };
      return res.json() as Promise<{ allJoined: boolean; channels: ChannelCheck[] }>;
    },
    enabled: !!user?.id,
    staleTime: 10_000,
  });

  const handleRecheck = async () => {
    setIsRechecking(true);
    await refetchCheck();
    setIsRechecking(false);
  };

  if (!splashDone) {
    return <SplashScreen onDone={() => setSplashDone(true)} />;
  }

  if (settings?.airdropEnded && !adminBypassed) {
    return (
      <AirdropEndedScreen
        channelUrl={settings.airdropChannel}
        isAdmin={isAdmin}
        onAdminBypass={() => setAdminBypassed(true)}
      />
    );
  }

  if (channelCheck && !channelCheck.allJoined) {
    return (
      <MustJoinScreen
        channels={channelCheck.channels}
        onRecheck={handleRecheck}
        isChecking={isRechecking}
      />
    );
  }

  return (
    <Layout>
      <Switch>
        <Route path="/" component={Home} />
        <Route path="/tasks" component={Tasks} />
        <Route path="/gift" component={Gift} />
        <Route path="/history" component={History} />
        <Route path="/withdraw" component={Withdraw} />
        <Route path="/leaderboard" component={Leaderboard} />
        <Route path="/admin" component={Admin} />
        <Route component={NotFound} />
      </Switch>
    </Layout>
  );
}

// ── Root ──────────────────────────────────────────────────────────────────────
function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TelegramProvider>
        <TooltipProvider>
          <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, "")}>
            <AppContent />
          </WouterRouter>
          <Toaster />
        </TooltipProvider>
      </TelegramProvider>
    </QueryClientProvider>
  );
}

export default App;

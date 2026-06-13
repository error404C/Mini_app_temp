import React from "react";
import { Link, useLocation } from "wouter";
import { Home, Wallet, Users, ListTodo, ShieldAlert } from "lucide-react";
import { cn } from "@/lib/utils";
import { useTelegram } from "@/lib/telegram";

const ADMIN_IDS: Set<string> = new Set([
  import.meta.env.VITE_ADMIN_TELEGRAM_ID as string,
  ...(import.meta.env.VITE_EXTRA_ADMIN_IDS as string || "")
    .split(",")
    .map((s: string) => s.trim())
    .filter(Boolean),
]);

function DiamondIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className}>
      <path d="M12 2L2 9l10 13L22 9 12 2zm0 2.8L19.5 9.5 12 19.2 4.5 9.5 12 4.8z" opacity="0.3"/>
      <path d="M12 2L2 9h20L12 2zM2 9l10 13L22 9H2z"/>
    </svg>
  );
}

export const Layout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [location] = useLocation();
  const { user } = useTelegram();
  const isAdmin = !!user?.id && ADMIN_IDS.has(String(user.id));

  const leftItems = [
    { href: "/", icon: Home, label: "Earn" },
    { href: "/tasks", icon: ListTodo, label: "Tasks" },
  ];

  const rightItems = [
    { href: "/withdraw", icon: Wallet, label: "Withdraw" },
    { href: "/leaderboard", icon: Users, label: "Refer" },
    ...(isAdmin ? [{ href: "/admin", icon: ShieldAlert, label: "Admin" }] : []),
  ];

  const isDiamondActive = location === "/gift";

  return (
    <div className="min-h-[100dvh] w-full bg-background flex flex-col items-center">
      <div className="w-full max-w-[428px] h-[100dvh] flex flex-col relative overflow-hidden shadow-2xl">
        <main className="flex-1 overflow-y-auto pb-24">
          {children}
        </main>

        <nav className="absolute bottom-0 w-full bg-card/95 backdrop-blur-xl border-t border-border flex items-end h-20 z-50 px-1 pb-2">
          {/* Left items */}
          {leftItems.map((item) => {
            const isActive = location === item.href || (item.href !== "/" && location.startsWith(item.href));
            return (
              <Link
                key={item.href}
                href={item.href}
                className="flex-1 flex flex-col items-center justify-center gap-0.5 py-2 h-full"
                data-testid={`nav-${item.label.toLowerCase()}`}
              >
                <item.icon
                  className={cn(
                    "w-5 h-5 transition-all duration-200",
                    isActive ? "text-primary scale-110" : "text-muted-foreground"
                  )}
                />
                <span className={cn(
                  "text-[9px] font-medium transition-colors leading-tight",
                  isActive ? "text-primary" : "text-muted-foreground"
                )}>
                  {item.label}
                </span>
              </Link>
            );
          })}

          {/* Center Diamond Tab */}
          <div className="flex-1 flex flex-col items-center justify-end pb-1 relative" style={{ minWidth: 72 }}>
            <Link
              href="/gift"
              className="flex flex-col items-center gap-0.5"
              data-testid="nav-diamond"
            >
              <div
                className={cn(
                  "w-14 h-14 rounded-2xl flex items-center justify-center transition-all duration-300 -mt-7 shadow-lg border",
                  isDiamondActive
                    ? "bg-primary border-primary/50 glow-pulse scale-110"
                    : "bg-primary/90 border-primary/40 shadow-[0_0_20px_-4px_hsl(201_100%_46%/0.7)]"
                )}
              >
                <DiamondIcon className="w-7 h-7 text-white" />
              </div>
              <span className={cn(
                "text-[9px] font-semibold transition-colors leading-tight mt-0.5",
                isDiamondActive ? "text-primary" : "text-muted-foreground"
              )}>
                Diamond
              </span>
            </Link>
          </div>

          {/* Right items */}
          {rightItems.map((item) => {
            const isActive = location === item.href || (item.href !== "/" && location.startsWith(item.href));
            return (
              <Link
                key={item.href}
                href={item.href}
                className="flex-1 flex flex-col items-center justify-center gap-0.5 py-2 h-full"
                data-testid={`nav-${item.label.toLowerCase()}`}
              >
                <item.icon
                  className={cn(
                    "w-5 h-5 transition-all duration-200",
                    isActive ? "text-primary scale-110" : "text-muted-foreground"
                  )}
                />
                <span className={cn(
                  "text-[9px] font-medium transition-colors leading-tight",
                  isActive ? "text-primary" : "text-muted-foreground"
                )}>
                  {item.label}
                </span>
              </Link>
            );
          })}
        </nav>
      </div>
    </div>
  );
};

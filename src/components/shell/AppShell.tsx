import { Link } from "@tanstack/react-router";
import { UserMenu } from "@/components/UserMenu";
import { AdminBadge } from "@/components/admin/AdminBadge";
import { NotificationsBell } from "@/components/notifications/NotificationsBell";
import { BottomTabs } from "./BottomTabs";
import { AccountPrompts } from "@/components/AccountPrompts";
import logoUrl from "@/assets/logo.webp";
import { Play } from "@/components/icons";
import type { ReactNode } from "react";

interface AppShellProps {
  children: ReactNode;
  showPlayCta?: boolean;
  showTopBar?: boolean;
}

export function AppShell({ children, showPlayCta = false, showTopBar = true }: AppShellProps) {
  return (
    <div className="min-h-screen text-foreground">
      {showTopBar && (
        <header className="sticky top-0 z-30 border-b border-foreground/10 bg-background/60 backdrop-blur-xl">
          <div className="max-w-3xl mx-auto px-3 h-16 flex items-center justify-between gap-2">
            <Link to="/" className="group flex min-w-0 flex-1 items-center gap-2 sm:gap-3">
              <img src={logoUrl} alt="Prism Chess" width={44} height={44} className="h-9 w-9 shrink-0 sm:h-11 sm:w-11" />
              <span className="flex min-w-0 flex-col leading-tight">
                <span className="font-display whitespace-nowrap text-[13px] font-bold tracking-[0.08em] uppercase text-foreground sm:text-lg sm:tracking-[0.22em]">
                  Prism Chess
                </span>
                <span className="hidden font-display text-[10px] tracking-[0.28em] uppercase text-foreground/55 sm:block">
                  Design your own chess
                </span>
              </span>
            </Link>
            <div className="flex shrink-0 items-center gap-1 sm:gap-2">
              <NotificationsBell />
              <AdminBadge />
              <UserMenu />
            </div>
          </div>
        </header>
      )}

      <main className={`max-w-3xl mx-auto px-3 sm:px-4 pt-3 ${showPlayCta ? "pb-40" : "pb-24"}`}>
        <AccountPrompts />
        {children}
      </main>

      {showPlayCta && (
        <div className="fixed left-0 right-0 bottom-14 z-30 pointer-events-none">
          <div className="max-w-3xl mx-auto px-0 sm:px-4 pointer-events-auto">
            <Link
              to="/lobby"
              className="prism-main flex h-14 items-center justify-center gap-2 sm:rounded-sm"
            >
              <Play className="h-6 w-6" />
              <span className="font-display font-bold text-base tracking-[0.22em] uppercase">
                Play
              </span>
            </Link>
          </div>
        </div>
      )}

      <BottomTabs />
    </div>
  );
}

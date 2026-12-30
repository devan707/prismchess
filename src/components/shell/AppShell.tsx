import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import logoUrl from "@/assets/logo-small.webp";
import wordmarkUrl from "@/assets/wordmark.webp";
import wordmarkLightUrl from "@/assets/wordmark-light.svg";
import { AccountPrompts } from "@/components/AccountPrompts";
import { AdminBadge } from "@/components/admin/AdminBadge";
import { Play } from "@/components/icons";
import { LetterAfterFirstGame } from "@/components/intro/Intro";
import { NotificationsBell } from "@/components/notifications/NotificationsBell";
import { DeviceAnswerCard } from "@/components/support/DeviceAnswers";
import { UserMenu } from "@/components/UserMenu";
import { cn } from "@/lib/utils";
import { BottomTabs, TopTabs } from "./BottomTabs";
import { BackArrow, BAR, PageBar, SITE_BAR } from "./PageBar";
import { ThemeSwitch } from "./ThemeChoice";

/** `cards` is for pages of cards and games: a column on a phone, and wide on a computer.
 *  A page to read stays `normal`, so its lines don't get too long.
 *  From `lg` (1024 px) on it's a computer: the menu sits in the top bar and the tabs are gone. */
const WIDTHS = { narrow: "max-w-xl", normal: "max-w-3xl", cards: "max-w-3xl lg:max-w-6xl", wide: "max-w-5xl", full: "max-w-7xl" };
/** The top bar keeps one width on a computer, so the menu stays put from page to page. */
const BAR_WIDTHS = { narrow: "max-w-xl lg:max-w-6xl", normal: "max-w-3xl lg:max-w-6xl", cards: "max-w-3xl lg:max-w-6xl", wide: "max-w-5xl lg:max-w-6xl", full: "max-w-7xl" };

/** `tight`: something else is in the bar too. On a phone the name gets smaller then, and gives way
 *  when there's no room for all of it. */
function Logo({ tight }: { tight?: boolean }) {
  return (
    <Link to="/" className={cn("flex min-w-0 flex-1 items-center gap-2 sm:gap-3", tight && "max-sm:h-9 max-sm:flex-wrap max-sm:content-start max-sm:overflow-hidden")}>
      <img src={logoUrl} alt="" width={40} height={40} className="h-9 w-9 shrink-0 sm:h-10 sm:w-10" />
      {/* The title from the loading screen: silver, and on a light page plain dark outlines, set a bit wider, with a soft shadow. */}
      <img src={wordmarkUrl} alt="Prism Chess" width={480} height={78} className={cn("h-auto min-w-0 sm:w-48 light:hidden", tight ? "w-20 max-sm:my-3" : "w-32")} />
      <img src={wordmarkLightUrl} alt="Prism Chess" width={480} height={71} className={cn("h-auto min-w-0 sm:w-52 sm:drop-shadow-[0_1.6px_1.6px_#18182461] dark:hidden", tight ? "w-[5.5rem] drop-shadow-[0_0.9px_0.9px_#1818245c] max-sm:my-3" : "w-[8.75rem] drop-shadow-[0_1.3px_1.3px_#1818245c]")} />
    </Link>
  );
}

interface AppShellProps {
  children: ReactNode;
  /** The page's name. On a tab page it sits under the logo bar. */
  title?: string;
  /** A page inside a tab: a back arrow and the title replace the logo. The value
   *  is where the arrow goes when there is nothing to go back to. */
  back?: string;
  /** One plain sentence under the title. */
  intro?: ReactNode;
  /** Buttons at the right end of the bar, on a page with `back`. */
  actions?: ReactNode;
  /** Something that only this tab page needs in its top bar, such as the chest on Create. */
  tools?: ReactNode;
  width?: keyof typeof WIDTHS;
  /** The large Play button above the tabs. A computer has no tabs, so Home shows it in the page there. */
  showPlayCta?: boolean;
  /** The dark and light switch in the top bar. Home has it; the full choice is on More and the profile. */
  themeSwitch?: boolean;
  /** Asks a player to finish their account or about news. Only on the tab pages,
   *  unless told otherwise. */
  prompts?: boolean;
  className?: string;
}

/** The frame around every screen except a running game: a bar at the top, the
 *  page, and the five tabs. */
export function AppShell({ children, title, back, intro, actions, tools, width = "normal", showPlayCta = false, themeSwitch = false, prompts = !back, className }: AppShellProps) {
  const max = WIDTHS[width];
  // The editors fill the screen, so their name stays in the bar.
  const named = !!back && !!title && width !== "full";
  return (
    <div className="min-h-dvh text-foreground [--bar:calc(3.5rem+env(safe-area-inset-top))]">
      {back ? (
        <PageBar title={title} back={back} width={BAR_WIDTHS[width]} site={{ logo: <Logo />, menu: <TopTabs /> }} named={named}>
          {actions ?? <><NotificationsBell /><AdminBadge /><UserMenu /></>}
        </PageBar>
      ) : (
        <header className={BAR}>
          <div className={`mx-auto flex h-14 items-center justify-between gap-2 px-3 ${BAR_WIDTHS[width]} ${SITE_BAR}`}>
            <Logo tight={!!tools} />
            <TopTabs />
            <div className="flex shrink-0 items-center gap-1 sm:gap-2 lg:justify-self-end">
              {tools}
              {themeSwitch && <ThemeSwitch />}
              <NotificationsBell />
              <AdminBadge />
              <UserMenu />
            </div>
          </div>
        </header>
      )}

      <main
        className={cn(
          "mx-auto px-3 pt-4 sm:px-4",
          max,
          showPlayCta ? "pb-[calc(9rem+env(safe-area-inset-bottom))]" : "pb-[calc(5.5rem+env(safe-area-inset-bottom))]",
          "lg:pb-16",
          className,
        )}
      >
        {prompts && <AccountPrompts />}
        {prompts && <LetterAfterFirstGame />}
        {prompts && <DeviceAnswerCard />}
        {named && (
          <div className="-ml-3 mb-3 hidden items-center lg:flex">
            <BackArrow to={back} />
            <h1 className="title-page min-w-0 [overflow-wrap:anywhere]">{title}</h1>
          </div>
        )}
        {title && !back && <h1 className={cn("title-page", intro ? "mb-1" : "mb-4")}>{title}</h1>}
        {intro && <p className="mb-4 px-1 text-sm text-muted-foreground">{intro}</p>}
        {children}
      </main>

      {showPlayCta && (
        <div className="fixed inset-x-0 bottom-[calc(3.5rem+env(safe-area-inset-bottom))] z-30 lg:hidden">
          <div className="mx-auto max-w-3xl sm:px-4">
            <Link to="/lobby" className="prism-main flex h-14 items-center justify-center gap-2 sm:rounded-sm max-sm:light:[box-shadow:inset_0_1.5px_var(--prism-ink),inset_0_-1.5px_var(--prism-ink)]!">
              <Play className="h-6 w-6" />
              <span className="font-display text-base font-bold uppercase tracking-[0.22em]">Play</span>
            </Link>
          </div>
        </div>
      )}

      <BottomTabs />
    </div>
  );
}

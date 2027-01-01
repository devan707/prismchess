import { useState, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import logo from "@/assets/logo-small.webp";
import wordmarkLight from "@/assets/wordmark-light.svg";
import wordmark from "@/assets/wordmark.webp";
import { Hammer, Home, Menu, MessageSquare, Swords } from "@/components/icons";
import { NotificationsBell } from "@/components/notifications/NotificationsBell";
import { BAR, SITE_BAR } from "@/components/shell/PageBar";
import { ThemeSwitch } from "@/components/shell/ThemeChoice";
import { UserMenu } from "@/components/UserMenu";
import { Sheet, SheetContent, SheetDescription, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { REALMS } from "@/quests/realms";

/** The tabs as they'd be: Home is the feed, and Community is the Forum. */
const TABS = [
  { to: "/home-feed", label: "Home", icon: Home },
  { to: "/lobby", label: "Play", icon: Swords },
  { to: "/create", label: "Create", icon: Hammer },
  { to: "/forum", label: "Forum", icon: MessageSquare },
] as const;

const look = (on: boolean) => `relative flex items-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring ${on ? "text-primary" : "text-muted-foreground hover:text-foreground"}`;

/** The app's frame for the mock-up alone, so the real tabs stay as they are. */
export function MockShell({ children, onSearch }: { children: ReactNode; onSearch: () => void }) {
  const [drawer, setDrawer] = useState(false);
  const row = "flex min-h-11 w-full items-center border-b border-border/50 text-left text-sm text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";
  return (
    <div className="min-h-dvh text-foreground [--bar:calc(3.5rem+env(safe-area-inset-top))]">
      <header className={BAR}>
        <div className={`mx-auto flex h-14 max-w-3xl items-center justify-between gap-2 px-3 lg:max-w-6xl ${SITE_BAR}`}>
          <div className="flex min-w-0 flex-1 items-center gap-1 lg:gap-2">
          <Sheet open={drawer} onOpenChange={setDrawer}>
            <SheetTrigger asChild><button type="button" aria-label="Open navigation" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-md text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"><Menu className="h-5 w-5" /></button></SheetTrigger>
            <SheetContent side="left" className="overflow-y-auto motion-reduce:animate-none motion-reduce:transition-none">
              <SheetTitle>Explore Prism Chess</SheetTitle>
              <SheetDescription className="mt-2">Jump somewhere, or search this Home feed.</SheetDescription>
              <nav aria-label="Explore" className="mt-5" onClick={() => setDrawer(false)}>
                <button type="button" className={row} onClick={onSearch}>Search the feed</button>
                <Link to="/realms/$id" params={{ id: REALMS[0].id }} className={row}>Dark Prism</Link>
                <Link to="/leaderboard" className={row}>Leaderboard</Link>
                <Link to="/forum" search={{ section: "showcase" }} className={row}>Showcase</Link>
                <Link to="/pieces" className={row}>All pieces</Link>
                <Link to="/help" className={row}>Help &amp; support</Link>
                <Link to="/more" className={row}>Feedback &amp; more options</Link>
                <Link to="/" className={row}>See Home today</Link>
              </nav>
            </SheetContent>
          </Sheet>
          <Link to="/home-feed" className="flex min-w-0 items-center gap-2 sm:gap-3">
            <img src={logo} alt="" width={40} height={40} className="h-9 w-9 shrink-0 sm:h-10 sm:w-10" />
            <img src={wordmark} alt="Prism Chess" width={480} height={78} className="h-auto w-32 min-w-0 sm:w-48 light:hidden" />
            <img src={wordmarkLight} alt="Prism Chess" width={480} height={71} className="h-auto w-[8.75rem] min-w-0 sm:w-52 dark:hidden" />
          </Link>
          </div>
          <nav aria-label="Main" className="hidden h-14 lg:flex">
            {TABS.map(({ to, label, icon: Icon }, i) => (
              <Link key={to} to={to} className={`${look(i === 0)} gap-2 px-3 text-sm font-semibold xl:px-4`}>
                <Icon className="h-5 w-5" /> {label}
                {i === 0 && <span aria-hidden className="absolute inset-x-0 -bottom-px h-0.5 bg-(image:--prism-line)" />}
              </Link>
            ))}
          </nav>
          <div className="flex shrink-0 items-center gap-1 sm:gap-2 lg:justify-self-end"><ThemeSwitch /><NotificationsBell /><UserMenu /></div>
        </div>
      </header>
      <main className="mx-auto max-w-3xl px-3 pb-[calc(5.5rem+env(safe-area-inset-bottom))] sm:px-4 lg:max-w-6xl lg:pb-16">{children}</main>
      <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-40 border-t border-foreground/10 bg-background/85 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl lg:hidden">
        <div className="mx-auto grid max-w-3xl grid-cols-4">
          {TABS.map(({ to, label, icon: Icon }, i) => (
            <Link key={to} to={to} className={`${look(i === 0)} h-14 flex-col justify-center gap-0.5`}>
              {i === 0 && <span aria-hidden className="absolute inset-x-0 -top-px h-0.5 bg-(image:--prism-line)" />}
              <Icon className="h-5 w-5" /><span className="text-[11px] font-semibold tracking-wide">{label}</span>
            </Link>
          ))}
        </div>
      </nav>
    </div>
  );
}

import { Link, useRouterState } from "@tanstack/react-router";
import { Home, Swords, Hammer, MessageSquare } from "@/components/icons";

const TABS = [
  { to: "/" as const, label: "Home", icon: Home },
  { to: "/lobby" as const, label: "Play", icon: Swords },
  { to: "/create" as const, label: "Create", icon: Hammer },
  { to: "/forum" as const, label: "Forum", icon: MessageSquare },
];

/** More has no tab of its own. It's in the side menu. */
type Tab = (typeof TABS)[number]["to"] | "/more";

/** Which tab a page belongs to, so the tabs always show where you are. The first match wins. */
const INSIDE: [RegExp, Tab][] = [
  [/^\/(lobby|start|chess|variants|multiplayer|v)(\/|$)/, "/lobby"],
  [/^\/(create|make|sandbox)(\/|$)|^\/pieces\/(new|[^/]+\/edit)$/, "/create"],
  [/^\/forum(\/|$)/, "/forum"],
  [/^\/(discover|pieces|g)(\/|$)/, "/"],
  [/^\/(more|friends|messages|history|profile|u|help|about|terms|house-rules|privacy|email|badges?|points|admin|answers)(\/|$)/, "/more"],
];

export function tabFor(pathname: string): Tab | null {
  const path = pathname.replace(/\/+$/, "") || "/";
  if (path === "/") return "/";
  return INSIDE.find(([test]) => test.test(path))?.[1] ?? null;
}

const useTab = () => useRouterState({ select: (s) => tabFor(s.location.pathname) });

/** The same four in the top bar, on a computer. BottomTabs hides there. */
export function TopTabs() {
  const current = useTab();
  return (
    <nav aria-label="Main" className="hidden h-14 lg:flex">
      {TABS.map(({ to, label, icon: Icon }) => {
        const on = current === to;
        return (
          <Link
            key={to}
            to={to}
            aria-current={on ? "page" : undefined}
            className={`relative flex items-center gap-2 px-3 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring xl:px-4 ${
              on ? "text-primary" : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <Icon className="h-5 w-5" />
            {label}
            {on && <span aria-hidden className="absolute inset-x-0 -bottom-px h-0.5 bg-(image:--prism-line)" />}
          </Link>
        );
      })}
    </nav>
  );
}

export function BottomTabs() {
  const current = useTab();
  return (
    <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-40 border-t border-foreground/10 bg-background/85 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl lg:hidden">
      <div className="mx-auto grid max-w-3xl grid-cols-4">
        {TABS.map(({ to, label, icon: Icon }) => {
          const on = current === to;
          return (
            <Link
              key={to}
              to={to}
              aria-current={on ? "page" : undefined}
              className={`relative flex h-14 flex-col items-center justify-center gap-0.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring ${
                on ? "text-primary" : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {on && <span aria-hidden className="absolute inset-x-0 -top-px h-0.5 bg-(image:--prism-line)" />}
              <Icon className="h-5 w-5" />
              <span className="text-[11px] font-semibold tracking-wide">{label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}

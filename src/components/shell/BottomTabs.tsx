import { Link, useRouterState } from "@tanstack/react-router";
import { Home, Swords, Hammer, Compass, Menu } from "@/components/icons";

const TABS = [
  { to: "/" as const, label: "Home", icon: Home },
  { to: "/lobby" as const, label: "Play", icon: Swords },
  { to: "/create" as const, label: "Create", icon: Hammer },
  { to: "/discover" as const, label: "Discover", icon: Compass },
  { to: "/more" as const, label: "More", icon: Menu },
];

/** Pages that belong to a tab without being its own address. */
const INSIDE: Record<string, string> = { "/chess": "/lobby", "/variants": "/lobby" };

export function BottomTabs() {
  const inside = useRouterState({ select: (s) => INSIDE[s.location.pathname.replace(/\/+$/, "")] });
  return (
    <nav className="fixed bottom-0 inset-x-0 z-40 border-t border-foreground/10 bg-background/80 backdrop-blur-xl">
      <div className="max-w-3xl mx-auto grid grid-cols-5">
        {TABS.map(({ to, label, icon: Icon }) => (
          <Link
            key={to}
            to={to}
            activeOptions={{ exact: to === "/" }}
            data-status={inside === to ? "active" : undefined}
            className="group relative flex flex-col items-center justify-center py-2.5 gap-0.5 text-muted-foreground data-[status=active]:text-primary transition-colors"
          >
            <span aria-hidden className="absolute inset-x-0 -top-px h-0.5 bg-(image:--prism-line) opacity-0 group-data-[status=active]:opacity-100" />
            <Icon className="h-5 w-5" />
            <span className="text-[10px] font-semibold tracking-wide">{label}</span>
          </Link>
        ))}
      </div>
    </nav>
  );
}

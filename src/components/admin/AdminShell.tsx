import { Link, useRouterState } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { useState, type ComponentProps } from "react";
import { toast } from "sonner";
import { Bot, Crown, Flag, History, ImagePlus, Megaphone, Menu as MenuIcon, RefreshCw, ScrollText, Shield, Users } from "@/components/icons";
import { AppShell } from "@/components/shell/AppShell";
import { ask } from "@/components/ui/ask";
import { Sheet, SheetContent, SheetDescription, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { useIsAdmin } from "@/hooks/useIsAdmin";
import { adminPurgeStaleChallenges } from "@/lib/admin.functions";
import { deskCount } from "@/lib/desk.functions";
import { cn } from "@/lib/utils";

/** Everything staff can open, in one list. `admin`: moderators don't have it. */
const GROUPS = [
  { name: "Today", items: [
    { to: "/admin", label: "Needs you", icon: Shield, admin: true },
    { to: "/admin/reports", label: "Reports and messages", icon: Flag },
    { to: "/admin/art", label: "Pictures", icon: ImagePlus },
  ] },
  { name: "Community", items: [
    { to: "/admin/users", label: "Players", icon: Users, admin: true },
    { to: "/admin/content", label: "Games and pieces", icon: Crown },
    { to: "/admin/announcements", label: "Announcements", icon: Megaphone },
    { to: "/admin/npcs", label: "NPCs", icon: Bot, admin: true },
  ] },
  { name: "Keeping track", items: [
    { to: "/admin/stats", label: "Numbers", icon: ScrollText },
    { to: "/admin/audit", label: "Staff log", icon: History },
  ] },
] as const;

const row = "flex min-h-11 w-full cursor-pointer items-center gap-3 rounded-lg px-3 text-left text-sm font-medium transition hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

function useMenu() {
  const { isAdmin } = useIsAdmin();
  const path = useRouterState({ select: (s) => s.location.pathname.replace(/\/$/, "") });
  const read = useServerFn(deskCount), purge = useServerFn(adminPurgeStaleChallenges);
  const { data } = useQuery({ queryKey: ["desk-count"], queryFn: () => read(), staleTime: 60_000, retry: false, enabled: isAdmin });
  const groups = GROUPS.map((g) => ({ name: g.name, items: g.items.filter((i) => isAdmin || !("admin" in i)) })).filter((g) => g.items.length);
  const isHere = (to: string) => (to === "/admin" ? path === to : path === to || path.startsWith(`${to}/`));
  const clear = async () => {
    if (!(await ask({ title: "Clear old open games?", line: "Challenges that nobody joined in time go away. Games being played stay.", yes: "Clear them" }))) return;
    try {
      const r = await purge({});
      toast.success(r.count === 1 ? "Cleared 1 old game" : `Cleared ${r.count} old games`);
    } catch (e) { toast.error(e instanceof Error ? e.message : "Couldn't clear them"); }
  };
  return { groups, isHere, clear, waiting: data?.count ?? 0 };
}
type Menu = ReturnType<typeof useMenu>;

function List({ menu: { groups, clear, waiting } }: { menu: Menu }) {
  return (
    <>
      {groups.map((g) => (
        <div key={g.name} className="mb-3">
          <p className="px-3 pb-1 text-xs font-medium text-muted-foreground">{g.name}</p>
          <ul>{g.items.map(({ to, label, icon: Icon }) => (
            <li key={to}>
              <Link to={to} activeOptions={{ exact: to === "/admin", includeSearch: false }} className={cn(row, "text-muted-foreground hover:text-foreground data-[status=active]:bg-accent data-[status=active]:text-foreground")}>
                <Icon aria-hidden className="h-4 w-4 shrink-0" /><span className="min-w-0 flex-1">{label}</span>
                {to === "/admin" && waiting > 0 && <span className="rounded-full bg-destructive px-2 text-xs font-semibold tabular-nums text-destructive-foreground">{waiting}<span className="sr-only"> waiting</span></span>}
              </Link>
            </li>
          ))}</ul>
        </div>
      ))}
      <p className="px-3 pb-1 text-xs font-medium text-muted-foreground">Clean up</p>
      <button type="button" onClick={() => void clear()} className={cn(row, "text-muted-foreground hover:text-foreground")}><RefreshCw aria-hidden className="h-4 w-4 shrink-0" />Clear old open games</button>
    </>
  );
}

/** Every staff page: the same menu beside it on a computer, and in a side drawer on a phone. */
export function AdminShell({ children, ...page }: Omit<ComponentProps<typeof AppShell>, "width">) {
  const menu = useMenu(), { waiting } = menu, [open, setOpen] = useState(false);
  const here = menu.groups.flatMap((g) => [...g.items]).find((i) => menu.isHere(i.to));
  return (
    <AppShell {...page} width="cards">
      <div className="lg:grid lg:grid-cols-[14rem_minmax(0,1fr)] lg:items-start lg:gap-6">
        <nav aria-label="Admin" className="prism-panel sticky top-[calc(var(--bar)+1rem)] hidden rounded-xl border p-2 lg:block"><List menu={menu} /></nav>
        <div className="mb-4 lg:hidden">
          <Sheet open={open} onOpenChange={setOpen}>
            <SheetTrigger asChild>
              <button type="button" className={cn(row, "prism-panel border")}>
                <MenuIcon aria-hidden className="h-5 w-5 shrink-0" /><span className="min-w-0 flex-1 truncate">Admin menu{here && <span className="text-muted-foreground"> · {here.label}</span>}</span>
                {waiting > 0 && here?.to !== "/admin" && <span className="rounded-full bg-destructive px-2 text-xs font-semibold tabular-nums text-destructive-foreground">{waiting}<span className="sr-only"> waiting</span></span>}
              </button>
            </SheetTrigger>
            <SheetContent side="left" className="w-[18rem] max-w-[85vw] overflow-y-auto p-3 motion-reduce:animate-none motion-reduce:transition-none">
              <SheetTitle className="px-3 pt-1">Admin</SheetTitle>
              <SheetDescription className="sr-only">Every staff page</SheetDescription>
              <nav aria-label="Admin" className="mt-4" onClick={(e) => { if ((e.target as Element).closest("a")) setOpen(false); }}><List menu={menu} /></nav>
            </SheetContent>
          </Sheet>
        </div>
        <div className="min-w-0">{children}</div>
      </div>
    </AppShell>
  );
}

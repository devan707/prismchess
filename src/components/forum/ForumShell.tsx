import { useState, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { HouseRulesLink } from "@/components/HouseRulesLink";
import { BookOpen, ChevronRight, Gamepad2, LifeBuoy, Megaphone, MessagesSquare, PanelLeft, Plus, Sparkles, Star, type LucideIcon } from "@/components/icons";
import { AppShell } from "@/components/shell/AppShell";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { forumSections } from "@/lib/forum.functions";
import { FORUM_SECTIONS, startIn, type ForumSection, type SectionCounts } from "@/lib/forum-sections";
import { short } from "@/lib/post";

export const SECTION_ICONS: Record<ForumSection, LucideIcon> = { general: MessagesSquare, showcase: Star, moments: Gamepad2, help: LifeBuoy, "dark-prism": BookOpen, updates: Megaphone };

const row = "flex min-h-12 w-full items-center gap-3 rounded-lg px-2.5 py-1.5 text-left transition hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring aria-[current=page]:bg-accent";

/** Every topic, with what it's for and how many threads it has. */
function Topics({ here, counts }: { here?: ForumSection | "latest"; counts?: SectionCounts }) {
  return (
    <>
      <Link to="/forum" activeOptions={{ exact: true, includeSearch: true }} aria-current={here === "latest" ? "page" : undefined} className={row}>
        <Sparkles aria-hidden className="h-[1.125rem] w-[1.125rem] shrink-0 text-muted-foreground" />
        <span className="min-w-0 flex-1 text-sm font-medium">Latest from everyone</span>
      </Link>
      <h2 className="px-2.5 pb-1 pt-3 font-body text-xs font-medium tracking-normal text-muted-foreground">Topics</h2>
      <ul>
        {FORUM_SECTIONS.map(({ value, label, line }) => {
          const Icon = SECTION_ICONS[value], n = counts?.[value]?.threads ?? 0;
          return (
            <li key={value}>
              <Link to="/forum" search={{ section: value }} activeOptions={{ exact: true, includeSearch: true }} aria-current={here === value ? "page" : undefined} className={row}>
                <Icon aria-hidden className="h-[1.125rem] w-[1.125rem] shrink-0 text-muted-foreground" />
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-medium">{label}</span>
                  <span className="block text-xs leading-snug text-muted-foreground">{line}</span>
                </span>
                {counts && <span className="shrink-0 text-xs tabular-nums text-muted-foreground">{short(n)}<span className="sr-only"> {n === 1 ? "thread" : "threads"}</span></span>}
              </Link>
            </li>
          );
        })}
      </ul>
      <p className="mt-2 border-t px-2.5 pt-3 text-xs text-muted-foreground"><HouseRulesLink /></p>
    </>
  );
}

/** The frame of the whole forum: its topics beside the page on a computer, and in a side drawer on a phone. */
export function ForumShell({ here, counts: first, back, children }: {
  /** The topic that's open, or the one the open thread is in. */
  here?: ForumSection | "latest";
  counts?: SectionCounts | null;
  /** On a thread's own page. */
  back?: boolean;
  children: ReactNode;
}) {
  const read = useServerFn(forumSections);
  const { data: counts } = useQuery({ queryKey: ["forum-sections"], queryFn: () => read(), staleTime: 60_000, ...(first ? { initialData: first } : {}) });
  const [open, setOpen] = useState(false);
  const name = here && here !== "latest" ? FORUM_SECTIONS.find((s) => s.value === here)?.label : undefined;
  const Here = here && here !== "latest" ? SECTION_ICONS[here] : undefined;
  const start = <Button asChild className={back ? "hidden h-11 w-full lg:inline-flex" : "h-11 shrink-0"}><Link to="/forum/new" search={startIn(here)}><Plus /> {here === "showcase" ? "Show your game" : "New thread"}</Link></Button>;
  return (
    <AppShell title="Forum" width="cards" {...(back ? { back: "/forum" } : { aside: start })}>
      <div className="lg:grid lg:grid-cols-[16rem_minmax(0,1fr)] lg:items-start lg:gap-7">
        <div className="sticky top-[calc(var(--bar)+1rem)] hidden space-y-3 lg:block">
          {back && start}
          <nav aria-label="Forum topics" className="prism-panel rounded-xl border p-2"><Topics here={here} counts={counts} /></nav>
        </div>
        <div className="mb-3 lg:hidden">
          <Sheet open={open} onOpenChange={setOpen}>
            <SheetTrigger asChild>
              <button type="button" className="prism-panel flex h-11 w-full cursor-pointer items-center gap-2.5 rounded-lg border px-3 text-left text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                <PanelLeft aria-hidden className="h-5 w-5 shrink-0 text-muted-foreground" />
                <span className="text-muted-foreground">Topics</span>
                <span className="ml-auto flex min-w-0 items-center gap-1.5 font-medium">{Here && <Here aria-hidden className="h-4 w-4 shrink-0 text-muted-foreground" />}<span className="truncate">{name ?? "Latest"}</span><ChevronRight aria-hidden className="h-4 w-4 shrink-0 text-muted-foreground" /></span>
              </button>
            </SheetTrigger>
            <SheetContent side="left" className="w-[19rem] max-w-[88vw] overflow-y-auto p-3 motion-reduce:animate-none motion-reduce:transition-none">
              <SheetTitle className="px-2.5 pt-1">Forum</SheetTitle>
              <SheetDescription className="sr-only">Every topic in the forum</SheetDescription>
              <nav aria-label="Forum topics" className="mt-4" onClick={(e) => { if ((e.target as Element).closest("a")) setOpen(false); }}><Topics here={here} counts={counts} /></nav>
            </SheetContent>
          </Sheet>
        </div>
        <div className="min-w-0">{children}</div>
      </div>
    </AppShell>
  );
}

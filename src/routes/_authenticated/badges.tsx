import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useState } from "react";
import { BadgePicture, FeaturedSign } from "@/components/badges/BadgePicture";
import { BadgeSheet, hidden, pictureOf, type OpenBadge } from "@/components/badges/BadgeSheet";
import { ChevronRight } from "@/components/icons";
import { Bar } from "@/components/levels/Bar";
import { AppShell } from "@/components/shell/AppShell";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { BADGE_GROUPS, badgePage, closestBadge, progressOf } from "@/lib/badges";
import { getStanding, type Standing } from "@/lib/levels.functions";
import { SETS } from "@/looks/catalog";

export const Route = createFileRoute("/_authenticated/badges")({
  head: () => ({ meta: [{ title: "Badges · Prism Chess" }, { name: "robots", content: "noindex" }] }),
  component: BadgesPage,
});

function BadgesPage() {
  const fetchStanding = useServerFn(getStanding);
  const [standing, setStanding] = useState<Standing | null>(null);
  const [failed, setFailed] = useState(false);
  const [open, setOpen] = useState<OpenBadge | null>(null);
  const load = () => { setFailed(false); fetchStanding({}).then(setStanding).catch(() => setFailed(true)); };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(load, []);

  if (!standing) {
    return (
      <AppShell title="Badges" back="/more">
        {failed
          ? <EmptyState art="offline" title="Your badges didn't load"><Button onClick={load}>Try again</Button></EmptyState>
          : <p role="status" className="py-24 text-center text-sm text-muted-foreground">Loading…</p>}
      </AppShell>
    );
  }

  const { badges: mine, counts, featured } = standing;
  const page = badgePage(mine);
  const all: OpenBadge[] = page.map((x) => ({ ...x, progress: progressOf(x.badge, counts, SETS.length) }));
  const closest = closestBadge(page, counts, SETS.length);
  const next = closest && all.find((x) => x.badge.id === closest.id);
  return (
    <AppShell title="Badges" back="/more">
      <p className="px-1 text-muted-foreground"><span className="mr-1 font-display text-3xl font-bold text-foreground">{all.filter((x) => x.have).length} of {all.length}</span> earned</p>

      {next?.progress && (
        <button type="button" onClick={() => setOpen(next)} className="prism-panel mt-4 flex w-full cursor-pointer items-center gap-4 rounded-xl border p-3 text-left transition hover:border-foreground/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
          <BadgePicture badge={next.badge} off className="h-16 w-16" />
          <span className="min-w-0 flex-1">
            <span className="block text-sm text-muted-foreground">{next.progress.done ? "Closest one" : "Try this one"}</span>
            {next.progress.done ? (
              <>
                <span className="mb-1.5 flex items-baseline justify-between gap-2"><b className="font-semibold">{next.badge.name}</b><span className="text-sm tabular-nums text-muted-foreground">{next.progress.done} of {next.progress.goal}</span></span>
                <Bar part={next.progress.done / next.progress.goal} label={next.badge.name} />
              </>
            ) : (
              <><b className="block font-semibold">{next.badge.name}</b><span className="block text-sm text-muted-foreground">{next.badge.line}</span></>
            )}
          </span>
          <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
        </button>
      )}

      {BADGE_GROUPS.map((group) => {
        const here = all.filter((x) => x.badge.group === group);
        if (!here.length) return null;
        return (
          <section key={group} className="mt-7">
            <div className="mb-3 flex items-baseline justify-between gap-2">
              <h2 className="title-section">{group}</h2>
              <span className="px-1 text-sm tabular-nums text-muted-foreground">{here.filter((x) => x.have).length} of {here.length}</span>
            </div>
            <ul className="grid grid-cols-3 gap-x-2 gap-y-5 sm:grid-cols-5">
              {here.map((x) => <li key={x.badge.id}><Tile it={x} featured={x.badge.id === featured} onOpen={() => setOpen(x)} /></li>)}
            </ul>
          </section>
        );
      })}
      <BadgeSheet open={open} onClose={() => setOpen(null)} featured={featured} onFeatured={(badge) => setStanding((s) => s && { ...s, featured: badge })} />
    </AppShell>
  );
}

function Tile({ it, featured, onOpen }: { it: OpenBadge; featured: boolean; onOpen: () => void }) {
  const { badge, have, progress } = it;
  // Shown once it has begun, for one that takes a while.
  const under = !have && !hidden(it) && progress && progress.goal > 1 && progress.done > 0 ? progress : null;
  return (
    <button type="button" onClick={onOpen} className="block w-full cursor-pointer rounded-lg text-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
      <span className="relative mx-auto block w-20">
        <BadgePicture badge={pictureOf(it)} off={!have && !hidden(it)} className="h-20 w-20" />
        {featured && <FeaturedSign />}
      </span>
      <span className={`mt-1.5 block text-sm font-medium leading-tight ${have ? "" : "text-muted-foreground"}`}>{hidden(it) ? "Secret" : badge.name}</span>
      {under ? (
        <>
          <span className="block text-xs tabular-nums text-muted-foreground">{under.done} of {under.goal}</span>
          <Bar part={under.done / under.goal} label={badge.name} className="mx-auto mt-1 h-1.5 w-16" />
        </>
      ) : !hidden(it) && <span className="mt-0.5 block text-xs text-balance text-muted-foreground">{badge.line}</span>}
    </button>
  );
}

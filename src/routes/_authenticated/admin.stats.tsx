import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { getMyRole } from "@/lib/profile.functions";
import { SHOWS_AT } from "@/lib/leaders";
import { adminGetStats } from "@/lib/admin.functions";

import { FeedReport, SpecialSwitch } from "@/components/admin/FeedAdmin";
import { AdminShell } from "@/components/admin/AdminShell";
export const Route = createFileRoute("/_authenticated/admin/stats")({
  head: () => ({ meta: [{ title: "Stats · Prism Chess" }] }),
  component: StatsPage,
});

const SIZES = [["points", "Players with points"], ["makers", "Makers with 10 plays"], ["quests", "Players who won a Dark Prism level"], ["online", "Online now"], ["players", "Finished accounts"]] as const;

function Stat({ label, value }: { label: string; value: number | string }) {
  return (
    <div className="prism-panel rounded-xl border p-3">
      <div className="text-xs text-muted-foreground">{label}</div>
      <div className="text-2xl font-semibold tabular-nums">{value}</div>
    </div>
  );
}

const gotRight = ([right, wrong]: number[]) => (right + wrong ? `${right} of ${right + wrong} (${Math.round((100 * right) / (right + wrong))}%)` : "nobody said");

function StatsPage() {
  const fetchRole = useServerFn(getMyRole);
  const fetchStats = useServerFn(adminGetStats);
  const [allowed, setAllowed] = useState<boolean | null>(null);
  const [s, setS] = useState<Awaited<ReturnType<typeof adminGetStats>> | null>(null);

  useEffect(() => {
    fetchRole({}).then((r) => setAllowed(r.isAdmin || r.isModerator)).catch(() => setAllowed(false));
  }, [fetchRole]);
  useEffect(() => { if (allowed) fetchStats({}).then(setS).catch(() => {}); }, [allowed]);

  if (allowed === null) return <AdminShell title="Numbers" back="/more"><p role="status" className="py-10 text-center text-sm text-muted-foreground">Loading…</p></AdminShell>;
  if (!allowed) return <AdminShell title="Numbers" back="/more"><p className="py-10 text-center text-sm">This page is for staff.</p></AdminShell>;
  if (!s) return <AdminShell title="Numbers" back="/more"><p role="status" className="py-10 text-center text-sm text-muted-foreground">Loading…</p></AdminShell>;

  return (
    <AdminShell title="Numbers" back="/more"><div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Stat label="Players" value={s.users} />
        <Stat label="New this week" value={s.signups7} />
        <Stat label="Online games now" value={s.activeMatches} />
        <Stat label="Finished this week" value={s.finished7} />
      </div>
      <p className="prism-panel rounded-xl border p-3 text-sm"><b className="font-semibold">The Wizard got it right:</b> {gotRight(s.wizard.week)} this week, {gotRight(s.wizard.before)} before. Counted from players who tapped the thumb or “Not what I meant”.</p>
      <SpecialSwitch />
      <FeedReport />
      <section className="prism-panel rounded-xl border p-3">
        <h2 className="title-card">Leaderboards and counts</h2>
        <p className="mb-2 text-xs text-muted-foreground">Each one shows itself to players once it&rsquo;s big enough.</p>
        <ul className="space-y-1 text-sm">
          {SIZES.map(([what, label]) => (
            <li key={what} className="flex justify-between gap-3"><span>{label}</span>
              <span className="tabular-nums text-muted-foreground">{s.sizes[what]} of {SHOWS_AT[what]} · {s.sizes[what] >= SHOWS_AT[what] ? "showing" : "hidden"}</span></li>
          ))}
        </ul>
      </section>
      <div className="grid gap-4 md:grid-cols-2">
        <div className="prism-panel rounded-xl border p-3">
          <h2 className="title-card mb-2">Most played games</h2>
          <ul className="space-y-1 text-sm">
            {s.topVariants.map((v) => (
              <li key={v.key} className="flex justify-between gap-3"><span className="truncate">{v.name}</span><span className="tabular-nums text-muted-foreground">{v.plays}</span></li>
            ))}
          </ul>
        </div>
        <div className="prism-panel rounded-xl border p-3">
          <h2 className="title-card mb-2">Most liked pieces</h2>
          <ul className="space-y-1 text-sm">
            {s.topPieces.map((p: any) => (
              <li key={p.id} className="flex justify-between"><span className="truncate">{p.name}</span><span className="tabular-nums text-muted-foreground">♥ {p.like_count}</span></li>
            ))}
          </ul>
        </div>
      </div>
    </div></AdminShell>
  );
}

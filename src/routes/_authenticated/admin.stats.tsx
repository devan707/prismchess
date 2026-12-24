import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { getMyRole } from "@/lib/profile.functions";
import { adminGetStats } from "@/lib/admin.functions";

import { AppShell } from "@/components/shell/AppShell";
export const Route = createFileRoute("/_authenticated/admin/stats")({
  head: () => ({ meta: [{ title: "Admin · Stats — Prism Chess" }] }),
  component: StatsPage,
});

function Stat({ label, value }: { label: string; value: number | string }) {
  return (
    <div className="prism-panel rounded-xl border p-3">
      <div className="text-xs text-muted-foreground">{label}</div>
      <div className="text-2xl font-semibold tabular-nums">{value}</div>
    </div>
  );
}

function StatsPage() {
  const fetchRole = useServerFn(getMyRole);
  const fetchStats = useServerFn(adminGetStats);
  const [allowed, setAllowed] = useState<boolean | null>(null);
  const [s, setS] = useState<Awaited<ReturnType<typeof adminGetStats>> | null>(null);

  useEffect(() => {
    fetchRole({}).then((r) => setAllowed(r.isAdmin || r.isModerator)).catch(() => setAllowed(false));
  }, [fetchRole]);
  useEffect(() => { if (allowed) fetchStats({}).then(setS).catch(() => {}); }, [allowed]);

  if (allowed === null) return <AppShell title="Numbers" back="/more"><p role="status" className="py-10 text-center text-sm text-muted-foreground">Loading…</p></AppShell>;
  if (!allowed) return <AppShell title="Numbers" back="/more"><p className="py-10 text-center text-sm">This page is for staff.</p></AppShell>;
  if (!s) return <AppShell title="Numbers" back="/more"><p role="status" className="py-10 text-center text-sm text-muted-foreground">Loading…</p></AppShell>;

  return (
    <AppShell title="Numbers" back="/more" width="wide"><div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Stat label="Users" value={s.users} />
        <Stat label="Signups (7d)" value={s.signups7} />
        <Stat label="Active matches" value={s.activeMatches} />
        <Stat label="Finished (7d)" value={s.finished7} />
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <div className="prism-panel rounded-xl border p-3">
          <h2 className="title-card mb-2">Top variants</h2>
          <ul className="space-y-1 text-sm">
            {s.topVariants.map((v: any) => (
              <li key={v.variant_key} className="flex justify-between"><span className="truncate">{v.variant_key}</span><span className="tabular-nums text-muted-foreground">{v.plays}</span></li>
            ))}
          </ul>
        </div>
        <div className="prism-panel rounded-xl border p-3">
          <h2 className="title-card mb-2">Top custom pieces</h2>
          <ul className="space-y-1 text-sm">
            {s.topPieces.map((p: any) => (
              <li key={p.id} className="flex justify-between"><span className="truncate">{p.name}</span><span className="tabular-nums text-muted-foreground">♥ {p.like_count}</span></li>
            ))}
          </ul>
        </div>
      </div>
    </div></AppShell>
  );
}

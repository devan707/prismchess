import { createFileRoute } from "@tanstack/react-router";
import { useCallback, useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { ArtCard } from "@/components/admin/ArtCard";
import { toast } from "sonner";
import { listArtForReview, recheckArt, reviewArt, type ArtReviewItem, type ArtStatus } from "@/lib/art.functions";

import { AppShell } from "@/components/shell/AppShell";
export const Route = createFileRoute("/_authenticated/admin/art")({
  head: () => ({ meta: [{ title: "Pictures to approve | Prism Chess" }] }),
  component: ArtReviewPage,
});

const TABS: { key: ArtStatus; label: string; empty: string }[] = [
  { key: "pending", label: "Waiting", empty: "Nothing is waiting. You're all caught up." },
  { key: "approved", label: "Showing", empty: "No approved pictures yet." },
  { key: "rejected", label: "Hidden", empty: "No hidden pictures." },
];

function ArtReviewPage() {
  const list = useServerFn(listArtForReview);
  const review = useServerFn(reviewArt);
  const recheck = useServerFn(recheckArt);
  const [tab, setTab] = useState<ArtStatus>("pending");
  const [items, setItems] = useState<ArtReviewItem[] | null>(null);
  const [waiting, setWaiting] = useState(0);
  const [flagged, setFlagged] = useState(0);
  const [refused, setRefused] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await list({ data: { status: tab } });
      setItems(res.items);
      setWaiting(res.waiting);
      setFlagged(res.flagged);
    } catch (e) {
      setRefused(e instanceof Error ? e.message : "Couldn't load the pictures.");
    }
  }, [list, tab]);
  useEffect(() => { setItems(null); void load(); }, [load]);

  const decide = async (item: ArtReviewItem, approve: boolean) => {
    setBusy(item.id);
    try {
      await review({ data: { id: item.id, approve } });
      setItems((all) => all?.filter((x) => x.id !== item.id) ?? null);
      if (item.status === "pending") setWaiting((n) => Math.max(0, n - 1));
      if (item.status === "approved" && item.looksLike) setFlagged((n) => Math.max(0, n - 1));
      toast.success(approve ? item.status === "approved" ? "It stays up." : "Everyone can see it now." : "Hidden from other players.", {
        action: { label: "Undo", onClick: () => { void review({ data: { id: item.id, approve: !approve } }).then(load); } },
      });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "That didn't work.");
    } finally {
      setBusy(null);
    }
  };

  const askAgain = async (item: ArtReviewItem) => {
    setBusy(item.id);
    try {
      const said = await recheck({ data: { id: item.id } });
      setItems((all) => all?.map((x) => (x.id === item.id ? { ...x, ...said } : x)) ?? null);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "That didn't work.");
    } finally {
      setBusy(null);
    }
  };

  if (refused) return <AppShell title="Pictures" back="/more"><p className="py-10 text-center text-sm">{refused}</p></AppShell>;
  const current = TABS.find((t) => t.key === tab)!;

  return (
    <AppShell title="Pictures" back="/more" width="wide" intro="Players' own art. Pictures that pass the automatic check show right away. The rest wait here with the reason, and nobody else sees them.">
      <div className="space-y-4">
      <div role="tablist" aria-label="Pictures" className="flex gap-1.5">
        {TABS.map((t) => (
          <button
            key={t.key}
            role="tab"
            aria-selected={tab === t.key}
            onClick={() => setTab(t.key)}
            className="pick flex-1 px-2"
          >
            {t.label}{t.key === "pending" && waiting > 0 ? ` (${waiting})` : t.key === "approved" && flagged > 0 ? ` (${flagged} to check)` : ""}
          </button>
        ))}
      </div>

      {!items && <p className="text-sm text-muted-foreground">Loading…</p>}
      {items?.length === 0 && <p className="rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground">{current.empty}</p>}
      <ul className="grid gap-4 sm:grid-cols-2">
        {items?.map((it) => (
          <ArtCard key={it.id} item={it} busy={busy === it.id} onDecide={(yes) => void decide(it, yes)} onRecheck={() => void askAgain(it)} />
        ))}
      </ul>
      </div>
    </AppShell>
  );
}

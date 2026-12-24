import { createFileRoute, Link } from "@tanstack/react-router";
import { useCallback, useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Check, EyeOff } from "@/components/icons";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { listArtForReview, reviewArt, type ArtReviewItem, type ArtStatus } from "@/lib/art.functions";

export const Route = createFileRoute("/_authenticated/admin/art")({
  head: () => ({ meta: [{ title: "Pictures to approve | Prism Chess" }] }),
  component: ArtReviewPage,
});

const TABS: { key: ArtStatus; label: string; empty: string }[] = [
  { key: "pending", label: "Waiting", empty: "Nothing is waiting. You're all caught up." },
  { key: "approved", label: "Showing", empty: "No approved pictures yet." },
  { key: "rejected", label: "Hidden", empty: "No hidden pictures." },
];
const KIND = { piece: "Piece", cover: "Game cover", avatar: "Profile picture" } as const;

function ArtReviewPage() {
  const list = useServerFn(listArtForReview);
  const review = useServerFn(reviewArt);
  const [tab, setTab] = useState<ArtStatus>("pending");
  const [items, setItems] = useState<ArtReviewItem[] | null>(null);
  const [waiting, setWaiting] = useState(0);
  const [refused, setRefused] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await list({ data: { status: tab } });
      setItems(res.items);
      setWaiting(res.waiting);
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
      toast.success(approve ? "Everyone can see it now." : "Hidden from other players.", {
        action: { label: "Undo", onClick: () => { void review({ data: { id: item.id, approve: !approve } }).then(load); } },
      });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "That didn't work.");
    } finally {
      setBusy(null);
    }
  };

  if (refused) return <div className="p-6 text-sm">{refused} <Link to="/" className="underline">Home</Link></div>;
  const current = TABS.find((t) => t.key === tab)!;

  return (
    <div className="mx-auto max-w-4xl p-4 space-y-4">
      <div>
        <h1 className="font-display text-2xl font-bold">Pictures</h1>
        <p className="text-sm text-muted-foreground">Players' own art. Nobody else sees a picture until you approve it here.</p>
      </div>
      <div role="tablist" aria-label="Pictures" className="flex gap-1 border-b">
        {TABS.map((t) => (
          <button
            key={t.key}
            role="tab"
            aria-selected={tab === t.key}
            onClick={() => setTab(t.key)}
            className={`min-h-11 px-3 -mb-px border-b-2 text-sm ${tab === t.key ? "border-primary font-semibold" : "border-transparent text-muted-foreground"}`}
          >
            {t.label}{t.key === "pending" && waiting > 0 ? ` (${waiting})` : ""}
          </button>
        ))}
      </div>

      {!items && <p className="text-sm text-muted-foreground">Loading…</p>}
      {items?.length === 0 && <p className="rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground">{current.empty}</p>}
      <ul className="grid gap-4 sm:grid-cols-2">
        {items?.map((it) => (
          <li key={it.id} className="rounded-xl border bg-card overflow-hidden flex flex-col">
            <div
              className="flex items-center justify-center h-56"
              style={{ background: it.kind === "piece" ? "repeating-conic-gradient(var(--board-dark) 0 25%, var(--board-light) 0 50%) 0 0 / 112px 112px" : "var(--muted)" }}
            >
              <img src={it.url} alt={`${KIND[it.kind]} by ${it.owner}`} className={`max-h-56 max-w-full ${it.kind === "avatar" ? "rounded-full h-48 w-48 object-cover" : "object-contain"}`} />
            </div>
            <div className="p-3 space-y-2 flex-1 flex flex-col">
              <div>
                <div className="font-semibold">
                  {it.link ? <a href={it.link} target="_blank" rel="noreferrer" className="underline">{it.name}</a> : it.name}
                </div>
                <div className="text-xs text-muted-foreground">
                  {KIND[it.kind]} by {it.owner}, {new Date(it.created_at).toLocaleDateString()}
                </div>
              </div>
              {it.reports.length > 0 && (
                <div className="rounded-md bg-destructive/10 p-2 text-xs space-y-1">
                  <div className="font-semibold">Reported {it.reports.length === 1 ? "once" : `${it.reports.length} times`}</div>
                  {it.reports.slice(0, 3).map((r, i) => <p key={i} className="break-words">{r}</p>)}
                </div>
              )}
              <div className="flex gap-2 mt-auto pt-1">
                {(it.status !== "approved" || it.reports.length > 0) && (
                  <Button className="flex-1 min-h-11" disabled={busy === it.id} onClick={() => decide(it, true)}>
                    <Check className="h-4 w-4 mr-1" /> {it.status === "approved" ? "It's fine" : "Approve"}
                  </Button>
                )}
                {it.status !== "rejected" && (
                  <Button variant="outline" className="flex-1 min-h-11" disabled={busy === it.id} onClick={() => decide(it, false)}>
                    <EyeOff className="h-4 w-4 mr-1" /> Hide
                  </Button>
                )}
              </div>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

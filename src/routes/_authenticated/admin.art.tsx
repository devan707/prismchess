import { createFileRoute, Link } from "@tanstack/react-router";
import { useCallback, useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Check, EyeOff } from "@/components/icons";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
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
const KIND = { piece: "Piece", cover: "Game cover", avatar: "Profile picture", look: "Look for a piece", post: "Picture in a post" } as const;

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
          <li key={it.id} className="prism-panel flex flex-col overflow-hidden rounded-xl border">
            <div
              className="flex items-center justify-center h-56"
              style={{ background: it.kind === "piece" || it.kind === "look" ? "repeating-conic-gradient(var(--board-dark) 0 25%, var(--board-light) 0 50%) 0 0 / 112px 112px" : "var(--muted)" }}
            >
              <img src={it.url} alt={`${KIND[it.kind]} by ${it.owner}`} className={`max-h-56 max-w-full ${it.kind === "avatar" ? "rounded-full h-48 w-48 object-cover" : "object-contain"}`} />
            </div>
            <div className="p-3 space-y-2 flex-1 flex flex-col">
              <div>
                <div className="title-card">
                  {it.link ? <a href={it.link} target="_blank" rel="noreferrer" className="underline">{it.name}</a> : it.name}
                </div>
                <div className="text-xs text-muted-foreground">
                  {KIND[it.kind]} by {it.owner}, {new Date(it.created_at).toLocaleDateString()}
                </div>
              </div>
              {it.secondLook && <p className="text-sm font-semibold">The player asked for a person to look.</p>}
              <p className="break-words text-sm">{it.check}</p>
              {it.looksLike && (
                <p className="break-words rounded-md bg-muted p-2 text-sm">
                  Might be <strong>{it.looksLike}</strong>. That's the check's guess, and the player isn't told.
                </p>
              )}
              {it.reports.length > 0 && (
                <div className="rounded-md bg-destructive/10 p-2 text-xs space-y-1">
                  <div className="font-semibold">Reported {it.reports.length === 1 ? "once" : `${it.reports.length} times`}</div>
                  {it.reports.slice(0, 3).map((r, i) => <p key={i} className="break-words">{r}</p>)}
                </div>
              )}
              <div className="flex gap-2 mt-auto pt-1">
                {(it.status !== "approved" || it.reports.length > 0 || it.looksLike) && (
                  <Button className="flex-1" disabled={busy === it.id} onClick={() => decide(it, true)}>
                    <Check /> {it.status === "approved" ? "It's fine" : "Approve"}
                  </Button>
                )}
                {it.status !== "rejected" && (
                  <Button variant="outline" className="flex-1" disabled={busy === it.id} onClick={() => decide(it, false)}>
                    <EyeOff /> Hide
                  </Button>
                )}
              </div>
              {it.status === "pending" && (
                <Button variant="ghost" className="min-h-11" disabled={busy === it.id} onClick={() => void askAgain(it)}>
                  {busy === it.id ? "One moment…" : "Ask the check again"}
                </Button>
              )}
            </div>
          </li>
        ))}
      </ul>
      </div>
    </AppShell>
  );
}

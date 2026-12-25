import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { getMyRole } from "@/lib/profile.functions";
import {
  adminListAllPieces,
  adminListAllPublishedGames,
  adminSetCustomPieceFlags,
  adminDeleteCustomPiece,
  adminSetPublishedGameFlags,
  adminDeletePublishedGame,
} from "@/lib/admin.functions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Star, EyeOff, Trash2, Pencil, Eye } from "@/components/icons";
import { toast } from "sonner";
import { PromoteAnnouncementDialog, type PromotionTarget } from "@/components/admin/PromoteAnnouncementDialog";

import { EmptyState } from "@/components/ui/empty-state";
import { AppShell } from "@/components/shell/AppShell";
import { ask, askText } from "@/components/ui/ask";
export const Route = createFileRoute("/_authenticated/admin/content")({
  head: () => ({ meta: [{ title: "Games and pieces · Prism Chess" }, { name: "robots", content: "noindex" }] }),
  component: ContentPage,
});

type Tab = "pieces" | "variants";
type Filter = "all" | "signature" | "hidden" | "public";

type PieceRow = Awaited<ReturnType<typeof adminListAllPieces>>[number];
type GameRow = Awaited<ReturnType<typeof adminListAllPublishedGames>>[number];

function ContentPage() {
  const fetchRole = useServerFn(getMyRole);
  const listPieces = useServerFn(adminListAllPieces);
  const listGames = useServerFn(adminListAllPublishedGames);
  const setPieceFlags = useServerFn(adminSetCustomPieceFlags);
  const delPiece = useServerFn(adminDeleteCustomPiece);
  const setGameFlags = useServerFn(adminSetPublishedGameFlags);
  const delGame = useServerFn(adminDeletePublishedGame);
  const navigate = useNavigate();

  const [allowed, setAllowed] = useState<boolean | null>(null);
  const [tab, setTab] = useState<Tab>("pieces");
  const [filter, setFilter] = useState<Filter>("all");
  const [q, setQ] = useState("");
  const [pieces, setPieces] = useState<PieceRow[]>([]);
  const [games, setGames] = useState<GameRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [promoTarget, setPromoTarget] = useState<PromotionTarget | null>(null);

  useEffect(() => {
    fetchRole({}).then((r) => setAllowed(r.isAdmin || r.isModerator)).catch(() => setAllowed(false));
  }, [fetchRole]);

  const reload = useCallback(async () => {
    if (!allowed) return;
    setLoading(true);
    try {
      if (tab === "pieces") {
        const rows = await listPieces({ data: { q: q.trim() || undefined, filter } });
        setPieces(rows as PieceRow[]);
      } else {
        const rows = await listGames({ data: { q: q.trim() || undefined, filter } });
        setGames(rows as GameRow[]);
      }
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed to load");
    } finally {
      setLoading(false);
    }
  }, [allowed, tab, filter, q, listPieces, listGames]);

  useEffect(() => { void reload(); }, [reload]);

  if (allowed === null) return <AppShell title="Games and pieces" back="/more" width="wide"><EmptyState title="Loading…" /></AppShell>;
  if (!allowed) return <AppShell title="Games and pieces" back="/more" width="wide"><EmptyState art="lost" title="This page is for the team" /></AppShell>;

  const filters: { v: Filter; label: string }[] = [
    { v: "all", label: "All" },
    { v: "signature", label: "Signature" },
    { v: "public", label: "Public" },
    { v: "hidden", label: "Archived" },
  ];

  return (
    <AppShell title="Games and pieces" back="/more" width="wide">
      <div className="space-y-4">
        <div className="space-y-2">
          <div className="grid grid-cols-2 gap-1.5">
            <button type="button" aria-pressed={tab === "pieces"} onClick={() => setTab("pieces")} className="pick">Pieces</button>
            <button type="button" aria-pressed={tab === "variants"} onClick={() => setTab("variants")} className="pick">Games</button>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {filters.map((f) => (
              <button key={f.v} type="button" aria-pressed={filter === f.v} onClick={() => setFilter(f.v)} className="pick flex-1 px-2">{f.label}</button>
            ))}
          </div>
          <Input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search by name…"
          />
        </div>

        {loading ? (
          <p className="text-sm text-muted-foreground">Loading…</p>
        ) : tab === "pieces" ? (
          <PieceTable
            rows={pieces}
            onPromote={async (r) => {
              const res = await setPieceFlags({ data: { pieceId: r.id, isFeatured: !r.is_featured } });
              toast.success(r.is_featured ? "Demoted" : "Promoted to signature piece");
              if (res.promoted && res.target) setPromoTarget(res.target);
              reload();
            }}
            onArchive={async (r) => {
              if (!r.is_hidden && !(await ask({ title: `Hide ${r.name}?`, line: "Players won't find it any more.", yes: "Hide" }))) return;
              await setPieceFlags({ data: { pieceId: r.id, isHidden: !r.is_hidden } });
              toast.success(r.is_hidden ? "Unarchived" : "Archived");
              reload();
            }}
            onEdit={(r) => navigate({ to: "/pieces/$slug/edit", params: { slug: r.slug } })}
            onView={(r) => navigate({ to: "/pieces/$slug", params: { slug: r.slug } })}
            onDelete={async (r) => {
              const confirm = await askText({ title: `Delete ${r.name}?`, line: "It can't be brought back. Type its name to delete it.", field: { label: "Name", value: "" }, yes: "Delete", danger: true });
              if (!confirm) return;
              if (confirm !== r.name) { toast.error("The names don't match, so nothing was deleted"); return; }
              await delPiece({ data: { pieceId: r.id } });
              toast.success("Deleted");
              reload();
            }}
          />
        ) : (
          <VariantTable
            rows={games}
            onPromote={async (r) => {
              const res = await setGameFlags({ data: { gameId: r.id, isFeatured: !r.is_featured } });
              toast.success(r.is_featured ? "Demoted" : "Promoted to signature variant");
              if (res.promoted && res.target) setPromoTarget(res.target);
              reload();
            }}
            onArchive={async (r) => {
              if (!r.is_hidden && !(await ask({ title: `Hide ${r.name}?`, line: "Players won't find it any more.", yes: "Hide" }))) return;
              await setGameFlags({ data: { gameId: r.id, isHidden: !r.is_hidden } });
              toast.success(r.is_hidden ? "Unarchived" : "Archived");
              reload();
            }}
            onEdit={(r) => navigate({ to: "/sandbox", search: { edit: r.id } as never })}
            onView={(r) => navigate({ to: "/g/$slug", params: { slug: r.slug } })}
            onDelete={async (r) => {
              const confirm = await askText({ title: `Delete ${r.name}?`, line: "It can't be brought back. Type its name to delete it.", field: { label: "Name", value: "" }, yes: "Delete", danger: true });
              if (!confirm) return;
              if (confirm !== r.name) { toast.error("The names don't match, so nothing was deleted"); return; }
              await delGame({ data: { gameId: r.id } });
              toast.success("Deleted");
              reload();
            }}
          />
        )}
      </div>
      <PromoteAnnouncementDialog target={promoTarget} onClose={() => setPromoTarget(null)} />
    </AppShell>
  );
}

type RowActions<T> = {
  rows: T[];
  onPromote: (r: T) => void | Promise<void>;
  onArchive: (r: T) => void | Promise<void>;
  onEdit: (r: T) => void;
  onView: (r: T) => void;
  onDelete: (r: T) => void | Promise<void>;
};

function StatusBadges({ featured, hidden }: { featured: boolean; hidden: boolean }) {
  return (
    <div className="flex gap-1">
      {featured && <span className="inline-flex items-center gap-0.5 rounded bg-primary/15 px-1.5 py-0.5 text-xs text-foreground font-medium"><Star className="h-2.5 w-2.5" /> Signature</span>}
      {hidden && <span className="inline-flex items-center gap-0.5 rounded bg-muted text-muted-foreground px-1.5 py-0.5 text-xs font-medium"><EyeOff className="h-2.5 w-2.5" /> Archived</span>}
    </div>
  );
}

function PieceTable({ rows, onPromote, onArchive, onEdit, onView, onDelete }: RowActions<PieceRow>) {
  if (rows.length === 0) return <EmptyState title="No pieces match" />;
  return (
    <ul className="prism-panel divide-y rounded-xl border">
      {rows.map((r) => (
        <li key={r.id} className="flex flex-wrap items-center gap-3 p-3">
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <button onClick={() => onView(r)} className="font-medium hover:underline truncate">{r.name}</button>
              <StatusBadges featured={!!r.is_featured} hidden={!!r.is_hidden} />
            </div>
            <div className="text-xs text-muted-foreground">
              by @{r.author?.username ?? "—"} · {r.like_count} likes · {new Date(r.created_at).toLocaleDateString()} · {r.visibility}
            </div>
          </div>
          <div className="flex items-center gap-1">
            <Button size="sm" variant="ghost" onClick={() => onView(r)} title="View"><Eye className="h-3.5 w-3.5" /></Button>
            <Button size="sm" variant="ghost" onClick={() => onEdit(r)} title="Edit"><Pencil className="h-3.5 w-3.5" /></Button>
            <Button size="sm" variant={r.is_featured ? "default" : "outline"} onClick={() => onPromote(r)} title={r.is_featured ? "Demote" : "Promote to signature"}>
              <Star className="h-3.5 w-3.5" />
            </Button>
            <Button size="sm" variant="outline" onClick={() => onArchive(r)} title={r.is_hidden ? "Unarchive" : "Archive"}>
              <EyeOff className="h-3.5 w-3.5" />
            </Button>
            <Button size="sm" variant="outline" onClick={() => onDelete(r)} title="Delete" className="text-destructive hover:text-red-700 dark:hover:text-red-300">
              <Trash2 className="h-3.5 w-3.5" />
            </Button>
          </div>
        </li>
      ))}
    </ul>
  );
}

function VariantTable({ rows, onPromote, onArchive, onEdit, onView, onDelete }: RowActions<GameRow>) {
  if (rows.length === 0) return <EmptyState title="No games match" />;
  return (
    <ul className="prism-panel divide-y rounded-xl border">
      {rows.map((r) => (
        <li key={r.id} className="flex flex-wrap items-center gap-3 p-3">
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <button onClick={() => onView(r)} className="font-medium hover:underline truncate">{r.name}</button>
              <StatusBadges featured={!!r.is_featured} hidden={!!r.is_hidden} />
            </div>
            <div className="text-xs text-muted-foreground">
              by @{r.author?.username ?? "—"} · {r.like_count} likes · {r.comment_count} comments · {new Date(r.created_at).toLocaleDateString()}
            </div>
          </div>
          <div className="flex items-center gap-1">
            <Button size="sm" variant="ghost" onClick={() => onView(r)} title="View"><Eye className="h-3.5 w-3.5" /></Button>
            <Button size="sm" variant="ghost" onClick={() => onEdit(r)} title="Edit"><Pencil className="h-3.5 w-3.5" /></Button>
            <Button size="sm" variant={r.is_featured ? "default" : "outline"} onClick={() => onPromote(r)} title={r.is_featured ? "Demote" : "Promote to signature"}>
              <Star className="h-3.5 w-3.5" />
            </Button>
            <Button size="sm" variant="outline" onClick={() => onArchive(r)} title={r.is_hidden ? "Unarchive" : "Archive"}>
              <EyeOff className="h-3.5 w-3.5" />
            </Button>
            <Button size="sm" variant="outline" onClick={() => onDelete(r)} title="Delete" className="text-destructive hover:text-red-700 dark:hover:text-red-300">
              <Trash2 className="h-3.5 w-3.5" />
            </Button>
          </div>
        </li>
      ))}
    </ul>
  );
}

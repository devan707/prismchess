import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Button } from "@/components/ui/button";
import { PieceById } from "@/components/chess/PieceGlyph";
import type { PieceDef } from "@/game/types";
import { listDiscoveryPieces, likePiece } from "@/lib/piece-builder.functions";
import { adminSetCustomPieceFlags, adminDeleteCustomPiece } from "@/lib/admin.functions";
import { useIsAdmin } from "@/hooks/useIsAdmin";
import { AdminMenu } from "@/components/admin/AdminMenu";
import { AppShell } from "@/components/shell/AppShell";
import { ShareGameButton } from "@/components/social/ShareGameButton";
import { EmptyState } from "@/components/ui/empty-state";
import { Heart, Plus } from "@/components/icons";
import { toast } from "sonner";

export const Route = createFileRoute("/pieces/")({
  head: () => ({
    meta: [
      { title: "Custom piece library · Prism Chess" },
      { name: "description", content: "Browse player-designed chess pieces. Like your favorites and drop them into your own custom games." },
    ],
  }),
  component: PiecesIndex,
});

type Row = {
  id: string;
  slug: string;
  name: string;
  description: string;
  def: unknown;
  visibility: string;
  like_count: number;
  created_at: string;
  author_id: string;
  image_url: string | null;
};

function PiecesIndex() {
  const [newest, setNewest] = useState<Row[]>([]);
  const [popular, setPopular] = useState<Row[]>([]);
  const [archive, setArchive] = useState<Row[]>([]);
  const [state, setState] = useState<"loading" | "ready" | "failed">("loading");
  const fetchDiscovery = useServerFn(listDiscoveryPieces);
  const like = useServerFn(likePiece);

  const refresh = async () => {
    const d = await fetchDiscovery().catch(() => null);
    setState(d ? "ready" : "failed");
    if (!d) return;
    setNewest(d.newest as Row[]);
    setPopular(d.popular as Row[]);
    setArchive(d.archive as Row[]);
  };

  useEffect(() => { void refresh(); /* eslint-disable-next-line */ }, []);

  const handleLike = async (row: Row) => {
    try {
      await like({ data: { pieceId: row.id } });
      toast.success("Liked");
      await refresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't like");
    }
  };

  const all = newest.length + popular.length + archive.length;
  return (
    <AppShell
      title="Pieces"
      back="/discover"
      intro="Made by players. Add any of them to your own games."
      width="wide"
      actions={<Button asChild size="sm" className="h-11"><Link to="/pieces/new"><Plus /> New piece</Link></Button>}
    >
      {all === 0 ? (
        state === "loading" ? (
          <p role="status" className="py-10 text-center text-sm text-muted-foreground">Loading…</p>
        ) : state === "failed" ? (
          <EmptyState art="offline" title="Couldn't load the pieces" line="Check your connection, then try again.">
            <Button onClick={() => void refresh()}>Try again</Button>
          </EmptyState>
        ) : (
          <EmptyState art="pieces" title="No shared pieces yet" line="Make one, and players will find it here.">
            <Button asChild><Link to="/pieces/new">Make a piece</Link></Button>
          </EmptyState>
        )
      ) : (
        <div className="space-y-6">
          <Section title="New" rows={newest} onLike={handleLike} reload={refresh} />
          <Section title="Popular" rows={popular} onLike={handleLike} reload={refresh} />
          <Section title="Older" rows={archive} onLike={handleLike} reload={refresh} />
        </div>
      )}
    </AppShell>
  );
}

function Section({ title, rows, onLike, reload }: { title: string; rows: Row[]; onLike: (r: Row) => void; reload: () => Promise<void> | void }) {
  const { isModOrAdmin } = useIsAdmin();
  const setFlags = useServerFn(adminSetCustomPieceFlags);
  const del = useServerFn(adminDeleteCustomPiece);
  if (rows.length === 0) return null;
  return (
    <section className="space-y-2">
      <h2 className="title-section">{title}</h2>
      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {rows.map((row) => {
          const def: PieceDef = { ...(row.def as PieceDef), imageUrl: row.image_url ?? (row.def as PieceDef).imageUrl };
          return (
            <li key={row.id} className="prism-panel flex items-center gap-1 rounded-xl border pr-1 transition hover:border-foreground/40">
              <Link to="/pieces/$slug" params={{ slug: row.slug }} className="flex min-w-0 flex-1 items-center gap-3 rounded-xl p-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring">
                <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-md bg-piece-tile">
                  <PieceById id={def.id} color="w" def={def} className="text-4xl" />
                </span>
                <span className="min-w-0">
                  <span className="title-card block truncate">{row.name}</span>
                  {row.description && <span className="line-clamp-2 text-xs text-muted-foreground">{row.description}</span>}
                </span>
              </Link>
              <AdminMenu
                show={isModOrAdmin}
                actions={[
                  { label: "Hide from feeds", onClick: async () => { await setFlags({ data: { pieceId: row.id, isHidden: true } }); await reload(); } },
                  { label: "Feature", onClick: async () => { await setFlags({ data: { pieceId: row.id, isFeatured: true } }); await reload(); } },
                  { label: "Delete piece", destructive: true, confirm: `Delete "${row.name}"?`, onClick: async () => { await del({ data: { pieceId: row.id } }); await reload(); } },
                ]}
              />
              <ShareGameButton path={`/pieces/${row.slug}`} name={row.name} size="default" variant="ghost" iconOnly className="w-11 px-0" />
              <Button variant="ghost" className="min-w-11 px-2" onClick={() => onLike(row)} aria-label={`Like ${row.name}, ${row.like_count} so far`}>
                <Heart /> {row.like_count}
              </Button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

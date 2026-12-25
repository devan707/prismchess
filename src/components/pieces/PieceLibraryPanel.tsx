import { useEffect, useMemo, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Button } from "@/components/ui/button";
import { PieceById } from "@/components/chess/PieceGlyph";
import { PieceWorthBadge } from "@/components/pieces/PieceWorthBadge";
import type { PieceDef } from "@/game/types";
import {
  listDiscoveryPieces,
  listMyPieces,
  deletePiece,
  likePiece,
} from "@/lib/piece-builder.functions";
import { Heart, Info, PackageOpen, Plus, Trash2 } from "@/components/icons";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { PieceInfoView } from "@/components/pieces/PieceInfoView";
import { ask } from "@/components/ui/ask";
import { toast } from "sonner";

interface Props {
  onAdd: (def: PieceDef) => void;
  /** Custom piece ids already present in the design. */
  alreadyInDesign: string[];
  /** Called after deleting a piece you own — so the parent design can drop it too. */
  onRemoveFromDesign?: (id: string) => void;
  /** Another word for "Add", where picking one puts it on the board straight away. */
  use?: string;
  /** Leaves for the piece builder. Without it there is no "New piece" button. */
  onNewPiece?: () => void;
}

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
  movement_summary: string | null;
};

type Tab = "mine" | "new" | "popular";

export function PieceLibraryPanel({ onAdd, alreadyInDesign, onRemoveFromDesign, use, onNewPiece }: Props) {
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<Tab>("new");
  const [mine, setMine] = useState<Row[]>([]);
  const [newest, setNewest] = useState<Row[]>([]);
  const [popular, setPopular] = useState<Row[]>([]);
  const [loading, setLoading] = useState(false);
  const [infoRow, setInfoRow] = useState<Row | null>(null);
  const fetchMine = useServerFn(listMyPieces);
  const fetchDiscovery = useServerFn(listDiscoveryPieces);
  const like = useServerFn(likePiece);
  const remove = useServerFn(deletePiece);

  const refresh = async () => {
    setLoading(true);
    try {
      const [d, m] = await Promise.all([
        fetchDiscovery(),
        fetchMine().catch(() => [] as Row[]),
      ]);
      setNewest(d.newest as Row[]);
      setPopular(d.popular as Row[]);
      setMine(m as Row[]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (open) void refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const rows = useMemo(() => {
    if (tab === "mine") return mine;
    if (tab === "popular") return popular;
    return newest;
  }, [tab, mine, newest, popular]);

  const handleAdd = (row: Row) => {
    const def = row.def as PieceDef;
    onAdd(def);
    toast.success(use ? `${row.name} is in your game` : `Added "${row.name}" to this game`);
  };

  const handleLike = async (row: Row) => {
    try {
      await like({ data: { pieceId: row.id } });
      toast.success("Liked");
      await refresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't like");
    }
  };

  const handleDelete = async (row: Row) => {
    if (!(await ask({ title: `Delete ${row.name}?`, line: "This can't be undone.", yes: "Delete", danger: true }))) return;
    try {
      await remove({ data: { pieceId: row.id } });
      const def = row.def as PieceDef;
      onRemoveFromDesign?.(def.id);
      toast.success("Deleted");
      await refresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't delete");
    }
  };

  return (
    <div className="prism-panel rounded-lg border p-3 space-y-2">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="w-full flex items-center justify-between"
      >
        <span className="title-card flex items-center gap-1">
          <PackageOpen className="h-4 w-4" /> Pieces made by players
        </span>
        <span className="text-xs text-muted-foreground">{open ? "Hide" : "Browse"}</span>
      </button>

      {open && (
        <>
          <div className="flex items-center justify-between gap-2">
            <div className="flex gap-1.5">
              {(["new", "popular", "mine"] as Tab[]).map((t) => (
                <button
                  key={t}
                  onClick={() => setTab(t)}
                  type="button"
                  aria-pressed={tab === t}
                  className="pick capitalize"
                >
                  {t}
                </button>
              ))}
            </div>
            {onNewPiece && <Button variant="outline" onClick={onNewPiece}><Plus className="mr-1 h-4 w-4" /> New piece</Button>}
          </div>

          {loading ? (
            <p className="text-xs text-muted-foreground">Loading…</p>
          ) : rows.length === 0 ? (
            <p className="text-xs text-muted-foreground">
              {tab === "mine"
                ? "You haven't made any pieces yet."
                : "No pieces yet. Be the first to share one."}
            </p>
          ) : (
            <ul className="space-y-1.5 max-h-72 overflow-auto pr-1">
              {rows.map((row) => {
                const def = row.def as PieceDef;
                const inDesign = alreadyInDesign.includes(def.id);
                return (
                  <li key={row.id} className="flex items-center gap-2 rounded border bg-background p-1.5">
                    <div className="w-8 h-8 rounded bg-piece-tile flex items-center justify-center flex-shrink-0">
                      <PieceById id={def.id} color="w" def={def} className="text-2xl" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <p className="truncate text-sm font-medium">{row.name}</p>
                        <PieceWorthBadge id={def.id} def={def} className="flex-shrink-0" />
                      </div>
                      <p className="truncate text-xs text-muted-foreground">{row.description}</p>
                    </div>
                    <div className="flex items-center gap-1 flex-shrink-0">
                      <button
                        onClick={() => setInfoRow(row)}
                        className="text-muted-foreground hover:text-foreground flex h-9 w-9 items-center justify-center"
                        title="How it moves"
                      >
                        <Info className="h-3.5 w-3.5" />
                      </button>
                      {tab !== "mine" && (
                        <button
                          onClick={() => handleLike(row)}
                          className="flex h-9 items-center gap-1 px-1 text-xs text-muted-foreground hover:text-foreground"
                          title="Like"
                        >
                          <Heart className="h-3 w-3" /> {row.like_count}
                        </button>
                      )}
                      {tab === "mine" && (
                        <button
                          onClick={() => handleDelete(row)}
                          className="flex h-9 w-9 items-center justify-center text-muted-foreground hover:text-destructive"
                          title="Delete"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                      <Button
                        size="sm"
                        variant={inDesign ? "outline" : "default"}
                        className="h-9"
                        onClick={() => handleAdd(row)}
                        disabled={inDesign}
                      >
                        {inDesign ? "Added" : (use ?? "Add")}
                      </Button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </>
      )}

      <Dialog open={!!infoRow} onOpenChange={(o) => { if (!o) setInfoRow(null); }}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="font-display">Movement & attacks</DialogTitle>
          </DialogHeader>
          {infoRow && (
            <PieceInfoView
              def={infoRow.def as PieceDef}
              name={infoRow.name}
              description={infoRow.description}
              movementSummary={infoRow.movement_summary}
            />
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

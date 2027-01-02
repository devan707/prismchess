import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { ChevronRight, Pencil, X } from "@/components/icons";
import { ask } from "@/components/ui/ask";
import { loadUserPresets } from "@/game/design";
import { dropOwn, findTemplate, isOwn } from "@/game/templates";
import { dropDrawn } from "@/lib/drawn-pictures";
import { dropDraft, openDrafts } from "@/lib/make-draft";
import { dropPieceDraft, loadPieceDraft } from "@/lib/piece-draft";

interface Started { id: string; name: string; from: string }

/** What they started on this device and haven't saved, games and a piece, so it's one tap away. */
export function CarryOn() {
  const [games, setGames] = useState<Started[]>([]);
  const [piece, setPiece] = useState<string | null>(null);
  const look = () => {
    const layouts = loadUserPresets();
    setGames(Object.entries(openDrafts()).flatMap(([id, name]) => {
      const t = findTemplate(id, layouts);
      return t ? [{ id, name, from: isOwn(id) ? "A game from the Wizard" : `Started from ${t.name}` }] : [];
    }).sort((a, b) => (a.id < b.id ? 1 : -1)));
    const left = loadPieceDraft("new");
    setPiece(left?.lines.length ? left.name.trim() || "Not named yet" : null);
  };
  useEffect(look, []);
  const sure = (name: string, line: string) => ask({ title: `Delete ${name}?`, line, yes: "Delete", danger: true });
  const dropGame = async ({ id, name }: Started) => {
    if (!(await sure(name, "Your changes to it go away. A copy you saved or shared stays."))) return;
    dropDraft(id);
    if (isOwn(id)) dropOwn(id);
    look();
  };
  const dropPiece = async (name: string) => {
    if (!(await sure(name, "What you started goes away, and so do the pictures the Wizard drew for it."))) return;
    dropPieceDraft("new");
    void dropDrawn("new");
    look();
  };
  if (!games.length && piece === null) return null;
  const row = "flex min-h-14 min-w-0 flex-1 items-center gap-3 rounded-xl py-2 pl-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";
  const words = (name: string, from: string) => (
    <>
      <Pencil aria-hidden className="h-4 w-4 shrink-0 text-muted-foreground" />
      <span className="min-w-0 flex-1"><span className="title-card block truncate">{name}</span><span className="block truncate text-xs text-muted-foreground">{from}</span></span>
      <ChevronRight aria-hidden className="h-4 w-4 shrink-0 text-muted-foreground" />
    </>
  );
  const cross = (name: string, drop: () => void) => <button type="button" aria-label={`Delete ${name}`} onClick={drop} className="flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center text-muted-foreground hover:text-foreground"><X className="h-4 w-4" /></button>;
  return (
    <section className="space-y-2">
      <h2 className="title-section">Carry on</h2>
      <ul className="prism-panel divide-y rounded-xl border">
        {piece !== null && <li className="flex items-center"><Link to="/pieces/new" search={{ way: "hand" }} className={row}>{words(piece, "A piece you haven't saved")}</Link>{cross(piece, () => void dropPiece(piece))}</li>}
        {games.map((g) => <li key={g.id} className="flex items-center"><Link to="/make" search={{ template: g.id }} className={row}>{words(g.name, g.from)}</Link>{cross(g.name, () => void dropGame(g))}</li>)}
      </ul>
    </section>
  );
}

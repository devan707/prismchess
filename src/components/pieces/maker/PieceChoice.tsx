import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { PieceById } from "@/components/chess/PieceGlyph";
import { BRINGABLE } from "@/game/sentences";
import { nameOfPiece, PIECE_LIBRARY, rememberNames } from "@/game/pieces";
import { canBeBrought, SELF, TOOK } from "@/game/powers";
import type { PartInfo } from "@/game/sentences";
import type { PieceDef, PieceId } from "@/game/types";
import { getAccountUser } from "@/lib/guest";
import { listMyPieces } from "@/lib/piece-builder.functions";

const NORMAL: PieceId[] = ["P", "N", "B", "R", "Q"];
const REST = BRINGABLE.filter((id) => !NORMAL.includes(id));
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export interface OwnPieces {
  /** The piece being made. It can't bring itself along as another one. */
  id: PieceId;
  /** Other pieces of the player's that a sentence names. */
  known: PieceDef[];
  add: (def: PieceDef) => void;
}

/** Which pieces a sentence is about: the normal ones, then the game's special ones, then the player's own. */
export function PieceChoice({ ask, pick, value, onChange, own }: {
  ask: string;
  pick: NonNullable<PartInfo["pick"]>;
  value: string;
  onChange: (value: string) => void;
  own: OwnPieces;
}) {
  const on = value ? value.split(",") : [];
  const [more, setMore] = useState(on.some((id) => !NORMAL.includes(id) && id !== SELF && id !== TOOK));
  const [mine, setMine] = useState<PieceDef[] | null>(null);
  const [note, setNote] = useState("");
  const fetchMine = useServerFn(listMyPieces);
  const toggle = (id: PieceId) => {
    const next = !pick.many ? [id] : on.includes(id) ? on.filter((x) => x !== id) : [...on.filter((x) => (id === TOOK ? false : x !== TOOK)), id];
    // One always stays where the sentence can't do without.
    if (next.length || pick.any !== undefined) onChange(next.join(","));
  };
  const openMine = async () => {
    setNote("Looking…");
    try {
      if (!(await getAccountUser())) { setNote("Sign in first, and your saved pieces show up here."); return; }
      const all = (await fetchMine({})).map((row) => ({ ...(row.def as unknown as PieceDef), name: row.name })).filter((d) => d?.id?.startsWith("u:") && d.id !== own.id && canBeBrought(d));
      setMine(all);
      setNote(all.length ? "" : "You haven't saved another piece yet.");
    } catch {
      setNote("Your pieces didn't load. Try again in a moment.");
    }
  };
  const shown: PieceDef[] = [...NORMAL, ...(more ? REST : [])].map((id) => PIECE_LIBRARY[id]);
  const theirs = [...own.known, ...(mine ?? []).filter((d) => !own.known.some((k) => k.id === d.id))];
  const chip = (def: PieceDef) => (
    <button
      key={def.id}
      type="button"
      aria-pressed={on.includes(def.id)}
      onClick={() => {
        if (def.id.startsWith("u:")) { rememberNames([def]); own.add(def); }
        toggle(def.id);
      }}
      className="pick min-w-0 flex-col gap-0.5 px-0.5 py-1 text-xs"
    >
      <span aria-hidden className="flex h-10 w-10 items-center justify-center rounded-sm bg-piece-tile text-[1.75rem]"><PieceById id={def.id} color="w" def={def} /></span>
      <span className="w-full truncate">{def.id.startsWith("u:") ? def.name : nameOfPiece(def.id)}</span>
    </button>
  );
  return (
    <div className="space-y-2">
      <div role="group" aria-label={ask} className="flex flex-wrap gap-2 empty:hidden">
        {pick.any !== undefined && <button type="button" className="pick" aria-pressed={!on.length} onClick={() => onChange("")}>{cap(pick.any)}</button>}
        {pick.took && <button type="button" className="pick" aria-pressed={on.includes(TOOK)} onClick={() => toggle(TOOK)}>What it took</button>}
        {pick.self && <button type="button" className="pick" aria-pressed={on.includes(SELF)} onClick={() => toggle(SELF)}>{cap(pick.self)}</button>}
      </div>
      <div role="group" aria-label={ask} className="grid grid-cols-5 gap-1.5 sm:grid-cols-7">
        {shown.map(chip)}
        {theirs.map(chip)}
      </div>
      <div className="flex flex-wrap items-center gap-x-4">
        {!more && <button type="button" className={QUIET} onClick={() => setMore(true)}>More pieces</button>}
        {!mine && <button type="button" className={QUIET} onClick={() => void openMine()}>My own pieces</button>}
        {note && <span role="status" className="text-sm text-muted-foreground">{note}</span>}
      </div>
    </div>
  );
}
export const QUIET = "inline-flex min-h-11 cursor-pointer items-center gap-1.5 text-sm font-medium text-muted-foreground underline underline-offset-4 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

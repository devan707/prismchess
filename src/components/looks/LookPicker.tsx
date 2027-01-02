import { useMemo, useState } from "react";
import { PieceById } from "@/components/chess/PieceGlyph";
import { Sparkles } from "@/components/icons";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { PIECE_LIBRARY } from "@/game/pieces";
import type { PieceDef } from "@/game/types";
import { DEFAULT_SET, drawingFor, findSet, LIBRARY, MATCHABLE_PIECES } from "@/looks/catalog";
import { groupName } from "@/looks/strip";
import type { PieceLook, PieceSet } from "@/looks/types";

export interface LookPickerProps {
  value: PieceLook | null | undefined;
  onChange: (look: PieceLook) => void;
  /** Sends the selected look straight into the Wizard as a starting picture. */
  onCustomize?: (look: PieceLook) => void;
  /** On a page of its own that scrolls: a few first, then all of them, and no scrolling inside. */
  flat?: boolean;
}

/** How many there are to begin with on such a page. */
const FIRST = 9;

export const SETS_GROUP = "Matches the set";
const EXTRA_NAMES: Record<string, string> = { TR: "Trebuchet" };

interface Choice {
  key: string;
  name: string;
  group: string;
  look: PieceLook;
}

const LOOKS = Object.values(LIBRARY).sort(
  (a, b) => a.group.localeCompare(b.group) || a.name.localeCompare(b.name),
);
export const CHOICES: Choice[] = [
  ...MATCHABLE_PIECES.map((id) => ({
    key: `set:${id}`,
    name: PIECE_LIBRARY[id]?.name ?? EXTRA_NAMES[id] ?? id,
    group: SETS_GROUP,
    look: { from: "set", piece: id } as PieceLook,
  })),
  ...LOOKS.map((l) => ({
    key: `library:${l.id}`,
    name: l.name,
    group: groupName(l.group),
    look: { from: "library", id: l.id } as PieceLook,
  })),
];
export const GROUPS = [...new Set(CHOICES.map((c) => c.group))];

function keyOf(look: PieceLook | null | undefined) {
  if (look?.from === "set") return `set:${look.piece}`;
  if (look?.from === "library") return `library:${look.id}`;
  return null;
}

/** A piece definition just for drawing one look. */
export function sampleDef(look: PieceLook, name = "Piece"): PieceDef {
  return { id: "u:sample", name, glyph: "❓", emoji: true, look };
}

/** Name and picture URL for a ready-made look, so the Wizard can start from it. */
export function lookReference(look: PieceLook, set: PieceSet): { name: string; src: string } | null {
  const choice = CHOICES.find((c) => c.key === keyOf(look));
  if (!choice) return null;
  const shown = drawingFor({ id: "u:sample", color: "w" }, sampleDef(look, choice.name), set.symbols ? (findSet(DEFAULT_SET) ?? set) : set);
  return shown.kind === "symbol" ? null : { name: choice.name, src: shown.src };
}

/** Grid of ready-made looks. Saves only the choice; it uploads nothing. */
export function LookPicker({ value, onChange, onCustomize, flat }: LookPickerProps) {
  const [query, setQuery] = useState("");
  const [group, setGroup] = useState(GROUPS[0]);
  const q = query.trim().toLowerCase();
  const shown = useMemo(
    () => CHOICES.filter((c) => (q ? c.name.toLowerCase().includes(q) || (c.group !== SETS_GROUP && c.group.toLowerCase().includes(q)) : c.group === group)),
    [q, group],
  );
  const current = keyOf(value);
  const picked = CHOICES.find((c) => c.key === current);
  const [all, setAll] = useState(false);
  // The one that's picked is always among the first.
  const few = flat && !all && shown.length > FIRST + 3;
  const now = few ? shown.find((c) => c.key === current) : undefined;
  const list = few ? (now && shown.indexOf(now) >= FIRST ? [now, ...shown.slice(0, FIRST - 1)] : shown.slice(0, FIRST)) : shown;

  return (
    <div className="space-y-3">
      <Input
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Search looks"
        aria-label="Search looks"
      />
      {!q && GROUPS.length > 1 && (
        <div className="flex flex-wrap gap-1.5">
          {GROUPS.map((g) => (
            <button
              key={g}
              type="button"
              className="pick"
              aria-pressed={g === group}
              onClick={() => { setGroup(g); setAll(false); }}
            >
              {g}
            </button>
          ))}
        </div>
      )}
      {!q && group === SETS_GROUP && (
        <p className="text-xs text-muted-foreground">
          These change with the chess set, so the piece always fits in.
        </p>
      )}
      {picked && onCustomize && (
        <Button type="button" variant="outline" className="h-11 w-full font-semibold" onClick={() => onCustomize(picked.look)}>
          <Sparkles className="h-4 w-4" aria-hidden /> Customize {picked.name} with the Wizard
        </Button>
      )}
      <div className={`grid grid-cols-3 gap-2 p-0.5 sm:grid-cols-4 ${flat ? "" : "max-h-[50vh] overflow-y-auto"}`}>
        {list.map((c) => {
          const def = sampleDef(c.look, c.name);
          return (
            <button
              key={c.key}
              type="button"
              aria-pressed={c.key === current}
              onClick={() => onChange(c.look)}
              className={`cursor-pointer rounded-md border p-1.5 text-center transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                c.key === current ? "prism-edge" : "hover:border-foreground/40"
              }`}
            >
              <span
                aria-hidden
                className="flex justify-center gap-0.5 rounded-sm bg-piece-tile py-1 text-[1.6rem]"
              >
                <PieceById id={def.id} color="w" def={def} lazy />
                <PieceById id={def.id} color="b" def={def} lazy />
              </span>
              <span className="mt-1 block truncate text-[11px] font-medium">{c.name}</span>
            </button>
          );
        })}
      </div>
      {few && <Button type="button" variant="outline" className="h-11 w-full" onClick={() => setAll(true)}>Show all {shown.length}</Button>}
      {shown.length === 0 && (
        <p className="py-4 text-center text-sm text-muted-foreground">No looks match that.</p>
      )}
    </div>
  );
}

/** The same picker in a dialog. */
export function LookPickerDialog({
  open,
  onOpenChange,
  title = "Pick a look",
  onReset,
  resetLabel = "Use the normal look",
  ...picker
}: LookPickerProps & {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title?: string;
  onReset?: () => void;
  resetLabel?: string;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>Looks never change how a piece moves.</DialogDescription>
        </DialogHeader>
        <LookPicker {...picker} />
        {onReset && (
          <Button type="button" variant="outline" size="sm" onClick={onReset}>
            {resetLabel}
          </Button>
        )}
      </DialogContent>
    </Dialog>
  );
}

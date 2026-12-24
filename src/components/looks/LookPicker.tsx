import { useMemo, useState } from "react";
import { PieceById } from "@/components/chess/PieceGlyph";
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
import { LIBRARY, MATCHABLE_PIECES } from "@/looks/catalog";
import type { PieceLook } from "@/looks/types";

export interface LookPickerProps {
  value: PieceLook | null | undefined;
  onChange: (look: PieceLook) => void;
}

const SETS_GROUP = "Matches the set";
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
const CHOICES: Choice[] = [
  ...MATCHABLE_PIECES.map((id) => ({
    key: `set:${id}`,
    name: PIECE_LIBRARY[id]?.name ?? EXTRA_NAMES[id] ?? id,
    group: SETS_GROUP,
    look: { from: "set", piece: id } as PieceLook,
  })),
  ...LOOKS.map((l) => ({
    key: `library:${l.id}`,
    name: l.name,
    group: l.group.charAt(0).toUpperCase() + l.group.slice(1).replace(/-/g, " "),
    look: { from: "library", id: l.id } as PieceLook,
  })),
];
const GROUPS = [...new Set(CHOICES.map((c) => c.group))];

function keyOf(look: PieceLook | null | undefined) {
  if (look?.from === "set") return `set:${look.piece}`;
  if (look?.from === "library") return `library:${look.id}`;
  return null;
}

/** A piece definition just for drawing one look. */
export function sampleDef(look: PieceLook, name = "Piece"): PieceDef {
  return { id: "u:sample", name, glyph: "❓", emoji: true, look };
}

/** Grid of ready-made looks. Saves only the choice; it uploads nothing. */
export function LookPicker({ value, onChange }: LookPickerProps) {
  const [query, setQuery] = useState("");
  const [group, setGroup] = useState(GROUPS[0]);
  const q = query.trim().toLowerCase();
  const shown = useMemo(
    () => CHOICES.filter((c) => (q ? c.name.toLowerCase().includes(q) : c.group === group)),
    [q, group],
  );
  const current = keyOf(value);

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
            <Button
              key={g}
              type="button"
              size="sm"
              variant={g === group ? "default" : "outline"}
              aria-pressed={g === group}
              onClick={() => setGroup(g)}
            >
              {g}
            </Button>
          ))}
        </div>
      )}
      {!q && group === SETS_GROUP && (
        <p className="text-xs text-muted-foreground">
          These change with the chess set, so the piece always fits in.
        </p>
      )}
      <div className="grid max-h-[50vh] grid-cols-3 gap-2 overflow-y-auto p-0.5 sm:grid-cols-4">
        {shown.map((c) => {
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

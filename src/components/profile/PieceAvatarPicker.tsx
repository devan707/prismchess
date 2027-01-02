import { useMemo, useState } from "react";
import { CHOICES, GROUPS, SETS_GROUP } from "@/components/looks/LookPicker";
import { AvatarFace } from "@/components/profile/AvatarFace";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import type { Color } from "@/game/types";
import { pieceAvatar, readPieceAvatar } from "@/looks/avatar";

const SAMPLES = ["piece:w:animals/lion", "piece:b:D", "piece:w:K"];
const COLORS: { id: Color; name: string }[] = [{ id: "w", name: "Light" }, { id: "b", name: "Dark" }];

/** Opens every piece the game has art for. A tap on one wears it. */
export function PieceAvatarPicker({ value, onPick, disabled, line = "It shows next to your name right away." }: {
  value?: string | null;
  onPick: (avatar: string) => void;
  disabled?: boolean;
  line?: string;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button type="button" variant="outline" className="h-auto min-h-12 w-full justify-start gap-3 py-1.5" disabled={disabled} onClick={() => setOpen(true)}>
        <span aria-hidden className="flex -space-x-2">
          {SAMPLES.map((s) => <span key={s} className="h-9 w-9 rounded-full border bg-background"><AvatarFace avatar={s} /></span>)}
        </span>
        Choose from {CHOICES.length} pieces
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="font-display">Pick a piece</DialogTitle>
            <DialogDescription>{line}</DialogDescription>
          </DialogHeader>
          <Grid value={value} onPick={(a) => { setOpen(false); onPick(a); }} />
        </DialogContent>
      </Dialog>
    </>
  );
}

function Grid({ value, onPick }: { value?: string | null; onPick: (avatar: string) => void }) {
  const [color, setColor] = useState<Color>(readPieceAvatar(value)?.color ?? "w");
  const [group, setGroup] = useState(GROUPS[0]);
  const [query, setQuery] = useState("");
  const q = query.trim().toLowerCase();
  const shown = useMemo(
    () => CHOICES.filter((c) => (q ? c.name.toLowerCase().includes(q) : c.group === group)),
    [q, group],
  );

  return (
    <div className="min-w-0 space-y-3">
      <div role="group" aria-label="Color" className="grid grid-cols-2 gap-1.5">
        {COLORS.map((c) => (
          <button key={c.id} type="button" className="pick" aria-pressed={color === c.id} onClick={() => setColor(c.id)}>{c.name}</button>
        ))}
      </div>
      <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search pieces" aria-label="Search pieces" />
      {!q && (
        <div role="group" aria-label="Kind" className="flex flex-wrap gap-1.5">
          {GROUPS.map((g) => (
            <button key={g} type="button" className="pick" aria-pressed={g === group} onClick={() => setGroup(g)}>
              {g === SETS_GROUP ? "Chess pieces" : g}
            </button>
          ))}
        </div>
      )}
      <div className="grid max-h-[45vh] grid-cols-4 gap-2 overflow-y-auto p-0.5">
        {shown.map((c) => {
          const avatar = pieceAvatar(c.look, color)!;
          const selected = avatar === value;
          return (
            <button
              key={c.key}
              type="button"
              aria-pressed={selected}
              onClick={() => onPick(avatar)}
              className={`min-w-0 cursor-pointer rounded-md border p-1.5 text-center transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${selected ? "prism-edge" : "hover:border-foreground/40"}`}
            >
              <span aria-hidden className="block aspect-square"><AvatarFace avatar={avatar} /></span>
              <span className="mt-1 block truncate text-[11px] font-medium">{c.name}</span>
            </button>
          );
        })}
      </div>
      {shown.length === 0 && <p className="py-4 text-center text-sm text-muted-foreground">No pieces match that.</p>}
    </div>
  );
}

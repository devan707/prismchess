import { useState, type ReactNode } from "react";
import { PieceById } from "@/components/chess/PieceGlyph";
import { NativeSelect } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ALL_BUILTIN_IDS, PIECE_LIBRARY } from "@/game/pieces";
import { canBeBrought, EVERY_CHOICES, everyLabel, picksPieces, picksReach, POWERS, REACHES, SELF, type Power, type PowerAction, type PowerReach } from "@/game/powers";
import type { PieceId } from "@/game/types";

/** Pieces to pick from: the normal ones, and the game's own special ones behind a button. */
const NORMAL: PieceId[] = ["P", "N", "B", "R", "Q"];
const REST = ALL_BUILTIN_IDS.filter((id) => !NORMAL.includes(id) && canBeBrought(PIECE_LIBRARY[id]));

function PieceChips({ label, value, onChange, self, any }: {
  label: string;
  value: PieceId[];
  onChange: (next: PieceId[]) => void;
  /** The piece being made, where a copy of itself is one of the choices. */
  self?: boolean;
  /** Picking none of them means every piece. */
  any?: boolean;
}) {
  const toggle = (id: PieceId) => onChange(value.includes(id) ? value.filter((v) => v !== id) : [...value, id]);
  const [more, setMore] = useState(value.some((id) => REST.includes(id)));
  const shown = [...NORMAL, ...(more ? REST : [])];
  return (
    <div>
      <Label className="text-xs">{label}</Label>
      <div role="group" aria-label={label} className="mt-1 flex flex-wrap gap-2">
        {any && <button type="button" className="pick min-h-11 px-3 text-sm" aria-pressed={!value.length} onClick={() => onChange([])}>Any</button>}
        {shown.map((id) => {
          const def = PIECE_LIBRARY[id];
          return (
            <button key={id} type="button" className="pick h-11 w-11 p-1" aria-pressed={value.includes(id)} aria-label={def.name} title={def.name} onClick={() => toggle(id)}>
              <PieceById id={def.id} color="w" def={def} className="text-[1.7rem]" />
            </button>
          );
        })}
        {self && <button type="button" className="pick min-h-11 px-3 text-sm" aria-pressed={value.includes(SELF)} onClick={() => toggle(SELF)}>Itself</button>}
        {!more && <button type="button" className="pick min-h-11 px-3 text-sm" onClick={() => setMore(true)}>More</button>}
      </div>
    </div>
  );
}

/** The last choice in the list of powers: ask for one that isn't there. */
const OTHER = "other";

/** The step where a piece gets a power: one tick, and then a few choices that are already filled in. */
export function PowerStep({ step, value, onChange, asking, onAsking, children }: {
  step: number;
  value: Power | undefined;
  onChange: (p: Power | undefined) => void;
  /** They want one that isn't in the list, so `children` is there to ask for it. */
  asking?: boolean;
  onAsking?: (on: boolean) => void;
  children?: ReactNode;
}) {
  const set = (patch: Partial<Power>) => value && onChange({ ...value, ...patch });
  const start = (does: PowerAction) => onChange({ does, ...POWERS[does].starts });
  return (
    <section className="prism-panel rounded-lg border p-4 space-y-3">
      <h2 className="title-section">{step}. Power (optional)</h2>
      <p className="text-xs text-muted-foreground">
        Something it does instead of moving, like taking a piece from anywhere, freezing one or blowing itself up.
      </p>
      <label className="flex items-center gap-2 text-sm cursor-pointer">
        <input type="checkbox" checked={!!value || !!asking} onChange={(e) => { onAsking?.(false); if (e.target.checked) start("take"); else onChange(undefined); }} />
        This piece has a power
      </label>
      {(value || asking) && (
        <div className="space-y-3 text-sm">
          <div>
            <Label className="text-xs" htmlFor="power-does">What it does</Label>
            <NativeSelect
              id="power-does"
              value={asking ? OTHER : value!.does}
              onChange={(e) => {
                const other = e.target.value === OTHER;
                onAsking?.(other);
                if (other) onChange(undefined);
                else start(e.target.value as PowerAction);
              }}
            >
              {(Object.keys(POWERS) as PowerAction[]).map((a) => <option key={a} value={a}>{POWERS[a].label}</option>)}
              {onAsking && <option value={OTHER}>Something else</option>}
            </NativeSelect>
          </div>
          {asking && children}
          {value && POWERS[value.does].note && <p className="text-xs text-muted-foreground">{value.does === "shield" && "It can shield itself too. "}{POWERS[value.does].note}</p>}
          {value && picksPieces(value.does) && <PieceChips
            key={value.does}
            label="Which pieces"
            any={value.does !== "summon"}
            self={value.does === "summon"}
            value={value.pieces ?? []}
            onChange={(pieces) => set({ pieces: pieces.length || value.does === "summon" ? pieces : undefined })}
          />}
          {value && <div className="grid sm:grid-cols-2 gap-2">
            {picksReach(value.does) && <div>
              <Label className="text-xs" htmlFor="power-reach">Where</Label>
              <NativeSelect id="power-reach" value={value.reach} onChange={(e) => set({ reach: e.target.value as PowerReach })}>
                {(Object.keys(REACHES) as PowerReach[]).map((r) => <option key={r} value={r}>{REACHES[r].label}</option>)}
              </NativeSelect>
            </div>}
            {value.does !== "blast" && <div>
              <Label className="text-xs" htmlFor="power-every">How often</Label>
              <NativeSelect id="power-every" value={String(value.every)} onChange={(e) => set({ every: Number(e.target.value) })}>
                {EVERY_CHOICES.map((n) => <option key={n} value={n}>{everyLabel(n)}</option>)}
              </NativeSelect>
            </div>}
          </div>}
        </div>
      )}
    </section>
  );
}

/** What a pawn turns into, for a piece that turns into something as well. */
export const LIKE_A_PAWN: PieceId[] = ["Q", "R", "B", "N"];

/** One tick at the end of how it moves: what it becomes on the far side of the board. */
export function FarSide({ value, onChange }: { value: PieceId[] | undefined; onChange: (ids: PieceId[] | undefined) => void }) {
  return (
    <div className="space-y-2">
      <label className="flex min-h-11 cursor-pointer items-center gap-2 text-sm">
        <input type="checkbox" checked={!!value} onChange={(e) => onChange(e.target.checked ? LIKE_A_PAWN : undefined)} />
        Turns into another piece at the far end, like a Pawn
      </label>
      {value && <PieceChips label="The player picks one of these" value={value} onChange={onChange} />}
    </div>
  );
}

/** What still has to be picked, or null. */
export function giftError(power: Power | undefined, promotes: PieceId[] | undefined): string | null {
  if (promotes && !promotes.length) return "Pick a piece it can turn into.";
  if (power?.does === "summon" && !power.pieces?.length) return "Pick a piece it can summon.";
  return null;
}

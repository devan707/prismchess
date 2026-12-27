import { Button } from "@/components/ui/button";
import type { MoveOption } from "@/game/customMovement";
import { NORMAL_MOVES } from "@/game/templates";

export const MAX_OPTIONS = 6;

const LIKE = [["K", "King"], ["R", "Rook"], ["B", "Bishop"], ["N", "Knight"]] as const;
const sameMove = (a: MoveOption, b: MoveOption) => JSON.stringify([a.kind, a.condition, a.steps]) === JSON.stringify([b.kind, b.condition, b.steps]);

/** The quick way to a new piece: add a normal piece's moves to it, or take them out. */
export function AlsoLike({ options, onChange, hint }: { options: MoveOption[]; onChange: (next: MoveOption[]) => void; /** The one a lesson asks for. */ hint?: string }) {
  return (
    <div className="space-y-1.5">
      <p className="text-sm font-semibold">Moves like a</p>
      <div className="flex flex-wrap gap-2">
        {LIKE.map(([id, name]) => {
          const [its] = NORMAL_MOVES[id];
          const on = options.some((o) => sameMove(o, its));
          return (
            <Button
              key={id}
              type="button"
              className={`min-h-11 ${hint === id ? "ring-2 ring-[#facc15] ring-offset-2 ring-offset-background" : ""}`}
              variant={on ? "default" : "outline"}
              aria-pressed={on}
              disabled={on ? options.length === 1 : options.length >= MAX_OPTIONS}
              onClick={() => onChange(on ? options.filter((o) => !sameMove(o, its)) : [...options, structuredClone(its)])}
            >
              {name}
            </Button>
          );
        })}
      </div>
    </div>
  );
}

import type { Color, GameState, PieceId } from "@/game/types";
import { getPiecePoints, materialDiff } from "@/game/pieceValue";
import { PieceGlyph } from "./PieceGlyph";

const names = (n: number, word: string) => (n === 1 ? word : `${n} ${word}s`);

/** What one player has captured, small enough for their name bar, and how many points they
 *  are ahead. Normal chess only: other games show it in a box of its own (Graveyard). */
export function Took({ state, by }: { state: GameState; by: Color }) {
  const counts = new Map<PieceId, number>();
  for (const p of state.captured[by]) counts.set(p.id, (counts.get(p.id) ?? 0) + 1);
  const worth = (id: PieceId) => getPiecePoints(id, state.registry[id]);
  // Pawns first and the queen last, as on other chess sites.
  const kinds = [...counts].sort(([a], [b]) => worth(a) - worth(b) || (a === "N" ? -1 : 1));
  const ahead = materialDiff(state, by);
  const color: Color = by === "w" ? "b" : "w";
  const said = kinds.length
    ? `Captured: ${kinds.map(([id, n]) => names(n, (state.registry[id]?.name ?? id).toLowerCase())).join(", ")}.`
    : "Nothing captured yet.";

  if (!kinds.length && ahead <= 0) return <span className="sr-only">{said}</span>;
  return (
    <span className="flex h-5 min-w-0 items-center gap-2">
      <span className="sr-only">
        {said}
        {ahead > 0 && ` ${names(ahead, "point")} ahead.`}
      </span>
      {kinds.length > 0 && (
        <span
          aria-hidden
          className="flex h-5 min-w-0 items-center overflow-hidden rounded bg-piece-tile px-1"
        >
          {kinds.map(([id, n]) => (
            <span key={id} className="flex shrink-0 [&:not(:first-child)]:ml-0.5">
              {Array.from({ length: n }, (_, i) => (
                <span
                  key={i}
                  className="flex h-[1.125rem] w-[1.125rem] [&:not(:first-child)]:-ml-2"
                >
                  <PieceGlyph
                    piece={{ id, color }}
                    def={state.registry[id]}
                    className="h-full w-full"
                  />
                </span>
              ))}
            </span>
          ))}
        </span>
      )}
      {ahead > 0 && (
        <span
          aria-hidden
          title="Points ahead"
          className="shrink-0 text-sm font-semibold tabular-nums"
        >
          +{ahead}
        </span>
      )}
    </span>
  );
}

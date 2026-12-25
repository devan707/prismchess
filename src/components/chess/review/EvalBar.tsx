import type { Standing } from "@/game/chess/review";
import type { Color } from "@/game/types";

/** "+1.4", "-0.3", "M3" for checkmate in three. */
export function scoreText(s: Standing): string {
  const { cp, mate } = s.score;
  if (mate !== undefined) return mate === 0 ? (s.chance === 1 ? "1-0" : "0-1") : `${mate > 0 ? "" : "-"}M${Math.abs(mate)}`;
  const pawns = (cp ?? 0) / 100;
  return `${pawns > 0 ? "+" : ""}${pawns.toFixed(1)}`;
}

export function scoreWords(s: Standing): string {
  const { mate } = s.score;
  if (mate) return `${mate > 0 ? "White" : "Black"} can checkmate in ${Math.abs(mate)}`;
  if (s.chance > 0.97) return "White is winning";
  if (s.chance < 0.03) return "Black is winning";
  if (Math.abs(s.chance - 0.5) < 0.05) return "The game is even";
  const side = s.chance > 0.5 ? "White" : "Black";
  const by = Math.abs(s.chance - 0.5);
  return `${side} is ${by < 0.13 ? "a little better" : by < 0.28 ? "better" : "much better"}`;
}

/** What a move did to that: "Before: even. Now: White is better." */
export function changeWords(before: Standing, after: Standing): string {
  const short = (s: Standing) => scoreWords(s).replace("The game is even", "even");
  const [was, is] = [short(before), short(after)];
  return was === is ? `Now: ${is}, as before.` : `Before: ${was}. Now: ${is}.`;
}

/** Who is ahead. The player at the bottom of the board fills it from the left. */
export function EvalBar({ standing, side }: { standing: Standing | null; side: Color }) {
  const chance = standing ? (side === "w" ? standing.chance : 1 - standing.chance) : 0.5;
  const light = side === "w";
  return (
    <div
      role="img"
      aria-label={standing ? `${scoreWords(standing)}, ${scoreText(standing)}` : "Not looked at yet"}
      className="relative h-5 w-full overflow-hidden rounded-md border"
      style={{ background: light ? "#2a2d34" : "#ebe8e1" }}
    >
      <div
        className="h-full transition-[width] duration-300 motion-reduce:transition-none"
        style={{ width: `${Math.max(2, Math.min(98, chance * 100))}%`, background: light ? "#ebe8e1" : "#2a2d34" }}
      />
      {standing && (
        <span
          className="absolute inset-y-0 flex items-center px-1.5 text-xs font-semibold tabular-nums"
          style={{
            [chance >= 0.5 ? "left" : "right"]: 0,
            color: (chance >= 0.5) === light ? "#1b1d22" : "#f3f1ec",
          }}
        >
          {scoreText(standing)}
        </span>
      )}
    </div>
  );
}

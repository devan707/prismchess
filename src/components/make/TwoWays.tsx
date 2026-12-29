import type { ReactNode } from "react";
import wizardUrl from "@/assets/wizard/card.webp";
import { PieceById } from "@/components/chess/PieceGlyph";
import { SceneBoard } from "@/components/pieces/maker/SceneBoard";
import { PIECE_LIBRARY } from "@/game/pieces";
import { START_WAYS } from "@/game/sentences";
import { cn } from "@/lib/utils";
import { squareStyle, useLooks } from "@/looks/context";

export type MakeWay = "hand" | "wizard";

const LINES: Record<"piece" | "game", Record<MakeWay, string>> = {
  piece: { hand: "Pick how it moves, step by step.", wizard: "Describe it, and he makes it." },
  game: { hand: "Pick a board, then change its pieces.", wizard: "Describe it, and he sets it up." },
};

/** A few squares with pieces on them: "w" and "b" say whose, then which one. */
const CORNER = [["bR", "", "bK", ""], ["", "bP", "", "bN"], ["wK", "", "wD", "wP"]];

function GameBoard() {
  const { board: theme } = useLooks();
  return (
    <div className="grid w-full grid-cols-4" style={{ containerType: "inline-size" }}>
      {CORNER.flatMap((row, r) => row.map((p, c) => (
        <span key={`${r}-${c}`} className="flex aspect-square items-center justify-center" style={{ ...squareStyle(theme, (r + c) % 2 === 1), fontSize: "16cqw" }}>
          {p && <PieceById id={p.slice(1)} color={p[0] as "w" | "b"} def={PIECE_LIBRARY[p.slice(1)]} />}
        </span>
      )))}
    </div>
  );
}

/** The two ways to make something, side by side and the same size. By hand comes first.
 *  `on` is the one that's open, on a page that shows it underneath. */
export function TwoWays({ makes, on, onPick, label }: { makes: "piece" | "game"; on?: MakeWay; onPick: (way: MakeWay) => void; label: string }) {
  const way = (w: MakeWay, title: string, picture: ReactNode) => (
    <button
      type="button"
      aria-pressed={on ? on === w : undefined}
      onClick={() => onPick(w)}
      className={cn(
        "prism-panel flex cursor-pointer flex-col overflow-hidden rounded-xl border border-input text-left transition hover:border-foreground/60 lg:flex-row lg:items-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        on === w && "prism-edge",
        on && on !== w && "opacity-75 hover:opacity-100",
      )}
    >
      <span aria-hidden className={cn("pointer-events-none block w-full shrink-0 overflow-hidden lg:w-56", makes === "game" ? "aspect-[4/3]" : "aspect-square")}>{picture}</span>
      <span className="block p-3">
        <span className="block font-display text-lg font-bold leading-tight">{title}</span>
        <span className="mt-1 block text-sm leading-snug text-muted-foreground">{LINES[makes][w]}</span>
        {w === "hand" && <span className="mt-1 block text-sm font-semibold">Always free</span>}
      </span>
    </button>
  );
  return (
    <div role="group" aria-label={label} className="grid grid-cols-2 gap-3">
      {way("hand", "Build it yourself", makes === "game" ? <GameBoard /> : <SceneBoard def={PIECE_LIBRARY.N} lines={START_WAYS.N} open={null} />)}
      {way("wizard", "Ask the Wizard", <img src={wizardUrl} alt="" width={260} height={260} className="h-full w-full object-cover object-top" />)}
    </div>
  );
}

import type { ReactNode } from "react";
import wizardUrl from "@/assets/wizard/card.webp";
import { SceneBoard } from "@/components/pieces/maker/SceneBoard";
import { PIECE_LIBRARY } from "@/game/pieces";
import { START_WAYS } from "@/game/sentences";

export type MakeWay = "hand" | "wizard";

const LINES: Record<MakeWay, string> = { hand: "Pick how it moves, step by step.", wizard: "Describe it, and he makes it." };

/** The two ways to make a piece, side by side and the same size. By hand comes first. */
export function TwoWays({ onPick, label }: { onPick: (way: MakeWay) => void; label: string }) {
  const way = (w: MakeWay, title: string, picture: ReactNode) => (
    <button
      type="button"
      onClick={() => onPick(w)}
      className="prism-panel flex cursor-pointer flex-col overflow-hidden rounded-xl border border-input text-left transition hover:border-foreground/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring lg:flex-row lg:items-center"
    >
      <span aria-hidden className="pointer-events-none block aspect-square w-full shrink-0 overflow-hidden lg:w-56">{picture}</span>
      <span className="block p-3">
        <span className="block font-display text-lg font-bold leading-tight">{title}</span>
        <span className="mt-1 block text-sm leading-snug text-muted-foreground">{LINES[w]}</span>
        {w === "hand" && <span className="mt-1 block text-sm font-semibold">Always free</span>}
      </span>
    </button>
  );
  return (
    <div role="group" aria-label={label} className="grid grid-cols-2 gap-3">
      {way("hand", "Build it yourself", <SceneBoard def={PIECE_LIBRARY.N} lines={START_WAYS.N} open={null} />)}
      {way("wizard", "Ask the Wizard", <img src={wizardUrl} alt="" width={260} height={260} className="h-full w-full object-cover object-top" />)}
    </div>
  );
}

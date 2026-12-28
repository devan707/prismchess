import type { Moment } from "@/game/moments";
import type { GameState } from "@/game/types";
import { whyLine } from "@/lib/moment-words";

/** "That was awesome!" over the board for a moment, with why. Nothing to tap, and a tap goes to
 *  the board. It stands in the half where the move didn't end. */
export function Cheer({ moment, state, top }: { moment: Moment | null; state: GameState; /** The side at the top of the screen. */ top: "w" | "b" }) {
  const to = moment && state.history[moment.ply - 1]?.to;
  const high = !!to && (top === "b" ? to.r >= state.rows / 2 : to.r < state.rows / 2);
  return (
    <div aria-live="polite" className={`pointer-events-none absolute inset-x-0 z-40 grid place-items-center px-3 ${high ? "bottom-[14%]" : "top-[14%]"}`}>
      {moment && (
        <div key={moment.ply} className="cheer prism-edge max-w-full rounded-xl bg-background/90 px-5 py-3 text-center shadow-2xl">
          <p className="font-display text-2xl font-bold leading-tight">That was awesome!</p>
          <p className="mt-0.5 text-sm text-foreground/85 [overflow-wrap:anywhere]">{whyLine(moment.why, state.registry)}</p>
        </div>
      )}
    </div>
  );
}

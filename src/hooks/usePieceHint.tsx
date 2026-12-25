/** Two short hints for games with pieces of their own: tap a piece, and then its bar.
 *  They go away for good once the player has read a full card, or after three games. */
import { useEffect, useState, useSyncExternalStore } from "react";
import type { GameState } from "@/game/types";

const KEY = "play:piece-hint";
const GAMES = 3;
const listeners = new Set<() => void>();
/** For browsers that refuse to store anything: lasts for this visit. */
let kept: number | null = null;

/** In how many games they were shown. Once a card was read, that's all of them. */
function shownIn(): number {
  if (kept !== null) return kept;
  try {
    kept = Number(localStorage.getItem(KEY)) || 0;
  } catch {
    kept = 0;
  }
  return kept;
}
function save(n: number) {
  kept = n;
  try {
    localStorage.setItem(KEY, String(n));
  } catch {
    /* private mode */
  }
  listeners.forEach((l) => l());
}

/** The player has seen a full card, so there's nothing left to explain. */
export const cardRead = () => void (shownIn() <= GAMES && save(GAMES + 1));

const NORMAL = new Set(["P", "N", "B", "R", "Q", "K"]);
/** Whether the game has a piece that chess players don't know yet. */
export const hasNewPieces = (s: GameState) =>
  s.board.some((row) => row.some((p) => p && !NORMAL.has(p.id))) ||
  [s.reserves.w, s.reserves.b].some((r) => Object.keys(r).some((id) => !NORMAL.has(id) && (r[id] ?? 0) > 0));

export function usePieceHint(state: GameState, { picked, off, beside }: { picked: boolean; off: boolean; beside: boolean }) {
  const count = useSyncExternalStore(
    (l) => (listeners.add(l), () => void listeners.delete(l)),
    shownIn,
    () => GAMES,
  );
  const [fresh] = useState(() => hasNewPieces(state));
  // Counted when the game gets going, so a look at a board isn't a game yet.
  const [counted, setCounted] = useState(false);
  const [tapped, setTapped] = useState(false);
  const active = fresh && !off && (counted ? count <= GAMES : count < GAMES);
  const started = state.history.length > 0;
  useEffect(() => {
    if (!active || counted || !started) return;
    setCounted(true);
    save(shownIn() + 1);
  }, [active, counted, started]);
  useEffect(() => {
    if (!picked) return;
    setTapped(true);
    if (beside && fresh) cardRead(); // the whole card is beside the board
  }, [picked, beside, fresh]);
  return {
    /** Before the first piece is tapped. */
    tap: active && !tapped,
    /** While a piece is in the bar. */
    more: active,
  };
}

export const TapHint = () => (
  <span className="block truncate text-xs leading-5 text-muted-foreground">
    <span className="short:hidden">Tap a piece to see what it does.</span>
    <span className="hidden short:portrait:inline">Tap a piece for info.</span>
    <span className="hidden short:landscape:inline">Info: tap a piece</span>
  </span>
);

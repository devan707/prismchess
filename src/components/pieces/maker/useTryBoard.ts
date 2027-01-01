import { useCallback, useMemo, useState } from "react";
import { isChoice, moveFor, type Choice } from "@/game/choose";
import { allLegalMoves, moveTargetsFrom } from "@/game/moves";
import { applyMove } from "@/game/rules";
import { standStill, tryState } from "@/game/tryout";
import type { GameState, Move, PieceDef, PieceId, Square } from "@/game/types";

/** One piece on a board with the game's own rules, where the other side stands still. */
export function useTryBoard(def: PieceDef, onMove?: () => void) {
  const start = useMemo(() => tryState(def), [def]);
  const [state, setState] = useState<GameState>(start);
  const [adding, setAdding] = useState<PieceId | null>(null);
  const [asking, setAsking] = useState<Choice | null>(null);
  const [round, setRound] = useState(0);
  const mine = useMemo(() => state.board.flatMap((row, r) => row.flatMap((p, c) => (p?.id === def.id && p.color === "w" ? [{ r, c }] : [])))[0], [state, def.id]);
  const play = (m: Move) => { setState(standStill(applyMove(state, m))); setAdding(null); setAsking(null); onMove?.(); };
  const move = (from: Square, to: Square, power?: number, pick?: PieceId) => {
    const m = moveFor(state, from, to, power, pick);
    if (!m) return false;
    if (isChoice(m)) setAsking(m); else play(m);
    return true;
  };
  const drops = useMemo(() => (adding ? allLegalMoves(state).filter((m) => m.kind === "drop" && m.dropPieceId === adding) : []), [adding, state]);
  const drop = (_: PieceId, to: Square) => { const m = drops.find((d) => d.to.r === to.r && d.to.c === to.c); if (m) play(m); return !!m; };
  const legalFor = useCallback((sq: Square | null) => (sq ? moveTargetsFrom(state, sq) : []), [state]);
  const again = () => { setState(start); setAdding(null); setAsking(null); setRound((n) => n + 1); };
  return { start, state, setState, adding, setAdding, asking, setAsking, round, mine, move, drops, drop, legalFor, again };
}

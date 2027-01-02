import { moveNote } from "@/game/explain";
import { wonHow } from "@/game/game-rules";
import { Component, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Board } from "@/components/chess/Board";
import { PromotionDialog } from "@/components/chess/PromotionDialog";
import { BarReserves } from "@/components/designer/ReservesPanel";
import { RotateCcw } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { requestMove } from "@/game/ai/engine";
import { chooseMove } from "@/game/ai/index";
import { choiceTitle, isChoice, moveFor, type Choice } from "@/game/choose";
import { allLegalMoves, moveTargetsFrom, secondStepLine } from "@/game/moves";
import { applyMove, gameStatus, type GameStatus } from "@/game/rules";
import type { Color, Design, GameState, Move, PieceId, Square } from "@/game/types";
import { boardAt } from "@/lib/board-post";
import { recordCreationPlays } from "@/lib/player-email.functions";
import { VariantLooks } from "@/looks/context";
import { usePieceInHand } from "./PieceInHand";

const NO_MOVES: Move[] = [];
/** So the computer doesn't answer before the player's piece is there. */
const BREATH = 650;

/** Which game this is, for the number of plays on its card. */
export interface CountsAs { gameId?: string | null; builtinId?: string | null }

/** Where a board that comes and goes leaves its game, so it goes on from there. Null is the start. */
export interface Keep { state: GameState | null; put: (state: GameState | null) => void }

/** A board inside a post, with the game's own rules. Whoever's turn it is, is who the reader
 *  plays, against the easy computer. In a puzzle, one move has to end it. With `countsAs` null
 *  nothing is counted as a play. */
export function LiveBoard({ design, moves = NO_MOVES, puzzle, countsAs, keep }: { design: Design; moves?: Move[]; puzzle?: boolean; countsAs?: CountsAs | null; keep?: Keep }) {
  const start = useMemo(() => boardAt(design, moves), [design, moves]);
  const broken = <p className="rounded-md border p-4 text-sm text-muted-foreground">This board can't be shown.</p>;
  if (!start) return broken;
  return (
    <Guard instead={broken}>
      <VariantLooks art={design.art}><Playing start={start} design={design} puzzle={puzzle} countsAs={countsAs} keep={keep} /></VariantLooks>
    </Guard>
  );
}

/** One board that breaks doesn't take the whole feed with it. */
class Guard extends Component<{ instead: ReactNode; children: ReactNode }, { broke: boolean }> {
  state = { broke: false };
  static getDerivedStateFromError() { return { broke: true }; }
  render() { return this.state.broke ? this.props.instead : this.props.children; }
}

const SIDE: Record<Color, string> = { w: "White", b: "Black" };

function ending(status: GameStatus, me: Color, puzzle?: boolean): string {
  if (!("winner" in status)) return status.kind === "stalemate" ? "Stalemate. It's a draw." : "It's a draw.";
  const won = status.winner === me;
  if (puzzle) return won ? "That's it. You found it." : "Not that one.";
  return `${status.kind === "checkmate" ? "Checkmate. " : status.kind === "won" ? `${wonHow(status.how)} ` : ""}${won ? "You won." : "The computer won."}`;
}

function Playing({ start, design, puzzle, countsAs, keep }: { start: GameState; design: Design; puzzle?: boolean; countsAs?: CountsAs | null; keep?: Keep }) {
  const [state, setState] = useState(keep?.state ?? start);
  const [adding, setAdding] = useState<PieceId | null>(null);
  const [promoting, setPromoting] = useState<Choice | null>(null);
  const me = start.turn;
  const status = useMemo(() => gameStatus(state), [state]);
  const over = status.kind !== "playing";
  const moved = state !== start;
  const missed = !!puzzle && !over && moved && state.turn !== me;
  const mine = !over && !missed && state.turn === me;

  const put = keep?.put;
  useEffect(() => { put?.(state === start ? null : state); }, [put, state, start]);

  // The computer's answer.
  useEffect(() => {
    if (over || missed || state.turn === me) return;
    let alive = true;
    const since = Date.now();
    requestMove(state, "easy", { hardTimeoutMs: 15_000 })
      .catch(() => null)
      .then(async (m) => {
        await new Promise((r) => setTimeout(r, Math.max(0, BREATH - (Date.now() - since))));
        const move = m ?? (alive ? chooseMove(state, "easy") : null);
        if (alive && move) setState((s) => (s === state ? applyMove(s, move) : s));
      });
    return () => { alive = false; };
  }, [state, over, missed, me]);

  // A first move counts as a play, as on the game's own board.
  const counted = useRef(false);
  const play = (m: Move) => {
    setState(applyMove(state, m));
    setAdding(null);
    setPromoting(null);
    if (counted.current || puzzle || countsAs === null) return;
    counted.current = true;
    const pieceDefIds = [...new Set(design.placements.map((p) => p.pieceId))].filter((id) => /^u:[a-z0-9]{1,20}$/.test(id)).slice(0, 40);
    if (pieceDefIds.length || countsAs?.gameId || countsAs?.builtinId) {
      recordCreationPlays({ data: { pieceDefIds, gameId: countsAs?.gameId ?? null, builtinId: countsAs?.builtinId ?? null } }).catch(() => {});
    }
  };
  const move = (from: Square, to: Square, power?: number, pick?: PieceId) => {
    const m = mine && moveFor(state, from, to, power, pick);
    if (!m) return false;
    if (isChoice(m)) setPromoting(m);
    else play(m);
    return true;
  };
  const drops = useMemo(() => (mine && adding ? allLegalMoves(state).filter((m) => m.kind === "drop" && m.dropPieceId === adding) : []), [mine, adding, state]);
  const drop = (_: PieceId, to: Square) => {
    const m = drops.find((d) => d.to.r === to.r && d.to.c === to.c);
    if (m) play(m);
    return !!m;
  };
  const legalFor = useCallback((sq: Square | null) => (sq ? moveTargetsFrom(state, sq) : []), [state]);
  const again = () => { setState(start); setAdding(null); setPromoting(null); };

  const hand = usePieceInHand(state);
  const between = mine ? secondStepLine(state) : null;
  const line = over ? ending(status, me, puzzle)
    : missed ? "Not that one. Have another go."
    : !mine ? "The computer is thinking."
    : between ?? (puzzle ? `You're ${SIDE[me]}. One move wins.`
      : moved ? (status.kind === "playing" && status.check ? "You're in check." : `Your move${moveNote(state)}.`)
      : `You're ${SIDE[me]}. Tap a piece to start.`);
  const hasReserves = Object.values(start.reserves[me]).some((n) => n > 0);
  return (
    <div className="[&>.grid]:mx-auto">
      <Board
        quiet
        state={state}
        humanColor={me}
        flipped={false}
        disabled={!mine}
        explore={over ? "This game is over." : missed ? "Tap Try again to have another go." : undefined}
        allowEnemyInspect
        onSelectionChange={hand.onSelectionChange}
        legalFor={legalFor}
        onMove={move}
        dropPiece={adding}
        dropTargets={drops.map((d) => d.to)}
        onDrop={drop}
      />
      {hasReserves && <div className="flex flex-wrap gap-1.5 pt-2.5"><BarReserves state={state} color={me} selectedDrop={adding} onSelectDrop={setAdding} disabled={!mine} /></div>}
      <div className="flex min-h-12 items-center justify-between gap-2 pt-1">
        {(!over && !missed && !between && hand.tip) || <p role="status" className="text-sm text-foreground/85">{line}</p>}
        {moved && <Button variant="ghost" size="sm" className="h-11 shrink-0" onClick={again}><RotateCcw /> {puzzle && !(over && "winner" in status && status.winner === me) ? "Try again" : "Start over"}</Button>}
      </div>
      {promoting && (
        <PromotionDialog
          open
          color={me}
          options={promoting.options}
          title={choiceTitle(state, promoting)}
          registry={state.registry}
          onChoose={(id) => move(promoting.from, promoting.to, promoting.power, id)}
          onCancel={() => setPromoting(null)}
        />
      )}
    </div>
  );
}

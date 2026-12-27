import { useEffect, useMemo, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Link } from "@tanstack/react-router";
import { Board } from "@/components/chess/Board";
import { ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight } from "@/components/icons";
import { FullScreen } from "@/components/make/FullScreen";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { EmptyState } from "@/components/ui/empty-state";
import { errorText } from "@/components/forum/parts";
import { useBackCloses } from "@/hooks/useBackCloses";
import type { Design, Move } from "@/game/types";
import { boardAt, isOver, lastPlayable, winningMoves } from "@/lib/board-post";
import { readGameToPost } from "@/lib/feed.functions";
import { listGameHistory, type HistoryEntry } from "@/lib/history.functions";
import { when } from "@/lib/when";
import { VariantLooks } from "@/looks/context";

/** A moment of a finished game, as the post keeps it, with what shows it before it's posted. */
export interface PickedBoard {
  source: "solo" | "multiplayer";
  id: string;
  move: number;
  puzzle: boolean;
  name: string;
  design: Design;
  moves: Move[];
}

const HOW: Record<HistoryEntry["outcome"], string> = { win: "You won", loss: "You lost", draw: "A draw", unfinished: "" };

/** First one of their finished games, then the moment in it. */
export function BoardPicker({ onPick, onClose }: { onPick: (b: PickedBoard) => void; onClose: () => void }) {
  useBackCloses(true, onClose);
  const list = useServerFn(listGameHistory);
  const [games, setGames] = useState<HistoryEntry[] | "failed" | null>(null);
  const [game, setGame] = useState<HistoryEntry | null>(null);
  useEffect(() => {
    let alive = true;
    list().then((g) => { if (alive) setGames(g.filter((x) => x.outcome !== "unfinished")); }).catch(() => { if (alive) setGames("failed"); });
    return () => { alive = false; };
  }, [list]);
  return (
    <FullScreen title="Pick a game you played" line="Then pick the move. Your post shows the board as it was." onClose={onClose} narrow>
      {games === null ? <p role="status" className="py-10 text-center text-sm text-muted-foreground">Loading…</p>
        : games === "failed" ? <EmptyState art="offline" title="Couldn't load your games" line="Check your connection, then try again." />
        : games.length === 0 ? (
          <EmptyState art="games" title="No finished games yet" line="Finish a game, and you can show any moment of it here.">
            <Button asChild variant="outline"><Link to="/play">Play a game</Link></Button>
          </EmptyState>
        ) : (
          <ul className="prism-panel divide-y rounded-xl border">
            {games.map((g) => (
              <li key={`${g.source}:${g.id}`}>
                <button type="button" onClick={() => setGame(g)} className="flex min-h-14 w-full cursor-pointer items-center gap-3 px-4 py-2 text-left hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring">
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium">{g.designName}</span>
                    <span className="block truncate text-xs text-muted-foreground">
                      {HOW[g.outcome]} · against {g.source === "solo" ? "the computer" : (g.opponentName ?? "another player")} · {when(g.endedAt)}
                    </span>
                  </span>
                  <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
                </button>
              </li>
            ))}
          </ul>
        )}
      {game && <Moment key={game.id} game={game} onPick={onPick} onClose={() => setGame(null)} />}
    </FullScreen>
  );
}

function Moment({ game, onPick, onClose }: { game: HistoryEntry; onPick: (b: PickedBoard) => void; onClose: () => void }) {
  useBackCloses(true, onClose);
  const read = useServerFn(readGameToPost);
  const [got, setGot] = useState<{ name: string; design: Design; moves: Move[] } | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [at, setAt] = useState(0);
  const [puzzle, setPuzzle] = useState(true);
  useEffect(() => {
    let alive = true;
    read({ data: { source: game.source, id: game.id } })
      .then((g) => {
        if (!alive) return;
        if (!g) return setProblem("That game isn't here anymore.");
        setAt(lastPlayable(g.design, g.moves));
        setGot(g);
      })
      .catch((e) => { if (alive) setProblem(errorText(e, "Couldn't load that game.")); });
    return () => { alive = false; };
  }, [read, game]);

  const state = useMemo(() => got && boardAt(got.design, got.moves, at), [got, at]);
  const wins = useMemo(() => (state && !state.pendingHand ? winningMoves(state).length : 0), [state]);
  const no = !state ? "This moment can't be shown." : isOver(state) ? "The game is over here. Go back a move." : state.pendingHand ? "Halfway through a turn. Go one move on, or back." : null;
  const last = got?.moves.length ?? 0;
  const step = (to: number, label: string, Icon: typeof ChevronLeft) => (
    <Button type="button" variant="outline" className="h-12" aria-label={label} disabled={to === at || to < 0 || to > last} onClick={() => setAt(to)}><Icon /></Button>
  );
  return (
    <FullScreen
      title={game.designName}
      line="Step to the moment you want to show."
      back
      narrow
      onClose={onClose}
      footer={got && (
        <Button className="h-12 w-full text-base" disabled={!!no} onClick={() => onPick({ source: game.source, id: game.id, move: at, puzzle: puzzle && wins > 0, name: got.name, design: got.design, moves: got.moves.slice(0, at) })}>
          Use this board
        </Button>
      )}
    >
      {problem ? <EmptyState art="lost" title="Can't use this one" line={problem} /> : !got ? (
        <p role="status" className="py-10 text-center text-sm text-muted-foreground">Loading…</p>
      ) : (
        <div className="space-y-3 [&>.grid]:mx-auto">
          {state && <VariantLooks art={got.design.art}><Board quiet disabled state={state} humanColor={state.turn} flipped={false} legalFor={() => []} onMove={() => false} /></VariantLooks>}
          <div className="grid grid-cols-4 gap-2">
            {step(0, "To the start", ChevronsLeft)}
            {step(at - 1, "One move back", ChevronLeft)}
            {step(at + 1, "One move on", ChevronRight)}
            {step(last, "To the end", ChevronsRight)}
          </div>
          <p role="status" className="text-center text-sm text-muted-foreground">
            {no ?? `${at === 0 ? "The start" : `After move ${at} of ${last}`}. ${state!.turn === "w" ? "White" : "Black"} to move.`}
          </p>
          {!no && wins > 0 && (
            <label className="prism-panel flex min-h-12 cursor-pointer items-center gap-3 rounded-xl border px-4 py-2 text-sm">
              <Checkbox checked={puzzle} onCheckedChange={(v) => setPuzzle(v === true)} />
              <span><span className="font-medium">Make it a puzzle.</span> One move wins here, and people try to find it.</span>
            </label>
          )}
        </div>
      )}
    </FullScreen>
  );
}

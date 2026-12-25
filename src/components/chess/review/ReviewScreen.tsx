import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Board } from "@/components/chess/Board";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight, MessagesSquare, RefreshCw } from "@/components/icons";
import { applyMove, initialStateFromDesign } from "@/game/rules";
import { standardDesign } from "@/game/standard";
import type { Color, GameState, Move } from "@/game/types";
import { reviewGame, type GameReview, type MoveReview } from "@/game/chess/review";
import { toSan } from "@/game/chess/notation";
import { dropStockfish, loadStockfish } from "@/game/chess/stockfish";
import { RATINGS } from "@/game/chess/rating";
import { BackArrow, BAR } from "@/components/shell/PageBar";
import { BoardMarks } from "./BoardMarks";
import { changeWords, EvalBar } from "./EvalBar";
import { ReviewGraph } from "./ReviewGraph";
import { describeMove, RATING_LOOK } from "./ratings";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  history: Move[];
  /** Whose side is at the bottom of the board. */
  side: Color;
  names: Record<Color, string>;
  /** "You won by checkmate", for example. */
  result?: string;
  /** Opens the chat about this game, where there is one. */
  onTalk?: () => void;
}

/** Step through a finished game of normal chess with every move rated.
 *  Never open this while a game against a person is still going. */
export function ReviewScreen(props: Props) {
  return (
    <Dialog open={props.open} onOpenChange={props.onOpenChange}>
      <DialogContent
        className="left-0 top-0 block h-dvh max-h-none w-screen max-w-none translate-x-0 translate-y-0 rounded-none border-0 bg-background p-0 text-foreground sm:p-0 [&>button:last-child]:hidden"
      >
        {props.open && <Review {...props} />}
      </DialogContent>
    </Dialog>
  );
}

function Review({ onOpenChange, history, side, names, result, onTalk }: Props) {
  const total = history.length;
  const [review, setReview] = useState<GameReview | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [at, setAt] = useState(0);
  const [showBetter, setShowBetter] = useState(false);

  useEffect(() => {
    const stop = new AbortController();
    setFailed(false);
    loadStockfish()
      .then((engine) =>
        reviewGame(engine, history, {
          signal: stop.signal,
          onProgress: (r) => { if (!stop.signal.aborted) setReview(r); },
        }),
      )
      .then((r) => { if (!stop.signal.aborted) setReview(r); })
      .catch(() => { if (!stop.signal.aborted) setFailed(true); });
    return () => stop.abort();
  }, [history, attempt]);

  const states = useMemo(() => {
    const out: GameState[] = [initialStateFromDesign(standardDesign())];
    for (const m of history) out.push(applyMove(out[out.length - 1], m));
    return out;
  }, [history]);

  const go = useCallback((ply: number) => {
    setAt(Math.max(0, Math.min(total, ply)));
    setShowBetter(false);
  }, [total]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement | null)?.tagName === "INPUT") return;
      if (e.key === "ArrowLeft") go(at - 1);
      else if (e.key === "ArrowRight") go(at + 1);
      else return;
      e.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [at, go]);

  const current: MoveReview | null = at > 0 ? (review?.moves[at - 1] ?? null) : null;
  const wasBest = !current?.best || current.best.san === current.san;
  const better = showBetter && current?.best && !wasBest ? current.best : null;
  // The better move is shown on the board as it stood before the move that was played.
  const shown = better ? states[at - 1] : states[at];
  const standing = review?.standings[at] ?? null;
  // The checkmate on the board says it all.
  const over = standing?.score.mate === 0;
  const looked = review?.moves.length ?? 0;

  return (
    <div className="min-h-full pb-8">
      <header className={BAR}>
        <div className="mx-auto flex h-14 max-w-5xl items-center gap-1 pl-1 pr-3">
          <BackArrow onClick={() => onOpenChange(false)} />
          <div className="min-w-0 flex-1">
            <DialogTitle className="truncate text-lg font-bold leading-tight">Game review</DialogTitle>
            <DialogDescription className="truncate text-xs first-letter:uppercase">{result ?? "Every move, rated"}</DialogDescription>
          </div>
        </div>
      </header>

      <div className="mx-auto mt-3 grid w-full max-w-5xl gap-4 px-3 md:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="mx-auto w-full max-w-[min(100%,34rem)] space-y-2">
          <EvalBar standing={standing} side={side} />
          <div className="pointer-events-none relative w-full [&>div:first-child]:max-w-none">
            <Board state={shown} humanColor={side} flipped={false} quiet legalFor={() => []} onMove={() => false} disabled />
            <BoardMarks
              side={side}
              badge={!better && current ? { square: history[at - 1].to, rating: current.rating } : null}
              arrow={better?.move.from ? { from: better.move.from, to: better.move.to } : null}
            />
          </div>

          <div aria-live="polite" className="flex min-h-[5.5rem] items-center gap-3 prism-panel rounded-xl border px-3 py-2">
            {at === 0 ? (
              <p className="text-sm text-muted-foreground">Step through the game to see how each move did.</p>
            ) : current ? (
              <>
                <Sign rating={current.rating} className="h-8 w-8 text-sm" />
                <div className="min-w-0 flex-1">
                  <p className="font-semibold">
                    {current.san} <span className="font-normal text-muted-foreground">{RATING_LOOK[current.rating].name}</span>
                  </p>
                  <p className="text-sm text-muted-foreground">
                    {better ? `The better way: ${current.line.slice(0, 4).join(" ")}` : describeMove(current)}
                  </p>
                  {!better && standing && !over && (
                    <p className="text-xs text-muted-foreground">
                      {changeWords(review!.standings[at - 1], standing)}
                    </p>
                  )}
                </div>
                {!wasBest && (
                  <Button variant="outline" className="h-11 shrink-0 px-3" aria-pressed={showBetter} onClick={() => setShowBetter((v) => !v)}>
                    {showBetter ? "Back" : "Show it"}
                  </Button>
                )}
              </>
            ) : (
              <p className="text-sm text-muted-foreground">Still looking at this move.</p>
            )}
          </div>

          <div className="grid grid-cols-4 gap-2">
            <Button variant="outline" className="h-12" aria-label="First position" onClick={() => go(0)} disabled={at === 0}><ChevronsLeft /></Button>
            <Button variant="outline" className="h-12" aria-label="Previous move" onClick={() => go(at - 1)} disabled={at === 0}><ChevronLeft /></Button>
            <Button variant="outline" className="h-12" aria-label="Next move" onClick={() => go(at + 1)} disabled={at === total}><ChevronRight /></Button>
            <Button variant="outline" className="h-12" aria-label="Last position" onClick={() => go(total)} disabled={at === total}><ChevronsRight /></Button>
          </div>
          {onTalk && <Button variant="secondary" className="h-11 w-full" onClick={onTalk}><MessagesSquare /> Talk about this game</Button>}
        </div>

        <div className="space-y-4">
          {failed ? (
            <div role="alert" className="space-y-2 prism-panel rounded-xl border p-3 text-sm">
              <p>The review couldn't load. Check your connection and try again. You can still step through the moves.</p>
              <Button variant="secondary" className="h-11" onClick={() => { dropStockfish(); setAttempt((n) => n + 1); }}><RefreshCw /> Try again</Button>
            </div>
          ) : !review?.done ? (
            <div className="space-y-1.5" role="status">
              <p className="text-sm text-muted-foreground">Looking at move {Math.min(total, looked + 1)} of {total}</p>
              <div className="h-1.5 overflow-hidden rounded-full bg-muted">
                <div className="h-full bg-primary transition-[width]" style={{ width: `${(looked / Math.max(1, total)) * 100}%` }} />
              </div>
            </div>
          ) : null}

          {review && <ReviewGraph review={review} total={total} at={at} onPick={go} />}
          <MoveList review={review} states={states} history={history} at={at} onPick={go} />
          {review?.done && <Summary review={review} names={names} side={side} />}
          <p className="text-xs text-muted-foreground">
            Reviewed by Stockfish 19, free software under the GPL v3.{" "}
            <a className="underline underline-offset-2" href="/engine/README.txt" target="_blank" rel="noreferrer">License and source</a>
          </p>
        </div>
      </div>
    </div>
  );
}

function Sign({ rating, className = "" }: { rating: MoveReview["rating"]; className?: string }) {
  const look = RATING_LOOK[rating];
  return (
    <span
      aria-hidden
      className={`inline-flex shrink-0 items-center justify-center rounded-full font-extrabold ${className}`}
      style={{ background: look.color, color: "#15171c" }}
    >
      {look.sign}
    </span>
  );
}

function Summary({ review, names, side }: { review: GameReview; names: Record<Color, string>; side: Color }) {
  const order: Color[] = side === "w" ? ["w", "b"] : ["b", "w"];
  return (
    <table className="w-full overflow-hidden prism-panel rounded-xl border text-sm">
      <thead>
        <tr className="border-b">
          <th scope="col" className="px-3 py-2 text-left font-normal text-muted-foreground">Accuracy</th>
          {order.map((c) => (
            <th key={c} scope="col" className="w-24 px-2 py-2 text-center align-bottom">
              <span className="block truncate text-xs font-normal text-muted-foreground">{names[c]}</span>
              <span className="font-display text-xl font-semibold tabular-nums">{review.accuracy[c] ?? "–"}</span>
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {RATINGS.filter((r) => review.counts.w[r] + review.counts.b[r] > 0).map((r) => (
          <tr key={r}>
            <th scope="row" className="px-3 py-1 text-left font-normal">
              <span className="flex items-center gap-2"><Sign rating={r} className="h-5 w-5 text-[10px]" /> {RATING_LOOK[r].name}</span>
            </th>
            {order.map((c) => (
              <td key={c} className="px-2 py-1 text-center tabular-nums">{review.counts[c][r]}</td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function MoveList({ review, states, history, at, onPick }: {
  review: GameReview | null;
  states: GameState[];
  history: Move[];
  at: number;
  onPick: (ply: number) => void;
}) {
  const names = useMemo(() => history.map((m, i) => toSan(states[i], m)), [history, states]);
  const active = useRef<HTMLButtonElement>(null);
  const box = useRef<HTMLOListElement>(null);
  useEffect(() => {
    // Scroll the list itself, never the page.
    const b = active.current, l = box.current;
    if (b && l) l.scrollTop = b.offsetTop - l.offsetTop - l.clientHeight / 2;
  }, [at]);
  const cell = (ply: number) => {
    if (ply >= history.length) return <span />;
    const m = review?.moves[ply];
    const on = at === ply + 1;
    return (
      <button
        ref={on ? active : undefined}
        type="button"
        onClick={() => onPick(ply + 1)}
        aria-current={on ? "step" : undefined}
        aria-label={`${names[ply]}${m ? `, ${RATING_LOOK[m.rating].name}` : ""}`}
        className={`flex min-h-9 items-center gap-2 rounded px-2 text-left text-sm ${on ? "bg-accent font-semibold text-accent-foreground" : "hover:bg-muted"}`}
      >
        {m ? <Sign rating={m.rating} className="h-4 w-4 text-[9px]" /> : <span className="h-4 w-4" />}
        {names[ply]}
      </button>
    );
  };
  return (
    <ol ref={box} className="relative max-h-48 md:max-h-72 overflow-y-auto prism-panel rounded-xl border p-1" aria-label="Moves">
      {Array.from({ length: Math.ceil(history.length / 2) }, (_, i) => (
        <li key={i} className="grid grid-cols-[2.25rem_1fr_1fr] items-center gap-1">
          <span className="text-right text-xs tabular-nums text-muted-foreground">{i + 1}.</span>
          {cell(i * 2)}
          {cell(i * 2 + 1)}
        </li>
      ))}
    </ol>
  );
}

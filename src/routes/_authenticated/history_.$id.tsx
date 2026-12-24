import { createFileRoute, Link, useRouter } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Button } from "@/components/ui/button";
import { AppShell } from "@/components/shell/AppShell";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight, Brain } from "@/components/icons";
import { Board } from "@/components/chess/Board";
import { GameReview } from "@/components/chess/review/GameReview";
import { MoveHistory } from "@/components/chess/MoveHistory";
import { getSoloGame, type SoloGameDetail } from "@/lib/history.functions";
import { END_REASON_LABEL, initialStateFromDesign, replayMoves } from "@/game/rules";
import { isStandardChess } from "@/game/standard";
import { levelName } from "@/game/chess/levels";
import { fmtMove } from "@/lib/api/analyze-game.functions";
import type { MoveTarget, Square } from "@/game/types";
import { LookSheet } from "@/components/looks/LookSheet";
import { StillBoard } from "@/components/looks/SampleBoard";
import { VariantLooks } from "@/looks/context";

export const Route = createFileRoute("/_authenticated/history_/$id")({
  head: () => ({
    meta: [{ title: "Game replay · Prism Chess" }],
  }),
  component: HistoryDetail,
  errorComponent: ({ reset }) => {
    const router = useRouter();
    return <Missing onRetry={() => { reset(); router.invalidate(); }} />;
  },
  notFoundComponent: () => <Missing />,
});

function Missing({ onRetry }: { onRetry?: () => void }) {
  return (
    <AppShell title="Past game" back="/history">
      <EmptyState art="offline" title="Couldn't open this game" line="Try again in a moment.">
        {onRetry && <Button onClick={onRetry}>Try again</Button>}
        <Button asChild variant="outline"><Link to="/history">Past games</Link></Button>
      </EmptyState>
    </AppShell>
  );
}

function HistoryDetail() {
  const { id } = Route.useParams();
  const fetchGame = useServerFn(getSoloGame);
  const [game, setGame] = useState<SoloGameDetail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [viewIndex, setViewIndex] = useState(0);
  const [reviewOpen, setReviewOpen] = useState(false);
  const standard = useMemo(() => !!game && isStandardChess(game.design), [game]);

  useEffect(() => {
    setError(null);
    fetchGame({ data: { id } })
      .then((g) => { setGame(g); setViewIndex(g.moves.length); })
      .catch((e) => setError(e instanceof Error ? e.message : "Failed to load game"));
  }, [fetchGame, id]);

  const startState = useMemo(() => (game ? initialStateFromDesign(game.design) : null), [game]);
  const displayed = useMemo(() => {
    if (!game || !startState) return null;
    return replayMoves(game.moves.slice(0, viewIndex), startState);
  }, [game, startState, viewIndex]);

  const moveLabels = useMemo(() => {
    if (!game || !startState) return [] as string[];
    // Replay incrementally so each label sees the state-before-move.
    const labels: string[] = [];
    let s = startState;
    game.moves.forEach((m, i) => {
      labels.push(fmtMove(m, s.cols, i + 1, s.registry));
      s = replayMoves([m], s);
    });
    return labels;
  }, [game, startState]);

  if (error) return <Missing />;
  if (!game || !displayed) {
    return (
      <AppShell title="Past game" back="/history">
        <p role="status" className="py-10 text-center text-sm text-muted-foreground">Loading…</p>
      </AppShell>
    );
  }

  const total = game.moves.length;
  const currentLabel = viewIndex > 0 ? moveLabels[viewIndex - 1] : null;
  const noLegal = (_sq: Square | null): MoveTarget[] => [];
  const noopMove = (_f: Square, _t: Square) => false;
  const outcome: "win" | "loss" | "draw" =
    game.result === "draw" ? "draw" : game.result === game.humanColor ? "win" : "loss";
  const outcomeLabel = outcome === "win" ? "You won" : outcome === "loss" ? "You lost" : "Draw";
  const when = new Date(game.endedAt).toLocaleString(undefined, {
    month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit",
  });

  return (
    <VariantLooks art={game.design.art}>
    <AppShell
      title={game.designName}
      back="/history"
      actions={
        <LookSheet
          art={game.design.art}
          rows={displayed.rows}
          cols={displayed.cols}
          board={<StillBoard state={displayed} />}
        />
      }
    >
      <div className="space-y-3">
        <div className="px-1">
          <p className="title-card">{outcomeLabel}</p>
          <p className="text-sm text-muted-foreground">
            Computer, {levelName(game.difficulty)}. {when}. <span className="first-letter:uppercase">{END_REASON_LABEL[game.resultReason] ?? game.resultReason}</span>
          </p>
        </div>

        <Card className="space-y-2 p-3">
          <div className="text-center text-sm text-muted-foreground">
            {viewIndex === 0
              ? "Starting position"
              : `Move ${viewIndex} of ${total}${currentLabel ? `: ${currentLabel}` : ""}`}
          </div>
          <div className="mx-auto w-full max-w-[440px]">
            <Board
              state={displayed}
              humanColor={game.humanColor}
              flipped={false}
              legalFor={noLegal}
              onMove={noopMove}
              disabled
            />
          </div>
          <div className="flex items-center justify-center gap-1">
            <Button variant="ghost" size="icon" aria-label="Start"
              onClick={() => setViewIndex(0)} disabled={viewIndex === 0}>
              <ChevronsLeft />
            </Button>
            <Button variant="ghost" size="icon" aria-label="Previous"
              onClick={() => setViewIndex((i) => Math.max(0, i - 1))} disabled={viewIndex === 0}>
              <ChevronLeft />
            </Button>
            <span className="tabular-nums text-xs min-w-[5rem] text-center">{viewIndex} / {total}</span>
            <Button variant="ghost" size="icon" aria-label="Next"
              onClick={() => setViewIndex((i) => Math.min(total, i + 1))} disabled={viewIndex >= total}>
              <ChevronRight />
            </Button>
            <Button variant="ghost" size="icon" aria-label="End"
              onClick={() => setViewIndex(total)} disabled={viewIndex >= total}>
              <ChevronsRight />
            </Button>
          </div>
        </Card>

        {standard && total > 0 && (
          <Button className="w-full" onClick={() => setReviewOpen(true)}>
            <Brain /> Review the game
          </Button>
        )}

        <MoveHistory state={displayed} />
        <GameReview
          open={reviewOpen}
          onOpenChange={setReviewOpen}
          history={game.moves}
          side={game.humanColor}
          names={{
            w: game.humanColor === "w" ? "You" : "Computer",
            b: game.humanColor === "b" ? "You" : "Computer",
          }}
          result={`${outcomeLabel} ${END_REASON_LABEL[game.resultReason] ?? ""}`.trim()}
        />
      </div>
    </AppShell>
    </VariantLooks>
  );
}

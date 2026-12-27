import { useMemo, useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { ChevronLeft, ChevronRight, BookOpen } from "@/components/icons";
import { PieceById } from "@/components/chess/PieceGlyph";
import { MoveDiagram } from "@/components/chess/MoveDiagram";
import { PieceReachPreview } from "@/components/pieces/PieceReachPreview";
import { PIECE_LIBRARY } from "@/game/pieces";
import { shownSlides, type GameTutorial } from "@/game/tutorials";
import type { Design, PieceDef } from "@/game/types";
import { markTutorialSeen } from "@/lib/tutorial-state";
import { cn } from "@/lib/utils";

interface Props {
  gameId: string;
  gameName: string;
  tutorial: GameTutorial;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  design: Design;
  /** Opened again during a game, so the last button only closes it. */
  playing?: boolean;
  /** What the last button says instead. */
  done?: string;
}

export function TutorialDialog({
  gameId,
  gameName,
  tutorial,
  open,
  onOpenChange,
  design,
  playing,
  done,
}: Props) {
  const [idx, setIdx] = useState(0);
  const slides = useMemo(() => shownSlides(tutorial, design), [tutorial, design]);
  const slide = slides[Math.min(idx, slides.length - 1)];
  const last = idx >= slides.length - 1;

  const close = () => {
    markTutorialSeen(gameId);
    setIdx(0);
    onOpenChange(false);
  };

  if (!slide) return null;

  const pid = slide.pieceId;
  const slideDef: PieceDef | undefined = pid
    ? design.customPieces.find((p) => p.id === pid) ?? PIECE_LIBRARY[pid]
    : undefined;
  const builtinHasDiagram = pid ? !!PIECE_LIBRARY[pid] : false;

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        if (!o) close();
        else onOpenChange(true);
      }}
    >
      <DialogContent className="max-w-md p-0 overflow-hidden">
        <DialogHeader className="px-5 pt-5 pb-2">
          <div className="flex items-center gap-2 text-xs text-muted-foreground uppercase tracking-wide">
            <BookOpen className="h-3.5 w-3.5" />
            How to play
            <span aria-hidden>·</span>
            <span className="truncate">{gameName}</span>
          </div>
          <DialogTitle className="title-section mt-1">{slide.title}</DialogTitle>
        </DialogHeader>

        <div className="max-h-[60dvh] min-h-[180px] overflow-y-auto px-5 pb-3">
          {pid && slideDef && (
            <div className="mb-3 rounded-lg border bg-card/60 p-3">
              <div className="flex items-center gap-3 mb-3">
                <div className="h-12 w-12 rounded-md bg-background border flex items-center justify-center">
                  <PieceById
                    id={pid}
                    color="w"
                    def={slideDef}
                    className="h-9 w-9"
                  />
                </div>
                <div>
                  <div className="title-card">
                    {slideDef.name}
                  </div>
                  <div className="text-xs text-muted-foreground uppercase tracking-wide">
                    Special piece
                  </div>
                </div>
              </div>
              <div className="flex justify-center">
                {builtinHasDiagram ? (
                  <MoveDiagram id={pid} color="w" maxSize={180} />
                ) : (
                  <PieceReachPreview def={slideDef} size={9} />
                )}
              </div>
              {slide.facts ? <Facts lines={slide.facts} className="mt-3" /> : !builtinHasDiagram && slideDef.movementSummary && (
                <p className="mt-3 text-sm leading-relaxed text-foreground/90 whitespace-pre-wrap">
                  {slideDef.movementSummary}
                </p>
              )}
            </div>
          )}
          {!pid && slide.facts && <Facts lines={slide.facts} />}
          {slide.body && (
            <p className="text-sm text-foreground/90 leading-relaxed">{slide.body}</p>
          )}
          {slide.bullets && slide.bullets.length > 0 && (
            <ul className="mt-3 space-y-1.5 text-sm text-foreground/90 list-disc pl-5">
              {slide.bullets.map((b: string, i: number) => (
                <li key={i}>{b}</li>
              ))}
            </ul>
          )}
        </div>

        <div className="flex items-center justify-center gap-1 pb-2" aria-hidden>
          {slides.map((_slide, i: number) => (
            <span
              key={i}
              className={cn(
                "h-1.5 rounded-full transition-all",
                i === idx ? "w-5 bg-primary" : "w-1.5 bg-muted",
              )}
            />
          ))}
        </div>

        <div className="px-4 py-3 border-t flex items-center justify-between bg-muted/30">
          <Button
            variant="ghost"
            size="sm"
            disabled={idx === 0}
            onClick={() => setIdx((i) => Math.max(0, i - 1))}
          >
            <ChevronLeft className="h-4 w-4 mr-1" /> Back
          </Button>
          <span className="text-xs text-muted-foreground">
            {idx + 1} / {slides.length}
          </span>
          {last ? (
            <Button size="sm" onClick={close}>
              {done ?? (playing ? "Back to the game" : "Start playing")}
            </Button>
          ) : (
            <Button size="sm" onClick={() => setIdx((i) => Math.min(slides.length - 1, i + 1))}>
              Next <ChevronRight className="h-4 w-4 ml-1" />
            </Button>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

/** Lines worked out from the game itself. */
function Facts({ lines, className }: { lines: string[]; className?: string }) {
  return (
    <ul className={cn("list-disc space-y-1.5 pl-5 text-sm text-foreground/90", className)}>
      {lines.map((l) => <li key={l}>{l}</li>)}
    </ul>
  );
}

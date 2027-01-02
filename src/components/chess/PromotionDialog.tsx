import { isMovePick, movePickLabel } from "@/game/choose";
import { useRef } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { PieceById } from "./PieceGlyph";
import type { Color, PieceDef, PieceId } from "@/game/types";

interface Props {
  open: boolean;
  color: Color;
  options: PieceId[];
  registry: Record<PieceId, PieceDef>;
  /** What is being chosen, when it isn't what a pawn becomes. */
  title?: string;
  onChoose: (p: PieceId) => void;
  /** Closing the box puts the pawn back, since nothing has been played yet. */
  onCancel: () => void;
}

export function PromotionDialog({ open, color, options, registry, title = "Promote pawn", onChoose, onCancel }: Props) {
  // Stays as it was while the box fades away, when there's nothing left to choose.
  const shown = useRef({ title, options });
  if (open) shown.current = { title, options };
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onCancel()}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle className="font-display">{shown.current.title}</DialogTitle>
        </DialogHeader>
        <div className="flex flex-wrap justify-center gap-3 py-2">
          {shown.current.options.map((id) => (
            <Button
              key={id}
              variant="outline"
              className="h-20 w-20 bg-piece-tile text-4xl hover:bg-piece-tile hover:brightness-110"
              onClick={() => onChoose(id)}
              aria-label={isMovePick(id) ? movePickLabel(id) : registry[id]?.name ?? id}
              title={registry[id]?.name}
            >
              {isMovePick(id) ? <span className="text-sm">{movePickLabel(id)}</span> : <PieceById id={id} color={color} def={registry[id]} className="text-5xl" />}
            </Button>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
}

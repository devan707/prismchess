import { toast } from "sonner";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Flag, Handshake, Undo } from "@/components/icons";
import type { DrawAnswer } from "@/game/chess/opponent";

const DRAW_WORDS: Record<DrawAnswer, string> = {
  accept: "The computer takes the draw.",
  "too-early": "The computer says it's too early for a draw.",
  decline: "The computer wants to play on.",
};

interface Props {
  over: boolean;
  onTakeBack?: () => void;
  /** With a clock running, moves are final. */
  hideTakeBack: boolean;
  canOfferDraw: boolean;
  offering: boolean;
  onOfferDraw: () => Promise<DrawAnswer>;
  onResign: () => void;
}

/** Take back, offer a draw, resign: right under the board. */
export function GameActions({ over, onTakeBack, hideTakeBack, canOfferDraw, offering, onOfferDraw, onResign }: Props) {
  if (over) return null;
  const draw = async () => {
    const answer = await onOfferDraw();
    if (answer === "accept") toast.success(DRAW_WORDS.accept);
    else toast.message(DRAW_WORDS[answer]);
  };
  return (
    <div className="flex w-full max-w-[min(92vw,640px)] gap-2">
      {!hideTakeBack && (
        <Button variant="outline" className="h-11 flex-1 px-2" onClick={onTakeBack} disabled={!onTakeBack}>
          <Undo /> Take back
        </Button>
      )}
      <Button variant="outline" className="h-11 flex-1 px-2" onClick={draw} disabled={!canOfferDraw}>
        <Handshake /> {offering ? "Asking…" : "Offer draw"}
      </Button>
      <AlertDialog>
        <AlertDialogTrigger asChild>
          <Button variant="outline" className="h-11 flex-1 px-2"><Flag /> Resign</Button>
        </AlertDialogTrigger>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Resign this game?</AlertDialogTitle>
            <AlertDialogDescription>The computer gets the win. You can look back at the game right after.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep playing</AlertDialogCancel>
            <AlertDialogAction onClick={onResign}>Resign</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

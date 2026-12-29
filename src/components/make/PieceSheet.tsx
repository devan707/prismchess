import { useState, type ReactNode } from "react";
import { toast } from "sonner";
import { ArtPickButton } from "@/components/art/ArtEditor";
import { PieceById } from "@/components/chess/PieceGlyph";
import { ChevronLeft, ChevronRight, Images, Shuffle, Undo, Wand2 } from "@/components/icons";
import { LookPicker } from "@/components/looks/LookPicker";
import { HowItMoves } from "@/components/pieces/HowItMoves";
import { PieceBuilderForm } from "@/components/pieces/PieceBuilderForm";
import { PieceLibraryPanel } from "@/components/pieces/PieceLibraryPanel";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { PIECE_LIBRARY } from "@/game/pieces";
import { crowned, lostPromotion, ownMovesFrom, standIns, type Slot } from "@/game/templates";
import type { Design, PieceDef } from "@/game/types";
import { pictureLook } from "@/lib/own-pictures";
import type { PieceLook } from "@/looks/types";
import { FullScreen } from "./FullScreen";

interface Props {
  design: Design;
  slot: Slot;
  /** Where it opens, when that isn't the list of changes. */
  first?: "moves";
  /** This change took castling away. */
  noCastling: boolean;
  onClose: () => void;
  onLook: (look: PieceLook | null) => void;
  /** `keepLook`: it's the same piece with moves of its own, so it stays as it looks. */
  onSwap: (to: PieceDef, keepLook?: boolean) => void;
  onPutBack: () => void;
}

/** Everything a player can change about one kind of piece in their game. */
export function PieceSheet({ design, slot, first, noCastling, onClose, onLook, onSwap, onPutBack }: Props) {
  const [step, setStep] = useState<"menu" | "look" | "swap" | "moves">(first ?? "menu");
  const { id, def, each, was } = slot;
  const look = design.art?.looks?.[id];
  const old = was.map((d) => d.name).join(" and ");
  const swap = (to: PieceDef) => onSwap(def.royal && !to.royal ? crowned(to) : to);

  if (step === "moves") {
    const start = ownMovesFrom(slot);
    return (
      <FullScreen
        title={`${start.name}: its own moves`}
        line={`It starts with ${def.options ? "the moves it has now" : "the normal moves"}. Change them, try them out, then put it in your game.`}
        onClose={() => setStep("menu")}
      >
        <PieceBuilderForm
          template={{ pieceId: id, slug: "", name: start.name, description: start.description ?? "", def: start, visibility: "private", imageUrl: start.imageUrl ?? null }}
          onUse={(made) => onSwap(def.royal ? { ...made, royal: true } : made, true)}
        />
      </FullScreen>
    );
  }

  return (
    <Sheet open onOpenChange={(open) => { if (!open) onClose(); }}>
      <SheetContent side="bottom" className="mx-auto max-h-[86dvh] max-w-xl space-y-4 overflow-y-auto pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:border-x">
        <SheetHeader>
          <div className="flex items-center gap-3">
            {step === "menu" ? (
              <span aria-hidden className="flex shrink-0 rounded-md bg-piece-tile px-1 text-[2rem]">
                <PieceById id={id} color="w" def={def} />
                <PieceById id={id} color="b" def={def} />
              </span>
            ) : (
              <Button size="icon" variant="ghost" className="-ml-2 shrink-0" aria-label="Back" onClick={() => setStep("menu")}><ChevronLeft /></Button>
            )}
            <div className="min-w-0">
              <SheetTitle className="truncate font-display">{step === "look" ? `A new look for the ${def.name}` : step === "swap" ? `Swap the ${def.name}` : def.name}</SheetTitle>
              <SheetDescription>
                {step === "look" ? "It moves the same as before."
                  : step === "swap" ? "The new one moves its own way."
                  : `${old ? `In place of the ${old}. ` : ""}${each} on each side${each > 1 ? ". A change goes for all of them" : ""}.`}
              </SheetDescription>
            </div>
          </div>
        </SheetHeader>

        {step === "menu" && (
          <>
            {!PIECE_LIBRARY[def.id] && <HowItMoves def={def} />}
            {noCastling && <Note>There's no castling in this game now. It needs the normal King and Rook.</Note>}
            {lostPromotion(slot) && <Note>These don't turn into another piece at the far end. Only Pawns and Shapeshifter Pawns do.</Note>}
            <div className="space-y-2">
              <Row icon={<Images />} name="Pick a new look" line="Over 150 in the gallery. It moves the same." onClick={() => setStep("look")} />
              <ArtPickButton
                kind="piece"
                label="Use your own picture"
                takes="1 shard when you share it"
                className="h-14 w-full justify-start gap-3 border-border bg-transparent px-3 text-base font-semibold shadow-none [&_svg]:mr-0 [&_svg]:size-5"
                onDone={async ({ blob }) => {
                  try { onLook(await pictureLook(blob)); } catch { toast.error("We couldn't use that picture. Try another one."); }
                }}
              />
              <Row icon={<Shuffle />} name="Swap it for another piece" line={def.royal ? "Another king, or a piece players made." : "A Dragon, a Wizard, or one players made."} onClick={() => setStep("swap")} />
              <Row icon={<Wand2 />} name="Change how it moves" line="Give it moves of your own." onClick={() => setStep("moves")} />
              {look && <Row icon={<Undo />} name="Take the new look off" onClick={() => onLook(null)} />}
              {old && <Row icon={<Undo />} name={`Put the ${old} back`} onClick={onPutBack} />}
            </div>
          </>
        )}

        {step === "look" && <LookPicker value={look} onChange={onLook} />}

        {step === "swap" && (
          <div className="space-y-4">
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
              {standIns(design, slot).map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => swap(p)}
                  className="cursor-pointer rounded-md border p-1.5 text-center transition hover:border-foreground/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <span aria-hidden className="flex justify-center rounded-sm bg-piece-tile py-1 text-[1.8rem]"><PieceById id={p.id} color="w" def={p} /></span>
                  <span className="mt-1 block text-xs font-medium leading-tight">{p.name}</span>
                </button>
              ))}
            </div>
            <PieceLibraryPanel alreadyInDesign={design.customPieces.map((p) => p.id)} onAdd={swap} use="Use" />
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
}

const Note = ({ children }: { children: ReactNode }) => <p className="prism-panel rounded-md border px-3 py-2 text-sm">{children}</p>;

function Row({ icon, name, line, onClick }: { icon: ReactNode; name: string; line?: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex min-h-14 w-full cursor-pointer items-center gap-3 rounded-md border px-3 py-2 text-left transition hover:border-foreground/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring [&_svg]:size-5 [&_svg]:shrink-0"
    >
      {icon}
      <span className="min-w-0 flex-1">
        <span className="block font-semibold">{name}</span>
        {line && <span className="block text-sm text-muted-foreground">{line}</span>}
      </span>
      <ChevronRight aria-hidden className="text-muted-foreground" />
    </button>
  );
}

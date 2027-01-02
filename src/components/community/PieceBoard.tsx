import { useMemo } from "react";
import { Board } from "@/components/chess/Board";
import { PromotionDialog } from "@/components/chess/PromotionDialog";
import { BarReserves } from "@/components/designer/ReservesPanel";
import { RotateCcw } from "@/components/icons";
import { useTryBoard } from "@/components/pieces/maker/useTryBoard";
import { Button } from "@/components/ui/button";
import { choiceTitle } from "@/game/choose";
import { secondStepLine } from "@/game/moves";
import { buttonsOf } from "@/game/powers";
import { roomFor } from "@/game/tryout";
import type { PieceDef } from "@/game/types";
import type { Json } from "@/integrations/supabase/types";
import { boardRoom, OnSight } from "./OnSight";
import { usePieceInHand } from "./PieceInHand";

/** A piece that goes very far needs a board too big for a card. */
const MOST_ROWS = 9;
export const withPicture = (raw: Json, image?: string | null): PieceDef => { const own = raw as unknown as PieceDef; return { ...own, imageUrl: image ?? own.imageUrl }; };
export function fitsInCard(def: PieceDef): boolean { try { return roomFor(def) <= MOST_ROWS; } catch { return false; } }

/** A new piece that can be moved right in the feed, among a few others to take. */
export function PieceBoard({ def, onMove }: { def: PieceDef; onMove?: () => void }) {
  const size = useMemo(() => roomFor(def), [def]);
  return <OnSight shape={boardRoom(size, size)}><Playing key={def.id} def={def} onMove={onMove} /></OnSight>;
}

function Playing({ def, onMove }: { def: PieceDef; onMove?: () => void }) {
  const t = useTryBoard(def, onMove), { state } = t;
  const hand = usePieceInHand(state);
  const moved = state !== t.start;
  // The board hangs the buttons for a piece's abilities under itself.
  const buttons = buttonsOf(def).length > 0;
  const between = secondStepLine(state);
  const line = between ?? (!t.mine ? "It's gone." : moved ? "Move it again." : def.immobile ? "It stays where it is. Move the pieces around it."
    : buttons ? "Tap your piece. Its abilities are under the board." : "Tap a marked square to move it.");
  return (
    <div>
      <Board key={t.round} quiet state={state} humanColor="w" flipped={false} allowEnemyInspect startWith={t.mine} onSelectionChange={hand.onSelectionChange} legalFor={t.legalFor} onMove={t.move}
        dropPiece={t.adding} dropTargets={t.drops.map((d) => d.to)} onDrop={t.drop} />
      {Object.values(state.reserves.w).some((n) => n > 0) && <div className="flex flex-wrap gap-1.5 pt-2.5"><BarReserves state={state} color="w" selectedDrop={t.adding} onSelectDrop={t.setAdding} disabled={false} /></div>}
      <div className={`flex min-h-12 items-center justify-between gap-2 ${buttons ? "pt-10" : "pt-1"}`}>
        {(!between && hand.tip) || <p role="status" className="text-sm text-foreground/85">{line}</p>}
        {moved && <Button variant="ghost" size="sm" className="h-11 shrink-0" onClick={t.again}><RotateCcw /> Start over</Button>}
      </div>
      {t.asking && (
        <PromotionDialog open color="w" options={t.asking.options} title={choiceTitle(state, t.asking)} registry={state.registry}
          onChoose={(id) => t.move(t.asking!.from, t.asking!.to, t.asking!.power, id)} onCancel={() => t.setAsking(null)} />
      )}
    </div>
  );
}

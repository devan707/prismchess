import { PieceById } from "@/components/chess/PieceGlyph";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { PIECE_LIBRARY } from "@/game/pieces";
import { squareStyle, useLooks } from "@/looks/context";
import { MakeGame } from "./GameWizard";
import { MakePiece } from "./MakePiece";

export type Making = "game" | "piece";

/** Four squares with pieces on them, for a whole game. */
function FourSquares() {
  const { board } = useLooks();
  return (
    <span aria-hidden className="grid h-12 w-12 shrink-0 grid-cols-2 overflow-hidden rounded-md text-[1.3rem]">
      {([["N", "b"], null, null, ["K", "w"]] as const).map((p, i) => (
        <span key={i} className="flex items-center justify-center" style={squareStyle(board, i === 0 || i === 3)}>{p && <PieceById id={p[0]} color={p[1]} def={PIECE_LIBRARY[p[0]]} />}</span>
      ))}
    </span>
  );
}

/** On top of Create: a game or a piece, and right under it everything one can start from. */
export function Studio({ making, onMaking }: { making: Making; onMaking: (next: Making) => void }) {
  const tab = "h-[4.25rem] justify-start gap-3 rounded-xl px-2.5 font-display text-lg font-bold";
  // Both stay on the page, so what the Wizard is busy with goes on behind the other one.
  const pane = "mt-2 data-[state=inactive]:hidden";
  return (
    <Tabs value={making} onValueChange={(v) => onMaking(v as Making)}>
      <TabsList aria-label="What do you want to make?" className="gap-2.5">
        <TabsTrigger value="game" className={tab}><FourSquares /> A game</TabsTrigger>
        <TabsTrigger value="piece" className={tab}><span aria-hidden className="flex h-12 w-12 shrink-0 items-center justify-center rounded-md bg-piece-tile text-[2.2rem]"><PieceById id="D" color="w" def={PIECE_LIBRARY.D} /></span> A piece</TabsTrigger>
      </TabsList>
      <TabsContent value="game" forceMount className={pane}><MakeGame /></TabsContent>
      <TabsContent value="piece" forceMount className={pane}><MakePiece /></TabsContent>
    </Tabs>
  );
}

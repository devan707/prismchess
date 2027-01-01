import { useState } from "react";
import { Board } from "@/components/chess/Board";
import { PromotionDialog } from "@/components/chess/PromotionDialog";
import { BarReserves } from "@/components/designer/ReservesPanel";
import { Eraser, Plus, RotateCcw } from "@/components/icons";
import { FullScreen } from "@/components/make/FullScreen";
import { useTryBoard } from "./useTryBoard";
import { ToMaker, wrongInTry, type ForMaker } from "@/components/pieces/maker/ToMaker";
import { Button } from "@/components/ui/button";
import { choiceTitle } from "@/game/choose";
import { secondStepLine } from "@/game/moves";
import { abilitiesOf, buttonsOf } from "@/game/powers";
import type { PieceDef } from "@/game/types";

type Tool = "enemy" | "friend" | "off";
const TOOLS: [Tool, string][] = [["enemy", "Enemy"], ["friend", "Friend"], ["off", "Take off"]];

/** The piece on a board with the game's own rules, where the other side stands still. */
export function TryPiece({ def, onClose, back }: { def: PieceDef; onClose: () => void; /** It lies on another full screen. */ back?: boolean }) {
  const { start, state, setState, adding, setAdding, asking, setAsking, round, mine, move, drops, drop, legalFor, again: restart } = useTryBoard(def);
  const [tool, setTool] = useState<Tool | null>(null);
  const [bug, setBug] = useState<ForMaker | null>(null);
  const TRY_SIZE = state.rows;
  const put = (r: number, c: number) => {
    const board = state.board.map((row) => [...row]);
    board[r][c] = tool === "off" ? null : { id: "P", color: tool === "enemy" ? "b" : "w" };
    setState({ ...state, board });
  };
  const again = () => { restart(); setTool(null); };

  const step = secondStepLine(state);
  const line = tool ? (tool === "off" ? "Tap a piece to take it off." : `Tap a square to put a Pawn there.`)
    : step ?? (!mine ? "It's gone. Start again to try once more."
      : buttonsOf(def).length ? "Tap your piece. Its abilities are the buttons under the board."
      : def.faces?.how === "turn" && !def.faces.after ? "Tap your piece, then a square, or Turn under the board."
      : def.immobile ? "It stays where it is. Move the pieces around it."
      : abilitiesOf(def).length || def.rangedCapture ? "Tap your piece, then a square." : "Tap your piece, then a square. The other side stands still.");
  const waiting = Object.values(state.reserves.w).some((n) => n > 0);

  return (
    <FullScreen title={def.name ? `Try ${def.name}` : "Try it"} line={line} onClose={onClose} back={back} narrow>
      <div className="relative mx-auto max-w-[min(100%,calc(100dvh-19rem))]">
        <Board
          key={round}
          quiet={false}
          state={state}
          humanColor="w"
          flipped={false}
          allowEnemyInspect
          startWith={mine}
          legalFor={legalFor}
          onMove={move}
          dropPiece={adding}
          dropTargets={drops.map((d) => d.to)}
          onDrop={drop}
        />
        {tool && (
          <div className="absolute inset-0 z-40 grid" style={{ gridTemplateColumns: `repeat(${TRY_SIZE}, 1fr)`, gridTemplateRows: `repeat(${TRY_SIZE}, 1fr)` }}>
            {Array.from({ length: TRY_SIZE * TRY_SIZE }, (_, i) => {
              const r = TRY_SIZE - 1 - Math.floor(i / TRY_SIZE), c = i % TRY_SIZE, here = state.board[r][c], own = here?.id === def.id && here.color === "w";
              return <button key={i} type="button" className="cursor-pointer disabled:cursor-default" disabled={own || (tool === "off" ? !here : false)} aria-label={`Square ${"abcdefghijklmnop"[c]}${r + 1}`} onClick={() => put(r, c)} />;
            })}
          </div>
        )}
      </div>
      <div className="mt-14 space-y-3">
        {waiting && <div className="flex flex-wrap gap-1.5"><BarReserves state={state} color="w" selectedDrop={adding} onSelectDrop={setAdding} disabled={false} /></div>}
        <div role="group" aria-label="Change the board" className="flex flex-wrap gap-2">
          {TOOLS.map(([t, name]) => (
            <button key={t} type="button" className="pick" aria-pressed={tool === t} onClick={() => setTool(tool === t ? null : t)}>
              {t === "off" ? <Eraser className="h-4 w-4" /> : <Plus className="h-4 w-4" />} {name}
            </button>
          ))}
          <Button type="button" variant="outline" className="ml-auto" onClick={again}><RotateCcw /> Start again</Button>
        </div>
        <button type="button" className="act -ml-2 px-2 underline underline-offset-4" onClick={() => setBug(wrongInTry(def, start.board, state.history, state.board))}>Something&rsquo;s wrong with it</button>
        <ToMaker it={bug} onClose={() => setBug(null)} />
      </div>
      {asking && (
        <PromotionDialog
          open
          color="w"
          options={asking.options}
          title={choiceTitle(state, asking)}
          registry={state.registry}
          onChoose={(id) => move(asking.from, asking.to, asking.power, id)}
          onCancel={() => setAsking(null)}
        />
      )}
    </FullScreen>
  );
}

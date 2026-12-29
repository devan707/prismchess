import { useMemo } from "react";
import { PieceById } from "@/components/chess/PieceGlyph";
import { Fold } from "@/components/make/Fold";
import { Button } from "@/components/ui/button";
import { startingIds, waysToWin } from "@/game/explain";
import { canBeHeld } from "@/game/moves";
import { canBeKing, crowned, KNOWN_RULES, MAX_CHECKS, MAX_HELD, MAX_TURNS, movesPer, withRules } from "@/game/game-rules";
import { buildRegistry, PIECE_LIBRARY } from "@/game/pieces";
import { goalSquares } from "@/game/squares";
import type { Color, Design, GameRules as Rules, PieceDef, PieceId } from "@/game/types";

type Win = "mate" | "take" | "all" | "lose";
const WINS: [Win, string, string][] = [
  ["mate", "Checkmate", "Trap the other king."],
  ["take", "Take the king", "Nobody has to answer a check, and nobody warns you."],
  ["all", "Take everything", "No king. The last side with pieces wins."],
  ["lose", "Lose everything", "The first side with no pieces left wins."],
];
const winOf = (r: Rules): Win => (r.lose ? "lose" : r.royals && !r.royals.length ? "all" : r.open ? "take" : "mate");
const TAKEN: ["gone" | "keep" | "blast", string][] = [["gone", "It's gone"], ["keep", "You can put it down as yours"], ["blast", "It blows up, with all around it but pawns"]];
const STUCK: [Rules["stuck"], string][] = [[undefined, "It's a draw"], ["loses", "You lose"], ["wins", "You win"]];
const NORMAL: PieceId[] = ["Q", "R", "B", "N", "P"];

function Ask({ children }: { children: string }) {
  return <p className="pb-1.5 pt-3 text-sm font-semibold first:pt-0">{children}</p>;
}
function Pick({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return <button type="button" className="pick" aria-pressed={on} onClick={onClick}>{children}</button>;
}
/** A number between two buttons. */
function Count({ label, value, min = 0, max, onChange }: { label: string; value: number; min?: number; max: number; onChange: (n: number) => void }) {
  return (
    <span role="group" aria-label={label} className="flex items-center gap-1">
      <Button type="button" variant="outline" className="size-11 p-0 text-lg" aria-label={`Fewer: ${label}`} disabled={value <= min} onClick={() => onChange(value - 1)}>−</Button>
      <span aria-live="polite" className="w-7 text-center font-mono tabular-nums">{value}</span>
      <Button type="button" variant="outline" className="size-11 p-0 text-lg" aria-label={`More: ${label}`} disabled={value >= max} onClick={() => onChange(value + 1)}>+</Button>
    </span>
  );
}

export interface Marking { on: boolean; whose?: Color; /** Whether a square can be one side's alone. */ sides?: boolean; set: (on: boolean, whose?: Color) => void }

/** How a game is won, whose move it is and what taking does. Each line says what it's on, so a game
 *  that changes nothing reads as normal chess. */
export function GameRules({ design, onDesign, mirror = true, marking }: { design: Design; onDesign: (d: Design) => void; mirror?: boolean; marking?: Marking }) {
  const rules = design.rules ?? {};
  const plain = useMemo(() => buildRegistry(design.customPieces), [design.customPieces]);
  const registry = useMemo(() => crowned(plain, design.rules), [plain, design.rules]);
  const here = useMemo(() => startingIds(design).filter((id) => plain[id]), [design, plain]);
  const set = (more: Partial<Rules>) => onDesign(withRules(design, { ...rules, ...more }));

  const win = winOf(rules), hasKing = win === "mate" || win === "take";
  const setWin = (w: Win) => {
    if (w === win) return;
    const kings = w === "mate" || w === "take", goal = rules.goal && !kings && rules.goal.who === "king" ? { ...rules.goal, who: "any" as const } : rules.goal;
    set({ royals: kings ? (hasKing ? rules.royals : undefined) : [], open: w === "take" || undefined, lose: w === "lose" || undefined, goal,
      // Giving pieces away only works when the other side has to take them.
      mustTake: w === "lose" || (win === "lose" ? undefined : rules.mustTake), stuck: w === "lose" ? "wins" : win === "lose" ? undefined : rules.stuck });
  };
  const kings = here.filter((id) => registry[id]?.royal), could = here.filter((id) => canBeKing(plain[id]) || plain[id]?.royal);
  const crown = (id: PieceId) => {
    const next = kings.includes(id) ? kings.filter((x) => x !== id) : [...kings, id];
    if (!next.length) return;
    const usual = here.filter((x) => plain[x]?.royal);
    set({ royals: next.length === usual.length && next.every((x) => usual.includes(x)) ? undefined : next });
  };

  // A side that has pieces and no king: that's a game too, once they say so.
  const crownless = rules.royals ? [] : (["w", "b"] as const).filter((c) => { const its = design.placements.filter((p) => p.color === c); return its.length > 0 && !its.some((p) => registry[p.pieceId]?.royal); });
  const unfinished = crownless.length > 0 || !design.placements.length;

  const { goal, checks } = rules, turns = rules.turns ?? { w: 1, b: 1 };
  const taken = rules.blast ? "blast" : rules.keep ? "keep" : "gone";
  const setTurns = (more: Partial<NonNullable<Rules["turns"]>>) => set({ turns: { ...turns, ...more } });
  const name = (id: PieceId) => plain[id]?.name ?? id;
  const other = [goal && (goal.where === "far" ? "Reach the far side" : goal.where === "middle" ? "Reach the middle" : "Reach a marked square"), checks && `${checks} ${checks === 1 ? "check" : "checks"}`].filter(Boolean);

  // ── Pieces that wait beside the board ──
  const held = [...new Set([...here, ...NORMAL, ...design.customPieces.map((p) => p.id)])].filter((id) => canBeHeld(plain[id]) || plain[id]?.defaultReserve != null);
  const holding = (c: Color) => Object.entries(design.reserves?.[c] ?? {}).reduce((n, [id, k]) => n + (plain[id] ? k : 0), 0);
  const hold = (id: PieceId, n: number, side?: Color) => {
    const reserves = { w: { ...design.reserves?.w }, b: { ...design.reserves?.b } };
    for (const c of side ? [side] : (["w", "b"] as const)) if (n > 0) reserves[c][id] = n; else delete reserves[c][id];
    onDesign({ ...design, reserves });
  };
  const [hw, hb] = [holding("w"), holding("b")];

  return (
    <div className="space-y-2">
      {crownless.length > 0 && (
        <div role="status" className="space-y-2 rounded-md border px-3 py-2.5 text-sm">
          {crownless.length === 2 ? (
            <>
              <p>There's no king on the board. Add one for each side, or play without.</p>
              <div className="flex flex-wrap gap-2">
                <Button type="button" variant="outline" className="min-h-11" onClick={() => setWin("all")}>Win by taking everything</Button>
                <Button type="button" variant="outline" className="min-h-11" onClick={() => setWin("lose")}>Win by losing everything</Button>
              </div>
            </>
          ) : (
            <>
              <p>{crownless[0] === "w" ? "White has no king. Add one, or play without: then Black wins by taking all of White's pieces." : "Black has no king. Add one, or play without: then White wins by taking all of Black's pieces."}</p>
              <Button type="button" variant="outline" className="min-h-11" onClick={() => set({ royals: kings })}>Play without a king</Button>
            </>
          )}
        </div>
      )}
      <Fold name="How you win" now={WINS.find(([w]) => w === win)![1]}>
        <div className="grid gap-2">
          {WINS.map(([w, title, line]) => (
            <button key={w} type="button" aria-pressed={win === w} onClick={() => setWin(w)} className={`min-h-12 cursor-pointer rounded-md border px-3 py-2 text-left transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${win === w ? "prism-edge" : "hover:border-foreground/40"}`}>
              <span className="block text-sm font-semibold">{title}</span>
              <span className="block text-sm text-muted-foreground">{line}</span>
            </button>
          ))}
        </div>
        {hasKing && could.length > 1 && (
          <>
            <Ask>Which piece is the king?</Ask>
            <div className="flex flex-wrap gap-2">
              {could.map((id) => <PiecePick key={id} def={plain[id]} on={kings.includes(id)} onClick={() => crown(id)} />)}
            </div>
            <p className="pt-1.5 text-sm text-muted-foreground">{kings.length > 1 && win === "mate" ? "With more than one, all of them have to stay safe." : kings.length > 1 ? "With more than one, the last one counts." : "You can pick more than one."}</p>
          </>
        )}
      </Fold>

      <Fold name="Another way to win" now={other.join(", ") || "None"}>
        <Ask>Get somewhere first?</Ask>
        <div className="flex flex-wrap gap-2">
          <Pick on={!goal} onClick={() => { set({ goal: undefined }); marking?.set(false); }}>No</Pick>
          {([["far", "The far side"], ["middle", "The middle"], ...(marking ? [["marked", "Squares I mark"] as const] : [])] as const).map(([where, say]) => (
            <Pick key={where} on={goal?.where === where} onClick={() => { set({ goal: { who: goal?.who ?? (hasKing && kings.length ? "king" : "any"), where } }); marking?.set(where === "marked" && !goalSquares(design).length); }}>{say}</Pick>
          ))}
        </div>
        {goal && (
          <>
            {goal.where === "marked" && marking && (
              <div className="flex flex-wrap items-center gap-2 pt-3">
                <Button type="button" variant={marking.on ? "default" : "outline"} className="min-h-11" aria-pressed={marking.on} onClick={() => marking.set(!marking.on, marking.whose)}>{marking.on ? "Done" : goalSquares(design).length ? "Change the squares" : "Mark squares"}</Button>
                {marking.on && marking.sides && ([[undefined, "For both"], ["w", "For White"], ["b", "For Black"]] as const).map(([c, say]) => <Pick key={say} on={marking.whose === c} onClick={() => marking.set(true, c)}>{say}</Pick>)}
              </div>
            )}
            <Ask>With which piece?</Ask>
            <div className="flex flex-wrap gap-2">
              {((hasKing && kings.length > 0) || goal.who === "king") && <Pick on={goal.who === "king"} onClick={() => set({ goal: { ...goal, who: "king" } })}>The king</Pick>}
              <Pick on={goal.who === "any"} onClick={() => set({ goal: { ...goal, who: "any" } })}>Any piece</Pick>
              {here.filter((id) => !plain[id]?.immobile && !(hasKing && registry[id]?.royal)).map((id) => <PiecePick key={id} def={plain[id]} on={goal.who === id} onClick={() => set({ goal: { ...goal, who: id } })} />)}
            </div>
          </>
        )}
        {win === "mate" && (
          <>
            <Ask>Give check a few times?</Ask>
            <div className="flex flex-wrap items-center gap-2">
              <Pick on={!checks} onClick={() => set({ checks: undefined })}>No</Pick>
              <Pick on={!!checks} onClick={() => set({ checks: checks ?? 3 })}>Yes</Pick>
              {!!checks && <Count label="checks to give" value={checks} min={1} max={MAX_CHECKS} onChange={(n) => set({ checks: n })} />}
            </div>
          </>
        )}
      </Fold>

      <Fold name="Moves in a turn" now={turns.w === turns.b ? (turns.w === 1 ? "One each" : `${turns.w} each`) : `White ${turns.w}, Black ${turns.b}`}>
        <div className="space-y-2">
          {(["w", "b"] as const).map((c) => (
            <div key={c} className="flex items-center justify-between gap-2 text-sm">
              <span>{c === "w" ? "White" : "Black"}</span>
              <Count label={`${c === "w" ? "White's" : "Black's"} moves in a turn`} value={turns[c]} min={1} max={MAX_TURNS} onChange={(n) => setTurns({ [c]: n, ...(c === "w" && (turns.first ?? 9) >= n ? { first: undefined } : {}) })} />
            </div>
          ))}
          {turns.w > 1 && (
            <div className="flex items-center justify-between gap-2 text-sm">
              <span>White's very first turn</span>
              <Count label="moves in White's first turn" value={turns.first ?? turns.w} min={1} max={turns.w} onChange={(n) => setTurns({ first: n < turns.w ? n : undefined })} />
            </div>
          )}
          {movesPer(rules, "w") + movesPer(rules, "b") > 2 && win === "mate" && <p className="text-sm text-muted-foreground">Giving check ends the turn.</p>}
        </div>
      </Fold>

      <Fold name="Taking pieces" now={[rules.mustTake && "You have to", taken === "keep" ? "You keep them" : taken === "blast" ? "They blow up" : ""].filter(Boolean).join(", ") || "As always"}>
        <Ask>If you can take, do you have to?</Ask>
        <div className="flex flex-wrap gap-2">
          <Pick on={!rules.mustTake} onClick={() => set({ mustTake: undefined })}>No</Pick>
          <Pick on={!!rules.mustTake} onClick={() => set({ mustTake: true })}>Yes</Pick>
        </div>
        <Ask>What happens to a taken piece?</Ask>
        <div className="flex flex-wrap gap-2">
          {TAKEN.map(([t, say]) => <Pick key={t} on={taken === t} onClick={() => set({ keep: t === "keep" || undefined, blast: t === "blast" || undefined })}>{say}</Pick>)}
        </div>
      </Fold>

      <Fold name="No move left" now={STUCK.find(([s]) => s === rules.stuck)![1]}>
        <div className="flex flex-wrap gap-2">
          {STUCK.map(([s, say]) => <Pick key={say} on={rules.stuck === s} onClick={() => set({ stuck: s })}>{say}</Pick>)}
        </div>
      </Fold>

      <Fold name="Pieces to put down later" now={!hw && !hb ? "None" : hw === hb ? `${hw} each` : `White ${hw}, Black ${hb}`}>
        <p className="pb-2 text-sm text-muted-foreground">They wait beside the board. Putting one on an empty square is a move.</p>
        <ul className="space-y-1.5">
          {held.map((id) => (
            <li key={id} className="flex flex-wrap items-center justify-between gap-2 text-sm">
              <span className="flex min-w-0 items-center gap-2"><Tile def={plain[id]} /><span className="truncate">{name(id)}</span></span>
              {mirror ? <Count label={`${name(id)} for each side`} value={design.reserves?.w?.[id] ?? 0} max={MAX_HELD} onChange={(n) => hold(id, n)} />
                : <span className="flex flex-wrap gap-2">{(["w", "b"] as const).map((c) => <span key={c} className="flex items-center gap-1 text-xs text-muted-foreground">{c === "w" ? "White" : "Black"}<Count label={`${name(id)} for ${c === "w" ? "White" : "Black"}`} value={design.reserves?.[c]?.[id] ?? 0} max={MAX_HELD} onChange={(n) => hold(id, n, c)} /></span>)}</span>}
            </li>
          ))}
        </ul>
      </Fold>

      <Fold name="Rules of a game you know">
        <div className="flex flex-wrap gap-2">
          <Pick on={!design.rules} onClick={() => onDesign(withRules(design, undefined))}>Normal chess</Pick>
          {KNOWN_RULES.map((k) => <Pick key={k.name} on={JSON.stringify(withRules(design, k.rules).rules) === JSON.stringify(design.rules)} onClick={() => onDesign(withRules(design, k.rules))}>{k.name}</Pick>)}
        </div>
      </Fold>

      {design.rules && !unfinished && <ul className="list-disc space-y-1 pl-5 pt-1 text-sm">{waysToWin(design, plain).map((l) => <li key={l}>{l}</li>)}</ul>}
    </div>
  );
}

function Tile({ def }: { def: PieceDef }) {
  return <span aria-hidden className="flex rounded-sm bg-piece-tile p-0.5 text-xl"><PieceById id={def.id} color="w" def={PIECE_LIBRARY[def.id] ?? def} /></span>;
}
function PiecePick({ def, on, onClick }: { def: PieceDef; on: boolean; onClick: () => void }) {
  return <Pick on={on} onClick={onClick}><span className="flex items-center gap-1.5"><Tile def={def} />{def.name}</span></Pick>;
}

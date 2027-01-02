import { useMemo } from "react";
import { GhostMark, MoveMark, PrismMark, ShootMark } from "@/components/chess/MoveMarks";
import { PieceState } from "@/components/chess/Power";
import { ArmorSides, FacingArc, TurnMark } from "@/components/chess/Facing";
import { armorOf, crackedOf } from "@/game/moves";
import { OnSquare } from "@/components/chess/BigGlyph";
import { atEdge, inBody, sizeOf } from "@/game/big";
import { facesOf, turnsTo, wayOf, WAYS, specFacing } from "@/game/facing";
import { optionsFrom, isWay, type Line } from "@/game/sentences";
import { at, sceneFor, TRY_SIZE as SMALLEST } from "@/game/tryout";
import type { PieceDef } from "@/game/types";
import { compileOption } from "@/game/customMovement";
import { squareStyle, useLooks } from "@/looks/context";

/** The small board on top of the piece maker: what the sentence that is open does, on the game's own rules. */
export function SceneBoard({ def, lines, open }: { def: PieceDef; lines: Line[]; open: number | null }) {
  const { board: theme } = useLooks();
  const scene = useMemo(() => {
    try { return sceneFor(def, lines, open); } catch { return null; }
  }, [def, lines, open]);
  const TRY_SIZE = scene?.state.rows ?? SMALLEST, LIST = Array.from({ length: TRY_SIZE }, (_, i) => i);
  const marks = new Map(scene?.marks.map((m) => [at(m.square), m]));
  const lit = new Set(scene?.lit.map(at));
  const active = open!==null?lines[open]:undefined;
  const numbered = new Map<string,number>();
  if(active&&isWay(active)&&scene?.from){
    const opt=optionsFrom(active)[0];
    if(opt){for(let i=0;i<opt.steps.length;i++){
      const prefix={...opt,steps:opt.steps.slice(0,i+1)};
      const compiled=compileOption(prefix).spec;
      const shape=specFacing(compiled,0),end=shape.leaps?.[0];
      if(end) numbered.set(at({r:scene.from.r+end.dr,c:scene.from.c+end.dc}),i+1);
    }}
  }
  // How it's turned, while that's what they're setting.
  const spun = open !== null && (lines[open]?.k ?? "body") === "body" && def.faces?.how === "turn" && scene?.from
    ? new Map(turnsTo(def.faces, 0, !!sizeOf(def) && sizeOf(def) !== "square").map((way) => {
      const { r, c } = scene.from!, { dr, dc } = WAYS[way], k = inBody(scene.state.board, { r, c }, { r: r + dr, c: c + dc }) ? 2 : 1;
      return [`${r + k * dr},${c + k * dc}`, way];
    })) : undefined;
  const prism = scene?.state.board.flatMap((row, r) => row.flatMap((p, c) => (p && scene.state.registry[p.id]?.special === "prism" ? [{ r, c }] : []))) ?? [];
  return (
    <div
      role="img"
      aria-label={`Where ${def.name || "your piece"} can go and what it can do`}
      className="grid aspect-square w-full overflow-hidden rounded-lg ring-1 ring-border"
      style={{ gridTemplateColumns: `repeat(${TRY_SIZE}, minmax(0, 1fr))`, containerType: "inline-size" }}
    >
      {[...LIST].reverse().map((r) => LIST.map((c) => {
        const p = scene?.state.board[r][c], turn = spun?.get(`${r},${c}`), m = turn === undefined ? marks.get(`${r},${c}`) : undefined, me = !!scene?.from && inBody(scene.state.board, scene.from, { r, c });
        const its = p ? scene!.state.registry[p.id] : undefined, way = p ? wayOf(p, its) : 0, edge = (k: number) => atEdge(scene!.state.board, { r, c }, (way + k) % 8);
        const armor = p ? armorOf(scene!.state, { r, c }).filter((k) => edge(2 * k)) : [];
        const broken = p?.cracked ? crackedOf(scene!.state, { r, c }).filter((k) => edge(2 * k) && !armor.includes(k)) : [];
        return (
          <div key={`${r}-${c}`} className="relative flex items-center justify-center" style={{ ...squareStyle(theme, (r + c) % 2 === 1), fontSize: `${60 / TRY_SIZE}cqw` }}>
            {(me || lit.has(`${r},${c}`)) && <span aria-hidden className="absolute inset-0" style={{ background: "var(--color-board-highlight)" }} />}
            {prism.some((q) => Math.max(Math.abs(q.r - r), Math.abs(q.c - c)) === 1) && <PrismMark />}
            {lit.has(`${r},${c}`) && <GhostMark raise />}
            {m && (m.kind === "ranged" || m.kind === "rangedCapture"
              ? <ShootMark hit={m.kind === "rangedCapture"} walks={m.walks} className={`absolute z-[2] ${m.kind === "rangedCapture" ? "h-[92%] w-[92%]" : m.walks ? "h-[56%] w-[56%]" : "h-[46%] w-[46%]"}`} />
              : <MoveMark kind={m.kind === "power" || m.kind === "raise" ? "swap" : m.kind === "castle" ? "attack" : m.kind} />)}
            {numbered.has(`${r},${c}`)&&<span className="absolute left-0 top-0 z-[4] rounded bg-primary px-1 text-[0.7rem] font-bold text-primary-foreground">{numbered.get(`${r},${c}`)}</span>}
            {p && <span className="absolute inset-0 z-[3] flex items-center justify-center"><OnSquare piece={p} def={its} /></span>}
            {armor.length + broken.length > 0 && <ArmorSides sides={armor} broken={broken} way={way} />}
            {p && facesOf(its) && edge(0) && <FacingArc way={way} inner={armor.includes(0)} />}
            {turn !== undefined && <TurnMark way={turn} />}
            {p && <PieceState piece={p} />}
          </div>
        );
      }))}
    </div>
  );
}

import type { CSSProperties } from "react";
import { broad, tall } from "@/game/big";
import { wayOf } from "@/game/facing";
import type { Piece, PieceDef } from "@/game/types";
import { useLooks } from "@/looks/context";
import { angleOf } from "./Facing";
import { PieceGlyph } from "./PieceGlyph";

/** Whether all of a big piece is drawn from this square of it: the one at the top left of the screen. */
export const drawnFrom = ({ part }: Pick<Piece, "part">, turned?: boolean): boolean => {
  if (!part) return true;
  const w = broad(part >> 2), i = part & 3, last = w * (tall(part >> 2) - 1);
  return i === (turned ? w - 1 : last);
};
/** The one at the top right, where what a piece can do now shows. */
export const signedAt = ({ part }: Pick<Piece, "part">, turned?: boolean): boolean => {
  if (!part) return true;
  return (part & 3) === (turned ? 0 : broad(part >> 2) * tall(part >> 2) - 1);
};
/** A box over every square of it, inside the square that it's drawn from. */
export const overAll = ({ part }: Pick<Piece, "part">): CSSProperties =>
  ({ position: "absolute", left: 0, top: 0, width: `${broad(part! >> 2) * 100}%`, height: `${tall(part! >> 2) * 100}%` });

/**
 * A piece on more than one square, over the whole box it's in. Four squares show its picture twice as big.
 * On two squares its picture keeps its shape: on a plate that covers both of them, in the middle of two side
 * by side, and at the front of two in a line. So its picture always stands upright, whichever way it faces.
 */
export function BigGlyph({ piece, def, turned }: { piece: Piece; def: PieceDef | undefined; turned?: boolean }) {
  const { set } = useLooks();
  const shape = piece.part! >> 2, flat = shape === 1;
  if (shape === 3) return <span className="flex h-full w-full items-center justify-center" style={{ fontSize: "2em" }}><PieceGlyph piece={piece} def={def} className="h-[94%] w-[94%]" /></span>;
  const { fill, line, rim } = piece.color === "w" ? set.finish.white : set.finish.black;
  // Where its front is on screen: at the start of the box, or at its end.
  const angle = angleOf(wayOf(piece, def), turned), first = flat ? angle > 180 : angle < 90 || angle > 270;
  const at = def?.size === "wide" ? 25 : first ? 0 : 50;
  return (
    <span className="relative block h-full w-full">
      <span aria-hidden data-body className="absolute" style={{ inset: flat ? "9% 3.5%" : "3.5% 9%", borderRadius: "0.42em", background: fill, border: `0.05em solid ${line}`, boxShadow: `inset 0 0 0 0.035em ${rim}, 0 0.04em 0.1em rgb(0 0 0 / 0.45)` }} />
      <span className="absolute flex items-center justify-center" style={flat ? { left: `${at}%`, top: 0, width: "50%", height: "100%" } : { top: `${at}%`, left: 0, height: "50%", width: "100%" }}>
        <PieceGlyph piece={piece} def={def} onPlate className="h-[88%] w-[88%]" />
      </span>
    </span>
  );
}

/** A piece on the square it's drawn on, whatever its size. The other squares of a big one show nothing. */
export function OnSquare({ piece, def, turned, className }: { piece: Piece; def: PieceDef | undefined; turned?: boolean; className?: string }) {
  if (!piece.part) return <PieceGlyph piece={piece} def={def} className={className} />;
  return drawnFrom(piece, turned) ? <span className="pointer-events-none" style={overAll(piece)}><BigGlyph piece={piece} def={def} turned={turned} /></span> : null;
}

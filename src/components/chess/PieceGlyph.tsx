import type { CSSProperties, ReactNode } from "react";
import type { Color, Piece, PieceDef } from "@/game/types";
import { PIECE_LIBRARY } from "@/game/pieces";
import { isBuiltin } from "@/looks/catalog";
import { useLooks } from "@/looks/context";
import type { SideFinish } from "@/looks/types";
import { NecromancerGlyph } from "./NecromancerGlyph";
import { PrismGlyph } from "./PrismGlyph";
import { useShownLook } from "./useShownLook";
import juggernautArt from "@/assets/juggernaut-top.webp";

interface Props {
  piece: Piece;
  def: PieceDef | undefined;
  className?: string;
  /** For long lists: load the picture when it scrolls into view. */
  lazy?: boolean;
  /** It's on a plate in the side's color already, so it needs no base. */
  onPlate?: boolean;
}

const UNDEAD_GLOW =
  "drop-shadow(0 0 4px rgba(74,222,128,0.95)) drop-shadow(0 0 8px rgba(34,197,94,0.7))";

/** Symbols are drawn as a solid shape in the side's color, with an outline. */
function symbolFilter(color: Color) {
  return color === "w"
    ? "brightness(0) saturate(100%) invert(1) drop-shadow(0 0 1.5px rgba(0,0,0,0.9)) drop-shadow(0 0 2.5px rgba(0,0,0,0.7)) drop-shadow(0 0 4px rgba(0,0,0,0.4))"
    : "brightness(0) drop-shadow(0 0 1.5px rgba(255,255,255,0.95)) drop-shadow(0 0 2.5px rgba(255,255,255,0.7)) drop-shadow(0 0 4px rgba(255,255,255,0.4))";
}

/** A crisp thin outline in the side's color. */
function outline(line: string, em: number) {
  return `drop-shadow(${em}em 0 0 ${line}) drop-shadow(-${em}em 0 0 ${line}) drop-shadow(0 ${em}em 0 ${line}) drop-shadow(0 -${em}em 0 ${line})`;
}
const EDGE = 0.022;
/** Fills up what is see-through in a picture, so the outline doesn't color it and it looks the same for both sides. */
const SOLID = `brightness(0) invert(0.93) ${"drop-shadow(0 0 0 #ededed) ".repeat(5)}`;

/**
 * Draws a piece in whatever look applies here: see src/looks/resolve.ts for
 * the order. Size follows the text size (a board square is 1.667em) unless
 * `className` sets a width, in which case the piece fills that box.
 */
export function PieceGlyph({ piece, def, className, lazy, onPlate }: Props) {
  const { set, overrides } = useLooks();
  const { drawing, watch } = useShownLook(piece, def, set, overrides);
  const undead = !!piece.undead;
  const boxed = /(^|\s)w-/.test(className ?? "");
  const size: CSSProperties = {
    width: boxed ? "100%" : "1.567em",
    maxWidth: "100%",
    aspectRatio: "1",
  };

  const finish = piece.color === "w" ? set.finish.white : set.finish.black;
  let body: ReactNode;
  if (drawing.kind === "side") {
    body = (
      <img
        src={drawing.src}
        alt=""
        draggable={false}
        decoding={lazy ? "async" : "sync"}
        loading={lazy ? "lazy" : undefined}
        {...watch}
        style={{
          ...size,
          maxHeight: "100%",
          objectFit: "contain",
          filter: undead ? UNDEAD_GLOW : undefined,
        }}
      />
    );
  } else if (drawing.kind === "shared") {
    body = (
      <Stand finish={finish} size={size} undead={undead} bare={onPlate}>
        <img aria-hidden src={drawing.src} alt="" draggable={false} decoding={lazy ? "async" : "sync"} loading={lazy ? "lazy" : undefined} className="absolute inset-0" style={{ ...FIT, filter: SOLID + outline(finish.line, EDGE) }} />
        <img
          src={drawing.src}
          alt=""
          draggable={false}
          decoding={lazy ? "async" : "sync"}
          loading={lazy ? "lazy" : undefined}
          {...watch}
          className="relative"
          style={FIT}
        />
      </Stand>
    );
  } else {
    const symbolDef = drawing.piece ? PIECE_LIBRARY[drawing.piece] : def;
    const own = isBuiltin(drawing.piece ?? piece.id) || set.symbols;
    body = own ? (
      <Symbol id={drawing.piece ?? piece.id} def={symbolDef} color={piece.color} undead={undead} />
    ) : (
      <Stand finish={finish} size={size} undead={undead} bare={onPlate}>
        {/* An emoji has its own colors. A plain sign takes the side's. */}
        <span style={{ fontSize: "1.15em", color: piece.color === "w" ? "#fffdf5" : "#14181d", filter: outline(finish.line, EDGE) }}>{def?.glyph ?? "?"}</span>
      </Stand>
    );
  }

  return (
    <span
      className={`relative inline-flex items-center justify-center ${className ?? ""}`}
      style={{ lineHeight: 1, userSelect: "none" }}
      role={def ? "img" : undefined}
      aria-label={def ? `${piece.color === "w" ? "White" : "Black"} ${def.name}` : undefined}
    >
      {undead && (
        <span
          aria-hidden
          className="absolute inset-0 pointer-events-none rounded-full"
          style={{
            background:
              "radial-gradient(circle, rgba(74,222,128,0.55) 0%, rgba(74,222,128,0.18) 45%, transparent 70%)",
            filter: "blur(2px)",
          }}
        />
      )}
      {body}
    </span>
  );
}

/** The bottom is a little round, so a square photo doesn't hide the base it stands on. */
const FIT: CSSProperties = { width: "100%", height: "100%", objectFit: "contain", objectPosition: "bottom", borderRadius: "0 0 50% 50% / 0 0 9% 9%" };

/** For a piece with one picture for both sides. The picture or emoji keeps its own colors, and the
 *  base it stands on shows whose piece it is: light for White, dark for Black. */
export function Stand({ finish, size, undead, bare, children }: { finish: SideFinish; size: CSSProperties; undead?: boolean; bare?: boolean; children: ReactNode }) {
  const { fill, line, rim } = finish;
  return (
    <span className="relative block" style={{ ...size, filter: undead ? UNDEAD_GLOW : undefined }}>
      {!bare && <><span aria-hidden data-stand className="absolute rounded-[50%]" style={{ inset: "68% 5% 1%", background: rim, border: `0.04em solid ${line}` }} />
      <span aria-hidden className="absolute rounded-[50%]" style={{ inset: "64% 5% 7%", background: fill, border: `0.04em solid ${line}`, boxShadow: `inset 0 0 0 0.03em ${rim}` }} /></>}
      <span className="absolute flex items-end justify-center" style={{ inset: bare ? "9%" : "1% 9.5% 18%" }}>{children}</span>
    </span>
  );
}

/** The original text and emoji symbols. */
function Symbol({
  id,
  def,
  color,
  undead,
}: {
  id: string;
  def: PieceDef | undefined;
  color: Color;
  undead: boolean;
}) {
  // These three have inner detail that a solid shape would hide.
  if (id === "M" || def?.special === "necromancer") return <NecromancerGlyph color={color} />;
  if (def?.special === "prism") return <PrismGlyph />;
  if (def?.special === "juggernaut") {
    return (
      <img
        src={juggernautArt}
        alt=""
        draggable={false}
        style={{
          width: "115%",
          height: "115%",
          objectFit: "contain",
          filter: `${color === "w" ? "invert(1) hue-rotate(180deg)" : "none"} drop-shadow(0 0 1px rgba(0,0,0,0.9)) drop-shadow(0 0 2px rgba(0,0,0,0.7)) drop-shadow(0 1px 2px rgba(0,0,0,0.5))`,
        }}
      />
    );
  }
  return (
    <span
      className="relative"
      style={{ filter: undead ? `${symbolFilter(color)} ${UNDEAD_GLOW}` : symbolFilter(color) }}
    >
      {def?.glyph ?? "?"}
    </span>
  );
}

/** Helper for palettes / dialogs where we just have an id + color. */
export function PieceById({
  id,
  color,
  def,
  className,
  lazy,
}: {
  id: string;
  color: Color;
  def: PieceDef | undefined;
  className?: string;
  lazy?: boolean;
}) {
  return <PieceGlyph piece={{ id, color }} def={def} className={className} lazy={lazy} />;
}

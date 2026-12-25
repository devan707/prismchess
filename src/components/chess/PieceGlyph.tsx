import { useState, type CSSProperties, type ReactNode } from "react";
import type { Color, Piece, PieceDef } from "@/game/types";
import { PIECE_LIBRARY } from "@/game/pieces";
import { drawingFor, isBuiltin } from "@/looks/catalog";
import { useLooks } from "@/looks/context";
import type { SideFinish } from "@/looks/types";
import { NecromancerGlyph } from "./NecromancerGlyph";
import { PrismGlyph } from "./PrismGlyph";
import juggernautArt from "@/assets/juggernaut-top.webp";

interface Props {
  piece: Piece;
  def: PieceDef | undefined;
  className?: string;
  /** For long lists: load the picture when it scrolls into view. */
  lazy?: boolean;
}

const UNDEAD_GLOW =
  "drop-shadow(0 0 4px rgba(74,222,128,0.95)) drop-shadow(0 0 8px rgba(34,197,94,0.7))";

/** Symbols are drawn as a solid shape in the side's color, with an outline. */
function symbolFilter(color: Color) {
  return color === "w"
    ? "brightness(0) saturate(100%) invert(1) drop-shadow(0 0 1.5px rgba(0,0,0,0.9)) drop-shadow(0 0 2.5px rgba(0,0,0,0.7)) drop-shadow(0 0 4px rgba(0,0,0,0.4))"
    : "brightness(0) drop-shadow(0 0 1.5px rgba(255,255,255,0.95)) drop-shadow(0 0 2.5px rgba(255,255,255,0.7)) drop-shadow(0 0 4px rgba(255,255,255,0.4))";
}

/** A crisp thin outline, so a dark picture still shows on a dark token. */
function outline(line: string, em: number) {
  return `drop-shadow(${em}em 0 0 ${line}) drop-shadow(-${em}em 0 0 ${line}) drop-shadow(0 ${em}em 0 ${line}) drop-shadow(0 -${em}em 0 ${line})`;
}

/**
 * Draws a piece in whatever look applies here: see src/looks/resolve.ts for
 * the order. Size follows the text size (a board square is 1.667em) unless
 * `className` sets a width, in which case the piece fills that box.
 */
export function PieceGlyph({ piece, def, className, lazy }: Props) {
  const { set, overrides } = useLooks();
  // A maker's own picture that is still waiting for its check doesn't load for
  // others, so they get what the piece normally looks like.
  const [missing, setMissing] = useState<string | null>(null);
  const chosen = drawingFor(piece, def, set, overrides);
  const drawing = missing && chosen.kind !== "symbol" && chosen.src === missing ? drawingFor(piece, def, set) : chosen;
  const onError = overrides?.[piece.id]?.from === "upload" && chosen.kind !== "symbol" ? () => setMissing(chosen.src) : undefined;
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
        onError={onError}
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
      <Token finish={finish} size={size} undead={undead}>
        <img
          src={drawing.src}
          alt=""
          draggable={false}
          decoding={lazy ? "async" : "sync"}
          loading={lazy ? "lazy" : undefined}
          onError={onError}
          style={{ width: "100%", height: "100%", objectFit: "contain" }}
        />
      </Token>
    );
  } else {
    const symbolDef = drawing.piece ? PIECE_LIBRARY[drawing.piece] : def;
    const own = isBuiltin(drawing.piece ?? piece.id) || set.symbols;
    body = own ? (
      <Symbol id={drawing.piece ?? piece.id} def={symbolDef} color={piece.color} undead={undead} />
    ) : (
      <Token finish={finish} size={size} undead={undead}>
        <span style={{ fontSize: "0.85em" }}>{def?.glyph ?? "?"}</span>
      </Token>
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

/** For a piece the set has no picture for. The picture or emoji keeps its own
 *  colors, and the token behind it shows whose piece it is. */
function Token({
  finish,
  size,
  undead,
  children,
}: {
  finish: SideFinish;
  size: CSSProperties;
  undead: boolean;
  children: ReactNode;
}) {
  return (
    <span className="relative block" style={{ ...size, filter: undead ? UNDEAD_GLOW : undefined }}>
      <span
        className="absolute rounded-full"
        style={{
          inset: "3%",
          background: finish.fill,
          border: `0.05em solid ${finish.line}`,
          boxShadow: `inset 0 0 0 0.035em ${finish.rim}`,
        }}
      >
        <span
          className="absolute flex items-center justify-center"
          style={{ inset: "14%", filter: outline(finish.line, 0.02) }}
        >
          {children}
        </span>
      </span>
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

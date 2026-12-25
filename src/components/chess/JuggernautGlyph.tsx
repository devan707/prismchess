import type { Color } from "@/game/types";
import { PIECE_LIBRARY } from "@/game/pieces";
import { useLooks } from "@/looks/context";
import { useShownLook } from "./useShownLook";
import juggernautArt from "@/assets/juggernaut-top.webp";

interface Props {
  color: Color;
  /** "horizontal" = pair spans two columns; "vertical" = pair spans two rows. */
  orientation: "horizontal" | "vertical";
  /** Direction the titan faces (its helmet crest points here). */
  facing: "up" | "down" | "left" | "right";
}

/** How a Juggernaut lies on a board of this size, seen with White at the bottom. */
export function juggernautPose(rows: number, cols: number, color: Color): Pick<Props, "orientation" | "facing"> {
  if (cols > rows) return { orientation: "vertical", facing: color === "w" ? "right" : "left" };
  return { orientation: "horizontal", facing: color === "w" ? "up" : "down" };
}

/**
 * Top-down armored colossus glyph. Spans two adjacent cells via absolute
 * overflow from the "lead" cell. The artwork's natural orientation has the
 * crest pointing UP in a horizontal (2-wide) frame; we rotate/flip per
 * `facing` so the titan always points at the enemy. White pieces invert
 * the silhouette to the cream/dark scheme that matches the rest of the set.
 */
export function JuggernautGlyph({ color, orientation, facing }: Props) {
  const horizontal = orientation === "horizontal";
  const { set, overrides } = useLooks();
  const { drawing, watch } = useShownLook({ id: "J", color }, PIECE_LIBRARY.J, set, overrides);

  // Wrapper spans 2 cells along the orientation axis.
  const wrapperStyle: React.CSSProperties = horizontal
    ? { position: "absolute", top: "2%", bottom: "2%", left: "2%", width: "196%" }
    : { position: "absolute", left: "2%", right: "2%", top: "2%", height: "196%" };

  // A set's picture is a front view, so it stays upright across two columns and
  // only turns when the pair is stacked in one column.
  if (drawing.kind !== "symbol") {
    const turned: React.CSSProperties = horizontal
      ? { width: "100%", height: "100%" }
      : {
          position: "absolute",
          top: "50%",
          left: "50%",
          width: "200%",
          height: "50%",
          transform: `translate(-50%, -50%) rotate(${facing === "left" ? -90 : 90}deg)`,
        };
    return (
      <div style={{ ...wrapperStyle, pointerEvents: "none", zIndex: 5 }} aria-hidden>
        <img
          src={drawing.src}
          alt=""
          draggable={false}
          decoding="sync"
          {...watch}
          style={{ ...turned, maxWidth: "none", objectFit: "contain" }}
        />
      </div>
    );
  }

  // The art is laid out horizontally (2:1, crest up). Rotate to match facing.
  let rotation = 0;
  if (horizontal) {
    rotation = facing === "down" ? 180 : 0;
  } else {
    rotation = facing === "left" ? 90 : -90;
  }
  // User requested both colors rotated 180° from current orientation.
  rotation += 180;

  // White piece = inverted silhouette (cream body with dark trim).
  const invertFilter = color === "w" ? "invert(1) hue-rotate(180deg)" : "none";

  return (
    <div style={{ ...wrapperStyle, pointerEvents: "none", zIndex: 5 }} aria-hidden>
      <img
        src={juggernautArt}
        alt=""
        draggable={false}
        style={{
          width: "100%",
          height: "100%",
          objectFit: "contain",
          transform: `rotate(${rotation}deg)`,
          transformOrigin: "center",
          filter: `${invertFilter} drop-shadow(0 0 1px rgba(0,0,0,0.9)) drop-shadow(0 0 2px rgba(0,0,0,0.7)) drop-shadow(0 0 4px rgba(0,0,0,0.5)) drop-shadow(0 2px 3px rgba(0,0,0,0.5))`,
        }}
      />
    </div>
  );
}

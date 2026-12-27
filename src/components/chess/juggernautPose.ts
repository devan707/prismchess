import type { Color } from "@/game/types";

export interface JuggernautPose {
  /** "horizontal" = pair spans two columns; "vertical" = pair spans two rows. */
  orientation: "horizontal" | "vertical";
  /** Where its face and fists point on screen: at the enemy. */
  facing: "up" | "down" | "left" | "right";
}

/**
 * How a Juggernaut lies on a board of this size, facing the enemy.
 * `turned` is the board seen from Black's side, so White is at the top.
 */
export function juggernautPose(rows: number, cols: number, color: Color, turned = false): JuggernautPose {
  const near = (color === "w") !== turned;
  if (cols > rows) return { orientation: "vertical", facing: near ? "right" : "left" };
  return { orientation: "horizontal", facing: near ? "up" : "down" };
}

/** Degrees to turn the art, which is seen from above with its face and fists at the bottom. */
export const FACING_TURN: Record<JuggernautPose["facing"], number> = { down: 0, left: 90, up: 180, right: -90 };

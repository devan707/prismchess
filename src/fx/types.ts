/**
 * Attack animations. Display only: nothing here changes a rule, a clock or the
 * computer opponent. See docs/attack-animations.md.
 */

/** What a piece's maker can pick. Stored by name, so never rename one. */
export type AttackFx =
  | "none"
  | "arrow"
  | "arrow-explosion"
  | "boulder"
  | "cannonball"
  | "fireball"
  | "ice"
  | "bolt"
  | "dagger"
  | "lightning"
  | "explosion"
  | "chomp"
  | "shark"
  | "fire"
  | "burst"
  | "snowball";

/** What a piece can sound like as it moves. */
export type MoveSound = "jingle";

/** `PieceDef.fx`. Plain JSON. Leave a field out to get the usual animation. */
export interface PieceFx {
  /** When it attacks from a distance and stays where it is. */
  shot?: AttackFx;
  /** When it captures by moving onto the square. */
  capture?: AttackFx;
  /** Heard whenever it moves. */
  move?: MoveSound;
}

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
  | "snowball"
  | "slash";

/** How a captured piece leaves the board. Stored by name too. */
export type Exit =
  | "fall"
  | "shatter"
  | "crumble"
  | "frost"
  | "ash"
  | "burn"
  | "dissolve"
  | "sink"
  | "swallow";

/** What a maker can pick for captured pieces. "none" = gone at once. */
export type CaptureStyle = Exit | "none";

/** What a piece can sound like as it moves. Stored by name too. */
export type MoveSound = "stone" | "hop" | "gallop" | "wings" | "shimmer" | "jingle";

/** What a maker can pick to hear when the piece captures. Stored by name too. */
export type CaptureSound =
  | "smash"
  | "blade"
  | "bite"
  | "thunder"
  | "explosion"
  | "fire"
  | "magic"
  | "glass";

/** `PieceDef.fx`. Plain JSON. Leave a field out to get the usual animation. */
export interface PieceFx {
  /** When it attacks from a distance and stays where it is. */
  shot?: AttackFx;
  /** When it captures by moving onto the square. */
  capture?: AttackFx;
  /** What becomes of the pieces it takes. Left out = it goes with the attack. */
  exit?: CaptureStyle;
  /** Heard whenever it moves. Left out = the usual tap. */
  move?: MoveSound;
  /** Heard when it captures, however it does that. Left out = it goes with the attack. */
  captureSound?: CaptureSound;
}

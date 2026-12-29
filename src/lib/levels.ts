import blackStone from "@/assets/frames/black-stone.webp";
import frosted from "@/assets/frames/frosted.webp";
import marble from "@/assets/frames/marble.webp";
import steel from "@/assets/frames/steel.webp";

/** The points each level starts at. The same numbers are in `level_for` in the database. */
export const LEVEL_POINTS = [0, 10, 50, 150, 350, 700, 1300, 2200, 5000, 15000] as const;
export const TOP_LEVEL = LEVEL_POINTS.length;

/** How a level looks: its label by the name and the frame around the player's picture. */
export interface LevelLook {
  from: number;
  frame: string;
  /** "New: a steel frame". */
  frameName: string;
  tag: string;
}
const LOOKS: LevelLook[] = [
  { from: 1, frame: blackStone, frameName: "a black stone frame", tag: "border-foreground/30 text-muted-foreground" },
  { from: 4, frame: steel, frameName: "a steel frame", tag: "border-[#8a98a3] bg-[#38444c] text-white" },
  { from: 7, frame: marble, frameName: "a marble frame", tag: "border-white bg-[#e8ebee] text-[#161921] [:root.light_&]:border-[#161921]/40" },
  { from: 10, frame: frosted, frameName: "a frosted glass frame", tag: "border-transparent bg-(image:--level-ten) text-[#161921]" },
];
export const lookOf = (level: number): LevelLook => LOOKS.filter((l) => level >= l.from).pop() ?? LOOKS[0];

/** The new frame a player got on the way from one level to another, if there is one. */
export const newLook = (from: number, to: number): LevelLook | null => {
  const now = lookOf(to);
  return now.from > from ? now : null;
};

/** How far along someone is: what's left to the next level, and how full the bar is. */
export function toNext(points: number, level: number): { next: number; left: number; part: number } | null {
  if (level >= TOP_LEVEL) return null;
  const start = LEVEL_POINTS[level - 1], goal = LEVEL_POINTS[level];
  return { next: level + 1, left: Math.max(0, goal - points), part: Math.min(1, Math.max(0, (points - start) / (goal - start))) };
}

/** What gives points, as the points page lists it. The database does the counting, in `point_sources`. */
export const POINTS = {
  play: 2, like: 3, share: 10, person: 5, computer: 2, talk: 2, give: 10, bigDay: 50, smallDay: 20,
} as const;

// ── Something that may have given points ───────────────────────────────────
export const DID = "pc:did";
export interface Did { what: string; set?: string }

/** Says that the player just did something that counts, so the points show right away. */
export function did(what: string, set?: string) {
  window.dispatchEvent(new CustomEvent<Did>(DID, { detail: { what, set } }));
}

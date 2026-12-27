/** Types for the parts of engine.js that the app and the server use. */
export interface Drawing { id: string; name: string; map: string[]; goal?: "everyone" }
type G = { b: Uint8Array; chest: number; turn: number };
export const Dungeon: {
  LEVELS: Record<string, object>;
  start(quest: Drawing): G;
  moves(g: G): number[];
  play(g: G, m: number): G;
  over(g: G): -1 | 0 | 1;
  think(g: G, how?: object): { move: number } | null;
  answer(quest: Drawing, moves: number[], level: string): number | null;
  /** Did this raid really happen this way, and did the heroes win it? */
  check(quest: Drawing, moves: number[], level: string, from?: number, to?: number): boolean;
};

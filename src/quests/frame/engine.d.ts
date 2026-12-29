/** Types for the parts of engine.js that the app and the server use. */
export interface Drawing { id: string; name: string; map: string[]; goal?: "everyone"; powers?: Record<string, Power> }
/** What a hero can do instead of moving, see dungeons.js. */
export interface Power { name: string; call: string; range: number; turns: number; recharge: number; first: number }
type G = { b: Uint8Array; stun: Uint8Array; rest: Uint8Array; chest: number; turn: number };
export const Dungeon: {
  LEVELS: Record<string, object>;
  start(quest: Drawing): G;
  moves(g: G): number[];
  play(g: G, m: number): G;
  over(g: G): -1 | 0 | 1;
  /** The enemies the hero on square s would stun, ready or not. */
  lights(g: G, s: number): number[];
  /** The move for that, or 0 while it can't. */
  burst(g: G, s: number): number;
  think(g: G, how?: object): { move: number } | null;
  answer(quest: Drawing, moves: number[], level: string): number | null;
  /** Did this raid really happen this way, and did the heroes win it? */
  check(quest: Drawing, moves: number[], level: string, from?: number, to?: number): boolean;
};

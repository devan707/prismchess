import type { Beat, Man, Spot } from "./beats";

export type View = "quick" | "cinematic";
export type Sound =
  | "move"
  | "capture"
  | "check"
  | "checkmate"
  | "promote"
  // how a captured piece goes
  | "glass"
  | "stone"
  | "light"
  | "blast"
  | "scrape";
/** The kinds of squares a selected piece can go to, as in MoveTarget. */
export type Target = Spot & { kind: "move" | "attack" | "castle" | "capture" };

export interface Board3D {
  /** Put these pieces on the board, at once. */
  put(men: Man[]): void;
  /** Whether the finer models this needs are here. */
  ready(beat: Beat): boolean;
  /** Get the finer models this needs. */
  fetch(beat: Beat): Promise<unknown>;
  /** Play this. Answers when it's over, or was skipped. */
  run(beat: Beat, view: View): Promise<void>;
  skip(): void;
  /** Fetch every finer model, one after the other. */
  all(): Promise<unknown>;
  show(what: { last?: Spot[]; taken?: Spot[]; targets?: Target[]; hand?: Spot | null; check?: Spot | null; quiet?: boolean }): void;
  /** What is under this point of the picture, from 0 to 1 across and down. */
  pick(x: number, y: number): { square: Spot | null; piece: Spot | null };
  readonly playing: string | null;
  /** The camera has moved in on something. */
  readonly closeup: boolean;
  /** Look from this side: 0 for White's, Math.PI for Black's. */
  front(angle: number): void;
  readonly turned: boolean;
  readonly above: boolean;
  readonly top: number;
  readonly view: [number, number];
  turn(turn: number, tilt: number, soft?: boolean): void;
  /** Look `by` times closer (less than 1: further off), while what is under one point of the
   *  picture goes to the other, from 0 to 1 across and down. Never further off than the whole board. */
  pinch(by: number, x0: number, y0: number, x1?: number, y1?: number): void;
  /** The whole board again, from the same side. */
  whole(): void;
  /** Closer than the whole board. */
  readonly closer: boolean;
  /** Back to the player's own side, with the whole board. */
  straighten(): void;
  size(width: number, height: number): void;
  stats(): { ms: number; worst: number; ratio: number; triangles: number; calls: number };
  dispose(): void;
}

export function makeBoard(
  canvas: HTMLCanvasElement,
  tools: {
    asset(name: string): string;
    onState?(state: "busy" | "idle" | "lost" | "back"): void;
    onSay?(word: string | null, line?: string): void;
    onSound?(name: Sound): void;
  },
): Promise<Board3D>;

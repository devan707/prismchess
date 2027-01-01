/** Who says it, what they say, and a sound that comes with it. */
export type Line = [who: string, say?: string, sound?: string];
export interface Card { pic?: string; lines: Line[]; title?: string; past?: boolean; /** The picture goes dark. */ dusk?: boolean }
type View = [x: number, y: number, close: number];
export interface Film { title: number; end: number; shots: { pic: string; at: number; from: View; to: View; say: string }[] }
/** One step of the practice yard: a tap on somebody, a walk to a square, a strike, a block, a shot at a marked target, a line somebody says, somebody walking by himself, or the light going. */
export type YardStep = { tap: string; say: string } | { go: [row: number, col: number]; say: string } | { strike: string; say: string; block?: boolean } | { shoot: [row: number, col: number] } | { who: string; line: string; wait?: boolean } | { walks: string; to: [row: number, col: number] } | { dusk: true } | { inside: true };
/** Some story on the map. names: what its speakers are called, when it isn't SPEAKERS. yard: a little to play between its film and its cards, see yard.js. */
export interface MapTale { name: string; names?: Record<string, string>; film?: Film; yard?: YardStep[]; /** The Warrior has no armor yet, so his small face hasn't either. */ torn?: boolean; cards: Card[] }
export const SCENE: string;
export const QUIET: string;
export const SPEAKERS: Record<string, string>;
export const PAINTED: Record<string, { file: string; from?: View; to?: View; takes?: number; shows?: string; vivid?: boolean; moves?: "drains" | "closes"; under?: string; grows?: string }>;
export const TALES: { beginning: MapTale; campfire: MapTale } & Record<string, unknown>;
export function cardsFor(tale: unknown, gone?: string[]): Card[];

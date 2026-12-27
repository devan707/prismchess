/** Who says it, what they say, and a sound that comes with it. */
export type Line = [who: string, say?: string, sound?: string];
export interface Card { pic?: string; lines: Line[]; title?: string; past?: boolean }
type View = [x: number, y: number, close: number];
export interface Film { title: number; end: number; shots: { pic: string; at: number; from: View; to: View; say: string }[] }
/** Some story on the map, with no play. */
export interface MapTale { name: string; film?: Film; cards: Card[] }
export const SCENE: string;
export const QUIET: string;
export const SPEAKERS: Record<string, string>;
export const PAINTED: Record<string, { file: string; from?: View; to?: View; takes?: number }>;
export const TALES: { beginning: MapTale; campfire: MapTale } & Record<string, unknown>;
export function cardsFor(tale: unknown, gone?: string[]): Card[];

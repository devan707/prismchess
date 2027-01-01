import type { Card, Film } from "./tales.js";
type Art = Record<string, string>;
export function paintings(cards: Card[], art: Art): string[];
export function faceOf(pic: string | undefined, who: string, art: Art): string | undefined;
export function tellTale(root: HTMLElement, cards: Card[], how: { art: Art; calm?: boolean; hear?: (sound: string) => void; steer?: (back: () => boolean) => void; from?: number | "last"; names?: Record<string, string>; skip?: string }): Promise<boolean>;
export function playFilm(root: HTMLElement, film: Film, name: string, how: { art: Art; tape?: (Pick<HTMLAudioElement, "play" | "pause"> & { fade?: (ms: number) => void; volume?: number }) | null; skip?: string }): Promise<boolean>;
export function filmAsCards(film: Film): Card[];

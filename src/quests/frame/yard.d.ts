import type { YardStep } from "./tales.js";
export const WIDE: number;
export const LONG: number;
export const YARD: Record<string, [row: number, col: number]>;
export const TARGETS: [row: number, col: number][];
export const TARGET: [row: number, col: number];
export function playYard(root: HTMLElement, steps: YardStep[], how: { art: Record<string, string>; calm?: boolean; hear?: (name: string, loud: number) => HTMLAudioElement | void; night?: boolean; names?: Record<string, string>; at?: Record<string, [row: number, col: number]> }): Promise<boolean>;

import type { YardStep } from "./tales.js";
export const YARD: Record<string, [row: number, col: number]>;
export function playYard(root: HTMLElement, steps: YardStep[], how: { art: Record<string, string>; calm?: boolean; hear?: (name: string, loud: number) => HTMLAudioElement | void; night?: boolean; at?: Record<string, [row: number, col: number]> }): Promise<boolean>;

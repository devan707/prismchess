import { CAPTURE_CHOICES, FX, SHOT_CHOICES } from "@/fx/catalog";
import type { AttackFx } from "@/fx/types";
import { allLegalMoves } from "@/game/moves";
import { applyMove, initialStateFromDesign } from "@/game/rules";
import type { Color, Design, GameState, Move, PieceDef } from "@/game/types";
const anyLine = { steps: [{ direction: { kind: "absolute", dir: "any-8" }, distance: "unlimited", jumps: false, captures: true }], kind: "move-or-capture", condition: "none" } as const;
export const custom = (id: string, name: string, glyph: string, fx: PieceDef["fx"], look: string): PieceDef => ({
  id, name, glyph, emoji: true, options: [anyLine as any], fx, look: { from: "set", piece: look },
  rangedCapture: { spec: { leaps: [-4, -3, -2, 2, 3, 4].flatMap((k) => [{ dr: k, dc: 0 }, { dr: 0, dc: k }, { dr: k, dc: k }, { dr: k, dc: -k }]) }, timing: "replace" } });

export interface Scene { name: string; group: string; make: (n: number) => [GameState, Move] }
const put = (n: number, list: [string, Color, number, number][], customPieces: PieceDef[] = []) => {
  const design: Design = { rows: n, cols: n, reserves: { w: {}, b: {} }, customPieces,
    placements: [["K", "w", 0, 0], ["K", "b", n - 1, n - 1], ...list].map(([pieceId, color, r, c]) => ({ pieceId, color, r, c })) as Design["placements"] };
  return initialStateFromDesign(design);
};
const attack = (kind: "shot" | "capture", id: AttackFx): Scene => ({ name: FX[id].name, group: kind, make: (n) => {
  const m = Math.floor(n / 2); const from = { r: m - 2, c: m - 2 }, to = { r: m + 1, c: m + 1 };
  const def = custom("u:demo", "Demo", "R", { [kind]: id }, kind === "shot" ? "A" : "Q");
  const s = put(n, [["u:demo", "w", from.r, from.c], ["N", "b", to.r, to.c], ["P", "b", m, m - 2], ["R", "b", m + 1, m]], [def]);
  return [s, { from, to, piece: { id: "u:demo", color: "w" }, captured: { id: "N", color: "b" }, kind: kind === "shot" ? "archerShoot" : undefined }];
} });
const real1 = (name: string, list: (m: number) => [string, Color, number, number][], pick: (m: Move) => boolean): Scene => ({ name, group: "own", make: (n) => {
  const s = put(n, list(Math.floor(n / 2))); return [s, allLegalMoves(s).filter(pick).pop()!]; } });
export const SCENES: Scene[] = [
  ...SHOT_CHOICES.slice(0, -1).map((id) => attack("shot", id)),
  ...CAPTURE_CHOICES.slice(1).map((id) => attack("capture", id)),
  real1("Archer shoots", (m) => [["A", "w", m - 1, m - 1], ["N", "b", m + 2, m + 2]], (x) => x.kind === "archerShoot"),
  real1("Dragon breathes fire", (m) => [["D", "w", m, m - 1], ["R", "b", m, m + 1]], (x) => x.kind === "dragonAttack"),
  real1("Wizard captures", (m) => [["W", "w", m, m - 1], ["R", "b", m + 1, m], ["R", "b", m + 1, m - 1], ["R", "b", m, m], ["R", "b", m + 2, m]], (x) => x.piece.id === "W" && !!x.captured),
  real1("Wizard moves", (m) => [["W", "w", m, m - 1]], (x) => x.piece.id === "W"),
  real1("Juggernaut charges", (m) => [["J", "w", 1, m], ["J", "w", 1, m + 1], ["P", "b", 3, m], ["N", "b", 5, m + 1]], (x) => x.kind === "juggCharge"),
  real1("Portal swaps", (m) => [["T", "w", 1, 1], ["Q", "w", m, m]], (x) => x.kind === "portalSwap" && x.to.r === x.to.c && x.to.r > 1),
];

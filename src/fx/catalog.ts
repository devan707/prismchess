import type { PieceDef } from "@/game/types";
import sheetInfo from "@/assets/fx/sheets.json";
import type { AttackFx } from "./types";

export type Sheet = keyof typeof sheetInfo;

/** Size in board squares, number of frames, and how long one pass takes. */
export const SHEETS: Record<Sheet, { w: number; h: number; frames: number; ms: number }> =
  sheetInfo;

interface FxSpec {
  name: string;
  /** Something that flies to the target first. `nose` is how far its front is
   *  ahead of its middle, in squares, so that the tip is what lands. */
  shot?: { sheet: Sheet; nose?: number; arc?: number; windup?: number };
  /** Plays on the target. `gone` is when the captured piece disappears. */
  hit?: { sheet: Sheet; gone: number };
  /** Stretches from the attacker to the target. */
  beam?: { sheet: Sheet; gone: number };
  /** The attacker leaps in instead of sliding. */
  leap?: boolean;
}

export const FX: Record<AttackFx, FxSpec> = {
  none: { name: "No animation" },
  arrow: {
    name: "Glowing arrow",
    shot: { sheet: "arrow", nose: 0.5 },
    hit: { sheet: "hit-star", gone: 40 },
  },
  "arrow-explosion": {
    name: "Glowing arrow that explodes",
    shot: { sheet: "arrow", nose: 0.5 },
    hit: { sheet: "explosion", gone: 150 },
  },
  boulder: {
    name: "Flying boulder",
    shot: { sheet: "boulder", arc: 1.1, windup: 160 },
    hit: { sheet: "hit-stone", gone: 40 },
  },
  cannonball: {
    name: "Cannonball",
    shot: { sheet: "cannonball" },
    hit: { sheet: "explosion", gone: 150 },
  },
  fireball: {
    name: "Fireball",
    shot: { sheet: "fireball", nose: 0.3 },
    hit: { sheet: "hit-fire", gone: 60 },
  },
  ice: {
    name: "Ice shard",
    shot: { sheet: "ice", nose: 0.4 },
    hit: { sheet: "hit-magic", gone: 60 },
  },
  bolt: {
    name: "Magic bolt",
    shot: { sheet: "bolt", nose: 0.35 },
    hit: { sheet: "hit-magic", gone: 60 },
  },
  dagger: {
    name: "Thrown dagger",
    shot: { sheet: "dagger", nose: 0.35 },
    hit: { sheet: "hit-star", gone: 40 },
  },
  lightning: { name: "Lightning bolt", hit: { sheet: "lightning", gone: 150 } },
  explosion: { name: "Explosion", hit: { sheet: "explosion", gone: 150 } },
  chomp: { name: "Jump, then chomp", hit: { sheet: "chomp", gone: 300 }, leap: true },
  shark: { name: "Shark", hit: { sheet: "shark", gone: 540 } },
  fire: { name: "Fire breath", beam: { sheet: "fire", gone: 320 } },
  burst: { name: "Magic burst", hit: { sheet: "burst", gone: 160 } },
};

/** What the piece builder offers, in order. */
export const SHOT_CHOICES: AttackFx[] = [
  "arrow",
  "arrow-explosion",
  "boulder",
  "cannonball",
  "fireball",
  "ice",
  "bolt",
  "dagger",
  "lightning",
  "explosion",
  "shark",
  "fire",
  "burst",
  "none",
];
export const CAPTURE_CHOICES: AttackFx[] = [
  "none",
  "chomp",
  "lightning",
  "explosion",
  "shark",
  "fire",
  "burst",
];

/** Trebuchets from Castle Siege, made before a piece could carry its own pick. */
const BOULDER_PIECES = ["u:4yazww", "u:9zx7yq"];

type FxPiece = Pick<PieceDef, "id" | "special" | "fx">;

/** The maker's pick if it's one we know, or the usual one for that piece. */
export function shotFx(def: FxPiece | undefined): AttackFx {
  const pick = def?.fx?.shot;
  if (pick && SHOT_CHOICES.includes(pick)) return pick;
  if (def?.special === "dragon") return "fire";
  return def && BOULDER_PIECES.includes(def.id) ? "boulder" : "arrow";
}

export function captureFx(def: FxPiece | undefined): AttackFx {
  const pick = def?.fx?.capture;
  if (pick && CAPTURE_CHOICES.includes(pick)) return pick;
  return def?.special === "wizard" ? "burst" : "none";
}

/** Every sheet a piece may need, so a game loads only what it can show. */
export function sheetsFor(def: PieceDef): Sheet[] {
  const picks: AttackFx[] = [captureFx(def)];
  if (def.rangedCapture || def.special === "archer" || def.special === "dragon") {
    picks.push(shotFx(def));
  }
  const out = picks.flatMap((id) => {
    const { shot, hit, beam } = FX[id];
    return [shot?.sheet, hit?.sheet, beam?.sheet].filter((s): s is Sheet => !!s);
  });
  if (def.special === "wizard") out.push("sparkle");
  if (def.special === "portal") out.push("portal");
  if (def.special === "necromancer") out.push("raise");
  if (def.special === "juggernaut") out.push("charge");
  return out;
}

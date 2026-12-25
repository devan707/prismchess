import type { SoundName } from "@/audio/sounds";
import type { PieceDef } from "@/game/types";
import sheetInfo from "@/assets/fx/sheets.json";
import type { AttackFx, MoveSound } from "./types";

export type Sheet = keyof typeof sheetInfo;

/** Size in board squares, number of frames, and how long one pass takes. */
export const SHEETS: Record<Sheet, { w: number; h: number; frames: number; ms: number }> =
  sheetInfo;

interface FxSpec {
  name: string;
  /** Something that flies to the target first. `nose` is how far its front is
   *  ahead of its middle, in squares, so that the tip is what lands. */
  shot?: { sheet: Sheet; sound?: SoundName; nose?: number; arc?: number; windup?: number };
  /** Plays on the target. `gone` is when the captured piece disappears, and
   *  `heard` is when its sound starts, if not with the first frame. */
  hit?: { sheet: Sheet; gone: number; sound: SoundName; heard?: number };
  /** Stretches from the attacker to the target. */
  beam?: { sheet: Sheet; gone: number; sound: SoundName };
  /** The attacker leaps in instead of sliding. */
  leap?: boolean;
}

export const FX: Record<AttackFx, FxSpec> = {
  none: { name: "No animation" },
  arrow: {
    name: "Glowing arrow",
    shot: { sheet: "arrow", sound: "launch-arrow", nose: 0.5 },
    hit: { sheet: "hit-star", gone: 40, sound: "hit-arrow" },
  },
  "arrow-explosion": {
    name: "Glowing arrow that explodes",
    shot: { sheet: "arrow", sound: "launch-arrow", nose: 0.5 },
    hit: { sheet: "explosion", gone: 150, sound: "explosion" },
  },
  boulder: {
    name: "Flying boulder",
    shot: { sheet: "boulder", sound: "launch-boulder", arc: 1.1, windup: 160 },
    hit: { sheet: "hit-stone", gone: 40, sound: "hit-stone" },
  },
  cannonball: {
    name: "Cannonball",
    shot: { sheet: "cannonball", sound: "launch-cannon" },
    hit: { sheet: "explosion", gone: 150, sound: "explosion" },
  },
  fireball: {
    name: "Fireball",
    shot: { sheet: "fireball", sound: "launch-fireball", nose: 0.3 },
    hit: { sheet: "hit-fire", gone: 60, sound: "hit-fire" },
  },
  ice: {
    name: "Ice shard",
    shot: { sheet: "ice", sound: "launch-ice", nose: 0.4 },
    hit: { sheet: "hit-magic", gone: 60, sound: "hit-magic" },
  },
  bolt: {
    name: "Magic bolt",
    shot: { sheet: "bolt", sound: "launch-magic", nose: 0.35 },
    hit: { sheet: "hit-magic", gone: 60, sound: "hit-magic" },
  },
  dagger: {
    name: "Thrown dagger",
    shot: { sheet: "dagger", sound: "launch-dagger", nose: 0.35 },
    hit: { sheet: "hit-star", gone: 40, sound: "hit-blade" },
  },
  lightning: {
    name: "Lightning bolt",
    hit: { sheet: "lightning", gone: 150, sound: "lightning", heard: 110 },
  },
  explosion: { name: "Explosion", hit: { sheet: "explosion", gone: 150, sound: "explosion" } },
  chomp: {
    name: "Jump, then chomp",
    hit: { sheet: "chomp", gone: 300, sound: "chomp", heard: 290 },
    leap: true,
  },
  shark: { name: "Shark", hit: { sheet: "shark", gone: 540, sound: "shark", heard: 300 } },
  fire: { name: "Fire breath", beam: { sheet: "fire", gone: 320, sound: "fire-breath" } },
  burst: { name: "Magic burst", hit: { sheet: "burst", gone: 160, sound: "magic-burst" } },
  snowball: {
    name: "Snowball",
    shot: { sheet: "snowball", sound: "launch-snowball", nose: 0.2, arc: 0.45 },
    hit: { sheet: "hit-snow", gone: 60, sound: "hit-snowball" },
  },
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
  "snowball",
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

/** What a piece sounds like as it moves, if its maker gave it a sound we know. */
export const moveSound = (def: FxPiece | undefined): MoveSound | null =>
  def?.fx?.move === "jingle" ? "jingle" : null;

/** Every attack a piece can make. */
function attacksOf(def: PieceDef): AttackFx[] {
  const picks: AttackFx[] = [captureFx(def)];
  if (def.rangedCapture || def.special === "archer" || def.special === "dragon") {
    picks.push(shotFx(def));
  }
  return picks;
}

const there = <T>(x: T | undefined): x is T => x !== undefined;

/** Every sheet a piece may need, so a game loads only what it can show. */
export function sheetsFor(def: PieceDef): Sheet[] {
  const out = attacksOf(def).flatMap((id) => {
    const { shot, hit, beam } = FX[id];
    return [shot?.sheet, hit?.sheet, beam?.sheet].filter(there);
  });
  if (def.special === "wizard") out.push("sparkle");
  if (def.special === "portal") out.push("portal");
  if (def.special === "necromancer") out.push("raise");
  if (def.special === "juggernaut") out.push("charge");
  return out;
}

/** Every sound a piece may need, beside the ones in every game. */
export function soundsFor(def: PieceDef): SoundName[] {
  const out = attacksOf(def).flatMap((id) => {
    const { shot, hit, beam } = FX[id];
    return [shot?.sound, hit?.sound, beam?.sound].filter(there);
  });
  const heard = moveSound(def);
  if (heard) out.push(heard);
  if (def.special === "wizard") out.push("sparkle");
  if (def.special === "portal") out.push("portal");
  if (def.special === "necromancer") out.push("raise");
  if (def.special === "juggernaut") out.push("charge");
  return out;
}

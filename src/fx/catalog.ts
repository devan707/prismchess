import type { SoundName } from "@/audio/sounds";
import type { PieceDef } from "@/game/types";
import sheetInfo from "@/assets/fx/sheets.json";
import type { AttackFx, CaptureStyle, Exit, MoveSound } from "./types";

export type { Exit };

export type Sheet = keyof typeof sheetInfo;

/** Size in board squares, number of frames, and how long one pass takes. */
export const SHEETS: Record<Sheet, { w: number; h: number; frames: number; ms: number }> =
  sheetInfo;

interface ExitSpec {
  ms: number;
  /** Starts this long before the square is clear, while the attack still covers it. */
  early?: number;
  /** Behind the pieces, so the one arriving stays in front. */
  under?: boolean;
  sheet?: Sheet;
  sound?: SoundName;
  /** When the sheet and the sound start, if not with the first movement. */
  lands?: number;
  /** When a maker picks this one, the piece moving in lets it be seen for this long
   *  first. Otherwise it would all happen out of sight, behind that piece. */
  seen?: number;
}

export const EXITS: Record<Exit, ExitSpec> = {
  fall: { ms: 520, under: true, sheet: "dust", sound: "fall", lands: 205 },
  shatter: { ms: 620, sheet: "glass", sound: "shatter" },
  crumble: { ms: 560, sound: "crumble", seen: 340 },
  frost: { ms: 720, sheet: "glass", sound: "frost", seen: 190 },
  ash: { ms: 580, sheet: "smoulder", sound: "burn", seen: 360 },
  burn: { ms: 720, early: 60, sheet: "smoulder", sound: "burn", seen: 500 },
  dissolve: { ms: 680, sheet: "motes", sound: "dissolve", seen: 440 },
  sink: { ms: 380, early: 90, sound: "sink", seen: 320 },
  // The jaws have their own sound.
  swallow: { ms: 120, early: 90 },
};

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
  /** What becomes of the piece it takes. */
  exit?: Exit;
}

export const FX: Record<AttackFx, FxSpec> = {
  none: { name: "No animation" },
  arrow: {
    name: "Glowing arrow",
    shot: { sheet: "arrow", sound: "launch-arrow", nose: 0.5 },
    hit: { sheet: "hit-star", gone: 40, sound: "hit-arrow" },
    exit: "fall",
  },
  "arrow-explosion": {
    name: "Glowing arrow that explodes",
    shot: { sheet: "arrow", sound: "launch-arrow", nose: 0.5 },
    hit: { sheet: "explosion", gone: 150, sound: "explosion" },
    exit: "shatter",
  },
  boulder: {
    name: "Flying boulder",
    shot: { sheet: "boulder", sound: "launch-boulder", arc: 1.1, windup: 160 },
    hit: { sheet: "hit-stone", gone: 40, sound: "hit-stone" },
    exit: "crumble",
  },
  cannonball: {
    name: "Cannonball",
    shot: { sheet: "cannonball", sound: "launch-cannon" },
    hit: { sheet: "explosion", gone: 150, sound: "explosion" },
    exit: "shatter",
  },
  fireball: {
    name: "Fireball",
    shot: { sheet: "fireball", sound: "launch-fireball", nose: 0.3 },
    hit: { sheet: "hit-fire", gone: 60, sound: "hit-fire" },
    exit: "burn",
  },
  ice: {
    name: "Ice shard",
    shot: { sheet: "ice", sound: "launch-ice", nose: 0.4 },
    hit: { sheet: "hit-magic", gone: 60, sound: "hit-magic" },
    exit: "frost",
  },
  bolt: {
    name: "Magic bolt",
    shot: { sheet: "bolt", sound: "launch-magic", nose: 0.35 },
    hit: { sheet: "hit-magic", gone: 60, sound: "hit-magic" },
    exit: "dissolve",
  },
  dagger: {
    name: "Thrown dagger",
    shot: { sheet: "dagger", sound: "launch-dagger", nose: 0.35 },
    hit: { sheet: "hit-star", gone: 40, sound: "hit-blade" },
    exit: "fall",
  },
  lightning: {
    name: "Lightning bolt",
    hit: { sheet: "lightning", gone: 150, sound: "lightning", heard: 110 },
    exit: "ash",
  },
  explosion: {
    name: "Explosion",
    hit: { sheet: "explosion", gone: 150, sound: "explosion" },
    exit: "shatter",
  },
  chomp: {
    name: "Jump, then chomp",
    hit: { sheet: "chomp", gone: 300, sound: "chomp", heard: 290 },
    leap: true,
    exit: "swallow",
  },
  shark: {
    name: "Shark",
    hit: { sheet: "shark", gone: 540, sound: "shark", heard: 300 },
    exit: "sink",
  },
  fire: {
    name: "Fire breath",
    beam: { sheet: "fire", gone: 320, sound: "fire-breath" },
    exit: "burn",
  },
  burst: {
    name: "Magic burst",
    hit: { sheet: "burst", gone: 160, sound: "magic-burst" },
    exit: "dissolve",
  },
  snowball: {
    name: "Snowball",
    shot: { sheet: "snowball", sound: "launch-snowball", nose: 0.2, arc: 0.45 },
    hit: { sheet: "hit-snow", gone: 60, sound: "hit-snowball" },
    exit: "fall",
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

/** What a maker can choose for the pieces that get taken. Swallowing isn't here: it needs the jaws. */
export const EXIT_CHOICES: { id: CaptureStyle; name: string }[] = [
  { id: "fall", name: "Knocked over" },
  { id: "shatter", name: "Shatters like glass" },
  { id: "frost", name: "Freezes, then shatters" },
  { id: "crumble", name: "Crumbles" },
  { id: "burn", name: "Burns up" },
  { id: "ash", name: "Turns to ash" },
  { id: "dissolve", name: "Dissolves into light" },
  { id: "sink", name: "Sinks out of sight" },
  { id: "none", name: "Disappears at once" },
];
/** The name of a whole game's pick. */
export const exitName = (id: CaptureStyle | undefined) =>
  EXIT_CHOICES.find((e) => e.id === id)?.name ?? "Each piece's own way";
const known = (id: unknown): CaptureStyle | undefined => EXIT_CHOICES.find((e) => e.id === id)?.id;

/** The pick for this piece, or else for the whole game. Undefined = go with the attack. */
export const chosenExit = (
  def: Pick<PieceDef, "fx"> | undefined,
  game?: CaptureStyle,
): CaptureStyle | undefined => known(def?.fx?.exit) ?? known(game);

/** What a chosen way of leaving needs to show and to be heard. */
export const exitNeeds = (id: CaptureStyle | undefined): ExitSpec | undefined =>
  id && id !== "none" ? EXITS[id] : undefined;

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
    const { shot, hit, beam, exit } = FX[id];
    return [shot?.sheet, hit?.sheet, beam?.sheet, exit && EXITS[exit].sheet].filter(there);
  });
  const own = exitNeeds(chosenExit(def))?.sheet;
  if (own) out.push(own);
  if (def.special === "wizard") out.push("sparkle");
  if (def.special === "portal") out.push("portal");
  if (def.special === "necromancer") out.push("raise");
  if (def.special === "juggernaut") out.push("charge");
  return out;
}

/** Every sound a piece may need, beside the ones in every game. */
export function soundsFor(def: PieceDef): SoundName[] {
  const out = attacksOf(def).flatMap((id) => {
    const { shot, hit, beam, exit } = FX[id];
    return [shot?.sound, hit?.sound, beam?.sound, exit && EXITS[exit].sound].filter(there);
  });
  const own = exitNeeds(chosenExit(def))?.sound;
  if (own) out.push(own);
  const heard = moveSound(def);
  if (heard) out.push(heard);
  if (def.special === "wizard") out.push("sparkle");
  if (def.special === "portal") out.push("portal");
  if (def.special === "necromancer") out.push("raise");
  if (def.special === "juggernaut") out.push("charge");
  return out;
}

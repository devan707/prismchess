/**
 * Works out what to play for one move, by comparing the board before and after
 * it. Pure: no React, no pictures, no clock. Times are in milliseconds from the
 * moment the move appears. Squares may be fractions (halfway between two).
 */
import type { SoundName } from "@/audio/sounds";
import type { GameState, Move, Piece, Square } from "@/game/types";
import { bodyAt, broad, cellsOf, firstOf, isFirst, tall } from "@/game/big";
import { matesOf } from "@/game/moves";
import { abilitiesOf, isPowerMove } from "@/game/powers";
import {
  captureFx,
  captureSound,
  chosenExit,
  EXITS,
  FX,
  moveSound,
  SHEETS,
  shotFx,
  type Exit,
  type Sheet,
} from "./catalog";
import type { AttackFx, CaptureStyle } from "./types";

export type Cue =
  /** Plays once at a square. */
  | {
      t: "sprite";
      sheet: Sheet;
      at: Square;
      delay: number;
      ms: number;
      under?: boolean;
      /** Part of a captured piece leaving. */
      late?: true;
    }
  /** Travels from one square to another, turned to face the way it goes. */
  | {
      t: "fly";
      sheet: Sheet;
      from: Square;
      to: Square;
      delay: number;
      ms: number;
      arc?: number;
      /** Size in squares, if not the sheet's own. */
      w?: number;
      h?: number;
      under?: boolean;
    }
  /** Stretches from one square to another. */
  | { t: "beam"; sheet: Sheet; from: Square; to: Square; delay: number; ms: number }
  /** A piece that has left the board, still shown until `ms`. */
  | {
      t: "ghost";
      piece: Piece;
      at: Square;
      ms: number;
      /** Drawn across this square too (the Juggernaut). */
      also?: Square;
      shrink?: boolean;
    }
  /** A captured piece breaking up, burning, falling and so on. Follows its ghost. */
  | {
      t: "exit";
      how: Exit;
      piece: Piece;
      at: Square;
      /** Where the attack came from, so it goes the other way. */
      from: Square;
      delay: number;
      ms: number;
      also?: Square;
      under?: boolean;
    };

/** How a piece on the new board arrives on its square. */
export type Motion =
  | { kind: "slide" | "leap"; from: Square; delay: number; ms: number }
  /** Goes most of the way to a square and back again. */
  | { kind: "bump"; from: Square; delay: number; ms: number }
  | { kind: "grow" | "rise" | "toss"; delay: number; ms: number };

/** One sound, timed from the same numbers as the picture it belongs to. */
export interface SoundCue {
  name: SoundName;
  delay: number;
  /** Goes with a captured piece leaving. Not heard with animations off. */
  exit?: boolean;
}

export interface MovePlan {
  cues: Cue[];
  /** By square, "r,c". */
  motion: Record<string, Motion>;
  /** At most a launch, a landing and a captured piece leaving, by time. */
  sounds: SoundCue[];
  /** When the last cue ends. */
  ms: number;
}

/** A slide takes a little longer the further it goes, so the eye can follow it. */
const slideMs = (from: Square, to: Square) =>
  Math.round(Math.min(420, 230 + 28 * Math.hypot(to.r - from.r, to.c - from.c)));
/** A sliding piece slows into its square. This is when it touches down. */
const touch = (ms: number) => Math.round(ms * 0.7);
/** A shot takes this long to cross a square. */
const PACE = 90;

export const squareKey = (s: Square) => `${s.r},${s.c}`;
const same = (a: Square, b: Square) => a.r === b.r && a.c === b.c;
/** The middle of some squares, which can lie between two of them. */
const middle = (all: Square[]): Square => ({ r: (all[0].r + all[all.length - 1].r) / 2, c: (all[0].c + all[all.length - 1].c) / 2 });
/** Whether a piece that's gone stood on that square. A big one is listed by its middle. */
const stoodOn = ({ at: q, piece: { part } }: Lost, s: Square) => (part ? Math.abs(s.r - q.r) < tall(part >> 2) / 2 && Math.abs(s.c - q.c) < broad(part >> 2) / 2 : same(q, s));
const at = (s: GameState, q: Square): Piece | null => s.board[q.r]?.[q.c] ?? null;

/** Null when `next` isn't one move after `prev`: a new game, an undo, a jump in
 *  the history, or several moves at once after a lost connection. `style` is the maker's
 *  pick for every capture in the game. */
export function planMove(prev: GameState, next: GameState, style?: CaptureStyle): MovePlan | null {
  const n = next.history.length;
  if (n !== prev.history.length + 1) return null;
  if (prev.rows !== next.rows || prev.cols !== next.cols) return null;
  const move = next.history[n - 1];
  if (!move.from || move.kind === "handPass") return null;
  if (at(prev, move.from)?.id !== move.piece.id) return null;

  const from = move.from;
  const to = move.to;
  const def = next.registry[move.piece.id];
  const plan: MovePlan = { cues: [], motion: {}, sounds: [], ms: 0 };
  const lost = lostPieces(prev, next, move);
  const chosen = chosenExit(def, style);
  /** The maker's pick, or the usual way for this attack. */
  const pickOr = (usual: Exit | undefined) =>
    !chosen ? usual : chosen === "none" ? undefined : chosen;
  /** The maker's own sound for a capture, whatever the attack. */
  const thud = lost.length ? captureSound(def) : undefined;
  let leaving: Exit | undefined;

  if (move.kind === "rotate") {
    // Two squares swing round to where they lie then.
    const was = middle(bodyAt(prev.board, from)), now = middle(bodyAt(next.board, from));
    plan.motion[squareKey(from)] = same(was, now) ? { kind: "toss", delay: 0, ms: 260 } : { kind: "slide", from: { r: from.r + was.r - now.r, c: from.c + was.c - now.c }, delay: 0, ms: 260 };
    plan.sounds.push({ name: "move", delay: 120 });
  } else if (move.kind === "crack") {
    // It runs into the armor and goes back to where it was, or shoots at it from there.
    const far = Math.max(Math.abs(to.r - from.r), Math.abs(to.c - from.c)) > 1 && (def?.special === "archer" || def?.special === "dragon" || !!def?.rangedCapture);
    let hit = far ? attack(plan, shotFx(def), from, to, [], undefined, undefined) : 0;
    if (!hit) {
      const ms = 2 * slideMs(from, to), short = Math.max(0.35, 1 - 0.6 / Math.hypot(to.r - from.r, to.c - from.c));
      plan.motion[squareKey(from)] = { kind: "bump", from: { r: from.r + (to.r - from.r) * short, c: from.c + (to.c - from.c) * short }, delay: 0, ms };
      hit = Math.round(ms * 0.4);
    }
    breaks(plan, prev, move, hit);
  } else if (move.kind === "powerTake") {
    // A power reaches over anything, so it strikes from above unless the maker gave the piece a shot.
    // One that's pushed into the edge bursts there.
    const pick = abilitiesOf(def)[move.ability ?? -1]?.does === "throw" ? "explosion" : def?.fx?.shot ? shotFx(def) : "lightning";
    const how = pickOr(FX[pick].exit);
    const lands = attack(plan, pick, from, to, lost, how, thud);
    if (lands) leaving = how;
    breaks(plan, prev, move, lands);
  } else if (move.kind === "archerShoot" || move.kind === "dragonAttack") {
    const pick = shotFx(def);
    const how = pickOr(FX[pick].exit);
    if (attack(plan, pick, from, to, lost, how, thud)) leaving = how;
  } else if (move.kind === "powerFire" || move.kind === "volley") {
    // One shot flies, and everything else it hits goes as it lands.
    const pick = shotFx(def);
    const how = pickOr(FX[pick].exit);
    const own = lost.filter((l) => stoodOn(l, to) || (l.also && same(l.also, to)));
    const lands = attack(plan, pick, from, to, own, how, thud);
    leaving = how;
    for (const l of lost) {
      if (own.includes(l)) continue;
      const late = lands + 40 * Math.hypot(l.at.r - to.r, l.at.c - to.c);
      if (FX[pick].hit) plan.cues.push(sprite(FX[pick].hit!.sheet, l.at, Math.max(0, late - FX[pick].hit!.gone)));
      leave(plan, [l], how, from, Math.max(1, late));
    }
    breaks(plan, prev, move, lands);
  } else if (move.kind === "bite") {
    const pick = def?.fx?.capture && def.fx.capture !== "none" ? captureFx(def) : "bolt";
    const lands = attack(plan, pick, from, to, [], undefined, thud);
    plan.motion[squareKey(from)] ??= { kind: "toss", delay: 0, ms: 240 };
    for (const l of lost) plan.cues.push({ t: "ghost", ...l, ms: Math.max(1, lands), shrink: true });
    plan.motion[squareKey(to)] = { kind: "grow", delay: lands, ms: 220 };
  } else if (move.kind === "powerBecome") {
    plan.cues.push(sprite("sparkle", to), { t: "ghost", piece: move.piece, at: to, ms: 220, shrink: true });
    plan.sounds.push({ name: "sparkle", delay: 0 });
    plan.motion[squareKey(to)] = { kind: "grow", delay: 200, ms: 240 };
  } else if (move.kind === "teamCastle" && move.mate) {
    const ms = slideMs(from, to);
    plan.motion[squareKey(to)] = { kind: "slide", from, delay: 0, ms };
    plan.sounds.push({ name: "move", delay: touch(ms) });
  } else if (move.kind === "teamThrow" && move.mate) {
    plan.motion[squareKey(from)] = { kind: "toss", delay: 0, ms: 260 };
    plan.motion[squareKey(to)] = { kind: "leap", from: move.mate.from, delay: 80, ms: 420 };
    plan.sounds.push({ name: "move", delay: 400 });
  } else if (move.kind === "portalSwap" || move.kind === "powerSwap" || move.kind === "powerTeleport") {
    swap(plan, prev, from, to);
  } else if (move.kind === "powerFreeze") {
    attack(plan, "ice", from, to, [], undefined, "frost");
    for (const { square } of move.also ?? []) attack(plan, "ice", from, square, [], undefined, "frost");
    if (move.also) plan.sounds.length = Math.min(plan.sounds.length, 2);
  } else if (move.kind === "powerTurn") {
    // It stands there as it was until the magic reaches it.
    const lands = attack(plan, "bolt", from, to, [], undefined, undefined);
    if (move.target) plan.cues.push({ t: "ghost", piece: move.target, at: to, ms: lands, shrink: true });
    plan.motion[squareKey(to)] = { kind: "grow", delay: lands, ms: 220 };
  } else if (move.kind === "powerShield") {
    for (const q of [to, ...(move.also ?? []).map((x) => x.square)]) plan.cues.push(sprite("sparkle", q));
    plan.sounds.push({ name: "sparkle", delay: 0 });
  } else if (move.kind === "powerBlast") {
    leaving = pickOr("shatter");
    const own = lost.filter((l) => stoodOn(l, from));
    attack(plan, "explosion", from, from, own, leaving, thud);
    for (const l of lost) {
      if (stoodOn(l, from)) continue;
      plan.cues.push(sprite("explosion", l.at, 90));
      leave(plan, [l], leaving, from, 90 + FX.explosion.hit!.gone);
    }
  } else if (move.kind === "necroRaise" || move.kind === "resurrect" || isPowerMove(move)) {
    plan.sounds.push({ name: "raise", delay: 0 });
    for (const q of [to, ...(move.more ?? [])]) {
      plan.cues.push(sprite("raise", q));
      plan.motion[squareKey(q)] = { kind: "rise", delay: 250, ms: 440 };
    }
  } else if (def?.special === "juggernaut") {
    leaving = lost.length ? pickOr("fall") : undefined;
    juggernaut(plan, prev, next, move, from, lost, leaving);
    const quiet = lost.length ? "capture" : "move";
    plan.sounds.push(
      move.kind === "juggCharge"
        ? { name: "charge", delay: 0 }
        : { name: quiet, delay: touch(slideMs(from, to)) },
    );
  } else {
    const pick = move.captured || move.partnerCaptured ? captureFx(def) : "none";
    const lands = attack(plan, pick, from, to, lost, pickOr(FX[pick].exit), thud, true);
    const ms = slideMs(from, to);
    // With no attack to show, a captured piece stands there until it is reached.
    // Normal chess stays plain, and so does a piece whose maker chose no animation.
    leaving = pickOr(
      lands ? FX[pick].exit : next.standard || def?.fx?.capture === "none" ? undefined : "fall",
    );
    // A way of leaving the maker picked is seen first, then the piece comes in.
    const { seen = 0, early = 0 } = (chosen && leaving && EXITS[leaving]) || {};
    const wait = lost.length && seen ? Math.max(0, seen + (lands ? 0 : 40) - touch(ms)) : 0;
    const sets = lands + wait;
    // All of a big piece goes by as much as its middle does.
    const was = move.cells && middle(cellsOf(firstOf(from, move.piece.part), move.piece.part! >> 2)), now = move.cells && middle(move.cells);
    const start = was && now ? { r: to.r + was.r - now.r, c: to.c + was.c - now.c } : from;
    plan.motion[squareKey(to)] = FX[pick].leap
      ? { kind: "leap", from: start, delay: Math.max(0, lands - 400), ms: 400 }
      : { kind: "slide", from: start, delay: sets, ms };
    if (!lands && move.kind === "run" && !seen) {
      // Each of them goes as it's reached.
      const n = Math.max(1, Math.hypot(to.r - from.r, to.c - from.c));
      for (const l of lost) leave(plan, [l], leaving, from, Math.max(40, (ms * Math.min(n, Math.hypot(l.at.r - from.r, l.at.c - from.c))) / n - 40), true);
    } else if (!lands) {
      const clear = seen ? wait + touch(ms) - seen + early : touch(ms) - 40;
      leave(plan, lost, leaving, from, clear, true);
    }
    // What it took blows up as it lands.
    const blows = move.blown?.filter((b) => !b.falls);
    if (blows?.length && !isPowerMove(move)) {
      const boom = touch(ms) + sets;
      plan.sounds.push({ name: "explosion", delay: boom });
      for (const q of [{ square: move.epCapture && (move.kind === "jumpTake" || move.kind === "run" || move.kind === "pair") ? move.epCapture : to }, ...blows]) plan.cues.push(sprite("explosion", q.square, boom));
    }
    if (move.kind === "castle" && move.rookFrom && move.rookTo) {
      plan.motion[squareKey(move.rookTo)] = { kind: "slide", from: move.rookFrom, delay: 0, ms };
    }
    if (def?.special === "wizard" && !move.captured) {
      plan.cues.push(sprite("sparkle", from), sprite("sparkle", to));
      plan.sounds.push({ name: "sparkle", delay: 0 });
    }
    const own = moveSound(def);
    if (!plan.sounds.length) {
      const takes = !!(move.captured || move.partnerCaptured);
      const down = sets + touch(ms);
      if (takes) plan.sounds.push({ name: thud ?? "capture", delay: down });
      // One sound as it touches down: the capture, or its own.
      if (own && !own.lands) plan.sounds.push({ name: own.sound, delay: sets });
      else if (!takes) plan.sounds.push({ name: own?.sound ?? "move", delay: down });
    }
  }

  // A piece that goes along sets off with it, and what a taken piece leaves comes last.
  if (move.mate && move.kind !== "teamThrow") {
    const own = plan.motion[squareKey(to)];
    for (const m of matesOf(move)) plan.motion[squareKey(m.to)] = { kind: "slide", from: m.from, delay: own?.delay ?? 0, ms: slideMs(m.from, m.to) };
  }
  for (const { square } of move.leaves ?? []) {
    const clear = Math.max(0, ...plan.cues.filter((c) => c.t === "ghost").map((c) => c.ms));
    plan.motion[squareKey(square)] = { kind: "rise", delay: clear + 160, ms: 380 };
  }

  const gone = plan.cues.find((c) => c.t === "exit");
  const heard = leaving && EXITS[leaving].sound;
  if (gone && heard && !thud)
    plan.sounds.push({ name: heard, delay: gone.delay + (EXITS[leaving!].lands ?? 0), exit: true });

  plan.sounds.sort((a, b) => a.delay - b.delay);

  // Later cues are drawn over earlier ones: the shark goes over what it eats.
  const piece = (c: Cue) => +(c.t === "ghost" || c.t === "exit");
  plan.cues.sort((a, b) => piece(b) - piece(a));
  for (const c of plan.cues) plan.ms = Math.max(plan.ms, ("delay" in c ? c.delay : 0) + c.ms);
  return plan;
}

/** When everything a move shows has come to rest. Nobody waits for the last bits of a
 *  captured piece, so the computer answers no later than without them. */
export const settled = (plan: MovePlan): number =>
  Math.max(
    0,
    ...plan.cues.map((c) =>
      c.t === "exit" || "late" in c ? 0 : ("delay" in c ? c.delay : 0) + c.ms,
    ),
    ...Object.values(plan.motion).map((m) => m.delay + m.ms),
  );

/** What to hear when the board changes, or null when it didn't go forward by
 *  exactly one move. With animations off there is one sound, at once. */
export function soundsOf(
  prev: GameState,
  next: GameState,
  plan: MovePlan | null,
  animated: boolean,
): SoundCue[] | null {
  if (next.history.length !== prev.history.length + 1) return null;
  if (prev.rows !== next.rows || prev.cols !== next.cols) return null;
  // A piece placed from the side has nothing to animate, only a sound.
  if (!plan) {
    const { captured } = next.history[next.history.length - 1];
    return [{ name: captured ? "capture" : "move", delay: 0 }];
  }
  if (animated) return plan.sounds;
  return plan.sounds
    .filter((s) => !s.exit)
    .slice(-1)
    .map((s) => ({ ...s, delay: 0 }));
}

function sprite(sheet: Sheet, square: Square, delay = 0, under = false): Cue {
  return { t: "sprite", sheet, at: square, delay, ms: SHEETS[sheet].ms, under };
}

/** The armor that an attack breaks: bits of it fly off what stays there. */
function breaks(plan: MovePlan, prev: GameState, { cracks }: Move, delay: number): void {
  if (!cracks?.length) return;
  for (const { square } of cracks) plan.cues.push(sprite("glass", middle(bodyAt(prev.board, square)), delay));
  plan.sounds.push({ name: "shatter", delay });
}

/** Adds one attack. Returns when the target square is clear. With `movesIn` the attacker
 *  comes to that square next, in front of what is left of the captured piece. */
function attack(
  plan: MovePlan,
  id: AttackFx,
  from: Square,
  to: Square,
  lost: Lost[],
  exit: Exit | undefined,
  /** Heard in place of the attack's own landing. */
  thud: SoundName | undefined,
  movesIn = false,
): number {
  const { shot, hit, beam, leap } = FX[id];
  let clock = 0;
  if (shot) {
    const dist = Math.hypot(to.r - from.r, to.c - from.c);
    const flight = Math.min(700, Math.max(180, PACE * dist));
    const short = (shot.nose ?? 0) / dist;
    clock = shot.windup ?? 0;
    if (shot.sound) plan.sounds.push({ name: shot.sound, delay: 0 }); // with the windup, if any
    if (shot.windup) {
      plan.motion[squareKey(from)] = { kind: "toss", delay: 0, ms: shot.windup + 140 };
    }
    plan.cues.push({
      t: "fly",
      sheet: shot.sheet,
      from,
      to: { r: to.r - (to.r - from.r) * short, c: to.c - (to.c - from.c) * short },
      delay: clock,
      ms: flight,
      arc: shot.arc,
    });
    clock += flight;
  }
  if (beam) {
    plan.cues.push({ t: "beam", sheet: beam.sheet, from, to, delay: 0, ms: SHEETS[beam.sheet].ms });
    plan.sounds.push({ name: thud ?? beam.sound, delay: 0 });
    clock = beam.gone;
  }
  if (hit) {
    // The jaws open while the piece is in the air, and shut as it lands.
    if (leap) clock = 100;
    plan.cues.push(sprite(hit.sheet, to, clock));
    plan.sounds.push({ name: thud ?? hit.sound, delay: clock + (hit.heard ?? 0) });
    clock += hit.gone;
  }
  if (clock) leave(plan, lost, exit, from, clock, movesIn);
  return clock;
}

/** Captured pieces stand there until `clear`, then leave in their own way. */
function leave(
  plan: MovePlan,
  lost: Lost[],
  how: Exit | undefined,
  from: Square,
  clear: number,
  movesIn = false,
) {
  const spec = how && EXITS[how];
  const start = Math.max(1, clear - (spec?.early ?? 0));
  for (const l of lost) {
    plan.cues.push({ t: "ghost", ...l, ms: start });
    if (!spec) continue;
    const { ms, under, sheet, lands = 0 } = spec;
    plan.cues.push({ t: "exit", how, ...l, from, delay: start, ms, under: under || movesIn });
    if (sheet) plan.cues.push({ ...sprite(sheet, l.at, start + lands, under), late: true } as Cue);
  }
}

function swap(plan: MovePlan, prev: GameState, from: Square, to: Square) {
  plan.sounds.push({ name: "portal", delay: 0 });
  for (const s of [from, to]) {
    plan.cues.push(sprite("portal", s, 0, true));
    const p = at(prev, s);
    if (p) plan.cues.push({ t: "ghost", piece: p, at: s, ms: 400, shrink: true });
    plan.motion[squareKey(s)] = { kind: "grow", delay: 400, ms: 220 };
  }
}

function juggernaut(
  plan: MovePlan,
  prev: GameState,
  next: GameState,
  move: Move,
  from: Square,
  lost: Lost[],
  exit: Exit | undefined,
) {
  const { to } = move;
  const dr = to.r - from.r;
  const dc = to.c - from.c;
  const dist = Math.max(Math.abs(dr), Math.abs(dc));
  const charge = move.kind === "juggCharge";
  const ms = charge ? Math.max(220, 110 * dist) : slideMs(from, to);
  const motion: Motion = { kind: "slide", from, delay: 0, ms };
  plan.motion[squareKey(to)] = motion;
  // Its other half moves the same way. The pair is drawn from one of the two.
  const isHalf = (s: GameState, q: Square) => {
    const p = at(s, q);
    return p?.id === move.piece.id && p.color === move.piece.color;
  };
  let half: Square | null = null;
  for (const o of [-1, 1]) {
    const was = { r: from.r, c: from.c + o };
    const now = { r: was.r + dr, c: was.c + dc };
    if (!half && isHalf(prev, was) && isHalf(next, now) && !isHalf(next, was)) {
      half = was;
      plan.motion[squareKey(now)] = { ...motion, from: was };
    }
  }
  if (!charge || !dist) return;
  const mid = half ? { r: (from.r + half.r) / 2, c: (from.c + half.c) / 2 } : from;
  const back = { r: mid.r - (dr / dist) * 0.9, c: mid.c - (dc / dist) * 0.9 };
  plan.cues.push({
    t: "fly",
    sheet: "charge",
    from: back,
    to: { r: back.r + dr, c: back.c + dc },
    delay: 0,
    ms,
    h: 2,
    under: true,
  });
  for (const l of lost) {
    const reach = Math.max(
      Math.abs(l.at.r - from.r) * +(dr !== 0),
      Math.abs(l.at.c - from.c) * +(dc !== 0),
    );
    leave(plan, [l], exit, from, Math.max(60, (ms * reach) / dist - 40));
  }
}

interface Lost {
  piece: Piece;
  at: Square;
  also?: Square;
}

/** Pieces this move took off the board, and where they stood. */
function lostPieces(prev: GameState, next: GameState, move: Move): Lost[] {
  const out: Lost[] = [];
  const mine = move.piece.color;
  for (let r = 0; r < prev.rows; r++) {
    for (let c = 0; c < prev.cols; c++) {
      const sq = { r, c };
      const was = at(prev, sq);
      if (!was) continue;
      const now = at(next, sq);
      if (was.part) {
        // All of a big one is one drawing, over the middle of its squares.
        if (!isFirst(was)) continue;
        const all = bodyAt(prev.board, sq), still = !move.blown?.some((b) => all.some((q) => same(q, b.square)))
          && (was.color === mine || (all.every((q) => at(next, q)?.id === was.id && at(next, q)?.part) && !move.cells?.some((c) => all.some((q) => same(q, c)))));
        if (!still) out.push({ piece: was, at: middle(all) });
        continue;
      }
      const hit = move.blown?.some((b) => same(b.square, sq)) || (move.kind !== "powerBlast" && (
        (!!move.captured && !move.cells && move.kind !== "ep" && same(sq, move.to)) ||
        (!!move.partnerCaptured && !!move.partnerTo && same(sq, move.partnerTo)) ||
        (was.color !== mine && (!now || (now.id !== was.id && now.color === mine)))));
      if (!hit) continue;
      // Two halves of a Juggernaut are one drawing.
      if (next.registry[was.id]?.special === "juggernaut") {
        const other = out.find(
          (o) =>
            o.piece.id === was.id &&
            !o.also &&
            o.at.r === r && o.at.c === c - 1,
        );
        if (other) {
          other.also = sq;
          continue;
        }
      }
      out.push({ piece: was, at: sq });
    }
  }
  return out;
}

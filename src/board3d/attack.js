// attack.js: one attack for each kind of piece. Any attack works on any captured piece, and any ending works with any attack.
// Everything is measured from the captured piece: x runs the way the attack goes, z is towards the camera, one unit is one square.
import { TRAP } from "./mate.js";
import { clamp, ss, mix, MOVES, LEVELS, ENDS, knightPose, contactTime } from "./motion.js";
// How big the pieces stand on their squares. Every piece is scaled by this alike, so none is stretched and the order of heights stays.
export const SIZE = 0.85;
// height: at full size. slim: how wide, beside the model itself. from: where the attacker starts. flex: where the stone may bend, nothing below y0 and all of it above y1.
export const SET = {
  pawn: { height: 1.06, turn: 0, from: [-1, 1], flex: { y0: 0.3, y1: 0.85, x: 0, lead: 0 } },
  knight: {
    height: 1.42,
    turn: 180,
    from: [-2, 1],
    flex: { y0: 0.38, y1: 1.12, x: -0.06, lead: 0.3 },
  },
  bishop: { height: 1.5, turn: 0, from: [-2, 2], flex: { y0: 0.36, y1: 1.15, x: 0, lead: 0 } },
  rook: {
    height: 1.25,
    slim: 0.88,
    turn: 0,
    from: [-2, 0],
    flex: { y0: 0.34, y1: 1.0, x: 0, lead: 0 },
  },
  queen: { height: 1.68, turn: 0, from: [-2, -2], flex: { y0: 0.38, y1: 1.3, x: 0, lead: 0 } },
  king: { height: 1.98, turn: 90, from: [-1, 0], flex: { y0: 0.4, y1: 1.45, x: 0, lead: 0 } },
};
for (const S of Object.values(SET)) {
  S.height *= SIZE;
  for (const k in S.flex) if (k !== "lead") S.flex[k] *= SIZE;
}
// ---------- THE LEVEL RULE, the only place that decides how big a capture plays. Move ratings can replace it later.
// view is the player's switch: 'quick' keeps everything on the board, 'cinematic' lets the captured piece decide. A king is never captured: that is checkmate.
// THE ENDING RULE: how the captured piece leaves. A pawn is knocked over by a pawn and pressed into the board by anything bigger. Breaking into glass or light belongs to white, crumbling and exploding to black.
export const LEAVES = {
  white: ["shatter", "burst", "sink", "topple"],
  dark: ["crumble", "explode", "sink", "topple"],
};
export const endFor = (act, victim, side) =>
  victim === "pawn"
    ? act === "pawn"
      ? "topple"
      : "sink"
    : victim === "knight" || victim === "bishop"
      ? side === "dark"
        ? "crumble"
        : "shatter"
      : side === "dark"
        ? "explode"
        : "burst";
export function levelFor(victim, view) {
  if (victim === "king") return { level: "mate", close: view !== "quick" };
  if (view === "quick") return { level: "quick", close: false };
  const level = {
    pawn: "quick",
    knight: "cinematic",
    bishop: "cinematic",
    rook: "epic",
    queen: "epic",
  }[victim];
  return { level, close: level !== "quick" };
}
// wind: seconds of gathering itself, go: seconds of travel, step: seconds to take the square afterwards
// How far the attacker has to come, compared with the two squares these moves were drawn for.
export const REACH = { go: 1, back: 1 };
const PACE = {
  quick: {
    pawn: [0.1, 0.26, 0.34],
    bishop: [0.1, 0.36, 0.36],
    rook: [0.12, 0.3, 0.36],
    queen: [0.16, 0.4, 0.4],
    king: [0.14, 0.38, 0.42],
  },
  cinematic: {
    pawn: [0.8, 0.42, 0.55],
    bishop: [0.85, 0.58, 0.62],
    rook: [0.95, 0.44, 0.62],
    queen: [1.15, 0.66, 0.7],
    king: [1.2, 0.64, 0.75],
  },
};
PACE.epic = Object.fromEntries(
  Object.entries(PACE.cinematic).map(([k, [w, g, s]]) => [k, [w * 1.12, g * 1.06, s]]),
);
PACE.mate = PACE.epic;
const pace = (kind, att) => {
  const [wind, go, step] = PACE[kind][att];
  return [wind, go * REACH.go, step];
};
const KN = Object.fromEntries(["quick", "cinematic", "epic"].map((k) => [k, { ...MOVES[k] }]));
KN.epic.high = 1.6;
MOVES.mate = MOVES.epic;
ENDS.crumble = { hold: { quick: 0.12, cinematic: 0.24, epic: 0.28 } };
ENDS.explode = { hold: { quick: 0.1, cinematic: 0.24, epic: 0.34 } };
const base = (k) => (k === "mate" ? "epic" : k);
export function reachUp(kind, H) {
  const m = MOVES[kind],
    b = KN[base(kind)];
  m.high = Math.max(b.high, H + 0.32);
  m.leap = b.leap * Math.sqrt(m.high / b.high);
} // the knight jumps higher for a taller piece
export const hold = (kind, end) => ENDS[end].hold[kind] || 0;
export const sinkTime = (kind) => ENDS.sink.down[kind];
// a bigger piece that takes a pawn steps on top of it and presses it into the board
export const presses = (att, H, end) =>
  end === "sink" && att !== "pawn" && att !== "knight" && H < 1.15 * SIZE;
function pressPose(att, kind, u, H) {
  const [W, G] = pace(kind, att),
    g2 = G + 0.16,
    c = W + g2,
    D = sinkTime(kind) * { bishop: 1, rook: 0.8, queen: 1.05, king: 0.85 }[att],
    r = clamp(u / W),
    f = clamp((u - W) / g2),
    w = u - c,
    p = clamp(w / D),
    up = ss(0.12, 0.78, r) * (1 - ss(0, 0.5, f)),
    heavy = att === "rook" || att === "king",
    down = heavy ? p * p * (3 - 2 * p) : ss(0, 1, p),
    v = w - D;
  const y =
      w <= 0
        ? H * ss(0.05, 0.78, f) + (heavy ? 0.3 : 0.46) * hop(f)
        : H * (1 - down) + (w < 0.12 ? 0 : 0),
    e = v > 0 ? Math.exp(-7 * v) : 0;
  return {
    go: ss(0, 1.04, f) / ss(0, 1.04, 1),
    side: 0,
    y: Math.max(0, y),
    pitch: -0.1 * up + 0.07 * hop(f) + (v > 0 ? 0.03 * e * Math.sin(16 * v) : 0),
    roll: 0,
    twist: 0,
    spin:
      att === "queen"
        ? 2 * Math.PI * ss(0, 1, f) + Math.PI * down
        : att === "bishop"
          ? Math.PI * 2 * ss(0, 1, f)
          : 0,
    bow:
      -0.12 * up +
      0.16 * (w > 0 ? Math.exp(-4 * w) * Math.cos(9 * w) : ss(0.7, 1, f)) +
      (v > 0 ? 0.08 * e * Math.cos(12 * v) : 0),
    turn: 0,
    thuds: [c, c + D],
    contact: c,
    land: c + D,
  };
}
export function contact(att, kind, H, end) {
  if (presses(att, H, end)) {
    const [w, g] = pace(kind, att);
    return w + g + 0.16;
  }
  if (att === "knight") {
    reachUp(kind, H);
    return contactTime(kind, H, end);
  }
  const [w, g] = pace(kind, att);
  return w + g;
}
const rush = (f) => f * f * (1.7 - 0.7 * f),
  hop = (f) => 4 * f * (1 - f);

// go: how far along the way (0 start, 1 on the square), side: off to the side, lift y, lean pitch and roll, spin, bow and turn of the stone itself
export function attackPose(att, kind, u, H, end, touch) {
  if (att === "knight") {
    reachUp(kind, H);
    return { side: 0, roll: 0, spin: 0, ...knightPose(kind, u, H, end, touch) };
  }
  if (presses(att, H, end)) return pressPose(att, kind, u, H);
  const [W, G, S] = pace(kind, att),
    r = clamp(u / W),
    f = clamp((u - W) / G),
    c = W + G,
    w = u - c,
    A = kind === "quick" ? 0.55 : 1;
  const b = c + hold(kind, end),
    s0 =
      end === "sink"
        ? c + sinkTime(kind) * 0.82
        : end === "topple"
          ? c + (kind === "quick" ? 0.14 : 0.42)
          : b + (kind === "quick" ? 0.06 : end === "burst" ? 0.14 : 0.2),
    s = clamp((u - s0) / S),
    at = s0 + S;
  const k = {
      go: 0,
      side: 0,
      y: 0,
      pitch: 0,
      roll: 0,
      twist: 0,
      spin: 0,
      bow: 0,
      turn: 0,
      thuds: [c, at],
      contact: c,
      land: at,
    },
    up = ss(0.12, 0.78, r),
    away = 1 - ss(0, 0.5, f);
  let back = 0;
  if (att === "pawn") {
    // crouches, then a short, brave headbutt
    back = 0.09 * up * A;
    k.y =
      0.15 * A * hop(f) +
      0.035 * A * Math.abs(Math.sin(clamp((r - 0.1) / 0.5) * Math.PI * 2)) * (r < 0.6 ? 1 : 0);
    k.pitch = -0.17 * A * up * away + 0.24 * ss(0.35, 1, f);
    k.bow = -0.22 * up * away + 0.26 * ss(0.5, 1, f);
    k.go = mix(-back, touch, rush(f));
  } else if (att === "rook") {
    // grinds back, then rams straight through like a battering ram
    back = 0.045 * up * A;
    const grind = r > 0.1 && r < 0.95 ? Math.sin(u * 70) * 0.008 * A : 0;
    k.pitch =
      -0.05 * up * away - 0.07 * ss(0, 0.3, f) * (1 - ss(0.3, 0.8, f)) + 0.05 * ss(0.7, 1, f);
    k.bow = -0.07 * ss(0, 0.3, f) * (1 - ss(0.4, 0.9, f)) + 0.08 * ss(0.8, 1, f);
    k.go = mix(-back, touch, Math.pow(f, 2.3)) + grind;
  } else if (att === "bishop") {
    // turns its shoulder, then glides in on a curve and slices past
    k.spin = -0.9 * up * A + (2 * Math.PI + 0.9 * A) * ss(0, 1, f);
    k.side = -0.42 * Math.sin(f * Math.PI) * A;
    k.roll = 0.2 * Math.sin(f * Math.PI) * A;
    k.y = 0.05 * A * up * (1 - ss(0.7, 1, f));
    k.pitch = -0.12 * A * up * away + 0.17 * ss(0.4, 1, f);
    k.bow = -0.16 * up * away + 0.3 * ss(0.55, 1, f);
    k.go = mix(-0.1 * up * A, touch, rush(f));
  } else if (att === "queen") {
    // rises, turning, and sweeps down
    const hi = 0.62 * A;
    k.y = hi * up * (1 - Math.pow(f, 1.7)) + 0.02 * Math.sin(u * 5) * up * (1 - f);
    k.spin = 1.3 * up + (4 * Math.PI - 1.3) * Math.pow(f, 1.25);
    k.side = 0.3 * Math.sin(f * Math.PI) * A;
    k.pitch = -0.14 * A * up * away + 0.2 * ss(0.45, 1, f);
    k.bow = -0.14 * up * away + 0.26 * ss(0.6, 1, f);
    k.go = mix(0, touch, rush(f));
  } else {
    // the king: one slow, heavy step, and it lands
    const q = Math.pow(f, 0.85);
    k.y = 0.36 * A * Math.sin(q * Math.PI);
    k.pitch = -0.16 * A * up * (1 - ss(0.1, 0.7, f)) + 0.1 * ss(0.6, 1, f);
    k.bow = -0.1 * up * away + 0.16 * ss(0.6, 1, f);
    k.go = mix(-0.04 * up, touch, ss(0, 1.12, f) / ss(0, 1.12, 1));
  }
  if (w > 0) {
    // struck: gives a little, then steps onto the square and settles
    const e = Math.exp(-6 * w),
      ring = Math.exp(-5 * w) * Math.cos(12 * w),
      v = u - at,
      rock = v > 0 ? (att === "king" ? 0.05 : 0.035) * Math.exp(-7 * v) * Math.sin(16 * v) : 0,
      m = ss(0, 1, s);
    k.go = mix(touch, 1, m);
    k.pitch = k.pitch * e + (s > 0 && s < 1 ? 0.05 * Math.sin(s * Math.PI) : 0) + rock;
    k.roll = 0;
    k.side = 0;
    k.bow = k.bow * ring;
    k.y = { pawn: 0.1, king: 0.12, queen: 0.05, bishop: 0.04, rook: 0 }[att] * hop(s);
  }
  return k;
}
// Real time. start: seconds before the attack begins (pieces take their places, the camera moves in). tail: seconds after the break.
export const PLAY = {
  quick: { start: 0.05, tail: 1.1 },
  cinematic: { start: 1.35, tail: 4.0 },
  epic: { start: 1.35, tail: 5.6 },
  mate: { start: 1.45, tail: 7.0 },
};
export function clock(att, kind, H, end, plan) {
  if (kind === "mate") {
    const c = TRAP.wind + plan.move,
      b = c + plan.b,
      sp = (g) =>
        plan.cage && g > b - 0.02 ? (g < b + 0.3 ? 0.3 : mix(0.3, 1, ss(b + 0.3, b + 0.6, g))) : 1;
    const F = plan.fast ? 1.5 : 1;
    let T = plan.start,
      g = 0,
      Tc = 0,
      Tb = 0;
    for (; g < b; T += 1 / 240) {
      g += (sp(g) * F) / 240;
      if (!Tc && g >= c) Tc = T;
    }
    Tb = T;
    return { c, b, Tc, Tb, sp, total: Tb + (plan.end - plan.b) / F, plan };
  }
  const c = contact(att, kind, H, end),
    b = c + hold(kind, end),
    slow = end === "sink" || end === "topple",
    L = PLAY[kind],
    sp = (g) => LEVELS[kind].speed(g, c, b, slow);
  let T = L.start,
    g = 0,
    Tc = 0,
    Tb = 0;
  for (; T < 20; T += 1 / 240) {
    g += sp(g) / 240;
    if (!Tc && g >= c) Tc = T;
    if (g >= b) {
      Tb = T;
      break;
    }
  }
  return { c, b, Tc, Tb, slow, sp, total: Tb + L.tail };
}
// Knocked over. sh: { foot, end, round } from the piece's own outline: how wide it stands, how far it tips before it lies on the floor, and whether it can roll.
export function fall(s, sh, kind) {
  const q = kind === "quick" ? 0.34 : 0.44,
    t = clamp(s / q),
    w = s - q,
    r = Math.max(0, s - q * 0.8),
    lean = Math.max(0.03, sh.end - Math.PI / 2),
    reach = sh.foot / Math.sin(lean);
  const tip =
      sh.end * (0.25 * t + 0.75 * t * t * t) -
      (w > 0 ? 0.13 * Math.exp(-7 * w) * Math.abs(Math.sin(w * 13)) : 0),
    far = sh.round ? Math.min(1.5, 1.7 / reach) : 0,
    roll = far * (1 - Math.exp(-(kind === "quick" ? 2.6 : 1.2) * r));
  return {
    tip,
    roll,
    reach,
    spin: roll / Math.sin(lean),
    slide: 0.16 * t + 0.16 * (1 - Math.exp(-2 * r)),
    yaw: sh.round ? 0 : 0.5 * (1 - Math.exp(-2.2 * r)),
  };
}
export const SLIDE = 0.32;

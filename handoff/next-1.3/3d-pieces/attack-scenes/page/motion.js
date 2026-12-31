// motion.js: what happens when. No drawing in here, so the timing can be tested on its own.
// "game" seconds are the action; the speed curve stretches them for slow motion.
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const ss = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
export const mix = (a, b, t) => a + (b - a) * t;
const inn = x => x * x, out = x => 1 - (1 - x) * (1 - x);

// How the knight moves for each level. rear = seconds of winding up, leap = seconds in the air, high = top of the jump,
// lean = how far it tips back, twist = how far it winds away from its target, dive = nose down over the pawn.
export const MOVES = {
  quick:     { rear: 0,    leap: .46, high: 1.35, lean: 0,   twist: 0,   dive: .10, rock: .05, live: .55, look: 0 },
  cinematic: { rear: .80,  leap: .60, high: 1.35, lean: .46, twist: .16, dive: .30, rock: .13, live: .9, look: .34 },
  epic:      { rear: 1.20, leap: .74, high: 1.85, lean: .58, twist: .24, dive: .36, rock: .15, live: 1.1, look: .55 },
};
// u: game seconds since the knight began. pawnH: height of the piece being taken.
// Heavy stone reads through timing: a small nod first, a slow climb onto the back edge, a held balance, then a snap.
function basePose(kind, u, pawnH) {
  const m = MOVES[kind], land = m.rear + m.leap, r = clamp(u / (m.rear || 1e-6)), f = clamp((u - m.rear) / m.leap);
  let back = 0, twist = 0, shake = 0;
  if (m.rear) {
    const nod = Math.sin(clamp(r / .26) * Math.PI) * .10;                                  // dips forward onto its front edge
    const climb = Math.pow(ss(.20, .78, r), 1.25), hold = r > .74 && r < 1 ? Math.sin((r - .74) * 46) * .012 : 0; // strains, trembling a little at the top
    back = -nod + m.lean * (climb + hold) * (1 - ss(0, .42, f)); twist = m.twist * ss(.25, .85, r) * (1 - ss(.05, .6, f)); shake = hold;
  }
  const fwd = m.dive * ss(.35, .75, f) * (1 - ss(.86, 1, f));                               // nose down over the pawn
  const go = ss(0, .80, f);                                                                // over the target well before it lands
  const up = f < .5 ? out(f / .5) : 1 - inn((f - .5) / .5);
  const w = u - land; let rock = 0, hop = 0;                                                // lands, tips onto its front edge, thuds back, settles
  if (w > 0) { const T1 = .30, T2 = .20, T3 = .13; if (w < T1) rock = m.rock * Math.sin(w / T1 * Math.PI); else if (w < T1 + T2) rock = -m.rock * .42 * Math.sin((w - T1) / T2 * Math.PI); else if (w < T1 + T2 + T3) rock = m.rock * .16 * Math.sin((w - T1 - T2) / T3 * Math.PI); }
  // living marble: the neck looks round, arches while it gathers itself, stretches into the jump, whips down on the strike and springs back
  const arch = .24 * ss(.14, .66, r) * (1 - ss(0, .24, f)), reach = -.17 * ss(.04, .34, f) * (1 - ss(.42, .66, f)), strike = .36 * ss(.50, .90, f);
  const bow = m.live * (w > 0 ? .36 * Math.exp(-5 * w) * Math.cos(12.5 * w) - (m.rear ? .09 * ss(.45, 1.1, w) : 0) : (m.rear ? arch : 0) + reach + strike);
  const turn = m.look * ((m.rear ? 1 - ss(.02, .34, r) : 0) + (w > 0 && m.rear ? -.45 * ss(.55, 1.25, w) : 0)); // looks at its target first; afterwards it turns away, done
  return { bow, turn, go, y: up * m.high + hop, pitch: -back + fwd + rock, twist, land, hit: hitTime(kind, pawnH), thuds: [land, land + .30, land + .50] };
}
// Where the marble can flex, in squares, for a piece that faces +x: nothing below y0 (the base) and all of it above y1 (the head stays rigid).
export const FLEX = { knight: { y0: .38, y1: 1.12, x: -.06, lead: .3 }, wizard: { y0: .34, y1: .95, x: 0, lead: .25 } };
// The same sum as the shader in scene.js, for checking without a graphics card. p and n are [x, y, z].
export function flex(F, p, n, bow, turn) {
  const w = ss(F.y0, F.y1, p[1] + F.lead * Math.max(0, p[0])) * ss(F.y0, F.y0 + .14, p[1]), a = -bow * w, b = turn * w, c = Math.cos(a), s = Math.sin(a), C = Math.cos(b), S = Math.sin(b);
  const f = (x, y, z) => { const X = x * c - y * s, Y = x * s + y * c; return [X * C + z * S, Y, z * C - X * S]; }, q = f(p[0] - F.x, p[1] - F.y0, p[2]);
  return [[q[0] + F.x, q[1] + F.y0, q[2]], f(...n)];
}
export function hitTime(kind, pawnH) { // the moment the base meets the top of the pawn
  const m = MOVES[kind], y = clamp(pawnH * .97 / m.high, 0, .999); return m.rear + m.leap * (.5 + .5 * Math.sqrt(1 - y));
}

// How a captured piece can leave the board. hold: seconds the knight stands on it while it turns to crystal or fills with light.
export const ENDS = {
  shatter: { hold: { quick: .10, cinematic: .26, epic: .30 } }, burst: { hold: { quick: .10, cinematic: .24, epic: .30 } },
  sparkle: { hold: {}, last: 1.25 }, smash: { hold: { trebuchet: .03 } },
  sink: { hold: {}, down: { quick: .42, cinematic: .95, epic: 1.0 } }, topple: { hold: {} },
};
export function knightPose(kind, u, pawnH, end = 'shatter', touch = .66) { // touch: how far along its path the knight's surface meets the pawn's (measured from the models, see scene.js)
  const c = hitTime(kind, pawnH), h = ENDS[end].hold[kind] || 0, m = MOVES[kind];
  if (end === 'topple') { // comes in low and shoulders the piece over, then slides onto its square
    const L = m.rear + m.leap * .86, f = clamp((u - m.rear) / (m.leap * .86)), k = basePose(kind, u < L ? m.rear + (u - m.rear) / .86 : u + m.leap * .14, pawnH), s = clamp((u - L - (kind === 'quick' ? .10 : .30)) / (kind === 'quick' ? .42 : .70)); // waits for the pawn to roll clear before stepping onto its square, so the two never pass through each other
    const on = u > L ? .10 * (1 - Math.exp(-5 * (u - L))) : 0; k.go = u <= L ? touch * f * f * (1.7 - .7 * f) : mix(touch + on, 1, ss(0, 1, s)); k.y = 4 * f * (1 - f) * Math.min(.62, m.high * .4); k.land = k.hit = L; k.thuds = [L, L + .30, L + .50]; return k;
  }
  if (end === 'sink' && u > c) { // stands on it and rides it down into the board
    const d = ENDS.sink.down[kind], s = clamp((u - c) / d), k = basePose(kind, c, pawnH), a = 1 - ss(0, .5, s), w = u - c;
    k.y = pawnH * .97 * (1 - s * s * (3 - 2 * s)); k.go = mix(k.go, 1, ss(0, .4, s)); k.pitch *= a; k.bow = k.bow * Math.exp(-4 * w) * Math.cos(9 * w) + m.live * (0 + .14 * ss(.1, .5, s) * (1 - ss(.75, 1, s)) - (m.rear ? .09 * ss(d, d + .6, w) : 0)); k.turn = m.look * (m.rear ? -.45 * ss(d, d + .6, w) : 0);
    k.land = c + d; k.hit = c; k.thuds = [c, c + d]; return k;
  }
  if (end === 'sink') { const k = basePose(kind, u, pawnH); k.hit = c; k.land = c + ENDS.sink.down[kind]; k.thuds = [c, k.land]; return k; }
  const k = basePose(kind, u < c ? u : u < c + h ? c : u - h, pawnH); if (u > c && u < c + h) k.y -= .012 * Math.sin((u - c) * 60) * (u - c) / h; k.contact = c; k.hit = c + h; k.land += h; k.thuds = [c, ...k.thuds.map(t => t + h)]; return k;
}
export const contactTime = (kind, H, end) => end === 'topple' ? MOVES[kind].rear + MOVES[kind].leap * .86 : hitTime(kind, H);
export const breakTime = (kind, H, end) => contactTime(kind, H, end) + (ENDS[end].hold[kind] || 0);

// Real time -> speed of the action, and total length in real seconds. c = contact, b = the break.
export const LEVELS = {
  quick:     { start: .02, fade: 0,   tail: .80, blast: 1.0,  speed: () => 1 },
  cinematic: { start: .45, fade: .32, tail: 2.6, blast: 1.0,  speed: (g, c, b, slow) => g < c ? 1 : g < b ? .52 : slow ? mix(.62, 1, ss(b + .9, b + 1.1, g)) : mix(.42, 1, ss(b + .10, b + .34, g)) },
  epic:      { start: .60, fade: .40, tail: 5.2, blast: 1.25, speed: (g, c, b, slow) => g < c - .17 ? .82 : g < c ? .20 : g < b ? .26 : slow ? mix(.34, .8, ss(b + .9, b + 1.2, g)) : g < b + .05 ? .045 : g < b + .30 ? .13 : mix(.13, 1, ss(b + .30, b + .52, g)) },
};
// The Wizard: head bowed, wakes, looks up while light gathers in front of him and he lifts off the floor, then drops with a nod and the light flies.
LEVELS.wizard = { start: .45, fade: .32, tail: 3.0, blast: 1, speed: (g, c) => g < c - .06 ? 1 : g < c + .22 ? .5 : .85 };
LEVELS.trebuchet = { start: .45, fade: .32, tail: 2.9, blast: 1.2, speed: (g, c) => g < c - .05 ? 1 : g < c + .30 ? .34 : .8 };
export const ACT = { wizard: { hit: 2.22, cast: 1.78, thuds: [1.80] }, trebuchet: { hit: 2.12, loose: 1.52, thuds: [1.62] } };
// The Trebuchet: creaks back, the weight drops, the arm whips over the top and lets the stone go; then the arm swings itself to rest.
export function trebuchetPose(u) { // arm: turn of the arm from the way it was modelled, in radians
  const a = ACT.trebuchet, D = Math.PI / 180, t0 = 1.02, s = clamp((u - t0) / (a.loose - t0)), w = u - a.loose, back = 5 * ss(.5, .95, u) * (1 + .12 * Math.sin(u * 26) * (1 - ss(.8, 1, u)));
  const deg = w < 0 ? 205 + back - (105 + 5) * Math.pow(s, 2.0) : 100 - 55 * Math.exp(-1.15 * w) * Math.sin(8 * w);
  return { arm: (deg - 155) * D, rock: w < -.5 ? 0 : .035 * ss(0, .5, w + .5) * (w > 0 ? Math.exp(-3 * w) * Math.cos(9 * w) : 1), fly: clamp(w / (a.hit - a.loose)) };
}
export function rolling(t, r, y0) { // the stone after it has struck: drops, bounces twice, rolls to a stop
  const T1 = .44, hop = (a, d, h) => { const s = (t - a) / d; return s > 0 && s < 1 ? 4 * h * s * (1 - s) : 0; };
  return { x: 1.75 * (1 - Math.exp(-1.25 * t)), y: r + (t < T1 ? (y0 - r) * (1 - (t / T1) * (t / T1)) : hop(T1, .36, .16) + hop(T1 + .36, .22, .045)) };
}
export function wizardPose(u) {
  const a = ACT.wizard, w = u - a.cast, up = ss(.75, 1.55, u) * (1 - ss(1.62, 1.80, u)), fly = clamp((u - a.cast + .02) / (a.hit - a.cast + .02));
  const bow = .24 * (1 - ss(.15, .75, u)) - .20 * ss(.6, 1.45, u) * (1 - ss(1.58, 1.76, u)) + .36 * ss(1.60, 1.80, u) * (w > .02 ? Math.exp(-3.2 * (w - .02)) * Math.cos(8 * (w - .02)) : 1) + .05 * ss(2.3, 3.1, u);
  return { bow, turn: .5 * (1 - ss(.2, .8, u)), y: .16 * up, lean: -.10 * up, gather: ss(.65, 1.60, u), fly, gone: u >= a.hit, sway: Math.sin(u * 5) * .02 * up };
}
export function timeline(kind, H, end) { // real seconds of contact, break and finish
  const L = LEVELS[kind], c = ACT[kind] ? ACT[kind].hit : contactTime(kind, H, end), b = ACT[kind] ? c + (ENDS[end].hold[kind] || 0) : breakTime(kind, H, end), slow = end === 'sink' || end === 'topple'; let T = L.start, g = 0, Tc = 0, Tb = 0; for (; T < 20; T += 1 / 240) { g += L.speed(g, c, b, slow) / 240; if (!Tc && g >= c) Tc = T; if (g >= b) { Tb = T; break; } }
  return { c, b, Tc, Tb, slow, total: Tb + L.tail * (slow ? (kind === 'epic' ? .86 : 1.05) : 1) };
}

// A piece that is knocked over: it tips over its far edge, bounces once, then rolls away in the curve a cone rolls in.
// s: seconds since the knock. Returns numbers for the scene: tip, roll round the point it leans to, spin on its own axis, slide.
export function topple(s, foot, H, kind) {
  const lean = Math.asin(clamp((foot - .19) / (H * .86), 0, .5)), end = Math.PI / 2 + lean, t = clamp(s / .40), w = s - .40, r = Math.max(0, s - .30), v = kind === 'quick' ? 4.6 : 1.55;
  const tip = end * (.25 * t + .75 * t * t * t) - (w > 0 ? .16 * Math.exp(-7 * w) * Math.abs(Math.sin(w * 13)) : 0), roll = 1.5 * (1 - Math.exp(-1.15 * r));
  return { tip, roll, reach: foot / Math.sin(lean), spin: roll / Math.sin(lean), slide: .22 * t + v * (1 - Math.exp(-1.0 * r)) };
}

// The chunks: thrown outward, fall, bounce, slide and stop. Same every time.
export function launch(chunks, rand, blast, H, push = 0) {
  return chunks.map(c => {
    const a = Math.atan2(c.center.z, c.center.x) + (rand() - .5) * .9, low = 1 - c.center.y / H, s = blast * (1.1 + rand() * 1.5) * (.75 + low * .5);
    return { x: c.center.x, y: c.center.y, z: c.center.z, vx: Math.cos(a) * s + (.55 + push) * blast, vy: blast * (.7 + rand() * 2.1) * (.5 + (1 - low) * .7), vz: Math.sin(a) * s - .25 * blast,
      rx: 0, ry: 0, rz: 0, wx: (rand() - .5) * 13, wy: (rand() - .5) * 10, wz: (rand() - .5) * 13, r: c.radius * .42 };
  });
}
export function step(b, dt) {
  while (dt > 0) {
    const h = Math.min(dt, 1 / 120); dt -= h;
    for (const p of b) {
      p.vy -= 9.8 * .62 * h; p.x += p.vx * h; p.y += p.vy * h; p.z += p.vz * h; p.rx += p.wx * h; p.ry += p.wy * h; p.rz += p.wz * h;
      if (p.y < p.r && p.vy < 0) { p.y = p.r; p.vy *= -.34; if (p.vy < .25) p.vy = 0; const k = .62; p.vx *= k; p.vz *= k; p.wx *= .5; p.wy *= .5; p.wz *= .5; }
      if (b.ball) { const s = b.ball, x = p.x - s.x, y = p.y - s.y, z = p.z - s.z, d = Math.hypot(x, y, z) || 1, gap = s.r + p.r * .7 - d; if (gap > 0) { const q = gap / d; p.x += x * q; p.y = Math.max(p.r, p.y + y * q); p.z += z * q; } continue; } // the stone shoves pieces aside
      if (b.at) { // on the board: the attacker is solid wherever it stands, and pieces stop before the neighbours
        const s = b.at, X = p.x - s.x, Z = p.z - s.z, D = Math.hypot(X, Z), low = p.y < s.y + s.h * .33, m = (low ? s.r + .02 : s.r * .74) + p.r * .6; if (p.y + p.r > s.y && p.y < s.y + s.h && D < m) { const q = (m - D) * Math.min(1, h * 40) / (D || 1); p.x += (X || .01) * q; p.z += (Z || .01) * q; }
        for (const o of b.posts) { const X = p.x - o.x, Z = p.z - o.z, D = Math.hypot(X, Z), m = (p.y < o.h * .33 ? o.r : o.r * .6) + p.r * .5; if (p.y < o.h && D < m) { const q = (m - D) * Math.min(1, h * 40) / (D || 1), n = (p.vx * X + p.vz * Z) / (D || 1); p.x += (X || .01) * q; p.z += (Z || .01) * q; if (n < 0) { p.vx -= 1.4 * n * X / (D || 1); p.vz -= 1.4 * n * Z / (D || 1); } } } // and off the pieces standing around
        const w = b.wall; if (p.x < w[0]) { p.x = w[0]; p.vx = Math.abs(p.vx) * .35; } if (p.x > w[1]) { p.x = w[1]; p.vx = -Math.abs(p.vx) * .35; } if (p.z < w[2]) { p.z = w[2]; p.vz = Math.abs(p.vz) * .35; } if (p.z > w[3]) { p.z = w[3]; p.vz = -Math.abs(p.vz) * .35; } continue; }
      const ky = b.ky || 0, d = Math.hypot(p.x, p.z), min = (p.y < ky + .45 ? .47 : .36) + p.r * .6; // the knight is solid: as it comes down, pieces are pushed out from under and around it
      if (p.y + p.r > ky && p.y < ky + 1.35 && d < min) { const q = (min - d) * Math.min(1, h * 40) / (d || 1); p.x += (p.x || .01) * q; p.z += (p.z || .01) * q; }
    }
  }
}

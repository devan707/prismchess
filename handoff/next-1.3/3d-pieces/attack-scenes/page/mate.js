// mate.js: checkmate. The winning move is played, then the board itself traps the king: every square is the top of a stone pillar.
// It works from a real position: which pieces cover which squares is worked out here, so every checkmate looks different.
// The white king: the squares fall away one at a time, closer and closer, until only its own is left, and then that one goes too. Squares under the attackers stay up.
// The black king: the squares around it rise into a cage, whatever is in the camera's way last and made of glass. Then a stone lid comes down.
import { clamp, ss, mix } from './motion.js';
export const TRAP = { wind: .50, high: 2.45, lid: .46, lag: .12, hold: .42 }; // high: the cage. lid: how long it falls. lag: from the king's crown to the floor of the lid's way. hold: how long the cage stays shut after the king breaks
// Checkmates to try, written for White to move. For Black to move the board is turned round.
export const MATES = [
  { id: 'scholar', name: "Scholar's mate", act: 'queen', at: 'r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR', move: 'h5f7' },
  { id: 'back', name: 'Back rank', act: 'rook', at: '6k1/pp3ppp/2p5/8/8/2P5/PP3PPP/3R2K1', move: 'd1d8' },
  { id: 'smother', name: 'Smothered', act: 'knight', at: '6rk/pp4pp/2p4N/8/8/2P5/PP3PPP/6K1', move: 'h6f7' },
  { id: 'legal', name: 'Three minor pieces', act: 'knight', at: 'r2q1bnr/ppp1kBpp/2np4/4N3/4P3/2N5/PPPP1PPP/R1BbK2R', move: 'c3d5' },
  { id: 'boden', name: 'Two bishops', act: 'bishop', at: '2kr3r/p2p1ppp/2p5/8/5B2/8/PPP1BPPP/2K4R', move: 'e2a6' },
  { id: 'rooks', name: 'Two rooks', act: 'rook', at: '3k4/R7/8/8/8/6P1/5P1P/1R4K1', move: 'b1b8' },
  { id: 'open', name: 'Pawn, open board', act: 'pawn', at: 'rnbq1bnr/pppp1ppp/2Q5/4k3/8/4NP2/PPPPN1PP/R1B2BKR', move: 'f3f4' },
  { id: 'fool', name: "Fool's mate", act: 'queen', at: 'rnbqkbnr/ppppp2p/8/5pp1/4P3/2N5/PPPP1PPP/R1BQKBNR', move: 'd1h5' },
];
const KIND = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' };
// a position as a list of men. Squares are counted from 0: f across from the a file, r up from White's side
export function readBoard(at, flip) { const men = []; at.split('/').forEach((row, i) => { let f = 0; for (const c of row) { if (+c) { f += +c; continue; } const w = c === c.toUpperCase(); men.push({ type: KIND[c.toLowerCase()], side: w !== flip ? 'white' : 'dark', f, r: flip ? i : 7 - i }); f++; } }); return men; }
const sq = (s, flip) => ({ f: s.charCodeAt(0) - 97, r: flip ? 8 - +s[1] : +s[1] - 1 });
// does this man attack that square? full: the men in the way
export function hits(m, f, r, full) {
  const x = f - m.f, y = r - m.r, a = Math.abs(x), b = Math.abs(y); if (!a && !b) return false;
  if (m.type === 'knight') return a * b === 2; if (m.type === 'king') return a < 2 && b < 2; if (m.type === 'pawn') return a === 1 && y === (m.side === 'white' ? 1 : -1);
  if (!((m.type !== 'bishop' && a * b === 0) || (m.type !== 'rook' && a === b))) return false;
  const n = Math.max(a, b); for (let i = 1; i < n; i++) if (full.some(o => o.f === m.f + x / n * i && o.r === m.r + y / n * i)) return false; return true;
}
// everything the scene needs to know about a checkmate
export function readMate(mate, flip) {
  const men = readBoard(mate.at, flip), from = sq(mate.move.slice(0, 2), flip), to = sq(mate.move.slice(2), flip), on = q => men.find(m => m.f === q.f && m.r === q.r), hero = on(from), prey = on(to) || null, king = men.find(m => m.type === 'king' && m.side !== hero.side);
  const left = men.filter(m => m !== prey).map(m => m === hero ? { ...m, ...to, first: m } : { ...m, first: m }), open = left.filter(m => m.first !== king), foes = left.filter(m => m.side === hero.side), ring = [], cast = new Set([hero]);
  foes.forEach(m => { if (hits(m, king.f, king.r, open)) cast.add(m.first); });
  for (let x = -1; x < 2; x++) for (let y = -1; y < 2; y++) { const f = king.f + x, r = king.r + y; if ((!x && !y) || f < 0 || f > 7 || r < 0 || r > 7) continue; const who = left.find(m => m.f === f && m.r === r), own = who && who.side === king.side, by = own ? [] : foes.filter(m => m !== who && hits(m, f, r, open)).map(m => m.first); by.forEach(m => cast.add(m)); ring.push({ f, r, by, own: own ? who.first : null }); }
  return { men, hero, prey, king, from, to, ring, cast: [...cast], sound: ring.every(q => q.own || q.by.length) };
}
// how the winning piece moves. u: seconds since the start, go: how long the move takes
export const moveTime = d => .46 + .10 * Math.min(8, d);
export function matePose(att, u, go = .72) {
  const r = clamp(u / TRAP.wind), f = clamp((u - TRAP.wind) / go), w = u - TRAP.wind - go, up = ss(.1, .8, r) * (1 - ss(0, .4, f)), hop = 4 * f * (1 - f), e = w > 0 ? Math.exp(-6 * w) : 0;
  return { m: ss(0, 1.06, f) / ss(0, 1.06, 1), y: ({ knight: 1.38, queen: .30 }[att] ?? .10) * hop, pitch: -.08 * up + .08 * ss(.5, 1, f) * (w > 0 ? e : 1) - (w > 0 ? .05 * e * Math.sin(16 * w) : 0), roll: 0, spin: att === 'queen' ? 2 * Math.PI * ss(0, 1, f) : 0, twist: 0, bow: -.12 * up + (w > 0 ? .18 * Math.exp(-5 * w) * Math.cos(12 * w) : .18 * ss(.7, 1, f)), turn: 0, side: 0, go: 0 };
}
const ring = c => Math.max(Math.abs(c.x), Math.abs(c.z));
// cells: [{ x, z }] seen from the king, which stands on 0,0. stay: an attacker stands there. Gives each its moment, in seconds after the winning piece lands.
export function quake(cells, rand, late = 0, fast = false) { const q0 = fast ? .13 : 1;
  const go = cells.filter(c => ring(c) > .5 && !c.stay), far = go.filter(c => ring(c) > 1.5).map(c => [ring(c) + rand() * 1.15, c]).sort((a, b) => b[0] - a[0]).map(q => q[1]), last = go.filter(c => ring(c) < 1.5).map(c => [rand(), c]).sort((a, b) => a[0] - b[0]).map(q => q[1]);
  let t = (fast ? .12 : .75) + late; const first = t; far.forEach((c, i) => { c.at = t; const q = i / far.length; t += (mix(.17, .032, ss(0, .45, q)) + .05 * ss(.8, 1, q)) * q0; }); t += .30 * q0; const near = t; last.forEach((c, i) => { c.at = t; t += mix(.46, .38, i / 8) * (fast ? .18 : 1); }); const own = cells.find(c => ring(c) < .5), alone = t; const crack = t + (fast ? .10 : .35), race = fast ? .14 : .60, burst = crack + race + (fast ? .22 : 1.0); own.at = burst; const b = burst + (fast ? .05 : .16); return { b, end: b + (fast ? 1.7 : 4.6), alone, near, first, order: last, crack, race, burst };
}
// the cage: solid stone first, from the back round to the front, then the ones in the way, in glass
export function cage(cells, seen, late = 0, fast = false, H = 1.9, high = TRAP.high) {
  const near = cells.filter(c => ring(c) > .5 && ring(c) < 1.5); near.forEach(c => { c.glass = seen(c); }); const order = near.sort((a, b) => (a.glass - b.glass) || (a.front - b.front)); let t = (fast ? .10 : .60) + late; const first = t;
  order.forEach(c => { c.at = t; t += (c.glass ? .46 : .40) * (fast ? .18 : 1); }); const shut = t + (fast ? .12 : .15), lid = shut + (fast ? .10 : .85), thud = lid + TRAP.lid, b = lid + (TRAP.lid + .03) * Math.sqrt(1 - Math.min(1, (H - .14) / 3.6)); return { cage: true, high, b, thud, end: b + (fast ? 2.2 : 6.4), shut, lid, first, order };
}
export function drop(w) { return w < 0 ? 0 : w < .20 ? -.012 * w / .2 : -.012 - 4.7 * (w - .20) * (w - .20); } // shudders, then falls
export function rise(w, high = TRAP.high) { const q = clamp(w / .46); return w <= 0 ? 0 : high * (1 - Math.pow(1 - q, 2.6)) + (w > .46 ? .03 * Math.exp(-9 * (w - .46)) * Math.sin(30 * (w - .46)) : 0); }
export function fallBack(w, p) { return 1 - ss(p.b + TRAP.hold, p.b + TRAP.hold + .42, w); } // the cage goes down again when the king has gone
export function lidAt(w, p) { const q = clamp((w - p.lid) / (TRAP.lid + .03)); return 3.6 * (1 - q * q) + (w > p.thud + .03 ? .05 * Math.exp(-9 * (w - p.thud)) * Math.abs(Math.sin(22 * (w - p.thud))) : 0); } // how far the lid still is above the cage

// the last pillar: cracks race down it, it holds, then it crumbles out from under the king. c: the middle of a chunk (y counts down from the board), r: four random numbers, w: seconds since the first crack
export function ruinPose(c, r, w, p) {
  const open = ss(0, .10, w - p.race * (-c.y / 6) * .9), q = w - (p.burst - p.crack), t = Math.max(0, q - .05 * r[0] - .02 * -c.y), a = Math.atan2(c.z, c.x) + (r[1] - .5) * 1.2, strain = open * (1 + .8 * ss(-.5, 0, q)), out = strain * (.010 + .016 * r[2]) + t * (.45 + 1.25 * r[2]) * (1 - .25 * Math.min(1, t));
  let z = Math.sin(a) * out; if (z > 0) z *= 1 - .75 * ss(0, .4, t); // nothing flies at the camera
  const beside = r[3] < .35 && Math.sin(a) < .5; // some tumble beside the king, the rest below it
  return { x: c.x + Math.cos(a) * out * (beside ? 1.35 : 1), y: c.y - (t > 0 ? (beside ? 4.1 : 5.6 + r[0]) * t * t : 0) + (q > 0 ? .05 * r[1] * Math.exp(-4 * t) * Math.min(1, t * 20) : 0), z: c.z + z, turn: strain * .02 * (r[1] - .5) + t * (1.2 + 3.4 * r[0]), axis: [r[1] - .5, r[2] - .5, r[0] - .5], size: 1 };
}

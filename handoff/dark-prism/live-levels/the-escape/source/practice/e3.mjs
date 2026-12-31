// The dungeon's rules and its computer player. No screen code in here: the page, its background
// worker, the server that checks a win and the tests all use this one file.
// A dungeon is one plain description (see dungeons.js): a drawing of the floor, and nothing else in here knows it.
// Squares are numbered row * 11 + column, so a drawing can be up to 11 by 11.
export const Dungeon = (() => {
  const DR = [-1, -1, 0, 1, 1, 1, 0, -1], DC = [0, 1, 1, 1, 0, -1, -1, -1]; // up, then clockwise
  const WIDE = 11, N = 121; let HOME = 0, DOOR = 0; // the chest's own square, and the way out
  // Heroes 1 to 3. Enemies 4 to 13. 8, 9 and 10 are heroes raised by the Necromancer, 11 and 12 raised enemies.
  const WAR = 1, ARC = 2, WIZ = 3, SKE = 4, NEC = 5, ASS = 6, LICH = 7, UWAR = 8, UARC = 9, UWIZ = 10, USKE = 11, UASS = 12, DRA = 13;
  const kindOf = p => p < 8 ? p : p < 11 ? p - 7 : p === USKE ? SKE : p === DRA ? DRA : ASS;
  const RAISE = [0, UWAR, UARC, UWIZ, USKE, 0, UASS, 0, 0, 0, 0, 0, 0, 0]; // what a fallen piece comes back as
  const MOVE = 0, SHOOT = 1, LIFT = 2, WAIT = 3; // WAIT: a side with nothing to move lets its turn go by

  let SWORD = -1, LOCK = -1, CELL = -1, WALK = []; const LETTER = { W: WAR, A: ARC, Z: WIZ, s: SKE, n: NEC, a: ASS, L: LICH, G: DRA };
  // doorShut: enemies can't stand in the doorway. fly: how far the Dragon goes.
  // slip: the Assassin's strike may pass a square next to a hero he isn't striking. Devan tried true and took it back (Dec 25).
  const RULES = { doorShut: true, fly: 3, slip: false };
  let WET = new Uint8Array(121); const geo = (s, d) => { const r = (s / 11 | 0) + DR[d], c = s % 11 + DC[d]; if (r < 0 || r > 10 || c < 0 || c > 10) return -1; const t = r * 11 + c; return open[t] || WET[t] ? t : -1; };
  let open, cells, near, dDoor, dHome, dist, now = null;
  /** Read a quest's drawing: the walls, the walking distances, the door, the chest and who stands where. */
  function load(quest) {
    open = new Uint8Array(N); WET = new Uint8Array(N); cells = []; near = []; HOME = DOOR = LOCK = CELL = SWORD = -1; const men = [];
    quest.map.forEach((line, r) => [...line].forEach((ch, c) => {
      const s = r * WIDE + c; if (ch === "~") { WET[s] = 1; return; } if (ch === " " || ch === "#") return; open[s] = 1; cells.push(s);
      if (ch === "D") DOOR = s; else if (ch === "C") HOME = s; else if (ch === "k") LOCK = s; else if (ch === "c") CELL = s; else if (ch === "w") SWORD = s; else if (ch === "p") men.push([s, SKE]); else if (LETTER[ch]) men.push([s, LETTER[ch]]);
    }));
    for (let s = 0; s < N; s++) {
      near.push(new Int8Array(8).fill(-1)); if (!open[s]) continue;
      for (let d = 0; d < 8; d++) { const r = (s / WIDE | 0) + DR[d], c = s % WIDE + DC[d]; if (r >= 0 && r < WIDE && c >= 0 && c < WIDE && open[r * WIDE + c]) near[s][d] = r * WIDE + c; }
    }
    dist = [];
    for (let s = 0; s < N; s++) {
      const D = new Uint8Array(N).fill(30); dist.push(D); if (!open[s]) continue;
      D[s] = 0; const q = [s];
      for (let i = 0; i < q.length; i++) for (let d = 0; d < 8; d++) { const t = near[q[i]][d]; if (t >= 0 && D[t] === 30) { D[t] = D[q[i]] + 1; q.push(t); } }
    }
    dDoor = dist[DOOR]; dHome = dist[HOME] ?? new Uint8Array(N); now = { quest, men }; WALK = (quest.walk ?? []).map(([r, c]) => r * WIDE + c);
  }

  const fresh = () => ({ b: new Uint8Array(N), dead: new Uint8Array(N), chest: 0, face: 0, uface: 4, turn: 0, lifted: 0, freed: 0, out: 0, sword: 0 });
  function start(quest) {
    if (now?.quest !== quest) load(quest);
    const g = fresh(); g.chest = HOME; for (const [s, p] of now.men) g.b[s] = p; return g;
  }
  function copyTo(a, z) { z.b.set(a.b); z.dead.set(a.dead); z.chest = a.chest; z.face = a.face; z.uface = a.uface; z.turn = a.turn; z.lifted = a.lifted; z.freed = a.freed; z.out = a.out; z.sword = a.sword; return z; }
  const clone = g => copyTo(g, fresh());
  /** Would piece p, on the chest's square s, be carrying it? Not an enemy on the chest's own square, and never the Dragon. */
  const holds = (p, s) => p > 0 && (p <= 3 || p !== DRA && s !== HOME);
  /** The square whose piece is carrying the chest, or -1. */
  const carrier = g => holds(g.b[g.chest], g.chest) ? g.chest : -1;

  /** Does the Warrior's shield stop something that comes at him from direction d (0 to 7)? */
  function shielded(g, t, d) {
    const p = g.b[t]; if (p !== WAR && p !== UWAR || now.quest.bare) return false;
    if (g.chest === t && holds(p, t)) return false; // his hands are full
    const f = p === WAR ? g.face : g.uface, x = (d - f + 8) % 8; return x <= 1 || x === 7;
  }
  // A move is one number: from, to, square in between (127 = none), what it is, and the way it ends up facing.
  const enc = (f, t, m, k, d) => f | t << 7 | m << 14 | k << 21 | d << 23;
  const dec = m => ({ from: m & 127, to: m >> 7 & 127, mid: (m >> 14 & 127) === 127 ? -1 : m >> 14 & 127, kind: m >> 21 & 3, dir: m >> 23 & 7 });

  /** Can a piece of side `hero` coming in direction d end a step on t? 0 no, 1 empty, 2 it takes something. */
  function land(g, hero, t, d) {
    if (t < 0) return 0; if (LOCK >= 0 && (t === LOCK && !hero && !g.freed || t === DOOR && !g.freed)) return 0;
    const p = g.b[t];
    if (!hero) { if (t === DOOR && RULES.doorShut) return 0; if (!p) return t === HOME && g.chest === HOME ? 0 : 1; }
    if (!p) return 1;
    if ((p <= 3) === hero) return 0;
    return shielded(g, t, (d + 4) % 8) ? 0 : 2;
  }
  const seen = new Uint8Array(N); let stamp = 0; const mark = new Uint32Array(N);
  /** Can an Assassin pass square a on its way to t? Never through a piece or the chest. With slip off, not next to a hero either, unless that's the hero it strikes. */
  function free(g, a, t) {
    if (g.b[a] || g.chest === a) return false; if (RULES.slip) return true;
    for (let d = 0; d < 8; d++) { const q = near[a][d]; if (q >= 0 && q !== t && g.b[q] && g.b[q] <= 3) return false; }
    return true;
  }
  function movesFrom(g, s, out, capsOnly) {
    if (SWORD >= 0 && g.b[s] === WAR && !g.sword) { // bare hands: walks, takes nobody
      if (capsOnly) return; const id = ++stamp; mark[s] = id;
      for (let d = 0; d < 8; d++) { const t = near[s][d]; if (t < 0 || g.b[t] || land(g, true, t, d) !== 1) continue; if (mark[t] !== id) { mark[t] = id; out.push(enc(s, t, 127, MOVE, d)); } }
      for (let d = 0; d < 8; d++) { const a = near[s][d]; if (a < 0 || g.b[a] || a === LOCK && !g.freed || a === SWORD || a === DOOR || land(g, true, a, d) !== 1) continue; for (let e = 0; e < 8; e++) { const t = near[a][e]; if (t < 0 || g.b[t] || mark[t] === id || land(g, true, t, e) !== 1) continue; mark[t] = id; out.push(enc(s, t, a, MOVE, e)); } }
      return;
    }
    const p = g.b[s], hero = p <= 3, k = kindOf(p), n = near[s];
    if (g.chest === s && holds(p, s)) { // carrying: one square, any way
      for (let d = 0; d < 8; d++) { const x = land(g, hero, n[d], d); if (x === 2 || x && !capsOnly || x && n[d] === DOOR && hero) out.push(enc(s, n[d], 127, MOVE, d)); }
      return;
    }
    if (k === SKE) {
      for (let d = 0; d < 8; d++) { const x = land(g, hero, n[d], d); if (d & 1 ? x === 2 : x === 1 && !capsOnly) out.push(enc(s, n[d], 127, MOVE, d)); }
    } else if (k === NEC) {
      for (let d = 1; d < 8; d += 2) { const x = land(g, hero, n[d], d); if (x === 2 || x && !capsOnly) out.push(enc(s, n[d], 127, MOVE, d)); }
      if (!capsOnly) for (let d = 0; d < 8; d++) { const t = n[d]; if (t >= 0 && g.dead[t] && !g.b[t] && g.chest !== t) out.push(enc(s, t, 127, LIFT, d)); }
    } else if (k === ARC) {
      for (let d = 0; d < 8; d++) {
        const x = land(g, hero, n[d], d); if (x === 2 || x && !capsOnly) out.push(enc(s, n[d], 127, MOVE, d));
        if (d & 1) { // arrows fly over water, not through stone
          const a = geo(s, d); if (a < 0) continue; const t = geo(a, d); if (t < 0) continue;
          if (g.b[t] && land(g, hero, t, d) === 2) out.push(enc(s, t, 127, SHOOT, d));
          const u = geo(t, d); if (u >= 0 && g.b[u] && land(g, hero, u, d) === 2) out.push(enc(s, u, 127, SHOOT, d));
        } else { if (n[d] < 0) continue; const t = near[n[d]][d]; if (t >= 0 && !capsOnly && land(g, hero, t, d) === 1) out.push(enc(s, t, 127, MOVE, d)); }
      }
    } else if (k === WIZ) {
      for (let d = 0; d < 8; d++) for (let t = s; ;) {
        t = near[t][d]; if (t < 0) break;
        if (!(d & 1)) { t = near[t][d]; if (t < 0) break; }
        const x = land(g, hero, t, d); if (x === 2 || x && !capsOnly) out.push(enc(s, t, 127, MOVE, d));
        if (x !== 1) break;
      }
    } else if (k === DRA) {
      if (!capsOnly) for (const t of cells) if (!g.b[t] && t !== g.chest && t !== DOOR && Math.max(Math.abs((t / WIDE | 0) - (s / WIDE | 0)), Math.abs(t % WIDE - s % WIDE)) <= RULES.fly) out.push(enc(s, t, 127, MOVE, 0)); // it flies over everything
      for (let d = 0; d < 8; d++) {
        const a = n[d]; if (a < 0) continue; if (land(g, hero, a, d) === 2) out.push(enc(s, a, 127, MOVE, d));
        const t = near[a][d]; if (t >= 0 && !g.b[a] && g.b[t] && land(g, hero, t, d) === 2) out.push(enc(s, t, 127, SHOOT, d)); // fire, 2 squares, stone and pieces stop it
      }
    } else if (k === ASS) { // 3 steps to strike, 1 to walk
      const id = ++stamp;
      if (!capsOnly) for (let d = 0; d < 8; d++) if (land(g, hero, n[d], d) === 1) out.push(enc(s, n[d], 127, MOVE, d));
      for (let d = 0; d < 8; d++) {
        const a = n[d]; if (a < 0 || g.b[a] || g.chest === a) continue;
        for (let i = -2; i <= 2; i++) {
          const e = (d + i + 8) % 8, b = near[a][e]; if (b < 0 || b === s || g.b[b] || g.chest === b) continue;
          for (let j = -2; j <= 2; j++) {
            const f = (e + j + 8) % 8; if (f === e && e === d) continue;
            const t = near[b][f]; if (t < 0 || t === s || t === a || mark[t] === id) continue;
            if (Math.max(Math.abs((t / WIDE | 0) - (s / WIDE | 0)), Math.abs(t % WIDE - s % WIDE)) < 2) continue;
            if (!free(g, a, t) || !free(g, b, t)) continue;
            const x = land(g, hero, t, f); if (x === 2) { mark[t] = id; out.push(enc(s, t, b, MOVE, f)); }
          }
        }
      }
    } else { // Warrior and Lich King: up to two steps, and they can take on both
      const faces = k === WAR, id = ++stamp;
      for (let d = 0; d < 8; d++) { const x = land(g, hero, n[d], d); if (x) { if (x === 2 || !capsOnly) out.push(enc(s, n[d], 127, MOVE, d)); mark[n[d]] = id; } }
      for (let d = 0; d < 8; d++) {
        const a = n[d], x = land(g, hero, a, d); if (!x || a === g.chest) continue; // picking up the chest ends the turn
        for (let e = 0; e < 8; e++) {
          const t = near[a][e]; if (t < 0) continue;
          const y = t === s ? 1 : land(g, hero, t, e); if (!y) continue;
          if (x === 1 && y === 1 && (capsOnly || !faces && (t === s || mark[t] === id))) continue;
          if (!faces && x === 1 && y === 1) mark[t] = id;
          if (!faces && y === 2 && x === 1 && dist[s][t] === 1) continue;
          out.push(enc(s, t, a, MOVE, e));
        }
      }
    }
  }
  function moves(g, capsOnly) {
    const out = [], hero = g.turn === 0;
    if (LOCK >= 0 && !hero && !g.lifted) { // quiet: they only take what they can reach, or the patrol walks on
      for (const s of cells) { const p = g.b[s]; if (p > 3) movesFrom(g, s, out, true); }
      if (!out.length) for (const s of cells) { const i = WALK.indexOf(s); if (g.b[s] === SKE && i >= 0) { const t = WALK[(i + 1) % WALK.length]; if (!g.b[t]) out.push(enc(s, t, 127, MOVE, 0)); break; } }
      if (!out.length) out.push(enc(0, 0, 127, WAIT, 0)); return out;
    }
    for (const s of cells) { const p = g.b[s]; if (p && (p <= 3) === hero) movesFrom(g, s, out, capsOnly); }
    if (!out.length && !capsOnly) out.push(enc(0, 0, 127, WAIT, 0));
    return out;
  }
  const fall = (g, t) => { const p = g.b[t]; if (p) { g.dead[t] = RAISE[p]; g.b[t] = 0; } };
  /** What the quest has coming the first time the chest is lifted, on its square or the nearest free one. */
  function arrive(g) {
    const e = now.quest.onLift; if (!e) return; const spot = e.at[0] * WIDE + e.at[1]; let best = -1;
    for (const s of cells) if (!g.b[s] && s !== DOOR && s !== g.chest && (best < 0 || dist[spot][s] < dist[spot][best])) best = s;
    if (best >= 0) { g.b[best] = LETTER[e.piece]; g.dead[best] = 0; }
  }
  /** Plays a move on g itself. */
  function play(g, m) {
    const f = m & 127, t = m >> 7 & 127, mid = m >> 14 & 127, k = m >> 21 & 3, d = m >> 23 & 7, p = g.b[f];
    if (k === WAIT) ;
    else if (k === SHOOT) fall(g, t);
    else if (k === LIFT) { g.b[t] = g.dead[t]; g.dead[t] = 0; if (g.b[t] === UWAR) g.uface = 4; }
    else {
      const had = g.chest === f && holds(p, f);
      if (mid !== 127 && kindOf(p) !== ASS) fall(g, mid);
      g.b[f] = 0; fall(g, t); g.b[t] = p;
      if (had) g.chest = t;
      if (p === WAR) g.face = d; else if (p === UWAR) g.uface = d;
    }
    if (LOCK >= 0) {
      let foes = 0; for (const s of cells) if (g.b[s] > 3) foes++;
      if (SWORD >= 0 && g.b[SWORD] === WAR) g.sword = 1;
      if (g.b[LOCK] === WAR && !g.freed) { g.freed = 1; g.b[CELL] = ARC; }
      if (g.b[DOOR]) { g.out |= g.b[DOOR]; g.b[DOOR] = 0; }
      if (!g.lifted) { if (foes < now.men.length - 1) g.lifted = 1; }
      else if (g.turn === 1 && now.quest.onLift && g.lifted <= now.quest.onLift.after && ++g.lifted > now.quest.onLift.after) arrive(g);
      g.turn ^= 1; return g;
    }
    // lifted: 0 until a hero has the chest, then it counts the enemies' turns until the guest of honour turns up.
    if (!g.lifted) { if (g.chest !== HOME) g.lifted = 1; }
    else if (g.turn === 1 && g.lifted <= (now.quest.onLift?.after ?? 0) && ++g.lifted > now.quest.onLift.after) arrive(g);
    g.turn ^= 1; return g;
  }
  /** The squares an Assassin's move goes through, start and end included. A strike only keeps its second square. */
  function road(g, m) {
    const f = m & 127, t = m >> 7 & 127, b = m >> 14 & 127, turn = (x, y) => { const d = Math.abs(x - y); return d <= 2 || d >= 6; };
    if (b === 127) return [f, t]; // one step
    for (let d = 0; d < 8; d++) {
      const a = near[f][d]; if (a < 0 || a === t || !free(g, a, t)) continue;
      const e = near[a].indexOf(b), h = near[b].indexOf(t); if (e >= 0 && h >= 0 && turn(d, e) && turn(e, h) && !(d === e && e === h)) return [f, a, b, t];
    }
    return [f, b, t];
  }
  /** 1 the heroes won, -1 they lost, 0 still going. */
  function over(g) {
    if (LOCK >= 0) { if (g.out === 3) return 1; let w = g.out & 1, a = g.out & 2 || !g.freed; for (const s of cells) { if (g.b[s] === WAR) w = 1; if (g.b[s] === ARC) a = 1; } return w && a ? 0 : -1; }
    if (g.chest === DOOR && g.b[DOOR] && g.b[DOOR] <= 3) return 1;
    for (const s of cells) { const p = g.b[s]; if (p && p <= 3) return 0; }
    return -1;
  }

  // ---- The computer ----
  const Z = []; { let x = 2463534242; const rnd = () => { x ^= x << 13; x ^= x >>> 17; x ^= x << 5; return x >>> 0; }; for (let i = 0; i < N * 30; i++) Z.push([rnd() >>> 1, rnd() >>> 1]); }
  let h1 = 0, h2 = 0;
  function hash(g) {
    h1 = (g.turn ? 12345 : 0) ^ g.lifted * 777777 ^ g.freed * 1234567 ^ g.out * 7654321 ^ g.sword * 3456789; h2 = g.turn ? 54321 : 0; let z;
    for (const s of cells) { const p = g.b[s], q = g.dead[s]; if (p) { z = Z[s * 30 + p]; h1 ^= z[0]; h2 ^= z[1]; } if (q) { z = Z[s * 30 + 12 + q]; h1 ^= z[0]; h2 ^= z[1]; } }
    z = Z[Math.max(0,g.chest) * 30]; h1 ^= z[0]; h2 ^= z[1]; z = Z[g.face * 30 + 26]; h1 ^= z[0]; h2 ^= z[1]; z = Z[g.uface * 30 + 27]; h1 ^= z[0]; h2 ^= z[1];
  }
  const WORTH = [0, 320, 300, 300, -55, -170, -170, -260, -200, -230, -230, -45, -150, -330];
  // How each side weighs a position. hunt: closing in on heroes, but only within `wake` squares. guard: keeping up to
  // `keep` pieces by the treasure. lich: the Lich King stays near it. ahead: getting between the carrier and the door. pack: with fewer heroes than this left, everyone hunts.
  // sneak: how the enemies think about their Assassin. dear: worth this much more, near and far: per square closer or
  // further than `at` from the nearest hero, alone: per square away from his friends, ready and fork: one or two heroes to strike.
  const BASE = { few: [0, -420, -130, 0], hunt: 5, wake: 30, guard: 0, keep: 3, lich: 0, chase: 10, ahead: 0, pack: 0, pull: 14, kill: 1, sneak: null };
  const W = { hero: { ...BASE, pull: 30 }, foe: { ...BASE, guard: 30, lich: 15, ahead: 25, pack: 2, sneak: { dear: 500, at: 5, near: 40, far: 0, alone: 20, ready: 80, fork: 80 } } }; let w = W.foe;
  // How well the enemies play. depth: turns looked ahead. slack: how much worse than the best a move may be.
  // ass: how many turns the Assassin looks ahead, on his own (see plot). Without it he slips like the rest.
  // cover: his friends step in when leaving him alone would cost this much more.
  const LEVELS = { easy: { depth: 2, slack: 140 }, normal: { depth: 2, slack: 40, ass: 5, assMs: 1500 }, hard: { depth: 4, slack: 0, ms: 2000, ass: 5, assMs: 2000, cover: 150 } };
  /** How good the position is for the heroes. */
  function score(g) {
    if (LOCK >= 0) {
      let v = 0, wa = -1, ar = -1; for (const s of cells) { const p = g.b[s]; if (p > 3) v += WORTH[p] * w.kill; else if (p === WAR) wa = s; else if (p === ARC) ar = s; }
      if (SWORD >= 0 && w.plan) { const need = wa >= 0 && !(g.out & 1); if (w.plan === "sword" && need && !g.sword) v -= 150 + dist[SWORD][wa] * 45; if (w.plan === "archer" && need && !g.sword) v -= 100 + (g.freed ? dist[SWORD][wa] : dist[SWORD][LOCK] + 1) * 45; if (g.sword) v += 60; }
      if (g.out & 1) v += 260; else if (wa >= 0) v -= g.freed ? dDoor[wa] * 22 : (dist[LOCK][wa] + dDoor[LOCK]) * 22;
      if (g.out & 2) v += 260; else if (ar >= 0) v -= dDoor[ar] * 22; else v -= (dDoor[CELL] + 2) * 22 ;
      if (g.lifted) for (const s of cells) if (g.b[s] > 3) { let d = 30; if (wa >= 0) d = dist[s][wa]; if (ar >= 0 && dist[s][ar] < d) d = dist[s][ar]; v += d * w.hunt; const q = wa >= 0 && ar >= 0 ? Math.max(dDoor[wa], dDoor[ar]) : wa >= 0 ? dDoor[wa] : ar >= 0 ? dDoor[ar] : 0; if (dDoor[s] <= q) v -= 14; }
      return v;
    }
    let v = 0, n = 0, nearHero = 30, nearFoe = 30; const c = g.chest, bc = g.b[c], held = carrier(g);
    for (const s of cells) {
      const p = g.b[s]; if (!p) continue; v += p > 3 ? WORTH[p] * w.kill : WORTH[p];
      if (p <= 3) { heroAt[n++] = s; if (dist[s][c] < nearHero) nearHero = dist[s][c]; } else if (dist[s][c] < nearFoe) nearFoe = dist[s][c];
    }
    v += w.few[n]; if (now.quest.onLift && g.lifted <= now.quest.onLift.after) v += WORTH[LETTER[now.quest.onLift.piece]]; // it's coming, so lifting the chest isn't worse for it
    const far = dDoor[c], way = dDoor[HOME], out = held >= 0 && bc <= 3; // far: steps from the chest to the door
    if (out) v += 260 + (way - far) * 55;
    else if (held >= 0) v += 40 + (way - far) * 25 - nearHero * 8;
    else if (c !== HOME) v += 120 + (way - far) * 30 + (nearFoe - nearHero) * 14;
    else v -= nearHero * w.pull;
    let near3 = 0;
    for (const s of cells) {
      const p = g.b[s]; if (p <= 3) continue;
      if (w.sneak && kindOf(p) === ASS && s !== held) { v += lurk(g, s, n); if (!out) continue; }
      if (out) { v += dist[s][c] * w.chase; if (dDoor[s] <= far) v -= w.ahead; continue; }
      let d = n < w.pack ? 30 : w.wake; for (let i = 0; i < n; i++) if (dist[s][heroAt[i]] < d) d = dist[s][heroAt[i]];
      v += d * w.hunt;
      if (c === HOME) { if (dHome[s] <= 3) near3++; if (p === LICH && dHome[s] > 2) v += (dHome[s] - 2) * w.lich; }
      else v += dist[s][c] * w.hunt;
    }
    if (c === HOME) v -= Math.min(near3, n < w.pack ? 1 : w.keep) * w.guard;
    return v;
  }
  const cuts = [];
  /** What the Assassin's place is worth to the heroes: he likes to be just out of reach, beside a friend, with a strike ready. */
  function lurk(g, s, n) {
    const k = w.sneak; let d = 30, f = 30; for (let i = 0; i < n; i++) if (dist[s][heroAt[i]] < d) d = dist[s][heroAt[i]];
    let v = (d < k.at ? (k.at - d) * k.near : (d - k.at) * k.far) - k.dear;
    if (k.alone) { for (const t of cells) if (t !== s && g.b[t] > 3 && dist[s][t] < f) f = dist[s][t]; if (f < 30) v += (f - 1) * k.alone; }
    if (k.ready && d <= 3) { cuts.length = 0; movesFrom(g, s, cuts, true); if (cuts.length) v -= k.ready + (cuts.length > 1 ? k.fork : 0); }
    return v;
  }
  const heroAt = [0, 0, 0, 0], WIN = 100000;
  const SIZE = 1 << 17, tk = new Int32Array(SIZE), tl = new Int32Array(SIZE), tv = new Int32Array(SIZE), tm = new Int32Array(SIZE), td = new Int8Array(SIZE), tf = new Uint8Array(SIZE);
  const stack = Array.from({ length: 40 }, fresh); let nodes = 0, stopAt = 0; const hist = new Int32Array(N * 128);
  const gain = (g, m) => { const k = m >> 21 & 3, t = m >> 7 & 127, a = m >> 14 & 127; let x = 0; if (k === LIFT) return 150; const p = g.b[m & 127]; if (g.b[t] && t !== (m & 127)) x += 400 + Math.abs(WORTH[g.b[t]]); if (a !== 127 && kindOf(p) !== ASS && g.b[a]) x += 400 + Math.abs(WORTH[g.b[a]]); if (t === g.chest && p <= 3) x += 500; if (g.chest === (m & 127)) x += 60; return x; };
  function order(g, list, best) {
    const o = list.map(m => m === best ? 1e9 : gain(g, m) * 1000 + hist[(m & 127) * 128 + (m >> 7 & 127)]);
    const ix = list.map((_, i) => i).sort((a, b) => o[b] - o[a]); return ix.map(i => list[i]);
  }
  function quiet(g, a, b, ply, left) {
    nodes++; const o = over(g); if (o) return (g.turn ? -o : o) * (WIN - ply);
    const v = g.turn ? -score(g) : score(g); if (v >= b || !left || ply > 36) return v; if (v > a) a = v;
    let best = v;
    for (const m of order(g, moves(g, true), 0)) { const x = -quiet(play(copyTo(g, stack[ply]), m), -b, -a, ply + 1, left - 1); if (x > best) { best = x; if (x > a) a = x; if (a >= b) break; } }
    return best;
  }
  function search(g, depth, a, b, ply) {
    const o = over(g); if (o) return (g.turn ? -o : o) * (WIN - ply);
    if (depth <= 0) return quiet(g, a, b, ply, 4);
    if (!(++nodes & 255) && stopAt && Date.now() > stopAt) throw stopAt;
    hash(g); const i = h1 & SIZE - 1, A = h1, B = h2; let first = 0;
    if (tk[i] === A && tl[i] === B) { first = tm[i]; if (td[i] >= depth) { const x = tv[i]; if (tf[i] === 0 || tf[i] === 1 && x >= b || tf[i] === 2 && x <= a) return x; } }
    const list = order(g, moves(g), first); if (!list.length) { const z = copyTo(g, stack[ply]); z.turn ^= 1; return -search(z, depth - 1, -b, -a, ply + 1); }
    let best = -1e9, bm = 0; const a0 = a;
    for (let j = 0; j < list.length; j++) {
      const m = list[j]; let x; const z = play(copyTo(g, stack[ply]), m);
      if (!j) x = -search(z, depth - 1, -b, -a, ply + 1);
      else { x = -search(z, depth - 1 - (depth > 2 && j > 14 ? 1 : 0), -a - 1, -a, ply + 1); if (x > a) x = -search(play(copyTo(g, stack[ply]), m), depth - 1, -b, -a, ply + 1); }
      if (x > best) { best = x; bm = m; if (x > a) a = x; if (a >= b) { if (!gain(g, m)) hist[(m & 127) * 128 + (m >> 7 & 127)] += depth * depth; break; } }
    }
    tk[i] = A; tl[i] = B; tm[i] = bm; td[i] = depth; tv[i] = best; tf[i] = best >= b ? 1 : best <= a0 ? 2 : 0; return best;
  }
  /** Picks a move. depth: how far it looks, ms: at most this long, slack: how far below the best it may choose,
   *  hope: if looking one turn further makes everything this much worse, keep what looked best before (the player may not see it),
   *  eyes: weigh positions as this side does, instead of the side to move, first: which moves win a tie,
   *  avoid: how often each position has been on the board, so it doesn't go round in circles,
   *  all: a set that gets every move it could have picked, whatever the dice and however slow the phone (see might). */
  function think(g, { depth = 3, ms = 0, slack = 0, avoid = null, rnd = Math.random, skip = null, hope = 0, eyes = null, first = null, all = null } = {}) {
    let list = moves(g); if (skip) list = list.filter(m => !skip(m)); if (!list.length) return null; if (list.length === 1) { all?.add(list[0]); return { move: list[0], value: 0, depth: 0 }; }
    w = eyes ?? (g.turn ? W.foe : W.hero); hist.fill(0); tk.fill(0); nodes = 0; stopAt = 0; const until = ms ? Date.now() + ms : 0; let done = null, reached = 0;
    list = order(g, list, 0);
    try {
      for (let d = 1; d <= depth; d++) {
        stopAt = d > 3 ? until : 0; // it always looks 3 turns ahead, also on a phone that slept in between
        const got = []; let a = -1e9;
        for (const m of list) {
          const z = play(copyTo(g, stack[0]), m); let pen = 0;
          if (avoid) { hash(z); pen = (avoid.get(h1 + "," + h2) || 0) * 45; }
          const lo = a - slack - 1, x = -search(z, d - 1, -1e9, a === -1e9 ? 1e9 : -lo, 1) - pen; got.push([m, x]); if (x > a) a = x;
        }
        got.sort((p, q) => q[1] - p[1]); if (hope && d > 3 && done[0][1] - got[0][1] > hope) break; done = got; reached = d; list = got.map(x => x[0]); if (all && !slack && d >= 3) for (const x of got) if (x[1] === got[0][1]) all.add(x[0]);
        if (Math.abs(got[0][1]) > WIN - 100) break;
      }
    } catch (e) { if (e !== stopAt) throw e; }
    if (!done) done = [[list[0], 0]];
    const top = done[0][1], ok = done.filter(x => x[1] >= top - slack); if (all) for (const x of ok) all.add(x[0]);
    // With slack, better moves are still picked more often.
    let pick = ok[0]; if (slack && ok.length > 1) { const odds = ok.map(x => Math.exp((x[1] - top) / slack * 2.5)); let r = rnd() * odds.reduce((p, q) => p + q, 0); for (let i = 0; i < ok.length; i++) if ((r -= odds[i]) <= 0) { pick = ok[i]; break; } }
    else if (!slack) { let eq = done.filter(x => x[1] === top); if (first && eq.some(x => first(x[0]))) eq = eq.filter(x => first(x[0])); pick = eq[rnd() * eq.length | 0]; }
    return { move: pick[0], value: pick[1], depth: reached, nodes };
  }
  /** The enemies' move. While he's up, the Assassin has his own head: he looks `ass` turns ahead and never slips, and
   *  he moves only when that says it's his turn. Everybody else plays as well as the level says, but they don't leave him to die. */
  function plot(g, { ass, assMs, cover = 350, ...how }, avoid, rnd) {
    const his = m => kindOf(g.b[m & 127]) === ASS && g.b[m & 127] > 3, pick = think(g, { ...how, avoid, rnd });
    if (!ass || !pick || !cells.some(s => kindOf(g.b[s]) === ASS && g.b[s])) return pick;
    const best = think(g, { depth: ass, ms: assMs, hope: 350, first: his, avoid, rnd }); if (his(best.move)) return best;
    const mate = his(pick.move) ? think(g, { ...how, avoid, rnd, skip: his }) : pick; if (!mate || mate.move === best.move) return best;
    const then = think(play(clone(g), mate.move), { depth: ass - 1, ms: assMs, eyes: W.foe }); // would that leave him to die? Then they cover him instead
    return then && best.value + then.value > cover ? best : mate;
  }
  /** Could the enemies have played m here, on this level? The same thinking as plot, with every choice it leaves open. */
  function might(g, m, { ass, assMs, cover, ms, ...how }, avoid) {
    const all = new Set(), his = x => kindOf(g.b[x & 127]) === ASS && g.b[x & 127] > 3; think(g, { ...how, avoid, all }); if (all.has(m)) return true;
    if (!ass || !cells.some(s => kindOf(g.b[s]) === ASS && g.b[s])) return false;
    if ([...all].some(his)) { think(g, { ...how, avoid, all, skip: his }); if (all.has(m)) return true; }
    think(g, { depth: ass, hope: 350, avoid, all }); return all.has(m);
  }
  /** Goes over a whole raid, move by move: every move allowed, the chest out of the door on the last one, and the enemies
   *  playing as this level plays. That last part takes a while, so it looks only at the turns from `from` up to `to`. */
  function check(quest, list, level, from = 0, to = list.length) {
    const g = start(quest), avoid = new Map(); if (!LEVELS[level]) return false;
    for (let i = 0; i < list.length; i++) {
      if (over(g) || !moves(g).includes(list[i])) return false;
      if (i % 2 && i >= from && i < to && !might(g, list[i], LEVELS[level], avoid)) return false;
      play(g, list[i]); const k = key(g); avoid.set(k, (avoid.get(k) || 0) + 1);
    }
    return over(g) === 1;
  }
  /** The enemies' answer to a game given as the list of moves so far. */
  function answer(quest, list, level) {
    const g = start(quest), avoid = new Map();
    for (const m of list) { play(g, m); const k = key(g); avoid.set(k, (avoid.get(k) || 0) + 1); }
    return plot(g, LEVELS[level], avoid)?.move ?? null;
  }
  const key = g => { hash(g); return h1 + "," + h2; };
  return { DR, DC, WIDE, N, RULES, W, WORTH, WAR, ARC, WIZ, SKE, NEC, ASS, LICH, UWAR, UARC, UWIZ, USKE, UASS, DRA, MOVE, SHOOT, LIFT, WAIT, kindOf,
    load, start, clone, carrier, shielded, movesFrom, moves, play, road, over, dec, enc, think, plot, answer, might, check, LEVELS, key, score,
    get SWORD() { return SWORD; }, get LOCK() { return LOCK; }, get CELL() { return CELL; }, get HOME() { return HOME; }, get DOOR() { return DOOR; }, get cells() { return cells; }, get near() { return near; }, get dist() { return dist; }, isOpen: s => !!open[s] };
})();

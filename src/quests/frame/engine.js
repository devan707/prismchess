// The dungeon's rules and its computer player. No screen code in here: the page, its background
// worker, the server that checks a win and the tests all use this one file.
// A dungeon is one plain description (see dungeons.js): a drawing of the floor, and nothing else in here knows it.
// Squares are numbered row * WIDE + column. A drawing can be up to 11 by 11, or as tall as you like when its quest says how wide it is (see wide in dungeons.js).
export const Dungeon = (() => {
  const DR = [-1, -1, 0, 1, 1, 1, 0, -1], DC = [0, 1, 1, 1, 0, -1, -1, -1]; // up, then clockwise
  let WIDE = 11, ROWS = 11, N = 121, BITS = 7, NONE = 127, ALLWALK = 0, FAR = 30; // BITS: how many of them a square takes in a move. NONE: no square
  let HOME = 0, DOOR = 0; // the chest's own square, and the way out
  // Heroes 1 to 3. Enemies 4 to 13. 8, 9 and 10 are heroes raised by the Necromancer, 11 and 12 raised enemies.
  const WAR = 1, ARC = 2, WIZ = 3, SKE = 4, NEC = 5, ASS = 6, LICH = 7, UWAR = 8, UARC = 9, UWIZ = 10, USKE = 11, UASS = 12, DRA = 13, BOW = 14, HOUND = 15; // BOW: the Crossbowman
  const kindOf = p => p < 8 ? p : p < 11 ? p - 7 : p === USKE ? SKE : p >= DRA ? p : ASS;
  const RAISE = [0, UWAR, UARC, UWIZ, USKE, 0, UASS, 0, 0, 0, 0, 0, 0, 0, 0, 0]; // what a fallen piece comes back as
  const MOVE = 0, SHOOT = 1, LIFT = 2, WAIT = 3, BURST = 4, PASS = 5, PLANT = 6; // PLANT: a hero stands his torch in the ground where he is, or takes it up again.
  // PASS: a torch handed to the hero beside him, written down as a LIFT too. WAIT: a side with nothing to move lets its turn go by. BURST: a hero's power, written down as a LIFT that stays on its own square

  const LETTER = { W: WAR, A: ARC, Z: WIZ, s: SKE, n: NEC, a: ASS, L: LICH, G: DRA, x: BOW, h: HOUND, g: SKE };
  // What blocks everybody: stone, a tree, a rock, a wagon, a fallen tree. Water stops walking, but arrows and light go over it.
  const SOLID = " #TRKF", WATER = "~";
  // doorShut: enemies can't stand in the doorway. fly: how far the Dragon goes.
  // slip: the Assassin's strike may pass a square next to a hero he isn't striking. Devan tried true and took it back (Dec 25).
  // bolt: how far the Crossbowman shoots.
  const RULES = { doorShut: true, fly: 3, slip: false, bolt: 3 };
  let open, cells, near, dDoor, dHome, dist, now = null;
  // A quest whose goal is "everyone" has no chest: every hero has to go out of the door. It may also have things that
  // change once a hero stands on them (see things in dungeons.js).
  // THING: which thing lies here. SHUT: which thing opens this square. ARMS: the thing the Warrior needs before he can
  // attack. FREES: the things that free somebody. NEED: what has to be done before the way out opens. CREW, ALL: the heroes there at the start, and with everybody freed, one bit each.
  // Guards on rounds (see guards in dungeons.js). They have no choices: every one of them moves on every enemy turn, so the
  // whole turn is one move and a quest like this is a puzzle. Six numbers a guard in g.men: his square (-1 once he's gone),
  // where he is on his round, what he's doing, his search (0 while he sees a hero, 1 on his way to where he saw one last,
  // then one more for every turn he looks around there), which way he faces, and where he saw or heard somebody last.
  // His light is all he sees, whatever he's doing. A guard with a shield can't be taken from the front, like the Warrior in Dungeon Raid.
  const MOST = 10, ROUND = 0, NOTICED = 1, CHASE = 2, BACK = 3;
  let GUARDS = [], REACH = {}, HOPS = [];
  let ESCAPE = false, THINGS = [], THING, SHUT, ARMS = -1, FREES = 0, NEED = 0, CREW = 0, ALL = 0, REST = [];
  const has = (g, i) => (g.got >> i & 1) === 1;
  // The powers of this quest's heroes (see `powers` in dungeons.js), what each square has in view, and whether the enemies know about them.
  let power = [], view = [], blind = false;
  // air: where arrows and light can go. fly: near, with the water in it.
  let air, fly = [];
  /** Read a quest's drawing: the walls, the walking distances, the door, the chest and who stands where. */
  function load(quest) {
    WIDE = quest.wide ?? 11; ROWS = quest.wide ? quest.map.length : 11; N = WIDE * ROWS; BITS = N > 255 ? 9 : N > 127 ? 8 : 7; FAR = N > 255 ? 250 : 30; NONE = (1 << BITS) - 1; ALLWALK = NONE << 2 * BITS | WAIT << 3 * BITS;
    open = new Uint8Array(N); air = new Uint8Array(N); cells = []; near = []; HOME = DOOR = -1; const men = [], spots = {};
    quest.map.forEach((line, r) => [...line].forEach((ch, c) => {
      if (SOLID.includes(ch)) return; const s = r * WIDE + c; air[s] = 1; if (ch === WATER) return; open[s] = 1; cells.push(s);
      if (ch === "D") DOOR = s; else if (ch === "C") HOME = s; else if (LETTER[ch]) men.push([s, LETTER[ch]]); (spots[ch] ??= []).push(s);
    }));
    for (let s = 0; s < N; s++) {
      near.push(new Int16Array(8).fill(-1)); if (!open[s]) continue;
      for (let d = 0; d < 8; d++) { const r = (s / WIDE | 0) + DR[d], c = s % WIDE + DC[d]; if (r >= 0 && r < ROWS && c >= 0 && c < WIDE && open[r * WIDE + c]) near[s][d] = r * WIDE + c; }
    }
    fly = near; if (cells.length < air.reduce((a, b) => a + b, 0)) fly = near.map((_, s) => Int16Array.from(DR, (y, d) => { const r = (s / WIDE | 0) + y, c = s % WIDE + DC[d]; return air[s] && r >= 0 && r < ROWS && c >= 0 && c < WIDE && air[r * WIDE + c] ? r * WIDE + c : -1; }));
    // A room has bars all around: the only way through is straight across its door square.
    for (const { from, to, door } of quest.rooms ?? []) {
      const inside = s => (s / WIDE | 0) >= from[0] && (s / WIDE | 0) <= to[0] && s % WIDE >= from[1] && s % WIDE <= to[1], way = door[0] * WIDE + door[1];
      for (const s of cells) for (let d = 0; d < 8; d++) { const t = near[s][d]; if (t >= 0 && inside(s) !== inside(t) && (d & 1 || s !== way && t !== way)) near[s][d] = -1; }
    }
    dist = [];
    for (let s = 0; s < N; s++) {
      const D = new Uint8Array(N).fill(FAR); dist.push(D); if (!open[s]) continue;
      D[s] = 0; const q = [s];
      for (let i = 0; i < q.length; i++) for (let d = 0; d < 8; d++) { const t = near[q[i]][d]; if (t >= 0 && D[t] === FAR) { D[t] = D[q[i]] + 1; q.push(t); } }
    }
    power = []; view = []; for (const k in quest.powers) power[LETTER[k]] = quest.powers[k]; if (power.length) for (let s = 0; s < N; s++) view.push(open[s] ? sight(s) : null);
    dDoor = dist[DOOR]; dHome = dist[HOME]; now = { quest, men };
    RISE = quest.goal === "gate" ? quest.rise : null; ESCAPE = quest.goal === "everyone" || RISE !== null; THING = new Int8Array(N).fill(-1); SHUT = new Int8Array(N).fill(-1); FREES = CREW = 0;
    THINGS = (quest.things ?? []).map(t => ({ ...t, s: t.at ? t.at[0] * WIDE + t.at[1] : spots[t.on][0], cell: t.frees ? spots[t.cell][0] : -1 })); ARMS = THINGS.findIndex(t => t.arms);
    for (const [, p] of men) if (p <= 3) CREW |= 1 << p;
    ALL = CREW; NEED = 0; THINGS.forEach((t, i) => { THING[t.s] = i; if (!t.extra) NEED |= 1 << i; for (const s of spots[t.opens] ?? []) SHUT[s] = i; if (t.frees) { SHUT[t.cell] = i; FREES |= 1 << i; ALL |= 1 << LETTER[t.frees]; } });
    now.host = RISE ? men.filter(m => m[1] > 3).map(([s]) => [s, spots.g?.includes(s) ? s : -1]) : [];
    now.dry = spots.b ?? []; now.wood = spots.w ?? []; now.grass = spots[":"] ?? []; scent(quest, spots); plan(); post(quest.guards ?? []);
  }
  /** How far every square is that a light on s reaches in a straight line, any way at all. Stone stops it, pieces don't. 99: out of view. */
  function sight(s) {
    const far = new Uint8Array(N).fill(99), r = s / WIDE | 0, c = s % WIDE;
    for (const t of cells) {
      const dr = (t / WIDE | 0) - r, dc = t % WIDE - c; let clear = true;
      for (let i = 1; i < 40 && clear; i++) { // 40 looks along the line. One that only brushes the edge of a square goes past
        const y = r + dr * i / 40, x = c + dc * i / 40, a = Math.round(y), b = Math.round(x);
        if (Math.abs(y - a) <= .46 && Math.abs(x - b) <= .46 && !air[a * WIDE + b]) clear = false;
      }
      if (clear) far[t] = Math.max(Math.abs(dr), Math.abs(dc));
    }
    return far;
  }

  /** The guards and their rounds. A round is a list of squares; between two in a line he walks the ones in between. If it doesn't end next to where it starts, he walks back the way he came. */
  function post(list) {
    const at = ([r, c]) => r * WIDE + c;
    GUARDS = list.map(({ is, walk, look, beam }) => {
      const w = [at(walk[0])]; for (const q of walk.slice(1)) { const t = at(q); if (t === w.at(-1)) { w.push(t); continue; } while (w.at(-1) !== t) { const s = w.at(-1), r = Math.sign((t / WIDE | 0) - (s / WIDE | 0)), c = Math.sign(t % WIDE - s % WIDE); w.push(s + r * WIDE + c); } }
      if (w.length > 1 && w.at(-1) === w[0]) w.pop(); else if (w.length > 2 && !near[w.at(-1)].includes(w[0])) for (let i = w.length - 2; i > 0; i--) w.push(w[i]);
      return { p: LETTER[is], walk: w, look, beam };
    });
    REACH = {}; HOPS = [];
  }
  /** From where can a guard of kind p take somebody on h? */
  function strikes(p, h) {
    const out = []; for (let d = 0; d < 8; d++) { if (p === BOW ? !(d & 1) : d & 1) { let t = near[h][d]; if (p !== BOW) { if (t >= 0) out.push(t); continue; } for (let i = 1; t >= 0 && i <= RULES.bolt; t = near[t][d], i++) if (i > 1) out.push(t); } }
    return out;
  }
  /** REACH[p][h][s]: how many steps guard p on s needs to a square he can take h from. He steps straight, the Crossbowman diagonally. */
  function reach(p, h) {
    const all = REACH[p] ??= []; if (all[h]) return all[h];
    const D = new Uint8Array(N).fill(99), q = strikes(p, h); for (const s of q) D[s] = 0;
    for (let i = 0; i < q.length; i++) for (let d = p === BOW ? 1 : 0; d < 8; d += 2) { const t = near[q[i]][d]; if (t >= 0 && D[t] === 99) { D[t] = D[q[i]] + 1; q.push(t); } }
    return all[h] = D;
  }
  /** HOPS[t][s]: straight steps from s to t, for a guard going back to his round. */
  function hops(t) {
    if (HOPS[t]) return HOPS[t]; const D = new Uint8Array(N).fill(99), q = [t]; D[t] = 0;
    for (let i = 0; i < q.length; i++) for (let d = 0; d < 8; d += 2) { const u = near[q[i]][d]; if (u >= 0 && D[u] === 99) { D[u] = D[q[i]] + 1; q.push(u); } }
    return HOPS[t] = D;
  }
  /** Which way guard i looks: where he goes next, or the way his post says. */
  const facing = (g, i) => g.men[i * 6 + 4];
  function ahead4(i, k) {
    const w = GUARDS[i], n = w.walk.length; if (w.look) return w.look[k % w.look.length];
    for (let j = 0; j < n; j++) { const d = near[w.walk[(k + j) % n]].indexOf(w.walk[(k + j + 1) % n]); if (w.walk[(k + j) % n] !== w.walk[(k + j + 1) % n]) return d; }
    return 4;
  }
  /** The squares guard i sees now: a triangle in front of him, 1 square wide, then 3, then 5. After somebody he holds his lantern up, and it starts 3 wide. Walls, bars and people block it. */
  function light(g, i, out = []) {
    const at = i * 6, s = g.men[at]; if (s < 0 || g.stun[s]) return out; const q = now.quest, d = g.men[at + 4], up = g.men[at + 2] === NOTICED || g.men[at + 2] === CHASE, l = (d + 7) % 8, r = (d + 1) % 8;
    const add = (t, u) => { if (u < 0 || out.includes(u, from) || SHUT[u] >= 0 && !has(g, SHUT[u])) return; out.push(u); if (!g.b[u]) t.push(u); }, from = out.length;
    if (GUARDS[i].beam) { for (let t = near[s][d]; t >= 0; t = near[t][d]) { const n = out.length; add([], t); if (out.length === n || g.b[t]) break; } return out; }
    let row = []; add(row, near[s][d]); if (up && q.raised) for (const e of [l, r]) add(row, near[s][e]);
    for (let k = 2, far = up ? q.reach ?? q.sight ?? 3 : q.sight ?? 3; k <= far; k++) { const next = []; for (const t of row) for (const e of [d, l, r]) add(next, near[t][e]); row = next; }
    return out;
  }
  /** Which of the four straight ways points most from s to t. */
  const toward = (s, t) => { const r = (t / WIDE | 0) - (s / WIDE | 0), c = t % WIDE - s % WIDE; return Math.abs(r) >= Math.abs(c) ? r < 0 ? 0 : 4 : c > 0 ? 2 : 6; };
  /** Does the guard on t have his shield in the way of something that comes in direction d? */
  function guarded(g, t, d) {
    if (HUNT && KEEP >= 0 && t === keep(g)) { const x = (d + 4 - g.tale[WATCH] + 8) % 8; return (keeper(g) || HUNT.jailer !== undefined && !HUNT.jailer.opens) && (x <= 1 || x === 7); } // the jailer never drops it, not even stunned
    const m = manAt(g, t); if (m >= 0) { const x = (d + 4 - (g.pack[m * 2 + 1] >> 2) + 8) % 8; return x <= 1 || x === 7; }
    if (!GUARDS.length || g.stun[t] || !now.quest.shields?.includes(g.b[t] === BOW ? "x" : "s")) return false;
    for (let i = 0; i < GUARDS.length; i++) if (g.men[i * 6] === t) { const x = (d + 4 - g.men[i * 6 + 4] + 8) % 8; return x <= 1 || x === 7; }
    return false;
  }
  /** A noise on s: the nearest guard on his round hears it and comes. */
  function noise(g, s) {
    let best = -1, far = now.quest.hears ?? 30; GUARDS.forEach((_, i) => { const q = g.men[i * 6]; if (q >= 0 && !GUARDS[i].beam && g.men[i * 6 + 2] !== CHASE && g.men[i * 6 + 2] !== NOTICED && dist[s][q] <= far && (best < 0 || dist[s][q] < dist[s][g.men[best * 6]])) best = i; });
    if (best >= 0) { g.men[best * 6 + 2] = NOTICED; g.men[best * 6 + 3] = 1; g.men[best * 6 + 5] = s; g.men[best * 6 + 4] = toward(g.men[best * 6], s); }
  }
  const seen1 = [];
  /** The nearest hero in guard i's light, or -1. */
  function spots(g, i) { const s = g.men[i * 6]; let h = -1; seen1.length = 0; for (const t of light(g, i, seen1)) if (g.b[t] && g.b[t] <= 3 && (h < 0 || dist[t][s] < dist[h][s])) h = t; return h; }
  /** After a hero's move: who fell, who saw a hero in his light, and who lost him. */
  function watch(g) {
    GUARDS.forEach((_, i) => { const s = g.men[i * 6]; if (s >= 0 && g.b[s] <= 3) { g.men[i * 6] = -1; g.men[i * 6 + 3] = 0; } });
    GUARDS.forEach((_, i) => {
      const at = i * 6, s = g.men[at]; if (s < 0) return; const h = spots(g, i);
      if (h >= 0) { if (g.men[at + 2] !== CHASE) g.men[at + 2] = NOTICED; g.men[at + 3] = 0; g.men[at + 5] = h; if (!GUARDS[i].beam) g.men[at + 4] = toward(s, h); }
      else if (g.men[at + 2] === CHASE && !g.men[at + 3]) { g.men[at + 3] = 1; if (now.quest.trails && !(g.b[g.men[at + 5]])) for (const c of cells) if (g.b[c] && g.b[c] <= 3 && dist[c][g.men[at + 5]] <= 2) g.men[at + 5] = c; }
    });
  }
  /** The squares guard i would like to step onto next, whoever stands there. None while he shouts, aims or looks for you: that's soon over. */
  function wishes(g, i) {
    const at = i * 6, w = GUARDS[i], s = g.men[at], mode = g.men[at + 2]; if (mode === NOTICED || mode === CHASE && (w.beam || g.men[at + 3])) return [];
    if (mode === ROUND) { const t = w.walk[(g.men[at + 1] + 1) % w.walk.length]; return t === s ? [] : [t]; }
    const R = mode === BACK ? hops(w.walk[g.men[at + 1]]) : reach(w.p, g.men[at + 5]);
    return [0, 2, 4, 6].map(d => near[s][d]).filter(t => t >= 0 && t !== DOOR && !closed(g, false, t) && R[t] < R[s]);
  }
  /** Two guards face to face, each waiting for the other to make room: they would stand there for good. This is the one in the way of guard i, or -1.
   *  Only when neither of them has another way to go, so nothing else about their rounds changes. */
  function jam(g, i) {
    const s = g.men[i * 6], full = (list) => list.length > 0 && list.every(t => g.b[t]); const mine = wishes(g, i); if (!full(mine)) return -1;
    return GUARDS.findIndex((_, j) => { const t = g.men[j * 6]; if (j === i || !mine.includes(t) || g.stun[t]) return false; const his = wishes(g, j); return his.includes(s) && full(his); });
  }
  /** The guards' whole turn, played on g. Says what each of them did, for the screen: [guard, from, to, 0 step 1 took 2 shot]. */
  function rounds(g, told = null) {
    let passed = 0; // who has gone already, because somebody passed him
    /** Guard i has just stepped onto a square on his way back, or on his round. */
    const arrived = i => {
      const at = i * 6, w = GUARDS[i]; if (g.men[at + 2] === ROUND) g.men[at + 1] = (g.men[at + 1] + 1) % w.walk.length; else if (g.men[at + 2] !== BACK) return;
      const home = g.men[at] === w.walk[g.men[at + 1]]; if (home) g.men[at + 2] = ROUND; if (home || w.beam) g.men[at + 4] = ahead4(i, g.men[at + 1]);
    };
    /** Guard i and the one who blocks him pass each other. */
    const pass = i => {
      const j = jam(g, i); if (j < 0) return false; const a = g.men[i * 6], b = g.men[j * 6]; passed |= 1 << j;
      for (const [k, from, to] of [[i, a, b], [j, b, a]]) { told?.push([k, from, to, 0]); g.men[k * 6] = to; g.b[to] = GUARDS[k].p; g.men[k * 6 + 4] = near[from].indexOf(to); }
      arrived(i); arrived(j); return true;
    };
    for (let i = 0; i < GUARDS.length; i++) {
      if (passed >> i & 1) continue; const at = i * 6, w = GUARDS[i]; let s = g.men[at]; if (s < 0) { relieve(g, i, told); continue; } const mode = g.men[at + 2];
      const go = (t, to) => { told?.push([i, s, t, 0]); const d = near[s].indexOf(t); g.men[at + 4] = d & 1 ? toward(s, to) : d; g.b[s] = 0; g.b[t] = w.p; g.men[at] = s = t; };
      /** One step closer to a square, or false. */
      const step = to => { const slant = w.p === BOW && !w.beam, R = slant ? dist[to] : hops(to); let best = -1; for (let d = slant ? 1 : 0; d < 8; d += 2) { const t = near[s][d]; if (t >= 0 && !g.b[t] && t !== DOOR && !closed(g, false, t) && R[t] < R[s] && (best < 0 || R[t] < R[best])) best = t; } if (best >= 0) go(best, to); return best >= 0; };
      if (w.beam && (mode === NOTICED || mode === CHASE)) { // he aims for a turn, then shoots whoever is still in his line. He never leaves his post
        const h = spots(g, i); if (h < 0 || g.men[at + 3]) { g.men[at + 2] = s === w.walk[g.men[at + 1]] ? ROUND : BACK; g.men[at + 3] = 0; } else if (mode === NOTICED) g.men[at + 2] = CHASE; else { told?.push([i, s, h, 2]); fall(g, h); }
        continue;
      }
      if (mode === NOTICED && !w.beam) { g.men[at + 2] = CHASE; if (now.quest.shout && !g.men[at + 3]) noise(g, g.men[at + 5]); continue; } // he shouts, that's his turn
      if (mode === CHASE && !w.beam && !g.men[at + 3]) { // he sees a hero
        const h = g.men[at + 5], R = reach(w.p, h), can = () => R[s] === 0 && g.b[h] && g.b[h] <= 3 && (w.p !== BOW || clear(g, s, h));
        const strike = () => { told?.push([i, s, h, w.p === BOW ? 2 : 1]); fall(g, h); if (w.p !== BOW) { g.b[s] = 0; g.b[h] = w.p; g.men[at] = s = h; } };
        if (can()) { strike(); continue; }
        let took = false; for (let k = w.p === BOW ? 1 : now.quest.pace ?? 1; k > 0 && !took; k--) {
          let best = -1; for (let d = w.p === BOW ? 1 : 0; d < 8; d += 2) { const t = near[s][d]; if (t < 0 || g.b[t] || t === DOOR || closed(g, false, t)) continue; if (R[t] < R[s] && (best < 0 || R[t] < R[best])) best = t; }
          if (best < 0) break; go(best, h); if (w.p !== BOW && can()) { strike(); took = true; }
        }
        if (took) continue;
        g.men[at + 4] = toward(s, h); continue;
      }
      if (mode === CHASE && !w.beam) { // he lost him: he walks to where he saw him last, and looks around there
        const to = g.men[at + 5]; if (s === to || !step(to)) { if (++g.men[at + 3] > (now.quest.quits || 99)) { g.men[at + 2] = BACK; g.men[at + 3] = 0; } else g.men[at + 4] = (g.men[at + 4] + 2) % 8; }
        const h = g.men[at + 2] === CHASE ? spots(g, i) : -1; if (h >= 0) { g.men[at + 3] = 0; g.men[at + 5] = h; g.men[at + 4] = toward(s, h); }
        continue;
      }
      if (mode === BACK) {
        const goal = w.walk[g.men[at + 1]]; if (s !== goal && !step(goal) && pass(i)) continue;
        if (s === goal) g.men[at + 2] = ROUND; if (s === goal || w.beam) g.men[at + 4] = ahead4(i, g.men[at + 1]); continue;
      }
      const goal = w.walk[(g.men[at + 1] + 1) % w.walk.length];
      if (goal === s) g.men[at + 1] = (g.men[at + 1] + 1) % w.walk.length; else if (!g.b[goal] && !closed(g, false, goal)) { go(goal, goal); g.men[at + 1] = (g.men[at + 1] + 1) % w.walk.length; } else if (pass(i)) continue;
      g.men[at + 4] = ahead4(i, g.men[at + 1]);
    }
    return told;
  }
  /** A fallen guard is relieved: after a few turns a new one comes in by the gate and takes over his round. */
  function relieve(g, i, told) {
    const wait = now.quest.relief, at = i * 6, s = near[DOOR][4]; if (!wait || g.men[at + 3] < wait && ++g.men[at + 3] < wait || g.b[s]) return;
    told?.push([i, DOOR, s, 3]); g.b[s] = GUARDS[i].p; g.men[at] = s; g.men[at + 1] = 0; g.men[at + 2] = BACK; g.men[at + 3] = 0;
  }
  /** Nobody between the Crossbowman and who he aims at? */
  function clear(g, s, h) { for (let d = 0; d < 8; d += 2) for (let t = near[s][d], i = 1; t >= 0 && i <= RULES.bolt; t = near[t][d], i++) { if (t === h) return true; if (g.b[t]) break; } return false; }

  // ---- The hunt (see hunt in dungeons.js) ----
  // Hounds have no choices either. Each one comes a square closer to the nearest hero, crouches once it's near enough, and
  // jumps at him the turn after. Firelight keeps them off: a hero with a burning torch lights his own square and the 8 around it,
  // no hound goes in there or takes anybody who stands in it, and one that's caught in it backs away.
  // Two numbers a hound in g.pack: its square, and 1 while it crouches. g.tale counts the rest: the act (1 while the first
  // torch burns, then 2), the hounds on the board, how many you took, your turns, the turn of the Wizard's light, who held the
  // torch when it went out, how many turns each hero's torch still burns, which torches lie beside the road, one bit each,
  // and which way the guard looks who has the Warrior's shield (`held` on the thing). He stays on his square unless the quest has a `jailer`, turns to whoever is nearest,
  // and strikes who stands on one of the three squares in front of him. The shield covers those three. Torchlight doesn't stop him.
  // On the map t is the torch you start beside and u one further up the road, that burns too. NEXT is the first u.
  // The Wizard comes down the same road from the river, one square a turn from turn `walk` on (WALK is his square, 0 while he isn't there). He's no piece yet: nobody sees more than a
  // shape in the dark, and nobody can take him. Once every hero is within `save` squares of him, the wind blows out every torch (WIND: 1 + the torches that lay beside the road).
  // That, or the last torch burning out, makes it dark: more of the pack was there all along, and on the next turn they jump. His light saves whoever they jump at within `save` squares of him,
  // and nobody else. So how far up the road you got decides it. A torch that was blown out can still be picked up (its number is negative) and burns again in his light.
  const PACK = 16, ACT = 0, N_ = 1, TOOK = 2, TURN = 3, LIGHT = 4, FELL = 5, LAMP = 5, LEFT = 9, WATCH = 10, WIND = 11, WALK = 12, KEPT = 13, DOWN = 14; // LAMP + hero 1 to 3. KEPT: 1 + the square of the guard with the shield. DOWN: the turn after he fell
  let HUNT = null, PARTS = null, ROADS = [], RISE = null, RUINS, LAST = 0, SHIELD = -1, TORCHES = [], EARLY = 0, NEXT = -1, KEEP = -1, BANK = 0;
  function scent(quest, spots) {
    HUNT = quest.hunt ?? null; PARTS = HUNT?.parts ?? null; RUINS = new Uint8Array(N); LAST = 0; KEEP = -1; SHIELD = THINGS.findIndex(t => t.gives === "shield"); TORCHES = HUNT ? [...spots.t ?? [], ...spots.u ?? []] : []; EARLY = spots.t?.length ?? 0; NEXT = HUNT && spots.u ? [...spots.u].sort((a, b) => dist[DOOR][b] - dist[DOOR][a])[0] : -1; if (!HUNT) return;
    ROADS = TORCHES.map((_, i) => i).sort((a, b) => TORCHES[b] - TORCHES[a]);
    for (const s of spots["="] ?? []) RUINS[s] = 1; BANK = near[Math.max(...spots["="] ?? [0])][4]; LAST = LETTER[HUNT.last] ?? 0; ALL |= 1 << LETTER[HUNT.joins]; if (HUNT.bolt) now.men.push([DOOR, BOW]); KEEP = THINGS[SHIELD]?.held ? THINGS[SHIELD].s : -1; if (KEEP >= 0) now.men.push([KEEP, LETTER[THINGS[SHIELD].held]]);
  }
  /** Is the guard with the shield still standing, and not stunned? */
  const keep = g => HUNT && KEEP >= 0 && g.b[g.tale[KEPT] - 1] === SKE ? g.tale[KEPT] - 1 : -1; // where he stands, or -1 once he's gone
  const keeper = g => { const k = keep(g); return k >= 0 && !g.stun[k]; };
  /** The three squares he strikes next turn. */
  const spear = g => keeper(g) ? [7, 0, 1].map(i => near[keep(g)][(g.tale[WATCH] + i) % 8]).filter(t => t >= 0) : [];
  /** Has the Warrior got his shield? Only a quest where he has to find it says no. */
  const bears = g => SHIELD < 0 || has(g, SHIELD);
  /** Whoever goes last can't leave while somebody else is still here. */
  const waits = (g, p, t) => p === LAST && t === DOOR && cells.some(s => g.b[s] && g.b[s] <= 3 && g.b[s] !== p);
  /** Where a torch burns that a hero stood in the ground, or -1. It keeps burning down, and keeps no hound away: only one in somebody's hand does. */
  const stood = g => PARTS !== null && g.tale[STOOD] > 0 ? g.tale[STOOD] - 1 : -1;
  /** For how many more turns the torch of hero p burns, 0 without one. */
  const lamp = (g, p) => HUNT && p > 0 && p <= 3 ? Math.max(0, g.tale[LAMP + p]) : 0;
  /** Does hero p hold a torch that the wind blew out? */
  const doused = (g, p) => HUNT !== null && p > 0 && p <= 3 && g.tale[LAMP + p] < 0;
  /** The torch that still lies on s, or -1. */
  const torch = (g, s) => { const i = HUNT ? TORCHES.indexOf(s) : -1; return i >= 0 && g.tale[LEFT] >> i & 1 ? i : -1; };
  const gap = (a, b) => Math.max(Math.abs((a / WIDE | 0) - (b / WIDE | 0)), Math.abs(a % WIDE - b % WIDE));
  const heroes = g => { const out = []; for (const s of cells) if (g.b[s] && g.b[s] <= 3) out.push(s); return out; };
  /** Is s in the light of a torch or a fire? */
  const torchlit = (g, s) => g.b[s] > 0 && g.b[s] <= 3 && g.tale[LAMP + g.b[s]] > 0, flares = (g, s) => { const f = g.fire[s], p = g.b[s]; return f > 0 && f < BRUSH || p > 0 && p <= 3 && g.tale[LAMP + p] > 0; }, lit = (g, s) => { if (g.fire[s] > GLOW || flares(g, s)) return true; const n = near[s]; for (let d = 0; d < 8; d++) if (n[d] >= 0 && flares(g, n[d])) return true; return false; };
  /** Where a hound can stand: not on the far bank, and on the bridge only once it's whole. */
  const ground = (g, t) => t >= 0 && t !== DOOR && !(RUINS[t] && g.tale[ACT] < 2) && !thicket(g, t);
  // Dry brush (b on the map) blocks everybody until somebody with a torch beside it lights it. Dry grass (:) is easy to walk through, and burns too. g.fire is 0 for bare
  // ground and ash, BRUSH, GRASS, or how many more enemy turns the square burns. Every enemy turn the fire goes one square further, to all brush and grass around it. 
  // A footbridge (w) is WOOD: easy to walk on, and it burns like grass, but then it's GONE and nobody gets over anymore. With `ember` in the quest, a burnt square GLOWs for that many turns:
  // anybody can walk there, no hound comes beside it, and an arrow catches fire on it.
  // The square that was just lit waits a turn, so the player always sees what catches fire next. Nobody walks through flames, no hound comes beside them, and whoever stands in grass that catches fire is lost.
  const BRUSH = 200, GRASS = 201, WOOD = 202, GONE = 203, GLOW = 240, glows = (g, s) => g.fire[s] > GLOW, flame = () => HUNT.flame ?? 2, burning = (g, s) => g.fire[s] > 0 && g.fire[s] < BRUSH;
  /** Weeds, on a road that has them (`weeds`): grass that nobody carries a torch into, and that takes a step at a time. */
  const weedy = (g, s) => !!HUNT?.weeds && s >= 0 && g.fire[s] === GRASS;
  /** Is s closed by brush or by flames? */
  const thicket = (g, s) => g.fire[s] > 0 && g.fire[s] !== GRASS && g.fire[s] !== WOOD && !glows(g, s);
  /** The squares that catch fire on the enemies' next turn. */
  const catches = g => HUNT === null || !HUNT.flame ? [] : cells.filter(s => g.fire[s] >= BRUSH && g.fire[s] < GONE && near[s].some(t => t >= 0 && burning(g, t) && g.fire[t] <= flame()));
  /** The fire's turn. Says ["spread", squares that catch fire, squares that are burnt out], and ["burn", s, s, "took"] when a hero was standing there: then it's over. */
  function spread(g, told) {
    if (HUNT.ember) { const cold = cells.filter(s => glows(g, s) && --g.fire[s] === GLOW); for (const s of cold) g.fire[s] = 0; if (cold.length) told?.push(["cool", cold]); }
    const on = cells.filter(s => burning(g, s)); if (!on.length) return false; const next = catches(g), wood = on.filter(s => now.wood.includes(s));
    for (const s of on) if (!--g.fire[s]) g.fire[s] = wood.includes(s) ? GONE : HUNT.ember ? GLOW + HUNT.ember : 0; for (const s of next) g.fire[s] = flame(); told?.push(["spread", next, on.filter(s => !burning(g, s))]);
    const at = next.find(s => g.b[s] && g.b[s] <= 3); if (at !== undefined) { told?.push(["burn", at, at, "took"]); g.b[at] = 0; return true; }
    for (const s of next) if (g.b[s] > 3) { let n = 0; for (let i = 0; i < g.tale[N_]; i++) if (g.pack[i * 2] !== s) { g.pack.copyWithin(n * 2, i * 2, i * 2 + 2); n++; } g.tale[N_] = n; g.b[s] = g.stun[s] = 0; told?.push(["gone", s]); }
    return false;
  }
  /** Does the Warrior's shield stop something that comes at him on h from square s? It covers what's in front of him and both front corners. */
  function fends(g, h, s) {
    if (g.b[h] !== WAR || !bears(g) || lamp(g, WAR)) return false;
    let a = Math.abs(Math.atan2(s % WIDE - h % WIDE, (h / WIDE | 0) - (s / WIDE | 0)) - Math.atan2(DC[g.face], -DR[g.face])); if (a > Math.PI) a = 2 * Math.PI - a; return a <= Math.PI / 4 + .01;
  }
  /** The heroes a hound on s could jump at, nearest first: beside it, or with one free square on the way. */
  function prey(g, s, here = heroes(g)) {
    return here.filter(h => gap(s, h) <= HUNT.reach && !lit(g, h) && (gap(s, h) <= 1 || near[s].some(t => ground(g, t) && !g.b[t] && !lit(g, t) && gap(t, h) <= 1))).sort((a, b) => gap(s, a) - gap(s, b) || g.b[a] - g.b[b]);
  }
  /** The squares the Crossbowman on the far bank shoots down, up to the first one in his way. */
  function bolt(g) {
    const out = []; if (!HUNT?.bolt || g.tale[ACT] < 2 || g.b[DOOR] !== BOW || g.stun[DOOR]) return out;
    for (let t = near[DOOR][4]; t >= 0 && out.length < HUNT.bolt; t = near[t][4]) { out.push(t); if (g.b[t]) break; }
    return out;
  }
  /** The squares of the heroes who are taken if everybody stays where he is. */
  const threats = g => PARTS ? looming(g) : RISE ? new Set(heroes(g).filter(h => strikers(g, h) > 0)) : dark(g) ? new Set(Array.from({ length: g.tale[N_] }, (_, i) => i * 2).filter(i => g.pack[i + 1] && !g.stun[g.pack[i]] && g.b[g.pack[i]] === HOUND).flatMap(i => prey(g, g.pack[i]).filter(h => !fends(g, h, g.pack[i])))) : new Set(hunt(clone(g), [], true).filter(x => x[3] === "took").map(x => x[2]));
  /** The squares where the hound on s, once it crouches, would take a hero who ends his turn there. */
  const leaps = (g, s) => cells.filter(t => t !== s && !lit(g, t) && !(g.b[t] > 3) && ground(g, t) && (gap(s, t) <= 1 || gap(s, t) <= HUNT.reach && near[s].some(u => ground(g, u) && !g.b[u] && !lit(g, u) && gap(u, t) <= 1)));
  /** Takes the hounds that fell out of the list. */
  function thin(g) {
    let n = 0; for (let i = 0; i < g.tale[N_]; i++) { if (g.b[g.pack[i * 2]] === (g.pack[i * 2 + 1] & MAN ? SKE : HOUND)) { g.pack.copyWithin(n * 2, i * 2, i * 2 + 2); n++; } else g.tale[TOOK]++; }
    g.tale[N_] = n;
  }
  /** How many turns a torch burns: longer once his light has lit it. */
  const burns = (g, l) => PARTS ? HUNT.fuels[ROADS.indexOf(l)] : g.tale[ACT] > 1 ? HUNT.after ?? HUNT.fuel : HUNT.fuel;
  /** Can the Wizard's light reach s from where he walks? Not before they have the torch that's close by. */
  const nigh = (g, s) => g.tale[WALK] > 0 && torch(g, NEXT) < 0 && gap(g.tale[WALK], s) <= HUNT.save;
  /** Where to run before the Wizard's light: the torch close by while it lies there, then the next one up the road. */
  const onward = g => HUNT && g.tale[ACT] < 2 ? TORCHES.slice(EARLY).filter(s => torch(g, s) >= 0 || Dungeon.blown(g, s)).sort((a, b) => dist[DOOR][b] - dist[DOOR][a])[0] ?? -1 : -1;
  /** The Wizard hasn't come, the first torch is gone and nobody has light. */
  const dark = g => HUNT !== null && g.tale[ACT] < 2 && !(g.tale[LEFT] & (1 << EARLY) - 1) && !(lamp(g, 1) || lamp(g, 2) || lamp(g, 3) || stood(g) >= 0);
  /** The Wizard's next step down the road: he comes in by the river and goes for the nearest hero his light can't reach yet, around whoever is in his way and never into torchlight. */
  function stroll(g, told) {
    const T = g.tale, q = HUNT, was = T[WALK]; if (!q.walk || NEXT < 0 || T[ACT] > 1 || T[TURN] < q.walk) return;
    const free = t => ground(g, t) && !RUINS[t] && !g.b[t] && THING[t] < 0 && !TORCHES.includes(t) && !lit(g, t);
    if (!was) { T[WALK] = BANK; told?.push(["walk", -1, BANK]); return; }
    const all = heroes(g).filter(h => !nigh(g, h)), far = s => Math.min(...all.map(h => dist[h][s])), t = near[was].filter(free).sort((a, b) => far(a) - far(b) || gap(a, was) - gap(b, was))[0];
    if (t !== undefined && all.length && far(t) < far(was) && dist[NEXT][t] >= (torch(g, NEXT) < 0 ? q.halt ?? 0 : q.wait)) { T[WALK] = t; told?.push(["walk", was, t]); }
  }
  /** The jailer comes down the road: one square nearer to whoever he reaches first, unless he's beside somebody already. */
  function stalk(g, told) {
    const K = keep(g), all = heroes(g); if (all.some(h => gap(h, K) <= 1)) return;
    const can = t => ground(g, t) && !RUINS[t], steps = new Uint8Array(N).fill(99), Q = [...all]; for (const s of Q) steps[s] = 0; for (let i = 0; i < Q.length; i++) for (const t of near[Q[i]]) if (can(t) && steps[t] === 99) { steps[t] = steps[Q[i]] + 1; Q.push(t); }
    const t = near[K].filter(t => can(t) && (!g.b[t] || g.b[t] === HOUND) && torch(g, t) < 0 && steps[t] < steps[K]).sort((a, b) => steps[a] - steps[b] || g.b[a] - g.b[b] || Math.abs(a % WIDE - K % WIDE) - Math.abs(b % WIDE - K % WIDE) || a - b)[0];
    if (t === undefined) return; const hound = g.b[t] === HOUND; // a hound in his way lets him by
    g.b[t] = g.b[K]; g.b[K] = hound ? HOUND : 0; g.stun[K] = g.stun[t]; g.stun[t] = 0; g.tale[KEPT] = t + 1; if (hound) for (let i = 0; i < g.tale[N_]; i++) if (g.pack[i * 2] === t) { g.pack[i * 2] = K; break; } told?.push(["march", K, t, hound ? 1 : 0]);
  }
  /** A hound jumps at the hero on h, and then the light comes: the Wizard stands where he had walked to, the nearest hounds are stunned and the rest run off, and his light sets the other torches on fire. */
  function dawn(g, h, told) {
    const T = g.tale, q = HUNT; T[ACT] = 2; T[FELL] = g.b[h]; T[LIGHT] = T[TURN]; if (T[WIND]) T[LEFT] = T[WIND] - 1; for (let p = 1; p <= 3; p++) if (T[LAMP + p] < 0) T[LAMP + p] = burns(g);
    const from = PARTS ? BANK : T[WALK] || h, wiz = cells.filter(s => !g.b[s] && !RUINS[s] && s !== DOOR && THING[s] < 0 && torch(g, s) < 0).sort((a, b) => dist[from][a] - dist[from][b] || b - a)[0]; T[WALK] = 0;
    g.b[wiz] = LETTER[q.joins]; g.rest[g.b[wiz]] = q.ready ?? 0; const pack = Array.from({ length: T[N_] }, (_, i) => g.pack[i * 2]).sort((a, b) => gap(a, h) - gap(b, h)), stay = pack.slice(0, q.stay), gone = pack.slice(q.stay);
    for (const s of gone) g.b[s] = g.stun[s] = 0; stay.forEach((s, i) => { g.pack.set([s, 0], i * 2); g.stun[s] = q.daze; }); T[N_] = stay.length; told?.push(["light", h, wiz, stay, gone]);
  }
  /** The enemies' whole turn, played on g. `blind` leaves the Wizard out of it: what a player sees coming. Says what happened, in order, for the screen: out [hero whose torch burned out], wind [] when it blows out every torch, eyes [square] of a hound that was there in the dark all along, bolt and leap [from, to, "took", "blocked" or "saved"], spread and burn of a fire (see spread),
   *  strike [from, to, "took"], turn [square, which way], march [from, to, 1 if a hound changes places with him] and whistle [square] of the jailer, flee [squares] of the hounds once he's gone, creep [from, to, 1 if it backs away from the light], crouch [square], walk [from or -1, to] of the Wizard in the dark, light [who was saved, the Wizard, who stays, who runs off], gone [square], come [square]. */
  function hunt(g, told = null, blind = false) {
    if (PARTS) return stages(g, told, blind);
    const T = g.tale, q = HUNT, act = T[ACT], calm = new Set(cells.filter(s => g.stun[s])), before = dark(g); for (const s of calm) g.stun[s]--; // whoever is stunned misses this turn
    for (let p = 1; p <= 3; p++) if (T[LAMP + p] > 0 && !--T[LAMP + p]) { const s = cells.find(s => g.b[s] === p); if (s !== undefined) told?.push(["out", p]); }
    if (HUNT.flame && spread(g, told)) return told;
    stroll(g, told);
    if (act < 2 && !T[WIND] && T[WALK] && !before && !dark(g) && heroes(g).every(s => nigh(g, s))) { T[WIND] = 1 + T[LEFT]; T[LEFT] = 0; for (let p = 1; p <= 3; p++) if (T[LAMP + p]) { T[LAMP + p] = -T[LAMP + p]; told?.push(["out", p]); } told?.push(["wind"]); }
    const fell = !before && dark(g); // the turn it goes dark nobody jumps yet: they close in
    if (!calm.has(DOOR)) { const t = bolt(g).at(-1) ?? -1; if (t >= 0 && g.b[t] && g.b[t] <= 3) { const hit = !fends(g, t, DOOR); told?.push(["bolt", DOOR, t, hit ? "took" : "blocked"]); if (hit) { g.b[t] = 0; return told; } } }
    const J = act > 1 && KEEP >= 0 ? q.jailer : undefined; let call = false;
    if (J && keep(g) < 0 && !T[DOWN]) { T[DOWN] = T[TURN]; const gone = Array.from({ length: T[N_] }, (_, i) => g.pack[i * 2]); for (const s of gone) { g.b[s] = g.stun[s] = 0; } T[N_] = 0; if (gone.length) told?.push(["flee", gone]); } // nobody calls them anymore
    if (keeper(g) && !calm.has(keep(g))) {
      const hit = spear(g).find(t => g.b[t] && g.b[t] <= 3); if (hit !== undefined) { told?.push(["strike", keep(g), hit, "took"]); g.b[hit] = 0; return told; }
      if (J && T[TURN] - T[LIGHT] > J.wake) { if ((T[TURN] - T[LIGHT] - J.wake) % J.pace === 0 || J.pace === 1) stalk(g, told); call = (T[TURN] - T[LIGHT] - J.wake) % J.whistle === 1 && T[N_] < J.pack; }
      const K = keep(g), all = heroes(g), d = Math.min(...all.map(h => gap(h, K))), close = all.filter(h => gap(h, K) === d), to = close.some(h => toward(K, h) === T[WATCH]) ? T[WATCH] : toward(K, close[0]); if (d <= 5 && to !== T[WATCH]) { T[WATCH] = to; told?.push(["turn", K, to]); }
    }
    const here = heroes(g), off = s => Math.min(...here.map(h => gap(h, s))), light = new Uint8Array(N); for (const s of cells) if (lit(g, s)) light[s] = 1;
    let n = 0; for (let i = 0; i < T[N_]; i++) { const s = g.pack[i * 2]; if (off(s) > q.far) { g.b[s] = g.stun[s] = 0; told?.push(["gone", s]); } else { g.pack.copyWithin(n * 2, i * 2, i * 2 + 2); n++; } } T[N_] = n; // left behind
    const steps = new Uint8Array(N).fill(99), Q = [...here]; for (const s of Q) steps[s] = 0; for (let i = 0; i < Q.length; i++) if (steps[Q[i]] <= 10) for (const t of near[Q[i]]) if (ground(g, t) && steps[t] === 99) { steps[t] = steps[Q[i]] + 1; Q.push(t); }
    const turn = Array.from({ length: n }, (_, i) => i).sort((a, b) => off(g.pack[a * 2]) - off(g.pack[b * 2]) || a - b);
    for (const i of turn) {
      const at = i * 2, s = g.pack[at], low = g.pack[at + 1]; if (calm.has(s)) continue; const ok = t => ground(g, t) && !g.b[t] && !light[t] && !(t === T[WALK] && T[WALK]);
      const go = (t, back) => { told?.push(["creep", s, t, back]); g.b[s] = 0; g.b[t] = HOUND; g.pack[at] = t; };
      if (light[s]) { g.pack[at + 1] = 0; const t = [...near[s]].filter(ok).sort((a, b) => off(a) - off(b))[0]; if (t !== undefined) go(t, 1); continue; }
      const near1 = prey(g, s);
      if (low) {
        const hit = near1.find(h => !fends(g, h, s)); if (hit !== undefined && fell) continue; if (hit !== undefined && !blind && act < 2 && before && nigh(g, hit)) { told?.push(["leap", s, hit, "saved"]); dawn(g, hit, told); return told; }
        if (hit !== undefined) { told?.push(["leap", s, hit, "took"]); g.b[hit] = 0; return told; }
        if (near1.length) { told?.push(["leap", s, near1[0], "blocked"]); g.stun[s] = 2; g.pack[at + 1] = 0; continue; }
      }
      if (!near1.length) { const t = [...near[s]].filter(ok).sort((a, b) => steps[a] - steps[b] || off(a) - off(b))[0]; if (t !== undefined && steps[t] < steps[s] && off(s) > 1) go(t, 0); }
      const to = g.pack[at]; g.pack[at + 1] = near1.length || off(to) <= q.reach ? 1 : 0; if (g.pack[at + 1] && !low) told?.push(["crouch", to]);
    }
    if (fell) for (let i = 0; i < q.ring && T[N_] < PACK; i++) { // eyes open in the dark, all around them
      const h = here[i % here.length], room = cells.filter(s => ground(g, s) && !RUINS[s] && !g.b[s] && s !== T[WALK] && gap(s, h) === 2 && prey(g, s).includes(h)), lone = s => Math.min(9, ...cells.filter(t => g.b[t] === HOUND).map(t => gap(t, s)));
      const s = room.sort((a, b) => lone(b) - lone(a) || a - b)[0]; if (s === undefined) continue; g.b[s] = HOUND; g.stun[s] = 0; g.pack.set([s, 1], T[N_]++ * 2); told?.push(["eyes", s]);
    }
    const night = dark(g), since = fell ? -1 : night ? 0 : act < 2 ? T[TURN] - q.start : T[DOWN] ? T[TURN] - T[DOWN] - J.calm : J ? -1 : T[TURN] - T[LIGHT] - q.daze - 1; if (call) told?.push(["whistle", keep(g)]); // while the jailer lives, only his whistle brings more
    if ((call || since >= 0 && since % (act < 2 ? q.every : q.then) === 0) && T[N_] < (night ? PACK : act < 2 ? q.cap : call ? J.pack : q.most)) for (let more = night ? 2 : 1; more-- > 0 && T[N_] < PACK;) { // the next one comes out of the dark, at the side of the road or behind you
      const alone = here.filter(h => !light[h] && here.every(o => o === h || gap(o, h) > 3)).sort((a, b) => dist[DOOR][a] - dist[DOOR][b])[0]; // whoever runs ahead by himself in the dark meets them in front of him
      const all = cells.filter(s => { const d = off(s), c = s % WIDE; return ground(g, s) && !RUINS[s] && !g.b[s] && !light[s] && d >= 4 && d <= 6 && (c === 0 || c === WIDE - 1 || d === 6 || (s / WIDE | 0) === ROWS - 1); });
      const near1 = alone === undefined ? [] : cells.filter(s => ground(g, s) && !RUINS[s] && !g.b[s] && !light[s] && off(s) >= 3 && gap(s, alone) <= 5 && dist[DOOR][s] < dist[DOOR][alone]), rear = Math.max(...here.map(h => dist[DOOR][h])), back = act < 2 && !night ? all.filter(s => dist[DOOR][s] > rear) : [], ways = near1.length ? near1 : back.length ? back : all; // while the first torch burns the pack comes from behind
      if (ways.length) { const s = ways[(T[TURN] + more * 3) * 7 % ways.length]; g.b[s] = HOUND; g.stun[s] = 0; g.pack.set([s, 0], T[N_]++ * 2); told?.push(["come", s]); }
    }
    return told;
  }

  // ---- A road in parts (see parts in dungeons.js) ----
  // Each part begins when somebody takes its torch, or gets as far up the road as its row. Then the pack that was there runs off, and that part's own hounds and
  // soldiers come. More hounds come from behind every so many turns, until there are `most`. In the last part there's no torch left. Once it's dark the hounds that
  // are still there have `rounds` turns to take somebody. Then eyes open all around, and the Wizard's light comes: it saves everybody near the bridge, and that wins it.
  // g.tale goes on: STAGE is the part, BEGAN the turn it began on, DIM the enemy turns since the last torch went out. STOOD: 1 + the square where a hero stood his torch in the ground, STAYS how many more turns it burns there.
  // Soldiers stand in g.pack like the hounds, marked with MAN, and from bit 2 on the way they look. They go straight, strike slantwise, and don't mind the light. Their shield covers the front and both front corners.
  const STAGE = 15, BEGAN = 16, DIM = 17, STOOD = 18, STAYS = 19, MAN = 2, piece = f => f & MAN ? SKE : HOUND;
  /** Which one in g.pack is the soldier on t, or -1. */
  function manAt(g, t) { if (PARTS) for (let i = 0; i < g.tale[N_]; i++) if (g.pack[i * 2] === t && g.pack[i * 2 + 1] & MAN) return i; return -1; }
  /** Is thing i still out of sight? It lies in the grass, and shows once that has burned down. */
  const hidden = (g, i) => PARTS !== null && !!THINGS[i].ashes && (g.fire[THINGS[i].s] === GRASS || burning(g, THINGS[i].s));
  /** Something an arrow can set on fire, with none of your own there. */
  const fuelled = (g, t) => g.fire[t] >= BRUSH && g.fire[t] < GONE && !(g.b[t] && g.b[t] <= 3);
  /** Does an arrow from s burn? Beside a torch, in somebody's hand or still in the ground, beside flames, and on or beside glowing ash. */
  const warm = (g, s) => PARTS !== null && (glows(g, s) || near[s].some(t => t >= 0 && (burning(g, t) || glows(g, t))) || TORCHES.some(t => torch(g, t) >= 0 && gap(t, s) <= 1) || stood(g) >= 0 && gap(stood(g), s) <= 1 || torchlit(g, s) || near[s].some(t => t >= 0 && torchlit(g, t)));
  /** The torches burn down a turn, and so does the fire. over: it took a hero. fell: that was the last light, so this turn they only close in. */
  function burnDown(g, told) {
    const T = g.tale, before = dark(g); for (let p = 1; p <= 3; p++) if (T[LAMP + p] > 0 && !--T[LAMP + p] && cells.some(s => g.b[s] === p)) told?.push(["out", p]);
    if (stood(g) >= 0 && !--T[STAYS]) { told?.push(["cold", stood(g)]); T[STOOD] = 0; }
    const over = spread(g, told); return { over, fell: !before && dark(g) };
  }
  /** Who is taken if everybody stays where he is. */
  function looming(g) {
    const z = clone(g), all = heroes(g), burnt = catches(z), out = new Set(all.filter(h => burnt.includes(h))), { fell } = burnDown(z, null);
    for (let i = 0; i < z.tale[N_]; i++) {
      const s = z.pack[i * 2], f = z.pack[i * 2 + 1]; if (z.stun[s] || !z.b[s]) continue;
      if (f & MAN) { near[s].forEach((t, d) => { if (d & 1 && t >= 0 && z.b[t] && z.b[t] <= 3) out.add(t); }); } else if (f && !fell) for (const h of prey(z, s)) if (!fends(z, h, s)) out.add(h);
    }
    return out;
  }
  /** Puts somebody on the free square nearest to [row, column] that isn't right beside a hero, nor in his light. */
  function place(g, [r, c], f, told, how) {
    const at = r * WIDE + c, here = heroes(g), away = s => Math.min(...here.map(h => gap(h, s)));
    const s = cells.filter(s => ground(g, s) && !RUINS[s] && !g.b[s] && (f & MAN || !lit(g, s) && away(s) >= 2) && dist[at][s] < 6).sort((a, b) => dist[at][a] - dist[at][b] || b - a)[0]; if (s === undefined || g.tale[N_] >= PACK) return;
    g.b[s] = piece(f); g.stun[s] = 0; g.pack.set([s, f], g.tale[N_]++ * 2); told?.push([how, s]);
  }
  /** Is it time for the next part? */
  function onto(g) { const p = PARTS[g.tale[STAGE] + 1]; return !!p && (p.torch !== undefined && torch(g, TORCHES[ROADS[p.torch]]) < 0 || p.row !== undefined && heroes(g).some(h => (h / WIDE | 0) <= p.row)); }
  /** The enemies' turn on a road in parts. It says the same things as hunt, and also cool [squares that stop glowing], part [which one began], and ring [] when eyes open all around. */
  /** Where a hound that's caught in the light gets out of it: a dark square beside it, or else the nearest one it can reach, past other hounds too. So none ever stands in the light and blocks the way. */
  function dodge(g, s, ok, off) {
    const seen = new Set([s]); for (let row = [s]; row.length;) { const out = row.flatMap(x => near[x].filter(t => t >= 0 && !seen.has(t) && (seen.add(t), true))), free = out.filter(ok); if (free.length) return free.sort((a, b) => off(a) - off(b) || a - b)[0]; row = out.filter(t => ground(g, t) && !(g.b[t] && g.b[t] <= 3)); }
  }
  function stages(g, told, blind) {
    const T = g.tale, q = HUNT, calm = new Set(cells.filter(s => g.stun[s])); for (const s of calm) g.stun[s]--; if (T[ACT] > 1) return told;
    const { over, fell } = burnDown(g, told); if (over) return told;
    if (onto(g)) { // the pack runs from the new torch, and the next part begins
      const p = PARTS[++T[STAGE]], runs = !p.together || heroes(g).every(h => lit(g, h)), gone = runs ? Array.from({ length: T[N_] }, (_, i) => g.pack[i * 2]) : []; T[BEGAN] = T[TURN]; T[DIM] = 0; if (runs) T[N_] = 0; for (const s of gone) g.b[s] = g.stun[s] = 0; if (gone.length) told?.push(["flee", gone]); told?.push(["part", T[STAGE]]);
      for (const s of p.men ?? []) place(g, s, MAN | 4 << 2, told, "men"); for (const s of p.hounds ?? []) if (T[N_] < PACK) place(g, s, 0, told, "come"); if (runs) return told;
    }
    const p = PARTS[T[STAGE]], since = T[TURN] - T[BEGAN], here = heroes(g), off = s => Math.min(...here.map(h => gap(h, s))), light = new Uint8Array(N); for (const s of cells) if (lit(g, s)) light[s] = 1;
    if (p.last && dark(g)) T[DIM]++;
    if (p.last && !blind && T[DIM] > p.rounds + 1 && here.every(h => gap(h, BANK) <= q.save)) { // now his light comes, whoever they jump at
      const ring = Array.from({ length: T[N_] }, (_, i) => g.pack[i * 2]).sort((a, b) => off(a) - off(b)), s = ring[0], h = [...here].sort((a, b) => gap(a, s ?? BANK) - gap(b, s ?? BANK))[0]; if (s !== undefined) told?.push(["leap", s, h, "saved"]); dawn(g, h, told); return told;
    }
    const flood = (from, ways, far) => { const D = new Uint8Array(N).fill(99); for (const s of from) D[s] = 0; for (let i = 0; i < from.length; i++) if (D[from[i]] <= far) near[from[i]].forEach((t, d) => { if (ways(d) && ground(g, t) && !RUINS[t] && D[t] === 99) { D[t] = D[from[i]] + 1; from.push(t); } }); return D; };
    const bare = here.filter(h => !lit(g, h)), steps = flood(bare.length ? bare : [...here], () => true, 40), march = p.home && since >= p.drum ? flood([p.home[0] * WIDE + p.home[1]], d => !(d & 1), 90) : null;
    const lost = [];
    for (const i of Array.from({ length: T[N_] }, (_, i) => i).sort((a, b) => off(g.pack[a * 2]) - off(g.pack[b * 2]) || a - b)) {
      const at = i * 2, s = g.pack[at], low = g.pack[at + 1]; if (calm.has(s)) continue;
      const go = (t, back) => { told?.push(["creep", s, t, back]); g.b[s] = 0; g.b[t] = piece(low); g.pack[at] = t; };
      if (low & MAN) {
        const h = near[s].find((t, d) => t >= 0 && d & 1 && g.b[t] && g.b[t] <= 3); if (h !== undefined) { told?.push(["strike", s, h, "took"]); g.b[h] = 0; return told; }
        const t = march && near[s].filter((t, d) => t >= 0 && !(d & 1) && ground(g, t) && !g.b[t] && march[t] < march[s]).sort((a, b) => march[a] - march[b] || off(a) - off(b))[0]; let look = low >> 2;
        if (march && t !== undefined) { look = near[s].indexOf(t); go(t, 0); } const to = g.pack[at], h2 = [...here].sort((a, b) => gap(to, a) - gap(to, b))[0]; if (gap(to, h2) <= 3) look = (Math.round(Math.atan2(h2 % WIDE - to % WIDE, (to / WIDE | 0) - (h2 / WIDE | 0)) / Math.PI * 4) + 8) % 8;
        if (look !== low >> 2) told?.push(["face", to, look]); g.pack[at + 1] = MAN | look << 2; continue;
      }
      const ok = t => ground(g, t) && !g.b[t] && !light[t];
      if (light[s]) { g.pack[at + 1] = 0; const t = dodge(g, s, ok, off); if (t !== undefined) go(t, 1); else { told?.push(["flee", [s]]); g.b[s] = 0; lost.push(i); } continue; }
      const near1 = prey(g, s, here);
      if (low) {
        const hit = near1.find(h => !fends(g, h, s)); if (hit !== undefined && fell) continue;
        if (hit !== undefined) { told?.push(["leap", s, hit, "took"]); g.b[hit] = 0; return told; }
        if (near1.length) { told?.push(["leap", s, near1[0], "blocked"]); g.stun[s] = 2; g.pack[at + 1] = 0; continue; }
      }
      if (!near1.length) { const t = [...near[s]].filter(ok).sort((a, b) => steps[a] - steps[b] || off(a) - off(b))[0]; if (t !== undefined && steps[t] < steps[s] && off(s) > 1) go(t, 0); }
      const to = g.pack[at]; g.pack[at + 1] = near1.length || off(to) <= q.reach ? 1 : 0; if (g.pack[at + 1] && !low) told?.push(["crouch", to]);
    }
    if (lost.length) { let n = 0; for (let i = 0; i < T[N_]; i++) if (!lost.includes(i)) { g.pack.copyWithin(n * 2, i * 2, i * 2 + 2); n++; } T[N_] = n; } // nowhere left to go but into the trees
    if (p.last && T[DIM] === p.rounds + 1) { // eyes open in the dark, all around them
      told?.push(["ring"]); for (let i = 0; i < p.ring && T[N_] < PACK; i++) {
        const h = here[i % here.length], room = cells.filter(s => ground(g, s) && !RUINS[s] && !g.b[s] && gap(s, h) === 2 && prey(g, s).includes(h)), lone = s => Math.min(9, ...cells.filter(t => g.b[t] === HOUND).map(t => gap(t, s)));
        const s = room.sort((a, b) => lone(b) - lone(a) || a - b)[0]; if (s === undefined) continue; g.b[s] = HOUND; g.stun[s] = 0; g.pack.set([s, 1], T[N_]++ * 2); told?.push(["eyes", s]);
      }
    }
    // Beside soldiers the hounds keep coming for as long as one of them stands. After that they come up from behind: every tail[0] turns one shows up tail[1] squares behind whoever goes last, until there are tail[2]. They start once somebody is as far up as row tail[3].
    const dogs = Array.from({ length: T[N_] }, (_, i) => g.pack[i * 2 + 1] & MAN).filter(x => !x).length, calmed = p.men && dogs === T[N_];
    if (calmed && p.front && !T[DIM] && here.some(h => (h / WIDE | 0) <= p.front[0])) { T[DIM] = 1; for (const s of p.front.slice(1)) place(g, s, 0, told, "come"); } // and once somebody is as far up as row front[0], these come toward them
    if (calmed && p.tail && here.some(h => (h / WIDE | 0) <= p.tail[3]) && since % p.tail[0] === 0 && dogs < p.tail[2]) {
      const last = here.reduce((a, b) => (dist[DOOR][b] > dist[DOOR][a] ? b : a)), back = flood([last], () => true, 12), s = cells.filter(s => !g.b[s] && !lit(g, s) && ground(g, s) && back[s] >= p.tail[1] && back[s] < 99 && dist[DOOR][s] > dist[DOOR][last] && off(s) >= 3).sort((a, b) => back[a] - back[b] || b - a)[0];
      if (s !== undefined) { g.b[s] = HOUND; g.stun[s] = 0; g.pack.set([s, 0], T[N_]++ * 2); told?.push(["come", s]); }
    }
    if (p.every && since > 0 && since % p.every === 0 && dogs < p.most && !calmed && !(p.last && dark(g)) && !(p.thin && T[N_] - dogs <= p.thin)) for (let k = 0; k < (p.by ?? 1) && dogs + k < p.most; k++) { const s = p.from.map((_, i) => p.from[(i + since * 2) % p.from.length]).find(([r, c]) => !g.b[r * WIDE + c] && off(r * WIDE + c) >= 2 && !lit(g, r * WIDE + c)); if (s) place(g, s, 0, told, "come"); }
    return told;
  }

  // ---- The dead who won't stay down (see rise in dungeons.js) ----
  // Whoever falls lies there as bones with a number, and gets up again on the enemies' side when it runs out. While a hero
  // stands on the bones the number stands still. The number is how many moves you still have, so it never counts on the
  // turn somebody fell, or the turn a hero got off him. A soldier who falls again gets up sooner. Bones are in nobody's way.
  // The soldiers choose where they go, by rules without any dice: the same moves from you always get the same answer. So
  // their whole turn is one move, and a win is checked by playing it over.
  // The gate hangs on three chains, and every hero has to pull one, any one, by ending your turn right in front of the gate and
  // still being there after the soldiers. It stays pulled, whatever happens to him then. Three chains and you've won; a hero
  // who falls before he has pulled his, and it's over.
  // Six numbers a body in g.host: its square (-1 while a hero is still himself), 1 standing or 0 bones, the number on the
  // bones, 1 if it doesn't count this turn, how often he fell, and the square he guards, or -1. First the soldiers in the
  // order of the drawing, then the Warrior, the Archer and the Wizard. g.tale: who has pulled a chain and which one, and all your turns.
  const CROWD = 16, UP = 1, COUNT = 2, STILL = 3, FALLS = 4, POST = 5, HELD = 0, TURNS = 1;
  const bodies = () => now.host.length + 3, slot = p => now.host.length + p - 1;
  /** Which hero body i was: 1 to 3, or 0 for a soldier. */
  const whose = i => Math.max(0, i - now.host.length + 1);
  /** The body standing on s, or -1. */
  const standing = (g, s) => { for (let i = 0; i < bodies(); i++) if (g.host[i * 6 + UP] && g.host[i * 6] === s) return i; return -1; };
  /** Does somebody lie on s? */
  const lies = (g, s) => { for (let i = 0; i < bodies(); i++) if (!g.host[i * 6 + UP] && g.host[i * 6] === s) return true; return false; };
  /** Everybody who lies there. who: 1 to 3 if it was one of your heroes, 0 for a soldier. */
  const bones = g => { const out = []; for (let i = 0; RISE && i < bodies(); i++) { const at = i * 6, s = g.host[at]; if (s >= 0 && !g.host[at + UP]) out.push({ s, n: g.host[at + COUNT], falls: g.host[at + FALLS], held: g.b[s] > 0 && g.b[s] <= 3, who: whose(i) }); } return out; };
  /** Who the soldier on s used to be: your Warrior (1), your Archer (2), your Wizard (3), or nobody you led (0). */
  const was = (g, s) => { if (!RISE || g.b[s] <= 3) return 0; return whose(standing(g, s)); };
  /** Somebody falls on s, a soldier or a hero. */
  function drops(g, s) {
    const p = g.b[s], i = p <= 3 ? slot(p) : standing(g, s); if (i < 0) return; const at = i * 6;
    g.host[at] = s; g.host[at + UP] = 0; g.host[at + STILL] = 1; g.host[at + COUNT] = Math.max(1, RISE.down - RISE.sooner * g.host[at + FALLS]++);
  }
  /** Has hero p (1 to 3) pulled a chain? Any of the three will do. */
  const pulled = (g, p) => (g.tale[HELD] >> p & 1) === 1;
  /** Which of the three chains hero p pulled, 0 to 2 from the left, or -1. Only the picture needs it. */
  const chain = (g, p) => pulled(g, p) ? g.tale[HELD] >> 2 + p * 2 & 3 : -1;
  /** Hero p pulls the chain above him, or the nearest one that still hangs. */
  function pulls(g, p, s) { const c = s % WIDE - DOOR % WIDE + 1, gone = [WAR, ARC, WIZ].map(q => chain(g, q)), i = [0, 1, 2].filter(k => !gone.includes(k)).sort((a, b) => Math.abs(a - c) - Math.abs(b - c))[0]; g.tale[HELD] |= 1 << p | i << 2 + p * 2; }
  /** Your heroes' squares. The ones who still have to pull come first. */
  const team = g => cells.filter(s => g.b[s] && g.b[s] <= 3).sort((a, b) => pulled(g, g.b[a]) - pulled(g, g.b[b]));
  /** Has somebody fallen who hadn't pulled yet? Then it never opens. */
  const lost = g => [WAR, ARC, WIZ].some(p => !pulled(g, p) && !cells.some(s => g.b[s] === p));
  /** How many soldiers could take the hero on h right now. They strike slantwise. */
  function strikers(g, h) { let n = 0; for (let d = 1; d < 8; d += 2) { const s = near[h][d]; if (s >= 0 && g.b[s] > 3 && !g.stun[s] && !shielded(g, h, d)) n++; } return n; }
  /** What the soldiers like about a position: heroes to strike, above all one who still has to pull, being near your heroes, and the squares around them and the gate covered. */
  function eager(g) {
    const H = team(g), need = H.filter(h => !pulled(g, g.b[h])), close = Math.min(...need.map(h => dDoor[h]), 30); let v = 0;
    for (const h of H) { const n = strikers(g, h); if (n) v += pulled(g, g.b[h]) ? lies(g, h) ? 26 : 14 : 34 + 6 * n; }
    for (const s of cells) {
      if (g.b[s] <= 3) continue; const post = g.host[standing(g, s) * 6 + POST], q = Math.min(...need.map(h => gap(s, h)), 30);
      v -= post < 0 ? 2.4 * q : .8 * q + .6 * dDoor[s]; if (lies(g, s)) v -= 6;
      for (let d = 1; d < 8; d += 2) { const t = near[s][d]; if (t < 0) continue; if (dDoor[t] <= close && q <= 2) v += 5; if (dDoor[t] === 1 && close <= 5) v += 4; }
    }
    return v;
  }
  /** Where the soldier on s can go: one square straight, or he takes a hero one square slantwise. The ones at the gate stay near it. */
  function strides(g, s) {
    const out = [], post = g.host[standing(g, s) * 6 + POST];
    for (let d = 0; d < 8; d++) { const t = near[s][d], x = land(g, false, t, d); if (d & 1 ? x === 2 : x === 1 && (post < 0 || gap(t, post) <= RISE.leash || gap(t, post) < gap(s, post))) out.push(t); }
    return out;
  }
  /** The soldiers' whole turn, played on g. Says what happened, in order, for the screen: step [from, to], take [from, to, whom], up [square, who he was], pull [square, who, which chain]. */
  function march(g, told = null) {
    const T = g.tale, gone = new Set(); let seed = (T[TURNS] + 1) * 7919; for (const s of cells) if (g.b[s] && g.b[s] <= 3) seed = Math.imul(seed ^ s * g.b[s], 16777619);
    const dice = () => { seed = Math.imul(seed ^ seed >>> 15, 2246822519) + 0x6D2B79F5 | 0; return ((seed ^ seed >>> 13) >>> 0) / 4294967296; }; // no luck in it: the same position throws the same
    for (let k = 0; k < RISE.moves; k++) {
      const all = []; for (let i = 0; i < bodies(); i++) { const s = g.host[i * 6]; if (g.host[i * 6 + UP] && !g.stun[s] && !gone.has(i)) for (const t of strides(g, s)) all.push([i, s, t]); } if (!all.length) break;
      let best = -1e9, go = null; const slips = dice() < RISE.slips, any = dice() * all.length | 0;
      if (slips && !all.some(([, , t]) => g.b[t])) go = all[any]; // now and then one of them just wanders, but nobody lets a hero go
      else for (const m of all) { const [, s, t] = m; let v = dice() * 3; if (g.b[t]) v += pulled(g, g.b[t]) ? 300 : 1e6; else { g.b[s] = 0; g.b[t] = SKE; const i = m[0] * 6; g.host[i] = t; v += eager(g); g.host[i] = s; g.b[t] = 0; g.b[s] = SKE; } if (v > best) { best = v; go = m; } }
      const [i, s, t] = go, p = g.b[t]; gone.add(i); told?.push(p ? ["take", s, t, p] : ["step", s, t]); if (p) { drops(g, t); fall(g, t); } g.b[s] = 0; g.b[t] = SKE; g.host[i * 6] = t; if (p && lost(g)) return told;
    }
    for (const s of cells) if (g.stun[s]) g.stun[s]--;
    for (let i = 0; i < bodies(); i++) {
      const at = i * 6, s = g.host[at]; if (s < 0 || g.host[at + UP]) continue; if (g.b[s] && g.b[s] <= 3) { g.host[at + STILL] = 1; continue; }
      if (g.host[at + STILL]) g.host[at + STILL] = 0; else if (g.host[at + COUNT]) g.host[at + COUNT]--;
      if (!g.host[at + COUNT] && !g.b[s]) { g.host[at + UP] = 1; g.b[s] = SKE; told?.push(["up", s, whose(i)]); }
    }
    for (const s of cells) if (dDoor[s] === 1 && g.b[s] && g.b[s] <= 3 && !pulled(g, g.b[s])) { pulls(g, g.b[s], s); told?.push(["pull", s, g.b[s], chain(g, g.b[s])]); } T[TURNS]++;
    return told;
  }

  // stun: how many of its next turns each enemy misses. rest: turns until each hero (by kind) can use its power again.
  const fresh = () => ({ b: new Uint8Array(N), dead: new Uint8Array(N), stun: new Uint8Array(N), rest: new Uint8Array(4), chest: 0, face: 0, uface: 4, turn: 0, lifted: 0, got: 0, out: 0, men: new Int8Array(MOST * 6).fill(-1), pack: new Int16Array(HUNT ? PACK * 2 : 0), fire: new Uint8Array(HUNT ? N : 0), tale: new Int32Array(PARTS ? 20 : HUNT ? 15 : RISE ? 2 : 0), host: new Int16Array(RISE ? CROWD * 6 : 0) });
  /** A level can have its own drawing, guards and rooms: see levels in dungeons.js. */
  const whole = new WeakMap(), drawn = (quest, level) => { const own = quest.levels?.[level]; if (!own) return quest; if (!whole.has(own)) whole.set(own, { ...quest, ...own }); return whole.get(own); };
  function start(quest, level) {
    const q = drawn(quest, level); if (now?.quest !== q) load(q);
    const g = fresh(); g.chest = HOME; for (const [s, p] of now.men) g.b[s] = p; power.forEach((w, p) => { g.rest[p] = w.first; });
    GUARDS.forEach((w, i) => { g.b[w.walk[0]] = w.p; g.men.set([w.walk[0], 0, ROUND, 0, 0, 0], i * 6); g.men[i * 6 + 4] = ahead4(i, 0); }); if (HUNT) { for (const s of now.dry) g.fire[s] = BRUSH; for (const s of now.grass) g.fire[s] = GRASS; for (const s of now.wood) g.fire[s] = WOOD; g.tale[ACT] = 1; g.tale[WATCH] = 4; g.tale[KEPT] = KEEP + 1; g.tale[LEFT] = (1 << TORCHES.length) - 1; for (const [s, p] of now.men) if (p === HOUND) g.pack.set([s, 0], g.tale[N_]++ * 2); }
    if (RISE) { g.host.fill(-1); for (let i = 0; i < bodies(); i++) g.host.set([now.host[i]?.[0] ?? -1, i < now.host.length ? 1 : 0, 0, 0, 0, now.host[i]?.[1] ?? -1], i * 6); } return g;
  }
  function copyTo(a, z) { z.b.set(a.b); z.dead.set(a.dead); z.stun.set(a.stun); z.rest.set(a.rest); z.chest = a.chest; z.face = a.face; z.uface = a.uface; z.turn = a.turn; z.lifted = a.lifted; z.got = a.got; z.out = a.out; if (GUARDS.length) z.men.set(a.men); if (HUNT) { z.fire.set(a.fire); z.pack.set(a.pack); z.tale.set(a.tale); } if (RISE) { z.host.set(a.host); z.tale.set(a.tale); } return z; }
  const clone = g => copyTo(g, fresh());
  /** Would piece p, on the chest's square s, be carrying it? Not an enemy on the chest's own square, and never the Dragon. */
  const holds = (p, s) => p > 0 && (p <= 3 || p !== DRA && s !== HOME);
  /** The square whose piece is carrying the chest, or -1. */
  const carrier = g => holds(g.b[g.chest], g.chest) ? g.chest : -1;

  /** Does the Warrior's shield stop something that comes at him from direction d (0 to 7)? */
  function shielded(g, t, d) {
    const p = g.b[t]; if (p !== WAR && p !== UWAR || now.quest.shield === false || !bears(g) || lamp(g, p)) return false;
    if (g.chest === t && holds(p, t)) return false; // his hands are full
    const f = p === WAR ? g.face : g.uface, x = (d - f + 8) % 8; return x <= 1 || x === 7;
  }
  // A move is one number: from, to, square in between (NONE = none), what it is, and the way it ends up facing.
  // ALLWALK: nobody moves a piece of his own choice, a hero waits or the enemies all have their turn.
  const enc = (f, t, m, k, d) => (f | t << BITS | m << 2 * BITS | k << 3 * BITS | d << 3 * BITS + 2) >>> 0; // never negative: the server only takes numbers from 0 up
  const FROM = m => m & NONE, TO = m => m >> BITS & NONE, MID = m => m >> 2 * BITS & NONE, KIND = m => m >> 3 * BITS & 3, WAY = m => m >> 3 * BITS + 2 & 7;
  const isPlant = m => KIND(m) === LIFT && FROM(m) === TO(m) && MID(m) === FROM(m), isBurst = m => KIND(m) === LIFT && FROM(m) === TO(m) && !isPlant(m), isPass = m => HUNT !== null && KIND(m) === LIFT && FROM(m) !== TO(m);
  /** Does m set fire to brush? It's written down like handing over a torch, only nobody stands there. */
  const kindles = (g, m) => isPass(m) && !g.b[TO(m)];
  const dec = m => ({ from: FROM(m), to: TO(m), mid: MID(m) === NONE ? -1 : MID(m), kind: isPlant(m) ? PLANT : isBurst(m) ? BURST : isPass(m) ? PASS : KIND(m), dir: WAY(m) });

  /** Is square t closed? A locked door, the cell behind it, the way out while somebody is still locked in, and to enemies whatever no hero has picked up yet. */
  function closed(g, hero, t) {
    if (HUNT && (RUINS[t] && g.tale[ACT] < 2 || thicket(g, t)) || SHUT[t] >= 0 && !has(g, SHUT[t])) return true; if (!hero) return THING[t] >= 0 && !has(g, THING[t]);
    return t === DOOR && (RISE !== null || (g.got & NEED) !== NEED);
  }
  /** Picking something up, freeing somebody and going out each end the turn. */
  const stops = (g, t) => ESCAPE && (t === DOOR || THING[t] >= 0 && !has(g, THING[t]) && !hidden(g, THING[t]) || torch(g, t) >= 0);

  /** Can a piece of side `hero` coming in direction d end a step on t? 0 no, 1 empty, 2 it takes something. */
  function land(g, hero, t, d) {
    if (t < 0 || ESCAPE && closed(g, hero, t)) return 0;
    const p = g.b[t];
    if (!hero) { if (t === DOOR && RULES.doorShut) return 0; if (!p) return t === HOME && g.chest === HOME ? 0 : 1; }
    if (!p) return 1;
    if ((p <= 3) === hero) return 0;
    return shielded(g, t, (d + 4) % 8) || hero && guarded(g, t, d) ? 0 : 2;
  }
  let stamp = 0; const mark = new Uint32Array(1024);
  /** Can an Assassin pass square a on its way to t? Never through a piece or the chest. With slip off, not next to a hero either, unless that's the hero it strikes. */
  function free(g, a, t) {
    if (g.b[a] || g.chest === a || ESCAPE && closed(g, false, a)) return false; if (RULES.slip) return true;
    for (let d = 0; d < 8; d++) { const q = near[a][d]; if (q >= 0 && q !== t && g.b[q] && g.b[q] <= 3) return false; }
    return true;
  }
  function movesFrom(g, s, out, capsOnly) {
    const from = out.length; stepsFrom(g, s, out, capsOnly); if (!HUNT?.weeds || g.b[s] > 3) return;
    for (let i = out.length; i-- > from;) if (KIND(out[i]) === MOVE) { const t = TO(out[i]), m = MID(out[i]); if ((m !== NONE || gap(s, t) > 1) && (weedy(g, t) || weedy(g, m !== NONE ? m : s + t >> 1))) out.splice(i, 1); } // weeds take a step at a time
  }
  function stepsFrom(g, s, out, capsOnly) {
    const p = g.b[s], hero = p <= 3, k = kindOf(p), n = near[s]; if (g.stun[s]) return;
    if (hero && lamp(g, p)) { // with a torch in his hand: one square, any way, like a king. Or he hands it to the hero beside him
      for (let d = 0; d < 8; d++) {
        const t = n[d], x = land(g, hero, t, d); if ((x === 2 || x && !capsOnly) && !waits(g, p, t) && !weedy(g, t)) out.push(enc(s, t, NONE, MOVE, d));
        if (!capsOnly && t >= 0 && g.b[t] && g.b[t] <= 3 && !lamp(g, g.b[t]) && !weedy(g, t) || !capsOnly && t >= 0 && !g.b[t] && (g.fire[t] === BRUSH || g.fire[t] === WOOD)) out.push(enc(s, t, NONE, LIFT, d)); // or he lights the brush or the footbridge beside him
      }
      if (!capsOnly && PARTS && !g.fire[s] && torch(g, s) < 0) out.push(enc(s, s, s, LIFT, 0)); // or he stands it in the ground, not where it would set something on fire
      return;
    }
    if (hero && !capsOnly && stood(g) === s) out.push(enc(s, s, s, LIFT, 0)); // he takes the torch he's standing at
    if (p === WAR && ARMS >= 0 && !has(g, ARMS)) { // no sword yet: up to two steps, and he takes nobody
      if (capsOnly) return;
      for (let d = 0; d < 8; d++) if (land(g, true, n[d], d) === 1) out.push(enc(s, n[d], NONE, MOVE, d));
      for (let d = 0; d < 8; d++) { const a = n[d]; if (land(g, true, a, d) !== 1 || stops(g, a)) continue; for (let e = 0; e < 8; e++) { const t = near[a][e]; if (t === s || land(g, true, t, e) === 1) out.push(enc(s, t, a, MOVE, e)); } }
      return;
    }
    if (g.chest === s && holds(p, s)) { // carrying: one square, any way
      for (let d = 0; d < 8; d++) { const x = land(g, hero, n[d], d); if (x === 2 || x && !capsOnly || x && n[d] === DOOR && hero) out.push(enc(s, n[d], NONE, MOVE, d)); }
      return;
    }
    if (k === SKE) {
      for (let d = 0; d < 8; d++) { const x = land(g, hero, n[d], d); if (d & 1 ? x === 2 : x === 1 && !capsOnly) out.push(enc(s, n[d], NONE, MOVE, d)); }
    } else if (k === NEC) {
      for (let d = 1; d < 8; d += 2) { const x = land(g, hero, n[d], d); if (x === 2 || x && !capsOnly) out.push(enc(s, n[d], NONE, MOVE, d)); }
      if (!capsOnly) for (let d = 0; d < 8; d++) { const t = n[d]; if (t >= 0 && g.dead[t] && !g.b[t] && g.chest !== t) out.push(enc(s, t, NONE, LIFT, d)); }
    } else if (k === ARC) {
      const hot = hero && !capsOnly && warm(g, s);
      for (let d = 0; d < 8; d++) {
        const x = land(g, hero, n[d], d); if (x === 2 || x && !capsOnly) out.push(enc(s, n[d], NONE, MOVE, d));
        const a = d & 1 ? fly[s][d] : n[d]; if (a < 0) continue; // an arrow goes over water, he doesn't
        const t = d & 1 ? fly[a][d] : near[a][d]; if (t < 0) continue;
        if (d & 1) {
          if (g.b[t] && land(g, hero, t, d) === 2) out.push(enc(s, t, NONE, SHOOT, d));
          const u = fly[t][d]; if (u >= 0 && g.b[u] && land(g, hero, u, d) === 2) out.push(enc(s, u, NONE, SHOOT, d));
          if (hot) for (const q of [t, u]) if (q >= 0 && fuelled(g, q) && !(g.b[q] && land(g, hero, q, d) === 2)) out.push(enc(s, q, NONE, SHOOT, d)); // a burning arrow, at something that catches fire
        } else if (!capsOnly && !(PARTS && thicket(g, a)) && land(g, hero, t, d) === 1) out.push(enc(s, t, NONE, MOVE, d));
      }
    } else if (k === WIZ) {
      for (let d = 0; d < 8; d++) for (let t = s; ;) {
        t = near[t][d]; if (t < 0) break;
        if (!(d & 1)) { t = near[t][d]; if (t < 0) break; }
        const x = land(g, hero, t, d); if ((x === 2 || x && !capsOnly) && !waits(g, p, t)) out.push(enc(s, t, NONE, MOVE, d));
        if (x !== 1) break;
      }
      // The bridge is his own light, so on it he can also go one square at a time.
      if (HUNT) for (let d = 0; d < 8; d += 2) { const t = n[d]; if (t < 0 || !RUINS[t] && t !== DOOR || waits(g, p, t)) continue; const x = land(g, hero, t, d); if (x === 2 || x && !capsOnly) out.push(enc(s, t, NONE, MOVE, d)); }
    } else if (k === DRA) {
      if (!capsOnly) for (const t of cells) if (!g.b[t] && t !== g.chest && t !== DOOR && Math.max(Math.abs((t / WIDE | 0) - (s / WIDE | 0)), Math.abs(t % WIDE - s % WIDE)) <= RULES.fly) out.push(enc(s, t, NONE, MOVE, 0)); // it flies over everything
      for (let d = 0; d < 8; d++) {
        const a = n[d]; if (a < 0) continue; if (land(g, hero, a, d) === 2) out.push(enc(s, a, NONE, MOVE, d));
        const t = near[a][d]; if (t >= 0 && !g.b[a] && g.b[t] && land(g, hero, t, d) === 2) out.push(enc(s, t, NONE, SHOOT, d)); // fire, 2 squares, stone and pieces stop it
      }
    } else if (k === BOW) { // walks 1 square diagonally, or shoots straight at the first hero in line, never one right next to him
      for (let d = 0; d < 8; d++) {
        if (d & 1) { if (!capsOnly && land(g, hero, n[d], d) === 1) out.push(enc(s, n[d], NONE, MOVE, d)); continue; }
        for (let t = n[d], i = 1; t >= 0 && i <= RULES.bolt && !closed(g, hero, t); t = near[t][d], i++) if (g.b[t]) { if (i > 1 && land(g, hero, t, d) === 2) out.push(enc(s, t, NONE, SHOOT, d)); break; }
      }
    } else if (k === ASS) { // 3 steps to strike, 1 to walk
      const id = ++stamp;
      if (!capsOnly) for (let d = 0; d < 8; d++) if (land(g, hero, n[d], d) === 1) out.push(enc(s, n[d], NONE, MOVE, d));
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
      for (let d = 0; d < 8; d++) { const x = land(g, hero, n[d], d); if (x) { if (x === 2 || !capsOnly) out.push(enc(s, n[d], NONE, MOVE, d)); mark[n[d]] = id; } }
      for (let d = 0; d < 8; d++) {
        const a = n[d], x = land(g, hero, a, d); if (!x || a === g.chest || stops(g, a)) continue; // picking up the chest ends the turn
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
  /** The enemies a hero on square s would stun with its power, ready or not. The Crossbowman across the river looks away, so there you need the shield. */
  const lights = (g, s) => { const w = g.b[s] <= 3 && power[g.b[s]]; return w ? cells.filter(t => g.b[t] > 3 && view[s][t] <= w.range && !(HUNT && t === DOOR)) : []; };
  /** The move for using the power of the hero on s, or 0 while it can't: still recharging, hands full, or nobody to hit. */
  const burst = (g, s) => !blind && g.b[s] && g.b[s] <= 3 && power[g.b[s]] && !g.rest[g.b[s]] && g.chest !== s && !lamp(g, g.b[s]) && lights(g, s).length ? enc(s, s, NONE, LIFT, 0) : 0;
  function moves(g, capsOnly) {
    const out = [], hero = g.turn === 0;
    if ((HUNT || RISE) && !hero) return [ALLWALK];
    if (GUARDS.length && !hero) { if (!capsOnly || GUARDS.some((_, i) => g.men[i * 6] >= 0 && g.men[i * 6 + 2] === CHASE)) out.push(ALLWALK); return out; }
    for (const s of cells) { const p = g.b[s]; if (p && (p <= 3) === hero) movesFrom(g, s, out, capsOnly); }
    if (hero && !capsOnly && power.length) for (const s of cells) { const m = burst(g, s); if (m) out.push(m); }
    if ((!out.length || GUARDS.length || HUNT || RISE) && !capsOnly) out.push(ALLWALK);
    return out;
  }
  const fall = (g, t) => { const p = g.b[t]; if (p) { if (!RISE) g.dead[t] = RAISE[p]; else if (p > 3) drops(g, t); g.b[t] = g.stun[t] = 0; } };
  /** What the quest has coming the first time the chest is lifted, on its square or the nearest free one. */
  function arrive(g) {
    const e = now.quest.onLift; if (!e) return; const spot = e.at[0] * WIDE + e.at[1]; let best = -1;
    for (const s of cells) if (!g.b[s] && s !== DOOR && s !== g.chest && (best < 0 || dist[spot][s] < dist[spot][best])) best = s;
    if (best >= 0) { g.b[best] = LETTER[e.piece]; g.dead[best] = 0; }
  }
  /** Plays a move on g itself. */
  function play(g, m) {
    const f = FROM(m), t = TO(m), mid = MID(m), k = KIND(m), d = WAY(m), p = g.b[f];
    const took = GUARDS.length && g.turn === 0 && k === MOVE && (g.b[t] > 3 || mid !== NONE && g.b[mid] > 3); // a sword fight is loud, an arrow isn't
    if (k === WAIT) { if (g.turn) HUNT ? hunt(g) : RISE ? march(g) : GUARDS.length && rounds(g); }
    else if (isBurst(m)) { const w = power[p]; for (const s of lights(g, f)) g.stun[s] = w.turns; g.rest[p] = w.recharge + 1; } // the turn it's used on doesn't count
    else if (k === SHOOT) { const hot = PARTS && g.turn === 0 && warm(g, f) && g.fire[t] >= BRUSH && g.fire[t] < GONE; fall(g, t); if (hot) g.fire[t] = flame() + 1; }
    else if (isPlant(m)) { const T = g.tale; if (stood(g) === f) { T[LAMP + p] = T[STAYS]; T[STOOD] = T[STAYS] = 0; } else { T[STOOD] = f + 1; T[STAYS] = T[LAMP + p]; T[LAMP + p] = 0; } }
    else if (kindles(g, m)) g.fire[t] = flame() + 1;
    else if (isPass(m)) { g.tale[LAMP + g.b[t]] = g.tale[LAMP + p]; g.tale[LAMP + p] = 0; }
    else if (k === LIFT) { g.b[t] = g.dead[t]; g.dead[t] = 0; if (g.b[t] === UWAR) g.uface = 4; }
    else {
      const had = g.chest === f && holds(p, f);
      if (mid !== NONE && kindOf(p) !== ASS) fall(g, mid);
      g.b[f] = 0; fall(g, t); g.b[t] = p;
      if (had) g.chest = t;
      if (p === WAR) g.face = d; else if (p === UWAR) g.uface = d;
    }
    if (ESCAPE) {
      if (k === MOVE && p <= 3) { // where a hero ends up
        const i = THING[t]; if (i >= 0 && !(i === SHIELD && KEEP >= 0) && !hidden(g, i) && !has(g, i) && (!(THINGS[i].arms ?? THINGS[i].by) || LETTER[THINGS[i].arms ?? THINGS[i].by] === p)) { g.got |= 1 << i; if (THINGS[i].loud) noise(g, t); if (THINGS[i].frees) g.b[THINGS[i].cell] = LETTER[THINGS[i].frees]; }
        const l = torch(g, t); if (l >= 0) { g.tale[LEFT] &= ~(1 << l); if (PARTS) for (const i of ROADS) { if (i === l) break; g.tale[LEFT] &= ~(1 << i); } g.tale[LAMP + p] = burns(g, l) + 1; } // the enemies' turn that follows burns the first bit
        if (PARTS && stood(g) === t && !lamp(g, p)) { g.tale[LAMP + p] = g.tale[STAYS]; g.tale[STOOD] = g.tale[STAYS] = 0; } // the one they left there
        const o = HUNT && g.tale[WIND] && g.tale[ACT] < 2 ? TORCHES.indexOf(t) : -1; if (o >= 0 && g.tale[WIND] - 1 >> o & 1) { g.tale[WIND] -= 1 << o; g.tale[LAMP + p] = -HUNT.fuel; } // cold, but he has it
        if (t === DOOR) { g.out |= 1 << p; g.b[t] = 0; if (HUNT) g.tale[LAMP + p] = 0; }
      }
      if (HUNT && KEEP >= 0 && !has(g, SHIELD) && keep(g) < 0) g.got |= 1 << SHIELD; // whoever takes the guard, the Warrior has his shield back
      if (GUARDS.length && g.turn === 0) { watch(g); if (took) noise(g, t); }
      if (HUNT || RISE) { if (g.turn) for (let p = 1; p <= 3; p++) { if (g.rest[p]) g.rest[p]--; } else if (HUNT) { g.tale[TURN]++; thin(g); } }
      g.turn ^= 1; return g;
    }
    // lifted: 0 until a hero has the chest, then it counts the enemies' turns until the guest of honour turns up.
    if (!g.lifted) { if (g.chest !== HOME) g.lifted = 1; }
    else if (g.turn === 1 && g.lifted <= (now.quest.onLift?.after ?? 0) && ++g.lifted > now.quest.onLift.after) arrive(g);
    if (g.turn === 1 && power.length) { for (const s of cells) if (g.stun[s]) g.stun[s]--; for (let p = 1; p <= 3; p++) if (g.rest[p]) g.rest[p]--; }
    g.turn ^= 1; return g;
  }
  /** The squares an Assassin's move goes through, start and end included. A strike only keeps its second square. */
  function road(g, m) {
    const f = FROM(m), t = TO(m), b = MID(m), turn = (x, y) => { const d = Math.abs(x - y); return d <= 2 || d >= 6; };
    if (b === NONE) return [f, t]; // one step
    for (let d = 0; d < 8; d++) {
      const a = near[f][d]; if (a < 0 || a === t || !free(g, a, t)) continue;
      const e = near[a].indexOf(b), h = near[b].indexOf(t); if (e >= 0 && h >= 0 && turn(d, e) && turn(e, h) && !(d === e && e === h)) return [f, a, b, t];
    }
    return [f, b, t];
  }
  /** Is there certainly no way up the road anymore? "bridge" when a footbridge is gone with a hero on the wrong side, "brush" when brush is in the way and no fire is left to light it, or "".
   *  While a torch, flames, glowing ash or a torch in the ground they can get to is left, brush counts as a way through: this never says so too early. */
  function stuck(g) {
    if (!PARTS || g.tale[ACT] > 1) return "";
    const H = heroes(g), gone = s => now.wood.includes(s) && g.fire[s] !== WOOD, shut = cells.filter(s => g.fire[s] === BRUSH || gone(s)); if (!shut.length || H.every(h => h < shut[0] - shut[0] % WIDE)) return "";
    const end = TORCHES[ROADS.at(-1)], walk = (from, no) => { const seen = new Set([from]), list = [from]; for (const s of list) for (const t of near[s]) if (t >= 0 && !seen.has(t) && !no(t)) { seen.add(t); list.push(t); } return seen; };
    if (H.some(h => !walk(h, gone).has(end))) return "bridge";
    if (cells.some(s => burning(g, s) || glows(g, s)) || [1, 2, 3].some(p => lamp(g, p))) return "";
    const ways = H.map(h => walk(h, s => gone(s) || g.fire[s] === BRUSH)); return ways.every(w => w.has(end)) || [...TORCHES.filter(t => torch(g, t) >= 0), stood(g)].some(t => t >= 0 && ways.some(w => w.has(t) || near[t].some(n => w.has(n)))) ? "" : "brush";
  }
  /** Is there a way to play the next n turns with everybody still there? So nobody goes on from a spot where a hero is gone, or as good as. */
  function hope(g, n) {
    const end = over(g); if (end || !n) return end >= 0;
    return moves(g).some(m => { const z = play(clone(g), m), e = over(z); if (e) return e > 0; play(z, moves(z)[0]); return hope(z, n - 1); });
  }
  /** Where a road in parts can go on from after a loss: how many of these moves had been made when each part with a torch of its own began, the start first.
   *  When a torch was taken while the other hero wasn't in its light, that's the turn before it was taken, so they can still wait for each other. A torch where a hero was lost, or as good as, is left out. */
  function restarts(list, quest, level) {
    const g = start(quest, level), out = [0]; let was = 0, before = clone(g);
    list.forEach((m, i) => {
      if (over(g)) return; if (!g.turn) before = clone(g); play(g, m); if (g.tale[STAGE] === was) return; was = g.tale[STAGE]; if (PARTS[was].torch === undefined) return;
      const here = hope(g, 3); if (here && heroes(g).every(h => lit(g, h))) out.push(i + 1); else if (hope(before, 3)) out.push(i - 1); else if (here) out.push(i + 1);
    }); return out;
  }
  /** 1 the heroes won, -1 they lost, 0 still going. */
  function over(g) {
    if (ESCAPE) { // nobody is left behind: one hero lost and it's over
      if (RISE) return (g.tale[HELD] & ALL) === ALL ? 1 : lost(g) ? -1 : 0; if (g.out === ALL) return 1; if (PARTS && g.tale[ACT] > 1) return 1; if (HUNT) { let on = g.out; for (const s of cells) if (g.b[s] && g.b[s] <= 3) on |= 1 << g.b[s]; const crew = g.tale[ACT] < 2 ? CREW : ALL; return (on & crew) === crew && !stuck(g) ? 0 : -1; } let here = g.out, crew = CREW; for (const s of cells) if (g.b[s] && g.b[s] <= 3) here |= 1 << g.b[s];
      for (let i = 0; i < THINGS.length; i++) if (THINGS[i].frees && has(g, i)) crew |= 1 << LETTER[THINGS[i].frees];
      return (here & crew) === crew ? 0 : -1;
    }
    if (g.chest === DOOR && g.b[DOOR] && g.b[DOOR] <= 3) return 1;
    for (const s of cells) { const p = g.b[s]; if (p && p <= 3) return 0; }
    return -1;
  }

  /** Only the Wizard is left, the chest lies on the other color, and nobody else can carry it: he lands on one color only, so it can't be won anymore.
   *  The enemies don't reckon with this (see over), so they play as they always have. */
  function outOfReach(g) {
    if (ESCAPE || HOME < 0 || carrier(g) >= 0) return false; let wiz = -1;
    for (const s of cells) { const p = g.b[s]; if (!p || p === DRA) continue; if (p !== WIZ) return false; wiz = s; }
    const color = s => ((s / WIDE | 0) + s % WIDE) & 1; return wiz >= 0 && color(wiz) !== color(g.chest);
  }

  // ---- The computer ----
  const Z = []; { let x = 2463534242; const rnd = () => { x ^= x << 13; x ^= x >>> 17; x ^= x << 5; return x >>> 0; }; for (let i = 0; i < 16000; i++) Z.push([rnd() >>> 1, rnd() >>> 1]); }
  let h1 = 0, h2 = 0;
  function hash(g) {
    h1 = (g.turn ? 12345 : 0) ^ g.lifted * 777777 ^ g.got * 1234567 ^ g.out * 7654321; h2 = g.turn ? 54321 : 0; let z;
    for (const s of cells) { const p = g.b[s], q = g.dead[s]; if (p) { z = Z[s * 30 + (p >= BOW ? p + 14 : p)]; h1 ^= z[0]; h2 ^= z[1]; } if (q) { z = Z[s * 30 + 12 + q]; h1 ^= z[0]; h2 ^= z[1]; } }
    if (power.length) { for (const s of cells) if (g.stun[s]) { z = Z[s * 30 + 28]; h1 = Math.imul(h1 ^ z[0], g.stun[s] * 2 + 1); h2 ^= z[1] >>> g.stun[s]; } for (let p = 1; p <= 3; p++) { h1 ^= g.rest[p] * 7919 * p; h2 ^= g.rest[p] * 104729 * p; } }
    if (HUNT || RISE) for (const list of [g.pack, g.tale, g.host, g.fire]) for (const x of list) { h1 = Math.imul(h1 ^ x + 7, 16777619); h2 = Math.imul(h2 ^ x + 3, 1566083941); }
    if (GUARDS.length) for (let i = 0; i < GUARDS.length * 6; i++) { h1 = Math.imul(h1 ^ g.men[i] + 7, 16777619); h2 = Math.imul(h2 ^ g.men[i] + 3, 1566083941); }
    z = Z[Math.max(0, g.chest) * 30]; h1 ^= z[0]; h2 ^= z[1]; z = Z[g.face * 30 + 26]; h1 ^= z[0]; h2 ^= z[1]; z = Z[g.uface * 30 + 27]; h1 ^= z[0]; h2 ^= z[1];
  }
  const WORTH = [0, 320, 300, 300, -55, -170, -170, -260, -200, -230, -230, -45, -150, -330, -150, -60];
  // How each side weighs a position. hunt: closing in on heroes, but only within `wake` squares. guard: keeping up to
  // `keep` pieces by the treasure. lich: the Lich King stays near it. ahead: getting between the carrier and the door. pack: with fewer heroes than this left, everyone hunts.
  // sneak: how the enemies think about their Assassin. dear: worth this much more, near and far: per square closer or
  // further than `at` from the nearest hero, alone: per square away from his friends, ready and fork: one or two heroes to strike.
  const BASE = { few: [0, -420, -130, 0], hunt: 5, wake: 30, guard: 0, keep: 3, lich: 0, chase: 10, ahead: 0, pack: 0, pull: 14, kill: 1, sneak: null };
  const W = { hero: { ...BASE, pull: 30 }, foe: { ...BASE, guard: 30, lich: 15, ahead: 25, pack: 2, sneak: { dear: 500, at: 5, near: 40, far: 0, alone: 20, ready: 80, fork: 80 } } }; let w = W.foe;
  // How well the enemies play. depth: turns looked ahead. slack: how much worse than the best a move may be.
  // ass: how many turns the Assassin looks ahead, on his own (see plot). Without it he slips like the rest.
  // cover: his friends step in when leaving him alone would cost this much more.
  const LEVELS = { easy: { depth: 2, slack: 140 }, normal: { depth: 2, slack: 40, ass: 5, assMs: 1500 }, hard: { depth: 2, slack: 0, ass: 5, assMs: 2000, cover: 250 },
    impossible: { depth: 4, slack: 0, ms: 2000, ass: 5, assMs: 2000, cover: 150 } };
  /** How good the position is for the heroes. */
  function score(g) {
    if (ESCAPE) return scoreEscape(g);
    let v = 0, n = 0, nearHero = 30, nearFoe = 30; const c = g.chest, bc = g.b[c], held = carrier(g);
    for (const s of cells) { // a hero whose power is ready is worth 25 more
      const p = g.b[s]; if (!p) continue; v += p > 3 ? WORTH[p] * w.kill : WORTH[p];
      if (p <= 3) { if (power[p] && !g.rest[p] && !blind) v += 25; heroAt[n++] = s; if (dist[s][c] < nearHero) nearHero = dist[s][c]; } else if (dist[s][c] < nearFoe) nearFoe = dist[s][c];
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
  /** The same where everybody has to get out: how far each hero still has to go, and how close the enemies are. */
  function scoreEscape(g) {
    let v = 0, n = 0, far = 0; for (let i = 0; i < THINGS.length; i++) if (has(g, i)) v += 60;
    for (const s of cells) {
      const p = g.b[s]; if (!p) continue; if (p > 3) { v += WORTH[p] * w.kill; continue; }
      heroAt[n++] = s; if (dDoor[s] > far) far = dDoor[s]; v -= (p === WAR ? trek(g, s) : dDoor[s]) * 22;
    }
    for (let p = 1; p <= 3; p++) if (g.out >> p & 1) v += 260;
    for (let i = 0; i < THINGS.length; i++) if (THINGS[i].frees && !has(g, i)) v -= (dDoor[THINGS[i].cell] + 2) * 22;
    if (!GUARDS.length) for (const s of cells) if (g.b[s] > 3) { let d = 30; for (let i = 0; i < n; i++) if (dist[s][heroAt[i]] < d) d = dist[s][heroAt[i]]; v += d * w.hunt; if (dDoor[s] <= far) v -= 14; }
    for (let i = 0; i < GUARDS.length; i++) if (g.men[i * 6] >= 0 && g.men[i * 6 + 2] === CHASE) v -= g.men[i * 6 + 3] ? 20 : 45;
    return v;
  }
  /** REST[got][i]: from thing i to the way out, past everything still needed, in the shortest order the locks allow. */
  function plan() {
    REST = []; const all = 1 << THINGS.length;
    for (let got = all - 1; ESCAPE && got >= 0; got--) REST[got] = THINGS.map(t => ahead(got, t.s));
  }
  const ready = (got, i) => { const k = SHUT[THINGS[i].s]; return k < 0 || k === i || (got >> k & 1) === 1; };
  function ahead(got, s) {
    if ((got & NEED) === NEED) return dDoor[s]; let best = 99;
    for (let i = 0; i < THINGS.length; i++) if (NEED >> i & 1 && !(got >> i & 1) && ready(got, i)) { const n = dist[THINGS[i].s][s] + REST[got | 1 << i][i]; if (n < best) best = n; }
    return best;
  }
  const trek = (g, s) => ahead(g.got, s);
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
  const gain = (g, m) => { const k = KIND(m), t = TO(m), a = MID(m); let x = 0; if (k === LIFT) return 150; const p = g.b[FROM(m)]; if (g.b[t] && t !== FROM(m)) x += 400 + Math.abs(WORTH[g.b[t]]); if (a !== NONE && kindOf(p) !== ASS && g.b[a]) x += 400 + Math.abs(WORTH[g.b[a]]); if (t === g.chest && p <= 3) x += 500; if (g.chest === FROM(m)) x += 60; return x; };
  function order(g, list, best) {
    const o = list.map(m => m === best ? 1e9 : gain(g, m) * 1000 + hist[FROM(m) * 128 + (TO(m))]);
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
      if (x > best) { best = x; bm = m; if (x > a) a = x; if (a >= b) { if (!gain(g, m)) hist[FROM(m) * 128 + (TO(m))] += depth * depth; break; } }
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
    const his = m => kindOf(g.b[FROM(m)]) === ASS && g.b[FROM(m)] > 3, pick = think(g, { ...how, avoid, rnd });
    if (!ass || !pick || !cells.some(s => kindOf(g.b[s]) === ASS && g.b[s])) return pick;
    const best = think(g, { depth: ass, ms: assMs, hope: 350, first: his, avoid, rnd }); if (his(best.move)) return best;
    const mate = his(pick.move) ? think(g, { ...how, avoid, rnd, skip: his }) : pick; if (!mate || mate.move === best.move) return best;
    const then = think(play(clone(g), mate.move), { depth: ass - 1, ms: assMs, eyes: W.foe }); // would that leave him to die? Then they cover him instead
    return then && best.value + then.value > cover ? best : mate;
  }
  /** Could the enemies have played m here, on this level? The same thinking as plot, with every choice it leaves open. */
  function might(g, m, how, avoid) {
    if (could(g, m, how, avoid)) return true; if (!power.length) return false;
    blind = true; try { return could(g, m, how, avoid); } finally { blind = false; } // a raid begun before its heroes had powers: those enemies didn't reckon with them
  }
  function could(g, m, { ass, assMs, cover, ms, ...how }, avoid) {
    const all = new Set(), his = x => kindOf(g.b[FROM(x)]) === ASS && g.b[FROM(x)] > 3; think(g, { ...how, avoid, all }); if (all.has(m)) return true;
    if (!ass || !cells.some(s => kindOf(g.b[s]) === ASS && g.b[s])) return false;
    if ([...all].some(his)) { think(g, { ...how, avoid, all, skip: his }); if (all.has(m)) return true; }
    think(g, { depth: ass, hope: 350, avoid, all }); return all.has(m);
  }
  /** Goes over a whole raid, move by move: every move allowed, won on the last one, and the enemies
   *  playing as this level plays. That last part takes a while, so it looks only at the turns from `from` up to `to`. */
  function check(quest, list, level, from = 0, to = list.length) {
    const g = start(quest, level), avoid = new Map(); if (!LEVELS[level]) return false;
    for (let i = 0; i < list.length; i++) {
      if (over(g) || !moves(g).includes(list[i])) return false;
      if (i % 2 && !GUARDS.length && !HUNT && !RISE && i >= from && i < to && !might(g, list[i], LEVELS[level], avoid)) return false;
      play(g, list[i]); const k = key(g); avoid.set(k, (avoid.get(k) || 0) + 1);
    }
    return over(g) === 1;
  }
  /** The enemies' answer to a game given as the list of moves so far. */
  function answer(quest, list, level) {
    const g = start(quest, level), avoid = new Map(); if (GUARDS.length || HUNT || RISE) return ALLWALK;
    for (const m of list) { play(g, m); const k = key(g); avoid.set(k, (avoid.get(k) || 0) + 1); }
    return plot(g, LEVELS[level], avoid)?.move ?? null;
  }
  const key = g => { hash(g); return h1 + "," + h2; };
  return { DR, DC, RULES, W, WORTH, WAR, ARC, WIZ, SKE, NEC, ASS, LICH, UWAR, UARC, UWIZ, USKE, UASS, DRA, BOW, HOUND, MOVE, SHOOT, LIFT, WAIT, BURST, PASS, PLANT, kindOf,
    load, start, clone, carrier, shielded, movesFrom, moves, play, road, over: g => over(g) || (outOfReach(g) ? -1 : 0), outOfReach, dec, enc, think, plot, answer, might, check, LEVELS, key, score, lights, burst, powerOf: p => p > 0 && p <= 3 && power[p] || null, has, closed, light, rounds, watch, facing, drawn, ROUND, NOTICED, CHASE, BACK, get GUARDS() { return GUARDS; }, get FLOOR() { return now.quest; },
    get WIDE() { return WIDE; }, get ROWS() { return ROWS; }, get HOME() { return HOME; }, get DOOR() { return DOOR; }, get THINGS() { return THINGS; }, get ALL() { return ALL; }, stuck, hope, restarts, get cells() { return cells; }, get near() { return near; }, get dist() { return dist; }, isOpen: s => !!open[s], hunt, onward, catches, burning, thicket, kindles, bolt, threats, spear, keeper, get KEEP() { return KEEP; }, keep, watch4: g => HUNT ? g.tale[WATCH] : 0, leaps, bears, lamp, torch, stood, stays: g => PARTS ? g.tale[STAYS] : 0, weedy, lit, nigh, dark, doused, walker: g => HUNT && g.tale[WALK] ? g.tale[WALK] : -1, blown: (g, s) => { const i = HUNT && g.tale[WIND] && g.tale[ACT] < 2 ? TORCHES.indexOf(s) : -1; return i >= 0 && !!(g.tale[WIND] - 1 >> i & 1); }, wind: g => HUNT ? !!g.tale[WIND] : false, get NEXT() { return NEXT; }, get HUNT() { return HUNT; }, get TORCHES() { return TORCHES; }, act: g => HUNT ? g.tale[ACT] : 0, tale: g => HUNT ? { act: g.tale[ACT], n: g.tale[N_], took: g.tale[TOOK], turn: g.tale[TURN], light: g.tale[LIGHT], fell: g.tale[FELL] } : null,
    march, bones, was, strikers, strides, get RISE() { return RISE; }, pulled: (g, p) => RISE !== null && pulled(g, p), chain, held: g => RISE ? [WAR, ARC, WIZ].filter(p => pulled(g, p)).length : 0,
    hounds: g => HUNT ? Array.from({ length: g.tale[N_] }, (_, i) => ({ s: g.pack[i * 2], low: !!(g.pack[i * 2 + 1] & 1), man: !!(g.pack[i * 2 + 1] & MAN) })).filter(x => !x.man) : [], men: g => PARTS ? Array.from({ length: g.tale[N_] }, (_, i) => ({ s: g.pack[i * 2], face: g.pack[i * 2 + 1] >> 2, man: g.pack[i * 2 + 1] & MAN })).filter(x => x.man) : [], get PARTS() { return PARTS; }, part: g => PARTS ? g.tale[STAGE] : 0, night: g => PARTS ? g.tale[DIM] : 0, since: g => PARTS ? g.tale[TURN] - g.tale[BEGAN] : 0, glows, warm, hidden, wood: (g, s) => HUNT !== null && g.fire[s] === WOOD, broken: (g, s) => HUNT !== null && g.fire[s] === GONE, order: () => ROADS.map(i => TORCHES[i]), sees: (s, t) => view[s]?.[t] ?? 99 };
})();

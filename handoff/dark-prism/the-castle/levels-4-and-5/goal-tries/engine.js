// The rules of The Castle's two stages and the brother's thinking. No screen code. The same rules as the practice games (source/practice/mantle.cpp).
// 0 the hero, 1 princess, 2 Wizard, 3 king, 4 queen, 5 the king's brother, 6 hawk, 7 raven, 8 to 10 shadows, 11 and 13 the Assassins, 12 the Necromancer. Squares are row * 11 + column.
// Stage 1, the throne room: the Wizard carries the light. Stage 2, the roof: the hero does. The floor belongs to whoever's light or dark is closer.
function castle() {
  const MAPS = [null, ["#####T#####", ".....#.....", ".#.......#.", "...........", "...#...#...", "...........", ".#.......#.", "...........", "...#...#...", "...........", ".#.......#.", "...........", "#####D#####"],
    ["###########", "###########", "###########", "#..#...#..#", "#.........#", "##...#...##", "#.........#", "#..#...#..#", "#.........#", "##...#...##", "#.........#", "#..#...#..#", "###########"]];
  const W = 11, H = 13, N = W * H, P = 14, THRONE = 16, MANTLE = 5, DR = [-1, -1, 0, 1, 1, 1, 0, -1], DC = [0, 1, 1, 1, 0, -1, -1, -1];
  const LEAPS = [[-2, -1, 7], [-2, 1, 1], [-1, 2, 1], [1, 2, 3], [2, 1, 3], [2, -1, 5], [1, -2, 5], [-1, -2, 7]];
  const row = s => s / W | 0, col = s => s % W, gap = (a, b) => Math.max(Math.abs(row(a) - row(b)), Math.abs(col(a) - col(b)));
  const rooms = MAPS.map(map => {
    if (!map) return null; const open = [], cells = [], near = [], dist = [], see = [], fly = [];
    for (let s = 0; s < N; s++) { open.push(map[row(s)][col(s)] === "."); if (open[s]) cells.push(s); }
    for (let s = 0; s < N; s++) near.push(DR.map((y, d) => { const r = row(s) + y, c = col(s) + DC[d]; return open[s] && r >= 0 && c >= 0 && r < H && c < W && open[r * W + c] ? r * W + c : -1; }));
    for (let s = 0; s < N; s++) {
      const D = new Uint8Array(N).fill(30), V = new Uint8Array(N); dist.push(D); see.push(V); fly.push(open[s] ? cells.filter(t => t !== s && gap(s, t) <= 3) : []); if (!open[s]) continue;
      D[s] = 0; const q = [s]; for (const a of q) for (const t of near[a]) if (t >= 0 && D[t] === 30) { D[t] = D[a] + 1; q.push(t); }
      for (const t of cells) { // a straight look from s to t: stone stops it, pieces don't
        const dr = row(t) - row(s), dc = col(t) - col(s); let clear = 1;
        for (let i = 1; i < 40 && clear; i++) { const y = row(s) + dr * i / 40, x = col(s) + dc * i / 40, a = Math.round(y), b = Math.round(x); if (Math.abs(y - a) <= .46 && Math.abs(x - b) <= .46 && !open[a * W + b]) clear = 0; }
        V[t] = clear;
      }
    }
    return { map, open, cells, near, dist, see, fly };
  });
  // far: how many squares the brother may go from the throne. sun: turns until sunset. depth: turns he looks ahead. slack: how much worse than his best a move may be.
  // men: how many shadows at once, rise: a new one every so many turns, walk: they step every so many turns.
  // What the plan says for each stage, then what changes by level (Dec 28). fade, reach, moon: how the gold shrinks. rise, walk: how often a shadow rises and steps. daze, tire: how long a struck raven stays away. kick, shove: how many squares a hit knocks the uncle back. kstun: the turns he misses, flat on the floor.
  const ROOM = { step: 1, bow: 2, turns: 2, sword: 1, gray: 1, shy: 1, shoot: 6, sun: 9999, men: 0, rise: 9, walk: 1, ass: 2, fade: 2, reach: 7, moon: 3, kick: 2, kstun: 1 };
  const ROOF = { step: 1, bow: 2, turns: 2, sword: 1, gray: 1, shy: 1, fade: 1, reach: 2, moon: 2, torch: 0, two: 1, men: 3, snatch: 1, edge: 1, daze: 2, tire: 2, rise: 4, walk: 1, kick: 2, shove: 2, kstun: 1 };
  const LEVELS = {
    easy: [null, { ...ROOM, far: 3, depth: 1, slack: 140 }, { ...ROOF, men: 2, rise: 7, walk: 2, daze: 4, depth: 1, slack: 140 }],
    medium: [null, { ...ROOM, far: 4, depth: 2, slack: 100 }, { ...ROOF, depth: 3, slack: 95 }],
    hard: [null, { ...ROOM, far: 5, depth: 2, slack: 30 }, { ...ROOF, reach: 1, moon: 1, depth: 3, slack: 0 }],
    impossible: [null, { ...ROOM, far: 5, depth: 3, slack: 40 }, { ...ROOF, reach: 1, moon: 1, rise: 3, daze: 1, depth: 3, slack: 0 }] };
  let L = LEVELS.medium[1], STAGE = 1, open, cells, near, dist, see, fly, LIGHT = 2, FAR = 5;
  const level = (l, stage = 1) => { STAGE = stage; L = typeof l === "string" ? LEVELS[l][stage] : l; ({ open, cells, near, dist, see, fly } = rooms[stage]); LIGHT = stage === 1 ? 2 : L.torch ?? 0; FAR = stage === 1 ? L.far : 20; };
  level("medium", 1);
  const SHADOWS = [null, [3 * W + 3, 3 * W + 7, 5 * W + 5], [4 * W + 3, 4 * W + 7, 6 * W + 2]];
  const start = () => {
    const g = { pos: new Int16Array(P).fill(-1), at: new Int8Array(N).fill(-1), stun: new Int8Array(P), face: 0, turn: 0, rest: 0, down: 0, home: 0, sun: 0, up: 0, imm: 0, took: -1, own: 0, wait: 0, lit3: 0, lit4: 0, lamp: 0, has: 0, hits: 0, sat: 0, seal: L.seal ? 1 : 0 };
    (STAGE === 1 ? [7 * W + 4, 8 * W + 6, 8 * W + 5, 11 * W + 5, L.seats ? L.queen || 3 * W + 6 : W + 6, 2 * W + 5] : [10 * W + 5, 10 * W + 7, 10 * W + 3, -1, -1, 4 * W + 5, 10 * W + 8, 4 * W + 6]).forEach((s, p) => { g.pos[p] = L.two && p === 2 || L.birds === 0 && (p === 6 || p === 7) || L.birds === 1 && p === 7 ? -1 : s; }); // birds: 0 none, 1 only the hawk
    for (let i = 0; i < (L.dusk ? 0 : L.men); i++) g.pos[8 + i] = SHADOWS[STAGE][i]; if (L.ass) g.pos[11] = STAGE === 1 ? 4 * W + 9 : 5 * W + 8; if (L.ass > 1) g.pos[13] = STAGE === 1 ? 4 * W + 1 : 5 * W + 2; if (L.post && STAGE === 1) { g.pos[11] = 2 * W + 7; if (L.ass > 1) g.pos[13] = 2 * W + 3; } if (L.nec) g.pos[12] = STAGE === 1 ? 2 * W + 3 : 3 * W + 4; g.pos.forEach((s, p) => { if (s >= 0) g.at[s] = p; }); for (const p of [3, 4]) if (g.pos[p] >= 0 && floor(g, g.pos[p]) > 0) g.own |= 1 << p; return g;
  };
  const copy = g => ({ pos: g.pos.slice(), at: g.at.slice(), stun: g.stun.slice(), face: g.face, turn: g.turn, rest: g.rest, down: g.down, home: g.home, sun: g.sun, up: g.up, imm: g.imm, took: g.took, own: g.own, wait: g.wait, lit3: g.lit3, lit4: g.lit4, lamp: g.lamp, has: g.has, hits: g.hits, sat: g.sat, seal: g.seal });
  /** Whose is square s? Above 0 the light is closer, below 0 the dark, 0 exactly in between. */
  const side = (s, light, dark) => { const r = row(s), c = col(s); return (row(dark) - r) ** 2 + (col(dark) - c) ** 2 - (row(light) - r) ** 2 - (col(light) - c) ** 2; };
  // fade: the sun sets, so his gold floor reaches one square less far every so many turns, from `reach` down to `moon`
  const reach = g => L.fade ? Math.max(L.moon ?? 1, (L.reach || 7) - Math.floor(g.sun / L.fade)) : 99;
  const floor = (g, s) => { if (LIGHT < 0 || g.pos[LIGHT] < 0) return -1; const z = g.lamp ? MANTLE : g.pos[LIGHT]; if (L.gray) { const a = gap(s, z), b = gap(s, g.pos[5]), r = reach(g); return a > r + L.gray || b < a && a - b >= L.gray ? -1 : a <= r && b - a >= L.gray ? 1 : 0; } return gap(s, z) > reach(g) ? -1 : Math.sign(side(s, z, g.pos[5])); }; // gray: the band where they meet, whoever stands there stays whatever they were
  const owner = (g, p) => g.sat & 1 << p ? 1 : p < 3 || p === 6 ? 1 : p > 4 ? -1 : (p === 3 ? g.lit3 : g.lit4) ? 1 : L.late || L.gray ? g.own & 1 << p ? 1 : -1 : floor(g, g.pos[p]);
  const guarded = (g, t, d) => { const x = ((d + 4) % 8 - g.face + 8) % 8; return g.at[t] === 0 && (x <= 1 || x === 7); };
  /** Is an enemy bird right beside him? Then he can only go one square, and nobody shoots or jumps. */
  const slowed = (g, p) => { if (p > 5 && p < 11) return false; if (p === 5 && g.has) return true; const b = owner(g, p) > 0 ? 7 : 6; return g.pos[b] >= 0 && !g.stun[b] && gap(g.pos[p], g.pos[b]) === 1; };
  const limit = s => gap(s, THRONE) > FAR ? gap(s, THRONE) - 1 : FAR;
  const SEAT = [14, 18], count = g => (g.sat >> 3 & 1) + (g.sat >> 4 & 1);
  const LINE = [27, 38, 49, 60, 71, 15, 25, 35, 45, 55, 17, 29, 41, 53, 65]; // the squares with a straight look at the mantle
  const beside = s => s >= 0 && STAGE === 1 && gap(s, THRONE) === 1;
  // A move: p who, to where he ends up, hit whom he takes or strikes (-1 nobody), d which way, k 0 move, 1 burst, 2 shot.
  function moves(g, caps) {
    const out = [], me = g.turn ? -1 : 1, w = []; for (let p = 0; p < P; p++) w.push(g.pos[p] < 0 ? 0 : owner(g, p));
    // 0 no, 1 empty, 2 he takes it and stands there, 3 he strikes somebody who only goes down on a knee, and stays in front of him
    let shot = false; const land = (t, d, p) => { if (t < 0) return 0; const q = g.at[t]; if (q < 0 || q === p) return 1; if (w[q] !== -me) return 0; if (q === 5 && L.combo) return p === 0 && g.stun[5] || p === 1 && !g.stun[5] && !g.imm && shot ? 3 : 0; if (q === 5 && g.imm) return 0; if (g.sat & 1 << q) return 0; if (q > 5) return 2; if (q < 3) return guarded(g, t, d) ? 0 : 2; return g.stun[q] ? 0 : 3; };
    const add = (p, to, hit, k, d) => { if (!caps || hit >= 0) out.push({ p, to, hit, k, d }); };
    for (let p = 0; p < P; p++) {
      if (p === 8) p = 11; // the shadows walk by themselves
      if (w[p] !== me || g.stun[p] || g.sat & 1 << p) continue; const s = g.pos[p];
      if (p > 10) { lone(g, p, s, land, add, caps); continue; }
      if (p === 6 && L.snatch) { if (g.has) { for (const t of near[s]) if (t >= 0 && g.at[t] < 0) add(p, t, -1, 0, 0); continue; } const b = g.pos[5]; if (fly[s].includes(b)) for (const t of cells) if (g.at[t] < 0 && gap(t, b) === 2) out.push({ p, to: t, hit: -1, k: 6, d: 0 }); }
      if (L.face && p > 5 && p < 8) for (const h of p === 6 ? [5] : [0, 1]) if (g.pos[h] >= 0 && !g.stun[h] && !(h === 5 && g.imm) && fly[s].includes(g.pos[h])) out.push({ p, to: s, hit: -1, k: 7, d: h });
      if (p > 5) { for (const t of fly[s]) { const q = g.at[t]; if (q < 0) add(p, t, -1, 0, 0); else if (q > 5 && q < 8 && w[q] === -me) add(p, t, q, 0, 0); } continue; }
      if (slowed(g, p)) { for (let d = 0; d < 8; d++) { if ((p === 2 && !L.step || p === 5) && !(d & 1)) continue; const a = near[s][d]; if (a < 0 || p === 5 && gap(a, THRONE) > limit(s)) continue; const x = land(a, d, p); if (x) add(p, x === 3 ? s : a, x > 1 ? g.at[a] : -1, 0, d); } continue; }
      if (p === 0 || p === 3) for (let d = 0; d < 8; d++) { // two steps; taking or striking somebody on the first one leaves only an empty square, or the way back, for the second
        const a = near[s][d], x = land(a, d, p); if (!x) continue; if (x === 3) { add(p, s, g.at[a], 0, d); continue; }
        const h = x === 2 ? g.at[a] : -1; add(p, a, h, 0, d);
        for (let e = 0; e < 8; e++) { const t = near[a][e]; if (t < 0) continue; if (t === s) { if (p === 0 || h >= 0) add(p, s, h, 0, e); continue; } const y = land(t, e, p); if (L.sword && p === 0 && h < 0 && y === 1 && t !== s) { const u = near[t][e]; if (u >= 0 && u !== s && g.at[u] >= 0 && land(u, e, p) > 1) add(p, t, g.at[u], 0, e); } if (!y || h >= 0 && y > 1) continue; if (y === 3) add(p, a, g.at[t], 0, e); else add(p, t, h >= 0 ? h : y === 2 ? g.at[t] : -1, 0, e); }
      }
      if (p === 0 && L.boots) for (const [y, x, d] of LEAPS) { const r = row(s) + y, c = col(s) + x; if (r < 0 || c < 0 || r >= H || c >= W || !open[r * W + c]) continue; const t = r * W + c, z = land(t, d, p); if (z) add(p, z === 3 ? s : t, z > 1 ? g.at[t] : -1, 0, d); }
      if (p === 0 || p === 3) continue;
      if (p === 1) for (let d = 0; d < 8; d++) {
        const a = near[s][d], x = land(a, d, p); if (x) add(p, x === 3 ? s : a, x > 1 ? g.at[a] : -1, 0, d); if (a < 0) continue;
        if (d & 1 || L.bow) { let t = a; for (let i = 0; i < (L.bow === 2 ? 12 : 2); i++) { t = near[t][d]; if (t < 0) break; if (g.at[t] >= 0) { shot = true; const y = land(t, d, p); shot = false; if (y > 1) add(p, s, g.at[t], 2, d); if (L.bow === 2) break; } } }
        if (!(d & 1)) { const t = near[a][d]; if (t >= 0 && land(t, d, p) === 1) add(p, t, -1, 0, d); }
      }
      else for (let d = 0; d < 8; d++) for (let t = s, last = s; ;) { // the queen every square, the Wizard and the brother straight only every second one
        t = near[t][d]; if (t >= 0 && p !== 4 && !(d & 1)) t = near[t][d]; if (t < 0 || p === 5 && gap(t, THRONE) > limit(s)) break;
        const x = land(t, d, p); if (!x) break; if (x === 3) { add(p, last, g.at[t], 0, d); break; } add(p, t, x === 2 ? g.at[t] : -1, 0, d); if (x !== 1) break; last = t;
      }
      if (p === 2 && L.step) for (let d = 0; d < 8; d += 2) { const a = near[s][d], x = land(a, d, p); if (x) add(p, x === 3 ? s : a, x > 1 ? g.at[a] : -1, 0, d); }
    }
    if (me > 0 && g.lamp && !g.stun[1]) { const s = g.pos[1]; if (L.shoot > 1 ? gap(s, MANTLE) <= L.shoot && see[s][THRONE] : clear(g, s)) out.push({ p: 1, to: s, hit: -1, k: 5, d: 0 }); }
    if (me > 0 && g.seal && !g.stun[1] && !slowed(g, 1)) { const s = g.pos[1], y = row(s), x = col(MANTLE) - col(s); if (L.seal > 1) { if (gap(s, MANTLE) <= L.seal && see[s][THRONE]) out.push({ p: 1, to: s, hit: -1, k: 4, d: 0 }); } else if (!x || Math.abs(x) === y) { let t = s, ok = true; while (ok && row(t) > 1) { t += -W + Math.sign(x); ok = open[t] && g.at[t] < 0; } if (ok) out.push({ p: 1, to: s, hit: -1, k: 4, d: 0 }); } }
    if (me > 0 && !caps && bursts(g).length) out.push({ p: 2, to: g.pos[2], hit: -1, k: 1, d: 0 });
    return out;
  }
  /** The Assassin creeps 1 square, but strikes from 3 steps away, the same way as in Dungeon Raid. The Necromancer steps 1 square diagonally. */
  function lone(g, p, s, land, add, caps) {
    if (L.post && p !== 12 && !g.stun[p] && ![0, 1, 2].some(h => g.pos[h] >= 0 && gap(g.pos[h], s) <= L.post)) return; // at his post until somebody comes close
    if (p === 12) { for (let d = 1; d < 8; d += 2) { const x = land(near[s][d], d, p); if (x) add(p, x === 3 ? s : near[s][d], x > 1 ? g.at[near[s][d]] : -1, 0, d); } return; }
    for (let d = 0; d < 8; d++) { const a = near[s][d]; if (a >= 0 && g.at[a] < 0) add(p, a, -1, 0, d); }
    if (slowed(g, p)) return; const hit = new Set(), bend = (x, y) => { const d = Math.abs(x - y); return d <= 2 || d >= 6; };
    // exactly three quick steps, never all in one line, never a sharp turn back, never past a hero he isn't striking
    const free = (a, t) => g.at[a] < 0 && !near[a].some(u => u >= 0 && u !== t && g.at[u] >= 0 && g.at[u] < 3);
    for (let h = 0; h < 3; h++) { const t = g.pos[h]; if (t < 0 || gap(s, t) > 3 || gap(s, t) < 2) continue;
      for (let d = 0; d < 8 && !hit.has(h); d++) { const a = near[s][d]; if (a < 0 || a === t || !free(a, t)) continue; for (let e = 0; e < 8 && !hit.has(h); e++) { const b = near[a][e]; if (b < 0 || b === s || b === t || !bend(d, e) || !free(b, t)) continue; const f = near[b].indexOf(t); if (f < 0 || !bend(e, f) || d === e && e === f || guarded(g, t, f)) continue; hit.add(h); add(p, t, h, 0, f); } } }
  }
  /** Whom the Wizard's burst would stun now. The brother shrugs it off. */
  /** Has she a clear straight or diagonal line to the mantle? Anybody in between is in the way. */
  function clear(g, s) { const x = col(MANTLE) - col(s), y = row(s); if (x && Math.abs(x) !== y) return false; for (let t = s - W + Math.sign(x); row(t) > 0; t += -W + Math.sign(x)) if (!open[t] || g.at[t] >= 0) return false; return true; }
  /** pin: the sword only finishes him while the hawk is beside him. */
  const pinned = g => g.pos[6] >= 0 && !g.stun[6] && gap(g.pos[6], g.pos[5]) === 1;
  function bursts(g) { const z = g.pos[2], out = []; if (z < 0 || g.rest) return out; for (const q of [3, 4, 7, 8, 9, 10, 11, 12, 13]) { const s = g.pos[q]; if (s >= 0 && !g.stun[q] && gap(z, s) <= 4 && see[z][s] && owner(g, q) < 0) out.push(q); } return out; }
  /** A struck bird isn't lost: it's back beside the princess, or beside the brother. */
  function flyHome(g, b) { const o = g.pos[b === 6 ? 1 : 5]; let best = -1, k = 999; if (o >= 0) for (const t of cells) if (g.at[t] < 0) { const x = gap(t, o) * 4 + (row(t) !== row(o)) + (col(t) !== col(o)); if (x < k) { k = x; best = t; } } g.pos[b] = best; if (best >= 0) g.at[best] = b; }
  function play(g, m) { // on g itself
    g.took = -1; const his = g.turn;
    if (his && (!m || m.p === 5 || L.kstun) && !g.stun[5]) g.imm = 0; // with kstun he lies there for one turn of theirs and one of yours, then gets up
    if (m && (m.hit === 6 || !his && m.p === 6 && m.k === 6)) g.has = m.hit === 6 ? 0 : 1; if (m && m.k === 7) { g.stun[m.d] = m.d === 5 ? 2 : 1; if (m.d === 5) g.imm = 1; g.at[g.pos[m.p]] = -1; g.pos[m.p] = -1; flyHome(g, m.p); g.stun[m.p] = 2; } else if (m && m.k === 5) g.home = 1; else if (m && m.k === 4) g.seal = 0; else if (m && m.k === 1) { for (const q of bursts(g)) g.stun[q] = 2; g.rest = 11; }
    else if (m) {
      const f = g.pos[m.p], q = m.hit; let bird = -1;
      if (q === 5) { if (STAGE === 2 && m.p === 0 && !g.seal && (!L.pin || pinned(g)) && (!L.snatch || g.has) && (L.face !== 1 || L.snatch || g.stun[5])) { const a = L.edge ? near[g.pos[5]][m.d] : -1; if (!L.edge || (L.edge === 1 ? rim(g.pos[5]) : off(g.pos[5], m.d))) g.down = 1; else { let n = 0; for (let t; n < (L.shove || 1) && (t = near[g.pos[5]][m.d]) >= 0 && g.at[t] < 0; n++) { g.at[g.pos[5]] = -1; g.pos[5] = t; g.at[t] = 5; } g.stun[5] = n ? L.kstun || 0 : 1; if (L.kstun) g.imm = 1; } } else if (L.kick) { let n = 0; for (let a; n < L.kick && (a = near[g.pos[5]][m.d]) >= 0 && g.at[a] < 0; n++) { g.at[g.pos[5]] = -1; g.pos[5] = a; g.at[a] = 5; } g.stun[5] = n ? L.kstun || 0 : Math.max(1, L.kstun || 0); if (g.stun[5]) g.imm = 1; } else { if (STAGE === 2 && m.k === 2) g.seal = 0; g.stun[5] = L.combo || 2; g.imm = 1; } } else if ((q === 3 || q === 4) && !his && (L.turns && m.k === 2 || L.blade && m.p === 0)) { if (q === 3) g.lit3 = (L.turns || L.blade) + 1; else g.lit4 = (L.turns || L.blade) + 1; } else if (q === 3 || q === 4) g.stun[q] = his ? 3 : 2; else if (q >= 0) { g.at[g.pos[q]] = -1; g.pos[q] = -1; if (q === 6 || q === 7) bird = q; }
      if (m.to !== f) { g.at[f] = -1; g.at[m.to] = m.p; g.pos[m.p] = m.to; } if (m.p === 0) g.face = m.d; if (bird > 0 && !(bird === 7 && L.daze > 50)) { flyHome(g, bird); if (bird === 7 && L.daze) { g.stun[7] = L.daze + (L.tire || 0) * g.hits; g.hits++; } } // daze: how long a struck raven is out, over 50 for good
    }
    for (let q = 8; q < 11; q++) if (g.pos[q] >= 0 && floor(g, g.pos[q]) > 0) { g.at[g.pos[q]] = -1; g.pos[q] = -1; g.stun[q] = 0; } // gold floor burns a shadow away
    if (his) {
      g.sun++; if (!L.free && !L.seats && beside(g.pos[2]) && !g.seal) g[L.shoot ? 'lamp' : 'home'] = 1; // with shoot, the prism is on the mantle now and waits for her light
      if (L.men && !g.home) shadows(g); for (let p = 0; p < P; p++) if (g.stun[p]) g.stun[p]--; if (g.rest) g.rest--; if (g.lit3) g.lit3--; if (g.lit4) g.lit4--;
    }
    if (L.gray) for (const p of [3, 4]) { if (g.pos[p] < 0) continue; const f = floor(g, g.pos[p]); if (f > 0) g.own |= 1 << p; else if (f < 0) g.own &= ~(1 << p); } else if (L.late) for (const p of [3, 4]) { if (g.pos[p] < 0) continue; const b = 1 << p, f = floor(g, g.pos[p]); if (!f || f > 0 === !!(g.own & b)) g.wait &= ~b; else if (g.wait & b || L.late === 2 && f > 0) { g.own ^= b; g.wait &= ~b; } else g.wait |= b; }
    if (L.seats && STAGE === 1 && !his) { if (m && (m.p === 3 || m.p === 4) && SEAT.includes(m.to) && m.to === g.pos[m.p] ) g.sat |= 1 << m.p; } if (L.seats && STAGE === 1 && (L.stay ? his : !his) && count(g) === 2 && beside(g.pos[2])) g.home = 1; if (L.dash && !his && STAGE === 1 && beside(g.pos[2])) g.home = 1; if (L.free && STAGE === 1 && (his || L.now)) { if ([3, 4].every(p => g.pos[p] >= 0 && floor(g, g.pos[p]) > 0) && (!L.near || gap(g.pos[3], g.pos[4]) <= 1)) { if (++g.has >= (L.hold || 1)) g.home = 1; } else g.has = 0; } g.turn ^= 1; return g;
  }
  /** After his turn every shadow steps toward the nearest hero, never onto gold, and takes a hero it reaches. Then a new one may rise beside the brother. */
  function shadows(g) {
    if (g.sun % L.walk === 0) for (let q = 8; q < 11; q++) {
      const s = g.pos[q]; if (s < 0 || g.stun[q]) continue; let best = -1, k = 99;
      for (let d = 0; d < 8; d++) { const a = near[s][d]; if (a < 0 || floor(g, a) > (L.shy ? -1 : 0)) continue; const o = g.at[a]; const own = L.turnon && g.has; if (own && o === 5) { g.down = 1; return; } if (o >= 0 && (o > 2 || own || guarded(g, a, d))) continue; let x = own ? dist[a][g.pos[5]] : 99; if (!own) for (let p = 0; p < 3; p++) if (g.pos[p] >= 0) x = Math.min(x, dist[a][g.pos[p]]); if (x < k) { k = x; best = a; } }
      if (best >= 0) { const o = g.at[best]; if (o >= 0) { g.pos[o] = -1; g.took = o; } g.at[s] = -1; g.at[best] = q; g.pos[q] = best; }
    }
    if (!g.has && ++g.up >= L.rise && !(L.dusk > g.sun)) for (let q = 8; q < 8 + L.men; q++) if (g.pos[q] < 0) { for (let d = 0, o = L.nec && g.pos[12] >= 0 && !g.stun[12] ? 12 : 5; d < 8; d++) { const a = near[g.pos[o]][(d * 3 + 1) % 8]; if (a >= 0 && g.at[a] < 0 && floor(g, a) <= 0) { g.pos[q] = a; g.at[a] = q; g.stun[q] = 0; break; } } g.up = L.nec && g.pos[12] >= 0 ? L.rise >> 1 : 0; break; }
  }
  const off = (s, d) => { const r = row(s) + DR[d], c = col(s) + DC[d]; return near[s][d] < 0 && (r <= 3 || r >= 11 || c <= 1 || c >= 9); }, rim = s => [0, 1, 2, 3, 4, 5, 6, 7].some(d => off(s, d)); // rim: the roof ends beside him, off: in just that direction
  const left = g => L.sun - g.sun, dead = g => g.pos[0] < 0 || g.pos[1] < 0 || !L.two && g.pos[2] < 0; // two: the Wizard stays downstairs with the prism
  const over = g => dead(g) ? -1 : g.down || g.home ? 1 : STAGE === 1 && g.sun >= L.sun ? -1 : 0;
  /** The heroes somebody of his could take next turn, shadows included as far as they can already reach. */
  const danger = g => { const z = copy(g); z.turn = 1; const out = new Set(moves(z, true).filter(m => m.hit >= 0 && m.hit < 3).map(m => m.hit)); if (L.men && (g.sun + 1) % L.walk === 0) { const y = copy(g); y.sun++; y.up = -9; shadows(y); for (let p = 0; p < 3; p++) if (y.pos[p] < 0 && g.pos[p] >= 0) out.add(p); } return out; };
  // ---- thinking
  const WIN = 1e5; let hist = null;
  function score(g) {
    const b = g.pos[5], z = L.two ? g.pos[1] : g.pos[2]; let v = 720; if (!g.rest) v += 25;
    if (STAGE === 1) { const d = gap(z, MANTLE); if (L.seats) { const k = g.pos[3], q = g.pos[4], n = count(g), D = (p, t) => dist[p][t]; let a = 0; if (!n) a = Math.min(D(k, 14) + D(q, 18), D(k, 18) + D(q, 14)); else if (n === 1) { const p = g.sat & 8 ? q : k; a = D(p, g.at[14] >= 0 && g.sat & 1 << g.at[14] ? 18 : 14); } v += n * 260 - a * 14 - gap(z, THRONE) * (2 + 10 * n); } if (L.near) v -= gap(g.pos[3], g.pos[4]) * 12; if (L.seats) { for (const p of [3, 4]) { if (g.sat & 1 << p) continue; const f = floor(g, g.pos[p]); v += f * 60 - (f > 0 ? 0 : 8 * Math.max(0, gap(z, g.pos[p]) - 1)); } } else if (!L.free) v -= d * 8 - (d === 1 ? 40 : 0); else for (const p of [3, 4]) { const f = floor(g, g.pos[p]); v += f * 60 - (f > 0 ? 0 : 8 * Math.max(0, gap(z, g.pos[p]) - 1)); } if (g.seal) { const s = g.pos[1]; let k = 9; if (L.seal > 1) k = Math.max(0, gap(s, MANTLE) - L.seal); else for (const t of LINE) k = Math.min(k, gap(s, t)); v -= 150 + k * 14; } if (L.shoot) { const s = g.pos[1]; let k = 9; if (L.shoot > 1) k = Math.max(0, gap(s, MANTLE) - L.shoot); else for (const t of LINE) k = Math.min(k, gap(s, t)); v += (g.lamp ? 250 : 0) - k * (g.lamp ? 40 : 14); } for (let p = 3; p < 5; p++) { if (g.sat & 1 << p) { v += p === 4 ? 140 : 80; continue; } const o = owner(g, p), w = (p === 4 ? 140 : 80) * (g.stun[p] ? .5 : 1); if (L.eager && (p === 3 ? g.lit3 : g.lit4)) v += w * 1.6 - Math.min(dist[g.pos[p]][14], dist[g.pos[p]][18]) * 6; else if (p === 3 ? g.lit3 : g.lit4) v += floor(g, g.pos[p]) * w * .5 + w * .25; else v += o * w; if (o > 0) v -= dist[g.pos[p]][b] * 6; else if (o < 0) v += dist[g.pos[p]][z] * 5; } }
    else { if (g.seal) v -= 150; if (g.has) v += 300; if (L.edge && !rim(b)) v -= 60; if (L.turnon && g.has) for (let q = 8; q < 11; q++) if (g.pos[q] >= 0) v -= dist[g.pos[q]][b] * 12; v += dist[b][z] * 30; const h = gap(g.pos[6], b), r = gap(g.pos[7], z); v -= h * 5 + (h === 1 ? 0 : L.pin ? 70 : 25); v += r * 5 + (r === 1 ? 0 : 25); }
    v -= (dist[g.pos[0]][b] + dist[g.pos[1]][b]) * 6;
    for (let q = 8; q < 11; q++) if (g.pos[q] >= 0) { const D = dist[g.pos[q]]; v += 4 * Math.min(D[g.pos[0]], D[g.pos[1]], D[z]) - 35; }
    for (let q = 11; q < P; q++) if (g.pos[q] >= 0) { const D = dist[g.pos[q]]; v += (q !== 12 ? 6 : 0) * Math.min(D[g.pos[0]], D[g.pos[1]], D[z]) - 60; }
    return v;
  }
  const VALUE = [700, 700, 4000, 250, 300, 5000, 60, 60, 455, 455, 455, 700, 500, 700], gain = m => m.hit < 0 ? m.k === 1 ? 150 : m.k === 4 ? 400 : m.k === 5 ? 9000 : m.k === 6 ? 600 : m.k === 7 ? 200 : 0 : VALUE[m.hit];
  const order = l => { for (const m of l) m.o = gain(m) * 1000 + Math.min(hist[m.p * N + m.to], 9e5); return l.sort((a, b) => b.o - a.o); };
  function quiet(g, a, b, ply, n) {
    const o = over(g); if (o) return (g.turn ? -o : o) * (WIN - ply); let best = g.turn ? -score(g) : score(g); if (best >= b || !n) return best; if (best > a) a = best;
    for (const m of order(moves(g, true))) { const x = -quiet(play(copy(g), m), -b, -a, ply + 1, n - 1); if (x > best) { best = x; if (x > a) a = x; if (a >= b) break; } } return best;
  }
  function search(g, d, a, b, ply) {
    const o = over(g); if (o) return (g.turn ? -o : o) * (WIN - ply); if (d <= 0) return quiet(g, a, b, ply, 4);
    const l = order(moves(g)); if (!l.length) return -search(play(copy(g), null), d - 1, -b, -a, ply + 1); let best = -1e9, first = true;
    for (const m of l) {
      const z = play(copy(g), m); let x; if (first) x = -search(z, d - 1, -b, -a, ply + 1); else { x = -search(z, d - 1, -a - 1, -a, ply + 1); if (x > a && x < b) x = -search(z, d - 1, -b, -a, ply + 1); } first = false;
      if (x > best) { best = x; if (x > a) a = x; if (a >= b) { if (!gain(m)) hist[m.p * N + m.to] += d * d; break; } }
    } return best;
  }
  const key = g => g.pos.join() + "|" + g.stun.join() + g.turn + g.own + "s" + g.sat + g.lamp + g.has + (L.tire ? g.hits : 0) + reach(g);
  /** Picks a move. seen: how often each position has been on the board, so nobody goes round in circles. */
  function think(g, { depth, slack } = L, seen = {}, rnd = Math.random) {
    hist = new Int32Array(P * N); let v = order(moves(g)).map(m => ({ m, x: 0 })); if (L.wary && g.turn) { const w = v.filter(e => e.m.p < 3 || e.m.p > 4 || e.m.hit >= 0 && e.m.hit < 3 || floor(g, e.m.to) <= 0); if (w.length) v = w; } if (!v.length) return null;
    for (let d = 1; d <= depth; d++) {
      let a = -1e9; for (const e of v) { const z = play(copy(g), e.m); e.x = -search(z, d - 1, -1e9, a < -9e8 ? 1e9 : -(a - slack - 1), 1) - 45 * (seen[key(z)] || 0); if (e.x > a) a = e.x; }
      v.sort((p, q) => q.x - p.x); if (Math.abs(v[0].x) > WIN - 100) break;
    }
    const top = v[0].x, ok = v.filter(e => e.x >= top - slack), odds = ok.map(e => slack ? Math.exp((e.x - top) * 2.5 / slack) : 1); let r = rnd() * odds.reduce((p, q) => p + q, 0);
    for (let i = 0; i < ok.length; i++) if ((r -= odds[i]) <= 0) return ok[i].m; return ok[0].m;
  }
  return { MAPS, rim, off, W, H, N, P, THRONE, MANTLE, reach, LEVELS, level, start, dead, copy, side, floor, owner, slowed, beside, moves, bursts, play, over, danger, left, think, key, row, col, gap, isOpen: s => open[s], get FAR() { return FAR; }, get LIGHT() { return LIGHT; }, get STAGE() { return STAGE; }, get L() { return L; } };
}
if (typeof module !== "undefined") module.exports = castle;

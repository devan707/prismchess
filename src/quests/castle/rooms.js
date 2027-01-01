// Made from public/castle/rooms/engine.js, for the server. Keep the two the same.
// The Castle's three rooms: the rules, and what everybody in them does. No screen code.
// Yours: 0 the Warrior, 1 the princess, 2 the Wizard, 3 the king. Squares are row * WIDE + column.
// One piece of yours moves, then everybody against you does. They have no choices, so a game is the list of your moves.
function rooms() {
  const MAPS = [null,
    // $ is the key to the doors at the top. x stands for orange, w and z and the like for the stones of the gates, see STONES. y***z is the hall you have to reach.
    ["#######", "#y***z#", "###3###", "#x#...#", "#.4q.w#", "###..b#", "###1###", "#$5KW.#", "###HPa#", "#######"],
    ["###########", "####GMG####", "####...####", "#####3#####", "#D.......D#", "#..#...#..#", "#.........#", "#x...#...y#", "#.........#", "#..##...#.#", "#D.......D#", "#...HKP...#", "#....W....#", "###########"],
    ["###########", "#...1.2...#", "#.........#", "#..#...#..#", "#.s.....s.#", "#....s....#", "#..#...#..#", "#.........#", "#.........#", "#..#.K.#..#", "#...HWP...#", "###########"]];
  // Which stones hold which gate up. all: every one of them at once. both: two half stones, up while both are held. late: stays up a few turns after somebody steps on its stone, held or not.
  const STONES = [null, [{ gate: "1", on: "ab" }, { gate: "3", on: "y", both: "xq" }, { gate: "4", on: "w" }, { gate: "5", on: "z", late: true }], [{ gate: "3", on: "xy", all: true }], []];
  // The first room on Easy: no side cell, and one whole orange stone in place of the two halves.
  const EASY = { map: ["#######", "#y***z#", "###3###", "###...#", "###q..#", "###..b#", "###1###", "#$5KW.#", "###HPa#", "#######"], stones: [{ gate: "1", on: "ab" }, { gate: "3", on: "yq" }, { gate: "5", on: "z", late: true }] };
  // An arrow slit in the wall beside square `at`, shooting in direction d.
  const SLITS = [null, [{ at: [4, 5], d: 6 }], [], []];
  // late: how many turns the late gate stays up. keeps: it stays up for good once somebody has the key. over: whoever loses starts at the first room.
  // tall: barrels stop the burst, as they did until January 1. Only for wins from before, see castle/check.ts.
  // every: he whistles every so many turns. most: hounds at once. rush: how many kennels open when his gate goes up. yard: what is different in the courtyard only. kneel: how long the burst keeps them down. down: how many turns a doorkeeper stays down. soldiers: how many. bones: how long they stay down.
  const LEVELS = { easy: { name: "easy", keeps: true, late: 5, every: 6, most: 2, rush: 1, kneel: 3, rest: 6, down: 7, soldiers: 2, bones: 7 }, medium: { name: "medium", late: 3, every: 5, most: 3, rush: 2, yard: { kneel: 3 }, down: 5, soldiers: 3, bones: 6 }, hard: { name: "hard", late: 2, every: 4, most: 4, rush: 2, rest: 14, down: 3, soldiers: 5, bones: 4 } };
  const DR = [-1, -1, 0, 1, 1, 1, 0, -1], DC = [0, 1, 1, 1, 0, -1, -1, -1], LIGHT = 2, SLOTS = 8;
  const NOBODY = 0, HOUND = 1, MASTER = 2, KEEPER = 3, SOLDIER = 4, GUARD = 5, SLIT = 6, KING = 99;
  const FACE = 4, DARK = 5, FRESH = 6, KNEE = 7, WOKE = 8, REST = 9, TURN = 10, OVER = 11, WHO = 12, BY = 13, WHISTLE = 14, CALLS = 15, E = 19, SIZE = 6, RUSHED = 16, KEY = 17, LATE = 18; // KEY: 1 + who has it, LATE: turns the late gate is still up. An enemy: what, square, armed (2 just came in), facing, down, stunned
  const lay = (map, no, marks) => {
    if (!map) return null; const H = map.length, W = map[0].length, N = H * W, open = new Uint8Array(N), cells = [], gateAt = new Int8Array(N).fill(-1), spots = {}, row = s => s / W | 0, col = s => s % W;
    const gates = marks.map((g, i) => ({ ...g, i }));
    for (let s = 0; s < N; s++) { const ch = map[row(s)][col(s)]; if (ch === "#") continue; open[s] = 1; cells.push(s); (spots[ch] ??= []).push(s); const i = no < 3 ? gates.findIndex(g => g.gate === ch) : -1; if (i >= 0) { gateAt[s] = i; gates[i].s = s; } }
    for (const g of gates) { g.stones = [...g.on].map(c => spots[c][0]); g.halves = [...g.both ?? ""].map(c => spots[c][0]); }
    const step = (s, d) => { const r = row(s) + DR[d], c = col(s) + DC[d]; return r >= 0 && c >= 0 && r < H && c < W && open[r * W + c] ? r * W + c : -1; }, near = [], spread = [], gap = (a, b) => Math.max(Math.abs(row(a) - row(b)), Math.abs(col(a) - col(b)));
    // the only way through a gate is straight across it. Light spreads round corners and through bars.
    for (let s = 0; s < N; s++) { near.push(new Int16Array(8).fill(-1)); spread.push(new Int16Array(8).fill(-1)); if (open[s]) for (let d = 0; d < 8; d++) { const t = step(s, d); spread[s][d] = t; if (t >= 0 && !(d & 1 && (gateAt[s] >= 0 || gateAt[t] >= 0))) near[s][d] = t; } }
    const walk = net => { const out = []; for (let s = 0; s < N; s++) { const D = new Uint8Array(N).fill(99); out.push(D); if (!open[s]) continue; D[s] = 0; const q = [s]; for (const a of q) for (const t of net[a]) if (t >= 0 && D[t] === 99) { D[t] = D[a] + 1; q.push(t); } } return out; };
    // see: a straight look, which anything but floor stops. burst: the same for the Wizard's burst, which goes over the barrels, the cart and the well of the courtyard. Only real walls stop it.
    const low = s => no === 2 && row(s) > 3 && row(s) < H - 1 && col(s) > 0 && col(s) < W - 1, look = free => { const see = []; for (let s = 0; s < N; s++) { const V = new Uint8Array(N); see.push(V); if (open[s]) for (const t of cells) { const dr = row(t) - row(s), dc = col(t) - col(s); let clear = 1; for (let i = 1; i < 40 && clear; i++) { const y = row(s) + dr * i / 40, x = col(s) + dc * i / 40, a = Math.round(y), b = Math.round(x); if (Math.abs(y - a) <= .46 && Math.abs(x - b) <= .46 && !free(a * W + b)) clear = 0; } V[t] = clear; } } return see; }, see = look(s => open[s]), burst = look(s => open[s] || low(s));
    const den = no === 2 ? cells.filter(s => row(s) < 3) : [], hall = no === 1 ? cells.filter(s => row(s) === 1) : [];
    return { no, map, H, W, N, open, cells, gateAt, gates, spots, near, dist: walk(near), beam: walk(spread), see, burst, row, col, gap, den, hall, doors: spots.D ?? [], key: spots.$?.[0] ?? -1, slits: SLITS[no].map(({ at: [r, c], d }) => ({ s: r * W + c, d, wall: (r - DR[d]) * W + c - DC[d] })), prism: no === 3 ? 5 : -1 };
  }, made = MAPS.map((map, no) => lay(map, no, STONES[no])), simple = lay(EASY.map, 1, EASY.stones);
  let R = made[1], L = LEVELS.medium;
  const room = (no, level = "medium") => { L = typeof level === "string" ? LEVELS[level] : level; if (no === 2 && L.yard) L = { ...L, ...L.yard }; R = no === 1 && L.name === "easy" ? simple : made[no]; };
  const start = () => {
    const g = new Int16Array(E + SLOTS * SIZE), at = c => R.spots[c][0]; [at("H"), at("P"), at("W"), at("K")].forEach((s, i) => { g[i] = s; }); g[WHO] = -1; g[WHISTLE] = 1;
    const put = (i, what, s, f = 4) => { g[E + i * SIZE] = what; g[E + i * SIZE + 1] = s; g[E + i * SIZE + 3] = f; };
    if (R.no === 2) { put(0, MASTER, at("M")); R.spots.G.forEach((s, i) => put(1 + i, GUARD, s)); } if (R.no === 3) { put(0, KEEPER, at("1")); put(1, KEEPER, at("2")); const m = [R.spots.s[0], R.spots.s[1], R.spots.s[2], 2 * R.W + 2, 2 * R.W + 8]; for (let i = 0; i < L.soldiers; i++) put(2 + i, SOLDIER, m[i]); }
    return g;
  };
  const what = (g, i) => g[E + i * SIZE], place = (g, i) => g[E + i * SIZE + 1], armed = (g, i) => g[E + i * SIZE + 2], facing = (g, i) => g[E + i * SIZE + 3], down = (g, i) => g[E + i * SIZE + 4], stun = (g, i) => g[E + i * SIZE + 5];
  /** Is square s the Dark Prism's? The nearer prism wins, as in the throne room. It stands right behind the doors. */
  const purple = (z, s) => R.prism >= 0 && R.gap(s, R.prism) <= R.gap(s, z);
  /** Does the Wizard's light on z reach s? */
  const lights = (z, s) => R.beam[z][s] <= LIGHT && !purple(z, s), lit = (g, s) => lights(g[2], s);
  /** Is gate i up? skip: somebody who is on his way and doesn't count, moved: the piece that would stand on `to`. */
  const held = (g, s, skip) => { for (let i = 0; i < 4; i++) if (i !== skip && g[i] === s) return true; return false; };
  const up = (g, i, skip = -1) => { const q = R.gates[i]; if (q.late) return g[LATE] > 0 || !!L.keeps && g[KEY] > 0; if (q.halves.length && q.halves.every(s => held(g, s, skip))) return true; return q.all ? q.stones.every(s => held(g, s, skip)) : q.stones.some(s => held(g, s, skip)); };
  const toward = (a, b) => (Math.round(Math.atan2(R.col(b) - R.col(a), R.row(a) - R.row(b)) / Math.PI * 4) + 8) % 8;
  const covers = (face, d) => { const x = (d - face + 8) % 8; return x <= 1 || x === 7; };
  /** Who stands on s: 0 to 3 yours, 10 and up an enemy on his feet, -1 nobody. Bones don't count, but a doorkeeper who lies there does. */
  const on = (g, s) => { for (let i = 0; i < 4; i++) if (g[i] === s) return i; for (let i = 0; i < SLOTS; i++) if (what(g, i) && place(g, i) === s && (what(g, i) === KEEPER || !down(g, i))) return 10 + i; return -1; };
  /** Does his shield stop somebody who stands on `from` now? */
  const shielded = (g, i, from) => what(g, i) === KEEPER && covers(facing(g, i), toward(place(g, i), from));
  // A move: p who, to where he ends up, hit whom he strikes (-1 nobody, 99 the king), k 0 move, 1 burst, 2 shot, 3 wait, d which way.
  // all: also strikes his shield would stop, to find out who threatens a doorkeeper
  function moves(g, all) {
    const out = [], second = [], occ = new Int8Array(R.N).fill(-1); for (let i = 0; i < SLOTS; i++) if (what(g, i) && (what(g, i) === KEEPER || !down(g, i))) occ[place(g, i)] = 10 + i; for (let i = 0; i < 4; i++) occ[g[i]] = i;
    const add = (p, to, q, k, d) => { if (R.gateAt[to] < 0) out.push({ p, to, hit: q < 0 ? -1 : q === 3 ? KING : q - 10, k, d }); };
    for (let p = 0; p < 4; p++) {
      const s = g[p]; if (p === 3 && (g[DARK] || g[KNEE])) continue; const bars = R.gates.map(q => !up(g, q.i, p)), shut = t => R.gateAt[t] >= 0 && bars[R.gateAt[t]], go = (t, d) => { const u = R.near[t][d]; return u < 0 || shut(u) ? -1 : u; };
      // 0 no, 1 free, 2 he takes it and stands there, 3 he strikes somebody who stays where he is
      const kept = i => what(g, i) === GUARD || what(g, i) === MASTER && guarded(g);
      const land = t => { if (t < 0) return 0; const q = occ[t]; if (q < 0 || q === p) return 1; if (q < 4) return q === 3 && g[DARK] && !g[KNEE] ? 3 : 0; if (what(g, q - 10) !== KEEPER) return kept(q - 10) && !all ? 0 : 2; return down(g, q - 10) ? 0 : all || !shielded(g, q - 10, s) ? 3 : 0; };
      const hits = (t, x) => x > 1 ? occ[t] : -1;
      if (p === 0 || p === 3) for (let d = 0; d < 8; d++) {
        const a = go(s, d), x = land(a); if (!x) continue; add(p, x === 3 ? s : a, hits(a, x), 0, d); if (x > 1) {
          // Keep old move numbers intact: new attack-then-step turns go at the end.
          if (p === 0) { const mid = x === 3 ? s : a; for (let e = 0; e < 8; e++) { const t = go(mid, e); if (t < 0 || t === a && x === 3 || R.gateAt[t] >= 0 || land(t) !== 1) continue; second.push({ p, to: t, hit: hits(a, x) === 3 ? KING : hits(a, x) - 10, k: 0, d: e }); } }
          continue;
        }
        for (let e = 0; e < 8; e++) { const t = go(a, e); if (t < 0) continue; if (t === s) { if (p === 0) add(p, s, -1, 0, e); continue; } const y = land(t); if (!y) continue; add(p, y === 3 ? a : t, hits(t, y), 0, e); if (p === 0 && y === 1) { const u = go(t, e); if (u >= 0 && u !== s && occ[u] >= 0) { const z = land(u); if (z > 1) add(p, t, occ[u], 0, e); } } }
      }
      else if (p === 1) for (let d = 0; d < 8; d++) {
        const a = go(s, d), x = land(a); if (a < 0) continue; if (x) add(p, x === 3 ? s : a, hits(a, x), 0, d);
        if (!(d & 1)) { const t = go(a, d); if (t >= 0 && occ[t] < 0) add(p, t, -1, 0, d); }
        if (occ[a] < 0) { let dark = purple(g[2], a) ? 1 : 0; for (let t = go(a, d); t >= 0; t = go(t, d)) { if (purple(g[2], t) && ++dark > 1) break; if (occ[t] < 0) continue; if (occ[t] === 3 ? g[DARK] : land(t) > 1) out.push({ p, to: s, hit: occ[t] === 3 ? KING : occ[t] - 10, k: 2, d }); break; } } // her light goes out one square into the purple
      }
      else { for (let d = 0; d < 8; d++) for (let t = s, last = s; ;) { t = go(t, d); if (t >= 0 && !(d & 1)) t = go(t, d); if (t < 0) break; const x = land(t); if (!x) break; add(p, x === 3 ? last : t, hits(t, x), 0, d); if (x > 1) break; last = t; }
        for (let d = 0; d < 8; d += 2) { const a = go(s, d), x = land(a); if (x) add(p, x === 3 ? s : a, hits(a, x), 0, d); } }
    }
    if (!all) { if (bursts(g).length) out.push({ p: 2, to: g[2], hit: -1, k: 1, d: 0 }); out.push({ p: 0, to: g[0], hit: -1, k: 3, d: g[FACE] }); }
    return out.concat(second);
  }
  /** Whom the Wizard's burst would put on one knee now: everybody he can see within 4 squares, except on the Dark Prism's floor. */
  function bursts(g) { const z = g[2], out = []; if (g[REST]) return out; const sees = s => R.gap(z, s) <= 4 && (L.tall ? R.see : R.burst)[z][s] && !purple(z, s); for (let i = 0; i < SLOTS; i++) if (what(g, i) && what(g, i) !== KEEPER && !down(g, i) && !stun(g, i) && sees(place(g, i))) out.push(i); if (g[DARK] && !g[KNEE] && sees(g[3])) out.push(KING); return out; }
  /** While one of his two big hounds is on its feet beside him, nobody gets at the Houndmaster. */
  function guarded(g) { for (let i = 1; i < SLOTS; i++) if (what(g, i) === GUARD && !stun(g, i) && R.gap(place(g, i), place(g, 0)) === 1) return true; return false; }
  const turns = (g, told) => { // who has the king
    const own = g[WOKE] > 0 || lit(g, g[3]); if (own && g[DARK]) { g[DARK] = g[FRESH] = 0; told?.push(["free"]); } else if (!own && !g[DARK]) { g[DARK] = g[FRESH] = 1; told?.push(["dark"]); }
  };
  /** Plays your move and everybody else's turn, on g itself. Says what happened, in order, in `told`. mid: gets the board as it stands between the two. */
  function play(g, m, told, mid) {
    const slow = R.gates.find(q => q.late), stood = slow && held(g, slow.stones[0]);
    if (m.k === 1) { for (const i of bursts(g)) if (i === KING) g[KNEE] = 2; else { g[E + i * SIZE + 5] = L.kneel ?? 2; g[E + i * SIZE + 2] = 0; } g[REST] = (L.rest ?? 10) + 1; }
    else if (m.k !== 3) {
      if (m.hit === KING) { if (m.k === 2) g[WOKE] = 3; else g[KNEE] = 3; told?.push([m.k === 2 ? "woke" : "kneel"]); }
      else if (m.hit >= 0) { const i = m.hit, w = what(g, i); told?.push(["hit", i, w]); if (w === HOUND) g[E + i * SIZE] = NOBODY; else if (w === MASTER) { g[E + i * SIZE + 4] = 99; g[OVER] = 1; } else { g[E + i * SIZE + 4] = (w === KEEPER ? L.down : L.bones) + 1; g[E + i * SIZE + 2] = g[E + i * SIZE + 5] = 0; if (w === KEEPER && down(g, 0) && down(g, 1)) g[OVER] = 1; } }
      g[m.p] = m.to; if (m.p === 0) g[FACE] = m.d;
    }
    g[TURN]++; if (R.key >= 0 && !g[KEY]) { const p = g.slice(0, 4).indexOf(R.key); if (p >= 0 && !(p === 3 && g[DARK])) { g[KEY] = p + 1; told?.push(["key", p]); } }
    if (slow) { const was = g[LATE]; g[LATE] = L.keeps && g[KEY] ? 0 : !stood && held(g, slow.stones[0]) ? L.late ?? 3 : Math.max(0, was - 1); if (!was !== !g[LATE] && !(L.keeps && g[KEY])) told?.push([was ? "falls" : "opens"]); }
    turns(g, told);
    if (R.no === 1 && g[KEY] && !g[DARK] && [0, 1, 2, 3].every(i => R.row(g[i]) === 1)) g[OVER] = 1; if (g[OVER]) return g;
    mid?.(copy(g)); theirs(g, told, slow && !stood && slow); if (g[OVER]) return g;
    for (let i = 0; i < SLOTS; i++) if (stun(g, i)) g[E + i * SIZE + 5]--; if (g[REST]) g[REST]--; if (g[KNEE]) g[KNEE]--; if (g[WOKE]) g[WOKE]--; turns(g, told); return g;
  }
  const lose = (g, p, by, told) => { g[OVER] = -1; g[WHO] = p; g[BY] = by; told?.push(["took", p, by]); };
  /** Who of yours stands outside the light, where somebody can get at him. */
  const outside = (g, p) => (p < 3 || !g[DARK]) && !lit(g, g[p]);
  /** Could somebody beside him on s take p? The Warrior's shield covers what's in front of him and both front corners. */
  const open_ = (g, p, s) => outside(g, p) && !(p === 0 && covers(g[FACE], toward(g[0], s)));
  function theirs(g, told, slow) {
    const busy = (s, me) => { const q = on(g, s); return q >= 0 && q !== me; }, bars = R.gates.map(q => !up(g, q.i)), go = (t, d) => { const u = R.near[t][d]; return u < 0 || R.gateAt[u] >= 0 && bars[R.gateAt[u]] ? -1 : u; };
    // the king, once the dark has him: up to 2 steps after the nearest of you, and never into the light
    if (g[DARK] && !g[KNEE]) { if (g[FRESH]) g[FRESH] = 0; else for (let n = 0; n < 2; n++) {
      const s = g[3]; let best = -1, k = 99; for (let p = 0; p < 3; p++) if (R.gap(s, g[p]) === 1 && open_(g, p, s) && R.near[s].includes(g[p])) return lose(g, p, KING, told);
      for (let p = 0; p < 3; p++) if (!lit(g, g[p])) k = Math.min(k, R.dist[s][g[p]]); if (k === 99) for (let p = 0; p < 3; p++) k = Math.min(k, R.dist[s][g[p]] + 50);
      for (let d = 0; d < 8; d++) { const t = go(s, d); if (t < 0 || busy(t, 3) || lit(g, t) || R.gateAt[t] >= 0) continue; let v = 99; for (let p = 0; p < 3; p++) v = Math.min(v, R.dist[t][g[p]] + (lit(g, g[p]) ? 50 : 0)); if (v < k) { k = v; best = t; } } if (best < 0) break; g[3] = best; } }
    if (slow && !(L.keeps && g[KEY]) && held(g, slow.stones[0]) && g[LATE] < (L.late ?? 3)) { g[LATE] = L.late ?? 3; told?.push(["opens"]); } // the dark king can step on it too
    if (R.no === 1) shoot(g, told); if (R.no === 2) { kennels(g, told, busy); master(g, told, busy); guards(g, told, busy); if (!g[OVER]) pack(g, told, busy, go); } if (R.no === 3) { doorkeepers(g, told); if (!g[OVER]) soldiers(g, told, busy); }
  }
  /** The line an arrow slit shoots along, as far as nothing stops it: a closed gate, or the first of yours who stands in it. A king the dark has doesn't count. */
  function line(g, q) { const out = [], bars = R.gates.map(x => !up(g, x.i)); let who = -1; for (let t = q.s; t >= 0 && who < 0; t = R.near[t][q.d]) { if (R.gateAt[t] >= 0 && bars[R.gateAt[t]]) break; out.push(t); for (let p = 0; p < 4; p++) if (g[p] === t && !(p === 3 && g[DARK])) who = p; } return { squares: out, who, stopped: who === 0 && covers(g[FACE], (q.d + 4) % 8) }; }
  /** It shoots whoever ends a turn first in its line. The light doesn't stop it, only the Warrior's shield turned to it. */
  function shoot(g, told) { R.slits.forEach((q, i) => { if (g[OVER]) return; const { who, stopped } = line(g, q); if (who < 0) return; told?.push(["bolt", i, who, stopped]); if (!stopped) lose(g, who, SLIT, told); }); }
  /** Whenever his gate goes up, kennels open all at once, the ones nearest to somebody outside the light first. */
  function kennels(g, told, busy) {
    const u = up(g, 0) ? 1 : 0, was = g[RUSHED]; g[RUSHED] = u; if (!u || was) return; let n = 0;
    for (const d of [...R.doors].sort((a, b) => near4(g, a) - near4(g, b))) { if (n >= L.rush || busy(d, -1) || lit(g, d)) continue; let slot = 1; while (slot < SLOTS && what(g, slot)) slot++; if (slot >= SLOTS) break; g.set([HOUND, d, 2, 4, 0, 0], E + slot * SIZE); n++; }
    if (n) { g[WHISTLE] = L.every; told?.push(["rush", n]); }
  }
  const near4 = (g, d) => { let v = 99; for (let p = 0; p < 4; p++) if (outside(g, p)) v = Math.min(v, R.dist[d][g[p]]); return v; };
  /** Could one of you strike him next turn, if he stood on s? */
  const reached = (g, s) => { const was = place(g, 0); g[E + 1] = s; const yes = moves(g, true).some(m => m.hit === 0); g[E + 1] = was; return yes; };
  /** The Houndmaster keeps out of the light and out of reach. When it's time he whistles, and a hound comes out of a kennel. */
  function master(g, told, busy) {
    if (stun(g, 0)) return; const s = place(g, 0); if (g[WHISTLE]) g[WHISTLE]--;
    if (lit(g, s) || reached(g, s)) { let best = -1, k = -1e9; for (const t of R.near[s]) { if (t < 0 || R.gateAt[t] >= 0 || busy(t, 10) || lit(g, t) || reached(g, t)) continue; let v = 0; for (let p = 0; p < 4; p++) v += Math.min(6, R.dist[t][g[p]]) * (p < 2 ? 3 : 2); for (const u of R.near[t]) if (u >= 0 && !lit(g, u)) v++; if (v > k) { k = v; best = t; } } if (best >= 0) g[E + 1] = best; }
    let n = 0, slot = -1; for (let i = 1; i < SLOTS; i++) if (what(g, i)) n += what(g, i) === HOUND ? 1 : 0; else if (slot < 0) slot = i; if (g[WHISTLE] || n >= L.most || slot < 0) return;
    let best = -1, k = 1e9; for (const d of R.doors) { if (busy(d, -1) || lit(g, d)) continue; let v = 99; for (let p = 0; p < 4; p++) if (outside(g, p)) v = Math.min(v, R.dist[d][g[p]]); if (v < k) { k = v; best = d; } }
    if (best >= 0) { g.set([HOUND, best, 2, 4, 0, 0], E + slot * SIZE); g[WHISTLE] = L.every; g[CALLS]++; told?.push(["whistle", slot, best]); }
  }
  /** His two big hounds stay in the keep beside him, out of the light. Whoever stands beside one outside the light gets crouched at, then taken. */
  function guards(g, told, busy) {
    for (let i = 1; i < SLOTS; i++) { if (what(g, i) !== GUARD || stun(g, i)) continue; const o = E + i * SIZE, s = g[o + 1], prey = t => { for (let p = 0; p < 4; p++) if (R.near[t].includes(g[p]) && open_(g, p, t)) return p; return -1; };
      if (g[o + 2]) { const p = prey(s); if (p >= 0) return lose(g, p, GUARD, told); } g[o + 2] = 0;
      const val = t => (lit(g, t) ? 50 : 0) + Math.abs(R.gap(t, g[E + 1]) - 1) * 9 + (prey(t) >= 0 ? 0 : 1); let best = s, k = val(s); for (const t of R.near[s]) if (t >= 0 && R.gateAt[t] < 0 && R.row(t) < 3 && !busy(t, 10 + i) && val(t) < k) { k = val(t); best = t; } g[o + 1] = best;
      if (prey(best) >= 0) { g[o + 2] = 1; told?.push(["crouch", i]); } }
  }
  /** Hounds: 2 squares after whoever is outside the light. Beside somebody one crouches, and jumps the turn after if he's still there. */
  function pack(g, told, busy, go) {
    for (let i = 1; i < SLOTS; i++) {
      if (what(g, i) !== HOUND || stun(g, i)) continue; const o = E + i * SIZE; if (g[o + 2] === 2) { g[o + 2] = 0; continue; }
      const prey = s => { for (let p = 0; p < 4; p++) if (R.near[s].includes(g[p]) && open_(g, p, s)) return p; return -1; };
      if (g[o + 2]) { const p = prey(g[o + 1]); if (p >= 0) return lose(g, p, HOUND, told); } g[o + 2] = 0;
      if (lit(g, g[o + 1])) { let best = -1, k = -1; for (let d = 0; d < 8; d++) { const t = go(g[o + 1], d); if (t < 0 || busy(t, 10 + i) || R.gateAt[t] >= 0) continue; const v = R.dist[t][g[2]] * 2 + (lit(g, t) ? 0 : 5); if (v > k) { k = v; best = t; } } if (best >= 0) g[o + 1] = best; continue; }
      const anybody = [0, 1, 2, 3].some(p => outside(g, p)), val = s => { let v = 99; for (let p = 0; p < 4; p++) { if (anybody && !outside(g, p) || p === 3 && g[DARK]) continue; let x = R.dist[s][g[p]]; if (p === 0 && L.round !== 0 && !lit(g, g[0])) { x = 60; for (const t of R.near[g[0]]) if (t >= 0 && open_(g, 0, t)) x = Math.min(x, R.dist[s][t] + 1); } if (x === 1 && !open_(g, p, s)) x = 2; v = Math.min(v, x); } return v; };
      for (let n = 0; n < 2; n++) { const s = g[o + 1]; let best = -1, k = val(s); if (prey(s) >= 0) break; for (let d = 0; d < 8; d++) { const t = go(s, d); if (t < 0 || busy(t, 10 + i) || lit(g, t) || R.gateAt[t] >= 0) continue; const v = val(t); if (v < k) { k = v; best = t; } } if (best < 0 || !anybody && k < 3) break; g[o + 3] = R.near[s].indexOf(best); g[o + 1] = best; }
      if (prey(g[o + 1]) >= 0) { g[o + 2] = 1; told?.push(["crouch", i]); }
    }
  }
  /** The doorkeepers never leave their posts. One lifts his mace once somebody ends a turn within 2 squares, and brings it down the turn after. No shield stops it. */
  function doorkeepers(g, told) {
    for (let i = 0; i < 2; i++) { const o = E + i * SIZE; if (g[o + 4]) { if (!--g[o + 4]) told?.push(["rises", i]); continue; } let who = -1, k = 9; for (let p = 0; p < 4; p++) { const x = R.gap(place(g, i), g[p]); if (x <= 2 && outside(g, p) && x < k) { k = x; who = p; } } if (g[o + 2] && who >= 0) return lose(g, who, KEEPER, told); if (who >= 0 && !g[o + 2]) told?.push(["lifts", i]); g[o + 2] = who >= 0 ? 1 : 0; }
    // each turns his shield to where it stops the most of you
    const from = [0, 0]; for (const m of moves(g, true)) if (m.hit === 0 || m.hit === 1) from[m.hit] |= 1 << toward(place(g, m.hit), g[m.p]);
    for (let i = 0; i < 2; i++) { const o = E + i * SIZE; if (g[o + 4]) continue; if (!from[i]) { let b = 0, k = 99; for (let p = 0; p < 4; p++) if (R.gap(place(g, i), g[p]) < k) { k = R.gap(place(g, i), g[p]); b = p; } g[o + 3] = toward(place(g, i), g[b]); }
      let best = g[o + 3], k = 99; for (let j = 0; j < 8 && from[i]; j++) { const f = (g[o + 3] + j) % 8; let n = 0; for (let d = 0; d < 8; d++) if (from[i] >> d & 1 && !covers(f, d)) n++; if (n < k) { k = n; best = f; } } g[o + 3] = best; }
  }
  /** Dead soldiers: 1 square after the nearest of you, never into the light. Beside somebody one lifts its sword, and strikes the turn after. Struck down, it gets up again. */
  function soldiers(g, told, busy) {
    for (let i = 2; i < SLOTS; i++) {
      if (what(g, i) !== SOLDIER || stun(g, i)) continue; const o = E + i * SIZE; if (g[o + 4]) { if (g[o + 4] > 1 || on(g, g[o + 1]) < 0) { if (!--g[o + 4]) told?.push(["rises", i]); } continue; }
      const prey = s => { for (let p = 0; p < 4; p++) if (R.gap(s, g[p]) === 1 && open_(g, p, s)) return p; return -1; }; if (g[o + 2]) { const p = prey(g[o + 1]); if (p >= 0) return lose(g, p, SOLDIER, told); }
      g[o + 2] = 0; if (prey(g[o + 1]) < 0) { const val = s => { let v = 99; for (let p = 0; p < 4; p++) { if (p === 3 && g[DARK]) continue; let x = R.dist[s][g[p]] + (lit(g, g[p]) ? 6 : 0); if (x === 1 && !open_(g, p, s)) x = 2; v = Math.min(v, x); } return v; }; let best = -1, k = lit(g, g[o + 1]) ? 999 : val(g[o + 1]); for (const t of R.near[g[o + 1]]) { if (t < 0 || busy(t, 10 + i) || lit(g, t)) continue; const v = val(t); if (v < k) { k = v; best = t; } } if (best >= 0) { g[o + 3] = R.near[g[o + 1]].indexOf(best); g[o + 1] = best; } }
      if (prey(g[o + 1]) >= 0) { g[o + 2] = 1; told?.push(["lifts", i]); }
    }
  }
  const copy = g => g.slice(), key = g => { const k = g.slice(); k[TURN] = k[CALLS] = 0; return k.join(); };
  /** Whom you would lose if you did nothing now. */
  const danger = g => { const z = copy(g), n = play(z, { p: 0, to: g[0], hit: -1, k: 3, d: g[FACE] }); return n[OVER] < 0 ? [n[WHO]] : []; };
  return { MAPS, LEVELS, room, line, start, moves, play, copy, key, danger, bursts, lit, lights, purple, up, on, shielded, toward, covers, outside, what, place, armed, facing, down, stun, get R() { return R; }, get L() { return L; }, SLOTS, NOBODY, HOUND, MASTER, KEEPER, SOLDIER, GUARD, SLIT, guarded, KING, FACE, DARK, FRESH, KNEE, WOKE, REST, TURN, OVER, WHO, BY, WHISTLE, CALLS, KEY, LATE, E, SIZE };
}
export default rooms;

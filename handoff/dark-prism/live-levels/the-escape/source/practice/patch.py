s=open('base.mjs').read()
def r(a,b,n=1):
    global s
    assert s.count(a)>=1,(a,s.count(a)); s=s.replace(a,b,n)
r('const LETTER = {','let LOCK = -1, CELL = -1, WALK = []; const LETTER = {')
r('cells = []; near = []; HOME = DOOR = -1; const men = [];','cells = []; near = []; HOME = DOOR = LOCK = CELL = -1; const men = [];')
r('else if (LETTER[ch]) men.push([s, LETTER[ch]]);','else if (ch === "k") LOCK = s; else if (ch === "c") CELL = s; else if (ch === "p") men.push([s, SKE]); else if (LETTER[ch]) men.push([s, LETTER[ch]]);')
r('dDoor = dist[DOOR]; dHome = dist[HOME]; now = { quest, men };','dDoor = dist[DOOR]; dHome = dist[HOME] ?? new Uint8Array(N); now = { quest, men }; WALK = (quest.walk ?? []).map(([r, c]) => r * WIDE + c);')
r('turn: 0, lifted: 0 });','turn: 0, lifted: 0, freed: 0, out: 0 });')
r('z.lifted = a.lifted; return z; }','z.lifted = a.lifted; z.freed = a.freed; z.out = a.out; return z; }')
r('if (t < 0) return 0;\n','if (t < 0) return 0; if (LOCK >= 0 && (t === LOCK && !hero && !g.freed || t === DOOR && !g.freed)) return 0;\n')
r('const out = [], hero = g.turn === 0;','''const out = [], hero = g.turn === 0;
    if (LOCK >= 0 && !hero && !g.lifted) { // quiet: they only take what they can reach, or the patrol walks on
      for (const s of cells) { const p = g.b[s]; if (p > 3) movesFrom(g, s, out, true); }
      if (!out.length) for (const s of cells) { const i = WALK.indexOf(s); if (g.b[s] === SKE && i >= 0) { const t = WALK[(i + 1) % WALK.length]; if (!g.b[t]) out.push(enc(s, t, 127, MOVE, 0)); break; } }
      if (!out.length) out.push(enc(0, 0, 127, WAIT, 0)); return out;
    }''')
r('''    // lifted: 0 until''','''    if (LOCK >= 0) {
      let foes = 0; for (const s of cells) if (g.b[s] > 3) foes++;
      if (g.b[LOCK] === WAR && !g.freed) { g.freed = 1; g.b[CELL] = ARC; }
      if (g.b[DOOR]) { g.out |= g.b[DOOR]; g.b[DOOR] = 0; }
      if (!g.lifted) { if (foes < now.men.length - 1) g.lifted = 1; }
      else if (g.turn === 1 && now.quest.onLift && g.lifted <= now.quest.onLift.after && ++g.lifted > now.quest.onLift.after) arrive(g);
      g.turn ^= 1; return g;
    }
    // lifted: 0 until''')
r('function over(g) {','''function over(g) {
    if (LOCK >= 0) { if (g.out === 3) return 1; let w = g.out & 1, a = g.out & 2 || !g.freed; for (const s of cells) { if (g.b[s] === WAR) w = 1; if (g.b[s] === ARC) a = 1; } return w && a ? 0 : -1; }''')
r('h1 = (g.turn ? 12345 : 0) ^ g.lifted * 777777;','h1 = (g.turn ? 12345 : 0) ^ g.lifted * 777777 ^ g.freed * 1234567 ^ g.out * 7654321;')
r('z = Z[g.chest * 30];','z = Z[Math.max(0,g.chest) * 30];')
r('function score(g) {','''function score(g) {
    if (LOCK >= 0) {
      let v = 0, wa = -1, ar = -1; for (const s of cells) { const p = g.b[s]; if (p > 3) v += WORTH[p] * w.kill; else if (p === WAR) wa = s; else if (p === ARC) ar = s; }
      if (g.out & 1) v += 260; else if (wa >= 0) v -= g.freed ? dDoor[wa] * 22 : (dist[LOCK][wa] + dDoor[LOCK]) * 22;
      if (g.out & 2) v += 260; else if (ar >= 0) v -= dDoor[ar] * 22; else v -= (dDoor[CELL] + 2) * 22 ;
      if (g.lifted) for (const s of cells) if (g.b[s] > 3) { let d = 30; if (wa >= 0) d = dist[s][wa]; if (ar >= 0 && dist[s][ar] < d) d = dist[s][ar]; v += d * w.hunt; const q = wa >= 0 && ar >= 0 ? Math.max(dDoor[wa], dDoor[ar]) : wa >= 0 ? dDoor[wa] : ar >= 0 ? dDoor[ar] : 0; if (dDoor[s] <= q) v -= 14; }
      return v;
    }''')
r('get HOME() {','get LOCK() { return LOCK; }, get CELL() { return CELL; }, get HOME() {')
open('engine.mjs','w').write(s)
s=open('engine.mjs').read()
a='if (p !== WAR && p !== UWAR) return false;'; assert a in s
s=s.replace(a,'if (p !== WAR && p !== UWAR || now.quest.bare) return false;')
open('engine.mjs','w').write(s)

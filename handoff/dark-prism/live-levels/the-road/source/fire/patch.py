F='/root/work/fire/frame/engine.js'
s=open(F).read()
def one(a,b):
    global s
    assert s.count(a)==1,(s.count(a),a); s=s.replace(a,b)
one("const ground = (g, t) => t >= 0 && t !== DOOR && !(RUINS[t] && g.tale[ACT] < 2);","const BRUSH = 200, GRASS = 201; let DRY = null;\n  const shutBy = (g, t) => { const f = g.fire[t]; return f && f !== GRASS; }, flames = (g, s) => { for (const t of near[s]) if (t >= 0 && g.fire[t] && g.fire[t] < BRUSH) return true; return g.fire[s] > 0 && g.fire[s] < BRUSH; };\n  const ground = (g, t) => t >= 0 && t !== DOOR && !(RUINS[t] && g.tale[ACT] < 2) && !shutBy(g, t);")
one("const lit = (g, s) => cells.some(","const lit = (g, s) => flames(g, s) || cells.some(")
one("    if (HUNT && RUINS[t] && g.tale[ACT] < 2 ||","    if (HUNT && shutBy(g, t)) return true;\n    if (HUNT && RUINS[t] && g.tale[ACT] < 2 ||")
one("tale: new Int32Array(HUNT ?","fire: new Uint8Array(N), tale: new Int32Array(HUNT ?")
one("function copyTo(a, z) { z.b.set(a.b);","function copyTo(a, z) { z.b.set(a.b); z.fire.set(a.fire);")
one("KEEP = -1; SHIELD = THINGS","KEEP = -1; DRY = spots; SHIELD = THINGS")
one("if (HUNT) { g.tale[ACT] = 1; g.tale[WATCH] = 4;","if (HUNT) { for (const x of DRY['b'] ?? []) g.fire[x] = BRUSH; for (const x of DRY[':'] ?? []) g.fire[x] = GRASS; g.tale[ACT] = 1; g.tale[WATCH] = 4;")
one("        if (!capsOnly && t >= 0 && g.b[t] && g.b[t] <= 3 && !lamp(g, g.b[t])) out.push(enc(s, t, NONE, LIFT, d));","        if (!capsOnly && t >= 0 && g.b[t] && g.b[t] <= 3 && !lamp(g, g.b[t])) out.push(enc(s, t, NONE, LIFT, d));\n        if (!capsOnly && t >= 0 && !g.b[t] && g.fire[t] >= BRUSH && (g.fire[t] === BRUSH || HUNT.grass)) out.push(enc(s, t, NONE, LIFT, d));")
one("else if (isPass(m)) { g.tale","else if (isPass(m) && !g.b[t]) g.fire[t] = HUNT.flame ?? 2; else if (isPass(m)) { g.tale")
one("    stroll(g, told);\n","""    if (g.fire.some(x => x)) { const was = cells.filter(s => g.fire[s] && g.fire[s] < BRUSH), next = [...new Set(was.flatMap(s => [...near[s]].filter((t, d) => t >= 0 && g.fire[t] >= BRUSH && (HUNT.spread !== 4 || d % 2 === 0))))];
      for (const s of was) g.fire[s]--; for (const t of next) { g.fire[t] = HUNT.flame ?? 2; if (g.b[t] && g.b[t] <= 3) { told?.push(["burn", t, t, "took"]); g.b[t] = 0; return told; } if (g.b[t] === HOUND) { g.b[t] = g.stun[t] = 0; let n = 0; for (let i = 0; i < T[N_]; i++) if (g.pack[i * 2] !== t) { g.pack.copyWithin(n * 2, i * 2, i * 2 + 2); n++; } T[N_] = n; told?.push(["gone", t]); } } }
    stroll(g, told);
""")
one("if (light[s]) { g.pack[at + 1] = 0; const t = [...near[s]].filter(ok).sort((a, b) => off(a) - off(b))[0]; if (t !== undefined) go(t, 1); continue; }",
"""if (light[s]) { const t = [...near[s]].filter(ok).sort((a, b) => off(a) - off(b))[0], pent = t === undefined && q.corner ? here.filter(h => gap(s, h) <= 1) : []; if (pent.length && low) { told?.push(["leap", s, pent[0], "took"]); g.b[pent[0]] = 0; return told; } g.pack[at + 1] = pent.length ? 1 : 0; if (t !== undefined) go(t, 1); else if (pent.length) told?.push(["crouch", s]); continue; }""")
open(F,'w').write(s)

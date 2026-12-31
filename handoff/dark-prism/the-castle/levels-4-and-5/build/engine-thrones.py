s=open('/home/user/throne/engine-before-thrones.js').read()
def r(a,b,n=1):
    global s
    assert s.count(a)==n,(s.count(a),a[:80]); s=s.replace(a,b)
r('["#####T#####", "...........", ".#','["#####T#####", ".....#.....", ".#')
r("THRONE = 16, MANTLE = 5,","STAND = 16, SEATS = [14, 18],")
# the shot at the prism and the shell are gone
r("g.lamp ? MANTLE : g.pos[LIGHT]","g.pos[LIGHT]"); 
s=s.replace("THRONE","STAND")
i=s.index("    if (me > 0 && g.lamp && !g.stun[1])");j=s.index("    if (me > 0 && !caps && bursts(g).length)");s=s[:i]+"    if (me > 0 && count(g) === 2 && !g.stun[2] && beside(g.pos[2])) out.push({ p: 2, to: g.pos[2], hit: -1, k: 5, d: 0 }); // both sit, and he's beside the stand already\n"+s[j:]
i=s.index("  /** Has she a clear straight");j=s.index("  /** pin:");s=s[:i]+s[j:]
i=s.index("  const LINE = [");j=s.index("\n",i)+1;s=s[:i]+"  /** Who sits on a throne: bit 3 the king, bit 4 the queen. They stay there, on your side, and nobody can strike them. */\n  const count = g => (g.sat >> 3 & 1) + (g.sat >> 4 & 1);\n"+s[j:]
r("gap(s, MANTLE) === 1;","gap(s, STAND) === 1;")
r("hits: 0, seal: L.seal ? 1 : 0 };","hits: 0, sat: 0, seal: L.seal ? 1 : 0 };")
r("hits: g.hits, seal: g.seal });","hits: g.hits, sat: g.sat, seal: g.seal });")
s=s.replace("lamp: 0, ","").replace("lamp: g.lamp, ","")
r("const owner = (g, p) => p < 3","const owner = (g, p) => g.sat & 1 << p ? 1 : p < 3")
r("if (w[p] !== me || g.stun[p]) continue; const s","if (w[p] !== me || g.stun[p] || g.sat & 1 << p) continue; const s")
r("if (q > 5) return 2; if (q < 3)","if (g.sat & 1 << q) return 0; if (q > 5) return 2; if (q < 3)")
r("11 * W + 5, W + 6, W + 5]","11 * W + 5, L.queen || 3 * W + 5, 2 * W + 5]")
r("else if (m && m.k === 5) g.home = 1; else if (m && m.k === 4) g.seal = 0; else if","else if")
r("else if (m) {\n      const f","else if (m && m.k !== 5) {\n      const f")
r("if (beside(g.pos[2]) && !g.seal) g[L.shoot ? 'lamp' : 'home'] = 1; // with shoot, the prism is on the mantle now and waits for her light","")
r("else if (L.kick) { let n = 0; for (let a; n < L.kick && (a = near[g.pos[5]][m.d]) >= 0 && g.at[a] < 0; n++) {","else if (L.kick) { let n = 0; const back = [0, 1, 7, 2, 6].map(x => (m.d + x) % 8).find(x => near[g.pos[5]][x] >= 0 && g.at[near[g.pos[5]][x]] < 0) ?? m.d; for (let a; n < L.kick && (a = near[g.pos[5]][back]) >= 0 && g.at[a] < 0; n++) {")
r("    g.turn ^= 1; return g;","    if (STAGE === 1 && !his && m) { if ((m.p === 3 || m.p === 4) && SEATS.includes(g.pos[m.p])) g.sat |= 1 << m.p; if (m.p === 2 && m.k !== 1 && count(g) === 2 && beside(g.pos[2])) g.home = 1; } // the last step: the Wizard sets the prism between them\n    g.turn ^= 1; return g;")
i=s.index("    if (STAGE === 1) { const d = gap(z, MANTLE);");j=s.index("for (let p = 3; p < 5; p++) { const o = owner(g, p), w",i)
s=s[:i]+'''    if (STAGE === 1) {
      const k = g.pos[3], q = g.pos[4], n = count(g), D = (p, t) => dist[p][t], [a, c] = SEATS;
      v += n * 260 - (n === 0 ? Math.min(D(k, a) + D(q, c), D(k, c) + D(q, a)) : n === 1 ? D(g.sat & 8 ? q : k, g.at[a] >= 0 && g.sat & 1 << g.at[a] ? c : a) : 0) * 14 - gap(z, STAND) * (2 + 10 * n);
      for (const p of [3, 4]) { if (g.sat & 1 << p) continue; const f = floor(g, g.pos[p]); v += f * 60 - (f > 0 ? 0 : 8 * Math.max(0, gap(z, g.pos[p]) - 1)); }
      '''+s[j:]
r("for (let p = 3; p < 5; p++) { const o = owner(g, p), w","for (let p = 3; p < 5; p++) { if (g.sat & 1 << p) { v += p === 4 ? 140 : 80; continue; } const o = owner(g, p), w")
r("g.turn + g.own + g.lamp + g.has","g.turn + g.own + \"s\" + g.sat + \"s\" + g.has")
r("STAND, MANTLE, reach, LEVELS, level, start, copy","STAND, SEATS, count, dead, reach, LEVELS, level, start, copy")
r("shoot: 6, sun: 9999, men: 0,","sun: 35, fade: 7, men: 0,"); r("ass: 2, fade: 2, reach: 7,","ass: 0, reach: 7,")
s=s.replace(", depth: 1, slack: 140 }, { ...ROOF",", sun: 45, fade: 9, depth: 1, slack: 140 }, { ...ROOF")
import re
print(re.findall(r".{60}(?:MANTLE|lamp|seal|LINE\b).{40}",s))
open('/home/user/throne/page/engine.js','w').write(s)

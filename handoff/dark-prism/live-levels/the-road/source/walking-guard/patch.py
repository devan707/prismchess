s=open('/root/work/live/src/quests/frame/engine.js').read()
def r(a,b,n=1):
    global s
    assert s.count(a)==n,(s.count(a),a[:90]);s=s.replace(a,b)
r('tale: new Int32Array(HUNT ? 13','tale: new Int32Array(HUNT ? 15')
r('const keeper = g => KEEP >= 0 && g.b[KEEP] > 3 && g.b[KEEP] !== HOUND && !g.stun[KEEP];','const POS = 13, DIED = 14, kp = g => g.tale[POS] - 1, awake = g => kp(g) >= 0 && g.b[kp(g)] === SKE; const keeper = g => awake(g) && !g.stun[kp(g)];')
r('if (HUNT && t === KEEP) { const x = (d + 4 - g.tale[WATCH] + 8) % 8; return keeper(g) && (x <= 1 || x === 7); }','if (HUNT && t === kp(g)) { const x = (d + 4 - g.tale[WATCH] + 8) % 8; return (HUNT.tough ? awake(g) : keeper(g)) && (x <= 1 || x === 7); }')
r('near[KEEP][(g.tale[WATCH] + i) % 8]','near[kp(g)][(g.tale[WATCH] + i) % 8]')
i=s.index('    if (keeper(g) && !calm.has(KEEP)) {');j=s.index('    const here = heroes(g), off = s =>')
s=s[:i]+'''    if (keeper(g) && !calm.has(kp(g))) {
      let K = kp(g); const hit = spear(g).find(t => g.b[t] && g.b[t] <= 3); if (hit !== undefined) { told?.push(["strike", K, hit, "took"]); g.b[hit] = 0; return told; }
      const all = heroes(g), look = () => { const d = Math.min(...all.map(h => gap(h, K))), close = all.filter(h => gap(h, K) === d), to = close.some(h => toward(K, h) === T[WATCH]) ? T[WATCH] : toward(K, close[0]); if (d <= 5 && to !== T[WATCH]) { T[WATCH] = to; told?.push(["turn", K, to]); } return d; };
      if (q.prowl && act > 1 && T[TURN] - T[LIGHT] >= (q.wake ?? 1) && Math.min(...all.map(h => gap(h, K))) > 1) { const st = new Uint8Array(N).fill(99), Z = [...all]; for (const h of Z) st[h] = 0; for (let i = 0; i < Z.length; i++) for (const t of near[Z[i]]) if (open[t] && t !== DOOR && !RUINS[t] && st[t] === 99) { st[t] = st[Z[i]] + 1; Z.push(t); }
        const t = [...near[K]].filter(t => t >= 0 && open[t] && t !== DOOR && !RUINS[t] && !g.b[t]).sort((a, b) => st[a] - st[b] || Math.abs(a % WIDE - K % WIDE) - Math.abs(b % WIDE - K % WIDE))[0]; if (t !== undefined && st[t] < st[K]) { g.b[t] = g.b[K]; g.b[K] = 0; T[POS] = t + 1; told?.push(["march", K, t]); K = t; } }
      look();
    }
'''+s[j:]
r('T[TURN] - T[LIGHT] - q.daze - 1;','T[TURN] - T[LIGHT] - q.daze - 1; const whistles = q.whistle && act > 1 && keeper(g);')
r('since % (act < 2 ? q.every : q.then) === 0','(whistles ? T[TURN] - T[LIGHT] >= (q.first ?? 2) && T[TURN] % q.whistle === 0 : q.scatter && T[DIED] ? T[TURN] - T[DIED] >= q.rest && (T[TURN] - T[DIED]) % q.then === 0 : since % (act < 2 ? q.every : q.then) === 0)')
r('if (since >= 0 && (whistles','if ((since >= 0 || whistles) && (whistles')
r('act < 2 ? q.cap : q.most)','act < 2 ? q.cap : whistles ? q.pack ?? q.most : q.most)')
r('g.tale[WATCH] = 4;','g.tale[WATCH] = 4; g.tale[POS] = KEEP + 1;')
r('if (i >= 0 && !has(g, i) && (!','if (i >= 0 && !(i === SHIELD && KEEP >= 0) && !has(g, i) && (!')
r('if (KEEP >= 0 && !has(g, SHIELD) && !(g.b[KEEP] > 3 && g.b[KEEP] !== HOUND)) g.got |= 1 << SHIELD;','if (KEEP >= 0 && !has(g, SHIELD) && !awake(g)) { g.got |= 1 << SHIELD; g.tale[DIED] = g.tale[TURN] + 1; if (HUNT.scatter) { for (let i = 0; i < g.tale[N_]; i++) { const h = g.pack[i * 2]; if (g.b[h] === HOUND) g.b[h] = g.stun[h] = 0; } g.tale[N_] = 0; } }')
r('get KEEP() { return KEEP; }','get KEEP() { return KEEP; }, kp, awake')
open('engine.js','w').write(s)
v=open('/root/work/torch/real.mjs').read().replace('/home/claude/prismchess/src/quests/frame/','/root/work/trial/')
a='if(!shield&&D.KEEP>=0&&g.b[D.KEEP]>3){';assert a in v
v=v.replace(a,'if(!shield&&D.awake(g)){').replace('K=D.KEEP;','K=D.kp(g);').replace('sh=D.THINGS[0]?.s,','sh=D.kp(g)>=0&&D.awake(g)?D.kp(g):D.THINGS[0]?.s,')
open('real.mjs','w').write(v)

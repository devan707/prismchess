// The example game: where pieces stand, how they move, what they wear, and the board on screen.
const PICK = { snow: "two", horse: "fly", queen: "normal", board: "snow", shape: "sq" };
const FIRST = { snow: "two", horse: "fly", queen: "wild", board: "stone", shape: "sq" };
const ALL = "KQRBNP";
const LS = [[2,1],[2,-1],[-2,1],[-2,-1],[1,2],[1,-2],[-1,2],[-1,-2]], ORTH = [[1,0],[-1,0],[0,1],[0,-1]], DIAG = [[1,1],[1,-1],[-1,1],[-1,-1]];
const far = n => ORTH.map(([r, c]) => [r * n, c * n]);

/** Size, holes and starting places. Row 0 is White's back row. */
function layout(v) {
  if (v.shape === "mini") return { rows: 6, cols: 6, off: 0, back: "RNQKNR", gone: () => false };
  if (v.shape === "hex") {
    const cut = [2, 2, 1, 0, 0, 1, 2, 2];
    return { rows: 8, cols: 12, off: 2, back: "RNBQKBNR", gone: (r, c) => c < cut[r] || c > 11 - cut[r] };
  }
  return { rows: 8, cols: 8, off: 0, back: "RNBQKBNR", gone: () => false };
}
function start(v) {
  const L = layout(v), at = {};
  [...L.back].forEach((p, i) => {
    const c = i + L.off;
    at[`0,${c}`] = "w" + p; at[`1,${c}`] = "wP"; at[`${L.rows - 2},${c}`] = "bP"; at[`${L.rows - 1},${c}`] = "b" + p;
  });
  return at;
}
/** Where a piece can go. Checks aren't looked at: this is only for showing. */
function reach(at, v, r, c) {
  const me = at[`${r},${c}`]; if (!me) return [];
  const L = layout(v), side = me[0], kind = me[1], out = [];
  const on = (y, x) => y >= 0 && x >= 0 && y < L.rows && x < L.cols && !L.gone(y, x), who = (y, x) => at[`${y},${x}`];
  const hop = steps => steps.forEach(([a, b]) => { const y = r + a, x = c + b; if (on(y, x) && who(y, x)?.[0] !== side) out.push({ r: y, c: x, k: who(y, x) ? "c" : "m" }); });
  const run = dirs => dirs.forEach(([a, b]) => { for (let y = r + a, x = c + b; on(y, x); y += a, x += b) { const w = who(y, x); if (w?.[0] !== side) out.push({ r: y, c: x, k: w ? "c" : "m" }); if (w) break; } });
  if (kind === "K") hop([...ORTH, ...DIAG]);
  if (kind === "R" || kind === "Q") run(ORTH);
  if (kind === "B" || kind === "Q") run(DIAG);
  if (kind === "Q" && (v.queen === "both" || (v.queen === "wild" && side === "b"))) hop(LS);
  if (kind === "N") hop({ fly: [...LS, ...far(2)], knight: LS, wide: LS.map(([a, b]) => [Math.abs(a) > 1 ? a * 1.5 : a, Math.abs(b) > 1 ? b * 1.5 : b]), further: [...LS, ...far(2), ...far(3)] }[v.horse]);
  if (kind === "P") {
    const f = side === "w" ? 1 : -1, home = side === "w" ? 1 : L.rows - 2;
    if (on(r + f, c) && !who(r + f, c)) { out.push({ r: r + f, c, k: "m" }); if (r === home && on(r + 2 * f, c) && !who(r + 2 * f, c)) out.push({ r: r + 2 * f, c, k: "m" }); }
    for (const x of [c - 1, c + 1]) if (on(r + f, x) && who(r + f, x) && who(r + f, x)[0] !== side) out.push({ r: r + f, c: x, k: "c" });
    for (const n of { two: [2], far: [2, 3], plain: [] }[v.snow]) if (on(r + n * f, c) && who(r + n * f, c)?.[0] !== side) {
      const y = r + n * f, same = out.find(m => m.r === y && m.c === c);
      if (who(y, c)) out.push({ r: y, c, k: "s" }); else if (!same) out.push({ r: y, c, k: "s", idle: 1 });
    }
  }
  return out;
}
const pic = (id, art) => `img/${art[id[1]] ? "n" : "f"}${id[1]}${id[0]}.webp`;

/** opts: at, sel [r,c], marks, tap (action name), ball {c,from,to}, fresh [[r,c]] */
function boardHtml(v, art, o = {}) {
  const L = layout(v), at = o.at ?? start(v), marks = {}, fresh = new Set((o.fresh ?? []).map(String)), ice = new Set(o.ice ?? []), hit = new Set(o.hit ?? []);
  for (const m of o.marks ?? []) marks[`${m.r},${m.c}`] = m;
  let h = "";
  for (let r = L.rows - 1; r >= 0; r--) for (let c = 0; c < L.cols; c++) {
    if (L.gone(r, c)) { h += `<div class="sq no"></div>`; continue; }
    const k = `${r},${c}`, p = at[k], m = marks[k], tag = o.tap ? "button" : "div";
    h += `<${tag} class="sq${String(o.sel) === k ? " sel" : ""}${fresh.has(k) ? " fresh" : ""}${ice.has(k) ? " ice" : ""}${hit.has(k) ? " hit" : ""}" ${o.tap ? `data-a="${o.tap}:${k}" aria-label="${"abcdefghijkl"[c]}${r + 1}${p ? ", " + nameOf(p) : ""}${ice.has(k) ? ", frozen" : ""}"` : ""} style="background-image:url(img/${v.board}_${(r + c) % 2 ? "light" : "dark"}.webp)">${p ? `<img src="${pic(p, art)}" alt="">` : ""}${m ? `<u class="${m.k}"></u>` : ""}</${tag}>`;
  }
  const y = r => `${((L.rows - 1 - r + .5) / L.rows * 100).toFixed(1)}%`;
  const ball = o.ball ? `<div class="ball" style="--x:${((o.ball.c + .5) / L.cols * 100).toFixed(1)}%;--y1:${y(o.ball.from)};--y2:${y(o.ball.to)}"></div>` : "";
  const b = o.burst, burst = b ? `<div class="burst ${b.what}" style="--x:${((b.c + .5) / L.cols * 100).toFixed(1)}%;--y:${y(b.r)};--w:${(300 / L.cols).toFixed(1)}%"></div>` : "";
  return `<div class="bd" style="--shape:${L.cols / L.rows}"><div class="grid" style="grid-template-columns:repeat(${L.cols},1fr)">${h}${ball}${burst}</div></div>`;
}
const nameOf = id => ({ K: { w: "Santa", b: "Krampus" }, Q: { w: "Mrs. Claus", b: "Krampus's queen" }, R: "Tree", B: "Candy cane", N: "Jingle bell horse", P: "Snowman" })[id[1]][id[0]] ?? { R: "Tree", B: "Candy cane", N: "Jingle bell horse", P: "Snowman" }[id[1]];
function movesOf(id, v) {
  const p = id[1];
  if (p === "K") return "One square in any direction. Lose this one and the game is over.";
  if (p === "R") return "Any distance in a straight line, like a rook.";
  if (p === "B") return "Any distance diagonally, like a bishop.";
  if (p === "Q") return v.queen === "both" || (v.queen === "wild" && id[0] === "b") ? "Any distance in any direction, and it jumps like a knight too." : "Any distance in any direction, like a queen.";
  if (p === "N") return { fly: "Jumps like a knight. It also flies exactly 2 squares in a straight line, over anything in between.", knight: "Jumps like a knight.", wide: "Jumps in a long L: 3 squares straight, then 1 to the side.", further: "Jumps like a knight. It also flies exactly 2 or 3 squares in a straight line, over anything in between." }[v.horse];
  return "Moves like a pawn." + { two: " It can also throw a snowball at the piece 2 squares straight ahead, and stays where it is.", far: " It can also throw a snowball at a piece 2 or 3 squares straight ahead, and stays where it is.", plain: "" }[v.snow] + (v.power ? ` ${powName(v.power)}: ${powLine(v.power)}` : "");
}

// Powers: a moment, an effect and who it catches. The Wizard only combines parts from these lists.
const PARTS = {
  when: { ask: "When does it happen?", why: "Losing a snowman should mean something, so I'd leave it there.",
    taken: ["a snowman is taken", "When it's taken", "The piece that took it is caught too."], takes: ["a snowman takes a piece", "When it takes a piece", "It attacks, and everything nearby pays for it."], tap: ["you tap a snowman instead of moving", "When you choose", "It uses up your turn. The snowman stays where it is."] },
  what: { ask: "What happens?", why: "I'd freeze. There are sixteen snowmen, and blasts would empty the board.",
    freeze: ["freezes for one turn", "Freeze for one turn", "Nothing dies. A frozen piece just misses a move."], blast: ["is blown off the board", "Blow them off the board", "Loud, and hard on both sides. The snowman always goes too."], push: ["is pushed back one square", "Push back one square", "Unless something is standing behind them."] },
  who: { ask: "Who does it catch?", why: "I'd catch everyone. Then it matters where you leave your own pieces.",
    all: ["everything around it", "Everyone around it", "Your own side too, so think before you crowd a snowman."], foes: ["every enemy around it", "Only the other side", "Simpler and stronger. Every snowman becomes a trap."] },
};
const POWER = { when: "taken", what: "freeze", who: "all" };
const powName = p => ({ taken: { freeze: "Snowdrift", blast: "Last stand", push: "Avalanche" }, takes: { freeze: "Cold snap", blast: "Kamikaze", push: "Shove" }, tap: { freeze: "Deep freeze", blast: "Blast", push: "Gust" } })[p.when][p.what];
const powLine = p => `when ${PARTS.when[p.when][0]}, ${PARTS.who[p.who][0]} ${PARTS.what[p.what][0]}.`;
/** Runs a power around square r,c for a snowman of one side. Kings are never caught. */
function strike(at, v, r, c, side, p) {
  const L = layout(v), now = { ...at }, hit = [], ice = [], mark = [];
  for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) {
    const k = `${r + a},${c + b}`, who = at[k], mid = !a && !b;
    if (!who || who[1] === "K") continue;
    if (mid && p.when !== "taken") { if (p.what === "blast") { delete now[k]; mark.push(k); } continue; }
    if (p.who === "foes" && who[0] === side) continue;
    if (p.what === "freeze") { ice.push(k); hit.push(who); }
    if (p.what === "blast") { delete now[k]; mark.push(k); hit.push(who); }
    if (p.what === "push") {
      const y = r + a + (mid ? (who[0] === "w" ? -1 : 1) : a), x = c + 2 * b, to = `${y},${x}`;
      if (y >= 0 && x >= 0 && y < L.rows && x < L.cols && !L.gone(y, x) && !at[to] && !now[to]) { delete now[k]; now[to] = who; mark.push(to); hit.push(who); }
    }
  }
  return { at: now, hit, ice, mark };
}
/** A small scene for the board: before, the moment, and after. */
function scene(v, p) {
  const o = layout(v).off, at = start(v), mv = (a, b) => { const [r, c] = a.split(",").map(Number), [y, x] = b.split(",").map(Number); at[`${y},${x + o}`] = at[`${r},${c + o}`]; delete at[`${r},${c + o}`]; };
  mv("0,2", "3,5"); mv("6,3", "5,3");
  if (p.what === "push") { mv("6,2", "4,2"); mv("6,6", "4,6"); } // room to be pushed into
  let from, mark;
  if (p.when === "takes") { mv("1,3", "3,3"); mv("7,1", "4,4"); mv("6,5", "5,5"); from = [3, 3 + o]; mark = "c"; }
  else { mv("1,3", "3,3"); mv("1,4", "4,4"); if (p.when === "taken") { mv("7,1", "5,2"); from = [5, 2 + o]; mark = "c"; } else { mv("6,5", "5,5"); from = [4, 4 + o]; } }
  const mid = { ...at }, k = `4,${4 + o}`; if (mark) { mid[k] = at[String(from)]; delete mid[String(from)]; }
  const end = strike(mid, v, 4, 4 + o, "w", p);
  return { hit: end.hit, beats: [{ at, sel: from, marks: mark ? [{ r: 4, c: 4 + o, k: mark }] : [] }, { at: mid, burst: { r: 4, c: 4 + o, what: p.what } }, { at: end.at, ice: end.ice, hit: end.mark }] };
}
const NUM = ["Nothing", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine"];
function sceneText(v, p) {
  const { hit } = scene(v, p), n = hit.length, own = hit.filter(x => x[0] === "w").length, one = n === 1;
  const what = { freeze: one ? "freezes" : "freeze", blast: one ? "is gone" : "are gone", push: one ? "slides back" : "slide back" }[p.what];
  const whose = !own ? "" : own < n ? `, ${NUM[own].toLowerCase()} of them Santa's` : one ? ", and it's Santa's" : ", all of them Santa's";
  return `${{ taken: "A horse takes Santa's snowman.", takes: "Santa's snowman takes a horse.", tap: p.what === "blast" ? "Santa's snowman goes off." : "Santa's snowman stays where it is." }[p.when]} ${NUM[n]} ${one ? "piece" : "pieces"} ${what}${whose}.${p.what === "blast" && p.when !== "taken" ? " So is the snowman." : ""}`;
}

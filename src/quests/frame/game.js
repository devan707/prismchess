// The screen: the board, taps, the enemies' turns, and the cards that explain things.
const D = Dungeon, $ = id => document.getElementById(id), QUEST = DUNGEONS.find(q => q.id === HOST.quest), CELL = 100 / 11;
const PIC = ["", "war", "arc", "wiz", "ske", "nec", "ass", "lich", "uwar", "uarc", "uwiz", "uske", "uass", "dra"];
const wordsFor = p => WORDS[PIC[D.kindOf(p)]], nameOf = p => (p > 7 && p < D.DRA ? "raised " : "") + wordsFor(p).name;
const img = (n, cls = "") => `<img src="${HOST.art[n === "chest" ? `chest-${level}` : n === "war" ? "war-sword" : n]}" alt=""${cls ? ` class="${cls}"` : ""}>`;
const calm = HOST.calm;
let G, past, level = "easy", sel = -1, step = null, busy = false, held = false, lesson = null, danger = false, looking = null, trail = [], path = null, run = 0, used = 0;

// How many take backs a game has. The Warrior's first step can always be undone, that isn't one.
const BACKS = { easy: Infinity, normal: 2, hard: 0, impossible: 0 }, backsLeft = () => Math.max(0, BACKS[level] - used);
// ---- The clock. Seconds for a whole raid, change it here. A level that isn't listed has no clock. ----
// It runs only while it's your turn and you can see the board: not while the enemies move, in a story moment,
// in the intro, with a sheet or the app's share box open (the board is hidden then, see .clocked and .held) or while the page is in the background.
const CLOCK = { hard: 10 * 60, impossible: 5 * 60 }; let left = Infinity;
const wind = () => { left = CLOCK[level] ? CLOCK[level] * 1000 : Infinity; };
const mmss = ms => { const s = Math.max(0, Math.ceil(ms / 1000)); return `${s / 60 | 0}:${String(s % 60).padStart(2, "0")}`; };
/** 1 the heroes won, -1 they lost or the time is up, 0 still going. */
const done = () => D.over(G) || (left <= 0 ? -1 : 0);
const ticking = () => Number.isFinite(left) && !busy && !held && !lesson && G.turn === 0 && !done() && $("scene").hidden && !$("over").innerHTML && !document.hidden;
function drawClock() {
  const on = Number.isFinite(left), n = Math.floor(past.length / 2) + 1; $("turns").textContent = on ? mmss(left) : n; $("turnword").textContent = on ? `turn ${n}` : "turn";
  $("turns").parentElement.classList.toggle("low", on && left <= 60000); $("turns").parentElement.classList.toggle("last", on && left <= 15000); $("over").classList.toggle("clocked", on && !done()); $("board").classList.toggle("held", held && on && !done());
}
let beat = performance.now(); setInterval(() => {
  const t = performance.now(), gone = Math.min(1000, t - beat); beat = t; if (!ticking()) return; // never more than a second at once, so a sleeping phone costs nothing
  const was = Math.ceil(left / 1000); left -= gone; if (Math.ceil(left / 1000) === was && left > 0) return;
  keep(); drawClock(); if (left > 0) { if (was === 61) toast("1 minute left"); return; }
  step = null; sel = -1; $("say").textContent = "Time's up"; draw(); hear("checkmate"); const mine = ++run; setTimeout(() => { if (mine === run && done()) ending(-1); }, 700);
}, 100);
// ---- Keeping the game: the moves so far are the whole game ----
const SAVE = HOST.save, drawing = QUEST.map.join("|");
const keep = () => { try { localStorage.setItem(SAVE, JSON.stringify({ v: 2, drawing, past, level, used, left: Number.isFinite(left) ? left : null, over: !!done() })); } catch {} };
function saved() { let s = null; try { s = JSON.parse(localStorage.getItem(SAVE)); } catch {} return s; }
/** Play a list of moves from the start, stopping at any that isn't allowed. */
function replay(list) {
  G = D.start(QUEST); past = [];
  for (const m of list) { if (D.over(G) || !D.moves(G).includes(m)) break; D.play(G, m); past.push(m); }
}

// ---- Drawing ----
const at = s => ({ left: s % 11 * CELL + "%", top: (s / 11 | 0) * CELL + "%" });
const isStone = (r, c) => QUEST.map[r]?.[c] === "#", onMap = (r, c) => (QUEST.map[r]?.[c] ?? " ") !== " ";
function drawFloor() {
  let h = "";
  for (let r = 0; r < 11; r++) for (let c = 0; c < 11; c++) {
    const s = r * 11 + c, k = `--k:${20 + (r * 7 + c * 13) % 5 * 15}%`;
    if (D.isOpen(s)) { h += `<button class="sq ${s === D.DOOR ? "door" : (r + c) % 2 ? "light" : "dark"}${s === D.HOME ? " home" : ""}" data-s="${s}"></button>`; continue; }
    if (onMap(r, c)) { h += `<button class="sq ${isStone(r, c - 1) || isStone(r, c + 1) ? "wall" : "dark pillar"}" style="${k}" data-stone aria-label="Stone"></button>`; continue; }
    const beside = [-1, 0, 1].some(a => [-1, 0, 1].some(b => onMap(r + a, c + b)));
    h += `<div class="${beside ? "rock" : ""}${beside && (s === D.DOOR - 1 || s === D.DOOR + 1) ? " flame" : ""}" style="position:relative;${k}"></div>`;
  }
  $("floor").innerHTML = h;
}
const shieldArc = (face, green) => { const a = d => { const t = (d - 90) * Math.PI / 180; return `${(50 + 46 * Math.cos(t)).toFixed(1)} ${(50 + 46 * Math.sin(t)).toFixed(1)}`; };
  const p = `M${a(face * 45 - 64)}A46 46 0 0 1 ${a(face * 45 + 64)}`; return `<svg class="arcs" viewBox="0 0 100 100"><path d="${p}" stroke="#17120a" stroke-width="13"/><path d="${p}" stroke="${green ? "#57d58a" : "#ffc956"}" stroke-width="8"/></svg>`; };
// ---- Powers: what a hero can do instead of moving, like the Wizard's burst of light. Which hero has one and how strong it is stands in dungeons.js. ----
/** A small staff beside the hero. Its prism shines when the power is ready, and counts the turns while it recharges. */
const staff = (rest, id) => `<svg class="staff${rest ? "" : " ready"}" viewBox="0 0 100 100"><path d="M86 97V42" stroke="#17120a" stroke-width="11"/><path d="M86 97V42" stroke="#c79a5b" stroke-width="5.5"/>${rest
  ? `<circle cx="80" cy="22" r="25" fill="#11181c" stroke="#7f8d96" stroke-width="4"/><text x="80" y="34.5" text-anchor="middle">${rest}</text>`
  : `<defs><linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#ff9fc4"/><stop offset=".3" stop-color="#ffe9a0"/><stop offset=".55" stop-color="#9dffd8"/><stop offset=".8" stop-color="#8ecbff"/><stop offset="1" stop-color="#cba6ff"/></linearGradient></defs><path class="gem" d="M86 1 103 17 98 40 86 50 74 40 69 17Z" fill="url(#${id})" stroke="#17120a" stroke-width="4"/><path d="M86 1 91 18 86 50 80 18ZM69 17l11 1h11l12-1" stroke="#ffffffcc" stroke-width="2"/>`}</svg>`;
const turnsOf = n => `${n} turn${n === 1 ? "" : "s"}`, enemies = n => `${n} ${n === 1 ? "enemy" : "enemies"}`;
/** Turns the enemy on s still misses, counted from now. */
const dazed = (V, s) => V.stun[s];
/** The one line about a power, the first time it would hit somebody. */
const TOLD = `${HOST.save}:power`; let told = false; try { told = !!localStorage.getItem(TOLD); } catch {}
const tellPower = () => { if (told || busy || lesson || step || G.turn) return ""; for (const s of D.cells) { const w = D.burst(G, s) && D.powerOf(G.b[s]); if (w) return `New: tap your ${nameOf(G.b[s])}. Its staff can stun ${enemies(D.lights(G, s).length)} for ${turnsOf(w.turns)}`; } return ""; };
function knowPower() { if (told) return; told = true; try { localStorage.setItem(TOLD, "1"); } catch {} }
/** The button for the power of the hero you tapped, with what it would do from here. */
function drawPower(s) {
  const w = !lesson && !step && !busy && !done() && G.turn === 0 && s >= 0 ? D.powerOf(G.b[s]) : null, b = $("power"); $("info").classList.toggle("armed", !!w); b.hidden = !w; if (!w) return;
  const p = G.b[s], n = D.lights(G, s).length, rest = G.rest[p], full = G.chest === s, can = !rest && !full && n > 0; b.classList.toggle("on", can); b.setAttribute("aria-disabled", !can); b.dataset.from = s;
  b.innerHTML = `<b>${w.call}</b><span>${full ? "hands full" : rest ? `in ${turnsOf(rest)}` : n ? `stuns ${n}` : "hits nobody"}</span>`;
  if (!full) $("info").querySelector("div span").textContent = rest ? wordsFor(p).short : n ? `${n === 1 ? "The lit enemy misses" : "Lit enemies miss"} ${turnsOf(w.turns)}` : `Nobody in view within ${w.range} squares`;
}
$("power").onclick = () => {
  if (busy || step || done()) return; const s = +$("power").dataset.from, p = G.b[s], w = D.powerOf(p), n = D.burst(G, s); if (n) { knowPower(); return commit(n); }
  toast(G.chest === s ? "Its hands are full while it carries the chest" : G.rest[p] ? `The staff is ready again in ${turnsOf(G.rest[p])}` : `It would hit nobody from here. The light goes ${w.range} squares and stops at stone`);
};
/** The light bursts out of the staff, and a ray of every color goes to each enemy it hits. */
async function burstShow(s) {
  const hit = D.lights(G, s), w = D.powerOf(G.b[s]), x = s % 11 + .86, y = (s / 11 | 0) + .24, e = document.createElementNS("http://www.w3.org/2000/svg", "svg"); e.setAttribute("viewBox", "0 0 11 11"); e.setAttribute("class", "burst"); e.style.setProperty("--x", `${x}px`); e.style.setProperty("--y", `${y}px`);
  const seen = D.cells.filter(t => t !== s && D.sees(s, t) <= w.range).map(t => `<rect x="${t % 11}" y="${t / 11 | 0}" width="1" height="1"/>`).join("");
  const rays = hit.map(t => { const a = t % 11 + .5, b = (t / 11 | 0) + .5, l = Math.hypot(a - x, b - y), nx = (y - b) / l, ny = (a - x) / l; return ["#ff86b4", "#ffd97a", "#8dffcf", "#86c5ff", "#c79bff"].map((c, i) => `<path d="M${x} ${y}L${(a + nx * (i - 2) * .13).toFixed(2)} ${(b + ny * (i - 2) * .13).toFixed(2)}" stroke="${c}" pathLength="1"/>`).join(""); }).join("");
  e.innerHTML = `<g class="lit">${seen}</g><g class="rays">${rays}</g><circle class="core" cx="${x}" cy="${y}" r=".9"/><circle class="ring" cx="${x}" cy="${y}" r="${w.range + .5}"/>`; $("men").append(e);
  hear("magic-burst", .6); hear("sparkle", .4); await new Promise(r => setTimeout(r, calm ? 500 : 850)); e.remove();
}
/** What the board shows: the game, or the game with the Warrior halfway through a turn. */
function shown() { return step ? step.after : G; }
function marks() {
  const out = new Map(); if (sel < 0 || busy) return out;
  const p = G.b[sel], mine = p <= 3, V = shown();
  const put = (m, k) => { const t = m.to; if (!out.has(t)) out.set(t, mine ? k : k === "m" ? "p" : k); };
  if (step) { for (const m of step.next) put(D.dec(m), kindOfMark(V, D.dec(m), step.mid)); return out; }
  const list = []; D.movesFrom(G, sel, list);
  for (const n of list) { const m = D.dec(n); if (mine && p === D.WAR && m.mid >= 0) continue; put(m, kindOfMark(G, m, sel)); }
  if (mine && p === D.WAR) for (const [s, n] of twoSteps(list)) { const m = D.dec(n), k = kindOfMark(G, m, sel); out.set(s, `${k === "m" ? "f" : k}${G.chest !== sel ? ` faces" style="--d:${m.dir * 45}deg` : ""}`); }
  return out;
}
/** The squares the Warrior reaches with both his steps in one tap, each with the move that takes him there. Never through somebody: taking someone on the first step stays his own choice, one step at a time. */
function twoSteps(list) {
  const near = new Set(), best = new Map(); for (const n of list) { const m = D.dec(n); if (m.mid < 0) near.add(m.to); }
  for (const n of list) { const m = D.dec(n); if (m.mid < 0 || G.b[m.mid] || m.to === m.from || near.has(m.to)) continue; const cost = costOf(n, m), b = best.get(m.to); if (!b || cost < b[0]) best.set(m.to, [cost, n]); }
  return new Map([...best].map(([s, [, n]]) => [s, n]));
}
/** Which way round is best when more than one gets there: where fewest enemies can take him, then with his shield to the nearest one, then the straightest. */
function costOf(n, m) {
  const bend = Math.abs(D.near[m.from].indexOf(m.mid) - m.dir), turn = Math.min(bend, 8 - bend);
  const g = D.play(D.clone(G), n), foe = D.cells.filter(s => g.b[s] > 3).sort((a, b) => D.dist[a][m.to] - D.dist[b][m.to])[0]; let off = 0;
  if (foe >= 0) { const a = Math.atan2(foe % 11 - m.to % 11, (m.to / 11 | 0) - (foe / 11 | 0)) * 4 / Math.PI - m.dir, x = (a % 8 + 8) % 8; off = Math.min(x, 8 - x); }
  return D.moves(g, true).filter(x => D.dec(x).to === m.to).length * 100 + off * 10 + turn;
}
function kindOfMark(V, m, from) {
  if (m.kind === D.SHOOT) return "s"; if (m.kind === D.LIFT) return "r";
  if (m.to !== from && V.b[m.to]) return "c"; if (m.to === V.chest) return "g"; if (m.to === D.DOOR && V.chest === from) return "g"; return "m";
}
/** Every square where an enemy (or only the one you tapped) could take a hero on its next turn. Under an enemy: it could take back. */
function risky(only = -1) {
  const V = shown(), out = new Set(), g = D.clone(V); g.turn = 1; if (sel >= 0 && V.b[step ? step.mid : sel] <= 3) g.b[step ? step.mid : sel] = 0;
  for (const s of D.cells) { const was = g.b[s]; g.b[s] = V.b[s] === D.WAR && was ? D.WAR : D.ARC; if (D.moves(g, true).some(n => { const m = D.dec(n); if (only >= 0 && m.from !== only) return false; return m.to === s || m.mid === s && D.kindOf(g.b[m.from]) === D.LICH; })) out.add(s); g.b[s] = was; }
  return out;
}
function draw() {
  const V = shown(), M = marks(), R = busy ? new Set() : sel >= 0 && !step && G.b[sel] > 3 ? risky(sel) : danger ? risky() : new Set(), me = step ? step.mid : sel, won = done(); $("floor").classList.toggle("risks", R.size > 0);
  for (const b of $("floor").querySelectorAll("[data-s]")) {
    const s = +b.dataset.s, p = V.b[s]; let h = "";
    for (const [t, k] of trail) if (t === s) h += `<i class="${k}"></i>`;
    if (R.has(s)) h += `<i class="risk"></i>`; if (s === me) h += `<i class="sel"></i>`; if (M.has(s)) h += `<u class="${M.get(s)}"></u>`;
    b.innerHTML = h; b.setAttribute("aria-label", `Row ${11 - (s / 11 | 0)}, ${s % 11 + 1}${p ? ", " + nameOf(p) : ""}${p && V.stun[s] ? `, stunned for ${turnsOf(V.stun[s])}` : ""}${V.chest === s ? ", chest" : ""}${s === D.DOOR ? ", door" : ""}${M.has(s) ? ", you can go here" : ""}`);
  }
  const aim = me >= 0 && !lesson && !step && !busy && !won && G.turn === 0 && D.burst(G, me) ? new Set(D.lights(G, me)) : new Set(); // who the burst would hit
  $("men").classList.toggle("yours", !busy && G.turn === 0 && !won); $("men").style.setProperty("--at", `${-Math.round(performance.now() % 3600)}ms`); // drawn again, the glow goes on where it was
  let h = ""; const raiser = D.cells.some(s => V.b[s] === D.NEC), held = D.carrier(V);
  for (const s of D.cells) {
    const p = V.b[s], pos = `style="left:${s % 11 * CELL}%;top:${(s / 11 | 0) * CELL}%"`;
    if (!p && V.dead[s] && raiser && V.chest !== s) h += `<div class="ghost" ${pos}>${img(PIC[V.dead[s]])}</div>`;
    if (!p && V.chest === s) h += `<div class="loot" data-loot ${pos}>${img("chest")}</div>`;
    if (!p) continue;
    const shield = (p === D.WAR || p === D.UWAR) && held !== s ? shieldArc(p === D.WAR ? V.face : V.uface, p !== D.WAR) : "";
    const w = D.powerOf(p), daze = dazed(V, s);
    h += `<div data-p="${s}" class="${p <= 3 ? "hero" : "foe"}${daze ? " dazed" : ""}${aim.has(s) ? " aim" : ""}${held === s ? " holds" : ""}${s === me ? " up" : ""}" ${pos}>${img(PIC[p])}${shield}${V.chest === s ? img("chest", "bag") : ""}${w ? staff(Math.min(V.rest[p], w.recharge), `gem${s}`) : ""}${daze ? `<b class="daze">${daze}</b>` : ""}</div>`;
  }
  if (path && !busy) h = `<svg class="path" viewBox="0 0 11 11"><polyline points="${path.map(s => `${s % 11 + .5},${(s / 11 | 0) + .5}`).join(" ")}"/></svg>` + h;
  $("men").innerHTML = h;
  drawClock(); $("foes").textContent = D.cells.filter(s => V.b[s] > 3).length;
  { const n = backsLeft(), few = Number.isFinite(n) && !step; $("back").disabled = !step && (!past.length || !n); $("back").classList.toggle("gone", !BACKS[level] && !step); $("left").textContent = few ? String(n) : ""; $("back").setAttribute("aria-label", few ? `Take back, ${n} left` : "Take back"); } $("danger").setAttribute("aria-pressed", danger); $("level").textContent = NAME[level];
  const p = me >= 0 ? V.b[me] : 0, w = p ? wordsFor(p) : WORDS[looking ?? "chest"], carrying = p && held === me, daze = p ? dazed(V, me) : 0;
  const pic = p ? PIC[p] : looking === "door" || looking === "stone" ? null : "chest";
  $("info").innerHTML = `${pic ? img(pic) : "<span></span>"}<div><b>${p > 7 ? "Raised " : ""}${w.name}${carrying ? " with the chest" : ""}</b><span>${carrying ? "1 square a turn, any way. No powers while its hands are full." : daze ? `Stunned for ${daze} more turn${daze === 1 ? "" : "s"}. You can still take it.` : w.short}</span></div><svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8v.01"/></svg>`;
  drawPower(me); $("info").dataset.card = p ? PIC[D.kindOf(p)] : looking ?? "chest";
  if (lesson) return drawLesson(); music(stage()); if (!won && !busy) $("say").textContent = step ? "Second step, or tap the Warrior to stay" : news === idle() && tellPower() || news;
}
let news = "";
/** 1 on the way in, 2 with the chest lifted, 3 once the dragon is there, 0 when it's over. */
const stage = () => done() ? 0 : !G.lifted ? 1 : G.lifted <= QUEST.onLift.after ? 2 : 3;
const idle = () => { const c = D.carrier(G), wyrm = D.cells.some(s => G.b[s] === D.DRA); if (c >= 0) return G.b[c] <= 3 ? `Your ${nameOf(G.b[c])} has the chest. ${stage() === 2 ? "Something is coming" : wyrm ? "Get past the dragon!" : "Back to the door!"}` : `The ${nameOf(G.b[c])} is carrying the chest back`; return G.chest !== D.HOME ? "The chest is on the floor. Get it first!" : past.length ? "Your turn" : CLOCK[level] ? `You have ${CLOCK[level] / 60} minutes. Get the chest and bring it back` : "Get the chest and bring it back to the door"; };

// ---- Moving things ----
const wait = ms => new Promise(r => setTimeout(r, calm ? Math.min(ms, 60) : ms));
async function slide(el, from, to, ms) {
  if (!el) return; const a = at(from), b = at(to);
  if (!calm && el.animate) await el.animate([a, b], { duration: ms, easing: "ease-in-out", fill: "forwards" }).finished.catch(() => {});
  Object.assign(el.style, b);
}
const man = s => $("men").querySelector(`[data-p="${s}"]`);
function drop(s) { const e = man(s); if (e) { e.removeAttribute("data-p"); if (!calm && e.animate) e.animate([{ opacity: 1, scale: 1 }, { opacity: 0, scale: .6 }], { duration: 240, fill: "forwards" }); else e.remove(); } }
/** Shows a move on the board, starting from the square `from` (the Warrior may have taken a step already). */
async function show(m, from, slow) {
  if (m.kind === D.WAIT) return; const p = G.b[m.from], ms = slow ? 260 : 190, el = man(from); el?.classList.add("up");
  if (m.kind === D.SHOOT) {
    const fire = p === D.DRA; hear(fire ? "fire-breath" : "launch-arrow"); const f = document.createElement("div"); f.className = fire ? "ball" : "fly"; if (!fire) f.innerHTML = `<svg viewBox="0 0 24 24" style="rotate:${m.dir * 45}deg"><path d="M12 22V3M8 7l4-5 4 5M9 22l3-3 3 3" stroke-width="2.4"/></svg>`; Object.assign(f.style, at(m.from)); $("men").append(f);
    await slide(f, m.from, m.to, 300); f.remove(); drop(m.to); hear(fire ? "hit-fire" : "capture"); return wait(200);
  }
  if (m.kind === D.BURST) return burstShow(m.from); if (m.kind === D.LIFT) { hear("raise"); return wait(380); }
  if (from === m.to) return; // the Warrior stays after one step
  const road = D.kindOf(p) === D.ASS ? D.road(G, D.enc(m.from, m.to, m.mid, m.kind, m.dir)) : m.mid >= 0 && from === m.from ? [from, m.mid, m.to] : [from, m.to];
  for (let i = 1; i < road.length; i++) {
    await slide(el, road[i - 1], road[i], ms); if (road.length > 3) await wait(70); // one step at a time, so you can see it goes around
    const last = i === road.length - 1, t = road[i]; if (t !== m.from && t !== from && G.b[t] && (last || D.kindOf(p) !== D.ASS)) { drop(t); hear("capture"); if (!last) await wait(120); } else if (last) hear("move");
  }
}
/** What to say about a move, before it's played. */
function tell(m, g) {
  if (m.kind === D.WAIT) return g.turn ? D.cells.some(s => g.stun[s]) ? "Every enemy is stunned" : "" : "You had no move, so your turn went by"; const p = g.b[m.from], who = nameOf(p), hero = p <= 3, took = []; if (m.mid >= 0 && D.kindOf(p) !== D.ASS && g.b[m.mid]) took.push(g.b[m.mid]); if (m.kind !== D.LIFT && m.to !== m.from && g.b[m.to]) took.push(g.b[m.to]);
  if (m.kind === D.BURST) { const n = D.lights(g, m.from).length, t = D.powerOf(p).turns; return `${n === 1 ? "The enemy is" : `${n} enemies are`} stunned for ${turnsOf(t)}`; }
  if (hero) return ""; if (m.kind === D.LIFT) return `The Necromancer raised ${g.dead[m.to] < 11 ? "your " : g.dead[m.to] === D.UASS ? "an " : "a "}${wordsFor(g.dead[m.to]).name}!`;
  const lost = took.map(q => nameOf(q)).join(" and "), had = D.carrier(g); const grabs = m.to === g.chest && m.to !== D.HOME;
  if (grabs && lost) return `The ${who} took your ${lost} and the chest!`; if (grabs) return `The ${who} grabbed the chest!`;
  if (had === m.from && m.to === D.HOME) return "The chest is back where it started"; return lost ? `The ${who} ${m.kind === D.SHOOT ? p === D.DRA ? "burned" : "shot" : "took"} your ${lost}` : "";
}
async function commit(n) {
  const m = D.dec(n), from = step ? step.mid : m.from, slow = G.turn === 1; busy = true; const line = tell(m, G), back = D.cells.map(s => G.turn && G.rest[G.b[s]] === 1 && D.powerOf(G.b[s]) ? s : -1).find(s => s >= 0), mineBefore = D.carrier(G), hits = [];
  if (step?.hit) hits.push(step.mid);
  if (m.mid >= 0 && D.kindOf(G.b[m.from]) !== D.ASS && G.b[m.mid]) hits.push(m.mid); if (m.kind !== D.LIFT && m.to !== m.from && G.b[m.to]) hits.push(m.to);
  sel = -1; const was = step; step = null; for (const u of $("floor").querySelectorAll("u,.sel,.risk")) u.remove();
  if (m.kind === D.BURST) $("say").textContent = line;
  const before = stage(), walked = m.kind === D.MOVE && D.kindOf(G.b[m.from]) === D.ASS ? D.road(G, n) : null; await show(m, from, slow); D.play(G, n); past.push(n); if (past.length === 1 && !used) send({ begun: true }); trail = m.kind === D.WAIT ? [] : m.kind === D.SHOOT || m.kind === D.BURST ? [[m.from, "was"]] : [[m.from, "was"], [m.to, "was"]]; path = walked?.length > 2 ? walked : null; if (path) for (const s of path.slice(1, -1)) trail.push([s, "was"]); else if (m.mid >= 0) trail.push([m.mid, "was"]);
  for (const s of new Set(hits)) { trail = trail.filter(t => t[0] !== s); trail.push([s, "hit"]); }
  const c = D.carrier(G); if (c >= 0 && c !== mineBefore && mineBefore !== m.from) hear("sparkle");
  const ready = back !== undefined && D.powerOf(G.b[back]) && !G.rest[G.b[back]] ? `Your ${nameOf(G.b[back])}'s staff is ready again` : ""; if (ready) hear("sparkle", .3);
  news = line || ready || idle(); keep(); const now = stage();
  if (now === 2 && before === 1 || now === 3 && before < 3) { // a new stage of the story
    draw(); const guest = [...$("men").children].find(e => G.b[e.dataset.p] === D.DRA); if (now === 3 && guest) guest.style.visibility = "hidden";
    await wait(250); if (now === 2) await liftedScene(QUEST); else { await landedScene(QUEST); if (guest) { guest.style.visibility = ""; guest.classList.add("lands"); hear("capture"); await wait(550); } }
  }
  busy = false; draw();
  const end = D.over(G); if (end) { if (end > 0) won(); $("say").textContent = end > 0 ? "You're out!" : "Your heroes have fallen"; hear(end > 0 ? "sparkle" : "checkmate"); music(0); await wait(700); return ending(end); }
  if (G.turn === 1) foes(); else { const all = D.moves(G); if (D.dec(all[0]).kind === D.WAIT) commit(all[0]); }
}

// ---- The enemies' turn ----
let worker = null; try { worker = new Worker(URL.createObjectURL(new Blob([HOST.engine], { type: "text/javascript" }))); worker.onerror = () => { worker = null; if (waiting) waiting(false); }; } catch {}
let waiting = null, asked = 0;
function ask() {
  const job = { id: ++asked, quest: QUEST, moves: past, level }, here = () => new Promise(r => setTimeout(() => r(D.answer(QUEST, past, level)), 30));
  if (!worker) return here();
  return new Promise(r => { waiting = v => { waiting = null; r(v); }; worker.onmessage = e => { if (e.data.id === asked && waiting) waiting(e.data.move); }; worker.postMessage(job); const id = asked; setTimeout(() => { if (id === asked && waiting) { worker = null; waiting(false); } }, 7000); }).then(v => v === false ? here() : v);
}
async function foes() {
  const mine = ++run; busy = true; $("say").textContent = "The dungeon moves"; const [n] = await Promise.all([ask(), wait(350)]);
  if (mine !== run) return; busy = false; commit(n);
}

// ---- Taps ----
$("floor").addEventListener("click", e => {
  const b = e.target.closest("button"); if (!b || busy) return; if (lesson) return learn(+(b.dataset.s ?? -1)); if (done()) return;
  if (b.dataset.stone !== undefined && !step) { const near = nearest(e); if (near < 0) { sel = -1; looking = "stone"; return draw(); } return tap(near); }
  let s = +b.dataset.s; const M = marks(), V = shown(), can = M.has(s) && G.b[sel] <= 3 || V.b[s] && V.b[s] <= 3;
  if (!can && !(V.b[s] > 3)) { const n = nearest(e); if (n >= 0) s = n; } tap(s); // a tap on an enemy is about him, never about the square beside him
});
/** Squares are small on a phone, so a tap just outside a lit square still counts. */
function nearest(e) {
  if (sel < 0 || G.b[sel] > 3 || !e.clientX) return -1; const box = $("floor").getBoundingClientRect(), u = box.width / 11, x = (e.clientX - box.left) / u - .5, y = (e.clientY - box.top) / u - .5;
  let best = -1, far = .72; for (const t of marks().keys()) { const d = Math.hypot(t % 11 - x, (t / 11 | 0) - y); if (d < far) { far = d; best = t; } } return best;
}
/** Why the Warrior can't take the enemy on s, when he looks close enough, or "". */
let refused = -1; function whyNot(s) {
  const V = shown(), from = step ? step.mid : sel, steps = step ? 1 : 2; if (sel < 0 || G.b[sel] !== D.WAR || !(V.b[s] > 3) || Math.max(Math.abs(s % 11 - from % 11), Math.abs((s / 11 | 0) - (from / 11 | 0))) > steps || marks().has(s)) return "";
  if (D.dist[from][s] > steps) return "He's too many steps away. There's a wall between you";
  if (D.kindOf(V.b[s]) === D.WAR) return "His shield stops you from here. Get beside him or behind him";
  return "You can't reach him from here this turn";
}
function tap(s) {
  const why = refused === s && !step ? "" : whyNot(s); refused = why ? s : -1; if (why) return toast(why); // tapping him again shows who he is
  if (step) {
    if (s === step.mid) return commit(step.stay);
    const n = step.next.find(x => D.dec(x).to === s); return n === undefined ? toast("Make the second step, or tap the Warrior to stay") : commit(n);
  }
  const M = marks(); if (sel >= 0 && M.has(s) && G.b[sel] <= 3) {
    const list = []; D.movesFrom(G, sel, list); const go = list.filter(x => { const m = D.dec(x); return m.to === s && (G.b[sel] !== D.WAR || m.mid < 0); })[0];
    if (!go) return commit(twoSteps(list).get(s)); const next = G.b[sel] === D.WAR ? list.filter(x => D.dec(x).mid === s) : []; if (!next.length) return commit(go); return firstStep(go, next, s);
  }
  looking = null; const p = G.b[s]; if (p && D.burst(G, s) && sel !== s) knowPower();
  if (p) { sel = sel === s ? -1 : s; } else { sel = -1; looking = s === G.chest ? "chest" : s === D.DOOR ? "door" : null; }
  draw();
}
async function firstStep(go, next, mid) {
  const m = D.dec(go), hit = !!G.b[mid], after = D.play(D.clone(G), go); busy = true; for (const u of $("floor").querySelectorAll("u")) u.remove();
  await slide(man(sel), sel, mid, 170); if (hit) { drop(mid); hear("capture"); } else hear("move"); busy = false; step = { mid, next, stay: go, after, hit }; draw();
}
let toasting; function toast(t) { let e = $("toast"); if (!e) { e = document.createElement("div"); e.id = "toast"; e.setAttribute("role", "status"); document.body.append(e); } e.textContent = t; e.classList.add("on"); clearTimeout(toasting); toasting = setTimeout(() => e.classList.remove("on"), Math.max(2200, t.length * 55)); }
$("back").onclick = takeBack;
function takeBack() {
  if (step) { step = null; return draw(); } if (!past.length || !backsLeft() || left <= 0) return; used++; run++; asked++; busy = false;
  const list = past.slice(0, -1); replay(list); while (G.turn === 1 && past.length) replay(past.slice(0, -1)); sel = -1; trail = []; path = null; news = idle(); keep(); draw();
}
$("danger").onclick = () => { danger = !danger; draw(); if (danger) toast("Red squares: an enemy can take you there next turn"); };
$("again").onclick = () => past.length ? sheet(`<div class="top"><h2>Restart the level?</h2></div><p>You go back to turn 1.</p><button class="btn main" data-do="new">Restart</button><button class="btn" data-do="close">Keep playing</button>`) : toast("You're already at the start");
$("info").onclick = () => card($("info").dataset.card); $("menu").onclick = menu; $("level").onclick = menu;

// ---- Sheets ----
const sheet = (html, cls = "") => { $("over").innerHTML = `<div class="sheet ${cls}" role="dialog" aria-modal="true">${html}</div>`; send({ open: !cls }); $("over").querySelector("[autofocus]")?.focus({ preventScroll: true }); };
const close = () => { $("over").innerHTML = ""; send({ open: false }); };
$("over").addEventListener("click", e => {
  if (e.target === $("over")) { if (!$("over").querySelector(".end")) close(); return; } const b = e.target.closest("[data-do]"); if (!b) return; const [a, v] = b.dataset.do.split(":");
  if (a === "close") close(); if (a === "new") { close(); fresh(); } if (a === "back") { close(); takeBack(); } if (a === "card") card(v, true); if (a === "guide") guide(); if (a === "intro") { close(); startLesson(); } if (a === "menu") menu();
  if (a === "level") { if (CLOCK[v] && v !== level && past.length && !done()) return fromStart(v); setLevel(v); menu(); } if (a === "over") { close(); level = v; fresh(); } if (a === "sound") { SOUND.open = true; send({ sound: true }); } if (a === "badge") send({ badge: true }); if (a === "share") send({ share: level }); if (a === "like") send({ like: true }); if (a === "talk") send({ talk: true }); if (a === "again") { prize = { state: "saving" }; showPrize(); send({ again: true }); }
});
addEventListener("keydown", e => { if (e.key === "Escape" && !$("over").querySelector(".end")) close(); });
const NAME = { easy: "Easy", normal: "Medium", hard: "Hard", impossible: "Impossible" }, CHEST = { easy: "Wood chest", normal: "Silver chest", hard: "Gold chest", impossible: "Crystal chest" };
const TIMED = l => `There are no take backs, and you have ${CLOCK[l] / 60} minutes for the whole raid. The clock runs only on your turns.`;
const LEVEL = { easy: "On Easy they miss a lot, and you can take back as often as you like.", normal: "On Medium they see your next move, but they slip now and then. The Assassin doesn't. You get 2 take backs a game.", hard: `On Hard they don't slip. ${TIMED("hard")}`, impossible: `On Impossible they look further ahead and don't slip. ${TIMED("impossible")}` };
function setLevel(v) { if (v === level) return; const over = done(); level = v; if (!over) wind(); news = past.length ? news : idle(); keep(); draw(); }
/** A level with a clock is played from turn 1, so nobody can think on Easy and finish on Hard. */
function fromStart(v) {
  const n = NAME[level], h = NAME[v];
  sheet(`<div class="top"><h2>Start over on ${h}?</h2></div><p>${h} is played from turn 1, with ${CLOCK[v] / 60} minutes on the clock and no take backs. The raid you're in now ends.</p><button class="btn main" data-do="over:${v}">Start over on ${h}</button><button class="btn" data-do="close">Keep playing on ${n}</button>`);
}
function menu() {
  sheet(`<div class="top"><h2>Menu</h2><button class="round" data-do="close" aria-label="Close"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18"/></svg></button></div>
  <p>${LEVEL[level]} Win to get the ${CHEST[level].toLowerCase()}.</p><div class="lv">${HOST.levels.map(l => `<button class="btn" data-do="level:${l}" aria-pressed="${l === level}">${NAME[l]}</button>`).join("")}</div>
  <button class="btn" data-do="guide">How to play</button><button class="btn" data-do="sound">Sound is ${SOUND.on ? "on" : "off"}</button><button class="btn main" data-do="new">Restart the level</button>`);
}
const HERO = { W: "war", A: "arc", Z: "wiz" };
/** What a power does, in full, made from its numbers. */
const powerLines = w => [`${w.name}: instead of moving, its staff can light up. Every enemy it has in view up to ${w.range} squares away misses its next ${turnsOf(w.turns)}.`, "A stunned enemy can still be taken, and it guards nothing. The number on it is how many turns it still misses.", `Stone blocks the light, other pieces don't. Then the staff needs ${turnsOf(w.recharge)} to recharge, and the number beside it counts down.`];
const powerGuide = k => { const w = QUEST.powers[k]; return `<li>Your ${WORDS[HERO[k]].name}'s staff can stun every enemy in view up to ${w.range} squares away for ${turnsOf(w.turns)}. Tap the ${WORDS[HERO[k]].name}, then ${w.call}. It takes ${turnsOf(w.recharge)} to recharge.</li>`; };
function guide() {
  sheet(`<div class="top"><h2>How to play</h2></div>${QUEST.intro ? `<button class="btn" data-do="intro">Play the intro</button>` : ""}<ul>
  <li>Your three heroes start at the door. You move one of them, then one enemy moves.</li><li>Land on the chest to pick it up. The hero carrying it goes only 1 square a turn.</li>
  <li>If that hero is taken, the chest drops. Enemies can carry it back.</li><li>Lifting the chest wakes something up. Leave someone near the door.</li>${QUEST.powers ? D.cells && Object.keys(QUEST.powers).map(k => powerGuide(k)).join("") : ""}<li>Bring the chest to the door to win. Lose all three heroes and it's over.</li><li>Tap any piece, friend or enemy, to see where it can go. Some move differently here than in other Prism Chess games. Squares shaded red are where an enemy can take you.</li></ul>
  <div class="who">${["war", "arc", "wiz", "ske", "nec", "ass", "lich", "chest"].map(k => `<button data-do="card:${k}">${img(k)}${WORDS[k].name}</button>`).join("")}</div><button class="btn main" data-do="close">Back to the game</button>`);
}
/** A small open floor that shows where a piece goes and what it can take, worked out by the rules themselves. */
function reach(kind) {
  const p = PIC.indexOf(kind); if (p < 1) return ""; const open = { map: Array(7).fill(".......") }, mid = 3 * 11 + 3, foe = p <= 3 ? D.SKE : D.ARC, kinds = new Set(); let h = "";
  D.load(open); const blank = () => { const g = D.start(open); g.b[mid] = p; g.face = 0; g.turn = p <= 3 ? 0 : 1; return g; };
  const walk = new Set(), hit = new Map(), a = []; D.movesFrom(blank(), mid, a); a.forEach(n => walk.add(D.dec(n).to));
  for (const s of D.cells) if (s !== mid) { const g = blank(); g.b[s] = foe; const b = []; D.movesFrom(g, mid, b); for (const n of b) { const m = D.dec(n); if (m.to === s) hit.set(s, m.kind === D.SHOOT ? "s" : "c"); } }
  for (const s of D.cells) { const m = s !== mid && walk.has(s) ? "m" : "", t = hit.get(s) ?? "", r = kind === "nec" && D.dist[s][mid] === 1 ? "r" : ""; [m, t, r].forEach(x => x && kinds.add(x));
    h += `<div class="sq ${((s / 11 | 0) + s % 11) % 2 ? "light" : "dark"}">${s === mid ? img(kind) : ""}${r ? `<u class="r"></u>` : ""}${t && !(r && t) ? `<u class="${t}"></u>` : ""}${m ? `<u class="m"></u>` : ""}</div>`; }
  D.start(QUEST);
  const say = { m: "It can go here", c: "It can take here", s: kind === "dra" ? "Its fire can hit here" : "It can shoot here", r: "It can raise here" };
  return `<div class="how"><div class="mini">${h}</div><div class="key">${[...kinds].map(k => `<div><u class="${k}"></u>${say[k]}</div>`).join("")}</div></div>`;
}
function card(kind, fromGuide) {
  const w = WORDS[kind], extra = Object.entries(QUEST.powers ?? {}).find(([k]) => HERO[k] === kind); sheet(`<div class="top">${kind === "door" || kind === "stone" ? "" : img(kind)}<h2>${w.name}</h2></div>${reach(kind)}<ul>${[...w.lines, ...(extra ? powerLines(extra[1]) : [])].map(l => `<li>${l}</li>`).join("")}</ul><button class="btn main" data-do="${fromGuide ? "guide" : "close"}">${fromGuide ? "Back" : "Got it"}</button>`);
}
function ending(won) {
  const late = !D.over(G), spare = Number.isFinite(left) ? `, with ${mmss(left)} left` : "", t = Math.ceil(past.length / 2), alive = D.cells.filter(s => G.b[s] && G.b[s] <= 3).map(s => nameOf(G.b[s])), names = alive.length > 1 ? alive.slice(0, -1).join(", ") + " and " + alive.at(-1) : alive[0];
  const next = HOST.levels[HOST.levels.indexOf(level) + 1];
  sheet(won > 0 ? `<img src="${HOST.chests[level]}" alt=""><h2>You got out with the chest</h2><p>${t} turns on ${NAME[level]}${spare}. ${alive.length === 3 ? "All three heroes made it." : `Still standing: ${names}.`} ${QUEST.story.won}</p><div id="prize" role="status"></div><button class="btn" data-do="share"><svg viewBox="0 0 24 24"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m8.6 13.5 6.8 4M15.4 6.5l-6.8 4"/></svg>Share</button>${next ? `<button class="btn" data-do="over:${next}">Play ${NAME[next]} for the ${CHEST[next].toLowerCase()}</button>` : ""}<div class="two"><button class="btn" data-do="new">${next ? `Play ${NAME[level]} again` : "Play again"}</button><button class="btn" data-do="close">Look at the board</button></div>`
    : `${img("chest")}<h2>${late ? "Time's up" : "The dungeon keeps its treasure"}</h2><p>${late ? `You ran out of time on turn ${Math.floor(past.length / 2) + 1}. ${QUEST.story.late}` : `Your last hero fell on turn ${t}. ${QUEST.story.lost}`}</p>${backsLeft() ? `<button class="btn main" data-do="back">Take back the last turn${level === "normal" ? ` (${backsLeft()} left)` : ""}</button><button class="btn" data-do="new">Restart the level</button>` : `<button class="btn main" data-do="new">Restart the level</button><button class="btn" data-do="close">Look at the board</button>`}`, won > 0 ? "end" : "end lost"); showPrize();
  $("over").querySelector(".end").insertAdjacentHTML("beforeend", `<div class="rate" role="group" aria-label="Rate ${QUEST.name}"><span>What did you think?</span>${prisms()}</div><div class="word"><button data-do="like" aria-label="Like ${QUEST.name}"><svg viewBox="0 0 24 24"><path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8l1 1.1L12 21.2l7.8-7.7 1-1.1a5.5 5.5 0 0 0 0-7.8z"/></svg></button><button data-do="talk"><svg viewBox="0 0 24 24"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>Comment</button></div>`); showHeart();
}
/** One to five prisms. A tap opens the app's own box, which asks the rest. */
const LIGHT = ["#f3b0a8", "#edd39a", "#a9dfb4", "#93cdf0", "#cdb4f0"], prisms = () => LIGHT.map((c, i) => `<button data-rate="${i + 1}" style="--c:${c}" aria-label="${i + 1} out of 5"><svg viewBox="0 0 24 24"><path d="M11 3 2.6 18.4 14.4 21.2Z"/><path d="M11 3 14.4 21.2 21.4 16.4Z"/></svg></button>`).join("");
$("over").addEventListener("click", e => { const b = e.target.closest("[data-rate]"); if (b) send({ rate: +b.dataset.rate }); });
let rated = 0; function showRated() { for (const b of $("over").querySelectorAll("[data-rate]")) b.classList.toggle("lit", +b.dataset.rate <= rated); }
/** The heart at the end of a raid, as the app has it. */
let liked = false; function showHeart() { $("over").querySelector("[data-do=like]")?.setAttribute("aria-pressed", liked); showRated(); }
// ---- The prize. The app keeps it, after the server has gone over the raid; this only shows how that's going. ----
let prize = null;
function won() { prize = { state: "saving" }; send({ won: { level, moves: past } }); }
const PRIZE = {
  saving: c => `<p>Checking your raid…</p>`,
  kept: c => `<p><b>The ${c} is yours.</b> It's on your page and by your name in the forum.</p><button class="btn main" data-do="badge">See my page</button>`,
  had: c => `<p>You already have the ${c}.</p>`,
  visitor: c => `<p><b>Sign in to keep the ${c}.</b> An account is free. It waits on this device until then.</p><button class="btn main" data-do="badge">Sign in or join</button>`,
  halfway: c => `<p><b>Finish your account to keep the ${c}.</b> Pick a player name and it's yours.</p><button class="btn main" data-do="badge">Finish my account</button>`,
  blocked: c => `<p>This browser won't save your win. Sign in first, then win the ${c} again.</p>`,
  failed: c => `<p>The ${c} didn't save. Your win is still on this device.</p><button class="btn main" data-do="again">Try again</button>`,
  refused: c => `<p>This raid couldn't be checked, so the ${c} wasn't given.</p>`,
};
function showPrize() { const e = $("prize"); if (e && prize) e.innerHTML = PRIZE[prize.state](CHEST[prize.level ?? level].toLowerCase()); }
/** Stage 1: the title, where a level is chosen, then the mission. Only when the page opens: a restart goes straight to the board. */
const TELL = { easy: "Enemies miss a lot. Unlimited take backs.", normal: `Enemies slip now and then. ${BACKS.normal} take backs.`, hard: `Enemies don't slip. ${CLOCK.hard / 60} minute clock, no take backs.`, impossible: `Enemies look further ahead. ${CLOCK.impossible / 60} minute clock, no take backs.` };
async function begin() {
  const levels = HOST.levels.map(id => ({ id, name: NAME[id], prize: CHEST[id], line: TELL[id], won: HOST.won.includes(id) }));
  const first = QUEST.intro && !seenIntro();
  if (await missionScene(QUEST, levels, setLevel) === "guide") guide(); else if (first) startLesson();
}

// ---- The intro: a few taps on the real board, the first time and again from How to play ----
// Each quest gives its own steps, see intro in dungeons.js. It shows the dungeon as it stands on turn 1 and
// nothing done in it is kept: the raid is put aside, as it was, and comes back when the intro is over.
const INTRO = `${SAVE}:intro`, seenIntro = () => { try { return !!localStorage.getItem(INTRO) || knows; } catch { return knows; } };
const IS = { hero: s => G.b[s] > 0 && G.b[s] <= 3, enemy: s => G.b[s] > 3, chest: s => s === G.chest, door: s => s === D.DOOR };
async function startLesson() {
  while (busy) await wait(60); if (lesson || $("over").innerHTML || !$("scene").hidden) return; // the enemies finish their turn first
  lesson = { at: 0, raid: { G, sel, step, danger, looking, trail, path } };
  G = D.start(QUEST); sel = -1; step = null; danger = false; looking = null; trail = []; path = null;
  $("app").classList.add("learning"); $("info").hidden = true; $("lesson").hidden = false; draw();
}
function endLesson() {
  if (!lesson || busy) return; ({ G, sel, step, danger, looking, trail, path } = lesson.raid); lesson = null;
  try { localStorage.setItem(INTRO, "1"); } catch {} knows = true;
  $("app").classList.remove("learning"); $("info").hidden = false; $("lesson").hidden = true; draw();
}
function nextStep() { if (busy) return; sel = -1; if (++lesson.at >= QUEST.intro.length) endLesson(); else draw(); }
/** Lights up what the step is about and says it. */
function drawLesson() {
  const all = QUEST.intro, now = all[lesson.at], shows = sel >= 0;
  $("say").textContent = ""; $("men").classList.toggle("shows", shows);
  for (const e of $("men").children) e.classList.toggle("dim", !shows && !(e.dataset.p ? IS[now.on](+e.dataset.p) : now.on === "chest" && "loot" in e.dataset));
  if (!now.then) for (const b of $("floor").querySelectorAll("[data-s]")) if (IS[now.on](+b.dataset.s)) b.insertAdjacentHTML("beforeend", `<i class="here"></i>`);
  const last = lesson.at === all.length - 1, go = shows || !now.then;
  $("lesson").innerHTML = `<p role="status">${shows ? now.then : now.say}</p><div><span aria-label="Step ${lesson.at + 1} of ${all.length}">${all.map((_, i) => `<b${i <= lesson.at ? ` class="on"` : ""}></b>`).join("")}</span>
    <button data-learn="skip">Skip</button>${go ? `<button class="on" data-learn="next">${last ? "Start" : "Next"}</button>` : ""}</div>`;
}
$("lesson").onclick = e => { const b = e.target.closest("[data-learn]"); if (b) b.dataset.learn === "skip" ? endLesson() : nextStep(); };
/** A tap on the board during the intro. */
async function learn(s) {
  const now = QUEST.intro[lesson.at]; if (!now.then) return IS[now.on](s) && nextStep();
  if (sel >= 0 && G.b[sel] <= 3 && marks().has(s)) { // they try the move: the hero goes there and comes back
    const from = sel, e = man(from); busy = true; e?.classList.add("up"); await slide(e, from, s, 220); hear("move"); await wait(450); await slide(e, s, from, 220); busy = false; return nextStep();
  }
  if (IS[now.on](s)) { sel = s; draw(); }
}
function fresh() { prize = null; run++; asked++; busy = false; sel = -1; step = null; trail = []; path = null; looking = null; used = 0; wind(); replay([]); news = idle(); keep(); draw(); }

// ---- Talking with the app around it ----
function send(message) { parent.postMessage({ quest: QUEST.id, ...message }, window.origin); }
addEventListener("message", e => {
  if (e.source !== parent) return; const m = e.data ?? {};
  if (m.sound) { HOST.sound = m.sound; music(SOUND.stage, true); if ($("over").querySelector("[data-do=sound]")) menu(); }
  if ("liked" in m) { liked = m.liked; showHeart(); }
  if (m.rated) { rated = m.rated; showRated(); }
  if ("hold" in m) { held = m.hold; drawClock(); }
  if (m.prize) { prize = m.prize; showPrize(); }
  if (m.close && !$("over").querySelector(".end")) close();
});

// ---- Begin ----
for (const src of Object.values(HOST.chests)) new Image().src = src; // so the prize is there even if the connection goes
D.start(QUEST); drawFloor(); document.body.classList.toggle("calm", calm);
let knows = false; // someone who has played before doesn't need the intro
{ const s = saved(); knows = !!(s?.past?.length || s?.over || HOST.won.length); level = s?.level === "hard" && !s.v && HOST.levels.includes("impossible") ? "impossible" : HOST.levels.includes(s?.level) ? s.level : "easy"; /* Impossible was called Hard before v 2 */ wind(); const same = s?.drawing === drawing && Array.isArray(s.past); if (same) { used = s.used || 0; if (Number.isFinite(s.left)) left = Math.min(left, s.left); } replay(same ? s.past : []); news = idle(); draw();
  if (done()) fresh(); else if (G.turn === 1) foes(); if (past.length) document.addEventListener("click", openSound, { once: true }); else begin(); }

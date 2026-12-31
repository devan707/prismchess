// Which screen is open, what's been answered, and what every tap does.
const fresh = () => ({ at: "create", idea: IDEA, ans: {}, trial: {}, said: "", react: "", art: { P: 1, N: 1 }, drawn: {}, worn: {}, credits: 10, wish: false, step: "", power: null, pow: { ...POWER }, powSaid: WISH, part: "who", beat: 2, from: "board", hand: null, sq: null, side: "w", one: "", puzzled: false, running: false });
let S = fresh(), sheet = "", timer = 0, G = null, tip = 0;
const $ = id => document.getElementById(id), calm = matchMedia("(prefers-reduced-motion:reduce)");
/** The game as the board shows it: settled answers, then the one being tried. */
const view = () => ({ ...FIRST, ...S.ans, ...S.trial, power: S.power });

const NEXT = { snow: "horse", horse: "board", board: "wish", wish: "test", test: "art" };
const KEY = { snow: "snow", horse: "horse", board: "board", wish: "shape", test: "queen" };

/** The square to look at while a question is open. */
function demo() {
  const v = view(), t = S.trial, at = start(v);
  if (v.shape !== "sq" || S.hand) return {};
  if (S.at === "snow" && t.snow) {
    delete at["1,3"]; at["3,3"] = "wP";
    if (t.snow === "plain") { delete at["6,4"]; at["4,4"] = "bP"; } else if (t.snow === "two") { delete at["6,3"]; at["5,3"] = "bP"; }
    return { at, sel: [3, 3], marks: reach(at, v, 3, 3), ball: t.snow === "plain" ? null : { c: 3, from: 3, to: t.snow === "two" ? 5 : 6 } };
  }
  if (S.at === "horse" && t.horse) { delete at["0,1"]; at["3,3"] = "wN"; return { at, sel: [3, 3], marks: reach(at, v, 3, 3) }; }
  return {};
}
function demoQueen() {
  const v = view(), at = start(v); if (S.hand) return {};
  const c = v.shape === "hex" ? 5 : 3; delete at[`7,${c}`]; at[`4,${c}`] = "bQ";
  return { at, sel: [4, c], marks: reach(at, v, 4, c) };
}
function reachNew() {
  const v = view(), at = start(v), c = v.shape === "hex" ? 5 : 3; if (S.hand) return {};
  delete at[`0,${layout(v).off + 1}`]; at[`3,${c}`] = "wN";
  const all = reach(at, v, 3, c), old = new Set(reach(at, { ...v, horse: S.ans.horse }, 3, c).map(m => `${m.r},${m.c}`));
  return { at, sel: [3, c], marks: all, fresh: all.filter(m => !old.has(`${m.r},${m.c}`)).map(m => [m.r, m.c]) };
}

/** Opens a screen. Anything it needs that nobody answered yet gets the Wizard's pick. */
function go(id, keepSaid) {
  clearTimeout(timer);
  const i = SCREENS.findIndex(s => s.id === id), at = k => SCREENS.findIndex(s => s.id === k);
  for (const k in KEY) if (i > at(k) && !S.ans[KEY[k]] && id !== "limit" && id !== "back") S.ans[KEY[k]] = PICK[KEY[k]];
  if (id === "back" && !S.ans.horse) Object.assign(S.ans, { snow: S.ans.snow ?? "two", horse: "fly" });
  if (id === "limit") for (const k in PICK) S.ans[k] ??= PICK[k];
  if ((id === "drawn" || i > at("drawn")) && !S.settled && id !== "back") {
    if (id === "drawn" && !cost() && !Object.keys(S.drawn).length) S.art = { P: 1, N: 1 };
    if (id !== "drawn" && !S.paid) S.art = Object.fromEntries([...ALL].map(p => [p, 1]));
    if (!S.paid) pay();
    if (id !== "drawn") wear();
  }
  if (!keepSaid) S.said = S.react = "";
  S.at = id; S.trial = {}; S.puzzled = false; S.step = ""; S.sq = null; S.one = ""; sheet = ""; S.running = id === "test";
  if (id === "wish") S.trial = { shape: "hex" };
  if (S.running) run();
  if (id === "power") { if (S.power) S.pow = { ...S.power }; S.part = "who"; again(); }
  try { history.replaceState(null, "", "#" + id); } catch { }
  draw(true);
}
/** Plays the little scene on the power screen, changing only the board. */
function again() {
  clearTimeout(timer); S.beat = calm.matches ? 2 : 0;
  const next = () => { if (S.at !== "power" || S.beat > 1) return; S.beat++; const d = document.querySelector("#app .desk"); if (d) { const t = document.createElement("div"); t.innerHTML = powDesk(); d.replaceWith(t.firstChild); } timer = setTimeout(next, 750); };
  if (S.beat < 2) timer = setTimeout(next, 1000);
}
function run() {
  let n = 0; const tick = () => { const m = $("run"); if (m) m.children[n]?.classList.add("on"); if (++n > 10 || calm.matches) { S.running = false; return draw(true); } timer = setTimeout(tick, 210); };
  timer = setTimeout(tick, 250);
}
const pay = () => { for (const p of ALL) if (S.art[p] && !S.drawn[p]) { S.drawn[p] = 1; S.credits--; } S.paid = true; };
const wear = () => { S.worn = Object.fromEntries([...ALL].filter(p => S.art[p] && S.drawn[p]).map(p => [p, 1])); S.settled = true; };

function draw(top) {
  const i = SCREENS.findIndex(s => s.id === S.at), old = document.querySelector("#app .scroll")?.scrollTop ?? 0;
  $("app").innerHTML = SCREENS[i].draw();
  const sc = document.querySelector("#app .scroll"); if (sc) sc.scrollTop = top ? 0 : old;
  $("where").innerHTML = `<i>${i + 1} of ${SCREENS.length}</i> <b>${SCREENS[i].name}</b> ${ico("Menu", 17)}`;
  $("prev").disabled = !i; $("next").disabled = i === SCREENS.length - 1;
  $("list").innerHTML = listHtml();
  over();
}
const listHtml = () => SCREENS.map((s, i) => `<button class="go" data-a="go:${s.id}" ${s.id === S.at ? 'aria-current="true"' : ""}><span>${i + 1}</span>${s.name}</button>`).join("");
const head = t => `<div class="head"><h2>${t}</h2><button class="ib" data-a="close" aria-label="Close">${ico("X")}</button></div>`;

function over() {
  const o = $("over"), v = view();
  if (!sheet) return void (o.innerHTML = "");
  if (sheet === "screens") o.innerHTML = `<div class="sheet">${head("About these drawings")}<p>A player says what they want, and the Wizard builds it with them. Everything can be tapped. Nothing in the game has changed.</p><div style="margin:12px 0 22px">${listHtml()}</div>${NOTES}<button class="btn plain" data-a="reset" style="width:100%;margin-top:20px">Start over</button></div>`;
  if (sheet === "talk") {
    const q = [["idea", "Your idea", S.idea], ["snow", "Snowmen", S.ans.snow && SHORT.snow[S.ans.snow]], ["horse", "Horses", S.ans.horse && SHORT.horse[S.ans.horse]], ["board", "Board", S.ans.board && SHORT.board[S.ans.board]], ["wish", "Shape", S.ans.shape && SHORT.shape[S.ans.shape]], ["test", "Queens", S.ans.queen && SHORT.queen[S.ans.queen]], ["power", "Power", S.power && powName(S.power)]].filter(x => x[2]);
    const used = S.at === "limit" ? 10 : Math.min(9, q.length);
    o.innerHTML = `<div class="sheet">${head("Our talk so far")}${q.map(([id, a, b]) => `<div class="row" style="padding:9px 0;border-top:1px solid var(--edge)"><div class="grow"><p class="soft sm">${a}</p><b style="font-weight:500">${esc(b)}</b></div><button class="btn plain" data-a="go:${id === "idea" ? "tell" : id}" style="min-height:44px">Change</button></div>`).join("")}<div class="card" style="margin-top:14px">${meter(10 - used)}<p class="sm">${used === 10 ? "No free talk left. More on Monday." : "Free talk left this week. It fills up again on Monday."}</p></div></div>`;
  }
  if (sheet === "big" || sheet === "play" || sheet === "both") o.innerHTML = arena(v);
}
/** The large board. In "play" and "both" the pieces can be moved. */
function arena(v) {
  const id = G.sel && G.at[String(G.sel)], live = sheet !== "big", cold = id && G.ice.includes(String(G.sel));
  const cast = live && id?.[1] === "P" && id[0] === G.turn && !cold && !G.over && v.power?.when === "tap";
  const note = G.over ? `${G.over} wins.` : sheet === "both" ? `${G.turn === "w" ? "Santa's" : "Krampus's"} move.` : sheet === "play" ? "You're Santa. Tap a piece, then a square." : "Tap any piece to see what it does.";
  return `<div class="sheet full"><header class="bar" style="padding-left:14px"><h1 class="long">${sheet === "both" ? "Both sides" : NAME}</h1><button class="ib" data-a="close" aria-label="Close">${ico("X")}</button></header><div class="arena">${live ? `<div class="who ${G.turn === "b" && !G.over ? "edge" : ""}"><b class="t">${sheet === "play" ? "Computer" : "Krampus"}</b></div>` : ""}${boardHtml(v, S.worn, { at: G.at, sel: G.sel, ice: G.ice, marks: G.sel && !cold ? reach(G.at, v, ...G.sel) : [], tap: "sq" })}<div class="who ${live && G.turn === "w" && !G.over ? "edge" : ""}" role="status">${id ? `<b class="t">${nameOf(id)}</b><p class="soft">${cold ? "Frozen for one turn." : movesOf(id, v)}</p>${cast ? `<button class="btn glass" data-a="cast" style="margin-top:8px;width:100%;min-height:44px">Use ${powName(v.power)}</button>` : ""}` : `<b class="t">${live ? "Your board" : "Take a look"}</b><p class="soft">${note}</p>`}${id ? `<div class="legend"><span><u style="border-color:var(--move);background:var(--move)"></u>Move</span><span><u style="border-color:var(--take)"></u>Capture</span>${id[1] === "P" && v.snow !== "plain" ? `<span><u style="border-color:var(--shoot)"></u>Shoot</span>` : ""}</div>` : ""}</div>${live ? `<p class="soft sm" style="text-align:center">Only a taste. This drawing doesn't know check.${G.over ? "" : ""}</p>` : ""}</div></div>`;
}
function tapSquare(k) {
  const v = view(), [r, c] = k.split(",").map(Number), p = G.at[k], live = sheet !== "big";
  if (live && G.over) return;
  if (live && G.sel && !G.ice.includes(String(G.sel))) { const m = reach(G.at, v, ...G.sel).find(m => m.r === r && m.c === c && !m.idle); if (m && G.at[String(G.sel)][0] === G.turn) { play(G.sel, m); if (sheet === "play" && !G.over) timer = setTimeout(answer, 550); return over(); } }
  G.sel = p && String(G.sel) !== k ? [r, c] : null; over();
}
function play(from, m) {
  const f = String(from), t = `${m.r},${m.c}`, hit = G.at[t];
  G.at[t] = m.k === "s" ? undefined : G.at[f]; if (m.k === "s") delete G.at[t]; else delete G.at[f];
  if (G.at[t]?.[1] === "P" && (m.r === 0 || m.r === layout(view()).rows - 1)) G.at[t] = G.at[t][0] + "Q";
  if (hit?.[1] === "K") G.over = hit[0] === "b" ? "Santa" : "Krampus";
  const p = view().power;
  if (p?.when === "taken" && hit?.[1] === "P") passTurn(m.r, m.c, hit[0]);
  else if (p?.when === "takes" && hit && G.at[m.k === "s" ? f : t]?.[1] === "P") passTurn(...(m.k === "s" ? from : [m.r, m.c]), G.turn);
  else passTurn();
}
/** Ends a turn: the side that moved thaws, then any power goes off. */
function passTurn(r, c, side) {
  G.ice = G.ice.filter(k => G.at[k] && G.at[k][0] !== G.turn);
  if (side) { const x = strike(G.at, view(), r, c, side, view().power); G.at = x.at; G.ice = [...new Set([...G.ice, ...x.ice])]; }
  G.turn = G.turn === "w" ? "b" : "w"; G.sel = null;
}
function answer() {
  if (sheet !== "play") return; const v = view(), worth = { K: 99, Q: 9, R: 5, N: 4, B: 3, P: 1 }, all = [];
  for (const k in G.at) if (G.at[k]?.[0] === "b" && !G.ice.includes(k)) for (const m of reach(G.at, v, ...k.split(",").map(Number))) if (!m.idle) all.push([k.split(",").map(Number), m, (worth[G.at[`${m.r},${m.c}`]?.[1]] ?? 0) * 3 + Math.random() * 2]);
  if (!all.length) return; all.sort((a, b) => b[2] - a[2]); play(all[0][0], all[0][1]); over();
}
function toast(t) { const e = $("toast"); e.textContent = t; e.classList.add("on"); clearTimeout(tip); tip = setTimeout(() => e.classList.remove("on"), 3200); }

const DO = {
  go: id => go(id), step: n => { const i = SCREENS.findIndex(s => s.id === S.at) + +n; if (SCREENS[i]) go(SCREENS[i].id); },
  sheet: s => { sheet = s; if (s !== "screens" && s !== "talk") G = { at: { ...(S.hand ?? start(view())) }, sel: null, ice: [], turn: "w", over: "" }; over(); },
  close: () => { sheet = ""; over(); }, reset: () => { S = fresh(); go("create"); }, toast,
  leave: () => { S.from = S.at === "back" ? S.from : S.at; go("back"); },
  resume: () => { const id = S.from; go(id); },
  idea: k => { S.idea = IDEAS[k]; draw(); }, begin: () => { S.idea = $("idea").value; if (S.idea.trim() === IDEA) go("idea"); else toast("This drawing only follows the Christmas game. Tap Christmas to go on."); },
  alt: s => { S.trial = s ? { shape: s } : {}; draw(true); }, onlydraw: () => toast("Not in this drawing."),
  fill: t => { $("say").value = t; $("say").focus(); },
  try: kv => { const [k, x] = kv.split("="); S.trial = { [k]: x }; S.puzzled = false; draw(); },
  keep: () => settle(false),
  youpick: () => { const k = KEY[S.at]; S.trial = { [k]: PICK[k] }; settle(true); },
  wish: () => { S.wish = true; draw(); },
  arts: l => { S.art = Object.fromEntries([...l].map(p => [p, 1])); draw(); }, art1: p => { S.art[p] ? delete S.art[p] : S.art[p] = 1; draw(); },
  draw: () => { pay(); S.settled = false; go("drawn"); }, free: () => { S.art = {}; S.paid = true; wear(); go("change"); },
  tap: p => { S.one = S.one === p ? "" : p; draw(); }, back1: () => { delete S.art[S.one]; S.one = ""; draw(); }, new1: () => { S.art[S.one] = 1; pay(); S.one = ""; draw(); },
  wear: () => { wear(); go("change"); },
  undo: () => { S.trial = {}; S.step = "undone"; draw(true); }, okay: () => { S.ans.horse = "further"; S.trial = {}; S.step = "kept"; draw(true); },
  part: k => {
    S.part = k; draw(); const sc = document.querySelector("#app .scroll"), d = sc.querySelector(".desk");
    sc.scrollTop += $("ask").getBoundingClientRect().top - d.getBoundingClientRect().bottom - 14;
  }, again: () => { again(); draw(); },
  pow: kv => { const [k, x] = kv.split("="); S.pow[k] = x; S.puzzled = false; again(); draw(); },
  keeppower: () => { S.power = { ...S.pow }; go("change"); S.step = "power"; draw(true); }, nopower: () => { S.power = null; go("change"); },
  cast: () => { const [r, c] = G.sel; passTurn(r, c, G.turn); if (sheet === "play") timer = setTimeout(answer, 550); over(); },
  side: c => { S.side = c; draw(); }, put: k => { S.sq = String(S.sq) === k ? null : k.split(",").map(Number); draw(); },
  piece: p => { if (!S.sq) return toast("Tap a square first."); S.hand ??= start(view()); const k = String(S.sq); if (p) S.hand[k] = S.side + p; else delete S.hand[k]; S.sq = null; draw(); },
  sq: tapSquare,
};
function settle(mine) {
  const k = KEY[S.at], x = S.trial[k], from = S.at; S.ans[k] = x; if (k === "shape") S.hand = null;
  const now = { "snow=two": ["Snowballs, two squares", "Good. Now nobody is safe in front of a snowman."], "snow=far": ["Snowballs, two or three squares", "Bold. That opening will be loud."], "snow=plain": ["Just like pawns", "Fine by me. Then the horses carry the surprise."],
    "horse=fly": ["They can fly", "Lovely. A wall of snowmen won't stop them."], "horse=knight": ["A normal knight", "A classic. The bells will still ring."], "horse=wide": ["A longer L", "Odd and quick. I like it."] }[`${k}=${x}`];
  go(NEXT[from], true);
  S.said = now ? (mine ? "You pick" : now[0]) : ""; S.react = now ? (mine ? { snow: "Then it's snowballs at two squares. You can still dodge those.", horse: "Then they fly. A wall of snowmen won't stop them." }[k] : now[1]) : "";
  if (!S.running) draw(true);
}
function heard(text) {
  if (!text.trim()) return;
  if (/hexagon/i.test(text)) return go("wish");
  if (/explo|blast|freez|kamikaze|bomb|power|push/i.test(text)) {
    const p = { ...POWER, what: /freez/i.test(text) ? "freeze" : /push/i.test(text) ? "push" : /explo|blast|kamikaze|bomb/i.test(text) ? "blast" : "freeze", when: /kamikaze|takes|captures/i.test(text) ? "takes" : /\btap|instead/i.test(text) ? "tap" : "taken", who: /enem/i.test(text) ? "foes" : "all" };
    S.power = null; go("power"); S.pow = p; S.powSaid = text.trim(); return draw(true);
  }
  if (S.at === "change" && /horse|further|jump|fly/i.test(text)) { S.trial = { horse: "further" }; S.step = "said"; S.puzzled = false; return draw(true); }
  S.puzzled = true; draw();
}
document.addEventListener("click", e => {
  if (e.target.id === "over") return DO.close();
  const b = e.target.closest("[data-a]"); if (!b || b.disabled) return;
  const a = b.dataset.a, i = a.indexOf(":"); (i < 0 ? DO[a] : DO[a.slice(0, i)])(i < 0 ? "" : a.slice(i + 1));
});
document.addEventListener("submit", e => { e.preventDefault(); heard($("say").value); });
document.addEventListener("input", e => { if (e.target.id === "idea") { S.idea = e.target.value; const b = document.querySelector("#app .foot .main"); if (b) b.disabled = !S.idea.trim(); } });
document.addEventListener("keydown", e => { if (e.key === "Escape" && sheet) DO.close(); });
addEventListener("hashchange", () => { const id = location.hash.slice(1); if (id !== S.at && SCREENS.some(s => s.id === id)) go(id); });

$("prev").innerHTML = ico("ChevronLeft"); $("next").innerHTML = ico("ChevronRight"); $("notes").innerHTML = NOTES;
{
  const boot = d => { if (d?.S) { S = d.S; S.running = false; draw(true); } else go(SCREENS.some(s => s.id === location.hash.slice(1)) ? location.hash.slice(1) : "create"); };
  const hot = window.claude?.hot; hot?.snapshot?.(() => ({ S })); if (hot?.ready) hot.ready(boot); else boot(hot?.data);
}

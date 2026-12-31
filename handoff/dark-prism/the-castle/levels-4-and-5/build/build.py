old=open('/home/user/throne/old-play/game.js').read()
def cut(a,b): i=old.index(a);j=old.index(b,i);return old[i:j]
P=[]
P.append('''// The Castle on the screen, both stages. The rules and the uncle's thinking are in engine.js.
{
const C = castle(), { W, H, N } = C, $ = id => document.getElementById(id), wait = ms => new Promise(r => setTimeout(r, ms)), calm = matchMedia("(prefers-reduced-motion:reduce)").matches;
const HERO = 0, GIRL = 1, WIZ = 2, KING = 3, QUEEN = 4, UNCLE = 5, HAWK = 6, RAVEN = 7;
const NAME = ["the hero", "the princess", "the Wizard", "the king", "the queen", "the uncle", "your hawk", "the raven", "a shadow", "a shadow", "a shadow", "an Assassin", "", "an Assassin"], Cap = s => s[0].toUpperCase() + s.slice(1);
/** Each level: its name, the line on the first screen, and the line in the menu. */
const LEVEL = { easy: ["Easy", "The sorcerer slips a lot, and the sun goes down slowly.", "On Easy the sorcerer slips a lot, and the sun goes down slowly."], medium: ["Medium", "He thinks ahead, and there's less time until sunset.", "On Medium the sorcerer thinks ahead, and there's less time until sunset."], hard: ["Hard", "He hardly slips, and an Assassin helps him.", "On Hard the sorcerer hardly slips, and an Assassin helps him in the throne room."], impossible: ["Impossible", "He sees further, and he has 2 Assassins.", "On Impossible the sorcerer sees further ahead, and 2 Assassins help him in the throne room."] };
const STAGES = [null, "The throne room", "The roof"];
let level = "easy", stage = 1, G, list = [], sel = -1, targets = new Map(), landing = false, busy = false, end = null, held = null, sound = true, learned = [0, 0, 0], job = 0, told = false, lesson = null, danger = false, looking = null, trail = [], news = "", refused = -1;

// ---- keeping a game over a reload
const pack = () => ({ v: 7, level, stage, list, sound, learned, told });
''')
P.append(cut('const save = () =>',"// ---- his thinking happens"))
P.append(cut("// ---- his thinking happens","// ---- drawing"))
d=cut("// ---- drawing","const yours = p =>")
d=d.replace('$("title").textContent = STAGES[stage]; ','').replace('$("burst").hidden = stage === 2; ','')
P.append(d)
P.append('''const yours = p => p < 3 || p === HAWK, rimmed = g => g.pos[UNCLE] >= 0 && C.rim(g.pos[UNCLE]), turnsOf = n => `${n} turn${n === 1 ? "" : "s"}`;
/** What there is to do now, for the line above the board. */
function idle() {
  if (stage === 2) return !G.has ? list.length ? "Send your hawk for the Dark Prism" : "Get the Dark Prism from the uncle" : rimmed(G) ? G.imm ? "He's down at the edge. Strike once he's up" : "He's at the edge. One strike ends it!" : "Now drive the uncle to the edge of the roof";
  const n = C.count(G); if (n === 2) return C.beside(G.pos[WIZ]) ? "Both lamps are lit. Tap the Wizard, then the stand" : "Both lamps are lit. Take the Wizard to the stand";
  return n ? `The ${G.sat & 8 ? "king" : "queen"} is home. Now get the ${G.sat & 8 ? "queen" : "king"} to the other throne` : list.length ? "Get the king and queen back on their thrones" : "Get the king and queen back on their thrones before sunset";
}
// ---- the card under the board: who or what you tapped, and all of it in full. short may read from the game as it stands
const THE = { [HERO]: "hero", [GIRL]: "princess", [WIZ]: "wizard", [KING]: "king", [QUEEN]: "queen", [UNCLE]: "uncle", [HAWK]: "hawk", [RAVEN]: "raven" }, kindOf = p => THE[p] || (p > 10 ? "assassin" : "shadow");
const whose = (p, he, him) => { if (G.sat & 1 << p) return `Home. ${Cap(he)} stays on the throne, and the dark can't have ${him}.`; const n = p === KING ? G.lit3 : G.lit4; return n ? `Awake for ${turnsOf(n)}, wherever ${he} stands.` : C.owner(G, p) > 0 ? "" : `The dark has ${him}. Get gold under ${him}.`; };
const WORDS = {
  hero: { name: "Hero", pic: () => ART[HERO], short: () => "2 steps, and his sword reaches 1 further. Shielded in front.", lines: ["He takes up to 2 steps each turn, 1 square at a time in any direction.", "His sword of light reaches 1 square further, straight ahead.", "The gold arc is his shield. It points the way he last stepped, and nothing can take him from the front or from either front corner.", "To turn around on the spot, he steps out and back. Wait does that too."] },
  princess: { name: "Princess", pic: () => ART[GIRL], short: () => "Steps 1 or jumps 2. Shoots light in any straight line.", lines: ["She goes 1 square in any direction, or jumps 2 squares forward, back or sideways.", "Her bow shoots light in any straight or diagonal line, as far as it goes. She stays where she is.", "It never hurts the king or the queen. It wakes them for 2 turns, wherever they stand.", "It takes an Assassin or a shadow out, drives the raven off and knocks the uncle back."] },
  wizard: { name: "Wizard", pic: () => ART[WIZ], short: () => "Any distance diagonally, straight in jumps of 2, or 1 step.", lines: ["He goes any distance diagonally.", "He also goes any distance in a straight line, but he lands only on every second square.", "Or he takes 1 step onto a square of the other color.", "He carries the Prism of Light, so the gold goes where he goes. It gets smaller as the sun goes down.", "Once the king and the queen both sit on their thrones, he sets the prism on the stand. That wins the room.", "Burst of light: instead of moving, he puts everyone against you within 4 squares on one knee for 2 turns, except the uncle. Then it needs 10 turns."] },
  king: { name: "King", pic: g => ART[KING], short: () => whose(KING, "he", "him") || "Up to 2 steps a turn. Yours as long as he isn't on purple.", lines: ["Walk him onto a throne, and he stays there on your side.", "On gold he's yours to move. On purple he fights for the uncle. On gray he stays what he was.", "He takes up to 2 steps each turn, 1 square at a time in any direction, and can strike on either step.", "Nobody can take him. A strike only puts him on one knee for 2 turns."] },
  queen: { name: "Queen", pic: g => ART[QUEEN], short: () => whose(QUEEN, "she", "her") || "Any distance, any way. Yours as long as she isn't on purple.", lines: ["Walk her onto a throne, and she stays there on your side.", "On gold she's yours to move. On purple she fights for the uncle. On gray she stays what she was.", "She goes any distance in any direction.", "Nobody can take her. A strike only puts her on one knee for 2 turns."] },
  uncle: { name: "Uncle", pic: () => ART[UNCLE], short: () => G.imm ? "He's down. He can't be hit until he gets up." : stage === 1 ? "Moves like your Wizard. A hit knocks him back 2 squares." : G.has ? "Without the prism he goes 1 square. Drive him to the edge." : "He has the Dark Prism. Only your hawk can take it from him.", lines: () => ["He moves like your Wizard, any distance diagonally, or straight in jumps of 2.", "A hit knocks him back 2 squares, and he's down for a turn. He can't be hit until he gets up.", ...stage === 1 ? ["He carries the Dark Prism, so the purple goes where he goes.", "He never goes past the dotted line by himself.", "You can't beat him in here."] : ["While he holds the Dark Prism, no strike can finish him, and new shadows rise beside him.", "Without it he goes 1 square a turn. A strike at the edge of the roof ends it."]] },
  hawk: { name: "Your hawk", pic: () => ART[HAWK], short: () => G.has ? "It has the Dark Prism, so it goes 1 square a turn." : C.gap(G.pos[HAWK], G.pos[UNCLE]) <= 3 ? "Tap the uncle, and it takes the Dark Prism from him." : "Flies up to 3 squares, over anything.", lines: ["It flies up to 3 squares, over anything in between.", "Within 3 squares of the uncle, it can take the Dark Prism out of his hands. You pick where it lands.", "The prism is heavy, so then it goes only 1 square a turn.", "If the raven or the uncle strikes it, the uncle has the prism back, and the hawk is back beside the princess.", "It can strike the raven too, and whoever it's beside goes only 1 square a turn."] },
  raven: { name: "Raven", pic: () => ART[RAVEN], short: () => G.stun[RAVEN] ? `Driven off. It's back in ${turnsOf(G.stun[RAVEN])}.` : "Flies up to 3 squares. Holds whoever it's beside to 1 square.", lines: ["It flies up to 3 squares, over anything in between.", "Whoever it's beside goes only 1 square a turn, and the princess can't shoot.", "It goes after your hawk to get the prism back.", "Strike it or shoot it, and it stays away for a few turns, longer each time."] },
  shadow: { name: "Shadow", pic: () => SHADE, short: () => "Goes after the nearest of you. Never steps onto gold or gray.", lines: ["It goes 1 square after the nearest of you, and takes whoever it reaches.", "It never steps onto gold or gray, and gold burns it away.", "As long as the uncle has the Dark Prism, new ones rise beside him."] },
  assassin: { name: "Assassin", pic: () => ART[11], short: () => "Creeps 1 square a turn, but strikes from 3 steps away.", lines: ["It creeps 1 square each turn, in any direction.", "To strike, it takes 3 quick steps. They can't go in one straight line or turn back sharply.", "It can't pass a square next to one of your three, except the one it's striking. So they protect one another by staying close.", "It can't take anyone right next to it, so close in on it."] },
  stand: { name: "The stand", pic: () => STANDS, short: () => C.count(G) === 2 ? "Both lamps are lit. The Wizard can set the prism here now." : "The Prism of Light goes here, once both lamps are lit.", lines: ["Get the king and the queen onto the 2 thrones. A lamp lights for each of them.", "Then take the Wizard to any square beside the stand, and he sets the prism on it. That wins the room.", "The prism makes the light that's there stronger, so it needs the sun. Once the sun is down, it's too late."] },
  throne: { name: "The thrones", pic: () => SEAT, short: () => ["Walk the king and the queen here while they're yours.", `Walk the ${G.sat & 8 ? "queen" : "king"} to the other one.`, "Both are home."][C.count(G)], lines: ["Walk the king onto one throne and the queen onto the other. It doesn't matter which.", "Whoever sits stays there, on your side. The dark can't have them, and nobody can strike them.", "A lamp lights beside each throne that's taken."] },
  dark: { name: "The Dark Prism", pic: () => DARK("translate(50 50) scale(2.1)"), short: () => G.has ? "Your hawk has it. Now drive the uncle to the edge." : "Only your hawk can take it, from 3 squares away.", lines: ["Get your hawk within 3 squares of the uncle, then tap him.", "The raven and the uncle try to get it back. One strike on the hawk is enough.", "While the hawk has it, a strike from the hero at the edge of the roof ends the fight. The dashed squares are the edge."] },
  stone: { name: "Pillar", pic: () => `<svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="34" fill="#8f8bb0" stroke="#37344f" stroke-width="5"/><circle cx="50" cy="48" r="23" fill="#c5c2da" stroke="#5c5880" stroke-width="3"/></svg>`, short: () => "Nobody walks through it. It stops light too.", lines: ["Nobody can stand on it or walk through it.", "It stops the princess's light and the Wizard's burst. Birds fly over it."] },
};
const art = (k, dark) => `<span class="pic${dark ? " dark" : ""}">${WORDS[k].pic()}</span>`, linesOf = k => { const l = WORDS[k].lines; return typeof l === "function" ? l() : l; };
const FIRST = () => stage === 2 ? "dark" : C.count(G) === 2 ? "stand" : "throne";
function drawInfo() {
  const k = sel >= 0 ? kindOf(sel) : looking || FIRST(), w = WORDS[k], dark = (sel === KING || sel === QUEEN) && C.owner(G, sel) <= 0, power = sel === WIZ && !busy && !end && !G.turn && !G.stun[WIZ], hits = power ? C.bursts(G) : [], held = sel >= 0 && sel < 5 && !G.stun[sel] && C.slowed(G, sel);
  const short = power && G.rest ? w.short() : hits.length ? `${hits.length === 1 ? "The lit one misses" : "The lit ones miss"} 2 turns` : sel >= 0 && sel < 5 && G.stun[sel] ? `On one knee for ${turnsOf(G.stun[sel])}.` : held ? `The raven holds ${sel === GIRL || sel === QUEEN ? "her" : "him"} to 1 square a turn.` : w.short();
  $("info").className = power ? "armed" : ""; $("info").dataset.card = k; $("info").innerHTML = `${art(k, dark)}<div><b>${w.name}</b><span>${short}</span></div><svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8v.01"/></svg>`;
  $("power").hidden = !power; $("power").classList.toggle("on", hits.length > 0); $("power").innerHTML = `<b>Burst</b><span>${G.rest ? `in ${turnsOf(G.rest)}` : hits.length ? `stuns ${hits.length}` : "hits nobody"}</span>`; men.forEach((d, p) => d.classList.toggle("aim", hits.includes(p)));
}
/** The squares where somebody of his could take one of yours next turn. only: just this piece of his. */
function risky(only = -1) {
  const out = new Set(), reaches = (z, p) => only < 0 ? C.danger(z).has(p) : only > 7 && only < 11 ? C.gap(z.pos[only], z.pos[p]) <= 1 && !C.moves(z).length : (z.turn = 1, z.stun[only] = G.stun[only], C.moves(z, true).some(m => m.p === only && m.hit === p));
  for (let s = 0; s < N; s++) {
    if (!C.isOpen(s)) continue; const q = G.at[s]; if (q === UNCLE || q === only && q >= 0) continue; const z = C.copy(G);
    if (q >= 0 && q < 3) { if (only > 7 && only < 11 ? shadowed(z, only, s) : reaches(z, q)) out.add(s); continue; }
    if (q >= 0) { z.at[s] = -1; z.pos[q] = -1; } z.at[z.pos[GIRL]] = -1; z.pos[GIRL] = s; z.at[s] = GIRL; if (only > 7 && only < 11 ? shadowed(z, only, s) : reaches(z, GIRL)) out.add(s);
  }
  return out;
}
const shadowed = (z, q, s) => C.gap(z.pos[q], s) === 1 && C.floor(z, s) < 0 && (z.sun + 1) % C.L.walk === 0;
function draw() {
  floor(G); const risk = !busy && !end && !lesson ? C.danger(G) : new Set();
  men.forEach((d, p) => {
    const s = G.pos[p], o = s < 0 ? 0 : C.owner(G, p); if (s >= 0) d.style.left = C.col(s) * 100 / W + "%", d.style.top = C.row(s) * 100 / H + "%"; d.style.opacity = s < 0 ? 0 : 1;
    const wake = p === KING ? G.lit3 : p === QUEEN ? G.lit4 : 0, away = p === RAVEN && G.stun[p];
    d.className = `man ${yours(p) ? "yours" : o > 0 ? "held" : "his dark"}${away ? " gone count" : p === UNCLE && G.imm ? " flat" : G.stun[p] || p === UNCLE && G.down ? " knee" : wake ? " count" : ""}${sel === p ? " sel" : ""}${risk.has(p) ? " risk" : ""}`;
    d.querySelector("b").textContent = G.stun[p] || wake || ""; if (p === UNCLE) d.querySelector("b").style.display = "none";
  });
  men[HERO].querySelector(".arc").style.rotate = G.face * 45 + "deg"; men[WIZ].querySelector(".prism").style.opacity = stage === 1 && G.home ? 0 : 1; men[UNCLE].querySelector(".prism").style.opacity = G.has ? 0 : 1; men[HAWK].querySelector(".prism").style.opacity = G.has ? 1 : 0; $("mantle").classList.toggle("set", !!G.lamp);
  const show = stage === 2 && !end && (G.has || sel === UNCLE) && !lesson; $("edge").style.opacity = show ? 1 : 0; for (const [s, e] of edges) e.className = G.has && s === G.pos[UNCLE] ? "now" : ""; $("board").style.setProperty("--warm", stage === 1 ? Math.max(0, (C.reach(G) - C.L.moon) / (C.L.reach - C.L.moon)) * .8 : 0);
  $("turns").textContent = Math.floor(list.length / 2) + 1; $("danger").setAttribute("aria-pressed", danger); $("wait").setAttribute("aria-disabled", busy || !!end || !stay()); $("back").disabled = busy || !list.length || !!end && end !== "lost"; $("level").textContent = LEVEL[level][0];
  marks(); if (lesson) return drawLesson(); drawInfo(); if (!busy && !end && !landing) say(news || [idle(), threat()].filter(Boolean).join(". "));
}
const say = t => { $("say").textContent = t; $("say").classList.toggle("long", t.length > 78); };
let toasting; function toast(t) { let e = $("toast"); if (!e) { e = document.createElement("div"); e.id = "toast"; e.setAttribute("role", "status"); document.body.append(e); } e.textContent = t; e.classList.add("on"); clearTimeout(toasting); toasting = setTimeout(() => e.classList.remove("on"), Math.max(2200, t.length * 55)); }

// ---- choosing
const birdStruck = z => { const y = C.copy(z); y.turn = 1; return C.moves(y, true).some(m => m.hit === HAWK); };
/** What a move does to who holds the king and queen, and whether it leaves a hero open. */
function after(m) {
  const z = C.play(C.copy(G), m), two = stage === 1 ? [KING, QUEEN] : [], over = C.over(z);
  return { z, risk: over ? new Set() : C.danger(z), bird: m.p === HAWK && (m.k === 6 || G.has) && !over && birdStruck(z), gain: two.filter(p => C.owner(z, p) > 0 && C.owner(G, p) <= 0), lose: two.filter(p => C.owner(z, p) <= 0 && C.owner(G, p) > 0) };
}
const mark = (s, cls, inner = "", i = "") => `<i data-s="${s}" class="${i}" style="${at(s)}">${cls ? `<u class="${cls}"></u>` : ""}${inner}</i>`;
/** The marks on the board: where he came from, where you can be taken, where you can go. */
function marks() {
  let h = ""; const mine = sel >= 0 && C.owner(G, sel) > 0; if (!lesson && !busy && !end) for (const s of trail) h += mark(s, "", "", "was");
  if (!lesson && !busy && !end) { const R = sel >= 0 && !mine ? risky(sel) : danger ? risky() : []; for (const s of R) h += mark(s, "", "", "risk"); }
  for (const [t, { m, a, bad }] of targets) h += mark(t, (!mine ? "p" : m.k === 5 || m.k === 6 && !landing ? "g" : m.hit >= 0 ? m.k === 2 ? "s" : "c" : `m${a?.gain.length ? " win" : a?.lose.length ? " give" : ""}`) + (bad ? " doom" : ""), "", mine && (m.k === 5 || m.k === 6 && !landing || m.hit === UNCLE && a?.z.down) ? "goal" : "");
  $("marks").innerHTML = h;
}
function choose(p) {
  sel = p; landing = false; looking = null; targets = new Map(); $("board").classList.toggle("told", p === UNCLE); if (p < 0) return draw();
  const mine = C.owner(G, p) > 0 && !G.stun[p]; let g = G; if (!mine) { g = C.copy(G); g.turn = 1; g.stun[p] = 0; }
  if (mine || !G.stun[p]) for (const m of C.moves(g)) {
    if (m.p !== p || m.k === 1) continue; const t = m.k === 5 ? C.MANTLE : m.k === 6 ? G.pos[UNCLE] : m.hit >= 0 ? G.pos[m.hit] : m.to; if (t === G.pos[p]) continue;
    // Several ways to the same square: the one that leaves the fewest open, then the one that turns the shield to the uncle.
    if (!mine) { if (m.hit < 0) targets.set(t, { m, v: 0 }); continue; }
    const a = after(m), b = G.pos[UNCLE], bad = a.risk.size > 0 || a.bird, v = -100 * a.risk.size - (a.bird ? 50 : 0) - (p === HERO ? Math.abs(((Math.round(Math.atan2(C.col(b) - C.col(m.to), C.row(m.to) - C.row(b)) / Math.PI * 4) - m.d) % 8 + 12) % 8 - 4) : 0) - C.gap(m.to, G.pos[p]) * .1, old = targets.get(t), lands = old?.lands || [];
    if (m.k === 6) lands.push({ m, a, bad: a.risk.size > 0 || a.bird });
    if (!old || v > old.v) targets.set(t, { m, v, a, bad, lands }); else old.lands = lands;
  }
  draw(); if (!mine) targets = new Map();
}
const and = l => l.length > 2 ? `${l.slice(0, -1).join(", ")} and ${l.at(-1)}` : l.join(" and ");
/** While a finger rests on a square: the floor as it would be. */
function peek(t) {
  held = t; for (const i of $("marks").children) i.classList.toggle("on", +i.dataset.s === t && !!i.firstElementChild); const e = targets.get(t); if (!e) { floor(G); return; }
  floor(e.a.z); const out = []; if (e.a.gain.length) out.push(`${Cap(and(e.a.gain.map(p => NAME[p])))} would be yours.`); if (e.a.lose.length) out.push(`${Cap(and(e.a.lose.map(p => NAME[p])))} would be his.`); if (e.a.risk.size) out.push(`${Cap(and([...e.a.risk].map(p => NAME[p])))} could be taken.`); if (e.a.bird) out.push("The hawk could be struck there.");
  if (out.length) say(out.join(" "));
}
/** Why the one you tapped can't do that, the first time. Tapping again shows who it is. */
function whyNot(s) {
  if (sel < 0 || C.owner(G, sel) <= 0) return ""; const q = s < 0 ? -1 : G.at[s];
  if (sel === GIRL && s === C.MANTLE && stage === 1) return !G.lamp ? "The Wizard has to set the light there first" : C.gap(G.pos[GIRL], C.MANTLE) > C.L.shoot ? "She has to be within 6 squares of it" : "There's a pillar in between";
  if (q === UNCLE && G.imm) return "He's down. He can't be hit until he gets up"; if (q === UNCLE && sel === HAWK) return G.has ? "" : "The hawk has to be within 3 squares of him";
  return q > 2 && C.owner(G, q) <= 0 && sel !== HAWK && C.gap(G.pos[sel], s) <= 3 ? `${sel === GIRL || sel === QUEEN ? "She" : "He"} can't reach ${q === QUEEN ? "her" : q === RAVEN ? "it" : "him"} from there this turn` : "";
}
''')
P.append('''const square = e => { const b = $("board").getBoundingClientRect(), c = Math.floor((e.clientX - b.left) / b.width * W), r = Math.floor((e.clientY - b.top) / b.height * H); return c < 0 || r < 0 || c >= W || r >= H ? -1 : r * W + c; };
let down = false;
$("board").addEventListener("pointerdown", e => { if (busy || end) return; down = true; try { $("board").setPointerCapture(e.pointerId); } catch {} const s = square(e); if (!lesson && targets.has(s)) peek(s); });
$("board").addEventListener("pointermove", e => { if (!down || held === null) return; const s = square(e); if (s !== held) peek(s); });
$("board").addEventListener("pointercancel", () => { down = false; held = null; draw(); });
$("board").addEventListener("pointerup", e => {
  if (!down) return; down = false; const s = square(e), was = held; held = null; if (lesson) return learn(s);
  if (targets.has(s)) { const e = targets.get(s); if (e.m.k === 6 && !landing) return land(e.lands); return go(e.m); }
  if (was !== null) return choose(sel);
  const why = refused === s ? "" : whyNot(s); refused = why ? s : -1; if (why) return toast(why);
  const p = s < 0 ? -1 : G.at[s]; if (p >= 0) return choose(p === sel ? -1 : p); choose(-1); looking = s < 0 ? null : stage === 1 && s === C.MANTLE ? "mantle" : C.row(s) > 0 && !C.isOpen(s) && (stage === 1 ? C.row(s) < H - 1 : C.row(s) > 3 && C.row(s) < 11 && C.col(s) > 1 && C.col(s) < 9) ? "stone" : null; if (looking) draw();
});
/** The hawk has hold of the prism. Where does it come down? */
function land(l) { landing = true; targets = new Map(l.map(e => [e.m.to, e])); draw(); say("Where should it land? On a red ring it could be struck"); }
/** Letting a turn go by: the hero steps out and back, and keeps facing the way he does if he can. It's one of his moves, so no new rule. */
const stay = () => { if (G.turn || G.stun[HERO]) return null; const l = C.moves(G).filter(m => m.p === HERO && m.hit < 0 && m.to === G.pos[HERO] && !m.k), off = m => { const x = (m.d - G.face + 8) % 8; return Math.min(x, 8 - x); }; return l.sort((a, b) => off(a) - off(b))[0] || null; };
''')
P.append(cut("// ---- playing","async function go(m) {").replace('/** What changed hands, in words. */\nconst news =','/** What changed hands, in words. */\nconst changed ='))
P[-1]=P[-1].replace('could be taken.`','${d.length > 1 ? "are" : "is"} in danger!`')
P.append('''/** What a move looks and sounds like. m is played on the way. */
function act(m, play) {
  const had = G.has, was = G.pos[UNCLE]; play(m); if (m.hit === UNCLE) topple(was); if (m.k === 2) beam(m); if (m.hit >= 0 || m.k === 6) noise(m.k === 2 ? "light-rise" : "clash-soft"); if (m.k === 1) { noise("light-rise"); flash(); } return had;
}
async function go(m) {
  const g0 = G; busy = true; sel = -1; landing = false; targets = new Map(); trail = []; news = ""; $("board").classList.remove("told");
  let was = owners(); const had = act(m, step); draw(); const mine = [mineSays(m, had), changed(was, owners())].filter(Boolean).join(" ");
  if (C.over(G) > 0) return stage === 1 ? lit() : fall(m); say(mine || "…"); await wait(m.k === 1 ? 700 : 480); if (G !== g0) return;
  was = owners(); const lamp = G.lamp, has = G.has, n = shades(), [a] = await Promise.all([answer(), wait(mine ? 1000 : 250)]); if (G !== g0) return; const from = a ? G.pos[a.p] : -1; step(a); if (a) trail = [from, G.pos[a.p]].filter(s => s >= 0);
  if (a && a.hit >= 0) noise(a.hit < 3 ? "clash" : "clash-soft"); busy = false; const o = C.over(G); if (o < 0) end = "lost"; draw();
  if (o < 0) { const p = [HERO, GIRL, WIZ].find(p => G.pos[p] < 0 && !(p === WIZ && stage === 2)), by = G.took >= 0 ? "a shadow" : NAME[a.p]; say(`${Cap(by)} took ${NAME[p]}.`); busy = true; await wait(1200); if (G !== g0) return; busy = false; draw(); if (end === "lost") lost(p, by); return; }
  const his = !a ? stage === 2 && shades() ? "The uncle loses his turn, but the shadows don't." : "The uncle loses his turn." : has && !G.has ? `${Cap(NAME[a.p])} struck the hawk. The uncle has the prism back.` : a.hit === HAWK ? `${Cap(NAME[a.p])} drove your hawk back to the princess.` : a.hit > 2 ? `${Cap(NAME[a.p])} struck ${NAME[a.hit]} down.` : "", set = !lamp && G.lamp ? "The light is on the mantle. Now the princess shoots it." : "";
  news = [his, set, changed(was, owners()), shades() > n ? "A new shadow rises." : "", threat()].filter(Boolean).reduce((t, x) => (t + " " + x).length > 88 ? t : (t + " " + x).trim(), ""); draw();
}
''')
t=cut("/** He's hit: he flies back","/** Stage one is won")
t=t.replace('matchMedia("(prefers-reduced-motion:reduce)").matches ? 0','calm ? 0')
P.append(t)
P.append('''/** The light reaches him: it runs over the floor from the Wizard, and he's himself again. */
async function reaches(p) {
  const s = G.pos[WIZ], x = C.col(s) + .5, y = C.row(s) + .5, v = document.createElementNS("http://www.w3.org/2000/svg", "svg"); v.setAttribute("viewBox", "0 0 11 13"); v.setAttribute("class", "dawns"); v.innerHTML = `<defs><radialGradient id="sun"><stop offset="0" stop-color="#fff6d8"/><stop offset=".6" stop-color="#ffc247" stop-opacity=".7"/><stop offset="1" stop-color="#ffc247" stop-opacity="0"/></radialGradient></defs><circle cx="${x}" cy="${y}" r="8" style="transform-origin:${x}px ${y}px"/>`; $("men").before(v); noise("light-rise");
  const d = men[p]; d.classList.add("wakes"); setTimeout(() => { if (G.pos[p] >= 0) { d.classList.remove("his", "dark"); d.classList.add("held"); } }, 350); await wait(1500); d.classList.remove("wakes"); v.remove();
}
/** Stage one is won: the room fills with light, and he runs. */
async function lit() {
  const g0 = G, on = async (t, ms) => { say(t); await wait(ms); return G === g0; }; end = "scene"; draw(); beam({ to: G.pos[GIRL] }, C.MANTLE); if (!await on("Her light hits the prism", 320)) return; music(null, 0, .5); noise("light-rise"); await flash(); if (G !== g0) return;
  $("board").classList.add("lit"); $("board").style.setProperty("--warm", 0); for (const p of [KING, QUEEN]) men[p].className = "man held"; if (!await on("The room is yours!", 1700)) return;
  men[UNCLE].classList.remove("flat", "knee"); upstairs(UNCLE); if (!await on("The uncle runs for the roof with the Dark Prism", 2300)) return; await slides(BETWEEN); if (G !== g0) return; begin(level, 2, true);
}
/** Stage two is won: her hand, his pride, and morning. */
async function fall(m) {
  const g0 = G, on = async (t, ms) => { say(t); await wait(ms); return G === g0; }, turns = Math.ceil(list.length / 2); end = "scene"; noise("clash"); draw(); men[UNCLE].classList.remove("flat"); men[UNCLE].classList.add("knee"); if (!await on("He's on his knees at the edge of the roof", 1900)) return; music(null, 0, .5); await slides([...EDGE, GAP, ...ENDING]); if (G !== g0) return;
  for (const p of [UNCLE, HAWK, RAVEN, 8, 9, 10]) men[p].style.opacity = 0; $("board").classList.add("dawn"); men[HAWK].style.zIndex = ""; busy = false; end = "won"; say(""); const next = { easy: "medium", medium: "hard", hard: "impossible" }[level];
  sheet(`<span class="pic">${LIGHT("translate(36 50) scale(1.9)")}${DARK("translate(64 50) scale(1.9)")}</span><h2>You won the Castle</h2><p>The roof in ${turnsOf(turns)}, on ${LEVEL[level][0]}.</p>${next ? `<button class="btn main" data-do="new:${next}">Play ${LEVEL[next][0]}</button>` : ""}<button class="btn" data-do="new:${level}">Play ${LEVEL[level][0]} again</button><button class="btn" data-do="close">Look at the board</button>`, "end");
}
const lost = (p, by) => { music(null, 0, .5); noise("torch-out"); sheet(`${art(kindOf(p))}<h2>${stage === 1 ? "The castle stays dark" : "The night is his"}</h2><p>${Cap(by)} took ${NAME[p]} on turn ${Math.ceil(list.length / 2)}.</p><button class="btn main" data-do="back">Take back the last turn</button><button class="btn" data-do="restart">${stage === 1 ? "Restart the level" : "Start again on the roof"}</button>`, "end lost"); };

function back() { if (busy || !list.length) return; list.length -= list.length % 2 ? 1 : 2; replay(); score(); }
function replay() { room(); G = C.start(); for (const m of list) C.play(G, m); sel = -1; landing = false; looking = null; trail = []; news = ""; refused = -1; targets = new Map(); end = null; busy = false; for (const d of men) { d.style.transition = d.style.transform = d.style.zIndex = d.style.transitionDuration = ""; } save(); draw(); }
/** A stage from its first turn. card: with what you have to do first, and the practice once. */
async function begin(l, st = 1, card) {
  level = l; stage = st; list = []; lesson = null; $("all").classList.remove("learning"); $("lesson").hidden = true; replay(); score(); const g0 = G; if (!card) return; inDark();
  const v = await quest(st); if (G !== g0) return; if (v === "guide") { if (st === 1) await wakes(); return guide(); } if (!learned[st]) await practice(st); if (G === g0 && st === 1) await wakes();
}
/** The first thing that happens in the throne room: he stands there dark, and the light finds him. Before that he isn't yours to move. */
const inDark = () => { if (stage !== 1 || list.length || C.owner(G, KING) <= 0) return false; men[KING].classList.remove("held"); men[KING].classList.add("his", "dark"); return true; };
async function wakes() { const g0 = G; busy = true; draw(); if (!inDark()) { busy = false; return draw(); } say(""); await wait(900); if (G !== g0 || list.length) return; await reaches(KING); if (G !== g0 || list.length) return; busy = false; draw(); }

// ---- the first screen and the card before each stage, as in the other levels
function front(html, cls) {
  const e = $("front"); e.innerHTML = html; e.className = cls; e.hidden = false; e.scrollTop = 0;
  return new Promise(done => { e.onclick = x => { const b = x.target.closest("[data-go]"); if (!b) return; e.onclick = null; wake(); e.classList.add("bye"); setTimeout(() => { e.hidden = true; e.innerHTML = ""; done(b.dataset.go); }, calm ? 0 : 260); }; });
}
const title = () => front(`<img class="cast" src="img/c-o2.webp" alt=""><h2>The Castle</h2><p class="aim">Bring the light home before dark.</p><div class="picks">${Object.entries(LEVEL).map(([k, [n, t]], i) => `<button data-go="${k}"><span class="pic" style="opacity:${1 - i * .2}">${LIGHT("translate(50 50) scale(2.1)")}</span><span><b>${n}</b>${t}</span></button>`).join("")}</div>`, "title");
/** Where you are, what you have to do, and what loses it. */
const QUEST = [null, { pic: "c-o5", at: "50% 60%", lines: ["In your light the king and queen fight for you. In the dark they fight for the uncle.", "Take the Wizard to the mantle with his light. Once the princess shoots it, the room is yours.", "If they take the hero, the princess or the Wizard, it's over."] },
  { pic: "c-q2", at: "50% 45%", lines: ["Your hawk can take the Dark Prism from the uncle.", "Then drive him to the edge of the roof. One strike there ends it.", "If they take the hero or the princess, you start again up here."] }];
const quest = st => front(`<img class="face" src="img/${QUEST[st].pic}.webp" alt="" style="object-position:${QUEST[st].at}"><div class="tale"><h3>Your quest</h3>${QUEST[st].lines.map((l, i) => `<p style="--i:${i}">${l}</p>`).join("")}</div><button class="btn main" data-go="play">Begin</button><button class="btn" data-go="guide">How to play</button>`, "mission");

// ---- the practice: a few real turns on a board of its own, once, and again from How to play. Nothing done in it is kept.
// at: where everybody stands. raven: where it goes when it's hit, so it isn't in his way later. who and to: who is tapped, then which square. land: where the hawk comes down. say: what to do, and why.
const PRACTICE = [null, { at: { 0: [8, 5], 1: [6, 6], 2: [9, 5], 3: [6, 4], 5: [4, 4] }, sun: 8, steps: [
  { who: WIZ, to: [7, 5], say: "The dark has the king. Bring him light: tap the Wizard, then the glowing square" },
  { who: KING, to: [4, 4], say: "On gold he's yours. Tap the king, then the uncle" },
  { who: WIZ, to: [1, 5], say: "The uncle is down for a turn. Take the Wizard to the mantle" },
  { who: GIRL, to: [0, 5], say: "Now the princess shoots the light. She can be up to 6 squares away" },
  { more: true, say: "That wins the room. Be quick, the gold shrinks as the sun goes down" }] },
{ at: { 0: [8, 4], 1: [7, 6], 5: [5, 4], 6: [6, 6], 7: [7, 4] }, steps: [
  { who: GIRL, to: [7, 4], raven: [4, 3], say: "The raven holds the hero to 1 square a turn. Tap the princess and shoot it" },
  { who: HAWK, to: [5, 4], land: [7, 5], say: "It stays away for a few turns. Tap your hawk, then the uncle", then: "It has the Dark Prism. Now pick a square for it to land" },
  { who: HERO, to: [5, 4], say: "Without the prism he's slow. Strike him with the hero, and he flies back" },
  { say: "He's at the edge now. When he gets up, one more strike there ends it" }] }];
const spot = ([r, c]) => r * W + c;
function practice(st) {
  return new Promise(done => {
    lesson = { st, at: 0, held: { G, trail, news, level }, done }; const p = PRACTICE[st]; stage = st; C.level("easy", st); G = C.start(); G.pos.fill(-1); G.at.fill(-1); for (const [who, at] of Object.entries(p.at)) { G.pos[who] = spot(at); G.at[spot(at)] = +who; }
    G.sun = p.sun || 0; G.own = 0; sel = -1; landing = false; looking = null; targets = new Map(); trail = []; busy = false; men.forEach(d => { d.style.transition = "none"; }); $("all").classList.add("learning"); $("lesson").hidden = false; say(""); draw(); setTimeout(() => men.forEach(d => { d.style.transition = ""; }), 60);
  });
}
function finish() {
  const { held: h, done, st } = lesson; lesson = null; learned[st] = 1; C.level(level, stage); ({ G, trail, news } = h); sel = -1; landing = false; targets = new Map(); busy = false; end = null; $("board").classList.remove("lit"); men.forEach(d => { d.style.transition = "none"; }); $("all").classList.remove("learning"); $("lesson").hidden = true; save(); draw(); setTimeout(() => men.forEach(d => { d.style.transition = ""; }), 60); done();
}
/** The square to tap now. */
const aimAt = () => { const x = PRACTICE[lesson.st].steps[lesson.at]; return !x.who && x.who !== 0 ? -1 : sel !== x.who ? G.pos[x.who] : landing ? spot(x.land) : spot(x.to); };
function drawLesson() {
  const all = PRACTICE[lesson.st].steps, x = all[lesson.at], own = all.slice(0, lesson.at + 1).filter(s => !s.more).length, t = aimAt(), look = x.who === undefined;
  $("marks").innerHTML = busy || t < 0 ? "" : mark(t, sel < 0 ? "" : landing ? "m" : x.to && G.at[t] >= 0 && x.who !== HAWK ? x.who === GIRL ? "s" : "c" : x.who === HAWK || x.who === GIRL ? "g" : "m", "", "here");
  if (busy) return; $("lesson").innerHTML = `<p role="status">${landing ? x.then : x.say}</p><div><span aria-label="Step ${own} of ${all.filter(s => !s.more).length}">${all.filter(s => !s.more).map((_, i) => `<b${i < own ? ` class="on"` : ""}></b>`).join("")}</span><button data-learn="skip">Skip</button>${look ? `<button class="on" data-learn="next">Start</button>` : ""}</div>`;
}
$("lesson").onclick = e => { const b = e.target.closest("[data-learn]"); if (!b || !lesson) return; if (busy) lesson.quit = true; else finish(); };
async function learn(s) {
  if (busy || s !== aimAt()) return; const mine = lesson, x = PRACTICE[lesson.st].steps[lesson.at]; if (sel !== x.who) { sel = x.who; return draw(); } if (x.land && !landing) { landing = true; return draw(); }
  const to = spot(landing ? x.land : x.to), q = G.at[to], m = C.moves(G).find(m => m.p === x.who && (landing ? m.k === 6 && m.to === to : to === C.MANTLE && stage === 1 ? m.k === 5 : q >= 0 ? m.hit === q : m.to === to && m.hit < 0 && !m.k)); if (!m) return finish();
  busy = true; sel = -1; landing = false; const dark = G.pos[KING] >= 0 && C.owner(G, KING) <= 0;
  if (m.k === 5) { beam({ to: G.pos[GIRL] }, C.MANTLE); draw(); await wait(320); noise("light-rise"); await flash(); $("board").classList.add("lit"); men[KING].className = "man held"; await wait(700); }
  else { act(m, m => { hitFrom = m.to; hitAt = m.hit >= 0 ? G.pos[m.hit] : -1; C.play(G, m); if (x.raven) { G.at[G.pos[RAVEN]] = -1; G.pos[RAVEN] = spot(x.raven); G.at[G.pos[RAVEN]] = RAVEN; } }); const turned = dark && C.owner(G, KING) > 0; draw(); if (turned) { men[KING].classList.remove("held"); men[KING].classList.add("his", "dark"); await wait(380); await reaches(KING); } else await wait(900); C.play(G, null); }
  if (lesson !== mine) return; busy = false; if (mine.quit) return finish(); lesson.at++; draw();
}

''')
s=cut("// ---- the story: one line at a time","// ---- sheets")
s=s.replace('["The hero",','["Hero",').replace('["The princess",','["Princess",').replace('["The Wizard",','["Wizard",')
s=s.replace('say: "Father? You\'re alive."','say: "Father?"').replace('const calm = matchMedia("(prefers-reduced-motion:reduce)").matches;\n','')
s=s.replace('all.clientHeight - 230)) + "px"; panel(Math.max(at, 0)); fit(true); };','all.clientHeight - 230)) + "px"; panel(Math.max(at, 0)); };').replace('d.style.transitionDuration = ""; }); fit(true); done(); };','d.style.transitionDuration = ""; }); done(); };')
s=s.replace('$("title").textContent = title; [end, busy] = was;','$("title").textContent = "The Castle"; [end, busy] = was;').replace('title = $("title").textContent, was =','was =')
P.append(s)
P.append('''// ---- sheets
const sheet = (h, cls = "") => { $("over").innerHTML = `<div class="sheet ${cls}" role="dialog" aria-modal="true">${h}</div>`; $("over").querySelector("button")?.focus({ preventScroll: true }); };
const close = () => { $("over").innerHTML = ""; }, X = `<button class="round" data-do="close" aria-label="Close"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18"/></svg></button>`;
const HELP = [null, ["You move one piece. Then one of the uncle's moves. Set the light on the mantle and let the princess shoot it, and the room is yours.", "Stand the Wizard beside the mantle. If he's still there after the uncle's turn, the light is on it.", "Then the princess shoots it, from up to 6 squares away, with no stone in between.", "On gold the king and queen are yours to move. On purple they fight for the uncle. On gray they stay what they were.", "The gold gets a square smaller every other turn while the sun goes down, until only moonlight is left.", "Her light wakes the king or the queen for 2 turns, wherever they stand. The number counts them.", "A hit knocks the uncle back 2 squares, and he's down for a turn. He can't be beaten in here, and he never goes past the dotted line by himself.", "If the hero, the princess or the Wizard is taken, it's over."],
  ["You move one piece. Then one of the uncle's moves, and his shadows come closer. Take the Dark Prism from him, drive him to the edge of the roof and strike him there.", "Your hawk takes the prism from up to 3 squares away. Tap it, then the uncle, then a square for it to land.", "With the prism the hawk goes 1 square a turn, and so does the uncle without it. If the hawk is struck, he has it back.", "Every hit knocks the uncle back 2 squares, and he's down for a turn. The dashed squares are the edge.", "The raven holds whoever it's beside to 1 square. Your hawk does the same to them.", "Shadows never step onto the gold or gray around the hero, and gold burns them away.", "If the hero or the princess is taken, you start again on the roof. The hawk always comes back."]];
const WHO = [null, ["hero", "princess", "wizard", "king", "queen", "uncle", "assassin", "mantle"], ["hero", "princess", "hawk", "uncle", "raven", "shadow", "dark"]];
const guide = () => sheet(`<div class="top"><h2>How to play</h2></div><button class="btn" data-do="practice">Practice the first steps</button><ul>${[...HELP[stage], `A ring in red means somebody could be taken right after that move. ${stage === 1 ? "A gold dot wins you the king or the queen, a violet one gives one away. " : ""}Keep your finger on a square to see what would change.`].map(l => `<li>${l}</li>`).join("")}</ul><div class="who">${WHO[stage].map(k => `<button data-do="card:${k}">${art(k)}${WORDS[k].name.replace("The m", "M").replace("The D", "D").replace("Your h", "H")}</button>`).join("")}</div><button class="btn main" data-do="close">Back to the game</button>`);
const card = (k, from) => sheet(`<div class="top">${art(k)}<h2>${WORDS[k].name}</h2></div><ul>${linesOf(k).map(l => `<li>${l}</li>`).join("")}</ul><button class="btn main" data-do="${from ? "guide" : "close"}">${from ? "Back" : "Got it"}</button>`);
const menu = () => sheet(`<div class="top"><h2>Menu</h2>${X}</div><p>${LEVEL[level][2]} You can take back as often as you like.</p><div class="lv">${Object.keys(LEVEL).map(k => `<button class="btn" data-do="level:${k}" aria-pressed="${k === level}">${LEVEL[k][0]}</button>`).join("")}</div><button class="btn" data-do="guide">How to play</button><button class="btn" data-do="sound">Sound is ${sound ? "on" : "off"}</button><button class="btn main" data-do="again">${stage === 1 ? "Restart the level" : "Start again on the roof"}</button>
  <div class="try"><p>Only on this test page: go straight to a part.</p><div class="lv"><button class="btn" data-do="first">From the start</button><button class="btn" data-do="part:1">Throne room</button><button class="btn" data-do="part:2">The roof</button><button class="btn" data-do="tale:between">The way up</button><button class="btn" data-do="tale:edge">The edge</button><button class="btn" data-do="tale:ending">The ending</button></div></div>`);
const ask = (head, text, yes, go, no = "Keep playing") => sheet(`<div class="top"><h2>${head}</h2></div><p>${text}</p><button class="btn main" data-do="${go}">${yes}</button><button class="btn" data-do="close">${no}</button>`);
const again = () => list.length ? ask(stage === 1 ? "Restart the level?" : "Start again on the roof?", "You go back to turn 1.", "Restart", "restart") : toast("You're already at the start");
const FINAL = () => !!$("over").querySelector(".end");
$("over").addEventListener("click", e => {
  if (e.target === $("over")) { if (!FINAL()) close(); return; } const b = e.target.closest("[data-do]"); if (!b) return; const [a, v] = b.dataset.do.split(":");
  if (a === "close") { close(); if (end === "lost" || end === "won") draw(); } if (a === "back") { close(); back(); } if (a === "card") card(v, true); if (a === "guide") guide(); if (a === "menu") menu(); if (a === "again") { close(); again(); } if (a === "restart") { close(); begin(level, stage); } if (a === "new") { close(); begin(v, 1); }
  if (a === "practice") { close(); if (!busy && !lesson) { if (end) begin(level, stage).then(() => practice(stage)); else practice(stage); } } if (a === "part") { close(); begin(level, +v, true); } if (a === "first") { close(); start(); }
  if (a === "level" && v !== level) { if (list.length && !end) ask(`Start over on ${LEVEL[v][0]}?`, `${LEVEL[v][0]} starts from turn 1 in the throne room.`, `Start over on ${LEVEL[v][0]}`, `new:${v}`, `Keep playing on ${LEVEL[level][0]}`); else { close(); begin(v, stage); } }
  if (a === "tale") { close(); slides(SLIDES[v]).then(() => { if (end === "lost" || end === "won") begin(level, stage); else { score(); draw(); } }); }
  if (a === "sound") { sound = !sound; b.textContent = `Sound is ${sound ? "on" : "off"}`; save(); const [n, l] = wanted || []; wanted = null; if (sound) { if (n) music(n, l); } else { music(null, 0, .1); wanted = n ? [n, l] : null; } }
});
const free = f => () => { if (!lesson && !(busy && end !== "lost" && end !== "won")) f(); };
$("menu").onclick = $("level").onclick = free(menu); $("again").onclick = free(again); $("info").onclick = () => card($("info").dataset.card); $("back").onclick = back;
$("danger").onclick = () => { danger = !danger; draw(); if (danger) toast("Red squares: they can take you there next turn"); };
$("wait").onclick = () => { if (busy || end || lesson) return; const m = stay(); if (m) go(m); else toast(C.slowed(G, HERO) ? "The raven holds the hero. Move somebody" : "The hero has no room to turn. Move somebody"); };
$("power").onclick = () => { if (busy || end) return; const m = C.moves(G).find(m => m.k === 1); if (m) go(m); else toast(G.rest ? `The burst is ready again in ${turnsOf(G.rest)}` : "It would hit nobody from here. The light goes 4 squares and stops at stone"); };
addEventListener("keydown", e => { if (e.key === "Escape" && !FINAL()) close(); });

/** From the first screen: the level, the story, what you have to do, the practice, the board. */
async function start() {
  stage = 1; list = []; lesson = null; told = false; replay(); music(null); for (const b of OPENING) { new Image().src = `img/${b.pic}.webp`; reel(b.tune); } const g0 = G, l = await title(); if (G !== g0) return; level = l; await slides(OPENING); told = true; begin(level, 1, true);
}
async function open(d) {
  let s = d && d.v === 6 ? d : null; if (!s) try { s = JSON.parse(localStorage.getItem("castle-1")); } catch {}
  if (s && s.v === 6 && LEVEL[s.level]) { level = s.level; stage = s.stage === 2 ? 2 : 1; sound = s.sound !== false; if (Array.isArray(s.learned)) learned = s.learned; told = !!s.told; if (told && s.list?.length > 1) try { list = s.list.slice(0, s.list.length - s.list.length % 2); replay(); if (!C.over(G)) { score(); return; } } catch {} if (told && stage === 2) return begin(level, 2, true); }
  start();
}
window.claude?.hot?.ready ? window.claude.hot.ready(open) : open(window.claude?.hot?.data);
}
''')
g=''.join(P)
# The game calls him the sorcerer (Devan, Dec 28, 11:05 PM). Only the princess says uncle, in "Come home, uncle."
import re
g=g.replace("Come home, uncle.","Come home, @@.")
g=re.sub(r"\b([Tt])he uncle\b",r"\1he sorcerer",g).replace('name: "Uncle"','name: "Sorcerer"')
g=g.replace("@@","uncle")
open('/home/user/throne/page/game.js','w').write(g);print(len(g))

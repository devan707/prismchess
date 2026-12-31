// The Castle on the screen, both stages. The rules and the sorcerer's thinking are in engine.js.
{
const C = castle(), { W, H, N } = C, $ = id => document.getElementById(id), wait = ms => new Promise(r => setTimeout(r, ms)), calm = matchMedia("(prefers-reduced-motion:reduce)").matches;
const HERO = 0, GIRL = 1, WIZ = 2, KING = 3, QUEEN = 4, UNCLE = 5, HAWK = 6, RAVEN = 7;
const NAME = ["the Warrior", "the princess", "the Wizard", "the king", "the queen", "the sorcerer", "your hawk", "the raven", "a shadow", "a shadow", "a shadow", "an Assassin", "", "an Assassin"], Cap = s => s[0].toUpperCase() + s.slice(1);
/** Each level: its name, the line on the first screen, and the line in the menu. */
const LEVEL = { easy: ["Easy", "The sorcerer slips a lot, and the sun goes down slowly.", "On Easy the sorcerer slips a lot, and the sun goes down slowly."], medium: ["Medium", "He thinks ahead, and there's less time until sunset.", "On Medium the sorcerer thinks ahead, and there's less time until sunset."], hard: ["Hard", "He hardly slips, and an Assassin helps him.", "On Hard the sorcerer hardly slips, and an Assassin helps him in the throne room."], impossible: ["Impossible", "He sees further, and he has 2 Assassins.", "On Impossible the sorcerer sees further ahead, and 2 Assassins help him in the throne room."] };
const STAGES = [null, "The throne room", "The roof"];
let level = "easy", stage = 1, G, list = [], sel = -1, targets = new Map(), landing = false, busy = false, end = null, held = null, sound = true, learned = [0, 0, 0], job = 0, told = false, lesson = null, danger = false, looking = null, trail = [], news = "", refused = -1;

// ---- keeping a game over a reload
const pack = () => ({ v: 8, level, stage, list, sound, learned, told });
const save = () => { try { localStorage.setItem("castle-1", JSON.stringify(pack())); } catch {} };
window.claude?.hot?.snapshot?.(pack);

// ---- his thinking happens beside the page, so nothing freezes
let worker = null; try { worker = new Worker("worker.js"); worker.onerror = () => { worker = null; }; } catch {}
const seen = () => { const g = C.start(), out = {}; for (const m of list) { C.play(g, m); const k = C.key(g); out[k] = (out[k] || 0) + 1; } return out; };
function answer() {
  const { depth, slack } = C.L, how = { depth, slack }, here = () => C.think(G, how, seen()); if (!worker) return Promise.resolve(here());
  return new Promise(done => { const id = ++job, late = setTimeout(() => { worker = null; done(here()); }, 15000); worker.onmessage = e => { if (e.data.id !== id) return; clearTimeout(late); done(e.data.move); }; worker.onerror = () => { clearTimeout(late); worker = null; done(here()); }; worker.postMessage({ id, level, stage, list, how, seen: seen() }); });
}
/** The music, made by castle.py. Every file carries a quarter second extra at both ends, so a loop joins up without a gap. Seconds, how loud, and whether it goes round. */
const TUNES = { throne: [68.571429, 0.51, 1], roof: [62.608696, 0.54, 1], hurry: [34.285714, 1.24, 1], spell: [33.103448, 1.32, 1], clash: [20, 1.16, 1], home: [58.181818, 1.24, 1], go: [38.4, 1.16, 1], memory: [53.333333, 1.24, 1], listens: [32, 1.24, 1], hand: [35.555556, 1.24, 1], fall: [9, 1.47, 0], dawn: [60.952381, 1.24, 1], day: [41.052632, 1.4, 0] };
const files = {}, tapes = new Map(); let hall = null, wanted = null, playing = null;
const reel = n => files[n] ??= fetch(`music/${n}.mp3`).then(r => { if (!r.ok) throw 0; return r.arrayBuffer(); }).catch(() => { delete files[n]; });
/** Only the last few are kept unpacked, they're big. */
const tape = n => { let t = tapes.get(n); tapes.delete(n); t ??= reel(n).then(b => hall.decodeAudioData(b.slice(0))).catch(() => { tapes.delete(n); return null; }); tapes.set(n, t); if (tapes.size > 3) tapes.delete(tapes.keys().next().value); return t; };
/** Plays a tune until the next one. later: start this many seconds in, or, when the same tune is on already, that much further round. */
async function music(n, later = 0, fade = .45) {
  if (n && wanted?.[0] === n && wanted[1] === later) return; if (n && wanted?.[0] === n && !later) return; wanted = n ? [n, later] : null; if (!hall) return; const old = playing; let from = later;
  if (old) { playing = null; if (n && old.n === n) from = (old.from + hall.currentTime - old.at + later) % TUNES[n][0]; }
  const quiet = () => { if (!old) return; old.gain.gain.setTargetAtTime(0, hall.currentTime, fade); setTimeout(() => { try { old.src.stop(); } catch {} }, fade * 6000); };
  if (!n || !sound) return quiet(); const mine = playing = { n, from, at: 0, gain: hall.createGain(), src: hall.createBufferSource() }, buf = await tape(n); quiet(); if (playing !== mine || !buf) return;
  const [len, loud, round] = TUNES[n]; mine.src.buffer = buf; if (round) { mine.src.loop = true; mine.src.loopStart = .25; mine.src.loopEnd = len + .25; } mine.gain.gain.value = 0; mine.src.connect(mine.gain).connect(hall.destination); mine.at = hall.currentTime; mine.src.start(0, .25 + from); mine.gain.gain.setTargetAtTime(loud, hall.currentTime, old ? .3 : .12);
}
/** Browsers only allow sound after a tap. */
function wake() { try { hall ??= new (window.AudioContext || window.webkitAudioContext)(); if (hall.state !== "running" && !document.hidden) hall.resume?.(); if (wanted && !playing) { const [n, l] = wanted; wanted = null; music(n, l); } } catch {} }
const score = () => music(end === "lost" || end === "won" ? null : stage === 1 ? "throne" : "roof", 0, .7);
document.addEventListener("visibilitychange", () => { if (hall) document.hidden ? hall.suspend?.() : hall.resume?.(); }); addEventListener("pointerup", wake, true); addEventListener("keyup", wake, true);
const noise = n => { if (sound) { const a = new Audio(`sound/${n}.mp3`); a.volume = .5; a.play().catch(() => {}); } };

// ---- drawing
const at = s => `left:${C.col(s) * 100 / W}%;top:${C.row(s) * 100 / H}%`;
const GEM = (c, l, t) => `<svg class="prism" viewBox="0 0 100 100"><g transform="${t}"><path d="M0-19 9-9V10L0 19-9 10V-9z" fill="${c}" stroke="#150c26" stroke-width="3"/><path d="M0-19V19M-9-9 0-3 9-9" stroke="${l}" stroke-width="2" fill="none"/></g></svg>`;
const LIGHT = t => GEM("#fff6d8", "#e3a932", t), DARK = t => GEM("#8d3dff", "#e0c4ff", t), CORNER = "translate(84 20) scale(1.35)";
const SHADE = `<svg class="shade" viewBox="0 0 100 100"><path d="M50 8c20 0 29 17 29 36 0 14 7 22 7 44-6-5-10-5-14 2-5-7-10-7-14 1-4-7-11-7-15 0-4-8-10-8-15-1-4-7-9-7-14-2 0-22 7-30 7-44C21 25 30 8 50 8z" fill="#0b0518" stroke="#a562ff" stroke-width="3.5"/><path d="M50 21c12 0 17 9 17 20 0 9-7 15-17 15s-17-6-17-15c0-11 5-20 17-20z" fill="#1d0b38"/><path d="M38 39l9 4-8 3zM62 39l-9 4 8 3z" fill="#e3c6ff"/></svg>`;
const img = (n, c = "") => `<img src="img/${n}.webp" alt="" draggable="false"${c && ` class="${c}"`}>`;
const ART = [`<svg class="blade" viewBox="0 0 100 100"><path d="M14 11 23 66"/></svg>` + img("war-light") + `<svg class="arc" viewBox="0 0 100 100"><path d="M8 30A52 52 0 0 1 92 30" fill="none" stroke="#ffcf4d" stroke-width="9" stroke-linecap="round"/></svg>`, img("princess"), img("wiz") + LIGHT(CORNER), img("king", "lit") + img("king-dark", "dim"), img("queen", "lit") + img("queen-dark", "dim"), img("brother-dark") + DARK(CORNER), img("hawk") + DARK("translate(76 70) scale(1.4)"), img("raven"), SHADE, SHADE, SHADE, img("assassin"), "", img("assassin")];
const men = ART.map((a, p) => { const d = document.createElement("div"); d.className = "man"; d.innerHTML = a + "<b></b>"; $("men").append(d); return d; });
const STANDS = `<svg viewBox="0 0 100 100"><path d="M30 50h40l10 40H20z" fill="#9d95c4" stroke="#120d24" stroke-width="4"/><rect x="4" y="20" width="92" height="34" rx="8" fill="#e6e0f7" stroke="#120d24" stroke-width="4"/><path d="M15 27h26l-5 20H20z" fill="#1a1230" stroke="#ffcf4d" stroke-width="4"/><path d="M59 27h26l-5 20H64z" fill="#1a1230" stroke="#8d6bd1" stroke-width="4"/></svg>`;
const SEAT = `<svg viewBox="0 0 100 100"><path d="M22 76V34L30 18 40 28 50 6 60 28 70 18 78 34V76z" fill="#7d2238" stroke="#e8c66e" stroke-width="4" stroke-linejoin="round"/><path d="M34 70V42q16-12 32 0V70z" fill="#b23a55"/><path d="M16 70h68v22H16z" fill="#9c2e47" stroke="#e8c66e" stroke-width="4" stroke-linejoin="round"/></svg>`;
/** What changes in the hall while you play: the sun in the window, the lamps beside the thrones, and the prism on its stand. */
const FLAME = x => `<g class="lamp"><circle cx="${x}" cy="42" r="82" fill="url(#lampglow)"/><path d="M${x - 20} 50h40l-8 16h-24z" fill="#e8c66e" stroke="#120d24" stroke-width="3"/><path class="fire" d="M${x} 6q20 26 0 44q-20-18 0-44z" fill="#ffd65c" stroke="#fff3c4" stroke-width="3"/></g>`;
$("hall").innerHTML = `<svg viewBox="0 0 1100 1300"><defs><radialGradient id="lampglow"><stop offset="0" stop-color="#fff0b0" stop-opacity=".95"/><stop offset=".45" stop-color="#ffc94a" stop-opacity=".5"/><stop offset="1" stop-color="#ffb92e" stop-opacity="0"/></radialGradient><linearGradient id="ray" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff2b8" stop-opacity=".85"/><stop offset="1" stop-color="#ffd35a" stop-opacity="0"/></linearGradient><clipPath id="pane"><path d="M409 97V62Q409 10 550 10T691 62V97z"/></clipPath></defs>
  <g clip-path="url(#pane)"><circle class="glare" cx="550" cy="42" r="95" fill="url(#lampglow)"/><circle class="sinks" cx="550" cy="42" r="29" fill="#ffe08a"/><rect class="night" x="400" y="0" width="300" height="100" fill="#0c0a2c"/></g><path d="M500 14V97M600 14V97" stroke="#e8c66e" stroke-width="5"/>${FLAME(250)}${FLAME(850)}
  ${[300, 700].map(x => `<path d="M${x + 10} 155V42L${x + 22} 20 ${x + 36} 34 ${x + 50} 8 ${x + 64} 34 ${x + 78} 20 ${x + 90} 42V155z" fill="#7d2238" stroke="#e8c66e" stroke-width="6" stroke-linejoin="round"/><path d="M${x + 24} 140V56q26-22 52 0V140z" fill="#b23a55"/><path d="M${x + 2} 150h96v42h-96z" fill="#9c2e47" stroke="#e8c66e" stroke-width="6" stroke-linejoin="round"/>`).join("")}
  <path class="ray" d="M430 100H670L930 1200H170z" fill="url(#ray)"/><circle class="calls" cx="550" cy="125" r="120" fill="url(#lampglow)"/><path d="M530 130h40l10 42h-60z" fill="#9d95c4" stroke="#120d24" stroke-width="4"/><rect x="503" y="98" width="94" height="34" rx="8" fill="#e6e0f7" stroke="#120d24" stroke-width="4"/><path d="M515 105h26l-5 20h-16z" fill="#1a1230" stroke="#ffcf4d" stroke-width="4"/><path d="M559 105h26l-5 20h-16z" fill="#1a1230" stroke="#8d6bd1" stroke-width="4"/><g class="stands"><circle cx="528" cy="85" r="150" fill="url(#lampglow)"/><path d="M528 32 550 56V94L528 118 506 94V56z" fill="#fff6d8" stroke="#150c26" stroke-width="5"/><path d="M528 32V118M506 56 528 72 550 56" stroke="#e3a932" stroke-width="4" fill="none"/></g></svg>`;
const [LAMP1, LAMP2] = $("hall").querySelectorAll(".lamp");
let tiles = [], edges = [];
/** The board of the stage we're on: its picture, the squares that can glow, and where the roof ends. */
function room() {
  C.level(level, stage); $("board").className = stage === 2 ? "roof" : ""; $("floor").src = `img/${stage === 2 ? "roof" : "floor"}.webp`; $("tint").innerHTML = $("edge").innerHTML = ""; tiles = []; edges = [];
  for (let s = 0; s < N; s++) { const r = C.row(s); if (r === 0 || r === H - 1 || stage === 2 && !C.isOpen(s)) continue; const i = document.createElement("i"); i.style.cssText = at(s); $("tint").append(i); tiles.push([s, i]); if (stage === 2 && C.rim(s)) { const e = document.createElement("i"); e.style.cssText = at(s); $("edge").append(e); edges.push([s, e]); } }
  men.forEach(d => { d.style.transition = "none"; }); setTimeout(() => men.forEach(d => { d.style.transition = ""; }), 60);
}
/** Gold is yours, purple is his, gray stays as it was. */
function floor(g) {
  const q = new Map(); for (const [s, i] of tiles) { const o = C.floor(g, s); q.set(s, o); i.className = o > 0 ? "l" : o < 0 ? "d" : "g"; }
  let e = ""; for (const [s, o] of q) { if (o <= 0) continue; const r = C.row(s), c = C.col(s), no = t => q.has(t) && q.get(t) <= 0; if (c + 1 < W && no(s + 1)) e += `M${c + 1} ${r}v1`; if (c && no(s - 1)) e += `M${c} ${r}v1`; if (no(s + W)) e += `M${c} ${r + 1}h1`; if (no(s - W)) e += `M${c} ${r}h1`; }
  const f = C.L.far, x = Math.max(0, 5 - f), z = Math.min(W, 6 + f);
  $("line").innerHTML = (stage === 1 ? `<path class="his" d="M${x + .03} 1V${2 + f}H${z - .03}V1"/>` : "") + `<path class="glow" d="${e}"/><path class="core" d="${e}"/>`;
}
const yours = p => p < 3 || p === HAWK, rimmed = g => g.pos[UNCLE] >= 0 && C.rim(g.pos[UNCLE]), turnsOf = n => `${n} turn${n === 1 ? "" : "s"}`;
/** What there is to do now, for the line above the board. */
function idle() {
  if (stage === 2) return !G.has ? list.length ? "Send your hawk for the Dark Prism" : "Get the Dark Prism from the sorcerer" : rimmed(G) ? G.imm ? "He's down at the edge. Strike once he's up" : "He's at the edge. One strike ends it!" : "Now drive the sorcerer to the edge of the roof";
  const n = C.count(G); if (n === 2) return C.beside(G.pos[WIZ]) ? "Both lamps are lit. Tap the Wizard, then the stand" : "Both lamps are lit. Take the Wizard to the stand";
  return n ? `The ${G.sat & 8 ? "king" : "queen"} is home. Now get the ${G.sat & 8 ? "queen" : "king"} to the other throne` : list.length ? "Get the king and queen back on their thrones" : "Get the king and queen back on their thrones before sunset";
}
// ---- the card under the board: who or what you tapped, and all of it in full. short may read from the game as it stands
const THE = { [HERO]: "hero", [GIRL]: "princess", [WIZ]: "wizard", [KING]: "king", [QUEEN]: "queen", [UNCLE]: "uncle", [HAWK]: "hawk", [RAVEN]: "raven" }, kindOf = p => THE[p] || (p > 10 ? "assassin" : "shadow");
const whose = (p, he, him) => { if (G.sat & 1 << p) return `Home. ${Cap(he)} stays on the throne, and the dark can't have ${him}.`; const n = p === KING ? G.lit3 : G.lit4; return n ? `Awake for ${turnsOf(n)}, wherever ${he} stands.` : C.owner(G, p) > 0 ? "" : `The dark has ${him}. Get gold under ${him}.`; };
const WORDS = {
  hero: { name: "Warrior", pic: () => ART[HERO], short: () => "2 steps, and his sword reaches 1 further. Shielded in front.", lines: ["He takes up to 2 steps each turn, 1 square at a time in any direction.", "His sword of light reaches 1 square further, straight ahead.", "The gold arc is his shield. It points the way he last stepped, and nothing can take him from the front or from either front corner.", "To turn around on the spot, he steps out and back. Wait does that too."] },
  princess: { name: "Princess", pic: () => ART[GIRL], short: () => "Steps 1 or jumps 2. Shoots light in any straight line.", lines: ["She goes 1 square in any direction, or jumps 2 squares forward, back or sideways.", "Her bow shoots light in any straight or diagonal line, as far as it goes. She stays where she is.", "It never hurts the king or the queen. It wakes them for 2 turns, wherever they stand.", "It takes an Assassin or a shadow out, drives the raven off and knocks the sorcerer back."] },
  wizard: { name: "Wizard", pic: () => ART[WIZ], short: () => "Any distance diagonally, straight in jumps of 2, or 1 step.", lines: ["He goes any distance diagonally.", "He also goes any distance in a straight line, but he lands only on every second square.", "Or he takes 1 step onto a square of the other color.", "He carries the Prism of Light, so the gold goes where he goes. It gets smaller as the sun goes down.", "Once the king and the queen both sit on their thrones, he sets the prism on the stand. That wins the room.", "Burst of light: instead of moving, he puts everyone against you within 4 squares on one knee for 2 turns, except the sorcerer. Then it needs 10 turns."] },
  king: { name: "King", pic: () => img(C.owner(G, KING) > 0 ? "king" : "king-dark"), short: () => whose(KING, "he", "him") || "Up to 2 steps a turn. Yours as long as he isn't on purple.", lines: ["Walk him onto a throne, and he stays there on your side.", "On gold he's yours to move. On purple he fights for the sorcerer. On gray he stays what he was.", "He takes up to 2 steps each turn, 1 square at a time in any direction, and can strike on either step.", "Nobody can take him. A strike only puts him on one knee for 2 turns."] },
  queen: { name: "Queen", pic: () => img(C.owner(G, QUEEN) > 0 ? "queen" : "queen-dark"), short: () => whose(QUEEN, "she", "her") || "Any distance, any way. Yours as long as she isn't on purple.", lines: ["Walk her onto a throne, and she stays there on your side.", "On gold she's yours to move. On purple she fights for the sorcerer. On gray she stays what she was.", "She goes any distance in any direction.", "Nobody can take her. A strike only puts her on one knee for 2 turns."] },
  uncle: { name: "Sorcerer", pic: () => ART[UNCLE], short: () => G.imm ? "He's down. He can't be hit until he gets up." : stage === 1 ? "Moves like your Wizard. A hit knocks him back 2 squares." : G.has ? "Without the prism he goes 1 square. Drive him to the edge." : "He has the Dark Prism. Only your hawk can take it from him.", lines: () => ["He moves like your Wizard, any distance diagonally, or straight in jumps of 2.", "A hit knocks him back 2 squares, and he's down for a turn. He can't be hit until he gets up.", ...stage === 1 ? ["He carries the Dark Prism, so the purple goes where he goes.", "He never goes past the dotted line by himself.", "You can't beat him in here."] : ["While he holds the Dark Prism, no strike can finish him, and new shadows rise beside him.", "Without it he goes 1 square a turn. A strike at the edge of the roof ends it."]] },
  hawk: { name: "Your hawk", pic: () => ART[HAWK], short: () => G.has ? "It has the Dark Prism, so it goes 1 square a turn." : C.gap(G.pos[HAWK], G.pos[UNCLE]) <= 3 ? "Tap the sorcerer, and it takes the Dark Prism from him." : "Flies up to 3 squares, over anything.", lines: ["It flies up to 3 squares, over anything in between.", "Within 3 squares of the sorcerer, it can take the Dark Prism out of his hands. You pick where it lands.", "The prism is heavy, so then it goes only 1 square a turn.", "If the raven or the sorcerer strikes it, the sorcerer has the prism back, and the hawk is back beside the princess.", "It can strike the raven too, and whoever it's beside goes only 1 square a turn."] },
  raven: { name: "Raven", pic: () => ART[RAVEN], short: () => G.stun[RAVEN] ? `Driven off. It's back in ${turnsOf(G.stun[RAVEN])}.` : "Flies up to 3 squares. Holds whoever it's beside to 1 square.", lines: ["It flies up to 3 squares, over anything in between.", "Whoever it's beside goes only 1 square a turn, and the princess can't shoot.", "It goes after your hawk to get the prism back.", "Strike it or shoot it, and it stays away for a few turns, longer each time."] },
  shadow: { name: "Shadow", pic: () => SHADE, short: () => "Goes after the nearest of you. Never steps onto gold or gray.", lines: ["It goes 1 square after the nearest of you, and takes whoever it reaches.", "It never steps onto gold or gray, and gold burns it away.", "As long as the sorcerer has the Dark Prism, new ones rise beside him."] },
  assassin: { name: "Assassin", pic: () => ART[11], short: () => "Creeps 1 square a turn, but strikes from 3 steps away.", lines: ["It creeps 1 square each turn, in any direction.", "To strike, it takes 3 quick steps. They can't go in one straight line or turn back sharply.", "It can't pass a square next to one of your three, except the one it's striking. So they protect one another by staying close.", "It can't take anyone right next to it, so close in on it."] },
  stand: { name: "The stand", pic: () => STANDS, short: () => G.home ? "The Prism of Light is back where it belongs." : C.count(G) === 2 ? "Both lamps are lit. The Wizard can set the prism here now." : "The Prism of Light goes here, once both lamps are lit.", lines: ["Get the king and the queen onto the 2 thrones. A lamp lights for each of them.", "Then take the Wizard to any square beside the stand, and he sets the prism on it. That wins the room.", "The prism makes the light that's there stronger, so it needs the sun. Once the sun is down, it's too late."] },
  throne: { name: "The thrones", pic: () => SEAT, short: () => ["Walk the king and the queen here while they're yours.", `Walk the ${G.sat & 8 ? "queen" : "king"} to the other one.`, "Both are home."][C.count(G)], lines: ["Walk the king onto one throne and the queen onto the other. It doesn't matter which.", "Whoever sits stays there, on your side. The dark can't have them, and nobody can strike them.", "A lamp lights beside each throne that's taken."] },
  dark: { name: "The Dark Prism", pic: () => DARK("translate(50 50) scale(2.1)"), short: () => G.has ? "Your hawk has it. Now drive the sorcerer to the edge." : "Only your hawk can take it, from 3 squares away.", lines: ["Get your hawk within 3 squares of the sorcerer, then tap him.", "The raven and the sorcerer try to get it back. One strike on the hawk is enough.", "While the hawk has it, a strike from the Warrior at the edge of the roof ends the fight. The dashed squares are the edge."] },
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
/** The two stops this page plays. */
function HERE() { return stage === 2 ? "The Roof" : "The Throne Room"; }
function draw() { $("title").textContent = HERE();
  floor(G); const risk = !busy && !end && !lesson ? C.danger(G) : new Set();
  men.forEach((d, p) => {
    const s = G.pos[p], o = s < 0 ? 0 : C.owner(G, p); if (s >= 0) d.style.left = C.col(s) * 100 / W + "%", d.style.top = C.row(s) * 100 / H + "%"; d.style.opacity = s < 0 ? 0 : 1;
    const wake = G.sat & 1 << p ? 0 : p === KING ? G.lit3 : p === QUEEN ? G.lit4 : 0, away = p === RAVEN && G.stun[p];
    d.className = `man ${yours(p) ? "yours" : o > 0 ? "held" : "his dark"}${away ? " gone count" : p === UNCLE && G.imm ? " flat" : G.stun[p] || p === UNCLE && G.down ? " knee" : wake ? " count" : ""}${sel === p ? " sel" : ""}${risk.has(p) ? " risk" : ""}`;
    d.querySelector("b").textContent = G.stun[p] || wake || ""; if (p === UNCLE) d.querySelector("b").style.display = "none";
  });
  men[HERO].querySelector(".arc").style.rotate = G.face * 45 + "deg"; men[WIZ].querySelector(".prism").style.opacity = stage === 1 && G.home ? 0 : 1; men[UNCLE].querySelector(".prism").style.opacity = G.has ? 0 : 1; men[HAWK].querySelector(".prism").style.opacity = G.has ? 1 : 0; if (stage === 1) { const sits = s => G.at[s] >= 0 && !!(G.sat & 1 << G.at[s]); LAMP1.classList.toggle("on", sits(C.SEATS[0])); LAMP2.classList.toggle("on", sits(C.SEATS[1])); $("hall").classList.toggle("ready", C.count(G) === 2 && !G.home); $("hall").classList.toggle("set", !!G.home); $("hall").style.setProperty("--sun", Math.min(1, G.sun / C.L.sun)); }
  const show = stage === 2 && !end && (G.has || sel === UNCLE) && !lesson; $("edge").style.opacity = show ? 1 : 0; for (const [s, e] of edges) e.className = G.has && s === G.pos[UNCLE] ? "now" : ""; $("board").style.setProperty("--warm", stage === 1 ? Math.max(0, C.left(G) / C.L.sun) * .8 : 0);
  { const n = stage === 1 ? Math.max(0, C.left(G)) : Math.floor(list.length / 2) + 1; $("turns").textContent = n; $("turns").nextElementSibling.textContent = stage === 1 ? "to sunset" : "turn"; $("turns").parentElement.classList.toggle("soon", stage === 1 && n <= 8 && !lesson); } $("danger").setAttribute("aria-pressed", danger); $("wait").setAttribute("aria-disabled", busy || !!end || !stay()); $("back").disabled = busy || !list.length || !!end && end !== "lost"; $("level").textContent = LEVEL[level][0];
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
/** The king or the queen would sit down on a throne. */
const homes = m => stage === 1 && (m.p === KING || m.p === QUEEN) && m.hit < 0 && C.SEATS.includes(m.to);
/** The marks on the board: where he came from, where you can be taken, where you can go. */
function marks() {
  let h = ""; const mine = sel >= 0 && C.owner(G, sel) > 0; if (!lesson && !busy && !end) for (const s of trail) h += mark(s, "", "", "was");
  if (!lesson && !busy && !end) { const R = sel >= 0 && !mine ? risky(sel) : danger ? risky() : []; for (const s of R) h += mark(s, "", "", "risk"); }
  for (const [t, { m, a, bad, set }] of targets) h += mark(t, (!mine ? "p" : set || homes(m) || m.k === 5 || m.k === 6 && !landing ? "g" : m.hit >= 0 ? m.k === 2 ? "s" : "c" : `m${a?.gain.length ? " win" : a?.lose.length ? " give" : ""}`) + (bad ? " doom" : ""), "", mine && (set || homes(m) || m.k === 5 || m.k === 6 && !landing || m.hit === UNCLE && a?.z.down) ? "goal" : "");
  $("marks").innerHTML = h;
}
function choose(p) {
  sel = p; landing = false; looking = null; targets = new Map(); $("board").classList.toggle("told", p === UNCLE); if (p < 0) return draw();
  const mine = C.owner(G, p) > 0 && !G.stun[p]; let g = G; if (!mine) { g = C.copy(G); g.turn = 1; g.stun[p] = 0; }
  if (mine || !G.stun[p]) for (const m of C.moves(g)) {
    if (m.p !== p || m.k === 1) continue; const t = m.k === 5 ? C.STAND : m.k === 6 ? G.pos[UNCLE] : m.hit >= 0 ? G.pos[m.hit] : m.to; if (t === G.pos[p]) continue;
    // Several ways to the same square: the one that leaves the fewest open, then the one that turns the shield to the sorcerer.
    if (!mine) { if (m.hit < 0) targets.set(t, { m, v: 0 }); continue; }
    const a = after(m), b = G.pos[UNCLE], bad = a.risk.size > 0 || a.bird, v = -100 * a.risk.size - (a.bird ? 50 : 0) - (p === HERO ? Math.abs(((Math.round(Math.atan2(C.col(b) - C.col(m.to), C.row(m.to) - C.row(b)) / Math.PI * 4) - m.d) % 8 + 12) % 8 - 4) : 0) - C.gap(m.to, G.pos[p]) * .1, old = targets.get(t), lands = old?.lands || [];
    if (stage === 1 && a.z.home && m.k !== 5 && !targets.has(C.STAND)) targets.set(C.STAND, { m, v: 0, a, bad: false, lands: [], set: true });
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
  if (stage === 1 && (s === C.STAND || s === 5)) return sel !== WIZ ? "Only the Wizard can set the prism there" : C.count(G) < 2 ? "First the king and the queen have to sit on their thrones" : "He can't reach the stand from there this turn";
  if (q === UNCLE && G.imm) return "He's down. He can't be hit until he gets up"; if (q === UNCLE && sel === HAWK) return G.has ? "" : "The hawk has to be within 3 squares of him";
  return q > 2 && C.owner(G, q) <= 0 && sel !== HAWK && C.gap(G.pos[sel], s) <= 3 ? `${sel === GIRL || sel === QUEEN ? "She" : "He"} can't reach ${q === QUEEN ? "her" : q === RAVEN ? "it" : "him"} from there this turn` : "";
}
const square = e => { const b = $("board").getBoundingClientRect(), c = Math.floor((e.clientX - b.left) / b.width * W), r = Math.floor((e.clientY - b.top) / b.height * H); return c < 0 || r < 0 || c >= W || r >= H ? -1 : r * W + c; };
let down = false;
$("board").addEventListener("pointerdown", e => { if (busy || end) return; down = true; try { $("board").setPointerCapture(e.pointerId); } catch {} const s = square(e); if (!lesson && targets.has(s)) peek(s); });
$("board").addEventListener("pointermove", e => { if (!down || held === null) return; const s = square(e); if (s !== held) peek(s); });
$("board").addEventListener("pointercancel", () => { down = false; held = null; draw(); });
$("board").addEventListener("pointerup", e => {
  if (!down) return; down = false; const s = square(e), was = held; held = null; if (lesson) return learn(s);
  if (targets.has(s)) { const e = targets.get(s); if (e.m.k === 6 && !landing) return land(e.lands); return go(e.m); }
  if (was !== null) return choose(sel);
  const why = refused === s ? "" : whyNot(s); refused = why ? s : -1; if (why) return toast(why);
  const p = s < 0 ? -1 : G.at[s]; if (p >= 0) return choose(p === sel ? -1 : p); choose(-1); looking = s < 0 ? null : stage === 1 && (s === C.STAND || s === 5) ? "stand" : stage === 1 && (C.SEATS.includes(s) || C.SEATS.includes(s + W)) ? "throne" : C.row(s) > 0 && !C.isOpen(s) && (stage === 1 ? C.row(s) < H - 1 : C.row(s) > 3 && C.row(s) < 11 && C.col(s) > 1 && C.col(s) < 9) ? "stone" : null; if (looking) draw();
});
/** The hawk has hold of the prism. Where does it come down? */
function land(l) { landing = true; targets = new Map(l.map(e => [e.m.to, e])); draw(); say("Where should it land? On a red ring it could be struck"); }
/** Letting a turn go by: the Warrior steps out and back, and keeps facing the way he does if he can. It's one of his moves, so no new rule. */
const stay = () => { if (G.turn || G.stun[HERO]) return null; const l = C.moves(G).filter(m => m.p === HERO && m.hit < 0 && m.to === G.pos[HERO] && !m.k), off = m => { const x = (m.d - G.face + 8) % 8; return Math.min(x, 8 - x); }; return l.sort((a, b) => off(a) - off(b))[0] || null; };
// ---- playing
const owners = () => stage === 1 ? [KING, QUEEN].map(p => C.owner(G, p)) : [0, 0], shades = () => [8, 9, 10].filter(p => G.pos[p] >= 0).length;
let step = function (m) { C.play(G, m); list.push(m); save(); }
/** What changed hands, in words. */
const changed = (was, now) => { const y = [KING, QUEEN].filter((p, i) => was[i] <= 0 && now[i] > 0), h = [KING, QUEEN].filter((p, i) => was[i] >= 0 && now[i] < 0), is = l => l.length > 1 ? "are" : "is", out = []; if (y.length) out.push(`${Cap(and(y.map(p => NAME[p])))} ${is(y)} yours.`); if (h.length) out.push(`${Cap(and(h.map(p => NAME[p])))} ${is(h)} his.`); return out.join(" "); };
function threat() { const d = [...C.danger(G)]; return d.length ? `${Cap(and(d.map(p => NAME[p])))} ${d.length > 1 ? "are" : "is"} in danger!` : ""; }
/** What your own move did, beyond moving. */
function mineSays(m, had) {
  if (homes(m)) return C.count(G) === 2 ? `${Cap(NAME[m.p])} is home too. Both lamps are lit!` : `${Cap(NAME[m.p])} is home, and a lamp lights.`;
  if (m.k === 6) return "The hawk has the Dark Prism!"; if (m.hit === UNCLE) return stage === 1 ? "That knocks him flat, and his dark goes with him." : had ? "That knocks him flat, closer to the edge." : "That knocks him flat, but only the hawk can get the prism from him.";
  if (m.hit === RAVEN) return `The raven is driven off for ${G.stun[RAVEN]} turns.`; if (m.hit > 10) return "The Assassin is out of the fight."; if (m.hit > 7) return "The shadow is gone."; return "";
}
/** What a move looks and sounds like. m is played on the way. */
function act(m, play) {
  const had = G.has, was = G.pos[UNCLE]; play(m); if (homes(m)) noise("light-rise"); if (m.hit === UNCLE) topple(was); if (m.k === 2) beam(m); if (m.hit >= 0 || m.k === 6) noise(m.k === 2 ? "light-rise" : "clash-soft"); if (m.k === 1) { noise("light-rise"); flash(); } return had;
}
async function go(m) {
  const g0 = G; busy = true; sel = -1; landing = false; targets = new Map(); trail = []; news = ""; $("board").classList.remove("told");
  let was = owners(); const had = act(m, step); draw(); const mine = [mineSays(m, had), changed(was, owners())].filter(Boolean).join(" ");
  if (C.over(G) > 0) return stage === 1 ? lit() : fall(m); say(mine || "…"); await wait(m.k === 1 ? 700 : 480); if (G !== g0) return;
  was = owners(); const has = G.has, n = shades(), [a] = await Promise.all([answer(), wait(mine ? 1000 : 250)]); if (G !== g0) return; const from = a ? G.pos[a.p] : -1; step(a); if (a) trail = [from, G.pos[a.p]].filter(s => s >= 0);
  if (a && a.hit >= 0) noise(a.hit < 3 ? "clash" : "clash-soft"); busy = false; const o = C.over(G); if (o < 0) end = "lost"; draw();
  if (o < 0 && !C.dead(G)) { say("The sun is down."); busy = true; await wait(1500); if (G !== g0) return; busy = false; draw(); if (end === "lost") lost(-1); return; }
  if (o < 0) { const p = [HERO, GIRL, WIZ].find(p => G.pos[p] < 0 && !(p === WIZ && stage === 2)), by = G.took >= 0 ? "a shadow" : NAME[a.p]; say(`${Cap(by)} took ${NAME[p]}.`); busy = true; await wait(1200); if (G !== g0) return; busy = false; draw(); if (end === "lost") lost(p, by); return; }
  const his = !a ? stage === 2 && shades() ? "The sorcerer loses his turn, but the shadows don't." : "The sorcerer loses his turn." : has && !G.has ? `${Cap(NAME[a.p])} struck the hawk. The sorcerer has the prism back.` : a.hit === HAWK ? `${Cap(NAME[a.p])} drove your hawk back to the princess.` : a.hit > 2 ? `${Cap(NAME[a.p])} struck ${NAME[a.hit]} down.` : "";
  news = [his, changed(was, owners()), shades() > n ? "A new shadow rises." : "", threat()].filter(Boolean).reduce((t, x) => (t + " " + x).length > 88 ? t : (t + " " + x).trim(), ""); draw();
}
/** He's hit: he flies back, tips over the way he was thrown, and lands flat. */
function topple(at) { const d = men[UNCLE], x = C.col(G.pos[UNCLE]) - C.col(at) || (C.col(at) < C.col(hitFrom) ? -1 : 1); d.style.setProperty("--tip", (x < 0 ? -1 : 1) * 86 + "deg"); d.style.setProperty("--slip", (x < 0 ? 1 : -1) * 34 + "%"); d.querySelector("img").animate?.([{ rotate: "0deg", translate: "0 0" }, { rotate: `calc(var(--tip) * .45)`, translate: "0 -34%", offset: .4 }, { rotate: "calc(var(--tip) * 1.06)", translate: "var(--slip) -6%", offset: .78 }, { rotate: "calc(var(--tip) * .93)", translate: "var(--slip) -13%", offset: .88 }, { rotate: "var(--tip)", translate: "var(--slip) -8%" }], { duration: calm ? 0 : 620, easing: "ease-out" }); setTimeout(() => noise("clash-soft"), 430); }
/** Her light, from her to whoever it hits. */
function beam(m, to) { const l = document.createElementNS("http://www.w3.org/2000/svg", "path"), s = m.to, t = to ?? hitAt; if (t < 0) return; l.setAttribute("d", `M${C.col(s) + .5} ${C.row(s) + .5}L${C.col(t) + .5} ${C.row(t) + .5}`); l.setAttribute("class", "beam"); const v = document.createElementNS("http://www.w3.org/2000/svg", "svg"); v.setAttribute("viewBox", "0 0 11 13"); v.setAttribute("class", "beams"); v.append(l); $("men").append(v); setTimeout(() => v.remove(), 620); }
let hitAt = -1, hitFrom = 0; { const s0 = step; step = m => { hitFrom = m ? m.to : 0; hitAt = m && m.hit >= 0 ? G.pos[m.hit] : -1; s0(m); }; }
const flash = async () => { $("board").classList.add("day"); await wait(260); $("board").classList.remove("day"); };
const place = (p, r, c) => { men[p].style.left = c * 100 / W + "%"; men[p].style.top = r * 100 / H + "%"; };
/** The light reaches him: it runs over the floor from the Wizard, and he's himself again. */
async function reaches(p) {
  const s = G.pos[WIZ], x = C.col(s) + .5, y = C.row(s) + .5, v = document.createElementNS("http://www.w3.org/2000/svg", "svg"); v.setAttribute("viewBox", "0 0 11 13"); v.setAttribute("class", "dawns"); v.innerHTML = `<defs><radialGradient id="sun"><stop offset="0" stop-color="#fff6d8"/><stop offset=".6" stop-color="#ffc247" stop-opacity=".7"/><stop offset="1" stop-color="#ffc247" stop-opacity="0"/></radialGradient></defs><circle cx="${x}" cy="${y}" r="8" style="transform-origin:${x}px ${y}px"/>`; $("men").before(v); noise("light-rise");
  const d = men[p]; d.classList.add("wakes"); setTimeout(() => { if (G.pos[p] >= 0) { d.classList.remove("his", "dark"); d.classList.add("held"); } }, 350); await wait(1500); d.classList.remove("wakes"); v.remove();
}
/** Stage one is won: the Wizard sets the prism between them, it catches the last of the sun, and he runs. */
async function lit() {
  const g0 = G, on = async (t, ms) => { say(t); await wait(ms); return G === g0; }; end = "scene"; music(null, 0, .5); $("hall").classList.add("holds"); draw(); if (!await on("The Wizard sets the prism between them", 900)) return;
  $("hall").classList.remove("holds"); noise("light-rise"); if (!await on("It catches the last of the sun", 1500)) return; await flash(); if (G !== g0) return;
  $("board").classList.add("lit"); for (const p of [KING, QUEEN]) men[p].className = "man held"; if (!await on("Light fills the throne room!", 2100)) return;
  men[UNCLE].classList.remove("flat", "knee"); upstairs(UNCLE); if (!await on("The sorcerer runs for the roof with the Dark Prism", 2300)) return; await slides(BETWEEN); if (G !== g0) return; begin(level, 2, true);
}
/** Stage two is won: her hand, his pride, and morning. */
async function fall(m) {
  const g0 = G, on = async (t, ms) => { say(t); await wait(ms); return G === g0; }, turns = Math.ceil(list.length / 2); end = "scene"; noise("clash"); draw(); men[UNCLE].classList.remove("flat"); men[UNCLE].classList.add("knee"); if (!await on("He's on his knees at the edge of the roof", 1900)) return; music(null, 0, .5); await slides([...EDGE, GAP, ...ENDING]); if (G !== g0) return;
  for (const p of [UNCLE, HAWK, RAVEN, 8, 9, 10]) men[p].style.opacity = 0; $("board").classList.add("dawn"); men[HAWK].style.zIndex = ""; busy = false; end = "won"; say(""); const next = { easy: "medium", medium: "hard", hard: "impossible" }[level];
  sheet(`<span class="pic">${LIGHT("translate(36 50) scale(1.9)")}${DARK("translate(64 50) scale(1.9)")}</span><h2>You finished Dark Prism</h2><p>The roof in ${turnsOf(turns)}, on ${LEVEL[level][0]}.</p>${next ? `<button class="btn main" data-do="new:${next}">Play ${LEVEL[next][0]}</button>` : ""}<button class="btn" data-do="new:${level}">Play ${LEVEL[level][0]} again</button><button class="btn" data-do="close">Look at the board</button>`, "end");
}
const again1 = () => stage === 1 ? "Restart the level" : "Start again on the roof";
const lost = (p, by) => { music(null, 0, .5); noise("torch-out"); if (p < 0) return sheet(`<span class="pic">${STANDS}</span><h2>The castle stays dark</h2><p>The sun went down before the prism was on its stand.</p><button class="btn main" data-do="restart">${again1()}</button><button class="btn" data-do="back">Take back the last turn</button>`, "end lost"); sheet(`${art(kindOf(p))}<h2>${stage === 1 ? "The castle stays dark" : "The night is his"}</h2><p>${Cap(by)} took ${NAME[p]} on turn ${Math.ceil(list.length / 2)}.</p><button class="btn main" data-do="back">Take back the last turn</button><button class="btn" data-do="restart">${stage === 1 ? "Restart the level" : "Start again on the roof"}</button>`, "end lost"); };

function back() { if (busy || !list.length) return; list.length -= list.length % 2 ? 1 : 2; replay(); score(); }
function replay() { room(); G = C.start(); for (const m of list) C.play(G, m); sel = -1; landing = false; looking = null; trail = []; news = ""; refused = -1; targets = new Map(); end = null; busy = false; for (const d of men) { d.style.transition = d.style.transform = d.style.zIndex = d.style.transitionDuration = ""; } save(); draw(); }
/** A stage from its first turn. card: with what you have to do first, and the practice once. */
async function begin(l, st = 1, card) {
  level = l; stage = st; list = []; lesson = null; $("all").classList.remove("learning"); $("lesson").hidden = true; replay(); score(); const g0 = G; if (!card) return;
  const v = await quest(st); if (G !== g0) return; if (v === "guide") return guide(); if (!learned[st]) await practice(st);
}

// ---- the first screen and the card before each stage, as in the other levels
function front(html, cls) {
  const e = $("front"); e.innerHTML = html; e.className = cls; e.hidden = false; e.scrollTop = 0;
  return new Promise(done => { e.onclick = x => { const b = x.target.closest("[data-go]"); if (!b) return; e.onclick = null; wake(); e.classList.add("bye"); setTimeout(() => { e.hidden = true; e.innerHTML = ""; done(b.dataset.go); }, calm ? 0 : 260); }; });
}
const title = () => front(`<img class="cast" src="img/c-t1.webp" alt=""><h2>The Throne Room</h2><p class="aim">Bring the light home before dark.</p><div class="picks">${Object.entries(LEVEL).map(([k, [n, t]], i) => `<button data-go="${k}"><span class="pic" style="opacity:${1 - i * .2}">${LIGHT("translate(50 50) scale(2.1)")}</span><span><b>${n}</b>${t}</span></button>`).join("")}</div>`, "title");
/** Where you are, what you have to do, and what loses it. */
const QUEST = [null, { pic: "c-o5", at: "50% 60%", lines: ["Get the king and queen back on their thrones, then set the prism between them before the sun goes down.", "In your light they fight for you. In the dark they fight for the sorcerer.", "If they take the Warrior, the princess or the Wizard, it's over."] },
  { pic: "c-q2", at: "50% 45%", lines: ["Your hawk can take the Dark Prism from the sorcerer.", "Then drive him to the edge of the roof. One strike there ends it.", "If they take the Warrior or the princess, you start again up here."] }];
const quest = st => front(`<img class="face" src="img/${QUEST[st].pic}.webp" alt="" style="object-position:${QUEST[st].at}"><div class="tale"><h3>Your quest</h3>${QUEST[st].lines.map((l, i) => `<p style="--i:${i}">${l}</p>`).join("")}</div><button class="btn main" data-go="play">Begin</button><button class="btn" data-go="guide">How to play</button>`, "mission");

// ---- the practice: a few real turns on a board of its own, once, and again from How to play. Nothing done in it is kept.
// at: where everybody stands. raven: where it goes when it's hit, so it isn't in his way later. who and to: who is tapped, then which square. land: where the hawk comes down. say: what to do, and why.
const PRACTICE = [null, { at: { 0: [7, 5], 1: [6, 6], 2: [7, 1], 3: [3, 2], 4: [1, 6], 5: [2, 8] }, sun: 4, own: 8, steps: [
  { who: WIZ, to: [4, 4], say: "The king fights for you on gold. Light his throne: tap the Wizard, then the glowing square" },
  { who: KING, to: [1, 3], say: "Now walk the king to his throne. He stays there, on your side" },
  { who: GIRL, to: [1, 6], say: "The queen is in the dark. The princess's light wakes her for 2 turns" },
  { who: QUEEN, to: [1, 7], say: "She's awake. Walk her to her throne while you can" },
  { who: WIZ, to: [1, 5], say: "Both lamps are lit. Now the Wizard sets the prism on the stand" },
  { more: true, say: "That wins the room. Be quick: once the sun is down, it's too late" }] },
{ at: { 0: [8, 4], 1: [7, 6], 5: [5, 4], 6: [6, 6], 7: [7, 4] }, steps: [
  { who: GIRL, to: [7, 4], raven: [4, 3], say: "The raven holds the Warrior to 1 square a turn. Tap the princess and shoot it" },
  { who: HAWK, to: [5, 4], land: [7, 5], say: "It stays away for a few turns. Tap your hawk, then the sorcerer", then: "It has the Dark Prism. Now pick a square for it to land" },
  { who: HERO, to: [5, 4], say: "Without the prism he's slow. Strike him with the Warrior, and he flies back" },
  { say: "He's at the edge now. When he gets up, one more strike there ends it" }] }];
const spot = ([r, c]) => r * W + c;
function practice(st) {
  return new Promise(done => {
    lesson = { st, at: 0, held: { G, trail, news, level }, done }; const p = PRACTICE[st]; stage = st; C.level("easy", st); G = C.start(); G.pos.fill(-1); G.at.fill(-1); for (const [who, at] of Object.entries(p.at)) { G.pos[who] = spot(at); G.at[spot(at)] = +who; }
    G.sun = p.sun || 0; G.own = p.own || 0; sel = -1; landing = false; looking = null; targets = new Map(); trail = []; busy = false; men.forEach(d => { d.style.transition = "none"; }); $("all").classList.add("learning"); $("lesson").hidden = false; say(""); draw(); setTimeout(() => men.forEach(d => { d.style.transition = ""; }), 60);
  });
}
function finish() {
  const { held: h, done, st } = lesson; lesson = null; learned[st] = 1; C.level(level, stage); ({ G, trail, news } = h); sel = -1; landing = false; targets = new Map(); busy = false; end = null; $("board").classList.remove("lit"); men.forEach(d => { d.style.transition = "none"; }); $("all").classList.remove("learning"); $("lesson").hidden = true; save(); draw(); setTimeout(() => men.forEach(d => { d.style.transition = ""; }), 60); done();
}
/** The square to tap now. */
const aimAt = () => { const x = PRACTICE[lesson.st].steps[lesson.at]; return !x.who && x.who !== 0 ? -1 : sel !== x.who ? G.pos[x.who] : landing ? spot(x.land) : spot(x.to); };
function drawLesson() {
  const all = PRACTICE[lesson.st].steps, x = all[lesson.at], own = all.slice(0, lesson.at + 1).filter(s => !s.more).length, t = aimAt(), look = x.who === undefined;
  $("marks").innerHTML = busy || t < 0 ? "" : mark(t, sel < 0 ? "" : landing ? "m" : x.to && G.at[t] >= 0 && x.who !== HAWK ? x.who === GIRL ? "s" : "c" : x.who === HAWK || x.who === GIRL || t === C.STAND || C.SEATS.includes(t) && stage === 1 ? "g" : "m", "", "here");
  if (busy) return; $("lesson").innerHTML = `<p role="status">${landing ? x.then : x.say}</p><div><span aria-label="Step ${own} of ${all.filter(s => !s.more).length}">${all.filter(s => !s.more).map((_, i) => `<b${i < own ? ` class="on"` : ""}></b>`).join("")}</span><button data-learn="skip">Skip</button>${look ? `<button class="on" data-learn="next">Start</button>` : ""}</div>`;
}
$("lesson").onclick = e => { const b = e.target.closest("[data-learn]"); if (!b || !lesson) return; if (busy) lesson.quit = true; else finish(); };
async function learn(s) {
  if (busy || s !== aimAt()) return; const mine = lesson, x = PRACTICE[lesson.st].steps[lesson.at]; if (sel !== x.who) { sel = x.who; return draw(); } if (x.land && !landing) { landing = true; return draw(); }
  const to = spot(landing ? x.land : x.to), q = G.at[to], m = C.moves(G).find(m => m.p === x.who && (landing ? m.k === 6 && m.to === to : to === C.STAND && stage === 1 ? !!C.play(C.copy(G), m).home : q >= 0 ? m.hit === q : m.to === to && m.hit < 0 && !m.k)); if (!m) return finish();
  busy = true; sel = -1; landing = false; const dark = G.pos[KING] >= 0 && C.owner(G, KING) <= 0;
  if (stage === 1 && to === C.STAND) { C.play(G, m); $("hall").classList.add("holds"); draw(); await wait(700); $("hall").classList.remove("holds"); noise("light-rise"); await wait(500); await flash(); $("board").classList.add("lit"); await wait(1200); }
  else { act(m, m => { hitFrom = m.to; hitAt = m.hit >= 0 ? G.pos[m.hit] : -1; C.play(G, m); if (x.raven) { G.at[G.pos[RAVEN]] = -1; G.pos[RAVEN] = spot(x.raven); G.at[G.pos[RAVEN]] = RAVEN; } }); const turned = dark && C.owner(G, KING) > 0; draw(); if (turned) { men[KING].classList.remove("held"); men[KING].classList.add("his", "dark"); await wait(380); await reaches(KING); } else await wait(900); C.play(G, null); }
  if (lesson !== mine) return; busy = false; if (mine.quit) return finish(); lesson.at++; draw();
}

// ---- the story: one line at a time, a tap for each
const CAST = { hero: ["Warrior", "who-hero", HERO], princess: ["Princess", "who-princess", GIRL], wizard: ["Wizard", "who-wizard", WIZ], queen: ["The queen", "who-queen-dark", QUEEN], uncle: ["The sorcerer", "who-uncle", UNCLE], king: ["The king", "who-king", KING], hawk: ["", "", HAWK], raven: ["", "", RAVEN] };
/** Told in paintings, like the campfire. The board is only for playing.
 *  cam: where the camera starts and ends, as x, y and zoom (0 to 1 across the painting). ms: how long it travels. tune: the music from here on. fx: what floats in the air. auto: goes on by itself. */
const OPENING = [
  { pic: "c-t1", tune: "spell", fx: "ash", cam: [.5, .55, 1.02, .5, .56, 1.45], ms: 9000, auto: 7500 },
  { pic: "c-o3", tune: "spell", fx: "violet", cam: [.5, .5, 1.02, .5, .24, 1.5], ms: 13000, who: "queen", alone: true, say: "You should have come home before dark." },
  { pic: "c-o5", tune: "clash", fx: "gold", flash: true, cam: [.5, .42, 1.45, .5, .5, 1.02], ms: 8000, who: "wizard", say: "The light can hold her too." },
];
/** Between the stages: the king and queen are themselves, and why only two go up. */
const BETWEEN = [
  { pic: "c-b1", tune: "home", fx: "gold", cam: [.5, .62, 1.05, .5, .3, 1.4], ms: 14000, who: "queen", face: "who-queen", say: "You came home." },
  { pic: "c-t2", tune: "go", fx: "gold", cam: [.24, .45, 1.6, .55, .5, 1.03], who: "wizard", alone: true, say: "Go. If I leave the light, the dark takes them back." },
  { pic: "c-t3", tune: "go", fx: "ash", cam: [.6, .5, 1.05, .42, .38, 1.4], ms: 12000, who: "king", say: "He's still my brother. Bring him home." },
];
/** At the edge: what he remembers, her hand, and what he picks. He nearly takes it, so that one says nothing. */
const EDGE = [
  { pic: "c-e1", tune: "memory", past: true, cam: [.46, .72, 1.55, .5, .3, 1.12], ms: 11000, who: "king", face: "who-king-young", say: "You're the only one I trust with it." },
  { pic: "c-e2", tune: "memory", later: 26.6667, past: true, cam: [.62, .7, 1.6, .5, .4, 1.1], ms: 12000, who: "uncle", alone: true, say: "Just once. I only want to understand it." },
  { pic: "c-e3", tune: "listens", past: true, fx: "violet", cam: [.42, .4, 1.02, .56, .52, 1.55], ms: 13000, who: "uncle", alone: true, say: "It listens to me. Only to me." },
  { pic: "c-e4", tune: "hand", fx: "ash", cam: [.34, .38, 1.4, .66, .5, 1.4], ms: 10000, who: "princess", say: "He still calls you his brother. Come home, uncle." },
  { pic: "c-e5", tune: "hand", fx: "ash", cam: [.5, .74, 1.45, .5, .4, 1.25], ms: 5200, auto: 5000 },
  { pic: "c-e6", tune: "fall", fx: "violet", flash: true, cam: [.5, .32, 1.5, .5, .52, 1.02], ms: 5000, who: "uncle", say: "It's mine." },
];
/** The night over the lake, before the morning. */
const GAP = { pic: "", part: true, auto: 2600 };
const ENDING = [
  { pic: "c-t4", tune: "dawn", later: 7.619, fx: "gold", cam: [.5, .7, 1.7, .5, .45, 1.03], ms: 12000, who: "wizard", alone: true, say: "They belong together." },
  { pic: "c-n3", tune: "dawn", fx: "gold", cam: [.22, .25, 1.45, .48, .5, 1.3], ms: 14000, who: "queen", face: "who-queen", say: "I told you to come home before dark." },
  { pic: "c-n3", who: "king", say: "Look outside. It's morning." },
  { pic: "c-n4", tune: "day", fx: "gold", flash: true, cam: [.5, .84, 2, .5, .4, 1], ms: 15000, auto: 9000, say: "Together, they make day and night." },
  { pic: "c-n4", tune: "day", end: true, say: "The End" },
  { pic: "c-t5", hush: true, fx: "gold", flash: true, cam: [.5, .45, 1.02, .63, .7, 1.6], ms: 11000, auto: 12000 },
];
const SLIDES = { story: OPENING, between: BETWEEN, edge: EDGE, ending: ENDING };
/** Where a painting stands when the camera looks at x, y this close. It never shows the painting's edge. */
const look = (x, y, z) => { const m = (z - 1) / 2, c = v => Math.max(-m, Math.min(m, (.5 - v) * z)) * 100; return `translate(${c(x).toFixed(2)}%,${c(y).toFixed(2)}%) scale(${z})`; };
/** A painting comes up over the last one and the camera travels across it. The same painting stays for the next line. */
function paint({ pic, past, cam, ms = 10000, fx, flash: hit }) {
  const e = $("scene"), shots = e.firstElementChild, last = shots.lastElementChild; if (last?.dataset.pic === pic) return; e.classList.toggle("past", !!past); e.dataset.fx = fx || "";
  $("title").textContent = past ? "Years ago" : /^(c-(t4|t5|n.))?$/.test(pic) ? "Dark Prism" : HERE(); shots.insertAdjacentHTML("beforeend", pic ? img(pic) : "<b></b>"); const d = shots.lastElementChild; d.dataset.pic = pic; if (past) d.className = "faded";
  if (cam) { const a = look(...cam.slice(0, 3)), z = look(...cam.slice(3)); d.style.transform = calm ? look(.5, .5, 1) : z; if (!calm) d.animate?.([{ transform: a }, { transform: z }], { duration: ms, easing: "cubic-bezier(.33,.1,.3,1)", fill: "both" }); }
  if (hit) { noise("light-rise"); if (!calm) { e.classList.remove("hit"); void e.offsetWidth; e.classList.add("hit"); } }
  setTimeout(() => { while (shots.children.length > 1 && shots.lastElementChild === d) shots.firstElementChild.remove(); }, 1200);
}
/** Shows a slideshow over the board. The game underneath waits as it is. */
async function slides(beats) {
  for (const b of beats) { if (b.pic) new Image().src = `img/${b.pic}.webp`; if (b.who && !b.alone) new Image().src = `img/${b.face || CAST[b.who][1]}.webp`; if (b.tune) reel(b.tune); }
  const e = $("scene"), was = [end, busy]; end = "scene"; busy = true; e.className = ""; e.innerHTML = `<div class="shots"></div><div class="motes">${Array.from({ length: 16 }, (_, i) => `<i style="left:${(i * 61.8) % 100}%;animation-delay:${-(i * 1.7) % 11}s;animation-duration:${8 + i * 5 % 7}s;scale:${.5 + i * 3 % 5 / 4}"></i>`).join("")}</div>`; e.hidden = false; await tell(beats);
  e.hidden = true; e.innerHTML = ""; $("title").textContent = HERE(); [end, busy] = was;
}
/** To the foot of the stairs, up, and out of sight. */
function upstairs(p) { const d = men[p], here = G; d.style.transitionDuration = ".9s"; place(p, 1, 9); setTimeout(() => { if (G !== here || end !== "scene") return; place(p, 0, 9); d.style.opacity = 0; }, 900); }
/** Shows the lines. A tap goes on, Skip ends it. The panel is as high as its longest line needs, so it stays the same size and shows every word. */
function tell(beats) {
  return new Promise(done => {
    let at = -1, since = 0, clock = 0; const talk = $("talk"), all = $("all");
    const panel = i => { const b = beats[i], [name, face] = CAST[b.who] || []; talk.innerHTML = `${name ? `${b.alone ? "" : `<img src="img/${b.face || face}.webp" alt="">`}<div${b.alone ? ' class="alone"' : ""}><b>${name}</b><p></p></div>` : `<div class="tells${b.end ? " fin" : ""}"><p></p></div>`}<button aria-label="${i === beats.length - 1 ? "Start" : "Next"}"><svg viewBox="0 0 24 24"><path d="M8 5l8 7-8 7"/></svg></button>`; talk.querySelector("p").textContent = b.say || ""; };
    const size = () => { if (talk.hidden) return; talk.style.height = ""; let h = 0; beats.forEach((b, i) => { panel(i); h = Math.max(h, talk.offsetHeight); }); if (h) talk.style.height = Math.min(h, Math.max(146, all.clientHeight - 230)) + "px"; panel(Math.max(at, 0)); };
    const next = () => {
      clearTimeout(clock); if (++at >= beats.length) return over(); since = Date.now(); const b = beats[at], p = CAST[b.who]?.[2]; paint(b); if (b.part || b.hush) music(null, 0, .9); else if (b.tune) music(b.tune, b.later); if (b.auto) clock = setTimeout(next, b.auto);
      men.forEach((d, i) => { d.classList.toggle("speaks", i === p); d.classList.toggle("hears", !!b.to?.some(t => CAST[t][2] === i)); }); panel(at); talk.classList.toggle("quiet", !b.say); talk.scrollTop = 0;
    };
    const tap = e => { e.stopPropagation(); if (e.type !== "click") return; if (e.target.closest("#skip")) skip(); else if (Date.now() - since > 260) next(); }, key = e => { if (e.key === "Escape") skip(); else if (e.key === "ArrowRight") next(); };
    const kinds = ["click", "pointerdown", "pointerup", "pointermove"];
    const skip = () => { const i = beats.findIndex((b, i) => i > at && b.part); if (i < 0) over(); else { at = i - 1; next(); } };
    const over = () => { clearTimeout(clock); for (const k of kinds) all.removeEventListener(k, tap, true); removeEventListener("keydown", key); removeEventListener("resize", size); talk.hidden = $("skip").hidden = true; all.classList.remove("telling"); men.forEach(d => { d.classList.remove("speaks", "hears"); d.style.transitionDuration = ""; }); done(); };
    for (const k of kinds) all.addEventListener(k, tap, true); addEventListener("keydown", key); addEventListener("resize", size); talk.hidden = $("skip").hidden = false; all.classList.add("telling"); size(); document.fonts?.ready.then(size); next();
  });
}
// ---- sheets
const sheet = (h, cls = "") => { $("over").innerHTML = `<div class="sheet ${cls}" role="dialog" aria-modal="true">${h}</div>`; $("over").querySelector("button")?.focus({ preventScroll: true }); };
const close = () => { $("over").innerHTML = ""; }, X = `<button class="round" data-do="close" aria-label="Close"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18"/></svg></button>`;
const HELP = [null, ["You move one piece. Then one of the sorcerer's moves. Get the king and queen back on their thrones, then have the Wizard set the prism on the stand between them.", "Whoever sits on a throne stays there, on your side, and a lamp lights.", "Do it before the sun goes down. The number at the bottom left counts the turns, and the gold gets smaller as the sun sinks.", "On gold the king and queen are yours to move. On purple they fight for the sorcerer. On gray they stay what they were.", "The princess's light wakes the king or the queen for 2 turns, wherever they stand. The number counts them.", "A hit knocks the sorcerer back 2 squares, and he's down for a turn. He can't be beaten in here, and he never goes past the dotted line by himself.", "If the Warrior, the princess or the Wizard is taken, it's over."],
  ["You move one piece. Then one of the sorcerer's moves, and his shadows come closer. Take the Dark Prism from him, drive him to the edge of the roof and strike him there.", "Your hawk takes the prism from up to 3 squares away. Tap it, then the sorcerer, then a square for it to land.", "With the prism the hawk goes 1 square a turn, and so does the sorcerer without it. If the hawk is struck, he has it back.", "Every hit knocks the sorcerer back 2 squares, and he's down for a turn. The dashed squares are the edge.", "The raven holds whoever it's beside to 1 square. Your hawk does the same to them.", "Shadows never step onto the gold or gray around the Warrior, and gold burns them away.", "If the Warrior or the princess is taken, you start again on the roof. The hawk always comes back."]];
const WHO = [null, ["hero", "princess", "wizard", "king", "queen", "uncle", "assassin", "throne", "stand"], ["hero", "princess", "hawk", "uncle", "raven", "shadow", "dark"]];
const guide = () => sheet(`<div class="top"><h2>How to play</h2></div><button class="btn" data-do="practice">Practice the first steps</button><ul>${[...HELP[stage], `A ring in red means somebody could be taken right after that move. ${stage === 1 ? "A gold dot wins you the king or the queen, a violet one gives one away. " : ""}Keep your finger on a square to see what would change.`].map(l => `<li>${l}</li>`).join("")}</ul><div class="who">${WHO[stage].filter(k => k !== "assassin" || C.L.ass).map(k => `<button data-do="card:${k}">${art(k)}${WORDS[k].name.replace("The s", "S").replace("The t", "T").replace("The D", "D").replace("Your h", "H")}</button>`).join("")}</div><button class="btn main" data-do="close">Back to the game</button>`);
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
$("title").textContent = HERE();
const free = f => () => { if (!lesson && !(busy && end !== "lost" && end !== "won")) f(); };
$("menu").onclick = $("level").onclick = free(menu); $("again").onclick = free(again); $("info").onclick = () => card($("info").dataset.card); $("back").onclick = back;
$("danger").onclick = () => { danger = !danger; draw(); if (danger) toast("Red squares: they can take you there next turn"); };
$("wait").onclick = () => { if (busy || end || lesson) return; const m = stay(); if (m) go(m); else toast(C.slowed(G, HERO) ? "The raven holds the Warrior. Move somebody" : "The Warrior has no room to turn. Move somebody"); };
$("power").onclick = () => { if (busy || end) return; const m = C.moves(G).find(m => m.k === 1); if (m) go(m); else toast(G.rest ? `The burst is ready again in ${turnsOf(G.rest)}` : "It would hit nobody from here. The light goes 4 squares and stops at stone"); };
addEventListener("keydown", e => { if (e.key === "Escape" && !FINAL()) close(); });

/** From the first screen: the level, the story, what you have to do, the practice, the board. */
async function start() {
  stage = 1; list = []; lesson = null; told = false; replay(); music(null); for (const b of OPENING) { new Image().src = `img/${b.pic}.webp`; reel(b.tune); } const g0 = G, l = await title(); if (G !== g0) return; level = l; await slides(OPENING); told = true; begin(level, 1, true);
}
async function open(d) {
  let s = d && d.v === 8 ? d : null; if (!s) try { s = JSON.parse(localStorage.getItem("castle-1")); } catch {}
  if (s && s.v === 8 && LEVEL[s.level]) { level = s.level; stage = s.stage === 2 ? 2 : 1; sound = s.sound !== false; if (Array.isArray(s.learned)) learned = s.learned; told = !!s.told; if (told && s.list?.length > 1) try { list = s.list.slice(0, s.list.length - s.list.length % 2); replay(); if (!C.over(G)) { score(); return; } } catch {} if (told && stage === 2) return begin(level, 2, true); }
  start();
}
window.claude?.hot?.ready ? window.claude.hot.ready(open) : open(window.claude?.hot?.data);
}

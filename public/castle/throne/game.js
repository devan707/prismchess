// The Castle on the screen, both stages. The rules and the sorcerer's thinking are in engine.js.
{
const C = castle(), { W, H, N } = C, $ = id => document.getElementById(id), wait = ms => new Promise(r => setTimeout(r, ms)), calm = matchMedia("(prefers-reduced-motion:reduce)").matches;
const HERO = 0, GIRL = 1, WIZ = 2, KING = 3, QUEEN = 4, UNCLE = 5, HAWK = 6, RAVEN = 7;
const NAME = ["the Warrior", "the princess", "the Wizard", "the king", "the queen", "the sorcerer", "your hawk", "the raven", "a shadow", "a shadow", "a shadow", "an Assassin", "", "an Assassin"], foe = () => stage === 1 ? "a dead soldier" : "a shadow", Cap = s => s[0].toUpperCase() + s.slice(1);
/** Each level: its name, the line on the first screen, and the line in the menu. */
const LEVEL = { easy: ["Easy", "The sorcerer slips a lot, and the sun goes down slowly.", "On Easy the sorcerer slips a lot, and the sun goes down slowly."], medium: ["Medium", "He thinks ahead, and there's less time until sunset.", "On Medium the sorcerer thinks ahead, and there's less time until sunset."], hard: ["Hard", "He hardly slips, and there's less time.", "On Hard the sorcerer hardly slips."], impossible: ["Impossible", "He sees further ahead, and it's very hard to win.", "On Impossible the sorcerer sees further ahead than anywhere else."] };
const STAGES = [null, "The throne room", "The roof"];
const ST = HOST.quest === "the-roof" ? 2 : 1;
let level = "easy", stage = ST, G, list = [], sel = -1, targets = new Map(), landing = false, busy = false, end = null, held = null, sound = true, learned = [0, 0, 0], job = 0, told = false, lesson = null, danger = false, looking = null, trail = [], news = "", refused = -1, half = null, heardIt = false;

// ---- keeping a game over a reload
const pack = () => ({ v: 12, level, stage, list, learned, told });
const save = () => { keepGame(pack(), list.length, end === "won" || end === "lost"); HOST.playing = level; };

// ---- his thinking happens beside the page, so nothing freezes
let worker = null; try { worker = new Worker("worker.js"); worker.onerror = () => { worker = null; }; } catch {}
const seen = () => { const g = C.start(), out = {}; for (const m of list) { C.play(g, m); const k = C.key(g); out[k] = (out[k] || 0) + 1; } return out; };
function answer() {
  const { depth, slack } = C.L, how = { depth, slack }, here = () => C.think(G, how, seen()); if (!worker) return Promise.resolve(here());
  return new Promise(done => { const id = ++job, late = setTimeout(() => { worker = null; done(here()); }, 15000); worker.onmessage = e => { if (e.data.id !== id) return; clearTimeout(late); done(e.data.move); }; worker.onerror = () => { clearTimeout(late); worker = null; done(here()); }; worker.postMessage({ id, level, stage, list, how, seen: seen() }); });
}
/** The music, made by castle.py. Every file carries a quarter second extra at both ends, so a loop joins up without a gap. Seconds, how loud, and whether it goes round. */
const TUNES = { throne: [68.571429, 0.76, 1], roof: [62.608696, 0.74, 1], hurry: [34.285714, 1.24, 1], spell: [33.103448, 1.32, 1], clash: [20, 1.16, 1], home: [58.181818, 1.24, 1], go: [38.4, 1.16, 1], memory: [53.333333, 1.24, 1], listens: [32, 1.24, 1], hand: [35.555556, 1.24, 1], fall: [9, 1.47, 0], dawn: [60.952381, 1.24, 1], day: [41.052632, 1.4, 0], storm: [74.166395, 0.5, 1, 26.91] };
const files = {}, tapes = new Map(); let hall = null, wanted = null, playing = null;
let disposed = false;
function stopScore() { if (disposed) return; disposed = true; wanted = null; const old = playing; playing = null; try { old?.src.stop(); } catch {} void hall?.close?.(); }
addEventListener("pagehide", stopScore);
addEventListener("quest-dispose", stopScore);
const reel = n => files[n] ??= fetch(`music/${n}.mp3`).then(r => { if (!r.ok) throw 0; return r.arrayBuffer(); }).catch(() => { delete files[n]; });
/** Only the last few are kept unpacked, they're big. */
const tape = n => { let t = tapes.get(n); tapes.delete(n); t ??= reel(n).then(b => hall.decodeAudioData(b.slice(0))).catch(() => { tapes.delete(n); return null; }); tapes.set(n, t); if (tapes.size > 3) tapes.delete(tapes.keys().next().value); return t; };
/** Plays a tune until the next one. later: start this many seconds in, or, when the same tune is on already, that much further round. */
async function music(n, later = 0, fade = .45) {
  if (disposed) return;
  if (n && wanted?.[0] === n && wanted[1] === later) return; if (n && wanted?.[0] === n && !later) return; wanted = n ? [n, later] : null; if (!hall) return; const old = playing; let from = later;
  if (old) { playing = null; if (n && old.n === n) from = (old.from + hall.currentTime - old.at + later) % TUNES[n][0]; }
  const quiet = () => { if (!old) return; old.gain.gain.setTargetAtTime(0, hall.currentTime, fade); setTimeout(() => { try { old.src.stop(); } catch {} }, fade * 6000); };
  if (!n || !sound) return quiet(); const mine = playing = { n, from, at: 0, gain: hall.createGain(), src: hall.createBufferSource() }, buf = await tape(n); quiet(); if (playing !== mine) return; if (!buf) { playing = null; return; } // the next tap tries again
  const [len, loud, round, again = 0] = TUNES[n]; mine.src.buffer = buf; if (round) { mine.src.loop = true; mine.src.loopStart = .25 + again; mine.src.loopEnd = len + .25; } mine.gain.gain.value = 0; mine.src.connect(mine.gain).connect(hall.destination); mine.at = hall.currentTime; mine.src.start(0, .25 + from); mine.loud = loud; mine.gain.gain.setTargetAtTime(Math.min(1.5, loud * VOL.music), hall.currentTime, old ? .7 : .4);
}
onSound = () => { wake(); if (playing?.loud) playing.gain.gain.setTargetAtTime(Math.min(1.5, playing.loud * VOL.music), hall.currentTime, .2); };
/** Browsers only allow sound after a tap. */
function wake() { if (disposed) return; try { hall ??= new (window.AudioContext || window.webkitAudioContext)(); if (hall.state !== "running" && !document.hidden) hall.resume?.(); if (wanted && !playing) { const [n, l] = wanted; wanted = null; music(n, l); } } catch {} }
const score = () => music(end === "lost" || end === "won" ? null : stage === 1 ? "throne" : G.gale && TUNES.storm ? "storm" : "roof", 0, .7);
document.addEventListener("visibilitychange", () => { if (hall) document.hidden ? hall.suspend?.() : wake(); }); addEventListener("pointerdown", wake, true); addEventListener("pointerup", wake, true); addEventListener("click", wake, true); addEventListener("keydown", wake, true);
const noise = (n, v = .5, rate = 1) => { if (sound) { const a = new Audio(`sound/${n}.mp3`); a.preservesPitch = false; a.playbackRate = rate; a.volume = Math.min(1, v * VOL.effects); if (a.volume) a.play().catch(() => {}); } };

// ---- drawing
const at = s => `left:${C.col(s) * 100 / W}%;top:${C.row(s) * 100 / H}%`;
const GEM = (c, l, t) => `<svg class="prism" viewBox="0 0 100 100"><g transform="${t}"><path d="M0-19 9-9V10L0 19-9 10V-9z" fill="${c}" stroke="#150c26" stroke-width="3"/><path d="M0-19V19M-9-9 0-3 9-9" stroke="${l}" stroke-width="2" fill="none"/></g></svg>`;
const LIGHT = t => GEM("#fff6d8", "#e3a932", t), DARK = t => GEM("#8d3dff", "#e0c4ff", t), CORNER = "translate(84 20) scale(1.35)";
const SHADE = `<svg class="shade" viewBox="0 0 100 100"><path d="M50 8c20 0 29 17 29 36 0 14 7 22 7 44-6-5-10-5-14 2-5-7-10-7-14 1-4-7-11-7-15 0-4-8-10-8-15-1-4-7-9-7-14-2 0-22 7-30 7-44C21 25 30 8 50 8z" fill="#0b0518" stroke="#a562ff" stroke-width="3.5"/><path d="M50 21c12 0 17 9 17 20 0 9-7 15-17 15s-17-6-17-15c0-11 5-20 17-20z" fill="#1d0b38"/><path d="M38 39l9 4-8 3zM62 39l-9 4 8 3z" fill="#e3c6ff"/></svg>`;
const img = (n, c = "") => `<img src="img/${n}.webp" alt="" draggable="false"${c && ` class="${c}"`}>`;
/** The two birds in the air: seen from the side, flying to the right. Style: wings beat in style.css. */
const WING = (c, l) => `<path d="M36 53C30 38 20 20 2 6 18 6 26 9 32 12 31 8 30 5 30 2 42 12 58 30 62 50 56 60 44 62 36 53z" fill="${c}"/><path d="M14 13 38 43M29 13 46 42M42 17 53 42" stroke="${l}" stroke-width="2.6" fill="none"/>`, FEET = "M50 71l-2 9M50 80l-6 3M48 80l1 5M48 80l5 3M60 69l1 9M61 78l-5 4M61 78l2 5M61 78l5 2";
const FLY = (far, body, near, w) => `<svg class="wings" viewBox="0 0 100 100"><g stroke="#120d18" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"><g class="far"><g transform="translate(16 4) scale(.84)">${far}</g></g>${body}<g class="near">${near}</g></g></svg>`;
const CROW = `<path d="M26 58 3 56 10 63 3 68 30 69z"/><path d="M22 62C34 49 56 46 76 47 84 51 82 60 74 65 58 73 34 73 22 62z"/><path d="M68 47C70 38 84 37 88 45 89 52 82 58 75 57z"/><path d="M87 44 101 50 87 52z"/>`, RIM = h => `<g stroke="#d7d4e6" stroke-width="7">${h}</g><g fill="#1a1822">${h}</g>`;
const FLIES = {
  6: FLY(WING("#8b8f9f", "#120d18"), `<path d="M28 58 4 60 10 66 3 71 12 73 9 79 32 70z" fill="#e9e8ee"/><path d="M24 62C34 48 58 44 78 46 86 50 84 60 76 65 60 74 36 74 24 62z" fill="#fff"/><path d="M50 63l3 3 3-3M59 60l3 3 3-3M42 65l3 3 3-3" fill="none" stroke-width="2.6"/><path d="M70 46C72 36 88 34 92 44 93 52 86 59 77 57z" fill="#fff"/><path d="M91 43C98 43 101 48 98 54 96 51 93 51 90 51z" fill="#f0b429"/><circle cx="86" cy="46" r="2.6" fill="#120d18" stroke="none"/><path d="M79 39 89 42" stroke-width="2.8"/><path d="${FEET}" fill="none" stroke-width="6"/><path d="${FEET}" fill="none" stroke="#f0b429" stroke-width="2.6"/>`, WING("#b7bac7", "#120d18"), 3.6),
  7: FLY(WING("#0b0a12", "#6d6a80"), RIM(CROW) + `<circle cx="81" cy="46" r="2.4" fill="#fff" stroke="none"/>`, `<g stroke="#d7d4e6" stroke-width="7">${WING("#1a1822", "none")}</g>` + WING("#1a1822", "#8f8ba6"), 3.2) };
const BONES = `<svg class="bones" viewBox="0 0 100 100"><ellipse cx="50" cy="80" rx="36" ry="9" fill="#000" opacity=".4"/><g stroke="#160e28" stroke-width="4" stroke-linejoin="round" fill="#ded8ec"><path d="M20 74l50-18 6 8-50 18zM30 54l48 20-4 8-48-20z"/><path d="M34 48q0-20 18-20t18 20l-5 14H39z"/></g><circle cx="45" cy="47" r="4.500" fill="#160e28"/><circle cx="59" cy="47" r="4.500" fill="#160e28"/></svg>`, DEAD = SHADE + img("ske", "ske") + BONES;
const STORM = `<svg viewBox="0 0 100 100"><path d="M24 58C8 58 6 38 22 36 22 18 46 12 54 26 70 16 88 28 82 42 98 46 92 62 78 60z" fill="#4a4570" stroke="#120d18" stroke-width="4" stroke-linejoin="round"/><path d="M56 44 34 72h15l-8 24 27-33H52z" fill="#d58bff" stroke="#120d18" stroke-width="4" stroke-linejoin="round"/></svg>`;
const ART = [`<svg class="blade" viewBox="0 0 100 100"><path d="M14 11 23 66"/></svg>` + img("war-light") + `<svg class="arc" viewBox="0 0 100 100"><path d="M8 30A52 52 0 0 1 92 30" fill="none" stroke="#ffcf4d" stroke-width="9" stroke-linecap="round"/></svg>`, img("princess"), img("wiz") + LIGHT(CORNER), img("king", "lit") + img("king-dark", "dim"), img("queen", "lit") + img("queen-dark", "dim"), img("brother-dark") + DARK(CORNER), img("hawk") + FLIES[6] + DARK("translate(76 70) scale(1.4)"), img("raven") + FLIES[7], DEAD, DEAD, DEAD, img("assassin"), "", img("assassin")];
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
  if (stage === 2 && G.has) return C.leans(G) ? "He's reaching for the prism. Strike him now!" : G.air ? `Your hawk can hover for ${turnsOf(G.air)}. Let him come to the edge` : G.worn ? "Your hawk has to rest. Keep it away from him" : C.rim(G.pos[HAWK]) ? "Wait until he's close, then fly the hawk past the edge" : "Lead him to the edge with your hawk";
  if (stage === 2) return !G.has ? list.length ? "Send your hawk for the Dark Prism" : "Get the Dark Prism from the sorcerer" : rimmed(G) ? G.imm ? "He's down at the edge. Strike once he's up" : "He's at the edge. One strike ends it!" : "Now drive the sorcerer to the edge of the roof";
  const n = C.count(G); if (n === 2) return C.beside(G.pos[WIZ]) ? "Both lamps are lit. Tap the Wizard, then the stand" : "Both lamps are lit. Take the Wizard to the stand";
  return n ? `The ${G.sat & 8 ? "king" : "queen"} is home. Now get the ${G.sat & 8 ? "queen" : "king"} to the other throne` : list.length ? "Get the king and queen back on their thrones" : "Get the king and queen back on their thrones before sunset";
}
// ---- the card under the board: who or what you tapped, and all of it in full. short may read from the game as it stands
const THE = { [HERO]: "hero", [GIRL]: "princess", [WIZ]: "wizard", [KING]: "king", [QUEEN]: "queen", [UNCLE]: "uncle", [HAWK]: "hawk", [RAVEN]: "raven" }, kindOf = p => THE[p] || (p > 10 ? "assassin" : stage === 1 ? "soldier" : "shadow");
const whose = (p, he, him) => { if (G.sat & 1 << p) return `${Cap(he)} stays on the throne, and the dark can't have ${him}.`; const n = p === KING ? G.lit3 : G.lit4; return n ? `Awake for ${turnsOf(n)}, wherever ${he} stands.` : C.owner(G, p) > 0 ? "" : `The dark has ${him}. Get gold under ${him}.`; };
const WORDS = {
  hero: { name: "Warrior", pic: () => ART[HERO], short: () => "2 steps, and his sword reaches 1 further. Shielded in front.", lines: ["He takes up to 2 steps each turn, in any direction. Tap a square beside him for the first, then tap the second. Tap him again to stay.", "His sword of light reaches 1 square further, straight ahead.", "The gold arc is his shield. It points the way he last stepped, and nothing can take him from the front or from either front corner.", "To turn around on the spot, he steps out and back. Wait does that too."] },
  princess: { name: "Princess", pic: () => ART[GIRL], short: () => "Steps 1 or jumps 2. Shoots light in any straight line.", lines: ["She goes 1 square in any direction, or jumps 2 squares forward, back or sideways.", "Her bow shoots light in any straight or diagonal line, as far as it goes. She stays where she is.", "It never hurts the king or the queen. It wakes them for 2 turns, wherever they stand.", "It takes an Assassin or a shadow out, drives the raven off and knocks the sorcerer back."] },
  wizard: { name: "Wizard", pic: () => ART[WIZ], short: () => "Any distance diagonally, straight in jumps of 2, or 1 step.", lines: ["He goes any distance diagonally.", "He also goes any distance in a straight line, but he lands only on every second square.", "Or he takes 1 step onto a square of the other color.", "He carries the Prism of Light, so the gold goes where he goes. It gets smaller as the sun goes down.", "Once the king and the queen both sit on their thrones, he sets the prism on the stand. That wins the room.", "Burst of light: instead of moving, he puts everyone against you within 4 squares on one knee for 2 turns, except the sorcerer. Then it needs 10 turns."] },
  king: { name: "King", pic: () => img(C.owner(G, KING) > 0 ? "king" : "king-dark"), short: () => whose(KING, "he", "him") || "Up to 2 steps a turn. Yours as long as he isn't on purple.", lines: ["Walk him onto a throne, and he stays there on your side.", "On gold he's yours to move. On purple he fights for the sorcerer. On gray he stays what he was.", "He takes up to 2 steps each turn, 1 square at a time in any direction, and can strike on either step.", "If he starts in front of the Warrior's shield, he can't get around it in the same turn.", "Nobody can take him. A strike only puts him on one knee for 2 turns."] },
  queen: { name: "Queen", pic: () => img(C.owner(G, QUEEN) > 0 ? "queen" : "queen-dark"), short: () => whose(QUEEN, "she", "her") || "Any distance, any way. Yours as long as she isn't on purple.", lines: ["Walk her onto a throne, and she stays there on your side.", "On gold she's yours to move. On purple she fights for the sorcerer. On gray she stays what she was.", "She goes any distance in any direction.", "Nobody can take her. A strike only puts her on one knee for 2 turns."] },
  uncle: { name: "Sorcerer", pic: () => ART[UNCLE], short: () => G.imm ? "He's down. He can't be hit until he gets up." : stage === 1 ? "Moves like your Wizard. A hit knocks him back 2 squares." : G.has ? "Furious. He follows your hawk, 1 square a turn." : "He has the Dark Prism. Only your hawk can take it from him.", lines: () => ["He moves like your Wizard, any distance diagonally, or straight in jumps of 2.", "A hit knocks him back 2 squares, and he's down for a turn. He can't be hit until he gets up.", ...stage === 1 ? ["He carries the Dark Prism, so the purple goes where he goes.", "He never goes past the dotted line by himself.", "You can't beat him in here."] : ["While he holds the Dark Prism, no strike can finish him, and new shadows rise beside him.", "Once your hawk has it, he follows the hawk 1 square a turn, in any direction. Beside it, he takes the prism back.", "Then you can only strike him while he leans out over the edge for the prism. That ends it."]] },
  hawk: { name: "Your hawk", pic: () => ART[HAWK], short: () => G.has ? "It has the Dark Prism, so it goes 1 square a turn." : C.gap(G.pos[HAWK], G.pos[UNCLE]) <= 3 ? "Tap the sorcerer, and it takes the Dark Prism from him." : "Flies up to 3 squares, over anything.", lines: ["It flies up to 3 squares, over anything in between.", "Within 3 squares of the sorcerer, it can take the Dark Prism out of his hands. You pick where it lands.", "The prism is heavy, so then it goes only 1 square a turn.", "From the edge it can fly out past the roof and hover there for a few turns. Only the raven can reach it. Then it lands and has to rest.", "If the raven or the sorcerer catches it, he has the prism back. The hawk is back beside the princess and needs a few turns.", "It can strike the raven too, and whoever it's beside goes only 1 square a turn."] },
  raven: { name: "Raven", pic: () => ART[RAVEN], short: () => G.stun[RAVEN] ? `Driven off. It's back in ${turnsOf(G.stun[RAVEN])}.` : "Flies up to 3 squares. Holds whoever it's beside to 1 square.", lines: ["It flies up to 3 squares, over anything in between.", "Whoever it's beside goes only 1 square a turn, and the princess can't shoot.", "It goes after your hawk to get the prism back.", "Strike it or shoot it, and it stays away for a few turns, longer each time."] },
  soldier: { name: "Dead soldier", pic: () => img("ske"), short: () => "Steps 1 square. Lifts its sword first, then strikes.", lines: () => ["It goes 1 square after the nearest of you, and never into the Wizard's light.", "Beside one of you it lifts its sword. If you're still outside the light beside it a turn later, it strikes.", `Struck down, it gets up again after ${C.L.bones || 10} turns, unless somebody stands on it.`] },
  shadow: { name: "Shadow", pic: () => SHADE, short: () => "Goes after the nearest of you. Never steps onto gold or gray.", lines: ["It goes 1 square after the nearest of you, and takes whoever it reaches.", "It never steps onto gold or gray, and gold burns it away.", "As long as the sorcerer has the Dark Prism, new ones rise beside him."] },
  assassin: { name: "Assassin", pic: () => ART[11], short: () => "Creeps 1 square a turn, but strikes from 3 steps away.", lines: ["It creeps 1 square each turn, in any direction.", "To strike, it takes 3 quick steps. They can't go in one straight line or turn back sharply.", "It can't pass a square next to one of your three, except the one it's striking. So they protect one another by staying close.", "It can't take anyone right next to it, so close in on it."] },
  stand: { name: "The stand", pic: () => STANDS, short: () => G.home ? "The Prism of Light is back where it belongs." : C.count(G) === 2 ? "Both lamps are lit. The Wizard can set the prism here now." : "The Prism of Light goes here, once both lamps are lit.", lines: ["Get the king and the queen onto the 2 thrones. A lamp lights for each of them.", "Then take the Wizard to any square beside the stand, and he sets the prism on it. That wins the room.", "The prism makes the light that's there stronger, so it needs the sun. Once the sun is down, it's too late."] },
  throne: { name: "The thrones", pic: () => SEAT, short: () => ["Walk the king and the queen here while they're yours.", `Walk the ${G.sat & 8 ? "queen" : "king"} to the other one.`, "Both are on their thrones."][C.count(G)], lines: ["Walk the king onto one throne and the queen onto the other. It doesn't matter which.", "Whoever sits stays there, on your side. The dark can't have them, and nobody can strike them.", "A lamp lights beside each throne that's taken."] },
  storm: { name: "The storm", pic: () => STORM, short: () => C.leans(G) ? "He's leaning out for the prism. Strike him!" : "Squares with a bolt are struck next turn. Get off them, or stay beside the Warrior.", lines: () => ["He's furious without the prism. He follows your hawk, 1 square a turn. Keep the hawk out of his reach.", "A bolt on a square means lightning strikes there next turn. If it hits the princess, you lose. If it hits your hawk, he has the prism back.", "The Warrior's shield stops it, for him and for whoever is right beside him.", "It stuns the sorcerer and his raven too. Once the storm is here, it doesn't stop.", `Lead him to the edge, then fly the hawk out past it. It can hover there for ${turnsOf(C.L.hover)}.`, "When he leans out for the prism, strike him. The Warrior or the princess can do it."] },
  dark: { name: "The Dark Prism", pic: () => DARK("translate(50 50) scale(2.1)"), short: () => G.has ? "Your hawk has it. Now lead the sorcerer to the edge." : "Only your hawk can take it, from 3 squares away.", lines: ["Get your hawk within 3 squares of the sorcerer, then tap him.", "The raven and the sorcerer try to get it back. One strike on the hawk is enough.", "While the hawk has it, the sorcerer follows it. Lead him to the edge, fly the hawk out past it, and strike him when he leans out."] },
  stone: { name: "Pillar", pic: () => `<svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="34" fill="#8f8bb0" stroke="#37344f" stroke-width="5"/><circle cx="50" cy="48" r="23" fill="#c5c2da" stroke="#5c5880" stroke-width="3"/></svg>`, short: () => "Nobody walks through it. It stops light too.", lines: ["Nobody can stand on it or walk through it.", "It stops the princess's light and the Wizard's burst. Birds fly over it."] },
};
const art = (k, dark) => `<span class="pic${dark ? " dark" : ""}">${WORDS[k].pic()}</span>`, linesOf = k => { const l = WORDS[k].lines; return typeof l === "function" ? l() : l; };
const FIRST = () => stage === 2 ? G.has ? "storm" : "dark" : C.count(G) === 2 ? "stand" : "throne";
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
const shadowed = (z, q, s) => C.L.bones ? !!z.arm[q - 8] && C.gap(z.pos[q], s) === 1 && C.floor(z, s) <= 0 : C.gap(z.pos[q], s) === 1 && C.floor(z, s) < 0 && (z.sun + 1) % C.L.walk === 0;
/** Birds fly: whenever one of them changes squares, it opens its wings, crosses the board and sits down again. wings: set by whoever plays a move, so taking back and starting over stay quiet. While you pick where the hawk lands, it hangs over him with the prism. */
let wings = false, held5 = false;
function air(p, s, aloft) {
  const d = men[p], was = d.square ?? -1; d.square = s; if (was === s || s < 0 || was < 0 || !wings) { if (p === HAWK && d.hangs !== aloft) d.hangs = d.flies = aloft; return; }
  const x = C.col(s) - C.col(was), n = C.gap(s, was), ms = calm ? 340 : 430 + 75 * n; if (x) d.style.setProperty("--way", x < 0 ? -1 : 1); d.flies = true; d.hangs = aloft; d.style.transitionDuration = ms + "ms"; d.style.zIndex = 6; noise(p === HAWK ? "hawk-fly" : "raven-fly");
  clearTimeout(d.lands); d.lands = setTimeout(() => { d.style.transitionDuration = ""; if (d.hangs) return; d.flies = false; d.style.zIndex = ""; d.classList.remove("flies"); }, ms);
}
/** The hawk is struck: the prism goes back to him on its own. */
function gem() { if (!wings || calm) return; const a = men[HAWK].from ?? -1, b = G.pos[UNCLE]; if (a < 0 || b < 0) return; const e = document.createElement("div"); e.className = "man gem"; e.innerHTML = DARK("translate(50 50) scale(1.6)"); e.style.cssText = at(a); $("men").append(e); e.animate([{ left: C.col(a) * 100 / W + "%", top: C.row(a) * 100 / H + "%" }, { left: C.col(b) * 100 / W + "%", top: C.row(b) * 100 / H + "%" }], { duration: 520, easing: "ease-in-out", fill: "forwards" }); setTimeout(() => e.remove(), 560); }
/** The two stops this page plays. */
function HERE() { return stage === 2 ? "The Roof" : "The Throne Room"; }
function draw() { $("title").textContent = HERE(); $("level").textContent = LEVEL[level][0];
  floor(G); const risk = !busy && !end && !lesson ? C.danger(G) : new Set(), wild = stage === 2 && !!G.gale; if (!busy && !end && !lesson && wild && birdStruck(G)) risk.add(HAWK); $("board").classList.toggle("storm", wild && (!end || end === "lost"));
  men.forEach((d, p) => {
    const i = p - 8, low = stage === 1 && i >= 0 && i < 3 && G.low[i] > 0, s = low ? G.bed[i] : p === HAWK && landing ? G.pos[UNCLE] : G.pos[p]; if (p === HAWK || p === RAVEN) air(p, s, p === HAWK && s >= 0 && (landing || !C.isOpen(s))); const o = low ? -1 : s < 0 ? 0 : C.owner(G, p); if (s >= 0) d.style.left = C.col(s) * 100 / W + "%", d.style.top = C.row(s) * 100 / H + "%"; d.style.opacity = s < 0 ? 0 : 1;
    const wake = G.sat & 1 << p ? 0 : p === KING ? G.lit3 : p === QUEEN ? G.lit4 : 0, away = p === RAVEN && G.stun[p];
    d.className = `man ${yours(p) ? "yours" : o > 0 ? "held" : "his dark"}${away ? " gone count" : p === UNCLE && G.imm ? " flat" : G.stun[p] || p === UNCLE && G.down ? " knee" : wake ? " count" : ""}${sel === p ? " sel" : ""}${risk.has(p) ? " risk" : ""}${low ? " fell" : stage === 1 && i >= 0 && i < 3 && G.arm[i] ? " armed" : ""}${d.flies ? " flies" : ""}${d.hangs ? landing ? " hangs" : " out" : ""}`; if (low) d.style.opacity = G.at[s] >= 0 ? 0 : 1;
    d.querySelector("b").textContent = low ? G.low[i] : p === HAWK && G.air ? G.air : G.stun[p] || wake || ""; if (p === UNCLE) d.querySelector("b").style.display = "none";
  });
  if (half) { const k = men[HERO].style; k.left = C.col(half.mid) * 100 / W + "%"; k.top = C.row(half.mid) * 100 / H + "%"; men[HERO].classList.remove("risk"); if (half.hit) men[half.stay.hit].style.opacity = 0; if (half.stay) floor(after(half.stay).z); } men[HERO].querySelector(".arc").style.rotate = (half ? half.d : G.face) * 45 + "deg"; men[WIZ].querySelector(".prism").style.opacity = stage === 1 && G.home ? 0 : 1; const has = G.has || landing; if (held5 && !has) gem(); held5 = has; men[UNCLE].querySelector(".prism").style.opacity = has ? 0 : 1; men[HAWK].querySelector(".prism").style.opacity = has ? 1 : 0; if (stage === 1) { const sits = s => G.at[s] >= 0 && !!(G.sat & 1 << G.at[s]); LAMP1.classList.toggle("on", sits(C.SEATS[0])); LAMP2.classList.toggle("on", sits(C.SEATS[1])); $("hall").classList.toggle("ready", C.count(G) === 2 && !G.home); $("hall").classList.toggle("set", !!G.home); $("hall").style.setProperty("--sun", Math.min(1, G.sun / C.L.sun)); }
  const show = stage === 2 && !end && (G.has || sel === UNCLE) && !lesson; $("edge").style.opacity = show ? 1 : 0; for (const [s, e] of edges) e.className = G.has && s === G.pos[UNCLE] && C.leans(G) ? "now" : ""; $("board").style.setProperty("--warm", stage === 1 ? Math.max(0, C.left(G) / C.L.sun) * .8 : 0);
  { const n = stage === 1 ? Math.max(0, C.left(G)) : Math.floor(list.length / 2) + 1; $("turns").textContent = n; $("turns").nextElementSibling.textContent = stage === 1 ? "to sunset" : "turn"; $("turns").parentElement.classList.toggle("soon", stage === 1 && n <= 8 && !lesson); } $("danger").setAttribute("aria-pressed", danger); $("wait").setAttribute("aria-disabled", busy || !!end || !stay()); $("back").disabled = busy || !list.length && !half || !!end && end !== "lost"; $("level").textContent = LEVEL[level][0];
  marks(); if (lesson) return drawLesson(); drawInfo(); if (!busy && !end && !landing) say(half ? SECOND : news || [idle(), threat()].filter(Boolean).join(". "));
}
const SECOND = "Second step, or tap the Warrior to stay. His shield faces the way he steps";
const say = t => { $("say").textContent = t; $("say").classList.toggle("long", t.length > 78); };
let toasting; function toast(t) { let e = $("toast"); if (!e) { e = document.createElement("div"); e.id = "toast"; e.setAttribute("role", "status"); document.body.append(e); } e.textContent = t; e.classList.add("on"); clearTimeout(toasting); toasting = setTimeout(() => e.classList.remove("on"), Math.max(2200, t.length * 55)); }

// ---- choosing
const birdStruck = z => { if (G.has || z.has) { const h = z.pos[HAWK]; if (z.gale && z.bolt.includes(h) && !C.covered(z, h) || z.has && (z.bolt.includes(h) && !C.covered(z, h) || C.isOpen(h) && !z.stun[UNCLE] && C.gap(h, z.pos[UNCLE]) === 1)) return true; } const y = C.copy(z); y.turn = 1; return C.moves(y, true).some(m => m.hit === HAWK); };
/** What a move does to who holds the king and queen, and whether it leaves a hero open. */
function after(m) {
  const z = C.play(C.copy(G), m), two = stage === 1 ? [KING, QUEEN] : [], over = C.over(z);
  return { z, risk: over ? new Set() : C.danger(z), bird: m.p === HAWK && (m.k === 6 || G.has) && !over && birdStruck(z), gain: two.filter(p => C.owner(z, p) > 0 && C.owner(G, p) <= 0), lose: two.filter(p => C.owner(z, p) <= 0 && C.owner(G, p) > 0) };
}
const mark = (s, cls, inner = "", i = "") => `<i data-s="${s}" class="${i}" style="${at(s)}">${cls ? `<u class="${cls}"></u>` : ""}${inner}</i>`;
/** The king or the queen would sit down on a throne. */
const homes = m => stage === 1 && (m.p === KING || m.p === QUEEN) && m.hit < 0 && C.SEATS.includes(m.to);
const ZAP = `<svg viewBox="0 0 100 100"><path d="M58 8 24 56h22L38 92 76 42H53z"/></svg>`;
/** The marks on the board: where he came from, where you can be taken, where you can go. */
function marks() {
  let z = ""; if (stage === 2 && G.gale && !lesson && (!end || end === "lost")) for (const s of G.bolt) if (s >= 0) z += mark(s, "", ZAP, `bolt${C.covered(G, s) ? " held" : ""}${G.at[s] >= 0 ? " on" : ""}`); $("lit").innerHTML = z; let h = ""; const mine = sel >= 0 && C.owner(G, sel) > 0; if (!lesson && !busy && !end) for (const s of trail) h += mark(s, "", "", "was");
  if (!lesson && !busy && !end) { const R = sel >= 0 && !mine ? risky(sel) : danger ? risky() : []; for (const s of R) h += mark(s, "", "", "risk"); }
  for (const [t, { m, a, bad, set, far }] of targets) h += mark(t, (!mine ? "p" : set || homes(m) || m.k === 5 || m.k === 6 && !landing ? "g" : m.hit >= 0 ? m.k === 2 ? "s" : "c" : `m${far ? " far" : ""}${a?.gain.length ? " win" : a?.lose.length ? " give" : ""}`) + (bad ? " doom" : ""), "", mine && (set || homes(m) || m.k === 5 || m.k === 6 && !landing || m.hit === UNCLE && a?.z.down) ? "goal" : "");
  $("marks").innerHTML = h;
}
function choose(p) {
  sel = p; half = null; heardIt = false; if (landing) wings = true; landing = false; looking = null; targets = new Map(); $("board").classList.toggle("told", p === UNCLE); if (p < 0) return draw();
  const mine = C.owner(G, p) > 0 && !G.stun[p]; let g = G; if (!mine) { g = C.copy(G); g.turn = 1; g.stun[p] = 0; }
  if (mine || !G.stun[p]) for (const m of C.moves(g)) {
    if (m.p !== p || m.k === 1) continue; const t = m.k === 5 ? C.STAND : m.k === 6 ? G.pos[UNCLE] : m.hit >= 0 ? G.pos[m.hit] : m.to; if (t === G.pos[p]) continue;
    // Several ways to the same square: the one that leaves the fewest open, then the one that turns the shield to the sorcerer.
    if (!mine) { if (m.hit < 0) targets.set(t, { m, v: 0 }); continue; }
    const a = after(m), b = G.pos[UNCLE], bad = a.risk.size > 0 || a.bird, v = -100 * a.risk.size - (a.bird ? 50 : 0) - (p === HERO ? Math.abs(((Math.round(Math.atan2(C.col(b) - C.col(m.to), C.row(m.to) - C.row(b)) / Math.PI * 4) - m.d) % 8 + 12) % 8 - 4) : 0) - C.gap(m.to, G.pos[p]) * .1, old = targets.get(t), lands = old?.lands || [];
    if (stage === 1 && a.z.home && m.k !== 5 && !targets.has(C.STAND)) targets.set(C.STAND, { m, v: 0, a, bad: false, lands: [], set: true });
    if (m.k === 6) lands.push({ m, a, bad: a.risk.size > 0 || a.bird });
    if (!old || v > old.v) targets.set(t, { m, v, a, bad, lands, far: p === HERO }); else old.lands = lands;
  }
  // The Warrior takes his steps one at a time: the squares beside him are only the first. Further away he goes in one tap.
  if (mine && p === HERO) for (const [t, x] of oneByOne(C.moves(G).filter(m => m.p === HERO && !m.k), G.pos[HERO], beside, struckAt)) { const all = [x.stay, ...x.next.values()].filter(Boolean).map(ends); targets.set(t, { ...all[0], bad: all.every(e => e.bad), ...(x.next.size && { near: x }) }); }
  draw(); if (!mine) targets = new Map();
}
const beside = (s, d) => { const r = C.row(s) + [-1, -1, 0, 1, 1, 1, 0, -1][d], c = C.col(s) + [0, 1, 1, 1, 0, -1, -1, -1][d]; return r < 0 || c < 0 || r >= H || c >= W ? -1 : r * W + c; }, struckAt = m => G.pos[m.hit];
/** A move, and how it would end. */
const ends = m => { const a = after(m); return { m, a, bad: a.risk.size > 0 || a.bird, lands: [] }; };
/** He's on the first square. Where now? */
function firstStep(x) { half = x; if (x.hit) { strike(x.stay); heardIt = true; } targets = new Map([...x.next].map(([t, m]) => [t, ends(m)])); draw(); }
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
  if (stage === 2 && G.has && q === UNCLE && sel < 3) return "You can only strike him while he leans out over the edge for the prism"; if (sel === HAWK && G.has && s >= 0 && !C.isOpen(s) && G.worn) return `Your hawk has to rest for ${turnsOf(G.worn)} before it flies out again`; if (q === UNCLE && G.imm) return "He's down. He can't be hit until he gets up"; if (q === UNCLE && sel === HAWK) return G.has ? "" : "The hawk has to be within 3 squares of him";
  return q > 2 && C.owner(G, q) <= 0 && sel !== HAWK && C.gap(G.pos[sel], s) <= 3 ? `${sel === GIRL || sel === QUEEN ? "She" : "He"} can't reach ${q === QUEEN ? "her" : q === RAVEN ? "it" : "him"} from there this turn` : "";
}
const square = e => { const b = $("board").getBoundingClientRect(), c = Math.floor((e.clientX - b.left) / b.width * W), r = Math.floor((e.clientY - b.top) / b.height * H); return c < 0 || r < 0 || c >= W || r >= H ? -1 : r * W + c; };
let down = false;
$("board").addEventListener("pointerdown", e => { if (busy || end) return; down = true; try { $("board").setPointerCapture(e.pointerId); } catch {} const s = square(e); if (!lesson && targets.has(s)) peek(s); });
$("board").addEventListener("pointermove", e => { if (!down || held === null) return; const s = square(e); if (s !== held) peek(s); });
$("board").addEventListener("pointercancel", () => { down = false; held = null; draw(); });
$("board").addEventListener("pointerup", e => {
  if (!down) return; down = false; const s = square(e), was = held; held = null; if (lesson) return learn(s);
  if (half) { const m = s === half.mid ? half.stay : targets.get(s)?.m; if (m) return go(m); draw(); return toast("Make the second step, or tap the Warrior to stay"); }
  if (targets.has(s)) { const e = targets.get(s); if (e.m.k === 6 && !landing) return land(e.lands); return e.near ? firstStep(e.near) : go(e.m); }
  if (was !== null) return choose(sel);
  const why = refused === s ? "" : whyNot(s); refused = why ? s : -1; if (why) return toast(why);
  const p = s < 0 ? -1 : G.at[s]; if (p >= 0) return choose(p === sel ? -1 : p); choose(-1); looking = s < 0 ? null : stage === 1 && (s === C.STAND || s === 5) ? "stand" : stage === 1 && (C.SEATS.includes(s) || C.SEATS.includes(s + W)) ? "throne" : C.row(s) > 0 && !C.isOpen(s) && (stage === 1 ? C.row(s) < H - 1 : C.row(s) > 3 && C.row(s) < 11 && C.col(s) > 1 && C.col(s) < 9) ? "stone" : null; if (looking) draw();
});
/** The hawk has hold of the prism. Where does it come down? */
function grab() { landing = wings = true; noise("hawk-cry"); setTimeout(() => { if (landing) { const d = men[UNCLE]; noise("swing"); d.classList.add("robbed"); setTimeout(() => d.classList.remove("robbed"), 500); } }, calm ? 0 : 430); }
function land(l) { grab(); targets = new Map(l.map(e => [e.m.to, e])); draw(); wings = false; say("Where should it land? On a red ring it could be struck"); }
/** Letting a turn go by: the Warrior steps out and back, and keeps facing the way he does if he can. It's one of his moves, so no new rule. */
const stay = () => { if (G.turn || G.stun[HERO]) return null; const l = C.moves(G).filter(m => m.p === HERO && m.hit < 0 && m.to === G.pos[HERO] && !m.k), off = m => { const x = (m.d - G.face + 8) % 8; return Math.min(x, 8 - x); }; return l.sort((a, b) => off(a) - off(b))[0] || null; };
// ---- playing
const owners = () => stage === 1 ? [KING, QUEEN].map(p => C.owner(G, p)) : [0, 0], shades = () => [8, 9, 10].filter(p => G.pos[p] >= 0).length;
let step = function (m) { if (!list.length) APP({ begun: true }); C.play(G, m); list.push(m); save(); }
/** What changed hands, in words. */
const changed = (was, now) => { const y = [KING, QUEEN].filter((p, i) => was[i] <= 0 && now[i] > 0), h = [KING, QUEEN].filter((p, i) => was[i] >= 0 && now[i] < 0), is = l => l.length > 1 ? "are" : "is", out = []; if (y.length) out.push(`${Cap(and(y.map(p => NAME[p])))} ${is(y)} yours.`); if (h.length) out.push(`${Cap(and(h.map(p => NAME[p])))} ${is(h)} his.`); return out.join(" "); };
function threat() { const d = [...C.danger(G)]; if (stage === 2 && G.gale && !end) { const u = [GIRL, HAWK].filter(p => G.bolt.includes(G.pos[p]) && !C.covered(G, G.pos[p])); if (u.length) return `Lightning is about to strike ${and(u.map(p => NAME[p]))}!`; } if (stage === 2 && G.has && !end && birdStruck(G)) d.push(HAWK); return d.length ? `${Cap(and(d.map(p => NAME[p])))} ${d.length > 1 ? "are" : "is"} in danger!` : ""; }
/** What your own move did, beyond moving. */
function mineSays(m, had) {
  if (homes(m)) return C.count(G) === 2 ? `${Cap(NAME[m.p])} sits down too. Both lamps are lit!` : `${Cap(NAME[m.p])} sits down, and a lamp lights.`;
  if (m.k === 6) return "The hawk has it! He's furious, and a storm breaks over the roof."; if (m.p === HAWK && !C.isOpen(m.to) && G.air === C.L.hover) return "The hawk hovers past the edge. He can't reach it there."; if (m.hit === UNCLE) return stage === 1 ? "That knocks him flat, and his dark goes with him." : had ? "That knocks him flat, closer to the edge." : "That knocks him flat, but only the hawk can get the prism from him.";
  if (m.hit === RAVEN) return `The raven is driven off for ${G.stun[RAVEN]} turns.`; if (m.hit > 10) return "The Assassin is out of the fight."; if (m.hit > 7) return stage === 1 ? "The soldier falls. It gets up again later." : "The shadow is gone."; return "";
}
/** What a blow sounds like: whose weapon it is, and whom it hits. Her light wakes the king and the queen, so there it sounds like light. */
const BY = ["hero", "princess", "wizard", "king", "queen", "man"], ON = q => q === KING ? "king" : q === QUEEN ? "queen" : q === UNCLE ? "" : q === RAVEN ? "raven" : q > 7 && q < 11 ? stage === 1 ? "soldier" : "shadow" : q < 3 || q > 10 ? "man" : "";
function strike(m) { if (m.k === 2 && (m.hit === KING || m.hit === QUEEN)) return noise("light-rise"); blow(noise, m.k === 2 ? "shot" : BY[m.p], ON(m.hit)); }
/** What a move looks and sounds like. m is played on the way. */
function act(m, play) {
  wings = true; men[HAWK].from = G.pos[HAWK]; const had = G.has, was = G.pos[UNCLE]; play(m); if (m.k === 6) setTimeout(() => { noise("thunder-far"); flash(); }, 350); if (homes(m)) noise("light-rise"); if (m.hit === UNCLE) topple(was); if (m.k === 2) beam(m); if (m.hit >= 0 && !heardIt) strike(m); heardIt = false; if (m.k === 1) { noise("light-rise"); flash(); } return had;
}
async function go(m) {
  const g0 = G; busy = true; sel = -1; half = null; landing = false; targets = new Map(); trail = []; news = ""; $("board").classList.remove("told");
  let was = owners(); const had = act(m, step); draw(); const mine = [mineSays(m, had), changed(was, owners())].filter(Boolean).join(" ");
  if (C.over(G) > 0) return stage === 1 ? lit() : fall(m); say(mine || "…"); await wait(m.k === 1 ? 700 : 480); if (G !== g0) return;
  was = owners(); const has = G.has, n = shades(), [a] = await Promise.all([answer(), wait(mine ? 1000 : 250)]); if (G !== g0) return; const from = a ? G.pos[a.p] : -1, mid = a && a.p === KING && a.hit >= 0 ? C.via(G, a) : -1; if (mid >= 0) { const k = men[KING].style; k.left = C.col(mid) * 100 / W + "%"; k.top = C.row(mid) * 100 / H + "%"; await wait(360); if (G !== g0) return; } wings = true; men[HAWK].from = G.pos[HAWK]; if (a && a.p === RAVEN && a.hit >= 0) noise("raven-caw"); if (a && a.hit === HAWK) noise("hawk-cry"); const old = G.gale ? [...G.bolt].filter(s => s >= 0).map(s => [s, C.covered(G, s)]) : [], bird = [G.stun[UNCLE], G.stun[RAVEN]]; step(a); if (old.length) strikes(old); if (G.gale && G.bolt.some(s => s >= 0)) setTimeout(() => noise("crackle"), old.length ? 900 : 300); if (a) trail = [from, G.pos[a.p]].filter(s => s >= 0);
  if (a && a.hit >= 0 && a.p !== RAVEN) strike(a); else if (!a && G.took >= 0 && G.why !== 4) blow(noise, stage === 1 ? "soldier" : "shadow", "man"); busy = false; const o = C.over(G); if (o < 0) end = "lost"; draw();
  if (o < 0 && !C.dead(G)) { say("The sun is down."); busy = true; await wait(1500); if (G !== g0) return; busy = false; draw(); if (end === "lost") lost(-1); return; }
  if (o < 0) { const p = [HERO, GIRL, WIZ].find(p => G.pos[p] < 0 && !(p === WIZ && stage === 2)), by = G.why === 4 ? "lightning" : G.took >= 0 ? foe() : NAME[a.p]; say(`${Cap(by)} ${G.why === 4 ? "struck" : "took"} ${NAME[p]}.`); busy = true; await wait(1200); if (G !== g0) return; busy = false; draw(); if (end === "lost") lost(p, by); return; }
  const his = has && G.why === 2 ? "He caught your hawk and has the prism back." : has && G.why === 3 ? "Lightning struck your hawk. He has the prism back." : has && !G.has ? `${Cap(NAME[a.p])} struck the hawk. The sorcerer has the prism back.` : old.some(([s]) => s === G.pos[UNCLE]) ? "Lightning stuns the sorcerer!" : old.some(([s]) => s === G.pos[RAVEN]) ? "Lightning hit the raven." : old.some(([s, c]) => c && G.at[s] >= 0 && G.at[s] < 7) ? "The Warrior's shield stops the lightning." : has && G.has && !(a && a.hit >= 0) ? "" : !a ? stage === 2 && shades() ? "The sorcerer loses his turn, but the shadows don't." : "The sorcerer loses his turn." : has && !G.has ? `${Cap(NAME[a.p])} struck the hawk. The sorcerer has the prism back.` : a.hit === HAWK ? `${Cap(NAME[a.p])} drove your hawk back to the princess.` : a.hit > 2 ? `${Cap(NAME[a.p])} struck ${NAME[a.hit]} down.` : "";
  news = [stage === 2 && G.has && C.leans(G) ? "He's reaching for the prism. Strike him now!" : "", his, changed(was, owners()), shades() > n ? stage === 1 ? "A dead soldier gets up." : "A new shadow rises." : "", threat()].filter(Boolean).reduce((t, x) => (t + " " + x).length > 88 ? t : (t + " " + x).trim(), ""); draw(); if (m.k === 6 && !(learned[3] === 0 && G.has)) score(); if (m.k === 6 && G.has && !learned[3]) { learned[3] = 1; save(); await slides(STORMS); if (G !== g0) return; draw(); sheet(`<span class="pic">${STORM}</span><h2>A storm breaks</h2><ul>${WORDS.storm.lines().map(l => `<li>${l}</li>`).join("")}</ul><button class="btn main" data-do="close">Got it</button>`); score(); }
}
/** The lightning comes down: on whoever stands there, or on the Warrior's shield. */
function strikes(l) {
  noise("thunder"); $("board").classList.add("zap"); setTimeout(() => $("board").classList.remove("zap"), 420); const v = document.createElementNS("http://www.w3.org/2000/svg", "svg"); v.setAttribute("viewBox", "0 0 11 13"); v.setAttribute("class", "beams bolts"); let h = "";
  for (const [s, held] of l) { const h0 = held && C.gap(s, G.pos[HERO]) <= C.L.cover ? G.pos[HERO] : s, x = C.col(h0) + .5, y = C.row(h0) + (held ? .1 : .7); let d = `M${(x + (Math.random() - .5) * 3).toFixed(2)} -.3`, f = ""; const n = 7; for (let i = 1; i < n; i++) { const k = i / n, a = x + (Math.random() - .5) * 1.3 * (1 - k * .5), b = y * k; d += `L${a.toFixed(2)} ${b.toFixed(2)}`; if (i === 3 || i === 5) f += `M${a.toFixed(2)} ${b.toFixed(2)}l${(Math.random() - .5) * 2} ${.7 + Math.random() * .6}`; } h += `<path class="fork" d="${f}"/><path class="wide" d="${d}L${x} ${y}"/><path d="${d}L${x} ${y}"/><circle class="${held ? "held" : ""}" cx="${x}" cy="${y}" r="${held ? .75 : .42}"/>`; }
  v.innerHTML = h; $("men").append(v); if (l.some(e => e[1])) { men[HERO].classList.add("shields"); setTimeout(() => men[HERO].classList.remove("shields"), 700); } setTimeout(() => v.remove(), 620);
}
/** He's hit: he flies back, tips over the way he was thrown, and lands flat. */
function topple(at) { const d = men[UNCLE], x = C.col(G.pos[UNCLE]) - C.col(at) || (C.col(at) < C.col(hitFrom) ? -1 : 1); d.style.setProperty("--tip", (x < 0 ? -1 : 1) * 86 + "deg"); d.style.setProperty("--slip", (x < 0 ? 1 : -1) * 34 + "%"); d.querySelector("img").animate?.([{ rotate: "0deg", translate: "0 0" }, { rotate: `calc(var(--tip) * .45)`, translate: "0 -34%", offset: .4 }, { rotate: "calc(var(--tip) * 1.06)", translate: "var(--slip) -6%", offset: .78 }, { rotate: "calc(var(--tip) * .93)", translate: "var(--slip) -13%", offset: .88 }, { rotate: "var(--tip)", translate: "var(--slip) -8%" }], { duration: calm ? 0 : 620, easing: "ease-out" }); setTimeout(() => noise("body-fall", .6), 430); }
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
const METAL = { easy: "bronze", medium: "silver", hard: "gold", impossible: "crystal" };
/** The game as numbers, for the server to go over: which of the moves there were each one was, his too. 0 is a turn nobody could use. */
const numbers = () => { const z = C.start(); return list.map(m => { const i = m ? C.moves(z).findIndex(x => x.p === m.p && x.to === m.to && x.hit === m.hit && x.k === m.k && x.d === m.d) : -1; C.play(z, m); return i + 1; }); };
/** Stage one is won: the Wizard sets the prism between them, it catches the last of the sun, and he runs. */
async function lit() {
  const g0 = G, on = async (t, ms) => { say(t); await wait(ms); return G === g0; }; end = "scene"; music(null, 0, .5); $("hall").classList.add("holds"); draw(); if (!await on("The Wizard sets the prism between them", 900)) return;
  $("hall").classList.remove("holds"); noise("light-rise"); if (!await on("It catches the last of the sun", 1500)) return; await flash(); if (G !== g0) return;
  $("board").classList.add("lit"); for (const p of [KING, QUEEN]) men[p].className = "man held"; if (!await on("Light fills the throne room!", 2100)) return;
  men[UNCLE].classList.remove("flat", "knee"); upstairs(UNCLE); if (!await on("The sorcerer runs for the roof with the Dark Prism", 2300)) return; const past = numbers(); busy = false; end = "won"; save(); await slides(BETWEEN); if (G !== g0) return; PRIZE_STATE = "saving"; APP({ won: { level: OUT(level), moves: past } });
  busy = false; end = "won"; sheet(`<span class="pic">${LIGHT("translate(50 50) scale(2.1)")}</span><h2>You won The Throne Room</h2><p>The ${METAL[level]} crown is yours.</p>${beatLine()}${prizeLine()}<button class="btn main" data-app="next:the-roof">On to The Roof</button><button class="btn" data-app="on">See the map</button><button class="btn" data-app="share">Share</button>`, "end");
}
/** Stage two is won: her hand, his pride, and morning. */
async function fall(m) {
  const g0 = G, on = async (t, ms) => { say(t); await wait(ms); return G === g0; }, turns = Math.ceil(list.length / 2); end = "scene"; draw(); { const d = men[UNCLE], u = G.pos[UNCLE], y = Math.sign(C.row(u) - C.row(m.to)), x = Math.sign(C.col(u) - C.col(m.to)); d.classList.remove("flat", "knee"); d.style.transitionDuration = ".5s"; setTimeout(() => { if (G === g0) place(UNCLE, C.row(u) + y * .72, C.col(u) + x * .72); }, 60); } if (!await on("He goes over the edge, but he catches it with one hand!", 2300)) return; calmBirds(); men[HAWK].classList.remove("flies", "out", "hangs"); music(null, 0, .5); const past = numbers(); end = "won"; save(); APP({ won: { level: OUT(level), moves: past } }); PRIZE_STATE = "saving"; await slides([...EDGE, GAP, ...AFTER, ...ENDING]); if (G !== g0) return;
  for (const p of [UNCLE, HAWK, RAVEN, 8, 9, 10]) men[p].style.opacity = 0; $("board").classList.add("dawn"); men[HAWK].style.zIndex = ""; busy = false; end = "won"; say(""); const next = { easy: "medium", medium: "hard", hard: "impossible" }[level];
  sheet(`<span class="pic">${LIGHT("translate(36 50) scale(1.9)")}${DARK("translate(64 50) scale(1.9)")}</span><h2>You finished Dark Prism</h2><p>The roof in ${turnsOf(turns)}, on ${LEVEL[level][0]}. The ${METAL[level]} prisms are yours.</p>${beatLine()}${prizeLine()}<button class="btn main" data-app="share">Share</button><button class="btn" data-app="on">See the map</button>${next ? `<button class="btn" data-do="new:${next}">Play ${LEVEL[next][0]}</button>` : ""}<button class="btn" data-do="new:${level}">Play ${LEVEL[level][0]} again</button><button class="btn" data-do="close">Look at the board</button>`, "end");
}
const again1 = () => stage === 1 ? "Restart the level" : "Start again on the roof";
const lost = (p, by) => { music(null, 0, .5); noise("torch-out"); if (p < 0) return sheet(`<span class="pic">${STANDS}</span><h2>The castle stays dark</h2><p>The sun went down before the prism was on its stand.</p><button class="btn main" data-do="restart">${again1()}</button><button class="btn" data-do="back">Take back the last turn</button>`, "end lost"); sheet(`${art(kindOf(p))}<h2>${stage === 1 ? "The castle stays dark" : "The night is his"}</h2><p>${Cap(by)} ${by === "lightning" ? "struck" : "took"} ${NAME[p]} on turn ${Math.ceil(list.length / 2)}.${by === "lightning" ? " Keep her off the squares with a bolt, or right beside the Warrior." : ""}</p><button class="btn main" data-do="back">Take back the last turn</button><button class="btn" data-do="restart">${stage === 1 ? "Restart the level" : "Start again on the roof"}</button>`, "end lost"); };

function back() { if (half) return choose(HERO); if (busy || !list.length) return; list.length -= list.length % 2 ? 1 : 2; replay(); score(); }
const calmBirds = () => { wings = held5 = false; for (const p of [HAWK, RAVEN]) { const d = men[p]; clearTimeout(d.lands); d.flies = d.hangs = false; d.square = -1; d.style.zIndex = d.style.transitionDuration = ""; } };
function replay() { HOST.playing = level; half = null; calmBirds(); room(); G = C.start(); for (const m of list) C.play(G, m); sel = -1; landing = false; looking = null; trail = []; news = ""; refused = -1; targets = new Map(); end = null; busy = false; for (const d of men) { d.style.transition = d.style.transform = d.style.zIndex = d.style.transitionDuration = ""; } save(); draw(); }
/** A stage from its first turn. card: with what you have to do first, and the practice once. */
async function begin(l, st = 1, card) {
  level = l; stage = st; list = []; lesson = null; $("all").classList.remove("learning"); $("lesson").hidden = true; replay(); score(); const g0 = G; if (!card) return;
  const v = await quest(st); if (G !== g0) return; if (v === "guide") return guide(); if (!learned[st]) await practice(st);
}

// ---- the first screen and the card before each stage, as in the other levels
function front(html, cls) {
  const e = $("front"); e.innerHTML = html; e.className = cls; e.hidden = false; e.scrollTop = 0; if (cls !== "title") { e.classList.add("loads"); picturesOf(e).then(() => e.classList.remove("loads")); } if (cls !== "title") setTimeout(veil, 420, false);
  return new Promise(done => { e.onclick = x => { const b = x.target.closest("[data-go]"); if (!b) return; e.onclick = null; wake(); veil(cls === "title"); e.classList.add("bye"); setTimeout(() => { e.hidden = true; e.innerHTML = ""; done(b.dataset.go); }, calm ? 0 : 260); }; });
}
const title = () => front(`<img class="cast" src="img/${ST === 2 ? "c-s1" : "c-t1"}.webp" alt=""><h2>${ST === 2 ? "The Roof" : "The Throne Room"}</h2><p class="aim">${ST === 2 ? "Take the Dark Prism from the sorcerer." : "Bring back the light before the sun goes down."}</p><div class="picks">${Object.entries(LEVEL).map(([k, [n, t]], i) => `<button data-go="${k}"><span class="pic" style="opacity:${1 - i * .2}">${LIGHT("translate(50 50) scale(2.1)")}</span><span><b>${n}${WONDOTS(k)}</b>${t}</span></button>`).join("")}</div>`, "title");
/** Where you are, what you have to do, and what loses it. */
const QUEST = [null, { pic: "c-o5", at: "50% 60%", lines: ["Get the king and queen back on their thrones, then set the prism between them before the sun goes down.", "In your light they fight for you. In the dark they fight for the sorcerer.", "If they take the Warrior, the princess or the Wizard, it's over."] },
  { pic: "c-q2", at: "50% 45%", lines: ["Your hawk can take the Dark Prism from the sorcerer.", "Then use it to lead him to the edge of the roof, and strike him there.", "If they take the Warrior or the princess, you start again up here."] }];
const quest = st => front(`<img class="face" src="img/${QUEST[st].pic}.webp" alt="" style="object-position:${QUEST[st].at}"><div class="tale"><h3>Your quest</h3>${QUEST[st].lines.map((l, i) => `<p style="--i:${i}">${l}</p>`).join("")}</div>${marksToBeat()}<button class="btn main" data-go="play">Begin</button><button class="btn" data-go="guide">How to play</button>`, "mission");

// ---- the practice: a few real turns on a board of its own, once, and again from How to play. Nothing done in it is kept.
// at: where everybody stands. raven: where it goes when it's hit, so it isn't in his way later. who and to: who is tapped, then which square. land: where the hawk comes down. say: what to do, and why.
const PRACTICE = [null, { at: { 0: [7, 5], 1: [6, 6], 2: [7, 1], 3: [3, 2], 4: [1, 6], 5: [2, 8] }, sun: 4, own: 8, steps: [
  { who: WIZ, to: [4, 4], say: "The king fights for you on gold. Light his throne: tap the Wizard, then the glowing square" },
  { who: KING, to: [1, 3], say: "Now walk the king to his throne. He stays there, on your side" },
  { who: GIRL, to: [1, 6], say: "The queen is in the dark. The princess's light wakes her for 2 turns" },
  { who: QUEEN, to: [1, 7], say: "She's awake. Walk her to her throne while you can" },
  { who: WIZ, to: [1, 5], say: "Both lamps are lit. Now the Wizard sets the prism on the stand" },
  { more: true, say: "That wins the room. Be quick: once the sun is down, it's too late" }] },
{ at: { 0: [8, 4], 1: [7, 6], 5: [5, 4], 6: [6, 6], 7: [7, 4], 8: [5, 8] }, steps: [
  { say: "To win up here, your hawk takes the Dark Prism and uses it to lead the sorcerer to the edge of the roof" },
  { who: GIRL, to: [5, 8], say: "Shadows come after whoever is nearest. They stay off the Warrior's gold. Tap the princess and shoot this one" },
  { who: GIRL, to: [7, 4], raven: [4, 3], say: "The raven holds the Warrior to 1 square a turn. Shoot it too, and it stays away for a few turns" },
  { who: HAWK, to: [5, 4], land: [5, 6], say: "New shadows keep coming as long as he has the Dark Prism. Tap your hawk, then him", then: "The hawk has it, so no more shadows come. Pick a square for the hawk to land" },
  { say: "Now he's furious and follows the hawk. Lead him to the edge, and watch out for lightning" }] }];
const spot = ([r, c]) => r * W + c;
function practice(st) {
  return new Promise(done => {
    calmBirds(); half = null; lesson = { st, at: 0, held: { G, trail, news, level }, done }; const p = PRACTICE[st]; stage = st; C.level("easy", st); G = C.start(); G.pos.fill(-1); G.at.fill(-1); for (const [who, at] of Object.entries(p.at)) { G.pos[who] = spot(at); G.at[spot(at)] = +who; }
    G.sun = p.sun || 0; G.own = p.own || 0; sel = -1; landing = false; looking = null; targets = new Map(); trail = []; busy = false; men.forEach(d => { d.style.transition = "none"; }); $("all").classList.add("learning"); $("lesson").hidden = false; say(""); draw(); setTimeout(() => men.forEach(d => { d.style.transition = ""; }), 60);
  });
}
function finish() {
  const { held: h, done, st } = lesson; calmBirds(); lesson = null; learned[st] = 1; C.level(level, stage); ({ G, trail, news } = h); sel = -1; landing = false; targets = new Map(); busy = false; end = null; $("board").classList.remove("lit"); men.forEach(d => { d.style.transition = "none"; }); $("all").classList.remove("learning"); $("lesson").hidden = true; save(); draw(); setTimeout(() => men.forEach(d => { d.style.transition = ""; }), 60); done();
}
/** The square to tap now. */
const aimAt = () => { const x = PRACTICE[lesson.st].steps[lesson.at]; return !x.who && x.who !== 0 ? -1 : sel !== x.who ? G.pos[x.who] : landing ? spot(x.land) : spot(x.to); };
function drawLesson() {
  const all = PRACTICE[lesson.st].steps, x = all[lesson.at], own = all.slice(0, lesson.at + 1).filter(s => !s.more).length, t = aimAt(), look = x.who === undefined;
  $("marks").innerHTML = busy || t < 0 ? "" : mark(t, sel < 0 ? "" : landing ? "m" : x.to && G.at[t] >= 0 && x.who !== HAWK ? x.who === GIRL ? "s" : "c" : x.who === HAWK || x.who === GIRL || t === C.STAND || C.SEATS.includes(t) && stage === 1 ? "g" : "m", "", "here");
  if (busy) return; $("lesson").innerHTML = `<p role="status">${landing ? x.then : x.say}</p><div><span aria-label="Step ${own} of ${all.filter(s => !s.more).length}">${all.filter(s => !s.more).map((_, i) => `<b${i < own ? ` class="on"` : ""}></b>`).join("")}</span><button data-learn="skip">Skip</button>${look ? `<button class="on" data-learn="next">${own < all.filter(s => !s.more).length || x.more ? x.more ? "Start" : "Next" : "Start"}</button>` : ""}</div>`;
}
$("lesson").onclick = e => { const b = e.target.closest("[data-learn]"); if (!b || !lesson) return; if (busy) lesson.quit = true; else if (b.dataset.learn === "next" && lesson.at < PRACTICE[lesson.st].steps.length - 1) { lesson.at++; draw(); } else finish(); };
async function learn(s) {
  if (busy || s !== aimAt()) return; const mine = lesson, x = PRACTICE[lesson.st].steps[lesson.at]; if (sel !== x.who) { sel = x.who; return draw(); } if (x.land && !landing) { grab(); draw(); wings = false; return; }
  const to = spot(landing ? x.land : x.to), q = G.at[to], m = C.moves(G).find(m => m.p === x.who && (landing ? m.k === 6 && m.to === to : to === C.STAND && stage === 1 ? !!C.play(C.copy(G), m).home : q >= 0 ? m.hit === q : m.to === to && m.hit < 0 && !m.k)); if (!m) return finish();
  busy = true; sel = -1; landing = false; const dark = G.pos[KING] >= 0 && C.owner(G, KING) <= 0;
  if (stage === 1 && to === C.STAND) { C.play(G, m); $("hall").classList.add("holds"); draw(); await wait(700); $("hall").classList.remove("holds"); noise("light-rise"); await wait(500); await flash(); $("board").classList.add("lit"); await wait(1200); }
  else { act(m, m => { hitFrom = m.to; hitAt = m.hit >= 0 ? G.pos[m.hit] : -1; C.play(G, m); if (x.raven) { G.at[G.pos[RAVEN]] = -1; G.pos[RAVEN] = spot(x.raven); G.at[G.pos[RAVEN]] = RAVEN; } }); const turned = dark && C.owner(G, KING) > 0; draw(); if (turned) { men[KING].classList.remove("held"); men[KING].classList.add("his", "dark"); await wait(380); await reaches(KING); } else await wait(900); C.play(G, null); }
  if (lesson !== mine) return; busy = false; if (mine.quit) return finish(); lesson.at++; draw();
}

// ---- the story: one line at a time, a tap for each
const CAST = { hero: ["Warrior", "who-hero", HERO], princess: ["Princess", "who-princess", GIRL], wizard: ["Wizard", "who-wizard", WIZ], queen: ["The queen", "who-queen-dark", QUEEN], uncle: ["The sorcerer", "who-uncle", UNCLE], king: ["The king", "who-king", KING], hawk: ["", "", HAWK], raven: ["", "", RAVEN] };
const portraitUrl = name => HOST.portraits?.[name] || `img/${name}.webp`;
/** Told in paintings, like the campfire. The board is only for playing.
 *  cam: where the camera starts and ends, as x, y and zoom (0 to 1 across the painting). ms: how long it travels. tune: the music from here on. fx: what floats in the air. auto: goes on by itself. */
const OPENING = [
  { pic: "c-t1", tune: "spell", fx: "ash", cam: [.5, .55, 1.02, .5, .56, 1.45], ms: 9000, who: "king", say: "My queen." },
  { pic: "c-o3", tune: "spell", fx: "violet", cam: [.5, .5, 1.02, .5, .24, 1.5], ms: 13000, who: "queen", say: "You should have come home before dark." },
  { pic: "c-o5", tune: "clash", fx: "gold", flash: true, cam: [.5, .42, 1.45, .5, .5, 1.02], ms: 8000, who: "wizard", say: "The light can hold her too." },
];
/** Between the stages: the king and queen are themselves, the king tells what happened to his brother, and why only two go up. */
const BETWEEN = [
  { pic: "c-b1", tune: "home", fx: "gold", cam: [.5, .62, 1.05, .5, .3, 1.4], ms: 14000, who: "queen", face: "who-queen", say: "My brave girl." },
  { pic: "c-e1", tune: "memory", past: true, cam: [.46, .72, 1.55, .5, .3, 1.12], ms: 11000, who: "king", say: "I gave it to him. He was the only one I trusted with it." },
  { pic: "c-e2", tune: "memory", later: 26.6667, past: true, cam: [.62, .7, 1.6, .5, .4, 1.1], ms: 12000, who: "king", say: "He only wanted to understand it." },
  { pic: "c-e3", tune: "listens", past: true, fx: "violet", cam: [.42, .4, 1.02, .56, .52, 1.55], ms: 13000, who: "king", say: "Then it wouldn't let him go." },
  { pic: "c-t2", tune: "go", fx: "gold", cam: [.24, .45, 1.6, .55, .5, 1.03], who: "wizard", alone: true, say: "Go. They can't leave the light, and I can't leave them." },
  { pic: "c-t3", tune: "go", fx: "ash", cam: [.6, .5, 1.05, .42, .38, 1.4], ms: 12000, who: "king", say: "He's still my brother. Save him if you can." },
];
/** The first time your hawk has the prism. */
const STORMS = [{ pic: "c-s1", tune: "clash", fx: "ash", flash: true, cam: [.5, .42, 1.5, .5, .5, 1.02], ms: 7000, auto: 7000 }];
/** At the edge: he hangs by one hand, she holds out hers, and he picks the prism. */
const EDGE = [
  { pic: "c-s2", tune: "hand", fx: "ash", cam: [.62, .62, 1.5, .5, .42, 1.12], ms: 10000, who: "princess", alone: true, say: "Uncle, my father still calls you his brother. Take my hand." },
  { pic: "c-s3", tune: "hand", fx: "violet", cam: [.45, .42, 1.12, .74, .34, 1.5], ms: 7000, who: "uncle", alone: true, say: "It's mine." },
  { pic: "c-s4", tune: "fall", fx: "ash", flash: true, cam: [.48, .4, 1.6, .5, .5, 1], ms: 5200, auto: 5200 },
];
/** After he fell: she sends the prism down. Then the king asks about his brother. */
const AFTER = [
  { pic: "c-s5", tune: "listens", fx: "ash", cam: [.3, .36, 1.5, .36, .4, 1.2], ms: 9000, who: "princess", alone: true, say: "I tried to save him." },
  { pic: "c-s5", who: "hero", alone: true, say: "I know." },
  { pic: "c-s5", who: "princess", alone: true, say: "Take it to the Wizard." },
];
/** The night over the lake, before the morning. */
const GAP = { pic: "", part: true, auto: 2600 };
const ENDING = [
  { pic: "c-t4", tune: "dawn", later: 7.619, fx: "gold", cam: [.5, .7, 1.7, .5, .45, 1.03], ms: 12000, who: "wizard", alone: true, say: "They belong together." },
  { pic: "c-n5", tune: "dawn", fx: "gold", cam: [.4, .34, 1.45, .5, .4, 1.08], ms: 13000, who: "king", alone: true, say: "And my brother?" },
  { pic: "c-n5", who: "princess", alone: true, say: "I held out my hand. He reached for the prism." },
  { pic: "c-n5", who: "king", alone: true, say: "Then it never let him go." },
  { pic: "c-n3", tune: "dawn", fx: "gold", cam: [.22, .25, 1.45, .48, .5, 1.3], ms: 14000, who: "queen", face: "who-queen", say: "Is it still dark?" },
  { pic: "c-n3", who: "king", say: "Look outside. It's morning." },
  { pic: "c-n6", tune: "dawn", fx: "gold", cam: [.6, .32, 1.4, .47, .42, 1.05], ms: 14000, who: "princess", alone: true, say: "The stables. We never got there." },
  { pic: "c-n6", who: "hero", alone: true, say: "No." },
  { pic: "c-n6", who: "princess", alone: true, say: "Come on. I'll show you now." },
  { pic: "c-n4", tune: "day", fx: "gold", flash: true, cam: [.5, .84, 2, .5, .4, 1], ms: 15000, auto: 9000, say: "Together, they make day and night." },
  { pic: "c-n4", tune: "day", end: true, say: "The End" },
  { pic: "c-t5", hush: true, fx: "gold", flash: true, cam: [.5, .45, 1.02, .63, .7, 1.6], ms: 11000, auto: 12000 },
];
const SLIDES = { story: OPENING, between: BETWEEN, edge: EDGE, after: AFTER, ending: ENDING };
/** Where a painting stands when the camera looks at x, y this close. It never shows the painting's edge. */
const look = (x, y, z) => { const m = (z - 1) / 2, c = v => Math.max(-m, Math.min(m, (.5 - v) * z)) * 100; return `translate(${c(x).toFixed(2)}%,${c(y).toFixed(2)}%) scale(${z})`; };
/** A painting comes up out of the dark and the camera travels across it. The same painting stays for the next line. */
function paint({ pic, past, cam, ms = 10000, fx, flash: hit }) {
  const e = $("scene"), shots = e.firstElementChild, last = shots.lastElementChild; if (last?.dataset.pic === pic) return; shots.innerHTML = ""; e.classList.toggle("past", !!past); e.dataset.fx = fx || "";
  $("title").textContent = past ? "Years ago" : /^(c-(t4|t5|n.))?$/.test(pic) || pic === "c-t3" && stage === 2 ? "Dark Prism" : HERE(); shots.insertAdjacentHTML("beforeend", pic ? img(pic) : "<b></b>"); const d = shots.lastElementChild; d.dataset.pic = pic; if (past) d.className = "faded";
  if (cam) { const a = look(...cam.slice(0, 3)), z = look(...cam.slice(3)); d.style.transform = calm ? look(.5, .5, 1) : z; if (!calm) d.animate?.([{ transform: a }, { transform: z }], { duration: ms, easing: "cubic-bezier(.33,.1,.3,1)", fill: "both" }); }
  if (hit) { noise("light-rise"); if (!calm) { e.classList.remove("hit"); void e.offsetWidth; e.classList.add("hit"); } }
}
/** Shows a slideshow over the board. The game underneath waits as it is. It comes and goes through the dark. stay: another screen comes right after, so the board stays dark. */
async function slides(beats, stay) {
  for (const b of beats) { if (b.pic) new Image().src = `img/${b.pic}.webp`; if (b.who && !b.alone) new Image().src = portraitUrl(b.face || CAST[b.who][1]); if (b.tune) reel(b.tune); }
  const e = $("scene"), was = [end, busy]; end = "scene"; busy = true; e.className = ""; e.innerHTML = `<div class="shots"></div><div class="motes">${Array.from({ length: 16 }, (_, i) => `<i style="left:${(i * 61.8) % 100}%;animation-delay:${-(i * 1.7) % 11}s;animation-duration:${8 + i * 5 % 7}s;scale:${.5 + i * 3 % 5 / 4}"></i>`).join("")}</div>`; const soft = ms => calm ? 0 : wait(ms); veil(true); await soft(360); e.hidden = false; await tell(beats, () => setTimeout(veil, 40, false), () => { veil(true); return soft(380); });
  e.hidden = true; e.innerHTML = ""; $("title").textContent = HERE(); [end, busy] = was; if (!stay) setTimeout(veil, 60, false);
}
/** To the foot of the stairs, up, and out of sight. */
function upstairs(p) { const d = men[p], here = G; d.style.transitionDuration = ".9s"; place(p, 1, 9); setTimeout(() => { if (G !== here || end !== "scene") return; place(p, 0, 9); d.style.opacity = 0; }, 900); }
/** Shows the lines. A tap goes on, Skip ends it. The panel is as high as its longest line needs, so it stays the same size and shows every word. */
function tell(beats, begun, leave) {
  return new Promise(done => {
    let at = -1, since = 0, clock = 0, run = 0, rush = null, out = false; const talk = $("talk"), all = $("all");
    const panel = i => { const b = beats[i], [name, face] = CAST[b.who] || []; talk.innerHTML = `${name ? `${b.alone ? "" : `<img src="${portraitUrl(b.face || face)}" alt="">`}<div${b.alone ? ' class="alone"' : ""}><b>${name}</b><p></p></div>` : `<div class="tells${b.end ? " fin" : ""}"><p></p></div>`}<button aria-label="${i === beats.length - 1 ? "Start" : "Next"}"><svg viewBox="0 0 24 24"><path d="M8 5l8 7-8 7"/></svg></button>`; talk.querySelector("p").textContent = b.say || ""; };
    const size = () => { if (talk.hidden) return; talk.style.height = ""; let h = 0; beats.forEach((b, i) => { panel(i); h = Math.max(h, talk.offsetHeight); }); if (h) talk.style.height = Math.min(h, Math.max(146, all.clientHeight - 230)) + "px"; panel(Math.max(at, 0)); };
    /** Another painting: the words go, the last one goes into the dark, the next comes out of it, and only then somebody speaks. A tap meanwhile goes straight to the words. A flash hides the change by itself. */
    const next = async () => {
      if (out) return; clearTimeout(clock); if (++at >= beats.length) return over(); const b = beats[at], p = CAST[b.who]?.[2], shots = $("scene").firstElementChild, mine = ++run, turns = shots.lastElementChild?.dataset.pic !== b.pic;
      if (b.part || b.hush) music(null, 0, .9); else if (b.tune) music(b.tune, b.later, .8);
      if (turns) {
        let quick = false, wake = () => {}; const rest = ms => quick || calm ? undefined : new Promise(r => { wake = r; setTimeout(r, ms); }); rush = () => { quick = true; wake(); }; since = Date.now(); talk.classList.add("hush");
        const i = new Image(), ready = b.pic ? (i.src = `img/${b.pic}.webp`, Promise.race([i.decode().catch(() => {}), wait(2500)])) : 0;
        if (shots.children.length) { if (!calm) shots.animate([{ opacity: 1 }, { opacity: 0 }], { duration: b.flash ? 160 : 450, easing: "ease-in" }); await rest(b.flash ? 140 : 430); } await ready; if (mine !== run) return; paint(b); if (b.auto) clock = setTimeout(next, b.auto); await rest(750); if (mine !== run) return; rush = null;
      } else if (b.auto) clock = setTimeout(next, b.auto);
      since = Date.now(); talk.classList.remove("hush");
      men.forEach((d, i) => { d.classList.toggle("speaks", i === p); d.classList.toggle("hears", !!b.to?.some(t => CAST[t][2] === i)); }); panel(at); talk.classList.toggle("quiet", !b.say); talk.scrollTop = 0;
    };
    const tap = e => { e.stopPropagation(); if (e.type !== "click") return; if (e.target.closest("#skip")) skip(); else go(); }, key = e => { if (e.key === "Escape") skip(); else if (e.key === "ArrowRight") go(); };
    const go = () => { if (rush) rush(); else if (Date.now() - since > 260) next(); }, kinds = ["click", "pointerdown", "pointerup", "pointermove"];
    const skip = () => { const i = beats.findIndex((b, i) => i > at && b.part); if (i < 0) over(); else { at = i - 1; next(); } };
    const over = async () => { if (out) return; out = true; run++; clearTimeout(clock); await leave(); for (const k of kinds) all.removeEventListener(k, tap, true); removeEventListener("keydown", key); removeEventListener("resize", size); talk.hidden = $("skip").hidden = true; all.classList.remove("telling"); men.forEach(d => { d.classList.remove("speaks", "hears"); d.style.transitionDuration = ""; }); done(); };
    for (const k of kinds) all.addEventListener(k, tap, true); addEventListener("keydown", key); addEventListener("resize", size); talk.classList.add("hush"); talk.hidden = $("skip").hidden = false; all.classList.add("telling"); size(); document.fonts?.ready.then(() => { if (!out) size(); }); begun(); next();
  });
}
// ---- sheets
const sheet = (h, cls = "") => { $("over").innerHTML = `<div class="sheet ${cls}" role="dialog" aria-modal="true">${h}</div>`; $("over").querySelector("button")?.focus({ preventScroll: true }); };
const close = () => { $("over").innerHTML = ""; }, X = `<button class="round" data-do="close" aria-label="Close"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18"/></svg></button>`;
const HELP = [null, ["You move one piece. Then one of the sorcerer's moves. Get the king and queen back on their thrones, then have the Wizard set the prism on the stand between them.", "Whoever sits on a throne stays there, on your side, and a lamp lights.", "Do it before the sun goes down. The number at the bottom left counts the turns, and the gold gets smaller as the sun sinks.", "On gold the king and queen are yours to move. On purple they fight for the sorcerer. On gray they stay what they were.", "The princess's light wakes the king or the queen for 2 turns, wherever they stand. The number counts them.", "A hit knocks the sorcerer back 2 squares, and he's down for a turn. He can't be beaten in here, and he never goes past the dotted line by himself.", "If the Warrior, the princess or the Wizard is taken, it's over."],
  ["You move one piece. Then one of the sorcerer's moves, and his shadows come closer.", "Your hawk takes the Dark Prism from up to 3 squares away. Tap it, then the sorcerer, then a square for it to land.", "Then the shadows are gone, but a storm breaks. Squares with a bolt on them are struck by lightning next turn. The Warrior's shield protects him and whoever is right beside him.", "Without the prism the sorcerer follows your hawk, 1 square a turn. If he catches it, or the raven or the lightning hits it, he has the prism back.", "Lead him to the edge and fly the hawk out past it. When he leans out for the prism, strike him.", "Before that, every hit knocks the sorcerer back 2 squares, and he's down for a turn.", "The raven holds whoever it's beside to 1 square. Your hawk does the same to them.", "Shadows never step onto the gold or gray around the Warrior, and gold burns them away.", "If the Warrior or the princess is taken, you start again on the roof. The hawk always comes back."]];
const WHO = [null, ["hero", "princess", "wizard", "king", "queen", "uncle", "soldier", "assassin", "throne", "stand"], ["hero", "princess", "hawk", "uncle", "raven", "shadow", "dark", "storm"]];
const guide = () => sheet(`<div class="top"><h2>How to play</h2></div><button class="btn" data-do="practice">Practice the first steps</button><ul>${[...HELP[stage], ...(stage === 1 && C.L.men ? ["Dead soldiers walk 1 square after the nearest of you. They never step into the Wizard's light. A raised sword strikes a turn later."] : []), `A ring in red means somebody could be taken right after that move. ${stage === 1 ? "A gold dot wins you the king or the queen, a violet one gives one away. " : ""}Keep your finger on a square to see what would change.`].map(l => `<li>${l}</li>`).join("")}</ul><div class="who">${WHO[stage].filter(k => (k !== "assassin" || C.L.ass) && (k !== "soldier" || C.L.men)).map(k => `<button data-do="card:${k}">${art(k)}${WORDS[k].name.replace("The s", "S").replace("The t", "T").replace("The D", "D").replace("Your h", "H")}</button>`).join("")}</div><button class="btn main" data-do="close">Back to the game</button>`);
const card = (k, from) => sheet(`<div class="top">${art(k)}<h2>${WORDS[k].name}</h2></div><ul>${linesOf(k).map(l => `<li>${l}</li>`).join("")}</ul><button class="btn main" data-do="${from ? "guide" : "close"}">${from ? "Back" : "Got it"}</button>`);
const menu = () => sheet(`<div class="top"><h2>Paused</h2>${X}</div><p>Your game is saved. ${LEVEL[level][2]} You can take back as often as you like.</p><button class="btn main" data-do="close">Keep playing</button><div class="lv">${Object.keys(LEVEL).map(k => `<button class="btn" data-do="level:${k}" aria-pressed="${k === level}">${LEVEL[k][0]}</button>`).join("")}</div>${soundSwitches()}<div class="pair"><button class="btn" data-do="guide">How to play</button><button class="btn" data-do="records">Your records</button><button class="btn" data-do="again">Restart</button><button class="btn" data-app="on">Back to the map</button></div>`);
const ask = (head, text, yes, go, no = "Keep playing") => sheet(`<div class="top"><h2>${head}</h2></div><p>${text}</p><button class="btn main" data-do="${go}">${yes}</button><button class="btn" data-do="close">${no}</button>`);
const again = () => list.length ? ask(stage === 1 ? "Restart the level?" : "Start again on the roof?", "You go back to turn 1.", "Restart", "restart") : toast("You're already at the start");
const FINAL = () => !!$("over").querySelector(".end");
$("over").addEventListener("click", e => {
  if (e.target === $("over")) { if (!FINAL()) close(); return; } const b = e.target.closest("[data-do]"); if (!b) return; const [a, v] = b.dataset.do.split(":");
  if (a === "close") { close(); if (end === "lost" || end === "won") draw(); } if (a === "back") { close(); back(); } if (a === "card") card(v, true); if (a === "guide") guide(); if (a === "menu") menu(); if (a === "records") sheet(recordSheet()); if (a === "again") { close(); again(); } if (a === "restart") { close(); begin(level, stage); } if (a === "new") { close(); begin(v, stage); }
  if (a === "practice") { close(); if (!busy && !lesson) { if (end) begin(level, stage).then(() => practice(stage)); else practice(stage); } }
  if (a === "level" && v !== level) { if (list.length && !end) ask(`Start over on ${LEVEL[v][0]}?`, `${LEVEL[v][0]} starts from turn 1.`, `Start over on ${LEVEL[v][0]}`, `new:${v}`, `Keep playing on ${LEVEL[level][0]}`); else { close(); begin(v, stage); } }
  if (a === "tale") { close(); slides(SLIDES[v]).then(() => { if (end === "lost" || end === "won") begin(level, stage); else { score(); draw(); } }); }
  if (a === "sound") { sound = !sound; b.textContent = `Sound is ${sound ? "on" : "off"}`; save(); const [n, l] = wanted || []; wanted = null; if (sound) { if (n) music(n, l); } else { music(null, 0, .1); wanted = n ? [n, l] : null; } }
});
$("title").textContent = HERE();
const free = f => () => { if (!lesson && !(busy && end !== "lost" && end !== "won")) f(); };
$("menu").onclick = $("level").onclick = free(menu); $("again").onclick = free(again); $("info").onclick = () => card($("info").dataset.card); $("back").onclick = back;
$("danger").onclick = () => { danger = !danger; draw(); if (danger) toast("Red squares: they can take you there next turn"); };
$("wait").onclick = () => { if (busy || end || lesson) return; if (half) return toast("Make the second step, or tap the Warrior to stay"); const m = stay(); if (m) go(m); else toast(C.slowed(G, HERO) ? "The raven holds the Warrior. Move somebody" : "The Warrior has no room to turn. Move somebody"); };
$("power").onclick = () => { if (busy || end) return; const m = C.moves(G).find(m => m.k === 1); if (m) go(m); else toast(G.rest ? `The burst is ready again in ${turnsOf(G.rest)}` : "It would hit nobody from here. The light goes 4 squares and stops at stone"); };
addEventListener("keydown", e => { if (e.key === "Escape" && !FINAL()) close(); });

/** From the first screen: the level, the story, what you have to do, the practice, the board. */
async function start() {
  stage = ST; list = []; lesson = null; told = false; replay(); music(null); if (ST === 1) for (const b of OPENING) { new Image().src = `img/${b.pic}.webp`; reel(b.tune); }
  const g0 = G, l = CARRIED || await title(); if (G !== g0) return; level = l; if (ST === 1) await slides(OPENING, true); told = true; begin(level, ST, true);
}
{ const s = savedGame(); if (Array.isArray(s?.learned)) learned = s.learned; let on = false;
  if (!CARRIED && s?.v === 12 && LEVEL[s.level] && s.told && !s.over && s.list?.length > 1) try { level = s.level; told = true; list = s.list.slice(0, s.list.length - s.list.length % 2); replay(); on = !C.over(G); if (on) score(); } catch {}
  if (!on) start(); }
}

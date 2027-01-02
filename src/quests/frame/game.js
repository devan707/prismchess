// The screen: the board, taps, the enemies' turns, and the cards that explain things.
/** A quest that's part of the story reads differently there, see told in dungeons.js. */
function asTold(q) { return HOST.tale && q.told ? { ...q, story: { ...q.story, ...q.told } } : q; }
const TALE = HOST.tale ? TALES[HOST.quest] : null;
const D = Dungeon, $ = id => document.getElementById(id), QUEST = asTold(DUNGEONS.find(q => q.id === HOST.quest)), WIDE = QUEST.wide ?? 11, CELL = 100 / WIDE;
const PIC = ["", "war", "arc", "wiz", "ske", "nec", "ass", "lich", "uwar", "uarc", "uwiz", "uske", "uass", "dra", "bow", "hound"];
// ESCAPE: everybody has to get out, there is no chest (see goal in dungeons.js). RUN: what one game of this quest is called.
// RISE: whoever falls gets up again, and each hero pulls a chain to open the gate (see goal "gate" in dungeons.js).
const RISE = QUEST.goal === "gate", ESCAPE = QUEST.goal === "everyone" || RISE, RUN = RISE ? "game" : ESCAPE ? "escape" : "raid", FIRST = QUEST.hunt ? "torch" : ESCAPE ? "door" : "chest"; Object.assign(WORDS, QUEST.words, HOST.tale && QUEST.told?.words);
const GUEST = QUEST.onLift, ARMS = QUEST.things?.findIndex(t => t.arms) ?? -1, armed = g => ARMS < 0 || D.has(g, ARMS);
// PATROL: guards on rounds, who all move at once (see guards in dungeons.js). FLOOR(): the quest as this level has it.
const PATROL = !!(QUEST.guards || QUEST.hunt || RISE), FLOOR = () => D.drawn(QUEST, board ?? level);
// HUNT: a pack that comes after you (see hunt in dungeons.js). It's outdoors, so land.js draws the ground.
const HUNT = !!QUEST.hunt, ROWS = () => QUEST.wide ? FLOOR().map.length : 11, VIEW = () => `0 0 ${WIDE} ${ROWS()}`, mended = V => HUNT && D.act(V) > 1, bears = V => QUEST.shield !== false && D.bears(V), SAY = QUEST.story;
let board = null; // the first steps can be on another level's board
/** The thing on square s that nobody has picked up yet, or null. */
const thingAt = (g, s) => ESCAPE ? D.THINGS.find((t, i) => t.s === s && !t.held && !D.has(g, i) && !D.hidden(g, i)) ?? null : null; // what a guard holds isn't on the road
/** Somebody who fell: a skull on two crossed bones. */
function BONES() { const one = a => `<g transform="rotate(${a} 20 27)"><rect x="4" y="24.500" width="32" height="5" rx="2.500"/>${[4.5, 35.5].map(x => `<circle cx="${x}" cy="24.600" r="3.300"/><circle cx="${x}" cy="29.400" r="3.300"/>`).join("")}</g>`; return `<svg viewBox="0 0 40 40"><g fill="#efeadb" stroke="#14171c" stroke-width="1.5">${one(20)}${one(-20)}<path d="M8.500 17a11.500 11.500 0 0 1 23 0c0 4.500-2.200 6.700-4.500 8v5.500H13V25c-2.300-1.300-4.500-3.500-4.500-8z"/></g><g fill="#14171c" stroke="none"><circle cx="15.500" cy="17.800" r="3.100"/><circle cx="24.500" cy="17.800" r="3.100"/><path d="M20 21.300l1.600 3h-3.200z"/></g><path d="M17 27v3.200M20 27v3.200M23 27v3.200" stroke="#14171c" stroke-width="1.2"/></svg>`; }
const THING = {
  bar: `<svg viewBox="0 0 40 40"><g transform="rotate(38 20 20)"><rect x="17" y="3" width="6" height="34" rx="2.6" fill="#b9c4cb" stroke="#14121f" stroke-width="1.6"/><path d="M19 6v28" stroke="#fff" stroke-width="1.4"/></g></svg>`,
  key: `<svg viewBox="0 0 40 40"><g transform="rotate(38 20 20)" fill="#cfd8de" stroke="#14121f" stroke-width="1.5" stroke-linejoin="round"><path fill-rule="evenodd" d="M20 1.6a8 8 0 0 1 2.6 15.6V36h-9.4v-4.4h4.2v-3h-3.4v-4.2h3.4v-7.2A8 8 0 0 1 20 1.6zm0 4.6a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7z"/></g></svg>`,
  sword: `<svg viewBox="0 0 40 40"><g transform="rotate(38 20 20)" stroke="#14121f" stroke-width="1.4"><path d="M16.8 25V6.5L20 2l3.2 4.5V25z" fill="#eef3f6"/><path d="M20 5v19" stroke="#aab6bf"/><rect x="11.5" y="24.5" width="17" height="4" rx="1.6" fill="#eebb55"/><rect x="18" y="28.5" width="4" height="6.5" fill="#7a4a22"/><circle cx="20" cy="36.4" r="2.5" fill="#eebb55"/></g></svg>`,
  shield: `<svg viewBox="0 0 40 40"><path d="M20 3.5c5 2.6 9 3.3 14 3.3 1.2 13.6-3.5 24-14 30.2C9.5 30.8 4.8 20.4 6 6.8c5 0 9-.7 14-3.3z" fill="#dfe8ee" stroke="#3a2708" stroke-width="5"/><path d="M20 3.5c5 2.6 9 3.3 14 3.3 1.2 13.6-3.5 24-14 30.2C9.5 30.8 4.8 20.4 6 6.8c5 0 9-.7 14-3.3z" stroke="#eebb55" stroke-width="2.8"/><path d="M20 7v26M9 15.5h22" stroke="#eebb55" stroke-width="2.8"/><circle cx="20" cy="15.5" r="3.2" fill="#eebb55" stroke="#5a3a08"/></svg>`,
  bridge: `<svg viewBox="0 0 40 40"><path d="M0 12h40v18H0z" fill="#14507a"/><path d="M3 16q4-3 8 0M26 27q4-3 8 0M2 26q3-2 6 0" stroke="#a9d4f0" stroke-width="1.2"/><g fill="#b98a55" stroke="#2a1a0c"><path d="M12 1h16v5H12zM12 6h16v5H12zM12 34h16v5H12zM12 29h16v5H12zM14 24h10v5H14z"/></g></svg>`,
  torch: `<svg viewBox="0 0 40 40"><path d="M18 38 17 18h6l-1 20z" fill="#9a6a38" stroke="#0a0f11" stroke-width="1.4"/><rect x="14" y="6" width="12" height="14" rx="3.5" fill="#d8c59a" stroke="#0a0f11" stroke-width="1.5"/><path d="M14.5 11h11M14.5 15.5h11" stroke="#8c7950"/></svg>`,
  brush: `<svg viewBox="0 0 40 40"><ellipse cx="20" cy="34" rx="17" ry="4" fill="#000" opacity=".45"/><path d="M3 34C0 26 3 21 7 20 6 13 12 9 16 11 19 5 27 6 28 11c6-1 9 5 7 10 4 3 4 9 2 13z" fill="#6b4a22" stroke="#1d1206" stroke-width="1.500"/><path d="M6 31C5 26 8 23 11 23c-1-6 4-9 8-7 2-4 8-3 8 1 5 0 6 5 5 8" fill="none" stroke="#a77a3a" stroke-width="2.200" stroke-linecap="round"/><path d="M8 34 13 21M15 34 17 14M21 34 21 19M27 34 24 15M32 34 29 22M11 27 5 22M18 22 12 16M24 24 30 16M29 28 35 23M21 26 26 21" stroke="#d9a95c" stroke-width="1.300" stroke-linecap="round" opacity=".9"/><path d="M12 34 9 26M19 34 14 24M25 34 28 24M31 34 34 27" stroke="#2c1b09" stroke-width="1.300" stroke-linecap="round"/></svg>`,
  grass: `<svg viewBox="0 0 40 40"><path d="M1 33q19 6 38 0" fill="none" stroke="#000" stroke-width="3" opacity=".18"/><g fill="none" stroke-linecap="round"><path d="M7 33Q6 24 2 20M8 33Q9 23 8 16M9 33Q12 25 15 22M20 25Q19 16 15 12M21 25Q22 15 22 8M22 25Q25 17 29 14M30 35Q29 27 25 24M31 35Q32 25 32 19M32 35Q35 28 38 26" stroke="#6d5417" stroke-width="2.600"/><path d="M7 33Q6 24 2 20M8 33Q9 23 8 16M9 33Q12 25 15 22M20 25Q19 16 15 12M21 25Q22 15 22 8M22 25Q25 17 29 14M30 35Q29 27 25 24M31 35Q32 25 32 19M32 35Q35 28 38 26" stroke="#e5c45e" stroke-width="1.400"/></g></svg>`,
  weeds: `<svg viewBox="0 0 40 40"><ellipse cx="20" cy="34" rx="19" ry="5" fill="#000" opacity=".32"/><path d="M1 36C0 28 4 25 8 25 10 19 16 18 20 21 25 16 31 19 32 24 37 24 40 29 39 36 30 39 10 39 1 36z" fill="#3b3a1b" stroke="#17160a" stroke-width="1"/><g fill="none" stroke-linecap="round"><path d="M6 36Q6 25 1 17M7 36Q8 25 7 18M8 36Q8 25 8 17M9 36Q8 25 9 18M10 36Q11 24 15 15M17 37Q16 24 9 15M18 37Q17 21 12 10M19 37Q20 25 19 18M21 37Q22 20 25 9M22 37Q22 22 26 12M23 37Q22 26 26 18M30 36Q30 27 26 22M31 36Q30 27 27 20M32 36Q31 26 29 19M33 36Q33 24 35 16M34 36Q34 25 39 18M12 27Q12 19 9 13M13 27Q13 20 12 15M15 27Q16 18 19 11M16 27Q16 18 21 13M25 26Q25 18 21 13M26 26Q26 19 24 14M28 26Q28 17 30 12M29 26Q30 17 34 12" stroke="#1f1a0a" stroke-width="3"/><path d="M6 36Q6 25 1 17M9 36Q8 25 9 18M18 37Q17 21 12 10M22 37Q22 22 26 12M31 36Q30 27 27 20M34 36Q34 25 39 18M15 27Q16 18 19 11M26 26Q26 19 24 14" stroke="#d2a850" stroke-width="1.500"/><path d="M7 36Q8 25 7 18M10 36Q11 24 15 15M19 37Q20 25 19 18M23 37Q22 26 26 18M32 36Q31 26 29 19M12 27Q12 19 9 13M16 27Q16 18 21 13M28 26Q28 17 30 12" stroke="#93964a" stroke-width="1.500"/><path d="M8 36Q8 25 8 17M17 37Q16 24 9 15M21 37Q22 20 25 9M30 36Q30 27 26 22M33 36Q33 24 35 16M13 27Q13 20 12 15M25 26Q25 18 21 13M29 26Q30 17 34 12" stroke="#a97f36" stroke-width="1.500"/><path d="M0 33C6 22 13 35 19 25S31 30 40 17M5 14C12 20 15 10 23 16S33 22 38 32" stroke="#241508" stroke-width="2.800"/><path d="M0 33C6 22 13 35 19 25S31 30 40 17M5 14C12 20 15 10 23 16S33 22 38 32" stroke="#80562a" stroke-width="1.300"/></g><g fill="#7c8f3e" stroke="#1f1a0a" stroke-width=".800"><path transform="translate(5 26) rotate(-40) scale(1)" d="M0 0C-3-2-3-6 0-8 3-6 3-2 0 0z"/><path transform="translate(12 30) rotate(30) scale(1)" d="M0 0C-3-2-3-6 0-8 3-6 3-2 0 0z"/><path transform="translate(17 27) rotate(-20) scale(1)" d="M0 0C-3-2-3-6 0-8 3-6 3-2 0 0z"/><path transform="translate(24 27) rotate(50) scale(1)" d="M0 0C-3-2-3-6 0-8 3-6 3-2 0 0z"/><path transform="translate(30 26) rotate(-10) scale(1.1)" d="M0 0C-3-2-3-6 0-8 3-6 3-2 0 0z"/><path transform="translate(36 21) rotate(60) scale(1)" d="M0 0C-3-2-3-6 0-8 3-6 3-2 0 0z"/><path transform="translate(9 16) rotate(-60) scale(1)" d="M0 0C-3-2-3-6 0-8 3-6 3-2 0 0z"/><path transform="translate(17 14) rotate(20) scale(1)" d="M0 0C-3-2-3-6 0-8 3-6 3-2 0 0z"/><path transform="translate(26 18) rotate(-30) scale(1)" d="M0 0C-3-2-3-6 0-8 3-6 3-2 0 0z"/><path transform="translate(33 23) rotate(80) scale(1.1)" d="M0 0C-3-2-3-6 0-8 3-6 3-2 0 0z"/><path transform="translate(37 30) rotate(120) scale(1)" d="M0 0C-3-2-3-6 0-8 3-6 3-2 0 0z"/></g></svg>`,
  blaze: `<svg viewBox="0 0 40 40"><ellipse cx="20" cy="33" rx="18" ry="5" fill="#2a0d04" opacity=".7"/><g class="tongues"><path d="M4 34C1 25 7 22 6 14c5 3 6 7 7 10C13 16 17 12 19 4c5 6 8 11 7 19 3-2 4-6 4-10 5 6 8 13 5 21z" fill="#e2451b" stroke="#5a1405" stroke-width="1.200"/><path d="M9 34C7 28 11 26 11 21c3 2 4 5 5 8 0-6 3-9 4-14 4 5 5 9 4 14 3-1 3-4 4-7 3 5 4 8 2 12z" fill="#ff9a2e"/><path d="M14 34c-1-4 2-5 3-9 2 2 2 4 3 6 1-2 2-3 3-5 2 3 2 6 1 8z" fill="#ffe98a"/></g></svg>`,
  ash: `<svg viewBox="0 0 40 40"><path d="M4 25C6 17 14 20 19 16s14 0 17 6-3 12-13 12S2 33 4 25z" fill="#0c0b0b" opacity=".5"/><path d="M11 27l4-2M23 23l5 1M18 30l5-1M29 28l3-2" stroke="#8d8781" stroke-width="1.300" stroke-linecap="round" opacity=".6"/></svg>`,
  bones: BONES(), portcullis: `<svg viewBox="0 0 40 40"><path d="M3 39V13A17 12 0 0 1 37 13V39z" fill="#8b94a8" stroke="#0a0d15" stroke-width="1.6"/><path d="M8 39V16A12 10 0 0 1 32 16V39z" fill="#16334d" stroke="#0a0d15" stroke-width="1.2"/><path d="M12 9v21M17.300 7v23M22.700 7v23M28 9v21M9 17h22M9 25h22" stroke="#c3ccd8" stroke-width="2.4"/></svg>`,
  ember: `<svg viewBox="0 0 40 40"><path d="M3 24C5 13 14 17 20 12s16 1 17 9-4 14-15 14S1 34 3 24z" fill="#1a0b06" opacity=".85"/><g class="coals"><g fill="#ff6a1a"><ellipse cx="12" cy="25" rx="5" ry="3.200"/><ellipse cx="22" cy="20" rx="5.500" ry="3.400"/><ellipse cx="29" cy="27" rx="4.500" ry="3"/><ellipse cx="19" cy="30" rx="4.500" ry="2.600"/></g><g fill="#ffd07a"><ellipse cx="12" cy="24.600" rx="2.300" ry="1.300"/><ellipse cx="22.500" cy="19.500" rx="2.600" ry="1.500"/><ellipse cx="29" cy="26.600" rx="2" ry="1.200"/></g></g><path d="M8 19l3-1M27 16l4 1M15 33l4 .500" stroke="#8d8781" stroke-width="1.300" stroke-linecap="round" opacity=".7"/></svg>`,
  planks: `<svg viewBox="0 0 40 40"><path d="M8-3v46M32-3v46" stroke="#3a2510" stroke-width="4"/><g fill="#b98a55" stroke="#2a1a0c" stroke-width="1.100">${[-2, 4.6, 11.2, 17.8, 24.4, 31, 37.6].map((y, i) => `<rect x="${5 + i % 2}" y="${y}" width="${30 - i % 3}" height="5.800" rx="1"/>`).join("")}</g><path d="M9 7h9M20 14h11M10 27h12M17 33.500h12" stroke="#7a5530"/></svg>`,
  stumps: `<svg viewBox="0 0 40 40"><g fill="#2b1d12" stroke="#0d0805" stroke-width="1.100"><path d="M5-2h30v5l-6 1-7-1-6 2-11-2zM5 42h30v-5l-9-2-7 2-6-1-8 2z"/></g><path d="M9 4v5M31 4v4M10 35v-4M30 35v-6" stroke="#1a110a" stroke-width="3" stroke-linecap="round"/><path d="M13 3.500h4M24 36.500h4" stroke="#ff6a1a" stroke-width="1.200" opacity=".7"/></svg>`,
  burning: `<svg viewBox="0 0 40 40"><path d="M18.200 38 17 20h6l-1.200 18z" fill="#9a6a38" stroke="#0a0f11" stroke-width="1.400"/><rect x="14" y="16" width="12" height="8" rx="2.500" fill="#d8c59a" stroke="#0a0f11" stroke-width="1.500"/><path class="fire" d="M20 2c1 5 7 7 7 12.500 0 4-3 6-7 6s-7-2-7-6c0-3 2-4.500 3-7 1 1.500 1.500 2 2.500 2.500C19 7.500 18.500 5 20 2z" fill="#ff9d33" stroke="#0a0f11" stroke-width="1.200"/><path d="M20 10c.6 2.500 3.200 3.500 3.200 6 0 2-1.400 3-3.200 3s-3.200-1-3.200-3c0-2.400 2.600-3.500 3.200-6z" fill="#ffe79a"/></svg>`,
  gate: `<svg viewBox="0 0 40 40"><g stroke="#0a0a14" stroke-width="1" fill="#aab4bd">${[3, 12.3, 21.6, 31].map(x => `<rect x="${x}" y="0" width="5.6" height="40" rx="1"/>`).join("")}<rect x="0" y="4" width="40" height="5"/><rect x="0" y="31" width="40" height="5"/></g><rect x="11.5" y="12" width="17" height="16" rx="2.4" fill="#eebb55" stroke="#2a1a04" stroke-width="1.4"/><circle cx="20" cy="18" r="2.6" fill="#2a1a04"/><path d="M20 18v6" stroke="#2a1a04" stroke-width="2.6"/></svg>`,
};
/** A burning torch, with the turns it still has. */
const flame = n => `<svg class="flame${n <= 3 ? " low" : ""}" viewBox="0 0 40 40"><path d="M17.6 39 16.5 20h7l-1.1 19z" fill="#9a6a38" stroke="#0a0f11" stroke-width="1.6"/><g class="fire"><path d="M20 0c7 8 10 11.500 8 18-1 4.500-4.500 6-8 6s-7-1.500-8-6c-1-4.500 1.500-7 4-10 1 2.500 3 2.500 4-8z" fill="#ff9a2e" stroke="#0a0f11" stroke-width="1.3"/><path d="M20 10c4 5 4.500 7 3.500 10-1 2.500-6 2.500-7 0-1-3 1-5 3.500-10z" fill="#fff0a8"/></g></svg><b class="burns${n <= 3 ? " low" : ""}">${n}</b>`;
const drawnAs = k => k === "cell" || k === "lock" ? "gate" : k === "door" && HUNT ? "bridge" : k === "door" && RISE ? "portcullis" : k;
const face = k => THING[drawnAs(k)] ? `<span class="thingpic">${THING[drawnAs(k)]}</span>` : k === "door" || k === "stone" ? "" : img(k);
/** What's written about a piece. The Crossbowman is another man on the levels where he paces at the gate. */
const wordsOf = kind => { const w = WORDS[kind]; return kind === "bow" && w.beam && D.GUARDS.some(x => x.beam) ? { ...w, ...w.beam } : w; };
const wordsFor = p => wordsOf(PIC[D.kindOf(p)]), nameOf = p => (p > 7 && p < D.DRA ? "raised " : "") + wordsFor(p).name;
/** A soldier who was one of your heroes until they fell looks like that hero, gone green. */
const TURNED = ["", "uwar", "uarc", "uwiz"], picAt = (V, s) => TURNED[RISE ? D.was(V, s) : 0] || PIC[V.b[s]], nameAt = (V, s) => { const w = RISE ? D.was(V, s) : 0; return w ? `turned ${nameOf(w)}` : nameOf(V.b[s]); };
/** The three squares right in front of the gate. */
const step1 = s => RISE && D.dist[D.DOOR][s] === 1;
/** The Warrior's piece carries a sword as soon as he has one. */
const artOf = n => n === "chest" ? `chest-${level}` : n === "war" && (ARMS < 0 || (G && armed(shown()))) ? "war-sword" : n;
const img = (n, cls = "") => `<img src="${HOST.art[artOf(n)]}" alt="" draggable="false"${cls ? ` class="${cls}"` : ""}>`;
const MORE = `<span class="more"><svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8v.01"/></svg><em>More</em></span>`;
const calm = HOST.calm;
let G, past, level = "easy", sel = -1, step = null, busy = false, held = false, lesson = null, danger = false, looking = null, trail = [], path = null, run = 0, used = 0;
/** How long this game has been played, in ms: while the board can be seen and nothing lies over it. NaN: it began before this was counted. */
let spent = 0;

// How many take backs a game has. The Warrior's first step can always be undone, that isn't one.
const BACKS = { easy: Infinity, normal: 2, hard: 0, impossible: 0 }, backsLeft = () => Math.max(0, BACKS[level] - used);
// ---- The clock. Seconds for a whole raid, change it here. A level that isn't listed has no clock. ----
// It runs only while it's your turn and you can see the board: not while the enemies move, in a story moment,
// in the intro, with a sheet or the app's share box open (the board is hidden then, see .clocked and .held) or while the page is in the background.
const CLOCK = { hard: QUEST.clock ?? 10 * 60, impossible: 5 * 60 }; let left = Infinity;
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
  const t = performance.now(), gone = Math.min(1000, t - beat); beat = t; if (!held && !lesson && !done() && $("scene").hidden && !$("over").innerHTML && !document.hidden) spent += gone; if (!ticking()) return; // never more than a second at once, so a sleeping phone costs nothing
  const was = Math.ceil(left / 1000); left -= gone; if (Math.ceil(left / 1000) === was && left > 0) return;
  keep(); drawClock(); if (left > 0) { if (was === 61) toast("1 minute left"); return; }
  step = null; sel = -1; $("say").textContent = "Time's up"; draw(); hear("checkmate"); const mine = ++run; setTimeout(() => { if (mine === run && done()) ending(-1); }, 700);
}, 100);
// ---- Keeping the game: the moves so far are the whole game ----
const SAVE = HOST.save, drawing = () => { const q = FLOOR(); return q.map.join("|") + (RISE ? JSON.stringify([q.rise, q.powers]) : ESCAPE ? JSON.stringify([q.things, q.rooms, q.guards, q.sight, q.quits, q.relief, q.reach, q.raised, q.trails, q.pace, ...(q.hunt ? [q.hunt, q.powers] : [])]) : ""); };
const keep = () => { try { localStorage.setItem(SAVE, JSON.stringify({ v: 2, drawing: drawing(), past, level, used, left: Number.isFinite(left) ? left : null, spent, at: Date.now(), over: !!done(), ...(TALE ? { cards: [...heardOf] } : {}) })); } catch {} send({ kept: true }); };
function saved() { let s = null; try { s = JSON.parse(localStorage.getItem(SAVE)); } catch {} return s; }
/** Play a list of moves from the start, stopping at any that isn't allowed. */
function replay(list) {
  G = D.start(QUEST, level); past = []; drawFloor();
  for (const m of list) { if (D.over(G) || !D.moves(G).includes(m)) break; D.play(G, m); past.push(m); }
}

// ---- Drawing ----
const at = s => ({ left: s % WIDE * CELL + "%", top: (s / WIDE | 0) * 100 / ROWS() + "%" });
const isStone = (r, c) => FLOOR().map[r]?.[c] === "#", onMap = (r, c) => (FLOOR().map[r]?.[c] ?? " ") !== " ";
const inRoom = (r, c) => !!FLOOR().rooms?.some(q => r >= q.from[0] && r <= q.to[0] && c >= q.from[1] && c <= q.to[1]);
let floorOf = null;
/** The road from where the heroes start to the bridge, square by square. */
function roadOn(map) {
  const from = D.cells.filter(s => "WA".includes(map[s / WIDE | 0][s % WIDE])).at(0), to = D.near[D.cells.filter(s => map[s / WIDE | 0][s % WIDE] === "=").at(-1)][4], way = [from];
  while (way.at(-1) !== to) { const s = way.at(-1), n = [...D.near[s]].filter(t => t >= 0).sort((a, b) => D.dist[to][a] - D.dist[to][b])[0]; if (way.length > 60) break; way.push(n); }
  return way.map(s => [s / WIDE | 0, s % WIDE]);
}
function drawFloor() {
  if (floorOf === FLOOR()) return; floorOf = FLOOR(); let h = "";
  if (QUEST.wide) {
    const q = FLOOR(); h = RISE ? LAND.field(q.map) : LAND.draw(q.map, q.road ? [] : roadOn(q.map), [], q.road); $("board").style.setProperty("--rows", ROWS()); $("board").style.setProperty("--wide", WIDE);
    for (let s = 0; s < WIDE * ROWS(); s++) { const k = q.map[s / WIDE | 0]?.[s % WIDE] ?? " "; h += D.isOpen(s) ? `<button class="sq${s === D.DOOR ? " bank" : ""}" data-s="${s}"></button>` : k === "#" ? s < WIDE && Math.abs(s - D.DOOR) === 1 ? `<button class="sq" data-gate aria-label="The gate"></button>` : `<button class="sq" data-stone aria-label="${s < WIDE ? "Cliff" : "Rock"}"></button>` : "TRKF".includes(k) ? `<button class="sq" data-stone aria-label="${k === "T" ? "Tree" : k === "F" ? "Fallen tree" : k === "R" ? "Rock" : "Wagon"}"></button>` : "<div></div>"; }
    return void ($("floor").innerHTML = h);
  }
  for (let r = 0; r < 11; r++) for (let c = 0; c < 11; c++) {
    const s = r * WIDE + c, k = `--k:${20 + (r * 7 + c * 13) % 5 * 15}%`;
    if (D.isOpen(s)) { h += `<button class="sq ${s === D.DOOR ? "door" : (r + c) % 2 ? "light" : "dark"}${s === D.HOME ? " home" : ""}${inRoom(r, c) ? " cell" : ""}" data-s="${s}"></button>`; continue; }
    if (onMap(r, c)) { h += `<button class="sq ${isStone(r, c - 1) || isStone(r, c + 1) ? "wall" : "dark pillar"}" style="${k}" data-stone aria-label="Stone"></button>`; continue; }
    const beside = [-1, 0, 1].some(a => [-1, 0, 1].some(b => onMap(r + a, c + b)));
    h += `<div class="${beside ? "rock" : ""}${beside && (s === D.DOOR - 1 || s === D.DOOR + 1) ? " flame" : ""}" style="position:relative;${k}"></div>`;
  }
  $("floor").innerHTML = h + bars();
}
/** The cells: a wall above and below, bars along the front, with a gap for the door. */
function bars() {
  let h = ""; const inside = inRoom, put = (cls, r, c) => { h += `<b class="edge ${cls}" style="left:${c * CELL}%;top:${r * CELL}%"></b>`; };
  for (const { from, to, door } of FLOOR().rooms ?? []) {
    for (let c = from[1]; c <= to[1]; c++) { put("flat", from[0], c); if (!inside(to[0] + 1, c)) put("flat", to[0] + 1, c); }
    for (let r = from[0]; r <= to[0]; r++) for (const [c, x] of [[from[1] - 1, from[1]], [to[1] + 1, to[1] + 1]]) if (D.isOpen(r * WIDE + c) && !(r === door[0] && Math.abs(c - door[1]) === 1)) put("up", r, x);
  }
  return h;
}
const shieldArc = (face, color = "#ffc956") => { const a = d => { const t = (d - 90) * Math.PI / 180; return `${(50 + 46 * Math.cos(t)).toFixed(1)} ${(50 + 46 * Math.sin(t)).toFixed(1)}`; };
  const p = `M${a(face * 45 - 64)}A46 46 0 0 1 ${a(face * 45 + 64)}`; return `<svg class="arcs" viewBox="0 0 100 100"><path d="${p}" stroke="#17120a" stroke-width="13"/><path d="${p}" stroke="${color}" stroke-width="8"/></svg>`; };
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
/** Guards walk rounds, and a tap on one shows his. Said once in play, when it first helps: he has the bar and picks the moment to pry his door open. */
const ROUNDS = `${SAVE}:rounds`; let toldRounds = HOST.won.length > 0; try { toldRounds ||= !!localStorage.getItem(ROUNDS); } catch {}
const tellRounds = () => !toldRounds && !busy && !lesson && !step && !G.turn && !HUNT && ["bar", "lock"].every(is => D.THINGS.some((t, i) => t.is === is && D.has(G, i) === (is === "bar"))) ? "Tap a guard to see his round" : "";
function knowRounds() { toldRounds = true; try { localStorage.setItem(ROUNDS, "1"); } catch {} }
/** The one hint of this quest, on Easy only, for somebody who hasn't won here yet. It stays for the turn it comes up on, and never comes back. */
const HINTED = `${SAVE}:hint`; let toldHint = HOST.won.length > 0; try { toldHint ||= !!localStorage.getItem(HINTED); } catch {}
let hinting = false; // it's on the screen now
/** Is this the turn it helps? The Escape: the gate is open to you, and the Crossbowman still walks in front of it. The Gate: the Wizard gets near, or is the next to pull. The raid: the dragon has landed. */
const hinted = () => RISE ? !D.pulled(G, D.WIZ) && (D.held(G) > 0 || D.cells.some(s => G.b[s] === D.WIZ && D.dist[D.DOOR][s] <= 4))
  : GUEST ? D.cells.some(s => G.b[s] === D.DRA)
  : !HUNT && !(G.out >> D.ARC & 1) && D.THINGS.every((_, i) => D.has(G, i)) && D.GUARDS.some((w, i) => w.beam && G.men[i * 6] >= 0) && !D.GUARDS.some((_, i) => G.men[i * 6] >= 0 && after(i));
const tellHint = () => !toldHint && level === "easy" && QUEST.hint && !busy && !lesson && !step && !G.turn && !done() && !(RISE && D.threats(G).size) && hinted() ? QUEST.hint : "";
function knowHint() { toldHint = true; try { localStorage.setItem(HINTED, "1"); } catch {} }
/** The button for the power of the hero you tapped, with what it would do from here. */
function drawPower(s) {
  const list = HUNT && !lesson && !step && !busy && !done() && G.turn === 0 && s >= 0 ? torchDoes(s) : [], b0 = $("power"); b0.classList.toggle("pass", list.length > 0); b0.classList.toggle("two", list.length > 1); b0.classList.toggle("three", list.length > 2);
  if (list.length) {
    $("info").classList.add("armed"); b0.hidden = false; b0.classList.add("on"); b0.setAttribute("aria-disabled", false); b0.dataset.from = s; const short = list.length > 1;
    b0.innerHTML = passing ? "<b>To whom?</b><span>tap a hero</span>" : list.map(x => short ? `<span data-act="${x.act}"><b>${x.two[0]}</b>${x.two[1]}</span>` : `<b>${x.one[0]}</b><span>${x.one[1]}</span>`).join(""); if (passing) b0.classList.remove("two", "three"); return;
  }
  const w = !lesson && !step && !busy && !done() && G.turn === 0 && s >= 0 && !D.lamp(G, G.b[s]) ? D.powerOf(G.b[s]) : null, b = $("power"); $("info").classList.toggle("armed", !!w); b.hidden = !w; if (!w) return;
  const p = G.b[s], n = D.lights(G, s).length, rest = G.rest[p], full = G.chest === s, can = !rest && !full && n > 0; b.classList.toggle("on", can); b.setAttribute("aria-disabled", !can); b.dataset.from = s;
  b.innerHTML = `<b>${w.call}</b><span>${full ? "hands full" : rest ? `in ${turnsOf(rest)}` : n ? `stuns ${n}` : "hits nobody"}</span>`;
  if (!full) $("info").querySelector("div span").textContent = rest ? wordsFor(p).short : n ? `${n === 1 ? "The lit enemy misses" : "Lit enemies miss"} ${turnsOf(w.turns)}` : `Nobody in view within ${w.range} squares`;
}
/** The moves that hand the torch of the hero on s to somebody beside him. */
/** Standing his torch in the ground, or taking up the one that stands where he is. */
const plants = s => { const list = []; if (G.b[s] && G.b[s] <= 3) D.movesFrom(G, s, list); return list.find(n => D.dec(n).kind === D.PLANT); };
/** What the hero on s can do with a torch without a step, in the order of the button: burn the footbridge, hand it over, stand it in the ground or take it up. */
function torchDoes(s) {
  if (!G.b[s] || G.b[s] > 3) return []; const mates = passes(s), burn = toLight(s).find(n => D.wood(G, D.dec(n).to)), down = plants(s), list = [];
  if (burn !== undefined) list.push({ act: "burn", one: ["Burn it", "the footbridge"], two: ["Burn", "the bridge"], n: burn });
  if (mates.length) list.push({ act: "pass", one: ["Pass torch", mates.length > 1 ? "to a hero" : `to ${nameOf(G.b[D.dec(mates[0]).to])}`], two: ["Pass", "the torch"], n: mates.length > 1 ? undefined : mates[0] });
  if (down !== undefined) list.push(D.lamp(G, G.b[s]) ? { act: "down", one: ["Put down", "the torch"], two: ["Put it", "down"], n: down } : { act: "up", one: ["Take it", "the torch"], two: ["Take", "the torch"], n: down });
  return list;
}
const passes = s => { const list = []; if (G.b[s] && G.b[s] <= 3 && D.lamp(G, G.b[s])) D.movesFrom(G, s, list); return list.filter(n => D.dec(n).kind === D.PASS && !D.kindles(G, n)); };
let passing = false; // choosing who gets the torch
$("power").onclick = e => {
  if (busy || step || done()) return; const s = +$("power").dataset.from, list = torchDoes(s), hit = passing ? list.find(x => x.act === "pass") : list.length > 1 ? list.find(x => x.act === e.target.closest("[data-act]")?.dataset.act) : list[0]; if (list.length) { if (!hit) return; if (hit.n !== undefined) return commit(hit.n); passing = !passing; return draw(); } const p = G.b[s], w = D.powerOf(p), n = D.burst(G, s); if (n) { knowPower(); return commit(n); }
  toast(G.chest === s ? "Its hands are full while it carries the chest" : G.rest[p] ? `The staff is ready again in ${turnsOf(G.rest[p])}` : `It would hit nobody from here. The light goes ${w.range} squares and stops at stone`);
};
/** The light bursts out of the staff, and a ray of every color goes to each enemy it hits. */
async function burstShow(s) {
  const hit = D.lights(G, s), w = D.powerOf(G.b[s]), x = s % WIDE + .86, y = (s / WIDE | 0) + .24, e = document.createElementNS("http://www.w3.org/2000/svg", "svg"); e.setAttribute("viewBox", VIEW()); e.setAttribute("class", "burst"); e.style.setProperty("--x", `${x}px`); e.style.setProperty("--y", `${y}px`);
  const seen = D.cells.filter(t => t !== s && D.sees(s, t) <= w.range).map(t => `<rect x="${t % WIDE}" y="${t / WIDE | 0}" width="1" height="1"/>`).join("");
  const rays = hit.map(t => { const a = t % WIDE + .5, b = (t / WIDE | 0) + .5, l = Math.hypot(a - x, b - y), nx = (y - b) / l, ny = (a - x) / l; return ["#ff86b4", "#ffd97a", "#8dffcf", "#86c5ff", "#c79bff"].map((c, i) => `<path d="M${x} ${y}L${(a + nx * (i - 2) * .13).toFixed(2)} ${(b + ny * (i - 2) * .13).toFixed(2)}" stroke="${c}" pathLength="1"/>`).join(""); }).join("");
  e.innerHTML = `<g class="lit">${seen}</g><g class="rays">${rays}</g><circle class="core" cx="${x}" cy="${y}" r=".9"/><circle class="ring" cx="${x}" cy="${y}" r="${w.range + .5}"/>`; $("men").append(e);
  hear("magic-burst", .6); hear("sparkle", .4); await new Promise(r => setTimeout(r, calm ? 500 : 850)); e.remove();
}
/** What the board shows: the game, or the game with the Warrior halfway through a turn. */
function shown() { return step ? step.after : G; }
function marks() {
  const out = new Map(); if (sel < 0 || busy) return out;
  const p = G.b[sel], mine = p <= 3, V = shown(); if (PATROL && !mine) return out; const bad = n => (HUNT || RISE) && !D.over(G) && doomed(n) ? " doom" : "";
  const put = (m, k) => { const t = m.to; if (!out.has(t)) out.set(t, mine ? k : k === "m" ? "p" : k); };
  if (step) { for (const m of step.next) put(D.dec(m), kindOfMark(V, D.dec(m), step.mid) + bad(m)); return out; }
  const list = []; D.movesFrom(G, sel, list);
  for (const n of list) { const m = D.dec(n); if (mine && p === D.WAR && m.mid >= 0 || m.kind === D.PLANT || m.kind === D.PASS && !D.kindles(G, n)) continue; put(m, kindOfMark(G, m, sel) + bad(n)); }
  if (passing) { out.clear(); for (const n of list) { const m = D.dec(n); if (m.kind === D.PASS && !D.kindles(G, n)) out.set(m.to, "g"); } return out; }
  if (mine && p === D.WAR) for (const [s, n] of twoSteps(list)) { const m = D.dec(n), k = kindOfMark(G, m, sel); out.set(s, `${k === "m" ? "f" : k}${bad(n)}${bears(G) && G.chest !== sel ? ` faces" style="--d:${m.dir * 45}deg` : ""}`); }
  return out;
}
/** Would somebody be taken right after this move? */
function doomed(n) { const g = D.play(D.clone(G), n); if (D.over(g)) return false; const t = D.threats(g); if (!RISE) return t.size > 0; const m = D.dec(n); return [...t].some(s => !D.pulled(g, g.b[s]) || m.kind === D.MOVE && s === m.to); }
/** The squares the Warrior reaches with both his steps in one tap, each with the move that takes him there. Never through somebody: taking someone on the first step stays his own choice, one step at a time. */
function twoSteps(list) {
  const near = new Set(), best = new Map(); for (const n of list) { const m = D.dec(n); if (m.mid < 0) near.add(m.to); }
  for (const n of list) { const m = D.dec(n); if (m.mid < 0 || G.b[m.mid] || m.to === m.from || near.has(m.to)) continue; const cost = costOf(n, m), b = best.get(m.to); if (!b || cost < b[0]) best.set(m.to, [cost, n]); }
  return new Map([...best].map(([s, [, n]]) => [s, n]));
}
/** Which way round is best when more than one gets there: where fewest enemies can take him, then with his shield to the nearest one, then the straightest. */
function costOf(n, m) {
  const bend = Math.abs(D.near[m.from].indexOf(m.mid) - m.dir), turn = Math.min(bend, 8 - bend); if (HUNT || RISE) { const g = D.play(D.clone(G), n); return turn + (D.threats(g).has(m.to) ? 100 : 0) + (D.GUARDS.some((_, i) => D.light(G, i, []).includes(m.mid)) ? 10 : 0); } if (PATROL) return turn + (D.GUARDS.some((_, i) => D.light(G, i, []).includes(m.mid)) ? 10 : 0);
  const g = D.play(D.clone(G), n), foe = D.cells.filter(s => g.b[s] > 3).sort((a, b) => D.dist[a][m.to] - D.dist[b][m.to])[0]; let off = 0;
  if (foe >= 0) { const a = Math.atan2(foe % WIDE - m.to % WIDE, (m.to / WIDE | 0) - (foe / WIDE | 0)) * 4 / Math.PI - m.dir, x = (a % 8 + 8) % 8; off = Math.min(x, 8 - x); }
  return D.moves(g, true).filter(x => D.dec(x).to === m.to).length * 100 + off * 10 + turn;
}
function kindOfMark(V, m, from) {
  if (m.kind === D.SHOOT) return V.b[m.to] ? "s" : "k"; if (m.kind === D.LIFT) return "r"; if (m.kind === D.PASS) return "k";
  if (m.to !== from && V.b[m.to]) return "c"; if (m.to === V.chest) return "g"; if (m.to === D.DOOR && (ESCAPE || V.chest === from)) return "g"; if (step1(m.to) && V.b[from] <= 3 && !D.pulled(V, V.b[from])) return "g"; const t = thingAt(V, m.to); return HUNT && D.torch(V, m.to) >= 0 || t && (!(t.arms ?? t.by) || V.b[from] === D.WAR) ? "g" : "m";
}
/** Which guard on rounds stands on s, or -1. */
const guardOn = (V, s) => { if (PATROL && V.b[s] > 3) for (let i = 0; i < D.GUARDS.length; i++) if (V.men[i * 6] === s) return i; return -1; };
const mood = (V, i) => V.men[i * 6 + 2], lost = (V, i) => mood(V, i) === D.CHASE && V.men[i * 6 + 3] > 0, after = i => mood(G, i) === D.NOTICED || mood(G, i) === D.CHASE;
/** For how many more turns he looks around where he saw you last, or 0 while he's still on his way there. */
const looks = (V, i) => V.men[i * 6 + 3] > 1 || V.men[i * 6] === V.men[i * 6 + 5] ? FLOOR().quits + 1 - V.men[i * 6 + 3] : 0;
/** Over a guard: ! yellow while he shouts, ! red while he sees you, ? once he's lost you, and then how many turns he still looks. */
const sign = (V, i) => { const m = mood(V, i); return lost(V, i) ? `<svg class="mark lost" viewBox="0 0 20 20"><circle cx="10" cy="10" r="8.8"/><text x="10" y="14.7">${looks(V, i) || "?"}</text></svg>` : m === D.NOTICED || m === D.CHASE ? `<svg class="mark${m === D.CHASE ? " hot" : ""}" viewBox="0 0 20 20"><circle cx="10" cy="10" r="8.8"/><path d="M10 5v6M10 14.6v.1"/></svg>` : ""; };
/** Where his lantern hangs, measured from the middle of his square: straight in front of him, so the light comes out of it evenly. */
const lampAt = d => { const [y, x] = [[-1, 0], [0, 1], [1, 0], [0, -1]][d >> 1]; return [x * .38, .03 + y * .37]; };
const lampStyle = d => { const [x, y] = lampAt(d); return `left:${50 + x * 100}%;top:${50 + y * 100}%`; };
const lantern = d => `<svg class="lamp" style="${lampStyle(d)}" viewBox="0 0 20 24"><path class="ring" d="M6 7a4 4.6 0 0 1 8 0"/><path class="iron" d="M5 7h10l1.4 2.6H3.6zM3.6 19h12.8v2.6H3.6z"/><path class="glass" d="M4.8 9.6h10.4V19H4.8z"/><path class="flame" d="M10 11c2 2.2 2.6 3.4 2.6 4.6a2.6 2.6 0 0 1-5.2 0C7.4 14.4 8 13.2 10 11z"/></svg>`;
/** The light of his lantern: one soft triangle, or a long thin one for the pacing Crossbowman, brightest at the lantern and fading out with distance. It covers the middle of every square he sees and of no other. Only walls, bars and whoever stands in the way cut it off. */
function cone(V, i) {
  const s = V.men[i * 6], lit = D.light(V, i, []), slim = D.GUARDS[i].beam; if (s < 0 || !lit.length) return "";
  const d = D.facing(V, i), [fy, fx] = [[-1, 0], [0, 1], [1, 0], [0, -1]][d >> 1], x = s % WIDE + .5, y = (s / WIDE | 0) + .5, [lx, ly] = lampAt(d), X = x + lx, Y = y + ly, f0 = lx * fx + ly * fy;
  const ahead = t => ((t / WIDE | 0) + .5 - y) * fy + (t % WIDE + .5 - x) * fx, aside = t => Math.abs(((t / WIDE | 0) + .5 - y) * fx + (t % WIDE + .5 - x) * fy), up = after2(V, i) && FLOOR().raised, far = Math.max(...lit.map(ahead)) + .5;
  const wide = slim ? .43 : (far - f0) * (up ? 1.42 : .77), at = (f, w) => `${(x + fx * f - fy * w).toFixed(2)} ${(y + fy * f + fx * w).toFixed(2)}`;
  // where the triangle may show: what he sees, and the edges it touches beside that. Not behind a wall, bars or somebody's back.
  const seen = new Set([s, ...lit]), room = new Set(seen); for (const l of seen) for (const e of [(d + 2) % 8, (d + 6) % 8]) { const t = D.near[l][e]; if (t >= 0 && !D.closed(V, false, t) && (seen.has(t) || !(ahead(t) > 0 && aside(t) <= ahead(t) - (up ? 0 : 1)))) room.add(t); }
  for (const l of lit) if (ahead(l) > far - .6 && !V.b[l]) for (const e of [d, (d + 1) % 8, (d + 7) % 8]) { const t = D.near[l][e]; if (t >= 0 && !D.closed(V, false, t) && room.has(D.near[t][(d + 4) % 8])) room.add(t); } // and a little past the last squares, where it fades into the dark
  const beam = (w, id, f) => `<path fill="url(#${id}${i})" filter="url(#${f})" d="M${at(f0, -.06)}L${at(far, -wide * w)}Q${at(far + .3, 0)} ${at(far, wide * w)}L${at(f0, .06)}z"/>`, grad = (id, like, r) => `<radialGradient id="${id}${i}" href="#${like}" gradientUnits="userSpaceOnUse" cx="${X}" cy="${Y}" r="${r}"/>`;
  return `${grad("glow", "glow", far + .9)}${grad("core", "core", slim ? far : far * .8)}${grad("halo", "halo", .85)}<clipPath id="lit${i}"><path d="${[...room].map(t => `M${t % WIDE} ${t / WIDE | 0}h1v1h-1z`).join("")}"/></clipPath><g clip-path="url(#lit${i})" class="${lost(V, i) ? "lost" : after2(V, i) ? "hot" : ""}">${beam(1, "glow", slim ? "thin" : "soft")}${beam(.55, "core", slim ? "thin" : "soft")}<circle fill="url(#halo${i})" cx="${X}" cy="${Y}" r=".85"/></g>${slim && mood(V, i) === D.CHASE && !lost(V, i) ? `<path class="aim" d="M${at(.5, 0)}L${at(ahead(clear(V, i) ? V.men[i * 6 + 5] : lit.at(-1)) - .2, 0)}"/>` : ""}`;
}
/** Nobody stands between the Crossbowman and the square he aims at. He acts before the other guards, so somebody in his way now is still there when he'd shoot. */
const clear = (V, i) => D.light(V, i, []).includes(V.men[i * 6 + 5]);
const after2 = (V, i) => mood(V, i) === D.NOTICED || mood(V, i) === D.CHASE;
/** What the guards see now, and an arrow where each of them steps next. */
function watched(V) {
  const lit = new Set(), next = []; if (!PATROL || done()) return { lit, next };
  D.GUARDS.forEach((_, i) => D.light(V, i, []).forEach(s => lit.add(s)));
  const told = []; D.rounds(D.clone(V), told); for (const [i, from, to, kind] of told) if (!kind && (mood(V, i) !== D.CHASE || lost(V, i))) next.push([from, to]);
  return { lit, next };
}
const arrow = ([a, b]) => { const y = (b / WIDE | 0) - (a / WIDE | 0), x = b % WIDE - a % WIDE, cx = a % WIDE + .5 + x * .8, cy = (a / WIDE | 0) + .5 + y * .8; return `<path transform="translate(${cx} ${cy}) rotate(${Math.atan2(y, x) * 180 / Math.PI})" d="M-.1-.2.18 0-.1.2z"/>`; };
/** A guard's whole round, closed into a loop if he walks one. */
const roundOf = i => { const w = D.GUARDS[i].walk; return w.length > 1 ? [...w, w[0]] : null; };
/** Has the Wizard come before? Until then nothing speaks of him. */
const met = () => { try { return !HUNT || mended(G) || HOST.won.length > 0 || !!localStorage.getItem(`${SAVE}:met`); } catch { return true; } };
/** Is there a torch on s that the wind blew out? */
const cold = (V, s) => HUNT && D.blown(V, s);
/** What lies on s of the brush and the dry grass: brush, grass, blaze or ash, or "" where there never was any. */
const dryAt = (V, s) => { if (!HUNT || !FLOOR().hunt.flame) return ""; const f = V.fire[s]; if (D.burning(V, s)) return "blaze"; if (D.glows(V, s)) return "ember"; if (D.wood(V, s)) return "planks"; if (D.broken(V, s)) return "stumps"; if (f) return D.thicket(V, s) ? "brush" : "grass"; return "b:".includes(FLOOR().map[s / WIDE | 0]?.[s % WIDE] || " ") ? "ash" : ""; };
/** next: it burns after this turn, so it glows. */
const lies = s => "~".includes(FLOOR().map[(s / WIDE | 0) - 1]?.[s % WIDE] || "x"); // the water comes from above, so the footbridge goes sideways
const dryLand = (s, is, next) => `<div class="dry ${is}${(is === "planks" || is === "stumps") && lies(s) ? " lie" : ""}${next ? " soon" : ""}${is === "grass" && (s * 7 + (s / WIDE | 0)) % 3 === 1 ? " turned" : ""}" data-dry="${s}" style="left:${s % WIDE * CELL}%;top:${(s / WIDE | 0) * 100 / ROWS()}%">${THING[is === "grass" && FLOOR().hunt.weeds ? "weeds" : is]}</div>`;
/** The grass where somebody is lost if he still stands there when the fire comes, next turn. */
/** What s looks like once the fire on it is out. */
const burnt = s => FLOOR().map[s / WIDE | 0][s % WIDE] === "w" ? "stumps" : FLOOR().hunt.ember ? "ember" : "ash";
/** A road in parts, see parts in dungeons.js. lastStand: the last one, with no torch to run to anymore. */
const parted = () => HUNT && !!FLOOR().hunt.parts, lastStand = V => parted() && !!FLOOR().hunt.parts[D.part(V)].last;
/** The enemies on foot who look at somebody, as squares they strike. */
const struck = V => new Set(D.men(V).flatMap(x => [1, 3, 5, 7].map(d => D.near[x.s][d]).filter(t => t >= 0)));
const nextToBurn = V => HUNT && FLOOR().hunt.flame ? D.catches(V).filter(s => !D.thicket(V, s)) : [];
/** The brush that whoever carries a torch on s can set on fire. */
const toLight = s => { const list = []; if (s >= 0 && G.b[s] && G.b[s] <= 3 && D.lamp(G, G.b[s])) D.movesFrom(G, s, list); return list.filter(n => D.kindles(G, n)); };
/** The shots of the Archer that would set something on fire, with nobody standing there. */
/** Does somebody with a torch stand beside square s? */
const beside = s => D.cells.some(h => G.b[h] && G.b[h] <= 3 && D.lamp(G, G.b[h]) && far(h, s) === 1);
/** Does this level say in words what fire can do? Only Easy does (hints in its hunt). Elsewhere the board shows it. */
const worded = () => !!FLOOR().hunt?.hints;
/** The footbridge, when both are over it and the torch is beside it: then a tap on it burns it. */
const burnable = () => { if (!parted() || lesson || busy || step || G.turn || D.over(G)) return; const H = D.cells.filter(s => G.b[s] && G.b[s] <= 3), w = D.cells.filter(s => D.wood(G, s) && H.every(h => h < s - s % WIDE)).at(0); if (w === undefined) return; for (const h of H) { const n = toLight(h).find(n => D.dec(n).to === w); if (n !== undefined) return n; } };
/** Both are over the footbridge and the torch is beside it. The first time, he's picked for you, so the button that burns it is there. */
function showBurn() {
  if (heardOf.has("burnit")) return; const n = burnable(); if (n === undefined) return; const h = D.dec(n).from; heardOf.add("burnit"); sel = h; keep(); draw(); if (worded()) toast("Tap Burn it, and the pack can't follow you");
}
const kindling = () => { const s = D.cells.find(s => G.b[s] === D.ARC), list = []; if (s === undefined || G.turn || D.over(G)) return []; D.movesFrom(G, s, list); return list.filter(n => { const m = D.dec(n); return m.kind === D.SHOOT && !G.b[m.to]; }); };
/** The Wizard on his way down the road, before anybody knows him: a shape in the dark. */
const shape = s => `<div class="shape" style="left:${s % WIDE * CELL}%;top:${(s / WIDE | 0) * 100 / ROWS()}%">${img("wiz")}</div>`;
/** The night on the road: dark, with a pool of light around every burning torch, and in red the squares where a crouched hound takes you next turn, and once the bridge is whole, the Crossbowman. */
function nightfall(V, quiet) {
  const lamps = D.cells.filter(s => V.b[s] <= 3 && D.lamp(V, V.b[s]) > 0), mid = s => [s % WIDE + .5, (s / WIDE | 0) + .5], own = new Set(lamps.flatMap(s => D.cells.filter(t => Math.max(Math.abs(s % WIDE - t % WIDE), Math.abs((s / WIDE | 0) - (t / WIDE | 0))) <= 1)));
  const red = new Set(); if (!quiet) { for (const x of D.hounds(V)) if (x.low && !V.stun[x.s]) for (const t of D.leaps(V, x.s)) red.add(t); if (crossable(V)) for (const t of D.bolt(V)) red.add(t); for (const t of D.spear(V)) { red.add(t); own.delete(t); } for (const t of struck(V)) { red.add(t); own.delete(t); } }
  const fires = HUNT && FLOOR().hunt.flame ? D.cells.filter(s => D.burning(V, s)) : [], coals = parted() ? D.cells.filter(s => D.glows(V, s)) : [], warmed = new Set([...fires.flatMap(s => [...D.near[s]].filter(t => t >= 0 && !D.burning(V, t))), ...coals]); // no hound comes in here either
  const box = s => { const x = Math.max(0, s % WIDE - 1), y = (s / WIDE | 0) - 1, x2 = Math.min(WIDE, s % WIDE + 2); return `<rect x="${x + .04}" y="${y + .04}" width="${x2 - x - .08}" height="2.92" rx=".18"/>`; };
  return `<svg class="nightfall${D.dark(V) ? parted() && !lastStand(V) ? " gloom" : " black" : ""}" viewBox="${VIEW()}"><defs><radialGradient id="pool"><stop offset=".5" stop-color="#000"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient><radialGradient id="warm"><stop stop-color="#ffd98a" stop-opacity=".62"/><stop offset="1" stop-color="#ff9a3d" stop-opacity=".1"/></radialGradient><mask id="dusk"><rect width="${WIDE}" height="${ROWS()}" fill="#fff"/>${lamps.map(s => { const [x, y] = mid(s); return `<circle cx="${x}" cy="${y}" r="2.6" fill="url(#pool)"/>`; }).join("")}${fires.map(s => { const [x, y] = mid(s); return `<circle cx="${x}" cy="${y}" r="2" fill="url(#pool)"/>`; }).join("")}${coals.map(s => { const [x, y] = mid(s); return `<circle cx="${x}" cy="${y}" r="1.3" fill="url(#pool)"/>`; }).join("")}</mask></defs>
    <rect class="dusk" width="${WIDE}" height="${ROWS()}" mask="url(#dusk)"/>${warmed.size ? `<path class="warmed" d="${[...warmed].map(t => `M${t % WIDE} ${t / WIDE | 0}h1v1h-1z`).join("")}"/>` : ""}<g class="glow">${lamps.map(box).join("")}</g>${red.size ? `<path class="tint" d="${[...red].filter(t => !own.has(t)).map(t => `M${t % WIDE + .03} ${(t / WIDE | 0) + .03}h.94v.94h-.94z`).join("")}"/>` : ""}</svg>`;
}
/** Every square where an enemy (or only the one you tapped) could take a hero on its next turn. Under an enemy: it could take back. */
function risky(only = -1) {
  const V = shown(), out = new Set();
  if (HUNT) { if (only < 0) for (const t of nextToBurn(V)) out.add(t); for (const x of D.hounds(V)) if ((only < 0 || x.s === only) && !V.stun[x.s]) for (const t of D.leaps(V, x.s)) out.add(t); if (only < 0 || D.men(V).some(x => x.s === only)) for (const x of D.men(V)) if (only < 0 || x.s === only) for (const d of [1, 3, 5, 7]) if (D.near[x.s][d] >= 0) out.add(D.near[x.s][d]); if (only === D.DOOR && crossable(V)) for (const t of D.bolt(V)) out.add(t); if (only >= 0 && only === D.keep(V)) for (const t of D.spear(V)) out.add(t); return out; }
  if (RISE) { // they strike slantwise, one square. The Warrior is safe where his shield is
    for (const s of D.cells) if (V.b[s] > 3 && !V.stun[s] && (only < 0 || s === only)) for (let d = 1; d < 8; d += 2) { const t = D.near[s][d]; if (t >= 0 && t !== D.DOOR && !(V.b[t] === D.WAR && D.shielded(V, t, (d + 4) % 8))) out.add(t); }
    return out;
  }
  if (PATROL) { // put a hero on every square, and let the guards have their turn
    const who = step ? step.mid : sel, me = who >= 0 && V.b[who] && V.b[who] <= 3 ? who : D.cells.find(s => V.b[s] === D.WAR || V.b[s] === D.ARC), p = V.b[me], one = guardOn(V, only);
    if (D.GUARDS.every((_, i) => V.men[i * 6] < 0 || mood(V, i) !== D.CHASE || lost(V, i))) return out;
    for (const s of D.cells) { if (s === D.DOOR || V.b[s] && s !== me || D.closed(V, true, s)) continue; const g = D.clone(V), told = []; g.b[me] = 0; g.b[s] = p; D.watch(g); D.rounds(g, told); if (told.some(t => t[3] && t[3] < 3 && t[2] === s && (one < 0 || t[0] === one))) out.add(s); }
    return out;
  }
  const g = D.clone(V); g.turn = 1; if (sel >= 0 && V.b[step ? step.mid : sel] <= 3) g.b[step ? step.mid : sel] = 0;
  for (const s of D.cells) { const was = g.b[s]; g.b[s] = V.b[s] === D.WAR && was ? D.WAR : D.ARC; if (D.moves(g, true).some(n => { const m = D.dec(n); if (only >= 0 && m.from !== only) return false; return m.to === s || m.mid === s && D.kindOf(g.b[m.from]) === D.LICH; })) out.add(s); g.b[s] = was; }
  return out;
}
const far = (a, b) => Math.max(Math.abs((a / WIDE | 0) - (b / WIDE | 0)), Math.abs(a % WIDE - b % WIDE));
/** What her burning arrow can hit now, or a footbridge you can burn. */
const SPARK = `<svg viewBox="0 0 40 40"><circle cx="20" cy="20" r="17"/><path d="M20 8c1 6 8 8 8 15a8 8 0 0 1-16 0c0-4 2.500-5.500 3-8.500 1.500 1 2.500 2.500 2.800 4C19.500 16 20.500 12 20 8z"/></svg>`;
/** On every enemy the hero you picked can take now. */
const HIT = `<svg class="canhit" viewBox="0 0 40 40"><circle cx="20" cy="20" r="18"/><path d="M29 8l3 3-14 14-3-3zM12 21l7 7M9 31l6-6"/></svg>`;
/** Eyes between the trees on the last stand, once it's dark. More of them every round. They only look. */
const watching = V => { if (!lastStand(V) || !D.dark(V) || mended(V)) return []; const here = D.cells.filter(s => V.b[s] && V.b[s] <= 3), out = []; for (let s = 0; s < WIDE * ROWS(); s++) if ("T ".includes(FLOOR().map[s / WIDE | 0][s % WIDE]) && here.some(h => far(h, s) <= 8)) out.push(s); return out.sort((a, b) => (a * 37 % 23) - (b * 37 % 23) || a - b).slice(0, 3 + 3 * D.night(V)); };
/** Her arrow, on fire. */
const HOTARROW = `<svg class="hotarrow" viewBox="0 0 40 40"><path class="shaft" d="M4 36L24 16M4 36l1-7M4 36l7-1"/><g class="lick"><path fill="#ff8a1f" d="M30 1c1 6 8 7 7 14-.6 5-5 7.500-9 7-5-.6-7.500-5-6-9.500 1-3 3.500-4 4.500-6 .8 1 1.200 2 1.200 3.200C29.500 7.500 30.500 4.500 30 1z"/><path fill="#ffe08a" d="M30 10c.5 3 3.500 4 3 7-.3 2-2 3-3.800 2.800-2-.3-3-2-2.500-4 .5-1.600 2.800-2.800 3.300-5.800z"/></g></svg>`;
/** The eyes of a hound that's about to jump. */
const EYES = `<svg class="eyes" viewBox="0 0 40 40"><path d="M11.500 17.500l6 2.300-5 1.200zM28.500 17.500l-6 2.300 5 1.200z"/></svg>`;
function draw() {
  const V = shown(), M = marks(), R = busy ? new Set() : sel >= 0 && !step && G.b[sel] > 3 ? risky(sel) : danger ? risky() : new Set(), me = step ? step.mid : sel, won = done(), W = watched(V); $("floor").classList.toggle("risks", R.size > 0);
  for (const b of $("floor").querySelectorAll("[data-s]")) {
    const s = +b.dataset.s, p = V.b[s]; let h = "";
    for (const [t, k] of trail) if (t === s) h += `<i class="${k}"></i>`;
    b.classList.toggle("lamplit", W.lit.has(s)); if (W.lit.has(s)) h += `<i class="lit"></i>`; if (R.has(s)) h += `<i class="risk"></i>`; if (s === me) h += `<i class="sel"></i>`; if (M.has(s)) h += `<u class="${M.get(s)}"></u>`;
    b.innerHTML = h; b.setAttribute("aria-label", `Row ${ROWS() - (s / WIDE | 0)}, ${s % WIDE + 1}${p ? ", " + nameAt(V, s) : ""}${bonesAt(V, s)}${{ brush: ", dry brush", grass: ", brush", blaze: ", on fire", ember: ", glowing ash", planks: ", footbridge", stumps: ", burnt bridge" }[dryAt(V, s)] ?? ""}${V.chest === s ? ", chest" : ""}${s === D.DOOR ? ", door" : ""}${p && V.stun[s] ? `, stunned for ${turnsOf(V.stun[s])}` : ""}${W.lit.has(s) ? ", a guard sees this" : ""}${M.has(s) ? ", you can go here" : ""}`);
  }
  const aim = me >= 0 && !lesson && !step && !busy && !won && G.turn === 0 && D.burst(G, me) ? new Set(D.lights(G, me)) : new Set(); // who the burst would hit
  $("men").classList.toggle("yours", !busy && G.turn === 0 && !won); $("men").style.setProperty("--at", `${-Math.round(performance.now() % 3600)}ms`); // drawn again, the glow goes on where it was
  let h = ""; const raiser = D.cells.some(s => V.b[s] === D.NEC), held = D.carrier(V), red = (HUNT || RISE) && !busy && !won && !step ? D.threats(V) : new Set();
  for (const s of new Set(D.bones(V).map(x => x.s))) h += fallen(V, s);
  if (RISE) opened(V); if (HUNT && FLOOR().hunt.flame) { const soon = new Set(D.catches(V)); for (const s of D.cells) { const is = dryAt(V, s); if (is) h += dryLand(s, is, !busy && !won && soon.has(s)); } }
  const free = parted() && !busy && !won && !lesson && !step && G.turn === 0, bridge = free ? burnable() : undefined, sparks = new Set(free ? kindling().map(n => D.dec(n).to) : []); if (bridge !== undefined) sparks.add(D.dec(bridge).to);
  if (parted() && !won) for (const s of watching(V)) h += `<div class="watcher" style="left:${s % WIDE * CELL}%;top:${(s / WIDE | 0) * 100 / ROWS()}%;animation-delay:${-(s * 7 % 30) / 10}s">${EYES}</div>`;
  for (const s of sparks) h += `<div class="spark" style="left:${s % WIDE * CELL}%;top:${(s / WIDE | 0) * 100 / ROWS()}%">${SPARK}</div>`;
  for (const s of D.cells) {
    const p = V.b[s], pos = `style="left:${s % WIDE * CELL}%;top:${(s / WIDE | 0) * 100 / ROWS()}%"`;
    if (!p && V.dead[s] && raiser && V.chest !== s) h += `<div class="ghost" ${pos}>${img(PIC[V.dead[s]])}</div>`;
    const t = thingAt(V, s); if (t) h += `<div class="loot thing ${t.is}" data-thing="${t.is}" ${pos}>${THING[drawnAs(t.is)]}</div>`;
    if (ESCAPE) for (const [i, q] of D.THINGS.entries()) if (!D.has(V, i)) { if (q.cell === s) h += `<div class="captive" data-thing="cell" ${pos}>${img(PIC[{ W: 1, A: 2, Z: 3 }[q.frees]])}</div>`; else if (q.opens && !t && FLOOR().map[s / WIDE | 0][s % WIDE] === q.opens) h += `<div class="thing" ${pos}>${THING.gate}</div>`; }
    if (!p && V.chest === s) h += `<div class="loot" data-loot ${pos}>${img("chest")}</div>`;
    if (HUNT && (D.torch(V, s) >= 0 || D.stood(V) === s)) h += `<div class="loot thing torch${D.stood(V) === s ? ` mine${p ? " held" : ""}` : ""}" data-thing="torch" ${pos}>${THING.burning}${D.stood(V) === s ? `<b class="burns${D.stays(V) <= 3 ? " low" : ""}">${D.stays(V)}</b>` : ""}</div>`; else if (cold(V, s)) h += `<div class="loot thing torch cold" data-thing="torch" ${pos}>${THING.torch}</div>`;
    if (!p) continue; const hound = p === D.HOUND ? D.hounds(V).find(x => x.s === s) : null, prey = hound ? D.cells.filter(t => V.b[t] && V.b[t] <= 3).sort((a, b) => far(a, s) - far(b, s))[0] ?? s : s, side = hound && !hound.low ? Math.sign(prey % WIDE - s % WIDE) || 1 : 0, burns = D.lamp(V, p);
    const w = guardOn(V, s), shield = (p === D.WAR || p === D.UWAR) && held !== s && bears(V) && !burns ? shieldArc(p === D.WAR ? V.face : V.uface, p === D.WAR ? undefined : "#57d58a") : w >= 0 && FLOOR().shields?.includes("s") && p === D.SKE ? shieldArc(D.facing(V, w), "#c3cbe6") : p === D.SKE && D.men(V).some(x => x.s === s) ? shieldArc(D.men(V).find(x => x.s === s).face, "#c3cbe6") : HUNT && s === D.keep(V) && (D.keeper(V) || FLOOR().hunt.jailer) ? shieldArc(D.watch4(V)) : "", own = D.powerOf(p), daze = dazed(V, s);
    h += `<div data-p="${s}" class="${p <= 3 ? "hero" : "foe"}${daze ? " dazed" : ""}${aim.has(s) ? " aim" : ""}${held === s ? " holds" : ""}${s === me ? " up" : ""}${hound ? (hound.low && !daze ? " low" : "") + (side < 0 ? " left" : "") : ""}${red.has(s) ? " prey" : ""}${burns && s % WIDE === WIDE - 1 ? " flip" : ""}${RISE && p <= 3 && D.bones(V).some(x => x.s === s) ? " atop" : ""}${RISE && p <= 3 && D.pulled(V, p) ? " freed" : ""}" ${pos}>${img(side ? "hound-side" : picAt(V, s))}${shield}${V.chest === s ? img("chest", "bag") : ""}${w >= 0 ? lantern(D.facing(V, w)) + sign(V, w) : ""}${burns ? flame(burns) : D.doused(V, p) ? THING.torch.replace("<svg", '<svg class="flame out"') : own ? staff(Math.min(V.rest[p], own.recharge), `gem${s}`) : ""}${free && p === D.ARC && !burns && D.warm(V, s) && D.cells.some(t => (V.fire[t] === 200 || V.fire[t] === 201) && far(t, s) <= 5) ? HOTARROW : ""}${daze ? `<b class="daze">${daze}</b>` : ""}${hound?.low && !daze ? EYES : ""}${parted() && p > 3 && me >= 0 && V.b[me] <= 3 && M.has(s) ? HIT : ""}</div>`;
  }
  const walk = !step && guardOn(V, sel) >= 0 ? roundOf(guardOn(V, sel)) : null; if (W.next.length && !busy) h += `<svg class="next" viewBox="${VIEW()}">${W.next.map(arrow).join("")}</svg>`;
  if ((path || walk) && !busy) h = `<svg class="path" viewBox="${VIEW()}"><polyline points="${(walk ?? path).map(s => `${s % WIDE + .5},${(s / WIDE | 0) + .5}`).join(" ")}"/></svg>` + h;
  if (PATROL && !RISE && !won) { const seek = [...new Set(D.GUARDS.flatMap((_, i) => V.men[i * 6] >= 0 && lost(V, i) && V.men[i * 6] !== V.men[i * 6 + 5] ? [V.men[i * 6 + 5]] : []))]; // where they saw you last
    h = `<svg class="cones${$("men").querySelector(".cones.away") ? " back" : ""}" viewBox="${VIEW()}"><defs><radialGradient id="glow"><stop offset="0" stop-color="#ffdf94" stop-opacity=".62"/><stop offset=".35" stop-color="#ffc861" stop-opacity=".42"/><stop offset=".7" stop-color="#ffb347" stop-opacity=".24"/><stop offset="1" stop-color="#ff9d33" stop-opacity=".08"/></radialGradient><radialGradient id="core"><stop offset="0" stop-color="#fff6d8" stop-opacity=".6"/><stop offset=".3" stop-color="#ffe39a" stop-opacity=".34"/><stop offset="1" stop-color="#ffcf6e" stop-opacity="0"/></radialGradient><radialGradient id="halo"><stop offset="0" stop-color="#fff0bd" stop-opacity=".7"/><stop offset=".35" stop-color="#ffd47a" stop-opacity=".3"/><stop offset="1" stop-color="#ffb84d" stop-opacity="0"/></radialGradient><filter id="soft" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation=".17"/></filter><filter id="thin" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation=".07"/></filter></defs>${D.GUARDS.map((_, i) => cone(V, i)).join("")}${seek.map(s => `<circle class="seek" cx="${s % WIDE + .5}" cy="${(s / WIDE | 0) + .5}" r=".34"/>`).join("")}</svg>` + h; }
  if (HUNT) { $("board").classList.toggle("mended", crossable(V)); if (mended(V) && !crossable(V)) settle(); const w = D.walker(V); h = nightfall(V, won || busy) + (w >= 0 && !V.b[w] ? shape(w) : "") + h; }
  $("men").innerHTML = h;
  drawClock(); $("foes").textContent = HUNT ? D.hounds(V).length : D.cells.filter(s => V.b[s] > 3).length; if (HUNT) { $("foes").nextElementSibling.textContent = D.hounds(V).length === 1 ? "hound" : "hounds"; } if (QUEST.wide) follow();
  { const n = backsLeft(), few = Number.isFinite(n) && !step; $("back").disabled = !step && (!past.length || !n); $("back").classList.toggle("gone", !BACKS[level] && !step); $("left").textContent = few ? String(n) : ""; $("back").setAttribute("aria-label", few ? `Take back, ${n} left` : "Take back"); } $("danger").setAttribute("aria-pressed", danger); $("level").textContent = NAME[level];
  const p = me >= 0 ? V.b[me] : 0, w = p ? wordsFor(p) : WORDS[looking ?? FIRST], carrying = p && held === me, daze = p ? dazed(V, me) : 0;
  const other = p > 3 && RISE && D.was(V, me), pic = p ? picAt(V, me) : looking ?? FIRST, short = other ? w.turned.short : !p && RISE && pic === "door" ? D.held(V) ? toPull(V).length ? `Still to pull: ${toPull(V).map(nameOf).join(" and ")}. End a turn on a stone square.` : "All three chains are pulled." : w.short : RISE && p && p <= 3 && D.pulled(V, p) ? w.freed : p === D.WAR && (ESCAPE && !armed(V) || HUNT && !D.bears(V)) ? w.bare : !p && crossable(V) && w.mended ? w.mended : !p && looking === "torch" && w.cold && D.wind(V) && !mended(V) ? w.cold : !p && HUNT && pic === "torch" && w.burns && fuel(V) && D.TORCHES.some(t => D.torch(V, t) >= 0) ? w.burns.replace("$N", turnsOf(fuel(V))) : !p && parted() && pic === "torch" && w.final && D.TORCHES.every(t => D.torch(V, t) < 0) ? fuel(V) ? w.final[0].replace("$N", turnsOf(fuel(V))) : w.final[1] : p === D.HOUND && D.hounds(V).find(x => x.s === me)?.low ? w.low  : p === D.ARC && !step && !busy && worded() && kindling().length ? "Fire beside her, so her arrow burns. Tap what should burn." : guardOn(V, me) >= 0 && lost(V, guardOn(V, me)) ? w.search : guardOn(V, me) >= 0 && after(guardOn(V, me)) ? w.hunt : w.short;
  $("info").innerHTML = `${face(pic) || (ESCAPE && pic === "door" ? `<span class="thingpic gate"></span>` : "<span></span>")}<div><b>${other ? "Turned " : p > 7 ? "Raised " : ""}${other ? nameOf(other) : w.name}${carrying ? " with the chest" : ""}</b><span>${carrying ? "1 square a turn, any way. No powers while its hands are full." : D.lamp(V, p) ? !step && !busy && worded() && toLight(me).some(n => !D.wood(G, D.dec(n).to)) ? "Tap the brush to set it on fire." : `1 square a turn. ${turnsOf(D.lamp(V, p))} of light.` : HUNT && p && p <= 3 && D.stood(V) === me ? `Taking the torch up takes a turn.` : daze ? `Stunned for ${daze} more turn${daze === 1 ? "" : "s"}. You can still take it.` : short}</span></div>${MORE}`;
  drawPower(me); $("info").dataset.card = p ? PIC[D.kindOf(p)] : looking ?? FIRST;
  if (lesson) return drawLesson(); music(stage()); if (!won && !busy && !step) hinting = news === idle() && !!tellHint(); if (!won && !busy) $("say").textContent = step ? "Second step, or tap the Warrior to stay" : news === idle() && (tellHint() || tellPower() || tellRounds()) || news;
}
let news = "";
/** The story cards of this game: the ones it has had, the ones a turn brought that are still to come, and when the last one was. */
let heardOf = new Set(), due = [], lastCard = -9;
/** Who has fallen, as the cards call them. */
const lostOnes = () => ["warrior", "princess", "wizard"].filter((_, i) => !(G.out >> i + 1 & 1) && !D.cells.some(s => G.b[s] === i + 1));
/** Cards are never two turns in a row, so this is false right after some. */
const breath = () => past.length - lastCard >= 4;
const lichStands = () => D.cells.some(s => G.b[s] === D.LICH);
async function story(id, everybody) {
  heardOf.add(id); due = due.filter(x => x !== id); const cards = [...(id === "won" && TALE?.fell && !heardOf.has("fell") ? [...(lichStands() ? cardsFor(TALE.behind, lostOnes()) : []), ...cardsFor(TALE.fell, lostOnes())] : []), ...cardsFor(TALE?.[id], everybody ? [] : lostOnes())]; keep();
  if (cards.length) { lastCard = past.length; await cardScene(cards); }
}
const wants = id => { if (TALE?.[id] && !heardOf.has(id) && !due.includes(id)) due.push(id); };
/** 1 on the way in, 2 with the chest lifted, 3 once the dragon is there, 0 when it's over. */
/** How long the longest burning torch in anybody's hand still burns. */
const fuel = V => Math.max(...[1, 2, 3].map(p => D.lamp(V, p)));
/** The first torch is nearly out. */
const dying = V => [1, 2, 3].some(p => D.lamp(V, p) > 0 && D.lamp(V, p) <= 4);
/** The heroes who still have to pull a chain, and what's left to do in a few words. */
const toPull = V => [D.WAR, D.ARC, D.WIZ].filter(p => !D.pulled(V, p)), needs = V => { const l = toPull(V); return l.length === 1 ? `Only your ${nameOf(l[0])} still has to pull` : `${l.length} chains to go`; };
/** The Archer is the king's daughter. */
const them = p => p === D.ARC ? "her" : "him", they = p => p === D.ARC ? "She" : "He";
/** Who lies on s, for somebody who can't see the board. */
const bonesAt = (V, s) => { const b = D.bones(V).filter(x => x.s === s); return b.length ? `, bones, ${b[0].held ? "held down" : `up in ${turnsOf(b[0].n)}`}` : ""; };
/** The bones on s with their number. It turns blue while a hero stands on them, and red when he's up after your next move. More than one can lie there: the next to get up counts. */
function fallen(V, s) {
  const all = D.bones(V).filter(x => x.s === s), b = all.reduce((a, x) => x.n < a.n ? x : a), mine = all.find(x => x.who);
  return `<div class="bones${b.held ? " held" : b.n <= 1 && !V.b[s] ? " soon" : ""}${mine ? " mine" : ""}${V.b[s] ? " under" : ""}" data-thing="bones" data-n="${b.n}" style="left:${s % WIDE * CELL}%;top:${(s / WIDE | 0) * 100 / ROWS()}%">${mine && !V.b[s] ? img(PIC[mine.who], "soul") : ""}${THING.bones}<b>${b.n || 1}</b></div>`;
}
/** How far the bars are up, and who pulled which chain. */
function opened(V) { $("board").style.setProperty("--open", D.held(V) / 3); $("floor").querySelectorAll(".chain").forEach((e, i) => hang(e, [D.WAR, D.ARC, D.WIZ].find(p => D.chain(V, p) === i))); }
/** A chain that hero p pulled, or one that still hangs there. */
function hang(e, p) { e.classList.toggle("on", !!p); if (p) e.querySelector("image").setAttribute("href", HOST.art[["war-sword", "arc", "wiz"][p - 1]]); }
/** The first line of a turn at the gate: danger, then what counts. */
function idleGate() {
  const hit = [...D.threats(G)].sort((a, b) => D.pulled(G, G.b[a]) - D.pulled(G, G.b[b])), p = hit.length ? G.b[hit[0]] : 0, soon = D.bones(G).filter(b => !G.b[b.s] && b.n <= 1);
  if (p) return D.pulled(G, p) ? `They can take your ${nameOf(p)}, but ${they(p).toLowerCase()}'s pulled a chain` : `They can take your ${nameOf(p)}! Move ${them(p)}, or stop them`;
  if (!past.length) return `${CLOCK[level] ? `${CLOCK[level] / 60} minutes. ` : ""}Each hero has to pull a chain at the gate`;
  if (soon.length) return soon[0].who ? `Your ${nameOf(soon[0].who)} gets up against you after this move` : soon.length > 1 ? `${soon.length} of them get up after this move` : "One of them gets up after this move";
  return D.held(G) ? needs(G) : "Get your heroes to the gate, one by one";
}
/** The Wizard's light mends the bridge far up the road, where nobody can see it. So the board shows it broken, and says nothing, until it's in view (or a hero gets near): then it's mended in front of them, and only then come the words. */
const crossable = V => mended(V) && heardOf.has("bridge");
const spanned = () => { const v = $("view"), u = v ? v.scrollHeight / ROWS() : 0, r = D.cells.filter(s => FLOOR().map[s / WIDE | 0][s % WIDE] === "=").map(s => s / WIDE | 0); return r.length > 0 && u > 0 && Math.min(...r) * u >= v.scrollTop - 4 && (Math.max(...r) + 1) * u <= v.scrollTop + v.clientHeight + 4; };
const unspanned = () => HUNT && mended(G) && !heardOf.has("bridge") && !lesson && !D.over(G);
let settling; function settle(ms = 350) { clearTimeout(settling); settling = setTimeout(() => { if (unspanned() && !busy && !due.length && $("scene").hidden && !$("over").innerHTML && spanned()) $("toast")?.classList.contains("on") ? settle(500) : mend(); }, ms); }
/** The bridge is in view: the light runs over it, then the words. */
async function mend() { const mine = run; heardOf.add("bridge"); keep(); $("board").classList.add("mended", "mending"); hear("light-rise", .4, 1.4); await wait(1000); $("board").classList.remove("mending"); if (mine !== run || !crossable(G)) return; toast(SAY.bridge); if (!busy) { news = idle(); $("say").textContent = news; } }
const stage = () => done() ? 0 : RISE ? D.held(G) > 1 ? 3 : D.held(G) || [...D.threats(G)].length || D.bones(G).some(b => b.who) || D.cells.some(s => D.was(G, s)) ? 2 : 1 : HUNT ? mended(G) ? 3 : parted() ? lastStand(G) && D.dark(G) ? 0 : D.dark(G) || dying(G) || lastStand(G) ? 2 : 1 : D.dark(G) ? 0 : dying(G) ? 2 : 1 : PATROL ? D.GUARDS.some((_, i) => G.men[i * 6] >= 0 && after(i)) ? 2 : 1 : !G.lifted ? 1 : G.lifted <= GUEST.after ? 2 : 3;
/** The same on the run from a pack. */
function idleHunt() {
  if (parted()) return idleParts();
  const at = [...D.threats(G)], hit = at.map(s => nameOf(G.b[s])), low = D.hounds(G).some(x => x.low && !G.stun[x.s]), burns = [1, 2, 3].map(p => D.lamp(G, p)), most = Math.max(...burns);
  if (hit.length && D.catches(G).includes(at[0])) return `The fire reaches your ${hit[0]} next! Move ${them(G.b[at[0]])}`;
  if (D.dark(G)) return hit.length > 1 ? "They're all around you" : hit.length ? `It's dark, and they have your ${hit[0]}` : "It's dark";
  if (hit.length) return D.spear(G).includes(at[0]) ? `The jailer can strike your ${hit[0]}! Move ${them(G.b[at[0]])}` : D.bolt(G).includes(at[0]) ? `The Crossbowman can shoot your ${hit[0]}` : `Your ${hit[0]} is in danger! Move ${them(G.b[at[0]])} or bring light`; // torchlight only stops the hounds
  if (!past.length) return `${CLOCK[level] ? `${CLOCK[level] / 60} minutes. ` : ""}The hounds are coming. Take the torch`;
  if (!mended(G)) {
    if (!most) return "Take the torch, or the hounds will get you";
    const holds = D.cells.find(s => G.b[s] && G.b[s] <= 3 && D.lamp(G, G.b[s])), shut = D.cells.filter(s => dryAt(G, s) === "brush"), burns2 = D.cells.some(s => D.burning(G, s));
    if (burns2 && D.torch(G, D.NEXT) >= 0 && most > 4) return D.cells.some(s => G.b[s] && G.b[s] <= 3 && dryAt(G, s) === "grass") ? "The fire is spreading. Get off the brush" : `Let the fire burn down. ${turnsOf(Math.min(most, FLOOR().hunt.fuel))} of light left`;
    if (!burns2 && shut.length > 4 && shut.some(s => far(s, holds) <= 3)) return toLight(holds).length ? `Set the brush on fire! ${turnsOf(Math.min(most, FLOOR().hunt.fuel))} of light left` : "Dry brush blocks the way. Fire will clear it";
    if (D.torch(G, D.NEXT) >= 0) return most <= 4 ? `Hurry to the next torch! Yours goes out in ${turnsOf(most)}` : `Get to the next torch! ${Math.min(most, FLOOR().hunt.fuel)} turns of light left`;
    return most <= 4 ? `Hurry up the road! Your torch goes out in ${turnsOf(most)}` : `Both of you, up the road! ${Math.min(most, FLOOR().hunt.fuel)} turns of light left`;
  }
  const here = D.cells.filter(s => G.b[s] && G.b[s] <= 3), near = here.reduce((a, b) => far(D.keep(G), a) <= far(D.keep(G), b) ? a : b, here[0]), bank = Math.max(...here.map(s => D.dist[D.DOOR][s])) <= 8, left = D.TORCHES.some(t => D.torch(G, t) >= 0);
  if (here.length === 1) return "Now bring the Wizard across";
  if (bank && D.bears(G) && crossable(G)) return G.b[D.DOOR] === D.BOW ? "Across the bridge! The shield first, the Wizard last" : "The Crossbowman is gone. Get across!";
  if (low) return "A hound is ready to jump. Stay out of the red";
  if (!most) return left ? "It's dark. Get to the next torch" : "No torches left. Run!";
  if (most <= 3) return `The torch goes out in ${turnsOf(most)}${left ? ". Where's the next one?" : ""}`;
  if (!D.bears(G) && D.keep(G) === D.KEEP && far(D.KEEP, near) > 4 && !heardOf.has("shield")) return left ? "Run for the next torch" : "Keep going up the road"; // they haven't seen the jailer yet
  return D.bears(G) ? crossable(G) ? "You have your shield. On to the bridge" : "You have your shield. Keep going up the road" : D.keep(G) >= 0 ? far(D.keep(G), near) <= 4 ? "One of you draws him, another gets around him" : "The jailer has your shield, and he's coming" : "Your shield is on the road. Get the Warrior to it";
}
/** The first line of a turn on a road in parts: danger, then what this part is about. It never says when to shoot or what to burn first. */
function idleParts() {
  const at = [...D.threats(G)], hit = at.map(s => nameOf(G.b[s])), most = Math.max(...[1, 2, 3].map(p => D.lamp(G, p))), who = p => D.cells.find(s => G.b[s] === p), rowOf = s => s / WIDE | 0, light = most ? `. ${turnsOf(most)} of light left` : "", men = D.men(G), fire = D.cells.some(s => D.burning(G, s));
  if (hit.length && D.catches(G).includes(at[0])) return `The fire reaches your ${hit[0]} next! Move ${them(G.b[at[0]])}`;
  if (hit.length) return hit.length > 1 ? "They can take either of you!" : men.some(x => D.near[x.s].some((t, d) => d & 1 && t === at[0])) ? `A skeleton can strike your ${hit[0]}! Move ${them(G.b[at[0]])}` : `Your ${hit[0]} is in danger! Move ${them(G.b[at[0]])}${most ? " or bring light" : ""}`;
  if (!past.length) return "The hounds are coming. Take the torch"; const part = FLOOR().hunt.parts[D.part(G)].is, apart = most && far(who(D.WAR), who(D.ARC)) > 2 && [D.WAR, D.ARC].some(p => !D.lit(G, who(p)));
  if (part === "walk") return !most ? D.torch(G, D.order()[0]) >= 0 ? "Take the torch, or the hounds will get you" : "It's dark. Run for the next torch!" : most <= 5 ? `Hurry to the next torch! Yours goes out in ${turnsOf(most)}` : apart ? worded() ? "Too far apart. Stay together in the light" : `Your ${nameOf(D.lit(G, who(D.WAR)) ? D.ARC : D.WAR)} is out in the dark${light}` : `Up to the next torch${worded() ? ". Stay in the light" : ""}${light}`;
  if (part === "brush") {
    const near = FLOOR().hunt.parts[D.part(G)].row, plank = D.cells.find(s => D.wood(G, s) && rowOf(s) > near), over = [D.WAR, D.ARC].every(p => rowOf(who(p)) < rowOf(plank ?? 0)), ahead = Math.max(...[D.WAR, D.ARC].map(p => rowOf(who(p)))) > Math.min(...D.cells.filter(s => dryAt(G, s) === "grass" && rowOf(s) > 28).map(rowOf));
    if (plank !== undefined && !worded()) return over ? `They can still follow you over that footbridge${light}` : `The pack is right behind you!${light}`;
    if (plank !== undefined) return over ? most && beside(plank) ? sel >= 0 && G.b[sel] && toLight(sel).length ? "Tap Burn, and the pack can't follow you" : `Burn the footbridge! Tap your ${nameOf(D.lamp(G, D.WAR) ? D.WAR : D.ARC)}, then Burn` : most ? "They'll follow you over. Go back with the torch and burn the footbridge" : "They'll follow you over that footbridge" : "The pack is right behind you! Get over the footbridge";
    const far1 = worded() && !fire && D.order().filter(t => D.torch(G, t) >= 0)[0], one = far1 && [D.WAR, D.ARC].find(p => far(who(p), far1) <= 2), other = one === D.WAR ? D.ARC : D.WAR; if (one && far(who(other), far1) > 2) return `Wait for your ${nameOf(other)}. The torch burns once you take it`;
    if (fire) return worded() ? `Let it burn down${light}` : `It's burning${light}`; if (!ahead) return `Up to the torch!${light}`;
    if (!worded()) return most ? `A fallen tree blocks the road. Get around through the brush${light}` : D.stood(G) >= 0 ? `Your torch stands in the ground. ${turnsOf(D.stays(G))} left` : "It's dark"; return kindling().length ? "There's fire beside the Princess, so her arrow burns" : most ? `They're in the brush ahead of you. Clear a path with fire${light}` : D.cells.some(s => D.glows(G, s)) ? "Glowing ash keeps them off, and lights an arrow" : "It's dark. You need fire";
  }
  if (part === "road") return `Follow the road${light}`;
  if (part === "men") {
    if (men.length) return fire ? "The brush is burning!" : !worded() ? "The skeletons are coming" : men.some(x => G.fire[x.s] === 201) ? "They're in the brush. Pick your moment" : "Keep the hounds off the Princess. The torch is hers";
    return D.THINGS.some((t, i) => t.ashes && !D.has(G, i) && !D.hidden(G, i)) ? "Something shines in the ashes" : D.hounds(G).length ? D.hounds(G).some(x => rowOf(x.s) < Math.min(rowOf(who(D.WAR)), rowOf(who(D.ARC)))) ? D.hounds(G).length > 1 ? "Hounds in front and behind!" : "A hound is coming at you!" : "Hounds behind you!" : "The way is clear. On to the last torch, both of you";
  }
  return most ? worded() ? `The bridge is broken. Kill what you can while there's light. ${turnsOf(most)}` : `The bridge is broken${light}` : D.night(G) > FLOOR().hunt.parts[D.part(G)].rounds ? "They're all around you" : "It's dark. Hold on!";
}
/** The same for a quest where everybody has to get out. */
function idleEscape() {
  if (HUNT) return idleHunt(); if (RISE) return idleGate();
  const T = D.THINGS, got = f => T.every((t, i) => !t[f] || D.has(G, i)), has = is => T.every((t, i) => t.is !== is || D.has(G, i)), clock = !past.length && CLOCK[level] ? `${CLOCK[level] / 60} minutes. ` : "";
  if (G.out) return `Your ${nameOf(G.out >> D.WAR & 1 ? D.WAR : D.ARC)} is out. Now get the ${nameOf(G.out >> D.WAR & 1 ? D.ARC : D.WAR)} to the gate`;
  const key = has("key");
  if (!has("bar")) return `${clock}Take the loose bar in your cell`;
  if (!has("lock")) return "Pry your door open when the moment is right";
  if (!got("frees")) return key ? got("arms") ? "Now free the Princess. Step on her door" : "You have the key. The Princess first, or your sword?" : got("arms") ? "Now get the key to the Princess's cell" : "Your sword first, or the key?";
  if (!got("arms")) return "Now get your sword. The gate won't open without it";
  return "Get both of you out of the gate";
}
const idle = () => { if (ESCAPE) return idleEscape(); const c = D.carrier(G), wyrm = D.cells.some(s => G.b[s] === D.DRA); if (c >= 0) return G.b[c] <= 3 ? `Your ${nameOf(G.b[c])} has the chest. ${stage() === 2 ? "Something is coming" : wyrm ? "Get past the dragon!" : "Back to the door!"}` : `The ${nameOf(G.b[c])} is carrying the chest back`; return G.chest !== D.HOME ? "The chest is on the floor. Get it first!" : past.length ? "Your turn" : CLOCK[level] ? `You have ${CLOCK[level] / 60} minutes. Get the chest and bring it back` : "Get the chest and bring it back to the door"; };

// ---- The view on a road that's longer than the screen. It follows your heroes, and you can slide it with a finger to look around. ----
/** Slides the view so that square s is on the screen. */
function look(s) { const v = $("view"); if (!v) return; const u = v.scrollHeight / ROWS(), y = (s / WIDE | 0) * u; if (y < v.scrollTop + u || y > v.scrollTop + v.clientHeight - 2 * u) glide(y - v.clientHeight / 2); }
function glide(y) { const v = $("view"), to = Math.max(0, Math.min(v.scrollHeight - v.clientHeight, y)); if (Math.abs(v.scrollTop - to) > 2) v.scrollTo({ top: to, behavior: calm || glide.jump ? "instant" : "smooth" }); glide.jump = false; }
/** After a move: everybody on the screen if they fit, with a few squares behind the last one, where the hounds come from. Too far apart: whoever moved last. */
let seenAt = ""; function follow() {
  const v = $("view"); if (!v || busy) return; const V = shown(), here = D.cells.filter(s => V.b[s] && V.b[s] <= 3), now = here.join() + past.length + ROWS() + D.walker(V); edges(); if (now === seenAt || !here.length || !v.clientHeight) return; seenAt = now;
  const u = v.scrollHeight / ROWS(), rows = v.clientHeight / u, r = here.map(s => s / WIDE | 0), low = Math.max(...r), w = D.walker(V) / WIDE | 0, top = w > 0 && low - w + 2 <= rows ? Math.min(w, ...r) : Math.min(...r), last = trail.map(t => t[0]).filter(s => here.includes(s)).at(-1);
  if (low - top + 2 <= rows) glide(Math.min(low + Math.min(3, rows - (low - top) - 1) + 1 - rows, top - 1) * u + (low === ROWS() ? u : 0)); else glide(((last ?? here[0]) / WIDE | 0) * u - v.clientHeight / 2 + u / 2);
}
/** Before the first move: up the road to the next torch, and back. */
async function peek() {
  if (!HUNT || lesson || past.length || D.NEXT < 0) return; const mine = run; await wait(500); if (mine !== run || past.length || lesson || sel >= 0) return;
  $("say").textContent = "Get up here before your torch burns out"; look(D.NEXT); await wait(2600); if (mine !== run || past.length || lesson) return; seenAt = ""; follow(); $("say").textContent = news;
}
const POINTS = `<svg class="points" viewBox="0 0 24 24"><path d="M12 1.500 20.500 11h-5v11h-7V11h-5z"/></svg>`;
/** At the top and the bottom edge: who's outside the view. A tap slides there. */
function edges() {
  const v = $("view"), u = v.scrollHeight / ROWS(), V = shown(), to = HUNT && !mended(V) && !lesson && (fuel(V) > 0 || parted()) ? D.onward(V) : -1, lows = new Set(D.hounds(V).filter(x => x.low).map(x => x.s));
  { const m = $("beacon") ?? $("men").parentElement.appendChild(Object.assign(document.createElement("div"), { id: "beacon", innerHTML: POINTS })); m.hidden = to < 0 || D.torch(V, to) < 0; if (!m.hidden) { Object.assign(m.style, at(to)); m.className = ((to / WIDE | 0) - .45) * u < v.scrollTop ? "under" : ""; } } // in the view an arrow stands over it, or under it at the top edge
  for (const [id, out] of [["up", s => ((s / WIDE | 0) + .6) * u < v.scrollTop], ["down", s => ((s / WIDE | 0) + .4) * u > v.scrollTop + v.clientHeight]]) {
    const b = $(id), list = D.cells.filter(s => V.b[s] && s !== D.DOOR && s !== D.keep(V) && out(s)), jailer = D.keep(V) >= 0 && mended(V) && out(D.keep(V)), hounds = list.filter(s => RISE ? V.b[s] > 3 : V.b[s] === D.HOUND), foot = D.men(V).filter(x => out(x.s)).map(x => x.s), men = list.filter(s => V.b[s] <= 3), fire = (HUNT && !mended(V) ? [D.onward(V)] : D.TORCHES).filter(s => D.torch(V, s) >= 0 && out(s)).sort((a, c) => id === "up" ? c - a : a - c)[0]; b.hidden = !list.length && fire === undefined && !jailer || !!lesson; if (b.hidden) { b.dataset.of = ""; continue; }
    const html = men.map(s => img(PIC[V.b[s]])).join("") + (fire !== undefined ? THING.burning.replace("<svg", `<svg class="far-torch"`) + (id === "up" && !mended(V) && !men.length ? "<span>Next torch</span>" : "") : "") + (jailer ? img("ske") : "") + (foot.length ? `${img("ske")}<b>${foot.length}</b>` : "") + (hounds.length ? `${img(RISE ? "ske" : "hound")}<b>${hounds.length}</b>` : ""); b.classList.toggle("hot", hounds.some(s => lows.has(s))); b.dataset.s = men[0] ?? fire ?? (jailer ? D.keep(V) : foot[0] ?? hounds[0]);
    if (b.dataset.of !== html) { b.dataset.of = html; b.innerHTML = (id === "up" && fire !== undefined && !men.length ? POINTS : `<svg viewBox="0 0 24 24"><path d="${id === "up" ? "M5 15l7-7 7 7" : "M5 9l7 7 7-7"}"/></svg>`) + html; b.setAttribute("aria-label", `${men.length ? "A hero" : fire !== undefined ? "The next torch" : jailer ? "The jailer" : `${hounds.length} ${RISE ? "soldier" : "hound"}${hounds.length > 1 ? "s" : ""}`} further ${id}. Go there`); }
    const arrow = b.querySelector(".points"); if (arrow) { const a = arrow.parentElement.getBoundingClientRect(), f = $("floor").getBoundingClientRect(), x = a.left + 24, y = a.top + a.height / 2; arrow.style.rotate = `${Math.round(Math.atan2(f.left + (fire % WIDE + .5) * f.width / WIDE - x, y - f.top - ((fire / WIDE | 0) + .5) * f.height / ROWS()) * 180 / Math.PI)}deg`; } // it turns to where the torch lies
  }
}

// ---- Moving things ----
const wait = ms => new Promise(r => setTimeout(r, calm ? Math.min(ms, 60) : ms));
async function slide(el, from, to, ms) {
  if (!el) return; const a = at(from), b = at(to);
  if (!calm && el.animate) await el.animate([a, b], { duration: ms, easing: "ease-in-out", fill: "forwards" }).finished.catch(() => {});
  Object.assign(el.style, b);
}
const man = s => $("men").querySelector(`[data-p="${s}"]`);
function drop(s) { const e = man(s); if (e) { e.removeAttribute("data-p"); if (!calm && e.animate) e.animate([{ opacity: 1, scale: 1 }, { opacity: 0, scale: .6 }], { duration: 240, fill: "forwards" }); else e.remove(); } }
/** What it sounds like when somebody falls: a skeleton falls apart, everybody else is hit. */
function fell(p, how = "sword-hit") { const dead = D.kindOf(p) === D.SKE; hear(dead ? "bones-fall" : how, dead || how === "sword-hit" ? .4 : .36, vary()); }
/** A little higher or lower each time, because The Gate has dozens of these. */
let nth = 0; const vary = () => [1, .92, 1.07, .96, 1.12][nth++ % 5];
/** Shows a move on the board, starting from the square `from` (the Warrior may have taken a step already). */
async function show(m, from, slow) {
  if (m.kind === D.WAIT) return; const p = G.b[m.from], ms = slow ? 260 : 190, el = man(from); el?.classList.add("up");
  if (m.kind === D.SHOOT) {
    const fire = p === D.DRA, hot = HUNT && p === D.ARC && D.warm(G, m.from) && ["brush", "grass", "planks"].includes(dryAt(G, m.to)); if (hot) hear("torch-lit", .25); hear(fire ? "fire-breath" : "launch-arrow"); const f = document.createElement("div"); f.className = fire ? "ball" : "fly"; if (!fire) f.innerHTML = `<svg viewBox="0 0 24 24" style="rotate:${m.dir * 45}deg"><path d="M12 22V3M8 7l4-5 4 5M9 22l3-3 3 3" stroke-width="2.4"/></svg>`; if (HUNT && p === D.ARC && D.warm(G, m.from)) f.classList.add("hot"); Object.assign(f.style, at(m.from)); $("men").append(f);
    if (hot) look(m.to); await slide(f, m.from, m.to, 300); f.remove(); if (m.spares) return; if (hot) { if (G.b[m.to]) { drop(m.to); fell(G.b[m.to], "arrow-hit"); } $("men").querySelector(`[data-dry="${m.to}"]`)?.replaceWith(document.createRange().createContextualFragment(dryLand(m.to, "blaze"))); hear("fire", .42); return wait(360); } drop(m.to); if (fire) hear("hit-fire"); else fell(G.b[m.to], "arrow-hit"); return wait(200);
  }
  if (m.kind === D.BURST) return burstShow(m.from); if (m.kind === D.PASS && !G.b[m.to]) { look(m.to); $("men").querySelector(`[data-dry="${m.to}"]`)?.replaceWith(document.createRange().createContextualFragment(dryLand(m.to, "blaze"))); hear("fire", .42); return wait(420); }
  if (m.kind === D.PASS) { el?.querySelectorAll(".flame,.burns").forEach(x => x.remove()); hear("torch-lit", .3); return wait(160); } if (m.kind === D.LIFT) { hear("bones-rise", .5); return wait(380); } if (m.kind === D.PLANT) { hear("torch-lit", .3); return wait(160); }
  if (from === m.to) return; // the Warrior stays after one step
  const road = D.kindOf(p) === D.ASS ? D.road(G, D.enc(m.from, m.to, m.mid, m.kind, m.dir)) : m.mid >= 0 && from === m.from ? [from, m.mid, m.to] : [from, m.to];
  for (let i = 1; i < road.length; i++) {
    await slide(el, road[i - 1], road[i], ms); if (road.length > 3) await wait(70); // one step at a time, so you can see it goes around
    const last = i === road.length - 1, t = road[i]; if (t !== m.from && t !== from && G.b[t] && (last || D.kindOf(p) !== D.ASS)) { drop(t); fell(G.b[t]); if (!last) await wait(120); } else if (last) hear("move");
  }
}
/** What to say about a move, before it's played. */
function tell(m, g) {
  if (m.kind === D.PLANT) return D.lamp(g, g.b[m.from]) ? "The torch stands in the ground. It keeps nobody away there" : ""; if (m.kind === D.WAIT) return g.turn || PATROL ? !PATROL && D.cells.some(s => g.stun[s]) ? "Every enemy is stunned" : "" : "You had no move, so your turn went by"; const p = g.b[m.from], who = nameOf(p), hero = p <= 3, took = []; if (m.mid >= 0 && D.kindOf(p) !== D.ASS && g.b[m.mid]) took.push(g.b[m.mid]); if (m.kind !== D.LIFT && m.to !== m.from && g.b[m.to]) took.push(g.b[m.to]);
  if (D.wood(g, m.to) && (m.kind === D.PASS && !g.b[m.to] || m.kind === D.SHOOT && D.warm(g, m.from))) return "The bridge is burning. Nobody follows you over that"; if (m.kind === D.SHOOT && p === D.ARC && D.warm(g, m.from) && ["brush", "grass"].includes(dryAt(g, m.to))) return "The brush is burning! Keep off it"; if (m.kind === D.PASS && !g.b[m.to]) return "The brush is burning! Keep off it"; if (m.kind === D.PASS) return `Your ${nameOf(g.b[m.to])} has the torch now`;
  if (m.kind === D.BURST) { const n = D.lights(g, m.from).length, t = D.powerOf(p).turns; return `${n === 1 ? "The enemy is" : `${n} enemies are`} stunned for ${turnsOf(t)}`; }
  if (hero) return ""; if (m.kind === D.LIFT) return `The Necromancer raised ${g.dead[m.to] < 11 ? "your " : g.dead[m.to] === D.UASS ? "an " : "a "}${wordsFor(g.dead[m.to]).name}!`;
  const lost = took.map(q => nameOf(q)).join(" and "), had = D.carrier(g); const grabs = m.to === g.chest && m.to !== D.HOME;
  if (grabs && lost) return `The ${who} took your ${lost} and the chest!`; if (grabs) return `The ${who} grabbed the chest!`;
  if (had === m.from && m.to === D.HOME) return "The chest is back where it started"; return lost ? `The ${who} ${m.kind === D.SHOOT ? p === D.DRA ? "burned" : "shot" : "took"} your ${lost}` : "";
}
async function commit(n) {
  const mine = run, m = D.dec(n), from = step ? step.mid : m.from, slow = G.turn === 1; busy = true; const line = tell(m, G), back = D.cells.map(s => G.turn && G.rest[G.b[s]] === 1 && D.powerOf(G.b[s]) ? s : -1).find(s => s >= 0), mineBefore = D.carrier(G), hits = [];
  if (hinting && !slow) knowHint();
  if (step?.hit) hits.push(step.mid);
  if (m.mid >= 0 && D.kindOf(G.b[m.from]) !== D.ASS && G.b[m.mid]) hits.push(m.mid); if (m.kind !== D.LIFT && m.kind !== D.PASS && m.to !== m.from && G.b[m.to]) hits.push(m.to);
  sel = -1; passing = false; const was = step; step = null; for (const u of $("floor").querySelectorAll("u,.sel,.risk")) u.remove();
  if (m.kind === D.BURST || D.kindles(G, n) || parted() && m.kind === D.SHOOT) $("say").textContent = line;
  const lamps = [0, 1, 2, 3].map(p => D.lamp(G, p)), before = stage(), hadGot = G.got, moods = PATROL ? D.GUARDS.map((_, i) => lost(G, i) ? 9 : mood(G, i)) : [], pack = HUNT && slow ? D.hunt(D.clone(G), []) : null, dead = RISE && slow ? D.march(D.clone(G), []) : null, told = pack ? pack.find(x => x[0] === "guards")?.[1] ?? [] : PATROL && slow ? D.rounds(D.clone(G), []) : null, walked = m.kind === D.MOVE && D.kindOf(G.b[m.from]) === D.ASS ? D.road(G, n) : null; await (dead ? marched(dead) : pack ? chase(pack) : told ? patrol(told) : show(m, from, slow)); if (mine !== run) return; /* the level was started again meanwhile */ D.play(G, n); past.push(n); if (past.length === 1 && !used) send({ begun: true, level }); trail = m.kind === D.WAIT ? [] : m.kind === D.SHOOT || m.kind === D.BURST || m.kind === D.PASS ? [[m.from, "was"]] : [[m.from, "was"], [m.to, "was"]]; path = walked?.length > 2 ? walked : null; if (path) for (const s of path.slice(1, -1)) trail.push([s, "was"]); else if (m.mid >= 0) trail.push([m.mid, "was"]);
  if (PATROL && !HUNT && moods.some((was, i) => (was === D.ROUND || was === D.BACK) && after(i))) hear("spotted", .5);
  for (const s of new Set(hits)) { trail = trail.filter(t => t[0] !== s); trail.push([s, "hit"]); }
  if (told) for (const t of told) if (t[3] === 1 || t[3] === 2) trail.push([t[2], "hit"]);
  if (pack) { trail = []; for (const x of pack) if (x[3] === "took") trail.push([x[2], "hit"]); }
  if (dead) trail = dead.flatMap(x => x[0] === "step" ? [[x[1], "was"], [x[2], "was"]] : x[0] === "take" ? [[x[1], "was"], [x[2], "hit"]] : []);
  const c = D.carrier(G); if (c >= 0 && c !== mineBefore && mineBefore !== m.from) hear("sparkle");
  const ready = back !== undefined && D.powerOf(G.b[back]) && !G.rest[G.b[back]] ? `Your ${nameOf(G.b[back])}'s staff is ready again` : ""; if (ready) hear("sparkle", .3);
  news = line || ready || (pack ? barks(pack) : "") || (dead ? groans(dead) : "") || (PATROL && !(HUNT && (done() || pack?.some(x => x[0] === "light"))) ? heard(moods, told, hits.length > 0 && m.kind === D.MOVE || D.THINGS.some((t, j) => t.loud && D.has(G, j) && !(hadGot >> j & 1))) : "") || idle(); keep(); const now = stage();
  if (HUNT && !pack && m.kind === D.MOVE && D.TORCHES.includes(m.to) && D.lamp(G, G.b[m.to]) > (FLOOR().hunt.fuel ?? 0) && lamps[G.b[m.to]] < D.lamp(G, G.b[m.to])) hear("torch-lit", .42);
  if (HUNT && !pack && m.kind === D.MOVE && D.TORCHES.includes(m.to) && D.doused(G, G.b[m.to])) toast(SAY.dead);
  if (ESCAPE) { // something was picked up, or somebody is free
    const i = D.THINGS.findIndex((_, j) => D.has(G, j) && !(hadGot >> j & 1)), t = D.THINGS[i];
    if (t?.frees) { hear("sparkle"); toast(D.THINGS.every((_, i) => D.has(G, i)) ? SAY.freedLast : SAY.freed); wants("freed"); } else if (t?.arms && QUEST.faces) { draw(); await wait(200); lastCard = past.length; await armedScene(QUEST); } else if (t) { if (["shield", "sword", "bow", "bar"].includes(t.is)) hear("gear", .42); else hear("sparkle"); if (t.is === "shield") wants("found"); if (!due.includes("found")) toast(t.got ? t.got : t.arms ? "You have your sword. Now you can attack" : t.is === "key" ? "You have the key to the Princess's cell" : t.is === "bar" ? "Now you can pry your door open" : "Your door is open, and a guard heard it"); }
  }
  if (!PATROL && now === 2 && before === 1 || !PATROL && now === 3 && before < 3) { // a new stage of the story
    draw(); const guest = [...$("men").children].find(e => G.b[e.dataset.p] === D.DRA); if (now === 3 && guest) guest.style.visibility = "hidden";
    lastCard = past.length; await wait(250); if (now === 2) await liftedScene(QUEST); else { await landedScene(QUEST); if (guest) { guest.style.visibility = ""; guest.classList.add("lands"); hear("capture"); await wait(550); } }
  }
  const lit = pack?.find(x => x[0] === "light"); if (lit) await lightCame(lit);
  if (lit && parted()) { due = []; await hold(500); if (mine !== run) return; glide(0); await wait(500); await mend(); await hold(1500); if (mine !== run) return; await story("late", true); if (mine !== run) return; } // his bridge, and then he speaks. That was the level
  if (pack?.some(x => x[0] === "men")) { draw(); look(D.men(G)[2]?.s ?? D.men(G)[0].s); hear("bones-rise", .4); toast("Skeletons! They're coming down the path"); await wait(2100); if (mine !== run) return; seenAt = ""; }
  if (dead?.some(x => x[0] === "up" && !x[2])) wants("risen");
  if (HUNT && pack && TALE?.shield && !heardOf.has("shield") && breath() && !due.length && mended(G) && !D.over(G) && D.keeper(G) && (D.keep(G) !== D.KEEP || D.cells.some(s => G.b[s] === D.WAR && far(s, D.KEEP) <= 3))) { draw(); look(D.keep(G)); ping(D.keep(G)); await wait(900); wants("shield"); }
  else if (HUNT && pack?.some(x => x[0] === "march" && x[1] === D.KEEP) && !D.over(G)) { draw(); look(D.keep(G)); ping(D.keep(G)); toast("The jailer is coming for you"); await wait(1100); } // on later plays, without the card
  if (pack && unspanned() && D.cells.some(s => G.b[s] && G.b[s] <= 3 && D.dist[D.DOOR][s] <= 6)) { draw(); glide(0); await wait(700); if (mine !== run) return; await mend(); await wait(1200); if (mine !== run) return; seenAt = ""; } // before anybody can step on it, or the Crossbowman shoots along it
  if (parted() && pack && lastStand(G) && !D.over(G)) wants(D.dark(G) ? "dark" : "river"); // their backs to the water, then the last torch dies
  if (TALE?.fell && !lichStands()) wants("fell");
  if (due.length && !G.turn && !lesson && !D.over(G) && breath()) { // the turn is over, and what brought the card is on the board
    const id = due[0]; draw(); await wait(id === "late" ? 300 : 650); if (mine !== run) return; await story(id); if (mine !== run) return;
    if (id === "late") toast([1, 2].some(p => D.lamp(G, p)) ? SAY.again : SAY.next);
  }
  busy = false; draw(); showBurn();
  const end = D.over(G); if (end) { if (end > 0) won(); const shut = end < 0 && parted() && D.stuck(G) && !pack?.some(x => x[3] === "took") ? "stuck" : ""; $("say").textContent = end > 0 ? SAY.out ?? (ESCAPE ? "You're both out!" : "You're out!") : shut ? "There's no way on from here" : pack?.some(x => x[0] === "strike" && x[3] === "took") ? parted() ? "A skeleton got you" : "The jailer got you" : pack?.some(x => x[0] === "burn") ? "The fire got you" : SAY.caught ? SAY.caught : ESCAPE ? "You were caught" : D.outOfReach(G) ? "Nobody can get the chest anymore" : "Your heroes have fallen"; hear(end > 0 ? "sparkle" : "checkmate"); music(0); await wait(700); if (mine !== run || !D.over(G)) return; /* the last turn was taken back meanwhile */ if (end > 0 && TALE?.won) { await wait(500); await story("won", !TALE.won.without); if (mine !== run) return; } return ending(end, shut || (pack ? (pack.find(x => x[3] === "took")?.[0] ?? "guard").replace("strike", "guard") : told?.some(t => t[3] === 2)), pack?.find(x => x[3] === "took")?.[2]); }
  if (G.turn === 1) foes(); else { const all = D.moves(G); if (all.length === 1 && D.dec(all[0]).kind === D.WAIT) commit(all[0]); }
}

// ---- The enemies' turn ----
/** The soldiers' turn: one of them goes, or two, then whoever's number ran out gets up, and a hero at the gate pulls a chain. */
async function marched(told) {
  for (const [kind, a, b, who] of told) {
    if (kind === "step") { hear("move", .35); await slide(man(a), a, b, 250); const e = man(a); if (e) e.dataset.p = b; }
    if (kind === "take") { look(b); const e = man(a); e?.classList.add("up"); await slide(e, a, b, 260); drop(b); if (e) e.dataset.p = b; fell(G.b[b]); await wait(D.pulled(G, who) ? 260 : 500); }
    if (kind === "up") {
      const old = [...$("men").querySelectorAll(".bones")].find(e => e.style.left === at(a).left && e.style.top === at(a).top), e = document.createElement("div"); e.className = "foe rises"; e.dataset.p = a; e.innerHTML = img(TURNED[b] || "ske"); Object.assign(e.style, at(a)); old?.classList.add("gone"); $("men").append(e); hear("bones-rise", b ? .55 : .3, vary()); await wait(b ? 700 : 420);
    }
    if (kind === "pull") { hang($("floor").querySelectorAll(".chain")[who], b); $("board").style.setProperty("--open", $("floor").querySelectorAll(".chain.on").length / 3); man(a)?.classList.add("freed"); hear("chain", .5); if (!calm) $("app").classList.add("creaks"); await wait(620); $("app").classList.remove("creaks"); }
  }
}
/** What the soldiers just did, in one line. Danger comes first, and idle says that. */
function groans(told) {
  const took = told.find(x => x[0] === "take"); if (took) return `They took your ${nameOf(took[3])}! In ${FLOOR().rise.down} turns ${they(took[3]).toLowerCase()} gets up against you`;
  const mine = told.find(x => x[0] === "up" && x[2]); if (mine) return `Your ${nameOf(mine[2])} got up. ${they(mine[2])}'s one of them now`; if (D.threats(G).size) return "";
  const pull = told.find(x => x[0] === "pull"); if (pull) return `Your ${nameOf(pull[2])} pulled a chain. ${needs(G)}`;
  const n = told.filter(x => x[0] === "up").length; return n > 1 ? `${n} of them got up again` : n ? "One of them got up again" : "";
}
/** The guards take their steps all at once, then whoever reaches a hero takes him. */
async function patrol(told) {
  const els = new Map(); let steps = false; $("men").querySelector(".next")?.remove(); $("men").querySelector(".cones")?.classList.add("away");
  for (const [i, from, to, kind] of told) if (!els.has(i)) els.set(i, kind === 3 ? newcomer(i, from) : man(from));
  await Promise.all([...els].map(async ([i, el]) => { for (const [j, from, to, kind] of told) if (j === i) {
    if (kind === 0 || kind === 3) { steps = true; const l = el?.querySelector(".lamp"), d = D.near[from].indexOf(to); if (l && d >= 0 && !(d & 1) && !D.GUARDS[i].beam) l.style.cssText = lampStyle(d); await slide(el, from, to, 230); continue; }
    if (kind === 2) await show({ kind: D.SHOOT, from, to, dir: D.near[from].findIndex((_, d) => { for (let t = D.near[from][d]; t >= 0; t = D.near[t][d]) if (t === to) return true; return false; }) }, from); else { el?.classList.add("up"); await slide(el, from, to, 230); drop(to); fell(G.b[to]); }
  } }));
  if (steps) hear("move", .3);
}
/** The hounds are quiet hunters: one sound at a time, some turns apart, and never quite the same twice. Turns since any of them made a sound, and since this one did. */
const PITCH = [1, .87, 1.1, .94]; let lastDog = {}, dogs = 0;
function dog(name, vol, rest = 0, kind = name, own = 0) {
  const now = past.length >> 1, ago = k => now - (lastDog[k] ?? -99);
  if (ago("any") < rest || ago(kind) < own) return; lastDog.any = lastDog[kind] = now; hear(name, vol, PITCH[dogs++ % PITCH.length]);
}
const howl = () => dog("hound-howl", .5, 0, "pack");
/** The pack's turn: torches burn down, then every hound takes its step at once, and one that jumps at a hero stops the show. */
async function chase(told) {
  if (past.length < 3) lastDog = {}; let going = []; const falls = !parted() && told.some(x => x[0] === "eyes" || x[0] === "wind"), quiet = async () => { await Promise.all(going); going = []; };
  const mine = run; for (const [kind, from, to, what] of told) {
    if (mine !== run) return; // started again meanwhile: nothing here may move the view or anybody on the new board
    if (kind === "out") { const e = man(D.cells.find(s => G.b[s] === from)); e?.querySelectorAll(".flame,.burns").forEach(x => x.remove()); hear("torch-out", .6); if (lastStand(G) && !told.some(x => x[0] === "part")) { await quiet(); music(0); await wait(900); howl(); await wait(1100); } if (!falls) continue; }
    if (kind === "wind") { $("up").hidden = $("down").hidden = true; $("say").textContent = "The wind blew out every torch"; hear("torch-out", .8); $("men").querySelectorAll("[data-thing=torch] .fire,[data-thing=torch] .fire+path").forEach(x => x.remove()); }
    if (kind === "cold") { $("men").querySelector(".torch.mine")?.remove(); hear("torch-out", .4); continue; }
    if (kind === "wind" || kind === "out" && falls) { music(0); const n = $("men").querySelector(".nightfall"); n?.classList.add("black"); n?.querySelector(".dusk")?.removeAttribute("mask"); await wait(kind === "wind" ? 1100 : 500); continue; }
    if (kind === "spread") { for (const [list, is] of [[from, "blaze"], [to, ""]]) for (const s of list) $("men").querySelector(`[data-dry="${s}"]`)?.replaceWith(document.createRange().createContextualFragment(dryLand(s, is || burnt(s)))); if (from.length) { hear("fire", .3); await wait(320); } continue; }
    if (kind === "cool") { for (const s of from) $("men").querySelector(`[data-dry="${s}"]`)?.replaceWith(document.createRange().createContextualFragment(dryLand(s, "ash"))); continue; } if (kind === "part" || kind === "face") continue;
    if (kind === "ring") { await quiet(); music(0); $("men").querySelector(".nightfall")?.classList.add("black"); await wait(500); continue; }
    if (kind === "men") { const e = document.createElement("div"); e.className = "foe comes"; e.dataset.p = from; e.innerHTML = img("ske") + shieldArc(4, "#c3cbe6"); Object.assign(e.style, at(from)); $("men").append(e); continue; }
    if (kind === "burn") { look(to); drop(to); hear("hit-fire", .7); await wait(400); continue; }
    if (kind === "walk") { const el = $("men").querySelector(".shape"); if (el) going.push(slide(el, from, to, 420)); else if (from < 0) $("men").querySelector(".nightfall")?.insertAdjacentHTML("afterend", shape(to)); continue; }
    if (kind === "eyes") { await quiet(); const e = document.createElement("div"); e.className = "foe comes low"; e.dataset.p = from; e.innerHTML = img("hound") + EYES; Object.assign(e.style, at(from)); $("men").append(e); if (told.find(x => x[0] === "eyes")[1] === from) dog("hound-growl", .4); await wait(230); continue; }
    if (kind === "creep") { const el = man(from); if (el) { el.removeAttribute("data-p"); el.classList.remove("low"); el.querySelector(".eyes")?.remove(); going.push(slide(el, from, to, what ? 200 : 260).then(() => { el.dataset.p = to; })); } continue; }
    await quiet();
    if (kind === "gone") { drop(from); continue; }
    if (kind === "come") { const e = document.createElement("div"); e.className = "foe comes"; e.dataset.p = from; e.innerHTML = img("hound-side"); Object.assign(e.style, at(from)); $("men").append(e); lastDog.pack == null ? howl() : dog("hound-bark", .3, 4, "pack", 20); await wait(60); continue; }
    if (kind === "crouch") { man(from)?.classList.add("low"); if (!told.some(x => x[0] === "leap")) lastDog.pack == null ? howl() : dog("hound-growl", .42, 8); continue; }
    if (kind === "march") { const el = man(from), by = what ? man(to) : null; look(to); el?.classList.add("up"); await Promise.all([slide(el, from, to, 330), slide(by, to, from, 330)]); el?.classList.remove("up"); if (el) el.dataset.p = to; if (by) by.dataset.p = from; continue; }
    if (kind === "whistle") { const el = man(from); ping(from); hear("jailer-whistle", .4, PITCH[dogs++ % PITCH.length] ** .4); if (el?.animate && !calm) el.animate([{ scale: 1 }, { scale: 1.14 }, { scale: 1 }], { duration: 420 }); await wait(420); continue; }
    if (kind === "flee") { runOff(from); dog("hound-yelp", .45); await wait(500); continue; }
    if (kind === "light") return; if (kind === "turn") { hear("move", .4); continue; }
    if (kind === "bolt") await show({ kind: D.SHOOT, from, to, dir: 4, spares: true }, from);
    else { look(to); if (kind === "leap") dog("hound-snarl", .65); const el = man(from); if (el?.animate && !calm) { const x = (to % WIDE - from % WIDE) * 78, y = ((to / WIDE | 0) - (from / WIDE | 0)) * 78; el.classList.add("up"); if (what === "saved") { await el.animate([{ translate: "0 0", scale: 1 }, { translate: `${x * .55}% ${y * .55 - 34}%`, scale: 1.25 }], { duration: 300, easing: "ease-in", fill: "forwards" }).finished.catch(() => {}); return; } await el.animate([{ translate: "0 0", scale: 1 }, { translate: `${x / 2}% ${y / 2 - 30}%`, scale: 1.2 }, { translate: `${x}% ${y}%`, scale: 1 }], { duration: 260, easing: "ease-in" }).finished.catch(() => {}); el.animate([{ translate: `${x}% ${y}%` }, { translate: "0 0" }], { duration: 220, easing: "ease-out" }); } }
    if (what === "blocked") { hear("shield-block", .45); ping(to); await wait(260); } else { if (kind === "leap") hear("hound-bite", .45); else fell(G.b[to], kind === "bolt" ? "arrow-hit" : "sword-hit"); drop(to); }
  }
  await quiet();
}
/** The hounds on these squares turn and run, away from the nearest hero and off the road. */
function runOff(list) {
  for (const s of list) { const el = man(s); if (!el) continue; el.removeAttribute("data-p"); el.classList.remove("low"); el.querySelector(".eyes")?.remove(); const h = D.cells.filter(t => G.b[t] && G.b[t] <= 3).sort((a, b) => far(a, s) - far(b, s))[0] ?? s, x = s % WIDE - h % WIDE, y = (s / WIDE | 0) - (h / WIDE | 0), l = Math.hypot(x, y) || 1; if (el.animate && !calm) el.animate([{ translate: "0 0", opacity: 1 }, { translate: `${x / l * 420}% ${y / l * 420}%`, opacity: 0 }], { duration: 800, easing: "ease-in", fill: "forwards" }); else el.remove(); }
}
/** The shield rings. */
function ping(s) { const e = document.createElement("div"); e.className = "ping"; Object.assign(e.style, at(s)); $("men").append(e); setTimeout(() => e.remove(), 500); }
/** What the pack just did, in one line. Danger comes first, and idle says that. */
function barks(told) {
  const charred = told.some(x => x[0] === "spread"); const shield = told.find(x => x[3] === "blocked"); if (shield) return shield[0] === "bolt" ? "The shield stopped the arrow" : "It jumped into the shield. It's stunned for 2 turns"; if (D.threats(G).size) return "";
  if (parted()) return bark2(told); if (told.some(x => x[0] === "flee")) return "The jailer is gone, and his hounds ran off"; if (told.some(x => x[0] === "whistle")) return D.keep(G) === D.KEEP && !heardOf.has("shield") ? "Somebody whistled up the road. Another hound is coming" : "He whistled. Another hound is coming";
  const out = told.find(x => x[0] === "out"); if (out) return `Your ${nameOf(out[1])}'s torch burned out`; if (charred) return told.some(x => x[0] === "gone") ? "The fire caught a hound" : ""; return told.some(x => x[0] === "creep" && x[3]) ? "The hound backed away from the light" : "";
}
/** The same on a road in parts. */
function bark2(told) {
  const n = told.filter(x => x[0] === "gone").length; if (n) return n > 1 ? `The fire caught ${n} of them` : "The fire caught one of them"; if (told.some(x => x[0] === "ring")) return "Eyes, all around you"; if (told.some(x => x[0] === "part")) return "";
  const out = told.find(x => x[0] === "out"); return out ? lastStand(G) ? "The last torch is out. Hold on" : `Your ${nameOf(out[1])}'s torch burned out` : "";
}
/** A pause that stays when motion is turned down: this light is worth waiting for. */
const hold = ms => new Promise(r => setTimeout(r, ms));
/** The light at the top of his staff: a point in the dark that grows, gathers itself, and then bursts over everything. */
const spark = (x, y, ms) => `<defs><radialGradient id="dawn"><stop offset="0" stop-color="#fff"/><stop offset=".1" stop-color="#eef8ff" stop-opacity=".95"/><stop offset=".32" stop-color="#a9d6ff" stop-opacity=".42"/><stop offset="1" stop-color="#5a9cff" stop-opacity="0"/></radialGradient></defs><g class="spark" style="--x:${x}px;--y:${y}px;--ms:${ms}ms"><circle class="halo" cx="${x}" cy="${y}" r="3.2" fill="url(#dawn)"/><path d="M${x - 1.5} ${y}L${x} ${y - .035}L${x + 1.5} ${y}L${x} ${y + .035}ZM${x} ${y - 1.5}L${x + .035} ${y}L${x} ${y + 1.5}L${x - .035} ${y}Z"/><circle class="point" cx="${x}" cy="${y}" r=".1"/></g>`;
/** A hound is in the air, and it goes black and silent. A light appears and grows, and flashes. From the fourth time on it takes half as long: some hounds are stunned, the rest run, and the torches burn again one after the other. */
async function lightCame([, held, wiz, stay, gone]) {
  $("toast")?.classList.remove("on"); $("say").textContent = ""; music(0); look(((held / WIDE | 0) + (wiz / WIDE | 0) >> 1) * WIDE + held % WIDE); const app = $("app"), mid = s => [s % WIDE + .5, (s / WIDE | 0) + .5];
  const night = document.createElementNS("http://www.w3.org/2000/svg", "svg"); night.setAttribute("viewBox", VIEW()); night.setAttribute("class", "blackout"); night.innerHTML = `<rect x="-1" y="-1" width="${WIDE + 2}" height="${ROWS() + 2}"/>`;
  app.classList.add("board-dark"); $("men").append(night); let again = calm; try { again ||= localStorage.getItem(`${SAVE}:met`) > 2; } catch {} const ms = again ? 1300 : 2000, x = wiz % WIDE + .86, y = (wiz / WIDE | 0) + .24;
  await hold(again ? 550 : 900); night.insertAdjacentHTML("beforeend", spark(x, y, ms)); hear("light-rise", .5, again ? 1.5 : 1); await hold(ms); $("men").querySelector(".shape")?.remove();
  const bloom = document.createElementNS("http://www.w3.org/2000/svg", "svg"); bloom.setAttribute("viewBox", VIEW()); bloom.setAttribute("class", "bloom"); bloom.innerHTML = `<circle cx="${x}" cy="${y}" r="16" style="--x:${x}px;--y:${y}px"/>`; $("men").append(bloom); if (!calm) await wait(130);
  const e = document.createElement("div"); e.className = "hero comes"; e.dataset.p = wiz; e.innerHTML = img("wiz"); Object.assign(e.style, at(wiz)); $("men").append(e);
  for (const s of [...stay, ...gone]) for (const a of man(s)?.getAnimations() ?? []) a.cancel();
  app.classList.remove("board-dark"); app.classList.add("flash"); night.classList.add("over"); hear("lightning", .6); dog("hound-yelp", .5);
  for (const s of gone) { const el = man(s), [x, y] = mid(s), [a, b] = mid(held), l = Math.hypot(x - a, y - b) || 1; el?.classList.remove("low"); el?.querySelector(".eyes")?.remove(); if (el?.animate && !calm) el.animate([{ translate: "0 0", opacity: 1 }, { translate: `${(x - a) / l * 420}% ${(y - b) / l * 420}%`, opacity: 0 }], { duration: 800, easing: "ease-in", fill: "forwards" }); }
  if (!calm) await wait(330); await burstShow(wiz); night.remove(); bloom.remove(); draw(); app.classList.remove("flash"); const fires = [...$("men").querySelectorAll("[data-thing=torch]")].reverse(); fires.forEach((f, i) => { f.style.animationDelay = `${i * 260}ms`; f.classList.add("found"); }); await wait(300 + fires.length * 260); wants("late");
  try { localStorage.setItem(`${SAVE}:met`, +(localStorage.getItem(`${SAVE}:met`) ?? 0) + 1); } catch {}
}
/** Somebody comes in by the gate to take over a round. */
function newcomer(i, s) { const e = document.createElement("div"); e.className = "foe"; e.innerHTML = img(PIC[D.GUARDS[i].p]); Object.assign(e.style, at(s)); $("men").append(e); return e; }
/** What changed with the guards, in one line. */
function heard(was, told, loud) {
  const now = D.GUARDS.map((_, i) => G.men[i * 6] < 0 ? -1 : lost(G, i) ? 9 : mood(G, i)), turned = m => now.some((x, i) => x === m && was[i] !== m);
  if (!told) { const i = now.findIndex((x, i) => x === D.NOTICED && was[i] !== x); if (i >= 0) toast(D.GUARDS[i].beam ? "The Crossbowman sees you" : G.men[i * 6 + 3] ? HUNT ? "The guard heard the fight" : "A guard heard that" : HUNT ? "The guard saw you in his light" : "A guard saw you in his light"); else if (turned(9) && !now.includes(D.CHASE) && !now.includes(D.NOTICED)) toast("You slipped out of his light"); else if (now.some((x, i) => x === D.CHASE && was[i] === 9)) toast("He found you again"); return ""; }
  const aims = now.findIndex((x, i) => x === D.CHASE && D.GUARDS[i].beam); if (aims >= 0) return now.some((x, i) => x === D.CHASE && D.GUARDS[i].beam && clear(G, i)) ? "He's aiming! Get out of his line" : "He's aiming, but a guard is in his way"; if (turned(D.CHASE)) return "He's after you! Get out of his light"; if (told.some(t => t[3] === 3)) return "A new guard came in by the gate";
  if (now.includes(9) && !now.includes(D.CHASE) && !now.includes(D.NOTICED)) { const i = now.indexOf(9); const loud = D.THINGS.some((t, j) => t.loud && D.has(G, j) && G.men[i * 6 + 5] === t.s); return looks(G, i) ? `He's looking around. ${looks(G, i)} more turn${looks(G, i) > 1 ? "s" : ""}` : loud ? "A guard is coming to your cell. Get out and hide" : "He can't see you. He's going to where he saw you last"; }
  if (turned(D.BACK) && !now.some((_, i) => now[i] >= 0 && after(i))) return "He gave up. He's going back to his round"; return "";
}
let worker = null; try { worker = new Worker(URL.createObjectURL(new Blob([HOST.engine], { type: "text/javascript" }))); worker.onerror = () => { worker = null; if (waiting) waiting(false); }; } catch {}
let waiting = null, asked = 0;
function ask() {
  if (PATROL) return Promise.resolve(D.moves(G)[0]);
  const job = { id: ++asked, quest: QUEST, moves: past, level }, here = () => new Promise(r => setTimeout(() => r(D.answer(QUEST, past, level)), 30));
  if (!worker) return here();
  return new Promise(r => { waiting = v => { waiting = null; r(v); }; worker.onmessage = e => { if (e.data.id === asked && waiting) waiting(e.data.move); }; worker.postMessage(job); const id = asked; setTimeout(() => { if (id === asked && waiting) { worker = null; waiting(false); } }, 7000); }).then(v => v === false ? here() : v);
}
async function foes() {
  const mine = ++run; busy = true; if (!PATROL) $("say").textContent = "The dungeon moves"; const [n] = await Promise.all([ask(), wait(PATROL ? 120 : 350)]);
  if (mine !== run) return; busy = false; commit(n);
}

// ---- Taps ----
$("floor").addEventListener("click", e => {
  if (skipTap) { skipTap = false; return; }
  const b = e.target.closest("button"); if (!b || busy) return; if (lesson) return learn(+(b.dataset.s ?? -1)); if (done()) return; if (tellRounds()) knowRounds();
  if (b.dataset.gate !== undefined && !step) { sel = -1; looking = "door"; return draw(); }
  if (b.dataset.stone !== undefined && !step) { const near = nearest(e); if (near < 0) { sel = -1; looking = "stone"; return draw(); } return tap(near); }
  let s = +b.dataset.s; const M = marks(), V = shown(), can = M.has(s) && G.b[sel] <= 3 || V.b[s] && V.b[s] <= 3;
  if (!can && !(V.b[s] > 3)) { const n = nearest(e); if (n >= 0) s = n; } tap(s); // a tap on an enemy is about him, never about the square beside him
});
/** Squares are small on a phone, so a tap just outside a lit square still counts. */
function nearest(e) {
  if (sel < 0 || G.b[sel] > 3 || !e.clientX) return -1; const box = $("floor").getBoundingClientRect(), u = box.width / WIDE, x = (e.clientX - box.left) / u - .5, y = (e.clientY - box.top) / u - .5;
  let best = -1, far = .72; for (const t of marks().keys()) { const d = Math.hypot(t % WIDE - x, (t / WIDE | 0) - y); if (d < far) { far = d; best = t; } } return best;
}
/** Why the Warrior can't take the enemy on s, when he looks close enough, or "". */
let refused = -1; function whyNot(s) {
  const V = shown(), from = step ? step.mid : sel, steps = step ? 1 : 2; if (sel < 0 || G.b[sel] !== D.WAR || !(V.b[s] > 3) || Math.max(Math.abs(s % WIDE - from % WIDE), Math.abs((s / WIDE | 0) - (from / WIDE | 0))) > steps || marks().has(s)) return "";
  const sword = ESCAPE ? D.THINGS.findIndex(t => t.arms) : -1; if (sword >= 0 && !D.has(G, sword)) return "He can't attack until he has his sword";
  if (HUNT && s === D.DOOR && !mended(V)) return "The bridge is broken";
  if (HUNT && s === D.keep(V) && (D.keeper(V) || FLOOR().hunt.jailer)) return "Your own shield stops you. Get beside him or behind him";
  if (D.dist[from][s] > steps) return "He's too many steps away. There's a wall between you";
  if (D.men(V).some(x => x.s === s)) return "His shield stops you from here. Get beside him or behind him"; if (guardOn(V, s) >= 0 ? QUEST.shields?.includes(V.b[s] === D.BOW ? "x" : "s") : D.kindOf(V.b[s]) === D.WAR) return "His shield stops you from here. Get beside him or behind him";
  return "You can't reach him from here this turn";
}
function tap(s) {
  const why = refused === s && !step ? "" : whyNot(s); refused = why ? s : -1; if (why) return toast(why); // tapping him again shows who he is
  if (step) {
    if (s === step.mid) return commit(step.stay);
    const n = step.next.find(x => D.dec(x).to === s); return n === undefined ? toast("Make the second step, or tap the Warrior to stay") : commit(n);
  }
  const torched = G.b[s] ? undefined : burnable(); if (torched !== undefined && D.dec(torched).to === s) return commit(torched);
  const M = marks(); if (sel >= 0 && M.has(s) && G.b[sel] <= 3) {
    const list = []; D.movesFrom(G, sel, list); if (passing) return commit(list.find(x => D.dec(x).kind === D.PASS && D.dec(x).to === s)); const go = list.filter(x => { const m = D.dec(x); return m.to === s && m.kind !== D.PLANT && (G.b[sel] !== D.WAR || m.mid < 0); })[0];
    if (!go) return commit(twoSteps(list).get(s)); const next = G.b[sel] === D.WAR ? list.filter(x => D.dec(x).mid === s) : []; if (!next.length) return commit(go); return firstStep(go, next, s);
  }
  looking = null; passing = false; const p = G.b[s]; if (p && D.burst(G, s) && sel !== s) knowPower();
  if (p) { sel = sel === s ? -1 : s; } else { sel = -1; looking = s === G.chest ? "chest" : s === D.DOOR || HUNT && D.isOpen(s) && (s / WIDE | 0) < 4 && !WORDS[dryAt(G, s)] || step1(s) && !bonesAt(G, s) ? "door" : RISE && bonesAt(G, s) ? "bones" : HUNT && (D.torch(G, s) >= 0 || D.stood(G) === s || cold(G, s)) ? "torch" : ["brush", "grass", "blaze", "ember", "planks", "stumps"].includes(dryAt(G, s)) ? dryAt(G, s) : thingAt(G, s)?.is ?? (ESCAPE && D.closed(G, true, s) ? D.THINGS.find((t, i) => t.cell === s && !D.has(G, i)) ? "cell" : "bar" : null); }
  draw();
}
/** A computer mouse can drag a hero. A finger still taps, then taps. */
const mouseDrag = e => e.pointerType === "mouse" && e.button === 0;
function squareAt(e) {
  const box = $("floor").getBoundingClientRect(), c = Math.floor((e.clientX - box.left) / box.width * WIDE), r = Math.floor((e.clientY - box.top) / box.height * ROWS());
  return c < 0 || r < 0 || c >= WIDE || r >= ROWS() ? -1 : r * WIDE + c;
}
function heroAt(s) {
  if (s < 0 || busy || lesson || done()) return -1;
  if (step) return s === step.mid ? s : -1;
  const p = shown().b[s]; return p && p <= 3 ? s : -1;
}
let haul = null, skipTap = false, ghost = null;
function carry(e) { if (ghost) { ghost.style.left = `${e.clientX}px`; ghost.style.top = `${e.clientY}px`; } }
function lift(e) {
  const pic = $("men").querySelector(`[data-p="${haul.from}"] img`); if (!pic) return;
  ghost = pic.cloneNode(); ghost.className = "drag-ghost"; ghost.draggable = false; document.body.append(ghost); carry(e);
  $("men").querySelector(`[data-p="${haul.from}"]`)?.classList.add("held-drag");
}
function dropGhost() { ghost?.remove(); ghost = null; $("men").querySelector(".held-drag")?.classList.remove("held-drag"); }
$("floor").addEventListener("pointerdown", e => {
  skipTap = false; if (!mouseDrag(e)) return; const s = heroAt(squareAt(e)); if (s < 0) return;
  haul = { id: e.pointerId, from: s, x: e.clientX, y: e.clientY, moved: false };
});
$("floor").addEventListener("pointermove", e => {
  if (!haul || e.pointerId !== haul.id) return;
  if (!haul.moved && Math.hypot(e.clientX - haul.x, e.clientY - haul.y) < 7) return;
  if (!haul.moved) {
    haul.moved = true; skipTap = true; try { $("floor").setPointerCapture(e.pointerId); } catch {}
    if (!step && sel !== haul.from) tap(haul.from); lift(e);
  }
  carry(e);
});
function endHaul(e) {
  if (!haul || (e && e.pointerId !== haul.id)) return; const h = haul; haul = null; dropGhost();
  if (!h.moved) return; skipTap = true; const s = squareAt(e); if (s >= 0 && s !== h.from) tap(s);
}
$("floor").addEventListener("pointerup", endHaul);
$("floor").addEventListener("pointercancel", e => { if (haul && e.pointerId === haul.id) { haul = null; dropGhost(); } });
async function firstStep(go, next, mid) {
  const m = D.dec(go), hit = !!G.b[mid], after = D.play(D.clone(G), go); busy = true; if (PATROL) D.GUARDS.forEach((_, i) => { if (after.men[i * 6] >= 0) after.men.set(G.men.subarray(i * 6, i * 6 + 6), i * 6); }); // halfway, the guards haven't seen anything yet
  for (const u of $("floor").querySelectorAll("u")) u.remove();
  await slide(man(sel), sel, mid, 170); if (hit) { drop(mid); fell(G.b[mid]); } else hear("move"); busy = false; step = { mid, next, stay: go, after, hit }; draw();
}
let toasting; function toast(t) { let e = $("toast"); if (!e) { e = document.createElement("div"); e.id = "toast"; e.setAttribute("role", "status"); document.body.append(e); } e.textContent = t; e.classList.add("on"); clearTimeout(toasting); toasting = setTimeout(() => e.classList.remove("on"), Math.max(2200, t.length * 55)); }
$("back").onclick = takeBack;
function takeBack() {
  if (step) { step = null; return draw(); } if (!past.length || !backsLeft() || left <= 0) return; used++; run++; asked++; busy = false;
  const list = past.slice(0, -1); replay(list); while (G.turn === 1 && past.length) replay(past.slice(0, -1)); if (HUNT && !mended(G)) heardOf.delete("bridge"); sel = -1; trail = []; path = null; news = idle(); keep(); draw();
}
$("danger").onclick = () => { danger = !danger; draw(); if (danger) toast(RISE ? "Red squares: a soldier can take you there next turn" : PATROL && stage() < 2 ? "No guard sees you now. Red squares show when one does" : "Red squares: an enemy can take you there next turn"); };
/** Where this game can go on from after a loss. Not on a level with a clock. */
const torches = () => !parted() || CLOCK[level] ? [] : D.restarts(past, QUEST, level);
/** Goes on from torch i. The game is as if everything after it never happened. */
const fallen2 = {}; function goOn(i) { const k = torches()[i] ?? 0; run++; asked++; busy = false; step = null; prize = null; replay(past.slice(0, k)); heardOf.delete("bridge"); due = []; sel = -1; trail = []; path = null; looking = null; glide.jump = true; seenAt = ""; news = idle(); keep(); draw(); if (G.turn === 1) foes(); }
/** Letting the guards take a step without you. */
function pause() { if (busy || lesson || done() || G.turn) return; if (step) return toast("Make the second step, or tap the Warrior to stay"); sel = -1; commit(D.moves(G).at(-1)); }
$("again").onclick = () => past.length ? sheet(`<div class="top"><h2>Restart the level?</h2></div><p>You go back to turn 1.</p><button class="btn main" data-do="new">Restart</button><button class="btn" data-do="close">Keep playing</button>`) : toast("You're already at the start");
$("info").onclick = () => card($("info").dataset.card); $("menu").onclick = menu; $("level").onclick = menu;

// ---- Sheets ----
const sheet = (html, cls = "") => { $("over").innerHTML = `<div class="sheet ${cls}" role="dialog" aria-modal="true">${html}</div>`; send({ open: !cls }); $("over").querySelector("[autofocus]")?.focus({ preventScroll: true }); };
const close = () => { $("over").innerHTML = ""; send({ open: false }); };
$("over").addEventListener("click", e => {
  if (e.target === $("over")) { if (!$("over").querySelector(".end")) close(); return; } if (e.target.closest("[data-flip]")) SOUND.open = true; const b = e.target.closest("[data-do]"); if (!b) return; const [a, v] = b.dataset.do.split(":");
  if (a === "close") close(); if (a === "new") { close(); fresh(); } if (a === "back") { close(); takeBack(); } if (a === "torch") { close(); goOn(+v); } if (a === "card") card(v, true); if (a === "guide") guide(); if (a === "intro") { close(); startLesson(); } if (a === "film") { close(); watchOpening(); } if (a === "menu") menu();
  if (a === "level") { if ((CLOCK[v] || PATROL) && v !== level && past.length) { if (!done()) return fromStart(v); if (PATROL) { close(); level = v; return fresh(); } } setLevel(v); menu(); } if (a === "over") { close(); level = v; fresh(); } if (a === "records") sheet(recordSheet()); if (a === "redo") { close(); $("again").onclick(); } if (a === "badge") send({ badge: true }); if (a === "on") send({ on: true }); if (a === "share") send({ share: level }); if (a === "like") send({ like: true }); if (a === "talk") send({ talk: true }); if (a === "again") { prize = { state: "saving" }; showPrize(); send({ again: true }); }
});
addEventListener("keydown", e => { if (e.key === "Escape" && !$("over").querySelector(".end")) close(); });
const NAME = { easy: "Easy", normal: "Medium", hard: "Hard", impossible: "Impossible" }, CHEST = QUEST.prizes ?? { easy: "Wood chest", normal: "Silver chest", hard: "Gold chest", impossible: "Crystal chest" };
const TIMED = l => `There are no take backs, and you have ${CLOCK[l] / 60} minutes for the whole raid. The clock runs only on your turns.`;
const LEVEL = QUEST.menu ?? { easy: "On Easy they miss a lot, and you can take back as often as you like.", normal: "On Medium they see your next move, but they slip now and then. The Assassin doesn't. You get 2 take backs a game.", hard: `On Hard they don't slip. ${TIMED("hard")}`, impossible: `On Impossible they look further ahead and don't slip. ${TIMED("impossible")}` };
function setLevel(v) { if (v === level) return; const over = done(); level = v; if (!over) wind(); if (!past.length) replay([]); news = past.length ? news : idle(); keep(); draw(); }
/** A level with a clock is played from turn 1, so nobody can think on Easy and finish on Hard. */
function fromStart(v) {
  const n = NAME[level], h = NAME[v];
  sheet(`<div class="top"><h2>Start over on ${h}?</h2></div><p>${PATROL ? `${h} is another puzzle, so it starts from turn 1${CLOCK[v] ? `, with ${CLOCK[v] / 60} minutes on the clock and no take backs` : ""}.` : `${h} is played from turn 1, with ${CLOCK[v] / 60} minutes on the clock and no take backs.`} The ${RUN} you're in now ends.</p><button class="btn main" data-do="over:${v}">Start over on ${h}</button><button class="btn" data-do="close">Keep playing on ${n}</button>`);
}
function menu() {
  sheet(`<div class="top"><h2>${done() ? "Menu" : "Paused"}</h2><button class="round" data-do="close" aria-label="Close"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18"/></svg></button></div>
  <p>${done() ? "" : Number.isFinite(left) ? `<b>The clock is stopped, with ${mmss(left)} left.</b> ` : "Your game is saved. "}${LEVEL[level]} Win to get the ${CHEST[level].toLowerCase()}.</p>${done() ? "" : `<button class="btn main" data-do="close">Keep playing</button>`}<div class="lv">${HOST.levels.map(l => `<button class="btn" data-do="level:${l}" aria-pressed="${l === level}">${NAME[l]}</button>`).join("")}</div>
  ${soundSwitches()}<div class="pair"><button class="btn" data-do="guide">How to play</button><button class="btn" data-do="records">Your records</button><button class="btn" data-do="redo">Restart</button><button class="btn" data-do="on">Back to the map</button></div>`);
}
/** Somebody who looks away from a running clock comes back to the pause menu, not to a clock that goes on at once. */
document.addEventListener("visibilitychange", () => { if (document.hidden && Number.isFinite(left) && past.length && !held && !lesson && !done() && $("scene").hidden && !$("over").innerHTML) menu(); });
const HERO = { W: "war", A: "arc", Z: "wiz" };
/** What a power does, in full, made from its numbers. */
const powerLines = w => [`${w.name}: instead of moving, its staff can light up. Every enemy it has in view up to ${w.range} squares away misses its next ${turnsOf(w.turns)}.`, "A stunned enemy can still be taken, and it guards nothing. The number on it is how many turns it still misses.", `Stone blocks the light, other pieces don't. Then the staff needs ${turnsOf(w.recharge)} to recharge, and the number beside it counts down.`];
const powerGuide = k => { const w = QUEST.powers[k]; return `<li>Your ${WORDS[HERO[k]].name}'s staff can stun every enemy in view up to ${w.range} squares away for ${turnsOf(w.turns)}. Tap the ${WORDS[HERO[k]].name}, then ${w.call}. It takes ${turnsOf(w.recharge)} to recharge.</li>`; };
function guide() {
  sheet(`<div class="top"><h2>How to play</h2></div>${QUEST.intro ? `<button class="btn" data-do="intro">${QUEST.opening ? "Practice the first steps" : "Play the intro"}</button>` : ""}${QUEST.opening && !calm ? `<button class="btn" data-do="film">Watch the opening</button>` : ""}<ul>${QUEST.guide ? [...QUEST.guide, ...HUNT && FLOOR().hunt.flame ? QUEST.dry.guide : [], ...met() ? QUEST.later ?? [] : []].map(l => `<li>${l}</li>`).join("") : `
  <li>Your three heroes start at the door. You move one of them, then one enemy moves.</li><li>Land on the chest to pick it up. The hero carrying it goes only 1 square a turn.</li>
  <li>If that hero is taken, the chest drops. Enemies can carry it back.</li><li>Lifting the chest wakes something up. Leave someone near the door.</li>${QUEST.powers ? Object.keys(QUEST.powers).map(k => powerGuide(k)).join("") : ""}<li>Bring the chest to the door to win. Lose all three heroes and it's over.</li><li>Tap any piece, friend or enemy, to see where it can go. Some move differently here than in other Prism Chess games. Squares shaded red are where an enemy can take you.</li><li>On a computer you can drag a hero to a square. A tap still works.</li><li>Tap the bar under the board for more.</li>`}</ul>
  <div class="who">${[...QUEST.who ?? ["war", "arc", "wiz", "ske", "nec", "ass", "lich", "chest"], ...HUNT && FLOOR().hunt.flame ? QUEST.dry.who : [], ...met() ? QUEST.whoLater ?? [] : []].map(k => `<button data-do="card:${k}">${face(k) || `<span class="thingpic gate"></span>`}${WORDS[k].name}</button>`).join("")}</div><button class="btn main" data-do="close">Back to the game</button>`);
}
/** A small open floor that shows where a piece goes and what it can take, worked out by the rules themselves. */
function reach(kind) {
  const p = PIC.indexOf(kind); if (p < 1 || p === D.HOUND || HUNT && p === D.BOW) return ""; const open = { map: Array(7).fill(".......") }, mid = 3 * 11 + 3, foe = p <= 3 ? D.SKE : D.ARC, kinds = new Set(); let h = "";
  D.load(open); const blank = () => { const g = D.start(open); g.b[mid] = p; g.face = 0; g.turn = p <= 3 ? 0 : 1; return g; };
  const walk = new Set(), hit = new Map(), a = []; D.movesFrom(blank(), mid, a); a.forEach(n => walk.add(D.dec(n).to));
  for (const s of D.cells) if (s !== mid) { const g = blank(); g.b[s] = foe; const b = []; D.movesFrom(g, mid, b); for (const n of b) { const m = D.dec(n); if (m.to === s) hit.set(s, m.kind === D.SHOOT ? "s" : "c"); } }
  for (const s of D.cells) { const m = s !== mid && walk.has(s) ? "m" : "", t = hit.get(s) ?? "", r = kind === "nec" && D.dist[s][mid] === 1 ? "r" : ""; [m, t, r].forEach(x => x && kinds.add(x));
    h += `<div class="sq ${((s / 11 | 0) + s % 11) % 2 ? "light" : "dark"}">${s === mid ? img(kind) : ""}${r ? `<u class="r"></u>` : ""}${t && !(r && t) ? `<u class="${t}"></u>` : ""}${m ? `<u class="m"></u>` : ""}</div>`; }
  D.start(QUEST, level);
  const say = { m: "It can go here", c: "It can take here", s: kind === "dra" ? "Its fire can hit here" : "It can shoot here", r: "It can raise here" };
  return `<div class="how"><div class="mini">${h}</div><div class="key">${[...kinds].map(k => `<div><u class="${k}"></u>${say[k]}</div>`).join("")}</div></div>`;
}
function card(kind, fromGuide) {
  const w = wordsOf(kind), extra = Object.entries(QUEST.powers ?? {}).find(([k]) => HERO[k] === kind); sheet(`<div class="top">${face(kind)}<h2>${w.name}</h2></div>${w.lines === WORDS[kind].lines ? reach(kind) : ""}<ul>${[...w.lines, ...met() ? w.later ?? [] : [], ...(extra ? powerLines(extra[1]) : [])].map(l => `<li>${l}</li>`).join("")}</ul><button class="btn main" data-do="${fromGuide ? "guide" : "close"}">${fromGuide ? "Back" : "Got it"}</button>`);
}
/** Why there's no way on, in one line. */
const deadEnd = () => { if (D.stuck(G) === "brush") return "The brush is in the way, and there's no fire left to burn it."; const w = Math.min(...D.cells.filter(s => D.broken(G, s) || D.burning(G, s))), back = D.cells.filter(s => G.b[s] && G.b[s] <= 3 && s >= w - w % WIDE).map(s => nameOf(G.b[s])); return `The footbridge is gone, and ${back.length > 1 ? "you're both" : `your ${back[0]} is`} on the wrong side.`; };
function ending(won, shot, where = -1) {
  const short = fell => { const next = D.onward(G), [n, who] = [...D.cells.filter(s => G.b[s] && G.b[s] <= 3).map(s => [D.dist[next]?.[s] ?? 0, nameOf(G.b[s])]), ...where >= 0 ? [[D.dist[next]?.[where] ?? 0, fell]] : []].sort((a, b) => b[0] - a[0])[0] ?? [0, ""]; return n > 1 && next >= 0 ? `Your ${who} was still ${n} squares from the next torch.` : ""; }; // how far they got
  const late = !D.over(G), spare = Number.isFinite(left) ? `, with ${mmss(left)} left` : "", t = Math.ceil(past.length / 2), stands = RISE && [D.WAR, D.ARC, D.WIZ].every(p => D.cells.some(s => G.b[s] === p)), alive = D.cells.filter(s => G.b[s] && G.b[s] <= 3).map(s => nameOf(G.b[s])), names = alive.length > 1 ? alive.slice(0, -1).join(", ") + " and " + alive.at(-1) : alive[0];
  const next = HOST.levels[HOST.levels.indexOf(level) + 1], gone = HUNT ? [1, 2, 3].find(p => !(G.out >> p & 1) && !D.cells.some(s => G.b[s] === p)) : 0, fell = gone ? nameOf(gone) : G.out >> D.WAR & 1 || D.cells.some(s => G.b[s] === D.WAR) ? nameOf(D.ARC) : nameOf(D.WAR), shut = RISE ? toPull(G).find(p => !D.cells.some(s => G.b[s] === p)) : 0, lost = RISE ? `They took your ${nameOf(shut || D.ARC)} on turn ${t}, before ${they(shut).toLowerCase()} could pull a chain. ${SAY.lost}` : ESCAPE ? `${shot === "guard" ? `${parted() ? "A skeleton" : HUNT ? "The jailer" : "The guard"} took your ${fell}` : shot === "burn" ? `The fire caught your ${fell}` : shot === "leap" ? `A hound took your ${fell}` : shot ? `The Crossbowman shot your ${fell}` : `Your ${fell} was taken`} on turn ${t}. ${shot === "burn" ? "Brush burns fast. The squares that glow orange are always next." : HUNT && !mended(G) ? short(fell) : HUNT && !crossable(G) ? QUEST.story.lostEarly : QUEST.story.lost}` : D.outOfReach(G) ? `${SAY.stuck} It ended on turn ${t}.` : `Your last hero fell on turn ${t}. ${QUEST.story.lost}`;
  // On a road in parts you go on from the last torch. After three losses at the same one, also from the one before it.
  const lights = won > 0 ? [] : torches(), at = lights.length - 1; let again = ""; if (at > 0) { const n = fallen2[at] = (fallen2[at] ?? 0) + 1; again = `<button class="btn main" data-do="torch:${at}">Go on from your last torch</button>${n > 2 ? `<button class="btn" data-do="torch:${at - 1}">${at > 1 ? "From the torch before that" : "From the first torch"}</button>` : backsLeft() ? `<button class="btn" data-do="back">Take back the last turn (${backsLeft()} left)</button>` : ""}<button class="btn" data-do="new">Restart the level</button>`; }
  sheet(won > 0 ? `<img src="${HOST.chests[level]}" alt=""><h2>${SAY.wonHead ? SAY.wonHead : ESCAPE ? "You both got out" : "You got out with the chest"}</h2><p>${t} turns on ${NAME[level]}${spare}. ${stands ? "All three of you made it." : ESCAPE && !RISE ? "" : alive.length === 3 ? "All three heroes made it." : `Still standing: ${names}.`} ${QUEST.story.won}</p>${beatLine()}<div id="prize" role="status"></div>${TALE ? `<button class="btn main" data-do="on">${QUEST.story.on ?? "Go on with the story"}</button>` : ""}<button class="btn" data-do="share"><svg viewBox="0 0 24 24"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m8.6 13.5 6.8 4M15.4 6.5l-6.8 4"/></svg>Share</button>${next ? `<button class="btn" data-do="over:${next}">Play ${NAME[next]} for the ${CHEST[next].toLowerCase()}</button>` : ""}<div class="two"><button class="btn" data-do="new">${next ? `Play ${NAME[level]} again` : "Play again"}</button><button class="btn" data-do="close">Look at the board</button></div>`
    : `${shot === "burn" ? face("blaze") : shot === "stuck" ? face(D.stuck(G) === "brush" ? "brush" : "stumps") : img(HUNT ? shot === "bolt" ? "bow" : shot === "guard" ? "ske" : "hound" : ESCAPE ? shot ? PIC[D.BOW] : "ske" : "chest")}<h2>${late ? "Time's up" : HUNT && shot === "guard" ? parted() ? "A skeleton got you" : "The jailer got you" : shot === "burn" ? "The fire got you" : shot === "stuck" ? "There's no way on" : SAY.lostHead ? SAY.lostHead : ESCAPE ? "You were caught" : "The dungeon keeps its treasure"}</h2><p>${late ? `You ran out of time on turn ${Math.floor(past.length / 2) + 1}. ${QUEST.story.late}` : shot === "stuck" ? deadEnd() : lost}</p>${again ? again : backsLeft() ? `<button class="btn main" data-do="back">Take back the last turn${level === "normal" ? ` (${backsLeft()} left)` : ""}</button><button class="btn" data-do="new">Restart the level</button>` : `<button class="btn main" data-do="new">Restart the level</button><button class="btn" data-do="close">Look at the board</button>`}`, won > 0 ? "end" : "end lost"); showPrize();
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
function won() { prize = { state: "saving" }; send({ won: { level, moves: past, turns: Math.ceil(past.length / 2), ms: Number.isFinite(spent) ? Math.round(spent) : null } }); }
const PRIZE = {
  saving: c => `<p>Checking your ${RUN}…</p>`,
  kept: c => `<p><b>The ${c} is yours.</b> It's on your page and by your name in the forum.</p>`,
  had: c => `<p>You already have the ${c}.</p>`,
  visitor: c => `<p><b>Sign in to keep the ${c}.</b> An account is free. It waits on this device until then.</p><button class="btn main" data-do="badge">Sign in or join</button>`,
  halfway: c => `<p><b>Finish your account to keep the ${c}.</b> Pick a player name and it's yours.</p><button class="btn main" data-do="badge">Finish my account</button>`,
  blocked: c => `<p>This browser won't save your win. Sign in first, then win the ${c} again.</p>`,
  failed: c => `<p>The ${c} didn't save. Your win is still on this device.</p><button class="btn main" data-do="again">Try again</button>`,
  refused: c => `<p>This ${RUN} couldn't be checked, so the ${c} wasn't given.</p>`,
};
function showPrize() { const e = $("prize"); if (e && prize) e.innerHTML = PRIZE[prize.state](CHEST[prize.level ?? level].toLowerCase()); }
/** Stage 1: the title, where a level is chosen, then the mission. Only when the page opens: a restart goes straight to the board. */
const TELL = QUEST.tell ?? { easy: "Enemies miss a lot. Unlimited take backs.", normal: `Enemies slip now and then. ${BACKS.normal} take backs.`, hard: `Enemies don't slip. ${CLOCK.hard / 60} minute clock, no take backs.`, impossible: `Enemies look further ahead. ${CLOCK.impossible / 60} minute clock, no take backs.` };
async function begin() {
  const levels = HOST.levels.map(id => ({ id, name: NAME[id], prize: CHEST[id], line: TELL[id], won: HOST.won.includes(id) }));
  const first = QUEST.intro && !seenIntro();
  if (await missionScene(QUEST, levels, setLevel, QUEST.opening && !calm && !seenOpening() ? () => { try { localStorage.setItem(OPENING, "1"); } catch {} } : null) === "guide") guide(); else if (first) startLesson(); else peek();
}

// ---- The intro: a few taps on the real board, the first time and again from How to play ----
// Each quest gives its own steps, see intro in dungeons.js. It shows the dungeon as it stands on turn 1 and
// nothing done in it is kept: the raid is put aside, as it was, and comes back when the intro is over.
const OPENING = `${SAVE}:opening`, seenOpening = () => { try { return !!localStorage.getItem(OPENING); } catch { return true; } };
/** The painted opening once more, over the board. */
async function watchOpening() { if (busy) return; const s = $("scene"); held = true; drawClock(); const was = SOUND.stage; music(0); await openingScene(QUEST); s.classList.add("bye"); await wait(300); s.hidden = true; held = false; drawClock(); music(was || stage()); }
const INTRO = `${SAVE}:intro`, seenIntro = () => { try { return !!localStorage.getItem(INTRO) || knows; } catch { return knows; } };
const IS = { bones: s => D.bones(G).some(b => b.s === s), free: s => D.bones(G).some(b => b.s === s && !b.held), gate: s => step1(s), hero: s => G.b[s] > 0 && G.b[s] <= 3, enemy: s => G.b[s] > 3, chest: s => s === G.chest, door: s => s === D.DOOR, bridge: s => { const m = FLOOR().map, r = s / WIDE | 0; return m[r][s % WIDE] === "=" && m[r + 1][s % WIDE] !== "="; }, sword: s => thingAt(G, s)?.is === "sword", key: s => thingAt(G, s)?.is === "key", cell: s => thingAt(G, s)?.is === "cell", shield: s => thingAt(G, s)?.is === "shield" || HUNT && s === D.keep(G), torch: s => D.torch(G, s) >= 0, lamp: s => D.lamp(G, G.b[s]) > 0, hound: s => G.b[s] === D.HOUND, light: s => D.GUARDS.some((_, i) => D.light(G, i, []).includes(s)), go: s => s === (sel >= 0 ? target() : mover()), rest: () => false };
/** Played the practice yard at the beginning of the story, so tapping somebody and then a square is nothing new. */
const learnedInYard = () => { try { return !!localStorage.getItem("pc:tale:yard"); } catch { return false; } };
const target = () => { const [r, c] = QUEST.intro[lesson.at].at; return r * WIDE + c; };
/** The move a step asks for, and the hero who makes it. As in play, he is tapped first and then the square. */
const stepMove = () => { const by = QUEST.intro[lesson.at].by, to = target(), list = D.moves(G).filter(x => { const m = D.dec(x); return m.to === to && (m.kind === D.MOVE || m.kind === D.SHOOT) && (!by || G.b[m.from] === { W: 1, A: 2, Z: 3 }[by]); }); return by ? list.sort((a, b) => D.dec(a).mid - D.dec(b).mid)[0] : list[0]; };
const mover = () => D.dec(stepMove()).from;
async function startLesson() {
  while (busy) await wait(60); if (lesson || $("over").innerHTML || !$("scene").hidden) return; // the enemies finish their turn first
  lesson = { at: 0, raid: { G, sel, step, danger, looking, trail, path } };
  if (QUEST.intro.some(x => x.at)) board = QUEST.levels?.first ? "first" : "easy"; G = D.start(QUEST, board ?? level); drawFloor(); sel = -1; step = null; danger = false; looking = null; trail = []; path = null; lesson.knew = !!QUEST.intro[0].knew && learnedInYard(); if (lesson.knew) sel = mover();
  $("app").classList.add("learning"); $("info").hidden = true; $("lesson").hidden = false; draw();
}
function endLesson() {
  if (!lesson || busy) return; board = null; D.start(QUEST, level); drawFloor(); ({ G, sel, step, danger, looking, trail, path } = lesson.raid); lesson = null; // back to the board of the level
  try { localStorage.setItem(INTRO, "1"); } catch {} knows = true;
  $("app").classList.remove("learning"); $("floor").classList.remove("shine"); $("info").hidden = false; $("lesson").hidden = true; draw(); peek();
}
function nextStep() { if (busy) return; sel = -1; if (lesson.quit || ++lesson.at >= QUEST.intro.length) return endLesson(); trail = []; draw(); if (QUEST.intro[lesson.at].on === "rest") rest(); }
/** One real turn of the lesson: the hero does what the step asks, or stays, and then the guards have theirs. */
async function lessonTurn(stays) {
  const n = stays ? D.moves(G).find(x => D.dec(x).kind === D.WAIT) : stepMove(), m = D.dec(n); busy = true; sel = -1;
  for (const e of $("floor").querySelectorAll(".here,u,.sel")) e.remove();
  await show(m, m.from); D.play(G, n); draw(); await wait(stays ? 60 : 320); if (HUNT) await chase(D.hunt(D.clone(G), [])); else if (RISE) await marched(D.march(D.clone(G), [])); else await patrol(D.rounds(D.clone(G), [])); D.play(G, D.moves(G)[0]); busy = false; draw();
}
async function rest() { const mine = lesson; for (let i = 0; i < 16 && lesson === mine && !mine.quit && D.GUARDS.some((_, i) => after(i)); i++) { await wait(260); if (lesson !== mine) return; await lessonTurn(true); } if (lesson === mine && mine.quit) return endLesson(); if (lesson === mine && QUEST.intro[mine.at].more) { await wait(500); if (lesson === mine && QUEST.intro[mine.at].on === "rest") nextStep(); } }
/** Lights up what the step is about and says it. */
function drawLesson() {
  const all = QUEST.intro.filter(x => !x.more), now = QUEST.intro[lesson.at], own = QUEST.intro.slice(0, lesson.at + 1).filter(x => !x.more), about = [now.on].flat(), shows = sel >= 0 && now.on !== "go", turn = now.on === "go" || now.on === "rest";
  $("say").textContent = ""; $("men").classList.toggle("shows", shows);
  for (const e of $("men").children) e.classList.toggle("dim", !(HUNT && e.classList.contains("nightfall")) && !(e.classList.contains("cones") && ["light", "enemy"].includes(now.on)) && !shows && !turn && !(e.dataset.p ? about.some(k => IS[k === "light" ? "enemy" : k](+e.dataset.p)) : now.on === "chest" && "loot" in e.dataset || about.includes(e.dataset.thing) || now.on === "free" && e.classList.contains("bones") && !e.classList.contains("held")));
  const shine = now.on === "light" || turn && !HUNT; $("floor").classList.toggle("shine", shine);
  if (now.on === "go" && sel >= 0 && !busy) for (const b of $("floor").querySelectorAll("[data-s]")) if (!IS.go(+b.dataset.s)) for (const u of b.querySelectorAll("u")) u.remove(); // only the square that's meant, so there's one thing to tap
  if (!now.then && now.on !== "light" && !busy) for (const b of $("floor").querySelectorAll("[data-s]")) if (about.some(k => IS[k](+b.dataset.s))) b.insertAdjacentHTML("beforeend", `<i class="here"></i>`);
  const last = lesson.at === QUEST.intro.length - 1, go = shows || !now.then && now.on !== "go" && !(now.on === "rest" && (now.more || busy || D.GUARDS.some((_, i) => after(i))));
  $("lesson").innerHTML = `<p role="status">${shows ? now.then : lesson.knew && own.length === 1 ? own[0].knew : own.at(-1).say}</p><div><span aria-label="Step ${own.length} of ${all.length}">${all.map((_, i) => `<b${i < own.length ? ` class="on"` : ""}></b>`).join("")}</span>
    <button data-learn="skip">Skip</button>${go ? `<button class="on" data-learn="next">${last ? "Start" : "Next"}</button>` : ""}</div>`;
}
$("lesson").onclick = e => { const b = e.target.closest("[data-learn]"); if (!b) return; if (b.dataset.learn !== "skip") return nextStep(); lesson.quit = true; endLesson(); }; // in the middle of a move, it ends right after
/** A tap on the board during the intro. */
async function learn(s) {
  const now = QUEST.intro[lesson.at]; if (now.on === "rest") return; if (now.on === "go") { if (!IS.go(s)) return; if (sel < 0) { sel = s; return draw(); } await lessonTurn(); return nextStep(); } if (!now.then) return [now.on].flat().some(k => IS[k](s)) && nextStep();
  if (sel >= 0 && G.b[sel] <= 3 && marks().has(s)) { // they try the move: the hero goes there and comes back
    const from = sel, e = man(from); busy = true; e?.classList.add("up"); await slide(e, from, s, 220); hear("move"); await wait(450); await slide(e, s, from, 220); busy = false; return nextStep();
  }
  if (IS[now.on](s)) { sel = s; draw(); }
}
function fresh() { prize = null; heardOf = new Set(); due = []; lastCard = -9; run++; asked++; busy = false; sel = -1; step = null; trail = []; path = null; looking = null; used = 0; spent = 0; wind(); glide.jump = true; seenAt = ""; replay([]); news = idle(); keep(); draw(); }

// ---- Talking with the app around it ----
function send(message) { parent.postMessage({ quest: QUEST.id, ...message }, window.origin); }
addEventListener("message", e => {
  if (e.source !== parent) return; const m = e.data ?? {};
  if (m.sound) { film?.(); openSound(); } // pause.js has put it in HOST already; a sound-control tap must also unlock playback
  if ("liked" in m) { liked = m.liked; showHeart(); }
  if (m.rated) { rated = m.rated; showRated(); }
  if ("hold" in m) { held = m.hold; drawClock(); }
  if (m.prize) { prize = m.prize; showPrize(); }
  if (m.close && !$("over").querySelector(".end")) close();
});

// ---- Begin ----
for (const src of Object.values(HOST.chests)) new Image().src = src; // so the prize is there even if the connection goes
if (QUEST.look) document.body.classList.add(...QUEST.look.split(" "));
if (QUEST.wide) { const v = document.createElement("div"), lane = document.createElement("div"); v.id = "view"; lane.id = "lane"; lane.append($("floor"), $("men")); v.append(lane); $("board").prepend(v);
  for (const id of ["up", "down"]) { const b = document.createElement("button"); b.id = id; b.hidden = true; b.className = "edge-of"; b.onclick = () => look(+b.dataset.s); $("board").append(b); }
  let due = 0; v.addEventListener("scroll", () => { due ||= requestAnimationFrame(() => { due = 0; edges(); if (unspanned()) settle(); }); }, { passive: true }); addEventListener("resize", () => { seenAt = ""; glide.jump = true; follow(); }); glide.jump = true; }
{ const bar = document.createElement("div"); bar.id = "bar"; bar.append(...["turns", "danger", "back", "foes"].map(id => $(id).closest(".corner"))); $("fit").after(bar);
  if (PATROL) { const w = document.createElement("button"); w.id = "wait"; w.className = "corner"; w.innerHTML = `<svg viewBox="0 0 24 24"><path d="M7 3h10M7 21h10M8 3c0 5 8 5 8 9s-8 4-8 9M16 3c0 5-8 5-8 9s8 4 8 9"/></svg><span>Wait</span>`; w.onclick = pause; $("foes").closest(".corner").hidden = !HUNT; $("danger").hidden = HUNT; $("back").before(w); } } // the board fills its corners here
document.body.classList.toggle("calm", calm);
let knows = false; // someone who has played before doesn't need the intro
{ const s = saved(); knows = !!(s?.past?.length || s?.over || HOST.won.length); level = s?.level === "hard" && !s.v && HOST.levels.includes("impossible") ? "impossible" : HOST.levels.includes(s?.level) ? s.level : HOST.levels[0]; /* Impossible was called Hard before v 2 */ wind(); const same = s?.drawing === drawing() && Array.isArray(s.past); if (same) { used = s.used || 0; spent = s.spent ?? (s.past.length ? NaN : 0); if (Number.isFinite(s.left)) left = Math.min(left, s.left); heardOf = new Set(s.cards ?? []); } replay(same ? s.past : []); news = idle(); draw();
  if (done()) { const lights = D.over(G) < 0 ? torches() : []; if (lights.length > 1) goOn(lights.length - 1); else fresh(); } else if (G.turn === 1) foes(); if (past.length) document.addEventListener("click", openSound, { once: true }); else begin(); }

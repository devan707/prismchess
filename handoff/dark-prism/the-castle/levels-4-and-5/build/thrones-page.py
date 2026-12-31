# After build.py: the throne room's own things on the page. Run build.py first.
p='/home/user/throne/page/game.js';g=open(p).read()
def swap(a,b,n=1):
    global g
    assert g.count(a)==n,(g.count(a),a[:90]); g=g.replace(a,b)
swap("const wake = p === KING ? G.lit3 : p === QUEEN ? G.lit4 : 0","const wake = G.sat & 1 << p ? 0 : p === KING ? G.lit3 : p === QUEEN ? G.lit4 : 0")
# The throne room's own things (Devan, Dec 29, 12:28 AM: thrones, then the prism, before sunset)
swap('$("mantle").innerHTML = LIGHT("translate(50 48) scale(1.7)");',"""const STANDS = `<svg viewBox="0 0 100 100"><path d="M30 50h40l10 40H20z" fill="#9d95c4" stroke="#120d24" stroke-width="4"/><rect x="4" y="20" width="92" height="34" rx="8" fill="#e6e0f7" stroke="#120d24" stroke-width="4"/><path d="M15 27h26l-5 20H20z" fill="#1a1230" stroke="#ffcf4d" stroke-width="4"/><path d="M59 27h26l-5 20H64z" fill="#1a1230" stroke="#8d6bd1" stroke-width="4"/></svg>`;
const SEAT = `<svg viewBox="0 0 100 100"><path d="M22 76V34L30 18 40 28 50 6 60 28 70 18 78 34V76z" fill="#7d2238" stroke="#e8c66e" stroke-width="4" stroke-linejoin="round"/><path d="M34 70V42q16-12 32 0V70z" fill="#b23a55"/><path d="M16 70h68v22H16z" fill="#9c2e47" stroke="#e8c66e" stroke-width="4" stroke-linejoin="round"/></svg>`;
/** What changes in the hall while you play: the sun in the window, the lamps beside the thrones, and the prism on its stand. */
const FLAME = x => `<g class="lamp"><circle cx="${x}" cy="42" r="82" fill="url(#lampglow)"/><path d="M${x - 20} 50h40l-8 16h-24z" fill="#e8c66e" stroke="#120d24" stroke-width="3"/><path class="fire" d="M${x} 6q20 26 0 44q-20-18 0-44z" fill="#ffd65c" stroke="#fff3c4" stroke-width="3"/></g>`;
$("hall").innerHTML = `<svg viewBox="0 0 1100 1300"><defs><radialGradient id="lampglow"><stop offset="0" stop-color="#fff0b0" stop-opacity=".95"/><stop offset=".45" stop-color="#ffc94a" stop-opacity=".5"/><stop offset="1" stop-color="#ffb92e" stop-opacity="0"/></radialGradient><linearGradient id="ray" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff2b8" stop-opacity=".85"/><stop offset="1" stop-color="#ffd35a" stop-opacity="0"/></linearGradient><clipPath id="pane"><path d="M409 97V62Q409 10 550 10T691 62V97z"/></clipPath></defs>
  <g clip-path="url(#pane)"><circle class="glare" cx="550" cy="42" r="95" fill="url(#lampglow)"/><circle class="sinks" cx="550" cy="42" r="29" fill="#ffe08a"/><rect class="night" x="400" y="0" width="300" height="100" fill="#0c0a2c"/></g><path d="M500 14V97M600 14V97" stroke="#e8c66e" stroke-width="5"/>${FLAME(250)}${FLAME(850)}
  ${[300, 700].map(x => `<path d="M${x + 10} 155V42L${x + 22} 20 ${x + 36} 34 ${x + 50} 8 ${x + 64} 34 ${x + 78} 20 ${x + 90} 42V155z" fill="#7d2238" stroke="#e8c66e" stroke-width="6" stroke-linejoin="round"/><path d="M${x + 24} 140V56q26-22 52 0V140z" fill="#b23a55"/><path d="M${x + 2} 150h96v42h-96z" fill="#9c2e47" stroke="#e8c66e" stroke-width="6" stroke-linejoin="round"/>`).join("")}
  <path class="ray" d="M430 100H670L930 1200H170z" fill="url(#ray)"/><circle class="calls" cx="550" cy="125" r="120" fill="url(#lampglow)"/><path d="M530 130h40l10 42h-60z" fill="#9d95c4" stroke="#120d24" stroke-width="4"/><rect x="503" y="98" width="94" height="34" rx="8" fill="#e6e0f7" stroke="#120d24" stroke-width="4"/><path d="M515 105h26l-5 20h-16z" fill="#1a1230" stroke="#ffcf4d" stroke-width="4"/><path d="M559 105h26l-5 20h-16z" fill="#1a1230" stroke="#8d6bd1" stroke-width="4"/><g class="stands"><circle cx="528" cy="85" r="150" fill="url(#lampglow)"/><path d="M528 32 550 56V94L528 118 506 94V56z" fill="#fff6d8" stroke="#150c26" stroke-width="5"/><path d="M528 32V118M506 56 528 72 550 56" stroke="#e3a932" stroke-width="4" fill="none"/></g></svg>`;
const [LAMP1, LAMP2] = $("hall").querySelectorAll(".lamp");""")
swap('$("mantle").classList.toggle("set", !!G.lamp);','if (stage === 1) { const sits = s => G.at[s] >= 0 && !!(G.sat & 1 << G.at[s]); LAMP1.classList.toggle("on", sits(C.SEATS[0])); LAMP2.classList.toggle("on", sits(C.SEATS[1])); $("hall").classList.toggle("ready", C.count(G) === 2 && !G.home); $("hall").classList.toggle("set", !!G.home); $("hall").style.setProperty("--sun", Math.min(1, G.sun / C.L.sun)); }')
swap('Math.max(0, (C.reach(G) - C.L.moon) / (C.L.reach - C.L.moon)) * .8','Math.max(0, C.left(G) / C.L.sun) * .8')
swap('$("turns").textContent = Math.floor(list.length / 2) + 1;','{ const n = stage === 1 ? Math.max(0, C.left(G)) : Math.floor(list.length / 2) + 1; $("turns").textContent = n; $("turns").nextElementSibling.textContent = stage === 1 ? "to sunset" : "turn"; $("turns").parentElement.classList.toggle("soon", stage === 1 && n <= 8 && !lesson); }')
swap('const t = m.k === 5 ? C.MANTLE :','const t = m.k === 5 ? C.STAND :')
swap('if (m.k === 6) lands.push(','if (stage === 1 && a.z.home && m.k !== 5 && !targets.has(C.STAND)) targets.set(C.STAND, { m, v: 0, a, bad: false, lands: [], set: true });\n    if (m.k === 6) lands.push(')
swap('for (const [t, { m, a, bad }] of targets) h += mark(t, (!mine ? "p" : m.k === 5','for (const [t, { m, a, bad, set }] of targets) h += mark(t, (!mine ? "p" : set || homes(m) || m.k === 5')
swap('mine && (m.k === 5 ||','mine && (set || homes(m) || m.k === 5 ||')
swap('/** The marks on the board:','/** The king or the queen would sit down on a throne. */\nconst homes = m => stage === 1 && (m.p === KING || m.p === QUEEN) && m.hit < 0 && C.SEATS.includes(m.to);\n/** The marks on the board:')
i=g.index("  if (sel === GIRL && s === C.MANTLE");j=g.index("\n",i)+1
g=g[:i]+'  if (stage === 1 && (s === C.STAND || s === 5)) return sel !== WIZ ? "Only the Wizard can set the prism there" : C.count(G) < 2 ? "First the king and the queen have to sit on their thrones" : "He can\'t reach the stand from there this turn";\n'+g[j:]
swap('stage === 1 && s === C.MANTLE ? "mantle" :','stage === 1 && (s === C.STAND || s === 5) ? "stand" : stage === 1 && (C.SEATS.includes(s) || C.SEATS.includes(s + W)) ? "throne" :')
swap("function mineSays(m, had) {\n","function mineSays(m, had) {\n  if (homes(m)) return C.count(G) === 2 ? `${Cap(NAME[m.p])} is home too. Both lamps are lit!` : `${Cap(NAME[m.p])} is home, and a lamp lights.`;\n")
swap('const had = G.has, was = G.pos[UNCLE]; play(m);','const had = G.has, was = G.pos[UNCLE]; play(m); if (homes(m)) noise("light-rise");')
swap('const lamp = G.lamp, has = G.has','const has = G.has')
swap(', set = !lamp && G.lamp ? "The light is on the mantle. Now the princess shoots it." : "";',';')
swap('news = [his, set, changed','news = [his, changed')
swap('  if (o < 0) { const p = [HERO','  if (o < 0 && !C.dead(G)) { say("The sun is down."); busy = true; await wait(1500); if (G !== g0) return; busy = false; draw(); if (end === "lost") lost(-1); return; }\n  if (o < 0) { const p = [HERO')
i=g.index("const lost = (p, by) =>");g=g[:i]+'const again1 = () => stage === 1 ? "Restart the level" : "Start again on the roof";\n'+g[i:]
swap('const lost = (p, by) => { music(null, 0, .5); noise("torch-out");','const lost = (p, by) => { music(null, 0, .5); noise("torch-out"); if (p < 0) return sheet(`<span class="pic">${STANDS}</span><h2>The castle stays dark</h2><p>The sun went down before the prism was on its stand.</p><button class="btn main" data-do="restart">${again1()}</button><button class="btn" data-do="back">Take back the last turn</button>`, "end lost");')
i=g.index("/** Stage one is won:");j=g.index("/** Stage two is won:")
g=g[:i]+"""/** Stage one is won: the Wizard sets the prism between them, it catches the last of the sun, and he runs. */
async function lit() {
  const g0 = G, on = async (t, ms) => { say(t); await wait(ms); return G === g0; }; end = "scene"; music(null, 0, .5); $("hall").classList.add("holds"); draw(); if (!await on("The Wizard sets the prism between them", 900)) return;
  $("hall").classList.remove("holds"); noise("light-rise"); if (!await on("It catches the last of the sun", 1500)) return; await flash(); if (G !== g0) return;
  $("board").classList.add("lit"); for (const p of [KING, QUEEN]) men[p].className = "man held"; if (!await on("Light fills the throne room!", 2100)) return;
  men[UNCLE].classList.remove("flat", "knee"); upstairs(UNCLE); if (!await on("The sorcerer runs for the roof with the Dark Prism", 2300)) return; await slides(BETWEEN); if (G !== g0) return; begin(level, 2, true);
}
"""+g[j:]
i=g.index("const QUEST = [null,");j=g.index("\n",i)
g=g[:i]+'const QUEST = [null, { pic: "c-o5", at: "50% 60%", lines: ["Get the king and queen back on their thrones, then set the prism between them before the sun goes down.", "In your light they fight for you. In the dark they fight for the sorcerer.", "If they take the hero, the princess or the Wizard, it\'s over."] },'+g[j:]
i=g.index("const PRACTICE = [null,");j=g.index("{ at: { 0: [8, 4]",i)
g=g[:i]+"""const PRACTICE = [null, { at: { 0: [7, 5], 1: [6, 6], 2: [8, 0], 3: [3, 4], 4: [1, 6], 5: [2, 8] }, sun: 4, steps: [
  { who: WIZ, to: [4, 4], say: "The dark has the king. Bring him light: tap the Wizard, then the glowing square" },
  { who: KING, to: [1, 3], say: "On gold he's yours. Walk him to his throne, and he stays there" },
  { who: GIRL, to: [1, 6], say: "The queen is still in the dark. The princess's light wakes her for 2 turns" },
  { who: QUEEN, to: [1, 7], say: "She's awake. Walk her to her throne while you can" },
  { who: WIZ, to: [1, 5], say: "Both lamps are lit. Now the Wizard sets the prism on the stand" },
  { more: true, say: "That wins the room. Be quick: once the sun is down, it's too late" }] },
"""+g[j:]
swap('to === C.MANTLE && stage === 1 ? m.k === 5 :','to === C.STAND && stage === 1 ? !!C.play(C.copy(G), m).home :')
i=g.index("  if (m.k === 5) { beam(");j=g.index("  else { act(m, m =>",i)
g=g[:i]+'''  if (stage === 1 && to === C.STAND) { C.play(G, m); $("hall").classList.add("holds"); draw(); await wait(700); $("hall").classList.remove("holds"); noise("light-rise"); await wait(500); await flash(); $("board").classList.add("lit"); await wait(1200); }
'''+g[j:]
swap('x.who === HAWK || x.who === GIRL ? "g" : "m"','x.who === HAWK || x.who === GIRL || t === C.STAND || C.SEATS.includes(t) && stage === 1 ? "g" : "m"')
i=g.index("const HELP = [null, [");j=g.index("""\n  ["You move one piece.""",i)
g=g[:i]+"""const HELP = [null, ["You move one piece. Then one of the sorcerer's moves. Get the king and queen back on their thrones, then have the Wizard set the prism on the stand between them.", "Whoever sits on a throne stays there, on your side, and a lamp lights.", "Do it before the sun goes down. The number at the bottom left counts the turns, and the gold gets smaller as the sun sinks.", "On gold the king and queen are yours to move. On purple they fight for the sorcerer. On gray they stay what they were.", "The princess's light wakes the king or the queen for 2 turns, wherever they stand. The number counts them.", "A hit knocks the sorcerer back 2 squares, and he's down for a turn. He can't be beaten in here, and he never goes past the dotted line by himself.", "If the hero, the princess or the Wizard is taken, it's over."],"""+g[j:]
swap('"uncle", "assassin", "mantle"]','"uncle", "assassin", "throne", "stand"]')
swap('${WHO[stage].map(k =>','${WHO[stage].filter(k => k !== "assassin" || C.L.ass).map(k =>')
swap('.replace("The m", "M")','.replace("The s", "S").replace("The t", "T")')
swap('pic: g => ART[KING]','pic: () => img(C.owner(G, KING) > 0 ? "king" : "king-dark")')
swap('pic: g => ART[QUEEN]','pic: () => img(C.owner(G, QUEEN) > 0 ? "queen" : "queen-dark")')
swap('short: () => C.count(G) === 2 ? "Both','short: () => G.home ? "The Prism of Light is back where it belongs." : C.count(G) === 2 ? "Both')
swap("d.v === 6","d.v === 7");swap("s.v === 6","s.v === 7")
assert "MANTLE" not in g and "mantle" not in g and "G.lamp" not in g,[l[:160] for l in g.split("\n") if "antle" in l or "MANTLE" in l or "G.lamp" in l]
open(p,'w').write(g);print(len(g))

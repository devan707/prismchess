// Every screen, in order. Each one draws itself from S, the state in app.js.
const ico = (n, s = 20) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[n].map(p => { const f = p[0] === "!", q = f ? p.slice(1) : p, a = f ? ' fill="currentColor" stroke="none"' : ""; if (q[0] !== "o") return `<path d="${q}"${a}/>`; const [, x, y, r] = q.split(" "); return `<circle cx="${x}" cy="${y}" r="${r}"${a}/>`; }).join("")}</svg>`;
const esc = t => t.replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`);
const NAME = "The Knight Before Christmas";
const IDEA = "A Christmas game. Santa's side against Krampus. The pawns are snowmen, the knights have jingle bells, and Krampus's queen should be scary.";

const WISH = "When a snowman gets taken, it should explode and freeze everything next to it";

const bar = (title, right = "", back = "leave") => `<header class="bar"><button class="ib" data-a="${back}" aria-label="Back">${ico("ArrowLeft")}</button><h1 class="${title.length > 22 ? "long" : ""}">${title}</h1>${right}</header>`;
const wiz = (h, ...p) => `<div class="wiz"><img src="img/w.webp" alt="The Wizard">${h ? `<h2>${h}</h2>` : ""}${p.filter(Boolean).map(x => `<p>${x}</p>`).join("")}</div>`;
const you = t => t ? `<p class="you">You: ${esc(t)}</p>` : "";
const say = (hint, value = "", chip = "") => `<form class="say" data-f="say"><input type="text" id="say" aria-label="${hint}" placeholder="${hint}" value="${esc(value)}" autocomplete="off"><button class="btn plain" aria-label="Send">${ico("Send")}</button></form>${chip.length ? `<div class="chips">${[chip].flat().map(c => `<button class="chip" data-a="fill:${c}">${c}</button>`).join("")}</div>` : ""}${S.puzzled ? wiz("", "This is only a drawing, so I can't read that one. In the game I'd answer you, then change the board.") : ""}`;
const opt = (k, title, line, on, mine) => `<button class="opt" data-a="try:${k}" aria-pressed="${on}"><b>${title}</b><span>${line}</span>${mine ? "<em>My pick</em>" : ""}</button>`;
const main = (t, a, off) => `<button class="btn main" data-a="${a}" ${off ? "disabled" : ""}>${t}</button>`;
const glass = (t, a) => `<button class="btn glass" data-a="${a}">${t}</button>`;
const talkBtn = () => `<button class="ib" data-a="sheet:talk" aria-label="Our talk so far">${ico("ScrollText")}</button>`;
const credits = n => `<span class="cr">${ico("Sparkles", 15)} ${n} credits</span>`;
const tabs = `<nav class="tabs" aria-label="Main, as in the game">${[["Home", "Home"], ["Play", "Swords"], ["Create", "Hammer"], ["Community", "Users"], ["More", "Menu"]].map(([n, i]) => `<div class="${n === "Create" ? "on" : ""}">${ico(i)}${n}</div>`).join("")}</nav>`;

const SHORT = {
  snow: { two: "Snowballs, 2 squares", far: "Snowballs, 2 or 3", plain: "Snowmen are pawns" },
  horse: { fly: "Horses fly 2", knight: "Horses are knights", wide: "Horses jump a long L", further: "Horses fly 2 or 3" },
  board: { snow: "Snow", night: "Night", crystal: "Crystal", walnut: "Walnut", stone: "Board not picked" },
  shape: { sq: "8×8", hex: "Six sides, 12 wide", mini: "6×6" },
  queen: { wild: "Krampus's queen jumps", both: "Both queens jump", normal: "Normal queens" },
};
/** The board that never leaves, with everything settled so far beside it. */
function desk(o = {}) {
  const v = view(), a = S.ans, pw = S.at === "power" || S.power;
  const line = (k, go) => `<button data-a="go:${go}" class="${S.trial[k] ? "new" : ""}">${SHORT[k][v[k]]}</button>`;
  return `<div class="desk ${v.shape === "hex" ? "wide" : ""}">${boardHtml(v, S.worn, { at: S.hand ?? undefined, ...o })}<div class="far"><h2>So far</h2>${pw ? "" : line("shape", "wish")}${line("snow", "snow")}${line("horse", "horse")}${pw ? "" : line("queen", "test")}${a.board || S.trial.board ? line("board", "board") : ""}${pw ? `<button data-a="go:power" class="${S.at === "power" ? "new" : ""}">Power: ${powName(S.at === "power" ? S.pow : S.power)}</button>` : ""}<button class="big" data-a="sheet:big">${ico("Grow", 17)} Larger</button></div></div>`;
}
const ask3 = (n, h, why, opts, input) => `${bar(NAME, talkBtn())}<div class="scroll">${desk(demo())}${S.said ? you(S.said) : ""}${wiz(h, `${S.react ? `<span>${S.react} </span>` : ""}<span class="soft">${why}</span>`)}<div>${opts}</div>${input}<p class="soft sm">Question ${n} of 3. Tap an answer to see it on the board.</p></div><footer class="foot">${glass("You pick", "youpick")}${main("Keep this", "keep", !Object.keys(S.trial).length)}</footer>`;

const createRest = `<section><h2 class="sec">Start with a template</h2><p class="soft sm" style="margin:2px 0 10px">Pick a board, change a piece or two, name it and play.</p><div class="card" style="padding:0;overflow:hidden"><div style="aspect-ratio:5/2;background:linear-gradient(transparent 45%,#000d),url(img/classic-wide.webp) center/cover;display:flex;align-items:end;padding:10px 12px"><b class="t" style="font-weight:900;font-size:21px;text-shadow:0 2px 5px #000">Standard chess</b></div></div></section>
<section><h2 class="sec" style="margin-bottom:10px">Or build your own</h2><div class="two">${[["Hammer", "Design a game", "Board and pieces"], ["Crown", "Design a piece", "How it moves and looks"]].map(([i, a, b]) => `<div class="card" style="text-align:center;padding:16px 8px"><span style="display:grid;place-items:center">${ico(i, 28)}</span><b class="t">${a}</b><p class="soft sm">${b}</p></div>`).join("")}</div></section>`;
const homeBar = () => `<header class="bar" style="padding:0 6px 0 12px;gap:9px"><img src="img/logo.webp" width="36" height="36" alt=""><img src="img/word.webp" width="128" alt="Prism Chess" style="margin-right:auto"><span class="ib">${ico("Bell")}</span><span class="ib">${ico("User")}</span></header>`;
const yours = row => `<section><h2 class="sec" style="margin-bottom:10px">Your games and pieces</h2>${row}</section>`;

const FIX = {
  normal: ["Make her a normal queen", "She already looks scary. Let the horses and snowballs be the surprise."],
  both: ["Give Mrs. Claus the same jump", "Both sides get a scary queen. Much wilder."],
  wild: ["Keep her as she is", "The villain should win. I'll say on the game's page that Santa's side is harder."],
};
const score = q => { const v = view(); return SCORES[v.snow][v.horse][q ?? v.queen]; };
const lean = ({ w, b }) => b / (w + b) > .6 ? "b" : w / (w + b) > .6 ? "w" : "";
const scoreBar = ({ w, b, d }) => `<div class="key"><span>Santa ${w}</span><span>Krampus ${b}</span></div><div class="score" role="img" aria-label="Santa won ${w}, Krampus won ${b}, ${d} drawn"><div class="a" style="width:${w / 80 * 100}%"></div><div class="d" style="width:${d / 80 * 100}%"></div><div class="b" style="width:${b / 80 * 100}%"></div></div>`;

const LOOKS = {
  K: ["Santa and Krampus", "King", "Santa in his hat, Krampus with his horns"], Q: ["The queens", "Queen", "Mrs. Claus, and a queen with ember eyes"],
  P: ["Snowmen", "Penguin", "A snowman with a scarf and a top hat"], N: ["Bell horses", "Stag", "A knight with bells on its collar"],
  B: ["Candy canes", "Candle", "A candy cane with a bow"], R: ["Trees", "Tower", "A small tree with a star"],
};
const pair = (p, neu) => `<div class="pair"><img src="img/${neu ? "n" : "f"}${p}w.webp" alt=""><img src="img/${neu ? "n" : "f"}${p}b.webp" alt=""></div>`;
const cost = () => [...ALL].filter(p => S.art[p] && !S.drawn[p]).length;
const meter = (left, spend = 0) => `<div class="meter" aria-hidden="true">${Array.from({ length: 10 }, (_, i) => `<i class="${i < left - spend ? "on" : i < left ? "spend" : ""}"></i>`).join("")}</div>`;

const SCREENS = [
  { id: "create", name: "Where it starts", draw: () => `${homeBar()}<div class="scroll"><h1 style="font-size:24px">Create</h1>
    <button class="card edge row" data-a="go:tell" style="padding:0;overflow:hidden;min-height:112px"><div class="grow" style="padding:12px 0 12px 14px"><b class="t" style="font-size:18px">Describe a game</b><p class="soft">Say what you want. The Wizard builds it with you.</p></div><div style="width:112px;align-self:stretch;background:url(img/wizcard.webp) 50% 20%/cover"></div></button>
    ${createRest}${yours(`<div class="card row"><div class="grow"><b class="t">Pocket Joust</b><p class="soft sm">6×6 · saved Dec 20</p></div><span class="btn plain" style="min-height:44px">${ico("Play", 17)} Play</span></div>`)}</div>${tabs}` },

  { id: "tell", name: "Say what you want", draw: () => `${bar("Describe a game", "", "go:create")}<div class="scroll"><div class="hero"></div>
    <h2 style="font-size:23px;margin-top:2px">What's your game?</h2>
    <textarea id="idea" rows="4" aria-label="What's your game?" placeholder="Who is fighting? What should feel different from chess?">${esc(S.idea)}</textarea>
    <div class="chips">${Object.keys(IDEAS).map(k => `<button class="chip" data-a="idea:${k}">${k}</button>`).join("")}</div>
    <p class="soft sm">Talking is free. New art costs credits, and you see the price first.</p>
    <p class="soft sm">The Wizard is AI and can get things wrong. You can change everything by hand.</p></div>
    <footer class="foot">${main("Show me a first idea", "begin", !S.idea.trim())}</footer>` },

  { id: "idea", name: "The first idea", draw: () => {
    const mini = S.trial.shape === "mini";
    return `${bar(mini ? "Snowball Fight" : NAME, talkBtn())}<div class="scroll">${desk()}${you(S.idea)}
    ${mini ? wiz("Snowball Fight", "Or make it small. Six by six, no candy canes, and snowballs from the first move. Games would take about five minutes.")
      : wiz(NAME, "I'd stay close to chess, so anyone can sit down and play. Three things are different:")}
    ${mini ? "" : `<div class="card" style="padding:2px 13px">${[["P", "Snowmen throw snowballs", "They hit a piece without moving."], ["N", "Horses can fly", "Right over a crowded board."], ["Q", "Krampus's queen jumps like a knight too", "You wanted scary. I'll watch her closely."]].map(([p, a, b], i) => `<div class="row" style="padding:9px 0;${i ? "border-top:1px solid var(--edge)" : ""}"><img src="img/f${p}${p === "Q" ? "b" : "w"}.webp" width="40" height="40" alt="" style="background:var(--tile);border-radius:3px"><div><b>${a}</b><p class="soft sm">${b}</p></div></div>`).join("")}</div><p class="soft sm">The penguins and stags are free looks from our gallery. We'll do the art last.</p>`}
    ${say("Or tell me what to change")}</div>
    <footer class="foot">${mini ? glass("Back to the first", "alt:") : glass("Another idea", "alt:mini")}${main(mini ? "Build this one" : "Build this", mini ? "onlydraw" : "go:snow")}</footer>`; } },

  { id: "snow", name: "A question about the rules", draw: () => ask3(1, "How do the snowmen fight?", "There are sixteen of them, so this sets the mood of the whole game.",
    opt("snow=two", "Snowballs, two squares ahead", "They hit what's there and stay where they are.", S.trial.snow === "two", 1) + opt("snow=far", "Snowballs, two or three squares", "Meaner. Someone gets hit early.", S.trial.snow === "far") + opt("snow=plain", "Just like pawns", "Only the look changes.", S.trial.snow === "plain"), say("Or say it your way")) },

  { id: "horse", name: "A question about a piece", draw: () => ask3(2, "How do the horses move?", "Bells on the collar should mean something.",
    opt("horse=fly", "A knight that can also fly", "The usual jump, or exactly two squares straight, over anything.", S.trial.horse === "fly", 1) + opt("horse=knight", "A normal knight", "Everyone knows it. The bells are for show.", S.trial.horse === "knight") + opt("horse=wide", "A longer L", "Three squares, then one to the side. Quick, but clumsy up close.", S.trial.horse === "wide"), say("Or say it your way")) },

  { id: "board", name: "A question about the look", draw: () => ask3(3, "Where does it happen?", "I'd take the snow. It's bright, and both sides stay easy to read.",
    `<div class="sws">${["snow", "night", "crystal", "walnut"].map(b => `<button class="opt" data-a="try:board=${b}" aria-pressed="${S.trial.board === b}"><i>${["light", "dark", "dark", "light"].map(l => `<img src="img/${b}_${l}.webp" alt="">`).join("")}</i><b>${SHORT.board[b]}</b></button>`).join("")}</div>`, say("Or say it your way", "", "Could the board be a hexagon?")) },

  { id: "wish", name: "Something it can't do yet", draw: () => `${bar(NAME, talkBtn())}<div class="scroll">${desk()}${you("Could the board be a hexagon?")}
    ${wiz("Not yet", "The game only knows square tiles so far, and I won't fake it. The closest I can build has six sides, made of squares. It's up there now.")}
    <div>${opt("shape=hex", "Use the six sides", "Long middle rows, good for horses. I'd test the game again on it.", view().shape === "hex") + opt("shape=sq", "Stay with 8×8", "Your snowballs and horses fit it well.", view().shape === "sq", 1)}</div>
    <div class="card row"><div class="grow"><b>${S.wish ? "Saved" : "Want real hexagons one day?"}</b><p class="soft sm">${S.wish ? "We'll tell you if they arrive." : "We read every wish when we choose what to build."}</p></div><button class="btn plain" data-a="wish" ${S.wish ? "disabled" : ""}>${S.wish ? ico("Check", 18) : "Save my wish"}</button></div></div>
    <footer class="foot">${main(view().shape === "hex" ? "Use the six sides" : "Stay with 8×8", "keep")}</footer>` },

  { id: "test", name: "A problem it noticed", draw: () => {
    if (S.running) return `${bar(NAME, talkBtn())}<div class="scroll">${desk()}${wiz("One moment", "Before you get attached, I'm playing it against myself. Eighty games, both sides equally good.")}<div class="meter" id="run" role="status" aria-label="Playing practice games">${"<i></i>".repeat(10)}</div></div>`;
    const first = SCORES[view().snow][view().horse].wild, q = S.trial.queen, now = q ? score(q) : first, tilt = lean(first);
    return `${bar(NAME, talkBtn())}<div class="scroll">${desk(q === "normal" || !q || q === "wild" || q === "both" ? demoQueen() : {})}
    ${(tilt === "b" ? wiz("Krampus wins too often", "I played it against myself eighty times. His queen is the reason. I made her too strong, and I'd fix that before anyone plays.") : wiz("Closer than I expected", "I played it against myself eighty times. His queen is strong, but your other rules keep her busy. I'd still calm her down for new players. It's your call."))}
    <div class="card"><p class="soft sm" style="margin-bottom:6px">${!q || q === "wild" ? "As it is now" : "Eighty new games with this change"}</p>${scoreBar(now)}${q && q !== "wild" ? `<p class="sm" style="margin-top:8px">${{ "": "That's a fair game now.", w: "Now it leans to Santa. I'd keep an eye on that.", b: "It still leans to Krampus." }[lean(now)]}</p>` : ""}</div>
    <div>${["normal", "both", "wild"].map(k => opt("queen=" + k, ...FIX[k], q === k, k === "normal")).join("")}</div>${say("Or say it your way")}</div>
    <footer class="foot">${glass("You pick", "youpick")}${main("Keep this", "keep", !q)}</footer>`; } },

  { id: "art", name: "Free looks or new art", draw: () => {
    const n = cost(), left = S.credits;
    const set = l => `aria-pressed="${[...ALL].every(p => !!S.art[p] === l.includes(p))}"`;
    return `${bar("What do they wear?", credits(left))}<div class="scroll">
    ${wiz("", "The rules are done, so now the fun part. The gallery is free. I can also draw pieces just for this game. If you only want to spend a little, draw the snowmen and the horses.")}
    <div><button class="opt" data-a="arts:" ${set("")}><b>Free looks for all</b><span>Penguins, stags and candles. Nothing to pay.</span></button><button class="opt" data-a="arts:PN" ${set("PN")}><b>Draw the snowmen and horses</b><span>2 credits. The rest stay free.</span><em>My pick</em></button><button class="opt" data-a="arts:KQRBNP" ${set(ALL)}><b>Draw all six</b><span>6 credits. Everything matches.</span></button></div>
    <h2 class="sec">Piece by piece</h2>
    <div class="card" style="padding:0">${[..."PNKQBR"].map(p => `<div class="look">${pair(p)}<div><b>${LOOKS[p][0]}</b><p class="soft sm">${S.art[p] ? LOOKS[p][2] : `${LOOKS[p][1]}, from the gallery`}</p></div><button class="sw" data-a="art1:${p}" aria-pressed="${!!S.art[p]}">${S.art[p] ? "Draw it<br>1 credit" : "Free look"}</button></div>`).join("")}</div>
    <p class="soft sm">One credit draws a piece for both sides. Example prices.</p></div>
    <footer class="foot col"><div>${meter(left, n)}<div class="row sm"><span class="grow">${n ? `This uses ${n}. You'd have ${left - n} left.` : `You keep all ${left}.`}</span><span class="soft">10 again on Monday</span></div></div>${n ? main(`${ico("Sparkles", 18)} Draw ${n} ${n === 1 ? "piece" : "pieces"} for ${n} ${n === 1 ? "credit" : "credits"}`, "draw") : main("Use the free looks", "free")}</footer>`; } },

  { id: "drawn", name: "The new art comes back", draw: () => `${bar("Your new pieces", credits(S.credits))}<div class="scroll">${wiz("", "Here they are, for both sides. Tap one you don't like.")}
    <div class="arts">${[..."PNKQBR"].map(p => `<button class="opt" data-a="tap:${p}" aria-pressed="${S.one === p}">${pair(p, S.art[p])}<b>${LOOKS[p][0]}</b><span>${S.art[p] ? "New" : "Free look"}</span></button>`).join("")}</div>
    <p class="soft sm">Our own Christmas art stands in for AI pictures here.</p></div><footer class="foot">${!S.one ? main("Put them on the board", "wear") : S.art[S.one] ? glass("Use the free look", "back1") + main("Draw again<br>1 credit", "onlydraw") : glass("Keep the free look", "tap:") + main("Draw it<br>1 credit", "new1")}</footer>` },

  { id: "change", name: "Change it by saying so", draw: () => {
    const v = view(), r = reachNew(), was = S.ans.horse;
    return `${bar(NAME, talkBtn())}<div class="scroll">${desk(S.step === "said" ? r : {})}
    ${S.step === "said" ? you("Make the horses jump further") + wiz("Done", "They can now fly two or three squares. The new squares are lit.", `<span class="soft">I played it eighty more times. ${lean(score()) ? "It leans to one side now, so I'd undo this." : Math.abs(score().w - score().b) > 8 ? `It helps ${score().w > score().b ? "Santa" : "Krampus"} a little, but I'd still call it fair.` : "It's still fair."}${S.power ? ` That's without ${powName(S.power)}.` : ""}</span>`) + `<div class="card">${scoreBar(score())}</div><div class="two"><button class="btn plain" data-a="undo">${ico("Undo", 18)} Undo</button><button class="btn plain" data-a="okay">${ico("Check", 18)} Keep it</button></div>`
      : wiz(S.step === "undone" ? "Back to how it was" : S.step === "kept" ? "Good. What else?" : S.step === "power" ? `${powName(S.power)} is in` : S.hand ? "I see you moved things" : "It's ready to play", S.step === "power" ? `Every snowman has it, on both sides. There's no score for it yet. The computer has to learn powers before I can test them.` : S.hand && !S.step ? "I kept every change you made by hand. Tell me if you want me to test it again." : "Want anything different? Just say it, as often as you like. You can always undo.") + say("What should change?", ["kept", "power"].includes(S.step) || S.ans.horse === "further" ? "" : "Make the horses jump further", [S.step === "power" && S.ans.horse !== "further" ? "Make the horses jump further" : "", S.power ? "" : WISH].filter(Boolean))}</div>
    <footer class="foot">${glass(`${ico("Hammer", 18)} Edit by hand`, "go:hand")}${main("It's finished", "go:done")}</footer>`; } },

  { id: "power", name: "Inventing a power", draw: () => {
    const v = view(), p = S.pow, q = PARTS[S.part], w = (k, t) => `<button data-a="part:${k}" aria-pressed="${S.part === k}">${t}</button>`;
    return `${bar(NAME, talkBtn(), "go:change")}<div class="scroll">${powDesk()}${you(S.powSaid)}
    ${wiz("Let's build that", `${p.what === "freeze" && /explo/i.test(S.powSaid) && /freez/i.test(S.powSaid) ? "I made the explosion a burst of snow. Nothing dies, it only freezes." : "I put this together from small parts the game knows."} Tap a part to change it.`)}
    <div class="card edge"><h2 class="t" style="font-size:19px">${powName(p)}</h2><p class="parts">When ${w("when", PARTS.when[p.when][0])}, ${w("who", PARTS.who[p.who][0])} ${w("what", PARTS.what[p.what][0])}.</p><div class="row again"><p class="soft sm grow" role="status">${sceneText(v, p)}</p><button class="btn plain" data-a="again" style="min-height:44px">${ico("Play", 17)} Again</button></div></div>
    <div id="ask">${wiz(q.ask, `<span class="soft">${q.why}</span>`)}</div>
    <div>${Object.keys(q).filter(k => k !== "ask" && k !== "why").map(k => `<button class="opt" data-a="pow:${S.part}=${k}" aria-pressed="${p[S.part] === k}"><b>${q[k][1]}</b><span>${q[k][2]}</span>${POWER[S.part] === k ? "<em>My pick</em>" : ""}</button>`).join("")}</div>
    <div class="card"><b>Kings are safe</b><p class="soft sm">${{ freeze: "A frozen king couldn't step out of check. That would feel unfair, so I keep kings out of it.", blast: "I keep kings out of it. One blast doesn't set off the next, or a single capture could clear the board.", push: "I keep kings out of it. Being pushed into check would feel unfair." }[p.what]}</p></div>
    ${say("Or say it your way")}</div>
    <footer class="foot">${glass("Leave it out", "nopower")}${main("Keep this power", "keeppower")}</footer>`; } },

  { id: "hand", name: "Today's editor", draw: () => { const v = view(); return `${bar("Design a game", `<button class="btn glass" data-a="sheet:play" style="min-height:44px">${ico("Play", 17)} Play</button>`, "go:change")}<div class="scroll">
    <div class="desk" style="flex-direction:column;gap:10px"><div class="row" style="gap:8px"><input type="text" id="gname" value="${NAME}" aria-label="Name" class="grow"><button class="btn plain" data-a="toast:Saved on this device, as today." aria-label="Save">${ico("Save", 18)}</button><button class="btn plain" data-a="toast:Today's share box opens here." aria-label="Share">${ico("Share2", 18)}</button></div><div style="display:flex;justify-content:center">${boardHtml(v, S.worn, { at: S.hand ?? undefined, tap: "put", sel: S.sq })}</div></div>
    <div class="row" style="gap:6px">${["Rules", "Looks", "Save"].map((t, i) => i ? `<button class="btn plain grow" data-a="toast:Same as today's ${t} tab." style="min-height:44px">${t}</button>` : `<div class="btn plain edge grow" style="min-height:44px">${t}</div>`).join("")}</div>
    <button class="card row" data-a="go:change"><img src="img/w.webp" width="34" height="34" alt=""><span class="grow"><b>Back to the Wizard</b><span class="soft sm" style="display:block">Your changes come along.</span></span>${ico("ChevronRight")}</button>
    <p>Choose the board, the pieces and where they start.</p>
    <div class="card"><div class="row"><h3 class="t grow">Pieces</h3>${["w", "b"].map(c => `<button class="btn plain ${S.side === c ? "edge" : ""}" data-a="side:${c}" style="min-height:44px" aria-pressed="${S.side === c}">${c === "w" ? "White" : "Black"}</button>`).join("")}</div><p class="soft sm" style="margin:8px 0">${S.sq ? "Now tap a piece to put it on that square, or Empty to clear it." : "Tap a square, then a piece."}</p>
    <div class="pal"><button data-a="piece:"><span style="display:grid;place-items:center;height:44px;margin-bottom:4px">${ico("Eraser", 26)}</span>Empty</button>${[..."KQRBNP"].map(p => `<button data-a="piece:${p}"><img src="${pic(S.side + p, S.worn)}" alt="">${{ K: "King", Q: "Queen", R: "Rook", B: "Bishop", N: "Bell Horse", P: "Snowman" }[p]}</button>`).join("")}</div></div>
    <div class="card"><h3 class="t">Board size</h3><div class="two" style="grid-template-columns:repeat(3,1fr);margin-top:10px;gap:8px">${["6×6", "8×8", "10×10"].map(t => `<div class="btn plain ${t === "8×8" && v.shape === "sq" ? "edge" : ""}" style="min-height:44px">${t}</div>`).join("")}</div></div></div>`; } },

  { id: "done", name: "The finished game", draw: () => { const s = score(), l = lean(s); return `${bar("Your game", "", "go:change")}<div class="scroll"><div class="card" style="padding:0"><div class="cover"></div><div style="padding:13px"><h2 style="font-size:21px">${NAME}</h2><p style="margin-top:6px">Santa's side against Krampus, the old monster who visits the naughty. ${blurb()}</p><p class="soft sm" style="margin-top:8px">${S.power ? `${powName(S.power)} is new, so it still needs its practice games.` : `${l === "b" ? "Santa's side is harder." : l === "w" ? "Krampus's side is harder." : "A fair fight."} Santa won ${s.w} and Krampus ${s.b} of eighty practice games.`}</p></div></div>
    <button class="btn main" data-a="sheet:play" style="width:100%;min-height:54px;font-size:16px">${ico("Play")} Play the computer</button>
    <div class="two"><button class="btn glass" data-a="sheet:both">Play both sides</button><button class="btn glass" data-a="toast:Today's invite link opens here.">Invite a friend</button></div>
    <button class="btn glass" data-a="toast:Today's share box opens here, with the guide already written." style="width:100%">${ico("Share2", 18)} Share with everyone</button>
    <div class="two"><button class="btn plain" data-a="go:change">Keep changing it</button><button class="btn plain" data-a="go:hand">Edit by hand</button></div>
    <p class="soft sm">It's saved under Create. Only you can see it until you share it.</p></div>`; } },

  { id: "back", name: "Leaving and coming back", draw: () => { const from = SCREENS.find(s => s.id === S.from); return `${homeBar()}<div class="scroll"><h1 style="font-size:24px">Create</h1>
    <button class="card edge" data-a="resume"><div class="row"><div style="width:92px;flex:none">${boardHtml(view(), S.worn, { at: S.hand ?? undefined })}</div><div class="grow"><p class="soft sm">Carry on</p><b class="t">${NAME}</b><p class="soft sm" style="margin-top:3px">You were on: ${LEFT[from.id] ?? "the first idea"}</p></div>${ico("ChevronRight")}</div></button>
    <button class="card row" data-a="go:tell"><span class="grow"><b class="t">Describe a new game</b><span class="soft sm" style="display:block">This one stays saved.</span></span>${ico("ChevronRight")}</button>
    ${createRest}${yours(`<div class="card row"><div class="grow"><b class="t">${NAME}</b><p class="soft sm">With the Wizard · not finished</p></div><button class="btn plain" data-a="resume" style="min-height:44px">Carry on</button></div>`)}</div>${tabs}`; } },

  { id: "limit", name: "When the free talk runs out", draw: () => `${bar(NAME, talkBtn())}<div class="scroll">${desk()}
    ${wiz("That's our talk for this week", "We can carry on from Monday. The game is saved just as you see it, and so is your last wish.")}
    <div class="card row">${ico("Clock")}<div class="grow"><p class="soft sm">Waiting for Monday</p><b>Could the trees grow when it snows?</b></div></div>
    <h2 class="sec">Free, any time</h2>
    <div class="two"><button class="btn glass" data-a="sheet:play">${ico("Play", 18)} Play it</button><button class="btn glass" data-a="go:hand">${ico("Hammer", 18)} Edit by hand</button></div>
    <button class="card row" data-a="toast:In the game, one credit opens the talk again."><span class="grow"><b>Can't wait?</b><span class="soft sm" style="display:block">Keep talking today for 1 credit. Example price. You have ${S.credits}.</span></span>${ico("ChevronRight")}</button></div>` },
];
const LEFT = { idea: "the first idea", snow: "how the snowmen fight", horse: "how the horses move", board: "where it happens", wish: "the shape of the board", test: "making it fair", art: "what they wear", drawn: "your new pieces", change: "last changes", power: "a power for the snowmen", limit: "last changes" };
const IDEAS = { Christmas: IDEA, Pirates: "Pirates against the navy. The rooks are ships, and the parrot can fly over everything.", "Deep sea": "Everything lives under water. The queen is a jellyfish that stings from two squares away.", "One small change": "Normal chess, but the knights can also move like kings." };
/** The board on the power screen, at the beat it's showing. */
const powDesk = () => desk(scene(view(), S.pow).beats[S.beat]);
const blurb = () => rules() + (S.power ? ` One more thing: ${powLine(S.power)}` : "");
const rules = () => { const v = view(), a = v.snow !== "plain", b = v.horse !== "knight"; return a && b ? "It's normal chess with two surprises: the snowmen throw snowballs, and the jingle bell horses can fly." : a ? "It's normal chess with one surprise: the snowmen throw snowballs." : b ? "It's normal chess with one surprise: the jingle bell horses." : "Normal chess, dressed for the snow."; };

const NOTES = `<div class="note"><h2>What stays as it is</h2><p>Nothing you designed gets removed. On Create, Describe a game goes on top and everything else moves down one place. Today's editor gets one new row, Back to the Wizard, only in games that started there.</p>
<h2>My picks, yours to change</h2><dl>
<dt>The Wizard is the helper</dt><dd>He's already the face of the game. The first screen says plainly that he's AI.</dd>
<dt>He has opinions</dt><dd>Every question shows his pick. One tap on “You pick” takes it and moves on.</dd>
<dt>Three questions, then he tests</dt><dd>Anything else comes up because you ask for it. Short enough to finish on a phone.</dd>
<dt>Powers are built from parts</dt><dd>A moment, an effect and who it catches. The Wizard combines them and can't invent a part the game doesn't have. Simple ones like Kamikaze could also be buttons in Design a piece.</dd>
<dt>Kings are safe from powers</dt><dd>At least at first. Everything else around the snowman gets caught, your own side too, unless the player changes it.</dd>
<dt>Art comes last</dt><dd>The game gets good first, and nobody spends a credit on a piece they drop later.</dd>
<dt>Talk is free up to a weekly limit</dt><dd>One credit reopens it early. All credit numbers are examples.</dd></dl>
<h2>What's real here</h2><p>The scores. I ran this game against itself in our own engine, eighty games for every mix of answers on the 8×8 board. The scary queen really did win Krampus too many.</p>
<h2>Not proven yet</h2><p>Whether AI can run this talk well, and draw six pieces that match. The six-sided board needs the missing squares planned for 1.3. No power on the new screen is in the game yet. The game and the computer both have to learn them first.</p></div>`;

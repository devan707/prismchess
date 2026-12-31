import fs from "fs";
const S={
create:["Create gets one new row and a Sets tab","Everything that's on this page today stays."],
looks:["Your sets come first in Looks","Pick one here and it's on in every game, normal chess included. Our own sets stay below."],
maker:["The set maker","Start from any set we have, then tap a piece to change it. This one began as Marble."],
swap:["Changing one piece","Three ways to get a new look. Only the AI one costs a credit."],
"edit-one":["The editor, on one piece","Buttons for a quick look, four sliders for fine tuning. Those are free. The AI buttons redraw the picture, so they cost a credit."],
"edit-set":["The same editor, on the whole set","One switch at the top. Every slider and button now works on all six."],
"ai-one":["Making a picture","Say what you want and pick a style. The cost is on the button before you press it."],
"ai-result":["What you get back","You see it large, then small on a real board, because that's how it gets played."],
"ai-set":["Making a whole set","One idea. The game suggests who plays each piece, and you can change any of them before you spend anything."],
save:["Saving it","Private or shared, and on in your own games right away."],
shared:["How another player sees it","One button to play with it. It only changes their own screen."],
empty:["When credits run out","No pop-up and no sales pitch. The idea is saved, and the free tools still work."]};
const fig=(...n)=>`<div class="row">${n.map(k=>`<figure id="${k}"><img src="img/${k}.webp" width="780" height="1688" alt="Drawing of the screen: ${S[k][0]}"${k==="create"?"":' loading="lazy"'}><figcaption><h3>${S[k][0]}</h3><p>${S[k][1]}</p></figcaption></figure>`).join("")}</div>`;
fs.writeFileSync("page/index.html",`<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Make your own chess set</title>
<meta name="claude:search" content="Phone-size drawings for Prism Chess 1.3: a chess set maker, a piece editor and an AI picture maker with weekly credits. Twelve screens in order, each with a short note, plus working sliders that recolor, outline and light up a deep sea chess set. Dark theme with frosted pastel edges.">
<style>
@font-face{font-family:Cinzel;font-weight:700;src:url(fonts/cinzel-latin-700-normal.woff2)}
@font-face{font-family:Inter;font-weight:400;src:url(fonts/inter-latin-400-normal.woff2)}
@font-face{font-family:Inter;font-weight:600;src:url(fonts/inter-latin-600-normal.woff2)}
:root{color-scheme:dark;--soft:#b4bcc4;--edge:#dfe3ea2b;--line:linear-gradient(100deg,#f2a9a3,#f2d3a0,#a5e3bd,#a3d2f0,#ccb0ef)}
*{box-sizing:border-box;min-width:0}html{scroll-padding-top:16px}
body{margin:0;background:#0b0f10;color:#eceff3;font:16px/1.55 Inter,system-ui,sans-serif;overflow-x:clip}
main{max-width:1180px;margin:auto;padding:30px 16px 72px}
h1,h2,h3{font-family:Cinzel,Georgia,serif;font-weight:700;line-height:1.15;margin:0;text-wrap:balance}
h1{font-size:clamp(31px,8.4vw,50px)}h2{font-size:clamp(24px,6.4vw,32px)}h3{font-size:19px}
p{margin:8px 0 0;max-width:62ch}.soft,figcaption p,dd{color:var(--soft)}
nav{display:flex;flex-wrap:wrap;gap:8px;margin-top:20px}
nav a{display:flex;align-items:center;min-height:44px;padding:0 14px;border:1px solid #dfe3ea70;border-radius:2px;color:inherit;text-decoration:none;font-weight:600;font-size:15px}
section{margin-top:60px}.row{display:grid;gap:40px;margin-top:22px;grid-template-columns:minmax(0,1fr)}
figure{margin:0 auto;width:100%;max-width:390px}figure img{display:block;width:100%;height:auto;border-radius:22px;border:1px solid #ffffff30}
figcaption{padding:14px 4px 0}
.try{max-width:520px;margin:56px auto 0;padding:18px 14px;border:1px solid var(--edge);border-radius:8px;background:#141a1d}
.try canvas{display:block;width:100%;height:auto;margin-top:14px;border-radius:6px;touch-action:manipulation;cursor:pointer}
.two{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:14px}#ready{display:flex;flex-wrap:wrap;gap:8px;margin-top:10px}
button{min-height:44px;padding:0 14px;border:1px solid #dfe3ea70;border-radius:3px;background:#0b0f10;color:#eceff3;font:600 15px Inter,system-ui,sans-serif;cursor:pointer}
button[aria-pressed=true]{border:2px solid transparent;background:linear-gradient(#10161a,#10161a) padding-box,var(--line) border-box}
button:disabled{opacity:.45;cursor:default}:is(a,button,input,canvas):focus-visible{outline:2px solid #ccb0ef;outline-offset:3px}
.try label{display:grid;grid-template-columns:62px minmax(0,1fr) 58px;gap:12px;align-items:center;min-height:46px;font-size:15px}
.try output{color:var(--soft);text-align:right;font-size:14px}
input[type=range]{-webkit-appearance:none;appearance:none;width:100%;height:44px;margin:0;background:none;cursor:pointer}
input::-webkit-slider-runnable-track{height:6px;border-radius:3px;background:var(--track,#39434a)}input::-moz-range-track{height:6px;border-radius:3px;background:var(--track,#39434a)}
input::-webkit-slider-thumb{-webkit-appearance:none;width:24px;height:24px;margin-top:-9px;border-radius:50%;background:#eceef3;box-shadow:0 1px 4px #0009}input::-moz-range-thumb{width:24px;height:24px;border:0;border-radius:50%;background:#eceef3}
#color{--track:linear-gradient(90deg,#cfd3d8 7%,#ca8787 9%,#cab387 20%,#87ca87 38%,#87cab3 50%,#87b0ca 60%,#8f87ca 72%,#ba87ca 84%,#ca87a4)}
dl{margin:16px 0 0;display:grid;gap:18px 40px;grid-template-columns:minmax(0,1fr)}dt{font-weight:600;font-size:17px}dd{margin:2px 0 0;max-width:60ch}
@media(min-width:760px){main{padding-inline:28px}.row{grid-template-columns:repeat(2,minmax(0,1fr))}.row.three{grid-template-columns:repeat(3,minmax(0,1fr))}dl{grid-template-columns:1fr 1fr}}
</style></head><body><main>
<h1>Make your own chess set</h1>
<p>A player builds a set, colors it, and plays any game with it. If they want a picture we don't have, AI draws it with their weekly credits.</p>
<p class="soft">These are drawings for 1.3. Nothing in the game has changed. The players are made up, and gallery pieces stand in for the AI pictures.</p>
<nav aria-label="Parts"><a href="#find">Find it</a><a href="#build">Build a set</a><a href="#edit">Edit</a><a href="#try">Try the sliders</a><a href="#ai">Make with AI</a><a href="#share">Share it</a><a href="#credits">Credits</a><a href="#yours">Your call</a></nav>

<section id="find"><h2>Where players find it</h2>${fig("create","looks")}</section>
<section id="build"><h2>Building a set</h2>${fig("maker","swap")}</section>
<section id="edit"><h2>Editing</h2><p>The AI makes the picture. The sliders lay color and light on top of it, so they're free and nothing is ever spoiled.</p>${fig("edit-one","edit-set")}
<div class="try" id="try"><h3>Try it. These sliders work.</h3><p class="soft">Tap a piece on the board to change only that one.</p>
<canvas id="board" width="960" height="320" role="img" aria-label="Six deep sea chess pieces, dark ones above and light ones below"></canvas><p id="status" role="status"></p>
<div class="two"><button type="button" id="one" aria-pressed="false">One piece</button><button type="button" id="all" aria-pressed="true">Whole set</button></div>
<div id="ready"></div>
<label for="color">Color<input type="range" id="color" min="0" max="100" value="58"><output id="color-is" for="color">Sea</output></label>
<label for="outline">Outline<input type="range" id="outline" min="0" max="100" value="30"><output id="outline-is" for="outline">Thin</output></label>
<label for="glow">Glow<input type="range" id="glow" min="0" max="100" value="35"><output id="glow-is" for="glow">Soft</output></label>
<label for="size">Size<input type="range" id="size" min="0" max="100" value="60"><output id="size-is" for="size">Normal</output></label>
<button type="button" id="undo" disabled>Undo</button></div></section>
<section id="ai"><h2>Making pictures with AI</h2>${fig("ai-one","ai-result","ai-set").replace('class="row"','class="row three"')}</section>
<section id="share"><h2>Saving and sharing</h2>${fig("save","shared")}</section>
<section id="credits"><h2>Credits</h2><p>Ten a week, as you said. A picture is one credit and a set is six. An animation would be about five, so ten covers a couple of those.</p>${fig("empty")}</section>

<section id="yours"><h2>Three things that are your call</h2><dl>
<div><dt>Can players copy a shared set and change it?</dt><dd>Drawn as use only. That leaves room to sell sets later, which you brought up. Games and pieces can already be copied, so copying would match how those work.</dd></div>
<div><dt>Is a whole set worth six of the ten?</dt><dd>Drawn that way, so a free player makes one set a week and has four credits left for fixes. Pricing it above ten would keep sets for people who earn or buy credits.</dd></div>
<div><dt>Who can use the AI maker?</dt><dd>Drawn for everyone. The game allows 13 and up, and some AI services ask for 18. The set maker and the sliders work for all ages either way.</dd></div>
</dl></section>
<section><h2>What changes in today's game</h2><p>Nothing you designed gets removed.</p><dl>
<div><dt>Create</dt><dd>One more row, Make a chess set, and a Sets tab beside Games, Pieces and Liked. When the templates you asked for go live, this row sits below them.</dd></div>
<div><dt>Looks</dt><dd>Two new groups above our own sets: yours, and ones from players. Request a skin stays at the bottom.</dd></div>
<div><dt>One piece in Looks</dt><dd>Today it only offers the gallery. It would also offer your own picture, AI and colors. The templates on the test copy already take your own picture, so both would share one menu.</dd></div>
<div><dt>Picture upload</dt><dd>Moving, resizing and removing the background work as they do now. The color sliders come right after.</dd></div>
<div><dt>Discover</dt><dd>Gets a place for shared sets. I haven't drawn that page yet.</dd></div>
</dl></section>
<section><h2>My own picks</h2><dl>
<div><dt>Small details I chose</dt><dd>Credits come back on Mondays. A failed picture costs nothing. Every picture you make is kept. The names on the ready-made buttons are mine too.</dd></div>
<div><dt>Not proven yet</dt><dd>I haven't tested whether AI can draw six pieces that truly match, or a good dark version of each light one. That's the first thing to try before building the AI part.</dd></div>
</dl></section>
</main><script src="paint.js"></script><script src="demo.js"></script></body></html>`);

// Quick check without a browser: replays the saved wins with the rules, then opens the page in jsdom,
// starts each of the three levels on each difficulty, and looks for errors and missing files.
// Needs jsdom (npm i jsdom). Run: node test/check.js
const fs = require("fs"), path = require("path"), P = path.join(__dirname, "..", "page") + "/", rooms = require(P + "engine.js");
let bad = 0; const oops = (...a) => { bad++; console.log("BAD", ...a); };
for (const [file, no, level] of [["won-1-easy", 1, "easy"], ["won-1", 1, "medium"], ["won-1-hard", 1, "hard"], ["won-2", 2, "medium"]]) {
  const C = rooms(); C.room(no, level); const g = C.start(); let n = 0;
  for (const m of JSON.parse(fs.readFileSync(path.join(__dirname, "..", file + ".json")))) { if (g[C.OVER]) break; C.play(g, m); n++; }
  console.log(file, "level", no, level, n, "moves:", g[C.OVER] > 0 ? "won" : g[C.OVER] < 0 ? "lost" : "not finished"); if (!(g[C.OVER] > 0)) console.log("  note: this recording doesn't end in a win with today's numbers");
}
(async () => {
  const { JSDOM, VirtualConsole } = require("jsdom");
  const html = fs.readFileSync(P + "index.html", "utf8").replace(/<script src=.*<\/script>/g, "").replace(/<link rel="stylesheet".*>/g, "");
  await Promise.all([1, 2, 3].flatMap(no => ["easy", "medium", "hard"].map(async level => {
    const vc = new VirtualConsole(); vc.on("jsdomError", e => oops(no, level, e.message.slice(0, 200)));
    const w = new JSDOM(html, { runScripts: "outside-only", url: "https://x.test/", virtualConsole: vc, pretendToBeVisual: true }).window, $ = i => w.document.getElementById(i), nap = ms => new Promise(r => setTimeout(r, ms));
    w.matchMedia = () => ({ matches: true, addEventListener() {} }); w.Audio = function (n) { if (!fs.existsSync(P + n)) oops("no sound", n); return { play: () => Promise.resolve() }; }; w.HTMLElement.prototype.animate = () => ({ finished: Promise.resolve(), cancel() {} });
    if (no > 1) w.localStorage.setItem("castle-rooms", JSON.stringify({ v: 4, level, no, list: [], sound: false, heard: [], best: 3 })); // a saved game puts us straight into that level
    w.eval(["engine.js", "land.js", "game.js"].map(f => fs.readFileSync(P + f, "utf8")).join("\n")); await nap(200);
    const go = async s => { for (let i = 0; i < 40; i++) { const e = w.document.querySelector(s); if (e) { e.click(); await nap(60); return; } await nap(50); } oops(no, level, "no button", s); };
    if (no === 1) { await go(`[data-go=${level}]`); await go("[data-go=on]"); await go("[data-go=play]"); for (let i = 0; i < 12 && !$("talk").hidden; i++) { $("board").click(); await nap(400); } }
    await nap(400); if (w.castle.no !== no) oops("wrong level", w.castle.no, "wanted", no);
    for (const e of w.document.querySelectorAll("img")) if (!fs.existsSync(P + e.getAttribute("src"))) oops("no picture", e.getAttribute("src"));
    console.log("page", no, level, "|", $("title").textContent, "|", w.document.querySelectorAll("#men > *").length, "pieces | turn", $("turns").textContent, "|", $("say").textContent.trim().slice(0, 90)); w.close();
  })));
  for (const [, f] of fs.readFileSync(P + "style.css", "utf8").matchAll(/url\(["']?([^"')]+)/g)) if (!/^(data|https?):/.test(f) && !f.startsWith("#") && !fs.existsSync(P + f)) oops("style.css wants", f);
  console.log("errors", bad); process.exit(bad ? 1 : 0);
})();

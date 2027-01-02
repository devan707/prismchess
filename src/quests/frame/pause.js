// What the menu has on every level, here and in the castle: the two sound switches, and the player's records.
// The app's bar above the level has the Menu button, so it's there on every screen: the first one, the story, the board and the end.
// It only needs HOST: sound, records, won and levels. The app flips the switches and keeps the records.

const LEVEL_CALLED = { easy: "Easy", normal: "Medium", hard: "Hard", impossible: "Impossible" };
const clockOf = ms => { const s = Math.round(ms / 1000), m = s / 60 | 0, two = n => String(n).padStart(2, "0"); return m < 60 ? `${m}:${two(s % 60)}` : `${m / 60 | 0}:${two(m % 60)}:${two(s % 60)}`; };
const isLoud = which => HOST.sound[which] > 0;
const soundSwitches = () => `<div class="pair">${[["effects", "Sound effects"], ["music", "Music"]].map(([k, name]) => `<button class="btn flip" role="switch" data-flip="${k}" aria-checked="${isLoud(k)}"><span>${name}</span><i aria-hidden="true"></i></button>`).join("")}</div>`;
/** How it went on each level so far. A win from before this was counted still shows its check. */
const recordTable = () => {
  const rows = HOST.levels.map(l => ({ l, r: HOST.records[l] ?? {}, won: HOST.won.includes(l) || HOST.records[l]?.wins > 0 })), old = rows.some(x => x.won && !x.r.wins), none = `<span class="none">None</span>`;
  return `<table class="marks-of"><thead><tr><th scope="col">Level</th><th scope="col">Wins</th><th scope="col">Tries</th><th scope="col">Fewest turns</th><th scope="col">Best time</th></tr></thead><tbody>${rows.map(({ l, r, won }) => `<tr><th scope="row">${LEVEL_CALLED[l]}${won ? ` <span class="won" aria-label="won">✓</span>` : ""}</th><td>${r.wins ?? 0}</td><td>${Math.max(r.tries ?? 0, r.wins ?? 0)}</td><td>${r.turns ?? none}</td><td>${r.ms ? clockOf(r.ms) : none}</td></tr>`).join("")}</tbody></table>${old ? "<p>Wins from before records were kept have a check, but no numbers.</p>" : ""}${toLeaders()}`;
};

// ---- The records to beat: before the board, after a win, and in the menu. The app knows them and sends them.
/** Everyone's records on this stage by level, or null while they don't show. */
let TOPS = null;
/** What the app says about the win that just happened. */
let BEAT = null;
const plainly = t => String(t ?? "").replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`);
/** The level that's on. The castle keeps it in HOST.playing, because its own `level` can't be seen from here, and calls Medium "medium". */
const nowOn = () => { const l = HOST.playing ?? level; return l === "medium" ? "normal" : HOST.levels.includes(l) ? l : HOST.levels[0]; };
const toLeaders = () => TOPS ? `<button class="to-leaders" data-leaders aria-haspopup="dialog">Stage leaderboard</button>` : "";
function marksTable() {
  const l = nowOn(), own = HOST.records[l] ?? {}, top = TOPS?.[l]; if (!TOPS && !own.turns && !own.ms) return "";
  const none = `<span class="none">None yet</span>`, by = (h, say) => h ? `${say(h.score)}${h.me ? "<small>You</small>" : h.name ? `<small>${plainly(h.name)}</small>` : ""}` : none;
  return `<table class="marks-of"><thead><tr><th scope="col">${LEVEL_CALLED[l]}</th><th scope="col">Fewest turns</th><th scope="col">Best time</th></tr></thead><tbody><tr><th scope="row">Your best</th><td>${own.turns ?? none}</td><td>${own.ms ? clockOf(own.ms) : none}</td></tr>${TOPS ? `<tr><th scope="row">Record</th><td>${by(top?.turns, String)}</td><td>${by(top?.time, clockOf)}</td></tr>` : ""}</tbody></table>${toLeaders()}`;
}
/** Nothing at all for somebody who hasn't won it yet, while there's nobody to beat either. */
const marksToBeat = () => `<div class="to-beat" data-marks>${marksTable()}</div>`;
const beatWords = () => BEAT ? `<p><b>${plainly(BEAT.now)}</b></p><p class="best">${plainly(BEAT.said)}</p>${BEAT.place ? `<p>${plainly(BEAT.place)}</p>` : ""}${toLeaders()}${BEAT.canPost ? `<button class="btn" data-post-stage>Post to feed</button>` : ""}` : "";
const beatLine = () => `<div id="beat" role="status">${beatWords()}</div>`;
function showMarks() { for (const e of document.querySelectorAll("[data-marks]")) e.innerHTML = marksTable(); const b = document.getElementById("beat"); if (b) b.innerHTML = beatWords(); }
addEventListener("click", e => { if (!e.target.closest("[data-leaders]")) return; e.stopPropagation(); parent.postMessage({ quest: HOST.quest, leaders: nowOn() }, window.origin); }, true);

addEventListener("click", e => { if (!e.target.closest("[data-post-stage]")) return; e.stopPropagation(); parent.postMessage({ quest: HOST.quest, postStage: nowOn() }, window.origin); }, true);

const recordSheet = () => `<div class="top"><h2>Your records</h2></div><div id="marks-of">${recordTable()}</div><button class="btn main" data-do="menu">Back</button>`;
addEventListener("click", e => { const b = e.target.closest("[data-flip]"); if (b) parent.postMessage({ quest: HOST.quest, flip: b.dataset.flip }, window.origin); });
addEventListener("message", e => {
  if (e.source !== parent || !e.data) return; const { sound, records } = e.data;
  if (sound) { Object.assign(HOST.sound, sound); for (const b of document.querySelectorAll("[data-flip]")) b.setAttribute("aria-checked", isLoud(b.dataset.flip)); }
  if (records) { HOST.records = records; const t = document.getElementById("marks-of"); if (t) t.innerHTML = recordTable(); }
  if ("tops" in e.data) TOPS = e.data.tops; if ("beat" in e.data) BEAT = e.data.beat; if (records || "tops" in e.data || "beat" in e.data) showMarks();
});

// ---- The Menu button in the app's bar
const closePause = () => { const p = document.getElementById("pause"); if (!p) return; p.remove(); parent.postMessage({ quest: HOST.quest, open: false }, window.origin); };
/** On the board it's the level's own menu. Over the first screen, the story or the end there's no game to restart, so it's a shorter one. */
function openPause() {
  const over = document.getElementById("over"), sheetOn = over.querySelector(".sheet:not(.end)");
  if (document.getElementById("pause")) return closePause();
  if (sheetOn) { over.innerHTML = ""; parent.postMessage({ quest: HOST.quest, open: false }, window.origin); return; }
  const covered = ["scene", "front", "talk", "lesson"].some(id => { const e = document.getElementById(id); return e && !e.hidden; });
  if (!covered && !over.innerHTML) { document.getElementById("menu").click(); if (over.innerHTML) return; }
  const p = document.createElement("div"); p.id = "pause";
  p.innerHTML = `<div class="sheet" role="dialog" aria-modal="true" aria-label="Menu"><div class="top"><h2>Menu</h2></div><button class="btn main" data-pause="close">Keep playing</button>${soundSwitches()}<div class="pair"><button class="btn" data-pause="records">Your records</button><button class="btn" data-pause="map">Back to the map</button></div><div data-records hidden></div></div>`;
  p.addEventListener("click", e => {
    const a = e.target === p ? "close" : e.target.closest("[data-pause]")?.dataset.pause;
    if (a === "close") closePause(); if (a === "map") parent.postMessage({ quest: HOST.quest, on: true }, window.origin);
    if (a === "records") { const t = p.querySelector("[data-records]"); t.hidden = !t.hidden; t.innerHTML = t.hidden ? "" : recordTable(); }
  });
  document.body.append(p); p.querySelector("button").focus({ preventScroll: true }); parent.postMessage({ quest: HOST.quest, open: true }, window.origin);
}
addEventListener("message", e => { if (e.source !== parent || !e.data) return; if (e.data.menu) openPause(); if (e.data.close) closePause(); });
// The story goes on with a key. Not while the menu lies over it.
addEventListener("keydown", e => { if (!document.getElementById("pause")) { if (e.key === "Escape" && document.querySelector("#over .sheet:not(.end)")) { e.stopPropagation(); openPause(); } return; } e.stopPropagation(); if (e.key === "Escape") closePause(); }, true);

// ---- From one scene to the next
/** The dark that lies over the board while one scene goes and the next comes. */
function veil(on) { let v = document.getElementById("veil"); if (!v) { v = document.createElement("div"); v.id = "veil"; document.body.append(v); void v.offsetWidth; } v.classList.toggle("on", !!on); }
/** Waits until a page's paintings can be seen, so its words don't come before them. A slow connection keeps nobody in the dark for long. */
function picturesOf(e) { return Promise.race([Promise.all([...e.querySelectorAll("img")].map(i => i.decode().catch(() => {}))), new Promise(r => setTimeout(r, 2500))]); }
/** Somebody goes to the map or the next level: the picture and the music (see QuestPlay) go softly. */
addEventListener("message", e => { if (e.source === parent && e.data?.leaving) document.documentElement.classList.add("leaves"); });
// Do not rely on garbage collection to stop an outgoing level's audio.
addEventListener("message", e => { if (e.source === parent && e.data?.dispose) dispatchEvent(new Event("quest-dispose")); });

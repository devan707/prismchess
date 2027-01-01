// What the pause menu has on every level, here and in the castle: the two sound switches, and the player's records.
// It only needs HOST: sound, records, won and levels. The app flips the switches and keeps the records.

const LEVEL_CALLED = { easy: "Easy", normal: "Medium", hard: "Hard", impossible: "Impossible" };
const clockOf = ms => { const s = Math.round(ms / 1000), m = s / 60 | 0, two = n => String(n).padStart(2, "0"); return m < 60 ? `${m}:${two(s % 60)}` : `${m / 60 | 0}:${two(m % 60)}:${two(s % 60)}`; };
const isLoud = which => HOST.sound[which] > 0;
const soundSwitches = () => `<div class="pair">${[["effects", "Sound effects"], ["music", "Music"]].map(([k, name]) => `<button class="btn flip" role="switch" data-flip="${k}" aria-checked="${isLoud(k)}"><span>${name}</span><i aria-hidden="true"></i></button>`).join("")}</div>`;
/** How it went on each level so far. A win from before this was counted still shows its check. */
const recordTable = () => {
  const rows = HOST.levels.map(l => ({ l, r: HOST.records[l] ?? {}, won: HOST.won.includes(l) || HOST.records[l]?.wins > 0 })), old = rows.some(x => x.won && !x.r.wins), none = `<span class="none">None</span>`;
  return `<table class="marks-of"><thead><tr><th scope="col">Level</th><th scope="col">Wins</th><th scope="col">Tries</th><th scope="col">Fewest turns</th><th scope="col">Best time</th></tr></thead><tbody>${rows.map(({ l, r, won }) => `<tr><th scope="row">${LEVEL_CALLED[l]}${won ? ` <span class="won" aria-label="won">✓</span>` : ""}</th><td>${r.wins ?? 0}</td><td>${Math.max(r.tries ?? 0, r.wins ?? 0)}</td><td>${r.turns ?? none}</td><td>${r.ms ? clockOf(r.ms) : none}</td></tr>`).join("")}</tbody></table>${old ? "<p>Wins from before records were kept have a check, but no numbers.</p>" : ""}`;
};
const recordSheet = () => `<div class="top"><h2>Your records</h2></div><div id="marks-of">${recordTable()}</div><button class="btn main" data-do="menu">Back</button>`;
addEventListener("click", e => { const b = e.target.closest("[data-flip]"); if (b) parent.postMessage({ quest: HOST.quest, flip: b.dataset.flip }, window.origin); });
addEventListener("message", e => {
  if (e.source !== parent || !e.data) return; const { sound, records } = e.data;
  if (sound) { Object.assign(HOST.sound, sound); for (const b of document.querySelectorAll("[data-flip]")) b.setAttribute("aria-checked", isLoud(b.dataset.flip)); }
  if (records) { HOST.records = records; const t = document.getElementById("marks-of"); if (t) t.innerHTML = recordTable(); }
});

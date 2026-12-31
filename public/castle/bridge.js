// Between this page and the app around it, see src/quests/castle/page.ts. HOST is put in before this.
const VOL = HOST.sound, APP = m => parent.postMessage({ quest: HOST.quest, ...m }, "*"), OUT = l => l === "medium" ? "normal" : l, IN = l => l === "normal" ? "medium" : l;
let PRIZE_STATE = "saving", onSound = () => {}, onClose = () => {};
const PRIZE_LINE = { saving: "Keeping your prize…", kept: "It's on your page now.", had: "You already had this one.", visitor: `Join to keep it on your page. <button class="btn" data-app="badge">Sign in or join</button>`, halfway: `Finish your account to keep it. <button class="btn" data-app="badge">Finish my account</button>`, failed: `It couldn't be saved just now. <button class="btn" data-app="again">Try again</button>`, blocked: "This browser won't keep it. Sign in, then win once more.", refused: "This one couldn't be checked, so it isn't on your page." };
const prizeLine = () => `<p id="prize" role="status">${PRIZE_LINE[PRIZE_STATE] || ""}</p>`;
addEventListener("message", e => {
  if (e.source !== parent || !e.data) return; const { sound, close, prize } = e.data;
  if (sound) { Object.assign(VOL, sound); onSound(); } if (close) onClose(); if (prize) { PRIZE_STATE = prize.state; const p = document.getElementById("prize"); if (p) p.outerHTML = prizeLine(); }
});
addEventListener("click", e => { const b = e.target.closest("[data-app]"); if (!b) return; const [a, v] = b.dataset.app.split(":"); if (a === "next") { try { sessionStorage.setItem("pc:castle:next", JSON.stringify([v, HOST.playing])); } catch {} APP({ next: v }); } else if (a === "share") APP({ share: OUT(HOST.playing) }); else APP({ [a]: true }); }, true);
/** The level somebody comes with from the stop before, once. */
const CARRIED = (() => { try { const [q, l] = JSON.parse(sessionStorage.getItem("pc:castle:next")) || []; sessionStorage.removeItem("pc:castle:next"); return q === HOST.quest && HOST.levels.includes(OUT(l)) ? l : null; } catch { return null; } })();
const keepGame = (d, turns, over) => { try { localStorage.setItem(HOST.save, JSON.stringify({ ...d, level: OUT(d.level), past: Array(turns).fill(0), over })); } catch {} };
const savedGame = () => { try { const s = JSON.parse(localStorage.getItem(HOST.save)); return s && { ...s, level: IN(s.level) }; } catch { return null; } };
const WONDOTS = l => HOST.won.includes(OUT(l)) ? " ✓" : "";

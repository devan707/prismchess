// Between this page and the app around it, see src/quests/castle/page.ts. HOST is put in before this.
const VOL = HOST.sound, APP = m => parent.postMessage({ quest: HOST.quest, ...m, ...(m.begun && { level: OUT(HOST.playing) }), ...(m.won && { won: { ...m.won, ...PLAYED } }) }, "*"), OUT = l => l === "medium" ? "normal" : l, IN = l => l === "normal" ? "medium" : l;
/** How long this game has been played: only while the board can be seen and nothing lies over it. null: it began before this was counted. */
let SPENT = 0, PLAYS = false, PLAYED = {}, HELD = false; { let beat = performance.now(); setInterval(() => { const now = performance.now(), gone = Math.min(1000, now - beat), $ = id => document.getElementById(id); beat = now; if (PLAYS && !HELD && SPENT !== null && !document.hidden && !$("over").innerHTML && $("front").hidden && $("talk").hidden) SPENT += gone; }, 250); }
let PRIZE_STATE = "saving", onSound = () => {}, onClose = () => {};
const PRIZE_LINE = { saving: "Keeping your prize…", kept: "It's on your page now.", had: "You already had this one.", visitor: `Join to keep it on your page. <button class="btn" data-app="badge">Sign in or join</button>`, halfway: `Finish your account to keep it. <button class="btn" data-app="badge">Finish my account</button>`, failed: `It couldn't be saved just now. <button class="btn" data-app="again">Try again</button>`, blocked: "This browser won't keep it. Sign in, then win once more.", refused: "This one couldn't be checked, so it isn't on your page." };
const prizeLine = () => `<p id="prize" role="status">${PRIZE_LINE[PRIZE_STATE] || ""}</p>`;
addEventListener("message", e => {
  if (e.source !== parent || !e.data) return; const { sound, close, prize } = e.data; if ("hold" in e.data) HELD = e.data.hold; /* the app shows something over the level */
  if (sound) onSound(); /* VOL has it already, see pause.js */ if (close) onClose(); if (prize) { PRIZE_STATE = prize.state; const p = document.getElementById("prize"); if (p) p.outerHTML = prizeLine(); }
});
addEventListener("click", e => { const b = e.target.closest("[data-app]"); if (!b) return; const [a, v] = b.dataset.app.split(":"); if (a === "next") { try { sessionStorage.setItem("pc:castle:next", JSON.stringify([v, HOST.playing])); } catch {} APP({ next: v }); } else if (a === "share") APP({ share: OUT(HOST.playing) }); else APP({ [a]: true }); }, true);
/** The level somebody comes with from the stop before, once. */
const CARRIED = (() => { try { const [q, l] = JSON.parse(sessionStorage.getItem("pc:castle:next")) || []; sessionStorage.removeItem("pc:castle:next"); return q === HOST.quest && HOST.levels.includes(OUT(l)) ? l : null; } catch { return null; } })();
const keepGame = (d, turns, over) => { if (!turns) SPENT = 0; PLAYS = !over; if (over) PLAYED = { turns: Math.ceil(turns / 2), ms: SPENT === null ? null : Math.round(SPENT) }; try { localStorage.setItem(HOST.save, JSON.stringify({ ...d, level: OUT(d.level), past: Array(turns).fill(0), over, spent: SPENT, at: Date.now() })); } catch {} APP({ kept: true }); };
const savedGame = () => { try { const s = JSON.parse(localStorage.getItem(HOST.save)); SPENT = s?.spent ?? null; return s && { ...s, level: IN(s.level) }; } catch { return null; } };
const WONDOTS = l => HOST.won.includes(OUT(l)) ? " ✓" : "";

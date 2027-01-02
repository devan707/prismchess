// The story moments and the music. Each stage of a quest has a scene: the mission, the chest, the dragon.
// The app's sound switch and sliders decide. HOST.sound: effects and music, 0 to 1 and beyond, where 1 is how loud they were made.
const SOUND = { stage: 0, open: false, get on() { return HOST.sound.effects > 0 || HOST.sound.music > 0; } };
const clips = {};
function hear(name, vol = .55, rate = 1) { const v = Math.min(1, vol * HOST.sound.effects); if (!v) return; try { const a = clips[name] ??= new Audio(HOST.sfx[name]); a.currentTime = 0; a.volume = v; a.preservesPitch = false; a.playbackRate = rate; a.play()?.catch(() => {}); } catch {} }

// ---- Music: one loop for each stage. Each file has a quarter second extra at both ends,
// so the loop joins up without a gap.
/** Loud enough for a phone's own speaker: about as loud as the castle. */
const LOUD = [0, .66, .56, .52], loud = stage => Math.min(1, LOUD[stage] * HOST.sound.music), tapes = []; let room = null, playing = null, filmTape = null;
let disposed = false;
function stopScore() { if (disposed) return; disposed = true; SOUND.open = false; SOUND.stage = 0; const old = playing; playing = null; filmTape?.pause(); try { old?.tape?.stop(); } catch {} void room?.close?.(); }
addEventListener("pagehide", stopScore);
addEventListener("quest-dispose", stopScore);
/** Phones only allow sound after a tap, so nothing plays before the first one. */
function openSound() { if (disposed) return; SOUND.open = true; music(SOUND.stage, true); }
// Keep retrying after a phone interrupts audio, or an earlier download failed.
addEventListener("pointerdown", openSound, true);
// On a phone it is lifting the finger that allows sound, not touching.
for (const on of ["pointerup", "click", "keydown"]) addEventListener(on, openSound, true);
async function music(stage, again) {
  if (disposed) return;
  if (stage === SOUND.stage && !again) return; SOUND.stage = stage; if (!SOUND.open) return;
  try {
    room ??= new (window.AudioContext || window.webkitAudioContext)(); const want = HOST.sound.music && !document.hidden ? stage : 0;
    if (want) room.resume?.(); if (playing?.stage === want) { if (want) playing.gain.gain.setTargetAtTime(loud(want), room.currentTime, .1); return; }
    if (playing) { const p = playing; playing = null; p.gain.gain.setTargetAtTime(0, room.currentTime, .6); setTimeout(() => { try { p.tape.stop(); } catch {} }, 3600); }
    if (!want) return; const gain = room.createGain(); gain.gain.value = 0; gain.connect(room.destination); const mine = playing = { stage: want, gain, tape: null };
    const sound = await (tapes[want] ??= fetch(HOST.music[want]).then(r => r.arrayBuffer()).then(b => room.decodeAudioData(b))); if (playing !== mine) return;
    const tape = mine.tape = room.createBufferSource(); tape.buffer = sound; tape.loop = true; tape.loopStart = .25; tape.loopEnd = LENGTH[want] + .25; tape.connect(gain); tape.start(0, .25);
    gain.gain.setTargetAtTime(loud(want), room.currentTime, want === 1 ? 1.2 : .7); if (want < 3) music.next = tapes[want + 1] ??= fetch(HOST.music[want + 1]).then(r => r.arrayBuffer()).then(b => room.decodeAudioData(b));
  } catch { tapes[stage] = undefined; playing = null; }
}
/** How many seconds each loop lasts. A quest with its own music says so itself. */
const LENGTH = [0, ...(DUNGEONS.find(q => q.id === HOST.quest)?.loops ?? [64, 43.6363, 36.923])];
document.addEventListener("visibilitychange", () => music(SOUND.stage, true));

// ---- Scenes ----
const still = HOST.calm;
/** Shows a scene until it's over or tapped away. ms 0 waits for a button. */
function scene(html, cls, ms) {
  const s = document.getElementById("scene"); s.innerHTML = html; s.className = cls; s.hidden = false;
  return new Promise(done => {
    let t = 0; const end = v => { clearTimeout(t); s.onclick = null; s.classList.add("bye"); setTimeout(() => { s.hidden = true; s.innerHTML = ""; done(v); }, still ? 0 : 260); };
    if (ms) { t = setTimeout(end, still ? Math.min(ms, 1500) : ms); const born = Date.now(); s.onclick = () => { if (still || Date.now() - born > 500) end(); }; }
    else { s.onclick = e => { const b = e.target.closest("[data-go]"); if (b) { openSound(); end(b.dataset.go); } }; }
  });
}
const lines = (list, tag = "p") => list.map((l, i) => `<${tag} style="--i:${i}">${l}</${tag}>`).join("");
const pic = (n, cls = "") => `<img src="${HOST.art["big-" + n]}" alt="" class="${cls}">`;
/** The treasure is the chest of the level: what you carry out is what you win. */
const loot = () => `chest-${level}`;
const cast = chest => `<div class="cast">${pic("lich", "boss")}${pic(chest, "gold")}${pic("arc", "hero1")}${pic("war-sword", "hero2")}${pic("wiz", "hero3")}</div>`;
/** A painted portrait, for a quest that has them (see faces in dungeons.js). */
const portrait = n => `<img class="face" src="${HOST.art["face-" + n]}" alt="">`;
/** The painted opening of a quest that has one (see opening in dungeons.js). */
let film = null; // the opening that's playing, so the app's sound switch reaches it
const SHOTS = quest => quest.opening.shots.map(s => HOST.art["open-" + s.pic]);
async function openingScene(quest) {
  const s = document.getElementById("scene"); if (still || !s.animate) return; s.className = "telling"; s.hidden = false;
  const back = SOUND.stage; music(0); // the opening owns the soundtrack, not two players at once
  const tape = filmTape = new Audio(HOST.music[4]); let fading = false, gain = null, source = null;
  if (room) { gain = room.createGain(); gain.gain.value = 0; source = room.createMediaElementSource(tape); source.connect(gain); gain.connect(room.destination);
    tape.fade = ms => { fading = true; gain.gain.cancelScheduledValues(room.currentTime); gain.gain.setValueAtTime(gain.gain.value, room.currentTime); gain.gain.linearRampToValueAtTime(0, room.currentTime + ms / 1000); }; }
  film = () => { tape.muted = HOST.sound.music <= 0; const v = Math.min(1, .8 * HOST.sound.music); if (gain) { if (!fading) gain.gain.setTargetAtTime(v, room.currentTime, .2); } else tape.volume = v; }; film();
  try { await playFilm(s, quest.opening, quest.name, { art: HOST.art, tape }); }
  finally { tape.pause(); source?.disconnect(); gain?.disconnect(); filmTape = null; film = null; s.innerHTML = ""; if (!disposed) music(back, true); }
}
/** Story cards over the board, see tales.js. */
async function cardScene(cards) {
  const s = document.getElementById("scene"); s.className = "telling"; s.hidden = false;
  await tellTale(s, cards, { art: HOST.art, calm: still, hear: n => hear(n, .5) });
  if (!still) { s.classList.add("bye"); await new Promise(r => setTimeout(r, 320)); } s.hidden = true; s.innerHTML = "";
}
/** Stage 1. The title first, since music needs a tap. Tapping a level is what goes on, so nobody gets one they didn't choose. Then the mission. */
async function missionScene(quest, levels, pick, fresh) {
  if (fresh) for (const src of SHOTS(quest)) new Image().src = src;
  const cells = quest.goal !== undefined, people = c => cells ? `<div class="cast cells">${pic(quest.rise ? "gate" : quest.hunt ? "road" : "cells")}</div>` : cast(c);
  for (const n of Object.values(quest.faces ?? {})) new Image().src = HOST.art["face-" + n]; // there by the time they're needed
  if (TALE?.start) paintings(TALE.start, HOST.art).forEach(src => { new Image().src = src; });
  const rows = `<div class="picks">${levels.map(l => `<button data-go="${l.id}"><img src="${cells ? HOST.chests[l.id] : HOST.art["big-chest-" + l.id]}" alt=""><span><b>${l.name}</b>${l.prize}. ${l.line}</span>${l.won ? "<em>Won</em>" : ""}</button>`).join("")}</div>`;
  // Whoever has won already can go straight on, without playing it again.
  const on = TALE && levels.some(l => l.won) ? `<button class="btn main" data-on>${quest.story.on ?? "Go on with the story"}</button>` : "";
  const title = scene(`${people("chest-hard")}<h2>${quest.name}</h2><p class="aim">${quest.story.aim}</p>${on}${rows}`, "title", 0);
  document.querySelector("#scene [data-on]")?.addEventListener("click", () => send({ on: true }));
  veil(true); // the board doesn't show between the first screen, the story and the mission
  pick(await title); hear("sparkle", .4); if (fresh) { await openingScene(quest); fresh(); } if (TALE?.start) await cardScene(TALE.start);
  const begun = scene(`${quest.faces ? portrait(quest.faces.mission) : people(loot())}<div class="tale"><h3>${quest.story.heading ?? "Your mission"}</h3>${lines(quest.story.mission)}</div>${marksToBeat()}<button class="btn main" data-go="play">Begin</button><button class="btn" data-go="guide">How to play</button>`, "mission", 0);
  setTimeout(veil, 500, false); return begun;
}
/** Stage 2: the chest is lifted and the floor shakes. */
function liftedScene(quest) {
  hear("sparkle"); setTimeout(() => hear("explosion", .4), still ? 0 : 900); if (!still) document.getElementById("app").classList.add("quake");
  return scene(`<div class="beam">${pic(loot())}</div><h2>${quest.story.lifted[0]}</h2><p>${quest.story.lifted[1]}</p>`, "moment lifted", 3400).then(() => document.getElementById("app").classList.remove("quake"));
}
/** Stage 3: the dragon comes down. */
function landedScene(quest) {
  hear("lightning", .6); setTimeout(() => { hear("explosion", .7); hear("fire-breath", .7); if (!still) document.getElementById("app").classList.add("quake"); }, still ? 0 : 820);
  return scene(`<div class="fire"></div><div class="dive">${pic("dra")}</div><h2>${quest.story.landed[0]}</h2><p>${quest.story.landed[1]}</p>`, "moment landed", 4200).then(() => document.getElementById("app").classList.remove("quake"));
}
/** He has his sword back. */
function armedScene(quest) {
  hear("gear", .42); return scene(`${portrait(quest.faces.armed)}<h2>${quest.story.armed[0]}</h2><p>${quest.story.armed[1]}</p>`, "moment painted", 3600);
}

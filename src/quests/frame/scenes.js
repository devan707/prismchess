// The story moments and the music. Each stage of a quest has a scene: the mission, the chest, the dragon.
// The app's sound switch and sliders decide. HOST.sound: effects and music, 0 to 1 and beyond, where 1 is how loud they were made.
const SOUND = { stage: 0, open: false, get on() { return HOST.sound.effects > 0 || HOST.sound.music > 0; } };
const clips = {};
function hear(name, vol = .55) { const v = Math.min(1, vol * HOST.sound.effects); if (!v) return; try { const a = clips[name] ??= new Audio(HOST.sfx[name]); a.currentTime = 0; a.volume = v; a.play()?.catch(() => {}); } catch {} }

// ---- Music: one loop for each stage. Each file has a quarter second extra at both ends,
// so the loop joins up without a gap.
const LOUD = [0, .3, .3, .34], loud = stage => Math.min(1, LOUD[stage] * HOST.sound.music), tapes = []; let room = null, playing = null;
/** Phones only allow sound after a tap, so nothing plays before the first one. */
function openSound() { SOUND.open = true; music(SOUND.stage, true); }
async function music(stage, again) {
  if (stage === SOUND.stage && !again) return; SOUND.stage = stage; if (!SOUND.open) return;
  try {
    room ??= new (window.AudioContext || window.webkitAudioContext)(); const want = HOST.sound.music && !document.hidden ? stage : 0;
    if (want) room.resume?.(); if (playing?.stage === want) { if (want) playing.gain.gain.setTargetAtTime(loud(want), room.currentTime, .1); return; }
    if (playing) { const p = playing; playing = null; p.gain.gain.setTargetAtTime(0, room.currentTime, .35); setTimeout(() => { try { p.tape.stop(); } catch {} }, 2200); }
    if (!want) return; const gain = room.createGain(); gain.gain.value = 0; gain.connect(room.destination); const mine = playing = { stage: want, gain, tape: null };
    const sound = await (tapes[want] ??= fetch(HOST.music[want]).then(r => r.arrayBuffer()).then(b => room.decodeAudioData(b))); if (playing !== mine) return;
    const tape = mine.tape = room.createBufferSource(); tape.buffer = sound; tape.loop = true; tape.loopStart = .25; tape.loopEnd = LENGTH[want] + .25; tape.connect(gain); tape.start(0, .25);
    gain.gain.setTargetAtTime(loud(want), room.currentTime, want === 1 ? 1.2 : .25); if (want < 3) music.next = tapes[want + 1] ??= fetch(HOST.music[want + 1]).then(r => r.arrayBuffer()).then(b => room.decodeAudioData(b));
  } catch { tapes[stage] = undefined; playing = null; }
}
const LENGTH = [0, 64, 43.6363, 36.923];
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
const cast = chest => `<div class="cast">${pic("lich", "boss")}${pic(chest, "gold")}${pic("arc", "hero1")}${pic("war", "hero2")}${pic("wiz", "hero3")}</div>`;
/** Stage 1. The title first, since music needs a tap. Tapping a level is what goes on, so nobody gets one they didn't choose. Then the mission. */
async function missionScene(quest, levels, pick) {
  const cells = quest.goal === "everyone", people = c => cells ? `<div class="cast cells">${pic("cells")}</div>` : cast(c);
  const rows = `<div class="picks">${levels.map(l => `<button data-go="${l.id}"><img src="${cells ? HOST.chests[l.id] : HOST.art["big-chest-" + l.id]}" alt=""><span><b>${l.name}</b>${l.prize}. ${l.line}</span>${l.won ? "<em>Won</em>" : ""}</button>`).join("")}</div>`;
  pick(await scene(`${people("chest-hard")}<h2>${quest.name}</h2><p class="aim">${quest.story.aim}</p>${rows}`, "title", 0)); hear("sparkle", .4);
  return scene(`${people(loot())}<div class="tale"><h3>${quest.story.heading ?? "Your mission"}</h3>${lines(quest.story.mission)}</div><button class="btn main" data-go="play">Begin</button><button class="btn" data-go="guide">How to play</button>`, "mission", 0);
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
/** Somebody was let out of a cell. `last`: that was all there was to do, so on to the gate. */
function freedScene(quest, who, last) {
  const [head, line] = last ? quest.story.freedLast : quest.story.freed;
  hear("sparkle");
  return scene(`<div class="beam">${pic(who)}</div><h2>${head}</h2><p>${line}</p>`, "moment lifted", 2800);
}
/** The first guard fell, and somebody rings the bell. */
const BELL = `<svg class="bell" viewBox="0 0 100 100"><path d="M50 8a7 7 0 0 1 7 7v3c15 3 23 16 23 32 0 18 4 24 11 31H9c7-7 11-13 11-31 0-16 8-29 23-32v-3a7 7 0 0 1 7-7z" fill="#e9a93c" stroke="#3a2205" stroke-width="3"/><path d="M34 32c-5 8-6 17-6 28" stroke="#ffe7ae" stroke-width="4"/><path d="M40 84a10 10 0 0 0 20 0z" fill="#a96a17" stroke="#3a2205" stroke-width="3"/></svg>`;
function alarmScene(quest) {
  hear("lightning", .5); setTimeout(() => hear("explosion", .35), still ? 0 : 500);
  return scene(`<div class="beam ring">${BELL}</div><h2>${quest.story.alarm[0]}</h2><p>${quest.story.alarm[1]}</p>`, "moment lifted alarm", 2800);
}
/** The one the alarm brought comes in. */
function guestScene(quest, who) {
  hear("lightning", .6); setTimeout(() => hear("raise", .7), still ? 0 : 700);
  return scene(`<div class="dive">${`<img src="${HOST.art[who]}" alt="">`}</div><h2>${quest.story.landed[0]}</h2><p>${quest.story.landed[1]}</p>`, "moment landed night", 3800);
}

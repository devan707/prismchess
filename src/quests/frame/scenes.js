// The story moments and the music. Each stage of a quest has a scene: the mission, the chest, the dragon.
// The app's sound switch and sliders decide. HOST.sound: effects and music, 0 to 1 and beyond, where 1 is how loud they were made.
const SOUND = { stage: 0, open: false, get on() { return HOST.sound.effects > 0 || HOST.sound.music > 0; } };
const clips = {};
function hear(name, vol = .55, rate = 1) { const v = Math.min(1, vol * HOST.sound.effects); if (!v) return; try { const a = clips[name] ??= new Audio(HOST.sfx[name]); a.currentTime = 0; a.volume = v; a.preservesPitch = false; a.playbackRate = rate; a.play()?.catch(() => {}); } catch {} }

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
/** The painted opening of a quest that has one (see opening in dungeons.js): four pictures the camera drifts over, a line for each, then the title.
 * Skip is there from the start. It ends by itself, and waits while the page is out of sight. */
let film = null; // the opening that's playing, so the app's sound switch reaches it
const SHOTS = quest => quest.opening.shots.map(s => HOST.art["open-" + s.pic]);
async function openingScene(quest) {
  const o = quest.opening, s = document.getElementById("scene"), ends = i => o.shots[i + 1]?.at ?? o.title; if (still || !s.animate) return;
  s.innerHTML = `<div class="film">${SHOTS(quest).map(src => `<img src="${src}" alt="">`).join("")}<i></i>${o.shots.map(q => `<p>${q.say}</p>`).join("")}<h2>${quest.name}</h2></div><button class="btn" data-skip>Skip</button>`; s.className = "opening"; s.hidden = false;
  const pics = [...s.querySelectorAll("img")], says = [...s.querySelectorAll(".film p")]; let over = false, done, tape = null, all = []; const ended = new Promise(r => done = r);
  const end = () => { if (over) return; over = true; tape?.pause(); film = null; document.removeEventListener("visibilitychange", look); done(); }, look = () => { for (const a of all) document.hidden ? a.pause() : a.play(); document.hidden ? tape?.pause() : tape?.play()?.catch(() => {}); };
  s.onclick = e => { if (e.target.closest("[data-skip]")) end(); };
  await Promise.race([Promise.all(pics.slice(0, 2).map(p => p.decode().catch(() => {}))), new Promise(r => setTimeout(r, 2500)), ended]);
  if (!over) {
    const run = (el, frames, from, to, how = {}) => all.push(el.animate(frames, { delay: from * 1000, duration: (to - from) * 1000, fill: "both", ...how }));
    const view = ([x, y, z]) => { const cap = v => Math.max(-.5 + .5 / z, Math.min(.5 - .5 / z, v)); return `scale(${z}) translate(${cap(.5 - x / 1080) * 100}%,${cap(.5 - y / 1350) * 100}%)`; };
    o.shots.forEach((q, i) => {
      run(pics[i], [{ transform: view(q.from) }, { transform: view(q.to) }], q.at, ends(i) + (i < o.shots.length - 1 ? .55 : o.end - o.title)); run(pics[i], [{ opacity: 0 }, { opacity: 1 }], q.at, q.at + (i ? .55 : .7));
      run(says[i], [{ opacity: 0 }, { opacity: 1, offset: .15 }, { opacity: 1, offset: .88 }, { opacity: 0 }], q.at + .45, ends(i) - .05);
    });
    run(s.querySelector(".film i"), [{ opacity: 0 }, { opacity: 1 }], o.title - .15, o.title + .2); run(s.querySelector("h2"), [{ opacity: 0 }, { opacity: 1 }], o.title - .15, o.title + .2);
    run(s.querySelector(".film"), [{ opacity: 1 }, { opacity: 0 }], o.end - .5, o.end, { fill: "forwards" }); all.at(-1).onfinish = end;
    tape = new Audio(HOST.music[4]); film = () => { tape.volume = Math.min(1, .8 * Math.max(HOST.sound.music, HOST.sound.effects)); }; film(); tape.play()?.catch(() => {}); // a phone that wants a tap first leaves it silent
    document.addEventListener("visibilitychange", look); await ended;
  }
  s.onclick = null; for (const a of all) a.cancel(); s.innerHTML = "";
}
/** Stage 1. The title first, since music needs a tap. Tapping a level is what goes on, so nobody gets one they didn't choose. Then the mission. */
async function missionScene(quest, levels, pick, fresh) {
  if (fresh) for (const src of SHOTS(quest)) new Image().src = src;
  const cells = quest.goal !== undefined, people = c => cells ? `<div class="cast cells">${pic(quest.rise ? "gate" : quest.hunt ? "road" : "cells")}</div>` : cast(c);
  for (const n of [...Object.values(quest.faces ?? {}), ...quest.story.spot ? ["spots"] : []]) new Image().src = HOST.art["face-" + n]; // there by the time they're needed
  const rows = `<div class="picks">${levels.map(l => `<button data-go="${l.id}"><img src="${cells ? HOST.chests[l.id] : HOST.art["big-chest-" + l.id]}" alt=""><span><b>${l.name}</b>${l.prize}. ${l.line}</span>${l.won ? "<em>Won</em>" : ""}</button>`).join("")}</div>`;
  pick(await scene(`${people("chest-hard")}<h2>${quest.name}</h2><p class="aim">${quest.story.aim}</p>${rows}`, "title", 0)); hear("sparkle", .4); if (fresh) { await openingScene(quest); fresh(); }
  return scene(`${quest.faces ? portrait(quest.faces.mission) : people(loot())}<div class="tale"><h3>${quest.story.heading ?? "Your mission"}</h3>${lines(quest.story.mission)}</div><button class="btn main" data-go="play">Begin</button><button class="btn" data-go="guide">How to play</button>`, "mission", 0);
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
  return quest.faces ? scene(`${portrait(quest.faces.freed)}<h2>${head}</h2><p>${line}</p>`, "moment painted", 3600) : scene(`<div class="beam">${pic(who)}</div><h2>${head}</h2><p>${line}</p>`, "moment lifted", 2800);
}
/** He has his sword back. */
function armedScene(quest) {
  hear("sparkle"); return scene(`${portrait(quest.faces.armed)}<h2>${quest.story.armed[0]}</h2><p>${quest.story.armed[1]}</p>`, "moment painted", 3600);
}
/** The Warrior sees who has his shield. */
function spotScene(quest, foe) {
  hear("capture", .5); return scene(`${portrait("spots")}<div class="thief">${foe}</div><h2>${quest.story.spot[0]}</h2><p>${quest.story.spot[1]}</p>`, "moment painted spot", 5200);
}
/** The Wizard steps out on the road. */
function lightScene(quest) {
  return scene(`<div class="beam wizard">${pic("wiz")}</div><h2>${quest.story.light[0]}</h2><p>${quest.story.light[1]}</p>`, "moment lifted", 4200);
}

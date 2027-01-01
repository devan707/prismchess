import { SPEAKERS } from "./tales.js";

// The castle's practice yard: a small board to play on in the middle of the story, with the taps and marks of the levels.
// Nothing can be lost here. The steps, with every word, stand in tales.js. You play whoever they have you tap: the Warrior, then the Princess, then the king.
// night: it starts dark, for the same day. at: where everybody stands then.

export const WIDE = 6, LONG = 7;
const U = 40, SKY = 46, HIGH = SKY + LONG * U;
/** Where everybody stands, by row and column. Row 0 is the castle wall, and the king's brother stands in its open arch. */
export const YARD = { warrior: [4, 2], king: [1, 2], princess: [5, 0], hawk: [4, 0], brother: [0, 4] };
/** Three straw targets: the near one she already shoots, one beside it, and the far one she is asked to take. */
export const TARGETS = [[2, 3], [2, 4], [2, 5]];
/** The far target. She walks one square to [6, 1], then waits for a tap before she shoots it. */
export const TARGET = [2, 5], LOOKS = { king: "king", warrior: "war-sword", princess: "princess", hawk: "hawk", brother: "brother" };
/** The near target she practises on before anybody asks for the far one. */
const NEAR = TARGETS[0];

/** The same dice every time, so the ground is always the same. */
const dice = (seed) => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
/** The wall with its battlements, the arch, and the flagstones, by daylight. One square is 40 units. */
function ground() {
  const rnd = dice(41), f = (x) => +x.toFixed(1), W = WIDE * U, floor = SKY + U, S = 'stroke="#2b2620"';
  let h = `<defs><linearGradient id="y-wall" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#c9bda6"/><stop offset="1" stop-color="#94866f"/></linearGradient><linearGradient id="y-in" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#2a2430"/><stop offset="1" stop-color="#5a4433"/></linearGradient><linearGradient id="y-cloth" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#33589c"/><stop offset="1" stop-color="#1f3a70"/></linearGradient><linearGradient id="y-shade" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#3a2c18" stop-opacity=".5"/><stop offset="1" stop-color="#3a2c18" stop-opacity="0"/></linearGradient><radialGradient id="y-warm"><stop stop-color="#ffd98a" stop-opacity=".95"/><stop offset=".45" stop-color="#ffb04a" stop-opacity=".5"/><stop offset="1" stop-color="#ff9a2e" stop-opacity="0"/></radialGradient></defs>`;
  for (let r = 1; r < LONG; r++) for (let c = 0; c < WIDE; c++) {
    const x = c * U, y = SKY + r * U; h += `<rect x="${x}" y="${y}" width="${U + .4}" height="${U + .4}" fill="${(r + c) % 2 ? "#a8977a" : "#cdbd9c"}"/>`;
    let grit = ""; for (let i = 0; i < 9; i++) grit += `M${f(x + 3 + rnd() * 34)} ${f(y + 3 + rnd() * 34)}h${f(1 + rnd() * 2)}`; h += `<path d="${grit}" stroke="#5b4c36" stroke-width="1" opacity=".35"/>`;
    if (rnd() < .45) h += `<path d="M${f(x + 6 + rnd() * 10)} ${f(y + 8 + rnd() * 22)}l${f(6 + rnd() * 5)} ${f(rnd() * 7 - 3)}l${f(4 + rnd() * 6)} ${f(rnd() * 8 - 2)}" stroke="#6f5f47" stroke-width=".8" opacity=".55" fill="none"/>`;
    h += `<path d="M${x + 1} ${y + U}V${y + 1}h${U - 1}" stroke="#fff3d6" stroke-width=".9" opacity=".35" fill="none"/>`;
  }
  // straw under the target, trodden along where people practise
  for (let i = 0; i < 46; i++) { const a = i < 30, x = a ? 118 + rnd() * 40 : 60 + rnd() * 70, y = a ? floor + 56 + rnd() * 22 : floor + 40 + rnd() * 80, t = rnd() * 3.14; h += `<path d="M${f(x)} ${f(y)}l${f(Math.cos(t) * 6)} ${f(Math.sin(t) * 3)}" stroke="#ecd07c" stroke-width="1.1" opacity="${a ? .8 : .4}"/>`; }
  // the wall
  h += `<rect y="${SKY - 14}" width="${W}" height="${U + 14}" fill="url(#y-wall)"/>`;
  for (let i = 0; i < 7; i++) h += `<path d="M${i * 38 - 8} ${SKY - 13}v-17h22v17z" fill="#c4b89f" ${S} stroke-width="1.3"/><path d="M${i * 38 - 6} ${SKY - 28.500}h18" stroke="#fff6e0" stroke-width="1.2" opacity=".7"/>`;
  h += `<rect x="-2" y="${SKY - 15}" width="${W + 4}" height="5" fill="#d9cdb4" ${S} stroke-width="1.2"/>`;
  for (let y = 0; y < 4; y++) for (let x = -1; x < 11; x++) { const k = rnd(); h += `<path d="M${f(x * 25 + (y % 2) * 12 + 1)} ${f(SKY - 9 + y * 12.2)}h23v11h-23z" fill="${["#b8ab92", "#a99b81", "#c3b69d"][(k * 3) | 0]}" stroke="#7d6f58" stroke-width=".8"/>`; }
  for (const x of [14, 146]) h += `<path d="M${x} ${SKY - 9}h24v34l-12 8-12-8z" fill="url(#y-cloth)" ${S} stroke-width="1.3"/><path d="M${x + 12} ${SKY - 1}l5 5-5 13-5-13z" fill="#e9f4ff" stroke="#f0cf86" stroke-width="1.2"/><path d="M${x - 3} ${SKY - 9}h30" stroke="#5b4326" stroke-width="2.600"/>`;
  // two wooden practice swords, crossed behind a shield
  const wooden = (a) => `<g transform="translate(66 ${SKY + 16}) rotate(${a})" stroke-linecap="round"><path d="M0 -15v33" stroke="#2b2620" stroke-width="4.600"/><path d="M-5 9h10" stroke="#2b2620" stroke-width="4.400"/><path d="M0 -14.500V9" stroke="#e8c48a" stroke-width="2.600"/><path d="M0 10v7.500" stroke="#7a4a22" stroke-width="2.600"/><path d="M-5 9h10" stroke="#b07a3e" stroke-width="2.200"/></g>`;
  h += wooden(48) + wooden(-48) + `<circle cx="66" cy="${SKY + 14}" r="9" fill="#33589c" ${S} stroke-width="1.6"/><circle cx="66" cy="${SKY + 14}" r="6.800" fill="none" stroke="#f0cf86" stroke-width="1.6"/><circle cx="66" cy="${SKY + 14}" r="2.400" fill="#f0cf86"/>`;
  // the open arch, with a lamp burning inside that you only notice when it gets dark
  h += `<path d="M157 ${floor}V${SKY + 8}a21 21 0 0 1 42 0V${floor}z" fill="#d9cdb4" ${S} stroke-width="1.4"/><path d="M161 ${floor}V${SKY + 8}a17 17 0 0 1 34 0V${floor}z" fill="url(#y-in)" ${S} stroke-width="1.2"/>`;
  h += `<rect y="${floor}" width="${W}" height="16" fill="url(#y-shade)"/><path d="M0 ${floor}h${W}" ${S} stroke-width="1.6"/><path d="M155 ${floor + 1}h46v4h-46z" fill="#e3d8c1" ${S} stroke-width="1"/>`;
  // the straw targets, on their legs
  for (const [tr, tc] of TARGETS) {
    const [tx, ty] = [(tc + .5) * U, SKY + (tr + .5) * U - 1];
    h += `<ellipse cx="${tx}" cy="${ty + 18}" rx="17" ry="3.500" fill="#2b1c08" opacity=".35"/><path d="M${tx - 7} ${ty}l-6 18M${tx + 7} ${ty}l6 18" stroke="#2b2620" stroke-width="4.500"/><path d="M${tx - 7} ${ty}l-6 18M${tx + 7} ${ty}l6 18" stroke="#8a6038" stroke-width="2.500"/>` + [[16.5, "#2b2620"], [15, "#e6c66f"], [11.5, "#f4ecda"], [8, "#b8443a"], [4, "#f4e3a0"]].map(([r, c]) => `<circle cx="${tx}" cy="${ty - 1}" r="${r}" fill="${c}"/>`).join("") + `<circle cx="${tx}" cy="${ty - 1}" r="13.300" fill="none" stroke="#a8863c" stroke-width="1" stroke-dasharray="3 2"/>`;
  }
  return `<svg class="yd-land" viewBox="0 0 ${W} ${HIGH}" aria-hidden="true">${h}</svg>`;
}
/** The outline of the wall and the ground, so the dark lies on them and not on the sky behind the battlements. */
const OUTLINE = (() => {
  const p = [[0, HIGH], [0, SKY - 15]], W = WIDE * U; for (let i = 0; i < 7; i++) { const a = Math.max(0, i * 38 - 8), b = Math.min(W, i * 38 + 14); if (a < W) p.push([a, SKY - 15], [a, SKY - 30], [b, SKY - 30], [b, SKY - 15]); } p.push([W, SKY - 15], [W, HIGH]);
  return `polygon(${p.map(([x, y]) => `${+(x * 100 / W).toFixed(2)}% ${+(y * 100 / HIGH).toFixed(2)}%`).join(",")})`;
})();
const LAMP = `<svg class="yd-lamp" viewBox="0 0 ${WIDE * U} ${HIGH}" aria-hidden="true"><circle cx="178" cy="${SKY + 16}" r="46" fill="url(#y-warm)"/></svg>`;
const ARROW = `<svg viewBox="0 0 40 40" aria-hidden="true"><path d="M8 20h22" stroke="#1a1510" stroke-width="4"/><path d="M8 20h22" stroke="#d9b27a" stroke-width="2"/><path d="M29 15.500l8 4.500-8 4.500z" fill="#dfe6ec" stroke="#1a1510" stroke-width="1.2"/><path d="M12 20l-5-4M12 20l-5 4M9 20l-5-4M9 20l-5 4" stroke="#e8eef4" stroke-width="1.6"/></svg>`;
const SPARK = `<svg viewBox="0 0 40 40" aria-hidden="true">${Array.from({ length: 10 }, (_, i) => { const a = i * .628, l = i % 2 ? 12 : 19; return `<path d="M${(20 + Math.cos(a) * 4).toFixed(1)} ${(20 + Math.sin(a) * 4).toFixed(1)}L${(20 + Math.cos(a) * l).toFixed(1)} ${(20 + Math.sin(a) * l).toFixed(1)}" stroke="${i % 2 ? "#ffd36f" : "#fff"}" stroke-width="${i % 2 ? 1.6 : 2.4}" stroke-linecap="round"/>`; }).join("")}<circle cx="20" cy="20" r="4.500" fill="#fff"/></svg>`;

const FINGER = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 11.500V5a1.700 1.700 0 0 1 3.400 0v5l4.700 1c1.300.3 2.100 1.400 1.900 2.700l-.8 4.700A3.200 3.200 0 0 1 15 21h-2.600c-1 0-1.900-.5-2.500-1.300L6 14.600c-.5-.7-.4-1.600.2-2.100.6-.5 1.500-.5 2 .1z"/></svg>`;

/** Plays the yard's steps. Resolves when they're over, and says whether they were skipped.
 *  art: a picture's address by its name. hear(name, loudness): plays a sound and may give back its Audio. calm: nothing moves by itself. names: what everybody is called. */
export function playYard(root, steps, { art, calm = false, hear = () => {}, night = false, at: stand = YARD, names = SPEAKERS }) {
  return new Promise((done) => {
    root.innerHTML = `<div class="yd${calm ? " yd-calm" : ""}${night ? " yd-night" : ""}" role="dialog" aria-modal="true" aria-label="The practice yard"><i class="yd-sky"></i><i class="yd-late"></i><div class="yd-all"><div class="yd-board">${ground()}<div class="yd-men"></div><i class="yd-dark" style="clip-path:${OUTLINE}"></i>${LAMP}<div class="yd-marks"></div></div><div class="yd-words" aria-live="polite"></div></div><button class="st-skip">Skip yard</button></div>`;
    const box = root.firstChild, board = box.querySelector(".yd-board"), men = box.querySelector(".yd-men"), marks = box.querySelector(".yd-marks"), words = box.querySelector(".yd-words");
    const spot = ([r, c]) => ({ left: `${c * 100 / WIDE}%`, top: `${(SKY + r * U) * 100 / HIGH}%` }), at = structuredClone(stand), who = {};
    for (const n in LOOKS) { const e = document.createElement("div"); e.className = `yd-man yd-${n}`; e.innerHTML = `<img src="${art[`big-${LOOKS[n]}`]}" alt="">`; Object.assign(e.style, spot(at[n])); who[n] = e; men.append(e); }
    let over = false, answer = null, birds = null, quiet = night, you = null, chirp = 0, lastChirp = false;
    /** The one you play, who glows. */
    const play = (n) => { if (you === n) return; who[you]?.classList.remove("yd-you"); who[you = n].classList.add("yd-you"); };
    const first = steps.find((s) => s.tap); if (first) play(first.tap);
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    const move = (e, frames, ms, how = {}) => (calm || !e.animate ? Promise.resolve() : e.animate(frames, { duration: ms, easing: "ease-in-out", ...how }).finished.catch(() => {}));
    // the birds, a little quiet, at a random time now and then, until it gets dark. Never twice in a row. A phone may want a tap before it plays anything.
    const sing = () => { if (over || quiet || document.hidden) return; if (birds && !birds.paused && !birds.ended) return; birds = hear("birds", .1) ?? null; if (birds) { birds.loop = false; if (birds.paused) void birds.play()?.catch?.(() => {}); } };
    const hush = (ms) => { quiet = true; const b = birds; birds = null; if (!b) return; const from = b.volume, t0 = Date.now(), t = setInterval(() => { const k = Math.min(1, (Date.now() - t0) / ms); b.volume = from * (1 - k); if (k === 1) { b.pause(); clearInterval(t); } }, 40); };
    const seen = () => { if (document.hidden) birds?.pause(); };
    const later = () => { chirp = setTimeout(() => { if (over) return; if (lastChirp) lastChirp = false; else if (!quiet && !document.hidden && Math.random() < .55) { sing(); lastChirp = true; } later(); }, 7000 + Math.random() * 11000); };
    const end = (skipped) => { if (over) return; over = true; hush(300); clearInterval(practice); clearTimeout(chirp); document.removeEventListener("keydown", key, true); document.removeEventListener("visibilitychange", seen); answer?.(); if (!skipped || calm) return done(skipped); box.classList.add("yd-out"); setTimeout(() => done(true), 450); };
    const key = (e) => { if (e.key === "Escape") { e.stopPropagation(); end(true); } };
    document.addEventListener("keydown", key, true); document.addEventListener("visibilitychange", seen);

    // she shoots by herself while the two of them are at it, at the near target on her diagonal
    let flying = false, aimed = false; const stuck = [];
    const aim = (from, to) => `${Math.atan2(to[0] - from[0], to[1] - from[1]) * 180 / Math.PI}deg`;
    const fire = async (keep, to = TARGET) => {
      if (over || flying) return; flying = true;
      const from = at.princess, a = document.createElement("div"), high = [-.1, .06, -.02][stuck.length % 3];
      a.className = "yd-man yd-arrow"; a.innerHTML = ARROW; a.style.rotate = aim(from, to); Object.assign(a.style, spot(from)); men.append(a); hear("launch-arrow", .16);
      void move(who.princess.firstChild, [{ translate: "0" }, { translate: "-4% 0" }, { translate: "0" }], 260);
      if (calm) Object.assign(a.style, spot([to[0] + high, to[1]]));
      else await move(a, [{ ...spot(from) }, { ...spot([to[0] + high, to[1]]) }], 300, { easing: "linear" });
      if (!over) hear("hit-arrow", .16); Object.assign(a.style, spot([to[0] + high, to[1]]));
      if (keep) { stuck.push(a); if (stuck.length > 3) stuck.shift().remove(); } else a.remove();
      flying = false;
    };
    const shoot = async () => { if (quiet || calm || document.hidden || aimed || String(at.princess) !== String(YARD.princess)) return; await fire(true, NEAR); };
    const practice = setInterval(shoot, 3600); setTimeout(shoot, 1300);
    later();

    /** The words under the board. What to tap is a small sign with a finger on it. What somebody says comes with their painted face and who they are. */
    const tell = (text, n) => {
      const e = document.createElement("div"), p = document.createElement("p"); p.textContent = text; box.classList.toggle("yd-talk", !!n);
      if (n) { const b = document.createElement("b"), t = document.createElement("div"); b.textContent = names[n]; t.append(b, p); e.className = "yd-said"; e.innerHTML = `<img src="${art[`who-${n}`]}" alt="">`; e.append(t); } else { e.className = "yd-sign"; e.innerHTML = FINGER; e.append(p); }
      words.replaceChildren(e); void move(e, [{ opacity: 0, translate: "0 6px" }, { opacity: 1, translate: "0" }], 240);
    };
    const hold = () => { words.innerHTML = ""; box.classList.remove("yd-talk"); };
    /** Lights up one square and waits for a tap on it. A tap beside it makes it flash. */
    const ask = (s, say, mark, label) => new Promise((ok) => {
      tell(say); marks.innerHTML = `<button class="yd-here${mark ? ` yd-${mark}` : ""}"><i></i></button>`; const b = marks.firstChild; b.setAttribute("aria-label", label); Object.assign(b.style, spot(s)); b.focus({ preventScroll: true });
      answer = () => { answer = null; marks.innerHTML = ""; ok(); };
      box.onclick = (e) => { if (e.target.closest(".st-skip")) return end(true); if (e.target.closest(".yd-here")) answer?.(); else void move(b, [{ scale: 1 }, { scale: 1.28 }, { scale: 1 }], 380); };
    });
    /** A line somebody says, who lights up while the others step back. Most go on by themselves, with time to see who it is and read them, or with a tap. A line marked wait stays until a tap. */
    const speak = (n, line, stay) => new Promise((ok) => {
      tell(line, n); const since = Date.now(), e = who[n]; e.classList.add("yd-speaks"); void move(e.firstChild, [{ translate: "0" }, { translate: "0 -7%" }, { translate: "0" }], 320);
      if (stay) { const said = words.querySelector(".yd-said div"); if (said) { const tap = document.createElement("span"); tap.className = "yd-tap"; tap.textContent = "Tap"; said.append(tap); } }
      const t = stay ? 0 : setTimeout(() => answer?.(), Math.max(3400, 2400 + line.length * 62)); answer = () => { answer = null; clearTimeout(t); e.classList.remove("yd-speaks"); ok(); };
      box.onclick = (ev) => { if (ev.target.closest(".st-skip")) return end(true); if (Date.now() - since > (stay ? 400 : 120)) answer?.(); };
    });
    const idle = () => { box.onclick = (e) => { if (e.target.closest(".st-skip")) end(true); }; };
    /** Somebody walks square by square, as heroes do. */
    const walk = async (n1, to) => {
      const e = who[n1], [r, c] = at[n1], n = Math.max(Math.abs(to[0] - r), Math.abs(to[1] - c));
      for (let i = 1; i <= n && !over; i++) { const from = spot([r + (to[0] - r) * (i - 1) / n, c + (to[1] - c) * (i - 1) / n]), next = spot([r + (to[0] - r) * i / n, c + (to[1] - c) * i / n]); Object.assign(e.style, next); hear("step-stone", .4); await move(e, [{ ...from, translate: "0" }, { translate: "0 -9%" }, { ...next, translate: "0" }], 300); }
      at[n1] = to;
    };
    const spark = (r, c) => { const s = document.createElement("div"); s.className = "yd-man yd-spark"; s.innerHTML = SPARK; Object.assign(s.style, spot([r, c])); men.append(s); void move(s, [{ scale: .3, opacity: 1 }, { scale: 1.25, opacity: 1, offset: .4 }, { scale: 1.5, opacity: 0 }], 300).then(() => s.remove()); if (calm) setTimeout(() => s.remove(), 300); };
    const shake = (px, ms) => move(board, [{ translate: "0" }, { translate: `${-px}px ${px * .6}px` }, { translate: `${px}px ${-px * .6}px` }, { translate: `${-px * .5}px ${-px * .3}px` }, { translate: "0" }], ms);
    const lunge = (e, y, turn, ms) => move(e, [{ translate: "0", rotate: "0deg" }, { translate: `0 ${-y * .25}%`, rotate: `${-turn * .5}deg`, offset: .3 }, { translate: `0 ${y}%`, rotate: `${turn}deg`, offset: .62 }, { translate: "0", rotate: "0deg" }], ms);
    /** One blow. The other one blocks it. This is only for this spar. */
    const block = async (other) => {
      const me = who[you], k = me.firstChild, w = who[other].firstChild, [r, c] = at[other]; me.classList.add("yd-up");
      void lunge(k, -30, 9, 420); void lunge(w, 14, 7, 420); await wait(230); if (over) return; hear("clash-soft", .6); spark(r + .52, c + .05); void shake(2, 160); await wait(420); me.classList.remove("yd-up");
    };
    /** Two blows. The other one parries the first and goes down on one knee under the second, and you help him up again. */
    const spar = async (other) => {
      const me = who[you], k = me.firstChild, w = who[other].firstChild, [r, c] = at[other]; me.classList.add("yd-up");
      void lunge(k, -30, 9, 420); void lunge(w, 14, 7, 420); await wait(230); if (over) return; hear("clash-soft", .6); spark(r + .52, c + .05); void shake(2, 160); await wait(300); if (over) return;
      void lunge(k, -52, -14, 520); await wait(300); if (over) return; hear("clash", .8); spark(r + .45, c - .1); void shake(5, 300);
      w.classList.add("yd-knee"); await wait(150); if (over) return; hear("hit-stone", .28); await wait(1050); if (over) return;
      void move(k, [{ translate: "0" }, { translate: "0 -26%", offset: .4 }, { translate: "0" }], 700); await wait(260); w.classList.remove("yd-knee"); hear("step-stone", .4); await wait(420); me.classList.remove("yd-up");
    };
    /** The Princess waits for a tap on the marked far target, then shoots it. */
    const shootAt = async (to) => {
      aimed = true; await ask(to, "Tap the far target", "ring", "The far target"); if (over) return;
      idle(); hold(); await fire(true, to); aimed = false; who[you]?.classList.remove("yd-sel");
    };
    /** The king and his brother walk inside together. */
    const goInside = async () => {
      idle(); hold(); await wait(calm ? 0 : 350); if (over) return;
      await walk("king", [1, 4]); if (over) return;
      hear("step-stone", .4);
      await Promise.all([
        move(who.king, [{ ...spot([1, 4]), opacity: 1 }, { ...spot([0, 4]), opacity: 0 }], 700),
        move(who.brother, [{ ...spot([0, 4]), opacity: 1 }, { translate: "0 -36%", opacity: 0 }], 700),
      ]);
      who.king.style.opacity = "0"; who.brother.style.opacity = "0"; at.king = [0, 4];
    };
    /** The light goes, hours too early. First the birds stop, then the dark comes over the yard, and for a moment nobody says a thing. */
    const dusk = async () => { hold(); hush(500); await wait(calm ? 200 : 700); if (over) return; hear("dusk", .6); box.classList.add("yd-night"); await wait(calm ? 1500 : 3500); };

    const faces = [...new Set(steps.map((s) => s.who).filter(Boolean))].map((n) => { const i = new Image(); i.src = art[`who-${n}`]; return i; });
    void (async () => {
      idle();
      await Promise.race([Promise.all([...men.querySelectorAll("img"), ...faces].map((i) => i.decode().catch(() => {}))), wait(2500)]); if (over) return; box.classList.add("yd-in"); await wait(calm ? 0 : 500);
      for (const s of steps) {
        if (over) return;
        if (s.tap) { await ask(at[s.tap], s.say, "", names[s.tap]); if (over) return; hear("move", .3); play(s.tap); who[you].classList.add("yd-sel"); }
        else if (s.go) { await ask(s.go, s.say, "dot", "The glowing square"); if (over) return; idle(); words.innerHTML = ""; await walk(you, s.go); const next = steps[steps.indexOf(s) + 1]; if (next?.strike === undefined && next?.shoot === undefined) who[you].classList.remove("yd-sel"); }
        else if (s.shoot) { await shootAt(s.shoot); }
        else if (s.strike) { play(s.strike === "king" ? "warrior" : "king"); await ask(at[s.strike], s.say, "ring", names[s.strike]); if (over) return; idle(); words.innerHTML = ""; who[you].classList.remove("yd-sel"); await (s.block ? block : spar)(s.strike); }
        else if (s.walks) { idle(); hold(); await wait(calm ? 0 : 350); await walk(s.walks, s.to); await wait(calm ? 900 : 350); }
        else if (s.inside) await goInside();
        else if (s.line) await speak(s.who, s.line, s.wait);
        else if (s.dusk) { idle(); aimed = true; await dusk(); }
      }
      if (over) return; idle(); hold(); await wait(250); box.classList.add("yd-out"); await wait(calm ? 0 : 600); end(false);
    })();
  });
}

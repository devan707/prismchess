import { PAINTED, SCENE, SPEAKERS } from "./tales.js";

// Shows story cards and painted films, in a quest and on the map. It only needs an element to fill.
// art: the address of a painting, by its file name. calm: nothing moves.

/** Where the camera looks on a 1080x1350 painting: centre x and y, and how close. */
const FRAMED = ([x, y, z]) => { const cap = (v) => Math.max(-.5 + .5 / z, Math.min(.5 - .5 / z, v)); return `scale(${z}) translate(${cap(.5 - x / 1080) * 100}%,${cap(.5 - y / 1350) * 100}%)`; };
const ONWARD = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5l8 7-8 7"/></svg>`;
/** A quest's own opening names its files by number (see opening in dungeons.js). */
const painted = (pic) => PAINTED[pic] ?? { file: `open-${pic}` };
/** The paintings some cards need, so they can be fetched ahead. */
export const paintings = (cards, art) => [...new Set(cards.flatMap((c) => { const p = c.pic && painted(c.pic); return p ? [p.file, p.under, p.grows] : []; }).map((f) => f && art[f]).filter(Boolean))];

/** What moves in a painting that has `moves`, drawn over it in the painting's own 1080x1350. */
const STREAMS = ["M352 512C400 432 470 540 548 528", "M346 548C410 500 460 556 550 552", "M372 752C392 640 474 690 552 590", "M330 700C360 560 480 640 548 574"];
const MOVES = {
  /** The light runs out of the king into the crystal, and he goes dark while it fills. Each streak is four, one in the other, so it ends thin. */
  drains: () => `<svg viewBox="0 0 1080 1350" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><defs><radialGradient id="st-dim"><stop offset=".35" stop-color="#04050c"/><stop offset="1" stop-color="#04050c" stop-opacity="0"/></radialGradient><radialGradient id="st-fill"><stop offset="0" stop-color="#fff3c4"/><stop offset=".3" stop-color="#ffc95a" stop-opacity=".75"/><stop offset="1" stop-color="#ffb63a" stop-opacity="0"/></radialGradient></defs>
    <ellipse class="st-dims" cx="270" cy="700" rx="330" ry="560" fill="url(#st-dim)"/><circle class="st-fills" cx="557" cy="548" r="150" fill="url(#st-fill)"/>
    ${STREAMS.map((d, i) => `<g class="st-stream" style="--i:${i}">${[[48, 11, .13], [36, 6, .28], [24, 3.2, .55], [12, 2.2, 1]].map(([long, wide, bright]) => `<path d="${d}" pathLength="100" stroke-width="${wide}" stroke-opacity="${bright}" stroke-dasharray="${long} ${100 - long}" style="--long:${long}"/>`).join("")}</g>`).join("")}</svg>`,
  /** The skull grows across his face, from the temple on. `grows` is a strip of masks, one for each step. */
  closes: (p, art) => `<img class="st-grows" alt="" src="${art[p.file]}" style="--grows:url('${art[p.grows]}')">`,
};

/** Whose small face goes beside the words: nobody's when the painting is already a portrait of whoever speaks, and nobody's when nobody speaks. */
export const faceOf = (pic, who, art) => (who === SCENE || PAINTED[pic]?.shows === who ? undefined : art[`who-${who}`]);

/** Plays the cards one line at a time, a tap for each. Resolves when they're over, and says whether they were skipped.
 *  steer: gets a way to go one line back, which says false on the first line. from: the line to start on, "last" for the last. names: what everybody is called. */
export function tellTale(root, cards, { art, calm = false, hear = () => {}, steer, from = 0, names = SPEAKERS, skip = "Skip" }) {
  return new Promise((done) => {
    const beats = cards.flatMap((c, i) => c.lines.map((line, k) => ({ card: c, first: k === 0, i, line })));
    root.innerHTML = `<div class="st" role="dialog" aria-modal="true" aria-label="Story"><div class="st-frame"><div class="st-pics"></div><div class="st-words"><img alt="" hidden><div aria-live="polite"></div><button class="st-next" aria-label="Next">${ONWARD}</button></div></div><button class="st-skip">${skip}</button></div>`;
    const box = root.firstChild, pics = box.querySelector(".st-pics"), words = box.querySelector(".st-words"), face = words.querySelector("img"), says = words.querySelector("div"), next = box.querySelector(".st-next");
    let past = false, pic; for (const b of beats) { pic = b.card.pic ?? pic; b.face = faceOf(pic, b.line[0], art); }
    let at = (from === "last" ? beats.length - 1 : from) - 1, since = 0, timer = 0, over = false, shown = null;
    const ahead = [...paintings(cards, art), ...new Set(beats.map((b) => b.face).filter(Boolean))].map((src) => { const p = new Image(); p.src = src; return p; });
    const end = (skipped = false) => { if (over) return; over = true; clearTimeout(timer); document.removeEventListener("keydown", key, true); removeEventListener("resize", fit); ahead.length = 0; done(skipped); };
    const paint = (name, was) => {
      const p = painted(name), src = art[p.file]; if (shown === name) return; shown = name;
      const old = [...pics.children], slow = was !== past || p.takes, lives = p.moves && !calm; let img = document.createElement("img"); img.alt = ""; img.src = lives && p.under ? art[p.under] : src;
      if (lives) { const all = document.createElement("div"); all.innerHTML = MOVES[p.moves](p, art); all.prepend(img); img = all; }
      img.className = `${lives ? "st-live" : ""}${past ? " st-past" : ""}${p.vivid ? " st-vivid" : ""}`; pics.append(img);
      const from = p.from ?? [540, 675, 1.02], to = p.to ?? [540, 640, 1.12];
      if (calm || !img.animate) { img.style.transform = FRAMED(from); for (const o of old) o.remove(); return; }
      img.animate([{ transform: FRAMED(from) }, { transform: FRAMED(to) }], { duration: p.takes ?? 14000, easing: p.takes ? "ease-in-out" : "ease-out", fill: "both" });
      if (old.length) img.animate([{ opacity: 0 }, { opacity: 1 }], { duration: slow ? 1300 : 550, fill: "both" }).finished.then(() => old.forEach((o) => o.remove()), () => {});
    };
    /** What stands in the box under the picture. Without a face the words take the whole box. */
    const write = ({ card, face: src, line: [who, say] }) => {
      const quiet = !say && !card.title; says.innerHTML = ""; face.hidden = !src; if (src && face.getAttribute("src") !== src) face.src = src;
      words.className = `st-words${quiet ? " st-quiet" : ""}${who === SCENE ? " st-scene" : src || quiet ? "" : " st-alone"}${card.title ? " st-end" : ""}`;
      const add = (tag, text) => { const e = document.createElement(tag); e.textContent = text; says.append(e); };
      if (card.title) add("h2", card.title); if (names[who]) add("b", names[who]); if (say) add("p", say);
    };
    /** As high as the longest line needs, so the picture and the words keep their places from the first line to the last. */
    const fit = () => { words.style.minHeight = ""; let high = 0; for (const b of beats) { write(b); high = Math.max(high, words.offsetHeight); } words.style.minHeight = `${high}px`; if (beats[at]) write(beats[at]); };
    const step = () => {
      clearTimeout(timer); if (++at >= beats.length) return end(); since = Date.now();
      const { card, line: [, say, sound] } = beats[at]; const was = past; past = !!card.past; box.classList.toggle("st-back", past); box.classList.toggle("st-dusk", !!card.dusk); if (past && !was) hear("memory"); if (card.pic) paint(card.pic, was);
      const quiet = !say, last = at === beats.length - 1;
      write(beats[at]);
      if (!calm && says.animate && !quiet) says.animate([{ opacity: 0, translate: "0 8px" }, { opacity: 1, translate: "0 0" }], { duration: 320, delay: past !== was ? 650 : 0, easing: "ease-out", fill: "backwards" });
      next.setAttribute("aria-label", last ? "Go on" : "Next"); if (sound) hear(sound);
      if (quiet) timer = setTimeout(step, painted(card.pic).takes ? painted(card.pic).takes - 300 : last && card.pic ? 2600 : 1900);
    };
    /** A tap that comes with the last one doesn't throw away a line nobody has read. */
    const go = () => { if (Date.now() - since > 260) step(); };
    function key(e) { if (e.key === "Escape") { e.stopPropagation(); end(true); } else if (e.key === "ArrowRight") go(); }
    document.addEventListener("keydown", key, true);
    box.onclick = (e) => (e.target.closest(".st-skip") ? end(true) : go());
    steer?.(() => { if (at < 1) return false; at -= 2; step(); return true; });
    fit(); addEventListener("resize", fit); document.fonts?.ready.then(() => { if (!over) fit(); }); step(); next.focus({ preventScroll: true });
  });
}

/** A short painted film: pictures the camera drifts over, a line for each, then the name. Skip is there from the start.
 *  It ends by itself, and waits while the page is out of sight. tape: its music, an Audio or nothing.
 *  Says whether it was skipped. */
export async function playFilm(root, film, name, { art, tape = null, skip = "Skip" }) {
  const src = (q) => art[painted(q.pic).file], ends = (i) => film.shots[i + 1]?.at ?? film.title;
  root.innerHTML = `<div class="st st-film"><div class="st-reel">${film.shots.map(() => `<img alt="">`).join("")}<i></i>${film.shots.map(() => "<p></p>").join("")}<h2></h2></div><button class="st-skip">${skip}</button></div>`;
  const box = root.firstChild, reel = box.firstChild, pics = [...reel.querySelectorAll("img")], says = [...reel.querySelectorAll("p")], head = reel.querySelector("h2"), all = [];
  film.shots.forEach((q, i) => { pics[i].src = src(q); says[i].textContent = q.say; }); head.textContent = name;
  let over = false, skipped = false, done; const ended = new Promise((r) => (done = r));
  const look = () => { for (const a of all) document.hidden ? a.pause() : a.play(); document.hidden ? tape?.pause() : tape?.play()?.catch(() => {}); };
  const end = () => { if (over) return; over = true; tape?.pause(); document.removeEventListener("visibilitychange", look); done(); };
  box.onclick = (e) => { if (e.target.closest(".st-skip")) { skipped = !over; end(); } };
  await Promise.race([Promise.all(pics.slice(0, 2).map((p) => p.decode().catch(() => {}))), new Promise((r) => setTimeout(r, 2500)), ended]);
  if (over) return skipped;
  const run = (el, frames, from, to, how = {}) => all.push(el.animate(frames, { delay: from * 1000, duration: (to - from) * 1000, fill: "both", ...how }));
  film.shots.forEach((q, i) => {
    run(pics[i], [{ transform: FRAMED(q.from) }, { transform: FRAMED(q.to) }], q.at, ends(i) + (i < film.shots.length - 1 ? .55 : film.end - film.title)); run(pics[i], [{ opacity: 0 }, { opacity: 1 }], q.at, q.at + (i ? .55 : .7));
    run(says[i], [{ opacity: 0 }, { opacity: 1, offset: .15 }, { opacity: 1, offset: .88 }, { opacity: 0 }], q.at + .45, ends(i) - .05);
  });
  for (const el of [reel.querySelector("i"), head]) run(el, [{ opacity: 0 }, { opacity: 1 }], film.title - .15, film.title + .2);
  run(reel, [{ opacity: 1 }, { opacity: 0 }], film.end - .5, film.end, { fill: "forwards" }); all.at(-1).onfinish = end;
  tape?.play()?.catch(() => {}); // a phone that wants a tap first leaves it silent
  document.addEventListener("visibilitychange", look); await ended;
  for (const a of all) a.cancel();
  return skipped;
}
/** The same story as cards, for somebody who has motion turned off. */
export const filmAsCards = (film) => film.shots.map((q) => ({ pic: q.pic, lines: [[SCENE, q.say]] }));

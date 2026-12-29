/** The big rewards, each on a screen of its own: a badge, a new level, a gift to everybody. Several
 *  at once are one short run: the badges land, their light goes into the new level, and all the
 *  shards come at the end, together. */
import halo from "@/assets/rewards/halo.webp";
import haloRays from "@/assets/rewards/halo-rays.webp";
import rays from "@/assets/rewards/rays.webp";
import crystals from "@/assets/rewards/crystals.webp";
import { ChestBox, chestPictures, howMany, rnd, type ChestKind } from "./chest";
import { counter, make, picture, Timeline, type How, type RewardSound } from "./timeline";

export interface Medal { name: string; picture: string; line?: string }
export interface Shards { got: number; why?: string; chest: ChestKind }
export interface NewLevel {
  from: number; level: number;
  /** The player's picture, drawn by whoever calls this, and the frames around it. */
  face: () => Node;
  frameBefore: string; frame: string;
  /** "a steel frame", when it isn't the one they had. */
  frameName?: string;
  line: string;
  /** What comes after. */
  after: string;
  /** 0 to 3: the light around somebody who gives. */
  glow?: number;
}
export interface Gift {
  /** "3,600 shards" and "That's 240 drawings for everyone." */
  shards: number; line: string;
  face: () => Node; frame: string;
  glowBefore: number; glow: number;
}
export interface Run { badges?: Medal[]; level?: NewLevel; gift?: Gift; shards?: Shards }

/** Every picture and sound of a run, to have them before it starts. */
export const picturesOf = ({ badges = [], level: l, gift: g, shards: s }: Run) => [
  rays, crystals, ...badges.map((b) => b.picture), ...(l ? [l.frameBefore, l.frame, halo, haloRays] : []),
  ...(g ? [g.frame, halo, haloRays, ...chestPictures("community")] : []), ...(s ? chestPictures(s.chest) : []),
];
export const soundsOf = ({ badges, level, gift, shards }: Run): RewardSound[] => [
  ...(badges ? ["badge", "badge-next"] as const : []), ...(level ? ["level"] as const : []), ...(gift ? ["give"] as const : []), ...(shards ? ["shard", "open", "shut"] as const : []),
];

/** The moments that the sounds were made for, in milliseconds. */
const LANDS = 1000, CLOSES = 1400, EIGHTH = 170, LAST_NOTE = CLOSES + 9 * EIGHTH, ARRIVES = 2400;
const OUT = "cubic-bezier(.16,.8,.24,1)";
const MASK = (src: string) => `-webkit-mask-image:url("${src}");mask-image:url("${src}")`;

/** A badge as a real medal: a face, an edge with some thickness, and plain metal behind. */
function medalOf(m: Medal) {
  const spin = make("rw-spin");
  for (let i = 0; i < 6; i++) { const e = make("rw-edge"); e.style.cssText = `${MASK(m.picture)};transform:translateZ(${-1.4 * i}px)`; spin.append(e); }
  const back = make("rw-back"); back.style.cssText = `${MASK(m.picture)};transform:translateZ(-8.5px) rotateY(180deg)`;
  const sweep = make("rw-sweep"), gleam = make("rw-gleam", [sweep]); gleam.style.cssText = `${MASK(m.picture)};transform:translateZ(1px)`;
  spin.append(back, picture(m.picture, "rw-face"), gleam);
  return { el: make("rw-medal", [spin]), spin, sweep };
}
/** Light breaking out from behind something. */
function burst(t: Timeline, el: HTMLElement, at: number, strong: number) {
  const img = picture(rays, "rw-rays"), heart = make("rw-heart"), turn = make("rw-turn", [img]);
  el.prepend(turn, heart);
  if (t.calm) { t.move(img, [{ opacity: 0 }, { opacity: 0.4 * strong }], { at, ms: 300 }); t.move(heart, [{ opacity: 0 }, { opacity: 0.5 }], { at, ms: 300 }); return; }
  t.move(img, [{ opacity: 0, transform: "scale(.15) rotate(-50deg)" }, { opacity: strong, transform: "scale(1.12) rotate(-4deg)", offset: 0.3 }, { opacity: 0.5 * strong, transform: "scale(1) rotate(0deg)" }], { at, ms: 1500, ease: OUT });
  t.move(heart, [{ opacity: 0, transform: "scale(.3)" }, { opacity: 1, transform: "scale(1.5)", offset: 0.2 }, { opacity: 0.55, transform: "scale(1)" }], { at: at - 30, ms: 900, ease: OUT });
  t.loop(turn, [{ transform: "rotate(0deg)" }, { transform: "rotate(360deg)" }], 90_000);
}
const ringOut = (t: Timeline, el: HTMLElement, at: number, to: number) => {
  if (t.calm) return;
  const r = t.bit(make("rw-ring"), at + 700);
  el.append(r);
  t.move(r, [{ opacity: 0, transform: "scale(.5)" }, { opacity: 0.95, transform: "scale(.62)", offset: 0.06 }, { opacity: 0, transform: `scale(${to})` }], { at, ms: 680, ease: OUT });
};
/** Shards thrown out from behind the picture, falling as they go. */
function scatter(t: Timeline, before: HTMLElement, at: number, many: number, far: number) {
  if (t.calm) return;
  for (let i = 0; i < many; i++) {
    const r = rnd(i + 40), a = (i / many) * Math.PI * 2 + r(1) * 0.5, d = far * (0.65 + 0.5 * r(2)), x = Math.cos(a) * d, y = Math.sin(a) * d, s = t.bit(make("rw-shard"), at + 1300), w = 10 + 9 * r(3), turn = (r(4) - 0.5) * 540;
    s.style.cssText = `width:${w}px;margin:${-w * 0.88}px 0 0 ${-w / 2}px;left:50%;top:50%;background-image:url(${crystals});background-position:${(i % 5) * 25}% 0`;
    before.before(s);
    t.move(s, [0, 0.05, 0.25, 0.5, 0.75, 1].map((q) => { const o = 1 - (1 - q) ** 2.4; return { transform: `translate(${(x * o).toFixed(1)}px,${(y * o + 150 * q * q).toFixed(1)}px) rotate(${(turn * q).toFixed(0)}deg) scale(${(1 - 0.35 * q).toFixed(2)})`, offset: q, opacity: !q ? 0 : q > 0.7 ? 1 - (q - 0.7) / 0.3 : 1 }; }), { at, ms: 1250 });
  }
}
/** The player's picture in a frame, with the light of somebody who gives behind it. */
function portrait(face: Node, frame: string, glow = 0) {
  const light = make("rw-halo", [picture(halo), picture(haloRays)]), ring = picture(frame, "rw-frame");
  light.dataset.step = String(glow);
  return { el: make("rw-portrait", [light, make("rw-portrait-face", [face]), ring]), light, ring };
}

/** Puts the whole run into `root`, which fills the screen, and plays it. A tap goes to the next
 *  part, and in the last one straight to the end. */
export function playRun(root: HTMLElement, run: Run, how: How, onClose: () => void) {
  let now: Timeline | undefined, gone = false;
  const button = make("rw-go", ["Continue"], "button") as HTMLButtonElement, foot = make("rw-foot");
  const rest = make("rw-rest");
  root.classList.add("rw-stage");
  root.replaceChildren(make("rw-haze"), rest);

  const chestRow = (s: Shards) => {
    const chest = new ChestBox(s.chest, "rw-row-chest"), got = make("rw-got", [], "b"), n = counter(got, `+${s.got.toLocaleString("en-US")} bonus shards`);
    return { row: make("rw-row", [chest.el, make("rw-words", [got, ...(s.why ? [make("rw-why", [s.why], "span")] : [])], "span")]), chest, n };
  };
  /** The shards at the end of a run. They come out of what was just won. */
  const coda = (t: Timeline, c: ReturnType<typeof chestRow>, at: number, from: () => DOMRect) => {
    c.n.put(0);
    t.show(c.row, at, 260);
    c.chest.open(t, at + 160);
    const f = from(), s = f.width * 0.25, last = c.chest.fill(t, at + 380, howMany(c.n.to), { left: f.left + s, top: f.top + s, width: f.width - 2 * s, height: f.height - 2 * s }, (p) => {
      c.n.put(c.n.to * p);
      if (!t.calm && !t.over) t.move(c.n.el, [{ transform: "scale(1.16)" }, { transform: "none" }], { ms: 110, ease: "ease-out" });
    }, 80);
    return c.chest.shut(t, last + 60);
  };

  // ── A badge, or a few ────────────────────────────────────────────────
  const badges = (list: Medal[], shards?: Shards, passing?: boolean) => {
    const t = (now = new Timeline(how)), many = list.length > 1;
    const medals = list.map(medalOf), light = make("rw-light"), stand = make("rw-stand", [light, ...medals.map((m, i) => (many ? make("rw-each", [m.el, make("rw-small", [list[i].name], "span")]) : m.el))]);
    stand.dataset.many = String(Math.min(list.length, 7));
    const over = make("rw-over", [many ? "You earned" : "New badge"], "p"), title = make("rw-title", [many ? `${list.length} new badges` : list[0].name], "h2"), line = make("rw-line", [many ? "" : list[0].line ?? ""], "p");
    const c = shards && chestRow(shards);
    rest.replaceChildren(make("rw-panel", [over, stand, title, line, ...(c ? [c.row] : []), ...(passing ? [] : [button, foot])]));
    t.show(over, 0, 300, 0);
    let end = 0;
    medals.forEach((m, i) => {
      const lands = LANDS + i * 420, box = m.el;
      if (t.calm) t.show(box, i * 160, 260);
      else {
        const long = i ? 620 : LANDS, starts = lands - long;
        t.move(box, [{ opacity: 0, transform: "translateY(-34px) scale(.22)" }, { opacity: 1, transform: "translateY(-20px) scale(.55)", offset: 0.3 }, { opacity: 1, transform: "translateY(-6px) scale(1.2)", offset: 0.86 }, { opacity: 1, transform: "none" }], { at: starts, ms: long });
        t.move(m.spin, [{ transform: `rotateY(${i ? -540 : -1080}deg) rotateX(14deg)` }, { transform: "rotateY(0deg) rotateX(0deg)" }], { at: starts, ms: long, ease: "cubic-bezier(.25,.35,.45,1)" });
        t.move(m.spin, [{ transform: "scale(1)" }, { transform: "scale(1.07,.93)", offset: 0.3 }, { transform: "scale(.985,1.015)", offset: 0.65 }, { transform: "none" }], { at: lands, ms: 260, ease: "ease-out" });
        ringOut(t, box, lands, 1.75);
      }
      t.move(m.sweep, [{ transform: "translateX(-130%) rotate(18deg)" }, { transform: "translateX(330%) rotate(18deg)" }], { at: (t.calm ? 0 : lands) + 160, ms: 700, ease: "ease-in-out" });
      if (many) { const s = box.nextElementSibling!; t.show(s, (t.calm ? i * 160 : lands) + 60, 240, 6); }
      t.sound(i ? "badge-next" : "badge", i ? (t.calm ? i * 160 : lands) : 0, i ? 2 ** (Math.min(i, 5) * 2 / 12) : 1);
      end = t.calm ? i * 160 + 260 : lands;
    });
    burst(t, light, t.calm ? 0 : LANDS, many ? 0.7 : 0.95);
    t.show(title, end + 120); t.show(line, end + 220);
    if (!passing) for (const el of [button, foot]) t.show(el, Math.min(end + 500, 2200), 260, 0);
    if (c) end = coda(t, c, end + 520, () => stand.getBoundingClientRect());
    if (passing) {
      // Held for a moment, and then their light goes where the next one gathers.
      const panel = rest.firstElementChild!;
      end += t.calm ? 1100 : 1150;
      t.move(panel, t.calm ? [{ opacity: 1 }, { opacity: 0 }] : [{ opacity: 1, transform: "none" }, { opacity: 1, transform: "scale(1.03)", offset: 0.3 }, { opacity: 0, transform: "scale(.35)" }], { at: end, ms: 380, ease: "ease-in" });
      end += 380;
    } else end = Math.max(end, 1800);
    t.end(end + 60);
    return t;
  };

  // ── A new level ──────────────────────────────────────────────────────
  const level = (l: NewLevel, won: Medal[], shards?: Shards) => {
    const t = (now = new Timeline(how)), light = make("rw-light"), p = portrait(l.face(), l.frame, l.glow), before = picture(l.frameBefore, "rw-frame");
    const quarters = ["0 0,50% 0,50% 50%,0 50%", "50% 0,100% 0,100% 50%,50% 50%", "50% 50%,100% 50%,100% 100%,50% 100%", "0 50%,50% 50%,50% 100%,0 100%"].map((cut) => { const q = picture(l.frame, "rw-frame"); q.style.clipPath = `polygon(${cut})`; return q; });
    const ticks = make("rw-ticks"), white = make("rw-white"), stand = make("rw-stand rw-tall", [light, ticks, p.el]);
    ticks.innerHTML = `<svg viewBox="-100 -100 200 200" aria-hidden="true">${Array.from({ length: 28 }, (_, i) => { const long = i % 2 === 0; return `<line y1="${long ? -82 : -80}" y2="${long ? -98 : -88}" transform="rotate(${(i * 360) / 28})" stroke="${["#e9a7a3", "#e8cf97", "#a9d9b5", "#9fcbe6", "#c9b1e8"][i % 5]}" stroke-width="${long ? 1.5 : 1}" stroke-linecap="round" opacity="${long ? 0.75 : 0.45}"/>`; }).join("")}</svg>`;
    const over = make("rw-over", ["You reached"], "p"), old = make("rw-title rw-old", [`Level ${l.from}`]), title = make("rw-title rw-big", [`Level ${l.level}`], "h2"), line = make("rw-line", [l.line], "p"), after = make("rw-after", [l.after], "p");
    old.setAttribute("aria-hidden", "true");
    const c = shards && chestRow(shards), cards: HTMLElement[] = [];
    if (l.frameName) cards.push(make("rw-card", [picture(l.frame), make("rw-words", [make("", [`New: ${l.frameName}`], "b"), make("rw-why", ["It goes around your picture."], "span")], "span")]));
    if (won.length) cards.push(make("rw-card", [make("rw-pics", won.slice(0, 3).map((m) => picture(m.picture))), make("rw-words", [make("", [won.length > 1 ? `${won.length} new badges` : "New badge"], "b"), make("rw-why", [won.map((m) => m.name).join(", ")], "span")], "span")]));
    rest.replaceChildren(make("rw-panel", [over, stand, make("rw-titles", [old, title]), line, ...(c ? [c.row] : []), ...cards, button, foot, after]));
    p.el.append(white);
    if (t.calm) {
      old.remove(); t.show(stand, 0, 400); t.show(over, 0); t.show(title, 100); t.show(line, 200); t.sound("level", 0);
      burst(t, light, 200, 0.8);
      cards.forEach((k, i) => t.show(k, 300 + i * 80)); t.show(button, 400); t.show(foot, 400); t.show(after, 400);
      t.end(c ? coda(t, c, 500, () => stand.getBoundingClientRect()) : 900);
      return t;
    }
    p.el.append(before, ...quarters); quarters.forEach((q) => t.bit(q, CLOSES + 90)); t.bit(before, CLOSES);
    t.sound("level", 0);
    t.show(stand, 0, 400, 0);
    t.move(old, [{ opacity: 0 }, { opacity: 0.75, offset: 0.25 }, { opacity: 0.75, offset: 0.75 }, { opacity: 0 }], { ms: 1250 });
    // The light gathers: shards and sparks fall inwards, faster and faster, and the picture trembles.
    const far = Math.min(window.innerWidth, 520) * 0.62;
    for (let i = 0; i < 22; i++) {
      const r = rnd(i), a = r(1) * Math.PI * 2, d = far * (0.75 + 0.55 * r(2)), ms = 520 + 260 * r(3), ends = 620 + (CLOSES - 660) * ((i + 1) / 22) ** 0.8, sharp = i % 2 === 0;
      const s = t.bit(make(sharp ? "rw-shard" : "rw-spark"), ends), w = sharp ? 9 + 7 * r(4) : 5 + 5 * r(4);
      s.style.cssText = `width:${w}px;margin:${sharp ? -w * 0.88 : -w / 2}px 0 0 ${-w / 2}px;left:50%;top:50%;${sharp ? `background-image:url(${crystals});background-position:${(i % 5) * 25}% 0` : ""}`;
      stand.append(s);
      const deg = (a * 180) / Math.PI + 90;
      t.move(s, [{ opacity: 0, transform: `rotate(${deg}deg) translateY(${-d}px) scale(1)` }, { opacity: 1, offset: 0.3 }, { opacity: 1, transform: `rotate(${deg + 40}deg) translateY(0px) scale(.35)` }], { at: ends - ms, ms, ease: "cubic-bezier(.55,0,.9,.6)" });
    }
    const swell = make("rw-swell"); stand.prepend(t.bit(swell, CLOSES + 200));
    t.move(swell, [{ opacity: 0, transform: "scale(.3)" }, { opacity: 0.85, transform: "scale(.95)", offset: 0.82 }, { opacity: 1, transform: "scale(.62)", offset: 0.95 }, { opacity: 0, transform: "scale(1.9)" }], { at: 150, ms: CLOSES + 50 });
    t.move(p.el, Array.from({ length: 12 }, (_, i) => { const k = (i / 11) ** 2; return { transform: `translate(${(i % 2 ? 1 : -1) * 2.6 * k}px,${(i % 3 - 1) * 1.8 * k}px) scale(${1 - 0.06 * k})` }; }), { at: 500, ms: CLOSES - 520 });
    // The old frame lets go, and the new one comes in as four pieces and closes.
    t.move(before, [{ opacity: 1, transform: "none" }, { opacity: 0, transform: "scale(1.22) rotate(10deg)" }], { at: 760, ms: 300, ease: "ease-in" });
    t.move(p.ring, [{ opacity: 0 }, { opacity: 1 }], { at: CLOSES + 60, ms: 1 });
    t.move(p.light, [{ opacity: 0 }, { opacity: 1 }], { at: CLOSES, ms: 300 });
    quarters.forEach((q, i) => { const x = i === 0 || i === 3 ? -1 : 1, y = i < 2 ? -1 : 1; t.move(q, [{ opacity: 0, transform: `translate(${x * 74}%,${y * 74}%) rotate(${x * y * 38}deg)` }, { opacity: 1, transform: `translate(${x * 30}%,${y * 30}%) rotate(${x * y * 14}deg)`, offset: 0.62 }, { opacity: 1, transform: "none" }], { at: CLOSES - 520, ms: 520, ease: "cubic-bezier(.6,0,.85,.5)" }); });
    t.move(white, [{ opacity: 0 }, { opacity: 1, offset: 0.12 }, { opacity: 0 }], { at: CLOSES - 30, ms: 420, ease: "ease-out" });
    t.move(p.el, [{ transform: "scale(.94)" }, { transform: "scale(1.13)", offset: 0.35 }, { transform: "scale(.985)", offset: 0.7 }, { transform: "none" }], { at: CLOSES, ms: 380, ease: "ease-out" });
    ringOut(t, p.el, CLOSES, 2.4);
    t.move(ticks, [{ opacity: 0, transform: "scale(.55) rotate(-24deg)" }, { opacity: 1, transform: "scale(1.06) rotate(2deg)", offset: 0.5 }, { opacity: 1, transform: "none" }], { at: CLOSES, ms: 620, ease: OUT });
    burst(t, light, CLOSES, 1);
    t.show(over, CLOSES + EIGHTH, 260, 0);
    // The number comes down on the long note.
    t.move(title, [{ opacity: 0, transform: "scale(1.9)" }, { opacity: 1, transform: "scale(.96)", offset: 0.6 }, { opacity: 1, transform: "none" }], { at: CLOSES + 2 * EIGHTH - 150, ms: 320, ease: "ease-in" });
    // The last note opens the light once more.
    t.move(stand, [{ transform: "none" }, { transform: "scale(1.045)", offset: 0.3 }, { transform: "none" }], { at: LAST_NOTE, ms: 520, ease: "ease-out" });
    ringOut(t, p.el, LAST_NOTE, 3); scatter(t, p.el, LAST_NOTE, 14, far * 0.8);
    t.show(line, LAST_NOTE + 120);
    cards.forEach((k, i) => t.show(k, LAST_NOTE + 260 + i * 130));
    t.show(button, CLOSES + 700, 260, 0); t.show(foot, CLOSES + 700, 260, 0); t.show(after, LAST_NOTE + 400, 260, 0);
    t.end(c ? coda(t, c, LAST_NOTE + 620, () => p.el.getBoundingClientRect()) : LAST_NOTE + 900);
    return t;
  };

  // ── A gift to everybody ──────────────────────────────────────────────
  const gift = (g: Gift, shards?: Shards) => {
    const t = (now = new Timeline(how)), chest = new ChestBox("community", "rw-big-chest"), p = portrait(g.face(), g.frame, g.glow), was = p.light.cloneNode(true) as HTMLElement, light = make("rw-light rw-behind-chest");
    was.dataset.step = String(g.glowBefore); p.light.before(was);
    const over = make("rw-over", ["For everyone"], "p"), title = make("rw-title rw-mid", [], "h2"), n = counter(title, `${g.shards.toLocaleString("en-US")} shards`), line = make("rw-line", [g.line], "p");
    const grew = g.glow > g.glowBefore, card = make("rw-card", [make("rw-pics", [halo, ...(g.glow > 2 ? [haloRays] : [])].map((s) => picture(s))), make("rw-words", [make("", [`New: ${["", "a soft glow", "a brighter glow", "the full light"][g.glow]}`], "b"), make("rw-why", ["It's around your picture, everywhere."], "span")], "span")]);
    card.classList.add("rw-glow-card");
    // What they keep for themselves goes into their own chest, once everybody's is in.
    const c = shards && chestRow(shards), own = (at: number) => (c ? coda(t, c, at, () => p.el.getBoundingClientRect()) : 0);
    rest.replaceChildren(make("rw-panel", [over, make("rw-giving", [light, chest.el, p.el]), title, line, ...(c ? [c.row] : []), ...(grew ? [card] : []), button]));
    t.show(over, 0, 300, 0); t.sound("give", 0);
    burst(t, light, t.calm ? 0 : ARRIVES, 0.75);
    if (t.calm) { t.show(title, 100); t.show(line, 200); if (grew) t.show(card, 300); t.show(button, 300); was.remove(); t.end(own(400) || 600); return t; }
    n.put(0);
    t.show(chest.el, 0, 400, 0); t.show(p.el, 100, 400, 14); t.show(title, 500, 300, 0);
    t.move(p.light, [{ opacity: 0 }, { opacity: 1 }], { at: ARRIVES + 260, ms: 700, ease: "ease-out" });
    t.move(was, [{ opacity: 1 }, { opacity: 0 }], { at: ARRIVES + 260, ms: 700 });
    // Your picture gives a little push, and the light goes up and over into the chest.
    t.move(p.el.querySelector(".rw-portrait-face")!, Array.from({ length: 9 }, (_, i) => ({ transform: `scale(${i % 2 ? 1.05 : 1})` })), { at: 420, ms: 1700, ease: "ease-in-out" });
    const f = p.el.getBoundingClientRect(), s = f.width * 0.3;
    chest.quiet = true;
    chest.open(t, 300);
    chest.fill(t, 520, 18, { left: f.left + s, top: f.top + s, width: f.width - 2 * s, height: f.height - 2 * s }, (part) => n.put(n.to * part), 92);
    t.move(chest.el, [{ transform: "none" }, { transform: "scale(1.07)", offset: 0.3 }, { transform: "none" }], { at: ARRIVES, ms: 560, ease: "ease-out" });
    ringOut(t, chest.el, ARRIVES, 1.9);
    // And some of it comes back to you.
    ringOut(t, p.el, ARRIVES + 260, 2.1);
    t.move(p.el, [{ transform: "none" }, { transform: "scale(1.1)", offset: 0.35 }, { transform: "none" }], { at: ARRIVES + 260, ms: 520, ease: "ease-out" });
    t.show(line, ARRIVES + 100); if (grew) t.show(card, ARRIVES + 620);
    t.show(button, 1500, 260, 0);
    t.end(Math.max(ARRIVES + 1100, own(ARRIVES + 900)));
    return t;
  };

  const parts: (() => Timeline)[] = [];
  const { badges: b = [], level: l, gift: g, shards: s } = run;
  if (g) parts.push(() => gift(g, b.length || l ? undefined : s));
  if (b.length) parts.push(() => badges(b, l ? undefined : s, !!l));
  if (l) parts.push(() => level(l, b, s));
  void (async () => {
    for (const part of parts) { if (gone) return; await part().done; }
  })();
  // A tap skips. Continue only counts once it can be seen.
  root.onclick = (e) => {
    if (button.contains(e.target as Node) && getComputedStyle(button).opacity > "0.5") { how.sounds.hush(); onClose(); }
    else if (now && !now.over && !foot.contains(e.target as Node)) now.skip();
  };
  return { button, foot, drop: () => { gone = true; root.onclick = null; now?.drop(); } };
}

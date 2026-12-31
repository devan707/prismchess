// Draws the map screen at phone size. node src/draw.mjs <out.png> <state>
import { Resvg } from "@resvg/resvg-js";
import fs from "node:fs";
import { layout, lit, COLS, TILT } from "./layout.mjs";
const [, , OUT, STATE = "new", PH = "800"] = process.argv;
const W = 412, H0 = +PH, U = W / COLS, RH = U * TILT, RIS = Math.cos(42 * Math.PI / 180);
const img = (f) => `data:image/png;base64,${fs.readFileSync(new URL(`../out/${f}.png`, import.meta.url)).toString("base64")}`;
const ART = { // each quest's own part: words, picture, the size of the picture in squares and where its foot is
  "the-escape": { name: "The Escape", pic: "esc", w: 3.6, h: 3.4, foot: .965 },
  "dungeon-raid": { name: "Dungeon Raid", pic: "raid", w: 4.2, h: 3.7, foot: .965 },
};
const LISTS = {
  now: [{ id: "the-escape" }, { open: true }, { id: "dungeon-raid" }],
  try: [{ id: "the-escape" }, { id: "dungeon-raid" }, { id: "the-escape", col: 2 }, { open: true }, { id: "dungeon-raid" }],
};
const S = { new: { won: {}, next: "the-escape" }, one: { won: { "the-escape": [1, 1, 0] }, next: "dungeon-raid" }, both: { won: { "the-escape": [1, 1, 1], "dungeon-raid": [1, 0, 0] }, next: null }, try: { won: { "the-escape": [1, 0, 0] }, next: "dungeon-raid" } }[STATE];
const list = STATE === "try" ? LISTS.try : LISTS.now;
const L = layout(list), done = Object.keys(S.won), share = lit(list, done);
const SKY = 150, FOOT = 92, H = Math.max(H0, SKY + L.rows * RH + FOOT);
const base = H - FOOT + 14;                       // where row 0 begins
const Y = (row) => base - row * RH, X = (col) => col * U;
const PER = 16 * RH, SHIFT = +(process.argv[5] ?? 14);                   // the land repeats every 16 rows, and starts 5 rows in
let land = "";
for (let y = base + SHIFT * RH; y > SKY - PER; y -= PER) land += `<image href="${img("land")}" x="0" y="${y - PER}" width="${W}" height="${PER + .6}" preserveAspectRatio="none"/>`;
const sq = ([c, r], on, i = 0) => {
  const x = X(c) + 5, y = Y(r + 1) + 3.5, w = U - 10, h = RH - 7;
  return on
    ? `<rect x="${x - 5}" y="${y - 4}" width="${w + 10}" height="${h + 8}" rx="6" fill="url(#pr${i % 5})" opacity=".55" filter="url(#b6)"/><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="3" fill="url(#pr${i % 5})"/><rect x="${x + .6}" y="${y + .6}" width="${w - 1.2}" height="${h - 1.2}" rx="2.6" fill="url(#gloss)" stroke="#fff" stroke-opacity=".7" stroke-width="1"/>`
    : `<rect x="${x}" y="${y + 1.5}" width="${w}" height="${h}" rx="3" fill="#05070c" opacity=".55"/><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="3" fill="#39424f"/><rect x="${x + .5}" y="${y + .5}" width="${w - 1}" height="${h - 1}" rx="2.6" fill="none" stroke="#aebccd" stroke-opacity=".42"/>`;
};
let path = "", n = 0;
L.legs.forEach((leg, k) => { const on = done.includes(L.stops[k].id); path += sq([L.stops[k].col, L.stops[k].row], on, n++); leg.forEach((c) => (path += sq(c, on, n++))); });
const z = L.stops.at(-1); path += sq([z.col, z.row], done.includes(z.id), n++);
const stop = (s) => {
  const a = ART[s.id], x = X(s.col + .5), y = Y(s.row + 1) + 7, w = a.w * U, h = a.h * U, top = y - a.foot * h;
  return `  <image href="${img(a.pic)}" x="${x - w / 2}" y="${top}" width="${w}" height="${h}"${s.id === S.next ? ' filter="url(#glow)"' : ""}/>`;
};
const LEVEL = ["Easy", "Medium", "Hard"];
const label = (s) => {
  const a = ART[s.id], x = X(s.col + .5), y = Y(s.row) + 20, won = S.won[s.id], top = won ? LEVEL[won.lastIndexOf(1)] : null;
  const tw = top ? top.length * 7 + 48 : 0, l = x - (tw + 17) / 2;
  return `<text x="${x}" y="${y}" text-anchor="middle" font-family="Cinzel" font-weight="700" font-size="18" fill="#f3f5f8">${a.name}</text>${top ? `<path d="M${l} ${y + 14}l3.4 3.6 6.4-7.4" fill="none" stroke="#a9dfc0" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/><text x="${l + 16}" y="${y + 19}" font-family="Inter" font-size="13" fill="#dfe5ec">Won on ${top}</text>` : ""}`;
};
const shade = (s) => `<ellipse cx="${X(s.col + .5)}" cy="${Y(s.row) + 22}" rx="92" ry="17" fill="#070a10" opacity=".85" filter="url(#b10)"/>`;
const ground = (s) => { const a = ART[s.id], w = a.w * U; return `<ellipse cx="${X(s.col + .5) + 10}" cy="${Y(s.row + 1) - 6}" rx="${w * .46}" ry="${w * .14}" fill="#000" opacity=".5" filter="url(#b10)"/>`; };
const fog = L.fogs.map((f) => { const y0 = Y(f.to), y1 = Y(f.from), m = (y0 + y1) / 2, h = (y1 - y0) * 1.75; return `<image href="${img("fog")}" x="-110" y="${m - h / 2}" width="640" height="${h}" preserveAspectRatio="none"/><image href="${img("fog")}" x="-20" y="${m - h * .42}" width="700" height="${h * .8}" preserveAspectRatio="none" transform="translate(${W} 0) scale(-1 1)" opacity=".9"/>`; }).join("");
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const stars = Array.from({ length: 70 }, () => `<circle cx="${rnd() * W}" cy="${56 + rnd() * (SKY - 78)}" r="${.4 + rnd() * .8}" fill="#dfe8ff" opacity="${.2 + rnd() * .6}"/>`).join("");
const PX = W / 2, PYc = 113, PHh = 104, PWw = 78;
const cut = PYc + PHh * .38 - share * PHh * .76;
const HUES = ["#f0a9b4", "#efd2a0", "#a9dfc0", "#9ccbf0", "#c9b2f0"];
const text = S.next ? `Play ${ART[S.next].name}` : "More quests are on the way";
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}"><defs>
${HUES.map((c, i) => `<linearGradient id="pr${i}" x1="0" x2="1" y1="0" y2="1"><stop offset="0" stop-color="${c}"/><stop offset="1" stop-color="${HUES[(i + 1) % 5]}"/></linearGradient>`).join("")}
<linearGradient id="gloss" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".55"/><stop offset=".6" stop-color="#fff" stop-opacity=".12"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
<linearGradient id="line2" gradientUnits="userSpaceOnUse" x1="0" x2="${W}">${HUES.map((c, i) => `<stop offset="${i / 4}" stop-color="${c}"/>`).join("")}</linearGradient><linearGradient id="line" x1="0" x2="1">${HUES.map((c, i) => `<stop offset="${i / 4}" stop-color="${c}"/>`).join("")}</linearGradient>
<linearGradient id="sky" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#0c1113"/><stop offset=".35" stop-color="#121626"/><stop offset="1" stop-color="#1f2640"/></linearGradient>
<linearGradient id="fade" gradientUnits="userSpaceOnUse" x1="0" x2="0" y1="${SKY - 6}" y2="${SKY + 140}"><stop offset="0" stop-color="#1f2640"/><stop offset=".45" stop-color="#1f2640" stop-opacity=".62"/><stop offset="1" stop-color="#1f2640" stop-opacity="0"/></linearGradient>
<linearGradient id="low" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#0c1113" stop-opacity="0"/><stop offset=".55" stop-color="#0c1113" stop-opacity=".92"/><stop offset="1" stop-color="#0c1113"/></linearGradient>
<radialGradient id="halo"><stop offset="0" stop-color="#e9dcff" stop-opacity=".62"/><stop offset=".55" stop-color="#b9c8ff" stop-opacity=".30"/><stop offset="1" stop-color="#b9c8ff" stop-opacity="0"/></radialGradient>
<radialGradient id="aura"><stop offset="0" stop-color="#d9ccff" stop-opacity="${.10 + share * .75}"/><stop offset=".5" stop-color="#9ecbf0" stop-opacity="${.05 + share * .3}"/><stop offset="1" stop-color="#9ecbf0" stop-opacity="0"/></radialGradient>
<linearGradient id="cutg" gradientUnits="userSpaceOnUse" x1="0" x2="0" y1="${cut - 9}" y2="${cut + 9}"><stop offset="0" stop-color="#000"/><stop offset="1" stop-color="#fff"/></linearGradient><mask id="cutm" maskUnits="userSpaceOnUse" x="0" y="0" width="${W}" height="300"><rect width="${W}" height="300" fill="url(#cutg)"/></mask>
<filter id="glow" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur in="SourceAlpha" stdDeviation="9" result="b"/><feFlood flood-color="#d9c9ff" flood-opacity=".95"/><feComposite in2="b" operator="in" result="g"/><feMerge><feMergeNode in="g"/><feMergeNode in="g"/><feMergeNode in="SourceGraphic"/></feMerge></filter><filter id="b6" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="6"/></filter><filter id="b10" x="-50%" y="-80%" width="200%" height="260%"><feGaussianBlur stdDeviation="10"/></filter></defs>
<rect width="${W}" height="${H}" fill="#0c1113"/><rect y="0" width="${W}" height="${SKY - 5}" fill="url(#sky)"/>
<g>${land}</g><rect y="0" width="${W}" height="${SKY - 5}" fill="url(#sky)"/><rect y="${SKY - 6}" width="${W}" height="150" fill="url(#fade)"/>${stars}
${L.stops.map(shade).join("")}${L.stops.map(ground).join("")}${path}${[...L.stops].sort((a, b) => b.row - a.row).map(stop).join("")}${fog}${L.stops.map(label).join("")}
<ellipse cx="${PX}" cy="${PYc}" rx="150" ry="100" fill="url(#aura)"/><image href="${img("pd")}" x="${PX - PWw / 2}" y="${PYc - PHh / 2}" width="${PWw}" height="${PHh}"/><g mask="url(#cutm)"><image href="${img("pl")}" x="${PX - PWw / 2}" y="${PYc - PHh / 2}" width="${PWw}" height="${PHh}"/></g>
<text x="${PX}" y="28" text-anchor="middle" font-family="Inter" font-weight="600" font-size="10.5" letter-spacing="2.6" fill="#b8c2cf">REALM</text><text x="${PX}" y="50" text-anchor="middle" font-family="Cinzel" font-weight="700" font-size="21" letter-spacing="1" fill="#f3f5f8">Dark Prism</text>
<path d="M27 21l-9 9 9 9M18.5 30h17" fill="none" stroke="#e6ebf1" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
<rect y="${H - 122}" width="${W}" height="122" fill="url(#low)"/>
${S.next ? `<rect x="16" y="${H - 66}" width="${W - 32}" height="52" rx="3" fill="#000" opacity=".5" filter="url(#b6)"/><rect x="16" y="${H - 68}" width="${W - 32}" height="52" rx="3" fill="#eceef3"/><rect x="16" y="${H - 68}" width="${W - 32}" height="52" rx="3" fill="url(#line)" opacity=".42"/><rect x="16.5" y="${H - 67.5}" width="${W - 33}" height="51" rx="3" fill="none" stroke="#fff" stroke-opacity=".75"/>` : ""}
<text x="${PX}" y="${H - 36}" text-anchor="middle" font-family="${S.next ? "Cinzel" : "Inter"}" font-weight="${S.next ? 700 : 400}" font-size="${S.next ? 17 : 15}" fill="${S.next ? "#161921" : "#b8c2cf"}">${text}</text>
</svg>`;
const png = new Resvg(svg, { fitTo: { mode: "width", value: W * 3 }, font: { fontFiles: ["cinzel-latin-700-normal.ttf", "inter-latin-400-normal.ttf", "inter-latin-600-normal.ttf"].map((f) => new URL(`../${f}`, import.meta.url).pathname), loadSystemFonts: false } }).render().asPng();
fs.writeFileSync(OUT, png); console.log(OUT, W, Math.round(H), L.rows, JSON.stringify(L.legs));

// The outdoors, drawn from a quest's own map: draw() for a road through the woods with a river and a bridge, field() for the ground in front of a gate.
// Nothing here knows the rules. One square is 40 units.
const LAND = (() => {
  const U = 40, f = x => +x.toFixed(1);
  const DEFS = `<defs>
<linearGradient id="l-water" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#0f3a5c"/><stop offset=".5" stop-color="#14507a"/><stop offset="1" stop-color="#0c2f4c"/></linearGradient>
<linearGradient id="l-pine0" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#6fae8d"/><stop offset=".35" stop-color="#2f6b52"/><stop offset="1" stop-color="#0f2f27"/></linearGradient>
<linearGradient id="l-pine1" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#5c9a93"/><stop offset=".35" stop-color="#275a55"/><stop offset="1" stop-color="#0c2829"/></linearGradient>
<linearGradient id="l-wood" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#b98a55"/><stop offset="1" stop-color="#6a4826"/></linearGradient>
<linearGradient id="l-stone" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#b7bfc4"/><stop offset="1" stop-color="#5a666c"/></linearGradient>
<linearGradient id="l-light" x1="0" y1="0" x2="1" y2="0"><stop stop-color="#ff9ab8"/><stop offset=".25" stop-color="#ffe39a"/><stop offset=".5" stop-color="#b6ffd0"/><stop offset=".75" stop-color="#9adcff"/><stop offset="1" stop-color="#d3aaff"/></linearGradient>
<radialGradient id="l-moon"><stop stop-color="#fffbe6" stop-opacity=".9"/><stop offset="1" stop-color="#cfe6ff" stop-opacity="0"/></radialGradient></defs>`;
  /** The same dice every time, so the grass doesn't jump. */
  const dice = seed => () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  function pine(x, y, s, k = 0) {
    let h = `<ellipse cx="${f(x)}" cy="${f(y + s * .42)}" rx="${f(s * .4)}" ry="${f(s * .13)}" fill="#000" opacity=".45"/><rect x="${f(x - s * .055)}" y="${f(y + s * .2)}" width="${f(s * .11)}" height="${f(s * .24)}" fill="#4a3220"/>`;
    for (const [t, w, b] of [[-.28, .44, .32], [-.55, .35, .06], [-.82, .25, -.24]]) {
      const side = [1, 2, 3, 4, 5].map(i => [w * i / 5, t + (b - t) * i / 5]); let p = `M${f(x)} ${f(y + s * t)}`;
      p += side.map(([a, c], i) => `L${f(x + s * a)} ${f(y + s * c)}${i < 4 ? `L${f(x + s * (a - .05))} ${f(y + s * (c + .005))}` : ""}`).join("");
      for (let i = 0; i < 4; i++) p += `L${f(x + s * (w - 2 * w * (i + .5) / 4))} ${f(y + s * (b - .07))}L${f(x + s * (w - 2 * w * (i + 1) / 4))} ${f(y + s * b)}`;
      p += [...side].reverse().slice(1).map(([a, c]) => `L${f(x - s * (a - .05))} ${f(y + s * (c + .005))}L${f(x - s * a)} ${f(y + s * c)}`).join("") + "z";
      h += `<path d="${p}" fill="url(#l-pine${k & 1})" stroke="#06181a" stroke-width="1.1"/><path d="M${f(x)} ${f(y + s * t)}L${f(x - s * w)} ${f(y + s * b)}" stroke="#bfe6d6" stroke-width=".9" opacity=".55"/>`;
    }
    return h;
  }
  const rock = (x, y, s) => `<ellipse cx="${x}" cy="${y + s * .34}" rx="${s * .44}" ry="${s * .12}" fill="#000" opacity=".45"/><path d="M${x - s * .42} ${y + s * .34}L${x - s * .36} ${y - s * .05}L${x - s * .1} ${y - s * .3}L${x + s * .2} ${y - s * .24}L${x + s * .42} ${y + s * .08}L${x + s * .4} ${y + s * .34}z" fill="url(#l-stone)" stroke="#162024" stroke-width="1.2"/><path d="M${x - s * .1} ${y - s * .3}L${x - s * .02} ${y + s * .06}L${x + s * .42} ${y + s * .08}M${x - s * .02} ${y + s * .06}L${x - s * .12} ${y + s * .34}" stroke="#38454b"/><path d="M${x - s * .36} ${y - s * .05}L${x - s * .1} ${y - s * .3}L${x + s * .2} ${y - s * .24}" stroke="#eef4f6" stroke-width="1.1" opacity=".7"/>`;
  /** A wagon on two squares, one under the other. */
  function wagon(x, y) {
    let h = `<rect x="${x - 17}" y="${y - 32}" width="34" height="56" rx="3" fill="#000" opacity=".35" transform="translate(1.5 3)"/><rect x="${x - 17}" y="${y - 32}" width="34" height="56" rx="3" fill="url(#l-wood)" stroke="#2a1a0c" stroke-width="1.4"/>`;
    for (let i = 1; i < 6; i++) h += `<path d="M${x - 17} ${y - 32 + 56 * i / 6}h34" stroke="#4a3118"/>`;
    for (const [a, b] of [[-19, -20], [19, -20], [-19, 12], [19, 12]]) h += `<rect x="${x + a - 3}" y="${y + b - 8}" width="6" height="16" rx="3" fill="#3b2814" stroke="#1a1008"/>`;
    return h + `<path d="M${x - 7} ${y + 24}l-3 12M${x + 7} ${y + 24}l3 12" stroke="#7a5530" stroke-width="3"/>`;
  }
  const paw = (x, y, a) => `<g transform="translate(${x} ${y}) rotate(${a})" fill="#0a1512" stroke="none" opacity=".62"><ellipse cy="2" rx="3" ry="2.6"/><circle cx="-3.4" cy="-1.6" r="1.3"/><circle cx="-1.2" cy="-3.4" r="1.4"/><circle cx="1.2" cy="-3.4" r="1.4"/><circle cx="3.4" cy="-1.6" r="1.3"/></g>`;
  /** A line through points that bends softly. */
  function curve(pts) {
    let d = `M${pts[0].map(f).join(" ")}`;
    for (let i = 0; i < pts.length - 1; i++) { const p = pts[Math.max(0, i - 1)], a = pts[i], b = pts[i + 1], n = pts[Math.min(pts.length - 1, i + 2)]; d += `C${f(a[0] + (b[0] - p[0]) / 6)} ${f(a[1] + (b[1] - p[1]) / 6)} ${f(b[0] - (n[0] - a[0]) / 6)} ${f(b[1] - (n[1] - a[1]) / 6)} ${f(b[0])} ${f(b[1])}`; }
    return d;
  }
  /** A creek: one line of water through the squares below the river that are ~, and under the footbridges (w) and the flat stones (o), which don't burn. */
  function creek(map, dry, C) {
    const wet = (r, c) => r >= dry && "~wo".includes(map[r]?.[c] || " "); let d = "";
    for (let r = dry; r < map.length; r++) for (let c = 0; c < C; c++) {
      if (!wet(r, c)) continue; const at = `M${(c + .5) * U} ${(r + .5) * U}`; if (wet(r, c + 1)) d += `${at}q20 ${r % 2 ? 5 : -5} 40 0`; if (wet(r + 1, c)) d += `${at}q${r % 2 ? 5 : -5} 20 0 40`;
      if (!c) d += `${at}h-30`; if (c === C - 1) d += `${at}h30`; if (!wet(r - 1, c) && !wet(r, c - 1) && !wet(r, c + 1)) d += `${at}v-24`;
    }
    return d && `<g fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="${d}" stroke="#0a1f1c" stroke-width="35"/><path d="${d}" stroke="#7fa3a5" stroke-width="31" opacity=".5"/><path d="${d}" stroke="#14507a" stroke-width="28"/><path d="${d}" stroke="#1d6696" stroke-width="15" opacity=".7"/><path d="${d}" transform="translate(-4 3)" stroke="#a9d4f0" stroke-width="1.6" stroke-dasharray="9 17" opacity=".55"/><path d="${d}" transform="translate(6 -5)" stroke="#a9d4f0" stroke-width="1.3" stroke-dasharray="6 21" opacity=".45"/></g>`;
  }
  /** A tree that came down across the road, its roots on the left. */
  function trunk(x, y, w) {
    let h = `<ellipse cx="${x + w / 2}" cy="${y + 13}" rx="${w / 2 + 4}" ry="6" fill="#000" opacity=".5"/>`; for (const [a, b, c] of [[.42, -17, -8], [.6, 15, 7], [.78, -14, 9], [.9, 13, 10]]) h += `<path d="M${f(x + w * a)} ${y}l${c} ${b}" stroke="#6b4a2b" stroke-width="4" stroke-linecap="round"/><circle cx="${f(x + w * a + c)}" cy="${y + b}" r="9" fill="url(#l-pine1)" stroke="#06181a"/><circle cx="${f(x + w * a + c + 8)}" cy="${y + b * .7}" r="7" fill="url(#l-pine0)" stroke="#06181a"/>`;
    h += `<path d="M${x + 6} ${y - 11}L${x + w} ${y - 6}V${y + 7}L${x + 6} ${y + 11}z" fill="url(#l-wood)" stroke="#1d1206" stroke-width="1.6"/><path d="M${x + 14} ${y - 5}L${x + w * .7} ${y - 2}M${x + 22} ${y + 4}L${x + w * .9} ${y + 2}M${x + 40} ${y}h26" stroke="#4a3118" stroke-width="1.2"/>`;
    for (const [a, b] of [[-7, -15], [-13, -5], [-13, 6], [-6, 16]]) h += `<path d="M${x + 7} ${y}Q${x} ${y + b / 2} ${x + a} ${y + b}" fill="none" stroke="#7a5530" stroke-width="4.500" stroke-linecap="round"/>`; return h + `<ellipse cx="${x + 6}" cy="${y}" rx="5" ry="11.500" fill="#8f6a40" stroke="#1d1206" stroke-width="1.4"/>`;
  }
  /** The whole picture. way: the squares of the road, from the start to the bridge. ways: where the pack comes in. roads: the road in pieces instead, each a list of points. */
  function draw(map, way = [], ways = [], roads = null) {
    const R = map.length, C = Math.max(...map.map(l => l.length)), W = C * U, at = (r, c) => map[r]?.[c] ?? " ", rnd = dice(11), wet = map.findIndex(l => l.includes("~")), dry = wet < 0 ? 0 : wet + map.slice(wet).findIndex(l => !l.includes("~")), col = map[wet]?.indexOf("=") ?? -1;
    let h = DEFS + `<rect width="${W}" height="${wet * U + 6}" fill="#14302c"/>`;
    for (let r = dry; r < R; r++) for (let c = 0; c < C; c++) {
      h += `<rect x="${c * U}" y="${r * U}" width="${U + .4}" height="${U + .4}" fill="${(r + c) % 2 ? "#2b4f41" : "#46705a"}"/>`; let dark = "", pale = "";
      for (let i = 0; i < 8; i++) { const b = `M${f((c + rnd()) * U)} ${f((r + rnd()) * U)}q${f(rnd() * 2 - 1)} -3 ${f(rnd() * 3 - 1.5)} -${f(3 + rnd() * 3)}`; if (rnd() < .5) pale += b; else dark += b; }
      h += `<path d="${pale}" stroke="#8fc2a0" stroke-width=".8" opacity=".4"/><path d="${dark}" stroke="#17352b" stroke-width=".8" opacity=".5"/>`;
    }
    const path = d => `<path d="${d}" stroke="#c9ad7e" stroke-width="25" opacity=".26"/><path d="${d}" stroke="#e8d3a6" stroke-width="16" opacity=".16"/>${[-5, 5].map(k => `<path d="${d}" transform="translate(${k} 0)" stroke="#3a2c18" stroke-width="2" stroke-dasharray="8 4" opacity=".3"/>`).join("")}`;
    if (roads) for (const q of roads) h += path(curve(q.map(([r, c]) => [(c + .5) * U, (r + .5) * U])));
    else if (way.length > 2) { const pts = way.map(([r, c]) => [(c + .5) * U, (r + .5) * U]); h += path(curve([[pts[0][0], R * U + 4], ...pts.filter((_, i) => i % 2 === 0 || i === pts.length - 1), [pts.at(-1)[0], dry * U - 4]])); }
    h += creek(map, dry, C);
    for (const [r, c] of ways) { const a = c === 0 ? 90 : c === C - 1 ? -90 : 0, x = (c + .5) * U, y = (r + .5) * U; h += `<g transform="translate(${x} ${y}) rotate(${a})">${paw(-5, 11, 0)}${paw(5, 3, 0)}${paw(-5, -7, 0)}</g>`; }
    if (wet > 0) {
      h += `<rect y="${wet * U}" width="${W}" height="${(dry - wet) * U}" fill="url(#l-water)"/>`; const mc = col > C / 2 ? 1.9 : C - 2.4, my = (wet + 1.4) * U;
      h += `<ellipse cx="${mc * U}" cy="${my}" rx="58" ry="42" fill="url(#l-moon)" opacity=".5"/><circle cx="${mc * U}" cy="${my}" r="15" fill="#fffbe9" opacity=".9"/>`; let waves = "";
      for (let i = 0; i < 30; i++) { const w = 10 + rnd() * 20; waves += `M${f(rnd() * W)} ${f(wet * U + 8 + rnd() * ((dry - wet) * U - 16))}q${f(w / 4)} -4 ${f(w / 2)} 0t${f(w / 2)} 0`; }
      h += `<path d="${waves}" stroke="#a9d4f0" stroke-width="1.2" opacity=".36"/>`;
      const bank = y => { let p = `M0 ${y}`; for (let i = 1; i <= 18; i++) p += `L${f(W * i / 18)} ${f(y + rnd() * 5 - 2.5)}`; return p; };
      for (const [y, s] of [[wet * U, 4.5], [dry * U, -4.5]]) { const p = bank(y); h += `<path d="${p}" stroke="#0a1f1c" stroke-width="6"/><path d="${p}" transform="translate(0 ${s})" stroke="#bfe0ea" stroke-width="1.2" opacity=".5"/>`; }
      if (col >= 0) {
        const x = col * U, top = wet * U, end = dry * U; let ruin = "";
        for (const [y0, n, dir] of [[top - 3, 3, 1], [end + 3, 4, -1]]) for (let i = 0; i < n; i++) { const y = y0 + dir * i * 7.6; ruin += `<rect x="${x + 2 + (i === n - 1 ? 8 : 0)}" y="${f(dir > 0 ? y : y - 6.8)}" width="${i === n - 1 ? 22 : 36}" height="6.8" rx="1" fill="url(#l-wood)" stroke="#2a1a0c"/>`; }
        ruin += `<rect x="${x + 24}" y="${top + 66}" width="24" height="6.4" rx="1" fill="url(#l-wood)" stroke="#2a1a0c" opacity=".85" transform="rotate(24 ${x + 36} ${top + 66})"/>`;
        let span = `<rect x="${x - 12}" y="${top - 6}" width="64" height="${end - top + 12}" fill="#cfeaff" opacity=".1"/><rect x="${x - 5}" y="${top - 4}" width="50" height="${end - top + 8}" rx="6" fill="#e6f6ff" opacity=".2"/><rect x="${x + 1}" y="${top - 4}" width="38" height="${end - top + 8}" fill="url(#l-light)" opacity=".86"/>`;
        for (let i = 0; i <= 12; i++) span += `<path d="M${x + 1} ${f(top - 4 + i * (end - top + 8) / 12)}h38" stroke="#fff" stroke-width="${i % 4 ? .9 : 2}" opacity="${i % 4 ? .6 : .95}"/>`;
        span += `<path d="M${x + 1} ${top - 4}v${end - top + 8}M${x + 39} ${top - 4}v${end - top + 8}" stroke="#fff" stroke-width="2.2"/>`;
        h += `<rect x="${x + 7}" width="26" height="${top - 2}" fill="#c9ad7e" opacity=".34"/><g class="ruin">${ruin}</g><g class="span">${span}</g>` + [top - 13, end - 4].map(y => [x - 4, x + 36].map(q => `<rect x="${q}" y="${y}" width="8" height="18" rx="2" fill="url(#l-stone)" stroke="#1c262a"/>`).join("")).join("");
      }
      for (let c = 0; c < C; c++) if (c !== col) h += pine((c + .5 + (c % 3 - 1) * .08) * U, U * .42, U * (.95 + (c % 2) * .14), c);
    }
    for (let r = dry; r < R; r++) for (let c = 0; c < C; c++) {
      const k = at(r, c), x = (c + .5) * U, y = (r + .5) * U; if (k === "T") h += pine(x, y + 3, U * 1.08, r * 7 + c * 3); if (k === "R") h += rock(x, y, 38); if (k === "o") for (const [a, b, q] of [[-13, 1, 9], [0, -3, 9.5], [13, 2, 9]]) h += `<ellipse cx="${x + a}" cy="${y + b + 3}" rx="${q}" ry="8" fill="#0a1f1c" opacity=".7"/><ellipse cx="${x + a}" cy="${y + b}" rx="${q}" ry="8" fill="url(#l-stone)" stroke="#162024" stroke-width="1.2"/><path d="M${x + a - 5} ${y + b - 3}q4 -3 9 -1" fill="none" stroke="#eef4f6" opacity=".6"/>`; if (k === "F" && at(r, c - 1) !== "F") { let n = 1; while (at(r, c + n) === "F") n++; h += trunk(c * U + 4, y, n * U + 4); } if (k === "K" && at(r - 1, c) !== "K") h += wagon(x, y + (at(r + 1, c) === "K" ? 22 : 2));
    }
    return `<svg class="land" viewBox="0 0 ${W} ${R * U}" aria-hidden="true">${h}</svg>`;
  }
  /** A stone that's in the way on the field, with frost on top. */
  const stone = (x, y, s, k) => `<ellipse cx="${x}" cy="${y + s * .36}" rx="${s * .45}" ry="${s * .13}" fill="#000" opacity=".5"/><g transform="translate(${x} ${y}) scale(${k % 2 ? -s : s} ${s})"><path d="M-.42 .36L-.38 -.1L-.2 -.4L.08 -.34L.16 -.16L.36 -.06L.42 .36z" fill="url(#f-stone)" stroke="#0d1018" stroke-width=".035"/><path d="M-.38 -.1L-.2 -.4L.08 -.34L.16 -.16L.36 -.06L.3 .02L.12 -.06L.02 -.2L-.18 -.24L-.3 -.02z" fill="#e6ecf6" opacity=".85"/><path d="M-.1 .36L-.04 .08L.06 -.04M.2 .36L.24 .16" stroke="#1d2230" stroke-width=".035"/></g>`;
  /** The field in front of the gate: frozen ground, the cliff along the top row, and in it a gate three squares wide, the way out in the middle.
   *  Its bars go up as --open goes from 0 to 1. Three plain chains hang in front of it. A pulled one gets the class "on" and shows who pulled it. */
  function field(map) {
    const R = map.length, C = map[0].length, W = C * U, rnd = dice(29), D = map[0].indexOf("D"), L = (D - 1) * U, P = 3 * U, top = U; let h = `<defs>
<linearGradient id="f-stone" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#a2aabb"/><stop offset="1" stop-color="#4c5366"/></linearGradient>
<linearGradient id="f-in" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#04060c"/><stop offset="1" stop-color="#1b3f5e"/></linearGradient>
<linearGradient id="f-spill" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#bfe8ff" stop-opacity=".55"/><stop offset="1" stop-color="#7cc4ff" stop-opacity="0"/></linearGradient>
<linearGradient id="f-iron" x1="0" y1="0" x2="1" y2="0"><stop stop-color="#5b6474"/><stop offset=".45" stop-color="#c3ccd8"/><stop offset="1" stop-color="#596273"/></linearGradient>
<clipPath id="f-hang"><rect x="${L}" y="0" width="${P}" height="${top + 6}"/></clipPath><clipPath id="f-way"><path d="M${L + 7} ${top}V22a10 10 0 0 1 10-10h${P - 34}a10 10 0 0 1 10 10V${top}z"/></clipPath></defs>`;
    for (let r = 1; r < R; r++) for (let c = 0; c < C; c++) {
      h += `<rect x="${c * U}" y="${r * U}" width="${U + .4}" height="${U + .4}" fill="${(r + c) % 2 ? "#39435a" : "#4d5973"}"/>`; let grass = "", frost = "";
      for (let i = 0; i < 6; i++) { const b = `M${f((c + rnd()) * U)} ${f((r + rnd()) * U)}q${f(rnd() * 2 - 1)} -3 ${f(rnd() * 3 - 1.5)} -${f(3 + rnd() * 3)}`; if (rnd() < .5) grass += b; else frost += b; }
      h += `<path d="${grass}" stroke="#b79b68" stroke-width=".9" opacity=".42"/><path d="${frost}" stroke="#dfe9fb" stroke-width=".8" opacity=".3"/>`;
      if (rnd() < .22) h += `<ellipse cx="${f((c + .3 + rnd() * .4) * U)}" cy="${f((r + .3 + rnd() * .4) * U)}" rx="${f(8 + rnd() * 9)}" ry="${f(3 + rnd() * 4)}" fill="#e9f0fc" opacity=".09"/>`;
    }
    // what an army left behind: arrows in the ground, a broken shield
    for (let i = 0; i < R * 1.3; i++) { const x = rnd() * W, y = (1.6 + rnd() * (R - 1.8)) * U, a = f(rnd() * 50 - 25); h += `<g transform="translate(${f(x)} ${f(y)}) rotate(${a})" opacity=".5"><path d="M0 0V-13" stroke="#c9b48c" stroke-width="1.1"/><path d="M-2 -13l2 3 2-3M-2 -10.500l2 3 2-3" stroke="#d8dde6" stroke-width=".9"/></g>`; }
    // the doorstep: three slabs, where a hero stands to pull a chain
    for (let c = D - 1; c <= D + 1; c++) h += `<rect x="${c * U + 1.2}" y="${U + 1.2}" width="${U - 2.4}" height="${U - 2.4}" rx="2.500" fill="${c === D ? "#8893a9" : "#7a859c"}" stroke="#262d3d" stroke-width="1.4"/><path d="M${c * U + 4.500} ${U + 34}V${U + 4.500}h${U - 9}" stroke="#d7e0ef" stroke-width="1" opacity=".5"/>`;
    h += `<rect class="spill" x="${L - 6}" y="${U}" width="${P + 12}" height="${U * 1.7}" fill="url(#f-spill)"/>`;
    // the cliff, and the gate in it
    h += `<rect width="${W}" height="${top}" fill="#232838"/>`; for (let y = 0; y < 3; y++) for (let x = -1; x < W / 30 + 1; x++) { const k = rnd(); h += `<path d="M${f(x * 30 + y % 2 * 15 + 1)} ${f(y * 13.3 + 1)}h${f(26 + k * 2)}l${f(1 - k * 3)} 11h-28z" fill="${["#333a4d", "#3b4358", "#2c3244"][k * 3 | 0]}"/>`; }
    let ice = `M0 0H${W}V4`; for (let x = W; x > 0; x -= 9) ice += `L${f(x - 4.5)} ${f(5 + rnd() * 6)}L${f(x - 9)} 4`; h += `<path d="${ice}z" fill="#e6eefb" opacity=".8"/><path d="M0 ${top}h${W}" stroke="#0a0d15" stroke-width="2.500"/>`;
    h += `<path d="M${L - 5} ${top}V8a9 9 0 0 1 9-9h${P - 8}a9 9 0 0 1 9 9V${top}z" fill="url(#f-stone)" stroke="#0d1018" stroke-width="1.6"/><path d="M${L + 7} ${top}V22a10 10 0 0 1 10-10h${P - 34}a10 10 0 0 1 10 10V${top}z" fill="url(#f-in)" stroke="#0d1018" stroke-width="1.4"/>`;
    let bars = ""; for (let i = 0; i < 9; i++) { const x = L + 11 + i * (P - 26) / 8; bars += `<path d="M${f(x)} -4h4V35l-2 5-2-5z" fill="url(#f-iron)" stroke="#0b0e16" stroke-width=".9"/>`; } for (const y of [16, 27]) bars += `<rect x="${L + 6}" y="${y}" width="${P - 12}" height="3.600" fill="url(#f-iron)" stroke="#0b0e16" stroke-width=".8"/>`;
    h += `<g clip-path="url(#f-way)"><g class="bars">${bars}</g></g>`;
    for (let i = 0; i < 3; i++) {
      const x = L + (i + .5) * U, links = Array.from({ length: 5 }, (_, k) => k % 2 ? `<path d="M0 ${-10 + k * 5}v5" stroke="#d9b45a" stroke-width="2.400"/>` : `<ellipse cy="${-7.5 + k * 5}" rx="2.300" ry="3.300" fill="none" stroke="#e8c66e" stroke-width="1.500"/>`).join("");
      h += `<g clip-path="url(#f-hang)"><g transform="translate(${x} 0)"><g class="chain">${links}<g class="handle" fill="none"><circle cy="22.500" r="7" stroke="#0a0d15" stroke-width="5.500"/><circle cy="22.500" r="7" stroke="#e8c66e" stroke-width="2.600"/></g><g class="by"><circle cy="23" r="12.500" fill="#141927" stroke="#0a0d15" stroke-width="3"/><circle class="ring" cy="23" r="12.500" fill="none" stroke="#ffd86b" stroke-width="2.600"/><image x="-10.500" y="12.500" width="21" height="21"/></g></g></g></g>`;
    }
    for (let r = 1; r < R; r++) for (let c = 0; c < C; c++) if (map[r][c] === "#") h += stone((c + .5) * U, (r + .5) * U - 1, 39, r + c);
    return `<svg class="land" viewBox="0 0 ${W} ${R * U}" aria-hidden="true">${h}</svg>`;
  }
  return { draw, field };
})();

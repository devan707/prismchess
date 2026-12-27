// The outdoors, drawn from a quest's own map: the ground, the road, the trees and rocks, the river and the bridge.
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
  /** The whole picture. way: the squares of the road, from the start to the bridge. ways: where the pack comes in. */
  function draw(map, way = [], ways = []) {
    const R = map.length, C = Math.max(...map.map(l => l.length)), W = C * U, at = (r, c) => map[r]?.[c] ?? " ", rnd = dice(11), wet = map.findIndex(l => l.includes("~")), dry = map.findLastIndex(l => l.includes("~")) + 1, col = map[wet]?.indexOf("=") ?? -1;
    let h = DEFS + `<rect width="${W}" height="${wet * U + 6}" fill="#14302c"/>`;
    for (let r = dry; r < R; r++) for (let c = 0; c < C; c++) {
      h += `<rect x="${c * U}" y="${r * U}" width="${U + .4}" height="${U + .4}" fill="${(r + c) % 2 ? "#2b4f41" : "#46705a"}"/>`; let dark = "", pale = "";
      for (let i = 0; i < 8; i++) { const b = `M${f((c + rnd()) * U)} ${f((r + rnd()) * U)}q${f(rnd() * 2 - 1)} -3 ${f(rnd() * 3 - 1.5)} -${f(3 + rnd() * 3)}`; if (rnd() < .5) pale += b; else dark += b; }
      h += `<path d="${pale}" stroke="#8fc2a0" stroke-width=".8" opacity=".4"/><path d="${dark}" stroke="#17352b" stroke-width=".8" opacity=".5"/>`;
    }
    if (way.length > 2) { const pts = way.map(([r, c]) => [(c + .5) * U, (r + .5) * U]), d = curve([[pts[0][0], R * U + 4], ...pts.filter((_, i) => i % 2 === 0 || i === pts.length - 1), [pts.at(-1)[0], dry * U - 4]]); h += `<path d="${d}" stroke="#c9ad7e" stroke-width="25" opacity=".26"/><path d="${d}" stroke="#e8d3a6" stroke-width="16" opacity=".16"/>${[-5, 5].map(k => `<path d="${d}" transform="translate(${k} 0)" stroke="#3a2c18" stroke-width="2" stroke-dasharray="8 4" opacity=".3"/>`).join("")}`; }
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
      const k = at(r, c), x = (c + .5) * U, y = (r + .5) * U; if (k === "T") h += pine(x, y + 3, U * 1.08, r * 7 + c * 3); if (k === "R") h += rock(x, y, 38); if (k === "K" && at(r - 1, c) !== "K") h += wagon(x, y + (at(r + 1, c) === "K" ? 22 : 2));
    }
    return `<svg class="land" viewBox="0 0 ${W} ${R * U}" aria-hidden="true">${h}</svg>`;
  }
  return { draw };
})();

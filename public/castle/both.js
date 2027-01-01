// What both of the castle's pages need: the Warrior's two steps, one at a time, and what a blow sounds like.

/** What the Warrior can do from s, one step at a time. list: his moves, to: the square beside one in a direction or -1, where: the square of whoever a move strikes.
 *  For every square beside him: stay, the move that ends there (or the strike on whoever stands there), and next, what the second step can be, by the square to tap. Tapping s again turns his shield. */
function oneByOne(list, s, to, where) {
  const out = new Map();
  for (let d = 0; d < 8; d++) {
    const a = to(s, d); if (a < 0) continue; const next = new Map(), hit = list.find(m => m.hit >= 0 && m.d === d && (m.to === s || m.to === a) && where(m) === a), mid = hit?.to === s ? s : a;
    for (let e = 0; e < 8; e++) {
      const t = to(mid, e); if (t < 0) continue; const far = to(t, e);
      for (const m of list) {
        if (m.d !== e) continue; const w = m.hit < 0 ? -1 : where(m);
        if (hit) { if (m.hit === hit.hit && m.to === t && w === a) next.set(t, m); } // somebody fell there, so the second step is only a step
        else if (w < 0) { if (m.to === t) next.set(t, m); } else if (t !== s && (w === t && (m.to === t || m.to === a && next.get(w)?.to !== t) || w === far && m.to === t)) next.set(w, m); // where he can take somebody and stand there, he does
      }
    }
    const stay = hit ?? list.find(m => m.hit < 0 && m.to === a && m.d === d) ?? null; if (stay || next.size) out.set(a, { mid, d, stay, next, hit: !!hit });
  }
  return out;
}

/** A blow is the weapon, then whoever it lands on. Each: the sound, how loud, how fast. */
const WEAPON = { hero: ["sword-hit", .5, 1], king: ["sword-hit", .55, .8], princess: ["arrow-hit", .4, 1.15], wizard: ["staff-hit", .5, 1], queen: ["arrow-hit", .4, .9], shot: ["arrow-hit", .5, 1], hound: ["hound-bite", .5, 1], soldier: ["sword-hit", .45, 1.12], keeper: ["sword-hit", .6, .68], shadow: ["shadow-gone", .5, .8], man: ["staff-hit", .5, .85] };
const LANDS = { hound: ["hound-yelp", .3, 1], soldier: ["bones-fall", .45, 1], keeper: ["armor-fall", .7, 1], man: ["body-fall", .6, 1], king: ["body-fall", .5, .9], queen: ["body-fall", .4, 1.15], shadow: ["shadow-gone", .5, 1], raven: ["raven-caw", .5, 1] };
function blow(noise, by, on) { const w = WEAPON[by], l = LANDS[on]; if (by === "shot") noise("arrow-fly", .4); if (w) setTimeout(() => noise(...w), by === "shot" ? 90 : 0); if (l) setTimeout(() => noise(...l), by === "shot" ? 190 : 110); }
if (typeof module !== "undefined") module.exports = { oneByOne, WEAPON, LANDS };

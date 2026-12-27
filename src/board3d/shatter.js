// shatter.js: breaks a stone piece into solid chunks, once. Works for every piece.
// Each chunk is the part of the model nearest to one random point, cut out with flat planes and closed up again.
import * as THREE from "three";

export function rng(seed) {
  let s = seed >>> 0;
  return () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296;
}

// A triangle here is 24 numbers: three corners of position, normal, picture place. "cut" ones are the raw inside.
export function shatter(geo, n = 24, seed = 7) {
  const work = cutUp(geo, n, seed);
  for (;;) {
    const { done, value } = work.next();
    if (done) return value;
  }
}
// the same, a few milliseconds at a time, so that a game on the page never stops for it
export async function shatterGently(geo, n, seed) {
  const work = cutUp(geo, n, seed);
  let since = performance.now();
  for (;;) {
    const { done, value } = work.next();
    if (done) return value;
    if (performance.now() - since > 7) {
      await new Promise((next) => setTimeout(next, 12));
      since = performance.now();
    }
  }
}
function* cutUp(geo, n, seed) {
  const R = rng(seed),
    P = geo.attributes.position,
    N = geo.attributes.normal,
    U = geo.attributes.uv,
    ix = geo.index.array;
  geo.computeBoundingBox();
  const top = geo.boundingBox.max.y,
    all = [];
  for (let t = 0; t < ix.length; t += 3) {
    const T = [];
    for (let e = 0; e < 3; e++) {
      const i = ix[t + e];
      T.push(
        P.getX(i),
        P.getY(i),
        P.getZ(i),
        N.getX(i),
        N.getY(i),
        N.getZ(i),
        U.getX(i),
        U.getY(i),
      );
    }
    all.push(T);
  }
  const seeds = [];
  for (let k = 0; k < n; k++) {
    // spread out: keep the best of a few tries
    let best = null,
      far = -1;
    for (let q = 0; q < 6; q++) {
      const v = ix[(R() * ix.length) | 0],
        s = 0.25 + R() * 0.65,
        c = [P.getX(v) * s, clampY(P.getY(v) + (R() - 0.5) * 0.1, top), P.getZ(v) * s],
        d = Math.min(9, ...seeds.map((o) => Math.hypot(o[0] - c[0], o[1] - c[1], o[2] - c[2])));
      if (d > far) {
        far = d;
        best = c;
      }
    }
    seeds.push(best);
  }
  const out = [];
  for (const [k, s] of seeds.entries()) {
    yield;
    let tris = all,
      raw = [];
    const planes = seeds
      .filter((_, i) => i !== k)
      .map((o) => {
        const n = [o[0] - s[0], o[1] - s[1], o[2] - s[2]],
          l = Math.hypot(...n),
          m = n.map((v, i) => v / l);
        return {
          m,
          d: (m[0] * (o[0] + s[0])) / 2 + (m[1] * (o[1] + s[1])) / 2 + (m[2] * (o[2] + s[2])) / 2,
          l,
        };
      })
      .sort((a, b) => a.l - b.l);
    for (const { m, d } of planes) {
      const seg = [];
      tris = clip(tris, m, d, seg);
      raw = clip(raw, m, d, seg);
      if (seg.length > 2) cap(seg, m, raw);
      if (!tris.length && !raw.length) break;
    }
    if (tris.length + raw.length < 4) continue;
    const pos = [],
      nor = [],
      uv = [];
    for (const T of [...tris, ...raw])
      for (let e = 0; e < 24; e += 8) {
        pos.push(T[e], T[e + 1], T[e + 2]);
        nor.push(T[e + 3], T[e + 4], T[e + 5]);
        uv.push(T[e + 6], T[e + 7]);
      }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    g.addGroup(0, tris.length * 3, 0);
    g.addGroup(tris.length * 3, raw.length * 3, 1);
    g.computeBoundingBox();
    const c = g.boundingBox.getCenter(new THREE.Vector3());
    g.translate(-c.x, -c.y, -c.z);
    g.computeBoundingSphere();
    if (g.boundingSphere.radius < 0.03) continue;
    out.push({ geometry: g, center: c, radius: g.boundingSphere.radius });
  }
  return out;
}
const clampY = (y, top) => Math.min(top - 0.02, Math.max(0.02, y));

function clip(tris, m, d, seg) {
  // keep the side the plane points away from; remember where it cut
  const keep = [];
  for (const T of tris) {
    const a = m[0] * T[0] + m[1] * T[1] + m[2] * T[2] - d,
      b = m[0] * T[8] + m[1] * T[9] + m[2] * T[10] - d,
      c = m[0] * T[16] + m[1] * T[17] + m[2] * T[18] - d;
    if (a <= 0 && b <= 0 && c <= 0) {
      keep.push(T);
      continue;
    }
    if (a > 0 && b > 0 && c > 0) continue;
    const D = [a, b, c],
      poly = [],
      hit = [];
    for (let e = 0; e < 3; e++) {
      const i = e * 8,
        f = (e + 1) % 3,
        j = f * 8;
      if (D[e] <= 0) poly.push(T.slice(i, i + 8));
      if (D[e] <= 0 !== D[f] <= 0) {
        const fwd = less(T, i, j),
          A = fwd ? i : j,
          B = fwd ? j : i,
          dA = fwd ? D[e] : D[f],
          dB = fwd ? D[f] : D[e],
          t = dA / (dA - dB),
          v = [];
        for (let q = 0; q < 8; q++) v.push(T[A + q] + (T[B + q] - T[A + q]) * t);
        poly.push(v);
        hit.push(v);
      }
    }
    for (let q = 1; q + 1 < poly.length; q++) keep.push([...poly[0], ...poly[q], ...poly[q + 1]]);
    if (hit.length === 2) seg.push(hit);
  }
  return keep;
}
const less = (T, i, j) =>
  T[i] !== T[j] ? T[i] < T[j] : T[i + 1] !== T[j + 1] ? T[i + 1] < T[j + 1] : T[i + 2] < T[j + 2]; // same answer from both sides of an edge

function cap(seg, m, raw) {
  // join the cut lines into rings and fill them
  const u = Math.abs(m[1]) < 0.9 ? [m[2], 0, -m[0]] : [0, -m[2], m[1]],
    l = Math.hypot(...u);
  u.forEach((v, i) => (u[i] = v / l));
  const w = [m[1] * u[2] - m[2] * u[1], m[2] * u[0] - m[0] * u[2], m[0] * u[1] - m[1] * u[0]];
  const key = (p) =>
      Math.round(p[0] * 2e4) + "," + Math.round(p[1] * 2e4) + "," + Math.round(p[2] * 2e4),
    at = new Map();
  seg.forEach((s, i) =>
    s.forEach((p, e) => {
      const k = key(p);
      if (!at.has(k)) at.set(k, []);
      at.get(k).push([i, 1 - e]);
    }),
  );
  const used = new Uint8Array(seg.length);
  for (let i = 0; i < seg.length; i++) {
    if (used[i]) continue;
    used[i] = 1;
    const ring = [seg[i][0], seg[i][1]];
    for (;;) {
      const nx = at.get(key(ring[ring.length - 1])).find(([j]) => !used[j]);
      if (!nx) break;
      used[nx[0]] = 1;
      ring.push(seg[nx[0]][nx[1]]);
    }
    if (ring.length < 4) continue;
    if (key(ring[0]) === key(ring[ring.length - 1])) ring.pop();
    const flat = ring.map(
      (p) =>
        new THREE.Vector2(
          p[0] * u[0] + p[1] * u[1] + p[2] * u[2],
          p[0] * w[0] + p[1] * w[1] + p[2] * w[2],
        ),
    );
    const pts = flat.filter((p, q) => {
        const o = flat[(q + 1) % flat.length];
        return Math.hypot(p.x - o.x, p.y - o.y) > 1e-5;
      }),
      src = ring.filter((_, q) => {
        const p = flat[q],
          o = flat[(q + 1) % flat.length];
        return Math.hypot(p.x - o.x, p.y - o.y) > 1e-5;
      });
    if (pts.length < 3) continue;
    const cw = THREE.ShapeUtils.isClockWise(pts);
    if (cw) {
      pts.reverse();
      src.reverse();
    }
    for (const f of THREE.ShapeUtils.triangulateShape(pts, [])) {
      const T = [];
      for (const q of f)
        T.push(
          src[q][0],
          src[q][1],
          src[q][2],
          m[0],
          m[1],
          m[2],
          pts[q].x * 1.7 + m[1],
          pts[q].y * 1.7 + m[0],
        );
      raw.push(T);
    }
  }
}

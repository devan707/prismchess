// room.js: what the board stands on. A round table of pale honed stone in a dim room, with light from a frosted window lying across it.
// It is painted once, light and shadow included, so it costs the phone next to nothing.
import * as THREE from "three";
import { ss, mix, clamp } from "./motion.js";

/** The dark behind everything. Neither the board's green nor plain black. */
export const NIGHT = "#0c0b11";
const RIM = 7.35;

export function makeRoom({ EDGE, DROP, milk }) {
  const hues = milk.map((c) => {
    const k = new THREE.Color(c).convertLinearToSRGB();
    return [k.r * 255, k.g * 255, k.b * 255];
  });
  const hue = (u, i) => {
    const p = clamp(u) * (hues.length - 1),
      a = Math.min(hues.length - 2, p | 0);
    return mix(hues[a][i], hues[a + 1][i], ss(0, 1, p - a));
  };
  // smooth noise for the clouds in the stone
  const cell = (x, y) => {
    const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
    return s - Math.floor(s);
  };
  const cloud = (x, y) => {
    const X = Math.floor(x),
      Y = Math.floor(y),
      a = ss(0, 1, x - X),
      b = ss(0, 1, y - Y);
    return mix(mix(cell(X, Y), cell(X + 1, Y), a), mix(cell(X, Y + 1), cell(X + 1, Y + 1), a), b);
  };
  // two tall panes of light, slanting over the table from the front left
  const panes = (x, z) => {
    const u = x * 0.62 + z * 0.785,
      w = x * 0.785 - z * 0.62,
      pane = (a, b) => ss(a - 0.55, a + 0.55, u) * (1 - ss(b - 0.55, b + 0.55, u));
    return {
      a: (pane(-4.9, -1.0) + pane(0.4, 4.3)) * (0.62 + 0.38 * ss(9, -7, w)),
      h: (u + 5.4) / 10.4,
    };
  };
  const paint = (size, span, color) => {
    const c = document.createElement("canvas");
    c.width = c.height = size;
    const g = c.getContext("2d", { willReadFrequently: true }),
      m = g.createImageData(size, size),
      out = [0, 0, 0, 0];
    for (let j = 0; j < size; j++)
      for (let i = 0; i < size; i++) {
        const k = (j * size + i) * 4;
        color(((i + 0.5) / size - 0.5) * span, ((j + 0.5) / size - 0.5) * span, out);
        const grain = (cell(i, j) - 0.5) * 2.2; // keeps soft shades from showing steps
        for (let q = 0; q < 3; q++) m.data[k + q] = out[q] + grain;
        m.data[k + 3] = out[3];
      }
    g.putImageData(m, 0, 0);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    return t;
  };
  // how far a spot is from a square of this half size
  const off = (x, z, h) => Math.hypot(Math.max(0, Math.abs(x) - h), Math.max(0, Math.abs(z) - h));

  const top = paint(640, RIM * 2, (x, z, o) => {
    const r = Math.hypot(x, z),
      n = cloud(x * 0.9 + 4, z * 0.9) * 0.6 + cloud(x * 2.3, z * 2.3 + 9) * 0.4,
      vein = Math.exp(
        -Math.pow(Math.abs(cloud(x * 0.55 + n * 1.3, z * 0.55 + 31) - 0.5) / 0.012, 1.3),
      ),
      // the board's own shadow, close under its edge and long away from the light
      near = Math.exp(-off(x, z, EDGE) * 3.4) * 0.62,
      long = Math.exp(-off(x - 0.55, z + 0.62, EDGE - 0.1) * 1.9) * 0.42,
      lit = panes(x, z),
      day = (1 - 0.5 * ss(2, RIM * 1.04, r)) * (0.93 + 0.14 * n) * (1 - near) * (1 - long);
    for (let q = 0; q < 3; q++) {
      const stone = [108, 102, 116][q] + vein * 9,
        glow = lit.a * (1 - 0.75 * near) * (1 - 0.9 * long);
      o[q] = stone * day * (1 + 0.5 * glow) + glow * (hue(lit.h, q) - 128) * 0.42;
    }
    o[3] = 255;
  });
  const ground = paint(256, 34, (x, z, o) => {
    const r = Math.hypot(x, z),
      lit = panes(x * 0.72 + 1.2, z * 0.72 - 1),
      shade = 1 - 0.75 * Math.exp(-off(x - 1.2, z + 1.2, 5.2) * 0.5),
      far = 1 - ss(7, 16.6, r);
    for (let q = 0; q < 3; q++)
      o[q] = [30, 28, 38][q] * shade + lit.a * shade * hue(lit.h, q) * 0.13;
    o[3] = 255 * far;
  });

  const flat = (map, o = {}) =>
    new THREE.MeshBasicMaterial({
      map,
      toneMapped: false,
      transparent: true,
      depthWrite: false,
      ...o,
    });
  // a hole under the board, so that the board's mirror image never shows past its edge
  const disc = new THREE.Shape().absarc(0, 0, RIM, 0, Math.PI * 2),
    hole = new THREE.Path();
  hole.moveTo(-4, -4).lineTo(-4, 4).lineTo(4, 4).lineTo(4, -4).lineTo(-4, -4);
  disc.holes.push(hole);
  const face = new THREE.ShapeGeometry(disc, 48),
    P = face.attributes.position,
    U = face.attributes.uv;
  for (let i = 0; i < P.count; i++)
    U.setXY(i, P.getX(i) / (RIM * 2) + 0.5, P.getY(i) / (RIM * 2) + 0.5);
  const table = new THREE.Mesh(face, flat(top));
  table.rotation.x = -Math.PI / 2;
  table.position.y = -DROP;
  table.renderOrder = -4;
  // its rounded edge catches the light, and below it the floor lies far down in the dark
  const rim = new THREE.Mesh(
    new THREE.CylinderGeometry(RIM, RIM - 0.12, 0.34, 96, 1, true),
    flat(null, { color: "#37333e" }),
  );
  rim.rotation.x = Math.PI / 2;
  rim.position.z = -0.17;
  rim.renderOrder = -4;
  const bead = new THREE.Mesh(
    new THREE.RingGeometry(RIM - 0.035, RIM + 0.01, 96),
    flat(null, { color: "#6f6879" }),
  );
  bead.position.z = 0.004;
  bead.renderOrder = -3.9;
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(34, 34), flat(ground));
  floor.position.z = -3.4;
  floor.renderOrder = -4.6;
  table.add(rim, bead, floor);
  // whatever happens to the table happens to all of it
  const sync = () => {
    for (const m of table.children) {
      m.material.opacity = table.material.opacity;
      m.material.depthWrite = m !== floor && table.material.depthWrite;
    }
  };
  return { table, sync };
}

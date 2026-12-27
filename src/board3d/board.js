// board.js: the 3D chessboard. It knows nothing about the rules: it is told which pieces stand where, and what just happened (see beats.ts).
// Captures play on the board itself. Cinematic moves the camera in on the same board.
import * as THREE from "three";
import { loadGLB } from "./glb.js";
import { shatter, shatterGently, rng } from "./shatter.js";
import { ENDS, launch, step, ss, mix, clamp, flex } from "./motion.js";
import {
  SET,
  SIZE,
  REACH,
  attackPose,
  contact,
  hold as holdFor,
  sinkTime,
  clock,
  fall,
  PLAY,
  levelFor,
  endFor,
  presses,
} from "./attack.js";
import {
  TRAP,
  matePose,
  moveTime,
  readMate,
  quake,
  cage,
  drop,
  rise,
  fallBack,
  lidAt,
  ruinPose,
} from "./mate.js";
import { MOMENTS, makeMoments } from "./moments.js";
import { makeRoom, NIGHT } from "./room.js";
import { crystalMaterial, cutStone, FLEXGL, bendOf, aim } from "./crystal.js";

const V = (...a) => new THREE.Vector3(...a),
  UP = V(0, 1, 0),
  MILK = ["#f2b7a8", "#f1d2a4", "#b2dfca", "#b6c1f0", "#ebbad8"],
  GLASS = "#a9b9ba",
  SMOKE = "#3c524a",
  EDGE = 4.42,
  DROP = 0.46;
// The way a piece faces on its square: the other side. A knight stands half turned, because from behind it is just a post
const yawOf = (u) =>
  (u.side === "white" ? 1 : -1) * (Math.PI / 2) + (u.type === "knight" ? 0.75 : 0);
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

// asset(name): the address of a model or picture. onState: 'busy', 'idle', 'lost' and 'back' (the phone took the picture away, or gave it back).
// onSay(word, line): a caption, or null to clear it. onSound(name): something was heard.
export async function makeBoard(
  canvas,
  { asset, onState = () => {}, onSay = () => {}, onSound = () => {} },
) {
  const small = !!globalThis.matchMedia?.("(pointer: coarse)").matches;
  const gl = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    powerPreference: "high-performance",
  });
  // asking for each shader's errors makes the page wait for the graphics chip
  if (gl.debug) gl.debug.checkShaderErrors = false;
  gl.toneMapping = THREE.ACESFilmicToneMapping;
  gl.shadowMap.enabled = true;
  gl.shadowMap.type = THREE.PCFSoftShadowMap;
  gl.shadowMap.autoUpdate = false;
  let fresh = true,
    sharp = small ? 1.5 : 1.75,
    gone = false; // fresh: something moved, so the shadows are drawn again
  // sharp: how fine the picture is while something moves, which has to be quick. Standing still, which is
  // most of a game, one picture is enough, so it may use every dot of the screen, up to this many
  let MOST = 2.8e6,
    moving = false,
    settling = 0;
  const scene = new THREE.Scene(),
    DARK = new THREE.Color(NIGHT);
  scene.background = DARK;
  // ---------- light: a dark room with soft boxes. The whole rig turns with the camera, so a close-up is lit the same from either side
  const relight = () => {
    const room = new THREE.Scene(),
      box = (c, i, p, s) => {
        const m = new THREE.Mesh(
          new THREE.BoxGeometry(...s),
          new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(i) }),
        );
        m.position.set(...p);
        room.add(m);
      };
    room.background = new THREE.Color("#0b1512");
    box("#f4f7ff", 4.2, [-5, 4, 4], [0.2, 4, 5]);
    box("#fff4e6", 2.4, [4, 6, 1], [4, 0.2, 3]);
    box("#dfe6ff", 4, [5, 2, -5], [3, 5, 0.2]);
    box("#1d4535", 1.6, [0, -4, 0], [9, 0.2, 9]);
    const pm = new THREE.PMREMGenerator(gl);
    scene.environment = pm.fromScene(room, 0.035).texture;
  };
  relight();
  const key = new THREE.DirectionalLight("#fff6ea", 1.9),
    rim = new THREE.DirectionalLight("#cfd8ff", 2.2),
    burst = new THREE.PointLight("#fff1f4", 0, 7, 1.6),
    KEY = V(-2.6, 5.2, 3.4).multiplyScalar(1.7),
    RIM = V(3, 3, -5);
  key.castShadow = true;
  key.shadow.mapSize.set(small ? 1024 : 2048, small ? 1024 : 2048);
  key.shadow.radius = 4;
  key.shadow.bias = -0.0006;
  key.shadow.normalBias = 0.02;
  Object.assign(key.shadow.camera, {
    left: -6.4,
    right: 6.4,
    top: 6.4,
    bottom: -6.4,
    near: 1,
    far: 24,
  });
  scene.add(key, rim);

  // ---------- pictures made in code
  const pic = (w, h, f) => {
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    f(c.getContext("2d", { willReadFrequently: true }), w, h);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    return t;
  };
  const R = rng(41);
  const haze = pic(512, 512, (x, w) => {
    // pastel light seen through frosted glass: soft pools that melt together, no bands
    MILK.forEach((c, i) => {
      for (let k = 0; k < 3; k++) {
        const a = Math.PI * (1.08 - i * 0.29) + (R() - 0.5) * 0.3,
          d = w * (0.1 + 0.07 * k),
          X = w / 2 + Math.cos(a) * d,
          Y = w / 2 - Math.sin(a) * d * 0.75,
          r = w * (0.27 + 0.05 * k),
          g = x.createRadialGradient(X, Y, 0, X, Y, r);
        g.addColorStop(0, c + "80");
        g.addColorStop(0.5, c + "38");
        g.addColorStop(1, c + "00");
        x.fillStyle = g;
        x.fillRect(0, 0, w, w);
      }
    });
    const m = x.getImageData(0, 0, w, w),
      D = m.data;
    for (let i = 0; i < D.length; i += 4) {
      const X = (i / 4) % w,
        Y = (i / 4 / w) | 0,
        r = Math.hypot(X / w - 0.5, Y / w - 0.5) * 2,
        n = (R() - 0.5) * 9;
      D[i + 3] *= Math.pow(Math.max(0, 1 - r), 1.35) * 1.5;
      D[i] += n;
      D[i + 1] += n;
      D[i + 2] += n;
    }
    x.putImageData(m, 0, 0);
  });
  const puff = pic(128, 128, (x, w) => {
    for (let i = 0; i < 26; i++) {
      const X = w * (0.5 + (R() - 0.5) * 0.36),
        Y = w * (0.5 + (R() - 0.5) * 0.36),
        r = w * (0.1 + R() * 0.2),
        g = x.createRadialGradient(X, Y, 0, X, Y, r);
      g.addColorStop(0, "rgba(255,255,255,.16)");
      g.addColorStop(1, "rgba(255,255,255,0)");
      x.fillStyle = g;
      x.fillRect(0, 0, w, w);
    }
  });
  const blob = pic(128, 128, (x, w) => {
    const g = x.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
    g.addColorStop(0, "rgba(0,0,0,.85)");
    g.addColorStop(0.55, "rgba(0,0,0,.4)");
    g.addColorStop(1, "rgba(0,0,0,0)");
    x.fillStyle = g;
    x.fillRect(0, 0, w, w);
  });
  const veins = (x, X0, Y0, q, c, n, a) => {
    x.save();
    x.beginPath();
    x.rect(X0, Y0, q, q);
    x.clip();
    for (let k = 0; k < n; k++) {
      x.strokeStyle = c.replace("A", (a * (0.4 + R() * 0.6)).toFixed(3));
      x.lineWidth = 0.5 + R() * 1.4;
      x.beginPath();
      let X = X0 + R() * q,
        Y = Y0 + R() * q;
      x.moveTo(X, Y);
      for (let s = 0; s < 7; s++) {
        X += (R() - 0.38) * q * 0.3;
        Y += (R() - 0.45) * q * 0.3;
        x.lineTo(X, Y);
      }
      x.stroke();
    }
    x.restore();
  };
  const top = pic(1024, 1024, (x, w) => {
    const q = w / 8;
    for (let i = 0; i < 8; i++)
      for (let j = 0; j < 8; j++) {
        const light = (i + j) % 2 === 0,
          b = (R() - 0.5) * 7;
        x.fillStyle = light
          ? `rgb(${150 + b},${168 + b},${158 + b})`
          : `rgb(${40 + b * 0.5},${84 + b * 0.6},${69 + b * 0.6})`;
        x.fillRect(i * q, j * q, q, q);
        veins(
          x,
          i * q,
          j * q,
          q,
          light ? "rgba(236,244,240,A)" : "rgba(150,196,178,A)",
          3,
          light ? 0.42 : 0.22,
        );
        const g = x.createLinearGradient(i * q, j * q, i * q + q, j * q + q);
        g.addColorStop(0, "rgba(255,255,255,.07)");
        g.addColorStop(1, "rgba(0,0,0,.10)");
        x.fillStyle = g;
        x.fillRect(i * q, j * q, q, q);
        x.strokeStyle = "rgba(4,10,8,.65)";
        x.lineWidth = 2;
        x.strokeRect(i * q, j * q, q, q);
      }
  });
  // ---------- the board: polished stone squares with a true mirror image underneath, a black stone frame, a silver line and a thin strip of frosted glass
  const world = new THREE.Group(),
    mirror = new THREE.Group();
  mirror.scale.y = -1;
  scene.add(world, mirror);
  const face = new THREE.Mesh(
    new THREE.PlaneGeometry(8, 8, 16, 16),
    new THREE.MeshLambertMaterial({ map: top, transparent: true, opacity: 0.86 }),
  );
  face.rotation.x = -Math.PI / 2;
  face.receiveShadow = true;
  face.renderOrder = -1;
  world.add(face);
  const black = new THREE.MeshStandardMaterial({ color: "#191a1c", roughness: 0.3, metalness: 0 }),
    silver = new THREE.MeshBasicMaterial({ color: "#8f9c97" }),
    strip = new THREE.MeshBasicMaterial({
      map: pic(512, 8, (x, w, h) => {
        const g = x.createLinearGradient(0, 0, w, 0);
        [...MILK, MILK[0]].forEach((c, i) => g.addColorStop(i / 5, c));
        x.fillStyle = g;
        x.fillRect(0, 0, w, h);
      }),
      color: "#5f6a66",
    });
  const frame = [];
  for (let i = 0; i < 4; i++) {
    const g = new THREE.Group(),
      a = new THREE.Mesh(new THREE.BoxGeometry(2 * EDGE, DROP + 0.04, EDGE - 4, 12, 1, 1), black),
      b = new THREE.Mesh(new THREE.PlaneGeometry(8.08, 0.035, 12, 1), silver),
      c = new THREE.Mesh(new THREE.PlaneGeometry(8.4, 0.07, 12, 1), strip);
    a.position.set(0, 0.04 - (DROP + 0.04) / 2, 4 + (EDGE - 4) / 2);
    a.receiveShadow = true;
    frame.push(g);
    b.rotation.x = c.rotation.x = -Math.PI / 2;
    b.position.set(0, 0.044, 4.03);
    c.position.set(0, 0.044, 4.2);
    g.add(a, b, c);
    g.rotation.y = (i * Math.PI) / 2;
    world.add(g);
  }
  const { table, sync } = makeRoom({ EDGE, DROP, milk: MILK });
  world.add(table);
  const glow = (t, s, o) => {
    const m = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: t, transparent: true, opacity: o, depthWrite: false }),
    );
    m.scale.setScalar(s);
    return m;
  };
  const back = glow(haze, 9, 0);
  back.renderOrder = -5;
  scene.add(back);
  const stoneSide = (deep = 1) => {
    const c = document.createElement("canvas");
    c.width = 256;
    c.height = 1536;
    const g = c.getContext("2d", { willReadFrequently: true }),
      r = rng(5),
      f = g.createLinearGradient(0, 0, 0, 384);
    g.scale(4, 4);
    g.fillStyle = "#4b6058";
    g.fillRect(0, 0, 64, 384);
    for (let i = 0; i < 9; i++) {
      let x = r() * 64,
        y = r() * 330;
      g.strokeStyle = `rgba(214,230,222,${0.1 + r() * 0.22})`;
      g.lineWidth = 0.6 + r();
      g.beginPath();
      g.moveTo(x, y);
      for (let k = 0; k < 7; k++) {
        x += (r() - 0.5) * 26;
        y += 6 + r() * 14;
        g.lineTo(x, y);
      }
      g.stroke();
    }
    f.addColorStop(0, "rgba(0,0,0,0)");
    f.addColorStop(0.25, `rgba(0,0,0,${0.28 * deep})`);
    f.addColorStop(0.62, `rgba(0,0,0,${0.82 * deep})`);
    f.addColorStop(1, `rgba(0,0,0,${deep})`);
    g.fillStyle = f;
    g.fillRect(0, 0, 64, 384);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    return t;
  };
  // every square is also the top of a pillar. They take the board's place only while a king is being mated
  const LONG = 6,
    tops = new THREE.MeshLambertMaterial({ map: top }),
    sides = new THREE.MeshStandardMaterial({ map: stoneSide(), roughness: 0.5, metalness: 0 }),
    pane = crystalMaterial({ body: "#6f8f84", clear: 0.05, seed: 0.35, facet: 0 }),
    columns = new THREE.Group(),
    cells = [];
  pane.depthWrite = false;
  pane.side = THREE.FrontSide;
  columns.visible = false;
  world.add(columns);
  for (let i = 0; i < 8; i++)
    for (let j = 0; j < 8; j++) {
      const b = new THREE.BoxGeometry(0.996, LONG, 0.996, 1, 10, 1);
      b.translate(0, -LONG / 2, 0);
      const p = b.attributes.position,
        n = b.attributes.normal,
        uv = b.attributes.uv;
      for (let k = 0; k < p.count; k++)
        if (n.getY(k) > 0.5) uv.setXY(k, (i + 0.5 + p.getX(k)) / 8, 1 - (j + 0.5 + p.getZ(k)) / 8);
      const m = new THREE.Mesh(b, [sides, sides, tops, sides, sides, sides]);
      m.castShadow = m.receiveShadow = true;
      columns.add(m);
      cells.push({ m, wx: i - 3.5, wz: j - 3.5, h: V(), sp: ((i * 7 + j * 13) % 11) / 11 - 0.5 });
    }
  // the stone lid that closes the cage: a rim that rests on the pillars and a block that fills the king's square
  // the pillar the white king is left on, in pieces
  const ruin = new THREE.Group();
  ruin.visible = false;
  world.add(ruin);
  let ruinOf = null;
  const wreck = new THREE.MeshStandardMaterial({ color: "#7f8f89", roughness: 0.9 });
  const breakPillar = (cell) => {
    if (!ruin.children.length) {
      const b = new THREE.BoxGeometry(0.996, LONG, 0.996, 2, 12, 2);
      b.translate(0, LONG / 2, 0);
      const r = rng(23);
      shatter(b, 46, 5).forEach((c, i) => {
        const n = c.geometry.attributes.normal,
          g0 = c.geometry.groups[0],
          pos = c.geometry.attributes.position,
          uv = c.geometry.attributes.uv,
          a = [],
          z = [];
        for (let k = 0; k < g0.count; k += 3) (n.getY(k) > 0.9 ? a : z).push(k, k + 1, k + 2);
        for (let k = g0.count; k < pos.count; k++) z.push(k);
        c.geometry.setIndex([...a, ...z]);
        c.geometry.clearGroups();
        c.geometry.addGroup(0, a.length, 0);
        c.geometry.addGroup(a.length, g0.count - a.length, 1);
        c.geometry.addGroup(g0.count, pos.count - g0.count, 2);
        c.center.y -= LONG;
        const m = new THREE.Mesh(c.geometry, [tops, sides, wreck]);
        m.castShadow = m.receiveShadow = true;
        m.userData = { c: c.center, r: [r(), r(), r(), r()], top: a, uv };
        ruin.add(m);
      });
    }
    ruin.position.set(cell.wx, 0, cell.wz);
    ruinOf = cell;
    for (const m of ruin.children) {
      const { c, top, uv } = m.userData,
        p = m.geometry.attributes.position;
      top.forEach((k) =>
        uv.setXY(k, (cell.wx + 4 + c.x + p.getX(k)) / 8, 1 - (cell.wz + 4 + c.z + p.getZ(k)) / 8),
      );
      uv.needsUpdate = true;
    }
  };
  const slab = new THREE.MeshStandardMaterial({
      map: stoneSide(0.35),
      color: "#c3cdc8",
      roughness: 0.55,
      metalness: 0,
    }),
    lid = new THREE.Group(),
    plug = new THREE.Mesh(new THREE.BoxGeometry(0.97, 2.26, 0.97), slab),
    brim = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.2, 1.2), slab),
    line = new THREE.Mesh(new THREE.BoxGeometry(1.206, 0.035, 1.206), silver);
  plug.position.y = -1.13;
  brim.position.y = 0.1;
  line.position.y = 0.1;
  for (const m of [plug, brim]) m.castShadow = m.receiveShadow = true;
  lid.add(plug, brim, line);
  lid.visible = false;
  world.add(lid);
  const dust = (() => {
    const r = rng(9);
    return Array.from({ length: 46 }, (_, i) => {
      const m = new THREE.Sprite(
          new THREE.SpriteMaterial({ map: puff, transparent: true, opacity: 0, depthWrite: false }),
        ),
        jet = i < 20;
      m.material.color.set(i % 3 ? "#c4ccc8" : "#9aa6a1");
      m.material.rotation = r() * 6;
      m.renderOrder = 7;
      m.visible = false;
      world.add(m);
      return {
        m,
        a: (i / (jet ? 20 : 26)) * 6.283 + r() * 0.5,
        r0: jet ? 0.62 : 0.35,
        r1: jet ? 1.0 + r() * 0.7 : 1.3 + r() * 2.3,
        y: jet ? (i % 2 ? 2.5 : 0.15 + r() * 1.6) : 0.15 + r() * 0.9,
        up: jet ? 0.3 : 0.25 + r() * 0.7,
        s: jet ? 0.5 + r() * 0.5 : 1.1 + r() * 1.2,
        at: jet ? TRAP.lag + r() * 0.06 : TRAP.hold + r() * 0.12,
        life: jet ? 1.1 + r() * 0.6 : 1.8 + r() * 1.1,
      };
    });
  })();
  const mist = [0, 1, 2].map((i) => {
    const m = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: haze, transparent: true, opacity: 0, depthWrite: false }),
    );
    m.renderOrder = -4;
    m.visible = false;
    world.add(m);
    return m;
  });
  const shadeAt = () => {
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(1, 1),
      new THREE.MeshBasicMaterial({
        map: blob,
        transparent: true,
        depthWrite: false,
        opacity: 0.62,
      }),
    );
    m.rotation.x = -Math.PI / 2;
    m.renderOrder = 1;
    m.position.y = 0.006;
    return m;
  };

  // ---------- models: a light copy of each piece for the board, a finer one for the two pieces in a capture
  const TL = new THREE.TextureLoader(),
    dress = (t) => {
      t.flipY = false;
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = 4;
      return t;
    };
  const get = async (type, file) => {
    const S = SET[type],
      [{ geo, mat }, dark] = await Promise.all([
        loadGLB(asset(`${file}.glb`)),
        TL.loadAsync(asset(`${type}_dark.jpg`)), // both copies wear the same stone
      ]);
    geo.rotateY((S.turn * Math.PI) / 180);
    geo.computeBoundingBox();
    const b = geo.boundingBox,
      s = S.height / (b.max.y - b.min.y);
    geo.translate(0, -b.min.y, 0);
    geo.scale(s * (S.slim ?? 1), s, s * (S.slim ?? 1));
    let x0 = 9,
      x1 = -9,
      z0 = 9,
      z1 = -9;
    const P = geo.attributes.position;
    for (let i = 0; i < P.count; i++)
      if (P.getY(i) < S.height * 0.12) {
        x0 = Math.min(x0, P.getX(i));
        x1 = Math.max(x1, P.getX(i));
        z0 = Math.min(z0, P.getZ(i));
        z1 = Math.max(z1, P.getZ(i));
      }
    geo.translate(-(x0 + x1) / 2, 0, -(z0 + z1) / 2);
    // beside how open the sky is over a corner goes how high up it is on the piece: crystal is smoky below and clear above
    const sky = geo.attributes.open,
      both = new Float32Array(P.count * 2);
    for (let i = 0; i < P.count; i++) both.set([sky.getX(i), P.getY(i) / S.height], i * 2);
    geo.setAttribute("open", new THREE.BufferAttribute(both, 2));
    geo.computeBoundingBox();
    geo.computeBoundingSphere();
    const other = mat.clone();
    other.map = dress(dark);
    if (!mat.roughnessMap) {
      mat.roughness = 0.42;
      mat.color.set("#dcdad6");
      other.roughness = 0.34;
    }
    return { type, geo, marble: mat, dark: other, H: S.height, foot: (x1 - x0) / 2 };
  };
  const far = {},
    near = {},
    units = [],
    farCrystal = crystalMaterial({ body: GLASS, seed: 0.2 });
  await Promise.all(
    Object.keys(SET).map(async (t) => {
      far[t] = await get(t, t + "_far");
    }),
  );
  // a piece on the board. Pieces that left the game are kept for the next time one is needed
  const make = (type, side) => {
    const spare = units.find((u) => !u.on && u.type === type && u.side === side);
    if (spare) return spare;
    const P = far[type],
      m = new THREE.Mesh(P.geo, side === "dark" ? P.dark : farCrystal),
      s = shadeAt();
    m.castShadow = m.receiveShadow = true;
    m.rotation.y = yawOf({ type, side });
    s.scale.setScalar(P.foot * 2.75);
    const twin = m.clone();
    twin.castShadow = twin.receiveShadow = false;
    world.add(m, s);
    mirror.add(twin);
    // its flat picture, for the view from above
    const i = ["king", "queen", "rook", "bishop", "knight", "pawn"].indexOf(type),
      g = new THREE.PlaneGeometry(0.74 * SIZE, 0.74 * SIZE),
      q = g.attributes.uv,
      v0 = side === "white" ? 0.5 : 0;
    for (let k = 0; k < 4; k++) q.setXY(k, (i + q.getX(k)) / 6, v0 + q.getY(k) / 2);
    const mark = new THREE.Mesh(g, flatMat);
    mark.rotation.order = "YXZ";
    mark.renderOrder = 40;
    mark.visible = false;
    scene.add(mark);
    const u = { type, side, m, s, twin, mark, at: V(), on: false };
    m.visible = s.visible = twin.visible = false;
    units.push(u);
    return u;
  };
  const place = (u, p, on = true) => {
    fresh = true;
    u.on = on;
    u.at.copy(p);
    u.m.visible = u.s.visible = u.twin.visible = on;
    u.m.position.copy(p);
    u.twin.position.copy(p);
    u.twin.rotation.copy(u.m.rotation);
    u.s.position.set(p.x, 0.006, p.z);
    u.s.material.opacity = 0.62 * (1 - clamp(p.y));
  };
  // seen from straight above, crowns look alike, so each piece wears its flat picture. It fades in only when the view is nearly overhead
  const flat = await TL.loadAsync(asset("marks.webp"));
  flat.colorSpace = THREE.SRGBColorSpace;
  flat.anisotropy = 4;
  const flatMat = new THREE.MeshBasicMaterial({
    map: flat,
    transparent: true,
    opacity: 0,
    depthTest: false,
    depthWrite: false,
    toneMapped: false,
  });
  const marks = () => {
    const a = ss(1.44, 1.54, clamp(level() + tilt, LOW, HIGH)) * (1 - ss(0, 0.25, zoom));
    flatMat.opacity = a;
    units.forEach((u) => {
      const on = (u.mark.visible =
        a > 0.01 && u.m.visible && Math.abs(u.m.rotation.x) + Math.abs(u.m.rotation.z) < 0.2);
      if (on) {
        u.mark.position.set(u.m.position.x, u.m.position.y + far[u.type].H * 0.45, u.m.position.z);
        u.mark.rotation.set(-Math.PI / 2, yaw, 0);
      }
    });
  };
  const paint = () => {
    fresh = true;
    units.forEach((u) => {
      u.m.material = u.twin.material =
        u.side === "dark"
          ? far[u.type].dark
          : opt.white === "crystal"
            ? farCrystal
            : far[u.type].marble;
    });
  };
  const BREAKS = new Set(["shatter", "crumble", "explode"]),
    // what is heard as a captured piece goes. One that is knocked over makes only the sound of the hit
    ENDS = {
      shatter: "glass",
      crumble: "stone",
      burst: "light",
      explode: "blast",
      sink: "scrape",
    },
    STONE = new Set(["crumble", "explode"]),
    // who attacks, who is captured, which side is captured, how it leaves
    opt = { act: "knight", victim: "pawn", taken: "dark", white: "crystal", end: "shatter" },
    BIG = { quick: 0.8, cinematic: 0.95, epic: 1.3, mate: 1.25 };

  // ---------- the arena: sits on the square of the capture. x is the way the attack goes, z is towards the camera
  const arena = new THREE.Group(),
    glass = new THREE.Group();
  world.add(arena);
  mirror.add(glass); // glass is its mirror twin
  const live = { value: new THREE.Vector2() },
    fray = { value: 0 },
    cutV = { value: new THREE.Vector2(-9, 9) },
    cutX = { value: new THREE.Vector2(-9, 9) };
  // Lets the graphics chip get finishes ready beside the page. Some never say that they're done,
  // so the wait has an end: what isn't ready then gets ready when it is first drawn.
  const prepared = (what) =>
    Promise.race([
      Promise.resolve(gl.compileAsync?.(what, cam, what === scene ? null : scene)).catch(() => {}),
      new Promise((done) => setTimeout(done, 1500)),
    ]);
  const alive = (m, f) => {
    const bend = bendOf(f);
    m.customProgramCacheKey = () => "flex";
    m.onBeforeCompile = (q) => {
      q.uniforms.live = live;
      q.uniforms.bend = bend;
      q.vertexShader = q.vertexShader
        .replace("#include <common>", "#include <common>\n" + FLEXGL)
        .replace(
          "#include <beginnormal_vertex>",
          "#include <beginnormal_vertex>\n#ifndef DEPTH_PACKING\nobjectNormal = liveR(objectNormal, liveW(position));\n#endif",
        )
        .replace(
          "#include <begin_vertex>",
          "#include <begin_vertex>\ntransformed = liveP(position);",
        );
    };
    return m;
  };
  const knight = new THREE.Group(),
    kIn = new THREE.Mesh(far.knight.geo, far.knight.marble),
    pawn = new THREE.Mesh(far.pawn.geo, far.pawn.marble),
    pawnX = new THREE.Mesh(far.pawn.geo, crystalMaterial({ body: SMOKE, cut: cutX, seed: 0.2 })),
    fxg = new THREE.Group(),
    bits = new THREE.Group(),
    sK = shadeAt(),
    sP = shadeAt(); // knight: whoever attacks. pawn: whoever is captured
  kIn.castShadow = kIn.receiveShadow = pawn.castShadow = pawn.receiveShadow = true;
  kIn.userData = { flex: SET.knight.flex, live };
  knight.add(kIn);
  knight.rotation.order = "YXZ";
  arena.add(knight, pawn, pawnX, fxg, sK, sP);
  fxg.add(bits, burst);
  burst.position.set(0.1, 0.6, -0.5);
  const shardMats = [0, 0.18, 0.4, 0.62, 0.8].map((seed) =>
      crystalMaterial({ body: GLASS, clear: 0.5, seed, facet: 0 }),
    ),
    grit = new THREE.InstancedMesh(new THREE.TetrahedronGeometry(0.026), shardMats[2], 80);
  grit.frustumCulled = false;
  fxg.add(grit);
  const flatPic = (t, n, tints) =>
    Array.from({ length: n }, (_, i) => {
      const m = new THREE.Mesh(
        new THREE.PlaneGeometry(1, 1),
        new THREE.MeshBasicMaterial({
          map: t,
          transparent: true,
          depthWrite: false,
          opacity: 0,
          blending: THREE.AdditiveBlending,
          color: tints ? tints[i % tints.length] : "#ffffff",
        }),
      );
      m.rotation.x = -Math.PI / 2;
      m.renderOrder = 2;
      m.visible = false;
      fxg.add(m);
      return m;
    });
  const streaks = flatPic(
    pic(256, 128, (x, w, h) => {
      const m = x.createImageData(w, h),
        C = MILK.map((c) => new THREE.Color(c).convertLinearToSRGB());
      for (let i = 0; i < w * h; i++) {
        const X = (i % w) / w,
          Y = ((i / w) | 0) / h - 0.5,
          p = X * (C.length - 1),
          a = Math.min(C.length - 2, p | 0),
          t = ss(0, 1, p - a),
          A = C[a],
          B = C[a + 1];
        m.data.set(
          [
            mix(A.r, B.r, t) * 255,
            mix(A.g, B.g, t) * 255,
            mix(A.b, B.b, t) * 255,
            255 * Math.exp(-Y * Y * 16) * Math.pow(Math.sin(Math.PI * X), 1.6),
          ],
          i * 4,
        );
      }
      x.putImageData(m, 0, 0);
    }),
    12,
  );
  const ripples = flatPic(
      pic(256, 256, (x, w) => {
        const g = x.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
        for (const [a, o] of [
          [0, 0],
          [0.62, 0],
          [0.8, 0.55],
          [0.86, 0.9],
          [0.92, 0.4],
          [1, 0],
        ])
          g.addColorStop(a, `rgba(255,255,255,${o})`);
        x.fillStyle = g;
        x.fillRect(0, 0, w, w);
      }),
      4,
      MILK,
    ),
    wash = flatPic(haze, 1)[0];
  const dot = pic(64, 64, (x, w) => {
    const g = x.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
    g.addColorStop(0, "rgba(255,255,255,1)");
    g.addColorStop(0.25, "rgba(255,255,255,.55)");
    g.addColorStop(1, "rgba(255,255,255,0)");
    x.fillStyle = g;
    x.fillRect(0, 0, w, w);
  });
  const SP = 340,
    motes = new THREE.Points(
      new THREE.BufferGeometry(),
      new THREE.PointsMaterial({
        map: dot,
        size: 0.13,
        vertexColors: true,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    );
  motes.geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(SP * 3), 3));
  motes.geometry.setAttribute("color", new THREE.BufferAttribute(new Float32Array(SP * 3), 3));
  motes.frustumCulled = false;
  motes.renderOrder = 6;
  fxg.add(motes);
  const ring = {
    t: 9,
    s: 0,
    puffs: Array.from({ length: 12 }, (_, i) => {
      const s = glow(puff, 0.4, 0);
      s.renderOrder = 4;
      s.material.rotation = i * 1.7;
      s.material.color.set("#b9c0bd");
      fxg.add(s);
      return s;
    }),
  };
  const flash = glow(haze, 1, 0);
  flash.position.set(0, 0.7, -0.35);
  flash.renderOrder = 5;
  flash.material.blending = THREE.AdditiveBlending;
  fxg.add(flash);
  const pairs = [knight, pawn, pawnX, bits, motes].map((o) => {
    const c = o.clone();
    glass.add(c);
    return [o, c];
  });
  glass.traverse((o) => {
    o.castShadow = o.receiveShadow = false;
  });
  const follow = (a, b) => {
    b.visible = a.visible;
    b.position.copy(a.position);
    b.quaternion.copy(a.quaternion);
    b.scale.copy(a.scale);
    if (a.geometry) b.geometry = a.geometry;
    if (a.material) b.material = a.material;
    if (a.visible) for (let i = 0; i < a.children.length; i++) follow(a.children[i], b.children[i]);
  };

  // solid stone for things that crumble: polished outside, raw broken marble inside
  const rawMap = pic(256, 256, (x, w) => {
    x.fillStyle = "#ffffff";
    x.fillRect(0, 0, w, w);
    for (let i = 0; i < 500; i++) {
      const l = R() < 0.5 ? 0 : 255;
      x.fillStyle = `rgba(${l},${l},${l},.10)`;
      x.fillRect(R() * w, R() * w, 2 + R() * 16, 2 + R() * 10);
    }
  });
  rawMap.wrapS = rawMap.wrapT = THREE.RepeatWrapping;
  const raw = {
      dark: new THREE.MeshStandardMaterial({ color: "#39433f", map: rawMap, roughness: 0.85 }),
      marble: new THREE.MeshStandardMaterial({ color: "#d9d4ca", map: rawMap, roughness: 0.85 }),
    },
    gravel = {
      dark: new THREE.MeshStandardMaterial({ color: "#2a3330", roughness: 0.8 }),
      marble: new THREE.MeshStandardMaterial({ color: "#d5d0c6", roughness: 0.8 }),
    };
  const smaller = (parts) => parts.map((c) => ({ ...c, radius: c.radius * 0.8 }));
  const crumbs = (P) => (P.rubble ??= smaller(shatter(P.geo, 40, 4)));
  // ---------- one finer model per kind of piece, able to attack or be captured
  const BIN = 64,
    ANG = 48,
    loading = {};
  const fine = (type) =>
    (loading[type] ??= (async () => {
      const P = await get(type, type),
        f = SET[type].flex,
        A = P.geo.attributes.position,
        H = P.H,
        rim = new Float32Array((BIN + 1) * ANG);
      for (let i = 0; i < A.count; i++) {
        const y = (A.getY(i) / H) * BIN,
          x = A.getX(i),
          z = A.getZ(i),
          r = Math.hypot(x, z),
          g = ((Math.atan2(z, x) / 6.28319 + 1) % 1) * ANG;
        for (const b of [Math.floor(y), Math.ceil(y)])
          for (const q of [Math.floor(g) % ANG, Math.ceil(g) % ANG])
            if (b >= 0 && b <= BIN) {
              const k = b * ANG + q;
              rim[k] = Math.max(rim[k], r);
            }
      }
      for (let b = 0; b <= BIN; b++)
        for (let q = 0; q < ANG; q++)
          if (!rim[b * ANG + q]) {
            let m = 0;
            for (const d of [-2, -1, 1, 2]) m = Math.max(m, rim[b * ANG + ((q + d + ANG) % ANG)]);
            for (const e of [-1, 1])
              if (b + e >= 0 && b + e <= BIN) m = Math.max(m, rim[(b + e) * ANG + q]);
            rim[b * ANG + q] = m;
          } // its outline, seen from all round: how far it reaches at each height and angle
      const pts = [],
        n = Math.max(1, Math.floor(A.count / 2600));
      for (let i = 0; i < A.count; i += n) pts.push([A.getX(i), A.getY(i), A.getZ(i)]);
      const at = (y, g) => {
          const b = Math.round(clamp(y / H) * BIN);
          return rim[b * ANG + (Math.round(((g / 6.28319 + 2) % 1) * ANG) % ANG)];
        },
        white = P.marble,
        dark = P.dark;
      const squash = new THREE.Matrix4().makeScale(1, 0.5, 1),
        chunks = (await shatterGently(P.geo.clone().applyMatrix4(squash), 34, 9)).map((c) => {
          c.geometry.applyMatrix4(squash.clone().invert());
          c.geometry.computeBoundingSphere();
          c.center.y *= 2;
          return { ...c, radius: c.geometry.boundingSphere.radius * 0.8 };
        });
      const rubble = smaller(await shatterGently(P.geo, 40, 4));
      const sp = [],
        r = rng(5),
        C = MILK.map((c) => new THREE.Color(c));
      for (let i = 0; i < SP; i++) {
        const v = (r() * A.count) | 0,
          x = A.getX(v),
          y = A.getY(v),
          z = A.getZ(v),
          w = Math.atan2(z, x) + (r() - 0.5) * 0.5,
          up = (y / H - 0.35) * 1.3 + (r() - 0.3) * 0.9,
          s = 1.3 + r() * 4.2,
          h = ((w / 6.2832 + 0.5) * 5 + r() * 0.8) % 5,
          a = h | 0;
        sp.push({
          x,
          y,
          z,
          vx: Math.cos(w) * s,
          vy: up * s * 0.62 + 0.5,
          vz: Math.sin(w) * s,
          c: ((c) => c.multiply(c).multiplyScalar(1.25))(C[a].clone().lerp(C[(a + 1) % 5], h - a)),
          life: 0.9 + r() * 1.3,
          k: r(),
        });
      }
      const made = {
        ...P,
        rubble,
        skin: { dark, marble: white },
        flex: f,
        rim,
        at,
        pts,
        chunks,
        sparks: sp,
        bits: chunks.map((c, i) => new THREE.Mesh(c.geometry, shardMats[i % 5])),
        round: type !== "knight",
        depth: alive(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }), f),
        attack: {
          marble: alive(white.clone(), f),
          dark: alive(dark.clone(), f),
          crystal: crystalMaterial({ body: GLASS, flex: f, live }),
        },
        lose: {
          marble: cutStone(white.clone(), cutV, fray),
          dark: cutStone(dark.clone(), cutV, fray),
          crystal: crystalMaterial({ body: GLASS, cut: cutV, fray, seed: 0.2 }),
        },
      };
      // the graphics chip gets to know every finish now, not in the middle of the first capture
      const trial = new THREE.Group();
      for (const m of [
        made.attack.dark,
        made.attack.crystal,
        made.lose.dark,
        made.lose.crystal,
        pawnX.material,
        shardMats[0],
        raw.dark,
        ...(type === "king" ? [pane, slab, sides, tops] : []),
      ])
        trial.add(new THREE.Mesh(P.geo, m));
      if (!dead && !gone) await prepared(trial);
      return (near[type] = made);
    })().catch((e) => {
      delete loading[type];
      throw e;
    }));

  // ---------- one moment in time
  const seat = V();
  let plan = null,
    kind = null,
    T = 0,
    g = 0,
    tm = null,
    A = null,
    P = null,
    H = 1,
    body = null,
    shake = 0,
    raf = 0,
    last = 0,
    slow = 16,
    drawn = 0,
    spent = 0,
    worst = 0,
    touch = 0.6,
    lift = 0,
    thuds = [],
    W = 0,
    Hh = 0,
    yaw = 0,
    tilt = 0,
    // how much of the board is in view: 1 all of it, less when someone looks closer. mid: how far the look has moved over the board
    wide = 1,
    midX = 0,
    midZ = 0,
    uA = null,
    uP = null,
    fallDir = V(1, 0, 0),
    sh = null,
    aside = [], // pieces the attacker has to squeeze past step aside for a moment
    curve = 0, // how much of its sideways curve the attacker has room for
    turnA = 0, // from the way the attacker faces on its square to the way it attacks
    start = V(),
    len = 1,
    turn0 = 0,
    vTurn = 0;
  const gp = Array.from({ length: 80 }, () => ({})),
    Mx = new THREE.Matrix4(),
    Q = new THREE.Quaternion(),
    E = new THREE.Euler(),
    M4 = new THREE.Matrix4(),
    vv = V(),
    KP = [];
  // solid pieces: how far along (dx,dy,dz) the attacker must move so that no point of it is inside the captured piece
  const apart = (dx, dy, dz, most) => {
    knight.updateMatrixWorld(true);
    pawn.updateMatrixWorld(true);
    arena.updateMatrixWorld(true);
    M4.copy(pawn.matrixWorld).invert();
    const dv = V(dx, dy, dz)
      .applyMatrix4(arena.matrixWorld)
      .sub(V().applyMatrix4(arena.matrixWorld))
      .applyMatrix4(Mx.copy(M4).setPosition(0, 0, 0));
    M4.multiply(kIn.matrixWorld);
    const pts = A.pts,
      N0 = [0, 1, 0];
    for (let i = 0; i < pts.length; i++) {
      const q = flex(A.flex, pts[i], N0, live.value.x, live.value.y)[0],
        o = (KP[i] ??= [0, 0, 0]);
      vv.set(q[0], q[1], q[2]).applyMatrix4(M4);
      o[0] = vv.x;
      o[1] = vv.y;
      o[2] = vv.z;
    }
    const rim = P.rim,
      hit = (t) => {
        for (let i = 0; i < pts.length; i++) {
          const p = KP[i],
            y = p[1] + dv.y * t;
          if (y < 0 || y > H) continue;
          const x = p[0] + dv.x * t,
            z = p[2] + dv.z * t,
            r2 = x * x + z * z;
          if (r2 > 0.5) continue;
          const w =
            rim[
              Math.round((y / H) * BIN) * ANG +
                (Math.round(((Math.atan2(z, x) / 6.28319 + 1) % 1) * ANG) % ANG)
            ] + 0.003;
          if (r2 < w * w) return true;
        }
        return false;
      };
    if (!hit(0)) return 0;
    let a = 0,
      b = 0.03;
    while (b < most && hit(b)) {
      a = b;
      b += 0.03;
    }
    for (let i = 0; i < 6; i++) {
      const c = (a + b) / 2;
      if (hit(c)) a = c;
      else b = c;
    }
    return b;
  };
  const stand = (k) => {
    // puts the attacker where the pose says
    const go = k.go < 0 ? k.go * REACH.back : k.go,
      sx = -start.z / len,
      sz = start.x / len;
    knight.position.set(start.x * (1 - go) + sx * k.side, k.y, start.z * (1 - go) + sz * k.side);
    knight.rotation.set(0, turn0 + (k.twist || 0) + (k.spin || 0), 0);
    live.value.set(k.bow || 0, k.turn || 0);
    const foot = A.foot,
      e = foot * (k.pitch > 0 ? 1 : -1),
      c = Math.cos(k.pitch),
      s = Math.sin(k.pitch),
      yw = k.spin || 0;
    Q.setFromEuler(E.set(k.roll || 0, 0, -k.pitch));
    kIn.quaternion.copy(Q);
    if (yw) {
      Q.setFromAxisAngle(UP, -yw);
      kIn.quaternion.premultiply(Q);
      Q.setFromAxisAngle(UP, yw);
      kIn.quaternion.multiply(Q);
    } // leans the way it is going, however far it has spun
    const on = k.y < 0.02 ? 1 : 0,
      q = Math.max(on, 1 - k.y / 0.4);
    kIn.position.set(0, 0, 0);
    if (q > 0) {
      kIn.position.set((e - e * c) * q, Math.abs(s * e) * q, 0);
      if (yw) kIn.position.applyAxisAngle(UP, -yw);
    }
  };
  const lay = (s) => {
    const t = fall(s, sh, kind),
      side = V().crossVectors(UP, fallDir),
      pv = fallDir.clone().multiplyScalar(sh.foot),
      apex = fallDir.clone().multiplyScalar(sh.foot + t.reach),
      R0 = new THREE.Quaternion().setFromAxisAngle(UP, vTurn),
      R1 = new THREE.Quaternion().setFromAxisAngle(side, t.tip),
      R2 = new THREE.Quaternion().setFromAxisAngle(UP, (-t.roll + t.yaw) * sh.way),
      spin = new THREE.Quaternion().setFromAxisAngle(UP, t.spin * sh.way);
    const p = pv
      .clone()
      .negate()
      .applyQuaternion(R1)
      .add(pv)
      .sub(apex)
      .applyQuaternion(R2)
      .add(apex);
    if (!sh.round) p.copy(pv).negate().applyQuaternion(R1).add(pv).applyQuaternion(R2);
    p.addScaledVector(fallDir, t.slide);
    return { p, q: R2.multiply(R1).multiply(spin).multiply(R0) };
  };
  const LAID = { p: V(), q: new THREE.Quaternion() }; // where the piece is when it breaks: upright, or lying down after checkmate
  // the board as a trap: moves every pillar, and whatever stands on it
  let scene3 = null,
    uX = null,
    body2 = null,
    seenT = -9,
    ride = 0;
  const debris = new THREE.Group();
  arena.add(debris);
  const spot = (m) => V(m.f - 3.5, 0, 3.5 - m.r),
    stoneOf = (side) => (side === "dark" ? "dark" : opt.white);
  // puts these men on the board, at once. men: [{ type, side, f, r }], squares counted from 0
  const settle = (men) => {
    calm();
    const here = new Set(units.filter((u) => u.on)),
      need = [];
    for (const m of men) {
      const p = spot(m),
        u = [...here].find(
          (u) => u.type === m.type && u.side === m.side && u.at.distanceTo(p) < 0.1,
        );
      if (u) {
        here.delete(u);
        place(u, p);
      } else need.push([m, p]);
    }
    here.forEach((u) => place(u, u.at.clone(), false));
    for (const [m, p] of need) {
      const u = make(m.type, m.side);
      u.m.rotation.set(0, yawOf(u), 0);
      place(u, p);
    }
    paint();
  };
  // who stands so close to the way from a to b that a piece this wide has to push past
  const squeeze = (a, b, foot, skip) => {
    const d = V().subVectors(b, a),
      dist = d.length();
    d.normalize();
    return units
      .filter((u) => u.on && !skip.includes(u))
      .map((u) => {
        const w = V().subVectors(u.at, a),
          far2 = w.dot(d),
          o = w.addScaledVector(d, -far2),
          off = o.length(),
          need = far[u.type].foot + foot + 0.05 - off;
        if (!(far2 > 0.3 && far2 < dist && off > 0.05 && need > 0)) return null;
        const by = o.multiplyScalar(need / off);
        return {
          part(gone) {
            const q = ss(1.25, 0.55, Math.abs(gone - far2));
            for (const m of [u.m, u.twin, u.s]) {
              m.position.x = u.at.x + by.x * q;
              m.position.z = u.at.z + by.z * q;
            }
          },
        };
      })
      .filter(Boolean);
  };
  // while a king is being mated every piece has a finish of its own, so that it can be lit, dimmed or seen through
  const showy = (mat, pale) => {
      mat.transparent = true;
      mat.userData.pale = pale;
      mat.userData.tint = mat.color.clone();
      return mat;
    },
    own = (u) => {
      const it = stoneOf(u.side);
      return ((u.coat ??= {})[it] ??=
        it === "crystal"
          ? (() => {
              const m = crystalMaterial({ body: GLASS, seed: 0.2 });
              m.transparent = true;
              return m;
            })()
          : showy(far[u.type][it === "dark" ? "dark" : "marble"].clone(), it !== "dark"));
    };
  const light = (m, dim, glow, see) => {
    const c = m.userData.crystal;
    m.depthWrite = see > 0.99;
    if (c) {
      c.tone.value = 1 - 0.66 * dim;
      c.glow.value = glow * 0.34;
      c.fade.value = see;
      return;
    }
    m.color.copy(m.userData.tint).multiplyScalar(1 - 0.66 * dim);
    {
      const e = m.userData.tint.r > 0.5 && m.userData.pale ? 0.3 : 0.075;
      m.emissive.setRGB(0.75 * e * glow, e * glow, 0.97 * e * glow);
    }
    m.opacity = see;
  };
  // is something between the camera and the king? (x, y, z): its foot, r: how wide, h: how tall
  const SEE = [
      [0, 0.3],
      [0, 0.95],
      [0, 1.55],
      [-0.22, 1.25],
      [0.22, 1.25],
    ],
    inWay = (x, y, z, r, h, c, k) => {
      const X = k.x - c.x,
        Z = k.z - c.z,
        L = Math.hypot(X, Z) || 1;
      for (const [s, up] of SEE) {
        const px = X + (Z / L) * s,
          pz = Z - (X / L) * s,
          n = px * px + pz * pz,
          t = ((x - c.x) * px + (z - c.z) * pz) / n;
        if (t < 0.02 || t > 1 - 0.3 / L) continue;
        const Y = c.y + (up + k.y - c.y) * t,
          d = Math.hypot(c.x + px * t - x, c.z + pz * t - z);
        if (d < (Y - y < h * 0.3 ? r : r * 0.72) && Y > y - 0.05 && Y < y + h) return true;
      }
      return false;
    };
  const walled = (cell, c, k) => {
    for (const [s, up] of SEE)
      for (let i = 1; i < 60; i++) {
        const t = i / 60,
          L = Math.hypot(k.x - c.x, k.z - c.z) || 1,
          x = c.x + (k.x + ((k.z - c.z) / L) * s - c.x) * t,
          z = c.z + (k.z - ((k.x - c.x) / L) * s - c.z) * t,
          y = c.y + (up - c.y) * t;
        if (Math.abs(x - cell.wx) < 0.5 && Math.abs(z - cell.wz) < 0.5 && y < plan.high)
          return true;
      }
    return false;
  };
  // the nearest camera that holds all these points, looking from this side (az) and height (el)
  const fit = (pts, az, el, f, fill = 0.86) => {
    const d = V(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)),
      r = V(Math.cos(az), 0, -Math.sin(az)),
      u = V().crossVectors(d, r),
      ty = Math.tan((f * Math.PI) / 360) * fill,
      tx = (ty * W) / Hh;
    let a = -99,
      b = -99,
      c = -99,
      e = -99,
      m = 0;
    for (const p of pts) {
      const x = p.dot(r),
        y = p.dot(u),
        z = p.dot(d);
      a = Math.max(a, x + tx * z);
      b = Math.max(b, -x + tx * z);
      c = Math.max(c, y + ty * z);
      e = Math.max(e, -y + ty * z);
      m += z / pts.length;
    }
    const D = Math.max((a + b) / 2 / tx, (c + e) / 2 / ty),
      p = V()
        .addScaledVector(r, (a - b) / 2)
        .addScaledVector(u, (c - e) / 2)
        .addScaledVector(d, D);
    return { p, l: p.clone().addScaledVector(d, m - D), f };
  };
  const tall = (p, h) => [p.clone(), p.clone().setY(p.y + h)],
    side = (K, az, w, ...ys) =>
      ys.flatMap((y) => [-w, w].map((q) => V(K.x + Math.cos(az) * q, y, K.z - Math.sin(az) * q)));
  // tries every side and keeps the one where the move, the king and the pieces that matter hide each other least
  const bestSide = (K, A0, A1, hA) => {
    let best = null,
      low = 1e9;
    for (let az = yaw - 2.3; az <= yaw + 2.31; az += 0.1) {
      const c = fit([...tall(K, H + 0.1), ...tall(A0, hA), ...tall(A1, hA)], az, 0.2, 36),
        r = V(Math.cos(az), 0, -Math.sin(az)),
        off = (p) => Math.abs(V().subVectors(p, K).dot(r));
      let cost =
        c.p.distanceTo(K) * 0.3 +
        (1 - Math.cos(az - yaw)) * 1.3 +
        Math.max(0, 1.15 - off(A1)) * 2.6 +
        Math.max(0, 0.9 - off(A0)) * 1.1;
      for (const u of units)
        if (u.on && u !== uA && u !== uP && u !== uX) {
          const w = scene3?.cast.some((m) => m.u === u) ? 2.0 : 1.0,
            F = far[u.type];
          if (inWay(u.at.x, 0, u.at.z, F.foot, F.H, c.p, K)) cost += w * 1.2;
          if (inWay(u.at.x, 0, u.at.z, F.foot, F.H, c.p, A1)) cost += w * 0.9;
        }
      if (inWay(A1.x, 0, A1.z, A.foot, A.H, c.p, K)) cost += 2.4;
      for (const q of [A0, A1]) if (inWay(K.x, 0, K.z, P.foot, H, c.p, q)) cost += 1.8;
      cost -=
        0.35 *
        clamp(
          V()
            .subVectors(A1, K)
            .dot(V(Math.sin(az), 0, Math.cos(az))) / 2,
          -1,
          1,
        );
      if (cost < low) {
        low = cost;
        best = az;
      }
    }
    return best;
  };
  // the side to film a capture from: the attack runs across the picture and as little as possible is in the way
  const sideFor = (K, F) => {
    let best = yaw,
      low = 1e9;
    const go = V().subVectors(K, F).normalize();
    for (let az = yaw - 1.9; az <= yaw + 1.91; az += 0.1) {
      const c = fit([...tall(K, H + 0.1), ...tall(F, A.H + 0.1)], az, 0.2, 36),
        flatness = Math.abs(go.dot(V(Math.sin(az), 0, Math.cos(az))));
      let cost = (1 - Math.cos(az - yaw)) * 1.1 + flatness * flatness * 2.4;
      for (const u of units) {
        if (!u.on || u === uA || u === uP) continue;
        const G = far[u.type];
        if (inWay(u.at.x, 0, u.at.z, G.foot, G.H, c.p, K)) cost += 1.1;
        if (inWay(u.at.x, 0, u.at.z, G.foot, G.H, c.p, F)) cost += 0.7;
      }
      if (cost < low) {
        low = cost;
        best = az;
      }
    }
    return best;
  };
  // in a close-up, a piece between the camera and the two that matter turns to clear glass
  const clearView = () => {
    const jump = Math.abs(T - seenT) > 0.2,
      dt = clamp(T - seenT, 0, 0.1),
      K = arena.position.clone(),
      hero = knight.position.clone().applyMatrix4(arena.matrixWorld).setY(0);
    seenT = T;
    for (const u of units) {
      if (!u.on || u === uA || u === uP) continue;
      const G = far[u.type],
        q = u.m.position,
        hides =
          zoom > 0.3 &&
          (inWay(q.x, 0, q.z, G.foot, G.H, cam.position, K) ||
            inWay(q.x, 0, q.z, G.foot, G.H, cam.position, hero) ||
            Math.hypot(q.x - cam.position.x, q.z - cam.position.z) < G.foot + 0.25);
      const close2 = Math.hypot(q.x - cam.position.x, q.z - cam.position.z) < 1.7,
        to = hides ? (close2 ? 0.05 : 0.16) : 1;
      u.see = jump || u.see === undefined ? to : u.see + (to - u.see) * (1 - Math.exp(-dt * 8));
      u.m.material = u.twin.material = own(u);
      light(u.m.material, 0.35 * zoom, 0, u.see);
    }
  };
  // the board as a trap: moves every pillar, and whatever stands on it
  const stone6 = [sides, sides, tops, sides, sides, sides],
    pane6 = [pane, pane, tops, pane, pane, pane];
  const trap = (sc, since) => {
    const shut = !!plan.cage,
      swap = T > plan.start * 0.55 && !(shut && since > TRAP.hold + 0.5);
    face.material.opacity = swap ? 1 : mix(0.86, 1, ss(0, plan.start * 0.5, T));
    columns.visible = swap;
    face.visible = !swap;
    mirror.visible = !swap;
    quiver = 0;
    ride = 0;
    let lit = 0;
    if (!swap) {
      cells.forEach((c) => c.u && place(c.u, vv.set(c.wx, 0, c.wz)));
      frame.forEach((f) => {
        f.position.set(0, 0, 0);
        f.rotation.x = 0;
        f.visible = true;
      });
      table.visible = true;
      table.material.opacity = 1;
      mist.forEach((m) => (m.visible = false));
    }
    if (shut) {
      const back = fallBack(sc, plan);
      if (swap)
        cells.forEach((c) => {
          const y = c.at > 1e8 ? 0 : rise(sc - c.at, plan.high) * back;
          c.m.position.set(c.wx, y, c.wz);
          c.m.scale.setScalar(1);
          c.m.rotation.set(0, 0, 0);
          c.m.visible = true;
          c.m.material = c.glass && y > 0.002 ? pane6 : stone6;
          if (c.seat) ride = y;
          if (c.u) {
            const u = c.u;
            u.m.visible = u.s.visible = true;
            u.twin.visible = false;
            u.m.position.set(c.wx, y, c.wz);
            u.m.rotation.set(0, yawOf(u), 0);
            u.s.position.set(c.wx, y + 0.006, c.wz);
          }
        });
      if (sc > 0 && since < 0) {
        quiver =
          0.005 *
          ss(plan.first - 0.1, plan.first + 0.1, sc) *
          (1 - ss(plan.shut, plan.shut + 0.3, sc)); // inside, the king rocks on its foot
        const q = ss(plan.shut - 0.3, plan.shut + 0.35, sc),
          a = 0.085 * q * Math.sin((sc - plan.shut) * 7.5),
          e = P.foot * Math.sign(a);
        Q.setFromAxisAngle(vv.set(0, 0, 1), -a);
        pawn.position.set(e - e * Math.cos(a), Math.abs(Math.sin(a) * e), 0);
        pawn.quaternion.premultiply(Q);
      }
      const up = sc < plan.lid - 0.02 ? 99 : lidAt(sc, plan);
      lid.visible = up < 50 && back > 0.001;
      if (lid.visible) plug.scale.y = (plan.high - 0.19) / 2.26;
      plug.position.y = -(plan.high - 0.19) / 2;
      lid.position.set(arena.position.x, plan.high * back + up, arena.position.z);
      if (back < 0.02) lid.visible = false;
      dust.forEach((d, i) => {
        d.m.material.color.set(i % 3 ? "#c4ccc8" : "#9aa6a1");
        const t = since - d.at,
          a = clamp(t / d.life),
          o = 1 - Math.pow(1 - a, 3),
          R = mix(d.r0, d.r1, o);
        d.m.visible = t > 0 && a < 1;
        if (!d.m.visible) return;
        d.m.position.set(
          arena.position.x + Math.cos(d.a) * R,
          d.y + d.up * o,
          arena.position.z + Math.sin(d.a) * R,
        );
        d.m.scale.setScalar(d.s * (0.55 + 1.0 * o));
        d.m.material.opacity = Math.pow(1 - a, 1.3) * ss(0, 0.06, a);
      });
      if (since >= 0) {
        pawn.visible = false;
        bits.visible = true;
        lit = 1 - ss(0.04, 0.5, since);
      }
    } else {
      if (swap) {
        quiver =
          sc < plan.first - 0.6
            ? 0
            : (0.006 + 0.012 * ss(plan.first, plan.near, sc)) *
              (1 - ss(plan.b + 0.6, plan.b + 1.6, sc));
        cells.forEach((c) => {
          const w = sc - c.at,
            y = drop(w),
            on = y > -26,
            jig =
              w < 0 && !c.stay
                ? Math.sin(T * 47 + c.sp * 40) * 0.008 * ss(plan.first - 0.6, plan.first + 0.3, sc)
                : 0;
          c.m.visible = on;
          c.m.scale.setScalar(1);
          c.m.material = stone6;
          c.m.position.set(c.wx, y + jig, c.wz);
          const k = w > 0.2 ? w - 0.2 : 0,
            king = !c.x && !c.z;
          c.m.rotation.set(
            c.sp * k * (king ? 0.16 : 0.42),
            0,
            (c.sp > 0 ? 1 : -1) * (0.5 - Math.abs(c.sp)) * k * (king ? 0.16 : 0.42),
          );
          if (c.u) {
            const u = c.u;
            u.on = on;
            u.m.visible = on;
            u.s.visible = on && w < 0.2;
            u.s.position.y = 0.006;
            u.twin.visible = false;
            u.m.position.set(c.wx, y + jig, c.wz);
            u.m.rotation.set(0, yawOf(u), 0);
            if (k > 0) u.m.position.x += c.sp * k * 0.3;
            if (k) {
              Q.setFromEuler(E.set(c.sp * k * 1.1, 0, (c.sp > 0 ? -1 : 1) * k * 0.8));
              u.m.quaternion.premultiply(Q);
            }
          }
        });
        {
          const w = sc - plan.crack;
          ruin.visible = w > 0 && sc < plan.b + 2.6;
          if (ruin.visible) {
            ruinOf.m.visible = false;
            const a0 = arena.rotation.y,
              C = Math.cos(a0),
              N = Math.sin(a0),
              jig = Math.sin(T * 47 + 9) * 0.006 * (sc < plan.burst ? 1 : 0);
            for (const m of ruin.children) {
              const { c, r } = m.userData,
                q = ruinPose(vv.set(c.x * C - c.z * N, c.y, c.x * N + c.z * C), r, w, plan);
              m.position.set(q.x * C + q.z * N, q.y + jig, q.z * C - q.x * N);
              m.quaternion.setFromAxisAngle(vv.set(...q.axis).normalize(), q.turn);
            }
          }
          dust.forEach((d, i) => {
            const t = sc - plan.burst - (i % 5) * 0.03,
              a = clamp(t / (d.life * 0.8)),
              o = 1 - Math.pow(1 - a, 3),
              R = 0.35 + (0.5 + (i % 7) * 0.16) * o;
            d.m.visible = i >= 16 && t > 0 && a < 1 && sc < plan.end;
            if (!d.m.visible) return;
            d.m.material.color.set(i % 3 ? "#aab6b0" : "#77857f");
            const z = Math.sin(d.a);
            d.m.position.set(
              arena.position.x + Math.cos(d.a) * R,
              -0.25 - (i % 6) * 0.42 - 1.6 * a,
              arena.position.z + z * R,
            );
            d.m.scale.setScalar(0.35 + 0.85 * o);
            d.m.material.opacity = 0.42 * Math.pow(1 - a, 1.4) * ss(0, 0.05, a);
          });
        }
        const s0 = sc - plan.first + 0.4;
        {
          const q = 1 - ss(0, plan.fast ? 0.3 : 1.1, s0);
          table.material.opacity = q;
          table.visible = q > 0.01;
        }
        frame.forEach((f, i) => {
          const w = s0 - 0.25 - i * 0.22,
            y = drop(w);
          f.visible = y > -26;
          f.position.y = y;
          f.rotation.x = Math.max(0, w - 0.2) * 0.22;
        });
        const m0 = ss(plan.first + 0.75, plan.first + 2.9, sc);
        mist.forEach((m, i) => {
          m.visible = m0 > 0;
          const a = i * 2.1 + T * 0.05;
          m.position.set(
            arena.position.x + Math.cos(a) * 3.2,
            -6.5 - i * 1.4,
            arena.position.z + Math.sin(a) * 3.2,
          );
          m.scale.set(13, 9, 1);
          m.material.opacity = 0.34 * m0;
        });
      }
      if (sc > 0) {
        const w = sc - plan.b,
          y = drop(w),
          k = Math.max(0, w - 0.2),
          sway =
            ss(plan.alone, plan.alone + 0.4, sc) *
            (1 + 0.7 * ss(plan.crack, plan.burst, sc)) *
            (1 - ss(0, 0.2, w));
        pawn.position.set(0, y, 0);
        pawn.quaternion.setFromEuler(
          E.set(
            Math.sin(T * 5.2) * 0.018 * sway + k * 0.2,
            vTurn + k * 0.25,
            Math.cos(T * 4.4) * 0.018 * sway - k * 0.34,
          ),
        );
        pawn.visible = y > -30;
        const jig =
          Math.sin(T * 47 + 9) *
          0.006 *
          ss(plan.first - 0.6, plan.first + 0.3, sc) *
          (w < 0 ? 1 : 0);
        pawn.position.y += jig;
      }
    }
    return lit;
  };
  // who is lit: the piece that gives mate and the pieces that cover the king's squares, each one brighter as its square goes. Everything else steps back
  const spotlight = () => {
    const sc = g - tm.c,
      left = ss(0, plan.fast ? 0.4 : 1.3, tm.total - T),
      on = ss(0, plan.fast ? 0.2 : 0.9, T),
      dim = ss(-0.35, 0.45, sc) * left,
      jump = Math.abs(T - seenT) > 0.2,
      dt = clamp(T - seenT, 0, 0.1),
      K = vv.set(arena.position.x, 0, arena.position.z).clone(),
      looks = (zoom > 0.35 || !close) && (plan.cage || g < tm.b + 0.8);
    seenT = T;
    const hero = knight.position.clone().applyMatrix4(arena.matrixWorld).setY(0);
    const see = (u, x, y, z, F) => {
      const to =
        looks &&
        (inWay(x, y, z, F.foot, F.H, cam.position, K) ||
          (u !== uA && close && g < tm.c + 0.1 && inWay(x, y, z, F.foot, F.H, cam.position, hero)))
          ? 0.2
          : 1;
      return (u.see =
        jump || u.see === undefined ? to : u.see + (to - u.see) * (1 - Math.exp(-dt * 8)));
    };
    const heat = (m) => {
      let q = 0.16;
      for (const c of plan.order)
        if (c.by?.includes(m)) {
          const w = sc - c.at;
          q = Math.max(q, ss(0, 0.12, w) * (1 - ss(0.45, 1.5, w)));
        }
      return q * on * left;
    };
    pools.forEach((m) => (m.visible = false));
    let n = 0;
    const pool = (q, x, y, z, see) => {
      const m = pools[n++];
      if (!m || q < 0.02) return;
      m.visible = true;
      m.position.set(x, y + 0.011, z);
      m.scale.setScalar(2.1);
      m.material.opacity = Math.min(1, q * 0.85) * (0.3 + 0.7 * see);
    };
    for (const u of units) {
      if (u === uA || u === uP || !u.m.visible) continue;
      const m = scene3.men.find((m) => m.u === u),
        cast = scene3.cast.includes(m),
        wall = scene3.ring.some((q) => q.own === m);
      u.m.material = u.twin.material = own(u);
      light(
        u.m.material,
        cast || wall || u === uX ? 0 : dim,
        cast ? heat(m) : 0,
        see(u, u.m.position.x, u.m.position.y, u.m.position.z, far[u.type]),
      );
      if (cast) pool(heat(m), u.m.position.x, u.m.position.y, u.m.position.z, u.see);
    }
    const w = knight.position.clone().applyMatrix4(arena.matrixWorld);
    const q = Math.max(heat(scene3.hero), 0.5 * on * left * (1 - ss(0.6, 1.6, sc)));
    light(kIn.material, 0, q, see(uA, w.x, w.y, w.z, A));
    pool(q * (1 - clamp(w.y - ride)), w.x, ride, w.z, uA.see);
  };
  const shots = () => {
    const K = arena.position.clone(),
      s0 = spot(scene3.from),
      s1 = spot(scene3.to),
      az = arena.rotation.y,
      c = tm.Tc,
      t0 = plan.start,
      wide = (p, h, y0 = 0) => side(p, az, 0.44, p.y + y0, p.y + h),
      k = wide(K, H + 0.12),
      a1 = wide(s1, A.H + 0.1),
      near = s1.distanceTo(K) < 3.3,
      big = Math.max(
        0,
        ...cells
          .filter((c) => c.at < 1e8 && (c.u || c.seat))
          .map((c) => (c.seat ? A.H : far[c.u.type].H)),
      ),
      mates = scene3.cast.map((m) => (m === scene3.hero ? s1 : spot(m))),
      S = [
        [t0 * 0.9, fit([...k, ...wide(s0, A.H + 0.1), ...a1], az, 0.2, 36)],
        [t0 + TRAP.wind, fit([...k, ...wide(s0, A.H + 0.1), ...a1], az + 0.03, 0.2, 36)],
        [c - 0.08, fit([...k, ...a1], az, 0.17, 36)],
      ];
    if (plan.cage) {
      const u = c + plan.shut,
        d = c + plan.lid,
        w = tm.Tb;
      S.push(
        [c + plan.first + 1.3, fit([...k, ...side(K, az, 0.95, 0, 2.2)], az + 0.05, 0.19, 36)],
        [u, fit([...k, ...side(K, az, 1.05, 0, 2.6 + big * 0.9)], az + 0.08, 0.25, 36)],
        [d + 0.05, fit([...side(K, az, 1.0, 0, 5.2)], az + 0.05, 0.15, 38)],
        [w + 0.12, fit([...side(K, az, 1.15, 0, 2.9 + big * 0.9)], az, 0.24, 36)],
        [w + 1.5, fit([...side(K, az, 2.3, 0, 1.5)], az - 0.05, 0.46, 38)],
        [tm.total, fit([...side(K, az, 3.2, 0, 0.6)], az - 0.2 * Math.sin(az - yaw), 0.7, 38)],
      );
    } else {
      const f = c + plan.b,
        al = c + plan.alone,
        P2 = V(K.x + Math.sin(az) * 3.0, 2.7, K.z + Math.cos(az) * 3.0),
        under = K.clone().setY(-2.1),
        far2 = mates.filter((p) => p.distanceTo(K) < 4.6).flatMap((p) => tall(p, 1.4));
      S.push(
        [
          c + plan.first + 1.7,
          fit([...k, ...a1, ...far2, ...side(K, az, 2.8, -1.4, 0.5)], az + 0.1, 0.5, 40),
        ],
        [
          Math.max(c + plan.first + 2.2, c + plan.near - 0.5),
          fit([...k, ...a1, ...side(K, az, 1.6, -1.6, 0.4)], az + 0.12, 0.42, 38),
        ],
        [al + 0.5, fit([...k, ...(near ? a1 : []), under], az + 0.05, 0.3, 36)],
        [f + 0.25, fit([...k, ...(near ? a1 : []), under], az + 0.03, 0.34, 36)],
        [
          f + 1.5,
          { p: P2, l: K.clone().add(V(-Math.sin(az) * 0.4, -5, -Math.cos(az) * 0.4)), f: 44 },
        ],
        [
          f + 2.9,
          {
            p: P2.clone().setY(2.9),
            l: K.clone().add(V(-Math.sin(az) * 0.6, -7, -Math.cos(az) * 0.6)),
            f: 40,
          },
        ],
        [
          tm.total,
          fit(
            mates.flatMap((p) => tall(p.clone().setY(-2.6), 4.4)),
            az - 0.2 * Math.sin(az - yaw),
            0.4,
            40,
          ),
        ],
      );
    }
    return S;
  };
  const calm = () => {
    mo.clear();
    table.material.depthWrite = false;
    glint = null;
    lid.visible = ruin.visible = false;
    pools.forEach((m) => (m.visible = false));
    dust.forEach((d) => (d.m.visible = false));
    debris.clear();
    debris.visible = false;
    body2 = null;
    paint();
    columns.visible = false;
    face.visible = mirror.visible = true;
    face.material.opacity = 0.86;
    table.visible = true;
    table.material.opacity = 1;
    mist.forEach((m) => (m.visible = false));
    frame.forEach((f) => {
      f.position.set(0, 0, 0);
      f.rotation.x = 0;
      f.visible = true;
    });
    quiver = 0;
    units.forEach((u) => u.m.rotation.set(0, yawOf(u), 0));
  };
  let quiver = 0;
  const breakNow = () => {
    const r = rng(77),
      crumble = CH !== P.chunks,
      down = kind === "mate",
      blow = !down && opt.end === "explode";
    LAID.p.set(0, 0, 0);
    LAID.q.setFromAxisAngle(UP, vTurn);
    if (blow) shake = Math.max(shake, close ? 0.075 : 0.014);
    body = launch(
      CH.map((c) => ({ ...c, center: c.center.clone().applyQuaternion(LAID.q) })),
      r,
      BIG[kind] * (blow ? 1.75 : crumble ? (down ? 0.95 : 0.55) : 1),
      H,
      down || opt.act === "knight" ? 0 : 0.35,
    );
    if (down)
      body.forEach((p, i) => {
        vv.copy(CH[i].center).applyQuaternion(LAID.q).add(LAID.p);
        const a = r() * 6.283,
          s = 0.8 + r() * 3.9;
        p.x = vv.x;
        p.y = Math.max(p.r, vv.y);
        p.z = vv.z;
        p.vx = Math.cos(a) * 0.8;
        p.vz = Math.sin(a) * 0.8;
        p.vy = -2 - r() * 3;
        p.go = [Math.cos(a) * s, 0.9 + r() * 2.7, Math.sin(a) * s];
      });
    body.at = { x: 0, y: 0, z: 0, r: A.foot, h: A.H };
    {
      const inv = arena.matrixWorld.clone().invert();
      body.posts = units
        .filter((u) => u.on && !(down && u.at.distanceTo(arena.position) < 1.6))
        .map((u) => {
          const q = u.at.clone().applyMatrix4(inv);
          return { x: q.x, z: q.z, r: far[u.type].foot, h: far[u.type].H };
        });
    }
    body.wall = [-99, 99, -99, 99];
    gp.forEach((p) => {
      const a = r() * 6.283,
        v = 1 + r() * 2.8;
      const m = down
        ? vv
            .set(0, r() * H, 0)
            .applyQuaternion(LAID.q)
            .add(LAID.p)
        : vv.set(0, 0.3 + r() * (H - 0.35), 0);
      Object.assign(p, {
        x: m.x,
        y: Math.max(0.05, m.y),
        z: m.z,
        vx: Math.cos(a) * v,
        vy: r() * 3.4 * (down ? 0.5 : 1),
        vz: Math.sin(a) * v,
        a: r() * 6,
        s: 0.4 + r() * 1.3,
      });
    });
  };

  const sparkle = (since, at) => {
    motes.visible = true;
    const B = motes.geometry.attributes.position,
      C = motes.geometry.attributes.color,
      t = (1 - Math.exp(-2.4 * since)) / 2.4;
    const big = kind === "epic" || kind === "mate" ? 1.35 : 1,
      tc = Math.cos(vTurn),
      ts = Math.sin(vTurn);
    P.sparks.forEach((p, i) => {
      const X = p.x + p.vx * t * big,
        Z = p.z + p.vz * t * big;
      let x = X * tc + Z * ts,
        y = p.y + p.vy * t * big,
        z = Z * tc - X * ts;
      if (at) {
        vv.set(p.x, p.y, p.z).applyQuaternion(at.q).add(at.p);
        x = vv.x + p.vx * t * 0.9;
        z = vv.z + p.vz * t * 0.9;
        y = vv.y + (Math.abs(p.vy) * 0.8 + p.k) * t;
      }
      const a = clamp(since / p.life),
        b =
          (1 - a) *
          (1 - a) *
          ss(0, 0.03, since) *
          (0.75 + 0.5 * Math.sin(since * 9 + p.k * 40)) *
          1.25;
      B.setXYZ(i, x, Math.max(0.03, y + 0.22 * since * since * p.k), z);
      C.setXYZ(i, p.c.r * b, p.c.g * b, p.c.b * b);
    });
    B.needsUpdate = C.needsUpdate = true;
  };
  let CH = [];
  const pose = () => {
    const mate = kind === "mate",
      end = mate ? "mate" : opt.end,
      u = g,
      k = mate ? matePose(opt.act, u, plan.move) : attackPose(opt.act, kind, u, H, end, touch),
      sc = u - tm.c,
      since = u - tm.b,
      holding = clamp(sc / Math.max(1e-6, tm.b - tm.c)),
      me = opt.taken === "dark" ? opt.white : "dark",
      it = opt.taken === "dark" ? "dark" : opt.white,
      left = tm.total - T,
      bye = mate ? 1 : ss(0.15, 0.75, left),
      stone = it !== "crystal";
    kIn.material = mate
      ? ((A.show ??= {})[me] ??=
          me === "crystal"
            ? (() => {
                const m = crystalMaterial({ body: GLASS, flex: A.flex, live });
                m.transparent = true;
                return m;
              })()
            : showy(
                alive(A.skin[me === "dark" ? "dark" : "marble"].clone(), A.flex),
                me !== "dark",
              ))
      : A.attack[me];
    pawn.material = P.lose[it];
    knight.visible = true;
    fray.value = 0;
    if (mate) {
      k.spin += plan.spin;
      if (opt.act === "knight") {
        k.spin = 0;
        k.twist = plan.spin * (1 - ss(0, 0.55, clamp((u - TRAP.wind * 0.5) / plan.move)));
      }
    }
    if (!mate) {
      // on its square it faces the other side, so it turns into the attack and back again afterwards
      k.side *= curve;
      const turned = turnA * (1 - ss(0, 1, u / tm.c)) + turnA * ss(0.7, 0.1, left);
      if (opt.act === "knight") k.twist = (k.twist || 0) + turned;
      else k.spin += turned;
    }
    stand(k);
    if (mate) {
      knight.position.x = mix(start.x, seat.x, k.m);
      knight.position.z = mix(start.z, seat.z, k.m);
    }
    let glowing = 0,
      fade = 1,
      grow = 1;
    pawn.position.set(0, 0, 0);
    pawn.quaternion.setFromAxisAngle(UP, vTurn);
    cutV.value.set(-9, 9);
    cutX.value.set(9, 9);
    pawn.visible = true;
    pawnX.visible = bits.visible = grit.visible = motes.visible = wash.visible = false;
    streaks.forEach((m) => (m.visible = false));
    ripples.forEach((m) => (m.visible = false));
    const sweep = (f) => {
      if (!stone) return;
      const y = H * (1 - ss(0, f, holding));
      cutV.value.y = y;
      cutX.value.set(y, 9);
      pawnX.visible = pawn.visible;
    };
    const glass2 = CH === P.chunks;
    let lit = 0;
    if (mate) {
      lit = trap(sc, since);
      knight.position.y += ride;
      if (sc < 0) aside.forEach((s) => s.part(k.m * plan.dist));
      if (uX) {
        const w = u - plan.hit;
        uX.m.visible = uX.twin.visible = uX.s.visible = w < 0;
        debris.visible = w >= 0 && w < 1.3;
        if (body2)
          debris.children.forEach((m, i) => {
            const p = body2[i];
            m.position.set(p.x, p.y, p.z);
            m.rotation.set(p.rx, p.ry, p.rz);
            m.scale.setScalar(Math.max(0.001, 1 - ss(0.6, 1.15, w)));
          });
      }
    } else if (sc < 0.4) aside.forEach((s) => s.part(clamp(k.go) * len));
    if ((sc > 0 && BREAKS.has(end)) || (mate && plan.cage && since > 0)) {
      if (!mate) {
        if (glass2) {
          sweep(0.55);
          glowing = 0.1 * holding;
        }
        if (holding > 0.6) {
          pawn.visible = pawnX.visible = false;
          bits.visible = true;
        }
      }
      const loose = (end === "explode" ? 0.05 : 0.022) * ss(0.6, 1, holding);
      if (!body) LAID.q.setFromAxisAngle(UP, vTurn);
      bits.children.forEach((m, i) => {
        const p = body?.[i],
          o = CH[i].center;
        if (p) {
          m.position.set(p.x, p.y, p.z);
          m.rotation.set(p.rx, p.ry, p.rz);
          m.quaternion.multiply(LAID.q);
        } else {
          m.position
            .set(o.x * (1 + loose * 4), o.y * (1 + loose), o.z * (1 + loose * 4))
            .applyQuaternion(LAID.q);
          m.rotation.set(loose * ((i % 3) - 1), 0, loose * ((i % 2) - 0.5));
          m.quaternion.multiply(LAID.q);
        }
        m.scale.setScalar(Math.max(0.001, bye));
      });
      if (body) {
        grit.visible = true;
        gp.forEach((p, i) => {
          E.set(p.a + since * 9, p.a * 2 + since * 7, 0);
          Q.setFromEuler(E);
          Mx.compose(
            vv.set(p.x, p.y, p.z),
            Q,
            V(1, 1, 1).multiplyScalar(Math.max(0.001, p.s * bye)),
          );
          grit.setMatrixAt(i, Mx);
        });
        grit.instanceMatrix.needsUpdate = true;
        if (glass2)
          streaks.forEach((m, i) => {
            const p = body[(i * 7) % body.length],
              a = ss(0, 0.1, since) * (1 - ss(1.1, 2.6, since)) * bye;
            m.visible = a > 0;
            m.position.set(
              p.x * 1.12 + 0.1 + p.y * 0.45,
              0.014 + i * 0.0006,
              p.z * 1.12 - 0.08 - p.y * 0.35,
            );
            m.rotation.z = i * 2.4 + p.ry * 0.12;
            m.scale.set(0.62 + p.y * 0.8, 0.42 + p.y * 0.5, 1);
            m.material.opacity = a * (0.55 - Math.min(0.35, p.y * 0.3));
          });
      }
    } else if (sc > 0 && end === "burst") {
      sweep(0.4);
      glowing = 1.5 * holding * holding;
      if (since > 0) {
        const a = clamp(since / 0.09);
        glowing = 1.5 + a;
        grow = 1 + a * 0.12;
        fade = 1 - a;
        if (a >= 1) pawn.visible = pawnX.visible = false;
        sparkle(since, null);
      }
      const w = ss(0, 0.8, holding) * 0.35 + (since > 0 ? (1 - ss(0.15, 1.5, since)) * 0.65 : 0);
      wash.visible = w > 0;
      wash.position.set(0, 0.013, 0);
      wash.scale.setScalar(1.6 + (since > 0 ? 3.6 * (1 - Math.exp(-3.2 * since)) : holding * 0.6));
      wash.material.opacity = w * 0.7;
    } else if (sc > 0 && end === "sink") {
      const y = presses(opt.act, H, end)
        ? Math.min(0, k.y - H)
        : opt.act === "knight"
          ? Math.min(0, k.y / 0.97 - H)
          : -H * ss(0, 1, sc / sinkTime(kind));
      pawn.position.y = y;
      cutV.value.x = -y;
      pawn.visible = y > -H + 0.004;
      const bright = stone ? 0.62 : 1;
      ripples.forEach((m, i) => {
        const a = clamp(
          (sc - i * (kind === "quick" ? 0.09 : 0.2)) / (kind === "quick" ? 0.6 : 1.25),
        );
        m.visible = a > 0 && a < 1;
        m.position.set(0, 0.012 + i * 0.001, 0);
        m.scale.setScalar(0.95 + a * 2.7);
        m.material.opacity = bright * 0.75 * Math.pow(1 - a, 1.5) * ss(0, 0.1, a);
      });
    } else if (sc > 0 && end === "topple") {
      const l = lay(sc);
      pawn.position.copy(l.p);
      pawn.quaternion.copy(l.q);
      grow = Math.max(0.001, bye);
      pawn.position.y *= grow;
    }
    pawn.scale.setScalar(grow);
    if (end === "explode" && !mate) {
      const O = arena.position,
        w = since,
        z2 = close ? 1 : 0.72;
      dust.forEach((d, i) => {
        const t = w - (i % 5) * 0.012,
          life = d.life * 1.25,
          a = clamp(t / life),
          o = 1 - Math.pow(1 - a, 6),
          R = (0.15 + (0.35 + ((i % 7) / 7) * 2.1) * o) * z2,
          up = 0.2 + (((i * 5) % 11) / 11) * H * 0.85 + o * (0.1 + (i % 4) * 0.28);
        d.m.visible = t > 0 && a < 1;
        if (!d.m.visible) return;
        d.m.material.color.set(i % 3 ? "#2a322f" : "#4d5753");
        d.m.position.set(O.x + Math.cos(d.a * 3.1) * R, up * z2, O.z + Math.sin(d.a * 3.1) * R);
        d.m.scale.setScalar((0.7 + (i % 5) * 0.2 + 1.35 * o) * z2);
        d.m.material.opacity = Math.min(1, 1.35 * Math.pow(1 - a, 1.1)) * ss(0, 0.015, a);
      });
    }
    if (pawn.visible && !mate && T >= PLAY[kind].start && (end !== "topple" || bye >= 1)) {
      const flat = end === "topple"; // whatever the timing says, the two never share the same space
      const near =
        Math.hypot(knight.position.x - pawn.position.x, knight.position.z - pawn.position.z) <
        1.2 + H * 0.6;
      lift = 0;
      if (near && (presses(opt.act, H, end) || (opt.act === "knight" && !flat))) {
        lift = apart(0, 1, 0, 1.6);
        knight.position.y += lift;
      } else if (near) {
        const a = apart(start.x / len, 0, start.z / len, 1.6);
        knight.position.x += (start.x / len) * a;
        knight.position.z += (start.z / len) * a;
      }
    } else if (opt.act === "knight" && end !== "topple" && !mate && since > 0)
      knight.position.y +=
        lift *
        Math.exp(-(kind === "quick" ? 9 : 14) * Math.max(0, since - (end === "burst" ? 0.09 : 0)));
    if (body)
      Object.assign(body.at, { x: knight.position.x, y: knight.position.y, z: knight.position.z });
    pawnX.position.copy(pawn.position);
    pawnX.quaternion.copy(pawn.quaternion);
    pawnX.scale.copy(pawn.scale);
    for (const m of [P.lose.crystal, pawnX.material]) {
      m.userData.crystal.glow.value = glowing;
      m.userData.crystal.fade.value = fade;
      m.transparent = fade < 1;
    }
    ring.puffs.forEach((p, i) => {
      const a = clamp(ring.t / 0.85),
        w = (i / 12) * 6.283 + 0.2,
        o = 1 - Math.pow(1 - a, 2.6),
        R = A.foot * 0.9 + o * (0.42 + 0.14 * (i % 3)) * ring.s;
      p.visible = a < 1;
      p.position.set(ring.x + Math.cos(w) * R, 0.07 + 0.1 * o, ring.z + Math.sin(w) * R);
      p.scale.set(
        (0.42 + o * 0.6) * (0.6 + 0.4 * ring.s),
        (0.26 + o * 0.3) * (0.6 + 0.4 * ring.s),
        1,
      );
      p.material.opacity = 0.3 * ring.s * (1 - a) * ss(0, 0.08, a);
    });
    sK.position.set(knight.position.x, 0.008 + ride, knight.position.z);
    sK.scale.setScalar(A.foot * 2.8 + k.y * 0.4);
    sK.material.opacity = 0.62 * (1 - 0.7 * clamp(knight.position.y - ride));
    sP.visible =
      (pawn.visible || pawnX.visible) && !(mate && since > 0) && !(sc > 0 && !BREAKS.has(end));
    sP.position.set(pawn.position.x, 0.007, pawn.position.z);
    sP.scale.setScalar(P.foot * 2.75);
    sP.material.opacity = 0.62 * (1 - 0.7 * clamp(pawn.position.y));
    return { since, holding, lit };
  };

  // ---------- cameras. home: the whole board, turned as far as the person turned it. shot: low and close, moving with the attack
  const cam = new THREE.PerspectiveCamera(30, 1, 0.1, 80),
    home = { p: V(), l: V(), f: 28 },
    LENS = Math.tan((28 * Math.PI) / 360),
    // where the camera stands to hold the whole board. o: the spot on the board it looks at, R: how far off that is
    stance = (yaw, tilt) => {
      const el = clamp(level() + tilt, LOW, HIGH),
        ca = Math.cos(yaw),
        sa = Math.sin(yaw),
        d = V(sa * Math.cos(el), Math.sin(el), ca * Math.cos(el)),
        r = V(ca, 0, -sa),
        u = V().crossVectors(d, r),
        ty = LENS * 0.955,
        tx = (ty * W) / Hh;
      let a = -99,
        b = -99,
        c = -99,
        e = -99; // the exact distance at which every corner of the board and the tallest pieces fit
      for (let i = 0; i < 4; i++)
        for (const y of [-DROP * 0.6, 1.75]) {
          const m = y > 0 ? EDGE * 0.86 : EDGE,
            p = vv.set(i & 1 ? m : -m, y, i & 2 ? m : -m),
            x = p.dot(r),
            h = p.dot(u),
            z = p.dot(d);
          a = Math.max(a, x + tx * z);
          b = Math.max(b, -x + tx * z);
          c = Math.max(c, h + ty * z);
          e = Math.max(e, -h + ty * z);
        }
      const D = Math.max((a + b) / 2 / tx, (c + e) / 2 / ty),
        p = V()
          .addScaledVector(r, (a - b) / 2)
          .addScaledVector(u, (c - e) / 2)
          .addScaledVector(d, D),
        R = p.y / d.y;
      return { d, r, u, D, R, o: p.addScaledVector(d, -R) };
    },
    // closer: the camera comes nearer, but stays well above the tallest piece. From there on the lens does the rest
    nearer = ({ R }, q) => {
      const far = Math.max(R * q, Math.min(R, CLEAR));
      return { far, lens: (LENS * R * q) / far };
    },
    aimHome = () => {
      const F = stance(yaw, tilt),
        { far, lens } = nearer(F, wide);
      home.f = wide === 1 ? 28 : (Math.atan(lens) * 360) / Math.PI;
      home.p
        .copy(F.o)
        .multiplyScalar(wide)
        .add(vv.set(midX, 0, midZ))
        .addScaledVector(F.d, far);
      home.l.copy(home.p).addScaledVector(F.d, (-F.D * far) / F.R);
    },
    // the spot on the board under a point of the picture, with the look not moved. Never further off than a flat look over the table
    under = (F, q, x, y) => {
      const { far, lens } = nearer(F, q),
        p = F.o.clone().multiplyScalar(q).addScaledVector(F.d, far),
        v = F.d
          .clone()
          .negate()
          .addScaledVector(F.r, ((x * 2 - 1) * lens * W) / Hh)
          .addScaledVector(F.u, (1 - y * 2) * lens);
      return p.addScaledVector(v, p.y / Math.max(0.1, -v.y));
    };
  const CLEAR = 12, // the nearest the camera comes
    closest = () => (W < Hh * 0.85 ? 1 / 3 : 1 / 2.4); // how much larger, before a king no longer fits
  const LOW = 0.3,
    HIGH = 1.566,
    level = () => (W < Hh * 0.85 ? 1.04 : W < Hh * 1.2 ? 0.94 : 0.8); // how far it tips: low over the table, straight from above
  const along = () => {
    const key = W + "/" + Hh;
    if (plan.key !== key) {
      plan.key = key;
      plan.path =
        kind === "mate"
          ? shots()
          : kind !== "moment"
            ? captureShots()
            : plan.shots().map(([t, v]) => [plan.from + t / plan.rate, v]);
    }
    const S = plan.path;
    let i = 0;
    while (i < S.length - 2 && T >= S[i + 1][0]) i++;
    const [a, x] = S[i],
      [b, y] = S[i + 1],
      t = ss(a, b, T);
    shot.p.lerpVectors(x.p, y.p, t);
    shot.l.lerpVectors(x.l, y.l, t);
    shot.f = mix(x.f, y.f, t);
    return;
  };
  const shot = { p: V(), l: V(), f: 35 };
  // a capture: both pieces, then closer as it comes, then the square itself. The bigger the piece that falls, the closer and longer
  const captureShots = () => {
    const K = arena.position.clone(),
      F = plan.F,
      az = plan.az,
      hA = A.H + 0.1,
      hV = H + 0.1,
      way = (q) => F.clone().lerp(K, q),
      strike = way(1 - Math.min(1, 0.72 / len)), // where the attacker is as it hits
      top = Math.max(hA, hV),
      leap = opt.act === "knight" && opt.end !== "topple" ? 0.55 : opt.act === "queen" ? 0.3 : 0,
      end = tm.total,
      s = PLAY[kind].start;
    if (kind === "epic")
      return [
        [s * 0.8, fit(side(F, az, 0.5, 0, hA), az + 0.42, 0.16, 36)],
        [
          Math.max(s, tm.Tc - 1.0),
          fit([...tall(F, hA), ...side(K, az, 0.45, 0, hV)], az + 0.24, 0.13, 38),
        ],
        [
          tm.Tc,
          fit(
            [...side(K, az, 0.6, 0, top), ...side(strike, az, 0.45, 0, hA + leap)],
            az + 0.06,
            0.11,
            37,
          ),
        ],
        [tm.Tb + 0.9, fit(side(K, az, 1.05, 0, hV + 0.5), az - 0.12, 0.14, 37)],
        [tm.Tb + 3.0, fit(side(K, az, 1.35, 0, hA + 0.2), az - 0.34, 0.24, 36)],
        [end, fit(side(K, az, 1.6, 0, hA + 0.2), az - 0.44, 0.34, 36)],
      ];
    return [
      [s * 0.8, fit([...tall(F, hA), ...side(K, az, 0.45, 0, hV)], az + 0.12, 0.2, 35)],
      [
        tm.Tc - 0.35,
        fit([...tall(way(0.45), hA), ...side(K, az, 0.45, 0, hV)], az + 0.05, 0.16, 35),
      ],
      [
        tm.Tc,
        fit([...side(K, az, 0.7, 0, top), ...side(strike, az, 0.5, 0, hA + leap)], az, 0.15, 35),
      ],
      [tm.Tb + 0.9, fit(side(K, az, 1.15, 0, hV + 0.35), az - 0.1, 0.18, 35)],
      [end, fit(side(K, az, 1.5, 0, hA + 0.2), az - 0.2, 0.3, 35)],
    ];
  };
  const LIGHT = {
    explode: [0, 0, 0],
    crumble: [0.05, 1.5, 0.1],
    mate: [0.42, 9, 0.6],
    shatter: [0.2, 5, 0.28],
    burst: [0.46, 6, 0.62],
    sink: [0, 0, 0.06],
    topple: [0, 0, 0.04],
  };
  let zoom = 0,
    homeKey = "",
    close = true;
  const fineness = () => {
    const dots = Math.min(window.devicePixelRatio || 1, 3);
    return Math.min(dots, moving ? sharp : Math.max(sharp, Math.sqrt(MOST / (W * Hh || 1))));
  };
  // something begins to move: quick pictures from here on
  const stir = () => {
    clearTimeout(settling);
    settling = 0;
    moving = true;
  };
  // it stopped. The fine picture waits a moment, because the next move often follows at once
  const still = () => {
    clearTimeout(settling);
    settling = setTimeout(() => {
      settling = 0;
      if (dead || gone || raf || spin) return;
      moving = false;
      draw();
    }, 140);
  };
  const draw = () => {
    if (W && !gone && Math.abs(gl.getPixelRatio() - fineness()) > 0.01)
      gl.setPixelRatio(fineness());
    zoom =
      kind && close
        ? ss(0.05, (plan?.start ?? PLAY[kind].start) * 0.95, T) *
          ss(0.05, kind === "mate" ? 2.2 : 1.35, tm.total - T)
        : 0;
    let since = -1,
      holding = 0,
      lit = 0;
    const live2 = !!kind,
      scenic = kind === "moment";
    if (scenic) zoom = plan.near ? ss(0.05, plan.from * 0.95, T) * ss(0.05, 1.55, tm.total - T) : 0;
    arena.visible = glass.visible = live2;
    if (scenic) {
      glint = null;
      mo.pose(T);
    } else if (live2) ({ since, holding, lit } = pose());
    const k2 =
      [
        W,
        Hh,
        ...[yaw, tilt].map((n) => n.toFixed(3)),
        ...[wide, midX, midZ].map((n) => n.toFixed(4)),
      ] + "";
    if (k2 !== homeKey) {
      homeKey = k2;
      aimHome();
    }
    flash.material.opacity = 0;
    burst.intensity = 0;
    key.intensity = 1.9;
    const deep = Math.pow(zoom, 5);
    back.material.opacity = 0.2 * deep;
    const big = kind === "epic" || kind === "mate",
      l = LIGHT[kind === "mate" ? "mate" : opt.end],
      q =
        !live2 || scenic
          ? 0
          : kind === "mate"
            ? lit * 0.12
            : since > 0
              ? 1 - ss(0.14, big ? 1.15 : 0.9, since)
              : holding * holding * (opt.end === "burst" ? 0.5 : 0.25);
    if (q > 0) {
      flash.scale.setScalar(
        since > 0
          ? mix(1.4, (big ? 5 : 3.4) * (opt.end === "burst" ? 1.25 : 1), 1 - Math.exp(-since * 7))
          : 1.4,
      );
      flash.material.opacity = Math.min(1, q * l[0] * (big ? 1.4 : 1));
      burst.intensity = q * l[1] * (big ? 1.5 : 1);
      if (big && opt.end !== "explode") key.intensity = 1.9 - q * 0.6;
      back.material.opacity += q * l[2] * deep;
    }
    if (glint) {
      const { lit, w, p, size } = glint,
        a = Math.min(1, lit);
      burst.position.set(p.x, 0.8, p.z);
      burst.intensity = 7 * lit * size;
      flash.visible = a > 0.01;
      flash.position.set(p.x, 0.8, p.z);
      flash.scale.setScalar(1.2 + (w > 0 ? 3.2 * size * (1 - Math.exp(-5 * w)) : 0.5 * lit));
      flash.material.opacity = Math.min(1, 0.5 * a * (w > 0 ? Math.exp(-2.2 * w) * 1.6 : 0.7));
      back.material.opacity += 0.25 * a * deep;
      key.intensity = 1.9 - 0.5 * a;
    }
    if (live2 && !scenic && opt.end === "explode" && kind !== "mate" && since > 0)
      key.intensity = 1.9 * (1 - (close ? 0.55 : 0.3) * Math.exp(-5 * since) * ss(0, 0.03, since)); // for a moment the light goes out
    cam.position.copy(home.p);
    vv.copy(home.l);
    let fov = home.f;
    if (zoom > 0) {
      along();
      {
        const O = scenic
            ? (plan.mid ??= V(plan.shots()[0][1].l.x, 0, plan.shots()[0][1].l.z))
            : arena.position,
          a0 = Math.atan2(home.p.x - O.x, home.p.z - O.z),
          a1 = Math.atan2(shot.p.x - O.x, shot.p.z - O.z),
          a = a0 + Math.atan2(Math.sin(a1 - a0), Math.cos(a1 - a0)) * zoom,
          r = mix(
            Math.hypot(home.p.x - O.x, home.p.z - O.z),
            Math.hypot(shot.p.x - O.x, shot.p.z - O.z),
            zoom,
          );
        cam.position.set(
          O.x + Math.sin(a) * r,
          mix(home.p.y, shot.p.y, zoom) + Math.sin(zoom * Math.PI) * 0.6,
          O.z + Math.cos(a) * r,
        );
      }
      vv.lerp(shot.l, zoom);
      fov = mix(fov, shot.f, zoom);
    }
    const jolt = shake + quiver * (close ? 1 : 0.6);
    if (jolt > 0) {
      cam.position.x += Math.sin(T * 71) * jolt;
      cam.position.y += Math.sin(T * 89 + 1) * jolt;
    }
    cam.fov = fov;
    cam.aspect = W / Hh;
    cam.lookAt(vv);
    cam.updateProjectionMatrix();
    const eye = vv.clone();
    if (kind === "mate") spotlight();
    else if (live2 && !scenic && close) clearView();
    const ph =
      (scenic ? plan.az : kind === "mate" ? arena.rotation.y : live2 ? (plan.az ?? 0) : 0) * zoom;
    aim.value.set(Math.cos(ph), Math.sin(ph));
    key.position.copy(KEY).applyAxisAngle(UP, ph);
    rim.position.copy(RIM).applyAxisAngle(UP, ph);
    if (scene.environmentRotation) scene.environmentRotation.set(0, ph, 0);
    rim.intensity = mix(1.1, 2.2, zoom);
    if (zoom > 0) {
      const d = V().subVectors(eye, cam.position).normalize();
      back.position.copy(cam.position).addScaledVector(d, 12);
      back.position.y = Math.max(back.position.y, 1.2);
      back.visible = true;
    } else back.visible = false;
    marks();
    glimmer();
    sync();
    if (live2 || fresh) {
      gl.shadowMap.needsUpdate = true;
      fresh = false;
    }
    {
      const n = cam.position.length();
      cam.near = zoom > 0 ? 0.1 : Math.max(0.3, n - 21);
      cam.far = zoom > 0 ? 80 : n + 40;
      cam.updateProjectionMatrix();
    }
    if (gone) return;
    gl.toneMappingExposure = 1.12;
    if (live2) {
      glass.position.copy(arena.position);
      glass.rotation.copy(arena.rotation);
      pairs.forEach(([a, b]) => follow(a, b));
    }
    gl.render(scene, cam);
  };
  const advance = (dt) => {
    T += dt;
    if (kind === "moment") {
      const a = mo.at(T - dt),
        b = mo.at(T);
      mo.step(Math.min(dt, Math.max(0, T - plan.from)), T);
      for (const [t, n, heard] of plan.thuds || [])
        if (a < t && b >= t) {
          if (n > 0.3) shake = Math.max(shake, (close && plan.near ? 0.032 : 0.006) * n);
          if (heard) onSound(heard);
        }
      shake = Math.max(0, shake - shake * dt * 7 - dt * 0.002);
      tell(a, b);
      return;
    }
    if (kind === "mate") tell(T - dt, T);
    if (T <= (plan?.start ?? PLAY[kind].start)) return;
    const d = dt * tm.sp(g) * (plan?.fast ? 1.5 : 1),
      before = g;
    g += d;
    ring.t += d;
    if (kind !== "mate" && ENDS[opt.end] && before < tm.b && g >= tm.b) onSound(ENDS[opt.end]);
    if ((kind === "mate" ? plan.cage : BREAKS.has(opt.end)) && g >= tm.b) {
      if (!body) breakNow();
      const mate = kind === "mate",
        hold = mate && g < tm.b + TRAP.hold + 0.16;
      if (mate && !hold && !body.free) {
        body.free = true;
        body.forEach((p) => {
          [p.vx, p.vy, p.vz] = p.go;
        });
      }
      step(body, d);
      if (hold) {
        const top = plan.high - plug.scale.y * 2.26 + lidAt(g - tm.c, plan) - 0.02;
        for (const p of body)
          if (p.y > top - p.r * 0.6) {
            p.y = Math.max(p.r * 0.5, top - p.r * 0.6);
            p.vy = Math.min(p.vy, -1);
          }
        for (const p of gp)
          if (p.y > top) {
            p.y = Math.max(0.03, top);
            p.vy = Math.min(p.vy, 0);
          }
      }
      const a = arena.rotation.y,
        C = Math.cos(a),
        N = Math.sin(a),
        X0 = arena.position.x,
        Z0 = arena.position.z;
      {
        const rim = mate ? 3.8 : 4.15;
        for (const l of [body, hold ? gp : []])
          l.forEach((p) => {
            let x = p.x * C + p.z * N,
              z = p.z * C - p.x * N;
            const x0 = hold ? -0.38 : -rim - X0,
              x1 = hold ? 0.38 : rim - X0,
              z0 = hold ? -0.38 : -rim - Z0,
              z1 = hold ? 0.38 : rim - Z0,
              cx = clamp(x, x0, x1),
              cz = clamp(z, z0, z1);
            if (cx !== x || cz !== z) {
              let vx = p.vx * C + p.vz * N,
                vz = p.vz * C - p.vx * N;
              if (cx !== x) vx *= -0.35;
              if (cz !== z) vz *= -0.35;
              p.vx = vx * C - vz * N;
              p.vz = vz * C + vx * N;
              p.x = cx * C - cz * N;
              p.z = cz * C + cx * N;
            }
          });
      } // rubble stays inside the cage, then on the board
      gp.forEach((p) => {
        p.vy -= 7 * d;
        p.x += p.vx * d;
        p.y += p.vy * d;
        p.z += p.vz * d;
        const wx = p.x * C + p.z * N + X0,
          wz = p.z * C - p.x * N + Z0,
          lo = Math.abs(wx) > 4.4 || Math.abs(wz) > 4.4 ? 0.02 - DROP : 0.02;
        if (p.y < lo) {
          p.y = lo;
          p.vy *= -0.3;
          p.vx *= 0.5;
          p.vz *= 0.5;
        }
      });
    }
    if (kind === "mate" && uX && g >= plan.hit) {
      if (!body2) {
        body2 = launch(plan.crumbs, rng(31), 0.85, far[uX.type].H);
        body2.at = { x: 0, y: 0, z: 0, r: A.foot, h: A.H };
        body2.posts = [];
        body2.wall = [-9, 9, -9, 9];
        shake = Math.max(shake, 0.02);
      }
      step(body2, d);
    }
    if (kind === "mate" && plan.burst) {
      const t = tm.c + plan.burst,
        t1 = tm.c + plan.crack;
      if (before < t && g >= t) {
        shake = Math.max(shake, close ? 0.07 : 0.012);
        onSound("glass");
        onSound("checkmate");
      }
      if (before < t1 && g >= t1) shake = Math.max(shake, close ? 0.025 : 0.006);
    }
    thuds.forEach((t, i) => {
      if (before < t && g >= t) {
        if (i === 0) onSound(kind === "mate" && !uX ? "move" : "capture");
        if (kind === "mate" && i === 1) onSound("scrape"); // the first square rises, or falls
        if (kind === "mate" && plan.cage && i > plan.order.length) {
          onSound("stone");
          onSound("checkmate");
        }
        const heavy = { rook: 1.25, king: 1.35, pawn: 0.7, bishop: 0.7, queen: 0.8, knight: 1 }[
            opt.act
          ],
          n =
            kind === "mate"
              ? !i
                ? 0.9
                : i > plan.order.length
                  ? 2.2
                  : 0.62
              : (thuds.length > 3
                  ? [0.5, 1, 0.45, 0.18][i]
                  : thuds.length > 2
                    ? [1, 0.45, 0.18][i]
                    : [0.8, 0.55][i]) * heavy;
        shake = Math.max(shake, (!close ? 0.006 : kind === "cinematic" ? 0.028 : 0.045) * n);
        if (n > 0.4 && (kind === "mate" || !(thuds.length > 3 && i === 0))) {
          ring.t = 0;
          ring.s = Math.min(1.1, n);
          ring.x = knight.position.x;
          ring.z = knight.position.z;
          if (kind === "mate" && i > 0) {
            const c = plan.order[i - 1] || { x: 0, z: 0 };
            vv.set(c.x, 0, c.z).applyAxisAngle(UP, -arena.rotation.y);
            ring.x = vv.x;
            ring.z = vv.z;
            ring.s = 0.8;
          }
        }
      }
    });
    shake = Math.max(0, shake - shake * dt * 7 - dt * 0.002);
  };
  const unitAt = (m) => {
    const p = spot(m);
    return units.find((u) => u.on && u.at.distanceTo(p) < 0.1);
  };
  // J: what happens (see beats.ts). near2: with the camera close
  const begin = (J, k, near2) => {
    close = near2;
    plan = scene3 = uX = null;
    aside = [];
    ended = false;
    seenT = -9;
    cancelAnimationFrame(raf);
    raf = 0;
    onSay(null);
    calm();
    kind = k;
    if (k === "moment") return beginMoment(J);
    units.forEach((u) => {
      u.see = undefined;
    });
    uA = unitAt(J.from);
    opt.act = uA.type;
    A = near[opt.act];
    if (k === "mate") {
      scene3 = readMate(J.men, J.from, J.to);
      scene3.men.forEach((m) => {
        m.u = unitAt(m);
      });
      opt.victim = "king";
      opt.taken = scene3.king.side;
      P = near.king;
      H = P.H;
      return beginMate(opt.taken === "dark");
    }
    uP = unitAt(J.to);
    opt.victim = uP.type;
    opt.taken = uP.side;
    opt.end = endFor(opt.act, opt.victim, uP.side);
    P = near[opt.victim];
    H = P.H;
    const K = uP.at.clone(),
      F = uA.at.clone(),
      go = V().subVectors(K, F);
    len = go.length();
    REACH.go = clamp((1 + 0.09 * (len - 2.4)) * (J.hurry ? 0.75 : 1), 0.6, 1.6);
    REACH.back = 2.2 / len;
    arena.position.copy(K);
    arena.rotation.y = Math.atan2(-go.z, go.x);
    arena.updateMatrixWorld(true);
    start.set(-len, 0, 0);
    turn0 = 0;
    turnA = wrap(yawOf(uA) - arena.rotation.y);
    vTurn = wrap(yawOf(uP) - arena.rotation.y);
    plan = { F, az: close ? sideFor(K, F) : 0, start: PLAY[k].start };
    place(uA, F, false);
    place(uP, K, false);
    aside = opt.act === "knight" ? [] : squeeze(F, K, A.foot, [uA, uP]);
    // bishops and queens swing out to one side, when there is room for it
    const sideways = V(0, 0, 1).applyAxisAngle(UP, arena.rotation.y),
      roomFor = (c) =>
        [0.12, 0.25, 0.4, 0.55, 0.7, 0.82].every((q) => {
          const p = F.clone()
            .lerp(K, q)
            .addScaledVector(sideways, 0.42 * Math.sin(q * Math.PI) * -c);
          return units.every(
            (u) => !u.on || Math.hypot(u.at.x - p.x, u.at.z - p.z) > far[u.type].foot + A.foot,
          );
        });
    curve = [1, -1, 0.5, -0.5].find(roomFor) ?? 0;
    kIn.geometry = A.geo;
    kIn.userData.flex = A.flex;
    kIn.customDepthMaterial = A.depth;
    pawn.geometry = pawnX.geometry = P.geo;
    dressBits();
    // knocked over: falls away from the blow, to where the board is emptiest. With no room for it, it is pressed into the board instead
    const L = P.foot + H + 0.15,
      others = units.filter((u) => u.on),
      gapAt = (dir, r0, r1) => {
        let gap = 9;
        for (const u of others) {
          const x = u.at.x - K.x,
            z = u.at.z - K.z,
            s = clamp(x * dir.x + z * dir.z, r0, r1);
          gap = Math.min(gap, Math.hypot(x - dir.x * s, z - dir.z * s) - far[u.type].foot - 0.27);
        }
        const e = Math.max(Math.abs(K.x + dir.x * r1), Math.abs(K.z + dir.z * r1));
        return Math.min(gap, 4.25 - e);
      };
    let a = 0,
      roomy = -9;
    for (let i = -7; i <= 7; i++) {
      const q = i * 0.22,
        dir = V(Math.cos(q), 0, Math.sin(q)).applyAxisAngle(UP, arena.rotation.y),
        gap =
          Math.min(0.12, gapAt(dir, 0.35, L)) -
          Math.abs(q) * 0.012 -
          (Math.abs(q) < 0.3 ? 0.03 : 0);
      if (gap > roomy) {
        roomy = gap;
        a = q;
      }
    }
    if (opt.end === "topple" && roomy < -0.12) {
      opt.end = "sink";
      dressBits();
    }
    fallDir.set(Math.cos(a), 0, Math.sin(a));
    const la = Math.atan2(fallDir.z, fallDir.x) + vTurn,
      foot = P.at(H * 0.03, la);
    let en = 9;
    for (let y = H * 0.25; y <= H; y += H / 90)
      en = Math.min(en, Math.atan2(y, P.at(y, la) - foot));
    const way = a > 0 ? -1 : 1,
      rolls = [0.4, 0.8].every((q) => {
        const dir = V(Math.cos(a - way * q), 0, Math.sin(a - way * q));
        return gapAt(dir.applyAxisAngle(UP, arena.rotation.y), 0.2, L) > 0;
      });
    sh = { foot, end: en, round: P.round && rolls, way };
    lift = 0;
    body = null;
    shake = 0;
    T = g = 0;
    ring.t = 9;
    ring.x = ring.z = 0;
    const en2 = opt.end,
      c = contact(opt.act, k, H, en2);
    touch = 1;
    const q = attackPose(opt.act, k, c, H, en2, 1);
    q.go = 1;
    pawn.position.set(0, 0, 0);
    pawn.quaternion.setFromAxisAngle(UP, vTurn);
    pawn.scale.setScalar(1);
    stand(q);
    if (opt.act === "knight" && en2 !== "topple") touch = 0.66;
    else touch = clamp(1 - apart(start.x / len, 0, start.z / len, len) / len, 0, 1);
    tm = clock(opt.act, k, H, en2, plan);
    thuds = attackPose(opt.act, k, 0, H, en2, touch).thuds;
  };
  const dressBits = () => {
    const it = stoneOf(opt.taken === "dark" ? "dark" : "white"),
      stone = it !== "crystal" && (kind === "mate" || STONE.has(opt.end));
    CH = stone ? crumbs(P) : P.chunks;
    const set = (P.sets ??= {}),
      parts = (set[stone ? it : "glass"] ??= stone
        ? CH.map((c) => {
            const m = new THREE.Mesh(c.geometry, [P.skin[it], raw[it]]);
            m.castShadow = m.receiveShadow = true;
            return m;
          })
        : P.bits);
    bits.clear();
    bits.add(...parts);
    grit.material = stone ? gravel[it] : shardMats[2];
    const b = pairs[3][1];
    b.clear();
    parts.forEach((m) => b.add(new THREE.Mesh(m.geometry, m.material)));
    const col = new THREE.Color(it === "dark" ? SMOKE : GLASS);
    shardMats.forEach((m) => m.userData.crystal.body.value.copy(col));
    pawnX.material.userData.crystal.body.value.copy(col);
  };
  // a pool of light on the square under each piece that takes part
  const pools = Array.from({ length: 9 }, () => {
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(1, 1),
      new THREE.MeshBasicMaterial({
        map: dot,
        transparent: true,
        depthWrite: false,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        color: "#9fd8cf",
      }),
    );
    m.rotation.x = -Math.PI / 2;
    m.renderOrder = 2;
    m.visible = false;
    world.add(m);
    return m;
  });
  // a checkmate: reads the position, picks the camera's side and lays out which square goes when
  const beginMate = (white) => {
    const M = scene3,
      K = spot(M.king),
      F = spot(M.from),
      S1 = spot(M.to);
    uA = M.hero.u;
    uP = M.king.u;
    uX = M.prey?.u || null;
    [uA, uP].forEach((u) => place(u, u.at.clone(), false));
    if (uX) place(uX, S1);
    body = body2 = null;
    shake = lift = 0;
    T = g = 0;
    touch = 1;
    ring.t = 9;
    ring.x = ring.z = 0;
    LAID.p.set(0, 0, 0);
    kIn.geometry = A.geo;
    kIn.userData.flex = A.flex;
    kIn.customDepthMaterial = A.depth;
    pawn.geometry = pawnX.geometry = P.geo;
    pawn.scale.setScalar(1);
    dressBits();
    if (!close) aimHome();
    const az = close ? bestSide(K, F, S1, A.H) : yaw,
      local = (p) => p.clone().sub(K).applyAxisAngle(UP, -az);
    arena.position.copy(K);
    arena.rotation.y = az;
    arena.updateMatrixWorld(true);
    start.copy(local(F));
    seat.copy(local(S1));
    const go = seat.clone().sub(start),
      dist = go.length();
    len = Math.hypot(start.x, start.z) || 1;
    REACH.go = REACH.back = 1;
    const face1 = opt.act === "knight" ? Math.atan2(seat.z, -seat.x) : Math.atan2(-go.z, go.x);
    turn0 = face1;
    vTurn = yawOf(uP) - az;
    LAID.q.setFromAxisAngle(UP, vTurn);
    const at = new Map();
    units.forEach((u) => {
      if (u.on && u !== uX) at.set(u.at.x + "," + u.at.z, u);
    });
    const cast = M.cast.map((m) => (m === M.hero ? S1 : spot(m)));
    cells.forEach((c) => {
      c.x = c.wx - K.x;
      c.z = c.wz - K.z;
      c.at = 1e9;
      c.glass = false;
      c.front = c.x * Math.sin(az) + c.z * Math.cos(az);
      c.u = at.get(c.wx + "," + c.wz) || null;
      c.seat = c.wx === S1.x && c.wz === S1.z;
      c.stay = !white && cast.some((p) => p.x === c.wx && p.z === c.wz);
      c.by = null;
    });
    M.ring.forEach((q) => {
      const p = spot(q),
        c = cells.find((c) => c.wx === p.x && c.wz === p.z);
      c.by = q.by;
      if (c.seat) c.by = [...q.by, M.hero];
    });
    const late = uX && close ? 0.35 : 0,
      high = close ? TRAP.high : 1.0,
      eyes = !close
        ? [home.p.clone()]
        : [0.19, 0.25].map(
            (el) => fit([...tall(K, H + 0.1), ...side(K, az, 0.95, 0, 2.6)], az + 0.06, el, 36).p,
          );
    plan = { high };
    plan = white
      ? cage(cells, (c) => eyes.some((e) => walled(c, e, K)), late, !close, H, high)
      : quake(cells, rng(12), late, !close);
    if (white === false) breakPillar(cells.find((c) => !c.x && !c.z));
    plan.start = close ? PLAY.mate.start : 0.06;
    plan.fast = !close;
    plan.dist = dist;
    plan.move = moveTime(dist) * (close ? 1 : 0.8);
    aside = opt.act === "knight" ? [] : squeeze(F, S1, A.foot, [uA, uP, uX]);
    plan.spin = wrap(yawOf(uA) - az - face1);
    if (uX) {
      const type = uX.type,
        it = stoneOf(uX.side),
        ch = (far[type].debris ??= shatter(far[type].geo, 20, 6).map((c) => ({
          ...c,
          radius: c.radius * 0.8,
        })));
      plan.crumbs = ch;
      debris.clear();
      ch.forEach((c, i) => {
        const m = new THREE.Mesh(
          c.geometry,
          it === "crystal"
            ? shardMats[i % 5]
            : [far[type][it === "dark" ? "dark" : "marble"], raw[it]],
        );
        m.castShadow = true;
        debris.add(m);
      });
      debris.position.copy(seat);
      debris.rotation.y = Math.atan2(-go.z, go.x);
      let u = TRAP.wind;
      while (
        u < TRAP.wind + plan.move &&
        (1 - matePose(opt.act, u, plan.move).m) * dist > (opt.act === "knight" ? 0.3 : 0.62)
      )
        u += 1 / 240;
      plan.hit = u;
    }
    tm = clock(opt.act, "mate", H, "mate", plan);
    thuds = [
      tm.c,
      ...(white ? plan.order.map((c) => tm.c + c.at + 0.4) : []),
      ...(white ? [tm.c + plan.thud] : []),
    ];
  };
  // everything that is not a capture or a checkmate has its own file. It borrows the tools of this board
  let glint = null;
  const mo = makeMoments({
    world,
    mirror,
    units,
    place,
    far,
    near,
    live,
    cells,
    GLASS,
    MILK,
    showy,
    light,
    crumbs,
    shardMats,
    raw,
    burst,
    pic,
    fit,
    tall,
    side,
    spot,
    stoneOf,
    yawOf,
    alive,
    own,
    rng,
    pools,
    make,
    squeeze,
    view: () => [yaw, tilt],
    closeup: () => (plan?.near ? 1 : 0),
    pillars: (on, o) => {
      columns.visible = on;
      face.visible = mirror.visible = !on;
      face.material.opacity = o;
      if (on)
        cells.forEach((q) => {
          q.m.visible = true;
          q.m.material = stone6;
          q.m.scale.set(1, 0.07, 1);
          q.m.position.set(q.wx, 0, q.wz);
          q.m.rotation.set(0, 0, 0);
        });
    },
    tint: (who) => {
      const col = new THREE.Color(stoneOf(who) === "dark" ? SMOKE : GLASS);
      shardMats.forEach((m) => m.userData.crystal.body.value.copy(col));
    },
    glow: (lit, w, p, size) => {
      glint = { lit, w, p, size };
    },
  });
  const beginMoment = (J) => {
    table.material.depthWrite = true;
    arena.position.set(0, 0, 0);
    arena.rotation.y = 0;
    [
      knight,
      pawn,
      pawnX,
      bits,
      grit,
      motes,
      wash,
      sK,
      sP,
      flash,
      ...streaks,
      ...ripples,
      ...ring.puffs,
    ].forEach((o) => {
      o.visible = false;
    });
    uA = uP = uX = null;
    body = null;
    shake = 0;
    T = g = 0;
    ring.t = 9;
    thuds = [];
    plan = mo.begin(J, close);
    plan.start = plan.from;
    tm = { total: plan.total, Tc: plan.from, Tb: plan.from, plan, sp: () => 1 };
  };
  const tell = (t0, t1) => {
    if (kind === "moment") {
      for (const [t, a, b] of plan.say || []) if (t0 < t && t1 >= t) onSay(a, b);
      return;
    }
    if (kind === "mate") {
      const t = tm.Tb + (plan.cage ? (plan.fast ? 0.55 : 1.9) : plan.fast ? 0.75 : 2.1);
      if (t0 < t && t1 >= t)
        onSay((opt.taken === "dark" ? "White" : "Black") + " wins", "Checkmate");
    }
  };
  // ---------- playing. One thing at a time: run() answers when it is over, or was skipped
  let ended = false, // the last picture of a game that is over stays until something else is shown
    after = null, // where everyone stands when this is over
    over = null;
  const finish = () => {
    cancelAnimationFrame(raf);
    raf = 0;
    worst = spent;
    if (kind === "mate" || plan?.hold) {
      while (T < tm.total) advance(1 / 60);
      T = tm.total;
      ended = true;
      shake = 0;
      draw();
    } else rest();
    if (slow > 24) sharp = Math.max(1, sharp - 0.35);
    still();
    onState("idle");
    const done = over;
    over = null;
    done?.();
  };
  // nothing is happening: everyone on their squares
  const rest = () => {
    cancelAnimationFrame(raf);
    raf = 0;
    ended = false;
    kind = plan = scene3 = null;
    body = null;
    shake = 0;
    if (after) settle(after);
    draw();
    if (moving) still();
  };
  const run = (J, view) => {
    const ends = J.do === "mate" ? ["mate", view !== "quick"] : null,
      shot = J.do === "take" ? levelFor(unitAt(J.to)?.type ?? "pawn", view) : null;
    after = J.after;
    if (ends) begin(J, ...ends);
    else if (shot) begin(J, shot.level, shot.close);
    else begin(J, "moment", view !== "quick" && !MOMENTS[J.do].both);
    last = performance.now();
    drawn = 0;
    spent = 0;
    slow = 16;
    onState("busy");
    stir();
    draw();
    raf = requestAnimationFrame(tick);
  };
  // the finer models that this needs
  const needs = (J) => {
    if (J.do === "take") return [unitAt(J.from)?.type, unitAt(J.to)?.type];
    if (J.do === "mate") return [unitAt(J.from)?.type, "king"];
    return mo.needs(J);
  };

  // ---------- what the player needs to see: the last move, the piece in hand, where it can go
  // the colors are those of the flat board's marks (--board-legal and the others in styles.css)
  const paints = {
      move: ["#00cad7", 0.36, 0.95],
      attack: ["#ffa53d", 0.36, 0.95],
      castle: ["#ff9a2b", 0.44, 1],
      capture: ["#ff4147", 0.98, 0.95],
      last: ["#a9d6bd", 0.985, 0.26],
      taken: ["#ff3a42", 0.985, 0.5],
      hand: ["#e8f4ff", 0.985, 0.42],
      check: ["#ff6b57", 1.5, 0.8],
    },
    shapes = {
      disc: pic(128, 128, (x, w) => {
        const g = x.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
        g.addColorStop(0, "rgba(255,255,255,1)");
        g.addColorStop(0.74, "rgba(255,255,255,.95)");
        g.addColorStop(0.86, "rgba(255,255,255,.35)");
        g.addColorStop(1, "rgba(255,255,255,0)");
        x.fillStyle = g;
        x.fillRect(0, 0, w, w);
      }),
      ring: pic(256, 256, (x, w) => {
        x.strokeStyle = "rgba(255,255,255,1)";
        x.lineWidth = w * 0.075;
        x.beginPath();
        x.arc(w / 2, w / 2, w * 0.44, 0, 7);
        x.stroke();
      }),
      pane: pic(128, 128, (x, w) => {
        const g = x.createRadialGradient(w / 2, w / 2, w * 0.1, w / 2, w / 2, w * 0.72);
        g.addColorStop(0, "rgba(255,255,255,.62)");
        g.addColorStop(1, "rgba(255,255,255,1)");
        x.fillStyle = g;
        x.fillRect(0, 0, w, w);
      }),
    },
    shapeOf = {
      move: "disc",
      attack: "disc",
      castle: "disc",
      capture: "ring",
      last: "pane",
      taken: "pane",
      hand: "pane",
    },
    plate = new THREE.PlaneGeometry(1, 1),
    signPaints = {},
    signs = new THREE.Group();
  world.add(signs);
  let shown = { last: [], taken: [], targets: [], hand: null, check: null, quiet: false };
  // through: the same sign, faintly, where a piece stands in front of it
  // quiet: someone only looks at where a piece could go
  const paintOf = (what, through, quiet) =>
    (signPaints[what + through + quiet] ??= new THREE.MeshBasicMaterial({
      map: what === "check" ? dot : shapes[shapeOf[what]],
      color: paints[what][0],
      opacity: paints[what][2] * (through ? 0.3 : 1) * (quiet ? 0.5 : 1),
      transparent: true,
      depthWrite: false,
      toneMapped: false,
      depthFunc: through ? THREE.GreaterDepth : THREE.LessEqualDepth,
    }));
  const sign = (what, m, i = 0) => {
    for (const through of what === "last" || what === "taken" || what === "check" ? [false] : [false, true]) {
      const o = new THREE.Mesh(plate, paintOf(what, through, shown.quiet && what !== "last" && what !== "taken" && what !== "check"));
      o.rotation.x = -Math.PI / 2;
      o.scale.setScalar(paints[what][1]);
      o.position.copy(spot(m)).setY(0.012 + i * 0.002);
      o.renderOrder = through ? 30 : 3 + i;
      signs.add(o);
    }
  };
  const glimmer = () => {
    signs.visible = !kind && !ended;
  };
  const show = (what) => {
    shown = { ...shown, ...what };
    signs.clear();
    shown.last.forEach((m) => sign("last", m));
    shown.taken.forEach((m) => sign("taken", m));
    if (shown.check) sign("check", shown.check, 1);
    if (shown.hand) sign("hand", shown.hand, 1);
    shown.targets.forEach((m) => sign(m.kind, m, 2));
    if (!raf) draw();
  };
  // which square is under this point of the picture (0 to 1 from the left and from the top), and which piece
  const caster = new THREE.Raycaster(),
    floor = new THREE.Plane(UP, 0);
  const pick = (x, y) => {
    caster.setFromCamera(new THREE.Vector2(x * 2 - 1, 1 - y * 2), cam);
    const p = caster.ray.intersectPlane(floor, V()),
      square =
        p && Math.abs(p.x) < 4 && Math.abs(p.z) < 4
          ? { f: Math.floor(p.x + 4), r: Math.floor(4 - p.z) }
          : null,
      men = units.filter((u) => u.on),
      hit = caster.intersectObjects(
        men.map((u) => u.m),
        false,
      )[0],
      u = hit && men.find((u) => u.m === hit.object);
    return {
      square,
      piece: u ? { f: Math.round(u.at.x + 3.5), r: Math.round(3.5 - u.at.z) } : null,
    };
  };

  const tick = (now) => {
    raf = 0;
    const dt = Math.min(0.05, (now - last) / 1000 || 0);
    if (drawn++ > 2) {
      slow = slow * 0.92 + (now - last) * 0.08;
      spent = Math.max(spent, now - last);
    }
    last = now;
    advance(dt);
    if (T >= tm.total) return finish();
    draw();
    raf = requestAnimationFrame(tick);
  };
  let dead = false,
    front = 0,
    goal = [0, 0, 1, 0, 0], // yaw, tilt, wide, midX, midZ
    spin = 0,
    spun = 0;
  const swing = (now) => {
    spin = 0;
    const k = 1 - Math.exp(-Math.min(0.05, Math.max(0.001, (now - spun) / 1000)) * 20);
    spun = now;
    const from = [yaw, tilt, wide, midX, midZ],
      near = goal.reduce((sum, to, i) => sum + Math.abs(to - from[i]), 0) < 0.0015;
    [yaw, tilt, wide, midX, midZ] = near ? goal : goal.map((to, i) => from[i] + (to - from[i]) * k);
    if (!raf) draw();
    if (!near) spin = requestAnimationFrame(swing);
    else if (!raf) still();
  };
  // look there: gliding, or at once
  const look = (to, soft) => {
    goal = to;
    if (soft) {
      if (!spin) {
        stir();
        spun = performance.now();
        spin = requestAnimationFrame(swing);
      }
      return;
    }
    cancelAnimationFrame(spin);
    spin = 0;
    [yaw, tilt, wide, midX, midZ] = goal;
    if (!raf) draw();
    if (moving && !raf) still();
  };
  // the phone can take the picture away when it runs short: draw it again as soon as it comes back, a little lighter
  canvas.addEventListener?.("webglcontextlost", (e) => {
    e.preventDefault();
    gone = true;
    cancelAnimationFrame(raf);
    raf = 0;
    onState("lost");
  });
  canvas.addEventListener?.("webglcontextrestored", () => {
    gone = false;
    sharp = 1;
    MOST = 9e5;
    key.shadow.map?.dispose();
    key.shadow.map = null;
    key.shadow.mapSize.set(1024, 1024);
    relight();
    rest();
    if (W) gl.setSize(W, Hh, false);
    draw();
    onState("back");
    const done = over;
    over = null;
    done?.();
  });
  const api = {
    fine,
    // the finer models, one after the other, so that the board stays quick meanwhile
    all: () =>
      ["pawn", "knight", "bishop", "queen", "rook", "king"].reduce(
        (p, t) => p.then(() => (dead ? null : fine(t))),
        Promise.resolve(),
      ),
    // these men, at once
    put(men) {
      after = men;
      onSay(null);
      rest();
      const done = over;
      over = null;
      done?.();
    },
    ready: (J) => needs(J).every((t) => near[t]),
    fetch: (J) => Promise.all(needs(J).map(fine)),
    run: (J, view) =>
      new Promise((done) => {
        over = done;
        run(J, view);
      }),
    skip() {
      if (kind && !ended) finish();
    },
    show,
    pick,
    get playing() {
      return ended ? null : kind;
    },
    get closeup() {
      return !ended && !!kind && (kind === "moment" ? !!plan?.near : close);
    },
    // which way the player looks: 0 from White's side, half a turn from Black's
    front(a) {
      front = a;
      look([a, clamp(0, LOW - level(), HIGH - level()), 1, 0, 0]);
    },
    get turned() {
      return Math.abs(Math.sin((goal[0] - front) / 2)) * 2 + Math.abs(goal[1]) > 0.02;
    },
    get above() {
      return level() + goal[1] > HIGH - 0.03;
    },
    get top() {
      return HIGH - level();
    },
    step(dt) {
      advance(dt);
      draw();
      return T < tm.total;
    },
    get now() {
      return { T, g, tm, kind };
    },
    straighten() {
      const a = front + Math.round((goal[0] - front) / (2 * Math.PI)) * 2 * Math.PI;
      look([a, clamp(0, LOW - level(), HIGH - level()), 1, 0, 0], true);
    },
    turn(a, b, soft) {
      look([a, clamp(b, LOW - level(), HIGH - level()), ...goal.slice(2)], soft);
    },
    // two fingers, or a wheel: `by` times larger, while what was under one point of the picture goes to the other (0 to 1)
    pinch(by, x0, y0, x1 = x0, y1 = y0) {
      if (!W) return;
      const [a, b, q0, mx, mz] = goal,
        F = stance(a, b),
        q = clamp(q0 / by, closest(), 1),
        room = EDGE * (1 - q), // the edge of the board is never further in than when all of it shows
        p = under(F, q0, x0, y0).sub(under(F, q, x1, y1));
      look([a, b, q, clamp(mx + p.x, -room, room), clamp(mz + p.z, -room, room)], true);
    },
    whole() {
      look([goal[0], goal[1], 1, 0, 0], true);
    },
    get closer() {
      return goal[2] < 0.98;
    },
    get view() {
      return [goal[0], goal[1]];
    },
    size(w, h) {
      if (!w || !h) return;
      if (w === W && h === Hh) return;
      W = w;
      Hh = h;
      gl.setPixelRatio(fineness());
      gl.setSize(w, h, false);
      if (!raf) draw();
    },
    // for the checks: this moment of it, as a still picture
    at(J, view, t) {
      run(J, view);
      cancelAnimationFrame(raf);
      raf = 0;
      const end = typeof t === "function" ? t(tm) : t;
      while (T < Math.min(end, tm.total)) advance(Math.min(1 / 60, end - T + 1e-6));
      draw();
      return tm;
    },
    dispose() {
      dead = true;
      clearTimeout(settling);
      cancelAnimationFrame(raf);
      cancelAnimationFrame(spin);
      raf = spin = 0;
      gone = true;
      over = null;
      scene.traverse((o) => {
        o.geometry?.dispose();
        for (const m of [o.material].flat()) {
          if (!m) continue;
          for (const k of ["map", "normalMap", "roughnessMap"]) m[k]?.dispose();
          m.dispose();
        }
      });
      for (const P of [...Object.values(far), ...Object.values(near)]) P.geo.dispose();
      scene.environment?.dispose();
      key.shadow.map?.dispose();
      gl.dispose();
      gl.forceContextLoss?.();
    },
    stats: () => ({
      ms: +slow.toFixed(1),
      worst: +worst.toFixed(1),
      ratio: gl.getPixelRatio(),
      triangles: gl.info.render.triangles,
      calls: gl.info.render.calls,
    }),
    inside: () => ({ CH, knight, kIn, pawn, bits, live, A, P, arena, units, cam, opt, plan, tm }),
  };
  // every finish on the board gets ready beside the page, not in its way
  await prepared(scene);
  calm();
  return api;
}

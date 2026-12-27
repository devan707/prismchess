// moments.js: everything that is not a capture or a checkmate. Check, castling, en passant, promotion, a draw, resigning, running out of time, and the start.
// Each one is a single timeline in seconds. On the board it plays from the normal view, quickly. Cinematic plays the same timeline slowly and moves the camera in.
// c: the tools of the board (see board3d.js)
import * as THREE from "three";
import { ss, mix, clamp, launch, step } from "./motion.js";
import { crystalMaterial, cutStone } from "./crystal.js";

const V = (...a) => new THREE.Vector3(...a),
  UP = V(0, 1, 0);
// both: the same from either view, always on the board. needs: finer models to fetch first. rate: how much faster it plays on the board
export const MOMENTS = {
  start: { both: true, time: 2.2, rate: 1.2, needs: [] },
  move: { both: true, time: 0.5, rate: 1, needs: [] },
  swap: { both: true, time: 0.62, rate: 1, needs: [] },
  check: { both: true, time: 1.65, rate: 1.35, needs: [] },
  castle: { both: true, time: 1.9, rate: 1.3, needs: [] },
  passant: { both: true, time: 3.0, rate: 1.25, needs: ["pawn"] },
  promote: { time: 4.4, rate: 1.9, needs: ["pawn"] },
  draw: { time: 6.4, rate: 2.6, needs: ["king"] },
  resign: { time: 4.0, rate: 2.0, needs: ["king"] },
  timeout: { time: 5.0, rate: 2.4, needs: ["king"] },
};
const TURN = 2 * Math.PI,
  wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)),
  ease = (q) => q * q * (3 - 2 * q);

export function makeMoments(c) {
  const {
    world,
    units,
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
  } = c;
  const fx = new THREE.Group();
  world.add(fx);
  fx.visible = false;
  // ---------- light
  const add = (map, color = "#ffffff") =>
    new THREE.MeshBasicMaterial({
      map,
      color,
      transparent: true,
      depthWrite: false,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });
  const ray = pic(128, 32, (x, w, h) => {
    const m = x.createImageData(w, h);
    for (let i = 0; i < w * h; i++) {
      const X = (i % w) / w,
        Y = (((i / w) | 0) / (h - 1)) * 2 - 1;
      m.data.set(
        [
          255,
          255,
          255,
          255 * Math.exp(-Y * Y * 9) * Math.pow(ss(0, 0.75, X), 1.4) * ss(1, 0.94, X),
        ],
        i * 4,
      );
    }
    x.putImageData(m, 0, 0);
  });
  const beams = [0, 1, 0, 1].map((i) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), add(ray, i ? "#ffd9c9" : "#fff4ee"));
    m.geometry.translate(0.5, 0, 0);
    m.renderOrder = 6;
    fx.add(m);
    return m;
  });
  const pillar = pic(256, 128, (x, w, h) => {
    const m = x.createImageData(w, h),
      C = MILK.map((q) => new THREE.Color(q).convertLinearToSRGB());
    for (let i = 0; i < w * h; i++) {
      const X = ((i % w) / w) * C.length,
        Y = 1 - ((i / w) | 0) / h,
        a = C[Math.floor(X) % C.length],
        b = C[(Math.floor(X) + 1) % C.length],
        t = ease(X % 1);
      m.data.set(
        [
          mix(a.r, b.r, t) * 255,
          mix(a.g, b.g, t) * 255,
          mix(a.b, b.b, t) * 255,
          255 * Math.pow(1 - Y, 1.7) * (0.72 + 0.28 * Math.sin(X * 9)),
        ],
        i * 4,
      );
    }
    x.putImageData(m, 0, 0);
  });
  const shafts = [0.4, 0.3].map((r, i) => {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(r * 1.25, r, 1, 28, 1, true), add(pillar));
    m.geometry.translate(0, 0.5, 0);
    m.material.side = i ? THREE.DoubleSide : THREE.BackSide;
    m.rotation.y = i * 2;
    m.renderOrder = 6;
    fx.add(m);
    return m;
  });
  const disc = (f, extra) => {
    const t = pic(256, 256, (x, w) => {
      const g = x.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
      f(g);
      x.fillStyle = g;
      x.fillRect(0, 0, w, w);
    });
    t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(8, 8),
      new THREE.MeshBasicMaterial({
        map: t,
        transparent: true,
        depthWrite: false,
        opacity: 0,
        ...extra,
      }),
    );
    m.rotation.x = -Math.PI / 2;
    m.renderOrder = 1;
    fx.add(m);
    return m;
  };
  const spread = (m, x, z, s) => {
    const t = m.material.map;
    t.repeat.set(8 / s, 8 / s);
    t.offset.set(0.5 - (x + 4) / s, 0.5 - (4 - z) / s);
  }; // a round patch that grows over the board and stops at its edge
  const day = disc(
    (g) => {
      g.addColorStop(0, "rgba(255,250,244,1)");
      g.addColorStop(0.55, "rgba(226,232,240,.75)");
      g.addColorStop(0.85, "rgba(200,214,232,.25)");
      g.addColorStop(0.97, "rgba(200,214,232,0)");
      g.addColorStop(1, "rgba(200,214,232,0)");
    },
    { blending: THREE.AdditiveBlending },
  );
  const night = disc((g) => {
    g.addColorStop(0, "rgba(1,4,3,1)");
    g.addColorStop(0.6, "rgba(1,4,3,.8)");
    g.addColorStop(0.97, "rgba(1,4,3,0)");
    g.addColorStop(1, "rgba(1,4,3,0)");
  });
  const even = disc(
    (g) => {
      MILK.slice(0, 3).forEach((q, i) => g.addColorStop(i * 0.3, q + "d0"));
      g.addColorStop(0.97, "#b6c1f000");
      g.addColorStop(1, "#b6c1f000");
    },
    { blending: THREE.AdditiveBlending },
  );
  const spots = c.pools,
    pool = (i, p, y, o, color = "#9fd8cf", s = 2.1) => {
      const m = spots[i];
      m.visible = o > 0.01;
      m.position.set(p.x, y + 0.011, p.z);
      m.scale.setScalar(s);
      m.material.opacity = Math.min(1, o);
      m.material.color.set(color);
    };
  const bits = new THREE.Group(),
    extra = new THREE.Group();
  fx.add(bits, extra);

  // ---------- pieces
  const dress = (u, how = "plain") => {
    const N = near[u.type] || far[u.type],
      it = stoneOf(u.side),
      key = it + how,
      W = (N.wear ??= {});
    u.m.geometry = u.twin.geometry = N.geo;
    const f = how === "flex" && N.flex;
    const m = (W[key] ??=
      it === "crystal"
        ? (() => {
            const m = crystalMaterial({
              body: GLASS,
              seed: near[u.type] ? 0 : 0.2,
              ...(f ? { flex: f, live } : {}),
              ...(how === "cut" ? { cut: { value: new THREE.Vector2(-9, 9) } } : {}),
            });
            m.transparent = true;
            return m;
          })()
        : (() => {
            const src = (N.skin ? N.skin[it] : N[it]).clone();
            if (f) return showy(c.alive(src, f), it !== "dark");
            if (how === "cut") {
              const v = { value: new THREE.Vector2(-9, 9) };
              showy(src, it !== "dark");
              const t = src.userData.tint;
              cutStone(src, v);
              src.userData.tint = t;
              return src;
            }
            return showy(src, it !== "dark");
          })());
    if (f) {
      u.m.userData = { flex: f, live };
      u.m.customDepthMaterial = N.depth;
    }
    u.m.material = u.twin.material = m;
    u.N = N;
    light(m, 0, 0, 1);
    return m;
  };
  const cutOf = (m) => (m.userData.crystal?.cut || m.userData.cut).value;
  const q0 = new THREE.Quaternion(),
    set = (u, x, y, z, ry, tip) => {
      u.m.position.set(x, y, z);
      u.m.rotation.set(0, ry, 0);
      if (tip) u.m.quaternion.premultiply(tip);
      for (const k of ["position", "quaternion", "scale"]) u.twin[k].copy(u.m[k]);
      u.s.position.set(x, 0.006 + Math.max(0, c.lift?.(x, z) || 0), z);
      u.s.material.opacity = 0.62 * (1 - clamp(y * 0.8));
      const on = Math.abs(x) < 3.9 && Math.abs(z) < 3.9;
      u.s.visible = on;
      u.twin.visible = on;
    }; // over the edge there is no board to show its image
  const glide = (u, a, b, q, hop, ry) =>
    set(u, mix(a.x, b.x, q), 4 * hop * q * (1 - q), mix(a.z, b.z, q), ry);
  // a knight goes up first and across after, so that it clears whoever stands beside it
  const leap = (u, a, b, t, ry) => {
    const q = clamp(t),
      go = ss(0.16, 0.9, q);
    set(u, mix(a.x, b.x, go), 1.45 * Math.pow(4 * q * (1 - q), 0.75), mix(a.z, b.z, go), ry);
  };
  const tipTo = (dx, dz, a) => q0.setFromAxisAngle(V(dz, 0, -dx).normalize(), a); // leans towards (dx, dz)
  // lies down towards (dx, dz), turning on the edge of its own foot
  const laid = (u, at, ry, d, a, end) => {
    const g = Math.atan2(d.z, d.x) + ry,
      f = u.N.at ? u.N.at(u.N.H * 0.03, g) : u.N.foot,
      q = tipTo(d.x, d.z, a).clone(),
      pv = V(d.x * f, 0, d.z * f),
      p = pv.clone().negate().applyQuaternion(q).add(pv);
    set(u, at.x + p.x, p.y, at.z + p.z, ry, q);
    u.s.position.set(
      at.x + d.x * Math.sin(Math.min(a, 1.5)) * u.N.H * 0.5,
      0.006,
      at.z + d.z * Math.sin(Math.min(a, 1.5)) * u.N.H * 0.5,
    );
  };
  const rests = (u, ry, d) => {
    const N = u.N,
      g = Math.atan2(d.z, d.x) + ry;
    if (!N.at) return 1.6;
    const f = N.at(N.H * 0.03, g);
    let en = 9;
    for (let y = N.H * 0.25; y <= N.H; y += N.H / 90)
      en = Math.min(en, Math.atan2(y, N.at(y, g) - f));
    return en;
  };
  // the direction with the most empty board, sideways to the camera if it can be
  const roomy = (at, L, az, skip) => {
    let best = null,
      top = -99;
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * TURN,
        d = V(Math.cos(a), 0, Math.sin(a));
      let gap = 9;
      for (const u of units)
        if (u.on && u !== skip) {
          const w = V().subVectors(u.at, at),
            s = clamp(w.dot(d), 0, L),
            k = w.distanceTo(d.clone().multiplyScalar(s)) - far[u.type].foot - 0.3;
          gap = Math.min(gap, k);
        }
      const e = at.clone().addScaledVector(d, L);
      const edge = 4.3 - Math.max(Math.abs(e.x), Math.abs(e.z));
      const v =
        Math.min(gap, 0.25) * 6 +
        Math.min(edge, 0.1) * 8 +
        Math.abs(d.x * Math.cos(az) - d.z * Math.sin(az)) * 0.5;
      if (v > top) {
        top = v;
        best = d;
      }
    }
    return best;
  };
  const chunks = (u, parts, mats, at, ry) => {
    const g = new THREE.Group();
    parts.forEach((p, i) => {
      const m = new THREE.Mesh(p.geometry, mats[i % mats.length]);
      m.castShadow = true;
      g.add(m);
    });
    g.position.copy(at);
    g.rotation.y = ry;
    bits.add(g);
    return g;
  };
  const wreck = (parts, seed, blast, H, at, ry, skip) => {
    const b = launch(parts, c.rng(seed), blast, H),
      C = Math.cos(ry),
      S = Math.sin(ry);
    b.at = { x: 99, y: 0, z: 99, r: 0, h: 0 };
    b.posts = units
      .filter((u) => u.on && !skip.includes(u) && u.at.distanceTo(at) < 4)
      .map((u) => {
        const x = u.at.x - at.x,
          z = u.at.z - at.z;
        return { x: x * C - z * S, z: x * S + z * C, r: far[u.type].foot, h: far[u.type].H };
      });
    b.wall = [-99, 99, -99, 99];
    return b;
  };
  const strew = (g, b, k) =>
    g.children.forEach((m, i) => {
      const p = b[i];
      m.position.set(p.x, p.y, p.z);
      m.rotation.set(p.rx, p.ry, p.rz);
      m.scale.setScalar(Math.max(0.001, k));
    });

  let S = null,
    J = null, // what happens: see the list at the top of beats.ts
    id = null;
  const at = (m) => spot(m),
    on = (p) => units.find((u) => u.on && u.at.distanceTo(p) < 0.1),
    king = (s) => units.find((u) => u.on && u.type === "king" && u.side === s),
    other = (s) => (s === "white" ? "dark" : "white"),
    Name = (s) => (s === "white" ? "White" : "Black");
  const clear = () => {
    fx.visible = false;
    bits.clear();
    extra.clear();
    [...beams, ...shafts, day, night, even].forEach((m) => {
      m.visible = false;
      m.material.opacity = 0;
    });
    spots.forEach((m) => {
      m.visible = false;
      m.material.color.set("#9fd8cf");
    });
    units.forEach((u) => {
      if (!u.N) return;
      u.N = null;
      u.m.geometry = u.twin.geometry = far[u.type].geo;
      u.m.userData = {};
      u.m.customDepthMaterial = undefined;
      u.m.scale.setScalar(1);
      u.twin.scale.setScalar(1);
    });
    live.value.set(0, 0);
    S = null;
  };
  const others = (skip, dim) =>
    units.forEach((u) => {
      if (!u.on || skip.includes(u)) return;
      if (!u.N) {
        u.m.material = u.twin.material = c.own(u);
      }
      light(u.m.material, dim, 0, 1);
    });

  // ---------- the scenes. pose(t): where everything is at t seconds. step(d): things that fly. shots: where the camera goes, in the same seconds
  const SCENES = {
    start() {
      return {
        say: [[0.15, "White to move", ""]],
        pose(t) {
          const x = mix(-7, 7, ss(0, 1.7, t));
          fx.visible = true;
          day.visible = true;
          spread(day, x, 0, 6);
          day.material.opacity = 0.34 * ss(0, 0.3, t) * ss(1.8, 1.3, t);
        },
      };
    },
    move() {
      const u = on(at(J.from)),
        a = u.at.clone(),
        b = at(J.to),
        ry = yawOf(u),
        far2 = a.distanceTo(b),
        jump = u.type === "knight",
        aside = jump ? [] : c.squeeze(a, b, far[u.type].foot, [u]),
        time = 0.24 + 0.05 * Math.min(7, far2) + (jump ? 0.08 : 0);
      return {
        time: time + 0.04,
        thuds: [[time, 0.25, "move"]],
        pose(t) {
          fx.visible = true;
          if (jump) return leap(u, a, b, t / time, ry);
          const q = ss(0, time, t);
          glide(u, a, b, q, 0.05, ry);
          aside.forEach((s) => s.part(q * far2));
        },
      };
    },
    // a capture before the finer models have arrived: one piece goes in as the other goes down
    swap() {
      const u = on(at(J.from)),
        x = on(at(J.taken || J.to)),
        a = u.at.clone(),
        b = at(J.to),
        e = x.at.clone(),
        ry = yawOf(u),
        rx = yawOf(x),
        H = far[x.type].H,
        jump = u.type === "knight",
        cut = cutOf(dress(x, "cut"));
      return {
        thuds: [[0.34, 0.5, "capture"]],
        pose(t) {
          fx.visible = true;
          if (jump) leap(u, a, b, t / 0.42, ry);
          else glide(u, a, b, ss(0, 0.42, t), 0.35, ry);
          const y = -H * ss(0.16, 0.42, t);
          cut.x = -y;
          set(x, e.x, y, e.z, rx);
          x.m.visible = x.twin.visible = x.s.visible = y > -H + 0.01;
        },
      };
    },
    check() {
      const k = at(J.king),
        K = on(k),
        Qs = J.by.map((m) => on(at(m))),
        kr = yawOf(K),
        dir = V().subVectors(k, Qs[0].at).setY(0).normalize(),
        round = cells.filter((q) => Math.max(Math.abs(q.wx - k.x), Math.abs(q.wz - k.z)) < 1.5),
        riders = round.map((q) =>
          units.find((u) => u.on && Math.abs(u.at.x - q.wx) + Math.abs(u.at.z - q.wz) < 0.1),
        ),
        b = V(k.x, far[K.type].H * 0.62, k.z),
        lens = Qs.map((Q) => V(Q.at.x, far[Q.type].H * 0.7, Q.at.z).distanceTo(b));
      Qs.forEach((Q) => dress(Q));
      dress(K);
      beams.forEach((m, i) => {
        const Q = Qs[i >> 1];
        if (!Q) return;
        m.position.set(Q.at.x, far[Q.type].H * 0.7, Q.at.z);
        const x = V().subVectors(b, m.position).normalize(),
          z = i % 2 ? UP.clone() : V().crossVectors(x, UP).normalize(),
          y = V().crossVectors(z, x).normalize();
        m.quaternion.setFromRotationMatrix(
          new THREE.Matrix4().makeBasis(x, y, V().crossVectors(x, y)),
        );
      });
      return {
        say: [[0.37, "Check", ""]],
        thuds: [[0.35, 0.5, "check"]],
        pose(t0) {
          const t = t0 + 0.55;
          fx.visible = true;
          const grow = ss(0.66, 0.88, t),
            gone = ss(1.35, 0.95, t);
          beams.forEach((m, i) => {
            m.visible = grow > 0 && gone > 0 && i >> 1 < Qs.length;
            m.scale.set(Math.max(0.001, (lens[i >> 1] || 0) * grow), i % 2 ? 0.3 : 0.22, 1);
            m.material.opacity = (i % 2 ? 0.8 : 1) * gone;
          });
          const w = t - 0.88,
            hit = w > 0 ? Math.exp(-4.4 * w) * Math.cos(12 * w) * ss(0, 0.06, w) : 0,
            lean = 0.24 * hit,
            d = lean >= 0 ? dir : dir.clone().negate();
          laid(K, k, kr, d, Math.abs(lean));
          const swap = t > 0.55 && t < 1.95;
          c.pillars(
            swap,
            swap ? 1 : t <= 0.55 ? mix(0.86, 1, ss(0.2, 0.55, t)) : mix(1, 0.86, ss(1.95, 2.2, t)),
          );
          const e = w > 0 ? Math.exp(-3.0 * w) * ss(0, 0.05, w) * 0.055 : 0;
          round.forEach((q, i) => {
            const y = Math.sin(t * 52 + i * 2.1) * e;
            if (swap) q.m.position.y = y;
            const u = riders[i];
            if (u === K) {
              K.m.position.y += y;
            } else if (u) {
              u.m.position.set(q.wx, y, q.wz);
              u.twin.position.copy(u.m.position);
            }
          });
          light(K.m.material, 0, 0.9 * ss(0, 0.1, w) * ss(1.2, 0.3, w), 1);
          Qs.forEach((Q) => light(Q.m.material, 0, 0.6 * ss(0.4, 0.66, t) * ss(1.5, 0.9, t), 1));
          pool(
            0,
            k,
            0,
            w > 0 ? 0.62 * ss(0, 0.3, w) + 0.38 * Math.exp(-3 * w) : 0,
            "#ff9f8a",
            1.75,
          );
          Qs.forEach((Q, i) => pool(1 + i, Q.at, 0, 0.5 * ss(0.4, 0.66, t) * ss(1.7, 0.9, t)));
        },
      };
    },
    castle() {
      const long = J.to.f < J.from.f,
        K = on(at(J.from)),
        s = K.side,
        k0 = K.at.clone(),
        k1 = at(J.to),
        R = on(at(J.rookFrom)),
        r0 = R.at.clone(),
        r1 = at(J.rookTo),
        kr = yawOf(K),
        out = s === "white" ? 1 : -1;
      dress(K);
      dress(R);
      const T0 = long ? 0.92 : 0.78;
      return {
        time: long ? 2.05 : 1.85,
        thuds: [
          [0.62, 0.8, "move"],
          [0.3 + T0, 0.9, "move"],
        ],
        pose(t) {
          fx.visible = true;
          const q = ss(0.05, 0.62, t),
            w = t - 0.62;
          glide(K, k0, k1, q, 0.28, kr);
          const a = clamp((t - 0.3) / T0),
            e = ease(a),
            arc = Math.sin(e * Math.PI);
          set(
            R,
            mix(r0.x, r1.x, e),
            0.34 * Math.pow(arc, 0.8),
            r0.z + out * 1.06 * Math.pow(Math.max(0, arc), 0.5),
            kr + (long ? -1 : 1) * out * e * TURN * 0.5 * 2,
          ); // the rook goes round behind the king
          const done = t - 0.3 - T0;
          pool(0, k1, 0, 0.6 * ss(0, 0.15, done) * ss(0.8, 0.25, done));
          pool(1, r1, 0, 0.75 * ss(0, 0.1, done) * ss(0.8, 0.2, done));
          light(K.m.material, 0, 0.35 * ss(0, 0.15, done) * ss(0.8, 0.2, done), 1);
          light(R.m.material, 0, 0.45 * ss(0.3, 0.6, t) * ss(0.8, 0.2, done), 1);
        },
      };
    },
    passant() {
      const W = on(at(J.from)),
        D = on(at(J.taken)),
        w0 = W.at.clone(),
        w1 = at(J.to),
        d0 = at({ f: J.taken.f, r: D.side === "white" ? 1 : 6 }),
        d1 = D.at.clone(),
        wr = yawOf(W),
        dr = yawOf(D),
        N = near.pawn,
        H = N.H,
        it = stoneOf(D.side),
        y1 = H * 0.5;
      dress(W);
      const whole = dress(D),
        half = [0, 1].map((i) => {
          const v = { value: i ? new THREE.Vector2(y1, 9) : new THREE.Vector2(-9, y1) },
            mat =
              it === "crystal"
                ? crystalMaterial({ body: GLASS, cut: v })
                : cutStone(N.skin[it].clone(), v),
            m = new THREE.Mesh(N.geo, mat),
            g = new THREE.Group(),
            r = N.at(y1, 0),
            cap = new THREE.Mesh(
              new THREE.CircleGeometry(r * 0.98, 28),
              it === "crystal" ? new THREE.MeshBasicMaterial({ color: "#dfe6ea" }) : raw[it],
            );
          m.castShadow = true;
          cap.position.y = y1;
          cap.rotation.x = i ? Math.PI / 2 : -Math.PI / 2;
          g.add(m, cap);
          extra.add(g);
          return g;
        });
      const dir = V().subVectors(w1, w0).normalize(),
        parts = it === "crystal" ? N.chunks : crumbs(N),
        mats = it === "crystal" ? shardMats : [[N.skin[it], raw[it]]],
        heap = chunks(D, parts, mats, d1, dr);
      if (it === "crystal") c.tint(D.side);
      let b = null;
      beams.forEach((m, i) => {
        const x = dir.clone(),
          z = i ? UP.clone() : V().crossVectors(x, UP).normalize(),
          y = V().crossVectors(z, x).normalize();
        m.quaternion.setFromRotationMatrix(
          new THREE.Matrix4().makeBasis(x, y, V().crossVectors(x, y)),
        );
      });
      const HIT = 1.18,
        GO = 1.52;
      return {
        thuds: [
          [0.62, 0.4],
          [HIT, 0.9, "capture"],
          [1.45, 0.5],
          [GO, 0, D.side === "dark" ? "stone" : "glass"],
        ],
        step(d, t) {
          if (t > GO) {
            b ??= wreck(parts, 23, 0.62, H, d1, dr, [D, W]);
            step(b, d);
          }
        },
        pose(t) {
          fx.visible = true; // first the jump, played again as a faint streak
          const j = ss(0.1, 0.62, t),
            solid = ss(0.55, 0.8, t);
          glide(D, d0, d1, j, 0.62, dr);
          light(whole, 0, 0.7 * (1 - solid), mix(0.42, 1, solid));
          D.m.visible = D.twin.visible = D.s.visible = t < HIT;
          const q = ss(0.92, 1.45, t);
          glide(W, w0, w1, q, 0.1, wr);
          light(W.m.material, 0, 0.6 * ss(0.85, 1.0, t) * ss(1.9, 1.5, t), 1);
          const first = t < 0.85,
            sl = ss(0.98, HIT + 0.02, t),
            P0 = first
              ? V(d0.x, 0.5, d0.z)
              : V(w0.x, y1, w0.z)
                  .addScaledVector(dir, -0.15)
                  .add(V(d1.x - w0.x, 0, d1.z - w0.z).multiplyScalar(0.62)),
            len = first ? Math.max(0.001, Math.abs(d1.z - d0.z) * j) : Math.max(0.001, 1.9 * sl),
            o = first
              ? 0.75 * ss(0.1, 0.25, t) * ss(0.85, 0.55, t)
              : ss(0.98, 1.05, t) * ss(1.5, 1.22, t);
          beams.forEach((m, i) => {
            m.visible = o > 0.01 && i < 2;
            m.position.copy(P0);
            if (first) {
              const x = V(0, 0, Math.sign(d1.z - d0.z)),
                z = i ? UP.clone() : V().crossVectors(x, UP).normalize(),
                y = V().crossVectors(z, x).normalize();
              m.quaternion.setFromRotationMatrix(
                new THREE.Matrix4().makeBasis(x, y, V().crossVectors(x, y)),
              );
            } else {
              const x = dir.clone(),
                z = i ? UP.clone() : V().crossVectors(x, UP).normalize(),
                y = V().crossVectors(z, x).normalize();
              m.quaternion.setFromRotationMatrix(
                new THREE.Matrix4().makeBasis(x, y, V().crossVectors(x, y)),
              );
            }
            m.scale.set(len, first ? 0.5 : 0.2, 1);
            m.material.opacity = o;
          });
          const w = t - HIT,
            open = w >= 0 && t < GO;
          half.forEach((g, i) => {
            g.visible = open;
            const a = clamp(w / (GO - HIT)),
              k = a * a;
            g.position.set(
              d1.x + (i ? dir.x * k * 0.42 : -dir.x * k * 0.04),
              i ? 0.03 * ss(0, 0.2, a) - k * 0.34 : 0,
              d1.z + (i ? dir.z * k * 0.42 : -dir.z * k * 0.04),
            );
            g.rotation.set(0, dr, 0);
            if (i) g.quaternion.premultiply(tipTo(dir.x, dir.z, k * 0.95));
          });
          heap.visible = t >= GO && !!b;
          if (b) strew(heap, b, 1 - ss(GO + 0.75, GO + 1.35, t));
          pool(0, w1, 0, 0.5 * ss(1.3, 1.5, t) * ss(2.3, 1.7, t));
        },
      };
    },
    promote() {
      const W = on(at(J.from)),
        s = W.side,
        p0 = W.at.clone(),
        p1 = at(J.to),
        ry = yawOf(W),
        type = J.become,
        U = c.make(type, s),
        NP = near.pawn,
        it = stoneOf(s),
        size = { queen: 1.35, rook: 1.0, bishop: 0.95, knight: 1.05 }[type];
      dress(W);
      const mat = dress(U, "cut"),
        cut = cutOf(mat),
        H = U.N.H,
        parts = it === "crystal" ? NP.chunks : crumbs(NP),
        mats = it === "crystal" ? shardMats : [[NP.skin[it], raw[it]]],
        heap = chunks(W, parts, mats, p1, ry);
      if (it === "crystal") c.tint(s);
      let b = null;
      const CR = 0.75,
        GO = 1.55,
        UPT = { queen: 1.45, rook: 0.95, bishop: 1.05, knight: 0.85 }[type],
        az = c.view()[0] + 0.34;
      U.on = true;
      U.at.copy(p1);
      const wide = side(p1, az, 1.05, 0, 2.5);
      return {
        az,
        start: 1.1,
        thuds: [
          [0.55, 0.5, "move"],
          [GO, 1.1 * size, "promote"],
          ...(type === "knight" || type === "rook" ? [[GO + UPT, 1.2]] : []),
        ],
        time: GO + UPT + 1.4,
        step(d, t) {
          if (t > GO) {
            b ??= wreck(parts, 41, 0.95 * size, NP.H, p1, ry, [W, U]);
            step(b, d);
          }
        },
        shots: () => [
          [0, fit([...tall(p0, 1.4), ...wide], az, 0.26, 36)],
          [0.6, fit([...side(p1, az, 0.8, 0, 1.6)], az + 0.02, 0.22, 34)],
          [GO - 0.05, fit([...side(p1, az, 0.62, 0, 1.45)], az + 0.05, 0.2, 33)],
          [
            GO + UPT * (type === "knight" ? 0.42 : 0.8),
            fit(side(p1, az, 1.1, 0, H + (type === "knight" ? 1.35 : 0.5)), az + 0.1, 0.16, 36),
          ],
          [GO + UPT + 0.6, fit(side(p1, az, 0.95, 0, H + 0.15), az + 0.2, 0.17, 35)],
        ],
        pose(t) {
          fx.visible = true;
          glide(W, p0, p1, ss(0.05, 0.55, t), 0.06, ry);
          const cr = ss(CR, GO, t),
            w = t - GO,
            whole = t < CR;
          W.m.visible = W.twin.visible = whole;
          W.s.visible = t < GO;
          heap.visible = !whole;
          const lit = cr * (w > 0 ? Math.exp(-1.9 * w) : 1); // the pawn cracks: its pieces part a little and light comes through
          if (!whole && !b) {
            heap.children.forEach((m, i) => {
              const o = parts[i].center,
                k = cr * cr * 0.16 + Math.sin(t * 60 + i) * 0.004 * cr;
              m.position.set(o.x * (1 + k * 3), o.y * (1 + k * 0.5) + k * 0.1, o.z * (1 + k * 3));
              m.rotation.set(k * ((i % 3) - 1), 0, k * ((i % 2) - 0.5));
              m.scale.setScalar(1);
            });
          }
          if (b) strew(heap, b, 1 - ss(0.75, 1.5, w));
          burst.position.set(p1.x, 0.7, p1.z);
          c.glow(lit, w, p1, size);
          shafts.forEach((m, i) => {
            const o = ss(0.35, 1, cr) * (w > 0 ? ss(UPT + 0.7, UPT * 0.35, w) : 0.75);
            m.visible = o > 0.01;
            m.position.set(p1.x, 0, p1.z);
            m.rotation.y = i * 2 + t * (i ? -0.5 : 0.7);
            m.scale.set(
              1 + (i ? 0.1 : 0),
              (2.0 + 2.6 * size) * ss(0, 1, cr) * (w > 0 ? 1 : 0.55),
              1 + (i ? 0.1 : 0),
            );
            m.material.opacity = o * (i ? 0.11 : 0.62);
          });
          const e = clamp(w / UPT);
          U.m.visible = U.twin.visible = U.s.visible = w > 0;
          let y = 0,
            spin = 0;
          if (type === "knight") {
            const leap = 1.15;
            y =
              e < 1
                ? mix(-H, 0, ss(0, 0.22, e)) +
                  4 *
                    leap *
                    Math.max(0, (e - 0.12) / 0.88) *
                    (1 - (e - 0.12) / 0.88) *
                    (e > 0.12 ? 1 : 0)
                : 0;
            spin = (1 - ss(0.1, 0.92, e)) * -TURN;
          } else {
            const up = 1 - Math.pow(1 - e, 2.4),
              lip =
                type === "rook"
                  ? 0.2 * ss(0.55, 0.8, e) * (1 - ss(0.86, 1, e))
                  : 0.1 * Math.sin(e * Math.PI) * e;
            y = -H * (1 - up) + lip;
            spin = (1 - ss(0, 1, e)) * { queen: -TURN * 1.25, bishop: -TURN * 0.5, rook: 0 }[type];
          }
          cut.set(Math.max(-9, -y), 9);
          if (y >= 0) cut.x = -9;
          set(U, p1.x, y, p1.z, ry + spin);
          U.s.material.opacity = 0.62 * ss(0, 0.5, e) * (1 - clamp(y));
          light(mat, 0, w > 0 ? 1.1 * Math.exp((-1.6 * w) / UPT) : 0, 1);
          pool(
            0,
            p1,
            0,
            Math.min(1, lit * 0.7 + (w > 0 ? 0.35 * ss(UPT + 1.2, UPT, w) : 0)),
            "#f4e3ea",
            1.9 + 0.55 * size * lit,
          );
          others([W, U], 0.55 * c.closeup() * ss(0.2, 1.2, t));
        },
      };
    },
    draw() {
      const A = king("white"),
        B = king("dark"),
        a = A.at.clone(),
        b = B.at.clone(),
        m = a.clone().add(b).multiplyScalar(0.5),
        to = V().subVectors(b, a),
        far2 = to.length(),
        d = to.clone().normalize(),
        ra = yawOf(A),
        rb = yawOf(B),
        fa = Math.atan2(-d.z, d.x),
        fb = Math.atan2(d.z, -d.x);
      dress(A, "flex");
      dress(B, "flex");
      const along = Math.atan2(d.x, d.z),
        s1 = along + Math.PI / 2,
        s2 = along - Math.PI / 2,
        y0 = c.view()[0],
        az = Math.cos(s1 - y0) > Math.cos(s2 - y0) ? s1 : s2,
        both = [...side(a, az, 0.42, 0, 2.0), ...side(b, az, 0.42, 0, 2.0)];
      return {
        az,
        start: 1.2,
        hold: true,
        say: [[3.5, "Draw", J.why]],
        shots: () => [
          [0, fit(both, az + 0.1, 0.24, 36)],
          [1.0, fit(both, az + 0.04, 0.17, 35)],
          [2.7, fit(both, az - 0.04, 0.16, 34)],
          [4.6, fit([...both, ...side(m, az, 3.4, 0)], az - 0.02, 0.52, 38)],
          [6.4, fit(side(m, az, 3.8, 0, 1), az, 0.66, 38)],
        ],
        pose(t) {
          fx.visible = true;
          const turn = ss(0.1, 0.95, t),
            bow = ss(1.05, 1.65, t) * ss(3.0, 2.2, t);
          live.value.set(0.42 * bow, 0);
          for (const [u, p, r0, r1, e] of [
            [A, a, ra, fa, d],
            [B, b, rb, fb, d.clone().negate()],
          ]) {
            const r = r0 + wrap(r1 - r0) * turn,
              h = Math.abs(Math.sin(turn * Math.PI)) * 0.05;
            laid(u, p, r, e, 0.17 * bow);
            u.m.position.y += h;
            u.twin.position.y += h;
          }
          const g = ss(1.9, 3.6, t),
            one = ss(3.0, 4.2, t),
            size = mix(1.5, 15, g * g);
          day.visible = night.visible = g > 0;
          spread(day, a.x, a.z, size);
          spread(night, b.x, b.z, size);
          day.position.y = 0.013;
          night.position.y = 0.014;
          even.position.y = 0.015;
          day.material.opacity = 0.55 * ss(1.9, 2.4, t) * (1 - one);
          night.material.opacity = 0.82 * ss(1.9, 2.4, t) * (1 - one);
          even.visible = one > 0;
          spread(even, m.x, m.z, 15);
          even.material.opacity = 0.26 * one; // white's light and black's shadow meet and become one
          for (const u of units) {
            if (!u.on) continue;
            if (!u.N) u.m.material = u.twin.material = c.own(u);
            const white = u.side === "white",
              q = one,
              k = u === A || u === B;
            light(
              u.m.material,
              (white ? 0.3 : 0) * q + (k ? 0 : 0.35 * ss(0, 1, t) * (1 - one)),
              white ? 0.1 * q : 0.7 * q,
              1,
            );
          }
        },
      };
    },
    resign() {
      return lying(false);
    },
    timeout() {
      return lying(true);
    },
  };
  const lying = (clock) => {
    const w = other(J.side),
      K = king(J.side),
      k = K.at.clone(),
      ry = yawOf(K),
      y0 = c.view()[0];
    dress(K, clock ? "cut" : "plain");
    const mat = K.m.material,
      az = y0 + 0.3,
      d = roomy(k, K.N.H + 0.1, az, K),
      end = rests(K, ry, d),
      H = K.N.H;
    let shine = null,
      cut = null,
      low = null;
    if (clock) {
      cut = cutOf(mat);
      const it = stoneOf(K.side);
      low = { value: new THREE.Vector2(-9, 9) };
      const m2 =
        it === "crystal"
          ? crystalMaterial({ body: GLASS, cut: low })
          : (() => {
              const q = showy(K.N.skin[it].clone(), it !== "dark"),
                t = q.userData.tint;
              cutStone(q, low);
              q.userData.tint = t;
              return q;
            })();
      m2.transparent = true;
      shine = new THREE.Mesh(K.N.geo, m2);
      extra.add(shine);
    }
    const F0 = clock ? 2.25 : 0.55,
      LEN = clock ? 0.72 : 1.55,
      mid = k.clone().addScaledVector(d, H * 0.45);
    return {
      az,
      start: 1.1,
      hold: true,
      time: F0 + LEN + 1.7,
      say: [
        [
          F0 + LEN + (clock ? 0.05 : 0.1),
          `${Name(w)} wins`,
          clock ? `${Name(K.side)} ran out of time` : `${Name(K.side)} resigned`,
        ],
      ],
      thuds: clock
        ? [
            [F0 + LEN, 1.1, "stone"],
            [F0 + LEN + 0.26, 0.35],
          ]
        : [[F0 + LEN, 0.35, "move"]],
      shots: () => [
        [0, fit(side(k, az, 0.75, 0, H + 0.3), az, 0.22, 36)],
        [F0, fit(side(k, az, 0.62, 0, H + 0.12), az + 0.05, 0.17, 34)],
        [
          F0 + LEN,
          fit([...side(mid, az, 1.25, 0, 1.2), ...side(k, az, 0.5, 0, 1.2)], az + 0.1, 0.5, 35),
        ],
        [F0 + LEN + 1.7, fit(side(mid, az, 1.7, 0, 1.1), az + 0.16, 0.66, 36)],
      ],
      pose(t) {
        fx.visible = true;
        const u = t - F0,
          q = clamp(u / LEN);
        let a;
        if (clock) {
          a = end * q * q;
          const v = u - LEN;
          if (v > 0)
            a =
              end - 0.07 * Math.abs(Math.sin(Math.min(1, v / 0.26) * Math.PI)) * (v < 0.26 ? 1 : 0);
        } else {
          a = end * ss(0, 1, q) * mix(0.86, 1, q);
          const v = u - LEN;
          if (v > 0) a = end - 0.012 * Math.exp(-6 * v) * Math.abs(Math.sin(9 * v));
        }
        laid(K, k, ry, d, Math.max(0, a));
        const near = c.closeup();
        if (clock) {
          const on = ss(0, 0.4, t),
            h = mix(H + 0.05, -0.02, ss(0.55, 1.95, t));
          cut.set(h, 9);
          low.value.set(-9, h);
          shine.visible = h > 0;
          shine.position.copy(K.m.position);
          shine.quaternion.copy(K.m.quaternion);
          light(shine.material, 0, 1.25 * on, 1);
          light(mat, 0.92 * ss(0.5, 1.0, t), 0, 1);
          if (h <= 0) cut.set(-9, 9);
          pool(
            0,
            k,
            0,
            0.55 * on * ss(2.5, 1.6, t) + 0.5 * ss(1.0, 1.9, t) * ss(2.7, 2.0, t),
            "#f2e2c8",
            1.8 + 1.2 * ss(1.0, 2.6, t),
          );
        } else light(mat, 0.45 * ss(0.2, 2.2, t), 0, 1);
        others([K], 0.5 * near * ss(0, 1, t));
      },
    };
  };
  return {
    clear,
    get fxOn() {
      return fx.visible;
    },
    needs: (job) => [...MOMENTS[job.do].needs, ...(job.do === "promote" ? [job.become] : [])],
    begin(job, close) {
      J = job;
      id = job.do;
      const M = MOMENTS[id];
      S = SCENES[id]();
      const near = close && !M.both,
        rate = near ? 1 : M.rate * (job.hurry ? 1.3 : 1);
      S.rate = rate;
      S.from = near ? S.start : 0.01;
      S.time ??= M.time;
      S.total = S.from + S.time / rate + (near ? 1.6 : 0.01);
      S.az ??= 0;
      S.near = near;
      return S;
    },
    pose: (T) => S.pose(clamp((T - S.from) * S.rate, 0, S.time)),
    at: (T) => (T - S.from) * S.rate,
    step(d, T) {
      S.step?.(d * S.rate, (T - S.from) * S.rate);
    },
  };
}

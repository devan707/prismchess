// scene.js: one capture, three levels of drama. The models are swappable: see PIECES.
import * as THREE from 'three';
import { loadGLB } from './glb.js';
import { shatter, rng } from './shatter.js';
import { LEVELS, ENDS, knightPose, timeline, topple, launch, step, ss, mix, clamp, FLEX, ACT, flex, wizardPose, trebuchetPose, rolling } from './motion.js';
import { crystalMaterial, cutStone, FLEXGL } from './crystal.js';

// height in squares; turn = degrees that make the model face +x
const PIECES = { knight: { file: './knight_white.glb', height: 1.42, turn: 180 }, pawn: { file: './pawn_black.glb', height: 1.06, turn: 0 },
  wizard: { file: './wizard_white.glb', dark: './wizard_black.jpg', height: 1.66, turn: 90 },
  frame: { file: './trebuchet_frame_white.glb', dark: './trebuchet_frame_black.jpg', height: 1.25, turn: 0 }, arm: { file: './trebuchet_arm_white.glb', dark: './trebuchet_arm_black.jpg' } };

const TILT = .66, ZS = 1 / Math.sin(TILT);              // the game board is seen from a little above, squares still square
let FOG = null;
const FROM = new THREE.Vector3(-2, 0, 1), V = (...a) => new THREE.Vector3(...a);
const MILK = ['#f2b7a8', '#f1d2a4', '#b2dfca', '#b6c1f0', '#ebbad8'];
const PASTEL = ['#f3b3a4', '#f4d3a0', '#b4e2ca', '#b7c1f1', '#eebadb'];

export async function makeStage(canvas, onState = () => {}, onBytes = () => {}) {
  const gl = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  gl.toneMapping = THREE.ACESFilmicToneMapping; gl.shadowMap.enabled = true; gl.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene(), DARK = new THREE.Color('#040907'); FOG = scene.fog = new THREE.Fog(DARK, 6.5, 15);

  // ---------- light: a dark room with soft boxes, so polished stone has something to reflect
  { const room = new THREE.Scene(), box = (c, i, p, s) => { const m = new THREE.Mesh(new THREE.BoxGeometry(...s), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(i) })); m.position.set(...p); room.add(m); };
    room.background = new THREE.Color('#0b1512'); box('#f4f7ff', 4.2, [-5, 4, 4], [.2, 4, 5]); box('#fff4e6', 2.4, [4, 6, 1], [4, .2, 3]); box('#dfe6ff', 4, [5, 2, -5], [3, 5, .2]); box('#1d4535', 1.6, [0, -4, 0], [9, .2, 9]);
    const pm = new THREE.PMREMGenerator(gl); scene.environment = pm.fromScene(room, .035).texture; }
  const key = new THREE.DirectionalLight('#fff6ea', 1.9); key.position.set(-2.6, 5.2, 3.4); key.castShadow = true; key.shadow.mapSize.set(1024, 1024); key.shadow.radius = 5; key.shadow.bias = -.0006; key.shadow.normalBias = .02;
  Object.assign(key.shadow.camera, { left: -3.5, right: 3.5, top: 3.5, bottom: -3.5, near: 1, far: 12 });
  const rim = new THREE.DirectionalLight('#cfd8ff', 2.2); rim.position.set(3, 3, -5);
  const burst = new THREE.PointLight('#fff1f4', 0, 7, 1.6); burst.position.set(.1, .6, -.5);
  scene.add(key, rim, burst);

  // ---------- pictures made in code
  const pic = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
  const R = rng(41);
  const haze = pic(512, 512, (x, w) => { // pastel light seen through frosted glass: soft pools that melt together, no bands
    MILK.forEach((c, i) => { for (let k = 0; k < 3; k++) { const a = Math.PI * (1.08 - i * .29) + (R() - .5) * .3, d = w * (.10 + .07 * k), X = w / 2 + Math.cos(a) * d, Y = w / 2 - Math.sin(a) * d * .75, r = w * (.27 + .05 * k), g = x.createRadialGradient(X, Y, 0, X, Y, r); g.addColorStop(0, c + '80'); g.addColorStop(.5, c + '38'); g.addColorStop(1, c + '00'); x.fillStyle = g; x.fillRect(0, 0, w, w); } });
    const m = x.getImageData(0, 0, w, w), D = m.data; for (let i = 0; i < D.length; i += 4) { const X = i / 4 % w, Y = (i / 4 / w) | 0, r = Math.hypot(X / w - .5, Y / w - .5) * 2, n = (R() - .5) * 9; D[i + 3] *= Math.pow(Math.max(0, 1 - r), 1.35) * 1.5; D[i] += n; D[i + 1] += n; D[i + 2] += n; } x.putImageData(m, 0, 0); });
  const puff = pic(128, 128, (x, w) => { for (let i = 0; i < 26; i++) { const X = w * (.5 + (R() - .5) * .36), Y = w * (.5 + (R() - .5) * .36), r = w * (.1 + R() * .2), g = x.createRadialGradient(X, Y, 0, X, Y, r); g.addColorStop(0, 'rgba(255,255,255,.16)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, w, w); } });
  const grain = pic(256, 256, (x, w) => { x.fillStyle = '#b9b9b9'; x.fillRect(0, 0, w, w); for (let i = 0; i < 900; i++) { const X = R() * w, Y = R() * w, r = 3 + R() * R() * 34, l = R() < .5 ? 0 : 255; for (const a of [-w, 0, w]) for (const b of [-w, 0, w]) { const g = x.createRadialGradient(X + a, Y + b, 0, X + a, Y + b, r); g.addColorStop(0, `rgba(${l},${l},${l},.10)`); g.addColorStop(1, `rgba(${l},${l},${l},0)`); x.fillStyle = g; x.fillRect(X + a - r, Y + b - r, r * 2, r * 2); } } }); grain.wrapS = grain.wrapT = THREE.RepeatWrapping;
  const blob = pic(128, 128, (x, w) => { const g = x.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2); g.addColorStop(0, 'rgba(0,0,0,.85)'); g.addColorStop(.55, 'rgba(0,0,0,.4)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, w, w); });
  const stone = pic(1024, 1024, (x, w) => { const q = w / 4; for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { const l = (i + j) % 2, b = (R() - .5) * 5; x.fillStyle = l ? `rgb(${36 + b},${58 + b},${50 + b})` : `rgb(${13 + b},${19 + b},${18 + b})`; x.fillRect(i * q, j * q, q, q);
      x.strokeStyle = l ? 'rgba(190,210,204,.20)' : 'rgba(150,185,172,.13)'; for (let k = 0; k < 3; k++) { x.lineWidth = .6 + R() * 1.3; x.beginPath(); let X = i * q + R() * q, Y = j * q + R() * q; x.moveTo(X, Y); for (let s = 0; s < 6; s++) { X = clamp(X + (R() - .4) * 64, i * q, i * q + q); Y = clamp(Y + (R() - .4) * 64, j * q, j * q + q); x.lineTo(X, Y); } x.stroke(); }
      x.strokeStyle = 'rgba(0,0,0,.75)'; x.lineWidth = 5; x.strokeRect(i * q, j * q, q, q); x.strokeStyle = 'rgba(215,230,225,.07)'; x.lineWidth = 2; x.strokeRect(i * q + 5, j * q + 5, q - 10, q - 10); } });
  stone.wrapS = stone.wrapT = THREE.RepeatWrapping; stone.repeat.set(6, 6); stone.offset.set(.125, .125);

  // ---------- the cinematic floor: polished, with a true mirror image underneath
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(24, 24, 24, 24), new THREE.MeshLambertMaterial({ map: stone, transparent: true, opacity: .84 })); // no shine of its own: the shine is the mirror image, so the back light can't bleach it
  floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true;
  { const p = floor.geometry.attributes.position, c = new Float32Array(p.count * 4).fill(1); for (let i = 0; i < p.count; i++) c[i * 4 + 3] = 1 - ss(3.2, 8.5, Math.hypot(p.getX(i), p.getY(i))); floor.geometry.setAttribute('color', new THREE.BufferAttribute(c, 4)); floor.material.vertexColors = true; } // melts into the dark instead of ending in a line
  const glow = (t, s, o) => { const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, opacity: o, depthWrite: false, fog: false })); m.scale.setScalar(s); return m; };
  const wall = glow(pic(1024, 512, (x, w, h) => { // dark green stone, barely lit, like the loading screen
    x.fillStyle = '#050d0a'; x.fillRect(0, 0, w, h); const p = []; for (let i = 0; i <= 7; i++) for (let j = 0; j <= 4; j++) p.push([(i + (R() - .5) * .8) * w / 7, (j + (R() - .5) * .8) * h / 4]);
    for (let i = 0; i < 7; i++) for (let j = 0; j < 4; j++) { const a = p[i * 5 + j], b = p[i * 5 + 5 + j], c = p[i * 5 + 6 + j], d = p[i * 5 + 1 + j]; for (const t of [[a, b, c], [a, c, d]]) { const l = R(); x.fillStyle = `rgb(${5 + l * 7},${14 + l * 15},${11 + l * 12})`; x.strokeStyle = 'rgba(120,170,150,.10)'; x.lineWidth = 1.5; x.beginPath(); t.forEach(q => x.lineTo(...q)); x.closePath(); x.fill(); x.stroke(); } }
    const m = x.getImageData(0, 0, w, h), D = m.data; for (let i = 0; i < D.length; i += 4) { const r = Math.hypot((i / 4 % w) / w - .5, ((i / 4 / w) | 0) / h - .5) * 2; D[i + 3] *= 1 - ss(.35, 1, r); } x.putImageData(m, 0, 0); }), 1, 1); wall.renderOrder = -6;
  const back = glow(haze, 9, .2); back.position.set(2.5, 1.7, -7); back.renderOrder = -5;
  const near = glow(haze, 1, 0); near.position.set(0, .7, -.35); near.renderOrder = 5; near.material.blending = THREE.AdditiveBlending;
  const cine = new THREE.Group(); cine.add(floor, wall, back, near); scene.add(cine);

  // ---------- models
  const get = async ({ file, height, turn }) => {
    const { geo, mat } = await loadGLB(file, onBytes); geo.rotateY(turn * Math.PI / 180);
    geo.computeBoundingBox(); const b = geo.boundingBox, s = height / (b.max.y - b.min.y); geo.translate(0, -b.min.y, 0); geo.scale(s, s, s);
    let x0 = 9, x1 = -9, z0 = 9, z1 = -9; const P = geo.attributes.position; for (let i = 0; i < P.count; i++) if (P.getY(i) < height * .12) { x0 = Math.min(x0, P.getX(i)); x1 = Math.max(x1, P.getX(i)); z0 = Math.min(z0, P.getZ(i)); z1 = Math.max(z1, P.getZ(i)); }
    geo.translate(-(x0 + x1) / 2, 0, -(z0 + z1) / 2); geo.userData = { foot: (x1 - x0) / 2, height };
    return { geo, mat };
  };
  const [N, P, white, black] = await Promise.all([get(PIECES.knight), get(PIECES.pawn), new THREE.TextureLoader().loadAsync('./pawn_white.jpg'), new THREE.TextureLoader().loadAsync('./knight_black.jpg')]);
  const other = (m, t) => { t.flipY = false; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; const o = m.clone(); o.map = t; return o; }; // the other side has the same shape, so only its colours are loaded
  const mesh = (m, sh = 1) => { const o = new THREE.Mesh(m.geo, m.mat); o.castShadow = o.receiveShadow = !!sh; return o; };
  const H = PIECES.pawn.height, foot = P.geo.userData.foot, knight = new THREE.Group(), kIn = mesh(N), pawn = mesh(P); knight.add(kIn); knight.rotation.order = 'YXZ'; scene.add(knight, pawn);
  const live = { value: new THREE.Vector2() }, fx = FLEX.knight, alive = (m, fx = FLEX.knight, live_ = live) => { m.customProgramCacheKey = () => 'flex' + fx.y0 + fx.y1; m.onBeforeCompile = q => { q.uniforms.live = live_; // bends the neck in the graphics card, see flex() in motion.js
    q.vertexShader = q.vertexShader.replace('#include <common>', '#include <common>\n' + FLEXGL(fx)).replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n#ifndef DEPTH_PACKING\nobjectNormal = liveR(objectNormal, liveW(position));\n#endif').replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed = liveP(position);'); }; return m; };
  kIn.customDepthMaterial = alive(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking })); kIn.userData = { flex: fx, live }; // its shadow bends too
  // ---------- what each side is made of. Marble and dark stone come with the models; crystal is a material, so any piece can wear it
  const fray = { value: 0 }, cutV = { value: new THREE.Vector2(-9, 9) }, cutX = { value: new THREE.Vector2(-9, 9) }, whitePawn = other(P.mat, white), GLASS = '#a9b9ba', SMOKE = '#3c524a';
  const LOOK = {
    marble: { knight: alive(N.mat), pawn: cutStone(whitePawn.clone(), cutV, fray) }, dark: { knight: alive(other(N.mat, black)), pawn: cutStone(P.mat.clone(), cutV, fray) },
    crystal: { knight: crystalMaterial({ body: GLASS, flex: fx, live }), pawn: crystalMaterial({ body: GLASS, cut: cutV, fray, seed: .2 }) },
  };
  const boardCrystal = crystalMaterial({ body: GLASS, seed: .2 }), opt = { taken: 'crystal', white: 'crystal', end: 'shatter', act: 'knight' }; // taken: is the light or the dark pawn captured
  const pawnX = new THREE.Mesh(P.geo, crystalMaterial({ body: SMOKE, cut: cutX, seed: .2 })); scene.add(pawnX); // the crystal it turns into
  // shards: cut in a squashed space, so they come out long and sharp like broken glass
  const thin = new THREE.Matrix4().makeScale(1, .5, 1), chunks = shatter(P.geo.clone().applyMatrix4(thin), 38, 9).map(c => { c.geometry.applyMatrix4(thin.clone().invert()); c.geometry.computeBoundingSphere(); c.center.y *= 2; return { ...c, radius: c.geometry.boundingSphere.radius * .8 }; });
  const shardMats = [0, .18, .4, .62, .8].map(seed => crystalMaterial({ body: GLASS, clear: .5, seed, facet: 0 })), fxg = new THREE.Group(), bits = new THREE.Group(); scene.add(fxg); fxg.add(bits);
  chunks.forEach((c, i) => bits.add(new THREE.Mesh(c.geometry, shardMats[i % 5])));
  const grit = new THREE.InstancedMesh(new THREE.TetrahedronGeometry(.026), shardMats[2], 80); grit.frustumCulled = false; fxg.add(grit);
  const flatPic = (t, n, tints) => Array.from({ length: n }, (_, i) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, opacity: 0, fog: false, blending: THREE.AdditiveBlending, color: tints ? tints[i % tints.length] : '#ffffff' })); m.rotation.x = -Math.PI / 2; m.renderOrder = 2; fxg.add(m); return m; });
  const streaks = flatPic(pic(256, 128, (x, w, h) => { const m = x.createImageData(w, h), C = MILK.map(c => new THREE.Color(c).convertLinearToSRGB()); for (let i = 0; i < w * h; i++) { const X = (i % w) / w, Y = ((i / w) | 0) / h - .5, p = X * (C.length - 1), a = Math.min(C.length - 2, p | 0), t = ss(0, 1, p - a), A = C[a], B = C[a + 1]; m.data.set([mix(A.r, B.r, t) * 255, mix(A.g, B.g, t) * 255, mix(A.b, B.b, t) * 255, 255 * Math.exp(-Y * Y * 16) * Math.pow(Math.sin(Math.PI * X), 1.6)], i * 4); } x.putImageData(m, 0, 0); }), 16); // the small soft rainbow a shard throws on the floor
  const ripples = flatPic(pic(256, 256, (x, w) => { const g = x.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2); for (const [a, o] of [[0, 0], [.62, 0], [.80, .55], [.86, .9], [.92, .4], [1, 0]]) g.addColorStop(a, `rgba(255,255,255,${o})`); x.fillStyle = g; x.fillRect(0, 0, w, w); }), 4, MILK), wash = flatPic(haze, 1)[0];
  const dot = pic(64, 64, (x, w) => { const g = x.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.25, 'rgba(255,255,255,.55)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, w, w); });
  const SP = 340, motes = new THREE.Points(new THREE.BufferGeometry(), new THREE.PointsMaterial({ map: dot, size: .13, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })), mp0 = [];
  motes.geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(SP * 3), 3)); motes.geometry.setAttribute('color', new THREE.BufferAttribute(new Float32Array(SP * 3), 3)); motes.frustumCulled = false; motes.renderOrder = 6; fxg.add(motes);
  { const r = rng(5), A = P.geo.attributes.position, C = MILK.map(c => new THREE.Color(c)); for (let i = 0; i < SP; i++) { const v = (r() * A.count) | 0, x = A.getX(v), y = A.getY(v), z = A.getZ(v), w = Math.atan2(z, x) + (r() - .5) * .5, up = (y / H - .35) * 1.3 + (r() - .3) * .9, s = 1.3 + r() * 4.6, h = ((w / 6.2832 + .5) * 5 + r() * .8) % 5, a = h | 0; mp0.push({ x, y, z, vx: Math.cos(w) * s, vy: up * s * .62 + .5, vz: Math.sin(w) * s, c: (c => c.multiply(c).multiplyScalar(1.25))(C[a].clone().lerp(C[(a + 1) % 5], h - a)), life: .9 + r() * 1.3, k: r() }); } }
  const ring = { t: 9, s: 0, puffs: Array.from({ length: 12 }, (_, i) => { const s = glow(puff, .4, 0); s.renderOrder = 4; s.material.rotation = i * 1.7; fxg.add(s); return s; }) }; // dust pushed out along the floor when the base lands
  const orb = glow(dot, .1, 0), halo = glow(haze, .1, 0); orb.renderOrder = halo.renderOrder = 7; for (const o of [halo, orb]) { o.material.blending = THREE.AdditiveBlending; o.visible = false; fxg.add(o); }
  const mirror = new THREE.Group(); mirror.scale.y = -1; const pairs = [knight, pawn, pawnX, bits, motes].map(o => { const c = o.clone(); mirror.add(c); return [o, c]; }); mirror.traverse(o => { o.castShadow = o.receiveShadow = false; }); cine.add(mirror);
  const follow = (a, b) => { b.visible = a.visible; b.position.copy(a.position); b.quaternion.copy(a.quaternion); b.scale.copy(a.scale); if (a.material) b.material = a.material; if (a.visible) for (let i = 0; i < a.children.length; i++) follow(a.children[i], b.children[i]); };
  // ---------- other attackers, loaded only when they are picked
  const cast = {}, build = {
    async wizard() {
      const [W, dark] = await Promise.all([get(PIECES.wizard), new THREE.TextureLoader().loadAsync(PIECES.wizard.dark)]), lv = { value: new THREE.Vector2() }, f = FLEX.wizard, grp = new THREE.Group(), body = mesh(W); grp.add(body); grp.rotation.order = 'YXZ';
      body.customDepthMaterial = alive(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }), f, lv); body.userData = { flex: f, live: lv };
      const look = { marble: alive(W.mat, f, lv), dark: alive(other(W.mat, dark), f, lv), crystal: crystalMaterial({ body: GLASS, flex: f, live: lv, seed: .55 }) };
      return { grp, foot: W.geo.userData.foot, at: V(-2.35, 0, .95), wear: k => { body.material = look[k]; }, live: lv, body };
    },
    async trebuchet() {
      const L = new THREE.TextureLoader(), [F, M, fd, ad] = await Promise.all([get(PIECES.frame), loadGLB(PIECES.arm.file, onBytes), L.loadAsync(PIECES.frame.dark), L.loadAsync(PIECES.arm.dark)]), grp = new THREE.Group(), arm = new THREE.Group();
      F.geo.scale(1, 1.12, 1); M.geo.translate(-.018, -.086, .052).scale(1.04, 1.04, 1.04); // the arm turns about its own axle hole
      const frame = mesh(F), beam = mesh(M), rg = new THREE.IcosahedronGeometry(1, 5), q = rg.attributes.position; // the stone: a ball, worn uneven
      for (let i = 0; i < q.count; i++) { const x = q.getX(i), y = q.getY(i), z = q.getZ(i), k = 1 + .05 * Math.sin(x * 3.1 + 1) * Math.cos(y * 2.7) + .035 * Math.sin(z * 5.3 + y * 4) + .018 * Math.sin(x * 11 + z * 9) * Math.sin(y * 10); q.setXYZ(i, x * k, y * k, z * k); } rg.computeVertexNormals();
      const rock = new THREE.Mesh(rg, F.mat); rock.castShadow = rock.receiveShadow = true; const stoneMat = c => new THREE.MeshStandardMaterial({ map: grain, color: c, roughness: .62, metalness: 0 });
      arm.add(beam); arm.position.set(0, 1.2537, 0); grp.add(frame, arm, rock); grp.rotation.order = 'YXZ';
      const look = { marble: [F.mat, M.mat, stoneMat('#e4dfd6')], dark: [other(F.mat, fd), other(M.mat, ad), stoneMat('#5c6b65')], crystal: [.3, .62, .1].map(seed => crystalMaterial({ body: GLASS, seed })) };
      return { grp, foot: F.geo.userData.foot, at: V(-2.75, 0, .75), wear: k => { [frame.material, beam.material, rock.material] = look[k]; }, arm, rock };
    },
  };
  const addCast = async name => { if (cast[name]) return; const c = await build[name](); scene.add(c.grp); const m = c.grp.clone(); m.traverse(o => { o.castShadow = o.receiveShadow = false; }); mirror.add(m); pairs.push([c.grp, m]); cast[name] = c; };
  const shade = o => { const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: blob, transparent: true, depthWrite: false, opacity: o, fog: false })); m.rotation.x = -Math.PI / 2; m.renderOrder = 1; return m; };
  const sN = shade(.8), sP = shade(.8); scene.add(sN, sP);

  // ---------- the game board, drawn once into a picture
  const whites = [], board = new THREE.Group(), tl = new THREE.TextureLoader(), sq = await Promise.all(['./dark.jpg', './light.jpg'].map(f => tl.loadAsync(f)));
  sq.forEach(t => { t.colorSpace = THREE.SRGBColorSpace; });
  for (let i = -5; i <= 5; i++) for (let j = -6; j <= 6; j++) { const m = new THREE.Mesh(new THREE.PlaneGeometry(1, ZS), new THREE.MeshBasicMaterial({ map: sq[(i + j) & 1], fog: false })); m.rotation.x = -Math.PI / 2; m.position.set(i, 0, j * ZS); board.add(m); }
  for (const [x, y, w] of [[-2, -1, 0], [1, 1, 0], [2, -1, 1], [-1, 1, 0], [0, -2, 1], [-2, -2, 1], [2, 2, 0], [-3, 1, 0], [3, -2, 1], [-3, -2, 1], [3, 1, 0], [-1, 3, 0], [1, 3, 0], [1, -3, 1]]) { const m = mesh(P, 0), s = shade(.7); if (w) whites.push(m); m.position.set(x, 0, -y * ZS + .3 * ZS); s.position.set(x, .01, -y * ZS + .3 * ZS); s.scale.set(1.1, 1.1, 1); board.add(m, s); }
  scene.add(board);
  const ortho = new THREE.OrthographicCamera(-1, 1, 1, -1, .1, 60), persp = new THREE.PerspectiveCamera(35, 1, .05, 60); let rt = null, W = 0, Hh = 0, span = 4.6;
  const aimOrtho = () => { const a = W / Hh, h = a < 1 ? span / a : Math.max(4.4, span / a); ortho.left = -h * a / 2; ortho.right = h * a / 2; ortho.top = h / 2; ortho.bottom = -h / 2; const c = V(-.35, .3, .95); ortho.position.set(c.x, c.y + Math.sin(TILT) * 20, c.z + Math.cos(TILT) * 20); ortho.lookAt(c); ortho.updateProjectionMatrix(); };
  const set = (flat) => { cine.visible = !flat; sN.visible = sP.visible = flat; key.castShadow = !flat; scene.fog = flat ? null : FOG; };
  const bake = () => { rt?.dispose(); const d = gl.getPixelRatio(); rt = new THREE.WebGLRenderTarget(Math.round(W * d), Math.round(Hh * d), { type: THREE.HalfFloatType, samples: 4 }); whites.forEach(m => m.material = opt.white === 'crystal' ? boardCrystal : whitePawn); const vis = [...Object.values(cast).map(c => c.grp), knight, pawn, pawnX, fxg, sN, sP].map(o => [o, o.visible]);
    vis.forEach(([o]) => o.visible = false); cine.visible = false; board.visible = true; scene.background = null; const fog = scene.fog; scene.fog = null; aimOrtho(); gl.setRenderTarget(rt); gl.render(scene, ortho); gl.setRenderTarget(null); board.visible = false; scene.fog = fog; vis.forEach(([o, v]) => o.visible = v); };

  // ---------- one moment in time
  let kind = null, T = 0, g = 0, tm = null, body = null, shake = 0, raf = 0, last = 0, slow = 0, drawn = 0, spent = 0, taken = false, worst = 0;
  const dir = V(-FROM.x, 0, -FROM.z).normalize(), face = Math.atan2(-dir.z, dir.x), fdir = V(1, 0, -2 * ZS).normalize(), gp = Array.from({ length: 80 }, () => ({})), UP = V(0, 1, 0), Mx = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler();
  const breakNow = flat => { const r = rng(77), smash = opt.end === 'smash'; body = launch(chunks, r, LEVELS[kind].blast * (flat ? .8 : 1.05), H, smash ? .75 : 0); body.open = smash; gp.forEach(p => { const a = r() * 6.283, v = 1 + r() * 2.8; Object.assign(p, { x: 0, y: .3 + r() * .7, z: 0, vx: Math.cos(a) * v, vy: r() * 3.4, vz: Math.sin(a) * v, a: r() * 6, s: .4 + r() * 1.3 }); }); };
  const lay = (s, d, off) => { // knocked over: tip about the far edge, then roll like a cone
    const t = topple(s, foot, H, kind), side = V().crossVectors(UP, d), pv = d.clone().multiplyScalar(foot), apex = d.clone().multiplyScalar(foot + t.reach), R1 = new THREE.Quaternion().setFromAxisAngle(side, t.tip), R2 = new THREE.Quaternion().setFromAxisAngle(UP, -t.roll), spin = new THREE.Quaternion().setFromAxisAngle(UP, t.spin);
    const p = pv.clone().negate().applyQuaternion(R1).add(pv).sub(apex).applyQuaternion(R2).add(apex).addScaledVector(d, t.slide); p.z += off; return { p, q: R2.multiply(R1).multiply(spin) };
  };
  const broken = (since, loose, gone, flat, off) => { // the pieces, the grit and the small rainbows they throw
    bits.position.set(0, 0, off); bits.children.forEach((m, i) => { const p = body?.[i], o = chunks[i].center; if (p) { m.position.set(p.x, p.y, p.z); m.rotation.set(p.rx, p.ry, p.rz); } else { m.position.set(o.x * (1 + loose * 4), o.y * (1 + loose), o.z * (1 + loose * 4)); m.rotation.set(loose * (i % 3 - 1), 0, loose * (i % 2 - .5)); } m.scale.setScalar(Math.max(.001, gone)); });
    if (body) { grit.visible = true; grit.position.set(0, 0, off); gp.forEach((p, i) => { E.set(p.a + since * 9, p.a * 2 + since * 7, 0); Q.setFromEuler(E); Mx.compose(V(p.x, p.y, p.z), Q, V(1, 1, 1).multiplyScalar(p.s * gone)); grit.setMatrixAt(i, Mx); }); grit.instanceMatrix.needsUpdate = true;
      streaks.forEach((m, i) => { const p = body[(i * 7) % body.length], a = ss(0, .10, since) * (1 - ss(1.1, 2.6, since)) * (flat ? .7 : 1); m.visible = a > 0; m.position.set(p.x * 1.12 + .10 + p.y * .45, .014 + i * .0006, p.z * 1.12 - .08 - p.y * .35 + off); m.rotation.z = i * 2.4 + p.ry * .12; m.scale.set(.62 + p.y * .8, .42 + p.y * .5, 1); m.material.opacity = a * (.55 - Math.min(.35, p.y * .3)); }); }
  };
  // ---------- solid pieces: the knight is moved back to where its surface meets the pawn's, never through it
  const BIN = 96, outline = new Float32Array(BIN + 2), KN = []; { const A = P.geo.attributes.position, B = N.geo.attributes.position; for (let i = 0; i < A.count; i++) { const y = A.getY(i) / H * BIN, r = Math.hypot(A.getX(i), A.getZ(i)); for (const b of [Math.floor(y), Math.ceil(y)]) if (b >= 0 && b <= BIN) outline[b] = Math.max(outline[b], r); } for (let b = 1; b <= BIN; b++) outline[b] ||= outline[b - 1]; const n = Math.max(1, Math.floor(B.count / 2600)); for (let i = 0; i < B.count; i += n) KN.push([B.getX(i), B.getY(i), B.getZ(i)]); }
  const wide = y => { const b = y / H * BIN; if (b < 0 || b > BIN) return -9; const a = b | 0; return mix(outline[a], outline[Math.min(BIN, a + 1)], b - a); }, KP = KN.map(() => [0, 0, 0]), M4 = new THREE.Matrix4(), vv = V();
  const apart = (dx, dy, dz, most) => { // how far along (dx,dy,dz) the knight must move so that no point of it is inside the pawn
    knight.updateMatrixWorld(true); pawn.updateMatrixWorld(true); M4.copy(pawn.matrixWorld).invert(); const dv = V(dx, dy, dz).applyMatrix4(M4).sub(V().applyMatrix4(M4)); M4.multiply(kIn.matrixWorld);
    KN.forEach((p, i) => { const q = flex(fx, p, UPN, live.value.x, live.value.y)[0]; vv.set(q[0], q[1], q[2]).applyMatrix4(M4); KP[i][0] = vv.x; KP[i][1] = vv.y; KP[i][2] = vv.z; });
    const hit = t => { for (const p of KP) { const w = wide(p[1] + dv.y * t) + .003; if (w > 0) { const x = p[0] + dv.x * t, z = p[2] + dv.z * t; if (x * x + z * z < w * w) return true; } } return false; };
    if (!hit(0)) return 0; let a = 0, b = .03; while (b < most && hit(b)) { a = b; b += .03; } for (let i = 0; i < 7; i++) { const c = (a + b) / 2; if (hit(c)) a = c; else b = c; } return b;
  }, UPN = [0, 1, 0]; let touch = .66, lift = 0;
  const findTouch = (k, flat) => { // the spot where the shoulder charge lands on the pawn
    const c = timelineContact(k), fx0 = flat ? -1 : FROM.x, fz = flat ? 2 * ZS : FROM.z, off = flat ? .3 * ZS : 0, L = Math.hypot(fx0, fz), q = knightPose(k, c, H, 'topple', 1); pawn.position.set(0, 0, off); pawn.quaternion.identity(); pawn.scale.setScalar(1);
    knight.position.set(0, q.y, off); knight.rotation.set(0, flat ? 0 : face + (q.twist || 0), 0); kIn.rotation.set(0, 0, -q.pitch); kIn.position.set(0, 0, 0); live.value.set(q.bow || 0, q.turn || 0); return clamp(1 - apart(fx0 / L, 0, fz / L, L) / L, 0, 1);
  }, timelineContact = k => timeline(k, H, 'topple').c;
  const pose = flat => {
    if (opt.act !== 'knight') return posed(flat); Object.values(cast).forEach(c => c.grp.visible = false); knight.visible = true; fray.value = 0; orb.visible = halo.visible = false;
    const K = kind || 'quick', end = opt.end, u = kind ? g : 0, k = taken && !kind ? { go: 1, y: 0, pitch: 0 } : knightPose(K, u, H, end, touch), sc = kind ? u - tm.c : -1, since = kind ? u - tm.b : -1, hold = kind ? clamp(sc / Math.max(1e-6, tm.b - tm.c)) : 0;
    const fx0 = flat ? -1 : FROM.x, fz = flat ? 2 * ZS : FROM.z, off = flat ? .3 * ZS : 0, me = opt.taken === 'crystal' ? 'dark' : opt.white, it = opt.taken === 'crystal' ? opt.white : 'dark';
    kIn.material = LOOK[me].knight; pawn.material = LOOK[it].pawn;
    knight.position.set(mix(fx0, 0, k.go), k.y, mix(fz, 0, k.go) + off); knight.rotation.set(0, flat ? 0 : face + (k.twist || 0), 0); kIn.rotation.set(0, 0, 0); kIn.position.set(0, 0, 0); live.value.set(k.bow || 0, k.turn || 0);
    const e = N.geo.userData.foot * (k.pitch > 0 ? 1 : -1), c = Math.cos(k.pitch), s = Math.sin(k.pitch); if (!flat || kind) { kIn.rotation.z = -k.pitch; const on = k.y < .02 ? 1 : 0, q = Math.max(on, 1 - k.y / .4); if (q > 0) { kIn.position.x = (e - e * c) * q; kIn.position.y = Math.abs(s * e) * q; } } // tips over the edge of its base, never through the floor

    // the captured piece
    let glowing = 0, fade = 1, grow = 1; pawn.position.set(0, 0, off); pawn.quaternion.identity(); cutV.value.set(-9, 9); cutX.value.set(9, 9); pawn.visible = !taken; pawnX.visible = false; bits.visible = grit.visible = motes.visible = wash.visible = false; streaks.forEach(m => m.visible = false); ripples.forEach(m => m.visible = false);
    const turns = it !== 'crystal', sweep = f => { if (!turns) return; const y = H * (1 - ss(0, f, hold)); cutV.value.y = y; cutX.value.set(y, 9); pawnX.visible = pawn.visible; };
    if (sc > 0 && end === 'shatter') {
      sweep(.55); glowing = .10 * hold; if (hold > .6) { pawn.visible = pawnX.visible = false; bits.visible = true; }
      const loose = .022 * ss(.6, 1, hold), gone = flat ? 1 - ss(.45, .72, since) : 1 - ss(K === 'epic' ? 1.7 : 1.5, K === 'epic' ? 2.3 : 2.1, since) * .0;
      broken(since, loose, gone, flat, off);
    } else if (sc > 0 && end === 'burst') {
      sweep(.4); glowing = 1.5 * hold * hold; if (since > 0) { const a = clamp(since / .09); glowing = 1.5 + a; grow = 1 + a * .12; fade = 1 - a; if (a >= 1) pawn.visible = pawnX.visible = false; }
      if (since > 0) { motes.visible = true; motes.material.size = .13; motes.position.set(0, 0, off); const A = motes.geometry.attributes.position, C = motes.geometry.attributes.color, t = (1 - Math.exp(-2.4 * since)) / 2.4; mp0.forEach((p, i) => { const a = clamp(since / p.life), b = (1 - a) * (1 - a) * ss(0, .03, since) * (.75 + .5 * Math.sin(since * 9 + p.k * 40)) * (flat ? .9 : 1.25); A.setXYZ(i, p.x + p.vx * t, Math.max(.03, p.y + p.vy * t + .22 * since * since * p.k), p.z + p.vz * t); C.setXYZ(i, p.c.r * b, p.c.g * b, p.c.b * b); }); A.needsUpdate = C.needsUpdate = true; }
      const w = ss(0, .8, hold) * .35 + (since > 0 ? (1 - ss(.15, 1.5, since)) * .65 : 0); wash.visible = w > 0; wash.position.set(0, .013, off); wash.scale.setScalar(1.6 + (since > 0 ? 4.2 * (1 - Math.exp(-3.2 * since)) : hold * .6)); wash.material.opacity = w * (flat ? .55 : .8);
    } else if (sc > 0 && end === 'sink') {
      const y = Math.min(0, k.y / .97 - H); pawn.position.y = y; cutV.value.x = -y; pawn.visible = y > -H + .004; const bright = it === 'crystal' ? 1 : .62;
      ripples.forEach((m, i) => { const a = clamp((sc - i * (K === 'quick' ? .09 : .20)) / (K === 'quick' ? .6 : 1.25)); m.visible = a > 0 && a < 1; m.position.set(0, .012 + i * .001, off); m.scale.setScalar(.95 + a * 2.7); m.material.opacity = bright * .75 * Math.pow(1 - a, 1.5) * ss(0, .1, a); });
    } else if (sc > 0 && end === 'topple') { const l = lay(sc, flat ? fdir : dir, off); pawn.position.copy(l.p); pawn.quaternion.copy(l.q); }
    pawn.scale.setScalar(end === 'topple' ? 1 : grow);
    if (kind && pawn.visible) { // whatever the timing says, the two never share the same space
      const near = V(knight.position.x - pawn.position.x, 0, knight.position.z - pawn.position.z).length() < 1.5; lift = 0;
      if (near && end === 'topple') { const l = Math.hypot(fx0, fz), a = apart(fx0 / l, 0, fz / l, 1.2); knight.position.x += fx0 / l * a; knight.position.z += fz / l * a; } else if (near) { lift = apart(0, 1, 0, 1.4); knight.position.y += lift; }
    } else if (kind && end !== 'topple' && since > 0) knight.position.y += lift * Math.exp(-14 * Math.max(0, since - (end === 'burst' ? .09 : 0)));
    if (body) body.ky = knight.position.y;
    pawnX.position.copy(pawn.position); pawnX.scale.copy(pawn.scale); for (const m of [LOOK.crystal.pawn, pawnX.material]) { m.userData.crystal.glow.value = glowing; m.userData.crystal.fade.value = fade; m.transparent = fade < 1; }

    ring.puffs.forEach((p, i) => { const a = clamp(ring.t / .85), w = i / 12 * 6.283 + .2, o = 1 - Math.pow(1 - a, 2.6), R = N.geo.userData.foot * .9 + o * (.55 + .16 * (i % 3)) * ring.s; p.visible = !!kind && a < 1 && end !== 'sink'; p.position.set(knight.position.x + Math.cos(w) * R, .07 + .10 * o, knight.position.z + Math.sin(w) * R); p.scale.set((.42 + o * .7) * (.6 + .4 * ring.s), (.26 + o * .34) * (.6 + .4 * ring.s), 1); p.material.opacity = (flat ? .30 : .36) * ring.s * (1 - a) * ss(0, .08, a); p.material.color.set('#b9c0bd'); });
    sN.position.set(knight.position.x, .012, knight.position.z); sN.scale.setScalar(1.15 + k.y * .5); sN.material.opacity = .8 * (1 - .5 * clamp(k.y)); sP.position.set(pawn.position.x, .011, pawn.position.z); sP.scale.setScalar(1.1); sP.visible = flat && (pawn.visible || pawnX.visible || (bits.visible && !body)) && !(end === 'sink' && sc > 0);
    if (!flat) pairs.forEach(([a, b]) => follow(a, b));
    return { since, hold, sc };
  };

  const clean = off => { pawn.position.set(0, 0, off); pawn.quaternion.identity(); pawn.scale.setScalar(1); cutV.value.set(-9, 9); cutX.value.set(9, 9); fray.value = 0; pawn.visible = !taken; pawnX.visible = bits.visible = grit.visible = motes.visible = wash.visible = orb.visible = halo.visible = false; streaks.forEach(m => m.visible = false); ripples.forEach(m => m.visible = false); ring.puffs.forEach(p => p.visible = false); for (const m of [LOOK.crystal.pawn, pawnX.material]) { m.userData.crystal.glow.value = 0; m.userData.crystal.fade.value = 1; m.transparent = false; } };
  const posed = flat => { // the wizard and the trebuchet: they stay on their own square and take from there
    const A = cast[opt.act], u = kind ? g : 0, sc = kind ? u - tm.c : -1, since = kind ? u - tm.b : -1, off = flat ? .3 * ZS : 0, me = opt.taken === 'crystal' ? 'dark' : opt.white, it = opt.taken === 'crystal' ? opt.white : 'dark';
    knight.visible = false; Object.entries(cast).forEach(([n, c]) => c.grp.visible = n === opt.act); clean(off); A.wear(me); pawn.material = LOOK[it].pawn; const at = flat ? V(-1, 0, 2 * ZS + off) : A.at, d = V(-at.x, 0, off - at.z).normalize(), turn = flat ? 0 : Math.atan2(-d.z, d.x);
    A.grp.position.copy(at); A.grp.rotation.set(0, turn, 0); if (opt.act === 'wizard') wizard(A, u, sc, d, flat); else trebuchet(A, u, sc, since, d, flat, it);
    ring.puffs.forEach((p, i) => { const a = clamp(ring.t / .85), w = i / 12 * 6.283 + .2, o = 1 - Math.pow(1 - a, 2.6), R = A.foot * .9 + o * (.5 + .16 * (i % 3)) * ring.s; p.visible = !!kind && a < 1; p.position.set(at.x + Math.cos(w) * R, .07 + .10 * o, at.z + Math.sin(w) * R); p.scale.set((.42 + o * .7) * (.6 + .4 * ring.s), (.26 + o * .34) * (.6 + .4 * ring.s), 1); p.material.opacity = .34 * ring.s * (1 - a) * ss(0, .08, a); p.material.color.set('#b9c0bd'); });
    sN.position.set(at.x, .012, at.z); sN.scale.setScalar(1.25); sN.material.opacity = .8; sP.position.set(0, .011, off); sP.scale.setScalar(1.1); sP.visible = flat && pawn.visible; if (!flat) pairs.forEach(([a, b]) => follow(a, b));
    return { since, hold: 0, sc };
  };
  const wizard = (A, u, sc, d, flat) => {
    const k = kind ? wizardPose(u) : { bow: 0, turn: 0, y: 0, lean: 0, gather: 0, fly: 0, gone: true, sway: 0 }; A.live.value.set(k.bow, k.turn); A.grp.position.y = k.y; A.grp.rotation.z = -k.lean; A.grp.rotation.x = k.sway;
    // the light gathers in front of his beard, then flies in a low arc
    const from = A.at.clone().addScaledVector(d, .78).setY(1.12 + k.y), to = V(0, .78, 0), P3 = f => from.clone().lerp(to, f * f * (1.6 - .6 * f)).setY(mix(from.y, to.y, f) + Math.sin(f * Math.PI) * .32), at = P3(k.fly);
    if (kind && k.gather > 0 && !k.gone) { orb.visible = halo.visible = true; orb.position.copy(at); halo.position.copy(at); const q = k.gather * (1 + .08 * Math.sin(u * 31)); orb.scale.setScalar(.10 + .42 * q); orb.material.opacity = .95 * k.gather; halo.scale.setScalar(.3 + 1.5 * q); halo.material.opacity = .75 * k.gather; halo.material.rotation = u * 1.3; }
    const C = motes.geometry.attributes.color, B = motes.geometry.attributes.position, S = mp0.length, last = ENDS.sparkle.last; motes.visible = !!kind && u > .5; motes.position.set(0, 0, 0); motes.material.size = .085;
    if (!motes.visible) return;
    mp0.forEach((p, i) => { let x = 0, y = -5, z = 0, b = 0;
      if (sc < 0) { // before: sparks spiral in to the light, then trail behind it
        if (i % 3 === 0) { const t0 = .55 + p.k * .9, a = clamp((u - t0) / .55); if (k.fly <= 0 && a > 0 && a < 1) { const w = p.k * 40 + a * 3.4, r = (1 - a) * (.75 + p.life * .3); x = at.x + Math.cos(w) * r; y = at.y + (p.y / H - .5) * 1.5 * (1 - a); z = at.z + Math.sin(w) * r; b = Math.sin(a * Math.PI) * .9; } else if (k.fly > .02) { const lag = clamp(k.fly - p.k * .5), q = P3(lag), w = i; x = q.x + Math.cos(w) * .06; y = q.y + Math.sin(w * 1.7) * .06; z = q.z + Math.sin(w) * .06; b = lag > 0 ? (1 - p.k) * .8 : 0; } }
      } else { // the pawn comes apart from the top; each grain lifts off, turns in a slow spiral and drifts back towards him
        const born = .06 + last * (1 - p.y / H) * .92, a = (sc - born) / (p.life * 1.25); if (a > 0 && a < 1) { const w = Math.atan2(p.z, p.x) + a * (1.5 + p.k * 1.7), r = Math.hypot(p.x, p.z) * (1 + a * 1.3) + a * .12; x = Math.cos(w) * r - d.x * .85 * a * a; y = p.y + (1.15 * p.k + .35) * Math.pow(a, .85); z = Math.sin(w) * r - d.z * .85 * a * a; b = Math.pow(1 - a, 1.2) * (.75 + .55 * Math.sin(sc * 13 + p.k * 50)) * 1.35; } }
      B.setXYZ(i, x, y, z); C.setXYZ(i, (p.c.r + .25) * b, (p.c.g + .25) * b, (p.c.b + .25) * b); });
    B.needsUpdate = C.needsUpdate = true;
    if (sc > 0) { fray.value = .16; cutV.value.y = (H + .18) * (1 - clamp((sc - .02) / last)); if (sc > last) pawn.visible = false; const w = (1 - ss(last * .6, last + .7, sc)) * ss(0, .2, sc); wash.visible = w > 0; wash.position.set(0, .013, 0); wash.scale.setScalar(2.6); wash.material.opacity = w * .4; }
  };
  let meet = 0; const trebuchet = (A, u, sc, since, d, flat, it) => {
    const k = trebuchetPose(kind ? u : 0), side = V(-d.z, 0, d.x), off = flat ? .3 * ZS : 0, cup = a => { const c = Math.cos(a), s = Math.sin(a), x = -.428, y = .283; return V(x * c - y * s, 1.2537 + x * s + y * c, .106); }; A.arm.rotation.z = k.arm; A.grp.rotation.z = -k.rock; A.grp.position.y = Math.abs(k.rock) * .45; A.rock.visible = !taken || !!kind;
    const r0 = .105, r1 = .165; if (!meet) for (let y = .74 - r1; y <= .74 + r1; y += .01) meet = Math.max(meet, wide(y) + Math.sqrt(Math.max(0, r1 * r1 - (y - .74) ** 2))); let r = r0, p = cup(k.arm), spin = 0;
    if (kind && k.fly > 0) { // out of the cup, in one flat arc, into the pawn
      const reach = Math.hypot(A.at.x, A.at.z), f = k.fly, from = cup(trebuchetPose(ACT.trebuchet.loose).arm), hitAt = V(reach - meet, .74, 0); r = mix(r0, r1, ss(0, .8, f)); p = from.clone().lerp(hitAt, f); p.y += Math.sin(f * Math.PI) * .22; spin = -f * 5;
      if (since > 0) { const q = rolling(since, r1, hitAt.y); p.set(hitAt.x + q.x, q.y, .16 * q.x); spin = -5 - q.x / r1; }
    }
    if (body && sc > 0) { const w = V(p.x, 0, p.z).applyAxisAngle(UP, A.grp.rotation.y).add(A.at); body.ball = { x: w.x, y: p.y, z: w.z, r: r1 }; }
    A.rock.position.copy(p); A.rock.scale.setScalar(r); A.rock.rotation.set(.4, .3, spin);
    if (sc > 0) { const hold = clamp(sc / Math.max(1e-6, tm.b - tm.c)); if (since < 0) { if (it !== 'crystal') { const y = H * (1 - hold); cutV.value.y = y; cutX.value.set(y, 9); pawnX.visible = true; pawnX.position.copy(pawn.position); } } else { pawn.visible = pawnX.visible = false; bits.visible = true; broken(since, .02, 1, flat, off); } }
  };
  // ---------- cameras for the two cinematic levels: [real second, position, look at, lens]
  const SHOT = {
    cinematic: [[.32, V(-1.7, .85, 5.9), V(-1.0, .85, .2), 33], [1.20, V(-1.6, .52, 5.5), V(-1.18, .98, .2), 34], [1.46, V(-.9, .50, 5.6), V(-.62, 1.36, .1), 36], [1.75, V(-.3, .54, 5.0), V(-.1, 1.10, 0), 35], [2.05, V(.6, .62, 4.4), V(.0, .72, 0), 35], [4.2, V(1.1, .85, 4.2), V(.05, .62, 0), 34]],
    epic: [[.40, V(2.3, .46, .62), V(-1.0, .82, .30), 34], [2.02, V(1.75, .30, .60), V(-1.0, 1.04, .34), 34], [2.03, V(1.5, .20, 2.9), V(-.70, 1.62, .25), 54], [3.36, V(1.55, .30, 3.0), V(-.02, 1.10, .0), 46], [5.5, V(-.9, .60, 3.7), V(.0, .84, 0), 40], [6.7, V(-1.5, .26, 3.5), V(.0, .80, 0), 35], [8.8, V(-1.75, .20, 3.4), V(.0, .84, 0), 33]],
  };
  SHOT.trebuchet = [[.32, V(-.9, 1.15, 5.0), V(-2.35, .95, .5), 32], [1.90, V(-1.15, .95, 5.1), V(-1.95, 1.18, .45), 36], [2.62, V(.55, .85, 4.4), V(-.25, .78, .1), 36], [6.6, V(1.35, .95, 4.3), V(.30, .55, .1), 36]];
  SHOT.wizard = [[.32, V(-.35, .95, 4.3), V(-1.85, .98, .75), 31], [1.95, V(-.75, .72, 3.7), V(-1.75, 1.08, .7), 32], [2.75, V(.75, .74, 4.1), V(-.45, .80, .15), 35], [6.2, V(1.35, .95, 4.0), V(-.40, .98, .1), 35]];
  const camera = () => { const S = SHOT[kind], C = T <= tm.Tc ? T : T <= tm.Tb ? tm.Tc + (T - tm.Tc) * .3 : T - (tm.Tb - tm.Tc) * .7; let i = 0; while (i < S.length - 2 && C >= S[i + 1][0]) i++; const [a, p, l, f] = S[i], [b, p2, l2, f2] = S[i + 1], t = ss(a, b, C);
    persp.position.lerpVectors(p, p2, t); const at = V().lerpVectors(l, l2, t), asp = W / Hh, after = ss(tm.Tb, tm.Tb + 1.2, T); if (opt.end === 'topple') { at.x += .42 * after; at.y -= .14 * after; } if (opt.end === 'sink') at.y += .34 * ss(tm.Tc - .25, tm.Tc, T) - .46 * after;
    if (asp < 1 && ACT[kind]) { const q = (kind === 'wizard' ? .55 : .35) * (1 - ss(ACT[kind].hit - .1, ACT[kind].hit + .45, C)); at.x -= q; persp.position.x -= q * .8; }
    if (asp < 1 && kind === 'cinematic') at.x -= .42 * (1 - ss(1.20, 1.60, C)); let fov = mix(f, f2, t); if (asp < 1.25) fov = 2 * Math.atan(Math.tan(fov * Math.PI / 360) * Math.min(1.9, Math.pow(1.25 / asp, .95))) * 180 / Math.PI;
    if (shake > 0) { persp.position.x += Math.sin(T * 71) * shake; persp.position.y += Math.sin(T * 89 + 1) * shake; } persp.fov = fov; persp.aspect = asp; persp.lookAt(at); persp.updateProjectionMatrix();
    const d = V().subVectors(at, persp.position).normalize(); wall.position.copy(persp.position).addScaledVector(d, 14); wall.position.y += 1.5; wall.scale.set(30, 15, 1); back.position.copy(persp.position).addScaledVector(d, 11); back.position.y = Math.max(back.position.y, 1.3); };
  const LIGHT = { shatter: [.20, .34, 5, 9, .28, .62], burst: [.46, .62, 9, 14, .62, .85], sink: [0, 0, 0, 0, .06, .12], topple: [0, 0, 0, 0, .04, .06], sparkle: [.10, .1, 3, 3, .22, .22], smash: [.22, .22, 9, 9, .30, .30] }; // near glow, point light and back glow, for cinematic and epic

  const draw = () => {
    const L = LEVELS[kind || 'quick'], F = L.fade, end = kind ? tm.total : 9, cin = kind && F, inFlat = !cin || T < F || T > end - .02; set(inFlat);
    const { since, hold } = pose(inFlat); scene.background = inFlat ? rt.texture : DARK; scene.backgroundIntensity = cin && T < F ? 1 - ss(0, F * .9, T) : 1;
    gl.toneMappingExposure = 1.05; near.material.opacity = 0; burst.intensity = 0; key.intensity = 1.9; rim.intensity = inFlat ? 0 : 2.2; back.material.opacity = .22;
    if (inFlat) { if (cin && T < F) gl.toneMappingExposure = mix(1.05, .5, ss(F * .5, F, T)); gl.render(scene, ortho); return; }
    gl.toneMappingExposure = 1.12 * ss(F, F + .28, T) * (1 - ss(end - .35, end - .04, T));
    const e = kind === 'epic' ? 1 : 0, l = LIGHT[opt.end], q = since > 0 ? 1 - ss(e ? .22 : .14, e ? 1.1 : .9, since) : hold * hold * (opt.end === 'burst' ? .5 : .25);
    if (q > 0) { near.scale.setScalar(since > 0 ? mix(1.4, (e ? 5.2 : 3.4) * (opt.end === 'burst' ? 1.25 : 1), 1 - Math.exp(-since * 7)) : 1.4); near.material.opacity = q * l[e]; burst.intensity = q * l[2 + e]; back.material.opacity = .22 + q * l[4 + e]; back.scale.setScalar(9 + (e ? 3 : 1.6) * q * (l[4 + e] > .2 ? 1 : 0)); if (e && l[1]) { key.intensity = 1.9 - q * .7; rim.intensity = 2.2 + q * 1.6; } } else back.scale.setScalar(9);
    camera(); gl.render(scene, persp);
  };
  const advance = dt => { // moves the story on by dt real seconds
    T += dt; const L = LEVELS[kind]; if (T <= L.start) return; const d = dt * L.speed(g, tm.c, tm.b, tm.slow), before = g; g += d;
    if ((opt.end === 'shatter' || opt.end === 'smash') && g >= tm.b) { if (!body) breakNow(!L.fade); step(body, d); gp.forEach(p => { p.vy -= 7 * d; p.x += p.vx * d; p.y += p.vy * d; p.z += p.vz * d; if (p.y < .02) { p.y = .02; p.vy *= -.3; p.vx *= .5; p.vz *= .5; } }); }
    thuds.forEach((t, i) => { if (before < t && g >= t) { const n = thuds.length > 3 ? [.5, 1, .45, .18][i] : [1, .45, .18][i]; shake = Math.max(shake, (kind === 'epic' ? .055 : kind === 'quick' ? 0 : .030) * n); if (n > .4 && !(thuds.length > 3 && i === 0)) { ring.t = 0; ring.s = n; } } }); ring.t += d; shake = Math.max(0, shake - shake * dt * 7 - dt * .002);
  };
  let thuds = [];
  const begin = k => { lift = 0; if (opt.act === 'knight' && opt.end === 'topple') touch = findTouch(k, !LEVELS[k].fade); cancelAnimationFrame(raf); raf = 0; kind = k; tm = timeline(k, H, opt.end); thuds = ACT[k] ? ACT[k].thuds : knightPose(k, 0, H, opt.end).thuds; T = g = 0; ring.t = 9; body = null; taken = false; shake = 0; };
  const tick = now => {
    raf = 0; const dt = Math.min(.05, (now - last) / 1000 || 0); if (drawn++ > 2) { slow = slow * .92 + (now - last) * .08; spent = Math.max(spent, now - last); } last = now; advance(dt);
    if (T >= tm.total) return finish(); draw(); raf = requestAnimationFrame(tick);
  };
  const softer = () => { gl.setPixelRatio(Math.max(1, gl.getPixelRatio() - .35)); bake(); };
  const finish = () => { cancelAnimationFrame(raf); raf = 0; worst = spent; kind = null; taken = true; body = null; shake = 0; T = g = 0; ring.t = 9; draw(); if (slow > 24 && gl.getPixelRatio() > 1) { softer(); draw(); } onState('idle'); };
  const api = {
    play(k) { begin(opt.act === 'knight' ? k : opt.act); last = performance.now(); drawn = 0; spent = 0; slow = 16; onState(k); raf = requestAnimationFrame(tick); },
    skip() { if (kind) finish(); }, reset() { cancelAnimationFrame(raf); raf = 0; kind = null; taken = false; body = null; draw(); },
    // taken: 'crystal' (the light pawn) or 'dark'. white: 'crystal' or 'marble'. end: shatter, burst, sink or topple.
    set(o) { const w = opt.white; Object.assign(opt, o); const b = new THREE.Color(opt.taken === 'crystal' ? GLASS : SMOKE); shardMats.forEach(m => m.userData.crystal.body.value.copy(b)); pawnX.material.userData.crystal.body.value.copy(b); if (rt && opt.white !== w) bake(); if (rt) api.reset(); }, get options() { return { ...opt }; },
    size(w, h) { if (!w || !h) return; W = w; Hh = h; gl.setPixelRatio(Math.min(gl.capped || 9, window.devicePixelRatio || 1, 1.75)); gl.setSize(w, h, false); bake(); if (!raf) draw(); },
    warm() { // builds every material and light setup before the first tap, so nothing stutters, and lowers the sharpness once if this device is slow
      const was = { ...opt }; for (const [t, w, n, k] of [['dark', 'marble', 'burst', 'cinematic'], ['dark', 'crystal', 'topple', 'quick'], ['crystal', 'marble', 'shatter', 'cinematic'], ['crystal', 'crystal', 'sink', 'cinematic'], ['crystal', 'crystal', 'burst', 'epic'], ['crystal', 'crystal', 'shatter', 'epic']]) { Object.assign(opt, { taken: t, white: w, end: n }); api.at(k, timeline(k, H, n).Tb + .12); }
      const c = gl.getContext?.(); if (c?.readPixels && gl.getPixelRatio() > 1) { const p = new Uint8Array(4), wait = () => c.readPixels(0, 0, 1, 1, c.RGBA, c.UNSIGNED_BYTE, p); wait(); const t = performance.now(); for (let i = 0; i < 3; i++) draw(); wait(); if ((performance.now() - t) / 3 > 15) { softer(); gl.capped = gl.getPixelRatio(); } }
      api.set(was); },
    async act(name) { // swaps the attacker; the first time it loads the model and draws each look once, so the capture itself doesn't stutter
      const fresh = name !== 'knight' && !cast[name], keep = { ...opt }; if (fresh) await addCast(name); opt.act = name; opt.end = { wizard: 'sparkle', trebuchet: 'smash' }[name] || 'shatter';
      if (fresh) { for (const [a, b] of [['crystal', keep.white], ['dark', 'crystal'], ['dark', 'marble']]) { opt.taken = a; opt.white = b; api.at(name, timeline(name, H, opt.end).Tb + .1); } opt.taken = keep.taken; opt.white = keep.white; } api.reset(); },
    at(k, t) { begin(k); while (T < t) advance(1 / 60); draw(); }, // for checking a single moment: api.at('epic', 3.4)
    times: (k, end = opt.end) => timeline(k, H, end), get playing() { return kind; }, stats: () => ({ ms: +slow.toFixed(1), worst: +worst.toFixed(1), ratio: gl.getPixelRatio(), triangles: gl.info.render.triangles, calls: gl.info.render.calls }),
  };
  api.set({}); return api;
}

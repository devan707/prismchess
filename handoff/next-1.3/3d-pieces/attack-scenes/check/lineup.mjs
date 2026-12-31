// lineup.mjs OUT.png piece... : every piece in white (back) and black (front), for checking colours and shape
import './soft.mjs'; import { SoftGL, loadGLB } from './soft.mjs'; import * as THREE from 'three'; import fs from 'fs'; import { createCanvas } from '@napi-rs/canvas';
const [out, ...ps] = process.argv.slice(2), H = { pawn: 1.06, knight: 1.42, bishop: 1.5, rook: 1.25, queen: 1.68, king: 1.85 };
const s = new THREE.Scene(); s.background = new THREE.Color('#59625e'); const l = new THREE.DirectionalLight('#ffffff', 2.2); l.position.set(-3, 6, 5); s.add(l);
for (const [i, p] of ps.entries()) for (const [k, c] of ['white', 'black'].entries()) { const m = await loadGLB(`./${p}_${c}.glb`); const g = m.geo; g.computeBoundingBox(); const b = g.boundingBox, q = H[p] / (b.max.y - b.min.y), o = new THREE.Mesh(g, m.mat); o.scale.setScalar(q); o.position.set((i - (ps.length - 1) / 2) * 1.25 , -b.min.y * q, k ? 1.35 : 0); if (p === 'knight') o.rotation.y = .5; s.add(o); }
const W = 220 * ps.length + 100, Hh = 560, cam = new THREE.PerspectiveCamera(22, W / Hh, .1, 50); cam.position.set(0, 3.2, 10.5 * Math.max(1, .55)); cam.lookAt(0, .55, .6); 
const r = new SoftGL(); const c = createCanvas(W, Hh), x = c.getContext('2d'); r.setSize(W, Hh); r.domElement = c; r.render(s, cam);
const im = x.createImageData(W, Hh); im.data.set(r.out); x.putImageData(im, 0, 0); fs.writeFileSync(out, c.toBuffer("image/png"));

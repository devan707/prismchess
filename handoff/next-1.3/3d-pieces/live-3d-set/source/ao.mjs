// node ao.mjs DIR : DIR/P (f4x3) DIR/N DIR/I (u4) -> DIR/ao (f4): how open the sky is over each corner, 1 open, 0 closed
import * as THREE from 'three'; import { MeshBVH } from 'three-mesh-bvh'; import fs from 'fs';
const d = process.argv[2], f = (p, T) => { const b = fs.readFileSync(d + '/' + p); return new T(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)); };
const P = f('P', Float32Array), N = f('N', Float32Array), I = f('I', Uint32Array), n = P.length / 3;
const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P.slice(), 3)); g.setIndex(new THREE.BufferAttribute(I.slice(), 1)); g.computeBoundingBox();
const H = g.boundingBox.max.y - g.boundingBox.min.y, bvh = new MeshBVH(g), K = 72, dirs = [];
for (let i = 0; i < K; i++) { const z = Math.sqrt((i + .5) / K), r = Math.sqrt(1 - z * z), a = i * 2.39996; dirs.push([r * Math.cos(a), r * Math.sin(a), z]); }
const ray = new THREE.Ray(), nn = new THREE.Vector3(), t = new THREE.Vector3(), b = new THREE.Vector3(), out = new Float32Array(n), far = .32 * H;
for (let i = 0; i < n; i++) { nn.fromArray(N, i * 3).normalize(); t.set(Math.abs(nn.y) < .9 ? 0 : 1, Math.abs(nn.y) < .9 ? 1 : 0, 0).cross(nn).normalize(); b.crossVectors(nn, t); let s = 0; ray.origin.fromArray(P, i * 3).addScaledVector(nn, .004 * H);
  for (const [x, y, z] of dirs) { ray.direction.set(0, 0, 0).addScaledVector(t, x).addScaledVector(b, y).addScaledVector(nn, z); const h = bvh.raycastFirst(ray, THREE.DoubleSide, 0, far); s += h ? h.distance / far * .8 : 1; } out[i] = s / K; }
fs.writeFileSync(d + '/ao', Buffer.from(out.buffer));

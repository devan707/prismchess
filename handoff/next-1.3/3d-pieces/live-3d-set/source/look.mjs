// node look.mjs OUT W H fen az el fov tx ty tz dist : any camera
import { REPO, asset, glCanvas, grab, fen, save, THREE } from './env.mjs';
const [out, w, h, f, ...n] = process.argv.slice(2), [az, el, fov, tx, ty, tz, d] = n.map(Number);
const { makeBoard } = await import(REPO + '/src/board3d/board.js'); const c = glCanvas();
const b = await makeBoard(c.canvas, { asset }); b.size(+w, +h); b.put(fen(f));
const { cam } = b.inside(), R = THREE.PerspectiveCamera.prototype.lookAt; let on = true;
cam.lookAt = function () { this.position.set(tx + Math.sin(az) * Math.cos(el) * d, ty + Math.sin(el) * d, tz + Math.cos(az) * Math.cos(el) * d); this.fov = fov; R.call(this, tx, ty, tz); };
b.show({}); save(grab(c), out); process.exit(0);

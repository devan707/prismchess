// A real WebGL2 in Node (gl), so the game's own board.js draws true pictures without a browser.
import { createCanvas as mkGL } from 'gl';
import { createCanvas, loadImage, ImageData } from '@napi-rs/canvas';
import fs from 'fs'; import path from 'path'; import { pathToFileURL } from 'url';
export const REPO = process.env.REPO || '/home/claude/prismchess';
class Cnv {}
globalThis.document = { createElement: () => createCanvas(4, 4), createElementNS: () => createCanvas(4, 4) };
globalThis.window = globalThis; globalThis.devicePixelRatio = +(process.env.DPR || 2.625);
globalThis.matchMedia = () => ({ matches: true });
globalThis.requestAnimationFrame = () => 0; globalThis.cancelAnimationFrame = () => {};
globalThis.self = globalThis; try { globalThis.WHITE = JSON.parse(fs.readFileSync(process.env.WHITE || 'white.json')); } catch {}
globalThis.createImageBitmap = async (blob) => { const im = await loadImage(Buffer.from(await blob.arrayBuffer())); const c = createCanvas(im.width, im.height); c.getContext('2d').drawImage(im, 0, 0); return c; };
const realFetch = globalThis.fetch;
globalThis.fetch = async (u) => { const b = fs.readFileSync(String(u)); return new Response(b); };
const THREE = await import(pathToFileURL(REPO + '/node_modules/three/build/three.module.js').href);
THREE.TextureLoader.prototype.loadAsync = async (f) => { const im = await loadImage(f), c = createCanvas(im.width, im.height); c.getContext('2d').drawImage(im, 0, 0); const t = new THREE.Texture(c); t.needsUpdate = true; return t; };
export { THREE };
export function glCanvas() {
  const c = mkGL(300, 300); let gl = null; const get = c.getContext.bind(c);
  c.addEventListener ??= () => {}; c.removeEventListener ??= () => {}; c.style ??= {};
  c.getContext = (k, o) => { if (gl) return gl; gl = get(k, { ...o, antialias: true, preserveDrawingBuffer: true }); const comp = gl.compileShader.bind(gl), link = gl.linkProgram.bind(gl); globalThis.PROGRAMS = 0;
    gl.compileShader = (s) => { comp(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) console.log('SHADER', gl.getShaderInfoLog(s)); }; gl.linkProgram = (p) => { link(p); globalThis.PROGRAMS++; if (!gl.getProgramParameter(p, gl.LINK_STATUS)) console.log('LINK', gl.getProgramInfoLog(p)); }; return gl; };
  return { canvas: c, gl: () => gl };
}
export function grab({ gl }) { const g = gl(), w = g.drawingBufferWidth, h = g.drawingBufferHeight, b = new Uint8Array(w * h * 4); g.bindFramebuffer(g.FRAMEBUFFER, null); g.readPixels(0, 0, w, h, g.RGBA, g.UNSIGNED_BYTE, b); const o = new Uint8ClampedArray(w * h * 4); for (let y = 0; y < h; y++) o.set(b.subarray((h - 1 - y) * w * 4, (h - y) * w * 4), y * w * 4); for (let i = 3; i < o.length; i += 4) o[i] = 255; const c = createCanvas(w, h); c.getContext('2d').putImageData(new ImageData(o, w, h), 0, 0); return c; }
export const asset = (n) => { const d = process.env.SETDIR; return d && fs.existsSync(`${d}/${n}`) ? `${d}/${n}` : `${REPO}/src/assets/board3d/${n}`; };
if (process.env.SETDIR && process.env.TALL !== '0') { const { SET } = await import(pathToFileURL(REPO + '/src/board3d/attack.js').href); SET.bishop.height *= 1.58 / 1.5; for (const k of ['y0', 'y1']) SET.bishop.flex[k] *= 1.04; }
export const START = (() => { const m = [], b = ['rook', 'knight', 'bishop', 'queen', 'king', 'bishop', 'knight', 'rook']; b.forEach((t, f) => m.push({ type: t, side: 'white', f, r: 0 }, { type: t, side: 'dark', f, r: 7 }, { type: 'pawn', side: 'white', f, r: 1 }, { type: 'pawn', side: 'dark', f, r: 6 })); return m; })();
const N = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' };
export const fen = (s) => { const m = []; s.split(' ')[0].split('/').forEach((row, i) => { let f = 0; for (const c of row) if (+c) f += +c; else { m.push({ type: N[c.toLowerCase()], side: c === c.toLowerCase() ? 'dark' : 'white', f, r: 7 - i }); f++; } }); return m; };
export const save = (c, f) => fs.writeFileSync(f, c.toBuffer('image/png'));
export { createCanvas, loadImage };

// node shot.mjs OUT W H [fen] [tilt] [json]
import { REPO, asset, glCanvas, grab, START, fen, save } from './env.mjs';
const [out, w, h, f = 'start', tilt = '0', extra = '{}'] = process.argv.slice(2);
const { makeBoard } = await import(REPO + '/src/board3d/board.js');
const c = glCanvas(); const t0 = Date.now();
const b = await makeBoard(c.canvas, { asset });
b.size(+w, +h); b.put(f === 'start' ? START : fen(f)); const o = JSON.parse(extra);
b.front(o.black ? Math.PI : 0); if (+tilt || o.turn) b.turn((o.black ? Math.PI : 0) + (o.turn || 0), +tilt);
if (o.show) b.show(o.show);
globalThis.B=b;
const err = c.gl().getError(); save(grab(c), out); console.log(out, Date.now() - t0, 'ms', JSON.stringify(b.stats()), 'err', err);
process.exit(0);

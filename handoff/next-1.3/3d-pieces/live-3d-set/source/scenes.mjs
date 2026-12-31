// node scenes.mjs OUT W H scene view t0,t1,...  : frames of one scene, times as parts of the whole
import { REPO, asset, glCanvas, grab, fen, createCanvas } from './env.mjs'; import fs from 'fs';
const [out, w, h, name, view, ts] = process.argv.slice(2);
const s = (x) => ({ f: x.charCodeAt(0) - 97, r: +x[1] - 1 });
const mv = (men, a, b, side) => men.filter((m) => !(m.f === s(b).f && m.r === s(b).r)).map((m) => m.f === s(a).f && m.r === s(a).r ? { ...m, ...s(b) } : m);
const D = { nxb: ['r1bqk2r/pppp1ppp/2n2n2/2b1p3/2B1P3/2N2N2/PPPP1PPP/R1BQK2R', 'take', 'f6', 'e4'], NxB: ['r1bqk2r/pppp1ppp/2n5/2b1p3/2B1n3/2N2N2/PPPP1PPP/R1BQK2R', 'take', 'c3', 'e4'],
  bxN: ['r1bqk2r/pppp1ppp/2n5/4p3/1bB1n3/2N2N2/PPPP1PPP/R1BQK2R', 'take', 'b4', 'c3'], RxQ: ['4k3/3q4/8/8/8/5N2/PP3PPP/3R2K1', 'take', 'd1', 'd7'], rxQ: ['3rk3/8/8/8/8/3Q1N2/PP3PPP/6K1', 'take', 'd8', 'd3'], PxP: ['4k3/8/8/3p4/4P3/8/8/4K3', 'take', 'e4', 'd5'], BxP: ['4k3/8/8/3p4/4P3/5B2/8/4K3', 'take', 'f3', 'd5'],
  mateB: ['5rk1/5ppp/8/8/8/8/5PPP/3Q2K1', 'mate', 'd1', 'd8'], mateB2: ['6k1/5ppp/8/8/8/8/5PPP/3R2K1', 'mate', 'd1', 'd8'], mateW: ['3r2k1/5ppp/8/8/8/8/5PPP/6K1', 'mate', 'd8', 'd1'],
  castle: ['r3k2r/pppp1ppp/2n2n2/4p3/2B1P3/5N2/PPPP1PPP/RNBQK2R', 'castle', 'e1', 'g1'], promo: ['4k3/P7/8/8/8/8/8/4K3', 'promote', 'a7', 'a8'], draw: ['4k3/8/8/8/8/8/8/4K3', 'draw'], resign: ['4k3/pp6/8/8/8/8/PP6/4K3', 'resign'], timeout: ['4k3/pp6/8/8/8/8/PP6/4K3', 'timeout'], check: ['4k3/pp6/8/8/8/8/PP2R3/4K3', 'check'], passant: ['4k3/8/8/3pP3/8/8/8/4K3', 'passant', 'e5', 'd6'], move: ['4k3/8/8/3pP3/8/8/8/4KB2', 'move', 'f1', 'b5'], nmove: ['4k3/8/8/3pP3/8/8/8/4KN2', 'move', 'f1', 'g3'] }[name];
const men = fen(D[0]), J = { do: D[1], men }; if (D[2]) { J.from = s(D[2]); J.to = s(D[3]); } J.after = D[2] ? mv(men, D[2], D[3]) : men;
if (J.do === 'castle') { J.rookFrom = s('h1'); J.rookTo = s('f1'); J.after = mv(J.after, 'h1', 'f1'); } if (J.do === 'promote') { J.become = 'queen'; J.after = J.after.map((m) => m.r === 7 && m.f === 0 ? { ...m, type: 'queen' } : m); } if (J.do === 'draw') J.why = 'Stalemate'; if (J.do === 'resign' || J.do === 'timeout') J.side = 'white'; if (J.do === 'check') { J.king = s('e8'); J.by = [s('e2')]; } if (J.do === 'passant') { J.taken = s('d5'); J.after = J.after.filter((m) => !(m.f === 3 && m.r === 4)); }
const { makeBoard } = await import(REPO + '/src/board3d/board.js'); const c = glCanvas(), said = [], heard = [];
const b = await makeBoard(c.canvas, { asset, onSay: (a, l) => said.push(a), onSound: (n) => heard.push(n) }); b.size(+w, +h); b.put(men); await b.fetch(J);
if (name.endsWith('W') || name.startsWith('r') && name !== 'resign') b.front(0); const T = ts.split(',').map(Number), pics = [];
const total = b.at(J, view, 0.001).total; for (const t of T) { b.put(men); b.at(J, view, t * total); pics.push(grab(c)); }
const W = pics[0].width, H = pics[0].height, o = createCanvas(W * pics.length + 6 * (pics.length - 1), H); pics.forEach((p, i) => o.getContext('2d').drawImage(p, i * (W + 6), 0)); fs.writeFileSync(out, o.toBuffer('image/png')); console.log(name, view, total.toFixed(2) + 's', 'programs', PROGRAMS, 'err', c.gl().getError(), heard.join()); process.exit(0);

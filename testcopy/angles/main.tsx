// Test copy only. Plays every shot on the game's real board and measures, from where things are
// drawn on this screen, whether it points at its target, lands on it, and is heard as it lands.
import "./demo.css";
import { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { flushSync } from "react-dom";
import { Board } from "@/components/chess/Board";
import { FX, SHEETS, SHOT_CHOICES } from "@/fx/catalog";
import type { AttackFx } from "@/fx/types";
import { allLegalMoves } from "@/game/moves";
import { applyMove, initialStateFromDesign } from "@/game/rules";
import type { Color, Design, GameState, Move, Square } from "@/game/types";
import { custom } from "./scenes";

localStorage.setItem("play:animations", "1");
const none = () => [], no = () => false;
type View = { me: Color; flip: boolean; name: string };
const VIEWS: View[] = [
  { me: "w", flip: false, name: "White" }, { me: "b", flip: false, name: "Black" },
  { me: "w", flip: true, name: "White, board flipped" }, { me: "b", flip: true, name: "Black, board flipped" }];

function scene(rows: number, cols: number, id: AttackFx, by: Color, from: Square, to: Square): [GameState, GameState] {
  const foe: Color = by === "w" ? "b" : "w";
  const free: Square[] = [];
  for (const r of [0, rows - 1]) for (const c of [0, cols - 1]) if (!(r === from.r && c === from.c) && !(r === to.r && c === to.c)) free.push({ r, c });
  const design = { rows, cols, reserves: { w: {}, b: {} }, customPieces: [custom("u:demo", "Shooter", "R", { shot: id }, "A")],
    placements: [{ pieceId: "u:demo", color: by, ...from }, { pieceId: "N", color: foe, ...to }, { pieceId: "K", color: by, ...free[0] }, { pieceId: "K", color: foe, ...free[1] }] } as Design;
  let s = initialStateFromDesign(design); if (s.turn !== by) s = { ...s, turn: by };
  const m = { from, to, piece: { id: "u:demo", color: by }, captured: { id: "N", color: foe }, kind: "archerShoot" } as Move;
  return [s, applyMove(s, m)];
}
const mid = (el: Element) => { const b = el.getBoundingClientRect(); return { x: b.x + b.width / 2, y: b.y + b.height / 2, w: b.width }; };
const angleOf = (el: Element) => { const m = new DOMMatrix(getComputedStyle(el).transform); return Math.atan2(m.b, m.a); };
const nameOf = (a: Animation) => (a as CSSAnimation).animationName;
const elOf = (a: Animation) => (a.effect as KeyframeEffect).target as HTMLElement;
const part = (a: Animation) => a.effect!.getTiming();

interface Row { board: string; view: string; by: Color; id: AttackFx; dr: number; dc: number; turn: number; start: number; miss: number; hitMiss: number; gap: number; note: string }
function measure(host: HTMLElement, rows: number, cols: number, id: AttackFx, by: Color, v: View, from: Square, to: Square): Row {
  const [before, after] = scene(rows, cols, id, by, from, to);
  const root = createRoot(host);
  const show = (s: GameState) => flushSync(() => root.render(<Board state={s} humanColor={v.me} flipped={v.flip} legalFor={none} onMove={no} disabled />));
  show(before);
  const [us, them] = by === "w" ? ["White", "Black"] : ["Black", "White"];
  const a = mid(host.querySelector(`[aria-label="${us} Shooter"]`)!), b = mid(host.querySelector(`[aria-label="${them} Knight"]`)!);
  const board = host.querySelector<HTMLElement>(".grid")!, sq = board.getBoundingClientRect().width / cols;
  show(after);
  const all = host.getAnimations({ subtree: true }); all.forEach((x) => x.pause());
  const { shot, beam } = FX[id];
  const row: Row = { board: `${cols}x${rows}`, view: v.name, by, id, dr: to.r - from.r, dc: to.c - from.c, turn: 0, start: 0, miss: 0, hitMiss: 0, gap: 0, note: "" };
  const want = Math.atan2(b.y - a.y, b.x - a.x);
  const off = (t: number) => (Math.abs(Math.atan2(Math.sin(t - want), Math.cos(t - want))) * 180) / Math.PI;
  const far = (p: { x: number; y: number }, q: { x: number; y: number }) => Math.hypot(p.x - q.x, p.y - q.y) / sq;
  const frames = all.filter((x) => nameOf(x) === "fx-frames" && part(x).iterations === 1);
  let lands = 0;
  if (shot) {
    const fly = all.find((x) => nameOf(x) === "fx-fly"); if (!fly) { row.note = "no shot drawn"; root.unmount(); return row; }
    const t = part(fly), el = elOf(fly), body = el.firstElementChild!.firstElementChild!;
    lands = Number(t.delay) + Number(t.duration);
    const at = (ms: number) => { all.forEach((x) => { x.currentTime = ms; }); return mid(body); };
    const p0 = at(Number(t.delay)), p1 = at(lands - 0.001);
    const tip = angleOf(body); row.turn = Math.max(off(tip), off(Math.atan2(p1.y - p0.y, p1.x - p0.x)));
    row.start = far(p0, a);
    const nose = (shot.nose ?? 0) * sq; row.miss = far({ x: p1.x + nose * Math.cos(tip), y: p1.y + nose * Math.sin(tip) }, b);
  }
  if (beam) {
    const f = frames.find((x) => elOf(x).parentElement!.parentElement!.style.transform.includes("rotate"))!, box = elOf(f).parentElement!, turned = box.parentElement!;
    const tip = angleOf(turned); row.turn = off(tip);
    // The far end of the flame, from its own middle.
    const m = mid(box), half = box.offsetWidth / 2;
    const end = { x: m.x + half * Math.cos(tip), y: m.y + half * Math.sin(tip) }, begin = { x: m.x - half * Math.cos(tip), y: m.y - half * Math.sin(tip) };
    row.start = far(begin, a); row.miss = far(end, b);
  } else {
    const h = frames.find((x) => !elOf(x).parentElement!.parentElement!.style.transform); if (!h) row.note = "no hit drawn";
    else {
      const box = elOf(h).parentElement!.getBoundingClientRect(), tall = SHEETS[FX[id].hit!.sheet]; const c = { x: box.x + box.width / 2, y: tall.h > tall.w ? box.bottom - sq / 2 : box.y + box.height / 2 };
      row.hitMiss = far(c, b); row.gap = Number(part(h).delay) - lands;
    }
  }
  root.unmount();
  return row;
}
const LIMIT = { turn: 1, start: 0.03, miss: 0.05, hitMiss: 0.05, gap: 1 };
const bad = (r: Row) => !!r.note || r.turn > LIMIT.turn || (!FX[r.id].beam && (r.start > LIMIT.start || r.miss > LIMIT.miss)) || (!!FX[r.id].beam && (r.start > 0.3 || r.miss > 0.4)) || r.hitMiss > LIMIT.hitMiss || Math.abs(r.gap) > LIMIT.gap;

const OFFS: [number, number][] = [];
for (const [x, y] of [[0, 1], [1, 1]]) for (const k of [1, 2, 99]) for (const [r, c] of x ? [[1, 1], [1, -1], [-1, 1], [-1, -1]] : [[0, 1], [0, -1], [1, 0], [-1, 0]]) OFFS.push([r * k * y || 0, c * k * y || 0]);
for (const [r, c] of [[1, 2], [2, 1], [1, 3], [3, 1], [2, 3], [3, 2], [1, 4], [4, 3], [2, 11], [7, 1]]) for (const a of [1, -1]) for (const b of [1, -1]) OFFS.push([r * a, c * b]);
/** Fits a shot on the board: 99 means as far as it goes. */
function fit(rows: number, cols: number, [r, c]: [number, number]): [Square, Square] | null {
  if (Math.max(Math.abs(r), Math.abs(c)) === 99) { const k = Math.min(r ? rows - 1 : 99, c ? cols - 1 : 99); r = Math.sign(r) * k; c = Math.sign(c) * k; }
  if (Math.abs(r) >= rows || Math.abs(c) >= cols) return null;
  const f = (d: number, n: number) => (d >= 0 ? Math.floor((n - 1 - d) / 2) : n - 1 - Math.floor((n - 1 + d) / 2));
  const from = { r: f(r, rows), c: f(c, cols) }; return [from, { r: from.r + r, c: from.c + c }];
}
const SHOTS = SHOT_CHOICES.filter((x) => x !== "none");
const BOARDS: [number, number][] = [[5, 5], [8, 8], [12, 12], [6, 12], [14, 7]];
async function direction(host: HTMLElement, tell: (s: string) => void) {
  const out: Row[] = [];
  for (const [rows, cols] of BOARDS) for (const v of VIEWS) {
    for (const by of ["w", "b"] as Color[]) for (const o of OFFS) {
      const p = fit(rows, cols, o); if (!p) continue;
      const ids: AttackFx[] = cols === 8 && rows === 8 ? SHOTS : ["arrow", "boulder", "fire"];
      for (const id of ids) out.push(measure(host, rows, cols, id, by, v, ...p));
    }
    tell(`${out.length} shots measured`); await new Promise((r) => setTimeout(r));
  }
  return out;
}

interface Live { name: string; dist: number; wantHit: number; sawHit: number; heard: number[] }
/** Plays a few at full speed and compares when the hit is seen and when it is heard. */
async function timing(host: HTMLElement, tell: (l: Live[]) => void) {
  const beeps: number[] = []; const start = AudioScheduledSourceNode.prototype.start;
  const wrap = (C: any) => { const s = C.prototype.start; C.prototype.start = function (when = 0, ...x: any[]) { beeps.push(performance.now() + (when - this.context.currentTime) * 1000); return s.call(this, when, ...x); }; return () => { C.prototype.start = s; }; };
  const undo = [wrap(OscillatorNode), wrap(AudioBufferSourceNode)]; void start;
  const out: Live[] = [];
  const list: [AttackFx, number][] = [["arrow", 2], ["arrow", 7], ["boulder", 4], ["cannonball", 5], ["fireball", 3], ["ice", 4], ["bolt", 6], ["dagger", 2], ["lightning", 4], ["shark", 3], ["fire", 3]];
  for (const [id, d] of list) {
    const [before, after] = scene(8, 8, id, "w", { r: 0, c: 3 }, { r: d, c: 3 });
    const root = createRoot(host); const show = (s: GameState) => flushSync(() => root.render(<Board state={s} humanColor="w" flipped={false} legalFor={none} onMove={no} disabled />));
    show(before); await new Promise((r) => setTimeout(r, 700));
    beeps.length = 0; let saw = -1, t0 = 0;
    const seen = (e: AnimationEvent) => { if (e.animationName === "fx-frames" && saw < 0 && !(e.target as HTMLElement).style.animation.includes("infinite")) saw = performance.now() - t0; };
    host.addEventListener("animationstart", seen);
    t0 = performance.now(); show(after);
    const shotMs = FX[id].shot ? (FX[id].shot!.windup ?? 0) + Math.min(700, Math.max(180, 90 * d)) : 0;
    await new Promise((r) => setTimeout(r, 1500));
    host.removeEventListener("animationstart", seen); root.unmount();
    out.push({ name: FX[id].name, dist: d, wantHit: shotMs, sawHit: Math.round(saw), heard: [...new Set(beeps.map((b) => Math.round(b - t0)))] }); tell([...out]);
  }
  undo.forEach((f) => f()); return out;
}

function Still({ rows, cols, id, by, view, from, to, part: p }: { rows: number; cols: number; id: AttackFx; by: Color; view: View; from: Square; to: Square; part: number }) {
  const [[before, after]] = useState(() => scene(rows, cols, id, by, from, to)); const [on, setOn] = useState(false); const [box, setBox] = useState<HTMLElement | null>(null);
  useEffect(() => { const t = setTimeout(() => setOn(true), 300); return () => clearTimeout(t); }, []);
  useEffect(() => { if (!on || !box) return; const all = box.getAnimations({ subtree: true }); const fly = all.find((x) => nameOf(x) === "fx-fly"); const t = fly && part(fly);
    const when = t ? Number(t.delay) + Number(t.duration) * p + (p > 1 ? 1 : 0) : 260; all.forEach((x) => { x.pause(); x.currentTime = when; }); }, [on, box, p]);
  return <div ref={setBox}><Board state={on ? after : before} humanColor={view.me} flipped={view.flip} legalFor={none} onMove={no} disabled /></div>;
}
function Jugg({ me }: { me: Color }) {
  const [[before, after]] = useState(() => { const s = initialStateFromDesign({ rows: 8, cols: 8, reserves: { w: {}, b: {} }, placements: [["K", "w", 0, 0], ["K", "b", 7, 7], ["J", "w", 1, 3], ["J", "w", 1, 4], ["P", "b", 3, 3], ["N", "b", 5, 4]].map(([pieceId, color, r, c]) => ({ pieceId, color, r, c })) } as Design);
    const m = allLegalMoves(s).filter((x) => x.kind === "juggCharge").pop()!; return [s, applyMove(s, m)]; });
  const [on, setOn] = useState(false); const [box, setBox] = useState<HTMLElement | null>(null);
  useEffect(() => { const t = setTimeout(() => setOn(true), 300); return () => clearTimeout(t); }, []);
  useEffect(() => { if (on && box) box.getAnimations({ subtree: true }).forEach((x) => { x.pause(); x.currentTime = 200; }); }, [on, box]);
  return <div ref={setBox}><Board state={on ? after : before} humanColor={me} flipped={false} legalFor={none} onMove={no} disabled /></div>;
}
const EIGHT: [number, number][] = [[3, 0], [3, 3], [0, 3], [-3, 3], [-3, 0], [-3, -3], [0, -3], [3, -3]];
const ODD: [number, number][] = [[4, 1], [1, 4], [-2, 3], [-4, 1], [-3, -2], [-1, -4], [2, -4], [4, -3]];
function Pictures({ id, view, part }: { id: AttackFx; view: View; part: number }) {
  return <div className="grid grid-cols-4 gap-2">{[...EIGHT, ...ODD].map(([r, c]) => { const [f, t] = fit(6, 6, [r, c])!; return <Still key={`${r},${c}`} rows={6} cols={6} id={id} by="w" view={view} from={f} to={t} part={part} />; })}</div>;
}
const f2 = (n: number) => n.toFixed(2);
function App() {
  const [say, setSay] = useState("Ready."); const [rows, setRows] = useState<Row[] | null>(null); const [live, setLive] = useState<Live[] | null>(null); const [pics, setPics] = useState<null | { id: AttackFx; view: View; part: number }>(null); const [jugg, setJugg] = useState(false);
  const host = () => document.getElementById("host")!;
  const max = (list: Row[], k: "turn" | "start" | "miss" | "hitMiss" | "gap") => Math.max(0, ...list.map((r) => Math.abs(r[k])));
  const wrong = rows?.filter(bad) ?? [];
  const btn = "min-h-10 rounded-md border px-3 text-sm bg-card";
  return <main className="mx-auto max-w-2xl p-3 space-y-3 text-sm">
    <h1 className="text-lg font-semibold">Attack direction and timing check</h1>
    <div className="flex flex-wrap gap-2">
      <button className={btn} onClick={async () => { setRows(null); setSay("Measuring"); const r = await direction(host(), setSay); setRows(r); setSay("Directions measured."); }}>Measure directions</button>
      <button className={btn} onClick={async () => { setSay("Playing"); await timing(host(), setLive); setSay("Timing measured."); }}>Measure timing</button>
      <button className={btn} onClick={() => setPics({ id: "arrow", view: VIEWS[0], part: 0.6 })}>Arrows in flight, White</button>
      <button className={btn} onClick={() => setPics({ id: "arrow", view: VIEWS[1], part: 0.6 })}>Arrows in flight, Black</button>
      <button className={btn} onClick={() => setPics({ id: "arrow", view: VIEWS[0], part: 0.999 })}>Arrows landing</button>
      <button className={btn} onClick={() => setPics({ id: "fire", view: VIEWS[0], part: 1 })}>Fire breath</button>
      <button className={btn} onClick={() => setPics({ id: "dagger", view: VIEWS[2], part: 0.6 })}>Daggers, flipped</button>
      <button className={btn} onClick={() => setJugg(true)}>Juggernaut, both sides</button>
    </div>
    <p id="say">{say}</p>
    {rows && <section><p><b>{rows.length} shots, {wrong.length} wrong</b></p>
      <table className="w-full"><tbody><tr><th>attack</th><th>shots</th><th>angle off</th><th>starts off</th><th>lands off</th><th>hit off</th><th>gap ms</th></tr>
        {SHOTS.map((id) => { const l = rows.filter((r) => r.id === id); return <tr key={id}><td>{FX[id].name}</td><td>{l.length}</td><td>{f2(max(l, "turn"))}</td><td>{f2(max(l, "start"))}</td><td>{f2(max(l, "miss"))}</td><td>{f2(max(l, "hitMiss"))}</td><td>{f2(max(l, "gap"))}</td></tr>; })}
        {[...new Set(rows.map((r) => `${r.board}, ${r.view}`))].map((k) => { const l = rows.filter((r) => `${r.board}, ${r.view}` === k); return <tr key={k}><td>{k}</td><td>{l.length}</td><td>{f2(max(l, "turn"))}</td><td>{f2(max(l, "start"))}</td><td>{f2(max(l, "miss"))}</td><td>{f2(max(l, "hitMiss"))}</td><td>{f2(max(l, "gap"))}</td></tr>; })}</tbody></table>
      {wrong.slice(0, 20).map((r, i) => <p key={i}>{JSON.stringify(r)}</p>)}</section>}
    {live && <table className="w-full"><tbody><tr><th>attack</th><th>squares</th><th>hit planned</th><th>hit seen</th><th>heard at</th></tr>{live.map((l, i) => <tr key={i}><td>{l.name}</td><td>{l.dist}</td><td>{l.wantHit}</td><td>{l.sawHit}</td><td>{l.heard.join(", ")}</td></tr>)}</tbody></table>}
    {pics && <Pictures key={JSON.stringify(pics)} {...pics} />}
    {jugg && <div className="grid grid-cols-2 gap-2"><Jugg me="w" /><Jugg me="b" /></div>}
    <div id="host" className="max-w-md" />
  </main>;
}
createRoot(document.getElementById("root")!).render(<App />);

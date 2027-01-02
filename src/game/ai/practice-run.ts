/**
 * Runs practice for one game.
 *
 * It keeps going until the computer is a level better, the player stops it, or it
 * has nothing more to learn, and picks up where it left off next time. The games themselves are played by
 * `practice.worker.ts`, away from the page.
 */
import type { Design } from "../types";
import { fromPlaybook, type Learned } from "./learned";
import { loadPlaybook } from "./playbook";
import type { PracticeMessage, PracticeRequest } from "./practice.worker";
import { withStyle, type PlayStyle } from "./style";
import { knowsFor, loadTraining, saveTraining, type Training } from "./training";
import { noTally, verdict, type Tally } from "./verdict";

/** Games before the first new version, and before each one after that. */
export const FIRST_LESSON = 240;
const NEXT_LESSON = 160;
const MOST_SAMPLES = 700;
/** After this many new versions in a row that were no better, practice has done what it can. */
const ENOUGH = 3;

export type Doing = "starting" | "playing" | "testing" | "stopped" | "better" | "done" | "failed";
export interface Progress {
  id: string;
  doing: Doing;
  training: Training;
  /** 0 to 1, for the part it's doing now. */
  part: number;
  gamesPerMinute: number;
}

/** Half the cores at most, and never more than three, so the page and the phone stay usable. */
function helpers(): number {
  const cores = (typeof navigator !== "undefined" && navigator.hardwareConcurrency) || 2;
  const touch = typeof matchMedia !== "undefined" && matchMedia("(pointer: coarse)").matches;
  return Math.max(1, Math.min(touch ? 2 : 3, Math.floor(cores / 2)));
}

export class Run {
  private workers: Worker[] = [];
  private doing: Doing = "starting";
  private t: Training;
  private learning = false;
  private began = 0;
  private played = 0;
  private lastSave = 0;
  private listeners = new Set<(p: Progress) => void>();
  private readonly base: Learned;
  private readonly style: PlayStyle | null;

  constructor(
    readonly id: string,
    private readonly design: Design,
    private readonly onEnd?: (how: Doing) => void,
  ) {
    this.t = loadTraining(id, design);
    // Asked to go on after it had finished: learn from newer games than last time.
    if (this.t.done)
      this.t = {
        ...this.t,
        done: false,
        misses: 0,
        samples: this.t.samples.slice(-FIRST_LESSON / 3),
      };
    const knows = knowsFor(id, design);
    this.base = knows.learned ?? fromPlaybook(loadPlaybook(id));
    this.style = knows.style;
    for (let i = helpers(); i > 0; i--) this.hire(i);
    void this.stayAwake();
  }

  /** What the computer uses now: proven training, the opponent that came with the game, or old lessons. */
  private get now(): Learned {
    return withStyle(this.t.learned ?? this.base, this.style)!;
  }

  /** A phone that goes to sleep stops practicing, so ask it to stay awake. */
  private awake: { release(): Promise<void> } | null = null;
  private async stayAwake(): Promise<void> {
    try {
      this.awake = (await navigator.wakeLock?.request("screen")) ?? null;
      if (this.over) void this.awake?.release();
    } catch {
      /* not allowed here: practice just takes longer */
    }
  }

  private hire(n: number): void {
    const w = new Worker(new URL("./practice.worker.ts", import.meta.url), { type: "module" });
    this.workers.push(w);
    w.onerror = () => this.end("failed");
    w.onmessage = (ev: MessageEvent<PracticeMessage>) => this.hear(w, ev.data);
    const seed = (Date.now() ^ (n * 7919)) & 0x7fffffff;
    this.tell(w, { type: "start", design: JSON.parse(JSON.stringify(this.design)), seed });
  }

  private tell(w: Worker, q: PracticeRequest): void {
    w.postMessage(q);
  }

  private next(w: Worker): void {
    const t = this.t;
    if (this.over) return;
    if (t.test) {
      this.doing = "testing";
      return this.tell(w, { type: "pair", learned: withStyle(t.test.learned, this.style)!, old: this.now });
    }
    this.doing = "playing";
    if (!this.learning && t.samples.length >= this.wanted) {
      this.learning = true;
      return this.tell(w, { type: "learn", samples: t.samples, from: t.learned ?? this.base });
    }
    this.tell(w, { type: "game", learned: this.now });
  }

  /** How many games it needs before trying a new version. Each try gets more to go on. */
  private get wanted(): number {
    return Math.min(MOST_SAMPLES, FIRST_LESSON + this.t.misses * NEXT_LESSON);
  }

  private count(results: number[], plies: number[]): void {
    const t = this.t;
    for (const r of results) t.sides[r === 1 ? "w" : r === 0 ? "b" : "d"]++;
    for (const p of plies) t.plies += p;
    this.played += results.length;
    t.speed.games += results.length;
  }

  private hear(w: Worker, m: PracticeMessage): void {
    if (this.over) return;
    const t = this.t;
    if (m.type === "failed") return this.end("failed");
    if (m.type === "ready") this.began ||= Date.now();
    if (m.type === "game") {
      this.count([m.sample.r], [m.sample.plies]);
      t.samples.push(m.sample);
      if (t.samples.length > MOST_SAMPLES) t.samples.shift();
    }
    if (m.type === "learned") {
      this.learning = false;
      t.test = { learned: m.learned, tally: noTally() };
    }
    if (m.type === "pair") {
      this.count(m.pair.white, m.pair.plies);
      if (t.test) this.judge(m.pair.score);
    }
    if (this.over) return;
    if (Date.now() - this.lastSave > 4000) this.save();
    this.next(w);
    this.tellAll();
  }

  private judge(score: number): void {
    const t = this.t,
      { tally, learned } = t.test!;
    tally.pairs++;
    tally.points += score;
    tally.squares += score * score;
    const v = verdict(tally);
    if (v === "more") return;
    t.test = null;
    if (v === "keep") {
      t.learned = learned;
      t.proof = { score: Math.round((50 * tally.points) / tally.pairs), games: tally.pairs * 2 };
      t.misses = 0;
      // The stronger version plays differently, so learn the next step mostly from its own games.
      t.samples = t.samples.slice(-Math.floor(FIRST_LESSON / 3));
      t.level++;
      return this.end("better");
    } else if (++t.misses >= ENOUGH) {
      t.done = true;
      return this.end("done");
    }
    this.save();
  }

  private save(): void {
    this.lastSave = Date.now();
    if (this.began) this.t.speed.seconds += (Date.now() - this.began) / 1000;
    this.began = Date.now();
    saveTraining(this.id, this.t);
  }

  private get over(): boolean {
    return this.doing === "stopped" || this.doing === "better" || this.doing === "done" || this.doing === "failed";
  }

  private end(how: Doing): void {
    if (this.over) return;
    this.doing = how;
    this.save();
    for (const w of this.workers) w.terminate();
    this.workers = [];
    void this.awake?.release().catch(() => {});
    if (active === this) active = null;
    this.tellAll();
    this.onEnd?.(how);
  }

  stop(): void {
    this.end("stopped");
  }

  get progress(): Progress {
    const t = this.t;
    const seconds =
      t.speed.seconds + (this.began && !this.over ? (Date.now() - this.began) / 1000 : 0);
    return {
      id: this.id,
      doing: this.doing,
      training: { ...t },
      part: t.test ? testPart(t.test.tally) : Math.min(1, t.samples.length / this.wanted),
      gamesPerMinute: seconds > 5 ? Math.round((60 * t.speed.games) / seconds) : 0,
    };
  }
  private tellAll(): void {
    const p = this.progress;
    for (const f of this.listeners) f(p);
  }
  listen(f: (p: Progress) => void): () => void {
    this.listeners.add(f);
    f(this.progress);
    return () => this.listeners.delete(f);
  }
}

/** A test can end early, so this goes by games against the most it may need. */
const testPart = (t: Tally) => Math.min(1, t.pairs / 200);

let active: Run | null = null;
export const practicing = (id: string): Run | null => (active?.id === id ? active : null);

/** One game practices at a time. */
export function startPractice(id: string, design: Design, onEnd?: (how: Doing) => void): Run {
  if (active?.id === id) return active;
  active?.stop();
  active = new Run(id, design, onEnd);
  return active;
}
export function stopPractice(): void {
  active?.stop();
}

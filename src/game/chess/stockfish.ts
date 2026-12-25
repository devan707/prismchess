/**
 * Talks to Stockfish. The engine is a separate GPL program in public/engine that
 * runs in a worker of its own. We only send it lines of text and read lines back,
 * and none of its code is part of this game. See THIRD_PARTY_NOTICES.md.
 */

export const ENGINE_URL = "/engine/stockfish-19-lite-single.js";

/** Where the lines go. A worker in the browser, a child process in tests. */
export interface EngineWire {
  send(line: string): void;
  onLine(fn: (line: string) => void): void;
  onError?(fn: (e: Error) => void): void;
  close(): void;
}

/** From the side to move. Exactly one of the two is set. */
export interface Score {
  cp?: number;
  mate?: number;
}

export interface EngineLine {
  move: string;
  score: Score;
  depth: number;
  pv: string[];
}

export interface EngineAnswer {
  best: string | null;
  /** Best first. One for each line asked for, fewer when there are fewer moves. */
  lines: EngineLine[];
  /** What it thought along the way: looks[3] is its ranking when it had looked 3 deep.
   *  Only when asked for. */
  looks?: EngineLine[][];
}

export interface EngineQuestion {
  /** Moves from the usual starting position. */
  moves: string[];
  depth?: number;
  nodes?: number;
  ms?: number;
  /** How many moves to rank. */
  lines?: number;
  /** Also keep what it thought at every depth before the last. */
  looks?: boolean;
  /** Rating to play at, 1320 to 3190. Leave out for full strength. */
  elo?: number;
}

export function parseInfo(line: string): (EngineLine & { rank: number }) | null {
  if (!line.startsWith("info ") || !line.includes(" pv ")) return null;
  if (line.includes("upperbound") || line.includes("lowerbound")) return null;
  const score = / score (cp|mate) (-?\d+)/.exec(line);
  const pv = / pv (.+)$/.exec(line);
  if (!score || !pv) return null;
  const moves = pv[1].trim().split(/\s+/);
  return {
    rank: Number(/ multipv (\d+)/.exec(line)?.[1] ?? 1),
    depth: Number(/ depth (\d+)/.exec(line)?.[1] ?? 0),
    score: score[1] === "cp" ? { cp: Number(score[2]) } : { mate: Number(score[2]) },
    move: moves[0],
    pv: moves,
  };
}

export class Stockfish {
  private waiting: ((line: string) => void) | null = null;
  private fail: ((e: Error) => void) | null = null;
  private queue: Promise<unknown> = Promise.resolve();
  private set = new Map<string, string>();
  private broken: Error | null = null;

  constructor(private wire: EngineWire) {
    wire.onLine((line) => this.waiting?.(line.trim()));
    wire.onError?.((e) => {
      this.broken = e;
      this.fail?.(e);
    });
  }

  private until(done: (line: string) => boolean, onLine?: (line: string) => void): Promise<void> {
    return new Promise((resolve, reject) => {
      if (this.broken) return reject(this.broken);
      this.fail = reject;
      this.waiting = (line) => {
        onLine?.(line);
        if (!done(line)) return;
        this.waiting = null;
        this.fail = null;
        resolve();
      };
    });
  }

  /** One thing at a time, in order. */
  private next<T>(job: () => Promise<T>): Promise<T> {
    const run = this.queue.then(job);
    this.queue = run.catch(() => {});
    return run;
  }

  start(): Promise<void> {
    return this.next(async () => {
      const ok = this.until((l) => l === "uciok");
      this.wire.send("uci");
      await ok;
    });
  }

  private option(name: string, value: string) {
    if (this.set.get(name) === value) return;
    this.set.set(name, value);
    this.wire.send(`setoption name ${name} value ${value}`);
  }

  ask(q: EngineQuestion, signal?: AbortSignal): Promise<EngineAnswer> {
    return this.next(async () => {
      if (signal?.aborted) throw new Error("cancelled");
      this.option("MultiPV", String(q.lines ?? 1));
      this.option("UCI_LimitStrength", q.elo ? "true" : "false");
      if (q.elo) this.option("UCI_Elo", String(q.elo));
      const ready = this.until((l) => l === "readyok");
      this.wire.send("isready");
      await ready;

      const lines = new Map<number, EngineLine>();
      const looks: Map<string, EngineLine>[] = [];
      let best: string | null = null;
      const done = this.until(
        (l) => l.startsWith("bestmove"),
        (l) => {
          const info = parseInfo(l);
          if (info) {
            const { rank, ...line } = info;
            lines.set(rank, line);
            if (q.looks) (looks[line.depth] ??= new Map()).set(line.move, line);
          } else if (l.startsWith("bestmove")) {
            const m = l.split(/\s+/)[1];
            best = m && m !== "(none)" ? m : null;
          }
        },
      );
      const stop = () => this.wire.send("stop");
      signal?.addEventListener("abort", stop, { once: true });
      const go = [
        "go",
        q.depth ? `depth ${q.depth}` : "",
        q.nodes ? `nodes ${q.nodes}` : "",
        q.ms ? `movetime ${Math.round(q.ms)}` : "",
      ];
      this.wire.send(`position startpos${q.moves.length ? ` moves ${q.moves.join(" ")}` : ""}`);
      this.wire.send(go.filter(Boolean).join(" "));
      try {
        await done;
      } finally {
        signal?.removeEventListener("abort", stop);
      }
      if (signal?.aborted) throw new Error("cancelled");
      return {
        best,
        lines: [...lines.entries()].sort((a, b) => a[0] - b[0]).map(([, l]) => l),
        ...(q.looks && { looks: looks.map((l) => [...l.values()]) }),
      };
    });
  }

  newGame(): Promise<void> {
    return this.next(async () => {
      this.wire.send("ucinewgame");
      const ready = this.until((l) => l === "readyok");
      this.wire.send("isready");
      await ready;
    });
  }

  close() {
    this.broken = new Error("closed");
    this.fail?.(this.broken);
    this.wire.close();
  }
}

function workerWire(): EngineWire {
  const w = new Worker(ENGINE_URL);
  return {
    send: (line) => w.postMessage(line),
    onLine: (fn) => {
      w.onmessage = (e: MessageEvent) => {
        if (typeof e.data === "string") for (const line of e.data.split("\n")) fn(line);
      };
    },
    onError: (fn) => {
      w.onerror = (e) => fn(new Error(e.message || "Stockfish stopped"));
    },
    close: () => w.terminate(),
  };
}

const LOAD_LIMIT_MS = 45_000;

let shared: Promise<Stockfish> | null = null;

/** The one engine of this tab. The first call downloads it, about 1.2 MB zipped. */
export function loadStockfish(): Promise<Stockfish> {
  if (shared) return shared;
  const p = (async () => {
    const engine = new Stockfish(workerWire());
    // A download that breaks off halfway gives no error, only silence.
    const late = setTimeout(() => engine.close(), LOAD_LIMIT_MS);
    try {
      await engine.start();
    } finally {
      clearTimeout(late);
    }
    return engine;
  })();
  shared = p;
  // A failed download may work next time.
  p.catch(() => {
    if (shared === p) shared = null;
  });
  return p;
}

/** After a crash: throw the engine away, so the next call starts a new one. */
export function dropStockfish() {
  const old = shared;
  shared = null;
  old?.then((e) => e.close()).catch(() => {});
}

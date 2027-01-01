import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";

/** Run the real music code with controllable audio, without playing or saving a game. */
function player(kind: "rooms" | "throne" | "dungeon") {
  const file = kind === "dungeon" ? "src/quests/frame/scenes.js" : `public/castle/${kind}/game.js`;
  const text = readFileSync(file, "utf8");
  const code = kind === "dungeon"
    ? text.slice(0, text.indexOf("// ---- Scenes ----"))
    : text.slice(text.indexOf(kind === "rooms" ? "// ---- sound" : "/** The music, made"), text.indexOf("// ---- drawing"));
  let starts = 0, fetches = 0, fail = false;
  const gains: number[] = [], contexts: FakeContext[] = [];
  const events: Record<string, () => void> = {};
  class FakeContext {
    state = "suspended";
    currentTime = 0;
    destination = {};
    constructor() { contexts.push(this); }
    resume() { this.state = "running"; return Promise.resolve(); }
    suspend() { this.state = "suspended"; return Promise.resolve(); }
    close() { this.state = "closed"; return Promise.resolve(); }
    decodeAudioData() { return Promise.resolve({}); }
    createGain() {
      const g = { gain: { value: 0, setTargetAtTime: (v: number) => gains.push(v) }, connect: () => g };
      return g;
    }
    createBufferSource() { return { connect: (node: unknown) => node, start: () => starts++, stop: () => {} }; }
  }
  const host = { sound: { effects: 1, music: 1 }, quest: "test", music: ["", "first", "second", "third"] };
  const api = new Function("window", "document", "HOST", "fetch", "addEventListener", "setTimeout", `
    let onSound;
    const VOL = HOST.sound, no = 2, end = null, stage = 1, G = {}, DUNGEONS = [], sound = true;
    ${code}
    return {
      start: () => ${kind === "dungeon" ? "music(1)" : "score()"},
      tap: () => ${kind === "dungeon" ? "openSound()" : "wake()"},
      sound: () => ${kind === "dungeon" ? "openSound()" : "onSound()"}
    };
  `)(
    { AudioContext: FakeContext },
    { hidden: false, addEventListener: (e: string, fn: () => void) => { events[e] = fn; } },
    host,
    async () => { fetches++; if (fail) throw new Error("offline"); return { ok: true, arrayBuffer: async () => new ArrayBuffer(1) }; },
    (e: string, fn: () => void) => { events[e] = fn; },
    () => 0,
  );
  // Complete the asynchronous download and decoding chain.
  const settle = async () => { for (let i = 0; i < 15; i++) await Promise.resolve(); };
  return { api, host, events, contexts, gains, settle, starts: () => starts, fetches: () => fetches, fail: (v: boolean) => { fail = v; } };
}

for (const kind of ["rooms", "throne", "dungeon"] as const) {
  test(`${kind}: leaving a level closes its audio and later taps cannot revive it`, async () => {
    const p = player(kind);
    p.api.start(); p.api.tap(); await p.settle();
    expect(p.starts()).toBe(1);
    p.events["quest-dispose"]();
    p.events["pagehide"]();
    expect(p.contexts[0].state).toBe("closed");
    p.api.tap(); p.api.start(); await p.settle();
    expect(p.starts()).toBe(1);
  });

  test(`${kind}: closing while a track loads prevents late playback`, async () => {
    const p = player(kind);
    p.api.start(); p.api.tap(); p.events["quest-dispose"]();
    await p.settle();
    expect(p.starts()).toBe(0);
  });

  test(`${kind}: switching sound on starts a restored level without another board tap`, async () => {
    const p = player(kind);
    p.api.start();
    await p.settle();
    expect(p.starts()).toBe(0);
    p.api.sound();
    await p.settle();
    expect(p.starts()).toBe(1);
    expect(p.contexts[0].state).toBe("running");
    expect(p.gains.some(v => v > 0)).toBe(true);
  });

  test(`${kind}: a later tap recovers interrupted music without starting overlapping tracks`, async () => {
    const p = player(kind);
    p.api.start(); p.api.tap(); await p.settle();
    p.contexts[0].state = "suspended";
    p.events["pointerdown"](); await p.settle();
    expect(p.contexts[0].state).toBe("running");
    expect(p.starts()).toBe(1);
  });

  test(`${kind}: music off stays silent and switching it on restores audible gain`, async () => {
    const p = player(kind);
    p.host.sound.music = 0;
    p.api.start(); p.api.sound(); await p.settle();
    expect(p.gains.some(v => v > 0)).toBe(false);
    p.host.sound.music = 1;
    p.api.sound(); await p.settle();
    expect(p.gains.at(-1)).toBeGreaterThan(0);
  });

  test(`${kind}: a failed track can retry on the next tap`, async () => {
    const p = player(kind);
    p.fail(true); p.api.start(); p.api.tap(); await p.settle();
    expect(p.starts()).toBe(0);
    p.fail(false); p.events["pointerdown"](); await p.settle();
    expect(p.starts()).toBe(1);
    expect(p.fetches()).toBeGreaterThan(1);
  });
}
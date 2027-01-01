import { afterAll, expect, test } from "bun:test";
import { tapeOf } from "../src/audio/tape";

const originalWindow = globalThis.window;
const originalFetch = globalThis.fetch;
const ramps: number[] = [], targets: number[] = [], starts: number[] = [];
const sources: { loop: boolean; stopped: boolean }[] = [];
class Context {
  state = "running";
  currentTime = 1;
  destination = {};
  createGain() { return { gain: { value: 0, setValueAtTime() {}, cancelScheduledValues() {}, linearRampToValueAtTime(v: number) { ramps.push(v); }, setTargetAtTime(v: number) { targets.push(v); } }, connect() {}, disconnect() {} }; }
  createBufferSource() {
    const source = { loop: false, stopped: false, buffer: null, connect() {}, start(_when: number, offset: number) { starts.push(offset); }, stop() { this.stopped = true; } };
    sources.push(source);
    return source;
  }
  decodeAudioData() { return Promise.resolve({ duration: 0.001 }); }
  addEventListener() {}
  removeEventListener() {}
}
Object.defineProperty(globalThis, "window", { configurable: true, value: { AudioContext: Context } });
globalThis.fetch = (() => Promise.resolve({ arrayBuffer: () => Promise.resolve(new ArrayBuffer(1)) })) as unknown as typeof fetch;
afterAll(() => {
  Object.defineProperty(globalThis, "window", { configurable: true, value: originalWindow });
  globalThis.fetch = originalFetch;
});
const decoded = async () => { for (let i = 0; i < 8; i++) await Promise.resolve(); };

test("the reader-paced score repeats and fades into the campfire", async () => {
  const tape = tapeOf("campfire", 0.6, { loop: true, fadeIn: 1200 })!;
  await tape.play();
  await decoded();
  expect(sources.at(-1)?.loop).toBe(true);
  expect(starts.at(-1)).toBeLessThan(0.001);
  expect(ramps.at(-1)).toBe(0.6);
  tape.end();
});
test("music off stays silent even when effects are enabled", async () => {
  const tape = tapeOf("campfire", 0, { loop: true, fadeIn: 1200 })!;
  await tape.play();
  await decoded();
  expect(ramps.at(-1)).toBe(0);
  tape.setVolume(0.6);
  expect(targets.at(-1)).toBe(0.6);
  tape.setVolume(0);
  expect(targets.at(-1)).toBe(0);
  tape.end();
});
test("leaving fades out and settings cannot undo that fade", async () => {
  const tape = tapeOf("campfire", 0.6, { loop: true, fadeIn: 1200 })!;
  await tape.play();
  await decoded();
  tape.fade(450);
  const before = targets.length;
  tape.setVolume(1);
  expect(ramps.at(-1)).toBe(0);
  expect(targets.length).toBe(before);
  tape.end();
  expect(sources.at(-1)?.stopped).toBe(true);
});
test("a download finishing after the story closes cannot start music", async () => {
  const before = sources.length;
  const tape = tapeOf("campfire", 0.6, { loop: true, fadeIn: 1200 })!;
  await tape.play();
  tape.end();
  await decoded();
  await tape.play();
  expect(sources.length).toBe(before);
});
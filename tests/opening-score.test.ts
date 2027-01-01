import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";

const text = readFileSync("src/quests/frame/scenes.js", "utf8");
const code = text.slice(text.indexOf("async function openingScene"), text.indexOf("/** Story cards"));
function opening(musicOn: boolean) {
  const cues: number[] = [], gains: number[] = [];
  const host = { music: ["", "", "", "", "opening"], art: {}, sound: { music: musicOn ? 1 : 0, effects: 1 } };
  let tape: { muted: boolean; paused: boolean } | null = null;
  class Audio {
    muted = false;
    paused = false;
    pause() { this.paused = true; }
  }
  const g = { gain: { value: 0, cancelScheduledValues() {}, setValueAtTime() {}, linearRampToValueAtTime(v: number) { gains.push(v); }, setTargetAtTime(v: number) { gains.push(v); } }, connect() {}, disconnect() {} };
  let done = () => {};
  const api = new Function("HOST", "Audio", "document", "music", "room", "playFilm", `
    const still = false, SOUND = { stage: 2 }; let film, filmTape, disposed = false;
    ${code}
    return { start: () => openingScene({ name: "Raid", opening: {} }), settings: () => film() };
  `)(host, Audio, { getElementById: () => ({ animate() {}, className: "", hidden: true, innerHTML: "" }) }, (n: number) => cues.push(n), { currentTime: 0, destination: {}, createGain: () => g, createMediaElementSource: () => ({ connect() {}, disconnect() {} }) }, async (_s: unknown, _q: unknown, _name: unknown, options: { tape: typeof tape }) => { tape = options.tape; await new Promise<void>(r => { done = r; }); });
  return { api, cues, gains, host, finish: () => done(), tape: () => tape };
}

test("the opening suspends game music and hands it back when it ends", async () => {
  const p = opening(true), running = p.api.start();
  expect(p.cues).toEqual([0]);
  expect(p.gains.at(-1)).toBe(0.8);
  p.finish(); await running;
  expect(p.cues).toEqual([0, 2]);
  expect(p.tape()?.paused).toBe(true);
});
test("effects on cannot unmute opening music when Music is off", async () => {
  const p = opening(false), running = p.api.start();
  expect(p.tape()?.muted).toBe(true);
  expect(p.gains.at(-1)).toBe(0);
  p.host.sound.music = 1; p.api.settings();
  expect(p.tape()?.muted).toBe(false);
  expect(p.gains.at(-1)).toBe(0.8);
  p.finish(); await running;
});
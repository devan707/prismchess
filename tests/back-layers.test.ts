import { afterAll, beforeEach, expect, test } from "bun:test";

// A browser's history, as far as the back button goes.
const real = globalThis.window;
let entries: unknown[] = [];
let at = 0;
let hear: () => void = () => {};
const go = (n: number) => setTimeout(() => { at += n; hear(); }, 0);
class FakeHistory {
  get state() { return entries[at]; }
  pushState(s: unknown) { entries = [...entries.slice(0, ++at), s]; }
  go(n: number) { go(n); }
}
Object.assign(globalThis, { History: FakeHistory, window: { history: new FakeHistory(), addEventListener: (_: string, f: () => void) => { hear = f; } } });
const { openLayer } = await import("../src/lib/back-layers");
afterAll(() => { globalThis.window = real; });
const settle = () => new Promise((r) => setTimeout(r, 5));
const phoneBack = async () => { go(-1); await settle(); };

beforeEach(() => { entries = [{ key: "home" }, { key: "lobby" }]; at = 1; });

test("back takes off the newest screen only, then leaves the page", async () => {
  const shut: string[] = [];
  openLayer(() => shut.push("games"));
  openLayer(() => shut.push("details"));
  await phoneBack();
  expect(shut).toEqual(["details"]);
  await phoneBack();
  expect(shut).toEqual(["details", "games"]);
  expect(at).toBe(1);
  await phoneBack();
  expect(at).toBe(0);
  expect(shut.length).toBe(2);
});

test("closing with a button leaves nothing behind and keeps the one under it open", async () => {
  const shut: string[] = [];
  const games = openLayer(() => shut.push("games"));
  const details = openLayer(() => shut.push("details"));
  details();
  await settle();
  expect(at).toBe(2);
  expect(shut).toEqual([]);
  games();
  await settle();
  expect(at).toBe(1);
});

test("choosing a game closes both at once", async () => {
  const a = openLayer(() => {});
  const b = openLayer(() => {});
  b();
  a();
  await settle();
  expect(at).toBe(1);
});

test("going to another page from a screen isn't undone", async () => {
  const off = openLayer(() => {});
  window.history.pushState({ key: "match" }, "");
  off();
  await settle();
  expect(window.history.state).toEqual({ key: "match" });
});

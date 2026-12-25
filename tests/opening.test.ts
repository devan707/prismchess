import { describe, expect, test } from "bun:test";
import { holdLeft, OPENING_MS, OPENING_SCRIPT, type Opening } from "../src/lib/opening";

const open = (o: Partial<Opening>): Opening => ({ fresh: true, first: 0, art: 0, ...o });

describe("how long the loading screen stays", () => {
  test("a fast opening counts from the moment the picture shows", () => {
    expect(holdLeft(open({ first: 100, art: 180 }), 400)).toBe(180 + OPENING_MS - 400);
  });
  test("a slow opening waits for nothing more", () => {
    expect(holdLeft(open({ first: 100, art: 180 }), 180 + OPENING_MS)).toBe(0);
    expect(holdLeft(open({ first: 100, art: 180 }), 9000)).toBe(0);
  });
  test("a picture that came very late doesn't start the count again", () => {
    expect(holdLeft(open({ first: 100, art: 5000 }), 5100)).toBe(0);
  });
  test("no picture yet: counts from the soft one", () => {
    expect(holdLeft(open({ first: 100 }), 600)).toBe(100 + OPENING_MS - 600);
  });
  test("a refresh, a hidden page or a missing script never waits", () => {
    expect(holdLeft(open({ fresh: false, first: 100, art: 180 }), 400)).toBe(0);
    expect(holdLeft(open({}), 400)).toBe(0);
    expect(holdLeft(undefined, 400)).toBe(0);
  });
});

/** Runs the script the way the page does, with a stand-in for the browser. */
function visit(address: string, stored: Map<string, string> | null) {
  const url = new URL(address, "https://game.test");
  const marks: string[] = [];
  const w: any = {
    location: url, addEventListener() {},
    requestAnimationFrame: (f: (t: number) => void) => f(50),
    get sessionStorage() {
      if (!stored) throw new Error("blocked");
      return { getItem: (k: string) => stored.get(k) ?? null, setItem: (k: string, v: string) => void stored.set(k, v) };
    },
  };
  const d = { hidden: false, documentElement: { setAttribute: (n: string) => marks.push(n) }, querySelector: () => null, addEventListener() {} };
  new Function("window", "document", OPENING_SCRIPT)(w, d);
  return { ...(w.__pcOpening as Opening), marks };
}

describe("what counts as opening the game", () => {
  test("the front page, for the first time in a while", () => {
    expect(visit("/", new Map()).fresh).toBe(true);
    expect(visit("/", new Map([["pc:last-here", String(Date.now() - 3_600_000)]])).fresh).toBe(true);
  });
  test("not a refresh", () => {
    const kept = new Map<string, string>();
    visit("/", kept);
    const again = visit("/", kept);
    expect(again.fresh).toBe(false);
    expect(again.marks).toContain("data-pc-again");
  });
  test("not an invite, a shared game, or the way back from a sign-in", () => {
    for (const a of ["/join/abc", "/g/castle-siege", "/multiplayer", "/?code=1", "/#access_token=1"]) expect(visit(a, new Map()).fresh).toBe(false);
  });
  test("nothing waits where the browser keeps nothing", () => {
    expect(visit("/", null).fresh).toBe(false);
  });
  test("the pictures always get shown", () => {
    expect(visit("/", new Map()).marks.sort()).toEqual(["data-pc-art", "data-pc-title"]);
  });
});

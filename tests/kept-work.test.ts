import { beforeEach, expect, test } from "bun:test";

// These files keep a player's work in the browser, so give them one to keep it in.
const store = () => {
  const m = new Map<string, string>();
  return new Proxy({
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => void m.set(k, String(v)),
    removeItem: (k: string) => void m.delete(k),
    clear: () => m.clear(),
  }, { ownKeys: () => [...m.keys()], getOwnPropertyDescriptor: () => ({ enumerable: true, configurable: true }) });
};
Object.assign(globalThis, { localStorage: store(), sessionStorage: store() });
beforeEach(() => { localStorage.clear(); sessionStorage.clear(); });

const { loadWork, saveWork, unfinishedWork } = await import("../src/lib/sandbox-work");
const { loadDraft, madeFrom, rememberMade } = await import("../src/lib/make-draft");
const { TEMPLATES } = await import("../src/game/templates");
const design = TEMPLATES[0].build();
const work = { name: "Mine", description: "", design };

test("a game that was never saved is still there after the tab closes", () => {
  saveWork({ ...work, unsaved: true });
  sessionStorage.clear();
  expect(unfinishedWork()?.name).toBe("Mine");
});
test("a saved game isn't offered again", () => {
  saveWork({ ...work, unsaved: true });
  saveWork({ ...work, unsaved: false });
  expect(unfinishedWork()).toBeNull();
  sessionStorage.clear();
  expect(loadWork()).toBeNull();
});
test("a game from a template keeps its changes on that page", () => {
  saveWork({ ...work, unsaved: true, make: TEMPLATES[0].id });
  expect(unfinishedWork()).toBeNull();
  expect(loadDraft(TEMPLATES[0].id)?.name).toBe("Mine");
});
test("a saved game remembers the template it was made on", () => {
  rememberMade("a", "x");
  rememberMade("b", "y");
  expect([madeFrom("a"), madeFrom("b"), madeFrom("c")]).toEqual(["x", "y", null]);
});

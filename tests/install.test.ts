import { afterEach, expect, test } from "bun:test";
import { installWay } from "../src/lib/install";

const g = globalThis as Record<string, unknown>;
const before = { window: g.window, navigator: g.navigator, matchMedia: g.matchMedia };
afterEach(() => { for (const [k, v] of Object.entries(before)) Object.defineProperty(g, k, { value: v, configurable: true, writable: true }); });
const on = (userAgent: string, more: Record<string, unknown> = {}, standalone = false) => {
  Object.defineProperty(g, "window", { value: {}, configurable: true, writable: true });
  Object.defineProperty(g, "navigator", { value: { userAgent, maxTouchPoints: 0, ...more }, configurable: true, writable: true });
  Object.defineProperty(g, "matchMedia", { value: () => ({ matches: standalone }), configurable: true, writable: true });
  return installWay();
};

test("phones are shown how, and nobody else is", () => {
  expect(on("Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)")).toBe("iphone");
  expect(on("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15)", { maxTouchPoints: 5 })).toBe("iphone"); // an iPad
  expect(on("Mozilla/5.0 (Linux; Android 15; Pixel 9)")).toBe("android");
  expect(on("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15)")).toBeNull();
});

test("nothing is offered once it's open from the home screen", () => {
  expect(on("Mozilla/5.0 (Linux; Android 15; Pixel 9)", {}, true)).toBeNull();
  expect(on("Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)", { standalone: true })).toBeNull();
});

import { beforeEach, expect, test } from "bun:test";
import { saveTerms, type TermsYes } from "../src/lib/save-terms";

const yes = { tos_version: "b", privacy_version: "a" };
const store = new Map<string, string>();
Object.defineProperty(globalThis, "localStorage", { configurable: true, value: { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v), removeItem: (k: string) => void store.delete(k) } });
let sent: TermsYes[] = [], signedIn = 0;
const again = async () => { signedIn++; };
beforeEach(() => { sent = []; signedIn = 0; store.clear(); });

test("a yes that gets through is sent once", async () => {
  await saveTerms(yes, async (d) => { sent.push(d); }, again);
  expect(sent).toEqual([yes]);
  expect(signedIn).toBe(0);
});

test("one that gets no answer is stopped and tried again, and says why", async () => {
  let stopped = false;
  await saveTerms(yes, (d, signal) => {
    sent.push(d);
    signal.addEventListener("abort", () => { stopped = true; });
    return sent.length === 1 ? new Promise(() => {}) : Promise.resolve();
  }, again, 20);
  expect(stopped).toBe(true);
  expect(sent).toEqual([yes, { ...yes, after: "No answer in time" }]);
  expect(store.size).toBe(0);
});

test("when the server didn't know who it was, the sign-in is renewed first", async () => {
  await saveTerms(yes, async (d) => { sent.push(d); if (!signedIn) throw new Error("Unauthorized: Invalid token"); }, again);
  expect(signedIn).toBe(1);
  expect(sent.length).toBe(2);
});

test("when nothing works it says so, and the reason comes along next time", async () => {
  await expect(saveTerms(yes, async (d) => { sent.push(d); throw new Error("Failed to fetch"); }, again)).rejects.toThrow("Failed to fetch");
  expect(sent.length).toBe(2);
  await saveTerms(yes, async (d) => { sent.push(d); }, again);
  expect(sent.at(-1)).toEqual({ ...yes, after: "Failed to fetch" });
});

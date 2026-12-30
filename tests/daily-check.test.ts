import { expect, test } from "bun:test";
import { checkDay, problemLine, problemName, worthTelling } from "../src/lib/problems";
import { safeRedirectFromSearch } from "../src/lib/redirect-after-auth";

test("the check has one day, from 8 in the morning in California", () => {
  expect(checkDay(new Date("2026-12-30T15:59:00Z"))).toBe("2026-12-29");
  expect(checkDay(new Date("2026-12-30T16:01:00Z"))).toBe("2026-12-30");
  expect(checkDay(new Date("2026-12-31T15:00:00Z"))).toBe("2026-12-30");
});

test("the same problem keeps one name, and says nothing about who had it", () => {
  const a = problemName(["[push] send failed:", 403, "for ann@example.com in 61ed0d58-2e88-4cb7-a80e-73af4ce32f6f after 12 s"]);
  const b = problemName(["[push] send failed:", 403, "for bob@example.com in 24d0a648-92cf-473f-96c8-36ee5b5b3d95 after 9 s"]);
  expect(a).toBe(b);
  expect(a).toContain("403");
  expect(a).not.toContain("ann");
  expect(problemName([new Error("x is not a function")])).toBe("x is not a function");
  expect(problemName(["Some library says hello"])).toBeNull();
  expect(problemName(["[answer] email failed:", 'Email API error: 403 {"type":"recipient_suppressed"}'])).toBeNull();
});

test("a slow AI now and then is no news, a failed payment is", () => {
  expect(worthTelling({ name: "[wizard] drawing failed: The operation timed out", times: 2 })).toBe(false);
  expect(worthTelling({ name: "[wizard] drawing failed: Payment Required", times: 9 })).toBe(true);
  expect(worthTelling({ name: "[gifts] notice not done: x", times: 1 })).toBe(true);
  expect(problemLine({ name: "[push] x", times: 3 })).toBe("[push] x (3 times)");
});

test("coming back after signing in never leads to another site", () => {
  const to = (r: string) => safeRedirectFromSearch(`?redirect=${encodeURIComponent(r)}`);
  expect(to("/g/toy-chess?a=1#b")).toBe("/g/toy-chess?a=1#b");
  for (const bad of ["https://evil.com", "//evil.com", "/\\evil.com", "/\\/evil.com", "/\t/evil.com", "javascript:alert(1)"]) expect(to(bad)).toBeNull();
});

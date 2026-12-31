import { expect, test } from "bun:test";
import { signUpIsOver } from "../src/lib/push.server";

const edge = "https://wns2-db5p.notify.windows.com/w/?token=x", chrome = "https://fcm.googleapis.com/fcm/send/x";

test("a device that signed up with an old key, or is gone, is let go", () => {
  for (const s of [403, 404, 410]) for (const e of [edge, chrome]) expect(signUpIsOver(e, s)).toBe(true);
  expect(signUpIsOver(edge, 401)).toBe(true); // what Microsoft says for an old key
});

test("a 401 from anyone else is our mistake, so it stays in the report", () => {
  for (const e of [chrome, "https://notify.windows.com.evil.example/x", "not an address"]) expect(signUpIsOver(e, 401)).toBe(false);
  for (const s of [429, 500, undefined]) expect(signUpIsOver(edge, s)).toBe(false);
});

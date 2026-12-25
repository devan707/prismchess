import { expect, test } from "bun:test";
import { resetOwner } from "../src/lib/password-reset";

const token = (claims: object) => `h.${Buffer.from(JSON.stringify(claims)).toString("base64url")}.s`;

test("a reset link says whose password it is for", () => {
  expect(resetOwner(`#access_token=${token({ sub: "abc", name: "Zoë ÿ?" })}&refresh_token=r&type=recovery`)).toBe("abc");
});

test("nothing else counts as a reset link", () => {
  for (const hash of [
    "", "#comments", "#contact",
    `#access_token=${token({ sub: "abc" })}&type=signup`,
    "#type=recovery", "#access_token=junk&type=recovery", `#access_token=${token({})}&type=recovery`,
    "#error=access_denied&error_code=otp_expired&error_description=Email+link+is+invalid+or+has+expired",
  ]) expect(resetOwner(hash)).toBeNull();
});

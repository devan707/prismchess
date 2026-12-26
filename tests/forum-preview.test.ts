import { expect, test } from "bun:test";
import { preview } from "../src/lib/forum.functions";

test("a post's first words read as plain text, without the marks for bold and lists", () => {
  expect(preview("Here's what's new:\n\n- **Same device:** play together.\n- **Share:** send a link.\n* One - two")).toBe(
    "Here's what's new: Same device: play together. Share: send a link. One - two",
  );
  expect(preview("- first", 4)).toBe("firs");
});

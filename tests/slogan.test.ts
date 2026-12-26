import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { LOADING_TAGLINE } from "../src/components/shell/loading-tagline";
import { PAGE_DESCRIPTION, PAGE_TITLE, SLOGAN, SLOGAN_LINE } from "../src/lib/slogan";

test("the slogan is the same everywhere, and the old lines are gone", () => {
  const read = (p: string) => readFileSync(p, "utf8");
  expect(JSON.parse(read("public/manifest.webmanifest")).description).toBe(`${SLOGAN} ${SLOGAN_LINE}`);
  expect(LOADING_TAGLINE.map((part) => part.text).join(" ")).toBe(SLOGAN);
  const pages = read("src/routes/index.tsx") + read("src/routes/__root.tsx");
  expect(pages).not.toMatch(/design your own chess|rule the board|invent your own/i);
  // Search results cut titles at about 60 letters and descriptions at about 160.
  expect(PAGE_TITLE.length).toBeLessThan(60);
  expect(PAGE_DESCRIPTION.length).toBeLessThan(175);
});

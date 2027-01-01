import { expect, test } from "bun:test";
import { readdirSync } from "node:fs";

test("every look in the gallery has White and Black, in marble and in Emerald", () => {
  const at = "src/assets/looks", all = readdirSync(at);
  // Christmas came in one finish.
  for (const g of all.filter((x) => !x.includes("@") && x !== "christmas")) {
    const files = readdirSync(`${at}/${g}`).sort();
    expect(files.filter((f) => f.endsWith("_white.webp")).map((f) => f.replace("_white", "_black"))).toEqual(files.filter((f) => f.endsWith("_black.webp")));
    expect(readdirSync(`${at}/${g}@emerald`).sort()).toEqual(files);
  }
});

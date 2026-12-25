// Run with: bun test tests
import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { Glob } from "bun";

// The art list is built by Vite, so check the pieces of it that matter from the files.
const looks = [...new Glob("*/*_white.webp").scanSync("src/assets/looks")].filter((f) => !f.includes("@"));
const shape = /^piece:([wb]):([\w@/-]+)$/;

describe("pictures from the game's own art", () => {
  test("every gallery look has a saved name the game can read back, within the limit", () => {
    expect(looks.length).toBeGreaterThan(100);
    for (const f of looks) {
      const saved = `piece:w:${f.replace("_white.webp", "")}`;
      expect(saved).toMatch(shape);
      expect(saved.length).toBeLessThanOrEqual(80);
    }
  });

  test("the server checks what is saved", () => {
    const code = readFileSync("src/lib/profile.functions.ts", "utf8");
    expect(code.match(/await checkAvatar\(data\.avatar\)/g)?.length).toBe(2);
  });
});

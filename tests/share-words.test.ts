import { expect, test } from "bun:test";
import { shareWords, type ShareFacts } from "../src/lib/share-words";

const url = "https://www.prismchess.app/g/castle?utm_source=reddit&utm_medium=share";
const game: ShareFacts = { kind: "game", name: "Castle Siege", about: "Storm the walls. Two armies, one gate.", rows: 8, cols: 10, pieces: ["Ram", "Archer", "Tower"], rules: ["Take the gate to win."], mine: true };

test("ready-made words only say what the game has", () => {
  const { title, text } = shareWords(game, "reddit", url);
  expect(title).toBe("I made a chess variant called Castle Siege");
  expect(text).toContain("It's played on a 10×8 board, with new pieces: Ram, Archer and Tower.");
  expect(text).toContain("Take the gate to win.");
  expect(text).toContain(url);
  const plain = shareWords({ ...game, rows: 8, cols: 8, pieces: [], rules: [] }, "reddit", url).text;
  expect(plain).not.toMatch(/board|new piece/);
});

test("someone else's game isn't called their own", () => {
  for (const place of ["reddit", "discord", "x"] as const) {
    const w = shareWords({ ...game, mine: false }, place, url);
    expect(`${w.title} ${w.text}`).not.toContain("I made");
  }
});

test("a post for X fits, however long the description is", () => {
  const { text } = shareWords({ ...game, about: "word ".repeat(200) }, "x", url);
  expect(text.replace(url, "x".repeat(23)).length).toBeLessThanOrEqual(280);
});

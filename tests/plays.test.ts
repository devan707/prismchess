import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { whoPlayed } from "@/lib/game-of.server";

test("an online game is the play of whoever didn't make it", () => {
  const match = { host_id: "host", guest_id: "guest" };
  expect(whoPlayed(match, new Set())).toBe("guest");
  // The maker, or staff in one of our own games, joined somebody else's game.
  expect(whoPlayed(match, new Set(["guest"]))).toBe("host");
  expect(whoPlayed(match, new Set(["host"]))).toBe("guest");
  // Two of our own at one board: the database leaves those out.
  expect(whoPlayed(match, new Set(["host", "guest"]))).toBe("host");
  expect(whoPlayed({ host_id: "host", guest_id: null }, new Set())).toBe("host");
});

test("a raid counts from its first move, once, and not again after a take back to the start", () => {
  const page = readFileSync("src/quests/frame/game.js", "utf8");
  expect(page).toContain("if (past.length === 1 && !used) send({ begun: true, level });");
  // Taking back is what raises `used`, and only a new raid sets it to nothing.
  expect(page.match(/\bused\+\+/g)).toHaveLength(1);
  expect(page).toMatch(/function fresh\(\) \{[^}]*used = 0/);
});

test("every way to play goes through the same count", () => {
  const src = (f: string) => readFileSync(`src/${f}`, "utf8");
  for (const f of ["hooks/useGame.ts", "components/community/LiveBoard.tsx", "components/play/QuestPlay.tsx"]) expect(src(f)).toContain("recordCreationPlays({");
  for (const f of ["lib/player-email.functions.ts", "lib/game-of.server.ts"]) expect(src(f)).toContain("await countPlay({");
  expect(src("lib/count-plays.server.ts")).toContain('db.rpc("count_play_for_makers"');
});

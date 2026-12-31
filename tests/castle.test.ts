import { expect, test } from "bun:test";
import { readdirSync, readFileSync } from "node:fs";
import { castleWon } from "@/quests/castle/check";
import { chestOf, levelsOf, QUESTS } from "@/quests/quests";
import { REALMS, waitsFor } from "@/quests/realms";
import type { Win } from "@/quests/wins";

// A won game of each stop, played on the pages themselves.
const wins = JSON.parse(readFileSync(new URL("./castle-wins.json", import.meta.url), "utf8")) as Win[];
const stops = ["the-locked-hall", "the-courtyard", "the-doorkeepers", "the-throne-room", "the-roof"];

test("the server goes over a won game of the castle, and nothing less counts", () => {
  expect(wins.length).toBeGreaterThan(2);
  for (const w of wins) {
    expect([w.quest, castleWon(w)]).toEqual([w.quest, true]);
    expect(castleWon({ ...w, moves: w.moves.slice(0, -1) })).toBe(false);
    expect(castleWon({ ...w, moves: [...w.moves, 1] })).toBe(false);
  }
  expect(castleWon({ quest: "the-gate", level: "easy", moves: [1] })).toBeNull();
});

test("the rules the server has are the ones on the page", () => {
  for (const n of ["rooms", "throne"]) {
    const page = readFileSync(`public/castle/${n}/engine.js`, "utf8").replace(/\nif \(typeof module[\s\S]*/, "").trimEnd();
    expect(readFileSync(`src/quests/castle/${n}.js`, "utf8")).toContain(page);
  }
});

test("the castle opens after the raid, one stop after the other, with a prize on every level", () => {
  const realm = REALMS[0], before = ["the-escape", "the-road", "the-gate"];
  expect(waitsFor(realm, stops[0], before)?.id).toBe("dungeon-raid");
  expect(waitsFor(realm, stops[0], [...before, "dungeon-raid"])).toBeUndefined();
  for (let i = 1; i < 5; i++) expect(waitsFor(realm, stops[i], [])?.id).toBe(stops[i - 1]);
  const sql = readFileSync("supabase/migrations/" + readdirSync("supabase/migrations").find((f) => f.endsWith("the_castle.sql")), "utf8");
  for (const id of stops) {
    expect(QUESTS.some((q) => q.id === id)).toBe(true);
    for (const l of levelsOf(id)) expect(chestOf(id, l).picture).toBeTruthy();
    expect(sql).toContain(`'${id}'`);
  }
});

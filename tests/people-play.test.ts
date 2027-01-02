import { expect, test } from "bun:test";
import { cleanSetup, withUsualClock } from "@/lib/chess-setup";
import { FORMER } from "@/lib/former";
import { askLine, canAsk, isHere, meantFor } from "@/lib/maker-challenge";
import { NPCS } from "@/lib/npcs";
import { sitemap } from "@/lib/sitemap";
import { answeredKeys, challengeMail, startMail, turnKey, turnMail } from "@/lib/turn-email";
import { pickOfTheWeek, weekOf, type Candidate } from "@/lib/weekly-game";

const g = (id: string, author_id: string, play_count: number, more: Partial<Candidate> = {}): Candidate => ({ id, author_id, play_count, like_count: 0, rating_count: 0, rating_sum: 0, created_at: "2026-12-01", ...more });

test("a move takes back the emails it answers, and no others", () => {
  // The other one's move 4 made it our turn at 5: both of those were waiting for us.
  expect(answeredKeys("m", 5)).toContain(turnKey("m", 5));
  expect(answeredKeys("m", 5)).toContain(turnKey("m", 5, true));
  // What this move sends is for the other player, and has to stay.
  expect(answeredKeys("m", 5)).not.toContain(turnKey("m", 6));
  expect(answeredKeys("m", 0)).toEqual([turnKey("m", 0), turnKey("m", 0, true)]);
});

test("the emails say what to do, with the link", () => {
  const about = { game: "Alien Invasion", opponent: "Ann", url: "https://prismchess.app/multiplayer/x" };
  expect(turnMail(about)).toMatchObject({ subject: "Your move in Alien Invasion" });
  expect(turnMail(about).text).toContain(about.url);
  expect(startMail(about, true).text).toContain("You go first");
  expect(startMail(about, false).text).toContain("They go first");
  expect(challengeMail(about).subject).toBe("Ann wants to play you at Alien Invasion");
});

test("the week starts on Monday, everywhere at once", () => {
  expect(weekOf(new Date("2026-12-30T09:00:00Z"))).toBe("2026-12-28");
  expect(weekOf(new Date("2026-12-28T00:00:00Z"))).toBe("2026-12-28");
  expect(weekOf(new Date("2027-01-03T23:59:59Z"))).toBe("2026-12-28");
  expect(weekOf(new Date("2027-01-04T00:00:00Z"))).toBe("2027-01-04");
});

test("each week has another game, and another maker when there is one", () => {
  const games = [g("a", "ann", 30), g("b", "ann", 20), g("c", "bob", 5)];
  expect(pickOfTheWeek(games, [])).toBe("a");
  expect(pickOfTheWeek(games, [{ game_id: "a", author_id: "ann" }])).toBe("c");
  expect(pickOfTheWeek(games, [{ game_id: "c", author_id: "bob" }, { game_id: "a", author_id: "ann" }])).toBe("b");
  // All had theirs: the longest ago goes again.
  expect(pickOfTheWeek(games, [{ game_id: "b", author_id: "ann" }, { game_id: "c", author_id: "bob" }, { game_id: "a", author_id: "ann" }])).toBe("a");
  expect(pickOfTheWeek([], [])).toBeNull();
});

test("a challenge knows who it's for", () => {
  expect(meantFor([{ kind: "system", payload: { what: "back_out" } }, { kind: "system", payload: { what: "challenge", to: "x", name: "Ann" } }])?.name).toBe("Ann");
  expect(meantFor([{ kind: "chat", payload: null }])).toBeNull();
});

test("a variant against anyone online takes days, against a friend minutes", () => {
  expect(withUsualClock(cleanSetup({ opponent: "online" }), "variant").minutes).toBeNull();
  expect(withUsualClock(cleanSetup({ opponent: "friend" }), "variant").minutes).not.toBeNull();
});

test("the sitemap is one search engines can read", () => {
  const s = sitemap("https://www.prismchess.app", [{ path: "/" }, { path: "/g/a&b", changed: "2026-12-29T10:00:00Z" }]);
  expect(s).toContain("<loc>https://www.prismchess.app/</loc>");
  expect(s).toContain("<loc>https://www.prismchess.app/g/a&amp;b</loc><lastmod>2026-12-29</lastmod>");
});

test("a maker counts as online only while their page is open", () => {
  const now = Date.parse("2027-01-02T12:00:00Z"), ago = (min: number) => new Date(now - min * 60_000).toISOString();
  expect(isHere(ago(1), now)).toBe(true);
  // A page speaks up every 2 minutes, so one that's open never drops out in between.
  expect(isHere(ago(2.5), now)).toBe(true);
  expect(isHere(ago(4), now)).toBe(false);
  expect(isHere(null, now)).toBe(false);
});

test("the maker reads how fast the game is, and NPCs are never asked", () => {
  expect(askLine("Royal Pawn", "10min")).toContain("right now. 10 minutes each");
  expect(askLine("Royal Pawn", "3day")).toContain("3 days a move");
  expect(canAsk(NPCS[0]!.id)).toBe(false);
  expect(canAsk(FORMER)).toBe(false);
  expect(canAsk("cf183f00-61c2-4b26-96fc-2090cccb20bf")).toBe(true);
});

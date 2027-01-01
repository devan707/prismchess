import { expect, test } from "bun:test";
import type { SavedGame } from "../src/game/library";
import type { Match } from "../src/lib/home";
import { madeGames, playedGames, withGame } from "../src/lib/your-games";

const match = (id: string, turn: "w" | "b") => ({ id, host_id: "me", guest_id: "sam", i_am: "host", host_color: "w", turn, status: "active", design_name: id }) as unknown as Match;
const keys = (list: { key: string }[]) => list.map((g) => g.key);

test("a game that's taken off is hidden and can be put back, and the next one moves up", () => {
  const recent = Array.from({ length: 8 }, (_, i) => ({ id: `builtin:${i}`, name: `${i}` }));
  const off = withGame([], "recent:builtin:0", false);
  const now = playedGames([], recent, off);
  expect(keys(now.shown)).toEqual(["1", "2", "3", "4", "5", "6"].map((i) => `recent:builtin:${i}`));
  expect(keys(now.hidden)).toEqual(["recent:builtin:0"]);
  expect(withGame(off, "recent:builtin:0", true)).toEqual([]);
});

test("a game that waits on your move shows whatever was taken off", () => {
  const { shown, hidden } = playedGames([match("mine", "w"), match("theirs", "b")], [], ["match:mine", "match:theirs"]);
  expect(keys(shown)).toEqual(["match:mine"]);
  expect(keys(hidden)).toEqual(["match:theirs"]);
});

test("what they made is shared games and drafts, newest first, and a shared draft shows once", () => {
  const shared = [{ id: "s", slug: "s", name: "Shared", cover_url: null, created_at: "2027-01-02T00:00:00Z" }];
  const draft = (id: string, day: number, sharedId?: string) => ({ id, name: id, createdAt: Date.UTC(2027, 0, day), sharedId }) as unknown as SavedGame;
  expect(keys(madeGames(shared, [draft("new", 3), draft("same", 1, "s"), draft("old", 1)], []).shown)).toEqual(["saved:new", "game:s", "saved:old"]);
  expect(keys(madeGames(shared, [], ["game:s"]).hidden)).toEqual(["game:s"]);
});

import { expect, test } from "bun:test";
import { designKey, withoutSpares } from "../src/game/design-key";
import { BUILTIN_GAMES } from "../src/game/library";
import type { Design, PieceDef } from "../src/game/types";
import { cleanDesignArt } from "../src/lib/art-url";
import { sharedPicks } from "../src/lib/game-picks";

const game = (id: string, created_at: string) => ({
  id, slug: `slug-${id}`, name: id, description: "A line", cover_url: null, created_at, rows: 8, cols: 8,
  author: { username: "mossy", display_name: id === "a" ? "Mossy Rook" : null },
});

test("shared games show once each, newest first, with their maker", () => {
  const [a, b, c] = [game("a", "2026-12-01"), game("b", "2026-12-03"), game("c", "2026-12-02")];
  const list = sharedPicks({ newest: [b, c], popular: [a], archive: [], featured: [c] });
  expect(list.map((g) => g.id)).toEqual(["published:slug-b", "published:slug-c", "published:slug-a"]);
  expect(list.map((g) => g.by)).toEqual(["mossy", "mossy", "Mossy Rook"]);
});

const mine = { id: "u:mine", name: "Mine", glyph: "M" } as unknown as PieceDef;

test("a built-in game is known again after it was posted, whatever pieces the host has made", () => {
  for (const g of BUILTIN_GAMES) {
    const posted = JSON.parse(JSON.stringify(cleanDesignArt({ ...g.build(), customPieces: [mine] }))) as Design;
    const same = BUILTIN_GAMES.filter((x) => designKey(withoutSpares(x.build())) === designKey(withoutSpares(posted)));
    expect(same.map((x) => x.id)).toContain(g.id);
  }
});

test("a piece that is on the board stays in, and makes it another game", () => {
  const d = BUILTIN_GAMES[0].build();
  const changed = { ...d, customPieces: [mine], placements: d.placements.map((p) => (p.pieceId === "N" ? { ...p, pieceId: mine.id } : p)) } as Design;
  expect(withoutSpares(changed).customPieces).toEqual([mine]);
  expect(designKey(withoutSpares(changed))).not.toBe(designKey(withoutSpares(d)));
});

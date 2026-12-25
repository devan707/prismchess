import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { BUILTIN_GAMES } from "../src/game/library";
import { STANDARD_ID } from "../src/game/standard";
import { allLegalMoves } from "../src/game/moves";
import { applyMove, initialStateFromDesign } from "../src/game/rules";
import type { Move } from "../src/game/types";
import { boardAt, isOver, lastPlayable, winningMoves } from "../src/lib/board-post";
import { dayGameAt, dayOf, mergePage, oneLine, pickOfTheDay, together } from "../src/lib/feed";
import { flip, isReaction, readCounts, REACTIONS } from "../src/lib/reactions";
import { DEEP, replyTree, withoutBlocked } from "../src/lib/reply-tree";

const at = (n: number) => new Date(Date.UTC(2026, 11, 1) + n * 60_000).toISOString();

describe("the feed", () => {
  // Three lists with moments all over, some of them the same.
  const lists = [0, 1, 2].map((k) => Array.from({ length: 60 }, (_, i) => ({ at: at((i * (k + 3)) % 97 + k * 20), id: `${k}:${i}` })).sort((a, b) => b.at.localeCompare(a.at)));

  test("page after page shows everything once, newest first", () => {
    const seen: { at: string; id: string }[] = [];
    let before: string | null = null;
    for (let page = 0; page < 200; page++) {
      const asked = lists.map((l) => l.filter((x) => !before || x.at < before).slice(0, 24));
      const { items, next } = mergePage(asked, 24, 10);
      seen.push(...items);
      if (!next) break;
      before = next;
    }
    const all = lists.flat();
    expect(new Set(seen.map((x) => x.id)).size).toBe(seen.length);
    expect(seen.map((x) => x.at)).toEqual([...seen.map((x) => x.at)].sort().reverse());
    expect(seen.length).toBe(all.length);
  });

  test("an empty game has an empty feed with an end", () => {
    expect(mergePage([[], [], []], 24, 12)).toEqual({ items: [], next: null });
  });

  test("what one player made in a day shares the place of the newest", () => {
    const items = [{ id: 1, who: "a" }, { id: 2, who: "b" }, { id: 3, who: "a" }, { id: 4, who: "" }, { id: 5, who: "" }].map((x) => ({ ...x, all: [x.id] }));
    const out = together(items, (x) => x.who || null, (g) => ({ ...g[0], all: g.map((x) => x.id) }));
    expect(out.map((x) => x.all)).toEqual([[1, 3], [2], [4], [5]]);
  });

  test("the game of the day is the same all day, and visits every game", () => {
    const all = Array.from({ length: 11 }, (_, i) => i);
    const noon = Date.parse("2026-12-25T20:00:00Z");
    expect(pickOfTheDay(all, noon)).toBe(pickOfTheDay(all, noon + 11 * 3_600_000)!);
    expect(new Set(all.map((d) => pickOfTheDay(all, noon + d * 86_400_000))).size).toBe(11);
    expect(pickOfTheDay([], noon)).toBeNull();
    expect(dayOf("2026-12-26T07:00:00Z")).toBe("2026-12-25");
  });

  test("the game of the day leads only while nobody posted", () => {
    const now = Date.parse(at(3000));
    expect(dayGameAt([{ at: at(0), kind: "topic" }], now)).toBe(0);
    expect(dayGameAt([2999, 2998, 2997].map((n) => ({ at: at(n), kind: "topic" })), now)).toBe(2);
    expect(dayGameAt([{ at: at(2999), kind: "topic" }], now)).toBe(1);
  });

  test("a list in a post reads as a list on one line", () => {
    expect(oneLine("**New**\n\n- one\n- two")).toBe("New • one • two");
  });
});

describe("reactions", () => {
  test("a tap goes on and off", () => {
    const post = { reactions: { clap: 2 }, mine: [] };
    const on = flip(post, "clap");
    expect(on).toEqual({ reactions: { clap: 3 }, mine: ["clap"] });
    expect(flip(on, "clap")).toEqual({ reactions: { clap: 2 }, mine: [] });
  });
  test("only the four count", () => {
    expect(readCounts({ clap: 2, boo: 9, fire: "x", wow: 0 })).toEqual({ clap: 2 });
    expect(readCounts(null)).toEqual({});
    expect(isReaction("boo")).toBe(false);
  });
  test("the database takes the same four", () => {
    const sql = readFileSync("supabase/migrations/20261227010000_community_feed.sql", "utf8");
    const codes = /code IN \(([^)]+)\)/.exec(sql)![1].replaceAll("'", "").split(", ");
    expect(codes).toEqual(REACTIONS.map((r) => r.code));
    expect(sql).toContain(`cardinality(under) <= ${DEEP - 1}`);
  });
});

describe("answers under replies", () => {
  const r = (id: string, ...under: string[]) => ({ id, under, author_id: `by-${id}` });
  const shape = (t: ReturnType<typeof replyTree<ReturnType<typeof r>>>): unknown => t.map((b) => [b.reply ? b.id : `(${b.id})`, shape(b.under)]);
  test("each stands under what it answers", () => {
    expect(shape(replyTree([r("a"), r("b"), r("c", "a"), r("d", "a", "c"), r("e", "a", "c")]))).toEqual([["a", [["c", [["d", []], ["e", []]]]]], ["b", []]]);
  });
  test("answers to a deleted reply stay, in its place", () => {
    expect(shape(replyTree([r("a"), r("c", "x"), r("d", "x", "c")]))).toEqual([["a", []], ["(x)", [["c", [["d", []]]]]]]);
  });
  test("someone they blocked goes, with what's under it", () => {
    expect(withoutBlocked([r("a"), r("c", "a"), r("d", "a", "c"), r("b")], new Set(["by-c"])).map((x) => x.id)).toEqual(["a", "b"]);
  });
});

describe("a board in a post", () => {
  const chess = BUILTIN_GAMES.find((g) => g.id === STANDARD_ID)!;
  const design = chess.build();
  /** Fool's mate, in the game's own moves. */
  const mate = (): Move[] => {
    let s = initialStateFromDesign(design);
    return ([[1, 5, 2, 5], [6, 4, 4, 4], [1, 6, 3, 6], [7, 3, 3, 7]] as const).map(([r, c, tr, tc]) => {
      const m = allLegalMoves(s).find((x) => x.from?.r === r && x.from?.c === c && x.to.r === tr && x.to.c === tc)!;
      s = applyMove(s, m);
      return m;
    });
  };
  test("the moment before mate is a puzzle with one answer", () => {
    const moves = mate();
    expect(isOver(boardAt(design, moves)!)).toBe(true);
    expect(lastPlayable(design, moves)).toBe(3);
    const before = boardAt(design, moves, 3)!;
    expect(before.turn).toBe("b");
    expect(winningMoves(before).map((m) => [m.to.r, m.to.c])).toEqual([[3, 7]]);
    expect(winningMoves(boardAt(design, moves, 0)!)).toEqual([]);
  });
  test("moves that never fit give no board instead of a crash", () => {
    expect(boardAt(design, [{ from: null } as unknown as Move])).toBeNull();
  });
  test("every built-in game starts in a post", () => {
    for (const g of BUILTIN_GAMES) expect([g.id, !!boardAt(g.build(), [])]).toEqual([g.id, true]);
  });
});

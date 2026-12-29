import { beforeEach, expect, mock, test } from "bun:test";
import { buildDefaultDesign } from "../src/game/design";
import { allLegalMoves } from "../src/game/moves";
import { applyMove, gameStatus, initialStateFromDesign, isOver } from "../src/game/rules";
import type { Move } from "../src/game/types";

mock.module("@/integrations/supabase/client.server", () => ({ supabaseAdmin: {} }));
mock.module("@/integrations/supabase/client", () => ({ supabase: {} }));
const { reallyPlayed } = await import("../src/lib/friends-brought.server");
const { forgetFriend, friendCode, keepFriend, withCode } = await import("../src/lib/friend-link");
const { codeOf } = await import("../src/lib/friend-code");

const kept = new Map<string, string>();
beforeEach(() => {
  kept.clear();
  (globalThis as any).localStorage = { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v), removeItem: (k: string) => void kept.delete(k) };
});

function someGame(plies: number, seed = 7): Move[] {
  let s = initialStateFromDesign(buildDefaultDesign(8, 8)), n = seed;
  for (let i = 0; i < plies && !isOver(gameStatus(s)); i++) {
    const all = allLegalMoves(s);
    n = (n * 1103515245 + 12345) % 2147483648;
    s = applyMove(s, all[n % all.length]);
  }
  // As the page sends it, and the database keeps it.
  return JSON.parse(JSON.stringify(s.history));
}

test("a game that was really played counts, whatever pieces move in it", () => {
  for (const seed of [1, 2, 3, 4, 5]) expect(reallyPlayed(buildDefaultDesign(8, 8), someGame(60, seed))).toBe(true);
});

test("a made up game doesn't", () => {
  const design = buildDefaultDesign(8, 8), game = someGame(20);
  expect(reallyPlayed(design, [])).toBe(false);
  expect(reallyPlayed(design, game.slice(0, 4))).toBe(false);
  expect(reallyPlayed(design, Array.from({ length: 12 }, () => game[0]))).toBe(false);
  expect(reallyPlayed(design, [...game.slice(0, 10), ...game.slice(11)])).toBe(false);
  expect(reallyPlayed(design, Array.from({ length: 12 }, () => ({}) as Move))).toBe(false);
  expect(reallyPlayed({} as never, game)).toBe(false);
});

test("a shared link says whose it is with a number, and the first link counts for 30 days", () => {
  const me = codeOf("00000000-0000-4000-8000-0000000000a1");
  expect(me).toBe("000000000000");
  expect(withCode("https://x.test/g/a", me)).toBe("https://x.test/g/a?f=000000000000");
  expect(withCode("https://x.test/g/a?b=1", me)).toBe("https://x.test/g/a?b=1&f=000000000000");
  expect(withCode("https://x.test/g/a", null)).toBe("https://x.test/g/a");
  keepFriend("<script>"); expect(friendCode()).toBeNull();
  keepFriend("abcdef012345", 1000); keepFriend("111111111111", 2000);
  expect(friendCode(3000)).toBe("abcdef012345");
  expect(friendCode(1000 + 31 * 86_400_000)).toBeNull();
  forgetFriend(); expect(friendCode(3000)).toBeNull();
});

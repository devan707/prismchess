import { expect, mock, test } from "bun:test";
import wins from "./won-roads.json";

// The server keeps a best only from a win it played over itself. Its database is faked here.
let had = false, best: { sure_turns: number; sure_ms: number | null } | null = null, mayCheck = true;
const kept: Record<string, unknown>[] = [], given: string[] = [];
mock.module("@/integrations/supabase/client.server", () => ({ supabaseAdmin: {
  rpc: async (_: string, a: Record<string, unknown>) => { kept.push(a); return { error: null }; },
  from: (t: string) => { const q = { select: () => q, eq: () => q, maybeSingle: async () => ({ data: best, error: null }), insert: async () => { given.push(t); return { error: null }; } }; return q; },
} }));
mock.module("@/lib/rate-limit.server", () => ({ withinLimit: async () => mayCheck }));
const { giveChest } = await import("../../src/quests/give-chest.server");
const mine = { rpc: async () => ({ data: { onboarded: true } }), from: () => { const q = { select: () => q, eq: () => q, maybeSingle: async () => ({ data: had ? {} : null, error: null }) }; return q; } } as never;
const moves = (wins as unknown as Record<string, number[]>)["easy"]!, turns = Math.ceil(moves.length / 2);
const give = (more: object = {}) => giveChest(mine, "me", { quest: "the-road", level: "easy", moves, ms: 600_000, ...more });

test("a first win gives the chest and keeps the turns the server counted", async () => {
  expect(await give()).toBe("kept");
  expect(given).toEqual(["player_badges"]);
  expect(kept.splice(0)).toMatchObject([{ _user: "me", _quest: "the-road", _level: "easy", _turns: turns, _ms: 600_000 }]);
});

test("a made-up win or time never gets on the board", async () => {
  expect(await give({ moves: moves.slice(0, 9) })).toBe("refused");
  expect(kept).toEqual([]);
  await give({ ms: 3 });
  expect(kept.splice(0)[0]!["_ms"]).toBeNull();
});

test("a later win only counts when it's better and true, and never costs the chest", async () => {
  had = true; best = { sure_turns: turns, sure_ms: 600_000 };
  expect(await give()).toBe("had");
  expect(kept).toEqual([]);
  expect(await give({ ms: 500_000 })).toBe("had");
  expect(kept.splice(0)).toHaveLength(1);
  expect(await give({ moves: moves.slice(0, 9) })).toBe("had");
  mayCheck = false;
  expect(await give({ ms: 400_000 })).toBe("had");
  expect(kept).toEqual([]);
});

import { beforeEach, expect, mock, test } from "bun:test";
import { MAX_NEW } from "../src/game/limits";
import { SHARDS } from "../src/lib/shards";

/** A stand-in for the database's own functions, by the same rules as 20261231140000_shard_prices.sql. */
let me: string | null, mine: number, community: number, asks: Map<string, number>, broken: Set<string>, calls: string[];
beforeEach(() => { me = "u"; mine = 100; community = 1000; asks = new Map(); broken = new Set(); calls = []; process.env.LOVABLE_API_KEY = "x"; });
const chest = () => ({ daily: 0, size: 100, extra: mine, community, won: [] });
const fails = (what: string) => { calls.push(what); if (broken.has(what)) throw new Error("no database"); };
const back = (id: string, keep: number) => { const n = Math.max((asks.get(id) ?? 0) - keep, 0); if (keep) asks.has(id) && asks.set(id, (asks.get(id) ?? 0) - n); else asks.delete(id); mine += n; return { ...chest(), back: n }; };
// Everything else in them stays, because other tests in the same run use it.
const [realShards, realMaker, realLimit, realAsk] = [{ ...(await import("../src/lib/shards.server")) }, { ...(await import("../src/lib/maker-ai.server")) }, { ...(await import("../src/lib/rate-limit.server")) }, { ...(await import("../src/lib/ask-ai.server")) }];
mock.module("@/lib/shards.server", () => ({
  ...realShards,
  whoAsks: async () => me,
  payForAsk: async (_u: string, id: string, n: number, each = 0, most = 0) => {
    fails("pay");
    if (asks.has(id)) throw new Error("this number was used");
    const room = each && most ? Math.min(most, Math.floor(Math.max(mine - n, 0) / each)) : 0, all = n + room * each;
    if (mine < all) return { ...chest(), paid: null, room };
    mine -= all; asks.set(id, all);
    return { ...chest(), paid: { daily: 0, extra: all }, room };
  },
  settleAsk: async (_u: string, id: string, price: number) => { fails("settle"); return back(id, price); },
  giveOneBack: async (_u: string, id: string) => { fails("back"); return back(id, 0); },
  shards: async (what: string, a: { _shards: number }) => {
    fails(what);
    if (what === "spend_community_shards") return community >= a._shards && ((community -= a._shards), true);
    if (what === "return_community_shards") community += a._shards;
    if (what === "take_free_fix") return true;
  },
}));
mock.module("@/lib/maker-ai.server", () => ({ ...realMaker, playerMay: async () => true, takeMakerAi: async () => "ok" }));
mock.module("@/lib/rate-limit.server", () => ({ ...realLimit, withinLimit: async () => true, withinVisitorLimit: async () => true }));
mock.module("@/lib/ask-ai.server", () => ({ ...realAsk, askAi: async () => ({}) }));
const { askWizard } = await import("../src/lib/wizard-ask.server");

const { game, newPiece } = SHARDS;
const cast = (makes: (room?: number) => number | null | "free" | Promise<never>, more: { id?: string; fix?: string } = {}) => askWizard<{ fresh: number }>("", async (_a, _l, room) => {
  const n = await makes(room);
  return n === null ? null : n === "free" ? { made: { fresh: 0 }, free: true } : { made: { fresh: n } };
}, { fix: more.fix, pays: { id: more.id, base: game, each: newPiece, most: MAX_NEW, used: (g) => g.fresh } });

test("a game takes its price and each new piece, and what was taken along for more goes back", async () => {
  for (const n of [0, 1, 6]) {
    mine = 200;
    const got = await cast((room) => { expect(room).toBe(MAX_NEW); expect(mine).toBe(200 - game - MAX_NEW * newPiece); return n; });
    expect(got).toMatchObject({ ok: true, took: game + n * newPiece, chest: { extra: 200 - game - n * newPiece } });
    expect(mine).toBe(200 - game - n * newPiece);
  }
});

test("there's room for as many new pieces as the shards pay for, and it never goes below nothing", async () => {
  mine = game + newPiece * 2 + 3;
  expect(await cast((room) => { expect(room).toBe(2); return 2; })).toMatchObject({ ok: true, room: 2 });
  expect(mine).toBe(3);
  mine = game;
  await cast((room) => { expect(room).toBe(0); return 5; });
  expect(mine).toBe(0);
  mine = game - 1;
  expect(await cast(() => { throw new Error("he isn't asked"); })).toMatchObject({ ok: false, why: "empty" });
  expect(mine).toBe(game - 1);
});

test("all of it goes back when nothing comes of it, when nothing changed, and when he fails", async () => {
  expect((await cast(() => null)).ok).toBe(false);
  expect(mine).toBe(100);
  const free = await cast(() => "free");
  expect(free).toMatchObject({ ok: true, chest: { extra: 100 } });
  expect((free as { took?: number }).took).toBeUndefined();
  expect((await cast(async () => { throw new Error("timeout"); })).ok).toBe(false);
  expect(mine).toBe(100);
});

test("the page got its shards back because the answer was late: settling gives nothing on top", async () => {
  const id = crypto.randomUUID();
  await cast(() => { back(id, 0); return 1; }, { id });
  expect(mine).toBe(100);
  // The same number can't be paid for with again.
  mine = 200; await cast(() => 0, { id: "x" });
  const now = mine;
  expect((await cast(() => 0, { id: "x" })).ok).toBe(false);
  expect(mine).toBe(now);
});

test("a game he made arrives also when the rest can't go back just now", async () => {
  broken.add("settle");
  expect((await cast(() => 1)).ok).toBe(true);
});

test("a visitor's game is on the community chest, for the same price", async () => {
  me = null;
  const got = await cast(() => 2);
  expect(got.ok).toBe(true);
  expect((got as { took?: number }).took).toBeUndefined();
  expect(community).toBe(1000 - game - 2 * newPiece);
  await cast(() => null);
  expect(community).toBe(1000 - game - 2 * newPiece);
});

test("the same for a piece: one price, and nothing is taken along", async () => {
  const piece = (free = false) => askWizard<number>("", async () => ({ made: 1, free }), { pays: { base: newPiece, each: 0, most: 0, used: () => 0 } });
  expect(await piece()).toMatchObject({ ok: true, took: newPiece });
  expect(mine).toBe(100 - newPiece);
  await piece(true);
  expect(mine).toBe(100 - newPiece);
  expect(calls).not.toContain("settle");
});

test("putting it right is free, whatever it adds", async () => {
  expect((await cast((room) => { expect(room).toBeUndefined(); return 3; }, { fix: "a" })).ok).toBe(true);
  expect(mine).toBe(100);
  expect(calls).not.toContain("settle");
});

import { beforeEach, expect, test } from "bun:test";
import { readdirSync, readFileSync } from "node:fs";
import { BUILTIN_GAMES } from "@/game/library";
import { oursOf } from "@/lib/ours";
import { startOf } from "@/lib/playable";
import { QUESTS } from "@/quests/quests";
import { draftFor, keepDraft, leaveUnfinished, pickUp } from "@/lib/after-sign-in";
import { builtinPost, gamePost, pageOf, postOfGame, short, threads } from "@/lib/post";
import { whoToTell } from "@/lib/who-to-tell";

const kept = new Map<string, string>();
beforeEach(() => {
  kept.clear();
  (globalThis as { localStorage?: unknown }).localStorage = {
    getItem: (k: string) => kept.get(k) ?? null,
    setItem: (k: string, v: string) => void kept.set(k, v),
    removeItem: (k: string) => void kept.delete(k),
  };
});

test("every built-in game and quest can be liked, played and talked about", () => {
  // Their rows are added by hand in the database files, so a new game needs one there too.
  const dir = "supabase/migrations";
  const sql = readdirSync(dir).map((f) => readFileSync(`${dir}/${f}`, "utf8")).filter((s) => s.includes("INSERT INTO public.builtin_games")).join("\n");
  expect([...BUILTIN_GAMES, ...QUESTS].map((g) => g.id).filter((id) => !sql.includes(`('${id}')`))).toEqual([]);
});

test("a post knows its page", () => {
  expect(pageOf(gamePost({ id: "1", slug: "krampus-x", name: "Krampus" }))).toBe("/g/krampus-x");
  expect(pageOf(builtinPost({ id: "menagerie-8", name: "Menagerie" }))).toBe("/v/menagerie-8");
  expect(pageOf(builtinPost({ id: "classic-8", name: "Classic Chess" }))).toBe("/chess");
});

test("a quest can be liked and talked about like our own games, and opens as a quest", () => {
  for (const q of QUESTS) {
    expect(oursOf(q.id)).toEqual({ id: q.id, name: q.name, description: q.line });
    expect(pageOf(builtinPost(q))).toBe(`/quests/${q.id}`);
    expect(startOf(`builtin:${q.id}`).to as string).toBe(`/quests/${q.id}`);
    expect(BUILTIN_GAMES.some((g) => g.id === q.id)).toBe(false); // one id, one thing
  }
  expect(oursOf("menagerie-8")?.name).toBe("Menagerie");
  expect(oursOf("nothing-here")).toBeNull();
  expect(oursOf(null)).toBeNull();
});

test("only a shared or built-in game is a post", () => {
  expect(postOfGame({ id: "published:abc", name: "A" })).toEqual({ kind: "game", id: "abc", slug: "abc", name: "A" });
  expect(postOfGame({ id: "builtin:mini-6", name: "Mini Chess" })?.kind).toBe("builtin");
  for (const id of ["saved:1", "sandbox:1", "challenge:1", ""]) expect(postOfGame({ id, name: "A" })).toBeNull();
  expect(postOfGame(null)).toBeNull();
});

test("numbers stay short and never claim too much", () => {
  expect([0, 7, 999, 1000, 1290, 9999, 34_900, 999_999, 1_560_000].map(short)).toEqual(["0", "7", "999", "1K", "1.2K", "9.9K", "34K", "999K", "1.5M"]);
});

const c = (id: string, at: number, parent: string | null = null, likes = 0) => ({ id, parent_id: parent, created_at: new Date(at * 1000).toISOString(), like_count: likes });
test("comments read newest first, their replies in the order they were written", () => {
  const all = [c("r2", 5, "a"), c("a", 1, null, 4), c("b", 3), c("r1", 2, "a"), c("lost", 6, "gone")];
  const flat = (o?: "top") => threads(all, o).map((t) => [t.top.id, ...t.replies.map((r) => r.id)].join(">"));
  expect(flat()).toEqual(["b", "a>r1>r2"]);
  expect(flat("top")).toEqual(["a>r1>r2", "b"]);
});

test("whoever is answered hears about it, and nobody hears twice or about themselves", () => {
  const tell = (o: Partial<Parameters<typeof whoToTell>[0]>) =>
    Object.fromEntries([...whoToTell({ writer: "me", maker: "maker", answered: null, top: null, others: [], what: "game", ...o })].map(([id, t]) => [id, t.kind]));
  expect(tell({ others: ["me", "maker", "x"] })).toEqual({ maker: "game_comment", x: "game_comment" });
  // An answer doesn't reach everyone who ever wrote there.
  expect(tell({ answered: "ann", top: "tom", others: ["x"] })).toEqual({ ann: "comment_reply", maker: "game_comment", tom: "comment_reply" });
  expect(tell({ answered: "maker", top: "maker" })).toEqual({ maker: "comment_reply" });
  expect(tell({ writer: "maker", answered: "ann", top: "ann" })).toEqual({ ann: "comment_reply" });
  expect(tell({ answered: "me", top: "me", maker: null })).toEqual({});
  expect(whoToTell({ writer: "me", maker: null, answered: null, top: null, others: Array.from({ length: 80 }, (_, i) => `p${i}`), what: "game" }).size).toBe(30);
});

const post = gamePost({ id: "1", slug: "krampus-x", name: "Krampus" });
test("what someone was doing is picked up once, on that page, within the hour", () => {
  leaveUnfinished({ act: "like", post, path: "/discover?by=ann", y: 900 }, 0);
  expect(pickUp("/lobby", 1000)).toBeNull();
  expect(pickUp("/discover", 1000)).toMatchObject({ act: "like", y: 900 });
  expect(pickUp("/discover", 1000)).toBeNull();
  leaveUnfinished({ act: "comment", post, path: "/discover", y: 0 }, 0);
  expect(pickUp("/discover", 3_600_001)).toBeNull();
  kept.set("pc:unfinished", "{broken");
  expect(pickUp("/discover")).toBeNull();
});

test("a half-written comment is kept, and an empty one isn't", () => {
  keepDraft("game:1", { text: "I love the", replyTo: { id: "c1", name: "Ann" } }, 0);
  expect(draftFor("game:1", 1000)).toMatchObject({ text: "I love the", replyTo: { name: "Ann" } });
  expect(draftFor("game:2", 1000)).toBeNull();
  keepDraft("game:1", { text: "  " }, 0);
  expect(draftFor("game:1", 1000)).toBeNull();
  for (let i = 0; i < 30; i++) keepDraft(`game:${i}`, { text: "x" }, i);
  expect(Object.keys(JSON.parse(kept.get("pc:commentDrafts")!)).length).toBe(10);
});

import { expect, test } from "bun:test";
import { createClient } from "@supabase/supabase-js";
import { moveSignIn, nameInUse } from "../src/lib/keep-signed-in";

const box = (start: Record<string, string> = {}) => {
  const m = new Map(Object.entries(start));
  return { all: () => Object.fromEntries(m), getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) };
};
const NEW = "https://c--1d67c400-f0e1-4c7f-b5ff-49d6339d0620-prod.lovable.cloud", OLD = "https://bzwjjbyjupptjzrpdtda.supabase.co";
const [n, o] = [NEW, OLD].map((u) => `sb-${new URL(u).hostname.split(".")[0]}-auth-token`);

const part = (x: unknown) => Buffer.from(JSON.stringify(x)).toString("base64url");
const soon = Math.floor(Date.now() / 1000) + 3600;
const token = (id: string) => `${part({ alg: "HS256", typ: "JWT" })}.${part({ sub: id, exp: soon })}.eA`;
const as = (id: string, guest = false, day = "01") => ({
  access_token: token(id), refresh_token: id, token_type: "bearer", expires_in: 3600, expires_at: soon,
  user: { id, is_anonymous: guest, created_at: `2026-12-${day}T00:00:00Z` },
});

// The game as it's built here, as Lovable publishes it (new address, a name of its own), and at the old address.
const builds = { "as it's built here": [NEW], "as Lovable publishes it": [NEW, o], "at the old address": [OLD], "with a name nobody has seen": [NEW, "sb-something-else"] } as const;

/** One page load with the real sign-in client: a fresh one on what the device kept, moved the way the game does it. */
const load = (store: ReturnType<typeof box>, [url, storageKey]: readonly [string, string?], people: ReturnType<typeof as>[] = []) => {
  const client = createClient(url, "key", {
    auth: { ...(storageKey ? { storageKey } : {}), storage: store, persistSession: true, autoRefreshToken: false },
    global: { fetch: (async (_: unknown, init?: RequestInit) => {
      const sent = new Headers(init?.headers).get("authorization") ?? "";
      const p = people.find((x) => sent.endsWith(x.access_token));
      return Response.json(p ? p.user : {}, { status: p ? 200 : 401 });
    }) as unknown as typeof fetch },
  });
  moveSignIn(store, nameInUse(client));
  return client;
};
const signedInAs = async (client: ReturnType<typeof load>) => (await client.auth.getSession()).data.session?.user.id;

for (const [what, build] of Object.entries(builds)) {
  test(`${what}: signing in lasts two reloads, and signing out does too`, async () => {
    for (const me of [as("me"), as("guest", true)]) {
      const b = box({ other: "x" });
      const { error } = await load(b, build, [me]).auth.setSession(me);
      expect(error).toBeNull();
      for (let i = 0; i < 2; i++) expect(await signedInAs(load(b, build))).toBe(me.user.id);
      await load(b, build, [me]).auth.signOut({ scope: "local" });
      for (let i = 0; i < 2; i++) expect(await signedInAs(load(b, build))).toBeUndefined();
      expect(b.all()).toEqual({ other: "x" });
    }
  });

  test(`${what}: whoever signed in before comes back, under either name`, async () => {
    for (const me of [as("me"), as("guest", true)]) for (const name of [n, o]) {
      const b = box({ [name]: JSON.stringify(me) });
      for (let i = 0; i < 2; i++) expect(await signedInAs(load(b, build))).toBe("me" === me.user.id ? "me" : "guest");
      expect(Object.keys(b.all())).toHaveLength(1);
    }
  });
}

const kept = (id: string, guest: boolean, day: string) => JSON.stringify(as(id, guest, day));

test("a guest started while signed out gives way to what was there before, and is kept aside", () => {
  const maker = kept("maker", true, "25"), late = kept("late", true, "29"), member = kept("member", false, "20");
  for (const before of [maker, member]) for (const [from, to] of [[o, n], [n, o]]) {
    const b = box({ [from]: before, [to]: late });
    moveSignIn(b, to);
    expect(b.all()).toEqual({ [to]: before, "prism:other-sign-in:late": late });
  }
});

test("signing in again to an account stays, and an earlier guest is kept aside", () => {
  const maker = kept("maker", true, "25"), member = kept("member", false, "20");
  const b = box({ [n]: maker, [o]: member });
  moveSignIn(b, o);
  expect(b.all()).toEqual({ [o]: member, "prism:other-sign-in:maker": maker });
  const same = box({ [n]: member, [o]: kept("member", false, "20") });
  moveSignIn(same, o);
  expect(same.all()).toEqual({ [o]: member });
});

test("nothing goes away until its copy is really there", () => {
  const maker = kept("maker", true, "25"), late = kept("late", true, "29");
  for (const start of [{ [n]: maker }, { [n]: maker, [o]: late }]) {
    const full = box(start);
    moveSignIn({ ...full, setItem() {} }, o);
    expect(full.all()).toEqual(start);
    expect(() => moveSignIn({ ...full, setItem() { throw new Error("full"); } }, o)).toThrow();
    expect(full.all()).toEqual(start);
  }
});

test("without a name nothing is touched, and something unreadable breaks nothing", () => {
  const c = box({ [n]: "x", [o]: "y" });
  moveSignIn(c, nameInUse({ auth: {} }));
  expect(c.all()).toEqual({ [n]: "x", [o]: "y" });
  const b = box({ [o]: "{", [n]: "[" });
  moveSignIn(b, n);
  expect(b.all()).toEqual({ [n]: "[" });
});

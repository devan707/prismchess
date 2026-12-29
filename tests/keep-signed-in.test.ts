import { expect, test } from "bun:test";
import { moveSignIn } from "../src/lib/keep-signed-in";

const box = (start: Record<string, string>) => {
  const m = new Map(Object.entries(start));
  return { all: () => Object.fromEntries(m), getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) };
};
const NEW = "https://c--1d67c400-f0e1-4c7f-b5ff-49d6339d0620-prod.lovable.cloud", OLD = "https://bzwjjbyjupptjzrpdtda.supabase.co";
const [n, o] = [NEW, OLD].map((u) => `sb-${new URL(u).hostname.split(".")[0]}-auth-token`);
const as = (id: string, guest: boolean, day: string) => JSON.stringify({ refresh_token: id, user: { id, is_anonymous: guest, created_at: `2026-12-${day}T00:00:00Z` } });

test("a sign-in moves to the address in use, there and back, and signing out stays", () => {
  const me = as("me", false, "01"), b = box({ [o]: me, other: "x" });
  moveSignIn(b, NEW);
  expect(b.all()).toEqual({ [n]: me, other: "x" });
  moveSignIn(b, OLD);
  expect(b.all()).toEqual({ [o]: me, other: "x" });
  moveSignIn(b, NEW);
  b.removeItem(n);
  moveSignIn(b, NEW);
  expect(b.all()).toEqual({ other: "x" });
});

test("a guest started while signed out gives way to what was there before, and is kept aside", () => {
  const maker = as("maker", true, "25"), late = as("late", true, "29"), member = as("member", false, "20");
  for (const before of [maker, member]) {
    const b = box({ [o]: before, [n]: late });
    moveSignIn(b, NEW);
    expect(b.all()).toEqual({ [n]: before, "prism:other-sign-in": late });
  }
});

test("signing in again to an account stays, and an earlier guest is kept aside", () => {
  const maker = as("maker", true, "25"), member = as("member", false, "20");
  const b = box({ [o]: maker, [n]: member });
  moveSignIn(b, NEW);
  expect(b.all()).toEqual({ [n]: member, "prism:other-sign-in": maker });
  const same = box({ [o]: member, [n]: as("member", false, "20") });
  moveSignIn(same, NEW);
  expect(same.all()).toEqual({ [n]: member });
});

test("nothing kept that can't be read breaks it, and the same address changes nothing", () => {
  const b = box({ [o]: "{", [n]: "[" });
  moveSignIn(b, NEW);
  expect(b.all()).toEqual({ [n]: "[" });
  const c = box({ [n]: "x" });
  moveSignIn(c, NEW); moveSignIn(c, undefined);
  expect(c.all()).toEqual({ [n]: "x" });
});

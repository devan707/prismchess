import { expect, test } from "bun:test";
import { moveSignIn } from "../src/lib/keep-signed-in";

const box = (start: Record<string, string>) => {
  const m = new Map(Object.entries(start));
  return { m, getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) };
};
const NEW = "https://c--1d67-prod.lovable.cloud";

test("a sign-in moves to the new address's name, once", () => {
  const b = box({ "sb-bzwjjbyjupptjzrpdtda-auth-token": "me", other: "x" });
  moveSignIn(b, NEW);
  expect(Object.fromEntries(b.m)).toEqual({ "sb-c--1d67-prod-auth-token": "me", other: "x" });
  b.removeItem("sb-c--1d67-prod-auth-token");
  moveSignIn(b, NEW);
  expect(Object.fromEntries(b.m)).toEqual({ other: "x" });
});

test("a newer sign-in stays, and the same address changes nothing", () => {
  const b = box({ "sb-bzwjjbyjupptjzrpdtda-auth-token": "old", "sb-c--1d67-prod-auth-token": "new" });
  moveSignIn(b, NEW);
  expect(Object.fromEntries(b.m)).toEqual({ "sb-c--1d67-prod-auth-token": "new" });
  const same = box({ "sb-bzwjjbyjupptjzrpdtda-auth-token": "me" });
  moveSignIn(same, "https://bzwjjbyjupptjzrpdtda.supabase.co");
  moveSignIn(same, undefined);
  expect(same.m.size).toBe(1);
});

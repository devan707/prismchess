import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { justSignedIn } from "@/lib/account.functions";
import { FORMER } from "@/lib/former";
import { peopleYouKnow } from "@/lib/home";
import { isReservedUsername } from "@/lib/legal";

test("a password counts for fifteen minutes, and Google doesn't stand in for one", () => {
  const now = 1_000_000;
  expect(justSignedIn({ amr: [{ method: "password", timestamp: now - 60 }] }, now)).toBe(true);
  expect(justSignedIn({ amr: [{ method: "password", timestamp: now - 16 * 60 }] }, now)).toBe(false);
  expect(justSignedIn({ amr: [{ method: "oauth", timestamp: now }] }, now)).toBe(false);
  for (const amr of [undefined, null, "password", [null], ["password"], [{ method: "password" }]]) expect(justSignedIn({ amr }, now)).toBe(false);
});

test("the page and the database mean the same former player, and nobody can take the name", () => {
  const sql = readFileSync("supabase/migrations/20261231100000_delete_account.sql", "utf8");
  expect(new Set(sql.match(/f0f0f0f0-[0-9a-f-]{27}/g))).toEqual(new Set([FORMER]));
  expect(sql).toContain("REVOKE ALL ON FUNCTION public.delete_account(uuid, boolean) FROM PUBLIC, anon, authenticated");
  expect(isReservedUsername("former_player")).toBe(true);
});

test("someone who left isn't offered a rematch", () => {
  const m = { id: "m", host_id: "me", guest_id: FORMER, i_am: "host", host_color: "w", status: "finished", result: "w", host: { username: "me", display_name: null }, guest: { username: "former_player", display_name: "Former player" } };
  expect(peopleYouKnow([m] as never, [])).toEqual([]);
});

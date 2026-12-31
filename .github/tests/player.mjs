// One made-up player, signed in, in the test database on this computer only.
import { writeFileSync } from "node:fs";
const { SUPABASE_URL: url, SUPABASE_SERVICE_ROLE_KEY: service, SUPABASE_PUBLISHABLE_KEY: anon } = process.env;
if (new URL(url).hostname !== "127.0.0.1") throw new Error("Not a database on this computer");
const ask = async (method, path, body, key = service) => {
  const r = await fetch(url + path, { method, body: body && JSON.stringify(body), headers: { apikey: key, authorization: "Bearer " + key, "content-type": "application/json" } });
  const t = await r.text(); if (!r.ok) console.log("PROBLEM", method, path, r.status, t.slice(0, 200)); return r.ok && t ? JSON.parse(t) : null;
};
const who = { email: "look-test@example.com", password: "look-test-only-1" };
await ask("POST", "/auth/v1/admin/users", { ...who, email_confirm: true });
const session = await ask("POST", "/auth/v1/token?grant_type=password", who, anon);
if (session) {
  const now = new Date().toISOString();
  await ask("PATCH", `/rest/v1/profiles?id=eq.${session.user.id}`, { username: "looktester", display_name: "Look Tester", onboarded: true, age_confirmed: true, tos_accepted_at: now, tos_version: "2026-12-30", privacy_version: "2026-12-28", email_choice_at: now, welcomed_at: now });
  writeFileSync("/tmp/p/session.json", JSON.stringify({ key: "sb-127-auth-token", session }));
}
console.log(session ? "one made-up player is signed in" : "NO SIGNED-IN PLAYER");

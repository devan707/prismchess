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
  await ask("PATCH", `/rest/v1/profiles?id=eq.${session.user.id}`, { username: "looktester", display_name: "Look Tester", onboarded: true, age_confirmed: true, tos_accepted_at: now, tos_version: "2026-12-28", privacy_version: "2026-12-28", email_choice_at: now, welcomed_at: now });
  writeFileSync("/tmp/p/session.json", JSON.stringify({ key: "sb-127-auth-token", session }));
}
if (session) { // a piece and a game of theirs, each with a picture that was turned down
  const me = session.user.id, at = new Date().toISOString(), P = "11111111-1111-4111-8111-111111111111", G = "22222222-2222-4222-8222-222222222222";
  const pic = (n) => `${me}/${n}-33333333-3333-4333-8333-333333333333.png`;
  const def = { id: "custom_test", name: "Test Hawk", glyph: "🦅", imageUrl: "/api/public/piece-img/" + pic("piece"), parts: [{ kind: "ray", dirs: [[1, 1], [1, -1], [-1, 1], [-1, -1]], mode: "both" }] };
  await ask("POST", "/rest/v1/custom_pieces", { id: P, author_id: me, slug: "test-hawk", name: "Test Hawk", description: "", def, visibility: "private" });
  await ask("POST", "/rest/v1/published_games", { id: G, author_id: me, slug: "test-game", name: "Test Game", description: "", design: {"rows":8,"cols":8,"placements":[{"color":"w","pieceId":"R","r":0,"c":0},{"color":"b","pieceId":"R","r":7,"c":0},{"color":"w","pieceId":"N","r":0,"c":1},{"color":"b","pieceId":"N","r":7,"c":1},{"color":"w","pieceId":"B","r":0,"c":2},{"color":"b","pieceId":"B","r":7,"c":2},{"color":"w","pieceId":"Q","r":0,"c":3},{"color":"b","pieceId":"Q","r":7,"c":3},{"color":"w","pieceId":"K","r":0,"c":4},{"color":"b","pieceId":"K","r":7,"c":4},{"color":"w","pieceId":"B","r":0,"c":5},{"color":"b","pieceId":"B","r":7,"c":5},{"color":"w","pieceId":"N","r":0,"c":6},{"color":"b","pieceId":"N","r":7,"c":6},{"color":"w","pieceId":"R","r":0,"c":7},{"color":"b","pieceId":"R","r":7,"c":7},{"color":"w","pieceId":"P","r":1,"c":0},{"color":"b","pieceId":"P","r":6,"c":0},{"color":"w","pieceId":"P","r":1,"c":1},{"color":"b","pieceId":"P","r":6,"c":1},{"color":"w","pieceId":"P","r":1,"c":2},{"color":"b","pieceId":"P","r":6,"c":2},{"color":"w","pieceId":"P","r":1,"c":3},{"color":"b","pieceId":"P","r":6,"c":3},{"color":"w","pieceId":"P","r":1,"c":4},{"color":"b","pieceId":"P","r":6,"c":4},{"color":"w","pieceId":"P","r":1,"c":5},{"color":"b","pieceId":"P","r":6,"c":5},{"color":"w","pieceId":"P","r":1,"c":6},{"color":"b","pieceId":"P","r":6,"c":6},{"color":"w","pieceId":"P","r":1,"c":7},{"color":"b","pieceId":"P","r":6,"c":7}],"reserves":{"w":{},"b":{}},"customPieces":[]} });
  for (const [kind, target_id] of [["piece", P], ["cover", G]]) await ask("POST", "/rest/v1/art_uploads", { owner_id: me, kind, target_id, path: pic(kind), status: "rejected", bytes: 1, reviewed_by: me, reviewed_at: at, verdict: "fine" });
  for (const [name, link] of [["Test Game", "/g/test-game#cover"], ["Test Hawk", "/pieces/test-hawk/edit#look"]]) await ask("POST", "/rest/v1/notifications", { user_id: me, kind: "art_reviewed", title: "Your picture wasn't approved", body: `Your picture for "${name}": This picture wasn't approved, so others can't see it. Try a different one, or let the Wizard draw you one.`, link });
}
console.log(session ? "one made-up player is signed in" : "NO SIGNED-IN PLAYER");

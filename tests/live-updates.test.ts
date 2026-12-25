// The first request for live updates has to say who is asking. Otherwise the
// server treats the page as a stranger and never sends the other player's moves.
import { expect, test } from "bun:test";
import { createClient } from "@supabase/supabase-js";
import { signLiveUpdates } from "../src/lib/live-updates";

const part = (o: unknown) => Buffer.from(JSON.stringify(o)).toString("base64url");
const exp = Math.floor(Date.now() / 1000) + 3600;
const access_token = `${part({ alg: "HS256" })}.${part({ sub: "player-1", exp })}.x`;
const saved = JSON.stringify({ access_token, refresh_token: "r", token_type: "bearer", expires_in: 3600, expires_at: exp, user: { id: "player-1" } });

test("live updates are asked for as the signed-in player", async () => {
  let asked: (token: string | undefined) => void;
  const first = new Promise<string | undefined>((r) => (asked = r));
  const server = Bun.serve({
    port: 0,
    fetch: (req, s) => (s.upgrade(req) ? undefined : new Response("{}")),
    websocket: { message(_, raw) { const [, , , event, body] = JSON.parse(String(raw)); if (event === "phx_join") asked(body.access_token); } },
  });
  const client = createClient(`http://127.0.0.1:${server.port}`, "key", {
    auth: { autoRefreshToken: false, storage: { getItem: async () => saved, setItem() {}, removeItem() {} } },
  });
  await signLiveUpdates(client);
  client.channel("match:1").on("postgres_changes", { event: "UPDATE", schema: "public", table: "matches" }, () => {}).subscribe();
  expect(await first).toBe(access_token);
  await client.removeAllChannels();
  server.stop(true);
});

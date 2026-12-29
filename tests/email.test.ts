import { afterEach, expect, test } from "bun:test";
import { readEmailLinkToken, sendEmail, stopLine, takeBackEmail, textToHtml } from "../src/lib/email.server";

const realFetch = globalThis.fetch;
afterEach(() => {
  globalThis.fetch = realFetch;
  delete process.env.LOVABLE_API_KEY;
});

test("email text becomes safe HTML with only the game's own links pressable", () => {
  const html = textToHtml('Hi <b>"you"</b>\nSee https://prismchess.app/help.\n\nhttps://prismchess.app/email?confirm=a&b https://prismchess.app.evil.com https://evil.com');
  expect(html).toContain("Hi &lt;b&gt;&quot;you&quot;&lt;/b&gt;<br>");
  expect(html).toContain('<a href="https://prismchess.app/help">https://prismchess.app/help</a>.');
  expect(html).toContain('<a href="https://prismchess.app/email?confirm=a&amp;b">');
  expect(html.match(/<a /g)).toHaveLength(2);
});

test("an email goes to Lovable from the game's address", async () => {
  process.env.LOVABLE_API_KEY = "test-key";
  const sent: any[] = [];
  globalThis.fetch = (async (url: any, init: any) => {
    if (!String(url).endsWith("/send")) return new Response("{}", { status: 404 });
    sent.push(JSON.parse(init.body));
    return Response.json({ success: true });
  }) as any;
  await sendEmail({ to: "a@example.com", subject: "One\nline", text: "Hello", replyTo: "b@example.com" });
  expect(sent).toHaveLength(1);
  expect(sent[0]).toMatchObject({
    to: "a@example.com", subject: "One line", text: "Hello", reply_to: "b@example.com",
    sender_domain: "prismchess.app", purpose: "transactional",
  });
  expect(sent[0].from).toContain("noreply@prismchess.app");
});

test("without a key nothing is sent", async () => {
  await expect(sendEmail({ to: "a@example.com", subject: "x", text: "x" })).rejects.toThrow("not configured");
});

test("an email can wait under a name of its own, so it can be taken back", async () => {
  process.env.LOVABLE_API_KEY = "test-key";
  const calls: { url: string; body: any }[] = [];
  globalThis.fetch = (async (url: any, init: any) => {
    calls.push({ url: String(url), body: init?.body ? JSON.parse(init.body) : null });
    return Response.json({ success: true, cancelled: true, status: "cancelled" });
  }) as any;
  const at = new Date(Date.now() + 600_000);
  await sendEmail({ to: "a@example.com", subject: "x", text: "x", key: "message-1", sendAt: at });
  expect(calls.at(-1)!.body).toMatchObject({ idempotency_key: "message-1", send_at: at.toISOString() });
  await takeBackEmail("message-1");
  expect(calls.at(-1)!.url).toContain("cancel");
  expect(calls.at(-1)!.body).toEqual({ idempotency_key: "message-1" });
});

test("a stop link says which emails it stops, and can't be changed", () => {
  process.env.SUPABASE_SERVICE_ROLE_KEY ??= "test-secret";
  const token = stopLine("stop-messages", "player-1").match(/stop=(\S+)/)![1];
  expect(readEmailLinkToken(token)).toEqual({ action: "stop-messages", id: "player-1" });
  expect(readEmailLinkToken(token.replace("messages", "answers"))).toBeNull();
  expect(readEmailLinkToken(token.replace("player-1", "player-2"))).toBeNull();
});

import { afterEach, expect, test } from "bun:test";
import { sendEmail, textToHtml } from "../src/lib/email.server";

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
    sender_domain: "notify.prismchess.app", purpose: "transactional",
  });
  expect(sent[0].from).toContain("noreply@prismchess.app");
});

test("without a key nothing is sent", async () => {
  await expect(sendEmail({ to: "a@example.com", subject: "x", text: "x" })).rejects.toThrow("not configured");
});

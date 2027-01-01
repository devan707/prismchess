import { aboutLines } from "../src/lib/support-about";
import { beforeEach, expect, test } from "bun:test";
import { reachLine } from "../src/components/admin/SupportTicket";
import { whoseTurn } from "../src/lib/prompt-turn";
import { deviceCanKeep, dropSupportKeys, keepSupportKey, saveSupportDraft, supportKeys, takeSupportDraft } from "../src/lib/support-device";
import { hashSupportKey, newSupportKey } from "../src/lib/support-key.server";
import { askWithoutHer, readAsk } from "../src/lib/forum-ask.server";
import { blankEmails, canGoPublic, titleFrom } from "../src/lib/support-words";

const store = new Map<string, string>();
beforeEach(() => {
  store.clear();
  (globalThis as any).localStorage = {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => { store.set(k, v); },
    removeItem: (k: string) => { store.delete(k); },
  };
});

test("a key is long, new each time, and isn't its hash", () => {
  const key = newSupportKey();
  expect(key).toMatch(/^[\w-]{43}$/);
  expect(newSupportKey()).not.toBe(key);
  expect(hashSupportKey(key)).toMatch(/^[0-9a-f]{64}$/);
});

test("a device keeps its last ten keys, and forgets old or removed ones", () => {
  store.set("support:keys", JSON.stringify([{ key: "old", at: Date.now() - 121 * 86_400_000 }]));
  expect(supportKeys()).toEqual([]);
  for (let i = 0; i < 12; i++) keepSupportKey(`k${i}`);
  expect(supportKeys()).toHaveLength(10);
  dropSupportKeys(["k11"]);
  expect(supportKeys().at(-1)).toBe("k10");
  store.set("support:keys", "not json");
  expect(supportKeys()).toEqual([]);
});

test("a browser that keeps nothing says so", () => {
  expect(deviceCanKeep()).toBe(true);
  (globalThis as any).localStorage.setItem = () => { throw new Error("blocked"); };
  expect(deviceCanKeep()).toBe(false);
  expect(keepSupportKey("k")).toBe(false);
});

test("a message waits an hour while someone signs in, and comes back once", () => {
  const draft = { topic: "idea", message: "More bishops", replyEmail: "" };
  saveSupportDraft(draft);
  expect(takeSupportDraft()).toMatchObject(draft);
  expect(takeSupportDraft()).toBeNull();
  store.set("support:draft", JSON.stringify({ ...draft, at: Date.now() - 61 * 60_000 }));
  expect(takeSupportDraft()).toBeNull();
});

test("an account, copied work and feedback never go in the forum", () => {
  expect(["bug", "idea", "account", "copyright", "other", "feedback"].filter(canGoPublic)).toEqual(["bug", "idea", "other"]);
});

test("the Gatekeeper's answer only counts when it's whole, and carries no address", () => {
  expect(readAsk(JSON.stringify({ forum: true, title: "Can a pawn jump?", body: "Mine can't. Mail me at a@b.co" }))).toEqual({ title: "Can a pawn jump?", body: "Mine can't. Mail me at [email hidden]" });
  expect(readAsk(JSON.stringify({ forum: false, title: "Can a pawn jump?", body: "x" }))).toBeNull();
  expect(readAsk(JSON.stringify({ forum: true, title: "", body: "" }))).toBeNull();
});

test("without her, only a bug or an idea is asked about", () => {
  expect(askWithoutHer("bug", "The rook got stuck. Write a@b.co")).toEqual({ title: "The rook got stuck", body: "The rook got stuck. Write [email hidden]" });
  expect(askWithoutHer("other", "My parents say I can't play")).toBeNull();
});

test("addresses are taken out of what others read", () => {
  expect(blankEmails("Write to kid.one+x@mail.example.org, thanks")).toBe("Write to [email hidden], thanks");
  expect(blankEmails("Rook @ e4")).toBe("Rook @ e4");
});

test("the first title comes from the first sentence", () => {
  expect(titleFrom("The rook got stuck. I was on move 12.")).toBe("The rook got stuck");
  expect(titleFrom("Why does it do that?\nIt's odd")).toBe("Why does it do that?");
  expect(titleFrom("word ".repeat(40)).length).toBeLessThanOrEqual(80);
  expect(titleFrom("")).toBe("");
});

test("staff read plainly whether an answer can get there", () => {
  const m = { reply_until: "2027-03-25T20:00:00Z", reply_email: null, username: null };
  expect(reachLine({ ...m, reach: "none" })).toContain("can't reach this person");
  expect(reachLine({ ...m, reach: "none", reply_email: "a@b.co" })).toContain("only reach them by email");
  expect(reachLine({ ...m, reach: "account", username: "mossy" })).toContain("@mossy");
  expect(reachLine({ ...m, reach: "device" })).toContain("Mar 25");
  expect(reachLine({ ...m, reach: "expired" })).toContain("Too late");
});

test("an answer comes before the cards that ask for something", () => {
  const open = { box: false, card: false };
  expect(whoseTurn({ answer: true, start: true, install: true }, open)).toBe("answer");
  expect(whoseTurn({ answer: true, terms: true }, open)).toBe("terms");
});

test("the email to the staff says which game and piece it is, with a way there", () => {
  expect(aboutLines({ game: { name: "Toy Chess", link: "/g/toy", design: null }, piece: { name: "Yo-yo", link: null, def: {} as never } }, "https://x.y"))
    .toEqual(["About the game: Toy Chess, https://x.y/g/toy", "About the piece: Yo-yo. It's with the message in the game."]);
  expect(aboutLines({}, "https://x.y")).toEqual([]);
});

import { expect, test } from "bun:test";
import { inbox, lastWords, placeOf, type InboxTicket } from "../src/lib/support-inbox";

const t = (more: Partial<InboxTicket> = {}): InboxTicket => ({
  status: "open", reach: "account", reply_email: null, created_at: "2027-01-01T10:00:00Z", forum_topic: null, answered_at: null, wrote_back_at: null, ...more,
});

test("only what waits for the staff needs a reply", () => {
  expect(placeOf(t())).toBe("needs");
  expect(placeOf(t({ answered_at: "2027-01-02" }))).toBe("waiting");
  expect(placeOf(t({ answered_at: "2027-01-02", wrote_back_at: "2027-01-03" }))).toBe("needs");
  expect(placeOf(t({ status: "closed" }))).toBe("done");
});

test("someone no answer can reach isn't waiting for one, unless they left an email or asked in the forum", () => {
  expect(placeOf(t({ reach: "none" }))).toBe("read");
  expect(placeOf(t({ reach: "expired" }))).toBe("read");
  expect(placeOf(t({ reach: "none", reply_email: "a@b.co" }))).toBe("needs");
  expect(placeOf(t({ reach: "none", forum_topic: { id: "x" } }))).toBe("needs");
});

test("questions in the forum come first, then what has waited longest", () => {
  const old = t({ created_at: "2027-01-01" }), newer = t({ created_at: "2027-01-02" }), forum = t({ created_at: "2027-01-03", forum_topic: { id: "x" } });
  expect(inbox([newer, forum, old]).needs).toEqual([forum, old, newer]);
});

test("the last word decides whose turn it is", () => {
  expect(lastWords([], [{ at: "1", staff: false }])).toEqual({ answered_at: null, wrote_back_at: null });
  expect(lastWords(["2"], [{ at: "1", staff: false }])).toEqual({ answered_at: "2", wrote_back_at: null });
  expect(lastWords(["2"], [{ at: "3", staff: false }])).toEqual({ answered_at: "2", wrote_back_at: "3" });
  expect(lastWords(["2"], [{ at: "3", staff: false }, { at: "4", staff: true }])).toEqual({ answered_at: "4", wrote_back_at: null });
  expect(lastWords([], [{ at: "3", staff: true }, { at: "4", staff: false }])).toEqual({ answered_at: "3", wrote_back_at: "4" });
});

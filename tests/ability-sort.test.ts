import { expect, test } from "bun:test";
import { GAME_HAS_IT, LOOKING_AT, NOT_SURE, PASSED_ON, SAME_ASK, nextUnsorted, noFitLine, sameAsk, sortAsk, statusAfterAnswer } from "@/lib/ability-sort";
import { NEW_A_DAY } from "@/lib/something-new";

const open = [{ id: "one", note: "The piece hides underground for 3 turns.", asked: "it hides underground" }];

test("already has it: no list, no admin notice", () => {
  const known = sortAsk({
    already: true, where: "Guard", wish: "it can't be taken",
    clarity: { do: "list", want: "It can't be taken.", near: "Guard", unclear: false },
    open: [],
  });
  expect(known).toMatchObject({ do: "known", list: false, notify: false });
  expect(known.say).toBe(GAME_HAS_IT("Guard"));
  expect(known.say).not.toContain("—");
});

test("the same new ask is grouped, and each player still gets a reply", () => {
  expect(sameAsk("hides underground for 3 turns", "The piece hides underground for 3 turns.")).toBe(true);
  const same = sortAsk({
    wish: "please make it hide underground",
    clarity: { do: "list", want: "The piece hides underground for 3 turns.", near: "", unclear: false },
    open,
  });
  expect(same).toMatchObject({ do: "same", of: "one", list: false, notify: false, say: SAME_ASK });
});

test("asks that only share words stay separate", () => {
  expect(sameAsk("The piece explodes when captured", "The piece explodes when it captures")).toBe(false);
  const captured = sortAsk({
    wish: "it explodes when captured",
    clarity: { do: "list", want: "The piece explodes when captured.", near: "", unclear: false },
    open: [{ id: "boom", note: "The piece explodes when it captures.", asked: "it explodes when it captures" }],
  });
  expect(captured.do).not.toBe("same");
});

test("the same original wish does not group different settled abilities", () => {
  const stronger = sortAsk({
    wish: "make it stronger",
    clarity: { do: "list", want: "It moves 3 squares.", near: "", unclear: false },
    open: [{ id: "one", note: "It takes two pieces in one turn.", asked: "make it stronger" }],
  });
  expect(stronger.do).not.toBe("same");
});

test("a match past the first hundred open items still groups", () => {
  const many = Array.from({ length: 101 }, (_, i) => ({
    id: String(i),
    note: i === 100 ? "The piece hides underground for 3 turns." : `A different ask number ${i} about flying.`,
    asked: `ask ${i}`,
  }));
  const same = sortAsk({
    wish: "please make it hide underground",
    clarity: { do: "list", want: "The piece hides underground for 3 turns.", near: "", unclear: false },
    open: many,
  });
  expect(same).toMatchObject({ do: "same", of: "100" });
});

test("nonsense is declined, with no list and no admin notice", () => {
  const no = sortAsk({
    wish: "make it a sandwich",
    clarity: { do: "no_fit", why: "A piece is not food." },
    open: [],
  });
  expect(no).toMatchObject({ do: "no_fit", list: false, notify: false });
  expect(no.say).toBe(noFitLine("A piece is not food."));
});

test("a complaint or bug notifies and is not declined", () => {
  const complaint = sortAsk({
    wish: "this is unfair",
    clarity: { do: "person", why: "A complaint." },
    open: [],
  });
  expect(complaint).toMatchObject({ do: "person", list: false, notify: true, say: PASSED_ON });
  expect(complaint.say).not.toContain("doesn't fit how pieces work");
  const bug = sortAsk({
    wish: "the rook did not move",
    clarity: { do: "person", why: "A bug." },
    open: [],
  });
  expect(bug).toMatchObject({ do: "person", list: false, notify: true });
  expect(bug.do).not.toBe("no_fit");
  expect(bug.say).not.toContain("doesn't fit how pieces work");
});

test("a known, duplicate, or declined request does not stay on the admin waiting list", () => {
  const known = sortAsk({
    already: true, where: "Guard", wish: "it can't be taken",
    clarity: { do: "list", want: "It can't be taken.", near: "Guard", unclear: false },
    open: [],
  });
  const same = sortAsk({
    wish: "please make it hide underground",
    clarity: { do: "list", want: "The piece hides underground for 3 turns.", near: "", unclear: false },
    open,
  });
  const declined = sortAsk({
    wish: "make it a sandwich",
    clarity: { do: "no_fit", why: "A piece is not food." },
    open: [],
  });
  const unsure = sortAsk({
    wish: "make it stronger",
    clarity: { do: "list", want: "Make it stronger.", near: "", unclear: true },
    open: [],
  });
  const complaint = sortAsk({
    wish: "this is unfair",
    clarity: { do: "person", why: "A complaint." },
    open: [],
  });
  expect(statusAfterAnswer(known)).not.toBe("pending");
  expect(statusAfterAnswer(same)).not.toBe("pending");
  expect(statusAfterAnswer(declined)).not.toBe("pending");
  expect(statusAfterAnswer(unsure)).toBe("pending");
  expect(statusAfterAnswer(complaint)).toBe("pending");
});

test("a clear request goes on the list without an admin notice", () => {
  const listed = sortAsk({
    wish: "it sings when it wins",
    clarity: { do: "list", want: "It sings when its side wins.", near: "", unclear: false },
    open: [],
  });
  expect(listed).toMatchObject({ do: "list", list: true, notify: false, say: LOOKING_AT });
});

test("a questionable request notifies", () => {
  const unsure = sortAsk({
    wish: "make it stronger",
    clarity: { do: "list", want: "Make it stronger.", near: "", unclear: true },
    open: [],
  });
  expect(unsure).toMatchObject({ do: "devan", list: true, notify: true, say: NOT_SURE });
  const strong = sortAsk({
    wish: "it takes every piece on the board",
    clarity: { do: "list", want: "It takes every piece on the board.", near: "", unclear: false, strong: true },
    open: [],
  });
  expect(strong).toMatchObject({ do: "devan", notify: true });
});

test("the daily limit stays at 3", () => {
  expect(NEW_A_DAY).toBe(3);
});

test("a newer wish is still found after thirty old bugs", () => {
  const rows = [
    ...Array.from({ length: 30 }, (_, i) => ({ id: `bug-${i}`, kind: "bug", piece_id: "piece" })),
    { id: "wish", kind: "wish", piece_id: null },
  ];
  expect(nextUnsorted(rows, () => false)?.id).toBe("bug-0");
  expect(nextUnsorted(rows, (id) => id.startsWith("bug-"))?.id).toBe("wish");
  const handled = [
    ...Array.from({ length: 30 }, (_, i) => ({ id: `old-${i}`, kind: "wish", piece_id: null })),
    { id: "later", kind: "wish", piece_id: null },
  ];
  expect(nextUnsorted(handled, (id) => id.startsWith("old-"))?.id).toBe("later");
});

test("a request is not grouped as a duplicate of itself", () => {
  const itself = sortAsk({
    wish: "please make it hide underground",
    clarity: { do: "list", want: "The piece hides underground for 3 turns.", near: "", unclear: false },
    open: [{ id: "mine", note: "The piece hides underground for 3 turns.", asked: "it hides underground" }],
    self: "mine",
  });
  expect(itself.do).not.toBe("same");
  expect(itself).toMatchObject({ do: "list", list: true });
});

test("different numbers stay separate", () => {
  expect(sameAsk("moves 2 squares", "moves 8 squares")).toBe(false);
  expect(sameAsk("moves 2 squares", "The piece moves 2 squares.")).toBe(true);
});

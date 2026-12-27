import { expect, test } from "bun:test";
import { toComeBackFor } from "../src/lib/come-back";
import { lessonsWait, newFirstPiece } from "../src/lib/first-piece";
import { reminderFits, startSteps, type Progress } from "../src/lib/get-started";
import { whoseTurn } from "../src/lib/prompt-turn";

const open = { box: false, card: false };

test("one prompt at a time, in order", () => {
  expect(whoseTurn({}, open)).toBeNull();
  expect(whoseTurn({ install: true, start: true, news: true, terms: true }, open)).toBe("terms");
  expect(whoseTurn({ install: true, start: true }, open)).toBe("start");
  expect(whoseTurn({ install: true, comeback: true, start: true, setup: true }, open)).toBe("setup");
  expect(whoseTurn({ install: true, start: false }, open)).toBe("install");
});

test("nothing speaks before we know whether something more important will", () => {
  expect(whoseTurn({ news: null, start: true }, open)).toBeNull();
  expect(whoseTurn({ start: true, install: null }, open)).toBe("start");
});

test("closing one doesn't bring up another of its kind straight away", () => {
  expect(whoseTurn({ news: true, start: true }, { box: true, card: false })).toBe("start");
  expect(whoseTurn({ news: null, start: true }, { box: true, card: false })).toBe("start");
  expect(whoseTurn({ install: true }, { box: false, card: true })).toBeNull();
  expect(whoseTurn({ setup: true, install: true }, { box: true, card: true })).toBe("setup");
});

test("new terms still come up for someone who closed the picture intro before signing in", () => {
  expect(whoseTurn({ terms: true, start: true }, { box: true, card: false })).toBe("terms");
});

const fresh: Progress = { ready: true, picture: false, games: 0, pieces: 0, posts: 0, closed: [] };

test("the card ticks from what someone really did", () => {
  expect(startSteps(fresh, false, false).filter((s) => s.done)).toEqual([]);
  expect(startSteps(fresh, false, true).filter((s) => s.done).map((s) => s.id)).toEqual(["piece"]);
  expect(startSteps({ ...fresh, picture: true, pieces: 2 }, true).filter((s) => s.done).map((s) => s.id)).toEqual(["picture", "game", "piece"]);
});

test("a reminder comes at its first moment and never after it's closed", () => {
  expect(reminderFits("first-game", { ...fresh, games: 1 })).toBe(true);
  expect(reminderFits("first-game", { ...fresh, games: 2 })).toBe(false);
  expect(reminderFits("first-piece", { ...fresh, pieces: 1 })).toBe(true);
  expect(reminderFits("first-post", { ...fresh, posts: 1 })).toBe(false);
  expect(reminderFits("first-post", { ...fresh, closed: ["first-post"] })).toBe(false);
  expect(reminderFits("first-game", null)).toBe(false);
});

const notice = (kind: string, created_at: string, over = {}) => ({ id: kind + created_at, kind, title: "", body: null, link: "/g/x", metadata: {}, read_at: null, created_at, ...over });

test("words come before likes, and closed means everything until then", () => {
  const list = [
    notice("made_liked", "2026-12-24T12:00:00Z"),
    notice("game_comment", "2026-12-24T09:00:00Z"),
    notice("forum_reply", "2026-12-24T11:00:00Z", { read_at: "2026-12-24T11:30:00Z" }),
    notice("art_reviewed", "2026-12-24T13:00:00Z"),
  ];
  expect(toComeBackFor(list)?.kind).toBe("game_comment");
  expect(toComeBackFor(list, "2026-12-24T10:00:00Z")?.kind).toBe("made_liked");
  expect(toComeBackFor(list, "2026-12-24T12:30:00Z")).toBeNull();
});

test("the lessons are offered until they're done or skipped, or someone has games of their own", () => {
  const f = newFirstPiece();
  expect(lessonsWait(null, false)).toBe(true);
  expect(lessonsWait(null, true)).toBe(false);
  expect(lessonsWait({ ...f, step: 2 }, true)).toBe(true);
  expect(lessonsWait({ ...f, step: 4 }, false)).toBe(false);
  expect(lessonsWait({ ...f, skipped: true }, false)).toBe(false);
});

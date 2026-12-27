import { describe, expect, test } from "bun:test";
import { lookAt } from "../src/game/look";
import { BUILTIN_GAMES } from "../src/game/library";
import { legalMovesFrom, moveTargetsFrom } from "../src/game/moves";
import { gameStatus, initialStateFromDesign, isOver, replayMoves } from "../src/game/rules";
import type { Move } from "../src/game/types";
import { lastBackOut, mustWait, SEAT_FOR_OTHERS_MS } from "../src/lib/back-out";
import { gameOnPage, isFreshNotice, isYourTurnNow } from "../src/lib/match-notices";

const start = (id: string) => initialStateFromDesign(BUILTIN_GAMES.find((g) => g.id === id)!.build());

describe("looking at a piece", () => {
  test("either side's pieces show where they go, before the first move", () => {
    const s = start("classic-8");
    expect(lookAt(s, { r: 0, c: 1 }).length).toBe(2);
    expect(lookAt(s, { r: 7, c: 1 }).length).toBe(2);
    expect(lookAt(s, { r: 4, c: 4 })).toEqual([]);
  });
  test("every piece in every game can be looked at, and the game stays as it was", () => {
    for (const g of BUILTIN_GAMES) {
      const s = initialStateFromDesign(g.build());
      const before = JSON.stringify([s.board, s.history, s.turn, s.reserves]);
      s.board.forEach((row, r) => row.forEach((p, c) => { if (p) lookAt(s, { r, c }); }));
      expect(JSON.stringify([s.board, s.history, s.turn, s.reserves])).toBe(before);
    }
  });
  test("on their turn, a pinned piece only shows what's allowed", () => {
    const s = start("classic-8");
    for (const c of [0, 1, 2, 3, 4, 5, 6, 7]) expect(lookAt(s, { r: 1, c })).toEqual(moveTargetsFrom(s, { r: 1, c }));
  });
  test("after checkmate, pieces still show how they move", () => {
    let s = start("classic-8");
    const moves: Move[] = [];
    for (const [fr, fc, tr, tc] of [[1, 5, 2, 5], [6, 4, 4, 4], [1, 6, 3, 6], [7, 3, 3, 7]]) {
      moves.push(legalMovesFrom(s, { r: fr, c: fc }).find((m) => m.to.r === tr && m.to.c === tc)!);
      s = replayMoves(moves, start("classic-8"));
    }
    expect(isOver(gameStatus(s))).toBe(true);
    // A pawn takes nothing in front of it, so only a real move lights the square ahead.
    expect(moveTargetsFrom(s, { r: 1, c: 0 }).some((t) => t.square.r === 2 && t.square.c === 0)).toBe(false);
    expect(lookAt(s, { r: 1, c: 0 }).some((t) => t.square.r === 2 && t.square.c === 0)).toBe(true);
  });
});

const out = (guest: string, created_at: string, actor_id = guest) => ({ kind: "system", actor_id, payload: { what: "back_out", guest }, created_at });

describe("backing out", () => {
  const now = Date.parse("2026-12-25T18:00:00Z");
  test("whoever is out leaves a public seat to others for a while", () => {
    const events = [out("slow", "2026-12-25T17:58:00Z", "host")];
    expect(mustWait(events, "slow", "public", now)).toBe(true);
    expect(mustWait(events, "other", "public", now)).toBe(false);
    expect(mustWait(events, "slow", "public", now + SEAT_FOR_OTHERS_MS)).toBe(false);
  });
  test("a friend with the link may come straight back", () => {
    expect(mustWait([out("friend", "2026-12-25T17:59:59Z")], "friend", "link", now)).toBe(false);
  });
  test("the newest one counts, and other events don't", () => {
    const other = { kind: "draw_offer", actor_id: "x", payload: { ply: 1 }, created_at: "2026-12-25T19:00:00Z" };
    expect(lastBackOut([out("b", "2026-12-25T17:30:00Z"), other, out("a", "2026-12-25T17:00:00Z")])?.payload.guest).toBe("b");
    expect(lastBackOut([other])).toBeNull();
  });
});

describe("notices", () => {
  const id = "00000000-0000-4000-8000-000000000001";
  test("only a game's own page is that game", () => {
    expect(gameOnPage(`/multiplayer/${id}`)).toBe(id);
    expect(gameOnPage(`/multiplayer/${id}/`)).toBe(id);
    expect(gameOnPage("/multiplayer")).toBeNull();
    expect(gameOnPage(`/multiplayer/join/${id}`)).toBeNull();
  });
  test("old, read and other notices don't pop up", () => {
    const now = Date.parse("2026-12-25T18:00:00Z");
    const n = { kind: "match_joined", read_at: null, created_at: "2026-12-25T17:55:00Z" };
    expect(isFreshNotice(n, now)).toBe(true);
    expect(isFreshNotice({ ...n, read_at: "2026-12-25T17:56:00Z" }, now)).toBe(false);
    expect(isFreshNotice({ ...n, created_at: "2026-12-25T17:00:00Z" }, now)).toBe(false);
    expect(isFreshNotice({ ...n, kind: "forum_reply" }, now)).toBe(false);
  });
  test("your move, whichever side you have", () => {
    const g = { id, design_name: "x", host_id: "h", guest_id: "g", host_color: "b", status: "active", turn: "w" };
    expect(isYourTurnNow(g, "g")).toBe(true);
    expect(isYourTurnNow(g, "h")).toBe(false);
    expect(isYourTurnNow({ ...g, status: "ready_check" }, "g")).toBe(false);
    expect(isYourTurnNow(g, "someone")).toBe(false);
  });
});

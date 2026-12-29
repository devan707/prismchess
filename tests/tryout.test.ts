import { expect, test } from "bun:test";
import { IDEAS, ideaFor, someIdeas } from "@/game/ideas";
import { allLegalMoves, legalMovesFrom, moveTargetsFrom, powerMovesFrom, tooLate } from "@/game/moves";
import { applyMove } from "@/game/rules";
import { buildRegistry, PIECE_LIBRARY } from "@/game/pieces";
import { isAction, isSteady, knownPower } from "@/game/powers";
import { build, isAbility, isWay, line, plainLine, problemWith, KIND, MAX_WAYS, ABILITY_KINDS, STRUCTURE_KINDS, partOf, setPart, type Line } from "@/game/sentences";
import { at, sceneFor, standStill, tryState } from "@/game/tryout";
import { cleanPieceArt } from "@/lib/art-url";
import type { PieceDef } from "@/game/types";

export const made = (lines: Line[], structure = false, name = "Thing"): PieceDef =>
  ({ id: "u:thing", name, glyph: "♟", emoji: true, facesForward: true, builtinCustom: false, ...build(lines, structure) }) as PieceDef;

test("there are about 40 ideas, and none is a piece the game has", () => {
  expect(IDEAS.length).toBeGreaterThanOrEqual(40);
  expect(new Set(IDEAS.map((i) => i.text)).size).toBe(IDEAS.length);
  expect(new Set(IDEAS.map((i) => i.name)).size).toBe(IDEAS.length);
  const names = Object.values(PIECE_LIBRARY).map((p) => p.name.toLowerCase());
  for (const i of IDEAS) expect(names).not.toContain(i.name.toLowerCase());
  for (const i of IDEAS) expect(i.text.length).toBeLessThan(66);
});

test.each(IDEAS.map((i) => [i.text, i] as const))("the Wizard can really make: %s", (_, i) => {
  expect(problemWith(i.lines, !!i.structure)).toBeNull();
  const def = made(i.lines, !!i.structure, i.name);
  expect(i.lines.filter(isAbility).length).toBeLessThanOrEqual(3);
  expect(i.lines.filter(isWay).length).toBeLessThanOrEqual(MAX_WAYS);
  for (const p of def.abilities ?? []) expect(knownPower(p)).toBeTruthy();
  expect(ideaFor(i.text)).toBe(i);
  // It does something on the board where it's tried.
  const s = tryState(def);
  const from = s.board.flatMap((row, r) => row.flatMap((p, c) => (p?.id === def.id ? [{ r, c }] : [])))[0];
  if (!i.structure) expect(legalMovesFrom(s, from).length).toBeGreaterThan(0);
});

test("three at a time, about different things, and never the last three", () => {
  let last: string[] = [];
  const seen = new Set<string>();
  for (let k = 0; k < 200; k++) {
    const now = someIdeas(3, last);
    expect(now.length).toBe(3);
    expect(now.some((i) => last.includes(i.text))).toBe(false);
    last = now.map((i) => i.text);
    last.forEach((t) => seen.add(t));
  }
  expect(seen.size).toBe(IDEAS.length);
});

const every = (kinds: Line["k"][]) => kinds.flatMap((k) => {
  const first = line(k as "attack");
  // Every choice of every word, one at a time.
  return Object.keys(KIND[k as "attack"].start).flatMap((part) => (partOf(first, part)?.options ?? []).map((o) => setPart(first, part, o.value))).concat(first);
});

test("the small board shows something for every ability, whatever its words", () => {
  const empty: string[] = [];
  for (const l of every(ABILITY_KINDS)) {
    const lines = [line("own"), l], s = sceneFor(made(lines), lines, 1);
    if (!s.marks.length && !s.lit.length) empty.push(plainLine(l));
  }
  expect(empty).toEqual([]);
  for (const l of every(STRUCTURE_KINDS)) {
    const lines = [l, line("stand"), line("fall")], s = sceneFor(made(lines, true), lines, 0);
    if (!s.marks.length && !s.lit.length) empty.push(plainLine(l));
  }
  expect(empty).toEqual([]);
});

test("every ability can be used on the board where it's tried, and the other side stands still", () => {
  const cannot: string[] = [];
  for (const i of [...IDEAS.map((x) => ({ l: x.lines, s: !!x.structure })), ...every(ABILITY_KINDS).map((l) => ({ l: [line("own"), l], s: false }))]) {
    const def = made(i.l, i.s);
    let s = tryState(def);
    const black = JSON.stringify(s.board.flat().filter((p) => p?.color === "b").length);
    const all = allLegalMoves(s);
    if (!all.length) cannot.push(i.l.map((l) => plainLine(l)).join(" "));
    const from = s.board.flatMap((row, r) => row.flatMap((p, c) => (p?.id === def.id ? [{ r, c }] : [])))[0];
    (def.abilities ?? []).forEach((p, n) => {
      if (isAction(p) && !isSteady(p) && !p.when && !powerMovesFrom(s, from, n).length) cannot.push(i.l.map((l) => plainLine(l)).join(" "));
    });
    for (const m of all.slice(0, 40)) {
      s = standStill(applyMove(tryState(def), m));
      expect(s.turn).toBe("w");
    }
    expect(+black).toBeGreaterThan(0);
  }
  expect(cannot).toEqual([]);
});

test("a piece brings along the player's own pieces that it names, in every game it's in", () => {
  const slug = made([line("own", { far: "3" })], false, "Slug");
  const pal = { ...slug, id: "u:pal", name: "Pal", imageUrl: "https://elsewhere.example/x.png" };
  const lines = [line("own", { dir: "fwd" }), line("change", { when: "end", into: "u:pal,Q" }), line("place", { what: "u:pal" })];
  const def = { ...made(lines), needs: [pal] };
  const reg = buildRegistry([def]);
  expect(reg["u:pal"].name).toBe("Pal");
  expect(plainLine(lines[1])).toBe("When it reaches the far end, it turns into a Pal or a Queen.");
  expect(cleanPieceArt(def).needs![0].imageUrl).toBeUndefined();
  const s = tryState(def);
  const from = { r: 1, c: 3 };
  expect(powerMovesFrom(s, from).some((m) => m.resurrectPieceId === "u:pal")).toBe(true);
  // The game's own copy goes first.
  expect(buildRegistry([def, { ...pal, name: "Newer" }])["u:pal"].name).toBe("Newer");
});

test("with nothing open, the board shows where a piece goes as well as what it can do", () => {
  const lines = [line("own"), line("attack", { act: "moving", hits: "one", dir: "all", far: "3" })];
  const def = made(lines);
  const key = (m: { square: { r: number; c: number } }) => at(m.square);
  const whole = sceneFor(def, lines, null).marks.map(key), move = sceneFor(def, lines, 0).marks.map(key), fire = sceneFor(def, lines, 1).marks.map(key);
  expect(whole).toEqual(expect.arrayContaining([...move, ...fire]));
  expect(fire.length).toBeGreaterThan(0);
  expect(new Set(whole).size).toBe(whole.length);
});

test("castling that needs both to have stayed is gone once the piece has moved", () => {
  const def = made([line("own"), line("team", { then: "castle", who: "R", often: "first" })]);
  const s = tryState(def);
  const me = s.board.flatMap((row, r) => row.flatMap((p, c) => (p?.id === def.id ? [{ r, c }] : [])))[0];
  expect(tooLate(s, me, 0)).toBe(false);
  const m = legalMovesFrom(s, me).find((x) => !x.kind)!;
  const next = applyMove(s, m);
  expect(tooLate(next, m.to, 0)).toBe(true);
  expect(powerMovesFrom({ ...next, turn: "w" }, m.to, 0)).toEqual([]);
});

test("with nothing open the board shows how a piece moves, and a jump has something to jump over", () => {
  const pawn = [line("own", { does: "move", dir: "fwd" }), line("change", { when: "end", into: "Q" })];
  expect(sceneFor(made(pawn), pawn, null).marks.length).toBeGreaterThan(0);
  const hop = [line("own", { far: "x2", jump: "need" })];
  expect(sceneFor(made(hop), hop, 0).marks.length).toBeGreaterThan(0);
});

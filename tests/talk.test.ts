import { expect, test } from "bun:test";
import { GAME_IDEAS } from "../src/game/game-ideas";
import { gameAnswered, gameAsksFrom, openGameAsks } from "../src/game/game-talk";
import { checkGame } from "../src/game/game-wish";
import { IDEAS } from "../src/game/ideas";
import { isAbility, line, plainLine } from "../src/game/sentences";
import { answered, openAsks } from "../src/game/talk";
import { checkSpell, withAsks } from "../src/game/wish";

test("every idea gets a few questions, and every answer to them works, one after another", () => {
  let most = 0;
  for (const i of IDEAS) {
    const { asks = [] } = withAsks({ name: i.name, structure: !!i.structure, lines: i.lines }, i.text);
    most = Math.max(most, asks.length);
    // Any way through them.
    const go = (lines: typeof i.lines, left: typeof asks) => {
      if (!left.length) return;
      for (const a of left[0].answers) {
        const next = answered(lines, a);
        expect(next).not.toBeNull();
        go(next!, left.slice(1));
      }
      // His own pick is how he made it.
      expect(answered(lines, left[0].answers[left[0].pick])!.map((l) => plainLine(l))).toEqual(lines === i.lines ? lines.map((l) => plainLine(l)) : expect.anything());
    };
    go(i.lines, asks);
  }
  expect(most).toBeLessThanOrEqual(3);
});

test("nothing they said is asked again", () => {
  const spell = checkSpell({ lines: [{ k: "own", v: { far: "L" } }, { k: "magic", v: { does: "freeze", far: "next", often: "3" } }] })!;
  expect(withAsks(spell, "moves like a knight and freezes a piece beside it every 3 turns").asks).toBeUndefined();
  expect(withAsks(spell, "a snowman that freezes").asks!.map((a) => a.q)).toEqual(["How does it move?", "When it freezes, how far?", "When it freezes, how long does it rest?"]);
  const tank = checkSpell({ lines: [{ k: "own", v: { far: "3", dir: "fwd" } }] })!;
  for (const wish of ["a big siege tank that takes up two squares in a line, drives up to 3 squares the way it faces, I can turn it a quarter turn instead of moving, armored in front but the armor breaks after one hit", "a snail that goes 1 square ahead", "a dragon that flies any distance"])
    expect(withAsks(tank, wish).asks?.map((a) => a.q) ?? []).not.toContain("How does it move?");
});

test("his own questions are kept when they hold up, and dropped when they don't", () => {
  const spell = checkSpell({
    lines: [{ k: "own", v: { far: "3" } }],
    asks: [
      { q: "What can the bird do?", about: "ability", pick: 1, answers: [{ say: "Snatch a piece", lines: [{ k: "attack", v: { hit: "pick", often: "5" } }] }, { say: "Freeze one", lines: [{ k: "magic", v: { does: "freeze" } }] }, { say: "Sing", lines: [{ k: "sing" }] }] },
      { q: "How does it fly?", about: "moves", answers: [{ say: "Over pieces", lines: [{ k: "own", v: { far: "x3", jump: "yes" } }] }, { say: "Like a Queen", lines: [{ k: "own", v: { far: "any" } }] }] },
      { q: "Bad", about: "colors", answers: [] }, { line: 9, part: "often", values: ["3", "5"] }, "no",
    ],
  })!;
  expect(spell.asks!.map((a) => a.answers.map((x) => x.say))).toEqual([["Snatch a piece", "Freeze one"], ["Over pieces", "Like a Queen"]]);
  const one = answered(spell.lines, spell.asks![0].answers[1])!, two = answered(one, spell.asks![1].answers[1])!;
  expect(two.filter(isAbility)).toHaveLength(1);
  expect(plainLine(two[0])).toBe("It moves or takes any distance, any way.");
});

test("the same for a whole game", () => {
  for (const i of GAME_IDEAS) {
    const g = checkGame(i.answer);
    if (typeof g === "string") throw new Error(g);
    const asks = openGameAsks(g.design, i.text, g.design.customPieces.map((d) => d.id));
    expect(asks.length).toBeLessThanOrEqual(3);
    for (const a of asks) for (const x of a.answers) expect(typeof gameAnswered(g.design, g.name, g.about, x)).toBe("object");
  }
});

test("his questions about a game change the board they're about", () => {
  const g = checkGame({
    name: "Ninja Chess", size: [8, 8], rows: [["R", "n1", "B", "Q", "K", "B", "n1", "R"], Array(8).fill("P")],
    pieces: [{ id: "n1", name: "Ninja", lines: [{ k: "own", v: { far: "2", jump: "yes" } }] }],
  });
  if (typeof g === "string") throw new Error(g);
  const [who, room, ...none] = gameAsksFrom([
    { q: "Who do the ninjas replace?", pick: 0, answers: [{ say: "Knights" }, { say: "Bishops too", swap: { B: "n1" }, about: "Ninjas everywhere." }, { say: "Unicorns", swap: { Unicorn: "n1" } }] },
    { q: "How big?", answers: [{ say: "Normal" }, { say: "Bigger", tall: 10 }, { say: "Walls too", beside: { X: 2 } }] },
    { q: "Only one?", answers: [{ say: "Yes" }] }, null,
  ], g.design, g.ids);
  expect(none).toEqual([]);
  expect(who.answers.map((a) => a.say)).toEqual(["Knights", "Bishops too"]);
  const one = gameAnswered(g.design, g.name, g.about, who.answers[1]) as { design: typeof g.design; about?: string };
  const ninja = g.design.customPieces[0].id;
  expect(one.about).toBe("Ninjas everywhere.");
  expect(one.design.placements.filter((p) => p.pieceId === ninja)).toHaveLength(8);
  const two = gameAnswered(one.design, g.name, one.about, room.answers[1]) as typeof one;
  expect([two.design.rows, two.design.placements.length]).toEqual([10, 32]);
  const three = gameAnswered(two.design, g.name, two.about, room.answers[2]) as typeof one;
  expect(three.design.reserves).toEqual({ w: { X: 2 }, b: { X: 2 } });
});

test("the way it moves already is one of the answers, in words", () => {
  const q = (far: string, dir = "all") => openAsks([line("own", { far, dir })], { moves: false, often: true, far: true })[0].answers[0].say;
  expect(q("2")).toBe("Up to 2, any way");
  expect(q("L3")).toBe("3 and 1 to the side");
  expect(openAsks([line("own", { far: "2" }), line("own", { far: "L" })], { moves: false, often: true, far: true })[0].answers[0].say).toBe("Keep it as it is");
});

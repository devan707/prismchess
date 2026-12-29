import { expect, test } from "bun:test";
import { buildDefaultDesign } from "../src/game/design";
import { checkGame, gameAsAnswer, gameProblem, gameVocabulary, looksPicked, STOCK, type GameSpell } from "../src/game/game-wish";
import { gameAsksFrom } from "@/game/game-talk";
import { GAME_IDEAS } from "../src/game/game-ideas";
import { dropOwn, findTemplate, isOwn, keepOwn, TEMPLATES } from "../src/game/templates";
import { openDrafts, saveDraft } from "../src/lib/make-draft";
import { isStandardChess } from "../src/game/standard";
import { initialStateFromDesign } from "../src/game/rules";
import { legalMovesFrom } from "../src/game/moves";

const P8 = Array(8).fill("P"), BACK = ["R", "N", "B", "Q", "K", "B", "N", "R"];
const game = (over: object) => ({ name: "Test", about: "A test.", size: [8, 8], rows: [BACK, P8], black: null, beside: null, gone: null, pieces: [], missing: null, ...over });
const CHESS_ROWS = [["R", "N", "B", "Q", "K", "B", "N", "R"], Array(8).fill("P")];
const fine = (x: GameSpell | string): GameSpell => { if (typeof x === "string") throw new Error(x); return x; };

test("normal chess comes out as normal chess", () => {
  expect(isStandardChess(fine(checkGame(game({}))).design)).toBe(true);
});

test("Black mirrors White, and can have an army of its own", () => {
  const d = fine(checkGame(game({ black: [["Q", "Q", "Q", "Q", "K", "Q", "Q", "Q"], P8] }))).design;
  expect(d.placements.filter((p) => p.color === "b" && p.pieceId === "Q")).toHaveLength(7);
  expect(d.placements.find((p) => p.color === "b" && p.pieceId === "K")).toMatchObject({ r: 7, c: 4 });
});

test("a new piece is made from sentences, with an id of its own", () => {
  const pieces = [{ id: "n1", name: "Spider", structure: false, lines: [{ k: "own", v: { far: "1", dir: "all" } }, { k: "magic", v: { does: "freeze", far: "near", often: "5" } }] }];
  const { design } = fine(checkGame(game({ rows: [["n1", "N", "B", "Q", "K", "B", "N", "n1"], P8], pieces })));
  const [d] = design.customPieces;
  expect(d.id).toMatch(/^u:/);
  expect(d.name).toBe("Spider");
  expect(d.abilities?.[0].does).toBe("freeze");
  expect(design.placements.filter((p) => p.pieceId === d.id)).toHaveLength(4);
  // Read again somewhere else, it's the same game.
  expect(checkGame(game({ rows: [["n1", "N", "B", "Q", "K", "B", "N", "n1"], P8], pieces }))).toEqual(fine(checkGame(game({ rows: [["n1", "N", "B", "Q", "K", "B", "N", "n1"], P8], pieces }))));
});

test("a change keeps the pieces that were there, with their pictures", () => {
  const first = fine(checkGame(game({ rows: [["n1", "N", "B", "Q", "K", "B", "N", "n1"], P8], pieces: [{ id: "n1", name: "Spider", structure: false, lines: [{ k: "own", v: {} }] }] }))).design;
  first.customPieces[0].imageUrl = "https://x.test/a.png";
  const id = first.customPieces[0].id, now = gameAsAnswer(first, "Test");
  now.rows[0][1] = id;
  const again = fine(checkGame({ ...now, pieces: [{ id, name: "Big Spider" }] }, first)).design;
  expect(again.customPieces).toHaveLength(1);
  expect(again.customPieces[0]).toMatchObject({ id, name: "Big Spider", imageUrl: "https://x.test/a.png" });
  const other = fine(checkGame({ ...now, pieces: [{ id, name: "Spider", structure: false, lines: [{ k: "own", v: { far: "2" } }] }] }, first)).design;
  expect(other.customPieces[0].imageUrl).toBe("https://x.test/a.png");
  expect(other.customPieces[0].options).not.toEqual(first.customPieces[0].options);
});

test("what can't be played is turned down, with the reason", () => {
  const no = (over: object) => { const x = checkGame(game(over)); expect(typeof x).toBe("string"); return x as string; };
  expect(no({ rows: [[...BACK, "R"], P8] })).toContain("8 wide");
  expect(no({ rows: [BACK, P8, P8, P8, P8] })).toContain("same squares");
  expect(no({ rows: [["Q9", ...BACK.slice(1)], P8] })).toContain("Q9");
  expect(no({ size: [40, 8] })).toContain("16");
  // Nothing between the queens and the other king.
  expect(no({ rows: [["", "", "", "Q", "K", "", "", ""]], black: [["", "", "", "K", "", "", "", ""]] })).toContain("attack");
  for (const x of [null, 5, "x", {}, { size: "big" }, { size: [8, 8] }, { size: [8, 8], rows: "R" }, { size: [8, 8], rows: [[null]] }]) expect(typeof checkGame(x)).toBe("string");
});

test("a board can be wider than it is deep, as in Capablanca chess", () => {
  const { design } = fine(checkGame(game({ size: [8, 10], rows: [["R", "N", "A", "B", "Q", "K", "B", "Z", "N", "R"], Array(10).fill("P")] })));
  const s = initialStateFromDesign(design);
  expect([s.rows, s.cols]).toEqual([8, 10]);
  expect(legalMovesFrom(s, { r: 1, c: 9 }).map((m) => m.to)).toEqual([{ r: 2, c: 9 }, { r: 3, c: 9 }]);
});

test("a side can play without a king, and the Wizard reads that back as it was", () => {
  const d = { ...buildDefaultDesign(), rules: { royals: ["K"] } };
  d.placements = d.placements.filter((p) => !(p.color === "w" && p.pieceId === "K"));
  const again = fine(checkGame(gameAsAnswer(d, "Horde"), d)).design;
  expect(again.rules).toEqual({ royals: ["K"] });
  expect(again.placements.filter((p) => p.pieceId === "K").map((p) => p.color)).toEqual(["b"]);
  expect(gameProblem(again)).toBeNull();
});

test("squares can be cut out, and pieces can wait beside the board", () => {
  const { design } = fine(checkGame(game({ gone: [[4, 4], [4, 5], [5, 4], [5, 5], [1, 1], [99, 1]], beside: { X: 3, K: 1, zz: 2 } })));
  expect(design.squares).toHaveLength(4);
  expect(design.reserves).toEqual({ w: { X: 3 }, b: { X: 3 } });
});

test("every game we have can be said in his format and read back the same", () => {
  const plain = (d: ReturnType<typeof buildDefaultDesign>) => d.placements.map((p) => `${p.r},${p.c},${p.color},${p.pieceId}`).sort();
  for (const t of TEMPLATES) {
    const d = t.build(), again = checkGame(gameAsAnswer(d, t.name), d);
    if (typeof again === "string") { expect(gameProblem(d)).toBe(again); continue; }
    expect(plain(again.design)).toEqual(plain(d));
  }
});

test("every idea on the page makes a game that can be played", () => {
  expect(GAME_IDEAS.length).toBeGreaterThanOrEqual(6);
  for (const i of GAME_IDEAS) {
    const g = fine(checkGame(i.answer));
    expect(g.missing).toBeUndefined();
    expect(g.name.length).toBeLessThan(30);
  }
});

test("he's told about every piece he can use", () => {
  const all = gameVocabulary();
  for (const id of STOCK) expect(all).toContain(`\n${id} `);
  expect(all.length).toBeLessThan(20_000);
});

test("the pictures he picks are read by the piece's name, and anything else is left out", () => {
  expect(looksPicked({ pieces: [{ id: "n1", name: "Ninja", look: "Hooded stranger" }, { id: "n2", name: "Rat" }, null, { name: 3, look: "Bat" }] })).toEqual({ Ninja: "Hooded stranger" });
  expect(looksPicked(null)).toEqual({});
  expect(looksPicked("no")).toEqual({});
});

test("a game he made starts from itself, for as long as it's on this device", () => {
  const kept = new Map<string, string>();
  const store = { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v), removeItem: (k: string) => void kept.delete(k) };
  // Object.keys lists what's in it, the way a browser does.
  (globalThis as any).localStorage = new Proxy(store, { ownKeys: () => [...kept.keys()], getOwnPropertyDescriptor: (_t, k) => (kept.has(k as string) ? { enumerable: true, configurable: true, value: kept.get(k as string) } : undefined) });
  try {
    const { design } = fine(checkGame(GAME_IDEAS[1].answer));
    const id = keepOwn({ name: "Spider Nest", about: "Spiders.", design }, 1)!;
    expect(isOwn(id)).toBe(true);
    const t = findTemplate(id)!;
    expect([t.name, t.rows, t.cols]).toEqual(["Spider Nest", 7, 6]);
    expect(t.build()).toEqual(design);
    expect(t.build()).not.toBe(t.build());
    saveDraft(id, { name: "Spider Nest", design });
    expect(openDrafts()).toEqual({ [id]: "Spider Nest" });
    // The oldest go when there are many, but never one that's being worked on.
    for (let n = 2; n < 60; n++) keepOwn({ name: `Game ${n}`, design }, n);
    expect([...kept.keys()].filter((k) => k.startsWith("make-base:"))).toHaveLength(41);
    expect(findTemplate(id)?.name).toBe("Spider Nest");
    dropOwn(id);
    expect(findTemplate(id)).toBeNull();
  } finally {
    delete (globalThis as any).localStorage;
  }
});

test("new pieces can name each other, and one that's only put down is in the game too", () => {
  const spell = fine(checkGame({
    name: "Hive", size: [8, 8], rows: [["R", "N", "B", "n1", "K", "B", "N", "R"], ["P", "P", "P", "P", "P", "P", "P", "P"]],
    pieces: [
      { id: "n1", name: "Bee Queen", lines: [{ k: "own", v: { far: "any" } }, { k: "place", v: { what: "n2", often: "3" } }] },
      { id: "n2", name: "Bee", fx: { capture: "chomp", shot: "nope" }, lines: [{ k: "path", v: {}, steps: [{ dir: "diag", far: 3 }, { dir: "turn", far: 1 }] }] },
    ],
  }));
  const [queen, bee] = spell.design.customPieces;
  expect(bee.name).toBe("Bee");
  expect(bee.fx).toEqual({ capture: "chomp" });
  expect(JSON.stringify(queen)).toContain(`"${bee.id}"`);
  // And he can say all of it back, for a change.
  const again = fine(checkGame(gameAsAnswer(spell.design, "Hive"), spell.design));
  expect(again.design).toEqual(spell.design);
});

test("what one side alone has beside the board stays its own", () => {
  const { design } = fine(checkGame({ name: "Walls", size: [8, 8], rows: CHESS_ROWS, beside: { X: 1 }, besideBlack: { X: 3, P: 2 } }));
  expect(design.reserves).toEqual({ w: { X: 1 }, b: { X: 3, P: 2 } });
  expect(fine(checkGame(gameAsAnswer(design, "Walls"), design)).design.reserves).toEqual(design.reserves);
  const none = fine(checkGame({ name: "Walls", size: [8, 8], rows: CHESS_ROWS, besideBlack: { X: 1 } })).design;
  expect(fine(checkGame(gameAsAnswer(none, "Walls"), none)).design.reserves).toEqual({ w: {}, b: { X: 1 } });
});

test("a big board full of strong pieces is looked at in a moment", () => {
  const row = Array.from({ length: 16 }, (_, i) => (i === 8 ? "K" : ["D", "W", "Q", "A"][i % 4]));
  const spell = { name: "Big", size: [16, 16], rows: [row, Array(16).fill("P")] };
  const from = Date.now();
  checkGame(spell);
  expect(Date.now() - from).toBeLessThan(3000);
});

test("rows are read however he writes them down", () => {
  const plain = fine(checkGame(game({}))).design;
  for (const rows of [[...BACK, ...P8], [BACK.join(","), P8.join(",")], `${BACK.join(",")}\n${P8.join(",")}`])
    expect(fine(checkGame(game({ rows }))).design).toEqual(plain);
  const own = fine(checkGame(game({ black: ["Q", "", "", "", "K", "", "", "Q", ...P8] }))).design;
  expect(own.placements.filter((p) => p.color === "b" && p.pieceId === "Q").map((p) => p.c)).toEqual([0, 7]);
  expect(fine(checkGame(game({ size: [6, 5], rows: ["P,P,P,P,P", "D,K,,,"] }))).design.placements).toHaveLength(14);
});

test("the game's own pieces can wear another picture", () => {
  expect(looksPicked({ pieces: [{ id: "K", name: "Lion", look: "Lion" }, { id: "n1", name: "Ape", look: "Gorilla" }, { id: "Q", name: "Queen" }] })).toEqual({ K: "Lion", Ape: "Gorilla" });
});

test("each side has one king, whatever he forgets", () => {
  const z = { id: "n1", name: "Zombie", lines: [{ k: "own", v: {} }] };
  const horde = fine(checkGame(game({ black: [Array(8).fill("n1"), Array(8).fill("n1")], pieces: [z] }))).design;
  expect(horde.placements.filter((p) => p.color === "b" && p.pieceId === "K")).toEqual([{ r: 7, c: 4, pieceId: "K", color: "b" }]);
  const two = fine(checkGame(game({ rows: [["R", "N", "B", "K", "G", "B", "N", "R"], P8] }))).design;
  expect(two.placements.filter((p) => p.color === "w" && ["K", "H", "G"].includes(p.pieceId)).map((p) => p.pieceId)).toEqual(["K", "H"]);
  const all = fine(checkGame(game({ rows: [Array(8).fill("n1"), Array(8).fill("n1")], pieces: [{ ...z, king: true }] }))).design;
  expect(all.customPieces.map((d) => [d.name, !!d.royal])).toEqual([["Zombie", false], ["King", true]]);
  expect(all.placements.filter((p) => p.pieceId === all.customPieces[1].id).map((p) => [p.r, p.c])).toEqual([[0, 4], [7, 4]]);
  const bees = fine(checkGame(game({ rows: [["R", "N", "B", "n1", "K", "B", "N", "R"], P8], pieces: [{ ...z, king: true }] }))).design;
  expect(bees.customPieces[0].royal).toBeFalsy();
  const own = fine(checkGame(game({ rows: [["R", "N", "B", "Q", "n1", "B", "N", "R"], P8], pieces: [{ ...z, king: true }] }))).design;
  expect(own.customPieces[0].royal).toBe(true);
  expect(own.placements.some((p) => p.pieceId === "K")).toBe(false);
  expect(fine(checkGame(game({ parts: [["bees", "pieces"], ["first there wins", "nothing"]] }))).missing).toBe("first there wins");
});

test("a row that's too short stands in the middle of a new board, and a second king is missing", () => {
  const big = fine(checkGame(game({ size: [10, 10] }))).design.placements.filter((p) => p.r === 0);
  expect(big.map((p) => [p.c, p.pieceId])).toEqual(BACK.map((id, i) => [i + 1, id]));
  expect(checkGame(game({ size: [10, 10] }), big && fine(checkGame(game({}))).design)).toContain("10 wide");
  expect(fine(checkGame(game({ parts: [["two kings each", "pieces"]] }))).missing).toBe("two kings each");
});

test("what a game can't do isn't told as one of its rules", () => {
  const race = fine(checkGame(game({ about: "The first king to reach the furthest row wins. Bees come out of the hive.", parts: [["the first king to reach the other side wins", "nothing"]] })));
  expect(race.about).toBe("Bees come out of the hive.");
  expect(fine(checkGame(game({ about: "Bees come out of the hive." }))).about).toBe("Bees come out of the hive.");
  const two = fine(checkGame(game({ about: "Each side is led by a Regent and a Lich King. The board is small.", parts: [["two kings each", "nothing"]] })));
  expect(two.about).toBe("The board is small.");
  const ask = [{ q: "Which kings would you like?", answers: [{ say: "Regent" }, { say: "King", swap: { R: "Q" } }] }];
  expect(gameAsksFrom(ask, two.design, two.ids, two.missing)).toEqual([]);
  expect(gameAsksFrom(ask, two.design, two.ids)).toHaveLength(1);
  // One lone king in the first row, and the horde behind it.
  const one = fine(checkGame(game({ black: [["K"], P8] }))).design;
  expect(one.placements.filter((p) => p.color === "b" && p.r === 7).map((p) => [p.c, p.pieceId])).toEqual([[3, "K"]]);
});

test("the whole board in his rows, small letters for Black, and two kings that aren't there", () => {
  const empty: string[] = [], small = BACK.map((x) => x.toLowerCase());
  const whole = fine(checkGame(game({ rows: [BACK, P8, empty, empty, empty, empty, P8, BACK], rules: { win: "take", kings: "many" }, parts: [["two kings on each side", "rows"]] })));
  expect(whole.design.placements).toHaveLength(32);
  expect(whole.design.placements.find((p) => p.color === "b" && p.pieceId === "K")).toMatchObject({ r: 7, c: 4 });
  expect(whole.missing).toBe("two kings on each side");
  const two = fine(checkGame(game({ rows: [["R", "N", "B", "K", "K", "B", "N", "R"], P8], rules: { win: "take", kings: "many" }, parts: [["two kings on each side", "rows"]] })));
  expect(two.missing).toBeUndefined();
  const black = fine(checkGame(game({ black: [small, Array(8).fill("p")], pieces: [{ id: "r", name: "Black Rook", look: "Rook" }] }))).design;
  expect(isStandardChess(black)).toBe(true);
});

test("both armies at White's end, side by side or one behind the other", () => {
  const e = ["", "", "", ""], goal = { goal: { who: "king", where: "far" } };
  const race = fine(checkGame(game({ side: "same", rows: [[...e, "N", "B", "R", "Q"], [...e, "N", "B", "R", "K"]], black: [["Q", "R", "B", "N", ...e], ["K", "R", "B", "N", ...e]], rules: goal }))).design;
  expect(race.placements).toHaveLength(16);
  expect(race.placements.every((p) => p.r < 2)).toBe(true);
  expect(race.squares?.filter((s) => s.is === "goal").map((s) => s.r)).toEqual(Array(8).fill(7));
  const behind = fine(checkGame(game({ side: "same", rows: [BACK, P8], black: [BACK, P8], rules: goal }))).design;
  expect(behind.placements.filter((p) => p.color === "b").every((p) => p.r === 2 || p.r === 3)).toBe(true);
});

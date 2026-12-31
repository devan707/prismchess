import { describe, expect, test } from "bun:test";
import { buildDefaultDesign } from "../src/game/design";
import { doubts, gameInWords, lookedOver, pieceInWords, theirsOnly, theySaid, wrongFrom } from "../src/game/wish-check";
import { MOST_TURNS, remember, sayFrom, talkSoFar, type Turn } from "../src/game/wizard-talk";
import { checkSpell } from "../src/game/wish";
import { checkGame, gameAsAnswer, looksPicked, type GameSpell } from "../src/game/game-wish";
import type { Design } from "../src/game/types";
import { makeGame, makePiece } from "../src/lib/wizard-make";

const KING = { k: "own", v: { does: "both", far: "1", dir: "all" } }, QUEEN = { k: "own", v: { does: "both", far: "any", dir: "all" } };
const PORT = { k: "magic", v: { when: "turn", does: "port", far: "anywhere", often: "3" } };
const BALL = "once in 3 turns it can move like a queen";
const spell = (...lines: unknown[]) => checkSpell({ lines })!;
/** Him and his second look, with what they're to say, and what they were asked. */
const him = (answers: unknown[], looks: unknown[] = [], { fair = null, theirs = null }: { fair?: unknown; theirs?: unknown } = {}) => {
  const asked: string[] = [], looked: string[] = [];
  return { asked, looked,
    ask: async (p: string) => { asked.push(p); const a = answers.shift(); if (a instanceof Error) throw a; return a; },
    // Whoever goes over what was found agrees with it here.
    look: async (rules: string, p: string) => { if (rules.includes("complaints")) return fair; if (rules.includes("a list of parts")) { if (theirs instanceof Error) throw theirs; return theirs; } looked.push(p); const a = looks.shift() ?? { wrong: [] }; if (a instanceof Error) throw a; return a; } };
};

describe("he looks at what he made", () => {
  test("teleporting isn't moving like a queen, and code sees that by itself", () => {
    expect(doubts(BALL, spell(KING, PORT))).toEqual([{ wish: BALL, now: "none of its ways to move goes like a queen" }]);
    expect(doubts("moves like a queen", spell(QUEEN))).toEqual([]);
    expect(doubts("moves like a rook", spell(QUEEN))).toEqual([]);
    expect(doubts("moves like a queen", spell({ k: "own", v: { far: "any", dir: "orth" } }, { k: "own", v: { far: "any", dir: "diag" } }))).toEqual([]);
    expect(doubts("jumps around, and moves like a knight", spell(KING))).toHaveLength(1);
  });
  test("what takes some of it back isn't held against him", () => {
    for (const w of ["moves like a queen but only 1 square", "moves like a queen, up to 3 squares", "moves like a bishop without going back"]) expect(doubts(w, spell({ k: "own", v: { far: "3", dir: "all" } })).filter((x) => /like a/.test(x.now))).toEqual([]);
  });
  test("every number they said is in there somewhere", () => {
    expect(doubts("it freezes every five turns", spell(KING, { k: "magic", v: { does: "freeze", often: "5" } }))).toEqual([]);
    expect(doubts("It walks. It freezes one every 4 turns.", spell(KING, { k: "magic", v: { does: "freeze", often: "5" } }))).toEqual([{ wish: "It freezes one every 4 turns", now: "nothing in it says 4 turns" }]);
    expect(doubts("shoots up to 3 squares", spell(KING, { k: "attack", v: { hit: "one", far: "1-3" } }))).toEqual([]);
    expect(doubts("4 squares and not 2 squares", spell({ k: "own", v: { far: "x4", dir: "all" } }))).toEqual([]);
    expect(doubts("jumps 2 squares and 1 to the side", spell({ k: "own", v: { far: "L" } }))).toEqual([]);
  });
  test("the question he asked before isn't held against him", () => {
    expect(wrongFrom({ wrong: [{ wish: "When it attacks, how long does it rest?", now: "every 5 turns" }, { wish: "a sword", now: "" }] })).toEqual([{ wish: "a sword", now: "" }]);
    expect(doubts("How long does it rest? It freezes one every 4 turns", spell(KING, { k: "magic", v: { does: "freeze", often: "5" } }))).toMatchObject([{ wish: "It freezes one every 4 turns" }]);
  });
  test("he puts it right once, and a right one is left alone", async () => {
    const a = him([{ name: "Bouncy Ball", lines: [KING, PORT] }, { name: "Bouncy Ball", lines: [KING], parts: [[BALL, "nothing"]] }]);
    const got = await makePiece({ text: BALL }, a.ask, a.look);
    expect(got!.made.spell).toMatchObject({ name: "Bouncy Ball", missing: BALL });
    expect(got!.made.spell!.lines).toHaveLength(1);
    expect(a.asked[1]).toContain("it can teleport");
    const c = him([{ lines: [KING, PORT], say: "It teleports now." }, { lines: [KING], parts: [[BALL, "nothing"]], say: "Only abilities rest." }]);
    expect((await makePiece({ text: BALL }, c.ask, c.look))!.made.say).toBe("Only abilities rest.");
    const b = him([{ lines: [KING] }]);
    expect((await makePiece({ text: "a very slow king" }, b.ask, b.look))!.made.spell!.missing).toBeUndefined();
    expect([b.asked.length, b.looked.length]).toEqual([1, 1]);
  });
  test("what's still not there after that is said, whatever he claims", async () => {
    const wrong = { wrong: [{ wish: "it freezes the piece it took", now: "it freezes one beside it" }] };
    const a = him([{ lines: [KING] }, { lines: [KING] }], [wrong, wrong]);
    expect((await makePiece({ text: "it freezes the piece it took" }, a.ask, a.look))!.made.spell!.missing).toBe("it freezes the piece it took");
    expect([a.asked.length, a.looked.length]).toEqual([2, 1]);
  });
  test("a wrong hunch changes nothing", async () => {
    const a = him([{ lines: [KING] }, { lines: [KING] }]);
    expect((await makePiece({ text: "it lived 7 moves long" }, a.ask, a.look))!.made.spell!.missing).toBeUndefined();
  });
  test("an ability nobody asked to lose", async () => {
    const was = { name: "Emperor", structure: false, lines: spell(KING, { k: "place", v: { what: "P", often: "3" } }).lines };
    const less = spell(KING, PORT), gone = [{ now: expect.stringContaining("it had that, and now it's gone"), sure: true }];
    expect(doubts("teleport anywhere", less, was.lines)).toMatchObject(gone);
    expect(doubts("teleport anywhere instead", less, was.lines)).toEqual([]);
    const a = him([{ lines: [KING, PORT] }, { lines: [KING, PORT] }]);
    expect((await makePiece({ text: "teleport anywhere", was }, a.ask, a.look))!.made.spell!).toMatchObject({ lines: [{ k: "own" }, { k: "magic" }, { k: "place" }], missing: undefined });
  });
  test("only a look or a sound isn't looked over, and the second look is told what it shows", async () => {
    const was = { name: "K", structure: false, lines: spell(KING).lines };
    const a = him([{ lines: [KING], fx: { capture: "chomp" }, parts: [["a chomp", "fx"]] }]);
    expect((await makePiece({ text: "a chomp", was }, a.ask, a.look))!.free).toBe(false);
    expect(a.looked).toHaveLength(0);
    const b = him([{ lines: [KING, PORT], fx: { capture: "chomp" }, parts: [["a chomp", "fx"], ["teleports", "lines"]] }]);
    await makePiece({ text: "teleports and a chomp", was }, b.ask, b.look);
    expect(b.looked[0]).toContain("It shows: capture chomp");
  });
  test("two or three words are too little to look over", async () => {
    const a = him([{ lines: [KING] }], [{ wrong: [{ wish: "a ball", now: "x" }] }]);
    expect((await makePiece({ text: "a ball" }, a.ask, a.look))!.made.spell!.missing).toBeUndefined();
    expect(a.looked).toHaveLength(0);
  });
  test("a second try that breaks something else isn't better", async () => {
    const a = him([{ name: "One", lines: [KING] }, { name: "Two", lines: [QUEEN] }], [{ wrong: [{ wish: "red", now: "x" }] }, { wrong: [{ wish: "slow", now: "y" }] }]);
    expect((await makePiece({ text: "a slow king, red" }, a.ask, a.look))!.made.spell).toMatchObject({ name: "One", missing: "red" });
  });
  test("the player gets the piece when the look fails", async () => {
    const a = him([{ lines: [KING] }], [new Error("no answer")]);
    expect((await makePiece({ text: "a slow king" }, a.ask, a.look))!.made.spell!.lines).toHaveLength(1);
    const b = him([{ lines: [KING, PORT] }, new Error("too late")]);
    expect((await makePiece({ text: BALL }, b.ask, b.look))!.made.spell!.missing).toBe(BALL);
  });
  test("an answer that may hold anything", () => {
    expect([null, {}, { wrong: "x" }, { wrong: [null, 3, {}, { now: "y" }] }].flatMap(wrongFrom)).toEqual([]);
    expect(wrongFrom({ wrong: Array(9).fill({ wish: `${"a".repeat(500)}.`, now: 4 }) })).toHaveLength(4);
  });
  test("a piece and a game in the game's own words", () => {
    expect(pieceInWords(spell(KING, PORT))).toMatch(/Every 3 turns, instead of moving, it can teleport/);
    const words = gameInWords(buildDefaultDesign());
    expect(words).toContain("R N B Q K B N R / P P P P P P P P. Black: the same");
    expect(words).toContain("checkmate");
    expect(pieceInWords(spell({ k: "path", v: {}, steps: [{ dir: "diag", far: 3 }, { dir: "turn", far: 1 }] }))).toBe("In one move it goes 3 diagonally, then 1 on the other diagonal, over anything in between.");
  });
  test("lookedOver keeps what he said himself", async () => {
    expect(await lookedOver({ missing: "dice" }, { look: async () => [{ wish: "cards", now: "" }], again: async () => null })).toEqual({ missing: "dice, cards" });
  });
});

describe("he remembers", () => {
  const first = { name: "Spider", structure: false, lines: spell({ k: "own", v: { far: "2" } }).lines, look: "Spider" }, now = { name: "Spider", structure: false, lines: spell(QUEEN).lines };
  const past = [{ you: "a spider", he: "Here's your Spider.", made: first }, { you: "faster", he: "Done.", made: now }];
  test("back to the first idea is that very piece, and isn't looked over", async () => {
    const a = him([{ lines: [{ k: "own", v: { far: "2" } }], look: "Spider" }]);
    const got = await makePiece({ text: "go back to your first idea", was: now, past }, a.ask, a.look);
    expect(JSON.stringify(got!.made.spell!.lines)).toBe(JSON.stringify(first.lines));
    expect([a.looked.length, got!.free]).toEqual([0, false]);
    expect(a.asked[0]).toContain('1. Player: "a spider"');
  });
  test("a question gets an answer, changes nothing and costs nothing", async () => {
    const a = him([{ lines: now.lines, say: "Because you wanted it faster." }]);
    expect(await makePiece({ text: "why?", was: now, past }, a.ask, a.look)).toEqual({ made: { spell: null, say: "Because you wanted it faster." }, free: true });
    const b = him([{ lines: [], say: "Pieces that move, shoot or freeze." }]);
    expect((await makePiece({ text: "what can you do?" }, b.ask, b.look))!.made.spell).toBeNull();
    // Also when he calls it something he can't do, and with a picture he sends along.
    const c = him([{ lines: now.lines, look: "Spider", parts: [["can it fly?", "nothing"]], say: "No, nothing flies here." }]);
    expect(await makePiece({ text: "can it fly?", was: now, past }, c.ask, c.look)).toEqual({ made: { spell: null, say: "No, nothing flies here." }, free: true });
    const d = him([{ lines: now.lines, parts: [["roll dice", "nothing"]], say: "No dice here." }]);
    expect((await makePiece({ text: "roll dice", was: now, past }, d.ask, d.look))!.made).toMatchObject({ say: "No dice here.", spell: { missing: "roll dice" } });
    // Nor does he change something else in its place.
    const e = him([{ lines: [KING], parts: [["how long does it rest?", "nothing"], ["move in a spiral, forever", "nothing"]] }]);
    const queen = { structure: false, lines: spell(QUEEN).lines };
    expect(await makePiece({ text: "move in a spiral, forever", was: queen }, e.ask, null)).toMatchObject({ made: { spell: { lines: queen.lines, missing: "move in a spiral, forever" } }, free: true });
    // It can't be done and nothing changed, so it costs nothing either.
    expect((await makePiece({ text: "roll dice", was: now, past }, him([{ lines: now.lines, parts: [["roll dice", "nothing"]] }]).ask, null))!.free).toBe(true);
    // Rude: no piece and nothing said.
    expect(await makePiece({ text: "something rude" }, him([{ lines: [], say: null }]).ask, null)).toBeNull();
  });
  test("a few turns, and always the first one", () => {
    let all: Turn[] = [];
    for (let i = 1; i <= 9; i++) all = remember(all, { you: `${i}`.repeat(300), he: "ok", made: { i } });
    expect(all.map((t) => (t.made as { i: number }).i)).toEqual([1, 7, 8, 9]);
    expect(all).toHaveLength(MOST_TURNS);
    expect(all[0].you.length).toBe(200);
    const long = all.map((t) => ({ ...t, made: { x: "y".repeat(4000) } }));
    expect(talkSoFar(long, "piece").length).toBeLessThan(10_500);
    expect(talkSoFar(long, "piece").match(/1\. .*The piece then/)).toBeTruthy();
    expect(talkSoFar([], "piece")).toBe("");
  });
  test("what he says is short, and never a link", () => {
    expect(sayFrom({ say: "See https://x.y" })).toBeUndefined();
    expect(sayFrom({ say: "It rests \u2014 like you asked." })).toBe("It rests, like you asked.");
    expect([null, {}, { say: 4 }, { say: " " }].map(sayFrom)).toEqual([undefined, undefined, undefined, undefined]);
  });
});

describe("whole games", () => {
  const chess = gameAsAnswer(buildDefaultDesign(), "Chess", "Normal chess.");
  test("looked over, put right once and said", async () => {
    const wrong = { wrong: [{ wish: "no queens", now: "both sides have a queen" }] };
    const rows = [chess.rows[0].map((x) => (x === "Q" ? "R" : x)), chess.rows[1]];
    const a = him([chess, { ...chess, rows, name: "No queens" }], [wrong]);
    const got = await makeGame({ text: "chess with no queens" }, a.ask, a.look);
    expect((got!.made.answer as typeof chess).name).toBe("No queens");
    expect(got!.made.missing).toBeUndefined();
    const b = him([chess, chess], [wrong, wrong]);
    expect((await makeGame({ text: "chess with no queens" }, b.ask, b.look))!.made.missing).toBe("no queens");
  });
  test("one try to put it right in all", async () => {
    const wrong = { wrong: [{ wish: "no queens", now: "both sides have a queen" }] };
    const a = him([{ name: "Broken", size: [99, 1] }, chess], [wrong]);
    expect((await makeGame({ text: "chess with no queens" }, a.ask, a.look))!.made.missing).toBe("no queens");
    expect(a.asked).toHaveLength(2);
  });
  test("as many new pieces as the player's shards pay for", async () => {
    const lines = [{ k: "own", v: { far: "1", dir: "all" } }], piece = (id: string, name: string) => ({ id, name, structure: false, look: "frog", lines });
    const rows = (...ids: string[]) => [chess.rows[0].map((x, i) => (i && i <= ids.length ? ids[i - 1] : x)), chess.rows[1]];
    const two = { ...chess, rows: rows("n1", "n2"), pieces: [piece("n1", "Frog"), piece("n2", "Toad")] }, one = { ...chess, rows: rows("n1"), pieces: [piece("n1", "Frog")] };
    const enough = him([two]);
    expect((await makeGame({ text: "frogs and toads" }, enough.ask, null, 2))!.made.fresh).toBe(2);
    expect(enough.asked[0]).toContain("pay for 2 new pieces at most");
    // Too many: he's told, and has one try.
    const less = him([two, one]);
    expect((await makeGame({ text: "frogs and toads" }, less.ask, null, 1))!.made.fresh).toBe(1);
    expect(less.asked[1]).toContain("the player's shards pay for 1");
    expect(await makeGame({ text: "frogs and toads" }, him([two, two]).ask, null, 1)).toBeNull();
    // With room for all of them nothing is said about it, and one that's there already isn't new.
    const all = him([two]), got = checkGame(two) as GameSpell;
    await makeGame({ text: "frogs and toads" }, all.ask, null);
    expect(all.asked[0]).not.toContain("shards");
    expect(got.fresh).toBe(2);
    expect((checkGame(one, got.design) as GameSpell).fresh).toBe(0);
    expect((checkGame(gameAsAnswer(got.design, "x"), got.design) as GameSpell).fresh).toBe(0);
  });
  test("a question about a game", async () => {
    const was = { design: buildDefaultDesign(), name: "Chess" };
    expect(await makeGame({ text: "why?", was }, him([{ ...chess, say: "It's chess." }]).ask, null)).toEqual({ made: { answer: null, say: "It's chess." }, free: true });
    expect((await makeGame({ text: "what can you do?" }, him([{ say: "Boards and pieces." }]).ask, null))!.made.say).toBe("Boards and pieces.");
    expect(await makeGame({ text: "rude" }, him([{ say: null }]).ask, null)).toBeNull();
  });
});

describe("not what they meant", () => {
  const was = { structure: false, lines: spell(KING, PORT).lines, name: "Bouncy Ball" };
  const fix = { wish: "a ball that bounces", before: { structure: false, lines: spell(KING).lines } };
  test("he hears the first wish, his answer and what they say about it", async () => {
    const a = him([{ lines: [KING, { ...QUEEN, v: { ...QUEEN.v } }] }]);
    const got = await makePiece({ text: BALL, was, fix }, a.ask, a.look);
    expect(got!.made.spell).toBeTruthy();
    for (const said of ["The piece before:", JSON.stringify(fix.wish), "You answered with this piece:", "That's not what they meant.", JSON.stringify(BALL)]) expect(a.asked[0]).toContain(said);
    expect(a.asked[0]).not.toContain("The piece now:");
    // The second look goes by the first wish and by what was wrong.
    expect(a.looked[0]).toContain(fix.wish);
    expect(a.looked[0]).toContain(BALL);
  });
  test("what they wanted gone isn't put back", async () => {
    const a = him([{ lines: [KING] }]);
    const got = await makePiece({ text: "it shouldn't jump anywhere at all", was, fix }, a.ask, a.look);
    expect(a.asked).toHaveLength(1);
    expect(got!.made.spell!.lines).toHaveLength(1);
    expect(got!.made.spell!.missing).toBeUndefined();
  });
  test("a word from him alone puts nothing right", async () => {
    const got = await makePiece({ text: "why did you do that?", was, fix }, him([{ say: "I like it.", lines: null }, { lines: [] }]).ask, null);
    expect(got).toBeNull();
  });
  test("a game", async () => {
    const chess = gameAsAnswer(buildDefaultDesign(), "Chess", "Normal chess."), a = him([chess]);
    await makeGame({ text: "the queens should be gone", was: { design: buildDefaultDesign(), name: "Chess" }, fix: { wish: "chess with no queens" } }, a.ask, a.look);
    for (const said of ["You made this game for", "chess with no queens", "the queens should be gone"]) expect(a.asked[0]).toContain(said);
    expect(a.looked[0]).toContain("chess with no queens");
  });
});

describe("what the round with the new abilities found", () => {
  const TWO = { k: "own", v: { does: "both", far: "x2", dir: "all" } }, NOSIDE = { k: "own", v: { does: "both", far: "x2", dir: "N,S,NE,NW,SE,SW" } };
  const parts = [["no sideways movement for the 2-square move", "lines"]];
  test("he says it's done and nothing changed: he looks again", async () => {
    const was = { structure: false, lines: spell(KING, TWO).lines, name: "Slasher" }, text = "no sideways movement for the 2-square move";
    const a = him([{ lines: [KING, TWO], parts }, { lines: [KING, NOSIDE], parts }]), got = await makePiece({ text, was }, a.ask, a.look);
    expect(a.asked[1]).toContain("nothing changed");
    expect(got!.made.spell!.lines).toEqual(spell(KING, NOSIDE).lines);
    expect(got!.made.spell!.missing).toBeUndefined();
    // It was like that already: he leaves it, and nothing is called missing.
    const b = him([{ lines: [KING, NOSIDE], parts }, { lines: [KING, NOSIDE], parts }]), same = await makePiece({ text, was: { ...was, lines: spell(KING, NOSIDE).lines } }, b.ask, b.look);
    expect(same!.made.spell!.missing).toBeUndefined();
    expect(same!.free).toBe(true);
  });
  test("an ability that went for a new one: he hears that both fit", async () => {
    const SHOT = { k: "attack", v: { when: "turn", hit: "one", dir: "all", far: "1-2", often: "1" } }, PUT = { k: "place", v: { when: "turn", from: "new", what: "P", far: "next", often: "3" } };
    const was = { structure: false, lines: spell(KING, SHOT, PUT).lines, name: "Emperor" };
    const a = him([{ lines: [KING, SHOT, PORT] }, { lines: [KING, SHOT, PUT, PORT] }]);
    const got = await makePiece({ text: "teleport anywhere on the board", was }, a.ask, a.look);
    expect(a.asked[1]).toContain("it had 2 of 3 abilities");
    expect(got!.made.spell!.lines).toHaveLength(4);
  });
  test("a player's own pieces aren't swapped for the usual ones", async () => {
    const END = (into: string) => ({ k: "change", v: { when: "end", who: "self", into, often: "1" } }), own = spell(KING, END("Q")).lines.map((l) => (l.k === "change" ? { ...l, v: { ...l.v, into: "u:abc,u:def" } } : l)), was = { structure: false, lines: own, name: "Passenger" };
    const lines = async (text: string) => (await makePiece({ text, was }, him([{ lines: [QUEEN, END("Q,R,B,N")] }]).ask, null))!.made.spell!.lines.find((l) => l.k === "change")!.v.into;
    expect(await lines("moves all at once in 3 turns")).toBe("u:abc,u:def");
    expect(await lines("it promotes to the usual pieces")).toBe("Q,R,B,N");
  });
});

describe("what the second round with the new abilities found", () => {
  const RIDE = (many: string) => ({ k: "team", v: { then: "along", who: "P", many } }), bus = { structure: false, lines: spell(QUEEN, RIDE("all")).lines, name: "Bus" }, SHORT = { k: "own", v: { does: "take", far: "1", dir: "orth" } };
  test("only take one, said to a bus, is how many come along", async () => {
    const a = him([{ lines: [QUEEN, SHORT, RIDE("all")] }, { lines: [QUEEN, RIDE("one")] }]), got = await makePiece({ text: "make it only take one", was: bus }, a.ask, a.look);
    expect(a.asked[1]).toContain("it still takes all of them along");
    expect(got!.made.spell!.lines).toEqual(spell(QUEEN, RIDE("one")).lines);
    expect(got!.made.spell!.missing).toBeUndefined();
  });
  test("and nothing else is", () => {
    const now = spell(QUEEN, RIDE("all"));
    for (const wish of ["it can only take 1 square away", "it takes a pawn", "make it faster"]) expect(doubts(wish, now, bus.lines).filter((d) => d.now.includes("along"))).toEqual([]);
    expect(doubts("make it only take one", spell(QUEEN, RIDE("one")), bus.lines)).toEqual([]);
    expect(doubts("make it only take one", spell(QUEEN), spell(QUEEN).lines)).toEqual([]);
  });
});

describe("what 100 new wishes found", () => {
  test("steps in the words of a wish", () => {
    const path = (steps: unknown[], v = {}) => pieceInWords(spell({ k: "path", v, steps }));
    expect(path([{ dir: "diag", far: 1 }, { dir: "half", far: 1 }], { between: "block" })).toBe("In one move it goes 1 diagonally, then 1 straight, and pieces in the way block it.");
    expect(path([{ dir: "orth", far: 1 }, { dir: "half", far: "any" }], { between: "block", does: "move" })).toBe("In one move it goes 1 straight, then any distance diagonally, and pieces in the way block it, but it can't capture that way.");
    expect(pieceInWords(spell(KING, { k: "path", v: {}, steps: [{ dir: "all", far: 2 }, { dir: "all", far: 2 }] }))).toMatch(/^In one move it goes 2 in any direction, then 2 in any direction, over anything in between\. It goes 1 square in any direction\.$/);
  });
  test("what was found is looked over before he spoils a good piece", async () => {
    const DEMOTE = { k: "change", v: { when: "cap", who: "self", into: "P" } };
    let asks = 0;
    const got = await makePiece({ text: "upon capture: demote to regular pawn" }, async () => (asks++, { lines: [QUEEN, DEMOTE] }), async (rules) => (rules.includes("complaints") ? { fair: [] } : { wrong: [{ wish: "upon capture", now: "when it takes a piece" }] }));
    expect(asks).toBe(1);
    expect(got!.made.spell!.missing).toBeUndefined();
    // Only the fair one counts.
    const seen: string[] = [];
    await makePiece({ text: "a red queen that jumps far" }, async (p) => (seen.push(p), { lines: [KING] }), async (rules) => (rules.includes("complaints") ? { fair: ["2"] } : { wrong: [{ wish: "red", now: "white" }, { wish: "jumps far", now: "goes 1 square" }] }));
    expect(seen[1]).toContain("jumps far");
    expect(seen[1]).not.toContain('- "red"');
  });
  test("a complaint isn't part of the wish", async () => {
    const a = him([{ lines: [KING] }, { lines: [QUEEN], parts: [["moves far", "lines"], ["it only goes 1 square", "nothing"]] }], [{ wrong: [{ wish: "moves far", now: "it only goes 1 square" }] }]);
    expect((await makePiece({ text: "a king that moves far" }, a.ask, a.look))!.made.spell!.missing).toBeUndefined();
  });
  test("a character that swaps places or protects says so in its own way", () => {
    expect(spell(KING, { k: "carry", v: { who: "mine", far: "anywhere", often: "1" } }).lines[1]).toMatchObject({ k: "team", v: { then: "swap", where: "anywhere", often: "1" } });
    expect(spell(KING, { k: "boost", v: { gain: "shot", who: "mine" } }).lines[1]).toMatchObject({ k: "guard", v: { who: "mine", gain: "shot" } });
    expect(checkSpell({ structure: true, lines: [{ k: "carry", v: { who: "mine" } }] })!.lines[0].k).toBe("carry");
  });
  test("turning into nothing isn't turning into a Queen, and nobody turns into a King", () => {
    expect(spell(KING, { k: "change", v: { when: "turn", who: "self", into: "" } }).lines).toHaveLength(1);
    expect(spell(KING, { k: "change", v: { when: "end", who: "self", into: "K" } })).toMatchObject({ missing: "turning into a King", lines: [{ k: "own" }] });
  });
  test("an ability nobody gave away comes back, and the new one waits", async () => {
    const SHOT = { k: "attack", v: { when: "turn", hit: "one", far: "1-2" } }, FREEZE = { k: "magic", v: { does: "freeze" } }, TOWER = { k: "place", v: { when: "cap", what: "X" } }, BLOCK = { k: "guard", v: { gain: "front" } };
    const was = { structure: false, lines: spell(KING, SHOT, FREEZE).lines, name: "Archer" };
    const a = him([{ lines: [KING, SHOT, TOWER, BLOCK] }, { lines: [KING, SHOT, TOWER, BLOCK] }]), got = (await makePiece({ text: "builds a tower when it takes and is safe from the front", was }, a.ask, a.look))!.made.spell!;
    expect(got.lines.map((l) => l.k)).toEqual(["own", "attack", "place", "magic"]);
    expect(got.missing).toContain("a fourth ability");
    expect(got.missing).not.toContain("freezes");
  });
  test("when he looks again and stays with it, that's not missing", async () => {
    const THROW = { k: "team", v: { then: "throw", far: "2", whose: "foes" } };
    const a = him([{ lines: [KING, THROW] }, { lines: [KING, THROW] }], [{ wrong: [{ wish: "pushes enemies back 2 squares", now: "throws them up to 2 squares" }] }]);
    expect((await makePiece({ text: "an elephant that pushes enemies back 2 squares" }, a.ask, async (rules, p) => (rules.includes("looked again") ? { fair: [] } : a.look(rules, p))))!.made.spell!.missing).toBeUndefined();
    expect(a.looked).toHaveLength(1);
    // A line of his got lost on the way: then it may be just that.
    const b = him([{ lines: [KING, { k: "fall", v: { how: "never" } }] }, { lines: [KING, { k: "fall", v: { how: "never" } }] }], [{ wrong: [{ wish: "can't be captured", now: "it can" }] }, { wrong: [{ wish: "can't be captured", now: "it can" }] }]);
    expect((await makePiece({ text: "a ghost that can't be captured" }, b.ask, b.look))!.made.spell!.missing).toBe("can't be captured");
  });
  test("through pieces, upon capture, and grenades", () => {
    const of = (wish: string, ...lines: unknown[]) => doubts(wish, spell(...lines)).map((d) => d.wish);
    expect(of("a ghost that can walk through pieces", KING)).toHaveLength(1);
    expect(of("a ghost that can walk through pieces", { k: "own", v: { far: "any", dir: "all", jump: "yes" } })).toEqual([]);
    const gone = { k: "change", v: { when: "hit", who: "self", into: "P" } }, took = { k: "change", v: { when: "cap", who: "self", into: "P" } };
    expect(of("They should demote to regular pawns upon capture.", QUEEN, gone)).toHaveLength(1);
    expect(of("They should demote to regular pawns upon capture.", QUEEN, took)).toEqual([]);
    expect(of("turns into a pawn when captured", QUEEN, gone)).toEqual([]);
    expect(of("grenades that blow up everything next to it", KING, { k: "attack", v: { hit: "self" } })).toHaveLength(1);
    expect(of("grenades that blow up everything next to it", KING, { k: "attack", v: { hit: "blast" } })).toEqual([]);
    expect(of("a bomb that explodes", KING, { k: "attack", v: { hit: "self" } })).toEqual([]);
  });
  test("a second try that loses something is no better", async () => {
    const SHOT = { k: "attack", v: { when: "turn", hit: "one", dir: "orth", far: "2-4" } };
    const right = [KING, SHOT, { k: "attack", v: { when: "turn", hit: "one", far: "board", often: "0" } }];
    const a = him([{ lines: right }, { lines: [KING, SHOT, { k: "attack", v: { when: "turn", hit: "pick", far: "board", often: "0" } }] }], [{ wrong: [{ wish: "any player on the board", now: "only an enemy" }] }]);
    const got = (await makePiece({ text: "Once per game it can take any player on the board" }, a.ask, async (rules, p) => (rules.includes("looked again") ? { fair: [] } : a.look(rules, p))))!.made.spell!;
    expect(got.lines).toHaveLength(3);
    expect(got.missing).toBeUndefined();
  });
  test("a rider, a rest, a checkers piece and a ghost", async () => {
    expect(doubts("a unicorn that moves like a knight again and again", spell({ k: "own", v: { far: "LL" } }))).toEqual([]);
    expect(doubts("has to rest 2 turns after moving", spell({ k: "own", v: { far: "any", when: "3" } }))).toEqual([]);
    expect(doubts("a checkers piece", spell({ k: "own", v: { far: "1", dir: "fdiag" } }))).toHaveLength(1);
    expect(doubts("a checkers piece", spell({ k: "own", v: { does: "move", far: "1", dir: "fdiag" } }, { k: "own", v: { does: "take", far: "2", dir: "fdiag", jump: "take" } }))).toEqual([]);
    const never = { k: "fall", v: { how: "never" } }, far = { k: "own", v: { far: "any", dir: "all", jump: "yes" } };
    const a = him([{ lines: [KING, never] }, { lines: [far, never] }], [{ wrong: [{ wish: "cant be captured", now: "it can" }] }, { wrong: [{ wish: "walk through pieces", now: "1 square" }] }]);
    const got = (await makePiece({ text: "ghost who can walk through pieces and cant be captured" }, a.ask, a.look))!.made.spell!;
    expect(got.lines[0].v.far).toBe("any");
    expect(got.missing).toContain("can't be captured");
  });
  test("no en passant and regardless are nothing that's missing", () => {
    expect(checkSpell({ lines: [KING], parts: [["Cannot perform en passant captures", "nothing"], ["regardless of whether it demoted", "nothing"]] })!.missing).toBeUndefined();
    expect(checkSpell({ lines: [KING], parts: [["let it take en passant", "nothing"]] })!.missing).toBe("let it take en passant");
  });
  test("one of the game's own pieces that has to do more is a new piece", () => {
    const N = [{ k: "own", v: { far: "L" } }, { k: "guard", v: { who: "self", gain: "front" } }], rows = [["R", "N", "B", "Q", "K", "B", "N", "R"], Array(8).fill("P")];
    const got = checkGame({ name: "Armored", size: [8, 8], rows, black: null, pieces: [{ id: "N", name: "Knight", look: "Mounted knight", lines: N }, { id: "R", name: "Rook", lines: [{ k: "own", v: { far: "any", dir: "orth" } }] }] }) as { design: Design };
    expect(got.design.customPieces.map((p) => p.name)).toEqual(["Knight"]);
    expect(gameInWords(got.design)).toContain("can't be taken from the front");
    expect(got.design.placements.filter((p) => p.pieceId === got.design.customPieces[0].id)).toHaveLength(4);
    expect(got.design.placements.some((p) => p.pieceId === "R")).toBe(true);
    // Only what's new, and no name: it goes the way it always did.
    const less = checkGame({ name: "Armored", size: [8, 8], rows, black: null, pieces: [{ id: "R", lines: [{ k: "guard", v: { who: "self", gain: "front" } }] }] }) as { design: Design };
    expect(less.design.customPieces.map((p) => p.name)).toEqual(["Rook"]);
    expect(gameInWords(less.design)).toMatch(/Rook: It goes any distance in a straight line/);
    expect(looksPicked({ pieces: [{ id: "N", name: "Knight", look: "Mounted knight", lines: N }] })).toEqual({ Knight: "Mounted knight" });
  });
  test("what he says about a game has to be so", async () => {
    const rows = [["R", "N", "B", "Q", "K", "B", "N", "R"], Array(8).fill("P")], lie = "A piece must be hit twice, with armor that breaks.";
    const hp = { name: "Armor", about: `Chess with armor. ${lie}`, size: [8, 8], rows, black: null, say: `I made it. ${lie}` };
    const wrong = { wrong: [{ wish: lie, now: "every piece goes at the first hit" }, { wish: "pieces have hp", now: "they have none" }] };
    const asked: string[] = [];
    const got = (await makeGame({ text: "chess where pieces have hp" }, async () => hp, async (rules, p) => { if (rules.includes("complaints")) return { fair: [1, 2] }; asked.push(p); return wrong; }))!.made;
    expect(asked[0]).toContain("He tells the player");
    expect(got.missing).toBe("pieces have hp");
    expect(got.say).toBe("I made it.");
    expect((got.answer as { about: string }).about).toBe("Chess with armor.");
  });
  test("taking by a jump goes two squares", () => {
    expect(spell({ k: "own", v: { does: "move", far: "1", dir: "fdiag" } }, { k: "own", v: { does: "take", far: "1", dir: "fdiag", jump: "take" } }).lines[1].v).toMatchObject({ far: "2", jump: "take" });
  });
  test("ok do that is no wish", () => {
    expect(wrongFrom({ wrong: [{ wish: "ok do that", now: "" }, { wish: "do that", now: "x" }, { wish: "that dragon", now: "x" }] }).map((w) => w.wish)).toEqual(["that dragon"]);
    expect(checkSpell({ lines: [KING], parts: [["ok do that", "nothing"]] })!.missing).toBeUndefined();
    expect(checkSpell({ lines: [KING, { k: "team", v: { then: "along", who: "K" } }], parts: [["follows my king", "lines"]] })!.missing).toBe("follows my king");
  });
});
describe("what's missing is something they asked for", () => {
  const NINJAS = "chess with ninjas instead of knights";
  test("their own words count, also written a little differently", () => {
    expect(theySaid("strike from the shadows", NINJAS)).toBe(false);
    for (const [part, said] of [["ninja pieces", NINJAS], ["throws grenades", "it trows granades at people"], ["rests for 4 turns", "it needs four turns"], ["it does that", "x"], ["einfriert", "er soll einfrieren"]]) expect(theySaid(part, said)).toBe(true);
  });
  test("ninjas that nobody asked to strike from the shadows", async () => {
    const wrong = { wrong: [{ wish: "strike from the shadows", now: "it isn't there" }] };
    const game = { ...(gameAsAnswer(buildDefaultDesign(), "Ninja Chess") as object), parts: [["ninjas instead of knights", "pieces"], ["strike from the shadows", "nothing"]] };
    const a = him([game], [wrong], { fair: { fair: [] }, theirs: { theirs: [] } }), got = await makeGame({ text: NINJAS }, a.ask, a.look);
    expect(got!.made.missing).toBeUndefined();
    expect(JSON.stringify(got!.made.answer)).not.toContain("shadows");
    expect(a.asked).toHaveLength(1);
    const b = him([game, game], [wrong, wrong]);
    expect((await makeGame({ text: `${NINJAS}, and they strike from the shadows` }, b.ask, b.look))!.made.missing).toBe("strike from the shadows");
    const c = him([{ lines: [KING], parts: [["leaps like a cat", "nothing"]] }], [{ wrong: [] }], { theirs: { theirs: [] } });
    expect((await makePiece({ text: "a slow monk" }, c.ask, c.look))!.made.spell!.missing).toBeUndefined();
  });
  test("what they said in other words is still theirs, and with no answer it stays", async () => {
    const answer = { lines: [KING], parts: [["moves like a king", "lines"], ["can't be seen", "nothing"], ["strikes from the shadows", "nothing"]] }, wish = "an invisible king";
    const left = async (theirs: unknown, said = wish) => ((await theirsOnly(answer, said, async () => { if (theirs instanceof Error) throw theirs; return theirs; })) as typeof answer).parts.map(([p]) => p);
    expect(await left({ theirs: [1] })).toEqual(["moves like a king", "can't be seen"]);
    for (const none of [null, {}, { theirs: "1" }, new Error("too slow")]) expect(await left(none)).toHaveLength(3);
    expect(((await theirsOnly(answer, wish, null)) as typeof answer).parts).toHaveLength(3);
    // In their own words there's nothing to ask.
    expect(await left({ theirs: [] }, "a king that can't be seen and strikes from the shadows")).toHaveLength(3);
    const a = him([answer], [], { theirs: { theirs: [1] } });
    expect((await makePiece({ text: "an invisible king for me" }, a.ask, a.look))!.made.spell!.missing).toBe("can't be seen");
  });
});

test("normal chess is what they start from, and never what's missing", async () => {
  const text = "normal chess but the rooks can shoot 3 squares", rook = { id: "A", name: "Sniper Rook", lines: [{ k: "own", v: { does: "both", far: "any", dir: "orth" } }, { k: "attack", v: { when: "turn", hit: "one", dir: "orth", far: "1-3", often: "1" } }] };
  const said = gameAsAnswer(buildDefaultDesign(), "Sniper Rook Chess") as { pieces?: unknown[] };
  for (const parts of [[["normal chess", "nothing"], ["the rooks can shoot 3 squares", "pieces"]], [["a regular game of chess", "nothing"]]]) {
    const a = him([{ ...said, pieces: [rook], parts }], [{ wrong: [{ wish: "normal chess", now: "some of it is different" }] }]);
    const got = await makeGame({ text }, a.ask, a.look);
    expect(got!.made.missing).toBeUndefined();
    expect(a.asked).toHaveLength(1);
  }
  // What's more than that still counts.
  const b = him([{ ...said, parts: [["normal chess with a third player", "nothing"]] }], [{ wrong: [] }]);
  expect((await makeGame({ text: "normal chess with a third player" }, b.ask, b.look))!.made.missing).toBe("normal chess with a third player");
});

test("what makes way for something else isn't missing", () => {
  const made = (part: string) => checkSpell({ lines: [KING, { k: "team", v: { then: "along", who: "" } }], parts: [[part, "nothing"], ["it takes along one of my pieces beside it", "lines"]] })!.missing;
  for (const part of ["Instead of shooting", "instead of the arrows,", "rather than freezing"]) expect(made(part)).toBeUndefined();
  for (const part of ["instead of moving, it can fly to any empty square on the board", "swims instead of walking"]) expect(made(part)).toBe(part);
});

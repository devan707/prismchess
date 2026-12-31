import { expect, test } from "bun:test";
import { existsSync, readFileSync } from "node:fs";
import { playItself, playedInWords } from "../src/game/ai/self-play";
import { standardDesign } from "../src/game/standard";
import { boardFacts, gameFacts } from "../src/lib/npc-facts";
import { againFor, isJoke, joke, LAUGHS, lookOver, lookOverAsk, MOST_LEARNED, readLearned, notesOf, passed, readAgain, soundsLike, staffNote, triedOf, withNote, DOES, NPC_KINDS, npcFor, readCheck, readSaid, rulesFor, speak, wrongWith, type About } from "../src/lib/npc-voice";
import { ABOUT_NPCS, isNpc, NPCS, npcByUsername, npcOf } from "../src/lib/npcs";
import { isReservedUsername } from "../src/lib/legal";

const SQL = readFileSync("supabase/migrations/20261231010000_npcs.sql", "utf8");

test("the characters are the same here and in the database", () => {
  for (const n of NPCS) expect(SQL).toContain(`('${n.id}'::uuid, '${n.key}', '${n.username}', '${n.name}', '${n.avatar}')`);
  expect(SQL.match(/::uuid, '/g)).toHaveLength(NPCS.length);
});

test("nobody else can take their names, and their pictures are there", () => {
  for (const n of NPCS) {
    expect(isReservedUsername(n.username)).toBe(true);
    expect(npcByUsername(n.username)).toBe(n);
    expect(isNpc(n.id)).toBe(true);
    const [, side, art] = n.avatar.split(":");
    expect(existsSync(`src/assets/looks/${art}_${side === "b" ? "black" : "white"}.webp`)).toBe(true);
  }
  expect(isNpc(null)).toBe(false);
});

test("they start off duty, and players can't read what they write or claim a like of theirs", () => {
  expect(SQL).toContain("on_duty boolean NOT NULL DEFAULT false");
  expect(SQL).toContain("REVOKE ALL ON public.npc_replies FROM PUBLIC, anon, authenticated");
  expect(SQL).toContain("REVOKE ALL ON public.npcs FROM PUBLIC, anon, authenticated");
  expect(SQL).toContain("OLD.liked_it ELSE false");
});

test("their page says that they're automated", () => {
  expect(ABOUT_NPCS).toContain("automated");
  for (const file of ["src/routes/terms.tsx", "src/routes/privacy.tsx"]) expect(readFileSync(file, "utf8")).toContain("NPC");
});

test("every kind of post has one of them, and no other", () => {
  for (const k of NPC_KINDS) expect(NPCS.filter((n) => DOES[n.key].includes(k))).toHaveLength(1);
  expect(npcFor("support").key).toBe("blacksmith");
});

// ── What gets through ──
test("what breaks a rule is caught", () => {
  const bad: [string, RegExp][] = [
    ["", /empty/], ["See prismchess.app for more.", /link/], ["Mail me at a@b.co today.", /address/], ["Call 707 555 0101 now", /number/],
    ["I'm a real person, promise.", /person/], ["Great game.", /any post/], ["The Pawn won — again.", /dash/], ["The Pawn won 🎉", /emoji/],
    ["What did the Queen do?", /question/], ["Six games! Six losses!", /shouts/], ["x".repeat(161), /long/],
  ];
  for (const [say, why] of bad) expect(wrongWith(say, "topic")).toMatch(why);
  expect(wrongWith("You gave up your Queen and won anyway. I laughed, then I took notes.", "topic")).toBeNull();
  expect(wrongWith("Black won all six games. I kept taking White.", "game")).toBeNull();
});
test("it doesn't repeat itself", () => {
  const past = ["I played it six times. White never won."];
  expect(wrongWith("I played it six times. The Dragon ate everybody.", "game", past)).toMatch(/before/);
  expect(wrongWith("White never won.", "game", past)).toBeNull();
});
test("an answer to one player may be longer and ask one thing", () => {
  expect(wrongWith("Should it jump over one piece, or over all of them?", "request")).toBeNull();
  expect(wrongWith("x".repeat(300), "support")).toBeNull();
});
test("the staff's own words only have to be safe", () => {
  expect(wrongWith("Great game! What gave you the idea?", "game", [], true)).toBeNull();
  expect(wrongWith("Go to evil.com", "game", [], true)).toMatch(/link/);
  expect(wrongWith("I'm a person", "game", [], true)).toMatch(/person/);
});
test("answers come back in one shape, or not at all", () => {
  expect(readSaid({ say: " a \n b ", like: "yes", why: 3 })).toEqual({ say: "a b", like: false, hand: false, why: "" });
  expect(readSaid({ hand: true })?.hand).toBe(true);
  expect(readSaid("hello")).toBeNull();
  expect(readCheck(null).ok).toBe(false);
  expect(readCheck({ ok: "true" }).ok).toBe(false);
});

const game: About = { kind: "game", wrote: "Toy Chess", facts: "White won 0, Black won 5." };
const yes = async () => ({ ok: true });
test("a like only counts for a game that was played", async () => {
  const ask = async () => ({ say: "White never won. I kept taking White.", like: true });
  expect((await speak(npcOf("jester"), game, { ask, check: yes })).like).toBe(true);
  expect((await speak(npcOf("jester"), { ...game, facts: undefined }, { ask, check: yes })).like).toBe(false);
  expect((await speak(npcOf("jester"), { ...game, kind: "topic" }, { ask, check: yes })).like).toBe(false);
});
test("one more try after a broken rule, and then it's left alone", async () => {
  const asked: string[] = [];
  const says = ["Great game!", "White never won."];
  const got = await speak(npcOf("jester"), game, { ask: async (_, p) => { asked.push(p); return { say: says.shift() }; }, check: yes });
  expect(got.say).toBe("White never won.");
  expect(asked[1]).toContain("thrown away");
  const no = await speak(npcOf("jester"), game, { ask: async () => ({ say: "Great game!" }), check: yes });
  expect(no.say).toBe("");
  expect(no.left).toMatch(/any post/);
});
test("what the second look turns down never goes out", async () => {
  const got = await speak(npcOf("jester"), game, { ask: async () => ({ say: "White won them all." }), check: async () => ({ ok: false, wrong: "Black won." }) });
  expect(got).toMatchObject({ say: "", like: false, left: "Black won." });
});
test("it can leave it to a person", async () => {
  const got = await speak(npcOf("blacksmith"), { kind: "support", wrote: "I want my money back" }, { ask: async () => ({ say: "Sure.", hand: true, why: "It's about money." }), check: yes });
  expect(got).toMatchObject({ say: "", left: "It's about money." });
});
test("they learn from what the staff changed", () => {
  const rules = rulesFor(npcOf("jester"), "game", { lessons: [{ wrote: "A", became: "B" }, { wrote: "C", became: null }] });
  expect(rules).toContain('You wrote "A". It became "B".');
  expect(rules).toContain('You wrote "C". It was thrown away.');
});
test("what the staff say about one is kept, and goes for all that come after", () => {
  const why = withNote(withNote("The odd part was the Pawn.", "Too long"), "Don't explain\n the joke");
  expect(staffNote("The odd part was the Pawn.")).toBeNull();
  expect(staffNote(why)).toBe("Too long / Don't explain the joke");
  expect(staffNote(withNote("", "x".repeat(900)))!.length).toBe(600);
  // Too many notes: the oldest go, never the newest.
  const many = Array.from({ length: 9 }, (_, i) => `${i} ${"x".repeat(100)}`).reduce((w, n) => withNote(w, n), "");
  expect(staffNote(many)!.length).toBeLessThanOrEqual(600);
  expect(notesOf(many).at(-1)).toStartWith("8 ");
  const rules = rulesFor(npcOf("jester"), "game", { lessons: [{ wrote: "A", became: "A", note: "Funnier" }, { wrote: "C", became: null, note: "Too mean" }] });
  expect(rules).toContain('You wrote "A". It went out. They said: "Funnier"');
  expect(rules).toContain('It was thrown away. They said: "Too mean"');
  expect(rulesFor(npcOf("jester"), "game", { lessons: [{ wrote: "A", became: "B", note: "Funnier", open: true }] })).toContain('You wrote "A". They sent it back. They said: "Funnier"');
});

const OLD = ["The Rook left the corner on move nine and Black never found it again. A map is cheap when the Rook is the one drawing."];
test("after a note every note counts, and the old joke is off limits", () => {
  const ask = againFor(true, { wrote: "New one", notes: ["Too literal", "Another angle"], old: OLD });
  expect(ask).toContain('The newest note counts most: "Another angle"');
  expect(ask).toContain("- Too literal");
  expect(ask).toContain(`- ${OLD[0]}`);
  expect(ask).not.toContain("Add no new facts");
  // An answer to one player stays with its facts.
  expect(againFor(false, { wrote: "A", notes: ["Shorter"] })).toContain("Add no new facts");
});
test("the same joke in other words doesn't count as a new one", () => {
  expect(soundsLike("A map is fine until the Rook is the one drawing.", OLD[0])).toBe(true);
  expect(soundsLike("The Rook left on move nine and Black never found it.", OLD[0])).toBe(true);
  expect(soundsLike("Nobody told the King. He still guards the corner.", OLD[0])).toBe(false);
  const raw = { small: false, lines: ["A map is cheap when the Rook is the one drawing.", "The Pawns saw it all and said nothing.", "The Pawns saw it all and said nothing at all.", "Great game.", "The other corner is jealous.", 7] };
  expect(readAgain(raw, "topic", OLD, true)).toEqual({ small: false, lines: ["The Pawns saw it all and said nothing.", "The other corner is jealous."] });
  // Only a small fix keeps the joke.
  expect(readAgain({ small: true, lines: [OLD[0], "A map is cheap when the Rook draws."] }, "topic", OLD, true)).toEqual({ small: true, lines: ["A map is cheap when the Rook draws."] });
  expect(readAgain(null, "topic", OLD, true).lines).toEqual([]);
});
test("the second look drops what's made up or old", () => {
  const lines = ["One", "Two", "Three"], raw = { lines: [{ n: 1, true: true, new: true, kind: true, clear: true, funny: 7 }, { n: 2, true: true, new: false, kind: true, clear: true, funny: 9 }, { n: 3, true: false, new: true, kind: true, clear: true, funny: 9 }] };
  expect(passed(raw, lines)).toEqual(["One"]);
  expect(passed(raw, lines, { small: true })).toEqual(["Two", "One"]);
  expect(passed({}, lines)).toEqual([]);
  expect(passed(raw, lines, { least: 8 })).toEqual([]);
  expect(lookOverAsk({ kind: "topic", wrote: "hi" }, lines, { notes: ["Shorter"], old: OLD })).toContain("2. Two");
});
const jester = npcOf("jester"), smith = npcOf("blacksmith");
const seen = (...funny: number[]) => ({ lines: funny.map((f, i) => ({ n: i + 1, true: true, new: true, kind: true, clear: f !== 10, funny: f })) });
const TEN = { saw: "A Pawn took a Queen", complaint: false, hand: false, like: true, lines: ["The Pawn wants a parade.", "She owed him money.", "The Bishop saw nothing and says so."] };
test("he writes ten and says the funniest, or nothing", async () => {
  const about: About = { kind: "game", wrote: "x", facts: "y" };
  const say = (check: unknown, wrote: unknown = TEN) => joke(jester, about, { ask: async () => wrote, check: async () => check });
  expect(await say(seen(7, 9, 5))).toMatchObject({ say: "She owed him money.", like: true, why: "A Pawn took a Queen" });
  // One that needs explaining is out, however clever.
  expect((await say(seen(7, 10, 5))).say).toBe("The Pawn wants a parade.");
  expect((await say(seen(6, 6, 6))).left).toMatch(/funny enough/);
  expect((await say(null)).say).toBe("");
  expect(await say(seen(9), { ...TEN, lines: [LAUGHS[0][1]] })).toMatchObject({ say: "" });
  expect((await say(seen(9, 9, 9), { ...TEN, hand: true })).say).toBe("");
});
test("a complaint about the game is no joke: the Blacksmith answers", async () => {
  const got = await joke(jester, { kind: "topic", wrote: "the computer is bad" }, { ask: async () => ({ saw: "The computer plays badly", complaint: true, lines: ["Ha."] }), check: async () => { throw new Error("not asked"); } });
  expect(got).toMatchObject({ say: "", complaint: true });
  const rules = rulesFor(smith, "topic");
  expect(rules).toContain("instead of the Jester");
  expect(rules).toContain("three levels");
  expect(rulesFor(smith, "request")).not.toContain("instead of the Jester");
  expect([isJoke(jester, "topic"), isJoke(jester, "message"), isJoke(smith, "topic")]).toEqual([true, false, false]);
});
test("what they teach him for good stays, next to the samples in here", () => {
  const learned = { rules: ["Never mention socks"], funny: [{ about: "A Rook fell asleep", line: "He said wake him for the endgame." }] };
  const rules = rulesFor(jester, "topic", { learned });
  for (const t of ["Never mention socks", "He said wake him for the endgame.", LAUGHS[0][1]]) { expect(rules).toContain(t); expect(lookOver(learned)).toContain(t); }
  // A note about one line is a lesson, not a rule.
  expect(rulesFor(jester, "topic", { lessons: [{ wrote: "A", became: "B", note: "Shorter" }] })).not.toContain("Rules from the person");
  expect(readLearned(null)).toEqual({ rules: [], funny: [] });
  expect(readLearned({ rules: [1, "a"], funny: [{ line: "x" }, ...Array(30).fill({ about: "a", line: "b" })] })).toMatchObject({ rules: ["a"], funny: { length: MOST_LEARNED } });
});
test("what it brought is kept with the notes, and never shows as one", () => {
  const why = withNote(withNote("The odd part.", "Shorter", ["A", "B"]), "Funnier", ["C / D", "E"]);
  expect(staffNote(why)).toBe("Shorter / Funnier");
  expect(triedOf(why)).toEqual([["A", "B"], ["C / D", "E"]]);
  expect(triedOf(withNote(why, "Good one"))).toHaveLength(2);
  expect(triedOf("The odd part.")).toEqual([]);
});
test("the Blacksmith knows the prices as they are", () => {
  expect(rulesFor(npcOf("blacksmith"), "support")).toContain("fills back up every day");
});

// ── What's true ──
test("it plays a game before it says something about it", () => {
  const p = playItself(standardDesign(), { games: 2, ms: 20_000 })!;
  expect(p.games).toBe(2);
  expect(p.white + p.black + p.draws).toBe(2);
  expect(p.turns).toBeGreaterThan(5);
  expect(playedInWords(p)).toContain("Played 2 times.");
  expect(playedInWords({ games: 1, white: 0, black: 1, draws: 0, turns: 30, idle: [], taker: { name: "Dragon", side: "w", n: 11 }, mater: { name: "Snail", side: "b", n: 1 }, quick: { turns: 14, winner: "b" }, catch: { by: "Pawn", what: "Queen" } }))
    .toBe("Played once. White won 0, Black won 1, draws 0. A game took about 30 turns for each side. The fastest win took 14, for Black. White's Dragon took the most: 11 pieces in all. Black's Snail gave the checkmate once. The biggest surprise: a Pawn took a Queen.");
  expect(gameFacts("Chess", "", { ...standardDesign(), placements: [] }, { games: 1 })).toBeNull();
});
test("it stops when the time is up, but plays one to the end", () => {
  let t = 0;
  expect(playItself(standardDesign(), { games: 5, ms: 1, now: () => (t += 10) })!.games).toBe(1);
});
test("a posted board says who took what", () => {
  const P = (color: "w" | "b", id: string) => ({ id, color });
  const facts = boardFacts({
    meta: { name: "Classic Chess", rows: 8, cols: 8, clip: { from: 0, side: "w" } }, design: standardDesign(),
    moves: [
      { from: { r: 1, c: 4 }, to: { r: 3, c: 4 }, piece: P("w", "P"), captured: null, kind: "double" },
      { from: { r: 6, c: 3 }, to: { r: 4, c: 3 }, piece: P("b", "P"), captured: null, kind: "double" },
      { from: { r: 3, c: 4 }, to: { r: 4, c: 3 }, piece: P("w", "P"), captured: P("b", "P") },
    ] as never,
  });
  expect(facts).toContain("They played White.");
  expect(facts).toContain("Move 2, White: Pawn takes Pawn.");
  expect(facts).toContain("White was 1 point ahead");
});

// ── Updates they post ──
test("an update may link to the game, and to nowhere else", () => {
  const { wrongInUpdate } = require("@/lib/npc-voice") as typeof import("@/lib/npc-voice");
  expect(wrongInUpdate("Pieces stand on a base now", "See it in Toy Chess: https://www.prismchess.app/g/toy-chess-50upa")).toBeNull();
  expect(wrongInUpdate("Pieces stand on a base now", "See it at https://elsewhere.example.com/x")).toMatch(/link/);
  expect(wrongInUpdate("Hi", "Short title.")).toMatch(/title/);
  expect(wrongInUpdate("Pieces stand on a base now", "I'm a real person, trust me.")).toMatch(/person/);
});

// ── Private messages ──
test("a private message gets the house facts, and money goes to a person", async () => {
  const { PASSED_ON } = require("@/lib/npc-voice") as typeof import("@/lib/npc-voice");
  for (const n of NPCS) {
    const rules = rulesFor(n, "message");
    expect(rules).toContain("wrote to you in private");
    expect(rules).toContain("fills back up every day");
  }
  const got = await speak(npcOf("jester"), { kind: "message", wrote: "I paid and got no shards" }, { ask: async () => ({ say: "", hand: true, why: "It's about money." }), check: async () => ({ ok: true }) });
  expect(got.left).toBe("It's about money.");
  expect(PASSED_ON).toBe("That one is for Devan. I've passed it on.");
  expect(readFileSync("supabase/migrations/20261231040000_npc_messages.sql", "utf8")).toContain("most constant int := 5");
});

// ── What they know, and what stays under the hood ──
test("they know what the game is, and keep quiet about what's under the hood", () => {
  const { ON_THE_LIST, UNDER_THE_HOOD } = require("@/lib/npc-voice") as typeof import("@/lib/npc-voice");
  for (const n of NPCS) {
    expect(rulesFor(n, "message")).toContain("make your own chess");
    for (const k of NPC_KINDS) expect(rulesFor(n, k)).toContain("Which AI company or model");
  }
  expect(UNDER_THE_HOOD).toContain("no promises");
  expect(ON_THE_LIST).toBe("The game can't do that yet. It's on the list. I'll write to you when it's built.");
});

// ── Making sure what a player wants ──
test("an unclear request gets one fit question, twice at most", () => {
  const { readClarity, clarifyAsk, clarifyRules, wishWith } = require("@/lib/npc-voice") as typeof import("@/lib/npc-voice");
  const good = { do: "ask", q: "What should it do underground?", options: ["It can't be taken, and can't move", "It can't be taken, but still moves"], want: "It hides underground." };
  expect(readClarity(good, "go underground", 0)).toMatchObject({ do: "ask", options: good.options });
  expect(readClarity(good, "go underground", 1).do).toBe("ask");
  // A clear one is never asked about.
  expect(readClarity({ ...good, clear: true }, "go underground", 0)).toMatchObject({ do: "list", unclear: false });
  expect(readClarity({ ...good, clear: false }, "go underground", 0).do).toBe("ask");
  // Two were asked already, or it isn't fit to send: on the list, marked unclear.
  expect(readClarity(good, "go underground", 2)).toMatchObject({ do: "list", unclear: true, want: "It hides underground." });
  for (const bad of [{ ...good, options: ["Only one"] }, { ...good, q: "Tell me more." }, { ...good, q: "See www.example.com?" }, { ...good, options: ["ok", "write to a@b.co"] }, null, "nonsense"])
    expect(readClarity(bad, "go underground", 0)).toMatchObject({ do: "list", unclear: true });
  expect(readClarity({ do: "list", want: "Hides for 3 turns.", near: "guard" }, "x", 0)).toEqual({ do: "list", want: "Hides for 3 turns.", near: "guard", unclear: false });
  expect(readClarity({ do: "person", why: "A bug." }, "x", 0)).toEqual({ do: "person", why: "A bug." });
  const talk = [{ q: "How long?", a: "3 turns" }];
  expect(wishWith("go under\nground", talk)).toBe('go under. ground. Asked "How long?" they said: 3 turns');
  expect(clarifyAsk("x", { talk, piece: "p", wizard: "w" })).toContain("How long? They said");
  expect(clarifyAsk("x", { talk: [...talk, ...talk], piece: "p", wizard: "w" })).toContain("can't ask any more");
  expect(clarifyRules("THE SENTENCES")).toContain("THE SENTENCES");
});

test("a request that only tells what the piece does is seen as done", () => {
  const { alreadyDoes, alreadyLine } = require("@/lib/npc-voice") as typeof import("@/lib/npc-voice");
  const { pieceInWords } = require("@/game/wish-check") as typeof import("@/game/wish-check");
  // A real one: the player wrote down what they had just made.
  const piece = pieceInWords({ structure: undefined, lines: [
    { k: "own", v: { dir: "all", does: "both", far: "2", jump: "no", when: "any" } },
    { k: "own", v: { dir: "all", does: "take", far: "x4", jump: "yes", when: "any" } },
    { k: "guard", v: { gain: "pierce", who: "self" } },
  ] } as never);
  expect(piece).toContain("armor");
  const parts = ["up to 2 squares in any direction", "jumps exactly 4 squares in any direction", "goes through armor"].map((does) => ({ asked: "x", does }));
  expect(alreadyDoes({ parts }, piece)).toBe(true);
  expect(alreadyDoes({ parts: [...parts, { asked: "looks rusty", does: "" }] }, piece)).toBe(false);
  expect(alreadyDoes({ parts: [{ asked: "x", does: "up to 3 squares in any direction" }] }, piece)).toBe(false);
  for (const bad of [null, "yes", {}, { parts: [] }, { parts: [null] }, { already: true }]) expect(alreadyDoes(bad, piece)).toBe(false);
  expect(alreadyLine("Buzzsaw")).toBe("Good news, your Buzzsaw already does all of that. It's ready to play.");
});

test("a wish the Wizard couldn't make reaches the Blacksmith as it was", () => {
  const { wishSent } = require("@/lib/wish-sent") as typeof import("@/lib/wish-sent");
  const { forMaker } = require("@/components/pieces/maker/Wizard") as typeof import("@/components/pieces/maker/Wizard");
  const lines = [{ k: "own", v: { dir: "all", does: "both", far: "2", jump: "no", when: "any" } }];
  const it = forMaker({ title: "The game can't do that yet", you: "it sings when it wins", missing: "singing" }, "a queen that goes 2 squares", { name: "Diva", structure: false, lines });
  expect(it.about).toContain("it sings when it wins");
  const sent = wishSent(`Loud please\n${it.about}`, it.details)!;
  expect(sent).toMatchObject({ wish: "it sings when it wins. Loud please", missing: "singing", piece: { name: "Diva", structure: false } });
  expect(sent.piece.lines[0]).toMatchObject({ k: "own", v: { far: "2", dir: "all" } });
  // He couldn't read it: the same words, so he tries it again.
  expect(wishSent("", { wish: "abc", missing: "abc", made: { lines } })?.missing).toBeUndefined();
  // A game, or something made up.
  for (const bad of [null, "x", {}, { wish: "x" }, { wish: "x", made: { rows: [] } }, { made: { lines } }]) expect(wishSent("x", bad)).toBeNull();
  expect(() => wishSent("x", { wish: "x", made: { lines: [null, 3, { k: "own", v: null }, { k: "attack", v: { who: 5 } }] } })).not.toThrow();
});

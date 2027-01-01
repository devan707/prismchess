import { expect, test } from "bun:test";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { DUNGEONS } from "../src/quests/frame/dungeons.js";
import { BUILTIN_GAMES } from "@/game/library";
import { oursOf } from "@/lib/ours";
import { builtinPost, pageOf } from "@/lib/post";
import { QUESTS } from "@/quests/quests";
import { COLS, insideOf, isOpen, lightOf, mapOf, questsAlone, questsIn, REALMS, waitsFor, closedBy, storyBegun, taleAfter, taleSeen, rememberSeen, type Chapter } from "@/quests/realms";
import { cardsFor, PAINTED, QUIET, SCENE, SPEAKERS, TALES, type Card } from "../src/quests/frame/tales.js";
import { faceOf, paintings } from "../src/quests/frame/tale.js";
import { LONG, TARGET, TARGETS, WIDE, YARD } from "../src/quests/frame/yard.js";

const picture = { src: "x", wide: 4, tall: 1, foot: 0.96 };
const ids = QUESTS.map((q) => q.id);
/** A made-up story as long as wanted, going round the quests there are. */
const story = (n: number, open: number[] = [], cols: (number | undefined)[] = []): Chapter[] =>
  Array.from({ length: n }, (_, i) => [...(open.includes(i) ? [{ open: true } as const] : []), { quest: ids[i % ids.length], picture, col: cols[i] }]).flat().concat(open.includes(n) ? [{ open: true }] : []) as Chapter[];

test("every realm has its quests, its own page and a picture to share", () => {
  for (const r of REALMS) {
    expect(questsIn(r).length).toBeGreaterThan(0);
    expect(existsSync(`public${r.share}`)).toBe(true);
    expect(r.cover && r.country).toBeTruthy();
  }
  // Nothing names a chapter that isn't in the game yet.
  expect(questsIn(REALMS[0]).every((q) => ids.includes(q.id))).toBe(true);
});

test("a map grows with its list, and nothing leaves the country", () => {
  let last = 0;
  for (let n = 1; n <= 9; n++) {
    const m = mapOf({ story: story(n) });
    expect(m.stops.length).toBe(n);
    expect(m.legs.length).toBe(n - 1);
    expect(m.rows).toBeGreaterThan(last);
    last = m.rows;
    for (const [c, r] of m.legs.flat()) { expect(c).toBeGreaterThanOrEqual(0); expect(c).toBeLessThan(COLS); expect(r).toBeLessThan(m.rows); }
  }
});

test("the path is a king's walk from door to door, wherever the quests stand", () => {
  for (let a = 0; a < COLS; a++) for (let b = 0; b < COLS; b++) for (const open of [[], [1]]) {
    const { stops, legs } = mapOf({ story: story(2, open, [a, b]) });
    const walk = [[stops[0].col, stops[0].row], ...legs[0], [stops[1].col, stops[1].row]];
    for (let i = 1; i < walk.length; i++) {
      const across = Math.abs(walk[i][0] - walk[i - 1][0]), up = walk[i][1] - walk[i - 1][1];
      expect(Math.max(across, Math.abs(up))).toBe(1);
      expect(up).toBeGreaterThanOrEqual(0);
    }
    expect(new Set(walk.map(String)).size).toBe(walk.length);
  }
});

test("fog lies where the story is open, between the quests and never over a door", () => {
  const m = mapOf({ story: story(3, [2]) });
  expect(m.fog.length).toBe(1);
  expect(m.fog[0].from).toBeGreaterThan(m.stops[1].row);
  expect(m.fog[0].to).toBeLessThan(m.stops[2].row);
  expect(mapOf({ story: story(2, [2]) }).fog[0].from).toBeGreaterThan(mapOf({ story: story(2, [2]) }).stops[1].row);
  expect(mapOf({ story: story(3) }).fog).toEqual([]);
});

test("a quest that isn't in the game yet is left out, and the rest closes up", () => {
  const with_ = [...story(1), { quest: "not-yet", picture }, { open: true as const }, ...story(1)];
  expect(mapOf({ story: with_ }).stops.length).toBe(2);
  expect(mapOf({ story: with_ })).toEqual(mapOf({ story: [...story(1), { open: true }, ...story(1)] }));
});

test("the way home leads back to the castle where it began, and the last five quests are inside it", () => {
  const r = REALMS[0], out = mapOf(r), hall = mapOf(r, true), inside = ["the-locked-hall", "the-courtyard", "the-doorkeepers", "the-throne-room", "the-roof"];
  expect(insideOf(r)).toEqual(inside);
  expect(hall.stops.map((s) => s.quest)).toEqual(inside);
  expect(out.stops.map((s) => s.quest)).toEqual(["the-escape", "the-road", "the-gate", "dungeon-raid"]);
  expect([...out.stops, ...hall.stops].map((s) => s.quest)).toEqual(questsIn(r).map((q) => q.id));
  // It starts at the last quest out there, goes down all the way, and ends under the castle.
  const { way, before, tale } = out.home!;
  expect([tale, before, taleAfter(r, tale)?.id]).toEqual(["journey-back", "the-locked-hall", "dungeon-raid"]);
  expect(Math.round(way[0][1])).toBe(out.stops.at(-1)!.row);
  for (let i = 1; i < way.length; i++) expect(way[i][1]).toBeLessThan(way[i - 1][1]);
  expect(way.at(-1)![1]).toBeLessThan(out.stops[0].row);
  // The castle opens with the raid, as before.
  expect(waitsFor(r, "the-locked-hall", [])?.id).toBe("dungeon-raid");
});

test("the prism fills with every quest won, and never all the way while there's more to come", () => {
  const closed = { story: story(1) }, open = { story: story(1, [1]) };
  expect([lightOf(closed, []), lightOf(closed, [ids[0]])]).toEqual([0, 1]);
  expect(isOpen(open)).toBe(true);
  expect(lightOf(open, [ids[0]])).toBe(0.5);
  expect(lightOf(open, ["someone-else"])).toBe(0);
});

test("quests open one by one, on a win in the one before, and a free one is open to all", () => {
  const [a] = ids, b = ids[1] ?? "b";
  const q = (quest: string, free?: true) => ({ quest, picture, free }) as Chapter;
  if (ids[1]) {
    const inOrder = { story: [q(a), { open: true } as const, q(b)] };
    expect(waitsFor(inOrder, a, [])).toBeUndefined();
    expect(waitsFor(inOrder, b, [])?.id).toBe(a);
    expect(waitsFor(inOrder, b, [a])).toBeUndefined();
    // What somebody won or began while it was free stays theirs.
    expect(waitsFor(inOrder, b, [b])).toBeUndefined();
    expect(waitsFor(inOrder, b, [], [b])).toBeUndefined();
    expect(waitsFor({ story: [q(a), q(b, true)] }, b, [])).toBeUndefined();
    // A free one doesn't hold up the next.
    expect(waitsFor({ story: [q(a, true), q(b)] }, b, [])).toBeUndefined();
  }
  // One that isn't in the game yet can't hold anything up.
  expect(waitsFor({ story: [q("not-yet"), q(a)] }, a, [])).toBeUndefined();
});

test("Dungeon Raid waits its turn, but whoever has played it keeps it", () => {
  expect(closedBy("dungeon-raid", [])?.first.id).toBe("the-gate");
  expect(closedBy("dungeon-raid", ["the-gate"])).toBeUndefined();
  expect(closedBy("dungeon-raid", ["dungeon-raid"])).toBeUndefined();
  expect(closedBy("dungeon-raid", [], ["dungeon-raid"])).toBeUndefined();
});

test("every quest is on a realm's map or has a card of its own, never both", () => {
  const ids = [...REALMS.flatMap((r) => questsIn(r)), ...questsAlone()].map((q) => q.id);
  expect([...ids].sort()).toEqual(QUESTS.map((q) => q.id).sort());
});

test("a realm can be liked and talked about like a quest, and leads to its map", () => {
  const dir = "supabase/migrations";
  const sql = readdirSync(dir).map((f) => readFileSync(`${dir}/${f}`, "utf8")).filter((s) => s.includes("INSERT INTO public.builtin_games")).join("\n");
  for (const r of REALMS) {
    expect(sql).toContain(`('${r.id}')`);
    expect(oursOf(r.id)).toEqual({ id: r.id, name: r.name, description: r.line });
    expect(pageOf(builtinPost(r))).toBe(`/realms/${r.id}`);
    expect([...BUILTIN_GAMES, ...QUESTS].some((g) => g.id === r.id)).toBe(false); // one id, one thing
  }
});

test("some story lies between two quests, comes up once the one before it is won, and holds nothing up", () => {
  const r = REALMS[0], { tales, stops, legs } = mapOf(r);
  for (const t of tales) {
    const from = stops.find((s) => s.quest === taleAfter(r, t.tale)?.id)!;
    expect(from).toBeTruthy();
    expect(t.row).toBeGreaterThan(from.row);
    if (t.before) {
      const to = stops.findIndex((s) => s.quest === t.before);
      expect(taleAfter(r, t.tale)?.id).toBe(stops[to - 1].quest);
      expect(waitsFor(r, t.before, [from.quest])).toBeUndefined();
      expect(t.row).toBeLessThan(stops[to].row);
      // Beside the path, never on it.
      for (const [c, row] of legs[to - 1]) if (Math.abs(row - t.row) < 3) expect(Math.abs(c - t.col)).toBeGreaterThanOrEqual(2);
    } else {
      // After the last quest, before the fog.
      expect(t.row).toBeGreaterThan(stops.at(-1)!.row);
    }
  }
  for (const t of [...tales.map((x) => x.tale), r.beginning!]) expect((TALES as Record<string, { cards: unknown[] }>)[t].cards.length).toBeGreaterThan(0);
});

test("every story card has a painting that's in the game, short words, and somebody known to say them", () => {
  const files = new Set(readdirSync("src/quests/frame/img").map((f) => f.replace(/\.\w+$/, "")));
  for (const p of Object.values(PAINTED)) for (const f of [p.file, p.under, p.grows]) if (f) expect(files.has(f)).toBe(true);
  const cards: Card[] = [];
  const dig = (x: unknown): void => {
    if (Array.isArray(x)) return x.forEach(dig);
    if (!x || typeof x !== "object") return;
    if ("lines" in x) return void cards.push(x as Card);
    Object.values(x).forEach(dig);
  };
  dig(TALES);
  expect(cards.length).toBeGreaterThan(20);
  for (const c of cards) {
    if (c.pic) expect(PAINTED[c.pic]).toBeTruthy();
    for (const [who, say = ""] of c.lines) {
      expect(who === SCENE || who === QUIET || who in SPEAKERS).toBe(true);
      expect(say.length).toBeLessThan(75);
      expect(say).not.toMatch(/[—–]|prince\b/);
    }
  }
});

test("a fallen hero never speaks, and a tale still has something to show", () => {
  const raid = TALES["dungeon-raid"] as { fell: unknown }, gate = TALES["the-gate"] as { won: unknown };
  const heroes = ["princess", "warrior", "wizard"];
  for (const tale of [raid.fell, gate.won]) for (let n = 0; n < 7; n++) {
    const gone = heroes.filter((_, i) => n & (1 << i)), cards = cardsFor(tale, gone);
    expect(cards.length).toBeGreaterThan(0);
    for (const c of cards) for (const [who] of c.lines) expect(gone).not.toContain(who);
  }
});

test("nobody in Dungeon Raid hints that the king could get back up or be saved", () => {
  const { start, ...after } = TALES["dungeon-raid"] as Record<string, unknown>;
  expect(JSON.stringify([start, after])).not.toMatch(/get(s)? back up|save him|free him|isn't dead|turned/i);
});

test("the raid ends on the king's open eyes, without a word, after the heroes have left", () => {
  const { won, fell, behind } = TALES["dungeon-raid"] as Record<string, unknown>;
  const cards = cardsFor(won, []);
  expect(cards.map((c) => c.pic)).toEqual(["chest", "eyes-open"]);
  expect(cards[1].lines).toEqual([[QUIET]]);
  // The same whoever was lost on the way, and never while the heroes still stand around him.
  expect(cardsFor(won, ["princess", "wizard"]).map((c) => c.pic)).toContain("eyes-open");
  expect(JSON.stringify([fell, behind])).not.toContain("eyes-open");
});

test("the beginning gives nobody a reason to doubt the king's brother", () => {
  const { cards, film } = TALES.beginning, said = JSON.stringify([cards, film]);
  expect(said).not.toMatch(/raven|hawk|cage|Wizard|uncle|never left|study|"ride"/);
  // He's trusted, and he rides along. The last card is the two of them riding out.
  expect(said).toContain("The king trusted his brother to guard it.");
  expect(cards.map((c) => c.pic)).toEqual(["training", undefined, "chamber", "noon", "yard", "yard-queen", "yard-princess", "yard-warrior", "yard-ride"]);
  expect(cards.some((c) => c.past)).toBe(false);
  // After the yard they talk, then the goodbyes. Before the goodbyes it's clear where they're going, and that both of them go.
  expect(JSON.stringify(cards[2])).toMatch(/What is it\?.*The light is leaving the day/);
  // It gets dark only after the two of them have talked, and the king is inside by then.
  expect(cards[1]).toEqual({ dusk: true, lines: [[SCENE, "The daylight fades.", "dusk"], ["warrior", "It's barely past noon."]] });
  expect(TALES.beginning.yard!.some((s) => "dusk" in s)).toBe(false);
  expect(JSON.stringify(cards[2])).not.toContain("Brother, come and see this.");
  expect(JSON.stringify(cards[3])).toMatch(/ride with me, brother.*dragon to slay.*I'll bring the dark one/);
  // Between the beginning and the campfire nobody says a word against him either.
  expect(JSON.stringify([TALES["the-escape"], TALES["the-road"]])).not.toMatch(/uncle|brother|raven/i);
});

test("a look back is told from now and comes back to now, and the king's is the same whoever is left", () => {
  const fell = (TALES["dungeon-raid"] as { fell: { without: Record<string, Card[]>; cards: Card[] } }).fell, ways = [fell.cards, ...Object.values(fell.without)];
  for (const cards of [TALES.campfire.cards, ...ways]) { expect(cards[0].past).toBeFalsy(); expect(cards.at(-1)!.past).toBeFalsy(); expect(cards.some((c) => c.past)).toBe(true); }
  expect(new Set(ways.map((cards) => JSON.stringify(cards.filter((c) => c.past)))).size).toBe(1);
  expect(ways.length).toBe(3);
  expect(TALES.campfire.cards.find((c) => c.pic === "wall")!.past).toBe(true);
});

test("in the king's look back the Dark Prism turns him, and what moves in it can be drawn", () => {
  const cards = (TALES["dungeon-raid"] as { fell: { cards: Card[] } }).fell.cards.filter((c) => c.past);
  expect(cards.map((c) => c.pic)).toEqual(["at-the-gate", "in-the-dark", "it-takes-him", "made-to-guard"]);
  const drawn = Object.values(PAINTED).filter((p) => p.moves);
  expect(drawn.map((p) => p.moves).sort()).toEqual(["closes", "drains"]);
  const art = new Proxy({}, { get: (_, k) => `/${String(k)}` }) as Record<string, string>;
  // Everything a card needs is fetched ahead, also the painting it starts from and the masks.
  expect(paintings([cards[2]], art)).toEqual(["/tale-look-turning", "/tale-look-turning-before", "/tale-look-turning-grows"]);
  // The game draws an outline round every shape in an svg; the glow in a painting has none.
  expect(readFileSync("src/quests/frame/tale.css", "utf8")).toMatch(/\.st-live svg\{[^}]*stroke:none/);
});

test("nothing tells who the Lich King is before he falls", () => {
  const raid = TALES["dungeon-raid"] as { start: Card[] }, dungeon = DUNGEONS.find((d) => d.id === "dungeon-raid") as unknown as { told: unknown };
  const before = JSON.stringify([TALES.beginning, TALES["the-escape"], TALES["the-road"], TALES.campfire, TALES["the-gate"], raid.start, dungeon.told]);
  expect(before).not.toMatch(/Lich|\bturned\b|"fallen|"still|"mask|raid-f|at-the-gate|in-the-dark|it-takes-him|made-to-guard|coming home|serve me|Guard the light/);
  expect(JSON.stringify(raid.start.map((c) => c.lines))).not.toMatch(/king|father|majesty|brother|\bman\b/i);
});

test("a realm's story counts as begun from its own quests, not from one that can be played without it", () => {
  const realm = REALMS.find((r) => r.id === "dark-prism")!;
  expect(TALES[realm.beginning!]).toBeDefined();
  expect(storyBegun(realm, [])).toBe(false);
  expect(storyBegun(realm, ["dungeon-raid"], ["dungeon-raid"])).toBe(false);
  expect(storyBegun(realm, ["the-escape"])).toBe(true);
  expect(storyBegun(realm, [], ["the-escape"])).toBe(true);
});

test("a story that came up isn't told again in the same visit, even where the browser keeps nothing", () => {
  expect(taleSeen("made-up")).toBe(false);
  rememberSeen("made-up");
  expect(taleSeen("made-up")).toBe(true);
});

test("the practice yard teaches the Warrior's taps with one thing to tap at a time, and nothing in it hints at what comes", () => {
  const steps = TALES.beginning.yard!, taps = steps.filter((s) => "say" in s) as { say: string }[];
  expect(taps.length).toBe(7);
  for (const s of taps) { expect(s.say.length).toBeLessThan(55); expect(s.say).not.toMatch(/[—–.]$/); }
  expect(WIDE).toBe(6);
  expect(LONG).toBe(7);
  expect(YARD.warrior).toEqual([4, 2]);
  expect(YARD.king).toEqual([1, 2]);
  // You play the Warrior, then the Princess, then the king. Nobody walks onto somebody.
  const at = structuredClone(YARD);
  const walk = (who: string, to: [number, number]) => {
    expect(to[0]).toBeGreaterThanOrEqual(0); expect(to[0]).toBeLessThan(LONG);
    expect(to[1]).toBeGreaterThanOrEqual(0); expect(to[1]).toBeLessThan(WIDE);
    expect(Math.max(Math.abs(to[0] - at[who][0]), Math.abs(to[1] - at[who][1]))).toBeGreaterThanOrEqual(1);
    for (const [other, there] of Object.entries(at)) if (other !== who) expect(String(there)).not.toBe(String(to));
    at[who] = to;
  };
  expect(TARGETS).toEqual([[2, 3], [2, 4], [2, 5]]);
  expect(TARGET).toEqual([2, 5]);
  expect(Math.abs(TARGETS[1][0] - TARGETS[0][0]) + Math.abs(TARGETS[1][1] - TARGETS[0][1])).toBe(1);
  expect(Math.abs(TARGET[0] - TARGETS[0][0]) + Math.abs(TARGET[1] - TARGETS[0][1])).toBe(2);
  const tapsWho: string[] = [];
  for (const s of steps) {
    if ("tap" in s) { expect(["warrior", "princess", "king"]).toContain(s.tap); tapsWho.push(s.tap); }
    if ("shoot" in s) {
      expect(s.shoot).toEqual(TARGET);
      expect(Math.abs(TARGET[0] - at.princess[0])).toBe(Math.abs(TARGET[1] - at.princess[1]));
      expect(Math.abs(TARGET[0] - at.princess[0])).toBeGreaterThanOrEqual(2);
    }
    if ("strike" in s) {
      expect(["king", "warrior"]).toContain(s.strike);
      const from = s.strike === "king" ? at.warrior : at.king, to = s.strike === "king" ? at.king : at.warrior;
      expect(Math.max(Math.abs(from[0] - to[0]), Math.abs(from[1] - to[1]))).toBe(1);
      if (s.strike === "king") expect(s.block).toBe(true);
    }
    if ("go" in s) {
      const who = steps[steps.indexOf(s) - 1];
      walk("tap" in who && who.tap === "princess" ? "princess" : "warrior", s.go);
      if ("tap" in who && who.tap === "warrior") expect(s.go).toEqual([2, 2]);
      if ("tap" in who && who.tap === "princess") expect(Math.max(Math.abs(s.go[0] - YARD.princess[0]), Math.abs(s.go[1] - YARD.princess[1]))).toBe(1);
    }
    if ("walks" in s) { expect(["king", "princess"]).toContain(s.walks); walk(s.walks, s.to); }
    if ("inside" in s) { if (String(at.king) !== String([1, 4])) walk("king", [1, 4]); at.king = [0, 4]; }
  }
  expect(tapsWho).toEqual(["warrior", "princess", "king"]);
  // The Warrior ends beside where the king stood, the king and his brother go inside, and the Princess ends beside the Warrior.
  expect(Math.max(Math.abs(at.warrior[0] - YARD.king[0]), Math.abs(at.warrior[1] - YARD.king[1]))).toBe(1);
  expect(steps.some((s) => "inside" in s)).toBe(true);
  expect(JSON.stringify(steps)).toContain("Brother, come and see this.");
  expect(Math.max(Math.abs(at.princess[0] - at.warrior[0]), Math.abs(at.princess[1] - at.warrior[1]))).toBe(1);
  const said = steps.map((s) => ("line" in s ? s.line : "dusk" in s ? "dusk" : "inside" in s ? "inside" : "walks" in s ? `walks ${s.walks}` : "go" in s && s.go[0] === 6 ? "walk princess" : "shoot" in s ? "shoot" : "strike" in s ? (s.block ? "block" : "strike") : "")).filter(Boolean);
  expect(said).toEqual([
    "Warrior.",
    "You've been my most trusted soldier. And you've taught my daughter well.",
    "She learns quickly, my king.",
    "Daughter, take the far target.",
    "walk princess",
    "shoot",
    "Nice shot.",
    "Thanks.",
    "Now. Spar with me.",
    "block",
    "strike",
    "Brother, come and see this.",
    "walks king",
    "inside",
    "walks princess",
  ]);
  const mapTale = readFileSync("src/components/realm/MapTale.tsx", "utf8"), yard = readFileSync("src/quests/frame/yard.js", "utf8");
  expect(mapTale).toContain('skip: "Skip intro"');
  expect(mapTale).toContain('skip: "Skip story"');
  expect(mapTale).toContain("if (tale.yard && !gone)");
  expect(mapTale).not.toContain("tale.yard && !gone && !skipped");
  expect(mapTale).toContain("SoundSettings");
  expect(mapTale).toContain("Volume2");
  expect(mapTale).not.toContain(">Sound</button>");
  expect(yard).toContain("Skip yard");
  expect(yard).toContain('hear("birds", .1)');
  expect(yard).toContain("Tap the far target");
  expect(yard).toContain("lastChirp");
  expect(yard).not.toContain("birds.loop = true");
  expect(yard).not.toContain('hear("birds", .16)');
  expect(yard).not.toContain('hear("birds", .5)');
  expect(yard).toContain("Math.max(3400, 2400 + line.length * 62)");
  expect(yard).toContain("s.wait");
  // What the Princess and the Warrior say next comes on their own painting, once the yard is over.
  expect(TALES.beginning.cards[0].pic).toBe("training");
  expect(TALES.beginning.cards[0].lines.map(([, line]) => line)).toEqual([
    "You let him win.",
    "Did I?",
    "I hope you're not going easy on me too.",
    "Of course not, Princess.",
    "Meet me at the stables in the morning. I want to show you something.",
    "What could you possibly want to show me at the stables?",
    "She laughs.",
    "We're going to ride.",
    "Your father wouldn't like that.",
    "He won't know.",
  ]);
  // Everybody who speaks has a painted face, and is called what they are, there and on the cards that follow.
  const names = TALES.beginning.names!;
  for (const s of steps) if ("who" in s) expect(existsSync(new URL(`../src/quests/frame/img/who-${s.who}.webp`, import.meta.url))).toBe(true);
  expect(["princess", "king", "warrior", "brother"].map((n) => names[n])).toEqual(["The princess", "The king", "The Warrior", "The king's brother"]);
  expect(JSON.stringify(steps)).not.toMatch(/lich|mask|raven|dark prism|serve/i);
});

test("somebody who played the yard begins The Escape's practice with one tap less, and everybody else keeps the whole step", () => {
  const first = (DUNGEONS as any[]).find((d) => d.id === "the-escape").intro[0];
  expect(first.say).toMatch(/Tap him, then/);
  expect(first.knew).toMatch(/^You're the Warrior\. Tap /);
  expect(first.knew.length).toBeLessThanOrEqual(first.say.length);
});

test("the hero has no armor in The Escape and The Road, finds it at the end of the campfire, and wears it after that", () => {
  const page = readFileSync(new URL("../src/quests/frame/page.ts", import.meta.url), "utf8");
  expect(page).toContain('const UNARMORED = ["the-escape", "the-road"];');
  for (const f of ["hero", "hero-sword", "tale-campfire-8-camp"]) expect(existsSync(new URL(`../src/quests/frame/img/${f}.webp`, import.meta.url))).toBe(true);
  expect(TALES.campfire.cards.at(-1)).toEqual({ pic: "camp", lines: [["princess", "My father's camp."], ["warrior", "Nobody came back for this."]] });
});

test("the ending closes the stables thread after the morning", () => {
  const said = (TALES.ending as { cards: Card[] }).cards.flatMap((c) => c.lines.map(([, line]) => line));
  expect(said).toEqual([
    "They belong together.",
    "I told you to come home before dark.",
    "Look outside. It's morning.",
    "The stables. We never got there.",
    "No.",
    "Come on. I'll show you now.",
    "Together, they make day and night.",
  ]);
});

test("on the way home the king gives the Warrior his blessing, and the castle is still ahead of them", () => {
  const cards = TALES["journey-back"] as { cards: Card[] }, pics = cards.cards.map((c) => c.pic), walk = pics.indexOf("journey-walk");
  expect(pics.slice(walk - 1, walk + 3)).toEqual(["journey-camp", "journey-walk", "journey-glance", "journey-river"]);
  expect(cards.cards[walk].lines.map(([who, say]) => `${who}: ${say}`)).toEqual([
    "king: Thank you, Warrior. For pulling me out of that… and for keeping her safe.",
    "warrior: I was only doing my duty.",
    "king: I think she's fond of you.",
    "warrior: …I… um…",
    "king: It's okay. You've earned it.",
    "warrior: Thank you, my king. But we still have a castle to take back.",
  ]);
  expect(cards.cards[walk + 1].lines).toEqual([[QUIET]]);
});

test("the campfire doesn't tell the film from the beginning over", () => {
  const said = JSON.stringify(TALES.campfire.cards);
  expect(said).not.toMatch(/made day and night|dragon stole|begin-video/);
  // Whoever skipped the beginning still hears why the king is away.
  expect(TALES.campfire.cards[0].lines[0]).toEqual(["princess", "My father rode out to bring back the light."]);
});

test("whoever speaks has a small face beside the words, unless the painting is their portrait already", () => {
  const art = new Proxy({}, { get: (_, k) => String(k) }) as Record<string, string>, without: string[] = [];
  const look = (cards: Card[]) => { let pic: string | undefined; for (const c of cards) { pic = c.pic ?? pic; for (const [who, say] of c.lines) { if (!say || who === SCENE) { expect(faceOf(pic, SCENE, art)).toBeUndefined(); continue; } const f = faceOf(pic, who, art); if (f) expect(existsSync(`src/quests/frame/img/${f}.webp`)).toBe(true); else without.push(say); } } };
  for (const tale of [TALES.beginning, TALES.campfire, ...["the-escape", "the-road", "the-gate", "dungeon-raid"].flatMap((q) => Object.values(TALES[q] as Record<string, unknown>))]) look(cardsFor(tale));
  // The Wizard steps into the light, she stands with her hawk, and the Warrior is alone in the camp.
  expect(without).toEqual(["His raven never left.", "Fly, my hawk. Find the Wizard.", "Nobody came back for this.", "A hawk brought me your message.", "I know."]);
  const fell = (TALES["dungeon-raid"] as { fell: { without: Record<string, Card[]> } }).fell.without.princess;
  expect(faceOf(fell[1].pic, "king", art)).toBeUndefined(); expect(faceOf(fell[1].pic, "warrior", art)).toBe("who-warrior");
  // Before he finds his armor his small face has none either.
  expect(existsSync("src/quests/frame/img/who-warrior-torn.webp")).toBe(true); expect(TALES.campfire.torn).toBe(true);
  expect(readFileSync("src/quests/frame/page.ts", "utf8")).toContain('"who-warrior": art["who-warrior-torn"]');
});

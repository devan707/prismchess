import { describe, expect, test } from "bun:test";
import { IDEAS } from "@/game/ideas";
import { build, isAbility, line, plainLine, problemWith, sameRules } from "@/game/sentences";
import { checkSpell, readWish, vocabulary } from "@/game/wish";

const says = (t: string, was?: Parameters<typeof readWish>[1]) => readWish(t, was)?.lines.map((l) => plainLine(l)).join(" ") ?? null;

if (process.env.SHOW) for (const i of IDEAS) { const r = readWish(i.text); console.log(r && sameRules(build(r.lines, r.structure), build(i.lines, !!i.structure)) ? "=" : " ", i.text, "|", r?.name, "|", r?.lines.map((l) => plainLine(l)).join(" ")); }

test("every idea can be read without the AI, and does what its words say", () => {
  const lost: string[] = [];
  for (const i of IDEAS) {
    const r = readWish(i.text);
    if (!r || problemWith(r.lines, r.structure) || r.structure !== !!i.structure) { lost.push(i.text); continue; }
    const kinds = (x: typeof i.lines) => x.filter(isAbility).map((l) => l.k + (l.v.does ?? l.v.then ?? l.v.gain ?? "")).join();
    if (kinds(r.lines) !== kinds(i.lines)) lost.push(`${i.text}: ${kinds(r.lines)} not ${kinds(i.lines)}`);
  }
  expect(lost).toEqual([]);
});

describe("an idea that somebody changed", () => {
  test.each([
    ["A catapult that throws my knights", "it throws a Knight beside it"],
    ["A spider that freezes enemies next to it every 3 turns", "it freezes an enemy for 2 turns, next to it, every 3 turns"],
    ["A dragon made of glass that burns every enemy in the row", "it hits every enemy in the line, straight, any distance"],
    ["A horse that moves like a knight and a bishop", "It jumps 2 squares and 1 to the side. It moves or takes any distance, diagonally."],
    ["A robot that moves like a rook and teleports once a game", "it teleports to an empty square, anywhere on the board, once a game"],
    ["An archer that shoots diagonally 2 to 4 squares", "it hits one enemy, diagonally, 2 to 4 squares away"],
    ["A wizard that becomes a queen at the other side", "When it reaches the far end, it turns into a Queen"],
    ["A vampire that turns whatever it takes into another vampire", "the piece it took turns into another one like it"],
  ])("%s", (wish, has) => {
    const r = readWish(wish)!;
    expect(problemWith(r.lines, r.structure)).toBeNull();
    expect(says(wish)).toContain(has);
  });
});

test("telling him a change keeps the rest", () => {
  const was = readWish("A spider that freezes enemies 3 squares away")!;
  expect(says("Let it teleport", was)).toContain("freezes");
  expect(says("Let it teleport", was)).toContain("teleports");
  expect(says("every 10 turns", was)).toContain("every 10 turns");
  expect(says("it should move like a queen", was)).toContain("any distance");
  expect(says("remove the freezing", was)).not.toContain("freezes");
  expect(readWish("call it Webby", was)?.name).toBe("Webby");
  expect(readWish("call it Webby", was)?.lines).toEqual(was.lines);
});

test("what the game can't do is passed on, and never made up", () => {
  expect(readWish("A ghost that makes others invisible")?.missing).toBe("A ghost that makes others invisible");
  expect(readWish("qwerty asdf")).toBeNull();
});

test("an answer from the AI is checked before it's a piece", () => {
  expect(checkSpell(null)).toBeNull();
  expect(checkSpell({ lines: "x" })).toBeNull();
  expect(checkSpell({ structure: false, lines: [{ k: "rm", v: {} }] })?.lines).toHaveLength(1);
  const s = checkSpell({ name: "Fire Cat", structure: false, lines: [{ k: "own", v: { far: "L" } }, { k: "attack", v: { hit: "line", far: "1-", often: 3, who: "ZZZ" } }, { k: "boost", v: {} }], asks: [{ line: 1, part: "often", values: ["3", "5", "bogus"], pick: "5" }] })!;
  expect(s.lines.map((l) => l.k)).toEqual(["own", "attack"]);
  expect(s.asks?.map((a) => [a.q, a.pick, a.answers.map((x) => x.say)])).toEqual([["When it attacks, how long does it rest?", 1, ["3 turns", "5 turns"]]]);
  expect(problemWith(s.lines, false)).toBeNull();
  expect(vocabulary().length).toBeLessThan(16000);
});

test("a wall it builds or leaves is a Barricade", () => {
  const leaves = readWish("a snail that leaves a wall behind when it is taken")!;
  expect(leaves.lines.map((l) => plainLine(l))).toContain("When it's taken, it leaves a Barricade behind.");
  const builds = readWish("a beaver that builds stone walls next to it")!;
  expect(builds.lines.find((l) => l.k === "place")?.v.what).toBe("X");
  const troll = readWish("a troll that moves 1 square and builds walls behind it")!;
  expect(plainLine(troll.lines[0])).toBe("It moves or takes 1 square, any way.");
});

test("a new name and a change in one go", () => {
  const was = readWish("a snail that moves 1 square forward")!;
  const now = readWish("call it Turbo Snail and let it freeze an enemy next to it every 4 turns", { ...was })!;
  expect(now.name).toBe("Turbo Snail");
  expect(now.lines.find((l) => l.k === "magic")?.v).toMatchObject({ does: "freeze", far: "next", often: "4" });
  const dragon = readWish("call it Frost Dragon and let it freeze an enemy next to it every 4 turns", { ...was })!;
  expect(dragon.name).toBe("Frost Dragon");
  expect(dragon.lines.map((l) => plainLine(l))).toContain("Instead of moving, it freezes an enemy for 2 turns, next to it, every 4 turns.");
  expect(readWish("name it Bob", { ...was })!.name).toBe("Bob");
});

test("a piece that names the player's own pieces keeps them when the Wizard changes it, and he can't bring in others", () => {
  const was = [line("own"), line("place", { what: "u:mine01" })];
  const kept = checkSpell({ structure: false, lines: [{ k: "own", v: {} }, { k: "place", v: { what: "u:mine01" } }] }, was)!;
  expect(kept.lines[1].v.what).toBe("u:mine01");
  expect(JSON.stringify(checkSpell({ structure: false, lines: [{ k: "own", v: {} }, { k: "place", v: { what: "u:other9" } }] }, was)?.lines ?? "")).not.toContain("u:other9");
});

test("when it does something, said first", () => {
  const says = (t: string) => readWish(t)!.lines.map((l) => plainLine(l)).slice(1);
  expect(says("When it takes a piece, it turns into a Pawn")).toEqual(["When it takes a piece, it turns into a Pawn."]);
  expect(says("When it takes a piece, it turns into a Pawn. At the far end it can turn into any piece.")).toEqual(["When it takes a piece, it turns into a Pawn.", expect.stringContaining("When it reaches the far end, it turns into any of")]);
  expect(readWish("a wall that only stops enemies")!.lines[0].v.who).toBe("foes");
});

test("what's missing is the parts that nothing does", () => {
  const spell = (parts: unknown, more = {}) => checkSpell({ lines: [{ k: "own", v: {} }], parts, ...more })?.missing;
  expect(spell([["moves 1", "lines"], ["looks like a shark", "look"]])).toBeUndefined();
  expect(spell([["moves 1", "lines"], ["let it enposant.", "nothing"], ["No en passant", "nothing"], ["and dance", "nothing"]])).toBe("let it enposant, and dance");
  expect(spell(["odd", [null, "nothing"], ["", "nothing"]])).toBeUndefined();
  expect(spell(undefined, { missing: "en passant" })).toBe("en passant");
});

test("an explosion takes what's beside it, and his own question is no part of the wish", () => {
  const boom = (part: string, hit = "blast") => checkSpell({ lines: [{ k: "own", v: {} }, { k: "attack", v: { hit, far: "1-3" } }], parts: [[part, "nothing"]] })?.missing;
  expect(boom("take everything next to where they hit")).toBeUndefined();
  expect(boom("take everything next to where they hit", "one")).toBe("take everything next to where they hit");
  expect(boom("everything 2 squares around it")).toBe("everything 2 squares around it");
  expect(boom("explodes when it's taken")).toBe("explodes when it's taken");
  expect(boom("how long does it rest?")).toBeUndefined();
});

test("a piece that could only take can move too", () => {
  expect(checkSpell({ lines: [{ k: "own", v: { does: "take", far: "3" } }] })?.lines[0].v.does).toBe("both");
  expect(checkSpell({ lines: [{ k: "own", v: { does: "move" } }, { k: "own", v: { does: "take", dir: "diag" } }] })?.lines.map((l) => l.v.does)).toEqual(["move", "take"]);
});

test("an ability that reaches 5 reaches up to 5", () => {
  expect(checkSpell({ lines: [{ k: "own", v: {} }, { k: "magic", v: { does: "port", far: "5", often: "1" } }] })?.lines[1].v.far).toBe("1-5");
});

test("a cannon that moves and shoots isn't a structure, and the same line counts once", () => {
  const own = { k: "own", v: { far: "1" } }, shot = { k: "attack", v: { far: "1-4" } };
  expect(checkSpell({ structure: true, lines: [own, shot] })).toMatchObject({ structure: false });
  expect(checkSpell({ structure: true, lines: [{ k: "block", v: { who: "all" } }] })).toMatchObject({ structure: true });
  expect(checkSpell({ lines: [own, own, own] })?.lines).toHaveLength(1);
});

test("a bomb that can't go off when it's taken leaves nothing else behind", () => {
  const s = checkSpell({ lines: [{ k: "own", v: {} }, { k: "place", v: { when: "hit", what: "X" } }], parts: [["explodes when it is taken", "nothing"]] });
  expect(s?.lines.map((l) => l.k)).toEqual(["own"]);
  expect(s?.missing).toBe("explodes when it is taken");
});

test("what he can do since the piece builder lost its limits, also without his AI", () => {
  const said = (text: string) => readWish(text)?.lines.map((l) => plainLine(l)) ?? [];
  const walk = "It moves or takes 1 square, any way.";
  expect(said("A magnet that pulls enemies closer")).toEqual([walk, "Instead of moving, it pulls any enemy in line with it, up to 5 squares away, right beside it, every 3 turns."]);
  expect(said("A bull that pushes an enemy 2 squares")[1]).toBe("Instead of moving, it throws any enemy beside it up to 2 squares away, every turn. It works on the other side's pieces.");
  expect(said("A bomb that blows up when it is taken")).toEqual([walk, "When it's taken, it blows up with everything beside it."]);
  expect(said("A knight that can't be taken from the front")).toEqual(["It jumps 2 squares and 1 to the side.", "It can't be taken from the front."]);
  expect(said("A runner that moves 6 squares straight")).toEqual(["It moves or takes up to 6 squares, straight."]);
  expect(said("A frog that jumps exactly 4 squares diagonally")).toEqual(["It moves or takes exactly 4 squares, diagonally. It jumps over pieces."]);
  expect(said("A piece that moves like in checkers")).toEqual(["It only moves 1 square, diagonally forward.", "It goes up to 2 squares, diagonally forward. It does that only by jumping over an enemy, which it takes, and lands right behind it."]);
  expect(said("A fox that takes twice")[1]).toBe("After it takes a piece, it can take again, as long as it finds something to take, every time.");
  expect(said("A witch that freezes enemies for 4 turns")[1]).toContain("for 4 turns");
});

test("a piece he doesn't know never becomes every piece", () => {
  const own = { k: "own", v: { far: "1", dir: "all" } };
  const along = checkSpell({ structure: false, lines: [own, { k: "team", v: { then: "along", who: "War wagon,Longship" } }], parts: [["a car carries it", "lines"]] })!;
  expect(along.lines).toHaveLength(1);
  expect(along.missing).toContain("doesn't know");
  expect(checkSpell({ structure: false, lines: [own, { k: "team", v: { then: "along", who: "any" } }] })!.lines).toHaveLength(2);
  expect(checkSpell({ structure: false, lines: [own, { k: "place", v: { what: "P,P,P,P", when: "turn" } }] })!.lines[1].v.what).toBe("P");
});

test("an ability he took out to make room for a new one is named", () => {
  const own = line("own", { far: "1", dir: "all" }), one = line("attack", { hit: "one" }), port = line("magic", { does: "port" }), swap = line("team", { then: "swap" }), bomb = line("attack", { hit: "self" });
  expect(checkSpell({ lines: [own, one, port, bomb] }, [own, one, port, swap])!.missing).toContain("trades places");
  expect(checkSpell({ lines: [own, one, port, { ...swap, v: { ...swap.v, often: "7" } }] }, [own, one, port, swap])!.missing).toBeUndefined();
});

test("a bomb he calls a structure still goes off when it's taken", () => {
  const s = checkSpell({ name: "Bomb", structure: true, lines: [{ k: "block", v: { who: "all" } }, { k: "attack", v: { when: "hit", hit: "self" } }], parts: [["explodes when it is taken", "lines"]] })!;
  expect(s.structure).toBe(false);
  expect(s.lines.map((l) => l.k)).toEqual(["own", "attack"]);
});

describe("how big it is", () => {
  const body = (t: string, was?: Parameters<typeof readWish>[1]) => { const v = readWish(t, was)!.lines.find((l) => l.k === "body")?.v; return v && `${v.size} ${v.how}`; };
  test("is read from plain words, and never as a way to move", () => {
    expect(body("a dragon that takes up 2 squares and moves like a queen")).toBe("wide ahead");
    expect(readWish("a dragon that takes up 2 squares and moves like a queen")!.lines).toHaveLength(2);
    expect(body("a tank that is 2 by 2 and moves 2 squares")).toBe("square ahead");
    expect(body("a train that takes up two squares in a line and faces the way it moves")).toBe("long moved");
    expect(body("a cart 2 squares wide that can rotate a quarter")).toBe("wide turn");
    expect(body("a mage that moves like a king and freezes enemies in a 2 by 2 radius")).toBeUndefined();
    expect(body("a runner that moves 2 squares")).toBeUndefined();
  });
  test("changes by itself, and how it faces stays", () => {
    const was = { structure: false, lines: readWish("a cart 2 squares long that can rotate a quarter")!.lines };
    expect(body("make it take up 4 squares", was)).toBe("square turn");
    expect(body("make it stand on one square", was)).toBe("one turn");
    expect(body("it always faces the same way", was)).toBe("long ahead");
  });
  test("two side by side that face the way they go stand in a line, and what can't go with it is named", () => {
    const own = { k: "own", v: { far: "1", dir: "all" } }, s = checkSpell({ lines: [own, { k: "body", v: { size: "wide", how: "moved" } }] })!;
    expect(s.lines.find((l) => l.k === "body")!.v.size).toBe("long");
    const t = checkSpell({ lines: [own, { k: "magic", v: { does: "port" } }, { k: "body", v: { size: "square" } }], parts: [] })!;
    expect(problemWith(t.lines, false)).toBeNull();
    expect(t.missing).toContain("four squares");
  });
});

test("armor that breaks, in a player's words", () => {
  const ALL = "It can't be taken from any side. Its armor breaks after one hit, and that hit takes nothing.";
  for (const t of ["A knight with armor that breaks after one hit", "A tank that moves like a king and takes two hits to kill", "A turtle whose shell breaks when it is hit", "A rook that survives the first hit"]) expect(says(t)).toEndWith(ALL);
  expect(says("A knight in armor whose front armor breaks after one hit")).toEndWith("It can't be taken from the front. Its armor breaks after one hit, and that hit takes nothing.");
  // Taking twice in a turn is something else.
  expect(says("A knight that takes twice")).not.toContain("armor");
  const got = checkSpell({ name: "Turtle", lines: [{ k: "own", v: { far: "1" } }, { k: "guard", v: { who: "self", gain: "front", strong: "once", sides: "F,R,B,L" } }] });
  expect(got?.lines.map((l) => plainLine(l)).join(" ")).toEndWith(ALL);
});

test("going through armor, and staying on its side beside a Prism, in a player's words", () => {
  expect(says("A lancer that moves like a rook and goes through armor")).toEndWith("It goes through armor.");
  expect(says("A monk that can't be turned by a prism")).toEndWith("It can't be turned by a Prism.");
});

test("taking everything in its way, in a player's words", () => {
  const ON = "It takes every enemy in its way and goes on.";
  expect(says("A tank that moves like a rook and tramples everything in its way")).toBe(`It moves or takes any distance, straight. ${ON}`);
  expect(says("A bulldozer that moves 4 squares forward and takes every piece in its way")).toBe(`It moves or takes up to 4 squares, forward. ${ON}`);
  expect(says("an elephant that moves like a king and tramples enemies diagonally")).toBe(`It moves or takes 1 square, any way. It moves or takes any distance, diagonally. ${ON}`);
  expect(says("A dragon that burns every enemy in the line")).not.toContain(ON);
});

test("a portal for the King as well, and a wall right in front of your own", () => {
  expect(says("A portal that swaps places with my pieces, even my king")).toContain("Your King can trade places too.");
  expect(says("A portal that swaps places with my pieces")).not.toContain("King");
  expect(says("A wall that blocks everyone and goes right in front of my pieces")).toContain("Putting one down is your turn, right in front of one of your pieces.");
});

test("magic on everyone in reach, in a player's words", () => {
  expect(says("A frost giant that stuns all enemies within 4 squares")).toEndWith("Instead of moving, it freezes every enemy for 2 turns, up to 4 squares away, every 5 turns.");
  expect(says("A priest that shields all my pieces beside it every 5 turns")).toEndWith("it shields itself and every friend for 2 turns, next to it, every 5 turns.");
  expect(says("A witch that freezes an enemy every other turn")).toContain("freezes an enemy");
});

test("the plain reader takes an ability off only when that's what they say", () => {
  const was = { structure: false, name: "Car", lines: checkSpell({ name: "Car", lines: [{ k: "own", v: { does: "both", far: "any", dir: "straight" } }, { k: "team", v: { then: "along", who: "Q,R,B,N", room: "near" } }] })!.lines };
  for (const text of ["Bring all of them, and let those without room get off close by", "Drop them off close by when there's no room", "don't leave anyone behind"])
    expect([text, readWish(text, was)?.lines.some((l) => l.k === "team") ?? true]).toEqual([text, true]);
  for (const text of ["drop it", "remove the last ability", "it doesn't carry pieces along", "without carrying anyone along"])
    expect([text, readWish(text, was)?.lines.some((l) => l.k === "team")]).toEqual([text, false]);
});

test("two that share one life, in a player's words", () => {
  const life = (t: string) => readWish(t)?.lines.find((l) => l.k === "team")?.v;
  for (const t of ["Twins that move like rooks and share one life", "A twin that moves like a bishop. When one dies, both die", "Twins that move like a knight, and if one is captured the other is captured too", "A mirrored rook linked to its twin: if one falls, the other falls"])
    expect([t, life(t)]).toEqual([t, expect.objectContaining({ then: "mirror", life: "one" })]);
  // Without a word about it, each of them has its own.
  expect(life("A rook with a twin that mirrors its moves")).toMatchObject({ then: "mirror" });
  expect(life("A rook with a twin that mirrors its moves")!.life).toBeUndefined();
});

test("whose lost piece comes back, and where, in a player's words", () => {
  const back = (t: string) => { const v = readWish(t)?.lines.find((l) => l.k === "place")?.v; return v && [v.from, v.at ?? "free", v.what].join(" ").trim(); };
  expect(back("A witch that raises a fallen enemy next to it on the square where it died")).toBe("theirs fell");
  expect(back("A priest that brings back my queen, once a game")).toBe("lost free Q");
  expect(back("A shaman that revives any fallen piece, yours or theirs")).toBe("any free");
  expect(back("A lich that moves like a king and raises the dead like a Necromancer")).toBe("any fell");
  expect(back("A healer that resurrects friends where they fell")).toBe("lost fell");
});

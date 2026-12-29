import { describe, expect, test } from "bun:test";
import { compileOption, type MoveOption } from "@/game/customMovement";
import { EVERY_CHOICES, picksPieces, picksReach, POWERS, REACHES, SELF, TOOK, knownPower, type Power } from "@/game/powers";
import { KIND, ABILITY_KINDS, STRUCTURE_KINDS, FAR_END, START_WAYS, build, line, lineFor, linesOf, partOf, plainLine, powerFrom, problemWith, sameRules, sayLine, setPart, partsOf, stillLike, valueOf, waysFrom, type Line } from "@/game/sentences";
import { NORMAL_MOVES } from "@/game/templates";
import type { PieceDef } from "@/game/types";

const def = (more: Partial<PieceDef>): PieceDef => ({ id: "u:it", name: "It", glyph: "i", facesForward: true, ...more });
const squares = (options: MoveOption[]) => [...new Set(options.flatMap((x) => { const c = compileOption(x); return [...(c.spec.leaps ?? []), ...(c.spec.slides ?? [])].map((s) => JSON.stringify([x.kind, x.condition, s])); }))].sort();
const without = (d: PieceDef) => { const { __lines: _, ...rest } = d as PieceDef & { __lines?: unknown }; return rest as PieceDef; };

describe("ways to move", () => {
  test("each normal piece is the same piece as a sentence", () => {
    for (const id of Object.keys(START_WAYS)) {
      expect(squares(build(START_WAYS[id], false).options!)).toEqual(squares(NORMAL_MOVES[id]));
      expect(stillLike(waysFrom(NORMAL_MOVES[id]))).toBe(id);
    }
    expect(START_WAYS.P.map((l) => plainLine(l))).toEqual([
      "It only moves 1 square, forward.", "It only moves up to 2 squares, forward, only on its first move.", "It only takes 1 square, diagonally forward.",
    ]);
    expect(plainLine(START_WAYS.N[0])).toBe("It jumps 2 squares and 1 to the side.");
  });
  test("anything today's maker can make comes back exactly", () => {
    const dirs = ["any-orth", "any-diag", "any-8", "N", "NE", "E", "SE", "S", "SW", "W", "NW"];
    for (const dir of dirs) for (const distance of [1, 2, 3, "unlimited"] as const) for (const kind of ["move-or-capture", "move-only", "capture-only"] as const)
      for (const more of [{}, { exact: true }, { jumps: true }, { jumps: true, over: true }]) {
        const o = { kind, condition: "none", steps: [{ direction: { kind: "absolute", dir }, distance, jumps: false, captures: true, ...more }] } as MoveOption;
        expect(squares(build(waysFrom([o]), false).options!)).toEqual(squares([o]));
      }
    const path = { kind: "move-only", condition: "from-starting-square", steps: [{ direction: { kind: "absolute", dir: "N" }, distance: 3, jumps: true, captures: true }, { direction: { kind: "relative", rel: "perp-cw" }, distance: 2, jumps: true, captures: true }] } as MoveOption;
    const [l] = waysFrom([path]);
    expect([l.k, build([l], false).options]).toEqual(["path", [path]]);
    expect(plainLine(l)).toContain("3 squares");
  });
});

describe("abilities", () => {
  const all: Power[] = [];
  const reaches = Object.keys(REACHES) as Power["reach"][];
  for (const does of Object.keys(POWERS)) for (const reach of reaches) for (const every of [0, 1, 3, 7]) for (const more of [{}, { pieces: ["P"] }, { pieces: ["Q", "u:x"] }, { pieces: [SELF] }, { when: "take" }, { when: "after" }, { times: 2 }] as Partial<Power>[]) {
    const p = { does, reach, every, ...more } as Power;
    if (does === "fire") for (const f of [{ dir: "orth", hits: "line" }, { dir: "any", hits: "blast" }, { dir: "fdiag", min: 2, max: 4, hits: "one", blocked: true }] as Partial<Power>[]) all.push({ ...p, ...f });
    else if (does === "castle" || does === "throw") all.push({ ...p, far: 2 });
    else all.push(p);
  }
  const base = { reach: "next", every: 1 } as const;
  for (const does of ["grow", "bite", "leave", "along", "mirror"] as const) for (const pieces of [undefined, ["P"], [SELF], [TOOK], ["Q", "R"]]) all.push({ does, ...base, ...(pieces ? { pieces } : {}) });
  for (const gain of ["far", "shot", "front"] as const) all.push({ does: "boost", ...base, gain }, { does: "boost", ...base, gain, whose: "both" });
  all.push({ does: "door", ...base });
  const known = all.filter((p) => knownPower(p));

  test("every one the rules know is a sentence, or is kept as it is", () => {
    const strip = (p: Power) => JSON.stringify(Object.entries(p).filter(([, v]) => v !== undefined && !(Array.isArray(v) && !v.length)).sort());
    for (const p of known) {
      const l = lineFor(p);
      const back = powerFrom(l)!;
      expect(strip({ ...back, ...(p.times ? { every: 0 } : {}) })).toBe(strip({ ...p, ...(p.times ? { every: 0 } : {}) }));
      expect(plainLine(l, { name: "Zombie" })).toMatch(/^[A-Z][^—]*\.$/);
      expect(plainLine(l)).not.toMatch(/undefined|null|NaN/);
    }
    expect(known.length).toBeGreaterThan(900);
  });
  test("nothing a player's piece has today is only kept: every word of it can be changed", () => {
    for (const does of ["take", "freeze", "turn", "blast", "shield", "swap", "teleport", "return", "summon"] as const)
      for (const reach of picksReach(does) ? reaches : (["next"] as const)) for (const every of does === "blast" ? [0] : EVERY_CHOICES)
        for (const pieces of !picksPieces(does) ? [undefined] : [...(does === "summon" ? [["P"], [SELF, "N"]] : [undefined, ["P"], ["Q", "R", "D"]])])
          expect(lineFor({ does, reach, every, ...(pieces ? { pieces } : {}) }).k).not.toBe("kept");
  });
  test("whatever is tapped, the sentence still makes sense and the rules know it", () => {
    let seed = 7;
    const rnd = (n: number) => (seed = (seed * 1103515245 + 12345) % 2147483648) % n;
    for (let i = 0; i < 4000; i++) {
      const structure = i % 5 === 0;
      let l: Line = line(structure ? STRUCTURE_KINDS[rnd(4)] : i % 5 === 1 ? "own" : ABILITY_KINDS[rnd(5)]);
      for (let j = 0; j < 6; j++) {
        const parts = sayLine(l, {}, true).flatMap((w) => (typeof w === "string" ? [] : [w.part]));
        if (!parts.length) break;
        const part = parts[rnd(parts.length)], info = partOf(l, part)!;
        const value = info.pick ? [["P"], ["Q", "N"], [SELF], [TOOK], []][rnd(5)].join(",") : info.options![rnd(info.options!.length)].value;
        l = setPart(l, part, value);
        if (l.k === "path") break;
        const p = powerFrom(l);
        if (p && !knownPower(p)) throw new Error(`${plainLine(l)} ${JSON.stringify(p)}`);
        expect(plainLine(l)).toMatch(/^[A-Z][^—]*\.$/);
        for (const w of sayLine(l, {}, true)) if (typeof w !== "string") expect(w.words).toBeTruthy();
      }
      expect(problemWith(structure ? [l] : [...(l.k === "own" || l.k === "path" ? [] : START_WAYS.K), l], structure)).toBeNull();
    }
  });
  test("a shot that never rests is saved the older way, one that rests isn't", () => {
    const shot = build([line("own"), line("attack")], false);
    expect(shot.abilities).toBeUndefined();
    expect(shot.rangedCapture!.spec.leaps).toHaveLength(12);
    const rests = build([line("own"), setPart(line("attack"), "often", "3")], false);
    expect([rests.rangedCapture, rests.abilities![0].does]).toEqual([undefined, "fire"]);
  });
  test("the players' requests, in their sentences", () => {
    expect([
      line("attack", { hit: "line", far: "1-", often: "3" }), line("change"), line("change", { who: "taken", into: SELF }), line("change", { into: "P" }), FAR_END(),
      line("team"), line("team", { then: "along" }), line("team", { then: "throw" }), line("magic"), line("place"), line("boost"),
    ].map((l) => plainLine(l, { name: "Zombie" }))).toEqual([
      "Instead of moving, it hits every enemy in the line, straight, any distance, every 3 turns.",
      "When it takes a piece, it turns into what it took.",
      "When it takes a piece, the piece it took turns into another Zombie.",
      "When it takes a piece, it turns into a Pawn.",
      "When it reaches the far end, it turns into a Queen, a Rook, a Bishop or a Knight.",
      "It moves 2 squares toward a Rook in line with it, and the other one lands on its other side, only if neither has moved.",
      "When it moves, a Pawn beside it comes along.",
      "Instead of moving, it throws a Pawn beside it up to 3 squares away, every 3 turns.",
      "Instead of moving, it freezes an enemy for 2 turns, up to 3 squares away, every 5 turns.",
      "Instead of moving, it puts down a new Pawn, next to it, every 5 turns.",
      "Your pieces beside it shoot 1 square further.",
    ]);
  });
});

test("older pieces keep their rules, whatever is on them", () => {
  const old: PieceDef[] = [
    def({ options: NORMAL_MOVES.P, promotes: ["Q", "u:own"], power: { does: "take", reach: "near", every: 0, pieces: ["Q"] } }),
    def({ options: NORMAL_MOVES.K, rangedCapture: { spec: { leaps: [{ dr: -2, dc: -2 }, { dr: -3, dc: -3 }, { dr: -2, dc: 2 }, { dr: -3, dc: 3 }, { dr: 1, dc: 0 }, { dr: 4, dc: 0 }] }, timing: "before" } as PieceDef["rangedCapture"] }),
    def({ options: NORMAL_MOVES.N, power: { does: "blast", reach: "next", every: 0 } }),
  ];
  for (const d of old) {
    const { lines, structure } = linesOf(d);
    expect(sameRules(build(lines, structure), d)).toBe(true);
  }
  // And a new one opens on the very sentences it was made of.
  const made = def(build([...START_WAYS.B, line("attack", { hit: "blast", far: "2-4", often: "x2" }), line("change", { when: "turn", into: "N" })], false));
  expect(linesOf(made).lines).toEqual((made as never as { __lines: Line[] }).__lines);
  expect(linesOf(without(made)).lines).toEqual(linesOf(made).lines);
});

test("a structure, there and back", () => {
  for (const k of STRUCTURE_KINDS) for (const how of ["any", "side", "never"]) for (const n of ["1", "on"]) {
    const lines = [line(k), line("stand", { n }), line("fall", { how: k === "flip" ? "never" : how })];
    const d = def(build(lines, true));
    expect(d.immobile).toBe(true);
    const back = linesOf(without(d));
    expect(back.structure).toBe(true);
    expect(sameRules(build(back.lines, true), d)).toBe(true);
  }
  expect(problemWith([line("stand")], true)).toBe("Pick what it does.");
  expect(Object.keys(KIND)).toContain("fall");
});

test("from scratch, every way to say how far it goes gives a piece that can move", () => {
  const far = partOf(line("own"), "far")!.options!.filter((o) => !o.more);
  expect(far.length).toBeGreaterThan(4);
  for (const o of far) {
    const lines = [setPart(line("own"), "far", o.value)];
    expect(problemWith(lines, false)).toBeNull();
    expect(build(lines, false).options!.length).toBeGreaterThan(0);
  }
  expect(problemWith([], false)).not.toBeNull();
  expect(setPart(line("own"), "far", "steps").k).toBe("path");
});

test("every setting has a question and says what it's on now", () => {
  const lines = [...(Object.keys(KIND) as (keyof typeof KIND)[]).map((k) => line(k)), ...["along", "swap", "throw", "mirror"].map((then) => line("team", { then })), ...Object.values(START_WAYS).flat()];
  for (const l of lines) {
    expect(partsOf(l).length).toBeGreaterThan(0);
    for (const p of partsOf(l)) { expect(partOf(l, p)!.ask).toMatch(/\?/); expect(valueOf(l, p)).toMatch(/^[A-Z0-9]/); }
  }
  expect(partsOf(line("own", { far: "2" }))).toEqual(["far", "dir", "jump", "does", "when"]);
  // The words that players were told to look for.
  expect(valueOf(line("attack"), "hit")).toBe("One enemy");
  expect(valueOf(line("attack", { far: "2-8" }), "far")).toBe("2 to 8 squares away");
  expect(valueOf(line("own", { far: "L3" }), "far")).toBe("3 squares and 1 to the side");
  expect(valueOf(line("own", { far: "steps" }), "far")).toBe("Set every step");
});

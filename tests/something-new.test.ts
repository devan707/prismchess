import { expect, test } from "bun:test";
import type { Line } from "@/game/sentences";
import type { Spell } from "@/game/wish";
import { asNewAbility, keptNewRequest, onlyLooks, sameLines, theVeryThing, whatsNew } from "@/lib/something-new";
import { makerNotice, wishSent } from "@/lib/wish-sent";

const queen: Line = { k: "own", v: { does: "both", far: "2", dir: "all", jump: "no", when: "any" } } as Line;
const jump: Line = { k: "own", v: { does: "take", far: "x4", dir: "all", jump: "yes", when: "any" } } as Line;
const spell = (over: Partial<Spell>): Spell => ({ structure: false, lines: [queen], ...over });

test("they see just what they'd get", () => {
  expect(whatsNew(spell({ lines: [queen, jump] }), [queen], undefined)).toHaveLength(1);
  expect(whatsNew(spell({ lines: [queen] }), [queen, jump], undefined)[0]).toStartWith("Taken off: ");
  expect(whatsNew(spell({ fx: { capture: "fire" } as never }), [queen], undefined)).toEqual(["It gets a new animation or sound."]);
  // Nothing to pay for.
  expect(whatsNew(spell({}), [queen], undefined)).toEqual([]);
  expect(whatsNew(spell({ fx: { capture: "fire" } as never }), [queen], { capture: "fire" })).toEqual([]);
});

test("an offer from the database still fits its piece, whatever order things come back in", () => {
  const back = { v: { when: "any", jump: "no", dir: "all", far: "2", does: "both" }, k: "own" } as Line;
  expect(sameLines([queen, jump], [jump, back])).toBe(true);
  expect(sameLines([queen], [queen, jump])).toBe(false);
});

test("only a new picture goes to where pictures are made", () => {
  expect(onlyLooks(spell({ draw: "a snowball" }), [queen], undefined)).toBe(true);
  expect(onlyLooks(spell({ draw: "a snowball", lines: [queen, jump] }), [queen], undefined)).toBe(false);
  expect(onlyLooks(spell({}), [queen], undefined)).toBe(false);
});

test("the Blacksmith reads a request from the box once, with what was offered", () => {
  const details = { wish: "throws bees", offered: "It hits one enemy.", made: { name: "Bee Keeper", structure: false, lines: [queen] } };
  expect(wishSent("throws bees", details)).toMatchObject({ wish: "throws bees", offered: "It hits one enemy.", piece: { name: "Bee Keeper" } });
});

test("an idea we asked about, and got no answer to, is known by what we understood", () => {
  const made = { name: "Bee Keeper", structure: false, lines: [queen] };
  expect(wishSent("freezes", { wish: "freezes", asking: { q: "For how long?", options: ["One turn", "Three turns"], want: "It freezes an enemy." }, made })).toMatchObject({ unsaid: "It freezes an enemy." });
  expect(wishSent("freezes", { wish: "freezes", asking: { q: "For how long?" }, made })).toMatchObject({ unsaid: "freezes" });
  // Answered, or never asked.
  expect(wishSent("freezes", { wish: "freezes", made })).not.toHaveProperty("unsaid");
});

test("an unreadable wish notifies staff, and a bug still does", () => {
  expect(makerNotice("wish", "it sings", null)).toEqual({ title: "A piece request needs a look", body: "it sings" });
  expect(makerNotice("wish", "it sings", { wish: "it sings" })).toEqual({ title: "A piece request needs a look", body: "it sings" });
  expect(makerNotice("bug", "the rook did not move", null)).toEqual({ title: "Something's wrong with a piece", body: "the rook did not move" });
  expect(makerNotice("wish", "throws bees", { wish: "throws bees", made: { name: "Bee Keeper", structure: false, lines: [queen] } })).toBeNull();
});

test("asking for a new ability does not treat one the game already has as a request", () => {
  expect(asNewAbility({ is: "can", spell: spell({}) })).toEqual({ is: "known" });
  expect(asNewAbility({ is: "can", spell: spell({}), missing: "vanish" })).toEqual({ is: "sent", cant: true });
  expect(keptNewRequest({ is: "known" }, true)).toBe(false);
  expect(keptNewRequest({ is: "sent", cant: false }, true)).toBe(true);
});

test("when the very thing can't be done, nothing else is offered as a part of it", () => {
  expect(theVeryThing("Take it", "it goes invisible", "Take it")).toBe(true);
  expect(theVeryThing("It goes invisible.", "it goes invisible")).toBe(true);
  // A real part: the rest of it can be made.
  expect(theVeryThing("dance", "explode and dance")).toBe(false);
  expect(theVeryThing("vanishing", "it vanishes and hits everybody", "For one turn")).toBe(false);
});

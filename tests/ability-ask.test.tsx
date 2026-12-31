import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { AbilityAskPair } from "../src/components/pieces/maker/AbilityAsk";
import { ASK_NEW_ABILITY, BACK_TO_CARDS, GAME_ALREADY_HAS, WIZARD_ADD_FROM_THESE, WIZARD_MAKE_FROM_THESE, asNewAbility, keptNewRequest } from "../src/lib/something-new";
import type { Spell } from "../src/game/wish";

const form = readFileSync(new URL("../src/components/pieces/PieceBuilderForm.tsx", import.meta.url), "utf8");
const spell = { structure: false, lines: [] } as Spell;

test("the two jobs under the cards use the short button words", () => {
  const structure = renderToStaticMarkup(<AbilityAskPair wizard={WIZARD_MAKE_FROM_THESE} onAsk={() => undefined} onWizard={() => undefined} />);
  const ability = renderToStaticMarkup(<AbilityAskPair wizard={WIZARD_ADD_FROM_THESE} onAsk={() => undefined} onWizard={() => undefined} />);
  expect(structure).toContain(ASK_NEW_ABILITY);
  expect(structure).toContain(WIZARD_MAKE_FROM_THESE);
  expect(ability).toContain(ASK_NEW_ABILITY);
  expect(ability).toContain(WIZARD_ADD_FROM_THESE);
  expect(structure).not.toContain("—");
  expect(ability).not.toContain("—");
});

test("the pair sits under the structure cards and under the character ability cards", () => {
  const start = form.slice(form.indexOf("What are you making?"), form.indexOf("By hand, he's only there"));
  const structure = start.slice(start.indexOf("What does it do?"), start.indexOf("{startHeading}"));
  expect(structure).toContain("KindPicker structure");
  expect(structure).toContain("AbilityAskPair");
  expect(structure).toContain("WIZARD_MAKE_FROM_THESE");
  expect(start).toContain("Ask the Wizard instead");
  expect(start.slice(start.indexOf("{startHeading}"), start.indexOf("Ask the Wizard instead"))).not.toContain("AbilityAskPair");
  const picker = form.slice(form.indexOf("What kind of ability?"), form.indexOf("Ask the Wizard to change it"));
  expect(picker).toContain("KindPicker onPick={addAbility}");
  expect(picker).toContain("AbilityAskPair");
  expect(picker).toContain("WIZARD_ADD_FROM_THESE");
  expect(form).toContain("somethingNew.box");
  const save = form.slice(form.indexOf("Said together with the save"), form.indexOf("if (isEdit)"));
  expect(save).toMatch(/somethingNew\.afterSave\(row\.id\)/);
  expect(save).toMatch(/abilityNew\.afterSave\(row\.id\)/);
  expect(save.indexOf("somethingNew.afterSave(row.id)")).toBeLessThan(save.search(/sentGeneral\s*\|\|\s*sentAbility/));
  expect(save.indexOf("abilityNew.afterSave(row.id)")).toBeLessThan(save.search(/sentGeneral\s*\|\|\s*sentAbility/));
  expect(form).toContain('what === "abilityask"');
  expect(form).toContain("if (!structure) setAdding(true)");
});

test("an ability the game already has is not kept as a new request, and is not built", () => {
  expect(asNewAbility({ is: "can", spell })).toEqual({ is: "known" });
  expect(asNewAbility({ is: "same" })).toEqual({ is: "known" });
  expect(asNewAbility({ is: "can", spell, missing: "It vanishes." })).toEqual({ is: "sent", cant: true });
  expect(asNewAbility({ is: "sent", cant: true })).toEqual({ is: "sent", cant: true });
  expect(asNewAbility({ is: "says", say: "It already blocks." })).toEqual({ is: "says", say: "It already blocks." });
  expect(keptNewRequest({ is: "known" }, true)).toBe(false);
  expect(keptNewRequest({ is: "can", spell }, true)).toBe(false);
  expect(keptNewRequest({ is: "says", say: "It already blocks." }, true)).toBe(false);
  expect(keptNewRequest({ is: "sent", cant: true }, true)).toBe(true);
  expect(GAME_ALREADY_HAS).toBe("The game already has this.");
  expect(BACK_TO_CARDS).toBe("Back to the cards");
  const ui = readFileSync(new URL("../src/components/pieces/maker/SomethingNew.tsx", import.meta.url), "utf8");
  expect(ui).toContain("GAME_ALREADY_HAS");
  expect(ui).toContain("BACK_TO_CARDS");
  expect(ui).toContain("onlyNew");
  expect(ui).toContain('res.is === "known"');
  expect(ui).toContain("picture !== null && !onlyNew");
  expect(ui).toContain('onlyNew ? "ability-question" : "new-question"');
  expect(ui).toContain("aria-labelledby={questionId}");
  expect(ui).toContain("onlyNew: true");
  const server = readFileSync(new URL("../src/lib/something-new.functions.ts", import.meta.url), "utf8");
  expect(server).toContain("asNewAbility");
  expect(server).toContain("onlyNew");
  expect(server).toContain('return done({ is: "says", say })');
  expect(server).toContain("if (onlyNew) return lookAt(id, data, { offered, onlyNew: true })");
});

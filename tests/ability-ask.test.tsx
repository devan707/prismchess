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

test("the pair sits under what a structure does, and under both shelves of a character", () => {
  const structure = form.slice(form.indexOf("What does your structure do?"), form.indexOf("Make a piece that moves instead"));
  expect(structure).toContain("KindPicker onPick={addStructure}");
  expect(structure).toContain("AbilityAskPair");
  expect(structure).toContain("WIZARD_MAKE_FROM_THESE");
  const shelf = form.slice(form.indexOf("const shelf ="), form.indexOf("const worthBox ="));
  expect(shelf).toContain("<Tiles shelf={which} onPick={addIdea} />");
  expect(shelf).toContain("AbilityAskPair");
  expect(shelf).toContain("WIZARD_ADD_FROM_THESE");
  expect(form).toContain("somethingNew.box");
  const save = form.slice(form.indexOf("Said together with the save"), form.indexOf("if (isEdit)"));
  expect(save).toMatch(/somethingNew\.afterSave\(row\.id\)/);
  expect(save).toMatch(/abilityNew\.afterSave\(row\.id\)/);
  expect(save.indexOf("somethingNew.afterSave(row.id)")).toBeLessThan(save.search(/sentGeneral\s*\|\|\s*sentAbility/));
  expect(save.indexOf("abilityNew.afterSave(row.id)")).toBeLessThan(save.search(/sentGeneral\s*\|\|\s*sentAbility/));
  expect(form).toContain('what === "abilityask"');
  expect(form).toContain('if (!structure) setTabTo("abilities")');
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

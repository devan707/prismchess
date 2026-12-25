import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { tabFor } from "../src/components/shell/BottomTabs";
import { houseRules } from "../src/lib/house-rules";

const text = (checks: { pictures: boolean; reports: boolean }) => houseRules(checks).map((r) => `${r.title} ${r.text}`).join("\n");

test("the rules only mention a check that is running", () => {
  expect(text({ pictures: false, reports: false })).not.toMatch(/automatically|hidden/);
  expect(text({ pictures: true, reports: false })).toContain("See something bad? Report it. Pictures are checked automatically.");
  expect(text({ pictures: true, reports: true })).toContain(
    "Report it. Posts that get several reports are hidden until I look. Pictures are checked automatically.",
  );
});

test("the rules give no exact limits", () => expect(text({ pictures: true, reports: true })).not.toMatch(/\d/));

test("a quiet link stands where people post, upload and look for help", () => {
  for (const file of ["src/components/forum/parts.tsx", "src/routes/forum.index.tsx", "src/components/art/ArtEditor.tsx", "src/routes/help.tsx"]) {
    expect(readFileSync(file, "utf8")).toContain("<HouseRulesLink />");
  }
});

test("House rules belongs to More, and opens before the terms are accepted", () => {
  expect(tabFor("/house-rules")).toBe("/more");
  expect(readFileSync("src/components/TermsGate.tsx", "utf8")).toContain("|house-rules|");
});

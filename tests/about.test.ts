import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { CODE_URL, SUPPORT_URL } from "../src/lib/about";
import { tabFor } from "../src/components/shell/BottomTabs";

test("the links out are safe addresses, kept in one place", () => {
  expect(new URL(SUPPORT_URL).protocol).toBe("https:");
  expect(new URL(CODE_URL).hostname).toBe("github.com");
  const page = readFileSync("src/routes/about.tsx", "utf8");
  expect(page).not.toContain("https://");
});

test("About belongs to More", () => expect(tabFor("/about")).toBe("/more"));

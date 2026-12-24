import { expect, test } from "bun:test";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

// A page like history.$id.tsx is drawn inside history.tsx, so history.tsx has to
// render an <Outlet />. Without one the inner page never shows. Name the file
// history_.$id.tsx when the two pages stand on their own.
function files(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((f) =>
    f.isDirectory() ? files(join(dir, f.name)) : f.name.endsWith(".tsx") ? [join(dir, f.name)] : []);
}

test("every page that holds other pages shows them", () => {
  const hidden: string[] = [];
  for (const file of files("src/routes")) {
    const slash = file.lastIndexOf("/");
    const parts = file.slice(slash + 1).split(".");
    for (let i = parts.length - 2; i > 0; i--) {
      const parent = `${file.slice(0, slash + 1)}${parts.slice(0, i).join(".")}.tsx`;
      if (existsSync(parent) && !readFileSync(parent, "utf8").includes("<Outlet")) hidden.push(file);
    }
  }
  expect(hidden).toEqual([]);
});

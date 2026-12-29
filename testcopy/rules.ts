// Test copy only, while it's built: what the Wizard is told, out of the game's own files, into rules.json.
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import * as G from "../src/game/game-wish";
import { GAME_ASK_WORDS } from "../src/game/game-talk";
import { PIECE_LIBRARY } from "../src/game/pieces";
import { MAX_ABILITIES, SELF } from "../src/game/powers";
import { ASK_WORDS } from "../src/game/talk";
import * as W from "../src/game/wish";

const root = new URL("../src/", import.meta.url).pathname;
const rules = (file: string) => {
  const names = new Set<string>(), title = (n: string) => { const t = n.replace(/-/g, " "); return t[0].toUpperCase() + t.slice(1); };
  for (const d of readdirSync(`${root}assets/looks`)) for (const f of readdirSync(`${root}assets/looks/${d}`)) if (f.endsWith(".webp")) names.add(title(f.replace(".webp", "").replace(/_(white|black)$/, "")));
  for (const f of readdirSync(`${root}assets/sets/emerald`)) { const id = f.replace(/(_(white|black))?\.webp$/, ""); if (PIECE_LIBRARY[id] && id !== "J" && id !== "Y") names.add(PIECE_LIBRARY[id].name); }
  const pictures = [...names].filter((n) => ![...names].some((o) => o !== n && n.startsWith(`${o} `))).join(", ");
  const s = readFileSync(`${root}lib/${file}`, "utf8"), start = "const rules = (pictures: string) => ", i = s.indexOf(`${start}\``) + start.length;
  const env = { pictures, MAX_ABILITIES, SELF, ASK_WORDS, GAME_ASK_WORDS, ...W, ...G };
  return new Function(...Object.keys(env), `return ${s.slice(i, s.indexOf("`;", i) + 1)}`)(...Object.values(env)) as string;
};

const all = Object.fromEntries(["wizard.functions.ts", "game-wizard.functions.ts"].map((f) => [f, rules(f)]));
if (Object.values(all).some((t) => t.length < 5000)) throw new Error("rules are missing");
writeFileSync(process.argv[2], JSON.stringify(all));

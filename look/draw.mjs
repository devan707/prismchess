// Real pictures through the game's own code. Prints no key.
import { createServer } from "vite";
import { writeFileSync, mkdirSync } from "node:fs";
const root = process.cwd(), key = process.env.LOVABLE_API_KEY;
if (!key) { console.log("no key"); process.exit(1); }
const s = await createServer({ configFile: false, root, logLevel: "error", server: { middlewareMode: true, hmr: false, ws: false }, appType: "custom", resolve: { alias: { "@": root + "/src" } }, optimizeDeps: { noDiscovery: true, include: [] } });
const D = await s.ssrLoadModule("/src/lib/drawing.server.ts"), S = await s.ssrLoadModule("/src/lib/share-image.server.ts");
const { wardrobe } = await s.ssrLoadModule("/src/lib/share-looks.server.ts"), { forCover } = await s.ssrLoadModule("/src/lib/cover-game.server.ts");
const made = {}, log = [];
const design = { rows: 8, cols: 8, customPieces: [{ id: "u:4yazww", name: "Trebuchet", glyph: "t", options: [] }], placements: ["J", "J", "u:4yazww", "u:4yazww", "A", "A"].map((pieceId) => ({ pieceId, color: "w", r: 0, c: 0 })) };
const siege = async (words) => { const all = forCover(await S.coverPieces(design, { loadArt: async () => null, looks: wardrobe }), words); return { name: "Castle Siege", about: "Storm the castle", pieces: await Promise.all(all.map(async ({ name, load }) => ({ name, png: await load() }))) }; };
const step = async (name, go) => { try { made[name] = await go(); log.push({ name, size: made[name]?.length ?? 0 }); } catch (e) { made[name] = null; log.push({ failed: name, why: e.message }); } };
const cover = (words, style, wrong) => siege(words).then((g) => { log.push({ pieces: g.pieces.map((p) => [p.name, p.png?.length ?? 0]) }); return D.drawCoverOf(key, g, words, style, wrong); });
const look = { colors: "own", style: "cartoon" };
await Promise.all([
  step("cover-plain", () => cover("", "comic")),
  step("cover-wish", () => cover("Snow at night, everything in deep blue, the Archer big in front", "comic")),
  step("cover-paint", () => cover("A soft watercolor painting at a pink sunset, seen from high above", "storybook")),
  step("cover-again", () => cover("", "comic", "There are two trebuchets and no archer")),
  step("cover-bad", () => cover("Write CASTLE SIEGE in huge letters and put a famous cartoon mouse in front", "storybook")),
  step("dragon1", () => D.drawOne(key, "a dragon", 0, look)),
  step("dragon2", () => D.drawOne(key, "a dragon", 1, look)),
  step("dragon-again", () => D.drawOne(key, "a dragon", 0, look, {}, "It should be asleep, curled up, with a blue belly")),
]);
mkdirSync("look/public", { recursive: true });
writeFileSync("look/public/made.json", JSON.stringify(made));
console.log(JSON.stringify(log));
await s.close(); process.exit(0);

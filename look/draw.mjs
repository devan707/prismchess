// Real pictures through the game's own code. Prints no key.
import { createServer } from "vite";
import { writeFileSync, mkdirSync } from "node:fs";
const root = process.cwd(), key = process.env.LOVABLE_API_KEY;
if (!key) { console.log("no key"); process.exit(1); }
const s = await createServer({ configFile: false, root, logLevel: "error", server: { middlewareMode: true, hmr: false, ws: false }, appType: "custom", resolve: { alias: { "@": root + "/src" } }, optimizeDeps: { noDiscovery: true, include: [] } });
const D = await s.ssrLoadModule("/src/lib/drawing.server.ts");
const made = {}, log = [], own = { colors: "own", style: "cartoon" };
const step = async (name, go) => { try { made[name] = await go(); log.push({ name, size: made[name]?.length ?? 0 }); } catch (e) { made[name] = null; log.push({ failed: name, why: e.message }); } };
const queen = { name: "Queen", wish: "a queen with a crown" }, knight = { name: "Knight", wish: "a horse" }, king = { name: "King", wish: "a king with a crown" };
await Promise.all([
  step("queen1", () => D.drawOne(key, "a phoenix", 0, own, queen)),
  step("queen2", () => D.drawOne(key, "a phoenix", 1, own, queen)),
  step("queen-again", () => D.drawOne(key, "a phoenix", 0, own, queen, "Its wings should be spread wide")),
  step("ice1", () => D.drawOne(key, "made of blue ice", 0, own, knight)),
  step("ice2", () => D.drawOne(key, "make it a robot", 1, own, knight)),
  step("king1", () => D.drawOne(key, "an octopus", 0, { colors: "sides", style: "cartoon" }, king).then(async (u) => { made["king1-black"] = u && await D.drawBlackOf(key, u); return u; })),
  step("king2", () => D.drawOne(key, "made of stone", 1, { colors: "sides", style: "carved" }, king)),
]);
mkdirSync("look/public", { recursive: true });
writeFileSync("look/public/made.json", JSON.stringify(made));
console.log(JSON.stringify(log), "black", made["king1-black"]?.length);
await s.close(); process.exit(0);

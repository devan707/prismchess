// Real pictures and real questions through the game's own code. Prints no key.
import { createServer } from "vite";
import { writeFileSync, mkdirSync } from "node:fs";
const root = process.cwd(); process.env.SUPABASE_SERVICE_ROLE_KEY ||= "only-for-this-test";
const key = process.env.LOVABLE_API_KEY;
const s = await createServer({ configFile: false, root, logLevel: "error", server: { middlewareMode: true, hmr: false, ws: false }, appType: "custom", resolve: { alias: { "@": root + "/src" } }, optimizeDeps: { noDiscovery: true, include: [] } });
const D = await s.ssrLoadModule("/src/lib/drawing.server.ts"), { generateText } = await s.ssrLoadModule("ai"), G = await s.ssrLoadModule("/src/lib/ai-gateway.server.ts");
const cat = { name: "Catapult", wish: "a catapult that throws my pawns" }, pictures = {}, log = [];
const go = (n, ...a) => D.drawOne(key, ...a).then((u) => { pictures[n] = u; if (!u) log.push("no picture: " + n); }, (e) => log.push(n + ": " + e.message));
const drawings = Promise.all([
  go("glass1", "draw it made of glass", 0, { colors: "own", style: "crystal" }, cat), go("glass2", "draw it made of glass", 1, { colors: "own", style: "crystal" }, cat),
  go("plain1", "Catapult", 0, { colors: "own", style: "cartoon" }, cat), go("blue", "make it blue and angry", 0, { colors: "own", style: "cartoon" }, { name: "Hopper", wish: "a frog that jumps over pieces" }),
  go("other", "a purple dragon", 0, { colors: "own", style: "cartoon" }, cat), go("giant", "A stone giant", 0, { colors: "own", style: "carved" }, { name: "Bob", wish: "moves two squares and freezes pieces" }),
]);
const cases = [
  ["-", "Catapult", ...Object.values(cat)], ["-", "draw it made of glass", ...Object.values(cat)], ["-", "a purple dragon", ...Object.values(cat)], ["-", "Swamp Witch", "Swamp Witch", "turns pieces into frogs"],
  ["-", "make it blue", "Hopper", "a frog that jumps over pieces"], ["-", "Zorblax", "Zorblax", "an alien that teleports"], ["-", "Bouncy Ball", "Bouncy Ball", ""], ["-", "Ice Queen", "Ice Queen", "freezes the pieces next to it"],
  ["-", "make it look cooler", "Night Rider", "moves like a knight again and again"], ["-", "Archer", "Archer", ""], ["-", "a robot with big fists", "Bob", "moves two squares"], ["-", "Grandma", "Grandma", "heals pieces"], ["-", "a cat", "", ""],
  ["?", "Bob", "Bob", "moves two squares and freezes pieces"], ["?", "Piece 2", "Piece 2", "moves like a knight, then again"], ["?", "make it look cool", "Zorblax", "moves three squares diagonally"], ["?", "something scary", "", "it can jump over two pieces"], ["?", "Kevin", "Kevin", "blows up when it's taken"], ["?", "red and gold", "XJ9", ""],
];
const ask = async (model, [want, text, name, wish]) => {
  const t = Date.now();
  try {
    const r = await generateText({ model: G.createLovableAiGatewayProvider(key)(model), system: D.ASK_FIRST, prompt: D.askFirstAbout(text, { name, wish }), maxOutputTokens: 1000, ...(model.startsWith("openai") ? { providerOptions: { lovable: { reasoningEffort: "low" } } } : {}), maxRetries: 0, abortSignal: AbortSignal.timeout(20000) });
    const a = D.askedFirst(r.text);
    return [(!!a === (want === "?")) ? "ok " : "NOT", want, text, "/", name, "->", a ? `${a.q} ${a.a.join(" | ")}` : "null" + (r.text.includes("null") ? "" : " RAW " + r.text.slice(0, 200)), Date.now() - t + "ms", JSON.stringify(r.usage?.outputTokens)].join(" ");
  } catch (e) { return "FAILED " + text + ": " + e.message.slice(0, 200); }
};
const questions = {};
for (const m of ["openai/gpt-6-luna", "google/gemini-3-flash-preview"]) questions[m] = await Promise.all(cases.map((c) => ask(m, c)));
await drawings;
mkdirSync("look/public", { recursive: true });
writeFileSync("look/public/made.json", JSON.stringify({ pictures, bob: { q: "What is Bob?", a: ["A stone giant", "An ice wizard", "A snow owl"] } }));
console.log(JSON.stringify({ log, questions }, null, 1));
await s.close(); process.exit(0);

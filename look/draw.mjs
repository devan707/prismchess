// Real pictures and real questions through the game's own code. Prints no key.
import { createServer } from "vite";
import { writeFileSync, mkdirSync } from "node:fs";
const root = process.cwd(); process.env.SUPABASE_SERVICE_ROLE_KEY ||= "only-for-this-test";
const key = process.env.LOVABLE_API_KEY;
const s = await createServer({ configFile: false, root, logLevel: "error", server: { middlewareMode: true, hmr: false, ws: false }, appType: "custom", resolve: { alias: { "@": root + "/src" } }, optimizeDeps: { noDiscovery: true, include: [] } });
const D = await s.ssrLoadModule("/src/lib/drawing.server.ts"), { generateText } = await s.ssrLoadModule("ai"), G = await s.ssrLoadModule("/src/lib/ai-gateway.server.ts");
const cat = { name: "Catapult", wish: "a catapult that throws my pawns" }, pictures = {}, log = [];
const go = (n, ...a) => D.drawOne(key, ...a).then((u) => { pictures[n] = u; if (!u) log.push("no picture: " + n); }, (e) => log.push(n + ": " + e.message));
const own = { colors: "own", style: "cartoon" };
const drawings = Promise.all([
  go("glass1", "just a straight up wheel", 0, own, { name: "Roller", wish: "a wheel that rolls over pawns" }), go("glass2", "a snowball", 0, { colors: "own", style: "crystal" }, { name: "Snowball", wish: "a snowball that gets bigger and freezes pieces" }),
  go("plain1", "Night Train", 0, { colors: "sides", style: "carved" }, { name: "Night Train", wish: "a train that carries my pieces in a straight line" }), go("ball", "make it red", 0, own, { name: "Bouncy Ball", wish: "a ball that bounces off the edges and hits pieces" }),
]);
const cases = [["-", "Roller", "Roller", "a wheel that rolls over pawns"], ["-", "Medusa", "Medusa", "turns pieces to stone"], ["?", "Rex", "Rex", "moves like a rook, takes two"]];
const ask = async (model, [want, text, name, wish]) => {
  const t = Date.now();
  try {
    const r = await generateText({ model: G.createLovableAiGatewayProvider(key)(model), system: D.ASK_FIRST, prompt: D.askFirstAbout(text, { name, wish }), maxOutputTokens: 1000, ...(model.startsWith("openai") ? { providerOptions: { lovable: { reasoningEffort: "low" } } } : {}), maxRetries: 0, abortSignal: AbortSignal.timeout(20000) });
    const a = D.askedFirst(r.text);
    return [(!!a === (want === "?")) ? "ok " : "NOT", want, text, "/", name, "->", a ? `${a.q} ${a.a.join(" | ")}` : "null" + (r.text.includes("null") ? "" : " RAW " + r.text.slice(0, 200)), Date.now() - t + "ms", JSON.stringify(r.usage?.outputTokens)].join(" ");
  } catch (e) { return "FAILED " + text + ": " + e.message.slice(0, 200); }
};
const questions = {};
for (const m of ["openai/gpt-6-luna"]) questions[m] = await Promise.all(cases.map((c) => ask(m, c)));
await drawings;
mkdirSync("look/public", { recursive: true });
writeFileSync("look/public/made.json", JSON.stringify({ pictures, bob: { q: "What is Bob?", a: ["A stone giant", "An ice wizard", "A snow owl"] } }));
console.log(JSON.stringify({ log, questions }, null, 1));
await s.close(); process.exit(0);

// Test copy only. With TRIAL_KEY set, the Wizard's asks go to the real AI, through the live site's door.
import { readFileSync } from "node:fs";
import * as G from "../src/game/game-wish";
import { line, linesOf, plainLine } from "../src/game/sentences";
import * as W from "../src/game/wish";

export const KEY = process.env.TRIAL_KEY ?? "";
const DOOR = "https://www.prismchess.app/api/public/hooks/ai-trial";
/** Picture checks stay pretend, so nothing is spent on them here. */
export const isReal = (body: string) => !!KEY && !body.includes("Check this picture.");
export const real = async (send: typeof fetch, body: string, signal?: AbortSignal | null) => {
  const res = await send(DOOR, { method: "POST", headers: { "content-type": "application/json", "x-trial-key": KEY }, body, signal });
  if (!res.ok) console.log("real AI:", res.status, (await res.clone().text()).slice(0, 200));
  return res;
};

// The same words he gets in the game. rules.ts reads them out of its own files while this is built.
const built = JSON.parse(readFileSync(new URL("./rules.json", import.meta.url), "utf8")) as Record<string, string>;
let trying: Record<string, string> | null = null;
const rules = (file: string) => (trying ?? built)[file];
/** Other words for him to try, out of a commit of the repository, without building this again. */
async function wordsFrom(send: typeof fetch, commit: string | null) {
  trying = null;
  if (!commit || !/^[0-9a-f]{40}$/.test(commit)) return;
  const res = await send(`https://raw.githubusercontent.com/devan707/prismchess/${commit}/testcopy/rules.try.json`);
  if (res.ok) trying = await res.json() as Record<string, string>;
}
const BASE = { name: "My piece", structure: false, lines: [line("own", { far: "2" }), line("attack", { when: "turn", hit: "one", dir: "orth", far: "1-3", often: "1", over: "yes" })] };

async function ask(send: typeof fetch, wish: string): Promise<string> {
  const once = await askOnce(send, wish);
  return once.startsWith("FAILED JSON") || once.startsWith("NOT A GAME") ? `(second try) ${await askOnce(send, wish)}` : once;
}
async function askOnce(send: typeof fetch, wish: string) {
  const game = wish.startsWith("G "), change = wish.startsWith("+ "), text = wish.replace(/^[G+] /, "");
  const user = game ? `The player's wish for a game: ${JSON.stringify(text)}` : `${change ? `The piece now: ${JSON.stringify(BASE)}\n` : ""}The player's wish: ${JSON.stringify(text)}`;
  const from = Date.now();
  try {
    const res = await real(send, JSON.stringify({ model: "google/gemini-3-flash-preview", max_tokens: game ? 3000 : 1200, temperature: 0.3, messages: [{ role: "system", content: rules(game ? "game-wizard.functions.ts" : "wizard.functions.ts") }, { role: "user", content: user }] }), AbortSignal.timeout(60_000));
    if (!res.ok) return `${res.status} ${(await res.text()).slice(0, 200)}`;
    const out = await res.json() as { choices: { message: { content: string } }[]; usage?: unknown }, said = out.choices[0].message.content;
    const raw = JSON.parse(said.slice(said.indexOf("{"), said.lastIndexOf("}") + 1)), took = `${((Date.now() - from) / 1000).toFixed(1)} s`;
    if (game) { const g = G.checkGame(raw); return typeof g === "string" ? `NOT A GAME: ${g}\n${said}` : `${g.name}: ${g.about ?? ""}\n${g.design.rows}x${g.design.cols}, new: ${g.design.customPieces.map((d) => d.name).join(", ") || "none"}\nmissing: ${g.missing ?? "nothing"}\nasks: ${JSON.stringify((raw as { asks?: unknown }).asks ?? []).slice(0, 700)}\nrows: ${JSON.stringify((raw as { rows?: unknown }).rows).slice(0, 200)}\n${g.design.customPieces.map((d) => `${d.name}: ${linesOf(d).lines.map((l) => plainLine(l)).join(" ")}`).join("\n")}\nlooks: ${JSON.stringify(G.looksPicked(raw))}\n${took}`; }
    const s = W.checkSpell(raw, change ? BASE.lines : []);
    return s ? `${s.name ?? ""}${s.structure ? " (structure)" : ""}\n${s.lines.map((l) => plainLine(l)).join("\n")}\nlook: ${s.look ?? "none"}, draw: ${s.draw ?? "no"}, fx: ${JSON.stringify(s.fx ?? {})}\nmissing: ${s.missing ?? "nothing"} (parts ${JSON.stringify((raw as { parts?: unknown }).parts)})\nasks: ${(s.asks ?? []).map((a) => `${a.q} [${a.answers.map((x) => x.say).join(" / ")}]`).join(" | ") || "none"}\n${took}` : `NOT A PIECE\n${said}`;
  } catch (e) { return `FAILED ${(e as Error).message}`; }
}

/** For the maker: a list of wishes, one on each line, and what the real one answers. "+ " changes a piece, "G " is a game. */
export async function askAll(req: Request, send: typeof fetch): Promise<Response> {
  const esc = (t: string) => t.replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[c]!);
  const html = (b: string) => new Response(`<!doctype html><meta name="viewport" content="width=device-width"><meta name="robots" content="noindex"><title>Wishes</title><body style="font:14px system-ui;max-width:60rem;margin:1rem auto">${b}`, { headers: { "content-type": "text/html; charset=utf-8" } });
  if (!KEY) return html("The real AI is off here.");
  if (req.method !== "POST") return html(`<form method="post" action=""><textarea name="w" aria-label="Wishes" rows="20" style="width:100%"></textarea><button>Ask them all</button></form>`);
  const list = String((await req.formData()).get("w") ?? "").split("\n").map((l) => l.trimEnd()).filter(Boolean).slice(0, 60), got: string[] = [];
  let next = 0;
  await wordsFrom(send, new URL(req.url).searchParams.get("from"));
  await Promise.all(Array.from({ length: 6 }, async () => { while (next < list.length) { const i = next++; got[i] = await ask(send, list[i]); } }));
  const which = trying ? "other words" : "built words";
  trying = null;
  return html(`<p>${which}</p>` + list.map((w, i) => `<h3>${i + 1}. ${esc(w)}</h3><pre style="white-space:pre-wrap">${esc(got[i])}</pre>`).join(""));
}

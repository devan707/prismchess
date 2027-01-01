// Server-only. The owner has an NPC write a line again, or tries out how it would talk. Neither ever posts anything.
import type { Design, PieceDef } from "@/game/types";
import { askAi, HE, LOOKS } from "@/lib/ask-ai.server";
import type { BoardPost } from "@/lib/board-post";
import { HOUSE_FACTS, speak, staffNote, withNote, wishWith, type About, type NpcTalk, type Sort, type Talk, type Teaching, type Think } from "@/lib/npc-voice";
import type { Voice } from "@/lib/npc-voices";
import { ASKED_BLACKSMITH, WROTE_GATEKEEPER } from "@/lib/npc-samples";
import { npcById, npcOf, type NpcKey } from "@/lib/npcs";
import { factsFor, memoryOf, npcDb as db, saidUnder, type NpcRow } from "@/lib/npcs.server";
import { withinLimit } from "@/lib/rate-limit.server";
import { blankEmails } from "@/lib/support-words";

/** The owner's own tries in a day, each tap one. They never count toward what the NPCs may ask. */
export const TRIES_A_DAY = 60;
export async function countTry(): Promise<void> {
  if (!(await withinLimit("npc:owner-try", TRIES_A_DAY, 86_400))) throw new Error(`You've used all ${TRIES_A_DAY} tries for today. You can still write the line yourself.`);
}
const voice: Think = (s, p) => askAi(HE, s, p, 600, AbortSignal.timeout(25_000), 0.9);
const check: Think = (s, p) => askAi(LOOKS, s, p, 2000, AbortSignal.timeout(25_000));
/** All owner-requested choices use only the owner's tap limit, never the automatic NPC allowance. */
export const ownerAsk = (model: string, system: string, prompt: string, words: number, temperature?: number) =>
  askAi(model, system, prompt, words, AbortSignal.timeout(25_000), temperature);
const text = (...parts: (string | null | undefined)[]) => blankEmails(parts.filter(Boolean).join("\n")).slice(0, 3000);
const house = `What's true about the game:\n${HOUSE_FACTS.map((f) => `- ${f}`).join("\n")}`;

/** What a waiting line answers, with the facts it was written from. Null when that's gone. */
export async function aboutOf(row: NpcRow): Promise<About | null> {
  const { target_id: id } = row, kind = row.kind as NpcTalk, kept = (await import("@/lib/npc-assign")).spokenFacts(row.facts) ?? undefined;
  const one = async (table: string, columns: string) => (await db.from(table).select(columns).eq("id", id).maybeSingle()).data as Record<string, any> | null;
  if (kind === "topic") {
    const t = await one("forum_topics", "title, body, shared_position, shared_design_name");
    if (!t) return null;
    const { data: said } = await db.from("forum_replies").select("body").eq("topic_id", id).eq("is_hidden", false).order("created_at").limit(6);
    const board = t.shared_position as BoardPost | null;
    const facts = kept ?? (board?.moves?.length ? (await import("@/lib/npc-facts")).boardFacts(board) : t.shared_design_name ? `The game that goes with it: ${t.shared_design_name}.` : undefined);
    return { kind, wrote: text(t.title, t.body), facts, before: (said ?? []).map((r) => blankEmails(r.body).slice(0, 300)) };
  }
  if (kind === "reply" || kind === "comment") {
    const forum = kind === "reply", r = await one(forum ? "forum_replies" : "game_comments", forum ? "body, under" : "body, reply_to");
    if (!r) return null;
    const above = forum ? r.under?.[r.under.length - 1] : r.reply_to;
    const { data: mine } = above ? await db.from(forum ? "forum_replies" : "game_comments").select("body").eq("id", above).maybeSingle() : { data: null };
    return { kind, wrote: text(r.body), before: mine ? [`You: ${mine.body}`] : [], facts: kept };
  }
  if (kind === "game") {
    const g = await one("published_games", "name, description, design");
    if (!g) return null;
    const facts = kept ?? (await import("@/lib/npc-facts")).gameFacts(g.name, blankEmails(g.description ?? ""), g.design as Design);
    return facts ? { kind, wrote: text(g.name, g.description), facts, before: await saidUnder(id, row.npc_id) } : null;
  }
  if (kind === "request") {
    const r = await one("piece_ability_requests", "request_text, details, talk, kind, piece_id");
    if (!r) return null;
    const sent = r.kind === "wish" ? (await import("@/lib/wish-sent")).wishSent(r.request_text, r.details) : null;
    const wrote = wishWith(blankEmails(sent?.wish ?? r.request_text), (r.talk ?? []) as Talk[]);
    if (kept) return { kind, wrote, facts: kept };
    // A question and "it does that already" have no facts of their own. The piece as it is now says the most.
    const { pieceInWords } = await import("@/game/wish-check"), { linesOf } = await import("@/game/sentences");
    const { data: piece } = r.piece_id ? await db.from("custom_pieces").select("name, def").eq("id", r.piece_id).maybeSingle() : { data: null };
    const now = piece ? { name: piece.name as string, ...linesOf(piece.def as PieceDef) } : sent?.piece;
    return { kind, wrote, facts: [...(now ? [`Their piece is called ${JSON.stringify(now.name)}. Now: ${pieceInWords(now)}`] : []), `Checked before, and true: ${JSON.stringify(row.draft)}`, ...(row.why && !staffNote(row.why) ? [row.why] : [])].join("\n") };
  }
  if (kind === "support") {
    const m = await one("support_messages", "message");
    return m && { kind, wrote: text(m.message), facts: kept ?? (await (await import("@/lib/support-about.server")).aboutInWords(id)) };
  }
  const m = await one("dm_messages", "thread_id, body, created_at, sender_id");
  if (!m) return null;
  const { data: said } = await db.from("dm_messages").select("sender_id, body").eq("thread_id", m.thread_id).lt("created_at", m.created_at).order("created_at", { ascending: false }).limit(6);
  const own = kept ?? (await factsFor(npcById(row.npc_id)!, m.sender_id));
  return { kind, wrote: blankEmails(m.body).slice(0, 2000), before: (said ?? []).reverse().map((x) => `${npcById(x.sender_id) ? "You" : "They"}: ${blankEmails(x.body).slice(0, 300)}`), facts: [own, house].filter(Boolean).join("\n") };
}

/** Writes a waiting line again, from what the owner says is off with it. It keeps waiting, whatever comes of it. */
export async function tryAgain(id: string, line: string, note: string): Promise<{ body: string } | { left: string }> {
  const { data } = await db.from("npc_replies").select("*").eq("id", id).eq("status", "waiting").maybeSingle();
  const row = data as NpcRow | null;
  if (!row) throw new Error("Somebody decided that one already.");
  if (row.kind === "update") throw new Error("An update is written by hand.");
  const npc = npcById(row.npc_id)!, about = await aboutOf(row);
  if (!about) return { left: "What it answers is gone." };
  await countTry();
  const said = await speak(npc, about, { ask: voice, check, ...(await memoryOf(npc, id)), redo: { line, note, options: row.options } });
  if (said.left || !said.say) return { left: said.left ?? "Nothing worth saying." };
  if (said.say.toLowerCase() === line.trim().toLowerCase()) return { left: "It came out the same." };
  if (row.options && !said.say.endsWith("?")) return { left: "It has to stay a question." };
  const { data: done, error } = await db.from("npc_replies").update({ body: said.say, why: withNote(row.why, note) }).eq("id", id).eq("status", "waiting").select("id");
  if (error) throw new Error("Couldn't save that. Try again.");
  if (!done?.length) throw new Error("Somebody decided that one already.");
  return { body: said.say };
}

export interface Sample { /** What it answers. */ to: string; by?: string; say: string | null; /** A joke, praise, criticism or a plain remark. */ sort?: Sort; /** Why there's no line. */ left?: string }

/** Three shared games the computer can play, other ones each time. */
async function someGames(): Promise<{ to: string; about: About }[]> {
  const { gameFacts } = await import("@/lib/npc-facts");
  const { data } = await db.from("published_games").select("id").eq("is_hidden", false).order("created_at", { ascending: false }).limit(40);
  const ids = (data ?? []).map((g) => ({ id: g.id as string, at: Math.random() })).sort((a, b) => a.at - b.at), found: { to: string; about: About }[] = [];
  for (const { id } of ids.slice(0, 12)) {
    const { data: g } = await db.from("published_games").select("name, description, design").eq("id", id).maybeSingle();
    let facts: string | null = null;
    // Fewer games than when it's for real, so nobody waits long.
    try { facts = g && gameFacts(g.name, blankEmails(g.description ?? ""), g.design as Design, { ms: 1200 }); } catch { /* One that can't be played. */ }
    if (g && facts) found.push({ to: g.name, about: { kind: "game", wrote: text(g.name, g.description), facts, before: await saidUnder(id, npcOf("jester").id) } });
    if (found.length === 3) break;
  }
  return found;
}

const samples: Record<NpcKey, () => Promise<{ to: string; about: About }[]>> = {
  jester: someGames,
  blacksmith: async () => ASKED_BLACKSMITH.map((wrote) => ({ to: wrote, about: { kind: "support", wrote, facts: house } })),
  gatekeeper: async () => WROTE_GATEKEEPER.map(({ wrote, facts }) => ({ to: wrote, about: { kind: "message", wrote, facts: `${facts}\n${house}` } })),
};

/** Three lines the way it would talk with these words. Nothing of it is kept, posted or counted, apart from the try itself. */
export async function tryOut(key: NpcKey, how: Voice): Promise<Sample[]> {
  await countTry();
  const npc = npcOf(key), [about, memory] = await Promise.all([samples[key](), memoryOf(npc)]);
  const teaching: Teaching = { voice: how, rules: memory.rules };
  return Promise.all(about.map(async ({ to, about: it }): Promise<Sample> => {
    const said = await speak(npc, it, { ask: voice, check, past: memory.past, lessons: memory.lessons, ...teaching }).catch(() => null);
    return !said ? { to, say: null, left: "The AI didn't answer. Try it again." } : said.say ? { to, say: said.say, ...(said.sort ? { sort: said.sort } : {}) } : { to, say: null, left: said.left ?? "Nothing worth saying." };
  }));
}

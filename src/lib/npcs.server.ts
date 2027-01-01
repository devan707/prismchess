// Server-only. What the NPCs do on their own: look for something new, write an answer, and post it
// once its time has come. One small step each round, so it never slows the game down.
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Design, PieceDef } from "@/game/types";
import { FORMER } from "@/lib/former";
import type { Line } from "@/game/sentences";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { askAi, HE, LOOKS } from "@/lib/ask-ai.server";
import type { BoardPost } from "@/lib/board-post";
import { canSortAsk, sortAsk, type OpenAsk, type SortedAsk } from "@/lib/ability-sort";
import { bugCloseReady, bugFixedReply, sortBug, type SortedBug } from "@/lib/bug-sort";
import { closeMark, finishClosing, shouldReopenClose, type CloseRow } from "@/lib/ability-close";
import { ALREADY, alreadyAsk, alreadyDoes, alreadyLine, clarifyAsk, clarifyRules, DOES, ON_THE_LIST, PASSED_ON, AGAIN, againFor, ideasFor, NEW_LOOK, newLookAsk, notesOf, passed, promptFor, readAgain, readClarity, rulesFor, speak, staffNote, triedOf, withNote, wishWith, wrongInUpdate, wrongWith, type About, type Lesson, type NpcKind, type NpcPost, type NpcTalk, type Talk, type Think } from "@/lib/npc-voice";
import { taughtTo, type Taught } from "@/lib/npc-book.server";
import { AWAY_WAITS_HOURS } from "@/lib/desk";
import { FIRST_CHECKED, NPCS, npcById, npcOf, type Npc } from "@/lib/npcs";
import { hasTitle, mayGoAlone } from "@/lib/npc-chat";
import { withinLimit } from "@/lib/rate-limit.server";
import { blankEmails } from "@/lib/support-words";

// The generated types don't know these two tables.
const db = supabaseAdmin as unknown as SupabaseClient;

const MINUTE = 60_000, DAY = 86_400_000;
const ago = (ms: number) => new Date(Date.now() - ms).toISOString();
const between = (a: number, b: number) => (a + Math.random() * (b - a)) * MINUTE;

/** Anything older is left alone, so switching one on doesn't answer last month's posts. */
const NEWS = 3 * DAY;
/** Players and staff go first. */
const LET_OTHERS_FIRST = 10 * MINUTE;
/** One that waits for the staff doesn't write on and on. */
const MOST_WAITING = 5;
/** What one of them says in a day. */
// The Blacksmith has two jobs. The Gatekeeper writes nothing here.
const A_DAY: Record<Npc["key"], number> = { jester: 4, blacksmith: 12, gatekeeper: 0 };
/** What all of them may ask the AI in a day. */
const ASKS_A_DAY = 80;
/** Two of their posts are never closer together than this, in minutes. */
const APART: [number, number] = [25, 80];

export interface NpcRow {
  id: string; npc_id: string; kind: NpcPost; /** Of an update. */ title: string | null; target_id: string; player_id: string | null; draft: string; body: string; liked: boolean; why: string;
  status: "waiting" | "ready" | "posted" | "dropped" | "left"; post_after: string | null; decided_by: string | null; decided_at: string | null; posted_at: string | null; asked_person_at: string | null; created_at: string;
  /** A request can have a question first and an answer later. */
  round: number;
  /** For a question: the answers to tap, and what the player said. */
  options: string[] | null; picked: string | null;
  /** What the owner said was off with it, and the facts it was written from. */
  note?: string | null; facts?: string | null;
  /** Set when this reply's own closing post starts. */
  close_started?: boolean;
  /** Who had it written, in the chat. */
  asked_by?: string | null;
}
/** The game can't do what they asked for yet. `list` is what they want, for whoever builds it. */
interface ForTheList { list: string; unclear?: boolean; /** The staff haven't heard of it yet. */ news?: boolean; say?: string }
/** The piece does it all as it is. */
interface Already { already: string }
/** The game already has this. Point to the card. Not a new request. */
interface Known { known: string }
/** The same new thing is already on the list. */
interface SameAs { same: string; of: string }
/** Nonsense, or it does not fit how pieces work. */
interface NoFit { noFit: string }
/** A complaint, a bug, or something that isn't about a piece. A person looks at it. */
interface ForPerson { person: string; why: string }
/** The game is working, and the report is a misunderstanding. */
interface Explained { explain: string }
/** It isn't clear what they want, so they get a question first. `want` is how it's understood so far. */
interface ToAsk { q: string; options: string[]; want: string }
interface Found { kind: NpcTalk; target: string; player: string; round?: number; about: () => Promise<About | string | ForTheList | ToAsk | Already | Known | SameAs | NoFit | ForPerson | Explained> }

/** Called every few minutes. Posts one that's due, or looks for one thing to answer. */
export async function npcRound(): Promise<void> {
  const { data: on } = await db.from("npcs").select("id").eq("on_duty", true);
  const working = NPCS.filter((n) => on?.some((o) => o.id === n.id));
  if (!working.length) return;
  if (await reopenClosing(working)) return;
  await letOut();
  if (await postDue(working)) return;
  if (!process.env.LOVABLE_API_KEY) return;
  // Somebody who wrote to one of them in private is waiting, so that comes before looking around.
  if (await answerMessage(working)) return;
  if (!(await withinLimit("npc:look", 1, 10 * 60))) return;
  // Another one goes first each time.
  const first = Math.floor(Date.now() / (10 * MINUTE)) % working.length;
  for (const npc of [...working.slice(first), ...working.slice(0, first)]) if (await lookAround(npc)) return;
}

// ── Looking ───────────────────────────────────────────────────────────────

/** Everybody who isn't a player: the staff, and the NPCs themselves. */
async function notPlayers(): Promise<string[]> {
  const { data } = await db.from("user_roles").select("user_id").in("role", ["admin", "moderator"]);
  return [...new Set([...(data ?? []).map((r) => r.user_id as string), ...NPCS.map((n) => n.id), FORMER])];
}
const list = (ids: string[]) => `(${ids.join(",")})`;

/** `only` reads one of them again, however old it is and whoever answered it since. */
async function find(npc: Npc, kind: NpcKind, only?: string): Promise<Found[]> {
  const others = list(await notPlayers()), since = ago(NEWS), until = ago(LET_OTHERS_FIRST);
  const text = (...parts: (string | null | undefined)[]) => blankEmails(parts.filter(Boolean).join("\n")).slice(0, 3000);
  if (kind === "topic") {
    const topics = db.from("forum_topics").select("id, author_id, title, body, shared_position, shared_design_name").is("category", null).eq("is_hidden", false);
    const { data } = await (only ? topics.eq("id", only) : topics.not("author_id", "in", others).gte("created_at", since).lte("created_at", until).lt("reply_count", 4).order("created_at").limit(30));
    return (data ?? []).map((t) => ({
      kind, target: t.id, player: t.author_id, about: async () => {
        const { data: said } = await db.from("forum_replies").select("body, author_id").eq("topic_id", t.id).eq("is_hidden", false).order("created_at").limit(6);
        // A person who works here was faster.
        if (!only && said?.some((r) => others.includes(r.author_id))) return "Somebody from the staff answered it.";
        const board = t.shared_position as BoardPost | null;
        const facts = board?.moves?.length ? (await import("@/lib/npc-facts")).boardFacts(board) : t.shared_design_name ? `The game that goes with it: ${t.shared_design_name}.` : undefined;
        return { kind, wrote: text(t.title, t.body), facts, before: said?.map((r) => blankEmails(r.body).slice(0, 300)) };
      },
    }));
  }
  if (kind === "reply" || kind === "comment") {
    const forum = kind === "reply";
    // What this one said, and who answered it.
    const { data: mine } = await db.from(forum ? "forum_replies" : "game_comments").select("id, body").eq("author_id", npc.id).gte("created_at", since).limit(50);
    if (!mine?.length) return [];
    const ids = mine.map((m) => m.id as string);
    const q = forum ? db.from("forum_replies").select("id, author_id, body, under").overlaps("under", ids) : db.from("game_comments").select("id, author_id, body, reply_to").in("reply_to", ids);
    const { data } = await q.eq("is_hidden", false).not("author_id", "in", others).lte("created_at", until).order("created_at").limit(30);
    return ((data ?? []) as unknown as { id: string; author_id: string; body: string; under?: string[]; reply_to?: string }[]).flatMap((r) => {
      const answered = mine.find((m) => m.id === (forum ? r.under?.[r.under.length - 1] : r.reply_to));
      return answered ? [{ kind, target: r.id, player: r.author_id, about: async () => ({ kind, wrote: text(r.body), before: [`You: ${answered.body}`] }) }] : [];
    });
  }
  if (kind === "game") {
    const games = db.from("published_games").select("id, author_id, name, description, design").eq("is_hidden", false).eq("comments_off", false);
    const { data } = await (only ? games.eq("id", only) : games.not("author_id", "in", others).gte("created_at", since).lte("created_at", until).order("created_at").limit(10));
    return (data ?? []).map((g) => ({
      kind, target: g.id, player: g.author_id, about: async () => {
        const facts = (await import("@/lib/npc-facts")).gameFacts(g.name, blankEmails(g.description ?? ""), g.design as Design);
        return facts ? { kind, wrote: text(g.name, g.description), facts, before: await saidUnder(g.id, npc.id) } : "The computer can't play this one yet.";
      },
    }));
  }
  if (kind === "request") {
    await stopWaiting(npc);
    // Unsorted requests stay reachable, even after the 3 days that keep old posts alone.
    // Old bugs and wishes already handled must not fill the window, or a newer wish is never sorted.
    const { wishSent } = await import("@/lib/wish-sent");
    const found: Found[] = [];
    for (let from = 0; ; from += 30) {
      const { data } = await db.from("piece_ability_requests").select("id, author_id, request_text, piece_id, kind, details, talk, list_unclear").eq("status", "pending").is("admin_note", null)
        .or("piece_id.not.is.null,kind.eq.wish,kind.eq.bug").not("author_id", "in", others).lte("created_at", until).order("created_at").range(from, from + 29);
      const rows = data ?? [];
      if (!rows.length) return found;
      // A wish for a whole game still needs a person when the piece can't be read. A bug is read here.
      const mapped = rows.flatMap((r): Found[] => {
        if (!canSortAsk(r)) return [];
        const talk = (r.talk ?? []) as Talk[], one = { kind, target: r.id, player: r.author_id, round: talk.length };
        if (r.kind === "bug") return [{ ...one, about: async () => fromBug(sortBug({ text: blankEmails(r.request_text), details: r.details, open: await openBugs(r.id), self: r.id })) }];
        // Something new from the builder comes with the piece as it was, and what the Wizard said about it.
        const sent = r.kind === "wish" ? wishSent(r.request_text, r.details) : null;
        // They were asked right there and didn't say, so they aren't asked again.
        const { unsaid } = sent ?? {};
        if (unsaid && !talk.length) return [{ ...one, about: async () => fromSort(sortAsk({ clarity: { do: "list", want: blankEmails(unsaid), near: "", unclear: true }, wish: unsaid, open: await openAsks(r.id), self: r.id })) }];
        if (sent) return [{ ...one, about: () => tryWish(sent.piece, blankEmails(sent.wish), talk, r.id, {
          ...(sent.missing ? { missing: blankEmails(sent.missing) } : {}), ...(sent.offered ? { offered: blankEmails(sent.offered) } : {}),
        }) }];
        if (r.piece_id) return [{ ...one, about: async () => {
          const { data: piece } = await db.from("custom_pieces").select("name, def").eq("id", r.piece_id).maybeSingle();
          if (!piece) return "The piece is gone.";
          const { linesOf } = await import("@/game/sentences");
          return tryWish({ ...linesOf(piece.def as PieceDef), name: piece.name as string }, blankEmails(r.request_text), talk, r.id);
        } }];
        if (r.kind === "wish") return [{ ...one, about: async () => {
          if (!r.list_unclear) {
            try {
              await (await import("@/lib/notify-admins.server")).notifyAdmins({ kind: "ability_request", title: "A piece request needs a look", body: String(r.request_text).slice(0, 400), link: "/admin/reports?tab=abilities", about: r.id });
              await db.from("piece_ability_requests").update({ list_unclear: true }).eq("id", r.id);
            } catch (e) {
              console.warn("[npcs] notice:", (e as Error).message);
            }
          }
          return "The piece that came with this can't be read.";
        } }];
        return [];
      });
      if (mapped.length) {
        const { data: seen } = await db.from("npc_replies").select("target_id, round").eq("kind", "request").in("target_id", mapped.map((f) => f.target));
        found.push(...mapped.filter((f) => !seen?.some((s) => s.target_id === f.target && s.round === (f.round ?? 0))));
      }
      if (found.length || rows.length < 30) return found;
    }
    return found;
  }
  // Only what a player with an account asked. Bugs, accounts and copied work go to a person. What's in the forum too is answered there.
  const { data } = await db.from("support_messages").select("id, user_id, message, support_answers(id)").eq("status", "open").in("topic", ["idea", "other", "feedback"]).is("forum_topic_id", null)
    .not("user_id", "is", null).not("user_id", "in", others).is("reply_key_hash", null).gte("created_at", since).lte("created_at", until).order("created_at").limit(30);
  return (data ?? []).filter((m) => !m.support_answers.length).map((m) => ({ kind, target: m.id, player: m.user_id, about: async () => ({ kind, wrote: text(m.message), facts: await (await import("@/lib/support-about.server")).aboutInWords(m.id) }) }));
}

// ── Private messages ──────────────────────────────────────────────────────

/** The oldest private message to one of them that has no answer yet. False when there's none. A player
 *  gets five a day (the database counts), so this can't run away. */
async function answerMessage(working: Npc[]): Promise<boolean> {
  const ids = working.map((n) => n.id);
  const { data: threads } = await db.from("dm_threads").select("id, user_a, user_b").or(`user_a.in.(${ids.join(",")}),user_b.in.(${ids.join(",")})`)
    .gte("last_message_at", ago(NEWS)).order("last_message_at", { ascending: false }).limit(200);
  if (!threads?.length) return false;
  const { data: said } = await db.from("dm_messages").select("id, thread_id, sender_id, body, created_at").in("thread_id", threads.map((t) => t.id))
    .gte("created_at", ago(NEWS)).order("created_at").limit(1000);
  type Msg = { id: string; thread_id: string; sender_id: string; body: string; created_at: string };
  const all = (said ?? []) as Msg[], last = new Map<string, Msg>();
  for (const m of all) last.set(m.thread_id, m);
  // Only where the player had the last word.
  // An admin is answered at once, in npc-chat.server.ts.
  const { data: bosses } = await db.from("user_roles").select("user_id").eq("role", "admin");
  const open = [...last.values()].filter((m) => !npcById(m.sender_id) && !bosses?.some((b) => b.user_id === m.sender_id)).sort((a, b) => a.created_at.localeCompare(b.created_at));
  if (!open.length) return false;
  const { data: seen } = await db.from("npc_replies").select("target_id").eq("kind", "message").in("target_id", open.map((m) => m.id));
  const next = open.find((m) => !seen?.some((s) => s.target_id === m.id));
  if (!next) return false;
  const thread = threads.find((t) => t.id === next.thread_id)!;
  const npc = npcById(thread.user_a) ?? npcById(thread.user_b);
  if (!npc) return false;
  const before = all.filter((m) => m.thread_id === next.thread_id && m.id !== next.id).slice(-6).map((m) => `${npcById(m.sender_id) ? "You" : "They"}: ${blankEmails(m.body).slice(0, 300)}`);
  await write(npc, {
    kind: "message", target: next.id, player: next.sender_id,
    about: async () => ({ kind: "message", wrote: blankEmails(next.body).slice(0, 2000), before, facts: await factsFor(npc, next.sender_id) }),
  });
  return true;
}

/** What others said under a game, oldest first, so nobody hears the same twice. */
export async function saidUnder(gameId: string, but: string): Promise<string[]> {
  const { data } = await db.from("game_comments").select("body").eq("game_id", gameId).eq("is_hidden", false).neq("author_id", but).order("created_at", { ascending: false }).limit(6);
  return (data ?? []).reverse().map((c) => blankEmails(c.body as string).slice(0, 300));
}

/** What's true about the player who wrote, for the one they wrote to. The Gatekeeper knows what it holds. */
export async function factsFor(npc: Npc, playerId: string): Promise<string | undefined> {
  if (npc.key !== "gatekeeper") return undefined;
  const { data: held } = await db.from("gate_holds").select("kind, target_id, says, fix").eq("maker_id", playerId).eq("status", "held").limit(10);
  if (!held?.length) return "You hold nothing of theirs back right now.";
  const [{ data: pieces }, { data: games }] = await Promise.all([
    db.from("custom_pieces").select("id, name").in("id", held.filter((h) => h.kind === "piece").map((h) => h.target_id)),
    db.from("published_games").select("id, name").in("id", held.filter((h) => h.kind === "game").map((h) => h.target_id)),
  ]);
  const name = (h: { kind: string; target_id: string }) => (h.kind === "piece" ? pieces : games)?.find((x) => x.id === h.target_id)?.name ?? "something";
  return `What you hold back of theirs, and why. It shows again as soon as they save the change, or tap Check again on its page:\n${held.map((h) => `- Their ${h.kind} ${JSON.stringify(name(h))}: ${h.says} ${h.fix}`).join("\n")}`;
}

/** It's one for a person. The player reads a fixed line, and the staff find it with the support messages. */
async function passOn(npc: Npc, messageId: string, playerId: string, why: string): Promise<void> {
  const { data: m } = await db.from("dm_messages").select("thread_id, body").eq("id", messageId).maybeSingle();
  if (!m) return;
  must(await db.from("dm_messages").insert({ thread_id: m.thread_id, sender_id: npc.id, body: PASSED_ON }));
  const { data: ticket } = must(await db.from("support_messages").insert({ user_id: playerId, topic: "other", message: `To ${npc.name}, in a private message: ${String(m.body).slice(0, 2800)}` }).select("id").single());
  // So the Blacksmith doesn't answer what was just handed to a person.
  await db.from("npc_replies").insert({ npc_id: npc.id, kind: "support", target_id: ticket!.id, player_id: playerId, status: "left", why: `It came from a private message, and ${npc.name} passed it on: ${why}`.slice(0, 300) });
  const { bellAboutMessage } = await import("@/lib/player-message.server");
  await bellAboutMessage(playerId, m.thread_id as string, npc.name).catch((e) => console.warn("[npcs] bell:", (e as Error).message));
  const { notifyAdmins } = await import("@/lib/notify-admins.server");
  await notifyAdmins({ kind: "npc_person", title: `${npc.name} passed a private message on to you`, body: String(m.body).slice(0, 300), link: "/admin/reports?tab=support", about: ticket!.id as string })
    .catch((e) => console.warn("[npcs] notice:", (e as Error).message));
}

/** Who doesn't answer a question for a week: it goes on the list the way it was understood, marked unclear. */
async function stopWaiting(npc: Npc): Promise<void> {
  const { data } = await db.from("piece_ability_requests").update({ status: "answered", asked_at: null, list_state: "asked", list_unclear: true })
    .eq("status", "pending").eq("reviewed_by", npc.id).lt("asked_at", ago(7 * DAY)).select("id, list_note, request_text");
  for (const row of data ?? []) {
    await (await import("@/lib/notify-admins.server")).notifyAdmins({ kind: "ability_request", title: "A piece request needs a look", body: String(row.list_note || row.request_text).slice(0, 400), link: "/admin/reports?tab=abilities", about: row.id as string })
      .catch((e) => console.warn("[npcs] notice:", (e as Error).message));
  }
}

/** The same request-state writes the automatic reply makes, so Assign and Send cannot drift. */
export async function applyRequestOutcome(
  target: string,
  it: ForTheList | ToAsk | Already | Known | SameAs | NoFit | ForPerson | Explained | About | string,
): Promise<void> {
  if (typeof it === "string" || "already" in it || "kind" in it) return;
  if ("known" in it) {
    await db.from("piece_ability_requests").update({ status: "answered", list_state: null, list_note: null, list_unclear: false }).eq("id", target);
    return;
  }
  if ("explain" in it) {
    await db.from("piece_ability_requests").update({ status: "answered", list_state: null, list_note: null, list_unclear: false }).eq("id", target);
    return;
  }
  if ("same" in it) {
    await db.from("piece_ability_requests").update({ status: "answered", list_same_as: it.of, list_state: null, list_note: null, list_unclear: false }).eq("id", target);
    return;
  }
  if ("noFit" in it) {
    await db.from("piece_ability_requests").update({ status: "declined", list_state: null, list_note: null, list_unclear: false }).eq("id", target);
    return;
  }
  if ("person" in it) {
    const { data: now } = await db.from("piece_ability_requests").select("list_unclear").eq("id", target).maybeSingle();
    await db.from("piece_ability_requests").update({ list_state: null, list_note: it.why.slice(0, 600), list_unclear: true, list_same_as: null }).eq("id", target);
    if (!now?.list_unclear)
      await (await import("@/lib/notify-admins.server")).notifyAdmins({ kind: "ability_request", title: "A piece request needs a look", body: it.why, link: "/admin/reports?tab=abilities", about: target });
    return;
  }
  if ("list" in it) {
    await db.from("piece_ability_requests").update({ list_state: "asked", list_note: it.list.slice(0, 600), list_unclear: !!it.unclear, list_same_as: null }).eq("id", target);
    if (it.news) await (await import("@/lib/notify-admins.server")).notifyAdmins({ kind: "ability_request", title: "A piece request needs a look", body: it.list, link: "/admin/reports?tab=abilities", about: target });
    return;
  }
  if ("q" in it) {
    await db.from("piece_ability_requests").update({ list_note: it.want.slice(0, 600) }).eq("id", target);
  }
}

/** True when this NPC already wrote the player-facing answer, even if a later step failed. */
export async function answerWentOut(row: NpcRow, npc: Npc): Promise<boolean> {
  if (row.kind === "support") {
    const { data: ticket } = await db.from("support_messages").select("id, support_answers(id, sent_by)").eq("id", row.target_id).maybeSingle();
    return !!ticket?.support_answers?.some((a: { sent_by?: string | null }) => a.sent_by === npc.id);
  }
  if (row.kind === "request") {
    const { data: now } = await db.from("piece_ability_requests").select("admin_note, reviewed_by").eq("id", row.target_id).maybeSingle();
    return !!now?.admin_note && now.reviewed_by === npc.id;
  }
  return false;
}

async function tellPlayer(row: NpcRow, npc: Npc, title: string, path: string, body: string): Promise<void> {
  if (row.player_id) {
    const { data: had } = await db.from("notifications").select("id").eq("user_id", row.player_id).eq("link", path).limit(1);
    if (!had?.length)
      must(await db.from("notifications").insert({ user_id: row.player_id, kind: row.kind === "request" ? "ability_reply" : "support_reply", title, body, link: path }));
  }
  const { emailAnswer } = await import("@/lib/player-message.server");
  const emailed = await emailAnswer({
    subject: title,
    body: `${body}${row.options ? `\n\n${row.options.map((o) => `- ${o}`).join("\n")}\n- Something else\n\nTap your answer on the page below.` : ""}\n\n${npc.name} is an NPC, an automated character who works at Prism Chess. If you'd rather hear from a person, you can say so on the page below.`,
    path,
  }, row.player_id);
  if (emailed === "failed") throw new Error("The email didn't go out.");
}

async function openAsks(except: string): Promise<OpenAsk[]> {
  const out: OpenAsk[] = [];
  for (let from = 0; ; from += 100) {
    const { data, error } = await db.from("piece_ability_requests").select("id, list_note, request_text").in("list_state", ["asked", "building"]).is("list_same_as", null).neq("id", except).order("created_at").range(from, from + 99);
    if (error) throw new Error(error.message);
    const rows = (data ?? []) as { id: string; list_note: string | null; request_text: string }[];
    out.push(...rows.map((r) => ({ id: r.id, note: r.list_note ?? "", asked: r.request_text })));
    if (rows.length < 100) return out;
  }
}

function fromSort(sorted: SortedAsk): ForTheList | ToAsk | Known | SameAs | NoFit | ForPerson {
  if (sorted.do === "known") return { known: sorted.say };
  if (sorted.do === "same") return { same: sorted.say, of: sorted.of };
  if (sorted.do === "no_fit") return { noFit: sorted.say };
  if (sorted.do === "person") return { person: sorted.say, why: sorted.why };
  if (sorted.do === "ask") return { q: sorted.q, options: sorted.options, want: sorted.want };
  return { list: sorted.note, unclear: sorted.do === "devan", news: sorted.notify, say: sorted.say };
}

function fromBug(sorted: SortedBug): Known | SameAs | NoFit | ForPerson | Explained {
  if (sorted.do === "known") return { known: sorted.say };
  if (sorted.do === "explain") return { explain: sorted.say };
  if (sorted.do === "same") return { same: sorted.say, of: sorted.of };
  if (sorted.do === "no_fit") return { noFit: sorted.say };
  return { person: sorted.say, why: sorted.why };
}

async function openBugs(except: string): Promise<OpenAsk[]> {
  const out: OpenAsk[] = [];
  for (let from = 0; ; from += 100) {
    const { data, error } = await db.from("piece_ability_requests").select("id, request_text, list_same_as").eq("kind", "bug").eq("status", "pending").is("list_same_as", null).neq("id", except).order("created_at").range(from, from + 99);
    if (error) throw new Error(error.message);
    const rows = (data ?? []) as { id: string; request_text: string }[];
    out.push(...rows.map((r) => ({ id: r.id, note: r.request_text, asked: r.request_text })));
    if (rows.length < 100) return out;
  }
}

/** After staff mark a real bug fixed, the Blacksmith writes that it is fixed. The line waits for staff okay. */
export async function queueBugFixed(id: string): Promise<void> {
  const { data: row } = await db.from("piece_ability_requests").select("id, kind, author_id, status, list_told_at").eq("id", id).maybeSingle();
  if (!row || !bugCloseReady({ kind: row.kind as string | null, status: row.status as string, list_told_at: (row.list_told_at as string | null) ?? null })) return;
  const npc = npcOf("blacksmith");
  const note = bugFixedReply();
  const { data: reply } = await db.from("npc_replies").select("id").eq("kind", "request").eq("target_id", id).eq("npc_id", npc.id).order("created_at", { ascending: false }).limit(1).maybeSingle();
  const change = { draft: note.body, body: note.body, why: "The bug is fixed.", status: note.status, post_after: null, decided_by: null, decided_at: null, posted_at: null };
  if (reply) await db.from("npc_replies").update(change).eq("id", reply.id);
  else await db.from("npc_replies").insert({ npc_id: npc.id, kind: "request", target_id: id, player_id: row.author_id, round: 1, ...change });
  await tellStaff(npc);
}

/** The Wizard tries the wish on their piece first, so nobody is told that something works when it doesn't.
 *  What he can't make is looked at once more, next to everything the game can do: is it clear what they
 *  want, or does it take a question? */
async function tryWish(piece: { name: string; structure: boolean; lines: Line[] }, wish: string, talk: Talk[] = [], self: string, { missing, offered }: { missing?: string; offered?: string } = {}): Promise<About | string | ForTheList | ToAsk | Already | Known | SameAs | NoFit | ForPerson> {
  const [{ pieceInWords }, { pieceRules }, { pictures }, { makePiece, sayable }] = await Promise.all([
    import("@/game/wish-check"), import("@/lib/wizard-rules"), import("@/lib/pictures.server"), import("@/lib/wizard-make"),
  ]);
  const was = { structure: piece.structure, lines: piece.lines };
  if (!sayable(was.lines)) return "The Wizard can't change this piece.";
  const text = wishWith(wish, talk);
  // They may only be telling what it does. Then there's nothing to change, to ask or to build.
  const does = pieceInWords(was);
  if (!offered && alreadyDoes(await ask(LOOKS, ALREADY, alreadyAsk(text, does), 2000).catch(() => null), does)) return { already: alreadyLine(piece.name) };
  const unsure = async (wizard: string): Promise<ForTheList | ToAsk | Known | SameAs | NoFit | ForPerson> => {
    const { vocabulary } = await import("@/game/wish");
    const taught = await taughtTo("blacksmith");
    const got = readClarity(await ask(LOOKS, clarifyRules(vocabulary(), taught.rules, taught.voice), clarifyAsk(wish.slice(0, 800), { talk, piece: `${JSON.stringify(piece.name)}. ${pieceInWords(was)}`, wizard }), 2000), wish, talk.length);
    return fromSort(sortAsk({ clarity: got, wish, open: await openAsks(self), self }));
  };
  // He tried it a moment ago, and said what's missing. After an answer to a question he tries again.
  if (offered && !talk.length) return unsure(`He offered them this, and they say it isn't what they meant: ${offered}`);
  if (missing && !talk.length) return unsure(`The game can't do this yet: ${missing}`);
  const got = await makePiece({ text, was: { ...was, name: piece.name } }, (p) => ask(HE, pieceRules(pictures()), p, 1200), (s, p) => ask(LOOKS, s, p, 2000));
  const made = got?.made.spell;
  if (!made) return unsure(`The Wizard had no answer to it.${got?.made.say ? ` He said: ${got.made.say}` : ""}`);
  if (made.missing) return unsure(`The game can't do this yet: ${made.missing}`);
  const before = pieceInWords(was), now = pieceInWords(made), looks = [made.look && `a new picture, ${made.look}`, made.draw && `a picture to be drawn: ${made.draw}`, ...Object.entries(made.fx ?? {}).map(([k, v]) => `${k}: ${v}`)].filter(Boolean).join(", ");
  if (before === now && !looks) return unsure("The Wizard changed nothing.");
  return { kind: "request", wrote: text, facts: [`Their piece is called ${JSON.stringify(piece.name)}. Now: ${before}`, `What the Wizard made of their wish: ${now}`, ...(looks ? [`And how it looks or sounds: ${looks}`] : []), ...(got.made.say ? [`He said: ${got.made.say}`] : [])].join("\n") };
}

async function ask(model: string, system: string, prompt: string, words: number, temperature?: number) {
  if (!(await withinLimit("npc:ask", ASKS_A_DAY, 86_400))) throw new Error("The NPCs asked enough for today.");
  return askAi(model, system, prompt, words, AbortSignal.timeout(25_000), temperature);
}

/** What this one said lately, what the staff made of it, and what the owner taught it. `but` is left out. */
export async function memoryOf(npc: Npc, but?: string): Promise<{ past: string[]; lessons: Lesson[] } & Taught> {
  const said = () => db.from("npc_replies").select("id, draft, body, why, note, status, decided_by").eq("npc_id", npc.id).in("status", ["waiting", "ready", "posted", "dropped"])
    .neq("draft", "").not("kind", "in", "(update,new_topic)").order("created_at", { ascending: false });
  // What the staff said about one stays, however long ago it was.
  const [{ data }, { data: told }] = await Promise.all([said().limit(60), said().or("why.like.Staff: %,note.not.is.null").limit(20)]);
  type Row = Pick<NpcRow, "id" | "draft" | "body" | "why" | "note" | "status" | "decided_by">;
  const rows = ((data ?? []) as Row[]).filter((r) => r.id !== but), noted = ((told ?? []) as Row[]).filter((r) => r.id !== but);
  const changed = rows.filter((r) => r.decided_by && (r.status === "dropped" || r.body !== r.draft) && !noted.some((n) => n.id === r.id)).slice(0, 10);
  return {
    ...(await taughtTo(npc.key)),
    past: rows.filter((r) => r.status !== "dropped").slice(0, 12).map((r) => r.body),
    lessons: [...noted, ...changed].map((r) => ({ wrote: r.draft, became: r.status === "dropped" ? null : r.body, note: staffNote(r.why) ?? r.note ?? undefined, open: r.status === "waiting" })),
  };
}

/** How many the staff let through. */
export async function checkedOf(npcId: string): Promise<number> {
  const { count } = await db.from("npc_replies").select("id", { count: "exact", head: true }).eq("npc_id", npcId).not("decided_by", "is", null).is("asked_by", null).neq("kind", "update").in("status", ["ready", "posted"]);
  return count ?? 0;
}

/** Finds one thing this NPC hasn't seen, and writes what it has to say. False when there's nothing. */
export async function lookAround(npc: Npc): Promise<boolean> {
  const [{ count: waiting }, { count: today }] = await Promise.all([
    db.from("npc_replies").select("id", { count: "exact", head: true }).eq("npc_id", npc.id).is("asked_by", null).eq("status", "waiting"),
    db.from("npc_replies").select("id", { count: "exact", head: true }).eq("npc_id", npc.id).is("asked_by", null).in("status", ["waiting", "ready", "posted"]).gte("created_at", ago(DAY)),
  ]);
  if ((waiting ?? 0) >= MOST_WAITING || (today ?? 0) >= A_DAY[npc.key]) return false;
  for (const kind of DOES[npc.key]) {
    const found = await find(npc, kind);
    if (!found.length) continue;
    const [{ data: seen }, { data: blocks }] = await Promise.all([
      db.from("npc_replies").select("target_id, round").eq("kind", kind).in("target_id", found.map((f) => f.target)),
      db.from("blocks").select("blocker_id").eq("blocked_id", npc.id).in("blocker_id", found.map((f) => f.player)),
    ]);
    const next = found.find((f) => !seen?.some((s) => s.target_id === f.target && s.round === (f.round ?? 0)) && !blocks?.some((b) => b.blocker_id === f.player));
    if (!next) continue;
    await write(npc, next);
    return true;
  }
  return false;
}

async function write(npc: Npc, { kind, target, player, round = 0, about }: Found): Promise<void> {
  // The line goes in first, so two rounds at once can't both answer.
  const { data: row, error } = await db.from("npc_replies").insert({ npc_id: npc.id, kind, target_id: target, round, player_id: player, status: "left", why: "Still thinking." }).select("id").single();
  if (error) return;
  const keep = (change: Partial<NpcRow>) => db.from("npc_replies").update(change).eq("id", row.id);
  try {
    const it = await about();
    if (typeof it === "string") { await keep({ why: it }); return; }
    if ("known" in it) {
      await applyRequestOutcome(target, it);
      await keep({ draft: it.known, body: it.known, why: "The game already has this.", status: "ready", post_after: new Date().toISOString() });
      return;
    }
    if ("explain" in it) {
      await applyRequestOutcome(target, it);
      await keep({ draft: it.explain, body: it.explain, why: "The game is working. The report is a misunderstanding.", status: "ready", post_after: new Date().toISOString() });
      return;
    }
    if ("same" in it) {
      await applyRequestOutcome(target, it);
      await keep({ draft: it.same, body: it.same, why: "The same ask is already on the list.", status: "ready", post_after: new Date().toISOString() });
      return;
    }
    if ("noFit" in it) {
      await applyRequestOutcome(target, it);
      await keep({ draft: it.noFit, body: it.noFit, why: "It does not fit how pieces work.", status: "ready", post_after: new Date().toISOString() });
      return;
    }
    if ("person" in it) {
      await applyRequestOutcome(target, it);
      await keep({ draft: it.person, body: it.person, why: `It's one for a person: ${it.why}`.slice(0, 300), status: "ready", post_after: new Date().toISOString() });
      return;
    }
    if ("list" in it) {
      // On the list of what to build, and the player hears so right away. It's a fixed line, so nobody has to read it first.
      const say = it.say ?? ON_THE_LIST;
      await applyRequestOutcome(target, it);
      await keep({ draft: say, body: say, why: `The game can't do this yet: ${it.list}`.slice(0, 300), status: "ready", post_after: new Date().toISOString() });
      return;
    }
    if ("already" in it) {
      const free = (await checkedOf(npc.id)) >= FIRST_CHECKED;
      await keep({ draft: it.already, body: it.already, why: "The piece already does everything they wrote.", status: free ? "ready" : "waiting", ...(free ? { post_after: await nextTurn() } : {}) });
      if (!free) await tellStaff(npc);
      return;
    }
    if ("options" in it) {
      // How it's understood so far, in case they never answer.
      await applyRequestOutcome(target, it);
      const free = (await checkedOf(npc.id)) >= FIRST_CHECKED;
      await keep({ draft: it.q, body: it.q, options: it.options, why: `It isn't clear what they want. So far: ${it.want}`.slice(0, 300), status: free ? "ready" : "waiting", ...(free ? { post_after: await nextTurn() } : {}) });
      if (!free) await tellStaff(npc);
      return;
    }
    // For when the owner has him try again.
    if (it.facts) await keep({ facts: it.facts });
    const voice: Think = (s, p) => ask(HE, s, p, 600, 0.9), check: Think = (s, p) => ask(LOOKS, s, p, 2000);
    const said = await speak(npc, it, { ask: voice, check, ...(await memoryOf(npc)) });
    if (said.left || !said.say) {
      const why = said.left ?? "Nothing worth saying.";
      await keep({ why: kind === "message" ? `Passed on to a person: ${why}`.slice(0, 300) : why });
      if (kind === "message") await passOn(npc, target, player, why);
      return;
    }
    const free = (await checkedOf(npc.id)) >= FIRST_CHECKED;
    // Somebody is waiting in a conversation, so that one goes out at once. The others take turns.
    await keep({ draft: said.say, body: said.say, liked: said.like, why: said.why, status: free ? "ready" : "waiting", ...(free ? { post_after: kind === "message" ? new Date().toISOString() : await nextTurn() } : {}) });
    if (!free) await tellStaff(npc);
  } catch (e) {
    // It didn't get to say anything, so it may look again.
    await db.from("npc_replies").delete().eq("id", row.id);
    throw e;
  }
}

/** The staff said what's wrong with one that waits. He starts over with another idea, and they pick from a few
 *  new lines. They read them before anything goes out. `from` is the line they had in front of them. */
export async function sayAgain(id: string, note: string, from?: string): Promise<string[]> {
  const { data } = await db.from("npc_replies").select("*").eq("id", id).eq("status", "waiting").maybeSingle();
  const row = data as NpcRow | null, npc = row && npcById(row.npc_id);
  if (!row || !npc) throw new Error("That one isn't waiting anymore.");
  if (row.kind === "update" || row.options) throw new Error("This one can't be written again. Change the words yourself.");
  const { countTry, ownerAsk: ask } = await import("@/lib/npc-teach.server");
  await countTry();
  const kind = row.kind as NpcTalk, most = ideasFor(kind), wrote = from?.trim() || row.body;
  // What it's about, including the facts saved with the line. The Wizard doesn't try a wish twice.
  const about = await (await import("@/lib/npc-teach.server")).aboutOf(row)
    ?? { kind, wrote: "", facts: "What you wrote before was checked, so its facts are right. Use only those." };
  const { past, lessons, voice, rules } = await memoryOf(npc, id);
  const notes = [...notesOf(row.why), note.trim()], old = [...new Set([row.draft, row.body, ...triedOf(row.why).flat(), wrote])];
  const asked = [promptFor(about, past), againFor(kind, { wrote, notes, old })].join("\n\n");
  let ideas: string[] = [];
  let genFail: unknown, checkFail: unknown;
  for (let turn = 0; turn < 2 && ideas.length < most; turn++) {
    const more = ideas.length ? `\n\nThese are taken too:\n${ideas.map((i) => `- ${i}`).join("\n")}` : "";
    let raw: unknown;
    try {
      raw = await ask(HE, rulesFor(npc, kind, lessons, { voice, rules }, AGAIN), asked + more, 900, 1);
    } catch (e) {
      genFail = e;
      break;
    }
    const got = readAgain(raw, kind, [...old, ...ideas]);
    if (!got.lines.length) continue;
    // An answer to one player is held to its facts by whoever reads it, as before.
    let fine: string[];
    if (most === 1) fine = got.lines;
    else {
      try {
        fine = passed(await ask(LOOKS, NEW_LOOK, newLookAsk(about, notes, [...old, ...ideas], got.lines), 2000), got.lines, got.small);
      } catch (e) {
        checkFail = e;
        if (ideas.length) break;
        continue;
      }
    }
    // The staff's new choices still pass the same fixed second look as every other AI line.
    const { CHECKER, checkAsk, readCheck } = await import("@/lib/npc-voice");
    const checked: string[] = [];
    for (const say of fine) {
      try {
        if (readCheck(await ask(LOOKS, CHECKER, checkAsk(about, { say, like: false, hand: false, why: "" }), 2000)).ok) checked.push(say);
      } catch (e) { checkFail = e; }
    }
    ideas = [...ideas, ...checked].slice(0, most);
  }
  if (ideas.length) {
    must(await db.from("npc_replies").update({ body: ideas[0], why: withNote(row.why, note, ideas) }).eq("id", id).eq("status", "waiting"));
    return ideas;
  }
  if (checkFail) throw new Error("Couldn't check those lines. Try again, or write it yourself.");
  if (genFail) throw genFail;
  throw new Error(`${npc.name} has nothing better. Write it yourself, or throw it away.`);
}

/** When the next one goes out: a while from now, and well after the last one. Nobody types two answers at once. */
export async function nextTurn(): Promise<string> {
  const [{ data: ready }, { data: posted }] = await Promise.all([
    db.from("npc_replies").select("post_after").eq("status", "ready").order("post_after", { ascending: false }).limit(1),
    db.from("npc_replies").select("posted_at").eq("status", "posted").order("posted_at", { ascending: false }).limit(1),
  ]);
  const last = Math.max(Date.parse(ready?.[0]?.post_after ?? "") || 0, Date.parse(posted?.[0]?.posted_at ?? "") || 0);
  return new Date(Math.max(Date.now() + between(3, 30), last + between(...APART))).toISOString();
}

/** One bell notice for the admins until they've looked. */
async function tellStaff(npc: Npc): Promise<void> {
  const link = "/admin/npcs";
  const { data: admins } = await db.from("user_roles").select("user_id").eq("role", "admin");
  const ids = [...new Set((admins ?? []).map((a) => a.user_id as string))];
  if (!ids.length) return;
  const { data: waiting } = await db.from("notifications").select("user_id").eq("kind", "npc_waiting").is("read_at", null).in("user_id", ids);
  const tell = ids.filter((id) => !waiting?.some((w) => w.user_id === id));
  if (tell.length) await db.from("notifications").insert(tell.map((user_id) => ({ user_id, kind: "npc_waiting", title: `${npc.name} wants to say something`, body: "Have a look before it goes out.", link })));
}

/** A small update for one of them to post in Updates. It always waits for the staff, on /admin/npcs,
 *  and doesn't count toward the first answers they check. */
export async function queueUpdate(npc: Npc, title: string, body: string): Promise<string> {
  const wrong = wrongInUpdate(title, body);
  if (wrong) throw new Error(wrong);
  const { data } = must(await db.from("npc_replies").insert({ npc_id: npc.id, kind: "update", target_id: crypto.randomUUID(), title: title.trim(), draft: body, body, status: "waiting", why: "An update the staff asked for." }).select("id").single());
  await tellStaff(npc);
  return data!.id as string;
}

// ── Posting ───────────────────────────────────────────────────────────────

const must = <T extends { error: { message: string } | null }>(r: T): T => { if (r.error) throw new Error(r.error.message); return r; };

/** A closing reply that didn't finish goes back to the staff. True when one did. */
async function reopenClosing(working: Npc[]): Promise<boolean> {
  for (let from = 0; ; from += 40) {
    const { data } = await db.from("npc_replies").select("id, target_id, status, why, close_started").eq("kind", "request").eq("close_started", true).in("npc_id", working.map((n) => n.id)).in("status", ["left", "posted"]).order("created_at").range(from, from + 39);
    const rows = data ?? [];
    for (const row of rows) {
      const unfinished = await closeUnfinished(row.target_id as string);
      if (!unfinished) continue;
      if (!shouldReopenClose({
        status: row.status as string,
        why: (row.why as string | null) ?? null,
        closeStarted: row.close_started === true,
        unfinished,
      })) continue;
      const { data: opened } = await db.from("npc_replies").update({ status: "waiting", post_after: null, decided_by: null, decided_at: null, posted_at: null }).eq("id", row.id).in("status", ["left", "posted"]).select("id");
      if (opened?.length) return true;
    }
    if (rows.length < 40) return false;
  }
}

async function closeUnfinished(id: string): Promise<boolean> {
  const { data: parent } = must(await db.from("piece_ability_requests").select("id, kind, status, list_state, list_told_at").eq("id", id).maybeSingle());
  if (!parent) return false;
  if (bugCloseReady({ kind: parent.kind as string | null, status: parent.status as string, list_told_at: (parent.list_told_at as string | null) ?? null })) return true;
  if (parent.list_state !== "live" && parent.list_state !== "no_fit") return false;
  if (!parent.list_told_at) return true;
  const { data: attached } = must(await db.from("piece_ability_requests").select("id").eq("list_same_as", id).is("list_told_at", null).limit(1));
  return !!attached?.length;
}

/** The owner is away and said so. What has waited a few hours gets its turn, one each round, the same way as what
 *  they okay themselves. Nothing that says something is built: that's only true once it's published. */
async function letOut(): Promise<void> {
  const { data: alone } = await db.from("npcs").select("id").eq("on_duty", true).gt("alone_until", new Date().toISOString());
  if (!alone?.length) return;
  const { data } = await db.from("npc_replies").select("id, kind, target_id, why, close_started").eq("status", "waiting").in("npc_id", alone.map((n) => n.id)).is("asked_by", null).lt("created_at", ago(AWAY_WAITS_HOURS * 3_600_000)).order("created_at").limit(20);
  for (const row of data ?? []) {
    if (!mayGoAlone(row as Pick<NpcRow, "kind" | "why" | "close_started">)) continue;
    if (row.kind === "request" && await closeUnfinished(row.target_id as string)) continue;
    await db.from("npc_replies").update({ status: "ready", post_after: row.kind === "message" ? new Date().toISOString() : await nextTurn() }).eq("id", row.id).eq("status", "waiting");
    return;
  }
}

/** Posts the one that's been due the longest. True when there was one. */
async function postDue(working: Npc[]): Promise<boolean> {
  const { data } = await db.from("npc_replies").select("*").eq("status", "ready").in("npc_id", working.map((n) => n.id)).lte("post_after", new Date().toISOString()).order("post_after").limit(1);
  const row = data?.[0] as NpcRow | undefined;
  if (!row) return false;
  // Whoever changes the line is the one who posts it.
  // Mark a closing post before it goes out, so a crash can still bring it back to the staff.
  // A failed mark must stop here, so the reply stays ready for another try.
  if (row.kind === "request" && await closeUnfinished(row.target_id)) {
    must(await db.from("npc_replies").update(closeMark()).eq("id", row.id).eq("status", "ready"));
  }
  const { data: mine } = await db.from("npc_replies").update({ status: "posted", posted_at: new Date().toISOString() }).eq("id", row.id).eq("status", "ready").select("id");
  if (!mine?.length) return true;
  const bad = hasTitle(row.kind) ? wrongInUpdate(row.title ?? "", row.body) : wrongWith(row.body, row.kind as NpcTalk, [], true);
  const npc = npcById(row.npc_id)!;
  const gone = bad ?? (await post(row, npc).catch((e) => `It didn't go out: ${(e as Error).message}`));
  if (gone) {
    if (await answerWentOut(row, npc)) await db.from("npc_replies").update({ why: gone }).eq("id", row.id);
    else await db.from("npc_replies").update({ status: "left", posted_at: null, why: gone }).eq("id", row.id);
  }
  return true;
}

/** Null once it's out, or why there's no point any more. */
async function post(row: NpcRow, npc: Npc): Promise<string | null> {
  const { kind, target_id: id, body } = row;
  if (kind === "message") {
    const { data: m } = await db.from("dm_messages").select("thread_id").eq("id", id).maybeSingle();
    if (!m) return "The message is gone.";
    must(await db.from("dm_messages").insert({ thread_id: m.thread_id, sender_id: npc.id, body }));
    const { bellAboutMessage } = await import("@/lib/player-message.server");
    if (row.player_id) await bellAboutMessage(row.player_id, m.thread_id as string, npc.name).catch((e) => console.warn("[npcs] bell:", (e as Error).message));
    return null;
  }
  if (kind === "update") {
    // A new topic in the forum's Updates section, under its own name.
    must(await db.from("forum_topics").insert({ title: row.title, body, author_id: npc.id, category: "updates", update_kind: "update" }));
    return null;
  }
  if (kind === "new_topic") {
    must(await db.from("forum_topics").insert({ title: row.title, body, author_id: npc.id }));
    return null;
  }
  const blocked = async (player: string | null) => {
    if (!player) return false;
    const { data: block } = await db.from("blocks").select("blocker_id").eq("blocker_id", player).eq("blocked_id", npc.id).limit(1);
    return !!block?.length;
  };
  if (row.player_id && kind !== "request" && await blocked(row.player_id)) return "They blocked it.";
  if (kind === "letter") {
    const [user_a, user_b] = [npc.id, id].sort();
    const look = () => db.from("dm_threads").select("id").eq("user_a", user_a).eq("user_b", user_b).maybeSingle();
    const thread = (await look()).data ?? (await db.from("dm_threads").insert({ user_a, user_b }).select("id").maybeSingle()).data ?? (await look()).data;
    if (!thread) return "They can't get a message.";
    must(await db.from("dm_messages").insert({ thread_id: thread.id, sender_id: npc.id, body }));
    const { bellAboutMessage } = await import("@/lib/player-message.server");
    await bellAboutMessage(id, thread.id as string, npc.name).catch((e) => console.warn("[npcs] bell:", (e as Error).message));
    return null;
  }
  if (kind === "topic" || kind === "reply") {
    const { data: above } = kind === "reply" ? await db.from("forum_replies").select("id, topic_id, is_hidden").eq("id", id).maybeSingle() : { data: null };
    const topicId = kind === "topic" ? id : above?.is_hidden ? null : above?.topic_id;
    const { data: topic } = topicId ? await db.from("forum_topics").select("id, is_hidden").eq("id", topicId).maybeSingle() : { data: null };
    if (!topic || topic.is_hidden) return "The post is gone.";
    must(await db.from("forum_replies").insert({ topic_id: topicId, author_id: npc.id, body, ...(above ? { under: [above.id] } : {}) }));
    const { notifyTopic } = await import("@/lib/forum-notices.server");
    await notifyTopic(topicId, npc.id, above?.id).catch((e) => console.warn("[npcs] notice:", (e as Error).message));
    return null;
  }
  if (kind === "game" || kind === "comment") {
    const { data: above } = kind === "comment" ? await db.from("game_comments").select("id, game_id, parent_id, is_hidden").eq("id", id).maybeSingle() : { data: null };
    const gameId = kind === "game" ? id : above?.is_hidden ? null : above?.game_id;
    const { data: game } = gameId ? await db.from("published_games").select("id, is_hidden, comments_off").eq("id", gameId).maybeSingle() : { data: null };
    if (!game || game.is_hidden || game.comments_off) return "The game is gone, or its comments are off.";
    const place = above ? { parent_id: above.parent_id ?? above.id, reply_to: above.id } : { parent_id: null, reply_to: null };
    must(await db.from("game_comments").insert({ game_id: gameId, author_id: npc.id, body, liked_it: row.liked, ...place }));
    const { noticeComment } = await import("@/lib/made-notices.server");
    await noticeComment({ kind: "game", id: gameId }, npc.id, place).catch((e) => console.warn("[npcs] notice:", (e as Error).message));
    return null;
  }
  const at = new Date().toISOString();
  if (kind === "request" && row.options) {
    if (row.player_id && await blocked(row.player_id)) return "They blocked it.";
    // A question. The request stays open and waits for the player, unless a person answered it. One that's
    // on the list already can still be asked about.
    const { data: asked } = await db.from("piece_ability_requests").select("admin_note, reviewed_by").eq("id", id).maybeSingle();
    const alreadyAsked = !!asked?.admin_note && asked.reviewed_by === npc.id && asked.admin_note === body;
    if (!alreadyAsked) {
      const { data: open } = must(await db.from("piece_ability_requests").update({ status: "pending", admin_note: body, asked_at: at, reviewed_by: npc.id, reviewed_at: at, list_state: null, list_unclear: false }).eq("id", id)
        .or("and(status.eq.pending,admin_note.is.null),and(list_state.eq.asked,list_told_at.is.null)").select("id"));
      if (!open?.length) return "Somebody answered it already.";
    }
  } else if (kind === "request") {
    // What was on the list and is built now gets a second answer. Anything else only while nobody answered.
    const { data: request } = must(await db.from("piece_ability_requests").select("id, kind, status, list_state, list_told_at, author_id").eq("id", id).maybeSingle());
    const built = request && ((request.list_state === "live" || request.list_state === "no_fit") || bugCloseReady({ kind: request.kind as string | null, status: request.status as string, list_told_at: (request.list_told_at as string | null) ?? null })) ? request : null;
    const { data: attached } = built && (built.list_state === "live" || built.list_state === "no_fit") ? must(await db.from("piece_ability_requests").select("id, author_id").eq("list_same_as", id).is("list_told_at", null)) : { data: [] as { id: string; author_id: string }[] };
    if (built && (!built.list_told_at || (attached ?? []).length)) {
      const title = `${npc.name} (NPC) answered you`;
      const parent: CloseRow = { id: built.id, author_id: built.author_id, told: !!built.list_told_at };
      const duplicates: CloseRow[] = (attached ?? []).map((other) => ({ id: other.id, author_id: other.author_id, told: false }));
      await finishClosing({
        blocked,
        noticeWritten: async (player, requestId) => {
          const { data } = must(await db.from("notifications").select("id").eq("user_id", player).eq("kind", "ability_reply").contains("metadata", { about: requestId, close: true }).limit(1));
          return !!data?.length;
        },
        writeNotice: async (player, requestId) => {
          must(await db.from("notifications").insert({ user_id: player, kind: "ability_reply", title, body, link: null, metadata: { about: requestId, close: true } }));
        },
        markTold: async (requestId) => {
          const change = requestId === id
            ? { admin_note: body, reviewed_at: at, list_told_at: at }
            : { list_state: built.list_state, admin_note: body, reviewed_at: at, list_told_at: at, status: "answered" };
          must(await db.from("piece_ability_requests").update(change).eq("id", requestId).is("list_told_at", null));
        },
      }, parent, duplicates);
      if (built.author_id && !built.list_told_at && !(await blocked(built.author_id))) {
        const { emailAnswer } = await import("@/lib/player-message.server");
        await emailAnswer({ subject: title, body: `${body}\n\n${npc.name} is an NPC, an automated character who works at Prism Chess. If you'd rather hear from a person, you can say so on the page below.`, path: `/answers/${row.id}` }, built.author_id)
          .catch((e) => console.warn("[npcs] email:", (e as Error).message));
      }
      return null;
    }
    if (row.player_id && await blocked(row.player_id)) return "They blocked it.";
    {
      const { data: now } = await db.from("piece_ability_requests").select("status, list_unclear, list_same_as, admin_note, reviewed_by").eq("id", id).maybeSingle();
      const alreadyWrote = !!now?.admin_note && now.reviewed_by === npc.id && now.admin_note === body;
      if (!alreadyWrote) {
        if (!now || now.admin_note) return "Somebody answered it already.";
        // Known, duplicate, and decline are already closed. A complaint, a bug, or a questionable ask stays waiting.
        const keepOpen = now.status === "pending" && !!now.list_unclear;
        const next = keepOpen ? "pending" : now.status === "pending" ? "answered" : now.status;
        const { data: open } = must(await db.from("piece_ability_requests").update({ status: next, admin_note: body, reviewed_by: npc.id, reviewed_at: at }).eq("id", id).is("admin_note", null).select("id"));
        if (!open?.length) return "Somebody answered it already.";
      }
    }
  } else {
    const { data: ticket } = await db.from("support_messages").select("id, status, support_answers(id, sent_by)").eq("id", id).maybeSingle();
    const alreadyWrote = !!ticket?.support_answers?.some((a: { sent_by?: string | null }) => a.sent_by === npc.id);
    if (!alreadyWrote) {
      if (!ticket || ticket.status !== "open" || ticket.support_answers.length) return "Somebody answered it already.";
      must(await db.from("support_answers").insert({ message_id: id, body, via: "account", sent_by: npc.id }));
      await db.from("support_messages").update({ status: "closed" }).eq("id", id);
    }
  }
  const title = row.options ? `${npc.name} (NPC) has a question about your request` : `${npc.name} (NPC) answered you`, path = `/answers/${row.id}`;
  await tellPlayer(row, npc, title, path, body);
  return null;
}

/** The player answered his question. The request is open again, and he looks at it on his next round.
 *  False when somebody took care of it in the meantime. */
export async function answerQuestion(rowId: string, playerId: string, answer: string): Promise<boolean> {
  const { data } = await db.from("npc_replies").select("*").eq("id", rowId).eq("player_id", playerId).eq("kind", "request").eq("status", "posted").not("options", "is", null).is("picked", null).is("asked_person_at", null).maybeSingle();
  const row = data as NpcRow | null;
  if (!row) return false;
  const said = blankEmails(answer).slice(0, 200);
  const { data: request } = await db.from("piece_ability_requests").select("talk").eq("id", row.target_id).maybeSingle();
  if (!request) return false;
  // Late is fine too, as long as it's only on the list as unclear.
  const { data: open } = must(await db.from("piece_ability_requests").update({
    status: "pending", admin_note: null, asked_at: null, heard_at: new Date().toISOString(), list_state: null, list_unclear: false, talk: [...((request.talk ?? []) as Talk[]), { q: row.body, a: said }],
  }).eq("id", row.target_id).eq("reviewed_by", row.npc_id).or("asked_at.not.is.null,list_unclear.is.true").select("id"));
  if (!open?.length) return false;
  must(await db.from("npc_replies").update({ picked: said }).eq("id", row.id));
  return true;
}

/** They'd rather have a person. It's open again, and the staff hear about it. */
export async function askForPerson(rowId: string, playerId: string): Promise<boolean> {
  const { data } = await db.from("npc_replies").update({ asked_person_at: new Date().toISOString() }).eq("id", rowId).eq("player_id", playerId).eq("status", "posted")
    .in("kind", ["request", "support"]).is("asked_person_at", null).select("id, kind, target_id, npc_id, body");
  const row = data?.[0] as Pick<NpcRow, "kind" | "target_id" | "npc_id" | "body"> | undefined;
  if (!row) return false;
  const request = row.kind === "request";
  await db.from(request ? "piece_ability_requests" : "support_messages").update(request ? { status: "pending", admin_note: null, asked_at: null } : { status: "open" }).eq("id", row.target_id);
  const { notifyAdmins } = await import("@/lib/notify-admins.server");
  await notifyAdmins({
    kind: "npc_person", title: "A player wants a person to answer", body: `${npcById(row.npc_id)?.name} said: ${row.body}`, link: `/admin/reports?tab=${request ? "abilities" : "support"}`, about: row.target_id,
  }).catch((e) => console.warn("[npcs] notice:", (e as Error).message));
  return true;
}

export { db as npcDb };
export { post as deliverNpc, tryWish, fromBug, fromSort, openBugs, openAsks };
export type { ForTheList, ToAsk, Already, Known, SameAs, NoFit, ForPerson, Explained };

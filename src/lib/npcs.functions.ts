import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { pageOf } from "@/lib/post";
import { isPrivate, staffNote, type Learned, triedOf, withNote, wrongInUpdate, wrongWith, type NpcKind, type NpcPost, type Talk } from "@/lib/npc-voice";
import { FIRST_CHECKED, NPCS, npcById, npcOf, type NpcKey } from "@/lib/npcs";
import type { NpcRow } from "@/lib/npcs.server";

type Ctx = { supabase: any; userId: string };
async function onlyAdmins(ctx: Ctx) {
  const { data } = await ctx.supabase.from("user_roles").select("role").eq("user_id", ctx.userId).eq("role", "admin").limit(1);
  if (!data?.length) throw new Error("Admin only");
}

export interface NpcLine {
  id: string;
  npc: NpcKey;
  kind: NpcPost;
  status: NpcRow["status"];
  body: string;
  draft: string;
  liked: boolean;
  why: string;
  /** What the staff said about it. */
  note: string | null;
  /** What it brought after the last note, to pick from. */
  ideas: string[];
  at: string;
  /** When it goes out, or went out. */
  out: string | null;
  asked: boolean;
  /** For a question: the answers the player can tap, and what they said. */
  options: string[] | null;
  picked: string | null;
  /** What it answers, and where that is. */
  about: { by: string | null; title: string | null; text: string; link: string | null } | null;
}
export interface NpcDesk {
  npcs: { key: NpcKey; on: boolean; checked: number; /** What the staff taught it for good. */ learned: Learned }[];
  waiting: NpcLine[];
  /** What's on its way or out, thrown away or left alone, newest first. */
  rest: NpcLine[];
  /** What the Gatekeeper hides now, and its last private notes to makers. */
  gate: GateLine[];
  /** What players asked for that the game can't do yet. Only the staff see it. */
  list: ListLine[];
}
/** One thing on the list of what to build. asked: nobody started. building: being built. live: built, and
 *  the player was or will be told. no_fit: it doesn't fit how pieces work here. */
export interface ListLine { id: string; state: "asked" | "building" | "live" | "no_fit"; asked: string; missing: string; unclear: boolean; talk: Talk[]; piece: string | null; by: string | null; at: string }
/** Something the Gatekeeper hid until it's fixed, or a note it sent about a game that stays shared. */
export interface GateLine { id: string; held: boolean; what: "piece" | "game"; name: string; by: string | null; says: string; fix: string; at: string; link: string | null }

export const readNpcDesk = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<NpcDesk> => {
    await onlyAdmins(context);
    const { checkedOf, learnedBy, npcDb: db } = await import("@/lib/npcs.server");
    const [{ data: on }, checked, learned, waiting, rest] = await Promise.all([
      db.from("npcs").select("id, on_duty"),
      Promise.all(NPCS.map((n) => checkedOf(n.id))),
      Promise.all(NPCS.map((n) => learnedBy(n.id))),
      db.from("npc_replies").select("*").eq("status", "waiting").order("created_at"),
      db.from("npc_replies").select("*").neq("status", "waiting").order("created_at", { ascending: false }).limit(40),
    ]);
    const rows = [...(waiting.data ?? []), ...(rest.data ?? [])] as NpcRow[];
    const about = await whatTheyAnswer(rows);
    const gate = await gateLines();
    const list = await buildList();
    const line = (r: NpcRow): NpcLine => ({
      id: r.id, npc: npcById(r.npc_id)!.key, kind: r.kind, status: r.status, body: r.body, draft: r.draft, liked: r.liked, why: staffNote(r.why) ? "" : r.why, note: staffNote(r.why), ideas: triedOf(r.why).at(-1) ?? [], at: r.created_at,
      out: r.posted_at ?? r.post_after, asked: !!r.asked_person_at, options: r.options, picked: r.picked, about: about.get(r.id) ?? null,
    });
    return {
      npcs: NPCS.map((n, i) => ({ key: n.key, on: !!on?.find((o) => o.id === n.id)?.on_duty, checked: Math.min(checked[i], FIRST_CHECKED), learned: learned[i] })),
      waiting: rows.filter((r) => r.status === "waiting").map(line),
      rest: rows.filter((r) => r.status !== "waiting").map(line),
      gate,
      list,
    };
  });

async function buildList(): Promise<ListLine[]> {
  const { npcDb: db } = await import("@/lib/npcs.server");
  const { data } = await db.from("piece_ability_requests").select("id, list_state, list_note, list_unclear, talk, request_text, created_at, author_id, piece:custom_pieces(name)").not("list_state", "is", null)
    .order("created_at", { ascending: false }).limit(100);
  const rows = (data ?? []) as unknown as { id: string; list_state: ListLine["state"]; list_note: string | null; list_unclear: boolean; talk: Talk[] | null; request_text: string; created_at: string; author_id: string; piece: { name: string } | null }[];
  if (!rows.length) return [];
  const { data: people } = await db.from("profiles").select("id, username, display_name").in("id", [...new Set(rows.map((r) => r.author_id))]);
  const order = { building: 0, asked: 1, live: 2, no_fit: 3 };
  return rows.map((r) => {
    const who = people?.find((p) => p.id === r.author_id);
    return { id: r.id, state: r.list_state, asked: r.request_text.slice(0, 400), missing: r.list_note ?? "", unclear: r.list_unclear, talk: r.talk ?? [], piece: r.piece?.name ?? null, by: who ? (who.display_name ?? who.username) : null, at: r.created_at };
  }).sort((a, b) => order[a.state] - order[b.state]);
}

async function gateLines(): Promise<GateLine[]> {
  const { gateDb: db } = await import("@/lib/gatekeeper.server");
  const [{ data: held }, { data: notes }] = await Promise.all([
    db.from("gate_holds").select("*").eq("status", "held").order("held_at", { ascending: false }).limit(100),
    db.from("gate_holds").select("*").eq("status", "note").eq("code", "one-sided").order("held_at", { ascending: false }).limit(10),
  ]);
  const rows = [...(held ?? []), ...(notes ?? [])] as import("@/lib/gatekeeper.server").GateHold[];
  if (!rows.length) return [];
  const ids = (k: "piece" | "game") => rows.filter((r) => r.kind === k).map((r) => r.target_id);
  const [{ data: pieces }, { data: games }, { data: people }] = await Promise.all([
    db.from("custom_pieces").select("id, name, slug").in("id", ids("piece")),
    db.from("published_games").select("id, name, slug").in("id", ids("game")),
    db.from("profiles").select("id, username, display_name").in("id", [...new Set(rows.flatMap((r) => (r.maker_id ? [r.maker_id] : [])))]),
  ]);
  return rows.map((r) => {
    const it = (r.kind === "piece" ? pieces : games)?.find((x) => x.id === r.target_id), who = people?.find((p) => p.id === r.maker_id);
    return {
      id: r.id, held: r.status === "held", what: r.kind, name: it?.name ?? "Deleted", by: who ? (who.display_name ?? who.username) : null,
      says: r.says, fix: r.fix, at: r.held_at, link: it ? pageOf({ kind: r.kind, slug: it.slug }) : null,
    };
  });
}

/** The staff say it's fine as it is. It shows again, and the Gatekeeper leaves it alone from now on. */
export const putBackGateHold = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ id: z.string().uuid() }).parse(i))
  .handler(async ({ data, context }) => {
    await onlyAdmins(context);
    await (await import("@/lib/gatekeeper.server")).putBackByStaff(data.id, context.userId);
    await context.supabase.rpc("log_admin_action", { _action: "gate.put_back", _target_type: "gate_hold", _target_id: data.id, _details: {} as never });
    return { ok: true };
  });

/** A maker asks the Gatekeeper to look again at something of theirs that it hides. */
export const gateCheckAgain = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ kind: z.enum(["piece", "game"]), id: z.string().uuid() }).parse(i))
  .handler(async ({ data, context }) => {
    const { withinLimit } = await import("@/lib/rate-limit.server");
    if (!(await withinLimit(`gate-check:${context.userId}`, 30, 3600))) throw new Error("That's a lot of checks. Try again in a while.");
    return (await import("@/lib/gatekeeper.server")).checkAgain(data.kind, data.id, context.userId);
  });

async function whatTheyAnswer(rows: NpcRow[]): Promise<Map<string, NpcLine["about"]>> {
  const { npcDb: db } = await import("@/lib/npcs.server");
  const ids = (k: NpcKind) => rows.filter((r) => r.kind === k).map((r) => r.target_id);
  const read = async (k: NpcKind, table: string, columns: string) => (ids(k).length ? (((await db.from(table).select(columns).in("id", ids(k))).data ?? []) as unknown as Record<string, any>[]) : []);
  const [topics, replies, games, comments, requests, support, { data: people }] = await Promise.all([
    read("topic", "forum_topics", "id, title, body"),
    read("reply", "forum_replies", "id, body, topic_id"),
    read("game", "published_games", "id, name, slug, description"),
    read("comment", "game_comments", "id, body, game:published_games(name, slug)"),
    read("request", "piece_ability_requests", "id, request_text, piece:custom_pieces(name)"),
    read("support", "support_messages", "id, message"),
    db.from("profiles").select("id, username, display_name").in("id", [...new Set(rows.flatMap((r) => (r.player_id ? [r.player_id] : [])))]),
  ]);
  const sent = rows.filter((r) => r.kind === "message").map((r) => r.target_id);
  const messages = sent.length ? (((await db.from("dm_messages").select("id, body").in("id", sent)).data ?? []) as { id: string; body: string }[]) : [];
  const page = (g: { slug: string } | null) => (g ? pageOf({ kind: "game", slug: g.slug }) : null);
  const say: Record<NpcKind, (id: string) => { title: string | null; text: string; link: string | null } | null> = {
    topic: (id) => { const t = topics.find((x) => x.id === id); return t ? { title: t.title, text: t.body, link: `/forum/${id}` } : null; },
    reply: (id) => { const r = replies.find((x) => x.id === id); return r ? { title: null, text: r.body, link: `/forum/${r.topic_id}` } : null; },
    game: (id) => { const g = games.find((x) => x.id === id); return g ? { title: g.name, text: g.description ?? "", link: page(g as never) } : null; },
    comment: (id) => { const c = comments.find((x) => x.id === id); return c ? { title: c.game?.name ?? null, text: c.body, link: page(c.game) } : null; },
    request: (id) => { const r = requests.find((x) => x.id === id); return r ? { title: r.piece?.name ?? null, text: r.request_text, link: "/admin/reports?tab=abilities" } : null; },
    support: (id) => { const m = support.find((x) => x.id === id); return m ? { title: null, text: m.message, link: "/admin/reports?tab=support" } : null; },
  };
  return new Map(rows.map((r) => {
    if (r.kind === "update") return [r.id, { title: r.title, text: "", link: null, by: null }];
    if (r.kind === "message") { const m = messages.find((x) => x.id === r.target_id), w = people?.find((p) => p.id === r.player_id); return [r.id, m ? { title: null, text: String(m.body).slice(0, 600), link: null, by: w ? (w.display_name ?? w.username) : null } : null]; }
    const it = say[r.kind](r.target_id), who = people?.find((p) => p.id === r.player_id);
    return [r.id, it && { ...it, text: it.text.slice(0, 600), by: who ? (who.display_name ?? who.username) : null }];
  }));
}

export const switchNpc = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ key: z.enum(["blacksmith", "jester", "gatekeeper"]), on: z.boolean() }).parse(i))
  .handler(async ({ data, context }) => {
    await onlyAdmins(context);
    const { npcDb: db } = await import("@/lib/npcs.server");
    const { error } = await db.from("npcs").update({ on_duty: data.on }).eq("key", data.key);
    if (error) throw new Error("Couldn't change that. Try again.");
    await context.supabase.rpc("log_admin_action", { _action: data.on ? "npc.on" : "npc.off", _target_type: "npc", _target_id: NPCS.find((n) => n.key === data.key)!.id, _details: {} as never });
    return { ok: true };
  });

/** The staff let it out, maybe in other words, or throw it away. It goes out a little later, never two at once. */
export const decideNpc = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ id: z.string().uuid(), body: z.string().trim().max(1000), post: z.boolean(), note: z.string().trim().max(300).optional() }).parse(i))
  .handler(async ({ data, context }) => {
    await onlyAdmins(context);
    const { npcDb: db, nextTurn } = await import("@/lib/npcs.server");
    const { data: row } = await db.from("npc_replies").select("kind, title, why").eq("id", data.id).maybeSingle();
    if (!row) throw new Error("That one is gone.");
    const wrong = data.post && (row.kind === "update" ? wrongInUpdate(row.title ?? "", data.body) : wrongWith(data.body, row.kind, [], true));
    if (wrong) throw new Error(wrong);
    const { data: done, error } = await db.from("npc_replies").update({
      // An answer in a conversation goes out at once. The others take turns.
      ...(data.post ? { status: "ready", body: data.body, post_after: row.kind === "message" ? new Date().toISOString() : await nextTurn() } : { status: "dropped" }),
      decided_by: context.userId, decided_at: new Date().toISOString(), ...(data.note ? { why: withNote(row.why, data.note) } : {}),
    }).eq("id", data.id).eq("status", "waiting").select("post_after");
    if (error) throw new Error("Couldn't save that. Try again.");
    if (!done?.length) throw new Error("Somebody decided that one already.");
    return { out: (done[0].post_after as string | null) ?? null };
  });

/** The staff say what's wrong with one that waits, and get new lines to pick from at once. */
export const retryNpc = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ id: z.string().uuid(), note: z.string().trim().min(2, "Say what's wrong first.").max(300), from: z.string().trim().max(1000).optional() }).parse(i))
  .handler(async ({ data, context }) => {
    await onlyAdmins(context);
    return { ideas: await (await import("@/lib/npcs.server")).sayAgain(data.id, data.note, data.from) };
  });

/** Something to remember about one that's decided already. It changes what comes next, not this one. */
export const noteNpc = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ id: z.string().uuid(), note: z.string().trim().min(2).max(300) }).parse(i))
  .handler(async ({ data, context }) => {
    await onlyAdmins(context);
    const { npcDb: db } = await import("@/lib/npcs.server");
    const { data: row } = await db.from("npc_replies").select("why").eq("id", data.id).neq("draft", "").maybeSingle();
    if (!row) throw new Error("That one is gone.");
    const { error } = await db.from("npc_replies").update({ why: withNote(row.why, data.note) }).eq("id", data.id);
    if (error) throw new Error("Couldn't save that. Try again.");
    return { ok: true };
  });

/** Takes one back that hasn't gone out yet. */
export const holdNpc = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ id: z.string().uuid() }).parse(i))
  .handler(async ({ data, context }) => {
    await onlyAdmins(context);
    const { npcDb: db } = await import("@/lib/npcs.server");
    const { data: done } = await db.from("npc_replies").update({ status: "waiting", post_after: null, decided_by: null, decided_at: null }).eq("id", data.id).eq("status", "ready").select("id");
    if (!done?.length) throw new Error("It's out already.");
    return { ok: true };
  });

/** Teaches one of them something for good: a rule for everything it writes, or a line of its own that was funny. */
export const teachNpc = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ id: z.string().uuid(), rule: z.string().trim().min(2).max(300).optional(), funny: z.string().trim().min(2).max(300).optional() }).parse(i))
  .handler(async ({ data, context }) => {
    await onlyAdmins(context);
    const { learn, npcDb: db } = await import("@/lib/npcs.server");
    const { data: row } = await db.from("npc_replies").select("*").eq("id", data.id).maybeSingle();
    if (!row) throw new Error("That one is gone.");
    const about = data.funny ? (await whatTheyAnswer([row as NpcRow])).get(data.id) : null;
    await learn(row.npc_id, { rule: data.rule?.replace(/\s+/g, " "), ...(data.funny ? { funny: { about: [about?.title, about?.text].filter(Boolean).join(", ").replace(/\s+/g, " ").slice(0, 160) || "A post", line: data.funny } } : {}) });
    return { ok: true };
  });

/** Takes a rule or a line out again. */
export const unteachNpc = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ key: z.enum(["blacksmith", "jester", "gatekeeper"]), words: z.string().max(400) }).parse(i))
  .handler(async ({ data, context }) => {
    await onlyAdmins(context);
    await (await import("@/lib/npcs.server")).unlearn(npcOf(data.key).id, data.words);
    return { ok: true };
  });

// ── What a player sees ────────────────────────────────────────────────────

export interface NpcAnswer {
  npc: NpcKey; asked: string; body: string; at: string; person: boolean;
  /** It's a question: the answers to tap, and what they said if they did. */
  options: string[] | null; picked: string | null;
}

/** An NPC's answer to this player's own request or support message. */
export const readNpcAnswer = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ id: z.string().max(80) }).parse(i))
  .handler(async ({ data, context }): Promise<NpcAnswer | null> => {
    if (!z.string().uuid().safeParse(data.id).success) return null;
    const { npcDb: db } = await import("@/lib/npcs.server");
    const { data: row } = await db.from("npc_replies").select("*").eq("id", data.id).eq("player_id", context.userId).eq("status", "posted").maybeSingle();
    const r = row as NpcRow | null;
    if (!r || r.kind === "update" || !isPrivate(r.kind)) return null;
    const request = r.kind === "request";
    const { data: asked } = await db.from(request ? "piece_ability_requests" : "support_messages").select(request ? "text:request_text" : "text:message").eq("id", r.target_id).maybeSingle();
    return { npc: npcById(r.npc_id)!.key, asked: (asked as unknown as { text: string } | null)?.text ?? "", body: r.body, at: r.posted_at!, person: !!r.asked_person_at, options: r.options, picked: r.picked };
  });

/** The player's answer to a question about their request. It doesn't count as a new request. */
export const answerNpcQuestion = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ id: z.string().uuid(), answer: z.string().trim().min(1).max(200) }).parse(i))
  .handler(async ({ data, context }) => ({ ok: await (await import("@/lib/npcs.server")).answerQuestion(data.id, context.userId, data.answer) }));

export const askPerson = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ id: z.string().uuid() }).parse(i))
  .handler(async ({ data, context }) => ({ ok: await (await import("@/lib/npcs.server")).askForPerson(data.id, context.userId) }));

export interface NpcTaste { played: number; liked: { name: string; slug: string }[] }

/** For an NPC's page: how many shared games it played, and the ones it liked. */
export const readNpcTaste = createServerFn({ method: "GET" })
  .inputValidator((i: unknown) => z.object({ key: z.enum(["blacksmith", "jester", "gatekeeper"]) }).parse(i))
  .handler(async ({ data }): Promise<NpcTaste> => {
    const { npcDb: db } = await import("@/lib/npcs.server");
    const id = npcOf(data.key).id;
    const [{ count }, { data: liked }] = await Promise.all([
      db.from("game_comments").select("id", { count: "exact", head: true }).eq("author_id", id).is("parent_id", null).eq("is_hidden", false),
      db.from("game_comments").select("game:published_games!inner(name, slug, is_hidden)").eq("author_id", id).eq("liked_it", true).eq("is_hidden", false).eq("game.is_hidden", false)
        .order("created_at", { ascending: false }).limit(6),
    ]);
    return { played: count ?? 0, liked: ((liked ?? []) as unknown as { game: { name: string; slug: string } }[]).map(({ game }) => ({ name: game.name, slug: game.slug })) };
  });

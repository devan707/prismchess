// Server-only. Staff assign one ticket or request to the Blacksmith. Assign writes a draft and never
// sends it. Send uses the same NPC answer path players already get.
import type { PieceDef } from "@/game/types";
import { askAi, HE, LOOKS } from "@/lib/ask-ai.server";
import { canSortAsk, sortAsk } from "@/lib/ability-sort";
import { bugCloseReady, sortBug } from "@/lib/bug-sort";
import {
  askedPlainly,
  bugIsFixed,
  draftFailed,
  handedOff,
  hasAssignOutcome,
  keepBugHonest,
  looksLikeBug,
  missingAi,
  packAssignOutcome,
  personLine,
  questionFor,
  readAssignOutcome,
  tooUnclear,
} from "@/lib/npc-assign";
import { speak, wishWith, wrongWith, type About, type Talk, type Think } from "@/lib/npc-voice";
import { npcOf } from "@/lib/npcs";
import {
  answerWentOut,
  applyRequestOutcome,
  deliverNpc,
  fromBug,
  fromSort,
  memoryOf,
  npcDb as db,
  openAsks,
  openBugs,
  tryWish,
  type Already,
  type Explained,
  type ForPerson,
  type Known,
  type NoFit,
  type NpcRow,
  type SameAs,
  type ToAsk,
} from "@/lib/npcs.server";
import { blankEmails } from "@/lib/support-words";
import { wishSent } from "@/lib/wish-sent";

type RequestOutcome =
  | Known
  | SameAs
  | NoFit
  | ForPerson
  | Explained
  | ToAsk
  | { list: string; unclear?: boolean; news?: boolean; say?: string }
  | Already;

export interface AssignedDraft {
  id: string;
  npc: "blacksmith";
  asked: string;
  reply: string;
  why: string;
  status: NpcRow["status"];
  existing: boolean;
  posted: boolean;
  options: string[] | null;
}

const npc = () => npcOf("blacksmith");
const text = (...parts: (string | null | undefined)[]) =>
  blankEmails(parts.filter(Boolean).join("\n")).slice(0, 3000);

function asDraft(row: NpcRow, asked: string, existing: boolean): AssignedDraft {
  const reply = (row.body || row.draft || "").trim();
  return {
    id: row.id,
    npc: "blacksmith",
    asked: askedPlainly(asked),
    reply,
    why: row.why,
    status: row.status,
    existing,
    posted: row.status === "posted",
    options: row.options,
  };
}

async function latestReply(kind: "support" | "request", id: string): Promise<NpcRow | null> {
  const { data } = await db
    .from("npc_replies")
    .select("*")
    .eq("kind", kind)
    .eq("target_id", id)
    .order("created_at", { ascending: false })
    .limit(8);
  return ((data ?? []) as NpcRow[])[0] ?? null;
}

function usable(row: NpcRow | null): row is NpcRow {
  if (!row) return false;
  if (row.status === "dropped") return false;
  return !!(row.body || row.draft).trim();
}

async function saveDraft(
  kind: "support" | "request",
  target: string,
  player: string | null,
  asked: string,
  reply: string,
  why: string,
  extra: { options?: string[] | null; round?: number; facts?: string | null } = {},
): Promise<AssignedDraft> {
  const existing = await latestReply(kind, target);
  const change = {
    draft: reply,
    body: reply,
    why: why.slice(0, 300),
    status: "waiting" as const,
    post_after: null,
    decided_by: null,
    decided_at: null,
    posted_at: null,
    options: extra.options ?? null,
    facts: extra.facts ?? null,
  };
  const sameRound = extra.round == null || (existing?.round ?? 0) === extra.round;
  if (existing && sameRound && (existing.status === "waiting" || existing.status === "ready" || existing.status === "left")) {
    const { data, error } = await db
      .from("npc_replies")
      .update(change)
      .eq("id", existing.id)
      .in("status", ["waiting", "ready", "left"])
      .select("*")
      .maybeSingle();
    if (error || !data) throw new Error(draftFailed());
    return asDraft(data as NpcRow, asked, false);
  }
  if (existing && sameRound && existing.status === "posted") throw new Error(draftFailed());
  const round = extra.round ?? (existing ? (existing.round ?? 0) + 1 : 0);
  const { data, error } = await db
    .from("npc_replies")
    .insert({
      npc_id: npc().id,
      kind,
      target_id: target,
      player_id: player,
      round,
      ...change,
    })
    .select("*")
    .maybeSingle();
  if (error || !data) {
    const again = await latestReply(kind, target);
    if (usable(again)) return asDraft(again, asked, true);
    throw new Error(draftFailed());
  }
  return asDraft(data as NpcRow, asked, false);
}

async function speakDraft(about: About, bug: boolean): Promise<{ reply: string; why: string }> {
  if (!process.env.LOVABLE_API_KEY) throw new Error(missingAi());
  const voice: Think = (s, p) => askAi(HE, s, p, 600, AbortSignal.timeout(25_000), 0.9);
  const check: Think = (s, p) => askAi(LOOKS, s, p, 2000, AbortSignal.timeout(25_000));
  const said = await speak(npc(), about, { ask: voice, check, ...(await memoryOf(npc())) });
  if (said.left || !said.say) return { reply: bug ? handedOff(true) : personLine(false), why: said.left ?? "Nothing worth saying." };
  return { reply: said.say, why: said.why };
}

async function draftSupport(id: string): Promise<AssignedDraft> {
  const { data: m } = await db
    .from("support_messages")
    .select("id, user_id, topic, message, status, support_answers(id)")
    .eq("id", id)
    .maybeSingle();
  if (!m) throw new Error("That message is gone.");
  if (m.status !== "open") throw new Error("This ticket is closed. You can still type a reply.");
  if (m.support_answers?.length) throw new Error("This ticket already has an answer. You can still type a reply.");
  const asked = text(m.message);
  const had = await latestReply("support", id);
  if (usable(had)) return asDraft(had, asked, true);

  const bug = looksLikeBug(null, m.topic);
  let reply: string, why: string, options: string[] | null = null, facts: string | undefined;
  if (bug) {
    const about = await (await import("@/lib/support-about.server")).readAbout(id).catch(() => null);
    const details = about?.game?.design
      ? { design: about.game.design, moves: [], ...(about.piece ? { piece: about.piece.def } : {}) }
      : about?.piece
        ? { piece: about.piece.def }
        : null;
    const sorted = sortBug({ text: asked, details, open: [], self: id });
    reply = keepBugHonest(sorted.say, false);
    why = sorted.do === "person" ? `It's a bug: ${sorted.why}` : `It's a bug. ${sorted.do}`;
  } else if (tooUnclear(asked)) {
    reply = questionFor("support");
    why = "It isn't clear what they want.";
  } else {
    facts = await (await import("@/lib/support-about.server")).aboutInWords(id).catch(() => undefined);
    const said = await speakDraft({ kind: "support", wrote: asked, facts }, false);
    reply = said.reply || personLine(false);
    why = said.why;
  }
  return saveDraft("support", id, m.user_id, asked, reply, why, { options, facts });
}

async function aboutRequest(r: {
  id: string;
  request_text: string;
  piece_id: string | null;
  kind: string | null;
  details: unknown;
  talk: Talk[] | null;
}): Promise<{ reply: string; why: string; options?: string[] | null; facts?: string; outcome?: RequestOutcome | null }> {
  const talk = (r.talk ?? []) as Talk[];
  const asked = text(r.request_text);
  if (r.kind === "bug") {
    const sorted = sortBug({
      text: asked,
      details: r.details,
      open: await openBugs(r.id),
      self: r.id,
    });
    const it = fromBug(sorted);
    const say = "known" in it ? it.known : "explain" in it ? it.explain : "same" in it ? it.same : "noFit" in it ? it.noFit : it.person;
    return { reply: say, why: sorted.do === "person" ? `It's a bug: ${sorted.why}` : `It's a bug. ${sorted.do}`, outcome: it };
  }
  if (!canSortAsk(r) && tooUnclear(asked)) return { reply: questionFor("request"), why: "It isn't clear what they want." };

  const sent = r.kind === "wish" ? wishSent(r.request_text, r.details) : null;
  if (sent?.unsaid && !talk.length) {
    const sorted = sortAsk({
      clarity: { do: "list", want: blankEmails(sent.unsaid), near: "", unclear: true },
      wish: sent.unsaid,
      open: await openAsks(r.id),
      self: r.id,
    });
    const it = fromSort(sorted);
    return { ...replyFromSort(it), outcome: it };
  }
  if (sent) {
    if (!process.env.LOVABLE_API_KEY) throw new Error(missingAi());
    return replyFromWish(
      await tryWish(sent.piece, blankEmails(sent.wish), talk, r.id, {
        ...(sent.missing ? { missing: blankEmails(sent.missing) } : {}),
        ...(sent.offered ? { offered: blankEmails(sent.offered) } : {}),
      }),
      asked,
    );
  }
  if (r.piece_id) {
    const { data: piece } = await db.from("custom_pieces").select("name, def").eq("id", r.piece_id).maybeSingle();
    if (!piece) return { reply: personLine(false), why: "The piece is gone." };
    if (!process.env.LOVABLE_API_KEY) throw new Error(missingAi());
    const { linesOf } = await import("@/game/sentences");
    return replyFromWish(
      await tryWish({ ...linesOf(piece.def as PieceDef), name: piece.name as string }, asked, talk, r.id),
      asked,
    );
  }
  if (r.kind === "wish") return { reply: personLine(false), why: "The piece that came with this can't be read." };
  if (tooUnclear(asked)) return { reply: questionFor("request"), why: "It isn't clear what they want." };
  if (!process.env.LOVABLE_API_KEY) throw new Error(missingAi());
  const said = await speakDraft({ kind: "request", wrote: wishWith(asked, talk) }, false);
  return { reply: said.reply || personLine(false), why: said.why };
}

function replyFromSort(
  it: ReturnType<typeof fromSort>,
): { reply: string; why: string; options?: string[] | null; outcome: RequestOutcome } {
  if ("known" in it) return { reply: it.known, why: "The game already has this.", outcome: it };
  if ("same" in it) return { reply: it.same, why: "The same ask is already on the list.", outcome: it };
  if ("noFit" in it) return { reply: it.noFit, why: "It does not fit how pieces work.", outcome: it };
  if ("person" in it) return { reply: it.person, why: `It's one for a person: ${it.why}`, outcome: it };
  if ("q" in it) return { reply: it.q, why: `It isn't clear what they want. So far: ${it.want}`, options: it.options, outcome: it };
  return { reply: it.say ?? personLine(false), why: `The game can't do this yet: ${it.list}`, outcome: it };
}

async function replyFromWish(
  it: Awaited<ReturnType<typeof tryWish>>,
  asked: string,
): Promise<{ reply: string; why: string; options?: string[] | null; facts?: string; outcome?: RequestOutcome | null }> {
  if (typeof it === "string") return { reply: personLine(false), why: it };
  if ("known" in it || "same" in it || "noFit" in it || "person" in it || "q" in it || "list" in it)
    return replyFromSort(it as ReturnType<typeof fromSort>);
  if ("already" in it) return { reply: it.already, why: "The piece already does everything they wrote.", outcome: it };
  const about: About = "kind" in it && "wrote" in it ? it : { kind: "request", wrote: asked };
  const said = await speakDraft(about, false);
  return { reply: said.reply || personLine(false), why: said.why, facts: "facts" in about ? about.facts : undefined };
}

async function draftRequest(id: string): Promise<AssignedDraft> {
  const { data: r } = await db
    .from("piece_ability_requests")
    .select("id, author_id, request_text, piece_id, kind, details, talk, status, admin_note, list_state, list_told_at")
    .eq("id", id)
    .maybeSingle();
  if (!r) throw new Error("That request is gone.");
  const asked = text(r.request_text);
  const round = ((r.talk ?? []) as Talk[]).length;
  const had = await latestReply("request", id);
  if (usable(had) && (had.round ?? 0) === round) {
    const reply = keepBugHonest(had.body || had.draft, bugIsFixed(r) || bugCloseReady({ kind: r.kind, status: r.status, list_told_at: r.list_told_at }));
    return asDraft({ ...had, body: reply, draft: reply }, asked, true);
  }
  const made = await aboutRequest(r as never);
  const bug = looksLikeBug(r.kind);
  const fixed = bugIsFixed(r) || bugCloseReady({ kind: r.kind, status: r.status, list_told_at: r.list_told_at });
  const reply = bug ? keepBugHonest(made.reply, fixed) : made.reply;
  return saveDraft("request", id, r.author_id, asked, reply, made.why, {
    options: made.options,
    facts: packAssignOutcome(made.facts, made.outcome ?? null),
    round,
  });
}

/** Writes a draft, or returns the one already there. Never sends. */
export async function draftAssigned(kind: "support" | "request", id: string): Promise<AssignedDraft> {
  return kind === "support" ? draftSupport(id) : draftRequest(id);
}

/** Sends the draft as the Blacksmith, on the same path players already read. */
export async function sendAssigned(replyId: string, body: string, staffId: string): Promise<AssignedDraft> {
  const say = body.replace(/\s+/g, " ").trim();
  const { data } = await db.from("npc_replies").select("*").eq("id", replyId).maybeSingle();
  const row = data as NpcRow | null;
  if (!row || (row.kind !== "support" && row.kind !== "request")) throw new Error("That draft is gone.");
  if (row.npc_id !== npc().id) throw new Error("That draft isn't from the Blacksmith.");
  const retrying = row.status === "posted";
  if (!retrying && row.status !== "waiting" && row.status !== "ready" && row.status !== "left")
    throw new Error("It's already sent.");
  const recorded = (row.body || "").replace(/\s+/g, " ").trim();
  if (retrying && say !== recorded)
    throw new Error("This answer is already recorded. Send the same words to finish delivery.");
  const outgoing = retrying ? recorded : say;
  const wrong = wrongWith(outgoing, row.kind, [], true);
  if (wrong) throw new Error(wrong);

  if (row.kind === "request") {
    const { data: req } = await db
      .from("piece_ability_requests")
      .select("kind, status, list_told_at, list_state, request_text")
      .eq("id", row.target_id)
      .maybeSingle();
    if (req && looksLikeBug(req.kind) && claimsNeedHonesty(outgoing, req)) throw new Error("That draft says the bug is fixed, and it isn't.");
  }
  if (row.kind === "support") {
    const { data: m } = await db.from("support_messages").select("topic, message").eq("id", row.target_id).maybeSingle();
    if (m && looksLikeBug(null, m.topic) && claimsNeedHonesty(outgoing, { kind: "bug", status: "open" }))
      throw new Error("That draft says the bug is fixed, and it isn't.");
  }

  let posted: NpcRow;
  if (retrying) {
    posted = { ...row, body: outgoing };
  } else {
    const now = new Date().toISOString();
    const { data: mine } = await db
      .from("npc_replies")
      .update({
        body: outgoing,
        status: "posted",
        posted_at: now,
        decided_by: staffId,
        decided_at: now,
        post_after: now,
      })
      .eq("id", replyId)
      .in("status", ["waiting", "ready", "left"])
      .select("*")
      .maybeSingle();
    if (!mine) throw new Error("Somebody sent that one already.");
    posted = { ...(mine as NpcRow), body: outgoing };
  }
  try {
    if (posted.kind === "request") await prepareRequestSend(posted, retrying);
    const gone = await deliverNpc(posted, npc());
    if (gone) throw new Error(gone);
  } catch (e) {
    const gone = e instanceof Error ? e.message : "It didn't go out.";
    if (await answerWentOut(posted, npc())) {
      await db.from("npc_replies").update({ why: gone }).eq("id", replyId);
    } else {
      await db
        .from("npc_replies")
        .update({ status: "waiting", posted_at: null, why: gone })
        .eq("id", replyId);
    }
    throw new Error(gone);
  }
  const asked =
    row.kind === "support"
      ? ((await db.from("support_messages").select("message").eq("id", row.target_id).maybeSingle()).data as { message: string } | null)?.message ?? ""
      : ((await db.from("piece_ability_requests").select("request_text").eq("id", row.target_id).maybeSingle()).data as { request_text: string } | null)?.request_text ?? "";
  return asDraft({ ...posted, status: "posted" }, asked, true);
}

/** Apply a stored outcome only on the first send, and only while the request is still open for it. */
async function prepareRequestSend(posted: NpcRow, retrying: boolean): Promise<void> {
  if (await answerWentOut(posted, npc())) return;
  const { data: req } = await db
    .from("piece_ability_requests")
    .select("id, author_id, request_text, piece_id, kind, details, talk, status, admin_note, list_state, list_told_at")
    .eq("id", posted.target_id)
    .maybeSingle();
  if (!req) throw new Error("That request is gone.");
  if (req.admin_note) throw new Error("Somebody answered it already.");
  if (!requestStillOpen(req)) throw new Error("This request has changed since the draft. You can still type a reply.");
  if (retrying) return;
  let stored = hasAssignOutcome(posted.facts) ? readAssignOutcome<RequestOutcome>(posted.facts) : undefined;
  if (stored === undefined) stored = (await aboutRequest(req as never)).outcome ?? null;
  if (stored) await applyRequestOutcome(posted.target_id, stored);
}

function requestStillOpen(req: { status?: string | null; admin_note?: string | null; list_state?: string | null }): boolean {
  if (req.admin_note) return false;
  if (req.status !== "pending") return false;
  return req.list_state !== "live" && req.list_state !== "building" && req.list_state !== "no_fit";
}

function claimsNeedHonesty(
  say: string,
  row: { kind?: string | null; status?: string | null; list_told_at?: string | null; list_state?: string | null },
): boolean {
  return keepBugHonest(say, bugIsFixed(row)) !== say;
}

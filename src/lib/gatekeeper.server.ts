// Server-only. The Gatekeeper's work: nothing with a fault gets shared, what's shared already and has
// one is hidden until its maker fixes it, and twice a day it plays the new games and tells a maker in
// private when one side keeps winning. Every fault is one that can be shown (see game/faults.ts), so
// none of this asks the AI and nothing waits for the staff. While the Gatekeeper is off duty, none of
// it happens.
import type { SupabaseClient } from "@supabase/supabase-js";
import { faultLine, gameFault, pieceFault, type Fault } from "@/game/faults";
import type { Design, PieceDef } from "@/game/types";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { NPCS, npcOf } from "@/lib/npcs";
import { pageOf } from "@/lib/post";
import { withinLimit } from "@/lib/rate-limit.server";

// The generated types don't know this table.
const db = supabaseAdmin as unknown as SupabaseClient;
const GATE = npcOf("gatekeeper");
const DAY = 86_400_000;

export type GateKind = "piece" | "game";
const TABLE = { piece: "custom_pieces", game: "published_games" } as const;
const WORD = { piece: "piece", game: "game" } as const;

export interface GateHold {
  id: string; kind: GateKind; target_id: string; maker_id: string | null; code: string; says: string; fix: string;
  /** held: hidden until it's fixed. fixed: it was, and shows again. put_back: the staff overruled it, for
   *  good. note: only a private word to the maker, nothing was hidden. */
  status: "held" | "fixed" | "put_back" | "note"; held_at: string; settled_at: string | null; settled_by: string | null;
}

export async function gateOnDuty(): Promise<boolean> {
  const { data } = await db.from("npcs").select("on_duty").eq("id", GATE.id).maybeSingle();
  return data?.on_duty === true;
}

const faultOf = (kind: GateKind, what: unknown): Fault | null => (kind === "piece" ? pieceFault(what as PieceDef) : gameFault(what as Design));

/** What a maker reads when something is sent back at the gate. */
export const gateSays = (kind: GateKind, f: Fault, shared = true) =>
  `The Gatekeeper sent this ${WORD[kind]} back. ${faultLine(f)}${kind === "piece" && shared ? " You can also keep it private." : ""}`;

/** At the moment of sharing. Throws what's wrong, in words for the maker. */
export async function atGate(kind: GateKind, what: unknown): Promise<void> {
  if (!(await gateOnDuty())) return;
  const fault = faultOf(kind, what);
  if (fault) throw new Error(gateSays(kind, fault));
}

/** The staff said it's fine as it is. The Gatekeeper never sends that one back again. */
async function overruled(kind: GateKind, id: string): Promise<boolean> {
  const { data } = await db.from("gate_holds").select("id").eq("kind", kind).eq("target_id", id).eq("status", "put_back").limit(1);
  return !!data?.length;
}

interface Made { id: string; slug: string; name: string; author_id: string | null }

/** Hides it, and tells its maker what's wrong and what to change. False when it was held already. */
async function hold(kind: GateKind, made: Made, fault: Fault): Promise<boolean> {
  // The line goes in first, so two rounds at once can't both write to the maker.
  const { error } = await db.from("gate_holds").insert({ kind, target_id: made.id, maker_id: made.author_id, code: fault.code, says: fault.says, fix: fault.fix, status: "held" });
  if (error) return false;
  await db.from(TABLE[kind]).update({ is_hidden: true }).eq("id", made.id);
  if (!made.author_id) return true;
  const link = pageOf({ kind, slug: made.slug }), title = `${GATE.name} (NPC) hid your ${WORD[kind]} ${made.name}`;
  const how = `Only you can see it for now. Open it, tap Edit, make the change and save. It shows again right away.`;
  try {
    await db.from("notifications").insert({ user_id: made.author_id, kind: "gate_hold", title, body: `${faultLine(fault)} ${how}`, link });
    const { emailAnswer } = await import("@/lib/player-message.server");
    await emailAnswer({
      subject: title, path: link,
      body: `${fault.says}\n\nWhat to change: ${fault.fix}\n\n${how}\n\n${GATE.name} is an NPC, an automated character who checks what gets shared at Prism Chess. If you think this is a mistake, write to us from Help in the game and a person will look at it.`,
    }, made.author_id);
  } catch (e) {
    console.warn("[gatekeeper] notice:", (e as Error).message);
  }
  return true;
}

/** It's fixed: the hold is over and everybody sees it again. */
async function letThrough(kind: GateKind, id: string, by: string | null, status: "fixed" | "put_back" = "fixed"): Promise<boolean> {
  const { data } = await db.from("gate_holds").update({ status, settled_at: new Date().toISOString(), settled_by: by }).eq("kind", kind).eq("target_id", id).eq("status", "held").select("id");
  if (!data?.length) return false;
  await db.from(TABLE[kind]).update({ is_hidden: false }).eq("id", id);
  return true;
}

/** After a maker saved a change to something of theirs that's shared. It passed the gate just now. */
export async function savedAfterHold(kind: GateKind, id: string, by: string): Promise<void> {
  try { await letThrough(kind, id, by); } catch (e) { console.warn("[gatekeeper] release:", (e as Error).message); }
}

/** What the Gatekeeper holds this one for, for its maker and the staff to read. */
export async function holdOn(kind: GateKind, id: string): Promise<Pick<GateHold, "says" | "fix"> | null> {
  const { data } = await db.from("gate_holds").select("says, fix").eq("kind", kind).eq("target_id", id).eq("status", "held").maybeSingle();
  return (data as Pick<GateHold, "says" | "fix"> | null) ?? null;
}

async function row(kind: GateKind, id: string) {
  const { data } = kind === "piece"
    ? await db.from("custom_pieces").select("id, slug, name, author_id, def, visibility").eq("id", id).maybeSingle()
    : await db.from("published_games").select("id, slug, name, author_id, design").eq("id", id).maybeSingle();
  return data as (Made & { def?: PieceDef; design?: Design; visibility?: string }) | null;
}

/** "Check again": the maker asks for another look. The answer comes right away. */
export async function checkAgain(kind: GateKind, id: string, userId: string): Promise<{ shown: true } | { shown: false; says: string; fix: string }> {
  const made = await row(kind, id);
  if (!made || made.author_id !== userId) throw new Error("That one isn't yours.");
  const fault = faultOf(kind, kind === "piece" ? made.def : made.design);
  if (fault) {
    await db.from("gate_holds").update({ code: fault.code, says: fault.says, fix: fault.fix }).eq("kind", kind).eq("target_id", id).eq("status", "held");
    return { shown: false, says: fault.says, fix: fault.fix };
  }
  await letThrough(kind, id, userId);
  return { shown: true };
}

/** The staff put it back. It shows again, and the Gatekeeper leaves it alone from now on. */
export async function putBackByStaff(holdId: string, by: string): Promise<void> {
  const { data } = await db.from("gate_holds").select("kind, target_id").eq("id", holdId).eq("status", "held").maybeSingle();
  if (data) await letThrough(data.kind as GateKind, data.target_id as string, by, "put_back");
}

// ── The rounds ────────────────────────────────────────────────────────────

/** How many games it plays against itself in one round. Each takes a few seconds of the server's time. */
const PLAYED_A_ROUND = 2;
/** It plays each one up to this often. One-sided: at least ENOUGH of them finished, and one side won them all. */
const GAMES = 6, ENOUGH = 5;

/** Everybody who isn't a player. What the staff share is the staff's business. */
async function notPlayers(): Promise<Set<string>> {
  const { data } = await db.from("user_roles").select("user_id").in("role", ["admin", "moderator"]);
  return new Set([...(data ?? []).map((r) => r.user_id as string), ...NPCS.map((n) => n.id)]);
}

export interface RoundDid { looked: number; held: { kind: GateKind; name: string; says: string }[]; notes: string[] }

/** Looks through everything that's shared, and hides what has a fault. `dry` only says what it would do. */
export async function sweep({ dry = false }: { dry?: boolean } = {}): Promise<RoundDid> {
  const did: RoundDid = { looked: 0, held: [], notes: [] };
  const [staff, { data: pieces }, { data: games }, { data: settled }] = await Promise.all([
    notPlayers(),
    db.from("custom_pieces").select("id, slug, name, author_id, def").eq("visibility", "public").eq("is_hidden", false).order("created_at", { ascending: false }).limit(3000),
    db.from("published_games").select("id, slug, name, author_id, design").eq("is_hidden", false).order("created_at", { ascending: false }).limit(3000),
    db.from("gate_holds").select("kind, target_id").eq("status", "put_back"),
  ]);
  const fine = new Set((settled ?? []).map((s) => `${s.kind}:${s.target_id}`));
  const all = [
    ...((pieces ?? []) as (Made & { def: PieceDef })[]).map((p) => ({ kind: "piece" as const, made: p, what: p.def as unknown })),
    ...((games ?? []) as (Made & { design: Design })[]).map((g) => ({ kind: "game" as const, made: g, what: g.design as unknown })),
  ];
  for (const { kind, made, what } of all) {
    if ((made.author_id && staff.has(made.author_id)) || fine.has(`${kind}:${made.id}`)) continue;
    did.looked++;
    let fault: Fault | null = null;
    try { fault = faultOf(kind, what); } catch { fault = null; }
    if (!fault) continue;
    if (dry || (await hold(kind, made, fault))) did.held.push({ kind, name: made.name, says: fault.says });
  }
  return did;
}

/** Plays the newest games it hasn't played, and writes to a maker when one side won every time. The
 *  game stays shared: this is a word in private, not a verdict. */
async function playNewGames(did: RoundDid): Promise<void> {
  const [staff, { data: games }] = await Promise.all([
    notPlayers(),
    db.from("published_games").select("id, slug, name, author_id, design").eq("is_hidden", false).gte("created_at", new Date(Date.now() - 7 * DAY).toISOString()).order("created_at").limit(60),
  ]);
  const rows = ((games ?? []) as (Made & { design: Design })[]).filter((g) => g.author_id && !staff.has(g.author_id));
  if (!rows.length) return;
  const { data: seen } = await db.from("gate_holds").select("target_id").eq("kind", "game").in("target_id", rows.map((g) => g.id));
  const next = rows.filter((g) => !seen?.some((s) => s.target_id === g.id)).slice(0, PLAYED_A_ROUND);
  if (!next.length) return;
  const { playItself } = await import("@/game/ai/self-play");
  for (const g of next) {
    let played: ReturnType<typeof playItself> = null;
    try { played = playItself(g.design, { games: GAMES, ms: 3000 }); } catch { played = null; }
    const side = played && played.games >= ENOUGH ? (played.white === played.games ? "White" : played.black === played.games ? "Black" : null) : null;
    const says = side ? `I played ${g.name} against myself ${played!.games} times, and ${side} won every time.` : "";
    const fix = side ? `It stays shared. You may want to give ${side === "White" ? "Black" : "White"} a little more to work with. I'm not a strong player, so take it as a hint.` : "";
    // One line either way, so it's played once.
    const { error } = await db.from("gate_holds").insert({ kind: "game", target_id: g.id, maker_id: g.author_id, code: side ? "one-sided" : "played", says, fix, status: "note", settled_at: new Date().toISOString() });
    if (error || !side) continue;
    did.notes.push(`${g.name}: ${side} won ${played!.games} of ${played!.games}`);
    await db.from("notifications").insert({ user_id: g.author_id, kind: "gate_note", title: `A note from ${GATE.name} (NPC) about ${g.name}`, body: `${says} ${fix}`, link: pageOf({ kind: "game", slug: g.slug }) })
      .then(({ error: e }) => { if (e) console.warn("[gatekeeper] note:", e.message); });
  }
}

/** Called every few minutes with the other NPCs. Does its round twice a day, and nothing off duty.
 *  What it hid is listed for the staff on /admin/npcs, with no bell: the maker has what they need to fix it. */
export async function gateRound(): Promise<RoundDid | null> {
  if (!(await gateOnDuty())) return null;
  if (!(await withinLimit("gatekeeper:round", 1, 12 * 3600))) return null;
  const did = await sweep();
  await playNewGames(did);
  return did;
}

export { db as gateDb };

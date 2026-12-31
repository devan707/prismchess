import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { checkSpell } from "@/game/wish";
import type { Line } from "@/game/sentences";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { SHARDS, type Chest } from "@/lib/shards";
import type { Talk } from "@/lib/npc-voice";
import { NEW_A_DAY, asNewAbility, onlyLooks, sameLines, theVeryThing, whatsNew, type Asking, type NewAnswer, type Offer } from "@/lib/something-new";
import { makePiece, sayable, type PieceMade, type PieceNow } from "@/lib/wizard-make";

const LineIn = z.object({ k: z.string().max(12), v: z.record(z.string().max(12), z.string().max(400)) }).passthrough();
const PieceIn = z.object({ structure: z.boolean(), lines: z.array(LineIn).max(16), name: z.string().max(60).optional(), fx: z.record(z.string().max(20), z.string().max(30)).optional() });
const Text = z.string().trim().min(3, "Say a little more.").max(400);

type Piece = z.infer<typeof PieceIn>;
type Row = { text: string; was: Piece };
const details = ({ text, was }: Row, more: { missing?: string; offered?: string; asking?: Asking; onlyNew?: boolean } = {}) => ({ wish: text, ...more, made: { name: was.name, structure: was.structure, lines: was.lines } });
const tell = async (id: string, text: string, name?: string) => {
  // The request is saved. A failed notice must never look like a lost one.
  try {
    await (await import("@/lib/notify-admins.server")).notifyAdmins({ kind: "ability_request", title: name ? `New request for "${name}"` : "New request for a piece", body: text, link: "/admin/reports?tab=abilities", about: id });
  } catch (e) { console.warn("[new] admin notice failed:", (e as Error).message); }
};
const requests = async () => (await import("@/integrations/supabase/client.server")).supabaseAdmin.from("piece_ability_requests");
const now = async (id: string, change: object) => { await (await requests()).update(change as never).eq("id", id); };

/** What comes of an idea that's saved as a request already. It goes when it isn't one after all. `said` is
 *  their answer to our question, and then there isn't another one here. `offer` is what they didn't mean. */
async function lookAt(id: string, row: Row, { said, offer, offered, mayAsk, onlyNew }: { said?: Talk; offer?: Piece; offered?: string; mayAsk?: boolean; onlyNew?: boolean }): Promise<NewAnswer> {
  const { text } = row, was = row.was as unknown as PieceNow, more = { ...(offered ? { offered } : {}), ...(onlyNew ? { onlyNew: true } : {}) };
  const done = (answer: NewAnswer) => (onlyNew ? asNewAbility(answer) : answer);
  const keep = async (cant: boolean, missing?: string): Promise<NewAnswer> => {
    if (missing) await now(id, { details: details(row, { ...more, missing }) });
    await tell(id, said ? `${text}\n${said.q} ${said.a}` : text, row.was.name);
    return { is: "sent", cant };
  };
  /** One question when it isn't clear. The staff hear about it once it's answered, or when the Blacksmith gets to it. */
  const askOr = async (wizard: string, cant: boolean, missing?: string, anyway?: string): Promise<NewAnswer> => {
    const asking = mayAsk ? await (await import("@/lib/quick-question.server")).quickQuestion({ wish: text, piece: was, wizard, anyway }) : null;
    if (!asking) return keep(cant, missing);
    await now(id, { details: details(row, { ...more, ...(missing ? { missing } : {}), asking }) });
    return { is: "ask", id, q: asking.q, options: asking.options };
  };
  // An older ability isn't one of the Wizard's sentences, so a person looks at it.
  if (!sayable(was.lines)) return keep(false);
  try {
    const { pictures } = await import("@/lib/pictures.server");
    const { pieceRules } = await import("@/lib/wizard-rules");
    const { askWizard } = await import("@/lib/wizard-ask.server");
    const { wishWith } = await import("@/lib/npc-voice");
    // What they didn't mean gets put right. Anything else is their idea again, with what they said about it.
    const wish = offer && said && sayable(offer.lines as unknown as Line[])
      ? { text: `Asked "${said.q}" they said: ${said.a}`, was: offer as unknown as PieceNow, fix: { wish: text, before: was } }
      : { text: said ? wishWith(text, [said]) : text, was };
    const res = await askWizard<PieceMade>(pieceRules(pictures()), (ask, look) => makePiece(wish, ask, look), { onUs: true });
    if (!res.ok) return done(res.why ? await keep(false) : await askOr("The Wizard had no answer to it.", false));
    const { spell, say } = res.made;
    // In their words, without our question in it.
    if (spell?.missing) spell.missing = spell.missing.replace(/\.? ?Asked ".*?" they said: /g, ": ").replace(/^: /, "");
    if (!spell) {
      // He'd rather know more first.
      if (say?.trim().endsWith("?") && !said) return done(await askOr(`He asked: ${say}`, false, undefined, say.trim().slice(0, 200)));
      if (!say || said) return done(await keep(false));
      await (await requests()).delete().eq("id", id);
      return done({ is: "says", say });
    }
    // The very thing they didn't mean.
    if (offer && sameLines(spell.lines, offer.lines as unknown as Line[])) return done(await keep(false, spell.missing));
    const changes = whatsNew(spell, was.lines, was.fx).length > 0 || onlyLooks(spell, was.lines, was.fx);
    if (spell.missing) {
      if (!changes || theVeryThing(spell.missing, text, said?.a)) return done(await askOr(`The game can't do this yet: ${spell.missing}`, true, spell.missing));
      await keep(true, spell.missing);
      return done({ is: "can", spell, missing: spell.missing });
    }
    await (await requests()).delete().eq("id", id);
    return done(changes ? { is: "can", spell } : { is: "same" });
  } catch (e) {
    console.warn("[new] not looked at:", (e as Error).message);
    return done(await keep(false));
  }
}

/** An idea in the player's own words. Asking is free: the Wizard looks at it on us, and nothing changes
 *  until they say yes to what he'd make. What the game can't do is a request, with nothing else to tap. */
export const askForNew = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ text: Text, was: PieceIn, pieceId: z.string().uuid().optional(), onlyNew: z.boolean().optional() }).parse(i))
  .handler(async ({ data, context }): Promise<NewAnswer> => {
    if (context.claims.is_anonymous) throw new Error("This needs a free account.");
    const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
    const { withinLimit } = await import("@/lib/rate-limit.server");
    if (data.pieceId) {
      const { data: piece } = await db.from("custom_pieces").select("author_id").eq("id", data.pieceId).maybeSingle();
      if (piece?.author_id !== context.userId) throw new Error("That piece isn't yours.");
    }
    if (!(await withinLimit(`ability-request:${context.userId}`, NEW_A_DAY, 86_400))) return { is: "limit" };

    // It's a request from the start, so it isn't lost when they close the page.
    const { data: row, error } = await db.from("piece_ability_requests").insert({
      piece_id: data.pieceId ?? null, author_id: context.userId, request_text: data.text, kind: "wish", details: details(data, data.onlyNew ? { onlyNew: true } : {}),
    } as never).select("id").single();
    if (error || !row) throw new Error("That didn't send. Please try again.");
    // With a saved piece they've gone on already, so a question comes from the Blacksmith.
    return lookAt((row as { id: string }).id, data, { mayAsk: !data.pieceId, onlyNew: data.onlyNew });
  });

/** Their answer to our question. It's part of the same idea, so it doesn't count as another one. */
export const answerNew = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ id: z.string().uuid(), answer: z.string().trim().min(1).max(200), was: PieceIn, offer: PieceIn.optional() }).parse(i))
  .handler(async ({ data, context }): Promise<NewAnswer> => {
    if (context.claims.is_anonymous) throw new Error("This needs a free account.");
    const { withinLimit } = await import("@/lib/rate-limit.server");
    if (!(await withinLimit(`answer-new:${context.userId}`, NEW_A_DAY * 4, 86_400))) return { is: "sent", cant: false };
    const { data: found } = await (await requests()).select("request_text, details, talk").eq("id", data.id).eq("author_id", context.userId).maybeSingle();
    const row = found as unknown as { request_text: string; details: { missing?: string; offered?: string; asking?: Asking; onlyNew?: boolean } | null; talk: Talk[] | null } | null;
    const asking = row?.details?.asking;
    // Answered already, or it's gone.
    if (!row || !asking || row.talk?.length) return { is: "sent", cant: false };
    const { blankEmails } = await import("@/lib/support-words");
    const said: Talk = { q: asking.q, a: blankEmails(data.answer) }, { missing, offered, onlyNew } = row.details!, idea = { text: row.request_text, was: data.was };
    // It may be on the list as unclear by now. Then it's open again.
    const { data: open } = await (await requests()).update({
      status: "pending", admin_note: null, list_state: null, list_unclear: false, heard_at: new Date().toISOString(), talk: [said],
      details: details(idea, { ...(missing ? { missing } : {}), ...(offered ? { offered } : {}), ...(onlyNew ? { onlyNew: true } : {}) }),
    } as never).eq("id", data.id).or("status.eq.pending,list_unclear.is.true").select("id");
    if (!open?.length) return { is: "sent", cant: false };
    return lookAt(data.id, idea, { said, offer: data.offer, offered, onlyNew });
  });

/** They never saw the question, because they had gone on. So the Blacksmith asks them when he gets to it. */
export const unseenNew = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ id: z.string().uuid() }).parse(i))
  .handler(async ({ data, context }): Promise<void> => {
    const { data: row } = await (await requests()).select("request_text, details").eq("id", data.id).eq("author_id", context.userId).eq("status", "pending").maybeSingle();
    const { asking, ...rest } = ((row?.details ?? {}) as { asking?: unknown; made?: { name?: string } });
    if (!row || !asking) return;
    await now(data.id, { details: rest });
    await tell(data.id, row.request_text, rest.made?.name);
  });

/** They want it. Only now does it take shards. */
export const payForNew = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<{ id: string | null; chest: Chest }> => {
    if (context.claims.is_anonymous) throw new Error("This needs a free account.");
    const { spendOnOne } = await import("@/lib/shards.server");
    const id = crypto.randomUUID(), { paid, ...chest } = await spendOnOne(context.userId, id, SHARDS.ask);
    return { id: paid ? id : null, chest };
  });

/** Undone right after. The shards go back, once. */
export const undoNew = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ id: z.string().uuid() }).parse(i))
  .handler(async ({ data, context }): Promise<{ back: number; chest: Chest }> => {
    const { giveOneBack } = await import("@/lib/shards.server");
    const { back, ...chest } = await giveOneBack(context.userId, data.id);
    return { back, chest };
  });

/** What was offered isn't what they meant, so they get to say what is. After one question (`asked`) people
 *  look at it instead. */
export const notWhatIMeant = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ text: Text, was: PieceIn, offered: z.string().max(600), asked: z.boolean().optional(), onlyNew: z.boolean().optional() }).parse(i))
  .handler(async ({ data, context }): Promise<NewAnswer> => {
    if (context.claims.is_anonymous) throw new Error("This needs a free account.");
    const { withinLimit } = await import("@/lib/rate-limit.server");
    if (!(await withinLimit(`not-meant:${context.userId}`, NEW_A_DAY * 2, 86_400))) return { is: "limit" };
    const { offered, onlyNew } = data, was = data.was as unknown as PieceNow;
    const asking = data.asked ? null : await (await import("@/lib/quick-question.server")).quickQuestion({
      wish: data.text, piece: was, wizard: `He offered them this, and they say it isn't what they meant: ${offered}`, anyway: "What should be different?",
    });
    const { data: row, error } = await (await requests()).insert({
      piece_id: null, author_id: context.userId, request_text: data.text, kind: "wish", details: details(data, { offered, ...(asking ? { asking } : {}), ...(onlyNew ? { onlyNew: true } : {}) }),
    } as never).select("id").single();
    if (error || !row) throw new Error("That didn't send. Please try again.");
    const id = (row as { id: string }).id;
    if (asking) return { is: "ask", id, q: asking.q, options: asking.options };
    // An ability-only correction still has to be looked at, or a known ability would be kept as a new request.
    if (onlyNew) return lookAt(id, data, { offered, onlyNew: true });
    await tell(id, data.text, data.was.name);
    return { is: "sent", cant: false };
  });

/** They had saved the piece and gone on. The offer waits under their bell, and opens with the piece. */
export const keepOffer = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({
    pieceId: z.string().uuid(), text: Text, missing: z.string().max(400).optional(), base: z.array(LineIn).max(16),
    spell: z.object({ structure: z.boolean(), lines: z.array(LineIn).max(16) }).passthrough(),
  }).refine((d) => JSON.stringify(d).length < 40_000).parse(i))
  .handler(async ({ data, context }): Promise<{ link: string } | null> => {
    const base = data.base as unknown as Line[], spell = checkSpell(data.spell, base);
    if (!spell || context.claims.is_anonymous) return null;
    const { withinLimit } = await import("@/lib/rate-limit.server");
    if (!(await withinLimit(`keep-offer:${context.userId}`, NEW_A_DAY, 86_400))) return null;
    const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
    const { data: piece } = await db.from("custom_pieces").select("author_id, slug, name").eq("id", data.pieceId).maybeSingle();
    if (piece?.author_id !== context.userId) return null;
    const id = crypto.randomUUID(), link = `/pieces/${piece.slug}/edit?offer=${id}`;
    const offer: Offer = { text: data.text, spell, base, ...(data.missing ? { missing: data.missing } : {}) };
    const { error } = await db.from("notifications").insert({ id, user_id: context.userId, kind: "ability_reply", title: "We can make that!", body: `"${data.text}", for your ${piece.name}. Tap to see it.`, link, metadata: { offer } } as never);
    return error ? null : { link };
  });

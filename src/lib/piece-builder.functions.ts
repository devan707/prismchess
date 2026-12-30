import { createServerFn } from "@tanstack/react-start";
import { generateText } from "ai";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { cleanPieceArt } from "@/lib/art-url";
import { movesInWords } from "@/game/explain";
import { refit } from "@/game/placing";
import type { Design, PieceDef } from "@/game/types";
import { createLovableAiGatewayProvider } from "@/lib/ai-gateway.server";
import { claimAiCall } from "@/lib/ai-budget.server";
import { SHARDS } from "@/lib/shards";

const UuidSchema = z.string().uuid();
const PieceDefJson = z.record(z.string(), z.unknown());

function slugify(name: string): string {
  const base = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40) || "piece";
  const suffix = Math.random().toString(36).slice(2, 7);
  return `${base}-${suffix}`;
}

// ---------- AI: pick a single emoji that represents the piece ----------

const EmojiInput = z.object({
  name: z.string().trim().min(1).max(60),
  description: z.string().trim().max(400).default(""),
});

export const suggestPieceEmoji = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => EmojiInput.parse(i))
  .handler(async ({ data }) => {
    const { paidHelp } = await import("@/lib/paid-help.server");
    return paidHelp(SHARDS.small, async (key) => {
      const { text } = await generateText({
        model: createLovableAiGatewayProvider(key)("google/gemini-3-flash-preview"),
        system:
          "You pick ONE single Unicode emoji that best represents a custom chess piece. " +
          "Reply with ONLY that emoji character — no words, no punctuation, no quotes, no spaces.",
        prompt: `Piece name: ${data.name}\nDescription: ${data.description || "(none)"}\n\nReply with one emoji.`,
        maxOutputTokens: 20,
      });
      // Up to 8 units, because one emoji can be made of several.
      const emoji = text.trim().split(/\s+/)[0]?.slice(0, 8) ?? "";
      return emoji ? { emoji } : "Couldn't find one right now. Try other words.";
    });
  });

// ---------- AI: generate technical movement/attack summary ----------

/** The piece's own steps in plain words. Only a piece those can't describe exactly is
 *  handed to the writer. */
async function generateMovementSummaryFromDef(opts: {
  name: string;
  def: unknown;
  userId: string;
}): Promise<string | null> {
  try {
    const exact = movesInWords(opts.def as PieceDef);
    if (exact) return exact.join(" ");
  } catch { /* A shape we don't know. The writer can still read it. */ }
  const key = process.env.LOVABLE_API_KEY;
  // The summary is an extra: past the day's share, the piece saves without one.
  if (!key || !(await claimAiCall(opts.userId))) return null;
  try {
    const gateway = createLovableAiGatewayProvider(key);
    const { text } = await generateText({
      model: gateway("google/gemini-3-flash-preview"),
      system:
        "Given a custom chess piece definition (JSON), say in plain words how the piece moves and captures, " +
        "for someone who only knows normal chess. Say forward, back, sideways and diagonally, never compass points. " +
        "Cover: leaps vs slides, range, directions (forward / sideways / diagonal / backward), " +
        "whether captures and quiet moves use the same pattern or differ, any ranged or special " +
        "captures, and any conditional moves (e.g. first-move only, only when adjacent to friend). " +
        "Use chess vocabulary players know. 2-4 short sentences. No marketing language, no piece " +
        "names from classical chess unless directly comparable, no markdown, no bullet points, no headings.",
      prompt:
        `Piece name: ${opts.name}\n` +
        `Definition JSON:\n${JSON.stringify(opts.def, null, 2)}`,
      maxOutputTokens: 400,
    });
    const cleaned = text.trim().replace(/^["']+|["']+$/g, "").slice(0, 1200);
    return cleaned || null;
  } catch {
    return null;
  }
}

// ---------- Save / publish a custom piece ----------

/** Whether the Wizard made it, and whether he drew its picture. For the badges. */
const MadeWith = z.array(z.enum(["wizard", "drawing"])).max(2).default([]);

/** What they asked the Wizard for, shown with the piece. Null takes it off, and without it nothing changes. */
export const Wish = z.string().trim().min(1).max(400).nullable().optional();

const SaveInput = z.object({
  name: z.string().trim().min(1).max(60),
  description: z.string().trim().max(400).default(""),
  def: PieceDefJson,
  visibility: z.enum(["private", "public"]),
  remixedFromId: UuidSchema.nullable().optional(),
  madeWith: MadeWith,
  wish: Wish,
});

export const savePiece = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => SaveInput.parse(i))
  .handler(async ({ data, context }) => {
    // Nothing with a fault gets shared. A private piece is its maker's own business.
    if (data.visibility === "public") await (await import("./gatekeeper.server")).atGate("piece", data.def);
    const movementSummary = await generateMovementSummaryFromDef({
      name: data.name,
      def: data.def,
      userId: context.userId,
    });
    const defWithSummary = movementSummary
      ? { ...cleanPieceArt(data.def), movementSummary }
      : cleanPieceArt(data.def);
    for (let attempt = 0; attempt < 5; attempt++) {
      const slug = slugify(data.name);
      const { data: row, error } = await context.supabase
        .from("custom_pieces")
        .insert({
          author_id: context.userId,
          slug,
          name: data.name,
          description: data.description,
          def: defWithSummary as never,
          visibility: data.visibility,
          remixed_from_id: data.remixedFromId ?? null,
          movement_summary: movementSummary,
          made_with: data.madeWith,
          wish: data.wish ?? null,
        } as never)
        .select("id, slug")
        .single();
      if (!error) return row;
      if (error.code !== "23505") throw new Error(error.message);
    }
    throw new Error("Could not generate a unique link. Please try again.");
  });

// ---------- Update an existing custom piece (owner only) ----------
//
// In-place edit. After the row is updated we also walk the author's OWN
// published games and rewrite any embedded copy of this piece in their
// `design.customPieces` so their published variants reflect the new design.
// Other people's published games keep their frozen snapshot — we never touch
// rows owned by someone else.

const UpdateInput = z.object({
  pieceId: UuidSchema,
  name: z.string().trim().min(1).max(60),
  description: z.string().trim().max(400).default(""),
  def: PieceDefJson,
  visibility: z.enum(["private", "public"]),
  madeWith: MadeWith,
  wish: Wish,
});

// Admin/mod helper. Returns true if the caller has either role.
async function callerIsModOrAdmin(ctx: { supabase: any; userId: string }): Promise<boolean> {
  const { data } = await ctx.supabase
    .from("user_roles").select("role").eq("user_id", ctx.userId);
  const roles = (data ?? []).map((r: any) => r.role as string);
  return roles.includes("admin") || roles.includes("moderator");
}

export const updatePiece = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => UpdateInput.parse(i))
  .handler(async ({ data, context }) => {
    const { data: existing, error: ownErr } = await context.supabase
      .from("custom_pieces")
      .select("id, author_id, image_url, def, made_with" as "id, author_id, image_url, def")
      .eq("id", data.pieceId)
      .maybeSingle();
    if (ownErr) throw new Error(ownErr.message);
    if (!existing) throw new Error("Piece not found.");
    const isOwner = existing.author_id === context.userId;
    const isAdminEdit = !isOwner && (await callerIsModOrAdmin(context));
    if (!isOwner && !isAdminEdit) throw new Error("You can only edit your own pieces.");

    // The picture is changed by uploadArt only, so an edit keeps what is there.
    if (isOwner && data.visibility === "public") await (await import("./gatekeeper.server")).atGate("piece", data.def);
    const { imageUrl: _url, ...plain } = cleanPieceArt(data.def as Partial<PieceDef>);
    const defWithImage = existing.image_url
      ? { ...plain, imageUrl: existing.image_url }
      : plain;

    const movementSummary = await generateMovementSummaryFromDef({
      name: data.name,
      def: defWithImage,
      userId: context.userId,
    });
    const defWithSummary = movementSummary
      ? { ...defWithImage, movementSummary }
      : defWithImage;

    const { data: row, error } = await context.supabase
      .from("custom_pieces")
      .update({
        name: data.name,
        description: data.description,
        def: defWithSummary as never,
        visibility: data.visibility,
        movement_summary: movementSummary,
        // Once made with the Wizard, always. An edit only adds to it.
        ...(isOwner && data.wish !== undefined ? { wish: data.wish } : {}),
        ...(isOwner ? { made_with: [...new Set([...((existing as { made_with?: string[] }).made_with ?? []), ...data.madeWith])] } : {}),
      } as never)
      .eq("id", data.pieceId)
      .select("id, slug")
      .single();
    if (error) throw new Error(error.message);
    // It passed the gate just now, so one the Gatekeeper was holding shows again.
    if (isOwner && data.visibility === "public") await (await import("./gatekeeper.server")).savedAfterHold("piece", data.pieceId, context.userId);

    // Refresh embedded copies in published games owned by the piece's author
    // (not the caller). For admin edits, that's the original author; for owner
    // edits, that's the same person.
    const refreshAuthorId = existing.author_id;
    const enginePieceId = (defWithSummary as { id?: unknown }).id;
    let refreshedGames = 0;
    if (typeof enginePieceId === "string" && enginePieceId.length > 0) {
      const { data: theirGames } = await context.supabase
        .from("published_games")
        .select("id, design")
        .eq("author_id", refreshAuthorId);
      for (const g of theirGames ?? []) {
        const design = g.design as { customPieces?: Array<{ id?: string }> } | null;
        if (!design || !Array.isArray(design.customPieces)) continue;
        let touched = false;
        const nextPieces = design.customPieces.map((p) => {
          if (p && p.id === enginePieceId) { touched = true; return defWithSummary; }
          return p;
        });
        if (!touched) continue;
        // One that has become bigger or smaller has to fit on the board again.
        const nextDesign = refit({ ...design, customPieces: nextPieces } as unknown as Design, design.customPieces as unknown as PieceDef[]);
        const { error: upErr } = await context.supabase
          .from("published_games")
          .update({ design: nextDesign as never, updated_at: new Date().toISOString() })
          .eq("id", g.id);
        if (!upErr) refreshedGames += 1;
      }
    }

    if (isAdminEdit) {
      await context.supabase.rpc("log_admin_action", {
        _action: "custom_piece.admin_edit",
        _target_type: "custom_piece",
        _target_id: data.pieceId,
        _details: { name: data.name } as never,
      });
    }
    return { ...row, refreshedGames };
  });

// ---------- Get one piece (by slug) for editing — owner OR admin/mod ----------

export const getMyPieceBySlug = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ slug: z.string().trim().min(1).max(60) }).parse(i))
  .handler(async ({ data, context }) => {
    // First try as owner.
    const ownerQ = await context.supabase
      .from("custom_pieces")
      .select("id, slug, name, description, def, visibility, image_url, author_id, movement_summary")
      .eq("slug", data.slug)
      .eq("author_id", context.userId)
      .maybeSingle();
    if (ownerQ.error) throw new Error(ownerQ.error.message);
    if (ownerQ.data) return ownerQ.data;
    // Otherwise allow admins/mods to load any piece for editing.
    if (!(await callerIsModOrAdmin(context))) return null;
    const adminQ = await context.supabase
      .from("custom_pieces")
      .select("id, slug, name, description, def, visibility, image_url, author_id, movement_summary")
      .eq("slug", data.slug)
      .maybeSingle();
    if (adminQ.error) throw new Error(adminQ.error.message);
    return adminQ.data;
  });

// ---------- List queries ----------

const PIECE_COLS = "id, slug, name, description, def, visibility, like_count, comment_count, play_count, comments_off, created_at, author_id, image_url, movement_summary";

export const listMyPieces = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase
      .from("custom_pieces")
      .select(PIECE_COLS)
      .eq("author_id", context.userId)
      .order("created_at", { ascending: false })
      .limit(100);
    if (error) throw new Error(error.message);
    return data ?? [];
  });

/** Pieces this user has liked — joined with the custom_pieces row. */
export const listMyLikedPieces = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data: likes, error: likeErr } = await context.supabase
      .from("piece_likes")
      .select("piece_id, created_at")
      .eq("user_id", context.userId)
      .order("created_at", { ascending: false });
    if (likeErr) throw new Error(likeErr.message);
    const ids = (likes ?? []).map((l) => l.piece_id);
    if (ids.length === 0) return [];
    const { data: pieces, error: piecesErr } = await context.supabase
      .from("custom_pieces")
      .select("id, slug, name, description, def, visibility, like_count, comment_count, play_count, comments_off, created_at, author_id, image_url, is_hidden, movement_summary")
      .in("id", ids);
    if (piecesErr) throw new Error(piecesErr.message);
    type Row = {
      id: string; slug: string; name: string; description: string;
      def: import("@/integrations/supabase/types").Json; visibility: string;
      like_count: number; comment_count: number; play_count: number; comments_off: boolean; created_at: string; author_id: string;
      image_url: string | null; is_hidden: boolean; movement_summary: string | null;
    };
    const visible = ((pieces ?? []) as unknown as Row[]).filter((p) => !p.is_hidden);
    const order = new Map(ids.map((id, i) => [id, i] as const));
    return visible.sort((a, b) => (order.get(a.id) ?? 0) - (order.get(b.id) ?? 0));
  });

export const listDiscoveryPieces = createServerFn({ method: "GET" })
  .handler(async () => {
    const { createClient } = await import("@supabase/supabase-js");
    const url = process.env.SUPABASE_URL;
    const key = process.env.SUPABASE_PUBLISHABLE_KEY;
    type Row = {
      id: string; slug: string; name: string; description: string;
      def: import("@/integrations/supabase/types").Json;
      visibility: string; like_count: number; comment_count: number; play_count: number; comments_off: boolean;
      created_at: string; author_id: string;
      image_url: string | null; movement_summary: string | null;
    };
    type Shown = Row & { author: import("@/lib/public-profiles.server").PublicProfile | null };
    if (!url || !key) return { newest: [] as Shown[], popular: [] as Shown[], archive: [] as Shown[] };
    const sb = createClient(url, key, {
      auth: { storage: undefined, persistSession: false, autoRefreshToken: false },
    });
    const [newest, popular, archive] = await Promise.all([
      sb.from("custom_pieces").select(PIECE_COLS).eq("visibility", "public").eq("is_hidden", false)
        .order("created_at", { ascending: false }).limit(10),
      sb.from("custom_pieces").select(PIECE_COLS).eq("visibility", "public").eq("is_hidden", false)
        .order("like_count", { ascending: false })
        .order("created_at", { ascending: false }).limit(10),
      sb.from("custom_pieces").select(PIECE_COLS).eq("visibility", "public").eq("is_hidden", false)
        .order("created_at", { ascending: false }).range(10, 109),
    ]);
    const newestRows = (newest.data ?? []) as Row[];
    const newestIds = new Set(newestRows.map((r) => r.id));
    const popularRows = ((popular.data ?? []) as Row[]).filter((r) => !newestIds.has(r.id));
    // The popular ones already have their place above.
    const above = new Set(popularRows.map((r) => r.id));
    const older = ((archive.data ?? []) as Row[]).filter((r) => !above.has(r.id));
    const { publicProfiles } = await import("@/lib/public-profiles.server");
    const by = await publicProfiles([...newestRows, ...popularRows, ...older].map((r) => r.author_id));
    const shown = (rows: Row[]): Shown[] => rows.map((r) => ({ ...r, author: by.get(r.author_id) ?? null }));
    return { newest: shown(newestRows), popular: shown(popularRows), archive: shown(older) };
  });


export const deletePiece = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ pieceId: UuidSchema }).parse(i))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase
      .from("custom_pieces")
      .delete()
      .eq("id", data.pieceId)
      .eq("author_id", context.userId);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

// ---------- Public piece-by-slug (for shareable detail pages) ----------

export const getPieceBySlug = createServerFn({ method: "GET" })
  .inputValidator((i: unknown) => z.object({ slug: z.string().trim().min(1).max(60) }).parse(i))
  .handler(async ({ data }) => {
    const { createClient } = await import("@supabase/supabase-js");
    const url = process.env.SUPABASE_URL!;
    const key = process.env.SUPABASE_PUBLISHABLE_KEY!;
    const sb = createClient(url, key, {
      auth: { storage: undefined, persistSession: false, autoRefreshToken: false },
    });
    const { data: open, error } = await sb
      .from("custom_pieces")
      .select("id, slug, name, description, def, visibility, like_count, comment_count, play_count, comments_off, created_at, author_id, image_url, is_hidden, is_featured, remixed_from_id, movement_summary, wish" as "id, slug, name")
      .eq("slug", data.slug)
      .eq("visibility", "public")
      .eq("is_hidden", false)
      .maybeSingle();
    if (error) throw new Error(error.message);
    // A hidden piece still opens for its maker and for staff.
    const { hiddenForMe } = await import("./hidden.server");
    const row = open ?? (await hiddenForMe("custom_pieces", data.slug));
    if (!row) return null;
    const typedRow = row as unknown as {
      id: string; slug: string; name: string; description: string;
      def: import("@/integrations/supabase/types").Json; visibility: string; like_count: number;
      comment_count: number; play_count: number; comments_off: boolean;
      created_at: string; author_id: string; image_url: string | null; is_hidden: boolean;
      is_featured: boolean; remixed_from_id: string | null; movement_summary: string | null; wish?: string | null;
    };
    const { publicProfiles } = await import("@/lib/public-profiles.server");
    const prof = (await publicProfiles([typedRow.author_id])).get(typedRow.author_id) ?? null;
    // Look up the remix origin (only if still public/visible) for credit display.
    let remixedFrom: { slug: string; name: string; author: { username: string; display_name: string | null } | null } | null = null;
    if (typedRow.remixed_from_id) {
      const { data: orig } = await sb
        .from("custom_pieces")
        .select("slug, name, author_id, visibility, is_hidden")
        .eq("id", typedRow.remixed_from_id)
        .maybeSingle();
      if (orig && orig.visibility === "public" && !orig.is_hidden) {
        remixedFrom = { slug: orig.slug, name: orig.name, author: (await publicProfiles([orig.author_id])).get(orig.author_id) ?? null };
      }
    }
    // Why the Gatekeeper holds it, for the maker and the staff. Nobody else gets this far.
    const gate = typedRow.is_hidden ? await (await import("./gatekeeper.server")).holdOn("piece", typedRow.id) : null;
    return { ...typedRow, author: prof, remixedFrom, gate };
  });

// ---------- Forum showcase: anyone (signed-in) can create a topic for a piece ----------

export const createPieceShowcase = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) =>
    z
      .object({
        pieceId: UuidSchema,
        title: z.string().trim().min(3).max(140),
        body: z.string().trim().min(1).max(8000),
      })
      .parse(i),
  )
  .handler(async ({ data, context }) => {
    // Verify piece exists & is public so showcase links work for everyone.
    const { data: piece, error: pErr } = await context.supabase
      .from("custom_pieces")
      .select("id, visibility")
      .eq("id", data.pieceId)
      .maybeSingle();
    if (pErr) throw new Error(pErr.message);
    if (!piece) throw new Error("Piece not found.");
    if (piece.visibility !== "public") throw new Error("Only public pieces can be showcased.");
    const { data: row, error } = await context.supabase
      .from("forum_topics")
      .insert({
        author_id: context.userId,
        title: data.title,
        body: data.body,
        shared_piece_id: data.pieceId,
        is_showcase: true,
      })
      .select("id")
      .single();
    if (error) throw new Error(error.message);
    return { id: row.id };
  });

/** Public list of recent showcases for a given piece — used on the detail page. */
export const listPieceShowcases = createServerFn({ method: "GET" })
  .inputValidator((i: unknown) => z.object({ pieceId: UuidSchema }).parse(i))
  .handler(async ({ data }) => {
    const { createClient } = await import("@supabase/supabase-js");
    const url = process.env.SUPABASE_URL!;
    const key = process.env.SUPABASE_PUBLISHABLE_KEY!;
    const sb = createClient(url, key, {
      auth: { storage: undefined, persistSession: false, autoRefreshToken: false },
    });
    const { data: topics } = await sb
      .from("forum_topics")
      .select("id, title, reply_count, like_count, last_activity_at, author_id")
      .eq("shared_piece_id", data.pieceId)
      .order("last_activity_at", { ascending: false })
      .limit(20);
    return topics ?? [];
  });

// ---------- Special-ability requests ----------

const AbilityRequestInput = z.object({
  pieceId: UuidSchema,
  requestText: z.string().trim().min(3).max(800),
});

export const requestPieceAbility = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => AbilityRequestInput.parse(i))
  .handler(async ({ data, context }) => {
    // Verify caller owns the piece.
    const { data: piece, error: pErr } = await context.supabase
      .from("custom_pieces")
      .select("id, author_id, name")
      .eq("id", data.pieceId)
      .maybeSingle();
    if (pErr) throw new Error(pErr.message);
    if (!piece) throw new Error("Piece not found.");
    if (piece.author_id !== context.userId) throw new Error("You can only request abilities for your own pieces.");
    // Each request has the Wizard try it first, and the game pays for that.
    const { withinLimit } = await import("./rate-limit.server");
    if (!(await withinLimit(`ability-request:${context.userId}`, 3, 86400))) throw new Error("That's your 3 requests for today. You can send more tomorrow.");
    const { data: row, error } = await context.supabase
      .from("piece_ability_requests")
      .insert({
        piece_id: data.pieceId,
        author_id: context.userId,
        request_text: data.requestText,
      })
      .select("id")
      .single();
    if (error) throw new Error(error.message);
    // The request is saved. A failed notice must never fail the player's save.
    try {
      const { notifyAdmins } = await import("./notify-admins.server");
      await notifyAdmins({
        kind: "ability_request",
        title: `New request for "${piece.name}"`,
        body: data.requestText,
        link: "/admin/reports?tab=abilities",
        about: row.id,
      });
    } catch (e) {
      console.warn("[ability-request] admin notice failed:", (e as Error).message);
    }
    return { id: row.id };
  });

export const listMyAbilityRequests = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase
      .from("piece_ability_requests")
      .select("id, piece_id, request_text, status, admin_note, created_at, reviewed_at")
      .eq("author_id", context.userId)
      .order("created_at", { ascending: false })
      .limit(100);
    if (error) throw new Error(error.message);
    return data ?? [];
  });

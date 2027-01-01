/**
 * Cloud-synced "AI learning" loop.
 *
 * submitGameReport — auth-required. Called by the client at the end of every
 *   solo game. Writes a raw row to ai_training_games AND folds the result
 *   into the shared ai_playbook_stats row for that variant (running averages,
 *   so a single weird game can't tank it).
 *
 * getVariantPlaybook — public read. Returns the merged tuned values so the
 *   client engine can apply them on top of local defaults.
 */
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { Design, Move } from "@/game/types";

/* ---------------- types shared with client ---------------- */

type Result = "ai_win" | "ai_loss" | "draw";

/** A move as it's kept: "fromRC-toRC" or "drop@toRC", with r*100+c for a square, and who moved and was taken. */
interface ReportedMove { m: string; p: string; c?: string; s: "w" | "b" }

const SubmitInput = z.object({
  variantId: z.string().min(1).max(200),
  difficulty: z.enum(["easy", "medium", "hard"]),
  aiColor: z.enum(["w", "b"]),
  moves: z.array(z.object({}).passthrough()).min(1).max(400).refine((m) => JSON.stringify(m).length < 400_000),
});

/** What everybody learns from: games that are shared or ours, as they are on the server. Anything else is nobody else's business. */
async function sharedDesign(variantId: string): Promise<Design | null> {
  const [kind, id = ""] = variantId.split(/:(.*)/s);
  if (kind === "builtin") {
    const { BUILTIN_GAMES } = await import("@/game/library");
    return BUILTIN_GAMES.find((g) => g.id === id)?.build() ?? null;
  }
  if (kind !== "published" || !z.string().uuid().safeParse(id).success) return null;
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data } = await supabaseAdmin.from("published_games").select("design").eq("id", id).eq("is_hidden", false).maybeSingle();
  return (data?.design as unknown as Design) ?? null;
}

/** How many games a day one player adds to what everybody's computer learns from one game. */
const A_DAY = 5;

export const submitGameReport = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => SubmitInput.parse(input))
  .handler(async ({ data: sent, context }) => {
    const { supabase, userId } = context;
    const design = await sharedDesign(sent.variantId);
    if (!design) return { ok: false };
    const { withinLimit } = await import("@/lib/rate-limit.server");
    if (!(await withinLimit(`learn:${sent.variantId}:${userId}`, A_DAY, 86_400))) return { ok: false };
    // Played again by the rules, so who won isn't taken from the page.
    const { replay } = await import("@/game/replay");
    const { gameStatus, outcomeOf } = await import("@/game/rules");
    const end = replay(design, sent.moves as unknown as Move[]);
    const was = end && outcomeOf(gameStatus(end));
    if (!was) return { ok: false };
    const result: Result = was.result === "draw" ? "draw" : was.result === sent.aiColor ? "ai_win" : "ai_loss";
    const at = (q: { r: number; c: number }) => q.r * 100 + q.c;
    const moves = end.history.map((m): ReportedMove => ({
      m: m.from ? `${at(m.from)}-${at(m.to)}` : `drop@${at(m.to)}`, p: m.piece.id, ...(m.captured ? { c: m.captured.id } : {}), s: m.piece.color,
    }));
    const data = { ...sent, result, moves };

    // 1) Insert raw row (RLS-scoped to user).
    const { error: insErr } = await supabase
      .from("ai_training_games")
      .insert({
        user_id: userId,
        variant_id: data.variantId,
        difficulty: data.difficulty,
        result: data.result,
        ai_color: data.aiColor,
        move_count: data.moves.length,
        moves: data.moves as never,
      });
    if (insErr) throw new Error(insErr.message);

    // 2) Aggregate into ai_playbook_stats (service-role write).
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const { data: existing } = await supabaseAdmin
      .from("ai_playbook_stats")
      .select("*")
      .eq("variant_id", data.variantId)
      .maybeSingle();

    const aiWon = data.result === "ai_win";
    const aiLost = data.result === "ai_loss";
    const aiDrew = data.result === "draw";

    // Opening book: encode the first 12 AI plies. Key = "p@to" of each move.
    const openingKeyFor = (m: ReportedMove) => `${m.p}@${m.m.split("-").pop() ?? m.m}`;
    const openingMoves: string[] = [];
    let aiPlyCount = 0;
    for (const m of data.moves) {
      if (m.s === data.aiColor) {
        openingMoves.push(openingKeyFor(m));
        aiPlyCount += 1;
        if (aiPlyCount >= 12) break;
      }
    }

    // Piece trade outcomes: for each piece id involved in a capture by the AI,
    // and pieces captured FROM the AI, record win/loss tallies so the engine
    // can learn whether trading that piece tends to correlate with winning.
    const tradeDelta: Record<string, { wins: number; losses: number; draws: number }> = {};
    const bump = (id: string) => {
      if (!tradeDelta[id]) tradeDelta[id] = { wins: 0, losses: 0, draws: 0 };
      if (aiWon) tradeDelta[id].wins += 1;
      else if (aiLost) tradeDelta[id].losses += 1;
      else if (aiDrew) tradeDelta[id].draws += 1;
    };
    for (const m of data.moves) {
      if (!m.c) continue;
      // AI captured an enemy piece: trade involves both mover (AI piece) and captured piece.
      if (m.s === data.aiColor) {
        bump(m.p);
        bump(m.c);
      } else {
        // Human captured AI piece: still informative.
        bump(m.c);
        bump(m.p);
      }
    }

    const prevTrades = (existing?.piece_trade_outcomes as Record<string, { wins?: number; losses?: number; draws?: number }>) ?? {};
    const mergedTrades: Record<string, { wins: number; losses: number; draws: number }> = {};
    const allIds = new Set([...Object.keys(prevTrades), ...Object.keys(tradeDelta)]);
    for (const id of allIds) {
      const a = prevTrades[id] ?? {};
      const b = tradeDelta[id] ?? { wins: 0, losses: 0, draws: 0 };
      mergedTrades[id] = {
        wins: (a.wins ?? 0) + b.wins,
        losses: (a.losses ?? 0) + b.losses,
        draws: (a.draws ?? 0) + b.draws,
      };
    }

    const prevOpening = (existing?.opening_book as Record<string, { plays?: number; wins?: number }>) ?? {};
    const mergedOpening: Record<string, { plays: number; wins: number }> = { ...Object.fromEntries(
      Object.entries(prevOpening).map(([k, v]) => [k, { plays: v.plays ?? 0, wins: v.wins ?? 0 }]),
    ) };
    // Build cumulative prefix keys so partial-match lookup is cheap.
    for (let i = 1; i <= openingMoves.length; i++) {
      const key = openingMoves.slice(0, i).join("|");
      const cur = mergedOpening[key] ?? { plays: 0, wins: 0 };
      mergedOpening[key] = {
        plays: cur.plays + 1,
        wins: cur.wins + (aiWon ? 1 : aiDrew ? 0.5 : 0),
      };
    }
    // Keep the book bounded.
    const trimmedOpening = trimRecord(mergedOpening, 5000, (v) => v.plays);

    const row = {
      variant_id: data.variantId,
      games: (existing?.games ?? 0) + 1,
      ai_wins: (existing?.ai_wins ?? 0) + (aiWon ? 1 : 0),
      ai_losses: (existing?.ai_losses ?? 0) + (aiLost ? 1 : 0),
      ai_draws: (existing?.ai_draws ?? 0) + (aiDrew ? 1 : 0),
      piece_trade_outcomes: mergedTrades,
      opening_book: trimmedOpening,
      updated_at: new Date().toISOString(),
    };

    const { error: upErr } = await supabaseAdmin
      .from("ai_playbook_stats")
      .upsert(row, { onConflict: "variant_id" });
    if (upErr) throw new Error(upErr.message);

    return { ok: true };
  });

function trimRecord<T>(rec: Record<string, T>, max: number, weight: (v: T) => number): Record<string, T> {
  const entries = Object.entries(rec);
  if (entries.length <= max) return rec;
  entries.sort((a, b) => weight(b[1]) - weight(a[1]));
  return Object.fromEntries(entries.slice(0, max));
}

/* ---------------- public read of tuned playbook ---------------- */

const GetInput = z.object({
  variantId: z.string().min(1).max(200),
});

export interface CloudPlaybookData {
  games: number;
  aiWins: number;
  aiLosses: number;
  aiDraws: number;
  pieceTradeOutcomes: Record<string, { wins: number; losses: number; draws: number }>;
  openingBook: Record<string, { plays: number; wins: number }>;
}

export const getVariantPlaybook = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => GetInput.parse(input))
  .handler(async ({ data }): Promise<CloudPlaybookData | null> => {
    const { createClient } = await import("@supabase/supabase-js");
    const url = process.env.SUPABASE_URL;
    const key = process.env.SUPABASE_PUBLISHABLE_KEY;
    if (!url || !key) return null;
    const sb = createClient(url, key, {
      auth: { storage: undefined, persistSession: false, autoRefreshToken: false },
    });
    const { data: row, error } = await sb
      .from("ai_playbook_stats")
      .select("*")
      .eq("variant_id", data.variantId)
      .maybeSingle();
    if (error || !row) return null;
    return {
      games: row.games ?? 0,
      aiWins: row.ai_wins ?? 0,
      aiLosses: row.ai_losses ?? 0,
      aiDraws: row.ai_draws ?? 0,
      pieceTradeOutcomes: (row.piece_trade_outcomes as CloudPlaybookData["pieceTradeOutcomes"]) ?? {},
      openingBook: (row.opening_book as CloudPlaybookData["openingBook"]) ?? {},
    };
  });

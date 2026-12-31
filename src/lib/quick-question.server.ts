// Server-only. One question right where they typed their idea, while they're still thinking about it.
// It goes by the Blacksmith's own rules, so what's clear is never asked about.
import type { Line } from "@/game/sentences";
import { askAi, LOOKS } from "@/lib/ask-ai.server";
import { taughtTo } from "@/lib/npc-book.server";
import { clarifyAsk, clarifyRules, readClarity } from "@/lib/npc-voice";
import { withinLimit } from "@/lib/rate-limit.server";
import type { Asking } from "@/lib/something-new";
import { blankEmails } from "@/lib/support-words";

/** For everybody together. Past it, the Blacksmith asks when he gets to it. */
const A_DAY = 400;

/** What to ask about it, or null when it's clear, isn't about a piece, or can't be found out now.
 *  With `anyway` there's always a question: that one, when there's no better one. */
export async function quickQuestion({ wish, piece, wizard, anyway }: { wish: string; piece: { name?: string; structure: boolean; lines: Line[] }; wizard: string; anyway?: string }): Promise<Asking | null> {
  const plain = anyway ? { q: anyway, options: [], want: wish } : null;
  try {
    if (!(await withinLimit("new:question", A_DAY, 86_400))) return plain;
    const [{ vocabulary }, { pieceInWords }] = await Promise.all([import("@/game/wish"), import("@/game/wish-check")]);
    const taught = await taughtTo("blacksmith");
    const got = readClarity(await askAi(LOOKS, clarifyRules(vocabulary(), taught.rules, taught.voice), clarifyAsk(blankEmails(wish), {
      talk: [], piece: `${JSON.stringify(piece.name ?? "their piece")}. ${pieceInWords(piece)}`, wizard,
    }), 2_000, AbortSignal.timeout(10_000)), wish, 0);
    return got.do === "ask" ? { q: got.q, options: got.options, want: got.want } : plain;
  } catch (e) {
    console.warn("[new] no question:", (e as Error).message);
    return plain;
  }
}

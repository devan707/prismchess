// Server-only. The smaller things the AI does for a player, such as the coach's review or a guide
// written for them. They tap it, their own shards pay for it, and nothing is taken when it fails.
import { AI_RESTING, AI_UNAVAILABLE, claimAiCall } from "@/lib/ai-budget.server";
import { helpNotNow, type Chest } from "@/lib/shards";
import { giveBack, spend, whoAsks } from "@/lib/shards.server";

export type Help<T> = ({ ok: true; chest: Chest } & T) | { ok: false; error: string; chest?: Chest };

/** `make` answers with what the player gets, or with why there's nothing. Then the shards go back. */
export async function paidHelp<T extends object>(price: number, make: (key: string) => Promise<T | string>): Promise<Help<T>> {
  const key = process.env.LOVABLE_API_KEY;
  if (!key) return { ok: false, error: AI_UNAVAILABLE };
  let me: string | null, chest: Chest, paid: { daily: number; extra: number } | null;
  try {
    me = await whoAsks();
    if (!me) return { ok: false, error: "This needs a free account." };
    if (!(await claimAiCall(me))) return { ok: false, error: AI_RESTING };
    ({ paid, ...chest } = await spend(me, price));
  } catch (e) {
    console.warn("[help] not paid:", (e as Error).message);
    return { ok: false, error: AI_UNAVAILABLE };
  }
  if (!paid) return { ok: false, error: helpNotNow(price, chest), chest };
  let got: T | string;
  try {
    got = await make(key);
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    console.warn("[help] failed:", msg);
    got = /429/.test(msg) ? "It's busy right now. Try again in a moment." : AI_UNAVAILABLE;
  }
  if (typeof got !== "string") return { ok: true, chest, ...got };
  try { chest = await giveBack(me, paid); } catch (e) { console.warn("[help] shards not returned:", (e as Error).message); }
  return { ok: false, error: got, chest };
}

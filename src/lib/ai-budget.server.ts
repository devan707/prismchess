import { getRequestHeader } from "@tanstack/react-start/server";
import { supabaseAdmin } from "@/integrations/supabase/client.server";

/** Calls one visitor can make in a day, and all visitors together. */
const PER_VISITOR = 25;
const PER_DAY = 400;

export const AI_RESTING = "That's all the AI help for today. It's back tomorrow.";
export const AI_UNAVAILABLE = "The AI helper isn't available right now. Please try again later.";

/** Count one AI call. False means today's share is used up. The visitor's
 *  address is only stored as a one-way code that changes every day. */
export async function claimAiCall(userId?: string): Promise<boolean> {
  try {
    const day = new Date().toISOString().slice(0, 10);
    const address = getRequestHeader("cf-connecting-ip") ?? getRequestHeader("x-forwarded-for")?.split(",")[0] ?? "unknown";
    const bytes = new TextEncoder().encode(`${day}:${userId ?? address.trim()}`);
    const hash = new Uint8Array(await crypto.subtle.digest("SHA-256", bytes));
    const who = Array.from(hash.slice(0, 12), (b) => b.toString(16).padStart(2, "0")).join("");
    const { data, error } = await supabaseAdmin.rpc("claim_ai_call" as never, {
      _who: who, _limit: PER_VISITOR, _total: PER_DAY,
    } as never);
    // If the counter can't be reached, let the call through.
    return error ? true : (data as unknown as boolean) !== false;
  } catch {
    return true;
  }
}

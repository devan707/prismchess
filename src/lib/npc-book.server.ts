// Server-only. What the owner taught an NPC. When it can't be read, the NPC goes by the built-in text and keeps working.
import type { SupabaseClient } from "@supabase/supabase-js";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { RULES_MOST, VOICES, type Voice } from "@/lib/npc-voices";
import type { NpcKey } from "@/lib/npcs";

const db = supabaseAdmin as unknown as SupabaseClient;
export interface Taught { voice: Voice; rules: string[] }

export async function taughtTo(key: NpcKey, from: Pick<SupabaseClient, "from"> = db): Promise<Taught> {
  const nothing = (what: string) => (e: Error) => { console.warn(`[npcs] ${what}:`, e.message); return null; };
  const [voice, rules] = await Promise.all([
    (async () => { const { data, error } = await from.from("npc_voices").select("how, likes, cold, lines").eq("npc_key", key).maybeSingle(); if (error) throw new Error(error.message); return data as Voice | null; })().catch(nothing("voice")),
    (async () => { const { data, error } = await from.from("npc_rules").select("body").eq("npc_key", key).eq("active", true).order("created_at").limit(RULES_MOST); if (error) throw new Error(error.message); return data as { body: string }[]; })().catch(nothing("rules")),
  ]);
  return { voice: voice ?? VOICES[key], rules: (rules ?? []).map((r) => r.body) };
}

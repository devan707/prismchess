import { playerWords, readTranslation, TRANSLATE_RULES, translationInput, type TranslationInput } from "@/lib/player-translation";

type Context = { userId: string; supabase: any };
type Dependencies = {
  withinLimit: (key: string, most: number, seconds: number) => Promise<boolean>;
  ask: (system: string, prompt: string) => Promise<unknown>;
};

/** Read only: translation never updates a ticket, sends a message, or spends player shards. */
export async function translateForStaff(ctx: Context, input: TranslationInput, deps: Dependencies) {
  const data = translationInput.parse(input);
  const roles = await ctx.supabase.from("user_roles").select("role").eq("user_id", ctx.userId);
  if (roles.error || !roles.data?.some((r: { role: string }) => r.role === "admin" || r.role === "moderator")) throw new Error("Forbidden");
  const table = data.kind === "request" ? "piece_ability_requests" : data.kind === "support" ? "support_messages" : "reports";
  const columns = data.kind === "request" ? "request_text,details" : data.kind === "support" ? "message" : "reason";
  // Read with the staff member's session and the existing row access rules.
  const row = await ctx.supabase.from(table).select(columns).eq("id", data.id).maybeSingle();
  if (row.error || !row.data) throw new Error("This message is no longer available.");
  const message = row.data.request_text ?? row.data.message ?? row.data.reason;
  if (typeof message !== "string" || !message.trim()) throw new Error("There is no message to translate.");
  if (message.length > 6000) throw new Error("This message is too long to translate here.");
  if (!(await deps.withinLimit(`staff-translation:${ctx.userId}`, 30, 3600)) || !(await deps.withinLimit("staff-translation:all", 300, 3600))) {
    throw new Error("Translation limit reached. Please try again later.");
  }
  const maxCharacters = data.draft ? (data.kind === "request" ? 1000 : 2000) : 6000;
  const prompt = JSON.stringify({ message, playerWords: playerWords(message, row.data.details), ...(data.draft ? { draft: data.draft } : {}), maxCharacters });
  let raw: unknown;
  try { raw = await deps.ask(TRANSLATE_RULES, prompt); }
  catch { throw new Error("Translation is unavailable right now. Your original text is unchanged."); }
  return readTranslation(raw, maxCharacters, !!data.draft);
}

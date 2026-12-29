// Server-only. One ask of the Wizard, for a piece or for a whole game: who pays, whether he may, and
// the shards back when nothing comes of it.
import { generateText } from "ai";
import { createLovableAiGatewayProvider } from "@/lib/ai-gateway.server";
import { playerMay, takeMakerAi } from "@/lib/maker-ai.server";
import { withinVisitorLimit } from "@/lib/rate-limit.server";
import { giveBack, shards, spend, whoAsks } from "@/lib/shards.server";
import { SHARDS, type Chest } from "@/lib/shards";
import type { NotCast } from "@/lib/wizard.functions";

/** Asks in a day from one address without an account. The page itself gives each visitor one piece and one game. */
const PER_VISITOR = 10;
/** Room for him to think of the answer. */
const WAIT_MS = 20_000;

export type Asked<T> = { ok: true; made: T; chest?: Chest } | { ok: false; why?: NotCast; chest?: Chest };
/** `null` when nothing came of it. `free` when it changed nothing. */
export type Made<T> = { made: T; free?: boolean } | null;
export type Say = (prompt: string) => Promise<unknown>;

/** An account pays with its own shards, a visitor's try is on the community chest. */
export async function askWizard<T>(system: string, make: (say: Say) => Promise<Made<T>>, { words = 1200, wait = WAIT_MS } = {}): Promise<Asked<T>> {
  const key = process.env.LOVABLE_API_KEY;
  if (!key) return { ok: false };
  let chest: Chest | undefined, back: (() => Promise<Chest | void>) | null = null;
  const no = async (why?: NotCast): Promise<Asked<T>> => {
    try { chest = (await back?.()) || chest; } catch (e) { console.warn("[wizard] shards not returned:", (e as Error).message); }
    return { ok: false, ...(why ? { why } : {}), ...(chest ? { chest } : {}) };
  };
  try {
    const me = await whoAsks();
    if (me) {
      if (!(await playerMay(me, "wizard"))) return await no("resting");
      const { paid, ...mine } = await spend(me, SHARDS.ask);
      chest = mine;
      if (!paid) return await no("empty");
      back = () => giveBack(me, paid);
    } else {
      if (!(await withinVisitorLimit("wizard", PER_VISITOR, 86_400))) return await no("resting");
      if (!(await shards<boolean>("spend_community_shards", { _shards: SHARDS.ask }))) return await no("empty");
      back = () => shards<void>("return_community_shards", { _shards: SHARDS.ask });
    }
    const signal = AbortSignal.timeout(wait);
    // Every call is counted, also when he has to put something right.
    const once: Say = async (prompt) => {
      const may = await takeMakerAi("wizard");
      if (may !== "ok") throw new Resting(may === "day");
      const { text } = await generateText({
        model: createLovableAiGatewayProvider(key)("google/gemini-3-flash-preview"),
        system, prompt, maxOutputTokens: words, temperature: 0.3,
        // Nobody waits long for a second try.
        maxRetries: 0, abortSignal: signal,
      });
      return JSON.parse(text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1));
    };
    // Now and then a bracket is missing in his answer. Then he's asked the same once more.
    const say: Say = (prompt) => once(prompt).catch((e) => { if (e instanceof SyntaxError) return once(prompt); throw e; });
    const got = await make(say);
    if (!got) return await no();
    if (got.free) chest = (await back().catch(() => undefined)) || chest;
    return { ok: true, made: got.made, ...(chest ? { chest } : {}) };
  } catch (e) {
    return no(e instanceof Resting && e.today ? "resting" : undefined);
  }
}
class Resting extends Error {
  constructor(readonly today: boolean) { super("The Wizard is resting."); }
}

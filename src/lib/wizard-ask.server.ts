// Server-only. One ask of the Wizard, for a piece or for a whole game: who pays, whether he may, and
// the shards back when nothing comes of it.
import { generateText } from "ai";
import { createLovableAiGatewayProvider } from "@/lib/ai-gateway.server";
import { playerMay, takeMakerAi } from "@/lib/maker-ai.server";
import { withinLimit, withinVisitorLimit } from "@/lib/rate-limit.server";
import { giveOneBack, shards, spendOnOne, whoAsks } from "@/lib/shards.server";
import { FIXES, SHARDS, type Chest } from "@/lib/shards";
import type { Ask, Look, Made } from "@/lib/wizard-make";
import type { NotCast } from "@/lib/wizard.functions";

/** Asks in a day from one address without an account. The page itself gives each visitor one piece and one game. */
const PER_VISITOR = 10;
/** Room for him to think of the answer. */
const WAIT_MS = 25_000;
/** Who does it. The second look is a small one that thinks a little: it knows only the wish and what came
 *  of it, and costs a twentieth of a cent at most. Its thoughts count as words too. */
const HE = "google/gemini-3-flash-preview", LOOKS = "openai/gpt-6-luna", LOOK_WORDS = 2_000, LOOK_MS = 8_000;

/** `ask` is its number: with it he puts it right for free when it isn't what they meant. */
export type Asked<T> = { ok: true; made: T; chest?: Chest; ask?: string } | { ok: false; why?: NotCast; chest?: Chest };

/** What was wrong with it: the number of the ask, and what they wished for then. */
export interface Fix { id: string; wish: string }

/** An account pays with its own shards, a visitor's try is on the community chest. With `fix` he puts an
 *  earlier answer right, and nobody pays. It counts for the day's limits like any other ask. */
export async function askWizard<T>(system: string, make: (ask: Ask, look: Look) => Promise<Made<T>>, { words = 1200, wait = WAIT_MS, fix }: { words?: number; wait?: number; fix?: string } = {}): Promise<Asked<T>> {
  const key = process.env.LOVABLE_API_KEY;
  if (!key) return { ok: false };
  let chest: Chest | undefined, back: (() => Promise<Chest | void>) | null = null, ask: string | undefined = fix;
  const no = async (why?: NotCast): Promise<Asked<T>> => {
    try { chest = (await back?.()) || chest; } catch (e) { console.warn("[wizard] shards not returned:", (e as Error).message); }
    return { ok: false, ...(why ? { why } : {}), ...(chest ? { chest } : {}) };
  };
  try {
    const me = await whoAsks();
    if (me) {
      if (!(await playerMay(me, "wizard"))) return await no("resting");
      if (fix) {
        if (!(await shards<boolean>("take_free_fix", { _user: me, _id: fix }))) return await no("fixes");
        back = () => shards<void>("return_free_fix", { _user: me, _id: fix });
        if (!(await withinLimit(`maker:fix:${me}`, FIXES.day, 86_400))) return await no("fixes");
      } else {
        const id = (ask = crypto.randomUUID()), { paid, ...mine } = await spendOnOne(me, id, SHARDS.ask);
        chest = mine;
        if (!paid) return await no("empty");
        back = () => giveOneBack(me, id);
      }
    } else {
      if (fix) return await no("fixes");
      if (!(await withinVisitorLimit("wizard", PER_VISITOR, 86_400))) return await no("resting");
      if (!(await shards<boolean>("spend_community_shards", { _shards: SHARDS.ask }))) return await no("empty");
      back = () => shards<void>("return_community_shards", { _shards: SHARDS.ask });
    }
    const signal = AbortSignal.timeout(wait);
    const call = async (model: string, system: string, prompt: string, most: number, until: AbortSignal) => {
      const { text } = await generateText({
        model: createLovableAiGatewayProvider(key)(model),
        system, prompt, maxOutputTokens: most,
        // The ones that think take no temperature.
        ...(model.startsWith("openai/") ? { providerOptions: { lovable: { reasoningEffort: "low" } } } : { temperature: 0.3 }),
        // Nobody waits long for a second try.
        maxRetries: 0, abortSignal: until,
      });
      return JSON.parse(text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1));
    };
    // Every ask is counted, also when he has to put something right.
    const once: Ask = async (prompt) => {
      const may = await takeMakerAi("wizard");
      if (may !== "ok") throw new Resting(may === "day");
      return call(HE, system, prompt, words, signal);
    };
    // Now and then a bracket is missing in his answer. Then he's asked the same once more.
    const askHim: Ask = (prompt) => once(prompt).catch((e) => { if (e instanceof SyntaxError) return once(prompt); throw e; });
    // A look costs next to nothing, there are two at most, and it never holds up the piece for long.
    const look: Look = (rules, prompt) => call(LOOKS, rules, prompt, LOOK_WORDS, AbortSignal.any([signal, AbortSignal.timeout(LOOK_MS)]));
    const got = await make(askHim, look);
    if (!got) return await no();
    // Nothing changed, so it costs nothing. Another try that changes nothing was still a try.
    if (got.free && !fix) { chest = (await back().catch(() => undefined)) || chest; ask = undefined; }
    else if (!me) { ask = crypto.randomUUID(); await shards("keep_visitor_ask", { _id: ask }).catch(() => { ask = undefined; }); }
    return { ok: true, made: got.made, ...(chest ? { chest } : {}), ...(ask ? { ask } : {}) };
  } catch (e) {
    return no(e instanceof Resting && e.today ? "resting" : undefined);
  }
}
/** What he got wrong is kept, without a name or an account, so that he can be made better. */
export async function keepMistake(makes: "piece" | "game", wish: string, made: unknown, words: string | null) {
  await shards("keep_mistake", { _makes: makes, _wish: wish, _made: made, _words: words }).catch((e) => console.warn("[wizard] mistake not kept:", (e as Error).message));
}
class Resting extends Error {
  constructor(readonly today: boolean) { super("The Wizard is resting."); }
}

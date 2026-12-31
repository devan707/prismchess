// Server-only. One ask of the Wizard, for a piece or for a whole game: who pays, whether he may, and
// the shards back when nothing comes of it.
import { askAi, HE, LOOKS } from "@/lib/ask-ai.server";
import { playerMay, takeMakerAi } from "@/lib/maker-ai.server";
import { withinLimit, withinVisitorLimit } from "@/lib/rate-limit.server";
import { giveOneBack, payForAsk, settleAsk, shards, whoAsks } from "@/lib/shards.server";
import { FIXES, SHARDS, type Chest } from "@/lib/shards";
import type { Ask, Look, Made } from "@/lib/wizard-make";
import type { NotCast } from "@/lib/wizard.functions";

/** Asks in a day from one address without an account. The page itself gives each visitor one piece and one game. */
const PER_VISITOR = 10;
/** Room for him to think of the answer. */
const WAIT_MS = 25_000;
/** Room for the second look. Its thoughts count as words too. */
const LOOK_WORDS = 2_000, LOOK_MS = 8_000;

/** `ask` is its number: with it he puts it right for free when it isn't what they meant. */
export type Asked<T> = { ok: true; made: T; chest?: Chest; ask?: string; /** What it took of theirs. */ took?: number; room?: number } | { ok: false; why?: NotCast; chest?: Chest };

/** What it takes when that isn't the price of a piece: `base`, and `each` for everything new in it, `most` at most.
 *  `used` counts those once it's made. `id` is the page's own number for it. */
export interface Pays<T> { id?: string; base: number; each: number; most: number; used: (made: T) => number }

/** What was wrong with it: the number of the ask, and what they wished for then. */
export interface Fix { id: string; wish: string }

/** An account pays with its own shards, a visitor's try is on the community chest. With `fix` he puts an
 *  earlier answer right, and nobody pays. With `onUs` nobody pays either: they only want to know whether it
 *  can be done. Both count for the day's limits like any other ask. */
export async function askWizard<T>(system: string, make: (ask: Ask, look: Look, room?: number) => Promise<Made<T>>, { words = 1200, wait = WAIT_MS, fix, onUs, pays }: { words?: number; wait?: number; fix?: string; onUs?: boolean; pays?: Pays<T> } = {}): Promise<Asked<T>> {
  if (!process.env.LOVABLE_API_KEY) return { ok: false };
  let chest: Chest | undefined, back: (() => Promise<Chest | void>) | null = null, ask: string | undefined = fix;
  const { base, each, most } = pays ?? { base: SHARDS.ask, each: 0, most: 0 };
  /** How many new pieces are paid for. A free try has room for all of them. */
  let room: number | undefined;
  /** Gives back what was taken beyond this price. */
  let settle: ((price: number) => Promise<Chest | void>) | null = null;
  const no = async (why?: NotCast): Promise<Asked<T>> => {
    try { chest = (await back?.()) || chest; } catch (e) { console.warn("[wizard] shards not returned:", (e as Error).message); }
    return { ok: false, ...(why ? { why } : {}), ...(chest ? { chest } : {}) };
  };
  try {
    const me = await whoAsks();
    if (me) {
      if (!(await playerMay(me, "wizard"))) return await no("resting");
      if (onUs) ask = undefined;
      else if (fix) {
        if (!(await shards<boolean>("take_free_fix", { _user: me, _id: fix }))) return await no("fixes");
        back = () => shards<void>("return_free_fix", { _user: me, _id: fix });
        if (!(await withinLimit(`maker:fix:${me}`, FIXES.day, 86_400))) return await no("fixes");
      } else {
        const id = (ask = pays?.id ?? crypto.randomUUID()), { paid, room: pieces, ...mine } = await payForAsk(me, id, base, each, most);
        chest = mine;
        if (!paid) return await no("empty");
        back = () => giveOneBack(me, id);
        room = pieces; settle = (price) => settleAsk(me, id, price);
      }
    } else {
      if (fix || onUs) return await no("fixes");
      const all = base + each * most;
      if (!(await withinVisitorLimit("wizard", PER_VISITOR, 86_400))) return await no("resting");
      if (!(await shards<boolean>("spend_community_shards", { _shards: all }))) return await no("empty");
      back = () => shards<void>("return_community_shards", { _shards: all });
      room = most; settle = (price) => shards<void>("return_community_shards", { _shards: all - price });
    }
    const signal = AbortSignal.timeout(wait);
    // Every ask is counted, also when he has to put something right.
    const once: Ask = async (prompt) => {
      const may = await takeMakerAi("wizard");
      if (may !== "ok") throw new Resting(may === "day");
      return askAi(HE, system, prompt, words, signal);
    };
    // Now and then a bracket is missing in his answer. Then he's asked the same once more.
    const askHim: Ask = (prompt) => once(prompt).catch((e) => { if (e instanceof SyntaxError) return once(prompt); throw e; });
    // A look costs next to nothing, there are two at most, and it never holds up the piece for long.
    const look: Look = (rules, prompt) => askAi(LOOKS, rules, prompt, LOOK_WORDS, AbortSignal.any([signal, AbortSignal.timeout(LOOK_MS)]));
    const got = await make(askHim, look, room);
    if (!got) return await no();
    const free = got.free && !fix && !!back, used = Math.min(room ?? 0, pays?.used(got.made) ?? 0), price = base + used * each;
    if (!free && settle && room && used < room) {
      try { chest = (await settle(price)) || chest; } catch (e) { console.warn("[wizard] shards not returned:", (e as Error).message); }
    }
    // Nothing changed, so it costs nothing. Another try that changes nothing was still a try.
    if (free && back) { chest = (await back().catch(() => undefined)) || chest; ask = undefined; }
    else if (!me) { ask = crypto.randomUUID(); await shards("keep_visitor_ask", { _id: ask }).catch(() => { ask = undefined; }); }
    return { ok: true, made: got.made, ...(chest ? { chest } : {}), ...(ask ? { ask } : {}), ...(me && !fix && !onUs && !free ? { took: price } : {}), ...(room !== undefined ? { room } : {}) };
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

import { supabase } from "@/integrations/supabase/client";
import { chestId, LEVELS, levelsOf, type Level } from "./quests";
import { keeper } from "./saves";

// How often somebody tried and won each level, the fewest turns and the best time. What happens on this device
// waits here until it's added to the account, so two devices add up. Without an account it just stays here.

export interface QuestRecord { tries: number; wins: number; turns: number | null; ms: number | null }
type Book = Record<string, QuestRecord>;
interface Kept { waiting: Book; known: Book; user?: string }

const KEY = "pc:questRecords";
const least = (a: number | null, b: number | null) => (a === null ? b : b === null ? a : Math.min(a, b));
export const addUp = (a: QuestRecord | undefined, b: QuestRecord): QuestRecord =>
  a ? { tries: a.tries + b.tries, wins: a.wins + b.wins, turns: least(a.turns, b.turns), ms: least(a.ms, b.ms) } : b;

function kept(): Kept {
  try {
    const k = JSON.parse(localStorage.getItem(KEY) ?? "null") as Partial<Kept> | null;
    return { ...k, waiting: k?.waiting ?? {}, known: k?.known ?? {} };
  } catch { return { waiting: {}, known: {} }; }
}
function keep(k: Kept) { try { localStorage.setItem(KEY, JSON.stringify(k)); } catch { /* storage blocked */ } }

/** Counts a try or a win. */
export function countIt(quest: string, level: Level, more: Partial<QuestRecord>) {
  const k = kept(), id = chestId(quest, level);
  keep({ ...k, waiting: { ...k.waiting, [id]: addUp(k.waiting[id], { tries: 0, wins: 0, turns: null, ms: null, ...more }) } });
}

/** The records of one quest, by level. user: whose account copy may be shown. */
export function recordsOf(quest: string, user: string | null): Partial<Record<Level, QuestRecord>> {
  const k = kept(), known = user && k.user === user ? k.known : {};
  return Object.fromEntries(levelsOf(quest).flatMap((l) => {
    const id = chestId(quest, l), a = known[id], b = k.waiting[id];
    return a || b ? [[l, b ? addUp(a, b) : a]] : [];
  }));
}

/** The levels of these quests somebody has a record on. */
export const bestsIn = (quests: readonly string[], user: string | null) => quests.flatMap((quest) =>
  (Object.entries(recordsOf(quest, user)) as [Level, QuestRecord][]).flatMap(([level, { turns, ms }]) => (turns || ms ? [{ quest, level, turns, ms }] : [])));

let line: Promise<unknown> = Promise.resolve();
/** Adds what waits here to the account, and fetches what other devices added. */
export function syncRecords(): Promise<void> {
  const next = line.then(async () => {
    const user = await keeper();
    if (!user) return;
    for (const [id, r] of Object.entries(kept().waiting)) {
      const level = LEVELS.find((l) => id.endsWith(`-${l}`));
      if (!level) continue;
      const { error } = await supabase.rpc("add_quest_record", { _quest: id.slice(0, -level.length - 1), _level: level, _tries: r.tries, _wins: r.wins, _turns: r.turns as number, _ms: r.ms as number });
      if (error) throw new Error(error.message);
      const k = kept(), now = k.waiting[id];
      // Something may have been counted meanwhile. Turns and time can be told twice, they only go down.
      if (now) { const left = { ...now, tries: now.tries - r.tries, wins: now.wins - r.wins }; if (left.tries || left.wins) k.waiting[id] = left; else delete k.waiting[id]; }
      keep({ ...k, user, known: { ...(k.user === user ? k.known : {}), [id]: addUp(k.user === user ? k.known[id] : undefined, r) } });
    }
    const { data, error } = await supabase.from("quest_records").select("quest, level, tries, wins, turns, ms").eq("user_id", user);
    if (error) throw new Error(error.message);
    keep({ ...kept(), user, known: Object.fromEntries(data.map(({ quest, level, ...r }) => [`${quest}-${level}`, r])) });
  });
  line = next.catch(() => {});
  return next;
}

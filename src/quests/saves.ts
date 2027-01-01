import { supabase } from "@/integrations/supabase/client";
import { QUESTS, savedAt } from "./quests";

// A quest in progress lives on the device, where its page keeps it. For a player with an account a copy goes
// along to the account, so it can be carried on elsewhere. Each device remembers the copy it last agreed with.

interface Save { past?: unknown[]; over?: boolean; at?: number; level?: string; used?: number }
/** The copy on the account this device last had: whose, from when, and what it looked like. */
export interface Mark { user: string; at: number; print: string }
export interface Cloud { at: number; save: Save }
type Choice = "give" | "take" | "drop" | "same";

const markAt = (quest: string) => `${savedAt(quest)}:synced`;
const read = <T,>(key: string): T | null => { try { return JSON.parse(localStorage.getItem(key) ?? "null") as T | null; } catch { return null; } };
const write = (key: string, value: unknown) => { try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* storage blocked */ } };

/** What a save looks like, in short. Opening a quest writes the same save again with a new time, which is no change. */
export function printOf(save: Save | null): string {
  if (!save) return "";
  const { at: _, ...rest } = save;
  // The database gives the same things back in another order.
  const text = JSON.stringify(rest, (_key, x: unknown) => (x && typeof x === "object" && !Array.isArray(x) ? Object.fromEntries(Object.entries(x).sort(([a], [b]) => (a < b ? -1 : 1))) : x));
  let h = 5381;
  for (let i = 0; i < text.length; i++) h = ((h * 33) ^ text.charCodeAt(i)) | 0;
  return `${text.length}:${h}`;
}
const underway = (save: Save | null) => !!save?.past?.length && !save.over;
/** What's worth sending while somebody plays. A running clock alone isn't. */
const gist = (s: Save | null) => s && `${s.level}:${s.past?.length}:${s.used}:${s.over}`;

/** Which one goes on: this device's, or the account's. */
export function choose(user: string, here: Save | null, mark: Mark | null, cloud: Cloud | null): Choice {
  const changed = !mark || printOf(here) !== mark.print;
  // Somebody else's game, left here untouched since it went to their account.
  if (mark && mark.user !== user && !changed) return cloud ? "take" : here ? "drop" : "same";
  const known = mark?.user === user ? mark : null;
  if (!cloud) return underway(here) ? "give" : "same";
  if (known?.at === cloud.at) return changed ? "give" : "same";
  if ((known && !changed) || (!known && !underway(here))) return "take";
  return (here?.at ?? 0) > cloud.at ? "give" : "take"; // both went on: the one played last
}

/** The account that keeps them, or null for a visitor and a guest. */
export async function keeper(): Promise<string | null> {
  const { data } = await supabase.auth.getSession();
  return data.session && !data.session.user.is_anonymous ? data.session.user.id : null;
}

async function give(user: string, quest: string, save: Save) {
  const { data, error } = await supabase.rpc("keep_quest_save", { _quest: quest, _save: save as never });
  if (error) throw new Error(error.message);
  write(markAt(quest), { user, at: Date.parse(data), print: printOf(save) } satisfies Mark);
}

/** Brings this device and the account together. Says which quests changed here.
 *  still: asked before anything here is replaced, so no quest changes under somebody who is playing it. */
export async function syncSaves(still: () => boolean = () => true): Promise<string[]> {
  const user = await keeper();
  if (!user) return [];
  const { data, error } = await supabase.from("quest_saves").select("quest, save, saved_at").eq("user_id", user);
  if (error) throw new Error(error.message);
  if (!still()) return [];
  const taken: string[] = [], gives: Promise<void>[] = [];
  for (const { id } of QUESTS) {
    const row = data.find((r) => r.quest === id), cloud = row ? { at: Date.parse(row.saved_at), save: row.save as Save } : null;
    const here = read<Save>(savedAt(id)), what = choose(user, here, read<Mark>(markAt(id)), cloud);
    if (what === "take" && cloud) {
      write(savedAt(id), cloud.save);
      write(markAt(id), { user, at: cloud.at, print: printOf(cloud.save) } satisfies Mark);
      taken.push(id);
    }
    if (what === "drop") {
      try { localStorage.removeItem(savedAt(id)); localStorage.removeItem(markAt(id)); } catch { /* storage blocked */ }
      taken.push(id);
    }
    if (what === "give" && here) gives.push(give(user, id, here));
  }
  await Promise.allSettled(gives); // one that fails goes along with the next move
  return taken;
}

const sent = new Map<string, string>();
let line: Promise<unknown> = Promise.resolve();
/** Sends the quest somebody is playing to their account. all: also when only the clock went on. */
export function giveSave(quest: string, all = false): Promise<void> {
  const next = line.then(async () => {
    const user = await keeper(), here = read<Save>(savedAt(quest)), mark = read<Mark>(markAt(quest));
    if (!user || !here) return;
    const key = `${user}:${quest}`, now = gist(here) ?? "";
    if (mark?.user === user && mark.print === printOf(here)) return;
    if (!all && sent.get(key) === now) return;
    if (mark?.user !== user && !underway(here)) return; // nothing was begun, so there's nothing to keep
    await give(user, quest, here);
    sent.set(key, now);
  });
  line = next.catch(() => { /* goes along with the next move */ });
  return next.catch(() => {});
}

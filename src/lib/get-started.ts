import type { User } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import { getMyStart, type MyStart } from "@/lib/get-started.functions";
import { loadFirstPiece } from "@/lib/first-piece";
import { getAccountUser } from "@/lib/guest";
import { hasFinishedGame } from "@/lib/recent-games";

export type { MyStart };

/** The reminders that come once. Closed is closed, on every device. */
export type Reminder = "start" | "first-game" | "first-piece" | "first-post" | "notify" | "notify-again";

const KEY = (userId: string) => `pc:closedReminders:${userId}`;

function closedHere(userId: string): string[] {
  try {
    const list = JSON.parse(localStorage.getItem(KEY(userId)) ?? "[]");
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

// It travels with the account, so it needs nothing in the database.
const closedOnAccount = (user: User): string[] => {
  const list = user.user_metadata?.closed_reminders;
  return Array.isArray(list) ? list.filter((x) => typeof x === "string") : [];
};

export async function closeReminder(which: Reminder): Promise<void> {
  const { data } = await supabase.auth.getSession();
  const user = data.session?.user;
  if (!user || user.is_anonymous) return;
  const list = [...new Set([...closedOnAccount(user), ...closedHere(user.id), which])];
  try { localStorage.setItem(KEY(user.id), JSON.stringify(list)); } catch { /* private mode */ }
  await supabase.auth.updateUser({ data: { closed_reminders: list } }).catch(() => {});
}

/** Who is signed in, and which one-time reminders they closed. Null without an account. */
export async function closedReminders(): Promise<{ userId: string; closed: string[] } | null> {
  const user = await getAccountUser();
  return user && { userId: user.id, closed: [...closedOnAccount(user), ...closedHere(user.id)] };
}

export interface Progress extends MyStart { closed: string[] }

/** Null for a visitor, a guest, and an account that hasn't finished setup. Nobody
 *  without an account is reminded of anything. */
export async function myProgress(): Promise<Progress | null> {
  const user = await getAccountUser();
  if (!user) return null;
  const start = await getMyStart();
  if (!start.ready) return null;
  return { ...start, closed: [...closedOnAccount(user), ...closedHere(user.id)] };
}

export type StepId = "picture" | "game" | "piece" | "post";

/** What the card on Home asks for. A game finished here before signing up counts, and so does
 *  the piece from the lessons, which stays on this device. */
export function startSteps(p: MyStart, playedHere = hasFinishedGame(), madeHere = loadFirstPiece()?.step === 4): { id: StepId; label: string; done: boolean }[] {
  return [
    { id: "picture", label: "Add a picture", done: p.picture },
    { id: "game", label: "Play your first game", done: p.games > 0 || playedHere },
    { id: "piece", label: "Make your first piece", done: p.pieces > 0 || madeHere },
    { id: "post", label: "Say hi in the forum", done: p.posts > 0 },
  ];
}

/** Whether a one-time reminder fits right now. A game or piece counts as soon as
 *  it's saved, so the first one may already be there. */
export function reminderFits(which: Exclude<Reminder, "start" | "notify" | "notify-again">, p: Progress | null): boolean {
  if (!p || p.closed.includes(which)) return false;
  if (which === "first-game") return p.games <= 1;
  // The one from the lessons comes before the first one from the piece builder.
  if (which === "first-piece") return p.pieces <= (loadFirstPiece()?.kept ? 2 : 1);
  return p.posts === 0;
}

import { useEffect, useSyncExternalStore } from "react";

/** Everything that asks a player for something, in the order they get to speak.
 *  Only the first one that has something to say is shown.
 *
 *  - setup: finish the account
 *  - terms, intro, notify, announcement, news: boxes over the page. Intro is the
 *    welcome letter, right after a first game, so a question about notifications waits
 *  - answer: staff answered a message sent from this device without an account
 *  - moment: the one that fits what they just did (a first game, a first post)
 *  - comeback: someone played, liked or answered
 *  - start: the "Get started" card. It's on top of Home either way; its turn only makes install wait
 *  - install: put the game on the home screen */
export const PROMPT_ORDER = ["setup", "terms", "intro", "notify", "announcement", "news", "answer", "moment", "comeback", "start", "install"] as const;
export type Prompt = (typeof PROMPT_ORDER)[number];
const BOXES: Prompt[] = ["terms", "intro", "notify", "announcement", "news"];

/** Null: still finding out, so whoever comes later waits. */
export type Wants = boolean | null;

/** Whose turn it is. After one box is closed the other boxes wait for the next
 *  visit, and after a card is closed the next card waits for the next page.
 *  Setup and new terms never wait: everyone has to answer those. */
export function whoseTurn(wants: Partial<Record<Prompt, Wants>>, closed: { box: boolean; card: boolean }): Prompt | null {
  for (const id of PROMPT_ORDER) {
    const want = wants[id];
    if (want === undefined || want === false) continue;
    if (id !== "setup" && id !== "terms" && (BOXES.includes(id) ? closed.box : closed.card)) continue;
    return want ? id : null;
  }
  return null;
}

const BOX_KEY = "pc:boxClosed";
const boxClosed = () => { try { return sessionStorage.getItem(BOX_KEY) === "1"; } catch { return false; } };

const wants: Partial<Record<Prompt, Wants>> = {};
let cardClosed = false;
let now: Prompt | null = null;
const listeners = new Set<() => void>();

function decide() {
  if (Object.keys(wants).length === 0) cardClosed = false; // another page
  const next = whoseTurn(wants, { box: boxClosed(), card: cardClosed });
  if (next === now) return;
  now = next;
  listeners.forEach((l) => l());
}

const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; };

/** True while this prompt may show. */
export function usePromptTurn(id: Prompt, want: Wants): boolean {
  useEffect(() => {
    if (want === false) delete wants[id]; else wants[id] = want;
    decide();
    return () => { delete wants[id]; decide(); };
  }, [id, want]);
  return useSyncExternalStore(subscribe, () => now === id, () => false) && want === true;
}

/** A whole first game lies between a box closed before it and the next one, so that one doesn't
 *  have to wait for another visit. */
export function boxMayAskAgain() {
  try { sessionStorage.removeItem(BOX_KEY); } catch { /* storage blocked */ }
  decide();
}

/** Call when a player closes or answers one. */
export function promptClosed(id: Prompt) {
  if (BOXES.includes(id)) {
    try { sessionStorage.setItem(BOX_KEY, "1"); } catch { /* storage blocked */ }
  } else {
    cardClosed = true;
  }
  decide();
}

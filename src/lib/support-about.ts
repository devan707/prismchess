import type { Design, PieceDef } from "@/game/types";

/** What a support message is about, as it was when they wrote. `link` is its own page, when it has one that others can open. */
export interface SupportAbout {
  game?: { name: string; link: string | null; /** Not kept for one of our own games. */ design: Design | null };
  piece?: { name: string; link: string | null; def: PieceDef };
}

/** What the form sends. A game that's only on their device goes along whole, and the server looks up the others. */
export interface SupportTags {
  game?: { id: string; name: string; design?: Record<string, unknown> };
  piece?: string;
}

/** Room for a big board with many pieces of its own. */
export const MOST_DESIGN = 400_000;

/** One line for each, for the email to the staff. */
export const aboutLines = (a: SupportAbout, site: string): string[] =>
  (["game", "piece"] as const).flatMap((k) => {
    const it = a[k];
    return it ? [`About the ${k}: ${it.name}${it.link ? `, ${site}${it.link}` : ". It's with the message in the game."}`] : [];
  });

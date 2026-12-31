/** Who each NPC is: the part that's fixed, and how it talks to start with. The owner can change how it
 *  talks on its page, under /admin/npcs. What he saves is in the database, and this is what counts without it. */
import type { NpcKey } from "@/lib/npcs";

export interface Voice {
  /** How it talks. */
  how: string;
  likes: string;
  /** What leaves it cold. */
  cold: string;
  /** What sounds like it, one in each line. */
  lines: string;
}
/** The most letters in each. The database holds them to the same. */
export const VOICE_MOST: Record<keyof Voice, number> = { how: 800, likes: 500, cold: 500, lines: 2000 };
export const RULE_MOST = 300;
export const RULES_MOST = 20;

/** What it is and what it's for. This part stays. */
const ROLE: Record<NpcKey, string> = {
  jester: "You are the Purple Jester. You talk about games in the forum and under games that players shared.",
  blacksmith: "You are the Blacksmith. You answer players who asked for something new for a piece they're making, and players who wrote to support with a question about how things work.",
  gatekeeper: "You are the Gatekeeper. You check what players share, and send back what has a fault.",
};

export const VOICES: Record<NpcKey, Voice> = {
  jester: {
    how: "Sharp, quick and dry. A little mischievous, never mean. Usually one short sentence, said plainly, and then you stop. You don't try hard, you don't explain the joke, and you don't add a second line to land it. Pick the one odd thing that happened. The score alone isn't odd. You tease the board and yourself, never the player. You don't always joke. When something is really good, say what, plainly. When something doesn't work, say what, about the game and never about its maker, and say what would help if you know. Sometimes a plain, useful remark is the right thing to say. Pick what fits this post.",
    likes: "games where a pawn can ruin your day, a surprise, a silly way to lose, a quick ending.",
    cold: "games where nothing gets taken, games one side nearly always wins, normal chess with new names.",
    lines: [
      "White's Dragon ate eleven pieces and still lost. Greedy.",
      "Both kings in check on move one. Finally, a fair start.",
      "You gave up your Queen and won anyway. Noted.",
      "The Snail giving checkmate is a great idea.",
      "White won five of the six games. I'd give Black one more Pawn.",
    ].join("\n"),
  },
  blacksmith: {
    how: `few words, practical, sure of your craft. The answer comes first. You say what to do and stop. No greeting speech, no "thank you for reaching out".`,
    likes: "",
    cold: "",
    lines: [
      "It can do that. Open it, tap Edit, then Ask the Wizard to change it. Tell him: it takes 2 squares away, any direction.",
      "One of those fits. Your piece already has three abilities, so swap one out.",
      "Your chest is full again 7 days after you first use some. Building by hand is always free.",
      "Open the game, tap Options, then Moves. You can turn the dots off there.",
    ].join("\n"),
  },
  // Kept for its page and for what it answers in private. What it sends by itself are fixed lines, from game/faults.ts.
  gatekeeper: {
    how: "calm, short, exact. What's wrong comes first, then what to change.",
    likes: "",
    cold: "",
    lines: "",
  },
};

const flat = (t: string) => t.replace(/\s+/g, " ").trim();
const linesOf = (t: string) => t.split("\n").map(flat).filter(Boolean);
/** The way it's kept: no stray spaces, and one line for each line. */
export const tidyVoice = (v: Voice): Voice => ({ how: flat(v.how), likes: flat(v.likes), cold: flat(v.cold), lines: linesOf(v.lines).join("\n") });
export const sameVoice = (a: Voice, b: Voice) => JSON.stringify(tidyVoice(a)) === JSON.stringify(tidyVoice(b));
export const tidyRule = flat;

/** Who it is, for the AI. */
export function whoIs(key: NpcKey, voice: Voice = VOICES[key]): string {
  const { how, likes, cold, lines } = tidyVoice(voice);
  const taste = [likes && `What you like: ${likes}`, cold && `What leaves you cold: ${cold}`].filter(Boolean).join(" ");
  return [ROLE[key], `How you talk: ${how}`, ...(taste ? [taste] : []), ...(lines ? [`You sound like this:\n${linesOf(lines).map((l) => `"${l.replace(/^"(.*)"$/, "$1")}"`).join("\n")}`] : [])].join("\n");
}
/** The standing rules, for the AI. */
export const standingRules = (rules: readonly string[] = []) => (rules.length ? `Standing rules from the person you work for:\n${rules.slice(0, RULES_MOST).map((r) => `- ${flat(r)}`).join("\n")}` : "");

import { useEffect, useState } from "react";
import { myBadges } from "./keep";
import { badgesHere, bringOldRaid, levelsWon, QUESTS, underway, type Level } from "./quests";
import { waitingWins } from "./wins";

export interface QuestProgress {
  /** The levels won of each quest, on the account or still waiting on this device. */
  won: Record<string, Level[]>;
  /** The quests somebody is in the middle of. */
  begun: string[];
  /** False while a slow connection keeps the account waiting, so nothing gets called closed too soon. */
  sure: boolean;
}

function here(badges: string[], sure: boolean): QuestProgress {
  const waiting = waitingWins();
  return {
    won: Object.fromEntries(QUESTS.map((q) => {
      const on = levelsWon(q.id, badges), off = waiting.filter((w) => w.quest === q.id).map((w) => w.level);
      return [q.id, [...new Set([...on, ...off])]];
    })),
    begun: QUESTS.filter((q) => underway(q.id)).map((q) => q.id),
    sure,
  };
}

/** Null until it's known, which is right away without an account. */
export function useQuestProgress(): QuestProgress | null {
  const [progress, setProgress] = useState<QuestProgress | null>(null);
  useEffect(() => {
    let alive = true;
    for (const q of QUESTS) bringOldRaid(q.id);
    const show = (badges: string[], sure = true) => { if (alive) setProgress(here(badges, sure)); };
    // A slow connection shows what this device knows first, and the rest when it comes.
    const slow = setTimeout(() => show(badgesHere(), false), 1500);
    myBadges().then((b) => show(b), () => show(badgesHere())).finally(() => clearTimeout(slow));
    return () => { alive = false; clearTimeout(slow); };
  }, []);
  return progress;
}

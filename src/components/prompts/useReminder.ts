import { useEffect, useState } from "react";
import { closeReminder, myProgress, reminderFits, type Progress, type Reminder } from "@/lib/get-started";
import { promptClosed, usePromptTurn } from "@/lib/prompt-turn";

/** A reminder for one moment. `now` says the moment is here. Gives the player's
 *  progress while the reminder may show, and closes it for good. */
export function useReminder(which: Exclude<Reminder, "start" | "notify" | "notify-again">, now: boolean): { progress: Progress | null; close: () => void } {
  const [progress, setProgress] = useState<Progress | null>(null);
  useEffect(() => {
    if (!now) return;
    let alive = true;
    myProgress()
      .then((p) => { if (alive && reminderFits(which, p)) setProgress(p); })
      .catch(() => {});
    return () => { alive = false; };
  }, [which, now]);
  const show = usePromptTurn("moment", now && !!progress);
  return {
    progress: show ? progress : null,
    close: () => {
      setProgress(null);
      promptClosed("moment");
      void closeReminder(which);
    },
  };
}

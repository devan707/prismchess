import { ask } from "@/components/ui/ask";
import { unfinishedWork } from "@/lib/sandbox-work";

/** Only one game is open in the full editor. Asks before another takes the place of one that
 *  was never saved. */
export async function mayReplaceWork(): Promise<boolean> {
  const w = unfinishedWork();
  if (!w) return true;
  return ask({
    title: `Replace ${w.name.trim() || "your unsaved game"}?`,
    line: "It has changes you haven't saved. Opening another game in the full editor takes its place.",
    yes: "Replace it",
    no: "Keep it",
    danger: true,
  });
}

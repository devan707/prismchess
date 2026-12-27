import { initialStateFromDesign } from "../rules";
import type { Color, Design, Move } from "../types";
import { lookBackOnce } from "./ask-look-back";
import { addReplies, repliesFrom } from "./losses";
import { loadTraining, saveTraining } from "./training";

/**
 * The computer lost, so it goes over the game and remembers better moves for
 * next time. Nobody has to ask, and it happens away from the page.
 */
export async function learnFromLoss(
  id: string,
  design: Design,
  history: Move[],
  computer: Color,
): Promise<void> {
  const look = await lookBackOnce(design, history, { loser: computer });
  const more = repliesFrom(initialStateFromDesign(design), history, look, computer);
  // Read again now, because practice may have saved something in the meantime.
  const t = loadTraining(id, design);
  saveTraining(id, { ...t, losses: t.losses + 1, replies: addReplies(t.replies, more) });
}

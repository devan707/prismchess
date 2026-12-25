import { designKey, withoutSpares } from "@/game/design-key";
import { BUILTIN_GAMES } from "@/game/library";
import type { Design } from "@/game/types";
import { lookAtChallenge } from "@/lib/multiplayer.functions";
import { findPlayable, type PlayableGame } from "@/lib/playable";

/** The game behind an open challenge: the board as it was posted, with the words,
 *  guide and maker of the game it came from, when it still is that game. Null when
 *  someone joined, or it ended. */
export async function challengeGame(matchId: string): Promise<PlayableGame | null> {
  const c = await lookAtChallenge({ data: { matchId } });
  if (!c) return null;
  const design = c.design as unknown as Design;
  const key = designKey(withoutSpares(design));
  const ours = BUILTIN_GAMES.find((g) => g.name === c.name && designKey(withoutSpares(g.build())) === key);
  const id = ours ? `builtin:${ours.id}` : c.slug && `published:${c.slug}`;
  const from = id ? await findPlayable(id).catch(() => null) : null;
  return { id: `challenge:${matchId}`, ...from, name: c.name, design };
}

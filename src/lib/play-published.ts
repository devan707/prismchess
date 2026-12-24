import { saveCurrentMeta, saveDesign } from "@/game/design";
import type { GameTutorial } from "@/game/tutorials";
import type { Design } from "@/game/types";
import { getPublishedGame } from "@/lib/social.functions";

/** Puts a shared game on the board. False when it's gone. */
export async function loadPublished(slug: string): Promise<boolean> {
  const res = await getPublishedGame({ data: { slug } }).catch(() => null);
  if (!res) return false;
  saveDesign(res.game.design as unknown as Design);
  saveCurrentMeta({
    id: `published:${res.game.id}`,
    name: res.game.name,
    description: res.game.description,
    tutorial: (res.game.tutorial as unknown as GameTutorial) ?? undefined,
  });
  return true;
}

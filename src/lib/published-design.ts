import { getPublishedGame } from "@/lib/social.functions";
import type { Design } from "@/game/types";

/** The board of a published game. Lists leave it out, so buttons fetch it. */
export async function publishedDesign(slug: string): Promise<Design | null> {
  const res = await getPublishedGame({ data: { slug } });
  return (res?.game.design as unknown as Design | undefined) ?? null;
}

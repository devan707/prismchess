// Server-only. The small picture beside a thread in the list: a picture from the post, or the game or piece that goes with it.
import type { Json } from "@/integrations/supabase/types";
import { postPictures } from "@/lib/post-media";
import { sharedCards, type SharedIds } from "@/lib/shared-cards.server";
import { readPictures } from "@/lib/updates";

export type Thumb = { kind: "picture"; src: string } | { kind: "ours"; id: string } | { kind: "piece"; def: Json; image: string | null };

export async function thumbsFor(threads: (SharedIds & { pictures: unknown })[]): Promise<(t: SharedIds & { pictures: unknown }) => Thumb | null> {
  const cardOf = await sharedCards(threads);
  return (t) => {
    const own = postPictures(t.pictures)[0] ?? readPictures(t.pictures)[0];
    if (own) return { kind: "picture", src: own.src };
    const card = cardOf(t);
    if (!card) return null;
    if (card.piece) return { kind: "piece", def: card.piece.def, image: card.piece.image_url };
    if (card.cover) return { kind: "picture", src: card.cover };
    // A game without a cover has nothing to show here.
    return card.post.kind === "builtin" ? { kind: "ours", id: card.post.id } : null;
  };
}

import type { Json } from "@/integrations/supabase/types";
import type { FeedItem } from "@/lib/feed.functions";
import { preview, type ForumAuthor } from "@/lib/forum.functions";
import { piecePost, postKey, type Post } from "@/lib/post";

/** One line of Home's "Latest" box. */
export interface LatestThing {
  kind: "topic" | "comment" | "piece";
  id: string;
  at: string;
  title: string;
  /** Its first words, or who said what. */
  line: string;
  /** How many new comments or pieces it stands for. For a topic, its replies. */
  count: number;
  /** Who made a piece. */
  by: string | null;
  /** The face beside a topic. */
  face: ForumAuthor | null;
  /** The game or piece it's about. */
  post: Post | null;
  cover: string | null;
  piece: { def: Json; image_url: string | null } | null;
}

/** Enough for the one line it gets on a wide screen. */
const LINE = 160;

/** A card of the feed as one line. New games have none: Home already leads with them. */
export function asLine(x: FeedItem): LatestThing | null {
  if (x.kind === "topic") {
    return {
      kind: "topic", id: x.id, at: x.at, title: x.title, line: preview(x.body, LINE), count: x.replies, by: null, face: x.author,
      post: x.shared?.post ?? null, cover: null, piece: null,
    };
  }
  if (x.kind === "comments") {
    const [c] = x.comments;
    return {
      kind: "comment", id: x.id, at: x.at, title: x.card.post.name, line: `${c.author ? c.author.display_name || c.author.username : "A player"}: ${preview(c.body, LINE)}`,
      count: x.comments.length, by: null, face: null, post: x.card.post, cover: x.card.cover, piece: x.card.piece,
    };
  }
  if (x.kind === "pieces") {
    const [p] = x.pieces, more = x.pieces.length - 1;
    return {
      kind: "piece", id: x.id, at: x.at, title: more ? `${p.name} and ${more} more` : p.name, line: preview(p.description, LINE), count: x.pieces.length,
      by: p.author ? p.author.display_name || p.author.username : null, face: null, post: piecePost(p), cover: null, piece: { def: p.def, image_url: p.image_url },
    };
  }
  return null;
}

/** The newest few out of a list that comes newest first. What is about the same game or piece
 *  shows once, and one place always goes to the forum, so a run of new pieces doesn't push it off. */
export function newestFew(things: LatestThing[], n = 3): LatestThing[] {
  const seen = new Set<string>();
  const once = things.filter((x) => {
    const about = x.post ? postKey(x.post) : x.id;
    return !seen.has(about) && !!seen.add(about);
  });
  const few = once.slice(0, n);
  if (few.some((x) => x.kind === "topic")) return few;
  const topic = once.find((x) => x.kind === "topic");
  return topic ? [...few.slice(0, n - 1), topic] : few;
}

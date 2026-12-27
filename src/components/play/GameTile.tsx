import { Link } from "@tanstack/react-router";
import { GameCover } from "@/components/GameCover";
import { SocialRow } from "@/components/social/SocialRow";
import { Card } from "@/components/ui/card";
import { startOf } from "@/lib/playable";
import type { Counts, Post } from "@/lib/post";
import { cn } from "@/lib/utils";

/** One game to pick. The picture and words open its choices, or its page when `page` says so. */
export function GameTile({ id, name, rows, cols, line, picture, post, given, off, page, tight = true, className }: {
  /** The id a started game carries, such as builtin:menagerie-8. */
  id: string;
  name: string;
  rows?: number | null;
  cols?: number | null;
  line?: string | null;
  picture?: string | null;
  /** What players like and talk about. Left out for a game that's only on this device. */
  post?: Post;
  given?: Counts;
  off?: boolean;
  page?: string;
  /** Narrow, so the hearts and comments go without the plays. */
  tight?: boolean;
  className?: string;
}) {
  return (
    <Card className={cn("flex h-full flex-col overflow-hidden transition hover:border-foreground/40", className)}>
      <Link {...((page ? { to: page } : startOf(id)) as { to: "/" })} className="flex flex-1 flex-col focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring">
        <GameCover name={name} id={id} src={picture} as="h3" lines={3} className="aspect-[4/3]" corner={rows && cols ? `${rows}×${cols}` : undefined} />
        {/* The space around it stays outside, or a third line peeks out under the two. */}
        {line && <span className="p-3 text-sm text-muted-foreground"><span className="line-clamp-2">{line}</span></span>}
      </Link>
      {post && <SocialRow post={post} given={given} off={off} tight={tight} image={post.kind === "game" ? picture ?? undefined : undefined} />}
    </Card>
  );
}

import { useEffect, useState } from "react";
import { MessageSquare } from "@/components/icons";
import { HeartButton } from "@/components/social/SocialRow";
import { Button } from "@/components/ui/button";
import type { Post } from "@/lib/post";
import { postOfMatch, readPost } from "@/lib/post.functions";
import { openComments } from "@/lib/social-store";
import { cn } from "@/lib/utils";

/** One quiet line at the end of a game: a heart, and a word about it. Give the game that was on
 *  the board, or the online match it was. Shows nothing for a game only its player has,
 *  or to the one who made it. */
export function AfterGame({ post, matchId, className }: { post?: Post | null; matchId?: string; className?: string }) {
  const [it, setIt] = useState<Awaited<ReturnType<typeof readPost>>>(null);
  const kind = post?.kind;
  const id = post?.id;
  useEffect(() => {
    let alive = true;
    setIt(null);
    const found = matchId ? postOfMatch({ data: { matchId } }) : kind && id ? readPost({ data: { kind, id } as never }) : null;
    found?.then((r) => { if (alive) setIt(r); }).catch(() => { /* the game is over either way */ });
    return () => { alive = false; };
  }, [kind, id, matchId]);
  if (!it || it.mine) return null;
  return (
    <div className={cn("flex items-center justify-center gap-1 border-t pt-2 animate-in fade-in duration-300 motion-reduce:animate-none", className)}>
      <span className="mr-1 text-sm text-muted-foreground">Liked it?</span>
      <HeartButton post={it.post} given={it.counts} />
      {!it.off && <Button variant="ghost" className="px-2" onClick={() => openComments(it.post)}><MessageSquare /> Leave a comment</Button>}
    </div>
  );
}

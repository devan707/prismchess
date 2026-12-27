import { useEffect, useRef, useState } from "react";
import { MessageSquare } from "@/components/icons";
import { AvatarFace } from "@/components/profile/AvatarFace";
import { RateGame } from "@/components/social/RateGame";
import { HeartButton } from "@/components/social/SocialRow";
import { Button } from "@/components/ui/button";
import type { Post } from "@/lib/post";
import { gameOver, type GameOver } from "@/lib/post.functions";
import { openComments, usePost } from "@/lib/social-store";
import { cn } from "@/lib/utils";
import { when } from "@/lib/when";

/** The end of a game, as far as the game itself goes: rate it, say a word about it, and what
 *  somebody else said. Give the game that was on the board, or the online match it was. Shows
 *  nothing for a game only its player has, or to the one who made it. */
export function AfterGame({ post, matchId, tapped, skip, onDone, className }: {
  post?: Post | null;
  matchId?: string;
  /** The rating they already tapped. */
  tapped?: number;
  /** Something waits behind the rating. */
  skip?: boolean;
  /** They rated it, went past it, or there was nothing to rate. Said once. */
  onDone?: () => void;
  className?: string;
}) {
  const [it, setIt] = useState<GameOver | null>(null);
  const kind = post?.kind;
  const id = post?.id;
  const told = useRef(onDone);
  told.current = onDone;
  useEffect(() => {
    let alive = true;
    setIt(null);
    const found = matchId ? gameOver({ data: { matchId } }) : kind && id ? gameOver({ data: { post: { kind, id } } as never }) : null;
    if (!found) { told.current?.(); return; }
    found.then((r) => {
      if (!alive) return;
      setIt(r);
      if (!r || r.mine || !r.score || (r.rated && !tapped)) told.current?.();
    }).catch(() => { if (alive) told.current?.(); /* the game is over either way */ });
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kind, id, matchId]);
  if (!it || it.mine) return null;
  return <Shown it={it} tapped={tapped} skip={skip} onDone={onDone} className={className} />;
}

function Shown({ it, tapped, skip, onDone, className }: { it: GameOver; tapped?: number; skip?: boolean; onDone?: () => void; className?: string }) {
  const { post, latest } = it;
  const { comments } = usePost(post, it.counts);
  const name = latest?.author ? latest.author.display_name ?? latest.author.username : "A player";
  return (
    <section aria-label={`About ${post.name}`} className={cn("space-y-2 border-t pt-3 text-center animate-in fade-in duration-300 motion-reduce:animate-none", className)}>
      {it.score && <RateGame post={post} rated={it.rated} score={it.score} comments={it.off ? null : comments} maker={post.kind === "game"} tapped={tapped} skip={skip} onDone={onDone} />}
      {latest && (
        <div className="flex items-start gap-2.5 rounded-lg bg-muted/50 p-2.5 text-left">
          <span aria-hidden className="flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-full bg-muted text-xs">
            <AvatarFace avatar={latest.author?.avatar} name={latest.author ? name : null} />
          </span>
          <div className="min-w-0 flex-1">
            <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <span className="truncate text-sm font-medium text-foreground">{name}</span>
              {latest.maker && <span className="shrink-0 rounded border border-primary/40 px-1.5 text-[0.6875rem] font-semibold leading-[1.125rem] text-primary">Maker</span>}
              <span className="shrink-0">{when(latest.created_at)}</span>
            </p>
            <p className="line-clamp-3 text-sm [overflow-wrap:anywhere]">{latest.body}</p>
          </div>
          <Button variant="ghost" size="sm" className="-my-1 min-h-11 shrink-0 px-2" aria-label={`Reply to ${name}`} onClick={() => openComments(post, { id: latest.id, name })}>Reply</Button>
        </div>
      )}
      <div className="flex items-center justify-center gap-1">
        {!it.score && <span className="mr-1 text-sm text-muted-foreground">Liked it?</span>}
        <HeartButton post={post} given={it.counts} />
        {!it.off && <Button variant="ghost" className="px-2" onClick={() => openComments(post)}><MessageSquare /> {comments > 1 ? `See all ${comments} comments` : "Leave a comment"}</Button>}
      </div>
    </section>
  );
}

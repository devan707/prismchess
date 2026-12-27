import type { ReactNode } from "react";
import { Heart, MessageSquare, Play, Share2 } from "@/components/icons";
import { ScoreMark } from "@/components/social/Prisms";
import { pageOf, postKey, short, type Counts, type Post } from "@/lib/post";
import { scoreOf } from "@/lib/rating";
import { like, openComments, openShare, usePost } from "@/lib/social-store";
import { cn } from "@/lib/utils";

const BUTTON = "inline-flex h-11 min-w-11 cursor-pointer items-center justify-center gap-1.5 rounded-md px-1.5 text-sm tabular-nums transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring";
/** On a card half a phone wide, where four things with big numbers still fit on one line. */
const TIGHT = "min-w-8 gap-1 px-[3px] text-xs [&_svg]:h-4 [&_svg]:w-4";
const QUIET = "text-muted-foreground hover:text-foreground";

/** Under every game and piece, as under a post: a heart, the comments, how often it was
 *  played, what players gave it, and share. A number shows once there is one. */
export function SocialRow({ post, given, off, tight, narrow = tight, share = true, onComments, image, className, children }: {
  post: Post;
  /** The numbers the page already knows. Our own games look theirs up. */
  given?: Counts;
  /** Its maker turned comments off. */
  off?: boolean;
  /** For a narrow card: closer together. */
  tight?: boolean;
  /** No room for a fifth thing, so the score and the plays stand above the others. A tight one always is. */
  narrow?: boolean;
  share?: boolean;
  /** On its own page, the comments are right there. */
  onComments?: () => void;
  /** The picture people will see when it's shared, when that isn't the usual one. */
  image?: string;
  className?: string;
  children?: ReactNode;
}) {
  const { comments, plays, score } = usePost(post, given);
  const above = narrow && !!score && !!scoreOf(score);
  const played = plays > 0 && (
    <span className={cn("inline-flex h-11 items-center gap-1 px-1 text-sm tabular-nums text-muted-foreground", tight && "gap-0.5 px-0 text-xs", above && "h-auto px-0 text-xs")}>
      <Play className={tight ? "h-3 w-3" : "h-3.5 w-3.5"} aria-hidden /> {short(plays)}
      <span className="sr-only">{plays === 1 ? "play" : "plays"}</span>
    </span>
  );
  return (
    <div data-social={postKey(post)} className={cn("flex items-center justify-between pb-1", above && "flex-wrap", tight ? "px-1" : "px-1.5", className)}>
      {above && <div className="flex basis-full items-center justify-between px-1.5 pt-1.5"><ScoreMark score={score} className="text-xs" />{played}</div>}
      <HeartButton post={post} given={given} className={tight ? TIGHT : undefined} />
      {!off && (
        <button
          type="button"
          aria-label={`Comments on ${post.name}${comments ? `, ${comments} so far` : ""}`}
          onClick={() => (onComments ? onComments() : openComments(post))}
          className={cn(BUTTON, QUIET, tight && TIGHT)}
        >
          <MessageSquare className="h-[1.125rem] w-[1.125rem]" aria-hidden /> {comments > 0 && short(comments)}
        </button>
      )}
      {!above && played}
      {!narrow && <ScoreMark score={score} className="h-11 px-1" />}
      {children}
      {share && (
        <button
          type="button"
          aria-label={`Share ${post.name}`}
          onClick={() => openShare({ post, name: post.name, path: pageOf(post), image })}
          className={cn(BUTTON, QUIET, tight && TIGHT)}
        >
          <Share2 className="h-[1.125rem] w-[1.125rem]" aria-hidden />
        </button>
      )}
    </div>
  );
}

export function HeartButton({ post, given, className }: { post: Post; given?: Counts; className?: string }) {
  const { liked, ...counts } = usePost(post, given);
  return (
    <button
      type="button"
      aria-pressed={liked}
      aria-label={`Like ${post.name}${counts.likes ? `, ${counts.likes} so far` : ""}`}
      onClick={() => void like(post, counts)}
      className={cn(BUTTON, "active:scale-95 motion-reduce:active:scale-100", liked ? "text-heart" : QUIET, className)}
    >
      <Heart className={cn("h-[1.125rem] w-[1.125rem]", liked && "fill-current")} aria-hidden /> {counts.likes > 0 && short(counts.likes)}
    </button>
  );
}

/** The numbers a list row carries, as the card wants them. */
export const countsOf = (r: { like_count: number; comment_count: number; play_count: number; rating_count?: number; rating_sum?: number }): Counts =>
  ({ likes: r.like_count, comments: r.comment_count, plays: r.play_count, score: { count: r.rating_count ?? 0, sum: r.rating_sum ?? 0 } });

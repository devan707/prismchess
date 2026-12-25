import type { ReactNode } from "react";
import { Heart, MessageSquare, Play, Share2 } from "@/components/icons";
import { pageOf, postKey, short, type Counts, type Post } from "@/lib/post";
import { like, openComments, openShare, usePost } from "@/lib/social-store";
import { cn } from "@/lib/utils";

const BUTTON = "inline-flex h-11 min-w-11 cursor-pointer items-center justify-center gap-1.5 rounded-md px-1.5 text-sm tabular-nums transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring";
const QUIET = "text-muted-foreground hover:text-foreground";

/** Under every game and piece, as under a post: a heart, the comments, how often it was
 *  played, and share. A number shows once there is one. */
export function SocialRow({ post, given, off, tight, share = true, onComments, image, className, children }: {
  post: Post;
  /** The numbers the page already knows. Our own games look theirs up. */
  given?: Counts;
  /** Its maker turned comments off. */
  off?: boolean;
  /** For a narrow card: without the plays. */
  tight?: boolean;
  share?: boolean;
  /** On its own page, the comments are right there. */
  onComments?: () => void;
  /** The picture people will see when it's shared, when that isn't the usual one. */
  image?: string;
  className?: string;
  children?: ReactNode;
}) {
  const { comments, plays } = usePost(post, given);
  return (
    <div data-social={postKey(post)} className={cn("flex items-center justify-between px-1.5 pb-1", className)}>
      <HeartButton post={post} given={given} />
      {!off && (
        <button
          type="button"
          aria-label={`Comments on ${post.name}${comments ? `, ${comments} so far` : ""}`}
          onClick={() => (onComments ? onComments() : openComments(post))}
          className={cn(BUTTON, QUIET)}
        >
          <MessageSquare className="h-[1.125rem] w-[1.125rem]" aria-hidden /> {comments > 0 && short(comments)}
        </button>
      )}
      {!tight && plays > 0 && (
        <span className="inline-flex h-11 items-center gap-1 px-1 text-sm tabular-nums text-muted-foreground">
          <Play className="h-3.5 w-3.5" aria-hidden /> {short(plays)}
          <span className="sr-only">{plays === 1 ? "play" : "plays"}</span>
        </span>
      )}
      {children}
      {share && (
        <button
          type="button"
          aria-label={`Share ${post.name}`}
          onClick={() => openShare({ post, name: post.name, path: pageOf(post), image })}
          className={cn(BUTTON, QUIET)}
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
export const countsOf = (r: { like_count: number; comment_count: number; play_count: number }): Counts =>
  ({ likes: r.like_count, comments: r.comment_count, plays: r.play_count });

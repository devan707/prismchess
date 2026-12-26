import { useState } from "react";
import { Link, useLocation } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { errorText } from "@/components/forum/parts";
import { Heart } from "@/components/icons";
import { react, toggleLike } from "@/lib/forum.functions";
import { flip, REACTIONS, type Reacted, type ReactionCode } from "@/lib/reactions";
import { short } from "@/lib/post";

export interface Liked extends Reacted { id: string; like_count: number; liked_by_me: boolean }

const flipLike = <T extends Liked>(p: T): T => ({ ...p, liked_by_me: !p.liked_by_me, like_count: Math.max(0, p.like_count + (p.liked_by_me ? -1 : 1)) });

/** Shows a tap at once, and takes it back if it didn't arrive. */
export function useReacting(change: (id: string, to: <T extends Liked>(post: T) => T) => void) {
  const like = useServerFn(toggleLike);
  const send = useServerFn(react);
  return async (targetType: "topic" | "reply", post: Liked, code: ReactionCode | "heart") => {
    const tap = <T extends Liked>(p: T): T => (code === "heart" ? flipLike(p) : flip(p, code));
    change(post.id, tap);
    try {
      if (code === "heart") await like({ data: { targetType, targetId: post.id } });
      else await send({ data: { targetType, targetId: post.id, code, on: !post.mine.includes(code) } });
    } catch (e) {
      change(post.id, tap);
      toast.error(errorText(e));
    }
  };
}

/** The heart, then the four reactions. Only the ones in use show, and + opens the rest. */
export function Reactions({ post, what, onTap, joinTo }: {
  post: Liked;
  what: string;
  onTap: (code: ReactionCode | "heart") => void;
  /** For someone who can't react yet: every button takes them there. */
  joinTo?: string;
}) {
  const { href } = useLocation();
  const [open, setOpen] = useState(false);
  const n = (code: ReactionCode) => post.reactions[code] ?? 0;
  if (joinTo) {
    const faces = REACTIONS.filter((r) => n(r.code) > 0);
    return (
      <div className="flex flex-wrap items-center gap-1">
        {[{ code: "heart", face: <Heart className="h-3.5 w-3.5" aria-hidden />, name: "Like", n: post.like_count }, ...faces.map((r) => ({ ...r, n: n(r.code) }))].map((r) => (
          <Link key={r.code} to={joinTo as never} search={{ redirect: href } as never} className="react" aria-label={`${r.name}, ${r.n} so far. Sign in to react to this ${what}`}>
            <span className="text-sm leading-none">{r.face}</span> {r.n > 0 && short(r.n)}
          </Link>
        ))}
      </div>
    );
  }
  return (
    <div className="flex flex-wrap items-center gap-1">
      <button type="button" className={`react ${post.liked_by_me ? "text-heart" : ""}`} aria-pressed={post.liked_by_me} aria-label={`Like this ${what}, ${post.like_count} so far`} onClick={() => onTap("heart")}>
        <Heart className={`h-3.5 w-3.5 ${post.liked_by_me ? "fill-current text-heart" : ""}`} aria-hidden /> {post.like_count > 0 && short(post.like_count)}
      </button>
      {REACTIONS.map(({ code, face, name }) => (n(code) > 0 || open) && (
        <button key={code} type="button" className="react" aria-pressed={post.mine.includes(code)} aria-label={`${name}, ${n(code)} so far`} title={name} onClick={() => { onTap(code); setOpen(false); }}>
          <span className="text-sm leading-none">{face}</span>{n(code) > 0 && short(n(code))}
        </button>
      ))}
      {!open && REACTIONS.some((r) => n(r.code) === 0) && (
        <button type="button" className="react text-base" aria-label={`Add a reaction to this ${what}`} onClick={() => setOpen(true)}>+</button>
      )}
    </div>
  );
}

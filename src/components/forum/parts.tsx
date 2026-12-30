import { useState } from "react";
import { Link, useLocation } from "@tanstack/react-router";
import { Gamepad2, Heart, Megaphone, Star } from "@/components/icons";
import { NameBadges } from "@/components/badges/BadgePicture";
import { LitFace } from "@/components/give/Lit";
import { LevelTag } from "@/components/levels/LevelTag";
import { AvatarFace } from "@/components/profile/AvatarFace";
import { NpcTag } from "@/components/social/NpcTag";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { when } from "@/lib/when";
import { updateLabel } from "@/lib/updates";
import type { ForumAuthor } from "@/lib/forum.functions";
import { npcBehind } from "@/lib/npcs";
import { HouseRulesLink } from "@/components/HouseRulesLink";

export const errorText = (e: unknown, fallback = "Something went wrong. Try again.") =>
  e instanceof Error && e.message ? e.message : fallback;

/** What a round picture needs. An NPC shows their portrait. For a player an uploaded picture always goes first. */
export type Face = Partial<ForumAuthor> & Pick<ForumAuthor, "username" | "name" | "avatar">;

export function Avatar({ author, className = "h-8 w-8 text-sm", loaded = true }: { author: Face | null; className?: string; loaded?: boolean }) {
  const npc = npcBehind(author);
  return (
    <LitFace name={author?.username} className={className}>
      {loaded && (author?.avatar_url && !npc
        ? <img src={author.avatar_url} alt="" loading="lazy" className="h-full w-full object-cover" />
        : <AvatarFace avatar={author?.avatar} name={author?.name} npc={npc?.key} />)}
    </LitFace>
  );
}

/** Who wrote a post and when. Players also get a link to that person's page. */
export function Byline({ author, at, edited }: { author: ForumAuthor | null; at: string; edited?: boolean }) {
  return (
    <div className="flex min-w-0 items-center gap-2 text-xs text-muted-foreground">
      <Avatar author={author} />
      <div className="min-w-0">
        <div className="flex min-w-0 items-center gap-1.5 text-sm font-medium text-foreground">
          {author?.username ? (
            <Link to="/u/$username" params={{ username: author.username }} className="truncate hover:underline">{author.name}</Link>
          ) : (
            <span className="truncate">{author?.name ?? "Former player"}</span>
          )}
          {author?.npc ? <NpcTag /> : <LevelTag level={author?.level} />}
          <NameBadges ids={author?.badges} featured={author?.featured} />
        </div>
        <time dateTime={at} title={new Date(at).toLocaleString()}>{when(at)}</time>
        {edited && " · edited"}
      </div>
    </div>
  );
}

/** `joinTo` is set for someone who can't like yet: the heart takes them there. */
export function LikeButton({ liked, count, what, onClick, joinTo }: { liked: boolean; count: number; what: string; onClick: () => void; joinTo?: string }) {
  const { href } = useLocation();
  if (joinTo) {
    return (
      <Link
        to={joinTo as never}
        search={{ redirect: href } as never}
        aria-label={`${count} ${count === 1 ? "like" : "likes"}. Sign in to like this ${what}`}
        className="inline-flex h-11 min-w-11 items-center justify-center gap-1.5 rounded px-2 text-sm text-muted-foreground hover:text-foreground"
      >
        <Heart className="h-4 w-4" /> {count}
      </Link>
    );
  }
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={liked}
      aria-label={`Like this ${what}, ${count} so far`}
      className={`inline-flex h-11 min-w-11 items-center justify-center gap-1.5 rounded px-2 text-sm ${liked ? "text-primary" : "text-muted-foreground hover:text-foreground"}`}
    >
      <Heart className={`h-4 w-4 ${liked ? "fill-current" : ""}`} /> {count}
    </button>
  );
}

export function TopicLabels({ kind, announcement, featured, game }: { kind: string | null; announcement?: boolean; featured?: boolean; game?: string | null }) {
  const update = updateLabel(kind) ?? (announcement ? "Announcement" : null);
  if (!update && !featured && !game) return null;
  const chip = "inline-flex max-w-full items-center gap-1 rounded bg-primary/15 px-1.5 py-0.5 text-xs font-medium text-foreground";
  return (
    <div className="mb-1.5 flex flex-wrap items-center gap-1.5">
      {update && <span className={chip}><Megaphone className="h-3 w-3" aria-hidden /> {update}</span>}
      {featured && <span className={chip}><Star className="h-3 w-3" aria-hidden /> Featured</span>}
      {game && <span className={chip}><Gamepad2 className="h-3 w-3 shrink-0" aria-hidden /> <span className="truncate">{game}</span></span>}
    </div>
  );
}

export function Loading({ rows = 3 }: { rows?: number }) {
  return (
    <div role="status" aria-label="Loading" className="space-y-2">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="prism-panel h-24 animate-pulse rounded-xl border motion-reduce:animate-none" />
      ))}
    </div>
  );
}

/** Shown by every box where a player writes something other players read. */
export function PostingAs({ me }: { me: { name: string } | null }) {
  return (
    <p className="text-xs text-muted-foreground">
      {me && (
        <>
          Posting as <strong className="text-foreground">{me.name}</strong>.{" "}
          <Link to="/profile" className="underline hover:text-foreground">Change name</Link>.{" "}
        </>
      )}
      Anyone can read this, even without an account, and it can show up in search engines. Be kind, and keep real
      names, schools, addresses, emails and phone numbers out of posts. <HouseRulesLink />
    </p>
  );
}

/** Edit your own post in place. */
export function EditBox({ body, onSave, onCancel }: { body: string; onSave: (body: string) => Promise<void>; onCancel: () => void }) {
  const [text, setText] = useState(body);
  const [busy, setBusy] = useState(false);
  return (
    <form
      className="mt-3 space-y-2"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        await onSave(text.trim()).finally(() => setBusy(false));
      }}
    >
      <Textarea autoFocus aria-label="Edit your post" rows={5} maxLength={8000} value={text} onChange={(e) => setText(e.target.value)} />
      <div className="flex gap-2">
        <Button type="submit" disabled={busy || !text.trim() || text.trim() === body}>Save</Button>
        <Button type="button" variant="ghost" onClick={onCancel}>Cancel</Button>
      </div>
    </form>
  );
}

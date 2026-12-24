import { useState, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowLeft, Gamepad2, Heart, Megaphone, Star } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { when } from "@/lib/when";
import { updateLabel } from "@/lib/updates";
import type { ForumAuthor } from "@/lib/forum.functions";

export const errorText = (e: unknown, fallback = "Something went wrong. Try again.") =>
  e instanceof Error && e.message ? e.message : fallback;

export function BackToForum() {
  return (
    <Link to="/forum" className="inline-flex min-h-11 items-center text-sm text-muted-foreground hover:text-foreground">
      <ArrowLeft className="mr-1 h-4 w-4" /> Community
    </Link>
  );
}

export function Avatar({ author, className = "h-8 w-8 text-sm" }: { author: ForumAuthor | null; className?: string }) {
  return (
    <span aria-hidden className={`flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-muted ${className}`}>
      {author?.avatar_url
        ? <img src={author.avatar_url} alt="" loading="lazy" className="h-full w-full object-cover" />
        : (author?.avatar ?? author?.name[0]?.toUpperCase() ?? "?")}
    </span>
  );
}

/** Who wrote a post and when, with a link to their page. */
export function Byline({ author, at, edited }: { author: ForumAuthor | null; at: string; edited?: boolean }) {
  return (
    <div className="flex min-w-0 items-center gap-2 text-xs text-muted-foreground">
      <Avatar author={author} />
      <div className="min-w-0">
        {author ? (
          <Link to="/u/$username" params={{ username: author.username }} className="block truncate text-sm font-medium text-foreground hover:underline">
            {author.name}
          </Link>
        ) : (
          <span className="block text-sm font-medium text-foreground">Former player</span>
        )}
        <time dateTime={at} title={new Date(at).toLocaleString()}>{when(at)}</time>
        {edited && " · edited"}
      </div>
    </div>
  );
}

export function LikeButton({ liked, count, what, onClick }: { liked: boolean; count: number; what: string; onClick: () => void }) {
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

/** A dashed box for "nothing here", "couldn't load" and the like. */
export function Notice({ children }: { children: ReactNode }) {
  return (
    <div role="status" className="prism-panel space-y-3 rounded-xl border border-dashed p-8 text-center text-sm text-muted-foreground">
      {children}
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
      Be kind, and keep real names, schools, addresses and phone numbers out of posts.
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
        <Button type="submit" className="h-11" disabled={busy || !text.trim() || text.trim() === body}>Save</Button>
        <Button type="button" className="h-11" variant="ghost" onClick={onCancel}>Cancel</Button>
      </div>
    </form>
  );
}

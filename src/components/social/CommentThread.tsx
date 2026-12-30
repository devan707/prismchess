import { Link } from "@tanstack/react-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { HouseRulesLink } from "@/components/HouseRulesLink";
import { HiddenNote } from "@/components/HiddenNote";
import { Heart, Send, Trash2, X } from "@/components/icons";
import { NameBadges } from "@/components/badges/BadgePicture";
import { LevelTag } from "@/components/levels/LevelTag";
import { LitFace } from "@/components/give/Lit";
import { AvatarFace } from "@/components/profile/AvatarFace";
import { StayInTouchLine } from "@/components/prompts/StayInTouch";
import { useStayInTouch } from "@/components/prompts/useStayInTouch";
import { NpcTag } from "@/components/social/NpcTag";
import { ReportDialog } from "@/components/social/ReportDialog";
import { ask } from "@/components/ui/ask";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { did } from "@/lib/levels";
import { draftFor, keepDraft } from "@/lib/after-sign-in";
import { adminDeleteGameComment } from "@/lib/admin.functions";
import { markLinkRead } from "@/lib/notifications.functions";
import { pageOf, postKey, short, threads, type Order, type Post } from "@/lib/post";
import { addComment, deleteComment, likeComment, readComments, switchComments, type Comment, type CommentsPage } from "@/lib/post.functions";
import { canAct, setCounts, useViewer } from "@/lib/social-store";
import { cn } from "@/lib/utils";
import { when } from "@/lib/when";

const nameOf = (c: Comment) => (c.author ? (c.author.display_name ?? c.author.username) : "A former player");
const problem = (e: unknown) => toast.error(e instanceof Error && e.message ? e.message : "That didn't work. Try again.");
/** How many show before "Show more". */
const PAGE = 20;
const REPLIES = 2;

/** Everything said about a game or piece, and the box to say something. In the sheet over a
 *  feed the box stays at the bottom, by the thumb; on a page it's above the comments. */
export function CommentThread({ post, sheet, answering }: { post: Post; sheet?: boolean; answering?: { id: string; name: string } | null }) {
  const viewer = useViewer();
  const [page, setPage] = useState<CommentsPage | null | undefined>();
  const [failed, setFailed] = useState(false);
  const [order, setOrder] = useState<Order>("new");
  const [shown, setShown] = useState(PAGE);
  const [text, setText] = useState("");
  const [replyTo, setReplyTo] = useState<{ id: string; name: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [fresh, setFresh] = useState<string | null>(null);
  const [answers, setAnswers] = useState(false);
  const touch = useStayInTouch("later", answers);
  const box = useRef<HTMLTextAreaElement>(null);
  const key = postKey(post);
  const { kind, id } = post;

  const load = useCallback(async () => {
    try {
      const now = await readComments({ data: { kind, id } });
      setPage(now);
      setFailed(false);
      // While they're off, the number would promise something nobody else can open.
      if (now) setCounts({ kind, id }, now.off && !now.canSwitch ? { ...now.counts, comments: 0 } : now.counts);
      return now;
    } catch {
      setFailed(true);
      return null;
    }
  }, [kind, id]);

  // Again once we know who is looking: what they liked, hid or blocked changes what shows.
  useEffect(() => {
    if (!viewer) return;
    let alive = true;
    void load().then((now) => {
      // Seeing the comments answers their notices in the bell.
      if (alive && now && viewer === "player") markLinkRead({ data: { link: pageOf(now.post) } }).catch(() => {});
    });
    return () => { alive = false; };
  }, [load, viewer]);

  useEffect(() => {
    const kept = draftFor(key);
    setText(kept?.text ?? "");
    setReplyTo(answering ?? kept?.replyTo ?? null);
  }, [key, answering]);
  // Opened to answer someone: the box is ready as soon as it's there.
  const ready = !!page;
  useEffect(() => { if (answering && ready) box.current?.focus(); }, [answering, ready]);
  const write = (t: string, to = replyTo) => { setText(t); setReplyTo(to); keepDraft(key, { text: t, replyTo: to }); };
  const answer = (c: Comment) => { write(text, { id: c.id, name: nameOf(c) }); requestAnimationFrame(() => box.current?.focus()); };

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    const body = text.trim();
    if (!body || busy) return;
    if (!(await canAct("comment", page?.post ?? post))) return;
    setBusy(true);
    try {
      const { id: said } = await addComment({ data: { post: { kind, id }, body, replyTo: replyTo?.id ?? null } });
      write("", null);
      did(replyTo ? "You replied" : "You commented");
      setFresh(said);
      setAnswers(true);
      await load();
      requestAnimationFrame(() => document.getElementById(`c-${said}`)?.scrollIntoView({ block: "nearest", behavior: "smooth" }));
    } catch (err) { problem(err); }
    finally { setBusy(false); }
  };

  const heart = async (c: Comment) => {
    if (!(await canAct("comment", page?.post ?? post))) return;
    const put = (on: boolean) => setPage((p) => p && {
      ...p, comments: p.comments.map((x) => (x.id === c.id && x.liked !== on ? { ...x, liked: on, like_count: Math.max(0, x.like_count + (on ? 1 : -1)) } : x)),
    });
    put(!c.liked);
    try { await likeComment({ data: { commentId: c.id, on: !c.liked } }); } catch (err) { put(c.liked); problem(err); }
  };

  const remove = async (c: Comment, replies: number) => {
    const line = replies ? `The ${replies === 1 ? "reply" : `${replies} replies`} under it ${replies === 1 ? "goes" : "go"} too. This can't be undone.` : "This can't be undone.";
    if (!(await ask({ title: c.mine ? "Delete your comment?" : "Delete this comment?", line, yes: "Delete", danger: true }))) return;
    try {
      await (c.mine ? deleteComment({ data: { commentId: c.id } }) : adminDeleteGameComment({ data: { commentId: c.id } }));
      if (replyTo?.id === c.id) write(text, null);
      await load();
    } catch (err) { problem(err); }
  };

  const flip = async () => {
    if (!page) return;
    if (!page.off && !(await ask({ title: "Turn comments off?", line: "Nobody can write here, and what was written is hidden until you turn them on again. Likes stay.", yes: "Turn off" }))) return;
    try {
      const { off } = await switchComments({ data: { post: { kind, id }, off: !page.off } });
      setPage({ ...page, off });
      toast.success(off ? "Comments are off" : "Comments are on");
    } catch (err) { problem(err); }
  };

  const all = threads(page?.comments ?? [], order);
  // Your own newest one leads, whatever the order, so you see it land.
  const lead = fresh ? all.findIndex((t) => t.top.id === fresh) : -1;
  if (lead > 0) all.unshift(...all.splice(lead, 1));

  const writer = page && !page.off && (
    <form onSubmit={send} className={cn("space-y-2", sheet && "border-t bg-popover p-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))]")}>
      {touch.offer && !text && <StayInTouchLine touch={touch} text="Tell me when someone answers" />}
      {replyTo && (
        <div className="flex items-center gap-1 text-xs text-muted-foreground">
          <span className="min-w-0 truncate">Replying to <span className="font-medium text-foreground">{replyTo.name}</span></span>
          <button type="button" aria-label="Don't reply" onClick={() => write(text, null)} className="-my-3 flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center hover:text-foreground"><X className="h-3.5 w-3.5" /></button>
        </div>
      )}
      <div className="flex items-end gap-2">
        <Textarea
          ref={box} value={text} onChange={(e) => write(e.target.value)} maxLength={1000} rows={1} readOnly={busy}
          aria-label={replyTo ? `Reply to ${replyTo.name}` : "Write a comment"} placeholder={replyTo ? "Write a reply" : "Write a comment"}
          className="max-h-32 min-h-11 flex-1 resize-none [field-sizing:content]"
        />
        <Button type="submit" size="icon" className="h-11 w-11 shrink-0" aria-label={replyTo ? "Post your reply" : "Post your comment"} disabled={busy || !text.trim()}><Send /></Button>
      </div>
      {text.trim() !== "" && (
        <p className="text-xs text-muted-foreground">
          Anyone can read this. Be kind, and leave out real names, schools, addresses and phone numbers. <HouseRulesLink />
        </p>
      )}
    </form>
  );

  const list = page === undefined ? (
    failed ? (
      <div className="py-8 text-center text-sm text-muted-foreground">
        <p>Couldn't load the comments.</p>
        <Button variant="outline" className="mt-3" onClick={() => void load()}>Try again</Button>
      </div>
    ) : (
      <div role="status" aria-label="Loading comments" className="space-y-4 py-2">
        {[0, 1].map((i) => <div key={i} className="h-14 animate-pulse rounded-lg bg-muted/50 motion-reduce:animate-none" />)}
      </div>
    )
  ) : page === null ? (
    <p className="py-8 text-center text-sm text-muted-foreground">This isn't here anymore.</p>
  ) : (
    <>
      {page.off && (
        <p className="py-3 text-sm text-muted-foreground">
          {page.canSwitch ? `Comments are off. Only ${page.staff ? "its maker" : "you"} and the Prism Chess team still see what was written.` : "Its maker turned comments off."}
        </p>
      )}
      {!page.off && all.length === 0 && (
        <p className={cn("text-sm text-muted-foreground", sheet ? "py-10 text-center" : "py-2")}>No comments yet. Say what you think of it.</p>
      )}
      {all.length > 7 && (
        <div role="group" aria-label="Which comments come first" className="flex gap-1 pb-1">
          <button type="button" className="pick px-3" aria-pressed={order === "new"} onClick={() => setOrder("new")}>Newest</button>
          <button type="button" className="pick px-3" aria-pressed={order === "top"} onClick={() => setOrder("top")}>Most liked</button>
        </div>
      )}
      <ul className="space-y-1">
        {all.slice(0, shown).map(({ top, replies }) => (
          <Said key={top.id} top={top} replies={replies} page={page} fresh={fresh} onHeart={heart} onAnswer={answer} onDelete={remove} />
        ))}
      </ul>
      {all.length > shown && (
        <Button variant="outline" className="mt-3 w-full" onClick={() => setShown((n) => n + PAGE)}>Show more comments</Button>
      )}
      {page.canSwitch && (
        <button type="button" onClick={() => void flip()} className="mt-4 inline-flex min-h-11 cursor-pointer items-center text-sm font-medium text-muted-foreground underline underline-offset-4 hover:text-foreground">
          {page.off ? "Turn comments on" : "Turn comments off"}
        </button>
      )}
    </>
  );

  return sheet ? (
    <>
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-2" data-comments={key}>{list}</div>
      {writer}
    </>
  ) : (
    <div className="space-y-4" data-comments={key}>
      {writer}
      <div>{list}</div>
    </div>
  );
}

function Said({ top, replies, page, fresh, onHeart, onAnswer, onDelete }: {
  top: Comment; replies: Comment[]; page: CommentsPage; fresh: string | null;
  onHeart: (c: Comment) => void; onAnswer: (c: Comment) => void; onDelete: (c: Comment, replies: number) => void;
}) {
  const [open, setOpen] = useState(false);
  // One you just wrote is never folded away.
  const all = open || replies.length <= REPLIES + 1 || replies.some((r) => r.id === fresh);
  const names = new Map([top, ...replies].map((c) => [c.id, nameOf(c)]));
  const one = (c: Comment, under?: boolean) => (
    <One c={c} under={under} page={page} fresh={c.id === fresh} answers={c.reply_to ? names.get(c.reply_to) : undefined}
      onHeart={() => onHeart(c)} onAnswer={page.off ? undefined : () => onAnswer(c)} onDelete={() => onDelete(c, under ? 0 : replies.length)} />
  );
  return (
    <li>
      {one(top)}
      {replies.length > 0 && (
        <ul className="ml-4 border-l pl-3.5">
          {(all ? replies : replies.slice(0, REPLIES)).map((r) => <li key={r.id}>{one(r, true)}</li>)}
          {!all && (
            <li>
              <button type="button" onClick={() => setOpen(true)} className="inline-flex min-h-11 cursor-pointer items-center text-xs font-semibold text-muted-foreground hover:text-foreground">
                Show {replies.length - REPLIES} more replies
              </button>
            </li>
          )}
        </ul>
      )}
    </li>
  );
}

/** Longer than this folds up, so one comment never fills the screen. */
const LONG = 420;

function One({ c, under, page, fresh, answers, onHeart, onAnswer, onDelete }: {
  c: Comment; under?: boolean; page: CommentsPage; fresh: boolean; answers?: string;
  onHeart: () => void; onAnswer?: () => void; onDelete: () => void;
}) {
  const [whole, setWhole] = useState(false);
  const visitor = useViewer() !== "player";
  const name = nameOf(c);
  const long = !whole && (c.body.length > LONG || c.body.split("\n").length > 9);
  const small = "inline-flex h-11 min-w-11 cursor-pointer items-center justify-center gap-1 px-1.5 text-xs font-medium text-muted-foreground hover:text-foreground";
  return (
    <article id={`c-${c.id}`} aria-label={`${under ? "Reply" : "Comment"} by ${name}`} className={cn("flex gap-2.5 rounded-lg pt-2", fresh && "animate-in fade-in slide-in-from-top-1 duration-500 motion-reduce:animate-none")}>
      <LitFace name={visitor ? null : c.author?.username} className={under ? "h-7 w-7 text-xs" : "h-9 w-9 text-sm"}>
        <AvatarFace avatar={c.author?.avatar} name={c.author ? name : null} />
      </LitFace>
      <div className="min-w-0 flex-1">
        <div className="flex min-w-0 items-center gap-1.5 text-xs text-muted-foreground">
          {c.author && !visitor
            ? <Link to="/u/$username" params={{ username: c.author.username }} className="truncate text-sm font-semibold text-foreground hover:underline">{name}</Link>
            : <span className="truncate text-sm font-semibold text-foreground">{name}</span>}
          {c.maker && <span className="shrink-0 rounded border border-primary/40 px-1.5 text-[0.6875rem] font-semibold leading-[1.125rem] text-primary">Maker</span>}
          {c.npc ? <NpcTag /> : <LevelTag level={c.level} />}
          <NameBadges ids={c.badges} />
          <time dateTime={c.created_at} title={new Date(c.created_at).toLocaleString()} className="shrink-0">{when(c.created_at)}</time>
        </div>
        <p className={cn("mt-0.5 whitespace-pre-wrap text-sm leading-relaxed [overflow-wrap:anywhere]", long && "line-clamp-6")}>
          {answers && <span className="font-medium text-muted-foreground">{answers} </span>}{c.body}
        </p>
        {long && <button type="button" onClick={() => setWhole(true)} className="inline-flex min-h-11 cursor-pointer items-center text-xs font-semibold text-muted-foreground hover:text-foreground">Read it all</button>}
        {c.npc && c.liked_it && <p className="mt-1 inline-flex items-center gap-1 text-xs font-medium text-muted-foreground"><Heart className="h-3.5 w-3.5 fill-current text-heart" aria-hidden /> Played it and liked it</p>}
        <HiddenNote hidden={c.is_hidden} />
        <div className="-ml-1.5 flex items-center">
          <button type="button" aria-pressed={c.liked} aria-label={`Like ${name}'s ${under ? "reply" : "comment"}${c.like_count ? `, ${c.like_count} so far` : ""}`} onClick={onHeart} className={cn(small, "tabular-nums", c.liked && "text-heart hover:text-heart")}>
            <Heart className={cn("h-4 w-4", c.liked && "fill-current")} aria-hidden /> {c.like_count > 0 && short(c.like_count)}
          </button>
          {onAnswer && <button type="button" onClick={onAnswer} className={cn(small, "px-2")} aria-label={`Reply to ${name}`}>Reply</button>}
          <span className="ml-auto flex items-center text-muted-foreground [&_button]:h-11 [&_button]:w-11 [&_svg]:h-3.5 [&_svg]:w-3.5">
            {!c.mine && <ReportDialog targetType="comment" targetId={c.id} size="icon" label="" />}
            {(c.mine || page.staff) && (
              <Button size="icon" variant="ghost" aria-label={c.mine ? "Delete your comment" : "Delete this comment (staff)"} onClick={onDelete}>
                <Trash2 className={c.mine ? "" : "text-destructive"} />
              </Button>
            )}
          </span>
        </div>
      </div>
    </article>
  );
}

import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useCallback, useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { createReply, deletePost, editPost, getTopic, readTopic, toggleLike, type ForumTopicPage } from "@/lib/forum.functions";
import { adminDeleteForumReply, adminDeleteForumTopic } from "@/lib/admin.functions";
import { useIsAdmin } from "@/hooks/useIsAdmin";
import { AdminMenu } from "@/components/admin/AdminMenu";
import { AppShell } from "@/components/shell/AppShell";
import { Byline, EditBox, errorText, LikeButton, Loading, PostingAs, TopicLabels } from "@/components/forum/parts";
import { FirstPost } from "@/components/prompts/FirstPost";
import { ask } from "@/components/ui/ask";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Textarea } from "@/components/ui/textarea";
import { ChevronRight, Gamepad2, Pencil, Play, Trash2 } from "@/components/icons";
import { toast } from "sonner";
import { joinPath, useForumViewer } from "@/lib/forum-viewer";
import { markLinkRead } from "@/lib/notifications.functions";
import { putOnBoard, startOf } from "@/lib/playable";
import type { Design, PieceDef } from "@/game/types";
import { PostBody } from "@/components/announcements/PostBody";
import { HiddenNote } from "@/components/HiddenNote";
import { ReportDialog } from "@/components/social/ReportDialog";
import { PieceById } from "@/components/chess/PieceGlyph";

export const Route = createFileRoute("/forum/$topicId")({
  // As on the list: only the first page someone opens comes with its topic.
  loader: async ({ params }) => {
    if (!import.meta.env.SSR) return null;
    try {
      return { page: await readTopic({ data: params }) };
    } catch {
      return null;
    }
  },
  head: ({ loaderData }) => {
    const topic = loaderData?.page?.topic;
    if (!topic) return { meta: [{ title: "Community · Prism Chess" }, ...(loaderData ? [{ name: "robots", content: "noindex" }] : [])] };
    const title = `${topic.title} · Prism Chess`;
    const description = topic.body.replaceAll("**", "").replace(/\s+/g, " ").slice(0, 160);
    return {
      meta: [
        { title },
        { name: "description", content: description },
        { property: "og:title", content: title },
        { property: "og:description", content: description },
      ],
    };
  },
  component: TopicPage,
});

function TopicPage() {
  const { topicId } = Route.useParams();
  return (
    <AppShell title="Community" back="/forum">
      <Topic key={topicId} topicId={topicId} first={Route.useLoaderData()?.page ?? null} />
    </AppShell>
  );
}

type TopicData = ForumTopicPage;
type Kind = "topic" | "reply";

function Topic({ topicId, first }: { topicId: string; first: TopicData | null }) {
  const navigate = useNavigate();
  const viewer = useForumViewer();
  const canPost = viewer === "player";
  const fetchAsPlayer = useServerFn(getTopic);
  const fetchAsVisitor = useServerFn(readTopic);
  const reply = useServerFn(createReply);
  const like = useServerFn(toggleLike);
  const edit = useServerFn(editPost);
  const remove = useServerFn(deletePost);
  const staffDelReply = useServerFn(adminDeleteForumReply);
  const staffDelTopic = useServerFn(adminDeleteForumTopic);
  const { isModOrAdmin } = useIsAdmin();
  const [data, setData] = useState<TopicData | null>(first);
  const [problem, setProblem] = useState<string | null>(null);
  const [gone, setGone] = useState(false);
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState<string | null>(null);
  const [writing, setWriting] = useState(false);
  // Reading a topic answers its notice in the bell.
  useEffect(() => { if (canPost) markLinkRead({ data: { link: `/forum/${topicId}` } }).catch(() => {}); }, [canPost, topicId]);

  const load = useCallback(async () => {
    try {
      const res = await (canPost ? fetchAsPlayer : fetchAsVisitor)({ data: { topicId } });
      setProblem(null);
      if (res) setData(res);
      else setGone(true);
    } catch (e) {
      setProblem(errorText(e, "Couldn't load this topic."));
    }
  }, [canPost, fetchAsPlayer, fetchAsVisitor, topicId]);
  const ready = !!first && !canPost;
  useEffect(() => { if (viewer && !ready) void load(); }, [viewer, ready, load]);

  const onLike = async (type: Kind, id: string) => {
    const flip = () => setData((d) => {
      if (!d) return d;
      const f = <T extends { id: string; liked_by_me: boolean; like_count: number }>(p: T): T =>
        p.id === id ? { ...p, liked_by_me: !p.liked_by_me, like_count: p.like_count + (p.liked_by_me ? -1 : 1) } : p;
      return { ...d, topic: f(d.topic), replies: d.replies.map(f) };
    });
    flip();
    try { await like({ data: { targetType: type, targetId: id } }); } catch (e) { flip(); toast.error(errorText(e)); }
  };

  const onEdit = async (type: Kind, id: string, text: string) => {
    try {
      await edit({ data: { type, id, body: text } });
      setEditing(null);
      await load();
    } catch (e) { toast.error(errorText(e)); }
  };

  const onDelete = async (type: Kind, id: string) => {
    const sure = await ask({
      title: type === "topic" ? "Delete your topic?" : "Delete your reply?",
      line: type === "topic" ? "Its replies go too. This can't be undone." : "This can't be undone.",
      yes: "Delete",
      danger: true,
    });
    if (!sure) return;
    try {
      await remove({ data: { type, id } });
      if (type === "topic") void navigate({ to: "/forum" });
      else await load();
    } catch (e) { toast.error(errorText(e)); }
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await reply({ data: { topicId, body: body.trim() } });
      setBody("");
      toast.success("Reply posted");
      await load();
    } catch (err) {
      toast.error(errorText(err));
    } finally { setBusy(false); }
  };

  const playGame = (design: unknown) => {
    try {
      // Without its own name the board would carry the last game's.
      const id = `topic:${topicId}`;
      putOnBoard({ id, name: data?.topic.shared_design_name ?? "Custom game", design: design as Design });
      void navigate(startOf(id));
    } catch {
      toast.error("Couldn't load that game.");
    }
  };

  if (gone) {
    return (
      <EmptyState art="lost" title="This topic isn't here" line="It may have been deleted.">
        <Button asChild variant="outline"><Link to="/forum">See all topics</Link></Button>
      </EmptyState>
    );
  }
  if (!data) {
    return problem ? (
      <EmptyState art="offline" title="Couldn't load this topic" line={problem}>
        <Button variant="outline" onClick={() => void load()}>Try again</Button>
      </EmptyState>
    ) : <Loading rows={2} />;
  }
  const { topic, replies, me, hidden } = data;

  /** Like, then edit and delete on your own post, or report on someone else's. */
  const footer = (type: Kind, post: { id: string; author_id: string | null; liked_by_me: boolean; like_count: number }) => (
    <div className="-mx-2 mt-1 flex items-center justify-between">
      <LikeButton liked={post.liked_by_me} count={post.like_count} what={type} onClick={() => void onLike(type, post.id)} joinTo={canPost ? undefined : joinPath(viewer)} />
      <span className="inline-flex items-center gap-1">
        {!canPost ? null : me?.id === post.author_id ? (
          <>
            <Button variant="ghost" size="icon" className="h-11 w-11" aria-label={`Edit your ${type}`} onClick={() => setEditing(post.id)}><Pencil className="h-4 w-4" /></Button>
            <Button variant="ghost" size="icon" className="h-11 w-11" aria-label={`Delete your ${type}`} onClick={() => void onDelete(type, post.id)}><Trash2 className="h-4 w-4" /></Button>
          </>
        ) : (
          <>
            <ReportDialog targetType={type === "topic" ? "forum_topic" : "forum_reply"} targetId={post.id} />
            <AdminMenu
              show={isModOrAdmin}
              actions={[
                type === "topic"
                  ? { label: "Delete topic", destructive: true, confirm: "Delete this topic and all its replies?", onClick: async () => { await staffDelTopic({ data: { topicId: post.id } }); void navigate({ to: "/forum" }); } }
                  : { label: "Delete reply", destructive: true, confirm: "Delete this reply?", onClick: async () => { await staffDelReply({ data: { replyId: post.id } }); await load(); } },
              ]}
            />
          </>
        )}
      </span>
    </div>
  );

  return (
    <div className="space-y-6">
      <article className="prism-panel rounded-xl border p-4 pb-1 sm:p-5 sm:pb-2">
        <TopicLabels kind={topic.update_kind} featured={topic.is_featured} />
        <h2 className="break-words font-display text-2xl font-bold leading-tight">{topic.title}</h2>
        <div className="mt-3"><Byline author={topic.author} at={topic.created_at} edited={!!topic.edited_at} /></div>
        {editing === topic.id
          ? <EditBox body={topic.body} onSave={(t) => onEdit("topic", topic.id, t)} onCancel={() => setEditing(null)} />
          : <div className="mt-4 break-words"><PostBody body={topic.body} pictures={topic.pictures} /></div>}
        {(topic.shared_design || (!canPost && topic.shared_design_name)) && (
          <div className="mt-4 flex items-center justify-between gap-3 rounded-lg border border-primary/40 bg-primary/5 p-3">
            <span className="inline-flex min-w-0 items-center gap-2 text-sm">
              <Gamepad2 className="h-4 w-4 shrink-0 text-primary" aria-hidden />
              <strong className="truncate">{topic.shared_design_name ?? "Custom game"}</strong>
            </span>
            {topic.shared_design ? (
              <Button onClick={() => playGame(topic.shared_design)}><Play className="mr-1 h-4 w-4" /> Play</Button>
            ) : (
              <Button asChild variant="outline">
                <Link to={joinPath(viewer) as never} search={{ redirect: `/forum/${topicId}` } as never}>Sign in to play</Link>
              </Button>
            )}
          </div>
        )}
        {topic.shared_piece && <SharedPiece piece={topic.shared_piece} />}
        <HiddenNote hidden={topic.is_hidden} />
        {footer("topic", topic)}
      </article>

      <section id="replies" className="scroll-mt-20 space-y-2">
        <h2 className="title-section">
          {replies.length === 0 ? "No replies yet" : <>Replies <span className="font-sans text-base font-normal text-muted-foreground">{replies.length}</span></>}
        </h2>
        <ul className="space-y-2">
          {replies.map((r) => (
            <li key={r.id} className="prism-panel rounded-xl border p-4 pb-1">
              <Byline author={r.author} at={r.created_at} edited={!!r.edited_at} />
              {editing === r.id
                ? <EditBox body={r.body} onSave={(t) => onEdit("reply", r.id, t)} onCancel={() => setEditing(null)} />
                : <div className="mt-3 break-words"><PostBody body={r.body} /></div>}
              <HiddenNote hidden={r.is_hidden} />
              {footer("reply", r)}
            </li>
          ))}
        </ul>
        {hidden > 0 && (
          <p className="px-1 text-xs text-muted-foreground">
            {hidden === 1 ? "1 reply is hidden" : `${hidden} replies are hidden`} because you blocked who wrote {hidden === 1 ? "it" : "them"}.
          </p>
        )}
      </section>

      {canPost ? (
        <form onSubmit={submit} className="space-y-2">
          <label htmlFor="reply" className="px-1 text-sm font-medium">Your reply</label>
          <Textarea id="reply" required maxLength={8000} rows={4} value={body} onChange={(e) => setBody(e.target.value)} onFocus={() => setWriting(true)} />
          <FirstPost writing={writing} />
          <PostingAs me={me} />
          <Button type="submit" className="w-full sm:w-auto" disabled={busy || !body.trim()}>{busy ? "Posting…" : "Post reply"}</Button>
        </form>
      ) : viewer && (
        <div className="prism-panel flex flex-wrap items-center justify-between gap-3 rounded-xl border p-4">
          <p className="text-sm">{viewer === "setup" ? "Pick a player name to join in." : "Have something to say? It's free to join."}</p>
          <Button asChild>
            <Link to={joinPath(viewer) as never} search={{ redirect: `/forum/${topicId}` } as never}>
              {viewer === "setup" ? "Finish my account" : "Sign in to reply"}
            </Link>
          </Button>
        </div>
      )}
    </div>
  );
}

function SharedPiece({ piece }: { piece: NonNullable<TopicData["topic"]["shared_piece"]> }) {
  const base = (piece.def ?? {}) as unknown as PieceDef;
  const def: PieceDef = { ...base, imageUrl: piece.image_url ?? base.imageUrl };
  return (
    <Link
      to="/pieces/$slug"
      params={{ slug: piece.slug }}
      className="mt-4 flex items-center gap-3 rounded-lg border border-primary/40 bg-primary/5 p-3 transition hover:bg-primary/10"
    >
      {piece.def && (
        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded bg-piece-tile">
          <PieceById id={def.id} color="w" def={def} className="text-3xl" />
        </div>
      )}
      <div className="min-w-0 flex-1">
        <div className="truncate text-sm font-semibold">{piece.name}</div>
        <div className="line-clamp-1 text-xs text-muted-foreground">{piece.description || "See this custom piece"}</div>
      </div>
      <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
    </Link>
  );
}

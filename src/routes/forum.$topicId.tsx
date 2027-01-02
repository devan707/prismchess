import { canonical } from "@/lib/share";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useCallback, useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { did } from "@/lib/levels";
import { createReply, deletePost, editPost, getTopic, preview, readTopic, type ForumTopicPage } from "@/lib/forum.functions";
import { adminDeleteForumReply, adminDeleteForumTopic } from "@/lib/admin.functions";
import { useIsAdmin } from "@/hooks/useIsAdmin";
import { AdminMenu } from "@/components/admin/AdminMenu";
import { changeKept, forgetFeed } from "@/components/community/feed-store";
import { PostFoot, WithPost } from "@/components/community/PostCard";
import { PostPictures, PostVideoPlayer } from "@/components/community/PostMedia";
import { PostMenu } from "@/components/community/PostMenu";
import { useReacting } from "@/components/community/Reactions";
import { Replies } from "@/components/community/Replies";
import { Byline, EditBox, errorText, Loading, PostingAs, TopicLabels } from "@/components/forum/parts";
import { FirstPost } from "@/components/prompts/FirstPost";
import { ask } from "@/components/ui/ask";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
import { joinPath, useForumViewer } from "@/lib/forum-viewer";
import { markLinkRead } from "@/lib/notifications.functions";
import { postPictures, videoIn } from "@/lib/post-media";
import { PostBody } from "@/components/announcements/PostBody";
import { HiddenNote } from "@/components/HiddenNote";

import { ForumShell } from "@/components/forum/ForumShell";
import { OutsideGame } from "@/components/forum/OutsideGame";
import { ShowcaseChips, ShowcaseFacts, ShowcaseTools, TestQuestion } from "@/components/forum/Showcase";
import { sectionLabel, sectionOf, type ForumSection } from "@/lib/forum-sections";
import { playableHere } from "@/lib/showcase";
import { when } from "@/lib/when";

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
    if (!topic) return { meta: [{ title: "Forum · Prism Chess" }, ...(loaderData ? [{ name: "robots", content: "noindex" }] : [])] };
    const title = `${topic.title} · Prism Chess`;
    const description = preview(topic.body, 160) || (topic.board?.clip ? "Watch an awesome moment, and play the game yourself." : "A post in the Prism Chess forum.");
    return {
      links: canonical(`/forum/${topic.id}`),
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
  const first = Route.useLoaderData()?.page ?? null;
  const [section, setSection] = useState<ForumSection | undefined>(first ? sectionOf(first.topic) : undefined);
  return (
    <ForumShell back here={section}>
      <Topic key={topicId} topicId={topicId} first={first} onTopic={setSection} />
    </ForumShell>
  );
}

type TopicData = ForumTopicPage;
type Kind = "topic" | "reply";

function Topic({ topicId, first, onTopic }: { topicId: string; first: TopicData | null; /** Says which topic the thread is in. */ onTopic: (s: ForumSection) => void }) {
  const navigate = useNavigate();
  const viewer = useForumViewer();
  const canPost = viewer === "player";
  const fetchAsPlayer = useServerFn(getTopic);
  const fetchAsVisitor = useServerFn(readTopic);
  const reply = useServerFn(createReply);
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
      if (res) { setData(res); onTopic(sectionOf(res.topic)); }
      else setGone(true);
    } catch (e) {
      setProblem(errorText(e, "Couldn't load this thread."));
    }
  }, [canPost, fetchAsPlayer, fetchAsVisitor, topicId, onTopic]);
  const ready = !!first && !canPost;
  useEffect(() => { if (viewer && !ready) void load(); }, [viewer, ready, load]);

  const onTap = useReacting((id, to) => {
    setData((d) => d && { ...d, topic: d.topic.id === id ? to(d.topic) : d.topic, replies: d.replies.map((r) => (r.id === id ? to(r) : r)) });
    changeKept(id, to);
  });

  const onEdit = async (type: Kind, id: string, text: string) => {
    try {
      await edit({ data: { type, id, body: text } });
      setEditing(null);
      forgetFeed();
      await load();
      return true;
    } catch (e) { toast.error(errorText(e)); return false; }
  };

  const onDelete = async (type: Kind, id: string) => {
    const sure = await ask({
      title: type === "topic" ? "Delete your thread?" : "Delete your reply?",
      line: type === "topic" ? "Its replies go too. This can't be undone." : "This can't be undone.",
      yes: "Delete",
      danger: true,
    });
    if (!sure) return;
    try {
      await remove({ data: { type, id } });
      forgetFeed();
      if (type === "topic") void navigate({ to: "/forum" });
      else await load();
    } catch (e) { toast.error(errorText(e)); }
  };

  /** True once it's posted. `answers` is the reply it goes under. */
  const say = async (text: string, answers?: string) => {
    try {
      await reply({ data: { topicId, body: text, answers } });
      forgetFeed();
      toast.success("Reply posted");
      did("You replied");
      await load();
      return true;
    } catch (err) {
      toast.error(errorText(err));
      return false;
    }
  };
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    if (await say(body.trim())) setBody("");
    setBusy(false);
  };

  if (gone) {
    return (
      <EmptyState art="lost" title="This thread isn't here" line="It may have been deleted.">
        <Button asChild variant="outline"><Link to="/forum">See all threads</Link></Button>
      </EmptyState>
    );
  }
  if (!data) {
    return problem ? (
      <EmptyState art="offline" title="Couldn't load this thread" line={problem}>
        <Button variant="outline" onClick={() => void load()}>Try again</Button>
      </EmptyState>
    ) : <Loading rows={2} />;
  }
  const { topic, replies, me, hidden } = data;

  const { video, words } = videoIn(topic.body);
  const joinTo = canPost ? undefined : joinPath(viewer);
  const onBlocked = () => { forgetFeed(); void load(); };
  const playable = playableHere(topic);
  const mine = !!me && me.id === topic.author_id;
  const section = sectionOf(topic);
  const outside = topic.stage === "elsewhere" || topic.stage === "idea";

  return (
    <div className="mx-auto max-w-2xl space-y-5 lg:mx-0 lg:max-w-3xl">
      <header className="flex items-start justify-between gap-3 px-1">
        <div className="min-w-0">
          <h2 className="break-words font-display text-2xl font-bold leading-tight">{topic.title}</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            <Link to="/forum" search={{ section: section }} className="font-medium text-foreground underline-offset-4 hover:underline">{sectionLabel(section)}</Link>
            {" · "}{replies.length === 0 ? "No replies yet" : `${replies.length} ${replies.length === 1 ? "reply" : "replies"}, the last ${when(replies[replies.length - 1]!.created_at)}`}
          </p>
        </div>
        {viewer && (canPost
          ? <Button variant="secondary" className="shrink-0" onClick={() => document.getElementById("reply")?.focus()}>Reply</Button>
          : <Button asChild variant="secondary" className="shrink-0"><Link to={joinPath(viewer) as never} search={{ redirect: `/forum/${topicId}` } as never}>Reply</Link></Button>)}
      </header>
      <article className="prism-panel rounded-xl border">
        <div className="flex items-start gap-1 pl-3 pr-1 pt-2.5">
          <div className="min-w-0 flex-1"><Byline author={topic.author} at={topic.created_at} edited={!!topic.edited_at} /></div>
          {canPost && !mine && (
            <AdminMenu show={isModOrAdmin} actions={[{ label: "Delete thread", destructive: true, confirm: "Delete this thread and all its replies?", onClick: async () => { await staffDelTopic({ data: { topicId } }); forgetFeed(); void navigate({ to: "/forum" }); } }]} />
          )}
          {canPost && (
            <span className="-mt-1.5">
              <PostMenu kind="topic" id={topic.id} own={mine} author={topic.author_id} name={topic.author?.name ?? "this player"} onEdit={() => setEditing(topic.id)} onDelete={() => void onDelete("topic", topic.id)} onBlocked={() => { forgetFeed(); void navigate({ to: "/forum" }); }} />
            </span>
          )}
        </div>
        <div className="px-3 pt-3">
          <TopicLabels kind={topic.update_kind} featured={topic.is_featured} />
          <ShowcaseChips stage={topic.stage} playable={playable} test_question={topic.test_question} />
          {editing === topic.id
            ? <EditBox body={topic.body} onSave={async (t) => { await onEdit("topic", topic.id, t); }} onCancel={() => setEditing(null)} />
            : words && <div className="break-words"><PostBody body={words} pictures={topic.pictures} links={!!topic.update_kind} /></div>}
          {video && <div className="mt-4"><PostVideoPlayer video={video} /></div>}
          {postPictures(topic.pictures).length > 0 && <div className="mt-4"><PostPictures pictures={topic.pictures} /></div>}
          {!outside && (topic.board || topic.shared || topic.shared_design || topic.shared_design_name) && (
            <div className="mt-4">
              <WithPost topicId={topic.id} card={topic.shared} board={topic.board} own={topic.shared_design_name ?? (topic.shared_design ? "Custom game" : null)} joinTo={joinTo} />
            </div>
          )}
          {outside && (
            <div className="mt-4">
              <OutsideGame joinTo={joinTo} game={{ id: topic.id, title: topic.title, stage: topic.stage, url: topic.outside_url, card: topic.shared, own_board: topic.shared_design_name ?? (topic.shared_design ? "Custom game" : null), note: null, score: topic.score, rated: topic.rated, tried: topic.tried, opens: topic.opens, mine }} />
            </div>
          )}
          {topic.stage && <div className="mt-4 empty:hidden"><ShowcaseFacts t={topic} /></div>}
          <HiddenNote hidden={topic.is_hidden} />
        </div>
        <PostFoot post={topic} title={topic.title} replies={replies.length} onTap={(code) => void onTap("topic", topic, code)} joinTo={joinTo} here />
      </article>

      {canPost && mine && topic.stage && <ShowcaseTools id={topic.id} t={topic} playable={playable} featured={topic.is_featured} onDone={() => { forgetFeed(); return load(); }} />}
      <TestQuestion question={topic.test_question} />

      <section id="replies" className="scroll-mt-20 space-y-2">
        <h2 className="title-section">
          {replies.length === 0 ? "No replies yet" : <>Replies <span className="font-sans text-base font-normal text-muted-foreground">{replies.length}</span></>}
        </h2>
        <Replies
          replies={replies}
          me={canPost ? me : null}
          joinTo={joinTo}
          say={say}
          onTap={(r, code) => void onTap("reply", r, code)}
          onEdit={(id, text) => onEdit("reply", id, text)}
          onDelete={(id) => void onDelete("reply", id)}
          onBlocked={onBlocked}
          staff={isModOrAdmin ? (id) => [{ label: "Delete reply", destructive: true, confirm: "Delete this reply?", onClick: async () => { await staffDelReply({ data: { replyId: id } }); await load(); } }] : undefined}
        />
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

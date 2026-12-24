import { createFileRoute, Link } from "@tanstack/react-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { listTopics, toggleLike } from "@/lib/forum.functions";
import { adminDeleteForumTopic, adminSetTopicFlags } from "@/lib/admin.functions";
import { useIsAdmin } from "@/hooks/useIsAdmin";
import { AdminMenu } from "@/components/admin/AdminMenu";
import { AppShell } from "@/components/shell/AppShell";
import { Avatar, errorText, LikeButton, Loading, Notice, TopicLabels } from "@/components/forum/parts";
import { Button } from "@/components/ui/button";
import { ChevronRight, MessageSquare, Pin, Plus } from "@/components/icons";
import { toast } from "sonner";
import { UPDATES_CATEGORY } from "@/lib/updates";
import { when } from "@/lib/when";

const SECTIONS = [
  { value: "all", label: "Discussions" },
  { value: UPDATES_CATEGORY, label: "Updates" },
  { value: "featured-showcase", label: "Showcase" },
] as const;
type Section = (typeof SECTIONS)[number]["value"];

const EMPTY: Record<Section, string> = {
  all: "No topics yet. Start the first one.",
  [UPDATES_CATEGORY]: "No updates yet. News about the game will show up here.",
  "featured-showcase": "Nothing here yet. Games and pieces we pick to feature will show up here.",
};

export const Route = createFileRoute("/_authenticated/forum/")({
  validateSearch: (s: Record<string, unknown>): { section?: Section } => {
    const section = SECTIONS.find((x) => x.value === s.section && x.value !== "all")?.value;
    return section ? { section } : {};
  },
  head: () => ({
    meta: [
      { title: "Community — Prism Chess" },
      { name: "description", content: "Talk strategy, share games and pieces, and get news about Prism Chess." },
    ],
  }),
  component: ForumPage,
});

type Topic = Awaited<ReturnType<typeof listTopics>>["topics"][number];

function ForumPage() {
  const section: Section = Route.useSearch().section ?? "all";
  return (
    <AppShell>
      <div className="space-y-4">
        <div className="flex items-start justify-between gap-3 px-1">
          <div className="min-w-0">
            <h1 className="font-display text-2xl font-bold">Community</h1>
            <p className="text-sm text-muted-foreground">Talk strategy, share games and ask questions.</p>
          </div>
          <Button asChild className="h-11 shrink-0">
            <Link to="/forum/new"><Plus className="mr-1 h-4 w-4" /> New topic</Link>
          </Button>
        </div>

        <nav aria-label="Forum sections" className="prism-panel grid grid-cols-3 rounded-md border p-0.5">
          {SECTIONS.map(({ value, label }) => (
            <Link
              key={value}
              to="/forum"
              search={value === "all" ? {} : { section: value }}
              aria-current={section === value ? "page" : undefined}
              className={`flex min-h-11 items-center justify-center rounded px-2 text-sm ${section === value ? "bg-primary font-medium text-primary-foreground" : "text-muted-foreground hover:text-foreground"}`}
            >
              {label}
            </Link>
          ))}
        </nav>

        <TopicList key={section} section={section} />
      </div>
    </AppShell>
  );
}

function TopicList({ section }: { section: Section }) {
  const fetchTopics = useServerFn(listTopics);
  const like = useServerFn(toggleLike);
  const setFlags = useServerFn(adminSetTopicFlags);
  const delTopic = useServerFn(adminDeleteForumTopic);
  const { isModOrAdmin } = useIsAdmin();
  const [topics, setTopics] = useState<Topic[] | null>(null);
  const [more, setMore] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState<string | null>(null);
  const page = useRef(0);

  const load = useCallback(async (next: number) => {
    setBusy(true);
    setFailed(null);
    try {
      const res = await fetchTopics({ data: { page: next, category: section === "all" ? undefined : section } });
      page.current = next;
      setMore(res.more);
      // A topic can move between pages while someone reads, so never list one twice.
      setTopics((old) => {
        const seen = new Set(next ? (old ?? []).map((t) => t.id) : []);
        return [...(next ? (old ?? []) : []), ...res.topics.filter((t) => !seen.has(t.id))];
      });
    } catch (e) {
      setFailed(errorText(e, "Couldn't load the forum."));
    } finally {
      setBusy(false);
    }
  }, [fetchTopics, section]);
  useEffect(() => { void load(0); }, [load]);

  const onLike = async (t: Topic) => {
    const flip = (on: boolean) =>
      setTopics((prev) => prev?.map((x) => (x.id === t.id ? { ...x, liked_by_me: on, like_count: x.like_count + (on ? 1 : -1) } : x)) ?? prev);
    flip(!t.liked_by_me);
    try {
      await like({ data: { targetType: "topic", targetId: t.id } });
    } catch (e) {
      flip(t.liked_by_me);
      toast.error(errorText(e));
    }
  };

  if (!topics) {
    return failed ? (
      <Notice>
        <p>{failed}</p>
        <Button variant="outline" className="h-11" onClick={() => void load(0)}>Try again</Button>
      </Notice>
    ) : <Loading />;
  }
  if (!topics.length) return <Notice><p>{EMPTY[section]}</p></Notice>;

  const pinned = topics.filter((t) => t.is_pinned);
  const rest = topics.filter((t) => !t.is_pinned);
  const staff = (t: Topic) => (
    <AdminMenu
      show={isModOrAdmin}
      actions={[
        { label: t.is_pinned ? "Unpin" : "Pin", onClick: async () => { await setFlags({ data: { topicId: t.id, isPinned: !t.is_pinned } }); await load(0); } },
        { label: t.is_featured ? "Unfeature" : "Feature", onClick: async () => { await setFlags({ data: { topicId: t.id, isFeatured: !t.is_featured } }); await load(0); } },
        { label: "Delete topic", destructive: true, confirm: `Delete "${t.title}" and all replies?`, onClick: async () => { await delTopic({ data: { topicId: t.id } }); await load(0); } },
      ]}
    />
  );

  return (
    <div className="space-y-4">
      {pinned.length > 0 && (
        <section aria-labelledby="pinned" className="space-y-2">
          <h2 id="pinned" className="px-1 text-xs font-bold uppercase tracking-wider text-muted-foreground">Start here</h2>
          <ul className="prism-panel divide-y rounded-xl border">
            {pinned.map((t) => (
              <li key={t.id} className="flex items-center gap-2 pr-3">
                <Link to="/forum/$topicId" params={{ topicId: t.id }} className="flex min-h-12 min-w-0 flex-1 items-center gap-3 py-2 pl-4 hover:underline">
                  <Pin className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
                  <span className="min-w-0 flex-1 truncate text-sm font-medium">{t.title}</span>
                </Link>
                {staff(t)}
                <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
              </li>
            ))}
          </ul>
        </section>
      )}

      <section aria-label="Topics" className="space-y-2">
        {pinned.length > 0 && <h2 className="px-1 text-xs font-bold uppercase tracking-wider text-muted-foreground">Latest</h2>}
        {rest.length === 0 && (
          <Notice>
            <p>{section === "all" ? "Nobody has started a topic yet. Ask a question, or show a game you made." : "That's everything so far."}</p>
          </Notice>
        )}
        <ul className="space-y-2">
          {rest.map((t) => (
            <li key={t.id} className="prism-panel rounded-xl border transition hover:border-primary">
              <Link to="/forum/$topicId" params={{ topicId: t.id }} className="flex gap-3 px-4 pt-4">
                <Avatar author={t.author} className="h-9 w-9 text-sm" />
                <div className="min-w-0 flex-1">
                  <TopicLabels kind={t.update_kind} announcement={t.is_announcement} featured={t.is_featured} game={t.shared_design_name} />
                  <h3 className="line-clamp-2 break-words text-base font-semibold leading-snug">{t.title}</h3>
                  <p className="mt-1 line-clamp-2 break-words text-sm text-muted-foreground">{t.preview}</p>
                </div>
              </Link>
              <div className="flex items-center gap-1 pb-1 pl-4 pr-2">
                <p className="min-w-0 flex-1 truncate text-xs text-muted-foreground">
                  {t.author?.name ?? "Former player"} · <time dateTime={t.last_activity_at}>{when(t.last_activity_at)}</time>
                </p>
                {staff(t)}
                <Link
                  to="/forum/$topicId"
                  params={{ topicId: t.id }}
                  hash="replies"
                  aria-label={`${t.reply_count} ${t.reply_count === 1 ? "reply" : "replies"}`}
                  className="inline-flex h-11 min-w-11 items-center justify-center gap-1.5 px-2 text-sm text-muted-foreground hover:text-foreground"
                >
                  <MessageSquare className="h-4 w-4" /> {t.reply_count}
                </Link>
                <LikeButton liked={t.liked_by_me} count={t.like_count} what="topic" onClick={() => void onLike(t)} />
              </div>
            </li>
          ))}
        </ul>
        {failed && <Notice><p>{failed}</p></Notice>}
        {more && (
          <Button variant="outline" className="h-11 w-full" disabled={busy} onClick={() => void load(page.current + 1)}>
            {busy ? "Loading…" : "Show more"}
          </Button>
        )}
      </section>
    </div>
  );
}

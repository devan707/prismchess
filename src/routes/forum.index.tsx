import { createFileRoute, Link } from "@tanstack/react-router";
import { canonical } from "@/lib/share";
import { useCallback, useEffect, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { listTopics, readTopics, toggleLike, type ForumTopicList } from "@/lib/forum.functions";
import { adminDeleteForumTopic, adminSetTopicFlags } from "@/lib/admin.functions";
import { useIsAdmin } from "@/hooks/useIsAdmin";
import { AdminMenu } from "@/components/admin/AdminMenu";
import { AppShell } from "@/components/shell/AppShell";
import { Avatar, errorText, LikeButton, Loading, TopicLabels } from "@/components/forum/parts";
import { NameBadges } from "@/components/badges/BadgePicture";
import { LevelTag } from "@/components/levels/LevelTag";
import { HouseRulesLink } from "@/components/HouseRulesLink";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { ChevronRight, MessageSquare, Pin, Plus } from "@/components/icons";
import { toast } from "sonner";
import { DARK_PRISM_CATEGORY, HELP_CATEGORY, playerSection, UPDATES_CATEGORY } from "@/lib/updates";
import { joinPath, useForumViewer } from "@/lib/forum-viewer";
import { when } from "@/lib/when";

const SECTIONS = [
  { value: "all", label: "Discussions" },
  { value: HELP_CATEGORY, label: "Help" },
  { value: DARK_PRISM_CATEGORY, label: "Dark Prism" },
  { value: UPDATES_CATEGORY, label: "Updates" },
  { value: "featured-showcase", label: "Showcase" },
] as const;
type Section = (typeof SECTIONS)[number]["value"];

const EMPTY: Record<Section, { title: string; line: string }> = {
  all: { title: "No topics yet", line: "Ask a question, or show a game you made." },
  [DARK_PRISM_CATEGORY]: { title: "No topics yet", line: "Talk about the quests, or what you would build with a quest maker." },
  [HELP_CATEGORY]: { title: "No questions yet", line: "Ask how something works, or say what's broken. Questions here are answered first." },
  [UPDATES_CATEGORY]: { title: "No updates yet", line: "News about the game shows up here." },
  "featured-showcase": { title: "Nothing here yet", line: "Games and pieces we pick to feature show up here." },
};

export const Route = createFileRoute("/forum/")({
  validateSearch: (s: Record<string, unknown>): { section?: Section } => {
    const section = SECTIONS.find((x) => x.value === s.section && x.value !== "all")?.value;
    return section ? { section } : {};
  },
  loaderDeps: ({ search }) => ({ section: search.section }),
  // The first page someone opens comes with its topics, so search engines and slow
  // phones get them. After that the page asks for itself, as a player or a visitor.
  loader: async ({ deps }) =>
    import.meta.env.SSR ? await readTopics({ data: { category: deps.section } }).catch(() => null) : null,
  head: () => ({
    links: canonical("/forum"),
    meta: [
      { title: "Forum · Prism Chess" },
      { name: "description", content: "Talk strategy, share games and pieces, and get news about Prism Chess." },
    ],
  }),
  component: ForumPage,
});

type Topic = ForumTopicList["topics"][number];

function ForumPage() {
  const section: Section = Route.useSearch().section ?? "all";
  return (
    <AppShell
      title="Forum"
      back="/discover"
      width="cards"
      intro="Talk strategy, share games and ask questions."
      actions={<Button asChild><Link to="/forum/new" search={playerSection(section) ? { section: playerSection(section) } : {}}><Plus className="mr-1 h-4 w-4" /> New post</Link></Button>}
    >
      <nav aria-label="Forum sections" className="mb-5 grid grid-cols-3 gap-2 sm:grid-cols-5 lg:max-w-3xl">
        {SECTIONS.map(({ value, label }) => (
          <Link
            key={value}
            to="/forum"
            search={value === "all" ? {} : { section: value }}
            activeOptions={{ exact: true, includeSearch: true }}
            aria-current={section === value ? "page" : undefined}
            className="pick"
          >
            {label}
          </Link>
        ))}
      </nav>
      <TopicList key={section} section={section} first={Route.useLoaderData()} />
      <p className="mt-6 px-1 text-xs text-muted-foreground"><HouseRulesLink /></p>
    </AppShell>
  );
}

function TopicList({ section, first }: { section: Section; first: ForumTopicList | null }) {
  const viewer = useForumViewer();
  const fetchAsPlayer = useServerFn(listTopics);
  const fetchAsVisitor = useServerFn(readTopics);
  const like = useServerFn(toggleLike);
  const setFlags = useServerFn(adminSetTopicFlags);
  const delTopic = useServerFn(adminDeleteForumTopic);
  const { isModOrAdmin } = useIsAdmin();
  const [topics, setTopics] = useState<Topic[] | null>(first?.topics ?? null);
  const [more, setMore] = useState(first?.more ?? false);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState<string | null>(null);
  const page = useRef(0);

  const load = useCallback(async (next: number) => {
    setBusy(true);
    setFailed(null);
    try {
      const fetchTopics = viewer === "player" ? fetchAsPlayer : fetchAsVisitor;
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
  }, [fetchAsPlayer, fetchAsVisitor, section, viewer]);
  // A visitor already has the first page when it came with the site.
  const ready = !!first && viewer !== "player";
  useEffect(() => { if (viewer && !ready) void load(0); }, [viewer, ready, load]);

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
      <EmptyState art="offline" title="Couldn't load the forum" line={failed}>
        <Button variant="outline" onClick={() => void load(0)}>Try again</Button>
      </EmptyState>
    ) : <Loading />;
  }
  if (!topics.length) return <EmptyState art={section === "all" ? "messages" : "nothing"} {...EMPTY[section]} />;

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
    // On a computer the pinned ones stand to the right of the newest.
    <div className={`space-y-4 ${pinned.length ? "lg:grid lg:grid-cols-[minmax(0,1fr)_22rem] lg:gap-8 lg:space-y-0" : ""}`}>
      {pinned.length > 0 && (
        <section aria-labelledby="pinned" className="space-y-2 lg:order-1">
          <h2 id="pinned" className="title-section">Start here</h2>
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
        {pinned.length > 0 && <h2 className="title-section">Latest</h2>}
        {rest.length === 0 && (
          <EmptyState art="messages" title={section === "all" ? "Nobody has started a topic yet" : "That's everything so far"} line={section === "all" ? EMPTY.all.line : undefined} />
        )}
        <ul className="space-y-2">
          {rest.map((t) => (
            <li key={t.id} className="prism-panel rounded-xl border transition hover:border-primary">
              <Link to="/forum/$topicId" params={{ topicId: t.id }} className="flex gap-3 px-4 pt-4">
                <Avatar author={t.author} className="h-9 w-9 text-sm" />
                <div className="min-w-0 flex-1">
                  <TopicLabels kind={t.update_kind} announcement={t.is_announcement} featured={t.is_featured} game={t.shared_design_name} />
                  <h3 className="title-card line-clamp-2 break-words">{t.title}</h3>
                  <p className="mt-1 line-clamp-2 break-words text-sm text-muted-foreground">{t.preview}</p>
                </div>
              </Link>
              <div className="flex items-center gap-1 pb-1 pl-4 pr-2">
                <p className="flex min-w-0 flex-1 items-center gap-1 text-xs text-muted-foreground">
                  <span className="truncate">{t.author?.name ?? "Former player"}</span>
                  <LevelTag level={t.author?.level} />
                  <NameBadges ids={t.author?.badges} featured={t.author?.featured} />
                  <span className="shrink-0">· <time dateTime={t.last_activity_at}>{when(t.last_activity_at)}</time></span>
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
                <LikeButton liked={t.liked_by_me} count={t.like_count} what="topic" onClick={() => void onLike(t)} joinTo={viewer === "player" ? undefined : joinPath(viewer)} />
              </div>
            </li>
          ))}
        </ul>
        {failed && <p role="alert" className="px-1 text-sm text-destructive">{failed}</p>}
        {more && (
          <Button variant="outline" className="w-full" disabled={busy} onClick={() => void load(page.current + 1)}>
            {busy ? "Loading…" : "Show more"}
          </Button>
        )}
      </section>
    </div>
  );
}

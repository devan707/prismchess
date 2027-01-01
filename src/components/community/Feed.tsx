import { Fragment, useCallback, useEffect, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import type { AdminAction } from "@/components/admin/AdminMenu";
import { Avatar, errorText, Loading } from "@/components/forum/parts";
import { HouseRulesLink } from "@/components/HouseRulesLink";
import { ChevronRight, Gamepad2, Pin, Share2, Sparkles, Swords } from "@/components/icons";
import { useOpenChallenges } from "@/components/multiplayer/useOpenChallenges";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { useIsAdmin } from "@/hooks/useIsAdmin";
import { supabase } from "@/integrations/supabase/client";
import { adminDeleteForumTopic, adminSetTopicFlags } from "@/lib/admin.functions";
import { dayGameAt } from "@/lib/feed";
import { readFeed, type FeedItem, type FeedPage, type TopicItem } from "@/lib/feed.functions";
import type { ForumAuthor } from "@/lib/forum.functions";
import { joinPath, useForumViewer } from "@/lib/forum-viewer";
import { GameOfTheDay, GiftGiven, NewGames, NewPieces, OpenChallenge, Said } from "./AutoCards";
import { changeTopic, forgetFeed, keepFeed, keptFeed, type Kept } from "./feed-store";
import { useOnSight } from "./OnSight";
import { PostCard } from "./PostCard";
import { useReacting } from "./Reactions";

/** The most games waiting for an opponent the feed shows at once. The rest are on Play. */
const WAITING = 2;

const start = (p: FeedPage): Kept => ({ items: p.items, next: p.next, day: p.first?.day ?? null, pinned: p.first?.pinned ?? [] });

/** Everything new in one place, newest first, until there is no more. */
export function Feed({ first }: { first: FeedPage | null }) {
  const viewer = useForumViewer();
  const player = viewer === "player";
  const fetchFeed = useServerFn(readFeed);
  const [feed, setFeed] = useState<Kept | null>(first && start(first));
  const [failed, setFailed] = useState<string | null>(null);
  const busy = useRef(false);
  const latest = useRef(feed);
  latest.current = feed;

  const load = useCallback(async (more?: boolean) => {
    const before = more ? latest.current?.next : null;
    if (busy.current || (more && !before)) return;
    busy.current = true;
    setFailed(null);
    try {
      const page = await fetchFeed({ data: { before } });
      setFeed((old) => {
        if (!more || !old) return start(page);
        // Something can move while someone reads, so never show one twice.
        const seen = new Set(old.items.map((x) => x.id));
        return { ...old, items: [...old.items, ...page.items.filter((x) => !seen.has(x.id))], next: page.next };
      });
    } catch (e) {
      setFailed(errorText(e, "Couldn't load the feed."));
    } finally {
      busy.current = false;
    }
  }, [fetchFeed]);

  // The page came with what a visitor sees. A player gets their own.
  useEffect(() => {
    if (!viewer) return;
    const before = keptFeed(viewer);
    if (before) setFeed(before);
    else if (player || !latest.current) void load();
  }, [viewer, player, load]);
  useEffect(() => { if (viewer && feed) keepFeed(viewer, feed); }, [viewer, feed]);

  const onTap = useReacting((id, to) => setFeed((f) => f && { ...f, items: changeTopic(f.items, id, to) }));
  const fresh = () => { forgetFeed(); void load(); };
  const { isModOrAdmin } = useIsAdmin();
  const setFlags = useServerFn(adminSetTopicFlags);
  const remove = useServerFn(adminDeleteForumTopic);
  const staff = (t: TopicItem): AdminAction[] => [
    { label: "Pin", onClick: async () => { await setFlags({ data: { topicId: t.id, isPinned: true } }); fresh(); } },
    { label: t.featured ? "Unfeature" : "Feature", onClick: async () => { await setFlags({ data: { topicId: t.id, isFeatured: !t.featured } }); fresh(); } },
    { label: "Delete topic", destructive: true, confirm: `Delete "${t.title}" and all replies?`, onClick: async () => { await remove({ data: { topicId: t.id } }); fresh(); } },
  ];
  const lobby = useOpenChallenges();
  const waiting = (lobby.open ?? []).filter((c) => !c.mine).slice(0, WAITING);

  const card = (x: FeedItem) =>
    x.kind === "topic" ? <PostCard post={x} onTap={(code) => void onTap("topic", x, code)} joinTo={player ? undefined : joinPath(viewer)} onBlocked={fresh} isStaff={isModOrAdmin} staff={staff(x)} />
      : x.kind === "games" ? <NewGames item={x} />
      : x.kind === "pieces" ? <NewPieces item={x} />
      : x.kind === "gift" ? <GiftGiven item={x} />
      : <Said item={x} />;
  const dayAt = feed ? dayGameAt(feed.items) : 0;
  // Someone waiting to play comes right after the first card, while they're there.
  const waitAt = dayAt === 0 && feed?.day ? 0 : Math.min(1, feed?.items.length ?? 0);
  const extras = (i: number) => (
    <>
      {feed?.day && i === dayAt && <GameOfTheDay day={feed.day} />}
      {i === waitAt && waiting.map((c) => <OpenChallenge key={c.id} challenge={c} busy={lobby.busy !== null} onJoin={() => void lobby.join(c)} />)}
    </>
  );

  return (
    // On a computer the posts keep a width that's easy to read, with the pinned ones beside them.
    <div className="mx-auto max-w-xl space-y-3 lg:grid lg:max-w-none lg:grid-cols-[minmax(0,42rem)_22rem] lg:justify-between lg:*:col-start-1">
      <PostBox joinTo={player || !viewer ? undefined : joinPath(viewer)} />
      {!feed ? (
        failed ? (
          <EmptyState art="offline" title="Couldn't load the feed" line={failed}><Button variant="outline" onClick={() => void load()}>Try again</Button></EmptyState>
        ) : <Loading />
      ) : (
        <>
          {feed.pinned.length > 0 && (
            <ul aria-label="Start here" className="prism-panel divide-y rounded-xl border lg:sticky lg:top-20 lg:col-start-2! lg:row-span-12 lg:row-start-1 lg:self-start">
              {feed.pinned.map((t) => (
                <li key={t.id}>
                  <Link to="/forum/$topicId" params={{ topicId: t.id }} className="flex min-h-12 items-center gap-3 px-4 py-2 text-sm font-medium hover:underline">
                    <Pin className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden /><span className="min-w-0 flex-1 truncate">{t.title}</span><ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
                  </Link>
                </li>
              ))}
            </ul>
          )}
          <h2 className="title-section pt-1">Latest</h2>
          {feed.items.map((x, i) => <Fragment key={x.id}>{extras(i)}{card(x)}</Fragment>)}
          {(dayAt >= feed.items.length || waitAt >= feed.items.length) && extras(feed.items.length)}
          {feed.next ? (
            <More key={feed.next} failed={failed} load={() => void load(true)} />
          ) : (
            <div className="px-4 py-6 text-center">
              <p className="title-card">You're up to date</p>
              <p className="mt-1 text-sm text-muted-foreground">That's everything so far. There's a new game of the day tomorrow.</p>
              <p className="mt-3 text-xs text-muted-foreground"><HouseRulesLink /></p>
            </div>
          )}
        </>
      )}
    </div>
  );
}

/** Older posts come by themselves when someone gets near the end. */
function More({ failed, load }: { failed: string | null; load: () => void }) {
  const ref = useOnSight<HTMLDivElement>(load, !failed);
  return (
    <div ref={ref} className="space-y-2">
      {failed ? <><p role="alert" className="px-1 text-sm text-destructive">{failed}</p><Button variant="outline" className="w-full" onClick={load}>Try again</Button></> : <Loading rows={1} />}
    </div>
  );
}

const ADD = [["board", "Board", Gamepad2], ["game", "Game", Swords], ["piece", "Piece", Sparkles]] as const;

/** Where a post starts. Without an account the page behind it asks to sign in first. */
function PostBox({ joinTo }: { joinTo?: string }) {
  const [me, setMe] = useState<ForumAuthor | null>(null);
  useEffect(() => {
    if (joinTo) return;
    let alive = true;
    supabase.rpc("get_my_profile").then(({ data }) => {
      const p = data as { username?: string; display_name?: string | null; avatar?: string | null; avatar_url?: string | null } | null;
      if (alive && p?.username) setMe({ id: null, username: p.username, name: p.display_name || p.username, avatar: p.avatar ?? null, avatar_url: p.avatar_url ?? null });
    });
    return () => { alive = false; };
  }, [joinTo]);
  return (
    <div className="prism-panel rounded-xl border p-3 pb-1">
      <div className="flex items-center gap-2.5">
        <Avatar author={me} className="h-9 w-9 text-sm" />
        <Link to="/forum/new" className="flex min-h-11 flex-1 items-center rounded-md border border-input bg-background/50 px-3 text-sm text-muted-foreground transition hover:border-foreground/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
          Ask, or show something you made
        </Link>
      </div>
      <div className="mt-1 grid grid-cols-3">
        {ADD.map(([add, label, Icon]) => <Link key={add} to="/forum/new" search={{ add }} className="act"><Icon className="h-4 w-4" aria-hidden /> {label}</Link>)}
      </div>
      <Link to="/forum/new" search={{ section: "showcase" }} className="act w-full justify-center border-t font-medium"><Share2 className="h-4 w-4" aria-hidden /> Show your game</Link>
    </div>
  );
}

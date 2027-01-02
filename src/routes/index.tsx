import { createFileRoute, Link } from "@tanstack/react-router";
import { Fragment, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { AdminAction } from "@/components/admin/AdminMenu";
import { WhatsNewCard } from "@/components/announcements/WhatsNewCard";
import { NewPieces, OpenChallenge } from "@/components/community/AutoCards";
import { changeTopic, forgottenAt } from "@/components/community/feed-store";
import { useOnSight } from "@/components/community/OnSight";
import { PostCard } from "@/components/community/PostCard";
import { useReacting } from "@/components/community/Reactions";
import { InviteCard, LeadersCard } from "@/components/home-feed/Invites";
import { NewsCard, newsSeen } from "@/components/home-feed/NewsCard";
import { PostButton } from "@/components/home-feed/PostButton";
import { RecordCard, type OwnBest } from "@/components/home-feed/RecordCard";
import { Sight } from "@/components/home-feed/Sight";
import { TryCard } from "@/components/home-feed/TryCard";
import { useCentered } from "@/components/home-feed/useCentered";
import { AddToHomeScreenCard } from "@/components/home/AddToHomeScreen";
import { ChestCard } from "@/components/home/ChestCard";
import { ComeBack } from "@/components/home/ComeBack";
import { Doors } from "@/components/home/Doors";
import { GetStarted } from "@/components/home/GetStarted";
import { HeroClip } from "@/components/home/HeroClip";
import type { MyGame, MyPiece } from "@/components/home/MadeByYou";
import { People } from "@/components/home/People";
import { WizardCard } from "@/components/home/WizardCard";
import { GamesPlace, YourGames } from "@/components/home/YourGames";
import { ChevronRight, Hammer, Play, Search, X } from "@/components/icons";
import { menuPicture } from "@/components/menuPicture";
import { RealmCard } from "@/components/realm/RealmCard";
import { useOpenChallenges } from "@/components/multiplayer/useOpenChallenges";
import { AppShell } from "@/components/shell/AppShell";
import { ComingSoon3D } from "@/components/shell/ComingSoon3D";
import type { SharedGame } from "@/components/social/GameCard";
import { countsOf } from "@/components/social/SocialRow";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { BUILTIN_GAMES, loadSavedGames, type SavedGame } from "@/game/library";
import { useIsAdmin } from "@/hooks/useIsAdmin";
import { adminSetTopicFlags } from "@/lib/admin.functions";
import { recentNews, type NewsItem } from "@/lib/announcements.functions";
import { readFeed, type FeedItem, type TopicItem } from "@/lib/feed.functions";
import { notNow, putAway, readSeen, readTaste, tellAll, visited } from "@/lib/feed-seen";
import { feedWorth } from "@/lib/feed-stats.functions";
import { joinPath, useForumViewer } from "@/lib/forum-viewer";
import { myProgress, type Progress } from "@/lib/get-started";
import { peopleYouKnow, strongestFirst, type Match } from "@/lib/home";
import { asOne, grow, invitesFor, laneOf, pick, SHOWS, tagsOf, takeTurns, type Did, type Entry, type FeedGameCard, type Invite, type Seen, type Show, type Slot, type Taste } from "@/lib/home-feed";
import { RANKED_REALM, type Leader, type StageTop } from "@/lib/leaders";
import { getLeaders, getStageTops } from "@/lib/leaders.functions";
import { listMyMatches } from "@/lib/multiplayer.functions";
import { beforeOpening, KNOWN } from "@/lib/opening";
import { myPosting } from "@/lib/outside.functions";
import { listMyPieces } from "@/lib/piece-builder.functions";
import { builtinPost, gamePost } from "@/lib/post";
import { recentGames, type RecentGame } from "@/lib/recent-games";
import { PAGE_DESCRIPTION, PAGE_TITLE, SLOGAN, SLOGAN_LINE } from "@/lib/slogan";
import { listDiscoveryGames, listFriends, listMyPublishedGames } from "@/lib/social.functions";
import { hasPlayedBefore } from "@/lib/tutorial-state";
import { playedRealms, questsIn, realmOf, REALMS } from "@/quests/realms";
import { bestsIn } from "@/quests/records";
import { keeper } from "@/quests/saves";
import { useQuestProgress } from "@/quests/progress";

/** Home: a short welcome, or a player's own games, and under it one feed of everything. */
export const Route = createFileRoute("/")({
  validateSearch: (s: Record<string, unknown>): { show?: Show; q?: string } => {
    const show = SHOWS.find((x) => x === s["show"]), q = typeof s["q"] === "string" ? s["q"].slice(0, 80) : "";
    return { ...(show && { show }), ...(q && { q }) };
  },
  head: () => ({
    meta: [
      { title: PAGE_TITLE },
      { name: "description", content: PAGE_DESCRIPTION },
      { property: "og:title", content: PAGE_TITLE },
      { property: "og:description", content: SLOGAN_LINE },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { property: "og:image", content: "https://www.prismchess.app/og-banner.jpg?v=5" },
      { property: "og:url", content: "https://www.prismchess.app/" },
      { name: "twitter:image", content: "https://www.prismchess.app/og-banner.jpg?v=5" },
    ],
    links: [{ rel: "canonical", href: "https://www.prismchess.app/" }],
  }),
  component: Home,
});

type Discovery = Awaited<ReturnType<typeof listDiscoveryGames>>;
type Friends = Awaited<ReturnType<typeof listFriends>>;

/** What this device knows before anything loads. */
interface Here { back: boolean; signedIn: boolean; saved: SavedGame[]; recent: RecentGame[] }
const NOTHING: Here = { back: false, signedIn: false, saved: [], recent: [] };

function lookHere(): Here {
  const saved = loadSavedGames();
  let signedIn = false;
  try { signedIn = Object.keys(localStorage).some((k) => /^sb-.+-auth-token/.test(k)); } catch { /* private mode */ }
  return { back: signedIn || saved.length > 0 || hasPlayedBefore(), signedIn, saved, recent: recentGames() };
}

/** What an account adds. Null while it loads, and for someone without one. */
interface Mine { matches: Match[]; friends: Friends; pieces: MyPiece[]; games: MyGame[]; progress: Progress | null; posting: { lastPost: string | null; showed: boolean } | null }

// The page comes with the newcomer's Home in it. Anyone else's is put in its
// place before the first paint, so it never flashes by.
const useBeforePaint = typeof window === "undefined" ? useEffect : useLayoutEffect;

function Home() {
  const questProgress = useQuestProgress();
  const storyPlayed = playedRealms(questProgress).length > 0;
  const [here, setHere] = useState<Here>(NOTHING);
  const [mine, setMine] = useState<Mine | null>(null);
  const [account, setAccount] = useState<"unknown" | "none" | "guest" | "player">("unknown");
  const [stepsShown, setStepsShown] = useState(false);
  useBeforePaint(() => { setHere(lookHere()); document.documentElement.removeAttribute(KNOWN); }, []);

  useEffect(() => {
    let alive = true;
    const work = (async () => {
      const { supabase } = await import("@/integrations/supabase/client");
      const { data } = await supabase.auth.getSession();
      if (!alive) return;
      if (!data.session) return setAccount("none");
      const guest = data.session.user.is_anonymous === true;
      setAccount(guest ? "guest" : "player");
      // One part that fails leaves the others standing.
      const or = <T,>(p: Promise<T[]>) => p.catch(() => [] as T[]);
      const [matches, friends, pieces, games, progress, posting] = await Promise.all([
        or(listMyMatches()),
        guest ? [] : or(listFriends()),
        guest ? [] : or(listMyPieces()),
        guest ? [] : or(listMyPublishedGames()),
        guest ? null : myProgress().catch(() => null),
        guest ? null : myPosting().catch(() => null),
      ]);
      if (alive) setMine({ matches, friends, pieces, games, progress, posting });
    })().catch(() => { if (alive) setAccount("none"); });
    beforeOpening(work);
    return () => { alive = false; };
  }, []);

  const matches = useMemo(() => mine?.matches ?? [], [mine]);
  const people = useMemo(() => peopleYouKnow(matches, mine?.friends ?? []), [matches, mine]);
  // Don't tell someone to make a first piece while theirs are on the way.
  const known = account === "none" || mine !== null;
  // An account with nothing in it yet is a newcomer too, so the lessons come first there.
  const newHere = known && !storyPlayed && matches.length + here.recent.length + here.saved.length + (mine?.pieces.length ?? 0) + (mine?.games.length ?? 0) === 0;
  // What the invitations in the feed go by. Null until it's known, so nobody is asked for what they already did.
  const did = useMemo((): Did | null => (!known ? null : {
    pieces: mine?.pieces.length ?? 0, games: (mine?.games.length ?? 0) + here.saved.length, lastPost: mine?.posting?.lastPost ?? null, showed: mine?.posting?.showed ?? false,
  }), [known, mine, here.saved]);

  return (
    <AppShell themeSwitch width="cards">
      {here.back || storyPlayed ? (
        <div className="space-y-5">
          <h1 className="sr-only">Prism Chess</h1>
          {/* First until its steps are done or it's closed, whatever else has something to say. */}
          <GetStarted progress={mine?.progress ?? null} loading={!known} signedIn={here.signedIn} onShow={setStepsShown} />
          <PlayButton className="mx-auto w-[28rem]" />
          {here.signedIn && (!known || !questProgress)
            ? <GamesPlace />
            : <YourGames matches={matches} recent={here.recent} made={mine?.games ?? []} drafts={here.saved} signedIn={account === "player"} />}
          {/* Get started has making a piece in it already. */}
          {newHere && !stepsShown && <WizardCard />}
          {/* One of these at a time. src/lib/prompt-turn.ts has the order. */}
          <ComeBack player={account === "unknown" ? null : account === "player"} />
          <AddToHomeScreenCard />
        </div>
      ) : (
        <>
        <div id="pc-place" aria-hidden className="h-60" />
        <section id="pc-welcome" aria-label="Welcome to Prism Chess" className="space-y-4">
          <div className="space-y-4 lg:grid lg:grid-cols-[5fr_7fr] lg:items-center lg:gap-8 lg:space-y-0">
            <div className="space-y-2 text-center lg:text-left">
              <h1 className="font-display text-2xl font-bold leading-tight text-balance sm:text-4xl">{SLOGAN}</h1>
              <p className="text-sm text-muted-foreground text-balance sm:text-base">{SLOGAN_LINE}</p>
              <Link to="/forum" search={{ section: "showcase" }} className="inline-flex min-h-11 items-center text-sm text-muted-foreground underline underline-offset-4 hover:text-foreground">Already made a chess game? Show it to the community.</Link>
              <div className="flex justify-center gap-2 lg:justify-start">
                <Button asChild><Link to="/create"><Hammer /> Create</Link></Button>
                <Button asChild variant="secondary"><Link to="/lobby"><Play /> Play</Link></Button>
              </div>
            </div>
            <WelcomeClip />
          </div>
          <div className="grid gap-4 lg:grid-cols-[5fr_7fr] lg:gap-8 lg:has-[>:only-child]:grid-cols-1">
            <WizardCard />
            <WhatsNewCard />
          </div>
          <Doors />
        </section>
        </>
      )}
      <Feed player={account === "player"} people={known && (here.back || storyPlayed) ? people : null} did={did} back={here.back || storyPlayed} />
    </AppShell>
  );
}

/** The way to Play on a computer, where the bar above the tabs isn't there. */
function PlayButton({ className = "" }: { className?: string }) {
  return (
    <Link to="/lobby" className={`prism-main hidden min-h-14 items-center justify-center gap-2 rounded-sm lg:flex ${className}`}>
      <Play className="h-6 w-6" />
      <span className="font-display text-base font-bold uppercase tracking-[0.22em]">Play</span>
    </Link>
  );
}

/** The welcome clip moves by itself, so it can be stopped. */
function WelcomeClip() {
  const [paused, setPaused] = useState(false);
  return (
    <div>
      <HeroClip paused={paused} />
      <button type="button" onClick={() => setPaused(!paused)} className="inline-flex min-h-11 items-center text-xs text-muted-foreground underline underline-offset-4 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">{paused ? "Play the preview" : "Pause the preview"}</button>
    </div>
  );
}

// ── The feed ────────────────────────────────────────────────────────────────
const FILTERS: [Show | undefined, string][] = [[undefined, "All"], ["new", "New"], ["popular", "Popular"], ["signature", "Signature"], ["pieces", "Pieces"], ["showcase", "Showcase"], ["forum", "Forum"]];
const EMPTY: Record<Show, string> = {
  new: "Nothing new in the last two weeks.",
  popular: "Nothing is popular enough yet. A game gets here with real plays, likes and comments.",
  signature: "No signature games here.",
  pieces: "No new pieces in the feed.",
  showcase: "Nothing here yet. Made a chess game, here or anywhere else? Yours can be the first.",
  forum: "No posts yet.",
};

const ours: FeedGameCard[] = strongestFirst(BUILTIN_GAMES).map((g) => ({
  id: `builtin:${g.id}`, post: builtinPost(g), description: g.description, cover: menuPicture(g.id), rows: g.rows, cols: g.cols, author: null, created_at: null, tags: ["Signature"],
}));

/** Every game there is, each once. The order is only for the filters and the search. */
function gamesFrom(d: Discovery | null): FeedGameCard[] {
  if (!d) return ours;
  const lists = { week: d.week?.id ?? null, popular: d.popular.map((g) => g.id), featured: d.featured.map((g) => g.id) };
  const card = (g: SharedGame): FeedGameCard => ({
    id: `published:${g.slug}`, post: gamePost(g), description: g.description, cover: g.cover_url ?? undefined, rows: g.rows ?? 8, cols: g.cols ?? 8,
    author: g.author, counts: countsOf(g), off: g.comments_off, created_at: g.created_at, tags: tagsOf(g, lists),
  });
  return takeTurns([...(d.week ? [card(d.week)] : []), ...d.popular.map(card), ...d.newest.map(card), ...d.featured.map(card), ...ours, ...d.archive.map(card)]);
}

/** Games have their own cards here, and what was said about them is on those. */
const others = (items: FeedItem[]) => items.flatMap((x): Entry[] =>
  x.kind === "topic" ? [{ kind: "topic", id: x.id, topic: x }] : x.kind === "pieces" ? [{ kind: "pieces", id: x.id, at: x.at, pieces: x.pieces }] : []);

/** How many cards come at a time. */
const STEP = 10;

/** Before we know what somebody already made, only the places above the first card from us. */
const SAFE = 6;
/** Home asks for these one by one, so a busy day of one kind doesn't push out another. */
const KINDS = ["pieces", "forum", "showcase"] as const;
type Kind = (typeof KINDS)[number];
type Next = Record<Kind, string | null>;

/** What the feed has loaded, and the cards in the order they came. */
interface Loaded {
  games: Discovery | null; posts: FeedItem[]; next: Next; news: NewsItem[]; leaders: Leader[];
  /** Dark Prism records: everyone's once those show, and their own. */
  tops: StageTop[] | null; mine: OwnBest[];
  slots: Slot[]; seed: number; seen: Seen; taste: Taste; worth: Record<string, number>; failed: boolean;
}
/** Kept while somebody looks at a game or a post, so going back finds the feed where they left it. */
let kept: { viewer: string; at: number; feed: Loaded } | null = null;
const KEPT_FOR = 15 * 60_000;

/** Everything there is. What All may show of it is in `forAll`. */
const poolOf = (f: Pick<Loaded, "games" | "posts" | "news" | "leaders" | "tops" | "mine">, extra: Entry[]): Entry[] => [
  ...gamesFrom(f.games).map((game): Entry => ({ kind: "game", id: game.id, game })), ...others(f.posts),
  ...f.news.map((news): Entry => ({ kind: "news", id: `news:${news.id}`, news })),
  { kind: "dark-prism", id: "dark-prism" }, { kind: "chest", id: "chest" }, { kind: "soon-3d", id: "soon-3d" },
  ...(f.leaders.length ? [{ kind: "leaders" as const, id: "leaders" }] : []),
  ...(f.tops?.length || f.mine.length ? [{ kind: "records" as const, id: "records" }] : []), ...extra,
];
/** All has the posts that got in, and a demo and its post count as one thing. */
const forAll = (pool: Entry[], slots: Slot[], lead: string | null): Entry[] =>
  asOne(pool.filter((e) => e.kind !== "topic" || e.topic.in_all), new Set([...slots.map((s) => s.id), ...(lead ? [lead] : [])]));
const leadOf = (d: Discovery | null) => { const g = d?.week ?? d?.featured[0]; return g ? `published:${g.slug}` : null; };

/** The pictures of the first games, so they're there when the loading screen goes. */
function seeCovers(games: Discovery | null, slots: Slot[]) {
  const top = slots.slice(0, 4).map((s) => s.id);
  return Promise.all(gamesFrom(games).filter((g) => g.cover && top.includes(g.id)).map((g) => { const i = new Image(); i.src = g.cover!; return i.decode().catch(() => {}); }));
}

/** Games, pieces, posts and our own cards in one list that doesn't end. src/lib/home-feed.ts has the order. */
function Feed({ player, people, did, back }: {
  player: boolean; people: ReturnType<typeof peopleYouKnow> | null;
  /** What they made and posted before. Null until it's known. */
  did: Did | null;
  /** They were here before, so the news is in the feed instead of above it. */
  back: boolean;
}) {
  const { show, q = "" } = Route.useSearch();
  const navigate = Route.useNavigate();
  const viewer = useForumViewer();
  const [feed, setFeed] = useState<Loaded | null>(() => (kept && Date.now() - kept.at < KEPT_FOR && kept.at > forgottenAt() ? kept.feed : null));
  const now = useRef(feed);
  now.current = feed;
  const busy = useRef(false);
  const top = useRef<HTMLDivElement>(null);
  const [away, setAway] = useState<string[]>([]);
  useEffect(() => setAway(putAway()), []);
  const ready = did !== null;
  const extra = useMemo((): Entry[] => [
    ...(people ? [{ kind: "people" as const, id: "people" }] : []),
    ...(did ? invitesFor(did, away) : []).map((kind): Entry => ({ kind, id: kind })),
  ], [people, did, away]);
  const extras = useRef({ extra, ready });
  extras.current = { extra, ready };
  const wasBack = useRef(back);
  wasBack.current = back;

  /** Adds `n` more cards under the ones there are. */
  const grown = (f: Loaded, n: number, repeat = false): Slot[] => {
    const lead = leadOf(f.games), newest = f.news[0], news = newest && `news:${newest.id}`;
    const unread = !!newest && newsSeen() !== newest.id;
    // A newcomer missed nothing yet, and has the newest news above the feed.
    const all = forAll(poolOf(f, extras.current.extra), f.slots, lead).filter((e) => wasBack.current || e.kind !== "news");
    return grow(f.slots, all, n, { seen: f.seen, taste: f.taste, worth: f.worth, seed: f.seed, lead, second: wasBack.current && unread ? news : null, repeat });
  };
  const load = useCallback(async () => {
    const [g, n, w, l, t, me, ...pages] = await Promise.allSettled([
      listDiscoveryGames(), recentNews(), feedWorth(), getLeaders({ data: { only: "makers", most: 5 } }), getStageTops({ data: {} }), keeper(), ...KINDS.map((only) => readFeed({ data: { only } })),
    ]);
    const got: Loaded = {
      games: g.status === "fulfilled" ? g.value : null, news: n.status === "fulfilled" ? n.value : [], worth: w.status === "fulfilled" ? w.value : {}, leaders: l.status === "fulfilled" ? l.value.boards.makers ?? [] : [],
      tops: t.status === "fulfilled" ? t.value : null, mine: bestsIn(questsIn(realmOf(RANKED_REALM)!).map((q) => q.id), me.status === "fulfilled" ? me.value : null),
      posts: pages.flatMap((p) => (p.status === "fulfilled" ? p.value.items : [])),
      next: Object.fromEntries(KINDS.map((k, i) => { const p = pages[i]; return [k, p?.status === "fulfilled" ? p.value.next : null]; })) as Next,
      seed: Math.floor(Math.random() * 2 ** 31), seen: readSeen(), taste: readTaste(), slots: [], failed: g.status === "rejected" || pages.some((p) => p.status === "rejected"),
    };
    const slots = grown(got, extras.current.ready ? STEP : SAFE);
    setFeed({ ...got, slots });
    await seeCovers(got.games, slots);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  // The cards from us come once we know who they fit.
  useEffect(() => {
    if (ready && feed && feed.slots.length < STEP) setFeed((f) => (f && f.slots.length < STEP ? { ...f, slots: grown(f, STEP - f.slots.length) } : f));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, !feed]);
  // What people look at goes on now and then, and when they leave.
  useEffect(() => {
    visited();
    const every = setInterval(tellAll, 30_000), hidden = () => { if (document.hidden) setTimeout(tellAll, 0); };
    document.addEventListener("visibilitychange", hidden);
    return () => { clearInterval(every); document.removeEventListener("visibilitychange", hidden); setTimeout(tellAll, 0); };
  }, []);
  // A player's own feed leaves out whoever they blocked, so one kept for somebody else doesn't count.
  useEffect(() => { if (!now.current) beforeOpening(load()); }, [load]);
  useEffect(() => {
    if (!viewer) return;
    if (kept && kept.viewer !== viewer) { kept = null; void load(); }
  }, [viewer, load]);
  useEffect(() => { if (viewer && feed) kept = { viewer, at: Date.now(), feed }; }, [viewer, feed]);

  const all = !show && !q.trim();
  const more = async () => {
    const f = now.current;
    if (!f || busy.current) return;
    busy.current = true;
    try {
      if (all && !extras.current.ready) return; // the effect above goes on once it's known
      let { posts } = f;
      const next = { ...f.next };
      const placed = new Set(f.slots.map((s) => s.id));
      const left = (k: Kind) => forAll(poolOf(f, []), f.slots, null).filter((e) => !placed.has(e.id) && laneOf(e) === ({ pieces: "piece", forum: "forum", showcase: "outside" } as const)[k]).length;
      // Older ones come before anything comes again. A filter asks only for its own.
      const wanted = KINDS.filter((k) => next[k] && (all ? left(k) < 3 : q.trim() || show === k || (show === "new" && k === "pieces")));
      const pages = await Promise.all(wanted.map((only) => readFeed({ data: { only, before: next[only] } }).catch(() => null)));
      wanted.forEach((k, i) => {
        const page = pages[i];
        if (page) {
          const has = new Set(posts.map((x) => x.id));
          posts = [...posts, ...page.items.filter((x) => !has.has(x.id))];
          next[k] = page.next;
        } else if (!all) next[k] = null;
      });
      setFeed((was) => { if (!was) return was; const now = { ...was, posts, next }; return { ...now, slots: all ? grown(now, STEP, true) : was.slots }; });
    } finally { busy.current = false; }
  };

  /** News they closed or read. */
  const [closed, setClosed] = useState<string[]>([]);
  const pool = useMemo(() => (feed ? poolOf(feed, extra) : []), [feed, extra]);
  const list = useMemo((): { key: string; entry: Entry; again: boolean }[] => {
    if (!all) return pick(pool, show, q).map((entry) => ({ key: entry.id, entry, again: false }));
    const byId = new Map(pool.map((e) => [e.id, e]));
    return (feed?.slots ?? []).flatMap((s) => { const entry = byId.get(s.id); return entry && !closed.includes(s.key) ? [{ key: s.key, entry, again: s.again }] : []; });
  }, [all, feed, pool, show, q, closed]);
  const { open, put, tryIt, close } = useCentered(list);
  const firstAgain = list.find((x) => x.again)?.key;
  const lead = leadOf(feed?.games ?? null);
  const goesOn = all ? list.length > 0 && ready : !!feed && (show === "pieces" || show === "forum" || show === "showcase" ? !!feed.next[show] : show === "new" ? !!feed.next.pieces : !show && KINDS.some((k) => feed.next[k]));
  const newest = feed?.news[0]?.id;
  const putOff = (kind: Invite) => { notNow(kind); setAway(putAway()); };

  const onTap = useReacting((id, to) => setFeed((f) => f && { ...f, posts: changeTopic(f.posts, id, to) }));
  const { isModOrAdmin } = useIsAdmin();
  const staff = (t: TopicItem): AdminAction[] => [
    { label: t.featured ? "Unfeature" : "Feature", onClick: async () => { await adminSetTopicFlags({ data: { topicId: t.id, isFeatured: !t.featured } }); setFeed((f) => f && { ...f, posts: f.posts.map((x) => (x.id === t.id && x.kind === "topic" ? { ...x, featured: !t.featured } : x)) }); } },
  ];

  // Somebody waiting for an opponent comes right after the first card.
  const lobby = useOpenChallenges(false);
  const waiting = all ? (lobby.open ?? []).filter((c) => !c.mine).slice(0, 2) : [];

  const go = (to: { show?: Show; q?: string }, start = true) => {
    void navigate({ to: ".", search: { ...(to.show && { show: to.show }), ...(to.q && { q: to.q }) }, replace: true, resetScroll: false });
    const el = top.current;
    if (start && el && el.getBoundingClientRect().top < 0) el.scrollIntoView();
  };
  const filter = (look: string) => FILTERS.map(([id, name]) => (
    <button key={name} type="button" aria-pressed={show === id} onClick={() => go({ show: id, q })} className={`${look} cursor-pointer text-muted-foreground hover:text-foreground aria-pressed:font-semibold aria-pressed:text-foreground aria-pressed:underline aria-pressed:underline-offset-8 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring`}>{name}</button>
  ));
  const search = (focus = false) => (
    <label className="relative block">
      <span className="sr-only">Search the feed</span>
      <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
      <Input autoFocus={focus} type="search" value={q} placeholder="Search the feed" onChange={(e) => go({ show, q: e.target.value }, false)} className="h-11 pl-9 pr-11 [&::-webkit-search-cancel-button]:hidden" />
      {q && <button type="button" aria-label="Clear the search" onClick={() => go({ show })} className="absolute inset-y-0 right-0 flex w-11 cursor-pointer items-center justify-center text-muted-foreground hover:text-foreground"><X className="h-4 w-4" /></button>}
    </label>
  );

  const card = (key: string, e: Entry) => {
    switch (e.kind) {
      case "game": return <TryCard game={e.game} at={key} which={open} put={put} onTry={tryIt} onClose={close} />;
      case "topic": {
        const board = e.topic.board ?? e.topic.own_board;
        // A board that's always there would make two, so this one stays on the post's own page.
        return (
          <div>
            <PostCard post={{ ...e.topic, board: null, own_board: null }} onTap={(code) => void onTap("topic", e.topic, code)} joinTo={viewer === "player" ? undefined : joinPath(viewer)} onBlocked={() => void load()} isStaff={isModOrAdmin} staff={staff(e.topic)} />
            {board && <Link to="/forum/$topicId" params={{ topicId: e.topic.id }} className="inline-flex min-h-11 items-center px-3 text-sm font-medium text-primary">See the board in this post <ChevronRight className="h-4 w-4" aria-hidden /></Link>}
          </div>
        );
      }
      case "pieces": return <NewPieces item={{ kind: "pieces", id: e.id, at: e.at, pieces: e.pieces }} />;
      // Its two columns are for a full page. In the feed it stays one.
      case "dark-prism": return <div className="lg:[&_.overflow-hidden.p-0]:block!"><RealmCard realm={REALMS[0]} heading="Dark Prism" /></div>;
      case "chest": return <ChestCard player={player} />;
      case "news": return <NewsCard news={e.news} newest={back && e.news.id === newest} onDone={() => setClosed((c) => [...c, key])} />;
      case "leaders": return <LeadersCard rows={feed?.leaders ?? []} />;
      case "records": return <RecordCard tops={feed?.tops ?? null} mine={feed?.mine ?? []} />;
      case "people": return <People people={people ?? []} />;
      case "soon-3d": return <ComingSoon3D signedIn={player} />;
      case "make-piece": case "make-game": case "talk": case "show": { const { kind } = e as { kind: Invite }; return <InviteCard kind={kind} onAway={() => putOff(kind)} />; }
    }
  };

  return (
    <div className="mt-6 border-t pt-4 lg:grid lg:grid-cols-[12rem_minmax(0,40rem)] lg:justify-center lg:gap-x-10 lg:pt-6">
      <aside className="hidden lg:block">
        <div className="sticky top-20 space-y-4">
          <PostButton />
          {search()}
          <div role="group" aria-label="What to show" className="space-y-0.5">{filter("flex min-h-11 w-full items-center text-sm")}</div>
        </div>
      </aside>
      <div className="min-w-0 lg:col-start-2 lg:row-start-1">
        <PostButton round />
        <div ref={top} id="feed" className="scroll-mt-16" />
        <h2 className="sr-only">Feed</h2>
        <div className="sticky top-[var(--bar)] z-20 -mx-3 border-b bg-background/95 px-3 py-1 backdrop-blur-xl sm:-mx-4 sm:px-4 lg:hidden">
          <Strip search={search(true)} filter={filter("min-h-11 shrink-0 px-1.5 text-xs")} searching={!!q} />
        </div>
        <div aria-label="Feed" role="feed" aria-busy={!feed} className="space-y-4 pt-3 lg:pt-0">
          {feed?.failed && <div role="alert" className="prism-panel flex items-center justify-between gap-3 rounded-xl border p-4 text-sm">Some of the feed couldn't be loaded.<Button variant="outline" onClick={() => void load()}>Try again</Button></div>}
          {!feed ? (
            <div role="status" aria-label="Loading the feed" className="prism-panel h-[32rem] animate-pulse rounded-xl border motion-reduce:animate-none" />
          ) : list.length ? list.map((x, i) => (
            <Fragment key={x.key}>
            <Sight entry={x.entry}>
              {x.key === firstAgain && <p className="pb-4 pt-2 text-center text-sm text-muted-foreground">You've seen everything new. Here are some worth another go.</p>}
              {/* A game of the week says so on its own card. */}
              {all && x.key === lead && !feed.games?.week && <h3 className="mb-2 text-xs font-semibold text-muted-foreground">Featured game</h3>}
              {card(x.key, x.entry)}
            </Sight>
            {i === 0 && waiting.map((c) => <OpenChallenge key={c.id} challenge={c} busy={lobby.busy !== null} onJoin={() => void lobby.join(c)} />)}
            </Fragment>
          )) : !goesOn && (
            <div className="prism-panel space-y-3 rounded-xl border p-6 text-center">
              <p className="text-sm text-muted-foreground">{q ? `Nothing found for "${q}".` : show ? EMPTY[show] : "Nothing here yet."}</p>
              <Button variant="outline" onClick={() => go({})}>Show everything</Button>
            </div>
          )}
          {feed && goesOn && <More key={`${show ?? ""}:${list.length}:${feed.posts.length}`} load={() => void more()} />}
          {show === "showcase" && <Button asChild variant="outline" className="w-full"><Link to="/forum/new" search={{ section: "showcase", stage: "elsewhere" }}>Show your chess game</Link></Button>}
          {show === "forum" && <Button asChild variant="outline" className="w-full"><Link to="/forum">Open the Forum</Link></Button>}
          {show === "pieces" && <Button asChild variant="outline" className="w-full"><Link to="/pieces">See all pieces</Link></Button>}
        </div>
      </div>
    </div>
  );
}

/** The filters on a phone, with the search behind a button. */
function Strip({ search, filter, searching }: { search: React.ReactNode; filter: React.ReactNode; searching: boolean }) {
  const [on, setOn] = useState(searching);
  useEffect(() => { if (searching) setOn(true); }, [searching]);
  return (
    <>
      <div className="flex items-center gap-1">
        <div role="group" aria-label="What to show" className="flex min-w-0 flex-1 justify-between overflow-x-auto [scrollbar-width:none]">{filter}</div>
        <button type="button" aria-label="Search" aria-expanded={on} onClick={() => setOn(!on)} className="flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-md text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"><Search className="h-5 w-5" /></button>
      </div>
      {on && <div className="pb-1 pt-1.5">{search}</div>}
    </>
  );
}

function More({ load }: { load: () => void }) {
  const ref = useOnSight<HTMLDivElement>(load);
  return <div ref={ref} role="status" aria-label="Loading more" className="prism-panel h-24 animate-pulse rounded-xl border motion-reduce:animate-none" />;
}

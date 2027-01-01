import { createFileRoute, Link } from "@tanstack/react-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnnouncementModal, type AnnouncementForModal } from "@/components/announcements/AnnouncementModal";
import { NewPieces } from "@/components/community/AutoCards";
import { changeTopic } from "@/components/community/feed-store";
import { useOnSight } from "@/components/community/OnSight";
import { PostCard } from "@/components/community/PostCard";
import { useReacting } from "@/components/community/Reactions";
import { MockShell } from "@/components/home-feed/MockShell";
import { TryCard } from "@/components/home-feed/TryCard";
import { useCentered } from "@/components/home-feed/useCentered";
import { ChestCard } from "@/components/home/ChestCard";
import { WizardCard } from "@/components/home/WizardCard";
import { YourGames } from "@/components/home/YourGames";
import { Doors } from "@/components/home/Doors";
import { HeroClip } from "@/components/home/HeroClip";
import type { MyGame } from "@/components/home/MadeByYou";
import { ChevronDown, ChevronRight, Hammer, Megaphone, Play, Search, X } from "@/components/icons";
import { menuPicture } from "@/components/menuPicture";
import { RealmCard } from "@/components/realm/RealmCard";
import type { SharedGame } from "@/components/social/GameCard";
import { countsOf } from "@/components/social/SocialRow";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { BUILTIN_GAMES, loadSavedGames, type SavedGame } from "@/game/library";
import { getLatestUpdate } from "@/lib/announcements.functions";
import { readFeed, type FeedItem } from "@/lib/feed.functions";
import { joinPath, useForumViewer } from "@/lib/forum-viewer";
import { goingOn, strongestFirst, type Match } from "@/lib/home";
import { mix, pick, SHOWS, tagsOf, takeTurns, type Entry, type FeedGameCard, type Show } from "@/lib/home-feed";
import { listMyMatches } from "@/lib/multiplayer.functions";
import { builtinPost, gamePost } from "@/lib/post";
import { recentGames, type RecentGame } from "@/lib/recent-games";
import { SLOGAN, SLOGAN_LINE } from "@/lib/slogan";
import { listDiscoveryGames, listMyPublishedGames } from "@/lib/social.functions";
import { REALMS } from "@/quests/realms";

const TITLE = "Home feed mock-up | Prism Chess";
const ABOUT = "A hybrid Home mock-up: the welcome and news above a feed of playable chess games and community posts.";

/** A mock-up that nothing links to, to compare with Home. Its parts are in src/components/home-feed. */
export const Route = createFileRoute("/home-feed")({
  validateSearch: (s: Record<string, unknown>): { show?: Show; q?: string } => {
    const show = SHOWS.find((x) => x === s["show"]), q = typeof s["q"] === "string" ? s["q"].slice(0, 80) : "";
    return { ...(show && { show }), ...(q && { q }) };
  },
  head: () => ({
    meta: [
      { title: TITLE }, { name: "description", content: ABOUT }, { name: "robots", content: "noindex, nofollow" },
      { property: "og:title", content: TITLE }, { property: "og:description", content: ABOUT },
      { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" },
    ],
  }),
  component: HomeFeed,
});

type Discovery = Awaited<ReturnType<typeof listDiscoveryGames>>;

const FILTERS: [Show | undefined, string][] = [[undefined, "All"], ["new", "New"], ["popular", "Popular"], ["signature", "Signature"], ["pieces", "Pieces"]];
const EMPTY: Record<Show, string> = {
  new: "Nothing new in the last two weeks.",
  popular: "Nothing is popular enough yet. A game gets here with real plays, likes and comments.",
  signature: "No signature games here.",
  pieces: "No new pieces in the feed.",
  forum: "No posts yet.",
};

const ours: FeedGameCard[] = strongestFirst(BUILTIN_GAMES).map((g) => ({
  id: `builtin:${g.id}`, post: builtinPost(g), description: g.description, cover: menuPicture(g.id), rows: g.rows, cols: g.cols, author: null, created_at: null, tags: ["Signature"],
}));

/** The games in turns, from every list Home has, and the older ones apart for the search. */
function gamesFrom(d: Discovery | null): { shown: FeedGameCard[]; older: FeedGameCard[] } {
  if (!d) return { shown: ours, older: [] };
  const lists = { week: d.week?.id ?? null, popular: d.popular.map((g) => g.id), featured: d.featured.map((g) => g.id) };
  const card = (g: SharedGame): FeedGameCard => ({
    id: `published:${g.slug}`, post: gamePost(g), description: g.description, cover: g.cover_url ?? undefined, rows: g.rows ?? 8, cols: g.cols ?? 8,
    author: g.author, counts: countsOf(g), off: g.comments_off, created_at: g.created_at, tags: tagsOf(g, lists),
  });
  const lead = d.week ?? d.featured[0];
  const shown = takeTurns(lead ? [card(lead)] : [], d.newest.map(card), d.popular.map(card), [...d.featured.map(card), ...ours]);
  const ids = new Set(shown.map((g) => g.id));
  return { shown, older: d.archive.map(card).filter((g) => !ids.has(g.id)) };
}

const gameEntry = (game: FeedGameCard): Entry => ({ kind: "game", id: game.id, game });
/** Games have their own cards here, and what was said about them is on those. */
const others = (items: FeedItem[]) => items.flatMap((x): Entry[] =>
  x.kind === "topic" ? [{ kind: "topic", id: x.id, topic: x }] : x.kind === "pieces" ? [{ kind: "pieces", id: x.id, at: x.at, pieces: x.pieces }] : []);

function HomeFeed() {
  const { show, q = "" } = Route.useSearch();
  const navigate = Route.useNavigate();
  const viewer = useForumViewer(), player = viewer === "player";
  const [games, setGames] = useState<Discovery | null>(null);
  const [news, setNews] = useState<AnnouncementForModal | null>(null);
  const [reading, setReading] = useState(false);
  const [pages, setPages] = useState<FeedItem[][]>([]);
  const [next, setNext] = useState<string | null>(null);
  const [state, setState] = useState<"loading" | "ready" | "failed">("loading");
  const top = useRef<HTMLDivElement>(null);
  const [searchAsked, setSearchAsked] = useState(0);
  const askSearch = () => { setSearchAsked((n) => n + 1); top.current?.scrollIntoView(); };

  const load = useCallback(async () => {
    setState("loading");
    const [g, f, n] = await Promise.allSettled([listDiscoveryGames(), readFeed({ data: {} }), getLatestUpdate()]);
    if (g.status === "fulfilled") setGames(g.value);
    if (f.status === "fulfilled") { setPages([f.value.items]); setNext(f.value.next); }
    if (n.status === "fulfilled") setNews(n.value as unknown as AnnouncementForModal | null);
    setState(g.status === "rejected" && f.status === "rejected" ? "failed" : "ready");
  }, []);
  useEffect(() => { void load(); }, [load]);

  const entries = useMemo(() => {
    const { shown, older } = gamesFrom(games);
    const [first = [], ...later] = pages;
    const posts = others(first);
    const fixed: Entry[] = [{ kind: "dark-prism", id: "dark-prism" }, { kind: "chest", id: "chest" }];
    const between = takeTurns(posts.filter((p) => p.kind === "topic"), fixed, posts.filter((p) => p.kind === "pieces"));
    // What comes later goes under the rest, so nothing moves under somebody's thumb.
    const all = [...mix(shown.map(gameEntry), between), ...later.flatMap(others)];
    return [...all, ...(q.trim() ? older.map(gameEntry) : [])];
  }, [games, pages, q]);
  const list = useMemo(() => pick(entries, show, q), [entries, show, q]);
  const featured = games?.week ?? games?.featured[0];
  const { open, put, tryIt, close } = useCentered(list);

  const more = async () => {
    if (!next) return;
    try {
      const page = await readFeed({ data: { before: next } });
      const seen = new Set(pages.flat().map((x) => x.id));
      setPages((p) => [...p, page.items.filter((x) => !seen.has(x.id))]);
      setNext(page.next);
    } catch { setNext(null); }
  };
  const onTap = useReacting((id, to) => setPages((ps) => ps.map((p) => changeTopic(p, id, to))));

  const go = (to: { show?: Show; q?: string }, start = true) => {
    void navigate({ to: ".", search: { ...(to.show && { show: to.show }), ...(to.q && { q: to.q }) }, replace: true, resetScroll: false });
    const el = top.current;
    if (start && el && el.getBoundingClientRect().top < 0) el.scrollIntoView();
  };
  const filter = (look: string) => FILTERS.map(([id, name]) => (
    <button key={name} type="button" aria-pressed={show === id} onClick={() => go({ show: id, q })} className={look}>{name}</button>
  ));
  const search = (
    <label className="relative block">
      <span className="sr-only">Search the feed</span>
      <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
      <Input autoFocus={searchAsked > 0} type="search" value={q} placeholder="Search the feed" onChange={(e) => go({ show, q: e.target.value }, false)} className="h-11 pl-9 pr-11 [&::-webkit-search-cancel-button]:hidden" />
      {q && <button type="button" aria-label="Clear the search" onClick={() => go({ show })} className="absolute inset-y-0 right-0 flex w-11 cursor-pointer items-center justify-center text-muted-foreground hover:text-foreground"><X className="h-4 w-4" /></button>}
    </label>
  );

  const card = (e: Entry) => {
    switch (e.kind) {
      case "game": return <TryCard game={e.game} open={open === e.id} put={put} onTry={tryIt} onClose={close} />;
      case "topic": {
        const board = e.topic.board ?? e.topic.own_board;
        // A board that's always there would make two, so this one stays on the post's own page.
        return (
          <div>
            <PostCard post={{ ...e.topic, board: null, own_board: null }} onTap={(code) => void onTap("topic", e.topic, code)} joinTo={player ? undefined : joinPath(viewer)} onBlocked={() => void load()} isStaff={false} staff={[]} />
            {board && <Link to="/forum/$topicId" params={{ topicId: e.topic.id }} className="inline-flex min-h-11 items-center px-3 text-sm font-medium text-primary">See the board in this post <ChevronRight className="h-4 w-4" aria-hidden /></Link>}
          </div>
        );
      }
      case "pieces": return <NewPieces item={{ kind: "pieces", id: e.id, at: e.at, pieces: e.pieces }} />;
      case "news": return (
        <button type="button" onClick={() => setReading(true)} className="prism-panel flex w-full cursor-pointer items-center gap-3 rounded-xl border p-4 text-left transition hover:border-foreground/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
          <Megaphone className="h-5 w-5 shrink-0 text-primary" aria-hidden />
          <span className="min-w-0 flex-1"><span className="block text-xs text-muted-foreground">What's new</span><span className="title-card line-clamp-2">{e.title}</span></span>
          <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
        </button>
      );
      // Its two columns are for a full page. In the feed it stays one.
      case "dark-prism": return <div className="lg:[&_.overflow-hidden.p-0]:block!"><RealmCard realm={REALMS[0]} heading="Dark Prism" /></div>;
      case "chest": return <ChestCard player={player} />;
      case "wizard": return <WizardCard />;
    }
  };

  return (
    <MockShell onSearch={askSearch}>
      <p className="flex min-h-11 items-center justify-between gap-3 border-b text-xs text-muted-foreground">
        Hybrid mock-up · Your current Home is unchanged.
        <Link to="/" className="inline-flex min-h-11 items-center gap-0.5 font-medium text-primary">See Home today <ChevronRight className="h-4 w-4" aria-hidden /></Link>
      </p>
      <section aria-label="Welcome to Prism Chess" className="space-y-4 border-b py-5 sm:py-6">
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
        <div className="grid gap-4 lg:grid-cols-[5fr_7fr] lg:gap-8">
          <WizardCard />
          <div className="space-y-3">
            <Yours player={player} />
            {news && card({ kind: "news", id: `news:${news.id}`, title: news.title, body: news.body })}
          </div>
        </div>
        <Doors />
      </section>
      <div className="lg:grid lg:grid-cols-[12rem_minmax(0,40rem)] lg:justify-center lg:gap-x-10 lg:pt-5">
        <aside className="hidden lg:block">
          <div className="sticky top-20 space-y-4">
            {search}
            <div role="group" aria-label="What to show" className="space-y-0.5">
              {filter("flex min-h-11 w-full cursor-pointer items-center text-sm text-muted-foreground hover:text-foreground aria-pressed:font-semibold aria-pressed:text-foreground aria-pressed:underline aria-pressed:underline-offset-8 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring")}
            </div>
            <p className="border-t pt-3 text-xs leading-relaxed text-muted-foreground">Games and conversation, in one place. Use the menu above to explore elsewhere.</p>
          </div>
        </aside>
        <div className="min-w-0 lg:col-start-2 lg:row-start-1">
          <div ref={top} className="scroll-mt-14" />
          <h2 className="title-section pt-4 lg:pt-0">Explore the community</h2>
          <div className="sticky top-[var(--bar)] z-20 -mx-3 mt-2 border-b bg-background/95 px-3 py-1.5 backdrop-blur-xl sm:-mx-4 sm:px-4 lg:hidden">
            <Strip search={search} filter={filter("min-h-11 shrink-0 cursor-pointer px-2 text-xs text-muted-foreground hover:text-foreground aria-pressed:font-semibold aria-pressed:text-foreground aria-pressed:underline aria-pressed:underline-offset-8 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring")} searching={!!q} asked={searchAsked} />
          </div>
          <div aria-label="Home feed" role="feed" aria-busy={state === "loading"} className="space-y-4 pt-3 lg:pt-0">
            {state === "failed" && <div role="alert" className="prism-panel flex items-center justify-between gap-3 rounded-xl border p-4 text-sm">Couldn't load players' games and posts.<Button variant="outline" onClick={() => void load()}>Try again</Button></div>}
            {state === "loading" ? (
              <div role="status" aria-label="Loading the feed" className="prism-panel h-[32rem] animate-pulse rounded-xl border motion-reduce:animate-none" />
            ) : list.length ? list.map((e) => <div key={e.id}>{!show && !q.trim() && featured && e.id === `published:${featured.slug}` && <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">{games?.week ? "Game of the week" : "Featured game"}</h3>}{card(e)}</div>) : (
              <div className="prism-panel space-y-3 rounded-xl border p-6 text-center">
                <p className="text-sm text-muted-foreground">{q ? `Nothing found for "${q}".` : show ? EMPTY[show] : "Nothing here yet."}</p>
                <Button variant="outline" onClick={() => go({})}>Show everything</Button>
              </div>
            )}
            {state === "ready" && next && show !== "popular" && show !== "signature" && <More key={next} load={() => void more()} />}
            {show === "forum" && <Button asChild variant="outline" className="w-full"><Link to="/forum">Open the Forum</Link></Button>}
            {show === "pieces" && <Button asChild variant="outline" className="w-full"><Link to="/pieces">See all pieces</Link></Button>}
          </div>
        </div>
      </div>
      {news && <AnnouncementModal announcement={news} open={reading} onDismiss={() => setReading(false)} />}
    </MockShell>
  );
}

/** A mock-only pause control for the existing silent welcome preview. */
function WelcomeClip() {
  const [paused, setPaused] = useState(false);
  return <div><HeroClip paused={paused} /><button type="button" onClick={() => setPaused(!paused)} className="inline-flex min-h-11 items-center text-xs text-muted-foreground underline underline-offset-4 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">{paused ? "Resume welcome preview" : "Pause welcome preview"}</button></div>;
}

/** The filters on a phone, with the search behind a button. */
function Strip({ search, filter, searching, asked }: { search: React.ReactNode; filter: React.ReactNode; searching: boolean; asked: number }) {
  const [on, setOn] = useState(searching);
  useEffect(() => { if (asked || searching) setOn(true); }, [asked, searching]);
  return (
    <>
      <div className="flex items-center gap-1">
        <div role="group" aria-label="What to show" className="flex min-w-0 flex-1 gap-1 overflow-x-auto [scrollbar-width:none]">{filter}</div>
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

/** Your games in one line, and all of them after a tap, so the feed starts right away. */
function Yours({ player }: { player: boolean }) {
  const [on, setOn] = useState(false);
  const [here, setHere] = useState<{ recent: RecentGame[]; drafts: SavedGame[] }>({ recent: [], drafts: [] });
  const [mine, setMine] = useState<{ matches: Match[]; made: MyGame[] }>({ matches: [], made: [] });
  useEffect(() => setHere({ recent: recentGames(), drafts: loadSavedGames() }), []);
  useEffect(() => {
    if (!player) return;
    let alive = true;
    Promise.all([listMyMatches().catch(() => []), listMyPublishedGames().catch(() => [])]).then(([matches, made]) => { if (alive) setMine({ matches, made }); });
    return () => { alive = false; };
  }, [player]);
  const going = goingOn(mine.matches), turns = going.filter((g) => g.mine).length;
  if (!going.length && !mine.made.length && !here.recent.length && !here.drafts.length) return null;
  return (
    <div className="prism-panel rounded-xl border px-3">
      <button type="button" aria-expanded={on} onClick={() => setOn(!on)} className="flex min-h-11 w-full cursor-pointer items-center justify-between gap-2 text-left text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
        <span><span className="font-semibold">Your games</span>{turns > 0 ? <span className="text-primary"> · {turns} waiting for you</span> : going.length > 0 && <span className="text-muted-foreground"> · {going.length} going</span>}</span>
        <ChevronDown className={`h-4 w-4 shrink-0 text-muted-foreground ${on ? "rotate-180" : ""}`} aria-hidden />
      </button>
      {on && <div className="pb-2"><YourGames matches={mine.matches} recent={here.recent} made={mine.made} drafts={here.drafts} signedIn={player} /></div>}
    </div>
  );
}

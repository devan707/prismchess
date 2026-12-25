import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useLayoutEffect, useMemo, useState } from "react";
import { WhatsNewCard } from "@/components/announcements/WhatsNewCard";
import { GameCover } from "@/components/GameCover";
import { AddToHomeScreenCard } from "@/components/home/AddToHomeScreen";
import { ComeBack } from "@/components/home/ComeBack";
import { Doors } from "@/components/home/Doors";
import { Forum } from "@/components/home/Forum";
import { GetStarted } from "@/components/home/GetStarted";
import { HeroBoard } from "@/components/home/HeroBoard";
import { MadeByYou, type MyGame, type MyPiece } from "@/components/home/MadeByYou";
import { People } from "@/components/home/People";
import { NewGames } from "@/components/home/NewGames";
import { Row, Section } from "@/components/home/Section";
import { YourGames } from "@/components/home/YourGames";
import { Play } from "@/components/icons";
import { FirstVisitIntro } from "@/components/intro/Intro";
import { menuPicture } from "@/components/menuPicture";
import { InviteButton } from "@/components/multiplayer/InviteButton";
import { AppShell } from "@/components/shell/AppShell";
import { ComingSoon3D } from "@/components/shell/ComingSoon3D";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { BUILTIN_GAMES, loadSavedGames, type GameType, type SavedGame } from "@/game/library";
import { STANDARD_ID } from "@/game/standard";
import { myProgress, type Progress } from "@/lib/get-started";
import { freshlyFeatured, peopleYouKnow, toTryNext, type Match } from "@/lib/home";
import { listMyMatches } from "@/lib/multiplayer.functions";
import { listMyPieces } from "@/lib/piece-builder.functions";
import { startOf } from "@/lib/playable";
import { publishedDesign } from "@/lib/published-design";
import { PAGE_DESCRIPTION, PAGE_TITLE, SLOGAN, SLOGAN_LINE } from "@/lib/slogan";
import { recentGames, type RecentGame } from "@/lib/recent-games";
import { listDiscoveryGames, listFriends, listMyPublishedGames } from "@/lib/social.functions";
import { gamesOpened, hasPlayedBefore } from "@/lib/tutorial-state";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: PAGE_TITLE },
      { name: "description", content: PAGE_DESCRIPTION },
      { property: "og:title", content: PAGE_TITLE },
      { property: "og:description", content: SLOGAN_LINE },
      { property: "og:image", content: "https://www.prismchess.app/og-banner.jpg?v=4" },
      { property: "og:url", content: "https://www.prismchess.app/" },
      { name: "twitter:image", content: "https://www.prismchess.app/og-banner.jpg?v=4" },
    ],
    links: [{ rel: "canonical", href: "https://www.prismchess.app/" }],
  }),
  component: Home,
});

type Discovery = Awaited<ReturnType<typeof listDiscoveryGames>>;
type Friends = Awaited<ReturnType<typeof listFriends>>;

/** What this device knows before anything loads. */
interface Here { back: boolean; signedIn: boolean; saved: SavedGame[]; recent: RecentGame[]; opened: string[] }
const NOTHING: Here = { back: false, signedIn: false, saved: [], recent: [], opened: [] };

function lookHere(): Here {
  const saved = loadSavedGames();
  let signedIn = false;
  try { signedIn = Object.keys(localStorage).some((k) => /^sb-.+-auth-token/.test(k)); } catch { /* private mode */ }
  return { back: signedIn || saved.length > 0 || hasPlayedBefore(), signedIn, saved, recent: recentGames(), opened: gamesOpened() };
}

/** What an account adds. Null while it loads, and for someone without one. */
interface Mine { matches: Match[]; friends: Friends; pieces: MyPiece[]; games: MyGame[]; progress: Progress | null }

// The page comes with the newcomer's Home in it. Anyone else's is put in its
// place before the first paint, so it never flashes by.
const useBeforePaint = typeof window === "undefined" ? useEffect : useLayoutEffect;

function Home() {
  const [here, setHere] = useState<Here>(NOTHING);
  const [discovery, setDiscovery] = useState<Discovery | null>(null);
  const [noGames, setNoGames] = useState(false);
  const [mine, setMine] = useState<Mine | null>(null);
  const [account, setAccount] = useState<"unknown" | "none" | "guest" | "player">("unknown");
  useBeforePaint(() => setHere(lookHere()), []);

  useEffect(() => {
    let alive = true;
    listDiscoveryGames().then((d) => { if (alive) setDiscovery(d); }).catch(() => { if (alive) setNoGames(true); });
    (async () => {
      const { supabase } = await import("@/integrations/supabase/client");
      const { data } = await supabase.auth.getSession();
      if (!alive) return;
      if (!data.session) return setAccount("none");
      const guest = data.session.user.is_anonymous === true;
      setAccount(guest ? "guest" : "player");
      // One part that fails leaves the others standing.
      const or = <T,>(p: Promise<T[]>) => p.catch(() => [] as T[]);
      const [matches, friends, pieces, games, progress] = await Promise.all([
        or(listMyMatches()),
        guest ? [] : or(listFriends()),
        guest ? [] : or(listMyPieces()),
        guest ? [] : or(listMyPublishedGames()),
        guest ? null : myProgress().catch(() => null),
      ]);
      if (alive) setMine({ matches, friends, pieces, games, progress });
    })().catch(() => { if (alive) setAccount("none"); });
    return () => { alive = false; };
  }, []);

  const matches = useMemo(() => mine?.matches ?? [], [mine]);
  const people = useMemo(() => peopleYouKnow(matches, mine?.friends ?? []), [matches, mine]);
  const next = useMemo(
    () => toTryNext([...here.recent.map((g) => g.id), ...here.opened], matches.map((m) => m.design_name)),
    [here, matches],
  );
  // Don't tell someone to make a first piece while theirs are on the way.
  const known = account === "none" || mine !== null;

  // A shared game we just featured gets the big card, near the top, while it's new.
  const special = freshlyFeatured(discovery?.featured ?? []);
  const spotlight = special && <FeaturedShared game={special} />;
  const signature = <SignatureGames shared={(discovery?.featured ?? []).filter((g) => g !== special)} />;
  // Near the top on purpose: sharing a game puts it where everyone lands.
  const players = !noGames && <NewGames newest={discovery?.newest ?? null} popular={discovery?.popular ?? []} />;
  const soon = <ComingSoon3D signedIn={account === "player"} />;

  return (
    <AppShell showPlayCta>
      <FirstVisitIntro />
      {here.back ? (
        <div className="space-y-6">
          <h1 className="sr-only">Prism Chess</h1>
          <WhatsNewCard />
          {here.signedIn && !known
            // Holds the place, so nothing jumps under a thumb when the games arrive.
            ? <div role="status" aria-label="Loading your games" className="prism-panel h-28 animate-pulse rounded-xl border motion-reduce:animate-none" />
            : <YourGames matches={matches} recent={here.recent} signedIn={account === "player"} />}
          {spotlight}
          {players}
          {/* One of these at a time. src/lib/prompt-turn.ts has the order. */}
          <ComeBack player={account === "unknown" ? null : account === "player"} />
          <GetStarted progress={mine?.progress ?? null} loading={!known} />
          <AddToHomeScreenCard />
          <Forum />
          {known && <People people={people} />}
          {known && <MadeByYou pieces={mine?.pieces ?? []} games={mine?.games ?? []} drafts={here.saved} />}
          <Featured title={next.isNew || special ? "Try something new" : "Featured game"} game={next.game} />
          {signature}
          {soon}
        </div>
      ) : (
        <div className="space-y-6">
          <div className="space-y-2.5">
            <div className="space-y-1 px-1 text-center">
              <h1 className="font-display text-2xl font-bold leading-tight text-balance sm:text-4xl">{SLOGAN}</h1>
              <p className="text-sm text-muted-foreground text-balance sm:text-base">{SLOGAN_LINE}</p>
            </div>
            <HeroBoard />
            <Doors />
          </div>
          {spotlight}
          {players}
          <WhatsNewCard />
          {!special && <Featured title="Featured game" game={next.game} />}
          <Forum />
          {signature}
          {soon}
        </div>
      )}
    </AppShell>
  );
}

function Featured({ title, game }: { title: string; game: GameType }) {
  return (
    <Section title={title}>
      <Card className="p-4">
        <div className="gap-4 sm:flex sm:items-center">
          <GameCover
            name={game.name}
            id={game.id}
            src={menuPicture(game.id)}
            position="object-bottom"
            className="mb-3 aspect-[3/2] w-full rounded-md sm:mb-0 sm:w-80"
          />
          <p className="min-w-0 flex-1 text-sm text-muted-foreground">{game.description}</p>
        </div>
        <div className="mt-3 grid grid-cols-2 gap-2 sm:flex">
          <Button asChild variant="secondary" className="col-span-2 sm:flex-1"><Link {...startOf(`builtin:${game.id}`)}><Play /> Play</Link></Button>
          <Button asChild variant="outline"><Link to="/v/$id" params={{ id: game.id }}>View</Link></Button>
          <InviteButton key={game.id} name={game.name} design={() => Promise.resolve(game.build())} size="default" />
        </div>
      </Card>
    </Section>
  );
}

/** The same card for a game that lives among the shared ones, such as a holiday special. */
function FeaturedShared({ game: g }: { game: Discovery["featured"][number] }) {
  return (
    <Section title="Featured game">
      <Card className="p-4">
        <div className="gap-4 sm:flex sm:items-center">
          <GameCover name={g.name} id={`pub:${g.id}`} src={g.cover_url} className="mb-3 aspect-[3/2] w-full rounded-md sm:mb-0 sm:w-80" />
          <p className="min-w-0 flex-1 text-sm text-muted-foreground">{g.description}</p>
        </div>
        <div className="mt-3 grid grid-cols-2 gap-2 sm:flex">
          <Button asChild variant="secondary" className="col-span-2 sm:flex-1"><Link {...startOf(`published:${g.slug}`)}><Play /> Play</Link></Button>
          <Button asChild variant="outline"><Link to="/g/$slug" params={{ slug: g.slug }}>View</Link></Button>
          <InviteButton name={g.name} design={() => publishedDesign(g.slug)} size="default" />
        </div>
      </Card>
    </Section>
  );
}

/** The built-in games, after the shared ones we picked. */
function SignatureGames({ shared }: { shared: Discovery["featured"] }) {
  const tile = "block w-44 shrink-0 snap-start text-left sm:w-52";
  return (
    <Section title="Signature games" to="/lobby">
      <Row>
        {shared.map((g) => (
          <Link key={g.id} to="/g/$slug" params={{ slug: g.slug }} className={tile}>
            <SignatureCard id={`pub:${g.id}`} name={g.name} src={g.cover_url} line={g.description} />
          </Link>
        ))}
        {BUILTIN_GAMES.map((g) => {
          const card = <SignatureCard id={g.id} name={g.name} src={menuPicture(g.id)} line={g.description} />;
          // Normal chess has its own page, with levels and clocks.
          return g.id === STANDARD_ID
            ? <Link key={g.id} to="/chess" className={tile}>{card}</Link>
            : <Link key={g.id} to="/v/$id" params={{ id: g.id }} className={tile}>{card}</Link>;
        })}
      </Row>
    </Section>
  );
}

function SignatureCard({ id, name, src, line }: { id: string; name: string; src?: string | null; line?: string | null }) {
  return (
    <Card className="flex h-full flex-col overflow-hidden transition hover:border-foreground/40">
      <GameCover name={name} id={id} src={src} lines={3} className="aspect-[4/3]" />
      {/* The space around it stays outside, or a third line peeks out under the two. */}
      <div className="p-3"><p className="line-clamp-2 text-sm text-muted-foreground">{line}</p></div>
    </Card>
  );
}

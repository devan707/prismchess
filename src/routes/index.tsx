import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useLayoutEffect, useMemo, useState } from "react";
import { WhatsNewCard } from "@/components/announcements/WhatsNewCard";
import { GameCover } from "@/components/GameCover";
import { AddToHomeScreenCard } from "@/components/home/AddToHomeScreen";
import { ChestCard } from "@/components/home/ChestCard";
import { ComeBack } from "@/components/home/ComeBack";
import { Doors } from "@/components/home/Doors";
import { GetStarted } from "@/components/home/GetStarted";
import { HeroClip } from "@/components/home/HeroClip";
import { Latest } from "@/components/home/Latest";
import { MadeByYou, type MyGame, type MyPiece } from "@/components/home/MadeByYou";
import { People } from "@/components/home/People";
import { NewGames } from "@/components/home/NewGames";
import { Row, Section } from "@/components/home/Section";
import { YourGames } from "@/components/home/YourGames";
import { Play } from "@/components/icons";
import { WizardCard } from "@/components/home/WizardCard";
import { menuPicture } from "@/components/menuPicture";
import { ChallengeButton } from "@/components/multiplayer/ChallengeButton";
import { InviteButton } from "@/components/multiplayer/InviteButton";
import { AppShell } from "@/components/shell/AppShell";
import { ComingSoon3D } from "@/components/shell/ComingSoon3D";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { GameTile } from "@/components/play/GameTile";
import { countsOf, SocialRow } from "@/components/social/SocialRow";
import { builtinPost, gamePost, pageOf } from "@/lib/post";
import { BUILTIN_GAMES, loadSavedGames, type GameType, type SavedGame } from "@/game/library";
import { STANDARD_ID } from "@/game/standard";
import { myProgress, type Progress } from "@/lib/get-started";
import { RealmCard } from "@/components/realm/RealmCard";
import { REALMS } from "@/quests/realms";
import { peopleYouKnow, toTryNext, type Match } from "@/lib/home";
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
  const [stepsShown, setStepsShown] = useState(false);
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

  // An account with nothing in it yet is a newcomer too, so the lessons come first there. They ask
  // for a first piece, so the empty "Made by you" doesn't have to.
  const newHere = known && matches.length + here.recent.length + here.saved.length + (mine?.pieces.length ?? 0) + (mine?.games.length ?? 0) === 0;

  // The community leads; Dark Prism follows the games players shared.
  const week = discovery?.week ?? null;
  const weekly = week && <FeaturedShared game={week} week />;
  const story = <RealmCard realm={REALMS[0]} heading="The full game is here" />;
  const signature = <SignatureGames shared={discovery?.featured ?? []} />;
  // Near the top on purpose: sharing a game puts it where everyone lands.
  const players = !noGames && <NewGames newest={discovery?.newest ?? null} popular={discovery?.popular ?? []} />;
  // Under what players made, which it helps pay for.
  const chest = <ChestCard player={account === "player"} />;
  const soon = <ComingSoon3D signedIn={account === "player"} />;

  return (
    <AppShell showPlayCta themeSwitch width="cards">
      {here.back ? (
        <div className="space-y-6">
          <h1 className="sr-only">Prism Chess</h1>
          {/* First until its steps are done or it's closed, whatever else has something to say. */}
          <GetStarted progress={mine?.progress ?? null} loading={!known} signedIn={here.signedIn} onShow={setStepsShown} />
          {/* Without news there is nothing in here on a phone, so it shouldn't leave a gap either. */}
          <div className="max-lg:has-[>:only-child]:hidden lg:flex lg:gap-3 lg:[&>:first-child:not(:last-child)]:flex-1">
            <WhatsNewCard />
            <PlayButton className="w-80 only:mx-auto only:w-[28rem]" />
          </div>
          {here.signedIn && !known
            // Holds the place, so nothing jumps under a thumb when the games arrive.
            ? <div role="status" aria-label="Loading your games" className="prism-panel h-28 animate-pulse rounded-xl border motion-reduce:animate-none" />
            : <YourGames matches={matches} recent={here.recent} made={mine?.games ?? []} drafts={here.saved} signedIn={account === "player"} />}
          {/* Get started has making a piece in it already. */}
          {newHere && !stepsShown && <WizardCard />}
          {weekly}
          {players}
          {story}
          {chest}
          <Latest />
          {/* One of these at a time. src/lib/prompt-turn.ts has the order. */}
          <ComeBack player={account === "unknown" ? null : account === "player"} />
          <AddToHomeScreenCard />
          {known && <People people={people} />}
          {known && !newHere && <MadeByYou pieces={mine?.pieces ?? []} games={mine?.games ?? []} drafts={here.saved} />}
          <Featured title={next.isNew ? "Try something new" : "Featured game"} game={next.game} />
          {signature}
          {soon}
        </div>
      ) : (
        <div className="space-y-6">
          {/* On a computer the words and the first steps stand beside the moving board. */}
          <div className="space-y-2.5 lg:grid lg:grid-cols-[5fr_7fr] lg:gap-x-8 lg:gap-y-5 lg:space-y-0">
            <div className="space-y-1 px-1 text-center lg:space-y-3 lg:text-left">
              <h1 className="font-display text-2xl font-bold leading-tight text-balance sm:text-4xl">{SLOGAN}</h1>
              <p className="text-sm text-muted-foreground text-balance sm:text-base lg:text-lg">{SLOGAN_LINE}</p>
              <p className="text-sm">
                <Link to="/forum" search={{ section: "showcase" }} className="inline-flex min-h-11 items-center text-muted-foreground underline underline-offset-4 hover:text-foreground">Already made a chess game? Show it to the community.</Link>
              </p>
            </div>
            <PlayButton />
            <div className="lg:col-start-2 lg:row-span-3 lg:row-start-1 lg:self-center"><HeroClip /></div>
            <div className="empty:hidden"><WizardCard /></div>
            <div className="lg:col-span-2 lg:row-start-4"><Doors /></div>
          </div>
          {weekly}
          {players}
          {story}
          {chest}
          <WhatsNewCard />
          <Featured title="Featured game" game={next.game} />
          <Latest />
          {signature}
          {soon}
        </div>
      )}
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

/** A game with a card of its own. On a computer the picture is on the left and the rest beside it. */
const FEATURED = "p-4 lg:grid lg:grid-cols-[26rem_minmax(0,1fr)] lg:grid-rows-[1fr_auto_1fr] lg:gap-x-6";

function Featured({ title, game }: { title: string; game: GameType }) {
  return (
    <Section title={title}>
      <Card className={FEATURED}>
        <div className="gap-4 sm:flex sm:items-center lg:contents">
          <GameCover
            name={game.name}
            id={game.id}
            src={menuPicture(game.id)}
            position="object-bottom"
            className="mb-3 aspect-[3/2] w-full rounded-md sm:mb-0 sm:w-80 lg:row-span-3 lg:w-full"
          />
          <p className="min-w-0 flex-1 text-sm text-muted-foreground lg:self-end lg:text-base">{game.description}</p>
        </div>
        <div className="mt-3 grid grid-cols-2 gap-2 sm:flex lg:mt-4">
          <Button asChild variant="secondary" className="col-span-2 sm:flex-1"><Link {...startOf(`builtin:${game.id}`)}><Play /> Play</Link></Button>
          <Button asChild variant="outline"><Link to="/v/$id" params={{ id: game.id }}>View</Link></Button>
          <InviteButton key={game.id} name={game.name} design={() => Promise.resolve(game.build())} size="default" />
        </div>
        <SocialRow post={builtinPost(game)} className="-mx-2 -mb-3 mt-1 lg:self-start" />
      </Card>
    </Section>
  );
}

/** The same card for a game that lives among the shared ones, such as a holiday special or the one
 *  everybody plays this `week`. */
function FeaturedShared({ game: g, week = false }: { game: Discovery["featured"][number]; week?: boolean }) {
  const by = g.author?.display_name ?? g.author?.username;
  return (
    <Section title={week ? "Game of the week" : "Featured game"}>
      <Card className={FEATURED}>
        <div className="gap-4 sm:flex sm:items-center lg:contents">
          <GameCover name={g.name} id={`pub:${g.id}`} src={g.cover_url} className="mb-3 aspect-[3/2] w-full rounded-md sm:mb-0 sm:w-80 lg:row-span-3 lg:w-full" />
          <div className="min-w-0 flex-1 text-sm lg:self-end lg:text-base">
            {week && by && <p className="font-semibold">{g.name}, by {by}</p>}
            <p className="line-clamp-4 text-muted-foreground">{g.description}</p>
          </div>
        </div>
        <div className="mt-3 grid grid-cols-2 gap-2 sm:flex lg:mt-4">
          <Button asChild variant="secondary" className="col-span-2 sm:flex-1"><Link {...startOf(`published:${g.slug}`)}><Play /> Play</Link></Button>
          <Button asChild variant="outline"><Link to="/g/$slug" params={{ slug: g.slug }}>View</Link></Button>
          {week
            ? <ChallengeButton game={{ kind: "game", id: g.id }} from={`/g/${g.slug}`} variant="outline" />
            : <InviteButton name={g.name} design={() => publishedDesign(g.slug)} size="default" />}
        </div>
        <SocialRow post={gamePost(g)} given={countsOf(g)} off={g.comments_off} image={g.cover_url ?? undefined} className="-mx-2 -mb-3 mt-1 lg:self-start" />
      </Card>
    </Section>
  );
}

/** The built-in games, after the shared ones we picked. */
function SignatureGames({ shared }: { shared: Discovery["featured"] }) {
  const tile = "w-44 shrink-0 snap-start sm:w-52";
  return (
    <Section title="Signature games" to="/lobby">
      <Row wide="lg:grid-cols-5">
        {shared.map((g) => (
          <div key={g.id} className={tile}>
            <GameTile id={`published:${g.slug}`} page={`/g/${g.slug}`} name={g.name} picture={g.cover_url} line={g.description}
              post={gamePost(g)} given={countsOf(g)} off={g.comments_off} />
          </div>
        ))}
        {BUILTIN_GAMES.map((g) => (
          <div key={g.id} className={tile}>
            <GameTile id={`builtin:${g.id}`} page={pageOf(builtinPost(g))} name={g.name} picture={menuPicture(g.id)} line={g.description} post={builtinPost(g)} />
          </div>
        ))}
      </Row>
    </Section>
  );
}

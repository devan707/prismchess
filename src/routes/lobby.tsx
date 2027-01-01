import { createFileRoute, Link, useLocation } from "@tanstack/react-router";
import { canonical } from "@/lib/share";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import soonStill from "@/assets/teaser/3d-tall.webp";
import { GameCover } from "@/components/GameCover";
import { PlayerGames } from "@/components/home/PlayerGames";
import { Row, Section } from "@/components/home/Section";
import { YourGames } from "@/components/home/YourGames";
import { menuPicture } from "@/components/menuPicture";
import { useOpenChallenges } from "@/components/multiplayer/useOpenChallenges";
import { GameTile } from "@/components/play/GameTile";
import { OpenChallenges } from "@/components/play/OpenChallenges";
import { Quests } from "@/components/play/Quests";
import { Try3D } from "@/components/play/Try3D";
import { AppShell } from "@/components/shell/AppShell";
import { countsOf } from "@/components/social/SocialRow";
import { ComingSoon3D } from "@/components/shell/ComingSoon3D";
import { Card } from "@/components/ui/card";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { BUILTIN_GAMES, loadSavedGames, type SavedGame } from "@/game/library";
import { STANDARD_ID } from "@/game/standard";
import { strongestFirst, type Match } from "@/lib/home";
import { builtinPost, gamePost } from "@/lib/post";
import { listMyMatches } from "@/lib/multiplayer.functions";
import { recentGames, type RecentGame } from "@/lib/recent-games";
import type { MyGame } from "@/components/home/MadeByYou";
import { listDiscoveryGames, listMyPublishedGames } from "@/lib/social.functions";

export const Route = createFileRoute("/lobby")({
  head: () => ({
    links: canonical("/lobby"),
    meta: [
      { title: "Play · Prism Chess" },
      { name: "description", content: "Pick classic chess, player-made games or Dark Prism’s chess adventure. Play the computer, a friend or someone online." },
      { property: "og:title", content: "Play · Prism Chess" },
      { property: "og:description", content: "Find chess games and adventures, including Dark Prism." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: PlayPage,
});

type Discovery = Awaited<ReturnType<typeof listDiscoveryGames>>;

/** Pick what to play. Who, how fast and which color come after. */
function PlayPage() {
  const [saved, setSaved] = useState<SavedGame[]>([]);
  const [recent, setRecent] = useState<RecentGame[]>([]);
  const [discovery, setDiscovery] = useState<Discovery | null>(null);
  const [noGames, setNoGames] = useState(false);
  const [matches, setMatches] = useState<Match[]>([]);
  const [player, setPlayer] = useState(false);
  const [made, setMade] = useState<MyGame[]>([]);
  const lobby = useOpenChallenges();

  useEffect(() => {
    let alive = true;
    setSaved(loadSavedGames());
    setRecent(recentGames());
    listDiscoveryGames().then((d) => alive && setDiscovery(d)).catch(() => { if (alive) setNoGames(true); });
    (async () => {
      const { supabase } = await import("@/integrations/supabase/client");
      const { data } = await supabase.auth.getSession();
      if (!alive || !data.session) return;
      const account = data.session.user.is_anonymous !== true;
      setPlayer(account);
      if (account) listMyPublishedGames().then((g) => { if (alive) setMade(g); }).catch(() => { /* best-effort */ });
      const mine = await listMyMatches();
      if (alive) setMatches(mine);
    })().catch(() => { /* best-effort */ });
    return () => { alive = false; };
  }, []);

  // Your own open challenge shows in the lobby, so not up here as well.
  const posted = useMemo(() => new Set(lobby.open?.filter((c) => c.mine).map((c) => c.id)), [lobby.open]);
  const resume = useMemo(() => matches.filter((m) => !posted.has(m.id)), [matches, posted]);

  // One row to swipe, so what players made isn't buried under it. Links to #signature, such as
  // Variants on Home, open all of them.
  const { hash } = useLocation();
  const [all, setAll] = useState(false);
  useEffect(() => { if (hash === "signature") setAll(true); }, [hash]);
  const signature = useMemo(() => strongestFirst([
    ...BUILTIN_GAMES.filter((g) => g.id !== STANDARD_ID).map((g) => ({
      key: g.id, id: `builtin:${g.id}`, name: g.name, rows: g.rows, cols: g.cols, line: g.description, picture: menuPicture(g.id), post: builtinPost(g),
    })),
    ...(discovery?.featured ?? []).map((g) => ({
      key: g.id, id: `published:${g.slug}`, name: g.name, rows: g.rows, cols: g.cols, line: g.description, picture: g.cover_url,
      post: gamePost(g), given: countsOf(g), off: g.comments_off,
    })),
  ]), [discovery]);

  return (
    <AppShell title="Play" width="cards">
      <div className="space-y-6">
        <YourGames matches={resume} recent={recent} made={made} drafts={saved} signedIn={player} />
        {/* Side by side on a computer. */}
        <div className="space-y-6 lg:grid lg:grid-cols-2 lg:gap-6 lg:space-y-0">
          <OpenChallenges lobby={lobby} />
          <Section title="Classic Chess">
            <div className="grid grid-cols-2 gap-3">
              <Link to="/chess" className={CHOICE}>
                <Choice name="2D" line="The game you know, at your speed." src={menuPicture("classic-wide")} />
              </Link>
              <Soon3D signedIn={player} />
            </div>
            <Try3D />
          </Section>
        </div>
        {!noGames && <PlayerGames newest={discovery?.newest ?? null} popular={discovery?.popular ?? []} pick />}
        <Quests />
        <div id="signature" className="scroll-mt-16">
          <Section title="Signature games" more={all ? "Show fewer" : "See all"} onMore={() => setAll(!all)} moreOnPhone>
            {all ? (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">{signature.map(({ key, ...g }) => <GameTile key={key} {...g} />)}</div>
            ) : (
              <Row wide="lg:grid-cols-5">{signature.map(({ key, ...g }) => <div key={key} className="w-44 shrink-0 snap-start sm:w-52"><GameTile {...g} /></div>)}</Row>
            )}
          </Section>
        </div>
        {saved.length > 0 && (
          <Section title="Your saved games" to="/create" more="Edit">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
              {saved.map((g) => (
                <GameTile key={g.id} id={`saved:${g.id}`} name={g.name} rows={g.design.rows} cols={g.design.cols} line={g.description} />
              ))}
            </div>
          </Section>
        )}
        <p className="px-1 text-sm text-muted-foreground">Tournaments are coming later.</p>
      </div>
    </AppShell>
  );
}

const CHOICE = "block w-full cursor-pointer rounded-xl text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

function Choice({ name, line, src, position }: { name: string; line: ReactNode; src?: string; position?: string }) {
  return (
    <Card className="flex h-full flex-col overflow-hidden transition hover:border-foreground/40">
      <GameCover as="span" name={name} id={`classic:${name}`} src={src} position={position} className="aspect-[4/3]" />
      <span className="p-3 text-sm text-muted-foreground">{line}</span>
    </Card>
  );
}

/** Only the beta of 3D chess is in the game: its tile opens the same look at it that Home has. */
function Soon3D({ signedIn }: { signedIn: boolean }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className={CHOICE} onClick={() => setOpen(true)}>
        <Choice name="3D" line="A beta is here to try. The full version comes in 1.3." src={soonStill} position="object-[50%_25%]" />
      </button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="p-0 sm:max-w-xl" aria-describedby={undefined}>
          <DialogTitle className="sr-only">3D chess, beta</DialogTitle>
          <ComingSoon3D signedIn={signedIn} />
        </DialogContent>
      </Dialog>
    </>
  );
}

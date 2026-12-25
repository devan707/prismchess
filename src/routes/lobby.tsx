import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import soonStill from "@/assets/teaser/3d-tall.webp";
import { GameCover } from "@/components/GameCover";
import { PlayerGames } from "@/components/home/PlayerGames";
import { Section } from "@/components/home/Section";
import { YourGames } from "@/components/home/YourGames";
import { menuPicture } from "@/components/menuPicture";
import { useOpenChallenges } from "@/components/multiplayer/useOpenChallenges";
import { GameTile } from "@/components/play/GameTile";
import { OpenChallenges } from "@/components/play/OpenChallenges";
import { Try3D } from "@/components/play/Try3D";
import { AppShell } from "@/components/shell/AppShell";
import { countsOf } from "@/components/social/SocialRow";
import { ComingSoon3D } from "@/components/shell/ComingSoon3D";
import { Card } from "@/components/ui/card";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { BUILTIN_GAMES, loadSavedGames, type SavedGame } from "@/game/library";
import { STANDARD_ID } from "@/game/standard";
import type { Match } from "@/lib/home";
import { builtinPost, gamePost } from "@/lib/post";
import { listMyMatches } from "@/lib/multiplayer.functions";
import { recentGames, type RecentGame } from "@/lib/recent-games";
import { listDiscoveryGames } from "@/lib/social.functions";

export const Route = createFileRoute("/lobby")({
  head: () => ({
    meta: [
      { title: "Play · Prism Chess" },
      { name: "description", content: "Pick a game: classic chess, Menagerie, Mini Chess or one that players made. Then play the computer, a friend or someone online." },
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
  const [matches, setMatches] = useState<Match[]>([]);
  const [player, setPlayer] = useState(false);
  const lobby = useOpenChallenges();

  useEffect(() => {
    let alive = true;
    setSaved(loadSavedGames());
    setRecent(recentGames());
    listDiscoveryGames().then((d) => alive && setDiscovery(d)).catch(() => { /* best-effort */ });
    (async () => {
      const { supabase } = await import("@/integrations/supabase/client");
      const { data } = await supabase.auth.getSession();
      if (!alive || !data.session) return;
      setPlayer(data.session.user.is_anonymous !== true);
      const mine = await listMyMatches();
      if (alive) setMatches(mine);
    })().catch(() => { /* best-effort */ });
    return () => { alive = false; };
  }, []);

  // Your own open challenge shows in the lobby, so not up here as well.
  const posted = useMemo(() => new Set(lobby.open?.filter((c) => c.mine).map((c) => c.id)), [lobby.open]);
  const resume = useMemo(() => matches.filter((m) => !posted.has(m.id)), [matches, posted]);
  const featured = discovery?.featured ?? [];
  const pictures = useMemo(() => {
    const all = discovery ? [...discovery.archive, ...discovery.popular, ...discovery.newest, ...discovery.featured] : [];
    return new Map<string, string | null | undefined>([
      ...all.map((g) => [g.name, g.cover_url] as const),
      ...BUILTIN_GAMES.map((g) => [g.name, menuPicture(g.id)] as const),
    ]);
  }, [discovery]);

  return (
    <AppShell title="Play">
      <div className="space-y-6">
        <YourGames matches={resume} recent={recent} signedIn={player} />
        <OpenChallenges lobby={lobby} pictureOf={(name) => pictures.get(name)} />
        <Section title="Classic Chess">
          <div className="grid grid-cols-2 gap-3">
            <Link to="/chess" className={CHOICE}>
              <Choice name="2D" line="The game you know, at your speed." src={menuPicture("classic-wide")} />
            </Link>
            <Soon3D signedIn={player} />
          </div>
          <Try3D />
        </Section>
        <div id="signature" className="scroll-mt-16">
          <Section title="Signature games">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {BUILTIN_GAMES.filter((g) => g.id !== STANDARD_ID).map((g) => (
                <GameTile key={g.id} id={`builtin:${g.id}`} name={g.name} rows={g.rows} cols={g.cols} line={g.description} picture={menuPicture(g.id)} post={builtinPost(g)} />
              ))}
              {featured.map((g) => (
                <GameTile key={g.id} id={`published:${g.slug}`} name={g.name} rows={g.rows} cols={g.cols} line={g.description} picture={g.cover_url}
                  post={gamePost(g)} given={countsOf(g)} off={g.comments_off} />
              ))}
            </div>
          </Section>
        </div>
        <PlayerGames newest={discovery?.newest ?? null} popular={discovery?.popular ?? []} pick />
        {saved.length > 0 && (
          <Section title="Your saved games" to="/create" more="Edit">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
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

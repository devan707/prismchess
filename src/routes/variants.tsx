import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { AppShell } from "@/components/shell/AppShell";
import { GameCover } from "@/components/GameCover";
import { menuPicture } from "@/components/menuPicture";
import { BUILTIN_GAMES, loadSavedGames, tutorialForBuiltin, tutorialForSaved, type GameType, type SavedGame } from "@/game/library";
import { STANDARD_ID } from "@/game/standard";
import { saveCurrentMeta, saveDesign } from "@/game/design";
import { listDiscoveryGames, getPublishedGame } from "@/lib/social.functions";
import { Swords, Bot, Users, ChevronRight, UserPlus } from "@/components/icons";
import { CreateChallengeDialog } from "@/components/multiplayer/CreateChallengeDialog";

export const Route = createFileRoute("/variants")({
  head: () => ({
    meta: [
      { title: "Chess variants · Prism Chess" },
      { name: "description", content: "Play Menagerie, Mini Chess and your own saved games, against the computer, a friend or someone online." },
    ],
  }),
  // The list has its own address, so the back arrow returns to this page from it.
  validateSearch: (search: Record<string, unknown>): { vs?: "computer" } => (search.vs === "computer" ? { vs: "computer" } : {}),
  component: Variants,
});

type FeaturedPub = Awaited<ReturnType<typeof listDiscoveryGames>>["featured"][number];

function Variants() {
  const navigate = useNavigate();
  const { vs } = Route.useSearch();
  const [saved, setSaved] = useState<SavedGame[]>([]);
  const [featured, setFeatured] = useState<FeaturedPub[]>([]);
  const [challengeOpen, setChallengeOpen] = useState(false);
  useEffect(() => {
    setSaved(loadSavedGames());
    listDiscoveryGames().then((d) => setFeatured(d.featured ?? [])).catch(() => { /* best-effort */ });
  }, []);

  const playBuiltin = (g: GameType) => {
    saveDesign(g.build());
    saveCurrentMeta({ id: `builtin:${g.id}`, name: g.name, description: g.description, tutorial: tutorialForBuiltin(g) });
    navigate({ to: "/play" });
  };
  const playSaved = (g: SavedGame) => {
    saveDesign(g.design);
    saveCurrentMeta({ id: `saved:${g.id}`, name: g.name, description: g.description, tutorial: tutorialForSaved(g) });
    navigate({ to: "/play" });
  };
  const playFeatured = async (g: FeaturedPub) => {
    const res = await getPublishedGame({ data: { slug: g.slug } });
    if (!res) return;
    saveDesign(res.game.design as never);
    saveCurrentMeta({
      id: `published:${res.game.id}`,
      name: res.game.name,
      description: res.game.description,
      tutorial: (res.game.tutorial as never) ?? undefined,
    });
    navigate({ to: "/play" });
  };

  const list = (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
      {BUILTIN_GAMES.filter((g) => g.id !== STANDARD_ID).map((g) => (
        <GameTile key={g.id} id={g.id} name={g.name} rows={g.rows} cols={g.cols} line={g.description} picture={menuPicture(g.id)} onPlay={() => playBuiltin(g)} />
      ))}
      {featured.map((g) => (
        <GameTile key={g.id} id={g.id} name={g.name} rows={g.rows} cols={g.cols} line={g.description} picture={g.cover_url} onPlay={() => playFeatured(g)} />
      ))}
    </div>
  );
  const mine = saved.length > 0 && (
    <section className="space-y-2">
      <h2 className="title-section">Your saved games</h2>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {saved.map((g) => (
          <GameTile key={g.id} id={`saved:${g.id}`} name={g.name} rows={g.design.rows} cols={g.design.cols} onPlay={() => playSaved(g)} />
        ))}
      </div>
    </section>
  );

  if (vs === "computer") {
    return (
      <AppShell title="Play computer" back="/variants">
        <div className="space-y-6">
          <section className="space-y-2">
            <h2 className="title-section">Pick a variant</h2>
            {list}
          </section>
          {mine}
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell title="Variants" back="/lobby">
      <div className="space-y-6">
        <div className="space-y-3">
          <Button asChild className="h-14 w-full justify-between text-base font-bold [&_svg]:size-5">
            <Link to="/multiplayer">
              <span className="inline-flex items-center gap-3"><Swords /> Play online</span>
              <ChevronRight />
            </Link>
          </Button>
          <Card className="divide-y">
            <Link to="/variants" search={{ vs: "computer" }} className="block">
              <Way icon={Bot} name="Play computer" line="Pick any variant" />
            </Link>
            <button type="button" onClick={() => setChallengeOpen(true)} className="w-full cursor-pointer text-left">
              <Way icon={UserPlus} name="Invite a friend" line="Pick any game and send a link. They don't need an account." />
            </button>
            <Link to="/multiplayer" className="block">
              <Way icon={Users} name="Public lobby" line="Games waiting for a player" />
            </Link>
          </Card>
          <p className="px-1 text-sm text-muted-foreground">Tournaments are coming later.</p>
        </div>
        {mine}
      </div>
      <CreateChallengeDialog open={challengeOpen} onOpenChange={setChallengeOpen} defaultVisibility="link" />
    </AppShell>
  );
}

/** One way to play. */
function Way({ icon: Icon, name, line }: { icon: typeof Bot; name: string; line: string }) {
  return (
    <span className="flex min-h-16 items-center gap-3 p-3 transition hover:bg-muted/50">
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded bg-primary/10 text-primary">
        <Icon className="h-5 w-5" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="title-card block">{name}</span>
        <span className="block text-sm text-muted-foreground">{line}</span>
      </span>
      <ChevronRight aria-hidden className="h-5 w-5 shrink-0 text-muted-foreground" />
    </span>
  );
}

/** One game to start against the computer. The whole tile starts it. */
function GameTile({ id, name, rows, cols, line, picture, onPlay }: {
  id: string;
  name: string;
  rows?: number | null;
  cols?: number | null;
  line?: string | null;
  picture?: string | null;
  onPlay: () => void;
}) {
  return (
    <button type="button" onClick={onPlay} className="block w-full cursor-pointer rounded-xl text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
      <Card className="flex h-full flex-col overflow-hidden transition hover:border-foreground/40">
        <GameCover name={name} id={id} src={picture} as="span" lines={3} className="aspect-[4/3]" corner={rows && cols ? `${rows}×${cols}` : undefined} />
        {line && <span className="p-3 text-sm text-muted-foreground"><span className="line-clamp-3">{line}</span></span>}
      </Card>
    </button>
  );
}

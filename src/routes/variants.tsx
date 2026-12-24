import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { AppShell } from "@/components/shell/AppShell";
import { menuPicture } from "@/components/menuPicture";
import { BUILTIN_GAMES, loadSavedGames, tutorialForBuiltin, tutorialForSaved, type GameType, type SavedGame } from "@/game/library";
import { STANDARD_ID } from "@/game/standard";
import { BackLink } from "@/components/play/BackLink";
import { saveCurrentMeta, saveDesign } from "@/game/design";
import { listDiscoveryGames, getPublishedGame } from "@/lib/social.functions";
import { Swords, Bot, Users, Trophy, Play, ChevronRight, UserPlus } from "@/components/icons";
import { CreateChallengeDialog } from "@/components/multiplayer/CreateChallengeDialog";

export const Route = createFileRoute("/variants")({
  head: () => ({
    meta: [
      { title: "Chess variants: Prism Chess" },
      { name: "description", content: "Play Menagerie, Mini Chess and your own saved games, against the computer, a friend or someone online." },
    ],
  }),
  component: Variants,
});

type FeaturedPub = Awaited<ReturnType<typeof listDiscoveryGames>>["featured"][number];

function Variants() {
  const navigate = useNavigate();
  const [pickAi, setPickAi] = useState(false);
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

  return (
    <AppShell>
      <div className="space-y-3">
        <BackLink onClick={pickAi ? () => setPickAi(false) : undefined} />
        <h1 className="font-display text-2xl font-bold px-1">Variants</h1>

        {!pickAi ? (
          <>
            <Link to="/multiplayer" className="block">
              <Button size="lg" className="w-full h-16 text-base font-bold justify-between">
                <span className="inline-flex items-center gap-3">
                  <Swords className="h-6 w-6" /> Play Online
                </span>
                <ChevronRight className="h-5 w-5" />
              </Button>
            </Link>

            <Card>
              <button
                onClick={() => setPickAi(true)}
                className="w-full flex items-center gap-3 p-4 hover:bg-muted/50 transition text-left"
              >
                <div className="h-10 w-10 rounded bg-primary/10 flex items-center justify-center text-primary">
                  <Bot className="h-5 w-5" />
                </div>
                <div className="flex-1">
                  <div className="font-semibold">Play vs AI</div>
                  <div className="text-xs text-muted-foreground">Pick any variant and play offline</div>
                </div>
                <ChevronRight className="h-5 w-5 text-muted-foreground" />
              </button>
              <div className="border-t" />
              <button
                onClick={() => setChallengeOpen(true)}
                className="w-full flex items-center gap-3 p-4 hover:bg-muted/50 transition text-left"
              >
                <div className="h-10 w-10 rounded bg-primary/10 flex items-center justify-center text-primary">
                  <UserPlus className="h-5 w-5" />
                </div>
                <div className="flex-1">
                  <div className="font-semibold">Invite a Friend</div>
                  <div className="text-xs text-muted-foreground">Pick any game and send a link. They don't need an account.</div>
                </div>
                <ChevronRight className="h-5 w-5 text-muted-foreground" />
              </button>
              <div className="border-t" />
              <Link to="/multiplayer" className="flex items-center gap-3 p-4 hover:bg-muted/50 transition">
                <div className="h-10 w-10 rounded bg-primary/10 flex items-center justify-center text-primary">
                  <Users className="h-5 w-5" />
                </div>
                <div className="flex-1">
                  <div className="font-semibold">Public Lobby</div>
                  <div className="text-xs text-muted-foreground">Browse open challenges</div>
                </div>
                <ChevronRight className="h-5 w-5 text-muted-foreground" />
              </Link>
              <div className="border-t" />
              <div className="flex items-center gap-3 p-4 opacity-50 cursor-not-allowed">
                <div className="h-10 w-10 rounded bg-muted flex items-center justify-center text-muted-foreground">
                  <Trophy className="h-5 w-5" />
                </div>
                <div className="flex-1">
                  <div className="font-semibold">Tournaments</div>
                  <div className="text-xs text-muted-foreground">Coming soon</div>
                </div>
              </div>
            </Card>
          </>
        ) : (
          <>
            <h2 className="text-xs font-bold uppercase tracking-wider text-muted-foreground px-1">Built-in</h2>
            <Card className="divide-y">
              {BUILTIN_GAMES.filter((g) => g.id !== STANDARD_ID).map((g) => (
                <button
                  key={g.id}
                  onClick={() => playBuiltin(g)}
                  className="w-full flex items-center gap-3 p-3 hover:bg-muted/50 transition text-left"
                >
                  <img src={menuPicture(g.id)} alt="" loading="lazy" width={64} height={48} className="h-12 w-16 shrink-0 rounded-sm object-cover" />
                  <div className="flex-1 min-w-0">
                    <div className="font-semibold text-sm flex items-center gap-2">
                      {g.name}
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-muted text-muted-foreground font-normal">{g.rows}×{g.cols}</span>
                    </div>
                    <div className="text-xs text-muted-foreground line-clamp-1">{g.description}</div>
                  </div>
                  <Play className="h-4 w-4 text-primary" />
                </button>
              ))}
              {featured.map((g) => (
                <button
                  key={`feat-${g.id}`}
                  onClick={() => playFeatured(g)}
                  className="w-full flex items-center gap-3 p-3 hover:bg-muted/50 transition text-left"
                >
                  <div className="flex-1 min-w-0">
                    <div className="font-semibold text-sm flex items-center gap-2">
                      {g.name}
                      {g.rows && g.cols && (
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-muted text-muted-foreground font-normal">{g.rows}×{g.cols}</span>
                      )}
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-primary/10 text-primary font-semibold">Signature</span>
                    </div>
                    <div className="text-xs text-muted-foreground line-clamp-1">{g.description}</div>
                  </div>
                  <Play className="h-4 w-4 text-primary" />
                </button>
              ))}
            </Card>

          </>
        )}

        {saved.length > 0 && (
          <>
            <h2 className="text-xs font-bold uppercase tracking-wider text-muted-foreground px-1 mt-4">Your saved games</h2>
            <Card className="divide-y">
              {saved.map((g) => (
                <button
                  key={g.id}
                  onClick={() => playSaved(g)}
                  className="w-full flex items-center gap-3 p-3 hover:bg-muted/50 transition text-left"
                >
                  <div className="flex-1 min-w-0">
                    <div className="font-semibold text-sm flex items-center gap-2">
                      {g.name}
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-muted text-muted-foreground font-normal">{g.design.rows}×{g.design.cols}</span>
                    </div>
                  </div>
                  <Play className="h-4 w-4 text-primary" />
                </button>
              ))}
            </Card>
          </>
        )}
      </div>
      <CreateChallengeDialog open={challengeOpen} onOpenChange={setChallengeOpen} defaultVisibility="link" />
    </AppShell>
  );
}

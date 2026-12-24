import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import React, { useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { InviteButton } from "@/components/multiplayer/InviteButton";
import { GameCard } from "@/components/social/GameCard";
import { ComingSoon3D } from "@/components/shell/ComingSoon3D";
import { EmptyState } from "@/components/ui/empty-state";
import {
  BUILTIN_GAMES,
  loadSavedGames,
  tutorialForBuiltin,
  type GameType,
  type SavedGame,
} from "@/game/library";
import { saveCurrentMeta, saveDesign } from "@/game/design";
import { listDiscoveryGames } from "@/lib/social.functions";
import { listMyMatches } from "@/lib/multiplayer.functions";
import { AppShell } from "@/components/shell/AppShell";
import { WhatsNewCard } from "@/components/announcements/WhatsNewCard";
import { FirstVisitIntro } from "@/components/intro/Intro";
import { Card } from "@/components/ui/card";
import { Play, ChevronRight, Swords, Hammer, Crown } from "@/components/icons";
import logoUrl from "@/assets/logo-small.webp";
import { menuPicture } from "@/components/menuPicture";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Prism Chess: design your own chess" },
      { name: "description", content: "Prism Chess: pick a built-in variant or design your own boards and pieces, play vs AI, and discuss strategy." },
      { property: "og:title", content: "Prism Chess" },
      { property: "og:description", content: "Design your own chess variant. Rule the board." },
      { property: "og:image", content: "https://www.prismchess.app/og-banner.jpg?v=3" },
      { property: "og:url", content: "https://www.prismchess.app/" },
      { name: "twitter:image", content: "https://www.prismchess.app/og-banner.jpg?v=3" },
    ],
    links: [{ rel: "canonical", href: "https://www.prismchess.app/" }],
  }),
  component: Home,
});

interface LastVariant {
  id: string;
  name: string;
  description?: string;
}

// Quiet colors, so the pieces stand out and the page stays calm.
const SIG_PALETTE = [20, 55, 85, 155, 200, 250, 300, 345].map((hue) => `oklch(0.5 0.07 ${hue})`);

function colorForString(id: string): string {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0;
  return SIG_PALETTE[h % SIG_PALETTE.length];
}

const glow = (color: string) => `radial-gradient(circle at 50% 45%, ${color} 0%, #0b1012 95%)`;

const tileGlow = (id: string) => glow(colorForString(id));

// Wide checkerboard overlay for rectangular tiles: 8 columns x 4 rows of near-square cells.
// The container is ~11:6, so 8x4 gives cells that are visually close to perfect squares.
const CHESSBOARD_OVERLAY_STYLE_WIDE: React.CSSProperties = {
  backgroundImage:
    "conic-gradient(rgba(255,255,255,0.13) 25%, transparent 0 50%, rgba(255,255,255,0.13) 0 75%, transparent 0)",
  backgroundSize: "25% 50%",
};

function readLastVariant(): LastVariant | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem("designer:currentMeta");
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed.id === "string" && typeof parsed.name === "string") {
      return { id: parsed.id, name: parsed.name, description: parsed.description };
    }
  } catch { /* noop */ }
  return null;
}

function pickFeatured(): GameType {
  // Always feature Menagerie on the main menu.
  return BUILTIN_GAMES.find((g) => g.id === "menagerie-8") ?? BUILTIN_GAMES[0];
}

function Home() {
  const navigate = useNavigate();
  const [saved, setSaved] = useState<SavedGame[]>([]);
  type DiscoveryRes = Awaited<ReturnType<typeof listDiscoveryGames>>;
  const [discovery, setDiscovery] = useState<DiscoveryRes | null>(null);
  type Match = Awaited<ReturnType<typeof listMyMatches>>[number];
  const [activeMatch, setActiveMatch] = useState<Match | null>(null);
  const [lastVariant, setLastVariant] = useState<LastVariant | null>(null);

  useEffect(() => {
    setSaved(loadSavedGames());
    setLastVariant(readLastVariant());
  }, []);

  useEffect(() => {
    let cancelled = false;
    listDiscoveryGames()
      .then((d) => { if (!cancelled) setDiscovery(d); })
      .catch(() => { /* best-effort */ });
    // Only fetch matches when the user is signed in — otherwise the
    // protected server fn 401s and surfaces as a runtime error.
    (async () => {
      const { supabase } = await import("@/integrations/supabase/client");
      const { data } = await supabase.auth.getSession();
      if (cancelled || !data.session) return;
      try {
        const ms = await listMyMatches();
        if (cancelled) return;
        const ongoing = ms.find((m) => ["active", "ready_check", "open"].includes(m.status));
        setActiveMatch(ongoing ?? null);
      } catch { /* ignore */ }
    })();
    return () => { cancelled = true; };
  }, []);

  const featured = useMemo(() => pickFeatured(), []);

  const playBuiltin = (g: GameType) => {
    const design = g.build();
    saveDesign(design);
    saveCurrentMeta({
      id: `builtin:${g.id}`,
      name: g.name,
      description: g.description,
      tutorial: tutorialForBuiltin(g),
    });
    navigate({ to: "/play" });
  };

  const continueLast = () => {
    if (!lastVariant) return;
    navigate({ to: "/play" });
  };

  return (
    <AppShell showPlayCta>
      <h1 className="sr-only">Prism Chess</h1>
      <FirstVisitIntro />
      <div className="space-y-6">
        <WhatsNewCard />

        {/* RESUME */}
        {(activeMatch || lastVariant) && (
          <section className="space-y-2">
            <h2 className="title-section">Keep playing</h2>
            {activeMatch && (
              <Link to="/multiplayer/$matchId" params={{ matchId: activeMatch.id }} className="block">
                <Card className="p-4 flex items-center gap-3 transition hover:border-foreground/40">
                  <div className="h-12 w-12 rounded-md bg-primary/10 flex items-center justify-center text-primary">
                    <Swords className="h-6 w-6" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="title-card truncate">{activeMatch.design_name}</div>
                    <div className="text-xs text-muted-foreground">
                      {activeMatch.status === "open" ? "Waiting for your friend. Tap to send the link again." : "Tap to return to the board"}
                    </div>
                  </div>
                  <ChevronRight className="h-5 w-5 text-muted-foreground" />
                </Card>
              </Link>
            )}
            {lastVariant && (
              <button type="button" onClick={continueLast} className="block w-full text-left">
                <Card className="p-4 flex items-center gap-3 transition hover:border-foreground/40">
                  <div className="h-12 w-12 rounded-md bg-secondary flex items-center justify-center">
                    <img src={logoUrl} alt="" className="h-8 w-8" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="title-card truncate">Continue {lastVariant.name}</div>
                    <div className="text-xs text-muted-foreground truncate">Pick up your last game</div>
                  </div>
                  <ChevronRight className="h-5 w-5 text-muted-foreground" />
                </Card>
              </button>
            )}
          </section>
        )}

        {/* QUICK PLAY (featured) */}
        <section className="space-y-2">
          <h2 className="title-section">Featured game</h2>
          <Card className="p-4">
            <div className="gap-4 sm:flex sm:items-center">
              <img
                src={menuPicture(featured.id)}
                alt=""
                width={600}
                height={450}
                className="mb-3 aspect-video w-full rounded-md object-cover object-[50%_40%] sm:mb-0 sm:aspect-[4/3] sm:w-56"
              />
              <div className="flex-1 min-w-0">
                <h3 className="title-card">{featured.name}</h3>
                <p className="mt-0.5 line-clamp-2 text-sm text-muted-foreground">{featured.description}</p>
              </div>
            </div>
            <div className="mt-3 flex flex-wrap gap-2 *:flex-1 sm:flex-nowrap sm:*:flex-none">
              <Button variant="secondary" className="basis-full sm:flex-1! sm:basis-0" onClick={() => playBuiltin(featured)}><Play /> Play</Button>
              <Button asChild variant="outline"><Link to="/v/$id" params={{ id: featured.id }}>View</Link></Button>
              <InviteButton
                name={featured.name}
                design={() => Promise.resolve(featured.build())}
                size="default"
              />
            </div>
          </Card>
          <Button asChild variant="outline" className="w-full">
            <Link to="/chess"><Crown /> Play chess</Link>
          </Button>
        </section>


        {/* SIGNATURE GAMES (built-in) */}
        <section className="space-y-2">
          <div className="flex items-center justify-between">
            <h2 className="title-section">Signature games</h2>
            <Link to="/variants" className="inline-flex min-h-11 items-center gap-0.5 text-sm font-medium text-primary">
              All <ChevronRight className="h-4 w-4" />
            </Link>
          </div>
          <div className="-mx-3 sm:-mx-4 px-3 sm:px-4 relative overflow-x-auto">
            <div className="flex gap-3 pb-2 snap-x">
              {(discovery?.featured ?? []).map((g) => {
                const nameLower = (g.name ?? "").toLowerCase();
                const isCastleSiege = nameLower.includes("castle siege");
                const initial = (g.name ?? "?").charAt(0).toUpperCase();
                return (
                  <Link
                    key={`feat-${g.id}`}
                    to="/g/$slug"
                    params={{ slug: g.slug }}
                    className="w-44 shrink-0 snap-start text-left block"
                  >
                    <Card className="flex h-full flex-col overflow-hidden p-3 transition hover:border-foreground/40">
                      <div
                        className="relative aspect-[4/3] -mx-3 -mt-3 mb-2 flex items-center justify-center overflow-hidden"
                        style={{ background: tileGlow(`pub:${g.id}`) }}
                      >
                        <div aria-hidden className="absolute inset-0 pointer-events-none" style={CHESSBOARD_OVERLAY_STYLE_WIDE} />
                        {g.cover_url ? (
                          <img src={g.cover_url} alt="" loading="lazy" className="absolute inset-0 z-10 h-full w-full object-cover" />
                        ) : isCastleSiege ? (
                          <img src={menuPicture("castle-siege")} alt="" loading="lazy" className="absolute inset-0 z-10 h-full w-full object-cover" />
                        ) : (
                          <span className="relative z-10 font-display font-black text-5xl text-white/95 drop-shadow-[0_1px_2px_rgba(0,0,0,0.45)]">
                            {initial}
                          </span>
                        )}
                      </div>

                      <h3 className="title-card truncate">{g.name}</h3>
                      <p className="mt-0.5 line-clamp-2 text-xs text-muted-foreground">{g.description}</p>
                    </Card>
                  </Link>
                );
              })}
              {BUILTIN_GAMES.map((g) => (
                  <Link
                    key={g.id}
                    to="/v/$id"
                    params={{ id: g.id }}
                    className="w-44 shrink-0 snap-start text-left block"
                  >
                    <Card className="flex h-full flex-col overflow-hidden p-3 transition hover:border-foreground/40">
                      <img
                        src={menuPicture(g.id)}
                        alt=""
                        loading="lazy"
                        width={600}
                        height={450}
                        className="-mx-3 -mt-3 mb-2 aspect-[4/3] w-[calc(100%+1.5rem)] max-w-none object-cover"
                      />
                      <h3 className="title-card truncate">{g.name}</h3>
                      <p className="mt-0.5 line-clamp-2 text-xs text-muted-foreground">{g.description}</p>
                    </Card>
                  </Link>
              ))}
            </div>
          </div>
        </section>


        <ComingSoon3D />

        {/* NEW FROM COMMUNITY */}
        <section className="space-y-2">
          <div className="flex items-center justify-between">
            <h2 className="title-section">New from the community</h2>
            <Link to="/discover" className="inline-flex min-h-11 items-center gap-0.5 text-sm font-medium text-primary">
              See all <ChevronRight className="h-4 w-4" />
            </Link>
          </div>
          {!discovery ? (
            <Card className="p-6 text-center text-sm text-muted-foreground">Loading…</Card>
          ) : discovery.newest.length === 0 ? (
            <EmptyState art="games" title="No shared games yet" line="Make one, and players will find it here.">
              <Button asChild variant="outline"><Link to="/create">Make a game</Link></Button>
            </EmptyState>
          ) : (
            <div className="-mx-3 sm:-mx-4 px-3 sm:px-4 relative overflow-x-auto">
              <div className="flex gap-3 pb-2 snap-x">
                {discovery.newest.slice(0, 10).map((g) => <GameCard key={g.id} game={g} className="w-64 shrink-0 snap-start" />)}
              </div>
            </div>
          )}
        </section>

        {/* POPULAR */}
        {discovery && discovery.popular.length > 0 && (
          <section className="space-y-2">
            <div className="flex items-center justify-between">
              <h2 className="title-section">Popular</h2>
              <Link to="/discover" className="inline-flex min-h-11 items-center gap-0.5 text-sm font-medium text-primary">
                See all <ChevronRight className="h-4 w-4" />
              </Link>
            </div>
            <div className="-mx-3 sm:-mx-4 px-3 sm:px-4 relative overflow-x-auto">
              <div className="flex gap-3 pb-2 snap-x">
                {discovery.popular.slice(0, 10).map((g) => <GameCard key={g.id} game={g} className="w-64 shrink-0 snap-start" />)}
              </div>
            </div>
          </section>
        )}

        {/* YOUR DRAFTS preview */}
        {saved.length > 0 && (
          <section className="space-y-2">
            <div className="flex items-center justify-between">
              <h2 className="title-section">Your drafts</h2>
              <Link to="/create" className="inline-flex min-h-11 items-center gap-0.5 text-sm font-medium text-primary">
                Manage <ChevronRight className="h-4 w-4" />
              </Link>
            </div>
            <Card className="divide-y">
              {saved.slice(0, 3).map((g) => (
                <Link
                  key={g.id}
                  to="/create"
                  className="flex items-center gap-3 p-3 hover:bg-muted/50 transition"
                >
                  <div className="h-10 w-10 rounded bg-secondary flex items-center justify-center">
                    <Hammer className="h-5 w-5 text-muted-foreground" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="title-card truncate">{g.name}</div>
                    <div className="text-xs text-muted-foreground">{g.design.rows}×{g.design.cols}</div>
                  </div>
                  <ChevronRight className="h-4 w-4 text-muted-foreground" />
                </Link>
              ))}
            </Card>
          </section>
        )}
      </div>
    </AppShell>
  );
}

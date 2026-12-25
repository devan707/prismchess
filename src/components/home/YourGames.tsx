import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { GameCover } from "@/components/GameCover";
import { menuPicture, pictureOf } from "@/components/menuPicture";
import { Button } from "@/components/ui/button";
import { goingOn, nameOf, opponentOf, type Match } from "@/lib/home";
import { startOf } from "@/lib/playable";
import { coversOf } from "@/lib/post.functions";
import type { RecentGame } from "@/lib/recent-games";
import { Row, Section } from "./Section";

/** The covers of the shared games among these, by their id. */
function useCovers(games: RecentGame[]) {
  const [covers, setCovers] = useState<Record<string, string>>({});
  const ids = games.flatMap((g) => (g.id.startsWith("published:") ? [g.id.slice(10)] : [])).join();
  useEffect(() => {
    if (!ids) return;
    let alive = true;
    coversOf({ data: { ids: ids.split(",") } }).then((c) => { if (alive) setCovers(c); }).catch(() => { /* the plain board does */ });
    return () => { alive = false; };
  }, [ids]);
  return (id: string) => (id.startsWith("builtin:") ? menuPicture(id.slice(8)) : covers[id.slice(10)]);
}

/** Games in progress, your move first, then what you played on this device. */
export function YourGames({ matches, recent, signedIn }: { matches: Match[]; recent: RecentGame[]; signedIn: boolean }) {
  const going = goingOn(matches).slice(0, 8);
  const again = recent.slice(0, 3);
  const coverOf = useCovers(again);
  if (going.length + again.length === 0) return null;
  const alone = going.length + again.length === 1;
  return (
    <Section title="Your games" to={signedIn ? "/multiplayer" : undefined}>
      <Row>
        {going.map(({ m, line, mine }) => (
          <Link
            key={m.id}
            to="/multiplayer/$matchId"
            params={{ matchId: m.id }}
            className={`${TILE(alone)} ${mine ? "prism-edge" : ""} focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring`}
          >
            <Tile name={m.design_name} src={pictureOf(m.picture)} alone={alone} who={nameOf(opponentOf(m)) ? `vs ${nameOf(opponentOf(m))}` : m.status === "open" ? "Tap to send the link" : "vs a guest"}>
              <span className="text-sm font-semibold">{line}</span>
            </Tile>
          </Link>
        ))}
        {again.map((g) => <Again key={g.id} game={g} src={coverOf(g.id)} alone={alone} />)}
      </Row>
    </Section>
  );
}

const TILE = (alone: boolean) =>
  `prism-panel flex shrink-0 snap-start overflow-hidden rounded-xl border transition hover:border-foreground/40 ${alone ? "w-full" : "w-44 flex-col"}`;

function Tile({ name, src, who, alone, children }: { name: string; src?: string; who: string; alone: boolean; children: React.ReactNode }) {
  return (
    <>
      <GameCover name={name} id={name} src={src} className={alone ? "aspect-[3/2] w-2/5 max-w-56 shrink-0" : "aspect-[3/2] w-full"} />
      <span className={`flex min-w-0 flex-1 flex-col gap-1 p-3 ${alone ? "justify-center" : "justify-between"}`}>
        <span className="truncate text-xs text-muted-foreground">{who}</span>
        {children}
      </span>
    </>
  );
}

function Again({ game, src, alone }: { game: RecentGame; src?: string; alone: boolean }) {
  return (
    <div className={TILE(alone)}>
      <Tile name={game.name} src={src} who={game.both ? "Both sides here" : "vs the computer"} alone={alone}>
        <Button asChild size="sm" variant="secondary" className="min-h-11 w-full max-w-48">
          <Link {...startOf(game.id)} aria-label={`Play ${game.name} again`}>Play again</Link>
        </Button>
      </Tile>
    </div>
  );
}

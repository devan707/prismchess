import { Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { GameCover } from "@/components/GameCover";
import { menuPicture } from "@/components/menuPicture";
import { Button } from "@/components/ui/button";
import { BUILTIN_GAMES } from "@/game/library";
import { goingOn, nameOf, opponentOf, type Match } from "@/lib/home";
import { forgetGame, setUpAgain, type RecentGame } from "@/lib/recent-games";
import { Row, Section } from "./Section";

/** The menu's picture for a game we only know by name. */
const pictureFor = (name: string) => {
  const g = BUILTIN_GAMES.find((x) => x.name === name);
  return g && menuPicture(g.id);
};

/** Games in progress, your move first, then what you played against the computer. */
export function YourGames({ matches, recent, signedIn }: { matches: Match[]; recent: RecentGame[]; signedIn: boolean }) {
  const going = goingOn(matches).slice(0, 8);
  const again = recent.slice(0, 3);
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
            <Tile name={m.design_name} alone={alone} who={nameOf(opponentOf(m)) ? `vs ${nameOf(opponentOf(m))}` : m.status === "open" ? "Tap to send the link" : "vs a guest"}>
              <span className="text-sm font-semibold">{line}</span>
            </Tile>
          </Link>
        ))}
        {again.map((g) => <Again key={g.id} game={g} alone={alone} />)}
      </Row>
    </Section>
  );
}

const TILE = (alone: boolean) =>
  `prism-panel flex shrink-0 snap-start overflow-hidden rounded-xl border transition hover:border-foreground/40 ${alone ? "w-full" : "w-44 flex-col"}`;

function Tile({ name, who, alone, children }: { name: string; who: string; alone: boolean; children: React.ReactNode }) {
  return (
    <>
      <GameCover name={name} id={name} src={pictureFor(name)} className={alone ? "aspect-[3/2] w-2/5 max-w-56 shrink-0" : "aspect-[3/2] w-full"} />
      <span className={`flex min-w-0 flex-1 flex-col gap-1 p-3 ${alone ? "justify-center" : "justify-between"}`}>
        <span className="truncate text-xs text-muted-foreground">{who}</span>
        {children}
      </span>
    </>
  );
}

function Again({ game, alone }: { game: RecentGame; alone: boolean }) {
  const navigate = useNavigate();
  const [state, setState] = useState<"ready" | "busy" | "gone">("ready");
  const play = async () => {
    setState("busy");
    const page = await setUpAgain(game.id);
    if (page) return navigate({ to: page });
    forgetGame(game.id);
    setState("gone");
    toast.error("That game is gone.");
  };
  if (state === "gone") return null;
  return (
    <div className={TILE(alone)}>
      <Tile name={game.name} who="vs the computer" alone={alone}>
        <Button size="sm" variant="secondary" className="min-h-11 w-full max-w-48" disabled={state === "busy"} onClick={play} aria-label={`Play ${game.name} again`}>
          Play again
        </Button>
      </Tile>
    </div>
  );
}

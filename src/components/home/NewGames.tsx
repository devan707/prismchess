import { Link } from "@tanstack/react-router";
import { useState } from "react";
import { ChevronRight, Play } from "@/components/icons";
import { GameCover } from "@/components/GameCover";
import type { SharedGame } from "@/components/social/GameCard";
import { MakerLink } from "@/components/social/MakerLink";
import { countsOf, SocialRow } from "@/components/social/SocialRow";
import { Button } from "@/components/ui/button";
import { isFresh } from "@/lib/home";
import { startOf } from "@/lib/playable";
import { gamePost } from "@/lib/post";
import { Row } from "./Section";

const CARD = "prism-panel flex shrink-0 snap-start flex-col overflow-hidden rounded-xl border transition hover:border-foreground/40";
const FOCUS = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring";
// Holds the row's height, so nothing below jumps when the games arrive.
const TALL = "h-[15.25rem]";

/** Home's small row of games players shared, every card the same size and ready
 *  to play. Community and the Play page keep the full cards. */
export function NewGames({ newest, popular }: { newest: SharedGame[] | null; popular: SharedGame[] }) {
  const [showing, setShowing] = useState<"new" | "popular">("new");
  // Nine and "See all" make two full rows on a computer.
  const games = (showing === "new" ? newest ?? [] : popular).slice(0, 9);
  return (
    <section className="space-y-2" aria-labelledby="made-by-players">
      <div className="flex min-h-11 flex-wrap items-center justify-between gap-x-2">
        <h2 id="made-by-players" className="title-section">
          <Link to="/discover" search={{ show: "games" }} className="inline-flex min-h-11 items-center gap-0.5">
            Made by players <ChevronRight className="h-4 w-4 text-primary" aria-hidden />
          </Link>
        </h2>
        {popular.length > 0 && (
          <div role="group" aria-label="Which games to show" className="flex gap-1">
            <button type="button" className="pick px-2.5" aria-pressed={showing === "new"} onClick={() => setShowing("new")}>New</button>
            <button type="button" className="pick px-2.5" aria-pressed={showing === "popular"} onClick={() => setShowing("popular")}>Popular</button>
          </div>
        )}
      </div>
      {!newest ? (
        <div role="status" aria-label="Loading games" className={`prism-panel ${TALL} animate-pulse rounded-xl border motion-reduce:animate-none`} />
      ) : !games.length ? (
        <div className="prism-panel flex items-center gap-3 rounded-xl border p-4">
          <p className="min-w-0 flex-1 text-sm text-muted-foreground">No shared games yet. Make one, and players will find it here.</p>
          <Button asChild variant="outline"><Link to="/create">Make a game</Link></Button>
        </div>
      ) : (
        <Row key={showing} wide="lg:auto-rows-fr lg:grid-cols-5">
          {games.map((g, i) => <Tile key={g.id} game={g} fresh={i === 0 && showing === "new" && isFresh(g.created_at)} />)}
          <Link to="/discover" search={{ show: "games" }} className={`${CARD} ${FOCUS} w-24 items-center justify-center gap-1 text-sm font-medium text-primary`}>
            See all <ChevronRight className="h-4 w-4" aria-hidden />
          </Link>
        </Row>
      )}
    </section>
  );
}

const page = (g: SharedGame) => ({ to: "/g/$slug" as const, params: { slug: g.slug } });

function Tile({ game: g, fresh }: { game: SharedGame; fresh: boolean }) {
  return (
    <div className={`${CARD} w-56`}>
      {/* The shape every cover is saved in, with the name under it, so none of the maker's picture is cut off or covered. */}
      {g.cover_url ? (
        <>
          <Link {...page(g)} className="block" aria-hidden tabIndex={-1}>
            <GameCover name={g.name} id={`pub:${g.id}`} src={g.cover_url} bare className="aspect-[1200/630]" corner={fresh ? "New" : undefined} />
          </Link>
          <h3 className="mt-auto">
            <Link {...page(g)} className={`block truncate px-3 pt-2 font-display text-sm font-bold leading-5 ${FOCUS}`}>{g.name}</Link>
          </h3>
        </>
      ) : (
        <Link {...page(g)} className={`flex flex-1 flex-col ${FOCUS}`}>
          <GameCover name={g.name} id={`pub:${g.id}`} className="aspect-[1200/630] grow" corner={fresh ? "New" : undefined} />
        </Link>
      )}
      <div className="flex items-center gap-2 pl-3 pr-2 pt-2">
        <Under game={g} />
        <Button asChild variant="secondary" className="shrink-0"><Link {...startOf(`published:${g.slug}`)} aria-label={`Play ${g.name}`}><Play /> Play</Link></Button>
      </div>
      <SocialRow post={gamePost(g)} given={countsOf(g)} off={g.comments_off} image={g.cover_url ?? undefined} narrow />
    </div>
  );
}

/** Who made it, or the board's size when its maker has no name to show yet. */
function Under({ game: g }: { game: SharedGame }) {
  return g.author
    ? <MakerLink maker={g.author} className="flex-1" />
    : <span className="min-w-0 flex-1 truncate text-xs text-muted-foreground">{g.rows && g.cols ? `${g.rows}×${g.cols} board` : "Player's game"}</span>;
}

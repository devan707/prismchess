import { Link } from "@tanstack/react-router";
import { useState } from "react";
import { ChevronRight, Heart, Play } from "@/components/icons";
import { GameCover } from "@/components/GameCover";
import type { SharedGame } from "@/components/social/GameCard";
import { Button } from "@/components/ui/button";
import { isFresh, mostLiked } from "@/lib/home";
import { startOf } from "@/lib/playable";
import { Row } from "./Section";

const CARD = "prism-panel flex shrink-0 snap-start flex-col overflow-hidden rounded-xl border transition hover:border-foreground/40";
const FOCUS = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring";
// Holds the row's height, so nothing below jumps when the games arrive.
const TALL = "h-44";

/** Home's small row of games players shared. The first one leads, a little
 *  bigger and ready to play; the rest open their page. Community and the
 *  Play page keep the full cards. */
export function NewGames({ newest, popular }: { newest: SharedGame[] | null; popular: SharedGame[] }) {
  const [showing, setShowing] = useState<"new" | "popular">("new");
  const liked = mostLiked(newest ?? [], popular);
  const [lead, ...rest] = (showing === "new" ? newest ?? [] : liked).slice(0, 10);
  return (
    <section className="space-y-2" aria-labelledby="made-by-players">
      <div className="flex min-h-11 flex-wrap items-center justify-between gap-x-2">
        <h2 id="made-by-players" className="title-section">
          <Link to="/discover" className="inline-flex min-h-11 items-center gap-0.5">
            Made by players <ChevronRight className="h-4 w-4 text-primary" aria-hidden />
          </Link>
        </h2>
        {liked.length > 0 && (
          <div role="group" aria-label="Which games to show" className="flex gap-1">
            <button type="button" className="pick px-2.5" aria-pressed={showing === "new"} onClick={() => setShowing("new")}>New</button>
            <button type="button" className="pick px-2.5" aria-pressed={showing === "popular"} onClick={() => setShowing("popular")}>Popular</button>
          </div>
        )}
      </div>
      {!newest ? (
        <div role="status" aria-label="Loading games" className={`prism-panel ${TALL} animate-pulse rounded-xl border motion-reduce:animate-none`} />
      ) : !lead ? (
        <div className="prism-panel flex items-center gap-3 rounded-xl border p-4">
          <p className="min-w-0 flex-1 text-sm text-muted-foreground">No shared games yet. Make one, and players will find it here.</p>
          <Button asChild variant="outline"><Link to="/create">Make a game</Link></Button>
        </div>
      ) : (
        <Row key={showing}>
          <Lead game={lead} popular={showing === "popular"} />
          {rest.map((g) => <Small key={g.id} game={g} popular={showing === "popular"} />)}
          <Link to="/discover" className={`${CARD} ${TALL} ${FOCUS} w-24 items-center justify-center gap-1 text-sm font-medium text-primary`}>
            See all <ChevronRight className="h-4 w-4" aria-hidden />
          </Link>
        </Row>
      )}
    </section>
  );
}

const page = (g: SharedGame) => ({ to: "/g/$slug" as const, params: { slug: g.slug } });

function Lead({ game: g, popular }: { game: SharedGame; popular: boolean }) {
  return (
    <div className={`${CARD} ${TALL} prism-edge w-60`}>
      <Link {...page(g)} className={`flex min-h-0 flex-1 flex-col ${FOCUS}`}>
        <GameCover name={g.name} id={`pub:${g.id}`} src={g.cover_url} className="flex-1"
          corner={!popular && isFresh(g.created_at) ? "New" : undefined} />
      </Link>
      <div className="flex items-center gap-2 py-2 pl-3 pr-2">
        <Under game={g} popular={popular} />
        <Button asChild variant="secondary" className="shrink-0"><Link {...startOf(`published:${g.slug}`)} aria-label={`Play ${g.name}`}><Play /> Play</Link></Button>
      </div>
    </div>
  );
}

function Small({ game: g, popular }: { game: SharedGame; popular: boolean }) {
  return (
    <Link {...page(g)} className={`${CARD} ${TALL} ${FOCUS} w-36`}>
      <GameCover name={g.name} id={`pub:${g.id}`} src={g.cover_url} className="flex-1" />
      <span className="flex h-9 items-center px-3"><Under game={g} popular={popular} /></span>
    </Link>
  );
}

/** Who made it, or the board's size when its maker has no name to show yet. */
function Under({ game: g, popular }: { game: SharedGame; popular: boolean }) {
  const by = g.author ? (g.author.display_name ?? g.author.username) : null;
  return (
    <span className="flex min-w-0 flex-1 items-center gap-2 text-xs text-muted-foreground">
      <span className="min-w-0 truncate">{by ? `by ${by}` : g.rows && g.cols ? `${g.rows}×${g.cols} board` : "Player's game"}</span>
      {popular && <span className="inline-flex shrink-0 items-center gap-1"><Heart className="h-3 w-3" aria-hidden /> {g.like_count}<span className="sr-only"> likes</span></span>}
    </span>
  );
}

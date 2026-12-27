import { Link } from "@tanstack/react-router";
import { useState } from "react";
import { GameCard, type SharedGame } from "@/components/social/GameCard";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { mostLiked } from "@/lib/home";
import { Row, Section } from "./Section";

/** Games players shared: the newest, and the most liked. */
export function PlayerGames({ newest, popular, pick }: {
  newest: SharedGame[] | null;
  popular: SharedGame[];
  /** A tap on the picture starts the game, not its page. */
  pick?: boolean;
}) {
  const [showing, setShowing] = useState<"new" | "popular">("new");
  const liked = mostLiked(newest ?? [], popular);
  const games = (showing === "new" ? newest ?? [] : liked).slice(0, 10);
  return (
    <Section title="Made by players" to="/discover" search={{ show: "games" }} more="See all">
      {!newest ? (
        <div role="status" aria-label="Loading games" className="prism-panel h-80 animate-pulse rounded-xl border motion-reduce:animate-none" />
      ) : newest.length === 0 ? (
        <EmptyState art="games" title="No shared games yet" line="Make one, and players will find it here.">
          <Button asChild variant="outline"><Link to="/create">Make a game</Link></Button>
        </EmptyState>
      ) : (
        <>
          {liked.length > 0 && (
            <div role="group" aria-label="Which games to show" className="flex gap-2">
              <button type="button" className="pick" aria-pressed={showing === "new"} onClick={() => setShowing("new")}>New</button>
              <button type="button" className="pick" aria-pressed={showing === "popular"} onClick={() => setShowing("popular")}>Popular</button>
            </div>
          )}
          <Row key={showing} wide="lg:grid-cols-4 lg:[&>*:nth-child(n+9)]:hidden">
            {games.map((g) => <GameCard key={g.id} game={g} pick={pick} className="w-64 shrink-0 snap-start" />)}
          </Row>
        </>
      )}
    </Section>
  );
}

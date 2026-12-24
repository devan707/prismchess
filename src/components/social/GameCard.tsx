import type { ReactNode } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";
import { Heart, MessageSquare, Play } from "@/components/icons";
import { InviteButton } from "@/components/multiplayer/InviteButton";
import { ShareGameButton } from "@/components/social/ShareGameButton";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { loadPublished } from "@/lib/play-published";
import { publishedDesign } from "@/lib/published-design";
import type { listDiscoveryGames } from "@/lib/social.functions";

export type SharedGame = Awaited<ReturnType<typeof listDiscoveryGames>>["newest"][number];

/** A game someone shared. Its picture and name open its page. */
export function GameCard({ game: g, staff, className = "" }: { game: SharedGame; staff?: ReactNode; className?: string }) {
  const navigate = useNavigate();
  const play = async () => {
    if (await loadPublished(g.slug)) navigate({ to: "/play" });
    else toast.error("Couldn't open that game. Try again.");
  };
  const by = g.author ? (g.author.display_name ?? g.author.username) : null;
  return (
    <Card className={`flex flex-col overflow-hidden transition hover:border-foreground/40 ${className}`}>
      <Link to="/g/$slug" params={{ slug: g.slug }} className="block flex-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring">
        {g.cover_url && <img src={g.cover_url} alt="" loading="lazy" width={1200} height={630} className="h-auto w-full" />}
        <div className="px-3 pt-3">
          <div className="flex items-baseline justify-between gap-2">
            <h3 className="title-card truncate">{g.name}</h3>
            {g.rows && g.cols && <span className="shrink-0 text-xs text-muted-foreground">{g.rows}×{g.cols}</span>}
          </div>
          <p className="flex items-center gap-3 text-xs text-muted-foreground">
            {by && <span className="min-w-0 truncate">by {by}</span>}
            <span className="inline-flex items-center gap-1"><Heart className="h-3 w-3" aria-hidden /> {g.like_count}<span className="sr-only"> likes</span></span>
            <span className="inline-flex items-center gap-1"><MessageSquare className="h-3 w-3" aria-hidden /> {g.comment_count}<span className="sr-only"> comments</span></span>
          </p>
          {g.description && <p className="mt-1.5 line-clamp-2 text-sm text-muted-foreground">{g.description}</p>}
        </div>
      </Link>
      <div className="flex items-center gap-1 p-3">
        <Button variant="secondary" className="flex-1" onClick={play}><Play /> Play</Button>
        <InviteButton name={g.name} design={() => publishedDesign(g.slug)} size="default" variant="ghost" iconOnly className="w-11 px-0" />
        <ShareGameButton slug={g.slug} name={g.name} size="default" variant="ghost" iconOnly className="w-11 px-0" />
        {staff}
      </div>
    </Card>
  );
}

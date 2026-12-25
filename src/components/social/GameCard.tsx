import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { Heart, MessageSquare, Play } from "@/components/icons";
import { GameCover } from "@/components/GameCover";
import { InviteButton } from "@/components/multiplayer/InviteButton";
import { ShareGameButton } from "@/components/social/ShareGameButton";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { startOf } from "@/lib/playable";
import { publishedDesign } from "@/lib/published-design";
import type { listDiscoveryGames } from "@/lib/social.functions";

export type SharedGame = Awaited<ReturnType<typeof listDiscoveryGames>>["newest"][number];

/** A game someone shared. Its picture and name open its page, or with `pick` the
 *  choices for playing it, which link to the page. */
export function GameCard({ game: g, staff, pick, className = "" }: { game: SharedGame; staff?: ReactNode; pick?: boolean; className?: string }) {
  const start = startOf(`published:${g.slug}`);
  const picture = pick ? start : { to: "/g/$slug" as const, params: { slug: g.slug } };
  const by = g.author ? (g.author.display_name ?? g.author.username) : null;
  return (
    <Card className={`flex flex-col overflow-hidden transition hover:border-foreground/40 ${className}`}>
      <Link {...(picture as typeof start)} className="block flex-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring">
        <GameCover name={g.name} id={`pub:${g.id}`} src={g.cover_url} className="aspect-[2/1]"
          corner={g.rows && g.cols ? `${g.rows}×${g.cols}` : undefined} />
        <div className="px-3 pt-3">
          <p className="flex items-center gap-3 text-xs text-muted-foreground">
            {by && <span className="min-w-0 truncate">by {by}</span>}
            <span className="inline-flex items-center gap-1"><Heart className="h-3 w-3" aria-hidden /> {g.like_count}<span className="sr-only"> likes</span></span>
            <span className="inline-flex items-center gap-1"><MessageSquare className="h-3 w-3" aria-hidden /> {g.comment_count}<span className="sr-only"> comments</span></span>
          </p>
          {g.description && <p className="mt-1.5 line-clamp-2 text-sm text-muted-foreground">{g.description}</p>}
        </div>
      </Link>
      <div className="flex items-center gap-1 p-3">
        <Button asChild variant="secondary" className="flex-1"><Link {...start}><Play /> Play</Link></Button>
        <InviteButton name={g.name} design={() => publishedDesign(g.slug)} size="default" variant="ghost" iconOnly className="w-11 px-0" />
        <ShareGameButton slug={g.slug} name={g.name} size="default" variant="ghost" iconOnly className="w-11 px-0" />
        {staff}
      </div>
    </Card>
  );
}

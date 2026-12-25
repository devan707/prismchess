import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { Play } from "@/components/icons";
import { GameCover } from "@/components/GameCover";
import { InviteButton } from "@/components/multiplayer/InviteButton";
import { MakerLink } from "@/components/social/MakerLink";
import { countsOf, SocialRow } from "@/components/social/SocialRow";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { startOf } from "@/lib/playable";
import { gamePost } from "@/lib/post";
import { publishedDesign } from "@/lib/published-design";
import type { listDiscoveryGames } from "@/lib/social.functions";

export type SharedGame = Awaited<ReturnType<typeof listDiscoveryGames>>["newest"][number];

/** A game someone shared, as a post: its picture, who made it, Play, and what players did with
 *  it. The picture opens its page, or with `pick` the choices for playing it, which link to the page. */
export function GameCard({ game: g, staff, pick, className = "" }: { game: SharedGame; staff?: ReactNode; pick?: boolean; className?: string }) {
  const start = startOf(`published:${g.slug}`);
  const picture = pick ? start : { to: "/g/$slug" as const, params: { slug: g.slug } };
  const open = "block focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring";
  return (
    <Card className={`flex flex-col overflow-hidden transition hover:border-foreground/40 ${className}`}>
      <Link {...(picture as typeof start)} className={open}>
        <GameCover name={g.name} id={`pub:${g.id}`} src={g.cover_url} className="aspect-[2/1]"
          corner={g.rows && g.cols ? `${g.rows}×${g.cols}` : undefined} />
      </Link>
      <div className="flex min-h-11 flex-1 flex-col px-3">
        {g.author && <MakerLink maker={g.author} className="self-start" />}
        {g.description && (
          // The picture above is the same link, so the keyboard and screen readers stop here once.
          <Link {...(picture as typeof start)} tabIndex={-1} className={`line-clamp-2 text-sm text-muted-foreground ${g.author ? "" : "mt-3"}`}>{g.description}</Link>
        )}
      </div>
      <div className="flex items-center gap-1 px-3 pt-3">
        <Button asChild variant="secondary" className="flex-1"><Link {...start}><Play /> Play</Link></Button>
        <InviteButton name={g.name} design={() => publishedDesign(g.slug)} size="default" variant="ghost" iconOnly className="w-11 px-0" />
        {staff}
      </div>
      <SocialRow post={gamePost(g)} given={countsOf(g)} off={g.comments_off} image={g.cover_url ?? undefined} />
    </Card>
  );
}

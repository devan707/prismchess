import { Link } from "@tanstack/react-router";
import { useEffect, useState, type ReactNode } from "react";
import { useServerFn } from "@tanstack/react-start";
import { PieceById } from "@/components/chess/PieceGlyph";
import { Avatar } from "@/components/forum/parts";
import { GameCover } from "@/components/GameCover";
import { ChevronRight, MessageSquare, Sparkles, Users } from "@/components/icons";
import { menuPicture } from "@/components/menuPicture";
import { Card } from "@/components/ui/card";
import type { PieceDef } from "@/game/types";
import type { LatestThing } from "@/lib/latest";
import { readLatest } from "@/lib/latest.functions";
import { pageOf } from "@/lib/post";
import { openComments } from "@/lib/social-store";
import { when } from "@/lib/when";
import { Section } from "./Section";

const ROW = "flex w-full cursor-pointer items-start gap-3 px-4 py-3 text-left transition hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring";
const PICTURE = "mt-0.5 h-11 w-11 shrink-0 overflow-hidden rounded-sm";

/** The three newest things from the feed: what someone said, asked or made. New games are left
 *  to the row above. With nothing to show, the way to post still stands. */
export function Latest() {
  const read = useServerFn(readLatest);
  const [things, setThings] = useState<LatestThing[] | null>(null);
  useEffect(() => {
    let alive = true;
    read().then((r) => { if (alive) setThings(r); }).catch(() => { if (alive) setThings([]); });
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <Section title="Latest" to="/discover" more="See the feed">
      <Card className="overflow-hidden">
        {things === null ? (
          // As tall as three lines, so nothing below jumps when they arrive.
          <div role="status" aria-label="Loading" className="h-[16.5rem] border-b p-4">
            <div className="h-full animate-pulse rounded-lg bg-muted/40 motion-reduce:animate-none" />
          </div>
        ) : things.length > 0 && (
          <ul className="divide-y border-b">
            {things.map((x) => <li key={x.id}><Thing thing={x} /></li>)}
          </ul>
        )}
        {/* The feed's own line. Without an account the page behind it asks to sign in first. */}
        <div className="p-3">
          <Link to="/forum/new" className="flex min-h-11 items-center rounded-md border border-input bg-background/50 px-3 text-sm text-muted-foreground transition hover:border-foreground/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
            Ask, or show something you made
          </Link>
        </div>
      </Card>
    </Section>
  );
}

function Thing({ thing: x }: { thing: LatestThing }) {
  const several = x.count > 1;
  const [Icon, kind] = x.kind === "comment" ? [MessageSquare, several ? `${x.count} new comments` : "New comment"]
    : x.kind === "piece" ? [Sparkles, several ? `${x.count} new pieces` : "New piece"]
    : [Users, x.count ? "New reply" : "New topic"];
  const inside = (
    <>
      <Picture thing={x} />
      <span className="min-w-0 flex-1">
        <span className="title-card block truncate">{x.title}</span>
        {x.line && <span className="mt-0.5 block truncate text-sm text-muted-foreground">{x.line}</span>}
        <span className="mt-1 flex items-center gap-1.5 whitespace-nowrap text-xs text-muted-foreground">
          <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden />
          <span className="font-medium text-foreground">{kind}</span>
          {x.by && <Bit className="min-w-0 truncate">{x.by}</Bit>}
          <Bit>{when(x.at)}</Bit>
          {x.kind === "topic" && !x.count && <Bit className="font-medium text-foreground">Be the first to reply</Bit>}
        </span>
      </span>
      <ChevronRight className="mt-1.5 h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
    </>
  );
  // A comment opens the whole talk right here, as in the feed.
  if (x.kind === "comment" && x.post) return <button type="button" onClick={() => openComments(x.post!)} className={ROW}>{inside}</button>;
  const to = x.kind === "topic" ? { to: "/forum/$topicId", params: { topicId: x.id } } : { to: pageOf(x.post!) };
  return <Link {...(to as { to: "/" })} className={ROW}>{inside}</Link>;
}

const Bit = ({ className = "shrink-0", children }: { className?: string; children: ReactNode }) => (
  <><span aria-hidden>·</span><span className={className}>{children}</span></>
);

/** Small, so a game without a cover shows its board and leaves its name to the title beside it. */
function Picture({ thing: { kind, face, post, cover, piece } }: { thing: LatestThing }) {
  if (kind === "topic") return <Avatar author={face} className="mt-0.5 h-11 w-11 text-base" />;
  if (piece) {
    const own = piece.def as unknown as PieceDef;
    return (
      <span aria-hidden className={`${PICTURE} flex items-center justify-center bg-piece-tile`}>
        <PieceById id={own.id} color="w" def={{ ...own, imageUrl: piece.image_url ?? own.imageUrl }} className="text-4xl" />
      </span>
    );
  }
  const src = cover ?? (post!.kind === "builtin" ? menuPicture(post!.id) : undefined);
  return <span aria-hidden className={PICTURE}><GameCover as="span" id={`pub:${post!.id}`} name={post!.name} src={src} className="h-full *:last:hidden" /></span>;
}

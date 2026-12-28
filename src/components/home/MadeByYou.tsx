import { Link } from "@tanstack/react-router";
import octopus from "@/assets/looks/animals/octopus_white.webp";
import { PieceById } from "@/components/chess/PieceGlyph";
import { GameCover } from "@/components/GameCover";
import { Hammer, Heart, Plus } from "@/components/icons";
import { Button } from "@/components/ui/button";
import type { SavedGame } from "@/game/library";
import type { PieceDef } from "@/game/types";
import type { listMyPieces } from "@/lib/piece-builder.functions";
import type { listMyPublishedGames } from "@/lib/social.functions";
import { Row, Section } from "./Section";

export type MyPiece = Awaited<ReturnType<typeof listMyPieces>>[number];
export type MyGame = Awaited<ReturnType<typeof listMyPublishedGames>>[number];

const CARD = "prism-panel flex w-32 shrink-0 snap-start flex-col overflow-hidden rounded-xl border transition hover:border-foreground/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";
const PICTURE = "flex aspect-square items-center justify-center bg-piece-tile";

/** Pieces, shared games and drafts, newest first. Someone who hasn't made
 *  anything is shown how to start. */
export function MadeByYou({ pieces, games, drafts }: { pieces: MyPiece[]; games: MyGame[]; drafts: SavedGame[] }) {
  if (!pieces.length && !games.length && !drafts.length) {
    return (
      <Section title="Make your first piece">
        <div className="prism-panel flex items-center gap-4 rounded-xl border p-4">
          <img src={octopus} alt="" className="h-24 w-24 shrink-0 object-contain" />
          <div className="space-y-3">
            <p className="text-sm text-muted-foreground">Choose how it moves and how it looks, then play with it.</p>
            <Button asChild variant="secondary"><Link to="/create"><Hammer /> Start</Link></Button>
          </div>
        </div>
      </Section>
    );
  }
  const made = [
    ...pieces.map((p) => ({
      key: p.id, at: Date.parse(p.created_at),
      card: (
        // A piece only they can see has no page of its own: it opens where they can change it.
        <Link key={p.id} to={p.visibility === "private" ? "/pieces/$slug/edit" : "/pieces/$slug"} params={{ slug: p.slug }} className={CARD}>
          <span className={PICTURE}>
            <PieceById id={(p.def as unknown as PieceDef).id} color="w" def={{ ...(p.def as unknown as PieceDef), ...(p.image_url ? { imageUrl: p.image_url } : {}) }} className="h-20 w-20" />
          </span>
          {p.visibility === "private" ? <Words name={p.name} note="Just for you" /> : <Words name={p.name} likes={p.like_count} />}
        </Link>
      ),
    })),
    ...games.map((g) => ({
      key: g.id, at: Date.parse(g.created_at),
      card: (
        <Link key={g.id} to="/g/$slug" params={{ slug: g.slug }} className={CARD}>
          <GameCover as="span" name={g.name} id={`pub:${g.id}`} src={g.cover_url} lines={3} className="aspect-square" />
          <Words likes={g.like_count} />
        </Link>
      ),
    })),
    ...drafts.map((g) => ({
      key: g.id, at: g.createdAt,
      card: (
        <Link key={g.id} to="/create" className={CARD}>
          <GameCover as="span" name={g.name} id={`saved:${g.id}`} lines={3} corner={`${g.design.rows}×${g.design.cols}`} className="aspect-square" />
          <Words note="Draft" />
        </Link>
      ),
    })),
  ].sort((a, b) => b.at - a.at);
  return (
    <Section title="Made by you" to="/create" more="Manage">
      <Row wide="lg:grid-cols-7">
        {made.slice(0, 12).map((m) => m.card)}
        <Link to="/create" className={CARD}>
          <span className="flex aspect-square items-center justify-center bg-muted/40"><Plus className="h-10 w-10 text-muted-foreground" aria-hidden /></span>
          <Words name="Make one" note="Piece or game" />
        </Link>
      </Row>
    </Section>
  );
}

function Words({ name, likes, note }: { name?: string; likes?: number; note?: string }) {
  return (
    <span className="block p-2.5">
      {name && <span className="title-card block truncate">{name}</span>}
      <span className="flex items-center gap-1 text-xs text-muted-foreground">
        {note ?? <><Heart className="h-3 w-3" aria-hidden /> {likes}<span className="sr-only"> likes</span></>}
      </span>
    </span>
  );
}

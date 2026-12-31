import { Link } from "@tanstack/react-router";
import { ChevronRight, Heart } from "@/components/icons";
import type { ReactNode } from "react";
import { BadgeShelf } from "@/components/badges/BadgeShelf";
import { PieceById } from "@/components/chess/PieceGlyph";
import { countsOf, SocialRow } from "@/components/social/SocialRow";
import { Button } from "@/components/ui/button";
import type { BoardPicture, PlayerPage } from "@/lib/player-page.functions";
import type { PieceDef } from "@/game/types";
import { gamePost, piecePost } from "@/lib/post";
import { BoardThumb } from "./BoardThumb";

/** What a player's page shows about their play and what they made. */
export function PlayerShowcase({ page, isSelf, onPickFavorites }: {
  page: PlayerPage;
  isSelf: boolean;
  onPickFavorites: () => void;
}) {
  const { stats, pieces, games, favorites } = page;
  return (
    <div className="space-y-8">
      <BadgeShelf ids={page.badges} featured={page.featured} isSelf={isSelf} />
      <section aria-label="Stats">
        <dl className="grid grid-cols-3 gap-2 sm:grid-cols-5">
          {stats ? (
            <>
              <Stat label="Games played" value={stats.played} />
              <Stat label="Won" value={stats.won} />
              <Stat label="Drawn" value={stats.drawn} />
            </>
          ) : null}
          <Stat label="Pieces shared" value={page.piece_count} />
          <Stat label="Games shared" value={page.game_count} />
        </dl>
        {isSelf ? (
          <p className="mt-2 text-xs text-muted-foreground">
            {page.stats_hidden ? "Only you can see your games played, won and drawn." : "Other players can see these."}{" "}
            <Link to="/profile" className="underline">Change</Link>
          </p>
        ) : null}
      </section>

      {isSelf && (
        <Link to="/liked" className="prism-panel flex min-h-14 items-center gap-3 rounded-xl border px-4 transition hover:border-foreground/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
          <Heart className="h-5 w-5 shrink-0 text-heart" aria-hidden />
          <span className="min-w-0 flex-1 text-sm font-medium">Your liked games and pieces<span className="block text-xs font-normal text-muted-foreground">Only you can see this list</span></span>
          <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
        </Link>
      )}

      {favorites.length > 0 || isSelf ? (
        <Section
          title="Favorites"
          action={isSelf ? <Button variant="outline" onClick={onPickFavorites}>{favorites.length ? "Change" : "Pick favorites"}</Button> : null}
          empty="Pin up to three pieces or games here."
        >
          {favorites.map((f) => (
            <Card key={`${f.kind}:${f.id}`} kind={f.kind} slug={f.slug} name={f.name} note={f.kind === "piece" ? "Piece" : "Game"}>
              {f.def ? <PiecePicture id={f.def.id} def={f.def} imageUrl={f.image_url} /> : f.design ? <GamePicture design={f.design} cover={f.cover_url} /> : null}
            </Card>
          ))}
        </Section>
      ) : null}

      <Section title="Pieces" empty={isSelf ? "Pieces you share with everyone show up here." : "No pieces shared yet."}>
        {pieces.map((p) => (
          <Card key={p.id} kind="piece" slug={p.slug} name={p.name} row={<SocialRow post={piecePost(p)} given={countsOf(p)} off={p.comments_off} tight />}>
            <PiecePicture id={p.def.id} def={p.def} imageUrl={p.image_url} />
          </Card>
        ))}
      </Section>

      <Section title="Games" empty={isSelf ? "Games you publish show up here." : "No games published yet."}>
        {games.map((g) => (
          <Card
            key={g.id}
            kind="game"
            slug={g.slug}
            name={g.name}
            row={<SocialRow post={gamePost(g)} given={countsOf(g)} off={g.comments_off} tight />}
          >
            <GamePicture design={g.design} cover={g.cover_url} />
          </Card>
        ))}
      </Section>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="flex flex-col-reverse prism-panel rounded-xl border p-3 text-center">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="text-xl font-semibold tabular-nums">{value}</dd>
    </div>
  );
}

function Section({ title, action, empty, children }: { title: string; action?: ReactNode; empty: string; children: ReactNode[] }) {
  return (
    <section>
      <div className="mb-2 flex items-center justify-between gap-2">
        <h2 className="title-section">{title}</h2>
        {action}
      </div>
      {children.length === 0 ? (
        <p className="text-sm text-muted-foreground">{empty}</p>
      ) : (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">{children}</ul>
      )}
    </section>
  );
}

function Card({ kind, slug, name, note, row, children }: { kind: "piece" | "game"; slug: string; name: string; note?: string; row?: ReactNode; children: ReactNode }) {
  const className = "block flex-1 rounded-xl p-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring";
  const inside = (
    <>
      <div className="flex aspect-square items-center justify-center">{children}</div>
      <div className="mt-2 truncate text-sm font-medium">{name}</div>
      {note && <div className="mt-0.5 text-xs text-muted-foreground">{note}</div>}
    </>
  );
  return (
    <li className="prism-panel flex h-full flex-col rounded-xl border transition hover:border-foreground/40">
      {kind === "piece" ? (
        <Link to="/pieces/$slug" params={{ slug }} className={`${className} ${row ? "pb-0" : ""}`}>{inside}</Link>
      ) : (
        <Link to="/g/$slug" params={{ slug }} className={`${className} ${row ? "pb-0" : ""}`}>{inside}</Link>
      )}
      {row}
    </li>
  );
}

/** Its own cover, or its board. */
function GamePicture({ design, cover }: { design: BoardPicture; cover?: string | null }) {
  return cover ? <img src={cover} alt="" loading="lazy" className="w-full rounded-md" /> : <BoardThumb design={design} />;
}

function PiecePicture({ id, def, imageUrl }: { id: string; def: PieceDef; imageUrl: string | null }) {
  return (
    <span aria-hidden="true" className="flex h-3/4 w-3/4 items-center justify-center rounded-md bg-piece-tile">
      <PieceById id={id} color="w" def={{ ...def, imageUrl: imageUrl ?? def.imageUrl }} className="h-full w-full text-5xl leading-none" />
    </span>
  );
}

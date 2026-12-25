import { Link } from "@tanstack/react-router";
import { Heart, MessageSquare } from "@/components/icons";
import type { ReactNode } from "react";
import { BadgeShelf } from "@/components/badges/BadgePicture";
import { PieceById } from "@/components/chess/PieceGlyph";
import { Button } from "@/components/ui/button";
import type { PlayerPage } from "@/lib/player-page.functions";
import type { PieceDef } from "@/game/types";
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
      <BadgeShelf ids={page.badges} />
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

      {favorites.length > 0 || isSelf ? (
        <Section
          title="Favorites"
          action={isSelf ? <Button variant="outline" onClick={onPickFavorites}>{favorites.length ? "Change" : "Pick favorites"}</Button> : null}
          empty="Pin up to three pieces or games here."
        >
          {favorites.map((f) => (
            <Card key={`${f.kind}:${f.id}`} kind={f.kind} slug={f.slug} name={f.name} note={f.kind === "piece" ? "Piece" : "Game"}>
              {f.def ? <PiecePicture id={f.def.id} def={f.def} imageUrl={f.image_url} /> : f.design ? <BoardThumb design={f.design} /> : null}
            </Card>
          ))}
        </Section>
      ) : null}

      <Section title="Pieces" empty={isSelf ? "Pieces you share with everyone show up here." : "No pieces shared yet."}>
        {pieces.map((p) => (
          <Card key={p.id} kind="piece" slug={p.slug} name={p.name} note={<Count icon="like" n={p.like_count} />}>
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
            note={<><Count icon="like" n={g.like_count} /> <Count icon="comment" n={g.comment_count} /></>}
          >
            <BoardThumb design={g.design} />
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

function Card({ kind, slug, name, note, children }: { kind: "piece" | "game"; slug: string; name: string; note: ReactNode; children: ReactNode }) {
  const className = "block h-full prism-panel rounded-xl border p-3 transition hover:border-primary";
  const inside = (
    <>
      <div className="flex aspect-square items-center justify-center">{children}</div>
      <div className="mt-2 truncate text-sm font-medium">{name}</div>
      <div className="mt-0.5 flex items-center gap-3 text-xs text-muted-foreground">{note}</div>
    </>
  );
  return (
    <li>
      {kind === "piece" ? (
        <Link to="/pieces/$slug" params={{ slug }} className={className}>{inside}</Link>
      ) : (
        <Link to="/g/$slug" params={{ slug }} className={className}>{inside}</Link>
      )}
    </li>
  );
}

function PiecePicture({ id, def, imageUrl }: { id: string; def: PieceDef; imageUrl: string | null }) {
  return (
    <span aria-hidden="true" className="flex h-3/4 w-3/4 items-center justify-center rounded-md bg-piece-tile">
      <PieceById id={id} color="w" def={{ ...def, imageUrl: imageUrl ?? def.imageUrl }} className="h-full w-full text-5xl leading-none" />
    </span>
  );
}

function Count({ icon, n }: { icon: "like" | "comment"; n: number }) {
  const Icon = icon === "like" ? Heart : MessageSquare;
  return (
    <span className="inline-flex items-center gap-1">
      <Icon className="h-3 w-3" aria-hidden="true" />
      {n}
      <span className="sr-only">{icon === "like" ? (n === 1 ? "like" : "likes") : (n === 1 ? "comment" : "comments")}</span>
    </span>
  );
}

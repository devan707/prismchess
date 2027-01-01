import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { NameBadges } from "@/components/badges/BadgePicture";
import { Avatar } from "@/components/forum/parts";
import { LevelTag } from "@/components/levels/LevelTag";
import type { Leader } from "@/lib/leaders";
import { cn } from "@/lib/utils";

/** Players in order. `score` is the big number with its word, `more` the small line under the name. */
export function LeaderList({ rows, score, more }: { rows: Leader[]; score: (l: Leader) => ReactNode; more?: (l: Leader) => string | null }) {
  return (
    <ol className="prism-panel divide-y overflow-hidden rounded-xl border">
      {rows.map((l, i) => {
        const { player } = l, under = more?.(l), gap = i > 0 && l.place > rows[i - 1].place + 1 && l.me;
        return (
          <li key={player.id ?? i} aria-current={l.me || undefined}
            className={cn("flex min-h-14 items-center gap-3 px-3 py-2", l.me && "bg-primary/10", gap && "border-t-4! border-double")}>
            <span className={cn("w-7 shrink-0 text-center font-display tabular-nums", l.place <= 3 ? "text-xl font-bold" : "text-base text-muted-foreground")}>
              <span className="sr-only">Place </span>{l.place}
            </span>
            {player.username && <Avatar author={player} className="h-9 w-9 text-sm" />}
            <div className="min-w-0 flex-1">
              <div className="flex min-w-0 items-center gap-1.5 text-sm font-medium">
                {player.username
                  ? <Link to="/u/$username" params={{ username: player.username }} className="truncate hover:underline">{player.name}</Link>
                  : <span className="truncate">{player.name}</span>}
                {l.me && <span className="shrink-0 font-normal text-muted-foreground">(you)</span>}
                <NameBadges ids={player.badges} featured={player.featured} />
              </div>
              {(player.level || under) && (
                <div className="mt-0.5 flex items-center gap-1.5 text-xs text-muted-foreground"><LevelTag level={player.level} />{under}</div>
              )}
            </div>
            <span className="shrink-0 text-right text-sm tabular-nums">{score(l)}</span>
          </li>
        );
      })}
    </ol>
  );
}

/** A number and what it counts. */
export const Count = ({ n, one, many }: { n: number; one: string; many: string }) => (
  <><b className="text-base font-semibold">{n.toLocaleString("en-US")}</b> <span className="text-muted-foreground">{n === 1 ? one : many}</span></>
);
export const counted = (n: number, one: string, many = `${one}s`) => `${n.toLocaleString("en-US")} ${n === 1 ? one : many}`;

export const Plays = ({ rows }: { rows: Leader[] }) => (
  <LeaderList rows={rows} score={(l) => <Count n={l.score} one="play" many="plays" />} more={(l) => (l.more ? counted(l.more, "like") : null)} />
);

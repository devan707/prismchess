import { Link } from "@tanstack/react-router";
import { lazy, Suspense, useState } from "react";
import { Play, Trophy } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { bestLine, clockOf, RANKED_REALM, toBeat, type Holder, type StageTop } from "@/lib/leaders";
import { useQuestProgress } from "@/quests/progress";
import { LEVEL_NAMES, questOf, type Level } from "@/quests/quests";
import { realmOf, waitsFor } from "@/quests/realms";

const StageLeadersSheet = lazy(() => import("@/components/leaders/StageLeadersSheet"));

export interface OwnBest { quest: string; level: Level; turns: number | null; ms: number | null }

/** A Dark Prism record to beat: the best of everyone once that shows, and until then somebody's own. */
export function RecordCard({ tops, mine }: { tops: StageTop[] | null; mine: OwnBest[] }) {
  const progress = useQuestProgress(), realm = realmOf(RANKED_REALM)!;
  const [day] = useState(() => Math.floor(Date.now() / 86_400_000)), [board, setBoard] = useState(false);
  if (!progress) return <div aria-hidden className="prism-panel h-64 rounded-xl border" />;
  const won = Object.keys(progress.won).filter((q) => progress.won[q].length);
  const open = (quest: string) => !waitsFor(realm, quest, won, progress.begun);
  const top = toBeat(tops ?? [], open, day), at = top ?? toBeat(mine, open, day), quest = at && questOf(at.quest);
  if (!at || !quest) return null;
  const own = mine.find((m) => m.quest === at.quest && m.level === at.level);
  const title = top ? "Can you beat this?" : "Beat your own record";
  return (
    <article aria-label={title} className="prism-panel prism-edge space-y-3 rounded-xl border p-4">
      <div className="flex items-center gap-3">
        <img src={quest.cover} alt="" loading="lazy" width={64} height={64} className="h-16 w-16 shrink-0 rounded-lg object-cover" />
        <div className="min-w-0">
          <h3 className="title-card text-base">{title}</h3>
          <p className="mt-0.5 text-sm text-muted-foreground">{quest.name} in Dark Prism, on {LEVEL_NAMES[at.level]}</p>
        </div>
      </div>
      <dl className="grid grid-cols-2 gap-2">
        <Mark name="Fewest turns" by={top ? top.turns : mineAs(own?.turns)} say={String} whose={!!top} />
        <Mark name="Best time" by={top ? top.time : mineAs(own?.ms)} say={clockOf} whose={!!top} />
      </dl>
      {top && own && <p className="text-sm text-muted-foreground">Your best: <span className="tabular-nums text-foreground">{bestLine(own)}</span></p>}
      <div className="flex flex-wrap gap-2">
        {open(quest.id)
          ? <Button asChild className="min-h-11 flex-1"><Link to="/quests/$id" params={{ id: quest.id }}><Play /> Play {quest.name}</Link></Button>
          : <Button asChild className="min-h-11 flex-1"><Link to="/realms/$id" params={{ id: realm.id }}><Play /> {won.length ? "Continue the story" : "Begin the story"}</Link></Button>}
        {top && <Button variant="outline" className="min-h-11 flex-1" aria-haspopup="dialog" onClick={() => setBoard(true)}><Trophy /> Leaderboard</Button>}
      </div>
      {board && <Suspense><StageLeadersSheet quest={at.quest} level={at.level} onClose={() => setBoard(false)} /></Suspense>}
    </article>
  );
}

const mineAs = (score?: number | null): Holder | undefined => (score ? { score, name: null, me: true } : undefined);

function Mark({ name, by, say, whose }: { name: string; by?: Holder; say: (n: number) => string; whose: boolean }) {
  const who = by?.me ? "You" : by?.name;
  return (
    <div className="min-w-0 rounded-lg border px-3 py-2">
      <dt className="text-xs text-muted-foreground">{name}</dt>
      <dd className="font-display text-2xl font-bold tabular-nums">{by ? say(by.score) : <span className="text-base font-normal text-muted-foreground">None yet</span>}</dd>
      {whose && who && <dd className="truncate text-sm">{who}</dd>}
    </div>
  );
}

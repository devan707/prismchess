import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { NativeSelect } from "@/components/ui/input";
import { clockOf, RANKED_REALM, type Fastest, type Leader } from "@/lib/leaders";
import { getFastest } from "@/lib/leaders.functions";
import { LEVEL_NAMES, levelsOf, type Level } from "@/quests/quests";
import { questsIn, realmOf } from "@/quests/realms";
import { Count, counted, LeaderList } from "./LeaderList";

const WAYS: [Fastest | "levels", string][] = [["levels", "Levels won"], ["turns", "Fewest turns"], ["time", "Best time"]];

/** Dark Prism's own board: levels won, or the best on one level. */
export function QuestLeaders({ rows }: { rows: Leader[] }) {
  const [by, setBy] = useState<Fastest | "levels">("levels"), all = questsIn(realmOf(RANKED_REALM)!);
  return (
    <div className="space-y-3">
      <div role="group" aria-label="What to compare" className="flex gap-1.5">
        {WAYS.map(([id, label]) => <button key={id} type="button" className="pick min-w-0 flex-1 px-1.5" aria-pressed={by === id} onClick={() => setBy(id)}>{label}</button>)}
      </div>
      {by === "levels" ? (
        <>
          <LeaderList rows={rows} score={(l) => <><b className="text-base font-semibold">{l.score}</b> <span className="text-muted-foreground">of {all.length}</span></>} more={(l) => counted(l.more ?? 0, "prize")} />
          <p className="px-1 text-sm text-muted-foreground">Winning a level on any difficulty counts. Each difficulty has its own prize, and more prizes decide a tie.</p>
        </>
      ) : <OneLevel by={by} />}
    </div>
  );
}

/** One stage's own board. It opens on the difficulty somebody is playing. */
export function StageLeaders({ quest, level }: { quest: string; level: Level }) {
  const [by, setBy] = useState<Fastest>("turns");
  return (
    <div className="space-y-3">
      <div role="group" aria-label="What to compare" className="flex gap-1.5">
        {(["turns", "time"] as const).map((id) => <button key={id} type="button" className="pick min-w-0 flex-1 px-1.5" aria-pressed={by === id} onClick={() => setBy(id)}>{id === "turns" ? "Fewest turns" : "Best time"}</button>)}
      </div>
      <OneLevel by={by} at={{ quest, level }} />
    </div>
  );
}

/** `at`: this stage and no other, beginning with that difficulty. */
function OneLevel({ by, at }: { by: Fastest; at?: { quest: string; level: Level } }) {
  const quests = questsIn(realmOf(RANKED_REALM)!);
  const [quest, setQuest] = useState(at?.quest ?? quests[0].id), [picked, setLevel] = useState<Level>(at?.level ?? "easy");
  const level = levelsOf(quest).includes(picked) ? picked : "hard";
  const read = useServerFn(getFastest);
  const { data: rows, isError } = useQuery({ queryKey: ["leaders", "best", quest, level, by], queryFn: () => read({ data: { quest, level, by } }), staleTime: 60_000 });
  return (
    <>
      <div className="flex gap-2">
        {!at && (
          <NativeSelect aria-label="Level" value={quest} onChange={(e) => setQuest(e.target.value)} className="min-w-0 flex-1">
            {quests.map((q) => <option key={q.id} value={q.id}>{q.name}</option>)}
          </NativeSelect>
        )}
        <NativeSelect aria-label="Difficulty" value={level} onChange={(e) => setLevel(e.target.value as Level)} className={at ? "w-full" : "w-32 shrink-0"}>
          {levelsOf(quest).map((l) => <option key={l} value={l}>{LEVEL_NAMES[l]}</option>)}
        </NativeSelect>
      </div>
      {isError ? <p role="alert" className="py-6 text-center text-sm">That didn&rsquo;t load. Try again in a moment.</p>
        : !rows ? <p role="status" className="py-6 text-center text-sm text-muted-foreground">Loading…</p>
        : rows.length ? (
          <LeaderList rows={rows}
            score={(l) => (by === "time" ? <b className="text-base font-semibold">{clockOf(l.score)}</b> : <Count n={l.score} one="turn" many="turns" />)}
            more={(l) => (l.more ? (by === "time" ? counted(l.more, "turn") : clockOf(l.more)) : null)} />
        ) : <p className="prism-panel rounded-xl border p-4 text-center text-sm">Nobody is here yet. Win this level, and you&rsquo;re first.</p>}
      <p className="px-1 text-sm text-muted-foreground">Only wins since this leaderboard opened count, with an account.</p>
    </>
  );
}

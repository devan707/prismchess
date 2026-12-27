import { Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { BadgePicture } from "@/components/badges/BadgePicture";
import { Section } from "@/components/home/Section";
import { ChevronRight, Play } from "@/components/icons";
import { ScoreMark } from "@/components/social/Prisms";
import { Card } from "@/components/ui/card";
import { bringOldRaid, chestOf, LEVEL_NAMES, levelsOf, levelsWon, QUESTS, underway, type Level, type Quest } from "@/quests/quests";
import { myBadges } from "@/quests/keep";
import { builtinPost, short } from "@/lib/post";
import { scoreOf } from "@/lib/rating";
import { usePost } from "@/lib/social-store";
import { waitingWins } from "@/quests/wins";

/** One player against the computer, with a chest to win on each level. Small on purpose while there's only one. */
export function Quests() {
  const [badges, setBadges] = useState<string[]>([]);
  useEffect(() => {
    let alive = true;
    myBadges().then((b) => { if (alive) setBadges(b); }).catch(() => { /* the chests just stay dim */ });
    return () => { alive = false; };
  }, []);
  return (
    <Section title="Chess Quests">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {QUESTS.map((q) => <QuestCard key={q.id} quest={q} badges={badges} />)}
      </div>
    </Section>
  );
}

function QuestCard({ quest, badges }: { quest: Quest; badges: string[] }) {
  // What's on this device, once the page is up.
  const [raid, setRaid] = useState<ReturnType<typeof underway>>(null);
  const [waiting, setWaiting] = useState<Level[]>([]);
  useEffect(() => {
    bringOldRaid(quest.id);
    setRaid(underway(quest.id));
    setWaiting(waitingWins().filter((w) => w.quest === quest.id).map((w) => w.level));
  }, [quest.id]);
  const { plays, score } = usePost(builtinPost(quest));
  const won = levelsWon(quest.id, badges);
  const got = levelsOf(quest.id).filter((l) => won.includes(l) || waiting.includes(l));
  return (
    <Card className="overflow-hidden transition hover:border-foreground/40">
      <Link to="/quests/$id" params={{ id: quest.id }} className="flex items-center gap-3 p-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring">
        <img src={quest.cover} alt="" loading="lazy" className="aspect-[4/3] w-24 shrink-0 rounded-sm object-cover" />
        <span className="min-w-0 flex-1">
          <span className="block font-medium">{quest.name}</span>
          <span className="mt-0.5 block text-sm text-muted-foreground">
            {raid ? `Carry on: ${LEVEL_NAMES[raid.level]}, turn ${raid.turn}` : "1 player. A chest to win on each level."}
          </span>
          {got.length > 0 && (
            <span className="mt-1.5 flex gap-1.5">
              {got.map((l) => <BadgePicture key={l} badge={chestOf(quest.id, l)} className="h-6 w-6" />)}
            </span>
          )}
          {(plays > 0 || (score && scoreOf(score))) && (
            <span className="mt-1.5 flex items-center gap-3 text-sm tabular-nums text-muted-foreground">
              {plays > 0 && <span className="inline-flex items-center gap-1"><Play className="h-3.5 w-3.5" aria-hidden /> {short(plays)}<span className="sr-only">{plays === 1 ? "play" : "plays"}</span></span>}
              <ScoreMark score={score} />
            </span>
          )}
        </span>
        <ChevronRight className="h-5 w-5 shrink-0 text-muted-foreground" aria-hidden />
      </Link>
    </Card>
  );
}

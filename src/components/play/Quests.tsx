import { Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { BadgePicture } from "@/components/badges/BadgePicture";
import { GameCover } from "@/components/GameCover";
import { Section } from "@/components/home/Section";
import { Check, Play } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { bringOldRaid, chestOf, LEVEL_NAMES, LEVELS, levelsWon, QUESTS, underway, type Level, type Quest } from "@/quests/quests";
import { myBadges } from "@/quests/keep";
import { waitingWins } from "@/quests/wins";

/** One player against the computer, with a chest to win on each level. */
export function Quests() {
  const [badges, setBadges] = useState<string[]>([]);
  useEffect(() => {
    let alive = true;
    myBadges().then((b) => { if (alive) setBadges(b); }).catch(() => { /* the chests just stay dim */ });
    return () => { alive = false; };
  }, []);
  return (
    <Section title="Quests">
      <div className="grid gap-3 sm:grid-cols-2">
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
  const won = levelsWon(quest.id, badges);
  const to = { to: "/quests/$id" as const, params: { id: quest.id } };
  return (
    <Card className="flex flex-col overflow-hidden transition hover:border-foreground/40">
      <Link {...to} className="block focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring">
        <GameCover name={quest.name} id={quest.id} src={quest.cover} className="aspect-[1000/525]" corner="1 player" />
      </Link>
      <div className="flex flex-1 flex-col gap-3 p-3">
        <p className="text-sm text-muted-foreground">{quest.line}</p>
        <ul aria-label="Chests to win" className="grid grid-cols-3 gap-2">
          {LEVELS.map((l) => {
            const got = won.includes(l) || waiting.includes(l);
            const chest = chestOf(quest.id, l);
            return (
              <li key={l} className="flex flex-col items-center text-center">
                <BadgePicture badge={chest} className={`h-14 w-14 ${got ? "" : "opacity-55 saturate-50"}`} />
                <span className="mt-1 text-sm font-medium">{LEVEL_NAMES[l]}</span>
                <span className="inline-flex items-center gap-0.5 text-xs text-muted-foreground">
                  {got ? <><Check className="h-3.5 w-3.5" aria-hidden /> Won</> : chest.name}
                </span>
              </li>
            );
          })}
        </ul>
        <Button asChild className="mt-auto w-full">
          <Link {...to}><Play /> {raid ? `Carry on: ${LEVEL_NAMES[raid.level]}, turn ${raid.turn}` : "Play"}</Link>
        </Button>
      </div>
    </Card>
  );
}

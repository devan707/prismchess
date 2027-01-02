import { lazy, Suspense, useState } from "react";
import { Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { LEVEL_NAMES, type Level, type Quest } from "@/quests/quests";
const Leaders = lazy(() => import("@/components/leaders/StageLeadersSheet"));
export function StagePost({ quest, level }: { quest: Quest; level: Level }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="overflow-hidden rounded-xl border">
      <img
        src={quest.cover}
        alt={quest.name}
        loading="lazy"
        className="aspect-[16/9] w-full object-cover"
      />
      <div className="space-y-2 p-3">
        <p className="font-semibold">
          {quest.name} · {LEVEL_NAMES[level]}
        </p>
        <p className="text-xs text-muted-foreground">
          Dark Prism · stages open as you progress through the story.
        </p>
        <div className="flex gap-2">
          <Button asChild className="flex-1">
            <Link to="/quests/$id" params={{ id: quest.id }}>
              Play this stage
            </Link>
          </Button>
          <Button variant="outline" onClick={() => setOpen(true)}>
            Stage leaderboard
          </Button>
        </div>
      </div>
      {open && (
        <Suspense>
          <Leaders quest={quest.id} level={level} onClose={() => setOpen(false)} />
        </Suspense>
      )}
    </div>
  );
}

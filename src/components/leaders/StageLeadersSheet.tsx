import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { useBackCloses } from "@/hooks/useBackCloses";
import { questOf, type Level } from "@/quests/quests";
import { StageLeaders } from "./QuestLeaders";

/** One Dark Prism stage's leaderboard, over the game or the feed. */
export default function StageLeadersSheet({ quest, level, onClose }: { quest: string; level: Level; onClose: () => void }) {
  useBackCloses(true, onClose);
  return (
    <Sheet open onOpenChange={(o) => { if (!o) onClose(); }}>
      <SheetContent side="bottom" onOpenAutoFocus={(e) => { e.preventDefault(); (e.currentTarget as HTMLElement).focus(); }} className="mx-auto max-h-[85dvh] max-w-lg overflow-y-auto pb-[calc(1.5rem+env(safe-area-inset-bottom))]">
        <SheetTitle className="font-display text-2xl font-bold">{questOf(quest)?.name}</SheetTitle>
        <SheetDescription className="mb-4">Dark Prism records, one list for each difficulty</SheetDescription>
        <StageLeaders quest={quest} level={level} />
      </SheetContent>
    </Sheet>
  );
}

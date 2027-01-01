import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { useBackCloses } from "@/hooks/useBackCloses";
import { QuestLeaders } from "./QuestLeaders";
import { useLeaders } from "./useLeaders";

/** The Dark Prism board, over its map. */
export default function QuestLeadersSheet({ onClose }: { onClose: () => void }) {
  useBackCloses(true, onClose);
  const rows = useLeaders("quests").data?.boards.quests;
  return (
    <Sheet open onOpenChange={(o) => { if (!o) onClose(); }}>
      <SheetContent side="bottom" onOpenAutoFocus={(e) => e.preventDefault()} className="mx-auto max-h-[85dvh] max-w-lg overflow-y-auto pb-[calc(1.5rem+env(safe-area-inset-bottom))]">
        <SheetTitle className="font-display text-2xl font-bold">Leaders</SheetTitle>
        <SheetDescription className="mb-4">Who got furthest in Dark Prism</SheetDescription>
        {rows && <QuestLeaders rows={rows} />}
      </SheetContent>
    </Sheet>
  );
}

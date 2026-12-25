import { ChevronLeft, ChevronRight } from "@/components/icons";
import { GameTool } from "@/components/shell/GameTools";
import type { useTimeline } from "@/hooks/useTimeline";

/** One move back and one forward through a game, among its tools. */
export function TimelineTools({ timeline }: { timeline: ReturnType<typeof useTimeline> }) {
  const { at, last, go } = timeline;
  return (
    <>
      <GameTool
        icon={ChevronLeft}
        label="Back"
        aria-label="One move back"
        disabled={at === 0}
        onClick={() => go(at - 1)}
      />
      <GameTool
        icon={ChevronRight}
        label="Forward"
        aria-label="One move forward"
        disabled={at >= last}
        onClick={() => go(at + 1)}
      />
    </>
  );
}

import { useState } from "react";
import { BookOpen } from "@/components/icons";
import { TutorialDialog } from "@/components/TutorialDialog";
import { GameTool } from "@/components/shell/GameTools";
import { Button } from "@/components/ui/button";
import { useBackCloses } from "@/hooks/useBackCloses";
import { buildBaseTutorial, type GameTutorial } from "@/game/tutorials";
import type { Design } from "@/game/types";

/** Opens the guide to this game again, at any point while playing. */
export function GuideButton({ id, name, design, guide, tool, done, label = "How to play" }: {
  id: string;
  name: string;
  design: Design;
  /** The maker's guide. Without one, the one the game writes itself. */
  guide?: GameTutorial;
  /** One of the small tools under an online game. */
  tool?: boolean;
  /** What the last button says, when no game is going on. The phone's back button closes the guide then. */
  done?: string;
  label?: string;
}) {
  const [open, setOpen] = useState(false);
  useBackCloses(open && !!done, () => setOpen(false));
  return (
    <>
      {tool ? (
        <GameTool icon={BookOpen} label="Guide" aria-label="How to play this game" onClick={() => setOpen(true)} />
      ) : (
        <Button type="button" variant="outline" className="min-h-11" onClick={() => setOpen(true)}>
          <BookOpen /> {label}
        </Button>
      )}
      {open && (
        <TutorialDialog
          gameId={id}
          gameName={name}
          tutorial={guide ?? buildBaseTutorial({ name, description: "", design })}
          design={design}
          open
          playing
          done={done}
          onOpenChange={setOpen}
        />
      )}
    </>
  );
}

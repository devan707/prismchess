import { useEffect, useState } from "react";
import { Reminder } from "@/components/prompts/Reminder";
import { StayInTouchBox, StayInTouchLine } from "@/components/prompts/StayInTouch";
import { useStayInTouch } from "@/components/prompts/useStayInTouch";
import { Button } from "@/components/ui/button";
import { promptClosed, usePromptTurn } from "@/lib/prompt-turn";

const closed = () => promptClosed("moment");

/** The first time someone waits for the other player in an online game: for their move, or for
 *  anyone to join at all. Only on a device that doesn't tell them yet. */
export function YourMove({ waiting, joining = false }: { waiting: boolean; joining?: boolean }) {
  // Stays put when the other player moves, so it doesn't vanish under a finger.
  const [moment, setMoment] = useState(false);
  useEffect(() => { if (waiting) setMoment(true); }, [waiting]);
  const touch = useStayInTouch("later", moment, closed);
  const turn = usePromptTurn("moment", !!touch.offer);
  if (!turn) return null;

  // Inside the waiting box it is one line, so the board stays in view.
  if (joining) return <StayInTouchLine touch={touch} text="Tell me when someone joins" />;

  return (
    <div className="prism-panel w-full board-width rounded-xl">
      <Reminder title="Want to know when it's your move?" line="We can tell you, even when the game is closed." onClose={touch.notNow}>
        <Button size="sm" variant="secondary" className="min-h-11" onClick={() => void touch.go()} disabled={touch.busy}>
          {touch.offer === "iphone" ? "Show me how" : "Turn on notifications"}
        </Button>
      </Reminder>
      {touch.steps && <StayInTouchBox touch={touch} />}
    </div>
  );
}

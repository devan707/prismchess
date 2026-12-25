import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Reminder } from "@/components/prompts/Reminder";
import { useReminder } from "@/components/prompts/useReminder";
import { Bell, X } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { usePushNotifications } from "@/hooks/usePushNotifications";

/** Only where the browser can still ask. Someone who said yes or no isn't asked again. */
const canAsk = () => typeof Notification !== "undefined" && Notification.permission === "default";

/** Shown once, the first time someone waits for the other player in an online game: for their
 *  move, or for anyone to join at all. */
export function YourMove({ waiting, joining = false }: { waiting: boolean; joining?: boolean }) {
  const push = usePushNotifications();
  // Stays put when the other player moves, so it doesn't vanish under a finger.
  const [moment, setMoment] = useState(false);
  useEffect(() => { if (waiting) setMoment(true); }, [waiting]);
  const { progress, close } = useReminder("your-move", moment && push.supported && !push.isPreview && canAsk());
  if (!progress) return null;

  const turnOn = async () => {
    try {
      await push.enable();
      if (canAsk()) return; // They closed the browser's question without answering.
      if (Notification.permission === "granted") toast.success("Notifications are on");
      close();
    } catch {
      toast.error("Couldn't turn them on. You can try again on your profile.");
      close();
    }
  };

  // Inside the waiting box it is one line, so the board stays in view.
  if (joining) return (
    <div className="flex items-center gap-1">
      <Button variant="secondary" className="min-h-11 flex-1" onClick={() => void turnOn()} disabled={push.busy}>
        <Bell /> Tell me when someone joins
      </Button>
      <Button variant="ghost" size="icon" className="h-11 w-11 text-muted-foreground" aria-label="No thanks" title="No thanks" onClick={close}><X /></Button>
    </div>
  );

  return (
    <div className="prism-panel w-full board-width rounded-xl">
      <Reminder
        title="Want to know when it's your move?"
        line="We can tell you, even when the game is closed."
        onClose={close}
      >
        <Button size="sm" variant="secondary" className="min-h-11" onClick={() => void turnOn()} disabled={push.busy}>
          Turn on notifications
        </Button>
      </Reminder>
    </div>
  );
}

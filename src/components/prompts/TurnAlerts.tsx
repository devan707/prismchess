import { useServerFn } from "@tanstack/react-start";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Bell, Mail } from "@/components/icons";
import { Reminder } from "@/components/prompts/Reminder";
import { StayInTouchBox } from "@/components/prompts/StayInTouch";
import { useStayInTouch } from "@/components/prompts/useStayInTouch";
import { Button } from "@/components/ui/button";
import { getMyProfile, updateNotificationPrefs } from "@/lib/profile.functions";

/** Whether this player gets an email when it's their move. Null until we know. */
export function useTurnEmail(now: boolean, done = "We'll email you when it's your move."): { on: boolean | null; turnOn: () => Promise<boolean>; busy: boolean } {
  const load = useServerFn(getMyProfile), save = useServerFn(updateNotificationPrefs);
  const [on, setOn] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!now) return;
    let alive = true;
    load({}).then((p) => { if (alive) setOn(!!(p as { turn_email_opt_in?: boolean } | null)?.turn_email_opt_in); }).catch(() => { /* then we don't ask */ });
    return () => { alive = false; };
  }, [now, load]);
  const turnOn = async () => {
    setBusy(true);
    try {
      await save({ data: { turn_email_opt_in: true } });
      setOn(true);
      toast.success(`Done. ${done}`);
      return true;
    } catch {
      toast.error("That didn't work. Try again.");
      return false;
    } finally {
      setBusy(false);
    }
  };
  return { on, turnOn, busy };
}

const KEY = (matchId: string) => `pc:turnAlerts:${matchId}`;
const closedHere = (matchId: string) => { try { return !!localStorage.getItem(KEY(matchId)); } catch { return false; } };

/** In a game that takes days, while they wait: the moment when hearing about it makes sense. By email,
 *  on this device, or both. It's gone once there's nothing left to turn on, or for this game when closed. */
export function TurnAlerts({ matchId, waiting, joining = false }: { matchId: string; waiting: boolean; joining?: boolean }) {
  // Stays put when the other player moves, so it doesn't vanish under a finger.
  const [moment, setMoment] = useState(false);
  useEffect(() => { if (waiting) setMoment(true); }, [waiting]);
  const [closed, setClosed] = useState(true);
  useEffect(() => { setClosed(closedHere(matchId)); }, [matchId]);
  const mail = useTurnEmail(moment && !closed);
  const touch = useStayInTouch("later", moment && !closed);
  const byMail = mail.on === false;
  if (closed || !moment || mail.on === null || (!byMail && !touch.offer)) return null;

  const close = () => {
    try { localStorage.setItem(KEY(matchId), "1"); } catch { /* storage blocked */ }
    setClosed(true);
  };
  return (
    <div className="prism-panel w-full board-width rounded-xl text-left">
      <Reminder title="Know when it's your move" line={joining ? "We'll also tell you when someone joins." : "You both have 3 days for each move, so you don't have to wait here."} onClose={close}>
        <div className="flex flex-wrap gap-2">
          {byMail && <Button className="min-h-11" onClick={() => void mail.turnOn()} disabled={mail.busy}><Mail /> Email me</Button>}
          {touch.offer && <Button variant="secondary" className="min-h-11" onClick={() => void touch.go()} disabled={touch.busy}><Bell /> {touch.offer === "iphone" ? "Notify this iPhone" : "Notify this device"}</Button>}
        </div>
      </Reminder>
      {touch.steps && <StayInTouchBox touch={touch} />}
    </div>
  );
}

/** One line for someone who just shared a game. */
export function ChallengeMailLine() {
  const mail = useTurnEmail(true, "We'll email you when someone challenges you.");
  if (mail.on !== false) return null;
  return <Button variant="secondary" className="min-h-11 w-full whitespace-normal" onClick={() => void mail.turnOn()} disabled={mail.busy}><Mail /> Email me when someone challenges me</Button>;
}

import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { closedReminders, closeReminder } from "@/lib/get-started";
import { askToInstall, closeInstallCard, useInstallWay } from "@/lib/install";
import { pushState, turnOnPush } from "@/lib/push-device";
import { answeredHere, answeredSoFar, mayAsk, noteAnswered, offerFor, type Moment, type Offer } from "@/lib/stay-in-touch";

export interface StayInTouch {
  /** Null while there is nothing to ask, or we're still finding out. */
  offer: Offer | null;
  /** Finding out is over. */
  known: boolean;
  /** The iPhone steps are up. */
  steps: boolean;
  /** The browser is asking now, or we're setting it up. */
  busy: boolean;
  /** The one button. */
  go: () => Promise<void>;
  notNow: () => void;
}

/** Whether to ask about notifications and the home screen now, and what its button does.
 *  `now` says the moment is here; `onDone` runs after any answer. */
export function useStayInTouch(moment: Moment, now: boolean, onDone?: () => void): StayInTouch {
  const way = useInstallWay();
  const [user, setUser] = useState<string | null | undefined>();
  const [asked, setAsked] = useState<Offer | null>(null);
  const [steps, setSteps] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!now) return;
    let alive = true;
    // Nothing to offer on this device: no need to ask our server anything.
    if (!offerFor(way, pushState())) { setUser(null); return; }
    closedReminders()
      .then((me) => { if (alive) setUser(me && mayAsk(moment, answeredSoFar(answeredHere(me.userId), me.closed)) ? me.userId : null); })
      .catch(() => { if (alive) setUser(null); });
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [moment, now, way === "iphone"]);

  // Once they've tapped, what's left to do no longer follows the browser.
  const offer = now && user ? asked ?? offerFor(way, pushState()) : null;

  // The browser's question can be answered long after they moved on here.
  const over = useRef(false);
  const finish = useCallback((yes: boolean) => {
    if (!user || over.current) return;
    over.current = true;
    noteAnswered(user, moment);
    if (!yes) void closeReminder(moment === "visit" ? "notify" : "notify-again");
    // The small home screen card has nothing to add to this.
    if (offer !== "notify") closeInstallCard();
    setUser(null);
    setSteps(false);
    onDone?.();
  }, [user, moment, offer, onDone]);

  const go = async () => {
    if (busy || !offer) return;
    if (offer === "iphone") {
      if (steps) finish(true); else { setAsked("iphone"); setSteps(true); }
      return;
    }
    setBusy(true);
    try {
      // The home screen first: that question needs a fresh tap, the other mostly doesn't.
      if (offer === "both") { await askToInstall().catch(() => false); setAsked("notify"); closeInstallCard(); }
      const answer = await turnOnPush();
      // Closed without an answer, or the browser wants a tap of its own: the button stays.
      if (answer === "default") { setAsked("notify"); return; }
      if (answer === "granted") toast.success("Notifications are on");
      else toast.message("Notifications are blocked here", { description: "You can allow them in your browser's settings." });
      finish(answer === "granted");
    } catch {
      toast.error("Couldn't turn them on", { description: "You can try again from the menu under your name." });
      finish(true);
    } finally {
      setBusy(false);
    }
  };

  return { offer, known: user !== undefined, steps, busy, go, notNow: () => finish(false) };
}

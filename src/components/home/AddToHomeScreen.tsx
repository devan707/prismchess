import { useEffect, useState } from "react";
import icon from "@/assets/logo-small.webp";
import { X } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { justAskedForEmail } from "@/lib/email-ask";
import { askToInstall, closeInstallCard, installCardClosed, useInstallWay, type InstallWay } from "@/lib/install";
import { promptClosed, usePromptTurn } from "@/lib/prompt-turn";
import { hasFinishedGame } from "@/lib/recent-games";

export const IPHONE_STEPS = ["Tap the Share button, the square with an arrow. If you don't see it, tap the three dots first.", "Scroll down and tap Add to Home Screen.", "Tap Add."];
export const IPHONE_NOTE = "Sign in again the first time you open it there.";

const STEPS: Record<Exclude<InstallWay, "ask">, string[]> = {
  iphone: IPHONE_STEPS,
  android: ["Tap the three dots at the top of your browser.", "Tap Add to Home screen.", "Tap Install or Add."],
};

/** Puts the game on the phone's home screen: the browser's own question where
 *  there is one, and the steps where there isn't. */
export function useAddToHomeScreen() {
  const way = useInstallWay();
  const [steps, setSteps] = useState(false);
  const add = async () => {
    if (way === "ask") return void (await askToInstall());
    setSteps(true);
  };
  const box = (
    <Dialog open={steps} onOpenChange={setSteps}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="font-display">Add it to your home screen</DialogTitle>
          <DialogDescription>Three steps in your browser.</DialogDescription>
        </DialogHeader>
        <ol className="list-decimal space-y-2 pl-5 text-sm">
          {STEPS[way === "iphone" ? "iphone" : "android"].map((s) => <li key={s}>{s}</li>)}
        </ol>
        {way === "iphone" && <p className="text-sm text-muted-foreground">{IPHONE_NOTE}</p>}
        <Button onClick={() => setSteps(false)}>Got it</Button>
      </DialogContent>
    </Dialog>
  );
  return { way, add, box };
}

/** Offered once someone has finished a game, on Home. Right after the
 *  email question it waits for another visit, so there are never two asks in a row.
 *  It comes last: anything else that has something to say goes first. */
export function AddToHomeScreenCard() {
  const { way, add, box } = useAddToHomeScreen();
  const [fits, setFits] = useState<boolean | null>(null);
  useEffect(() => {
    setFits(!!way && !installCardClosed() && hasFinishedGame() && !justAskedForEmail());
  }, [way]);
  const show = usePromptTurn("install", fits);
  if (!show || !way) return null;
  return (
    <section aria-label="Add Prism Chess to your home screen" className="prism-panel flex items-center gap-3 rounded-xl border p-3">
      <img src={icon} alt="" className="h-11 w-11 shrink-0" />
      <p className="min-w-0 flex-1 text-sm font-medium">Add Prism Chess to your home screen</p>
      <Button size="sm" variant="secondary" className="min-h-11" onClick={add}>Add</Button>
      <button
        type="button"
        aria-label="Close"
        onClick={() => { closeInstallCard(); promptClosed("install"); setFits(false); }}
        className="-ml-1 flex h-11 w-9 shrink-0 cursor-pointer items-center justify-center rounded text-muted-foreground hover:text-foreground"
      >
        <X className="h-4 w-4" />
      </button>
      {box}
    </section>
  );
}

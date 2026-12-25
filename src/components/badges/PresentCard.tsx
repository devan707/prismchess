import { Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { useAnimations } from "@/fx/prefs";
import { badgeOf, badgesOf, setWaitingPick, waitingPick, type Badge } from "@/lib/badges";
import { claimBadge } from "@/lib/badges.functions";
import { cn } from "@/lib/utils";
import { BadgePicture } from "./BadgePicture";
import { PresentBox } from "./PresentBox";
import type { Present } from "./usePresent";

const capital = (s: string) => s[0].toUpperCase() + s.slice(1);
type Step = "wrapped" | "opening" | "choosing" | "waiting" | "kept";

/** A wrapped present at the end of a game: tap it, then keep one badge. It sits under the
 *  result and never in the way of it. */
export function PresentCard({ present, onKept, className }: {
  present: Present;
  /** Told once, so the card still knows after it was put away and opened again. */
  onKept: (kept: Present["kept"]) => void;
  className?: string;
}) {
  const { gift, ready, halfway, kept } = present;
  const claim = useServerFn(claimBadge);
  const moving = useAnimations();
  const [step, setStep] = useState<Step>(() => (kept ? "kept" : !ready && waitingPick(gift) ? "waiting" : "wrapped"));
  const [picked, setPicked] = useState<Badge | null>(() => kept?.badge ?? waitingPick(gift));
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const box = useRef<HTMLElement>(null);
  const title = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    if (step !== "opening") return;
    const t = setTimeout(() => setStep("choosing"), 750);
    return () => clearTimeout(t);
  }, [step]);

  // The card grows when it opens, so bring all of it into view, and tell a screen reader what's new.
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    if (step === "opening") return;
    title.current?.focus({ preventScroll: true });
    box.current?.scrollIntoView({ block: "nearest", behavior: moving ? "smooth" : "auto" });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step]);

  const keep = async () => {
    if (!picked || busy) return;
    setProblem(null);
    if (!ready) {
      if (setWaitingPick(gift, picked.id)) setStep("waiting");
      else setProblem("This browser won't save your pick. Sign in first, then finish the game again.");
      return;
    }
    setBusy(true);
    try {
      const { badge } = await claim({ data: { badge: picked.id } });
      const mine = badgeOf(badge);
      if (!mine) { setProblem("This present isn't being given out any more."); return; }
      setWaitingPick(gift, null);
      onKept({ badge: mine, before: mine.id !== picked.id });
      setPicked(mine);
      setStep("kept");
    } catch {
      setProblem("That didn't save. Try again.");
    } finally {
      setBusy(false);
    }
  };

  const heading = "title-card focus:outline-none";
  const small = "mt-1 text-sm text-muted-foreground";
  return (
    <section ref={box} aria-label="Your present" className={cn("rounded-xl border p-4 text-center", moving && "present-moves", className)}>
      {(step === "wrapped" || step === "opening") && (
        <button
          type="button"
          disabled={step === "opening"}
          onClick={() => setStep(moving ? "opening" : "choosing")}
          className="flex w-full cursor-pointer items-center gap-4 rounded-lg text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <PresentBox open={step === "opening"} className="h-20 w-20 shrink-0 overflow-visible" />
          <span>
            <span className="title-card block">A present for you</span>
            <span className={`${small} block`}>{gift.line} Tap to open it.</span>
          </span>
        </button>
      )}

      {step === "choosing" && (
        <>
          <h3 ref={title} tabIndex={-1} className={heading}>Pick a badge to keep</h3>
          <p className={small}>It shows on your page and by your name in the forum.</p>
          <div role="radiogroup" aria-label="Badges" className="present-picks mt-3 grid grid-cols-3 gap-2">
            {badgesOf(gift.badges).map((b) => (
              <button
                key={b.id}
                type="button"
                role="radio"
                aria-checked={picked?.id === b.id}
                onClick={() => setPicked(b)}
                className="pick min-w-0 flex-col gap-1.5 rounded-lg px-1 py-3 text-xs"
              >
                <BadgePicture badge={b} className="h-16 w-16" />
                {b.name}
              </button>
            ))}
          </div>
          <Button className="mt-3 w-full" disabled={!picked || busy} onClick={keep}>
            {busy ? "Saving…" : picked ? `Keep ${picked.called}` : "Pick one"}
          </Button>
          <p className="mt-2 text-xs text-muted-foreground">You get one, and you can't swap it later.</p>
        </>
      )}

      {step === "waiting" && picked && (
        <>
          <BadgePicture badge={picked} className="mx-auto h-20 w-20" />
          <h3 ref={title} tabIndex={-1} className={`${heading} mt-2`}>
            {halfway ? `Finish your account to keep ${picked.called}` : `Sign in to keep ${picked.called}`}
          </h3>
          <p className={small}>{halfway ? "Pick a player name and it's yours." : "An account is free. Your badge waits on this device until then."}</p>
          <div className="mt-3 flex gap-2">
            <Button asChild className="flex-1"><Link to="/badge">{halfway ? "Finish my account" : "Sign in or join"}</Link></Button>
            <Button variant="outline" onClick={() => setStep("choosing")}>Change</Button>
          </div>
        </>
      )}

      {step === "kept" && picked && (
        <div role="status">
          <BadgePicture badge={picked} className="mx-auto h-24 w-24" />
          <h3 ref={title} tabIndex={-1} className={`${heading} mt-2`}>{capital(picked.called)} is yours</h3>
          <p className={small}>
            {kept?.before ? "You picked this one before, so it stays." : "Look for it on your page and by your name in the forum."}
          </p>
          <Button asChild variant="outline" className="mt-3 w-full"><Link to="/badge">See my page</Link></Button>
        </div>
      )}
      {problem && <p role="alert" className="mt-2 text-sm text-destructive">{problem}</p>}
    </section>
  );
}

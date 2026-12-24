import { useEffect, useState, type ReactNode } from "react";
import { useNavigate } from "@tanstack/react-router";
import { MoveDiagram } from "@/components/chess/MoveDiagram";
import { SampleBoard } from "@/components/looks/SampleBoard";
import { SetSample } from "@/components/looks/SetPicker";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { hasPlayedBefore, hasSeenTutorial, markTutorialSeen } from "@/lib/tutorial-state";
import { SETS } from "@/looks/catalog";
import { VariantLooks } from "@/looks/context";

const INTRO_ID = "intro";

interface Step {
  id: "play" | "looks" | "invent";
  title: string;
  line: string;
  picture: ReactNode;
}

/** The three things to do here. Shown on the first visit and on the Help page. */
export const INTRO_STEPS: Step[] = [
  {
    id: "play",
    title: "Pick a game",
    line: "Play classic chess, or a game with new pieces and new boards.",
    picture: (
      <VariantLooks asMade>
        <div className="w-40">
          <SampleBoard />
        </div>
      </VariantLooks>
    ),
  },
  {
    id: "looks",
    title: "Change how it looks",
    line: "Choose a chess set and a board. The rules stay the same.",
    picture: (
      <div className="grid w-40 gap-1.5">
        {SETS.slice(0, 4).map((s) => (
          <VariantLooks key={s.id} asMade art={{ set: s.id }}>
            <span className="block overflow-hidden rounded-sm">
              <SetSample />
            </span>
          </VariantLooks>
        ))}
      </div>
    ),
  },
  {
    id: "invent",
    title: "Invent a piece",
    line: "Decide how it moves, give it a picture, then play with it.",
    picture: (
      <VariantLooks asMade>
        <MoveDiagram id="A" color="w" maxSize={160} />
      </VariantLooks>
    ),
  },
];

export function IntroPicture({ step }: { step: Step }) {
  return (
    <div
      aria-hidden
      className="pointer-events-none flex h-52 items-center justify-center overflow-hidden rounded-sm border bg-muted/40 p-3"
    >
      {step.picture}
    </div>
  );
}

/** Three short steps. Closing it in any way counts as seen. */
export function IntroDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const navigate = useNavigate();
  const [at, setAt] = useState(0);
  const step = INTRO_STEPS[at];
  const last = at === INTRO_STEPS.length - 1;
  const close = () => {
    markTutorialSeen(INTRO_ID);
    onClose();
  };
  return (
    <Dialog open={open} onOpenChange={(o) => !o && close()}>
      <DialogContent className="max-w-[min(24rem,calc(100vw-2rem))] gap-4 rounded-lg p-5 outline-none">
        <DialogHeader className="space-y-1 pr-8 text-left">
          <p className="text-xs text-muted-foreground">
            {at === 0 ? "Welcome to Prism Chess" : "Prism Chess"} · {at + 1} of {INTRO_STEPS.length}
          </p>
          <DialogTitle className="font-display text-xl">{step.title}</DialogTitle>
          <DialogDescription className="text-sm text-foreground/90">{step.line}</DialogDescription>
        </DialogHeader>
        <IntroPicture step={step} />
        <div className="flex items-center justify-between gap-2">
          {at === 0 ? (
            <Button variant="ghost" className="min-h-11" onClick={close}>
              Skip
            </Button>
          ) : (
            <Button variant="ghost" className="min-h-11" onClick={() => setAt(at - 1)}>
              Back
            </Button>
          )}
          <Button
            className="min-h-11 px-6"
            onClick={() => {
              if (!last) return setAt(at + 1);
              close();
              navigate({ to: "/lobby" });
            }}
          >
            {last ? "Pick a game" : "Next"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

/** Opens the intro once, for someone who has never played on this device. */
export function FirstVisitIntro() {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!hasSeenTutorial(INTRO_ID) && !hasPlayedBefore()) setOpen(true);
  }, []);
  return open ? <IntroDialog open onClose={() => setOpen(false)} /> : null;
}

export const hasSeenIntro = () => hasSeenTutorial(INTRO_ID);

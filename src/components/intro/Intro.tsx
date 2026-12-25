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
import { promptClosed, usePromptTurn } from "@/lib/prompt-turn";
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

/** The letter that opens the welcome. */
export function WelcomeLetter() {
  return (
    <div className="space-y-3 text-sm leading-relaxed text-foreground/90">
      <p>
        You're one of the first people here. Thanks for showing up early. Prism Chess is a brand new
        project, and the community is still finding its feet. That's the fun part: what this place
        becomes is going to be shaped by the people who jumped in at the start, including you.
      </p>
      <p>
        Here you can play classic and experimental variants against the computer, design your own pieces
        with custom movement and abilities, build full variants around them, and challenge friends
        to matches with whatever wild rules you cook up.
      </p>
      <p>
        If you make something interesting, share it. If you have an idea, post it in the community
        forum and introduce yourself. We read everything. We're early, and the best things this app
        does next will come from you.
      </p>
      <p className="text-muted-foreground">The Prism Chess team</p>
    </div>
  );
}

/** The letter, then three short steps. Closing it in any way counts as seen. */
export function IntroDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const navigate = useNavigate();
  // Page 0 is the letter, the steps follow it.
  const [at, setAt] = useState(0);
  const pages = INTRO_STEPS.length + 1;
  const step = at > 0 ? INTRO_STEPS[at - 1] : null;
  const last = at === pages - 1;
  const close = () => {
    markTutorialSeen(INTRO_ID);
    onClose();
  };
  return (
    <Dialog open={open} onOpenChange={(o) => !o && close()}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] max-w-[min(24rem,calc(100vw-2rem))] overflow-y-auto gap-4 rounded-lg p-5 outline-none">
        <DialogHeader className="space-y-1 pr-8 text-left">
          <p className="text-xs text-muted-foreground">
            {step ? "Prism Chess" : "Welcome"} · {at + 1} of {pages}
          </p>
          <DialogTitle className="font-display text-xl">{step ? step.title : "Welcome to Prism Chess"}</DialogTitle>
          <DialogDescription className={step ? "text-sm text-foreground/90" : "sr-only"}>
            {step ? step.line : "A letter from the Prism Chess team"}
          </DialogDescription>
        </DialogHeader>
        {step ? <IntroPicture step={step} /> : <WelcomeLetter />}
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
          {!step && (
            <Button
              variant="outline"
              className="min-h-11 flex-1"
              onClick={() => {
                close();
                navigate({ to: "/forum" });
              }}
            >
              Visit community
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
  const [open, setOpen] = useState<boolean | null>(null);
  useEffect(() => setOpen(!hasSeenTutorial(INTRO_ID) && !hasPlayedBefore()), []);
  const show = usePromptTurn("intro", open);
  return show ? <IntroDialog open onClose={() => { promptClosed("intro"); setOpen(false); }} /> : null;
}

export const hasSeenIntro = () => hasSeenTutorial(INTRO_ID);

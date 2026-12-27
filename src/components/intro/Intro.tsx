import { useEffect, useRef, useState, type ReactNode } from "react";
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
import { supabase } from "@/integrations/supabase/client";
import { markWelcomed } from "@/lib/announcements.functions";
import { loadFirstPiece } from "@/lib/first-piece";
import { promptClosed, usePromptTurn } from "@/lib/prompt-turn";
import { useSocial } from "@/lib/social-store";
import { finishedFirstGame } from "@/lib/recent-games";
import { hasSeenTutorial, markTutorialSeen } from "@/lib/tutorial-state";
import { SETS } from "@/looks/catalog";
import { VariantLooks } from "@/looks/context";

const INTRO_ID = "intro";

interface Step {
  id: "play" | "looks" | "invent";
  title: string;
  line: string;
  picture: ReactNode;
}

/** The three things to do here. Shown on the Help page. */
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
        If you make something interesting, share it. If you have an idea, post it in the
        forum and introduce yourself. We read everything. We're early, and the best things this app
        does next will come from you.
      </p>
      <p className="text-muted-foreground">The Prism Chess team</p>
    </div>
  );
}

/** The letter, and the way into the first lessons. Closing it in any way counts as seen. */
export function IntroDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const navigate = useNavigate();
  // Their first game may be the one the lessons end with.
  const made = loadFirstPiece()?.step === 4;
  const close = () => {
    markTutorialSeen(INTRO_ID);
    onClose();
  };
  return (
    <Dialog open={open} onOpenChange={(o) => !o && close()}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] max-w-[min(24rem,calc(100vw-2rem))] overflow-y-auto gap-4 rounded-lg p-5 outline-none">
        <DialogHeader className="space-y-1 pr-8 text-left">
          <p className="text-xs text-muted-foreground">Welcome</p>
          <DialogTitle className="font-display text-xl">Welcome to Prism Chess</DialogTitle>
          <DialogDescription className="sr-only">A letter from the Prism Chess team</DialogDescription>
        </DialogHeader>
        <WelcomeLetter />
        <div className="grid grid-cols-3 gap-2">
          <Button className="col-span-3 h-12 text-base font-bold" onClick={() => { close(); void navigate({ to: "/learn" }); }}>{made ? "See what you made" : "Make your first piece"}</Button>
          <Button variant="outline" className="col-span-2 min-h-11" onClick={() => { close(); void navigate({ to: "/forum" }); }}>Visit the forum</Button>
          <Button variant="ghost" className="min-h-11" onClick={close}>Skip</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

/** The letter waits for someone's first finished game here, and comes up on the next page with
 *  the tabs, never over a board. Before a first game, Home shows what this is and the lessons. */
export const letterDue = () => finishedFirstGame() && !hasSeenTutorial(INTRO_ID);

/** Opens the letter once, for visitors and accounts alike. */
export function LetterAfterFirstGame() {
  const [open, setOpen] = useState<boolean | null>(null);
  const account = useRef(false);
  useEffect(() => {
    if (!letterDue()) return setOpen(false);
    let alive = true;
    (async () => {
      const { data } = await supabase.auth.getSession();
      if (data.session && !data.session.user.is_anonymous) {
        account.current = true;
        const { data: profile } = await supabase.rpc("get_my_profile");
        // Read it before, on another device.
        if (profile?.welcomed_at) {
          markTutorialSeen(INTRO_ID);
          return false;
        }
      }
      return true;
    })().catch(() => false).then((due) => { if (alive) setOpen(due); });
    return () => { alive = false; };
  }, []);
  // Back from signing in to keep a rating: that comes first, and then the letter.
  const { rating } = useSocial();
  const show = usePromptTurn("intro", rating && open ? null : open);
  if (!show) return null;
  return (
    <IntroDialog
      open
      onClose={() => {
        promptClosed("intro");
        setOpen(false);
        if (account.current) void markWelcomed({}).catch(() => { /* seen on this device all the same */ });
      }}
    />
  );
}

export const hasSeenIntro = () => hasSeenTutorial(INTRO_ID);

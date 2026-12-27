import { Link } from "@tanstack/react-router";
import { useEffect, useLayoutEffect, useState } from "react";
import { Check, ChevronRight, X } from "@/components/icons";
import { PickSymbol } from "@/components/prompts/PickSymbol";
import { Card } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { lessonsWait, loadFirstPiece } from "@/lib/first-piece";
import { closeReminder, startSteps, type Progress, type StepId } from "@/lib/get-started";
import { promptClosed, usePromptTurn } from "@/lib/prompt-turn";

const WHERE: Record<Exclude<StepId, "picture">, string> = { game: "/lobby", piece: "/pieces/new", post: "/forum/new" };

// Whether the card was on this device's last Home, so its place can be held while the steps load.
const SHOWN = "pc:getStarted";
const wasShown = () => { try { return localStorage.getItem(SHOWN) === "1"; } catch { return false; } };
const useBeforePaint = typeof window === "undefined" ? useEffect : useLayoutEffect;

/** Four things that make someone part of the place. Each ticks itself. The card stays on top of
 *  Home, and goes for good once they're done or someone closes it. */
export function GetStarted({ progress, loading, signedIn, onShow }: { progress: Progress | null; loading: boolean; signedIn: boolean; onShow: (shown: boolean) => void }) {
  const [held, setHeld] = useState(false);
  useBeforePaint(() => setHeld(wasShown()), []);
  const [picked, setPicked] = useState(false);
  const [picking, setPicking] = useState(false);
  const [gone, setGone] = useState(false);

  const closed = gone || !progress || progress.closed.includes("start");
  const steps = progress ? startSteps(picked ? { ...progress, picture: true } : progress) : [];
  const done = steps.filter((s) => s.done).length;
  const finished = !closed && done === steps.length;
  // Deleting a piece later doesn't bring the card back.
  useEffect(() => { if (finished) void closeReminder("start"); }, [finished]);
  const show = !loading && !closed && !finished;
  // Before paint, so the lessons' own card never flashes by.
  useBeforePaint(() => onShow(show), [onShow, show]);
  // It doesn't wait for a turn itself. Taking part makes "add to home screen" wait for it.
  usePromptTurn("start", loading ? null : show);
  useEffect(() => {
    if (loading) return;
    try { if (show) localStorage.setItem(SHOWN, "1"); else localStorage.removeItem(SHOWN); } catch { /* private mode */ }
  }, [loading, show]);
  if (loading && signedIn && held) return <div role="status" aria-label="Loading your first steps" className="prism-panel h-[15.125rem] animate-pulse rounded-xl border motion-reduce:animate-none" />;
  if (!show) return null;

  const close = () => {
    setGone(true);
    promptClosed("start");
    void closeReminder("start");
  };
  const row = "flex min-h-12 w-full items-center gap-3 px-4 text-left text-sm";
  const live = `${row} cursor-pointer font-medium transition hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring`;

  return (
    <Card role="region" aria-labelledby="get-started" className="overflow-hidden animate-in fade-in duration-300 motion-reduce:animate-none">
      <div className="flex items-center justify-between pl-4">
        <h2 id="get-started" className="title-card">Get started</h2>
        <span className="flex items-center text-xs text-muted-foreground">
          {done} of {steps.length} done
          <button type="button" aria-label="Close Get started" onClick={close} className="flex h-11 w-11 cursor-pointer items-center justify-center hover:text-foreground">
            <X className="h-4 w-4" />
          </button>
        </span>
      </div>
      <ul className="divide-y border-t">
        {steps.map((s) => {
          const lessons = s.id === "piece" && !s.done && lessonsWait();
          const lesson = loadFirstPiece()?.step ?? 1;
          const words = (
            <>
              <Tick done={s.done} />
              <span className="min-w-0 flex-1">{s.label}</span>
              {lessons && <span className="shrink-0 text-xs font-normal text-muted-foreground">{lesson > 1 ? `Lesson ${lesson} of 3 is next` : "3 short lessons"}</span>}
              {!s.done && <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />}
            </>
          );
          return (
            <li key={s.id}>
              {s.done ? <div className={`${row} text-muted-foreground`}>{words}</div>
                : s.id === "picture" ? <button type="button" className={live} onClick={() => setPicking(true)}>{words}</button>
                : <Link to={(lessons ? "/learn" : WHERE[s.id]) as never} className={live}>{words}</Link>}
            </li>
          );
        })}
      </ul>
      <Dialog open={picking} onOpenChange={setPicking}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="font-display">Pick a symbol or a piece</DialogTitle>
            <DialogDescription>It shows next to your name, so other players know you.</DialogDescription>
          </DialogHeader>
          <PickSymbol onPicked={() => { setPicking(false); setPicked(true); }} />
        </DialogContent>
      </Dialog>
    </Card>
  );
}

function Tick({ done }: { done: boolean }) {
  return (
    <span className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border ${done ? "border-transparent bg-primary text-primary-foreground" : "border-muted-foreground/50"}`}>
      {done && <Check className="h-3 w-3" strokeWidth={3} aria-hidden />}
      <span className="sr-only">{done ? "Done:" : "To do:"}</span>
    </span>
  );
}

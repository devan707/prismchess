import type { ReactNode } from "react";
import icon from "@/assets/logo.webp";
import { IPHONE_STEPS, IPHONE_NOTE } from "@/components/home/AddToHomeScreen";
import { Bell, X } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import type { StayInTouch } from "./useStayInTouch";

/** One question, one button. The same on the last page of signing up and in the box. */
function Ask({ touch, title, line }: { touch: StayInTouch; title: ReactNode; line: (text: ReactNode) => ReactNode }) {
  const { offer, steps, busy, go, notNow } = touch;
  return (
    <div className="flex flex-col items-center text-center">
      <img src={icon} alt="" width={112} height={112} className="h-28 w-28 drop-shadow-[0_0_28px_rgb(150_190_255/0.25)]" />
      {title}
      {line(busy
        ? "Your browser is asking now. Tap Allow."
        : steps
        ? "Three steps in your browser. Open it from there, and it will ask about notifications."
        : offer === "iphone"
          ? "On an iPhone that starts with putting Prism Chess on your home screen."
          : offer === "both"
            ? "We'll also put Prism Chess on your home screen, so it opens like an app."
            : "It works even when the game is closed.")}
      {steps && (
        <>
          <ol className="mt-4 w-full list-decimal space-y-2 pl-5 text-left text-sm">{IPHONE_STEPS.map((s) => <li key={s}>{s}</li>)}</ol>
          <p className="mt-3 w-full text-left text-sm text-muted-foreground">{IPHONE_NOTE}</p>
        </>
      )}
      <Button size="lg" className="mt-6 min-h-14 w-full text-base" onClick={() => void go()} disabled={busy}>
        {steps ? "Got it" : offer === "iphone" ? "Show me how" : <><Bell /> Turn on notifications</>}
      </Button>
      {!steps && <Button variant="ghost" size="sm" className="mt-1 min-h-11 px-6 text-muted-foreground" onClick={notNow}>Not now</Button>}
    </div>
  );
}

const TITLE = "Know when it's your move";
const WHY = "We'll tell you when it's your turn, when someone joins your game, and when someone answers you.";

/** The last page of signing up. */
export function StayInTouchPage({ touch }: { touch: StayInTouch }) {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center px-5 py-8 text-foreground">
      <Ask
        touch={touch}
        title={<><h1 className="title-page mt-6">{TITLE}</h1>{!touch.steps && <p className="mt-2">{WHY}</p>}</>}
        line={(text) => <p className="mt-2 text-sm text-muted-foreground">{text}</p>}
      />
    </main>
  );
}

/** The same over a page, for accounts that were already there. */
export function StayInTouchBox({ touch }: { touch: StayInTouch }) {
  return (
    <Dialog open onOpenChange={(open) => { if (!open) (touch.steps ? void touch.go() : touch.notNow()); }}>
      <DialogContent className="pb-4 pt-8 sm:max-w-md">
        <Ask
          touch={touch}
          title={<><DialogTitle className="title-page mt-4">{TITLE}</DialogTitle>{!touch.steps && <p className="mt-2 text-sm">{WHY}</p>}</>}
          line={(text) => <DialogDescription className="mt-2">{text}</DialogDescription>}
        />
      </DialogContent>
    </Dialog>
  );
}

/** One quiet line, for when it comes back at a moment that explains itself. */
export function StayInTouchLine({ touch, text }: { touch: StayInTouch; text: string }) {
  return (
    <>
      <div className="flex items-center gap-1">
        <Button variant="secondary" className="min-h-11 min-w-0 flex-1 whitespace-normal" onClick={() => void touch.go()} disabled={touch.busy}>
          <Bell /> {text}
        </Button>
        <Button variant="ghost" size="icon" className="h-11 w-11 text-muted-foreground" aria-label="No thanks" title="No thanks" onClick={touch.notNow}><X /></Button>
      </div>
      {touch.steps && <StayInTouchBox touch={touch} />}
    </>
  );
}

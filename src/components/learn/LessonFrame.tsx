import type { ReactNode } from "react";
import { BAR, BackArrow } from "@/components/shell/PageBar";
import { Button } from "@/components/ui/button";

/** One lesson on the whole screen: which one it is, what to do, and a way out that is always there. */
export function LessonFrame({ title, at, of, skip = "Skip lessons", onSkip, onBack, say, line, footer, children }: {
  title: string;
  /** Which one this is, from 1. */
  at: number;
  of: number;
  skip?: string;
  onSkip: () => void;
  /** To the lesson before this one. */
  onBack?: () => void;
  say: string;
  line: string;
  footer?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="flex min-h-dvh flex-col text-foreground">
      <header className={BAR}>
        <div className={`mx-auto flex h-14 max-w-md items-center gap-1 pr-1 ${onBack ? "pl-1" : "pl-4"}`}>
          {onBack && <BackArrow onClick={onBack} />}
          <div className="min-w-0 flex-1 space-y-1.5">
            <h1 className="truncate font-display text-base font-bold leading-tight">{title}</h1>
            <div role="img" aria-label={`${at} of ${of}`} className="flex gap-1">
              {Array.from({ length: of }, (_, i) => (
                <span key={i} className={`h-1 w-9 rounded-full ${i < at ? "bg-[image:var(--prism-line)]" : "bg-muted"}`} />
              ))}
            </div>
          </div>
          <Button variant="ghost" className="min-h-11 shrink-0" onClick={onSkip}>{skip}</Button>
        </div>
      </header>
      <main className="mx-auto w-full max-w-md flex-1 space-y-4 px-3 pb-6 pt-4">
        {/* Room for three lines, so the board stays put when the words change. */}
        <div role="status" className="min-h-[4.75rem] space-y-1 px-1">
          <p className="text-xl font-semibold leading-snug text-balance">{say}</p>
          <p className="text-[0.95rem] leading-snug text-muted-foreground">{line}</p>
        </div>
        {children}
      </main>
      {footer && (
        <div className="sticky bottom-0 z-20 border-t bg-background px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3">
          <div className="mx-auto grid max-w-md gap-2">{footer}</div>
        </div>
      )}
    </div>
  );
}

/** The one thing to press. */
export const BIG = "h-14 w-full text-base font-bold [&_svg]:size-5";
/** The same, while a lesson waits for it. */
export const TAP = `${BIG} tap-me`;

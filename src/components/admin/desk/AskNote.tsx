import { FIT_SAYS, SIZE_SAYS, type DeskNote, type Fit } from "@/lib/desk";

const TONE: Record<Fit, string> = {
  good: "bg-primary/15 text-foreground", tweak: "bg-primary/10 text-foreground", has_it: "bg-secondary text-secondary-foreground",
  unclear: "bg-muted text-muted-foreground", not_fit: "bg-destructive/10 text-foreground",
};

/** What an ask comes down to, in plain words, and what to do about it. */
export function AskNote({ note, busy, onAgain }: { note: DeskNote | null; busy: boolean; onAgain: () => void }) {
  if (!note) return (
    <p className="text-sm text-muted-foreground" role="status">
      {busy ? "Putting this in plain words…" : <>No plain-words summary yet. <button type="button" onClick={onAgain} className="inline-flex min-h-11 cursor-pointer items-center font-medium text-foreground underline underline-offset-2">Make one</button></>}
    </p>
  );
  return (
    <div className="space-y-2">
      <p className="text-base font-medium leading-snug [overflow-wrap:anywhere]">{note.wants}</p>
      <p className="flex flex-wrap gap-1.5 text-xs">
        <span className={`rounded px-2 py-0.5 ${TONE[note.fit]}`}>{FIT_SAYS[note.fit]}</span>
        <span className="rounded bg-muted px-2 py-0.5 text-muted-foreground">{SIZE_SAYS[note.size]}</span>
      </p>
      {note.advice && <p className="text-sm text-muted-foreground [overflow-wrap:anywhere]">{note.fit === "unclear" ? "You could ask: " : "Next step: "}{note.advice}</p>}
    </div>
  );
}

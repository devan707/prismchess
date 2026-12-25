import { useEffect, useRef, useState } from "react";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

interface Question {
  title: string;
  /** What happens on yes, and whether it can be undone. */
  line?: string;
  yes: string;
  no?: string;
  /** A box to type in, filled with this to start with. */
  field?: { label: string; value: string; optional?: boolean };
  /** Deletes, resigns, or anything else that can't be undone. */
  danger?: boolean;
}

type Answer = (yes: boolean, text: string) => void;
let show: ((q: Question, answer: Answer) => void) | null = null;

/** Asks before a step that can't be undone, in the game's own look:
 *  `if (!(await ask({ title: "Delete this game?", yes: "Delete", danger: true }))) return;` */
export function ask(q: Question): Promise<boolean> {
  return new Promise((resolve) => {
    if (show) show(q, (yes) => resolve(yes));
    else resolve(false);
  });
}

/** The same box with a line to type in. Gives back the text, or null when they cancel, or leave it empty where it is needed. */
export function askText(q: Question & { field: NonNullable<Question["field"]> }): Promise<string | null> {
  return new Promise((resolve) => {
    if (show) show(q, (yes, text) => resolve(yes && (text.trim() || q.field.optional) ? text.trim() : null));
    else resolve(null);
  });
}

/** Draws the question. Mounted once, in the root. */
export function AskHost() {
  const [q, setQ] = useState<Question | null>(null);
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const answer = useRef<Answer | null>(null);

  useEffect(() => {
    show = (next, resolve) => {
      answer.current?.(false, "");
      answer.current = resolve;
      setQ(next);
      setText(next.field?.value ?? "");
      setOpen(true);
    };
    return () => { show = null; };
  }, []);

  const done = (yes: boolean) => {
    answer.current?.(yes, text);
    answer.current = null;
    setOpen(false);
  };

  return (
    <AlertDialog open={open} onOpenChange={(o) => { if (!o) done(false); }}>
      {q && (
        <AlertDialogContent className="z-[110]">
          <AlertDialogHeader>
            <AlertDialogTitle>{q.title}</AlertDialogTitle>
            <AlertDialogDescription className={q.line ? undefined : "sr-only"}>{q.line ?? q.title}</AlertDialogDescription>
          </AlertDialogHeader>
          {q.field && (
            <form onSubmit={(e) => { e.preventDefault(); done(true); }}>
              <Label htmlFor="ask-field">{q.field.label}</Label>
              <Input id="ask-field" autoFocus value={text} onChange={(e) => setText(e.target.value)} />
            </form>
          )}
          <AlertDialogFooter>
            <AlertDialogCancel>{q.no ?? "Cancel"}</AlertDialogCancel>
            <AlertDialogAction variant={q.danger ? "destructive" : "default"} onClick={() => done(true)}>
              {q.yes}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      )}
    </AlertDialog>
  );
}

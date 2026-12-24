import { useEffect, useRef, useState } from "react";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { buttonVariants } from "@/components/ui/button";

interface Question {
  title: string;
  /** What happens on yes, and whether it can be undone. */
  line?: string;
  yes: string;
  no?: string;
  /** Deletes, resigns, or anything else that can't be undone. */
  danger?: boolean;
}

let show: ((q: Question, answer: (yes: boolean) => void) => void) | null = null;

/** Asks before a step that can't be undone, in the game's own look:
 *  `if (!(await ask({ title: "Delete this game?", yes: "Delete", danger: true }))) return;` */
export function ask(q: Question): Promise<boolean> {
  return new Promise((resolve) => {
    if (show) show(q, resolve);
    else resolve(false);
  });
}

/** Draws the question. Mounted once, in the root. */
export function AskHost() {
  const [q, setQ] = useState<Question | null>(null);
  const [open, setOpen] = useState(false);
  const answer = useRef<((yes: boolean) => void) | null>(null);

  useEffect(() => {
    show = (next, resolve) => {
      answer.current?.(false);
      answer.current = resolve;
      setQ(next);
      setOpen(true);
    };
    return () => { show = null; };
  }, []);

  const done = (yes: boolean) => {
    answer.current?.(yes);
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
          <AlertDialogFooter>
            <AlertDialogCancel>{q.no ?? "Cancel"}</AlertDialogCancel>
            <AlertDialogAction className={q.danger ? buttonVariants({ variant: "destructive" }) : undefined} onClick={() => done(true)}>
              {q.yes}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      )}
    </AlertDialog>
  );
}

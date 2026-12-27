import { Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { X } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { promptClosed, usePromptTurn } from "@/lib/prompt-turn";
import { dropSupportKeys, supportKeys } from "@/lib/support-device";
import { markSupportAnswersSeen, readSupportAnswers, type DeviceAnswer } from "@/lib/support.functions";
import { when } from "@/lib/when";

type Answered = DeviceAnswer & { key: string };

/** One look a minute is plenty: the frame is drawn again on every page. */
let last: { at: number; keys: string; answers: Promise<Answered[]> } | null = null;

async function look(keys: string[]): Promise<Answered[]> {
  const { items } = await readSupportAnswers({ data: { keys } });
  if (!items) return [];
  const gone = keys.filter((_, i) => !items[i]);
  if (gone.length) dropSupportKeys(gone);
  return items.flatMap((item, i) => (item?.answers.length ? [{ ...item, key: keys[i] }] : []));
}

/** Answers for messages sent from this device without an account. Null until we know. */
function useDeviceAnswers() {
  const [answers, setAnswers] = useState<Answered[] | null>(null);
  useEffect(() => {
    const keys = supportKeys();
    if (!keys.length) return setAnswers([]);
    const id = keys.join();
    if (last?.keys !== id || Date.now() - last.at > 60_000) last = { at: Date.now(), keys: id, answers: look(keys) };
    let alive = true;
    last.answers.then((a) => { if (alive) setAnswers(a); }, () => { last = null; if (alive) setAnswers([]); });
    return () => { alive = false; };
  }, []);
  const change = (next: Answered[]) => {
    setAnswers(next);
    last = { at: Date.now(), keys: supportKeys().join(), answers: Promise.resolve(next) };
  };
  return [answers, change] as const;
}

const isNew = (a: Answered) => a.answers.some((x) => !x.seen);
const CLOSED = "support:answerClosed";
const closedThisVisit = () => { try { return sessionStorage.getItem(CLOSED) === "1"; } catch { return false; } };

/** Says there is an answer, not what it says: someone else may be holding this device. */
export function DeviceAnswerCard() {
  const [answers, change] = useDeviceAnswers();
  const [open, setOpen] = useState(false);
  const [closed, setClosed] = useState(false);
  const fresh = !closed && !closedThisVisit() && !!answers?.some(isNew);
  const turn = usePromptTurn("answer", answers === null ? null : fresh || open);
  if (!turn || !answers) return null;
  return (
    <>
      <section aria-label="An answer to your message" className="prism-panel mb-3 flex items-center gap-2 rounded-xl border py-3 pl-4 pr-1">
        <p className="min-w-0 flex-1 text-sm font-medium">We answered a message sent from this device.</p>
        <Button size="sm" variant="secondary" className="min-h-11" onClick={() => setOpen(true)}>Read it</Button>
        <button
          type="button"
          aria-label="Close"
          onClick={() => {
            try { sessionStorage.setItem(CLOSED, "1"); } catch { /* storage blocked */ }
            setClosed(true);
            promptClosed("answer");
          }}
          className="flex h-11 w-10 shrink-0 cursor-pointer items-center justify-center text-muted-foreground hover:text-foreground"
        >
          <X className="h-4 w-4" />
        </button>
      </section>
      {open && <AnswersBox answers={answers.filter(isNew)} onClose={(left) => { setOpen(false); change(merge(answers, left)); promptClosed("answer"); }} />}
    </>
  );
}

/** On the Help page, where an answer can be read again for as long as it's kept. */
export function DeviceAnswerList() {
  const [answers, change] = useDeviceAnswers();
  const [open, setOpen] = useState(false);
  if (!answers?.length) return null;
  return (
    <div className="flex items-center justify-between gap-3 rounded-lg border border-primary/40 bg-primary/5 p-3">
      <p>{answers.length === 1 ? "We answered a message sent from this device." : `We answered ${answers.length} messages sent from this device.`}</p>
      <Button size="sm" variant="secondary" className="min-h-11 shrink-0" onClick={() => setOpen(true)}>Read</Button>
      {open && <AnswersBox answers={answers} onClose={(left) => { setOpen(false); change(merge(answers, left)); }} />}
    </div>
  );
}

/** The ones just read are seen now, or gone when they were removed. */
const merge = (all: Answered[], read: { shown: Answered[]; removed: boolean }) => {
  const keys = new Set(read.shown.map((a) => a.key));
  return all.flatMap((a) =>
    !keys.has(a.key) ? [a] : read.removed ? [] : [{ ...a, answers: a.answers.map((x) => ({ ...x, seen: true })) }]);
};

function AnswersBox({ answers, onClose }: { answers: Answered[]; onClose: (read: { shown: Answered[]; removed: boolean }) => void }) {
  // As it was when it opened.
  const [shown] = useState(answers);
  useEffect(() => {
    const ids = shown.flatMap((a) => a.answers.filter((x) => !x.seen).map((x) => x.id));
    if (ids.length) markSupportAnswersSeen({ data: { keys: shown.map((a) => a.key), ids } }).catch(() => {});
  }, [shown]);
  const close = () => onClose({ shown, removed: false });
  return (
    <Dialog open onOpenChange={(o) => { if (!o) close(); }}>
      <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="font-display">Our answer</DialogTitle>
          <DialogDescription className="sr-only">To a message sent from this device</DialogDescription>
        </DialogHeader>
        <ul className="space-y-5 text-sm">
          {shown.map((a) => (
            <li key={a.key} className="space-y-3">
              <div className="border-l-2 pl-3 text-muted-foreground">
                <p className="text-xs">You wrote</p>
                <p className="whitespace-pre-wrap break-words">{a.question}</p>
              </div>
              {a.answers.map((x) => (
                <div key={x.id}>
                  <p className="whitespace-pre-wrap break-words text-base">{x.body}</p>
                  <time dateTime={x.at} className="text-xs text-muted-foreground">{when(x.at)}</time>
                </div>
              ))}
            </li>
          ))}
        </ul>
        <DialogFooter className="gap-2 sm:gap-2">
          <Button onClick={close}>Done</Button>
          <Button asChild variant="outline"><Link to="/help" hash="contact" onClick={close}>Write back</Link></Button>
          <Button variant="ghost" onClick={() => { dropSupportKeys(shown.map((a) => a.key)); onClose({ shown, removed: true }); }}>
            Remove from this device
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

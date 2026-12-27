import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { HouseRulesLink } from "@/components/HouseRulesLink";
import { Check } from "@/components/icons";
import { PrismPicker } from "@/components/social/Prisms";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { animationsOn } from "@/fx/prefs";
import { draftFor, keepDraft } from "@/lib/after-sign-in";
import { did } from "@/lib/levels";
import { postKey, type Post } from "@/lib/post";
import { addComment, ratePost } from "@/lib/post.functions";
import { askAfter, NOTE_LENGTH, scoreOf, WHY, type Score, type Why } from "@/lib/rating";
import { canAct, setCounts } from "@/lib/social-store";

const problem = (e: unknown) => toast.error(e instanceof Error && e.message ? e.message : "That didn't work. Try again.");

/** One tap on the prisms, then one question that fits: a good game gets talked about where
 *  everyone can read it, and what went wrong goes only to whoever can fix it. */
export function RateGame({ post, rated, score, comments, maker, tapped, skip, onDone }: {
  post: Post;
  /** What they gave it before. */
  rated: number | null;
  score: Score | null;
  /** How many comments there are, or null while its maker has them off. */
  comments: number | null;
  /** Somebody made it who can read a private note. Our own games go to the team. */
  maker: boolean;
  /** Already tapped somewhere else: saved right away. */
  tapped?: number;
  /** Something waits behind this, so there's a way past it. */
  skip?: boolean;
  onDone?: () => void;
}) {
  const [prisms, setPrisms] = useState(rated ?? 0);
  const [now, setNow] = useState(score);
  const [step, setStep] = useState<"rate" | "ask" | "done">("rate");
  const [thanks, setThanks] = useState("");
  const [why, setWhy] = useState<Why | null>(null);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const saves = useRef(0);
  const top = useRef<HTMLDivElement>(null);
  const key = postKey(post);
  const ask = askAfter(prisms);
  const which = { kind: post.kind, id: post.id };

  const done = (words: string) => { setThanks(words); setStep("done"); onDone?.(); };

  const rate = async (n: number) => {
    if (!(await canAct("rate", post, n))) return;
    const was = prisms;
    const turn = ++saves.current;
    setPrisms(n);
    if (askAfter(n).quiet || comments !== null) {
      if (askAfter(n).quiet !== askAfter(was || n).quiet || step !== "ask") setText(askAfter(n).quiet ? "" : draftFor(key)?.text ?? "");
      setStep("ask");
    } else done("Thanks for rating it.");
    try {
      const s = await ratePost({ data: { post: which, prisms: n } });
      if (turn === saves.current) { setNow(s); setCounts(post, { score: s }); }
    } catch (e) {
      if (turn !== saves.current) return;
      setPrisms(was);
      setStep("rate");
      problem(e);
    }
  };
  // Tapped in the quest, or before signing in.
  const first = useRef(tapped);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { const n = first.current; first.current = undefined; if (n) void rate(n); }, []);

  // The question can be below the fold of the end box, so the rating moves up to make room.
  useEffect(() => { if (step === "ask") top.current?.scrollIntoView({ block: "start", behavior: animationsOn() ? "smooth" : "auto" }); }, [step, ask.quiet]);

  const write = (t: string) => { setText(t); if (!ask.quiet) keepDraft(key, { text: t }); };
  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    const body = text.trim();
    if (busy || (!body && !(ask.quiet && why))) return;
    setBusy(true);
    try {
      if (ask.quiet) {
        await ratePost({ data: { post: which, prisms, why, note: body } });
        done(maker ? "Thanks. Its maker can read that now." : "Thanks. We'll look into it.");
      } else {
        await addComment({ data: { post: which, body } });
        keepDraft(key, null);
        did("You commented");
        setCounts(post, { comments: (comments ?? 0) + 1 });
        done(maker ? "Posted. Its maker can read it now." : "Posted. Everyone can read it now.");
      }
    } catch (err) { problem(err); }
    finally { setBusy(false); }
  };

  const average = now && scoreOf(now);
  return (
    <div ref={top} className="scroll-mt-3 space-y-1.5">
      <p className="text-sm font-medium">{prisms ? `You gave it ${prisms} ${prisms === 1 ? "prism" : "prisms"}` : `How was ${post.name}?`}</p>
      <PrismPicker value={prisms} onPick={(n) => void rate(n)} name={post.name} disabled={busy} />
      {!!prisms && average && <p className="text-xs text-muted-foreground">Players give it {average} out of 5.</p>}
      {step === "rate" && !prisms && skip && (
        <Button variant="ghost" size="sm" className="min-h-11 text-muted-foreground" onClick={() => { setStep("done"); onDone?.(); }}>Skip</Button>
      )}
      {step === "done" && thanks && <p role="status" className="flex items-center justify-center gap-1.5 text-sm text-muted-foreground"><Check className="h-4 w-4" aria-hidden /> {thanks}</p>}
      {step === "ask" && (
        <form onSubmit={send} className="space-y-2 rounded-lg border p-3 text-left animate-in fade-in duration-300 motion-reduce:animate-none">
          <p id="rate-ask" className="text-sm font-medium">{ask.question}</p>
          {ask.quiet && (
            <div role="group" aria-labelledby="rate-ask" className="grid grid-cols-2 gap-1.5">
              {(Object.keys(WHY) as Why[]).map((w) => (
                <button key={w} type="button" aria-pressed={why === w} onClick={() => setWhy(why === w ? null : w)} className="pick px-2 leading-tight">{WHY[w]}</button>
              ))}
            </div>
          )}
          <Textarea
            value={text} onChange={(e) => write(e.target.value)} maxLength={ask.quiet ? NOTE_LENGTH : 1000} rows={2} readOnly={busy}
            aria-labelledby="rate-ask" placeholder={ask.hint} className="max-h-32 min-h-11 resize-none [field-sizing:content]"
          />
          <p className="text-xs text-muted-foreground">
            {ask.quiet
              ? `Only ${maker ? "its maker and the Prism Chess team" : "the Prism Chess team"} can read this.${maker ? " Your name isn't on it." : ""}`
              : !text.trim() ? "Anyone can read this."
              : <>Anyone can read this. Be kind, and leave out real names, schools, addresses and phone numbers. <HouseRulesLink /></>}
          </p>
          <div className="grid grid-cols-2 gap-2">
            <Button type="button" variant="ghost" className="min-h-11" onClick={() => done("")}>Not now</Button>
            <Button type="submit" variant="secondary" className="min-h-11" disabled={busy || (!text.trim() && !(ask.quiet && why))}>{ask.quiet ? "Send" : "Post it"}</Button>
          </div>
        </form>
      )}
    </div>
  );
}

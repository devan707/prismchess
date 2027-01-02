import { useEffect, useRef, useState, type ReactNode } from "react";
import { HouseRulesLink } from "@/components/HouseRulesLink";
import { Check } from "@/components/icons";
import { MomentClip } from "@/components/community/MomentClip";
import { forgetFeed } from "@/components/community/feed-store";
import { errorText } from "@/components/forum/parts";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import type { Moment } from "@/game/moments";
import type { Color, Design, GameState, Move } from "@/game/types";
import { did } from "@/lib/levels";
import { whyLine } from "@/lib/moment-words";
import { MOMENT_COMMENT, shareMoment } from "@/lib/moments.functions";
import { openShare } from "@/lib/social-store";

/** An awesome moment of a game that's over, ready to be shown again. */
export interface Shown {
  moment: Moment;
  design: Design;
  /** Up to the moment. */
  moves: Move[];
  from: number;
  side: Color;
  pieces: GameState["registry"];
}

/** The moment again, and one question. Yes asks for a few words and posts it. `onDone` gets the
 *  post's id, or null when they'd rather not. */
export function ShareMoment({ titleId, it, own, game, result, onDone }: {
  /** For a box that is named by its heading. */
  titleId?: string;
  it: Shown;
  /** A game that isn't shared: posting shows it to other players. */
  own: boolean;
  /** Where the finished game was saved. Null when that didn't work. */
  game: () => Promise<{ source: "solo" | "multiplayer"; id: string } | null>;
  /** How the game ended, where nothing else on the screen says so. */
  result?: ReactNode;
  onDone: (topicId: string | null) => void;
}) {
  const [step, setStep] = useState<"ask" | "write">("ask");
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const line = whyLine(it.moment.why, it.pieces);
  const words = useRef<HTMLTextAreaElement>(null);
  useEffect(() => { if (step === "write") words.current?.focus({ preventScroll: true }); }, [step]);

  const post = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setProblem(null);
    try {
      const which = await game();
      if (!which) throw new Error("This game couldn't be saved, so it can't be shared.");
      const { id } = await shareMoment({ data: { ...which, move: it.moment.ply, comment: text.trim() } });
      forgetFeed();
      did("You started a thread");
      onDone(id);
    } catch (err) {
      setProblem(errorText(err));
      setBusy(false);
    }
  };

  if (step === "write") {
    return (
      <form onSubmit={post} className="space-y-3 text-left">
        <div className="text-center">
          <h2 id={titleId} className="font-display text-xl font-bold">Share this moment</h2>
          <p className="text-sm text-muted-foreground">{line}</p>
        </div>
        <Textarea
          ref={words} value={text} onChange={(e) => setText(e.target.value)} maxLength={MOMENT_COMMENT} rows={3} readOnly={busy}
          aria-label="A short comment" placeholder="Say something about it, or leave this empty" className="max-h-32 min-h-20 resize-none"
        />
        <p className="text-xs text-muted-foreground">
          {own ? "Other players can see it, and play this game of yours." : "Anyone can see it."}
          {text.trim() && <> Be kind, and leave out real names, schools, addresses and phone numbers. <HouseRulesLink /></>}
        </p>
        {problem && <p role="alert" className="text-sm text-destructive">{problem}</p>}
        <div className="grid grid-cols-2 gap-2">
          <Button type="button" variant="ghost" className="min-h-11" disabled={busy} onClick={() => onDone(null)}>Not now</Button>
          <Button type="submit" className="min-h-11" disabled={busy}>{busy ? "Posting…" : "Post it"}</Button>
        </div>
      </form>
    );
  }
  return (
    <div className="space-y-3 text-center">
      <div>
        {result && <p className="text-sm text-muted-foreground">{result}</p>}
        <h2 id={titleId} className="font-display text-2xl font-bold">That was awesome!</h2>
        <p className="text-sm [overflow-wrap:anywhere]">{line}</p>
      </div>
      {/* As wide as it can be with the question still on the screen. */}
      <div className="mx-auto" style={{ maxWidth: `calc(max(11rem, 100svh - 21rem) * ${it.design.cols / it.design.rows})` }}>
        <MomentClip design={it.design} moves={it.moves} from={it.from} side={it.side} />
      </div>
      <p id="share-moment" className="text-sm font-medium">Share this moment to the feed?</p>
      <div role="group" aria-labelledby="share-moment" className="grid grid-cols-2 gap-2">
        <Button variant="outline" className="min-h-11" onClick={() => onDone(null)}>No</Button>
        <Button className="min-h-11" onClick={() => setStep("write")}>Yes</Button>
      </div>
    </div>
  );
}

/** Once it's posted: that it is, and a link to send. */
export function MomentShared({ topicId, title }: { topicId: string; title: string }) {
  return (
    <div className="flex items-center justify-between gap-2 rounded-lg border px-3 py-1 text-left">
      <p role="status" className="flex items-center gap-1.5 text-sm"><Check className="h-4 w-4 shrink-0" aria-hidden /> Your moment is in the feed.</p>
      <Button variant="ghost" size="sm" className="-mr-2 min-h-11 shrink-0" onClick={() => openShare({ name: title, path: `/forum/${topicId}`, text: `${title}. Watch it on Prism Chess` })}>Send it</Button>
    </div>
  );
}

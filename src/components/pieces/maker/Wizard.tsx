import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { useNavigate } from "@tanstack/react-router";
import cardUrl from "@/assets/wizard/card.webp";
import faceUrl from "@/assets/wizard/face.webp";
import { Send, ThumbsUp } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { someGameIdeas } from "@/game/game-ideas";
import { someIdeas, type Idea } from "@/game/ideas";
import type { Ask } from "@/game/talk";
import type { Turn } from "@/game/wizard-talk";
import type { ForMaker } from "./ToMaker";
import { carryWords, dropWords, isGameWish, isPieceWish, wordsFor } from "@/game/which-maker";
import { FIXES } from "@/lib/shards";
import { cn } from "@/lib/utils";

/** Three ideas, and never the three from the time before. */
function fresh<T extends { text: string }>(key: string, some: (n: number, last: string[]) => T[]): T[] {
  let last: string[] = [];
  try { last = JSON.parse(localStorage.getItem(key) ?? "[]") as string[]; } catch { /* the first time */ }
  const now = some(3, Array.isArray(last) ? last : []);
  try { localStorage.setItem(key, JSON.stringify(now.map((i) => i.text))); } catch { /* private mode */ }
  return now;
}
export const freshIdeas = (structure = false): Idea[] => (structure ? fresh("structure-ideas:last", (n, last) => someIdeas(n, last, Math.random, true)) : fresh("piece-ideas:last", someIdeas));
export const freshGameIdeas = () => fresh("game-ideas:last", someGameIdeas);

/** What he said last, and what was said to him. */
export interface Said {
  you?: string;
  title: string;
  line?: string;
  /** What he still asks, the first one now. */
  asks?: Ask<{ say: string }>[];
  /** What he asked before, and what they said. */
  log?: { q: string; a: string }[];
  /** What he couldn't do, in the player's words. They can send it on as a request. */
  missing?: string;
  /** What they want it to look like, when the gallery has nothing close. */
  draw?: string;
  /** What this is the answer to, and how many free tries are left when it isn't what they meant. */
  ask?: AskMade;
  /** They said it isn't, and what they say next puts it right. */
  fix?: AskMade;
  /** How many shards it took, once that's known. */
  took?: number;
  /** What they had asked for, when he gives up. */
  wish?: string;
}
/** What goes to the maker of the game, from what the Wizard just said. */
export const forMaker = (said: Said, first: string | undefined, made: unknown): ForMaker => {
  // What they said just now is what he can't do, not what they began with.
  const wish = said.fix?.wish ?? said.wish ?? said.you ?? first;
  return {
    kind: "wish", details: { wish, missing: said.missing, made },
    about: [wish && `Asked the Wizard for: ${wish}`, said.missing && said.missing !== wish && `He can't do yet: ${said.missing}`].filter(Boolean).join("\n"),
  };
};
export const SENT = "It's sent. The answer comes to your messages here.";
export interface AskMade { id: string; wish: string; left: number }

/** They tap "Not what I meant". */
export const whatsWrong = (ask: AskMade): Said => ({ title: "What did I get wrong?", line: "Tell me below. Putting it right is free.", fix: ask });
/** Both free tries went wrong too. */
export const givenUp = (ask: AskMade, back: number): Said => ({
  title: "I can't get this one right", missing: ask.wish,
  line: `${back ? `Your ${back} shards are back. ` : ""}You can ask for it to be added.`, wish: ask.wish,
});
export const FIX_FREE = "Putting this right is free.";
/** What the next free try is about, once he has answered. */
export const askMade = (id: string | undefined, wish: string, fix?: AskMade): AskMade | undefined => id ? { id, wish: fix ? `${fix.wish} (${wish})`.slice(0, 500) : wish, left: fix ? fix.left - 1 : FIXES.each } : undefined;

/** Under the ways to build it by hand: say what it should be, and the Wizard makes it. */
export function WizardCard({ makes, ideas, onWish, busy, said, price, seen, title = "What do you want to make?", line = "The Wizard makes it for you.", hint = "A piece that..." }: {
  makes: "piece" | "game"; ideas: { text: string }[]; onWish: (text: string) => void; busy: boolean; said: Said | null; price?: ReactNode; title?: string; line?: string; hint?: string;
  /** His picture is right above it already. */
  seen?: boolean;
}) {
  const navigate = useNavigate();
  const [text, setText] = useState("");
  /** It sounds like something for the other page. Asked before he starts, so it takes no shards. */
  const [other, setOther] = useState(false);
  const send = (e: FormEvent) => {
    e.preventDefault();
    const wish = text.trim();
    if (!wish || busy) return;
    const elsewhere = !ideas.some((i) => i.text === wish) && (makes === "piece" ? isGameWish(wish) : isPieceWish(wish));
    if (elsewhere && !other) return setOther(true);
    setOther(false);
    onWish(wish);
  };
  const go = () => {
    const to = makes === "piece" ? "game" : "piece";
    carryWords(to, text.trim());
    void navigate({ to: to === "game" ? "/create" : "/pieces/new" });
  };
  // What they said on the other page.
  useEffect(() => {
    const words = wordsFor(makes);
    if (!words) return;
    setText(words);
    // After the page itself has gone to its top.
    const t = setTimeout(() => { dropWords(makes); document.getElementById("wish")?.scrollIntoView({ block: "center", behavior: "smooth" }); }, 300);
    return () => clearTimeout(t);
  }, [makes]);
  return (
    <section className="prism-panel prism-edge rounded-xl border border-transparent p-3 sm:p-4">
      <div className="mb-3 flex items-center gap-3">
        {!seen && <img src={cardUrl} alt="The Wizard" width={92} height={92} className="h-[4.75rem] w-[4.75rem] shrink-0 rounded-lg min-[380px]:h-[5.75rem] min-[380px]:w-[5.75rem]" />}
        <div>
          <h2 className="font-display text-xl font-bold leading-tight min-[380px]:text-[1.35rem]">{title}</h2>
          <p className="mt-1 text-[0.95rem] text-muted-foreground">{line}</p>
        </div>
      </div>
      <form onSubmit={send} className="flex items-stretch gap-2">
        <Textarea
          id="wish"
          rows={2}
          maxLength={400}
          value={text}
          onChange={(e) => { setText(e.target.value); setOther(false); }}
          onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) send(e); }}
          aria-label={title}
          placeholder={hint}
          className="h-16 min-h-16 flex-1 resize-none text-base md:text-base"
        />
        <Button type="submit" disabled={busy || !text.trim()} className="h-auto px-4 text-base font-semibold disabled:opacity-70">{busy ? "Making…" : "Make it"}</Button>
      </form>
      {price && <div className="mt-1.5 text-xs tabular-nums text-muted-foreground">{price}</div>}
      {other ? (
        <div className="mt-3 space-y-2">
          <Speech said={{ title: makes === "piece" ? "That sounds like a whole game" : "That sounds like one piece", line: "Your words come along." }} />
          <div className="grid grid-cols-2 gap-2">
            <Button type="button" className="min-h-11" onClick={go}>{makes === "piece" ? "Go to games" : "Go to pieces"}</Button>
            <Button type="button" variant="outline" className="min-h-11" onClick={() => { setOther(false); onWish(text.trim()); }}>{makes === "piece" ? "No, a piece" : "No, a game"}</Button>
          </div>
        </div>
      ) : said && <div className="mt-3"><Speech said={said} /></div>}
      <h3 className="mt-3 font-sans text-sm font-medium tracking-normal text-muted-foreground">Need an idea? Tap one, then change it.</h3>
      <ul className="divide-y">
        {ideas.map((i) => (
          <li key={i.text}>
            <button
              type="button"
              onClick={() => { setText(i.text); setOther(false); document.getElementById("wish")?.focus(); }}
              className="block min-h-11 w-full cursor-pointer px-0.5 py-2 text-left text-[0.95rem] font-medium leading-snug hover:text-maker-word focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {i.text}
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Once there's a piece, he's one line: tell him what to change. */
export function WizardLine({ onWish, busy, price, asking, fixing }: { onWish: (text: string) => void; busy: boolean; price?: ReactNode; asking?: boolean; fixing?: boolean }) {
  const [text, setText] = useState("");
  const send = (e: FormEvent) => { e.preventDefault(); if (!text.trim() || busy) return; onWish(text.trim()); setText(""); };
  return (
    <form onSubmit={send} className="flex flex-wrap gap-x-2 gap-y-1.5">
      <label className="relative block flex-1">
        <img src={faceUrl} alt="" className="absolute left-1.5 top-1/2 h-9 w-9 -translate-y-1/2 rounded-full bg-piece-tile object-contain p-0.5" />
        <Input id="tell-wizard" value={text} onChange={(e) => setText(e.target.value)} maxLength={400} autoComplete="off" aria-label={fixing ? "What he got wrong" : asking ? "Say it in your own words" : "Tell the Wizard what to change, or ask him something"} placeholder={fixing ? "It should..." : asking ? "Or say it in your own words" : "Change it, or ask me something"} className="h-12 pl-[3.25rem] text-base md:text-base" />
      </label>
      <Button type="submit" variant="outline" size="icon" className="h-12 w-12" aria-label="Send" disabled={busy || !text.trim()}><Send /></Button>
      {price && <div className="w-full text-xs tabular-nums text-muted-foreground">{price}</div>}
    </form>
  );
}

/** What he says about it in one or two short lines, and then what he asks: one question at a time, with
 *  answers to tap. Whatever isn't among them goes in the box below. */
export function Speech({ said, earlier, onAnswer, onEnough, onUndo, onDraw, onAsk, asked, onWrong, onRight }: {
  said: Said; /** What was said before, the newest last. */ earlier?: Turn[]; onAnswer?: (answer: number) => void; onEnough?: () => void; onUndo?: () => void;
  onDraw?: () => void;
  /** Sends what's missing on. `asked` is what's said once they did. */
  onAsk?: () => void; asked?: string;
  /** It isn't what they meant. */
  onWrong?: (ask: AskMade) => void;
  /** It is, and a tap says so. */
  onRight?: (ask: AskMade) => void;
}) {
  const [right, setRight] = useState<string | null>(null);
  const now = onAnswer && said.asks?.[0];
  const [all, setAll] = useState(false);
  // The last one is what's shown below, unless he has said something else since.
  const turns = (earlier ?? []).filter((t) => t.he), last = turns.at(-1)?.you.replace(/…$/, ""), old = said.you && last && (said.you.startsWith(last) || last.endsWith(said.you)) ? turns.slice(0, -1) : turns;
  const more = !!((said.missing && onAsk) || (said.draw && onDraw));
  const question = now && <p className={cn("text-base font-semibold leading-snug", more ? "pt-1" : "mt-1")}>{now.q}</p>;
  return (
    <div className="space-y-2">
      {old.length > 0 && (
        <div className="space-y-1.5 border-b pb-2 text-sm text-muted-foreground">
          {old.length > 1 && !all && <button type="button" onClick={() => setAll(true)} className="act -my-1 -ml-2 underline underline-offset-4">Show earlier</button>}
          {(all ? old : old.slice(-1)).map((t, i) => (
            <div key={i}>
              <p>You: {t.you}</p>
              <p className={cn("text-foreground/75", !all && "line-clamp-2")}>Wizard: {t.he}</p>
            </div>
          ))}
        </div>
      )}
      {said.log && (
        <ul className="space-y-0.5 text-sm text-muted-foreground">
          {said.log.map((x, i) => <li key={i}>{x.q} <span className="font-medium text-foreground/85">{x.a}</span></li>)}
        </ul>
      )}
      {said.you && !said.log && <p className="text-sm text-muted-foreground">You: {said.you}</p>}
      <div className="flex items-start gap-2.5">
        <img src={faceUrl} alt="The Wizard" className="h-10 w-10 shrink-0 rounded-full bg-piece-tile object-contain p-0.5" />
        <div role="status" className="min-w-0 pt-0.5">
          {said.title && <p className="font-display text-base font-bold leading-snug">{said.title}</p>}
          {said.line && <p className="mt-0.5 text-[0.95rem] leading-snug text-foreground/85">{said.line}</p>}
          {said.took && <p className="mt-0.5 text-sm tabular-nums text-muted-foreground">It took {said.took} shards.</p>}
          {!more && question}
        </div>
        {onUndo && <button type="button" onClick={onUndo} className="act -my-1 ml-auto shrink-0 underline underline-offset-4">Undo</button>}
      </div>
      {more && (
        <div className="flex flex-wrap items-center gap-2 pl-[3.125rem]">
          {said.draw && onDraw && <Button type="button" data-then={`draw:${said.draw}`} variant="outline" className="min-h-11" onClick={onDraw}>Draw it for me</Button>}
          {said.missing && onAsk && (asked ? <p className="text-sm text-muted-foreground">{asked}</p> : <Button type="button" variant="outline" className="min-h-11" onClick={onAsk}>Ask for it to be added</Button>)}
        </div>
      )}
      {said.fix && onAsk && (
        <p className="pl-[3.125rem] text-sm text-muted-foreground">{asked ?? <>Still not right? <button type="button" className="act -mx-1 px-1 underline underline-offset-4" onClick={onAsk}>Send it to the maker</button></>}</p>
      )}
      {said.ask && onWrong && (
        <div className="-my-1 ml-[2.5rem] flex items-center gap-1">
          {onRight && (
            <button type="button" aria-label="He got it right" title="He got it right" aria-pressed={right === said.ask.id} className="act w-11 justify-center px-0 aria-pressed:text-foreground" onClick={() => { if (right !== said.ask!.id) { setRight(said.ask!.id); onRight(said.ask!); } }}>
              <ThumbsUp className={cn("h-[1.15rem] w-[1.15rem]", right === said.ask.id && "fill-current")} aria-hidden />
            </button>
          )}
          {right === said.ask.id ? <span role="status" className="text-sm text-muted-foreground">Glad it fits.</span>
            : <button type="button" data-then={`wrong:${said.ask.id}:${said.ask.wish}`} className="act underline underline-offset-4" onClick={() => onWrong(said.ask!)}>Not what I meant</button>}
        </div>
      )}
      {now && (
        <div className="space-y-1 sm:pl-[3.125rem]">
          {/* What he can't do has its own button, so the question starts a new part under it. */}
          {more && question}
          <div role="group" aria-label={now.q} className="grid grid-cols-2 gap-2">
            {now.answers.map((a, i) => (
              <button key={`${said.log?.length ?? 0}:${i}`} type="button" data-then={`say:${i}`} className="pick min-h-12 flex-col gap-0 px-2.5 text-[0.95rem] leading-tight" onClick={() => onAnswer(i)}>
                <span className="font-semibold text-foreground">{a.say}</span>
                {i === now.pick && <span className="text-xs font-normal">My pick</span>}
              </button>
            ))}
          </div>
          <div className="flex items-center justify-between">
            <button type="button" data-then={`say:${now.pick}`} className="act underline underline-offset-4" onClick={() => onAnswer(now.pick)}>You pick</button>
            {onEnough && <button type="button" data-then="tell" className="act underline underline-offset-4" onClick={onEnough}>That's enough questions</button>}
          </div>
        </div>
      )}
    </div>
  );
}

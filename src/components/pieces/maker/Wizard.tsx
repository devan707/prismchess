import { useState, type FormEvent, type ReactNode } from "react";
import cardUrl from "@/assets/wizard/card.webp";
import faceUrl from "@/assets/wizard/face.webp";
import { Send } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { someGameIdeas } from "@/game/game-ideas";
import { someIdeas, type Idea } from "@/game/ideas";
import { partOf, type Line } from "@/game/sentences";

/** Three ideas, and never the three from the time before. */
function fresh<T extends { text: string }>(key: string, some: (n: number, last: string[]) => T[]): T[] {
  let last: string[] = [];
  try { last = JSON.parse(localStorage.getItem(key) ?? "[]") as string[]; } catch { /* the first time */ }
  const now = some(3, Array.isArray(last) ? last : []);
  try { localStorage.setItem(key, JSON.stringify(now.map((i) => i.text))); } catch { /* private mode */ }
  return now;
}
export const freshIdeas = (): Idea[] => fresh("piece-ideas:last", someIdeas);
export const freshGameIdeas = () => fresh("game-ideas:last", someGameIdeas);

/** What he said last, and what was said to him. */
export interface Said {
  you?: string;
  title: string;
  line?: string;
  /** The one thing he asks: a word of a sentence, and what it could be. */
  ask?: { line: number; part: string; values: string[] };
  /** What he couldn't do, in the player's words. They can send it on as a request. */
  missing?: string;
  /** What they want it to look like, when the gallery has nothing close. */
  draw?: string;
}

/** Under the ways to build it by hand: say what it should be, and the Wizard makes it. */
export function WizardCard({ ideas, onWish, busy, said, price, title = "What do you want to make?", line = "The Wizard makes it for you.", hint = "A piece that..." }: {
  ideas: { text: string }[]; onWish: (text: string) => void; busy: boolean; said: Said | null; price?: ReactNode; title?: string; line?: string; hint?: string;
}) {
  const [text, setText] = useState("");
  const send = (e: FormEvent) => { e.preventDefault(); if (text.trim() && !busy) onWish(text.trim()); };
  return (
    <section className="prism-panel prism-edge rounded-xl border border-transparent p-3 sm:p-4">
      <div className="mb-3 flex items-center gap-3">
        <img src={cardUrl} alt="The Wizard" width={92} height={92} className="h-[4.75rem] w-[4.75rem] shrink-0 rounded-lg min-[380px]:h-[5.75rem] min-[380px]:w-[5.75rem]" />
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
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) send(e); }}
          aria-label={title}
          placeholder={hint}
          className="h-16 min-h-16 flex-1 resize-none text-base md:text-base"
        />
        <Button type="submit" disabled={busy || !text.trim()} className="h-auto px-4 text-base font-semibold disabled:opacity-70">{busy ? "Making…" : "Make it"}</Button>
      </form>
      {price && <div className="mt-1.5 text-xs tabular-nums text-muted-foreground">{price}</div>}
      {said && <div className="mt-3"><Speech said={said} /></div>}
      <h3 className="mt-3 font-sans text-sm font-medium tracking-normal text-muted-foreground">Need an idea? Tap one, then change it.</h3>
      <ul className="divide-y">
        {ideas.map((i) => (
          <li key={i.text}>
            <button
              type="button"
              onClick={() => { setText(i.text); document.getElementById("wish")?.focus(); }}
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
export function WizardLine({ onWish, busy, price }: { onWish: (text: string) => void; busy: boolean; price?: ReactNode }) {
  const [text, setText] = useState("");
  const send = (e: FormEvent) => { e.preventDefault(); if (!text.trim() || busy) return; onWish(text.trim()); setText(""); };
  return (
    <form onSubmit={send} className="flex flex-wrap gap-x-2 gap-y-1.5">
      <label className="relative block flex-1">
        <img src={faceUrl} alt="" className="absolute left-1.5 top-1/2 h-9 w-9 -translate-y-1/2 rounded-full bg-piece-tile object-contain p-0.5" />
        <Input id="tell-wizard" value={text} onChange={(e) => setText(e.target.value)} maxLength={400} autoComplete="off" aria-label="Tell the Wizard what to change" placeholder="Tell the Wizard what to change" className="h-12 pl-[3.25rem] text-base md:text-base" />
      </label>
      <Button type="submit" variant="outline" size="icon" className="h-12 w-12" aria-label="Send" disabled={busy || !text.trim()}><Send /></Button>
      {price && <div className="w-full text-xs tabular-nums text-muted-foreground">{price}</div>}
    </form>
  );
}

/** What he says about it, in one or two short lines. */
export function Speech({ said, lines, onAnswer, onUndo, onDraw, onAsk, asked }: {
  said: Said; lines?: Line[]; onAnswer?: (line: number, part: string, value: string) => void; onUndo?: () => void;
  onDraw?: () => void;
  /** Sends what's missing on. `asked` is what's said once they did. */
  onAsk?: () => void; asked?: string;
}) {
  const l = said.ask && lines?.[said.ask.line], info = l && partOf(l, said.ask!.part);
  return (
    <div role="status" className="space-y-2">
      {said.you && <p className="text-sm text-muted-foreground">You: {said.you}</p>}
      <div className="flex items-start gap-2.5">
        <img src={faceUrl} alt="The Wizard" className="h-10 w-10 shrink-0 rounded-full bg-piece-tile object-contain p-0.5" />
        <div className="min-w-0 pt-0.5">
          <p className="font-display text-base font-bold leading-snug">{said.title}</p>
          {said.line && <p className="mt-0.5 text-[0.95rem] leading-snug text-foreground/85">{said.line}</p>}
        </div>
        {onUndo && <button type="button" onClick={onUndo} className="act -my-1 ml-auto shrink-0 underline underline-offset-4">Undo</button>}
      </div>
      {((said.missing && onAsk) || (said.draw && onDraw)) && (
        <div className="flex flex-wrap items-center gap-2 pl-[3.125rem]">
          {said.draw && onDraw && <Button type="button" variant="outline" className="min-h-11" onClick={onDraw}>Draw it for me</Button>}
          {said.missing && onAsk && (asked ? <p className="text-sm text-muted-foreground">{asked}</p> : <Button type="button" variant="outline" className="min-h-11" onClick={onAsk}>Ask for it to be added</Button>)}
        </div>
      )}
      {info?.options && onAnswer && (
        <div role="group" aria-label={said.line ?? said.title} className="flex flex-wrap gap-2 pl-[3.125rem]">
          {said.ask!.values.map((v) => {
            const x = info.options!.find((o) => o.value === v);
            return x && <button key={v} type="button" className="pick" aria-pressed={l!.v[said.ask!.part] === v} onClick={() => onAnswer(said.ask!.line, said.ask!.part, v)}>{x.label}</button>;
          })}
        </div>
      )}
    </div>
  );
}

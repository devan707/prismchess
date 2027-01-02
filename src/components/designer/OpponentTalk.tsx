import { useServerFn } from "@tanstack/react-start";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { Pencil, Send } from "@/components/icons";
import { OpponentFace } from "@/components/play/OpponentFace";
import { Shards } from "@/components/levels/Shards";
import { usePaid } from "@/components/pieces/maker/Paid";
import { OpponentPicture } from "./OpponentPicture";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { piecesFor } from "@/game/ai/coach-facts";
import { cleanName, NAME_MOST, STYLE_WORDS_MOST, styleCalled, STYLES, type PlayStyle, type Talked } from "@/game/ai/style";
import { styleInWords } from "@/game/ai/training";
import type { Design } from "@/game/types";
import { styleInWords as askStyle } from "@/lib/opponent.functions";
import { SHARDS } from "@/lib/shards";

const KEY = "menagerie.ai.talk.v1:";
/** What was said about this opponent. It stays on this device. */
function readTalk(id: string): Talked[] {
  try {
    const x: unknown = JSON.parse(localStorage.getItem(KEY + id) ?? "[]");
    return Array.isArray(x) ? x.filter((t): t is Talked => typeof t?.you === "string" && typeof t?.it === "string").slice(-20) : [];
  } catch { return []; }
}
function keepTalk(id: string, talk: Talked[]): void {
  try { localStorage.setItem(KEY + id, JSON.stringify(talk.slice(-20))); } catch { /* no room: it still plays that way */ }
}

const bubble = "max-w-[85%] rounded-xl px-3 py-2 text-sm [overflow-wrap:anywhere]";

/** Its name and how it plays: a tap for one of our styles, or a chat to make it just right. */
export function OpponentTalk({ id, name, face, level, style, design, onName, onFace, onStyle }: {
  id: string; name?: string; face?: string; onFace: (face: string) => void; level: number; style: PlayStyle | null; design: Design; onName: (name: string | undefined) => void; onStyle: (style: PlayStyle) => void;
}) {
  const ask = useServerFn(askStyle);
  const shop = usePaid(SHARDS.training, "You can tell your opponent how to play, in your own words.");
  const [picking, setPicking] = useState(false);
  const [naming, setNaming] = useState<string | null>(null);
  const [talk, setTalk] = useState<Talked[]>([]);
  const [words, setWords] = useState("");
  const [saying, setSaying] = useState<string | null>(null);
  const [wrong, setWrong] = useState<string | null>(null);
  const list = useRef<HTMLDivElement>(null);
  const called = name ?? "Your opponent", on = style?.id ?? "even";
  useEffect(() => setTalk(readTalk(id)), [id]);
  // Only the list moves, never the page around it.
  useEffect(() => { const l = list.current; if (l) l.scrollTop = l.scrollHeight; }, [talk, saying]);

  const keepName = (e?: FormEvent) => {
    e?.preventDefault();
    if (naming === null) return;
    const next = cleanName(naming);
    setNaming(null);
    if (next !== name) onName(next);
  };
  const send = async () => {
    const say = words.trim();
    if (saying !== null || say.length < 3 || shop.short || !shop.begin()) return;
    setSaying(say); setWords(""); setWrong(null);
    try {
      const res = await ask({ data: { words: say, pieces: piecesFor(design), name, now: style ? { ...style } : null, before: talk.slice(-4) } });
      if (res.chest) shop.setChest(res.chest);
      if (res.ok) {
        const all = [...talk, { you: say, it: res.style.says ?? "It plays that way now." }];
        setTalk(all); keepTalk(id, all); onStyle(res.style);
      } else { setWrong(res.error); setWords(say); }
    } catch {
      setWrong("That didn't go through. Try again."); setWords(say);
    } finally {
      setSaying(null);
    }
  };

  return (
    <section className="space-y-3">
      {naming === null ? (
        <div className="flex items-center justify-between gap-2">
          <button type="button" aria-label="Change its picture" aria-expanded={picking} onClick={() => setPicking(!picking)} className="relative h-16 w-16 shrink-0 cursor-pointer rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
            <OpponentFace face={face} />
            <span aria-hidden className="absolute -bottom-0.5 -right-0.5 flex h-6 w-6 items-center justify-center rounded-full border bg-background"><Pencil className="h-3 w-3" /></span>
          </button>
          <h3 className="min-w-0 flex-1 font-display text-xl font-bold [overflow-wrap:anywhere]">{called}</h3>
          <div className="flex shrink-0 items-center gap-2">
            {level > 0 && <span className="text-sm text-muted-foreground">Level {level + 1}</span>}
            <Button variant="outline" onClick={() => setNaming(name ?? "")}><Pencil /> {name ? "Rename" : "Name it"}</Button>
          </div>
        </div>
      ) : (
        <form onSubmit={keepName} className="flex items-end gap-2">
          <div className="min-w-0 flex-1 space-y-1.5">
            <label htmlFor="opponent-name" className="block text-sm font-medium">Name your opponent</label>
            <Input id="opponent-name" autoFocus value={naming} onChange={(e) => setNaming(e.target.value)} maxLength={NAME_MOST} autoComplete="off" placeholder="Grimble" className="h-11 text-base md:text-base" />
          </div>
          <Button type="submit" className="h-11">Save</Button>
        </form>
      )}
      {picking && <OpponentPicture id={id} name={name} face={face} onFace={(f) => { onFace(f); setPicking(false); }} />}

      <div className="space-y-2">
        <h4 className="title-card">How it plays</h4>
        <div className="grid grid-cols-2 gap-1.5" role="group" aria-label="How it plays">
          {STYLES.map((s) => (
            <button key={s.id} type="button" aria-pressed={on === s.id} disabled={saying !== null} onClick={() => onStyle(styleCalled(s.id))} className="pick px-2">{s.name}</button>
          ))}
        </div>
        <p className="text-sm text-muted-foreground" aria-live="polite">{styleInWords(style ?? styleCalled("even"))}</p>
      </div>

      <div className="prism-panel space-y-3 rounded-xl border p-3">
        {(talk.length > 0 || saying) && (
          <div ref={list} role="log" aria-label={`Chat with ${called}`} className="max-h-60 space-y-2 overflow-y-auto overscroll-contain">
            {talk.map((t, i) => (
              <div key={i} className="space-y-2">
                <div className="flex justify-end"><p className={`${bubble} bg-primary text-primary-foreground`}>{t.you}</p></div>
                <p className={`${bubble} w-fit bg-muted`}>{t.it}</p>
              </div>
            ))}
            {saying && <div className="flex justify-end"><p className={`${bubble} bg-primary text-primary-foreground`}>{saying}</p></div>}
            {saying && <p role="status" className={`${bubble} w-fit bg-muted text-muted-foreground motion-safe:animate-pulse`}>Thinking it over…</p>}
          </div>
        )}
        <form onSubmit={(e) => { e.preventDefault(); void send(); }} className="space-y-2">
          <label htmlFor="opponent-words" className="block text-sm font-medium">{talk.length ? "What should change?" : "Or tell it how to play"}</label>
          <Textarea id="opponent-words" rows={1} value={words} onChange={(e) => setWords(e.target.value)} maxLength={STYLE_WORDS_MOST}
            placeholder={talk.length ? "Braver with your Queen" : "Attack early, but keep your Queen safe"} className="max-h-32 min-h-11 resize-none text-base [field-sizing:content] md:text-base"
            onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); void send(); } }} />
          {wrong && <p role="alert" className="text-sm text-destructive">{wrong}</p>}
          <Button type="submit" variant="outline" className="h-11 w-full" disabled={saying !== null || words.trim().length < 3 || shop.short}>
            <Send /> Send <Shards n={SHARDS.training} takes />
          </Button>
          <p className="text-xs text-muted-foreground">{shop.note} It changes how it likes to play, not every single move.</p>
          {shop.more}
        </form>
      </div>
      {shop.sheet}
    </section>
  );
}

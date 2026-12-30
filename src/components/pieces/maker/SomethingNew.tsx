import { useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { Line } from "@/game/sentences";
import { pictureWish } from "@/game/spell-extras";
import type { Spell } from "@/game/wish";
import { supabase } from "@/integrations/supabase/client";
import { helpNotNow, SHARDS, type Chest } from "@/lib/shards";
import { NEW_A_DAY, onlyLooks, sameLines, whatsNew, type NewAnswer, type Offer } from "@/lib/something-new";
import { askForNew, keepOffer, notWhatIMeant, payForNew, undoNew } from "@/lib/something-new.functions";

interface PieceNow { name: string; structure: boolean; lines: Line[]; fx?: unknown }
type State =
  | { at: "box" }
  | { at: "busy"; text: string }
  | { at: "offer"; text: string; spell: Spell; missing?: string; base: Line[]; problem?: string; paying?: boolean }
  | { at: "added"; paid: string; lines: Line[] }
  /** Something to read. With `about` they can still say that it isn't what they meant. */
  | { at: "note"; title: string; line?: string; about?: { text: string; offered: string } };

interface Props {
  piece: PieceNow;
  guest: boolean | null | undefined;
  setChest: (c: Chest) => void;
  /** They need an account first. Their words come back with them. */
  onGate: (text: string) => void;
  /** Puts it on the piece, and gives back the way to take it off again. */
  onAdd: (spell: Spell) => () => void;
  /** It's about the picture, which has its own place. */
  onLook: (what: string) => void;
}

/** "Ask for something new": they type an idea and send it. Asking costs nothing. If the game can do it they
 *  see what they'd get, and only then a price. If it can't, we have their request and they're done. */
export function useSomethingNew({ piece, guest, setChest, onGate, onAdd, onLook }: Props) {
  const navigate = useNavigate();
  const ask = useServerFn(askForNew), pay = useServerFn(payForNew), takeBack = useServerFn(undoNew), notThat = useServerFn(notWhatIMeant), keep = useServerFn(keepOffer);
  const [text, setText] = useState("");
  const [state, setState] = useState<State>({ at: "box" });
  const undo = useRef<(() => void) | null>(null);
  /** Saved while we were still looking: the answer finds them wherever they are by then. */
  const saved = useRef<string | null>(null);
  const here = useRef(true);
  useEffect(() => { here.current = true; return () => { here.current = false; }; }, []);

  // An answer can be taller than the box was, and its buttons shouldn't hide under the tabs.
  useEffect(() => { if (state.at !== "box") requestAnimationFrame(() => document.getElementById("something-new")?.scrollIntoView({ block: "nearest", behavior: "smooth" })); }, [state.at]);

  const as = ({ name, structure, lines, fx }: PieceNow) => ({ structure, lines, ...(name.trim() ? { name: name.trim().slice(0, 60) } : {}), ...(fx ? { fx } : {}) }) as never;

  /** The piece is saved, so an offer goes under their bell, and says hello right away as well. */
  const later = async (pieceId: string, words: string, res: NewAnswer, base: PieceNow) => {
    if (res.is === "limit") { toast(`You've sent ${NEW_A_DAY} ideas today`, { description: `Your piece is saved. Send "${words.slice(0, 80)}" again tomorrow.` }); return; }
    if (res.is !== "can") return;
    const kept = await keep({ data: { pieceId, text: words, spell: res.spell as never, base: base.lines as never, ...(res.missing ? { missing: res.missing.slice(0, 400) } : {}) } }).catch(() => null);
    if (kept) toast("We can make that!", { description: `"${words.slice(0, 80)}", for your ${base.name}.`, duration: 12_000, action: { label: "See it", onClick: () => void navigate({ to: kept.link as never }) } });
  };

  const send = async (words = text.trim()) => {
    if (words.length < 3 || state.at === "busy") return;
    if (guest === true) { onGate(words); return; }
    const look = pictureWish(words);
    if (look !== null) { setText(""); onLook(look); return; }
    const base = piece;
    saved.current = null;
    setState({ at: "busy", text: words });
    let res: NewAnswer;
    try {
      res = await ask({ data: { text: words, was: as(base) } });
    } catch {
      if (!here.current) { toast.error("Your idea didn't send. Try again later."); return; }
      setText(words);
      setState({ at: "box" });
      toast.error("That didn't send. Try again.");
      return;
    }
    if (saved.current || !here.current) { if (saved.current) await later(saved.current, words, res, base); return; }
    setText(res.is === "limit" ? words : "");
    setState(res.is === "can" ? { at: "offer", text: words, spell: res.spell, missing: res.missing, base: base.lines }
      : res.is === "sent" ? { at: "note", title: res.cant ? "We can't do that yet, but we got your request." : "We got your request.", line: "We'll write to you when there's news." }
      : res.is === "same" ? { at: "note", title: "Your piece already does that.", about: { text: words, offered: "Nothing, because the piece seems to do it already." } }
      : res.is === "says" ? { at: "note", title: res.say, about: { text: words, offered: `Only an answer: ${res.say}` } }
      : { at: "note", title: `You've sent ${NEW_A_DAY} ideas today.`, line: "Send this one tomorrow." });
  };

  const add = async () => {
    if (state.at !== "offer") return;
    // It was made for the piece as it was then.
    if (!sameLines(piece.lines, state.base)) { setText(state.text); setState({ at: "box" }); toast("Your piece has changed since then", { description: "Send your idea again and we'll look at it with the new piece." }); return; }
    const { spell } = state;
    setState({ ...state, paying: true, problem: undefined });
    try {
      const { id, chest: now } = await pay({});
      setChest(now);
      if (!id) { setState({ ...state, problem: helpNotNow(SHARDS.ask, now) }); return; }
      undo.current = onAdd(spell);
      setState({ at: "added", paid: id, lines: spell.lines });
    } catch {
      setState({ ...state, problem: "That didn't work. Try again." });
    }
  };
  const undoIt = async () => {
    if (state.at !== "added") return;
    undo.current?.();
    const { paid } = state;
    setState({ at: "note", title: "It's off again." });
    const got = await takeBack({ data: { id: paid } }).catch(() => null);
    if (got) { setChest(got.chest); if (got.back) setState((s) => (s.at === "note" ? { ...s, line: `Your ${got.back} shards are back.` } : s)); }
  };
  const wrong = async (about: { text: string; offered: string }) => {
    setState({ at: "busy", text: about.text });
    const { ok } = await notThat({ data: { text: about.text, offered: about.offered.slice(0, 600), was: as(piece) } }).catch(() => ({ ok: false }));
    if (ok) setState({ at: "note", title: "We got your request.", line: "Someone will look at what you meant. We'll write to you." });
    else { setText(about.text); setState({ at: "box" }); toast.error("That didn't send. Try again later."); }
  };

  /** Called with the saved piece. An idea that's still in the box goes along, as it always did. True when one did. */
  const afterSave = (pieceId: string): boolean => {
    if (state.at === "busy") { saved.current = pieceId; return true; }
    const words = text.trim(), base = piece;
    if (words.length < 3) return false;
    setText("");
    void ask({ data: { text: words, was: as(base), pieceId } }).then((res) => later(pieceId, words, res, base), () => { toast.error("Your piece is saved, but your idea didn't send."); });
    return true;
  };

  /** From the notice under their bell. */
  const open = async (id: string): Promise<boolean> => {
    const { data } = await supabase.from("notifications").select("metadata").eq("id", id).maybeSingle();
    const offer = (data?.metadata as { offer?: Offer } | null)?.offer;
    if (!offer?.spell?.lines || !Array.isArray(offer.base)) return false;
    if (sameLines(piece.lines, offer.base)) setState({ at: "offer", ...offer });
    // Already on it, or the piece has moved on.
    else if (sameLines(piece.lines, offer.spell.lines)) return false;
    else { setText(offer.text); setState({ at: "box" }); toast("Your piece has changed since then", { description: "Send your idea again and we'll look at it with the new piece." }); }
    return true;
  };

  const again = <button type="button" className="act -ml-2 underline underline-offset-4" onClick={() => setState({ at: "box" })}>Ask for something else</button>;
  const notMeant = (about: { text: string; offered: string }) => <button type="button" className="act -ml-2 underline underline-offset-4" onClick={() => void wrong(about)}>Not what you meant? Send it to us</button>;
  const card = (children: ReactNode) => <div role="status" className="space-y-3 rounded-lg border p-3 text-sm">{children}</div>;
  let inside: ReactNode;
  if (state.at === "box") inside = (
    <>
      <Textarea id="piece-wish" value={text} onChange={(e) => setText(e.target.value)} maxLength={400} rows={3} placeholder="It attacks with a swarm of bees." />
      <Button type="button" variant="outline" className="h-11" disabled={text.trim().length < 3} onClick={() => void send()}>Send</Button>
    </>
  );
  else if (state.at === "busy") inside = card(<><p className="text-muted-foreground [overflow-wrap:anywhere]">{state.text}</p><p>One moment, we&rsquo;re looking into it…</p></>);
  else if (state.at === "note") inside = card(<><div><p className="font-semibold">{state.title}</p>{state.line && <p className="mt-0.5 text-muted-foreground">{state.line}</p>}</div><div className="flex flex-col items-start">{state.about && notMeant(state.about)}{again}</div></>);
  else if (state.at === "added") inside = card(
    <>
      <p className="font-semibold">Done! Save your piece to keep it.</p>
      <div className="flex flex-col items-start">
        {/* Once they've changed more, there's no one step to take back. */}
        {sameLines(piece.lines, state.lines) && <button type="button" className="act -ml-2 underline underline-offset-4" onClick={() => void undoIt()}>Undo</button>}
        {again}
      </div>
    </>
  );
  else {
    const looks = onlyLooks(state.spell, state.base, piece.fx), gets = whatsNew(state.spell, state.base, piece.fx, piece.name.trim() || undefined);
    inside = card(
      <>
        <p className="text-muted-foreground [overflow-wrap:anywhere]">{state.text}</p>
        <div>
          <p className="font-display text-base font-bold">{looks ? "You can change how it looks." : state.missing ? "We can make part of that." : "We can make that!"}</p>
          {gets.map((g) => <p key={g} className="mt-1 text-[0.95rem] leading-snug">{g}</p>)}
          {state.missing && <p className="mt-1 text-muted-foreground">Not possible yet: {state.missing.replace(/[.\s]+$/, "")}. We got your request for that.</p>}
        </div>
        {looks ? <Button type="button" className="h-11" onClick={() => { const what = state.spell.draw ?? ""; setState({ at: "box" }); onLook(what); }}>Pick a look</Button> : (
          <div className="space-y-2">
            <p className="font-semibold">Add it to your piece for {SHARDS.ask} shards?</p>
            <div className="flex flex-wrap gap-2">
              <Button type="button" className="h-11" disabled={state.paying} onClick={() => void add()}>{state.paying ? "One moment…" : "Add it"}</Button>
              <Button type="button" variant="outline" className="h-11" disabled={state.paying} onClick={() => setState({ at: "box" })}>No thanks</Button>
            </div>
            {state.problem && <p role="alert" className="text-destructive">{state.problem}</p>}
          </div>
        )}
        {!state.paying && notMeant({ text: state.text, offered: gets.join(" ") || "A new look." })}
      </>
    );
  }
  return {
    send, open, afterSave, setText,
    box: (
      <div id="something-new" className="scroll-mb-28 space-y-2 lg:scroll-mb-8">
        {state.at === "box" ? <Label htmlFor="piece-wish">Ask for something new</Label> : <p className="text-sm font-medium">Ask for something new</p>}
        {inside}
      </div>
    ),
  };
}

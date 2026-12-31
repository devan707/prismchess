import { useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { Line } from "@/game/sentences";
import { pictureWish } from "@/game/spell-extras";
import type { Spell } from "@/game/wish";
import { supabase } from "@/integrations/supabase/client";
import { helpNotNow, SHARDS, type Chest } from "@/lib/shards";
import { ASK_NEW_ABILITY, BACK_TO_CARDS, GAME_ALREADY_HAS, NEW_A_DAY, keptNewRequest, onlyLooks, sameLines, whatsNew, type NewAnswer, type Offer } from "@/lib/something-new";
import { answerNew, askForNew, keepOffer, notWhatIMeant, payForNew, undoNew, unseenNew } from "@/lib/something-new.functions";

const GOT = { title: "We got your request." }, NEWS = "We'll write to you when there's news.";

interface PieceNow { name: string; structure: boolean; lines: Line[]; fx?: unknown }
/** What they can say it isn't. `offer` is the piece we'd have made, and after one question (`asked`) we don't ask again. */
interface About { text: string; offered: string; offer?: { structure: boolean; lines: Line[] }; asked?: boolean }
type State =
  | { at: "box" }
  | { at: "busy"; text: string }
  | { at: "ask"; text: string; id: string; q: string; options: string[]; offer?: About["offer"]; /** They'd rather write it. */ own?: boolean }
  | { at: "offer"; text: string; spell: Spell; missing?: string; base: Line[]; asked?: boolean; problem?: string; paying?: boolean }
  | { at: "added"; paid: string; lines: Line[] }
  /** Something to read. With `about` they can still say that it isn't what they meant. */
  | { at: "note"; title: string; line?: string; about?: About }
  /** They asked for a new ability, and the game already has it. */
  | { at: "known" };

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
  /** Asking for an ability the game does not already have. A known one sends them back. */
  onlyNew?: boolean;
  onCards?: () => void;
  onWizard?: () => void;
  wizardWords?: string;
}

/** "Ask for something new": they type an idea and send it. Asking costs nothing. If the game can do it they
 *  see what they'd get, and only then a price. If it can't, we have their request and they're done. */
export function useSomethingNew({ piece, guest, setChest, onGate, onAdd, onLook, onlyNew, onCards, onWizard, wizardWords }: Props) {
  const navigate = useNavigate();
  const ask = useServerFn(askForNew), pay = useServerFn(payForNew), takeBack = useServerFn(undoNew), notThat = useServerFn(notWhatIMeant), keep = useServerFn(keepOffer), answer = useServerFn(answerNew), unseen = useServerFn(unseenNew);
  const [text, setText] = useState("");
  /** Their own answer to a question. */
  const [mine, setMine] = useState("");
  const [state, setState] = useState<State>({ at: "box" });
  const undo = useRef<(() => void) | null>(null);
  /** Saved while we were still looking: the answer finds them wherever they are by then. */
  const saved = useRef<string | null>(null);
  const pending = useRef<Promise<NewAnswer | null> | null>(null);
  const here = useRef(true);
  const questionId = onlyNew ? "ability-question" : "new-question";
  useEffect(() => { here.current = true; return () => { here.current = false; }; }, []);

  // An answer can be taller than the box was, and its buttons shouldn't hide under the tabs.
  useEffect(() => { if (state.at !== "box") requestAnimationFrame(() => document.getElementById(onlyNew ? "ability-new" : "something-new")?.scrollIntoView({ block: "nearest", behavior: "smooth" })); }, [state.at, onlyNew]);

  const as = ({ name, structure, lines, fx }: PieceNow) => ({ structure, lines, ...(name.trim() ? { name: name.trim().slice(0, 60) } : {}), ...(fx ? { fx } : {}) }) as never;

  /** The piece is saved, so an offer goes under their bell, and says hello right away as well. */
  const later = async (pieceId: string, words: string, res: NewAnswer, base: PieceNow) => {
    if (res.is === "limit") { toast(`You've sent ${NEW_A_DAY} ideas today`, { description: `Your piece is saved. Send "${words.slice(0, 80)}" again tomorrow.` }); return; }
    if (res.is === "ask") { await unseen({ data: { id: res.id } }).catch(() => undefined); return; }
    if (res.is === "known" || (onlyNew && (res.is === "can" || res.is === "same"))) {
      toast(GAME_ALREADY_HAS, { description: "Pick it from the cards, or ask the Wizard." });
      if (here.current) setState({ at: "known" });
      return;
    }
    if (res.is !== "can") return;
    const kept = await keep({ data: { pieceId, text: words, spell: res.spell as never, base: base.lines as never, ...(res.missing ? { missing: res.missing.slice(0, 400) } : {}) } }).catch(() => null);
    if (kept) toast("We can make that!", { description: `"${words.slice(0, 80)}", for your ${base.name}.`, duration: 12_000, action: { label: "See it", onClick: () => void navigate({ to: kept.link as never }) } });
  };

  /** Shows what came of it, or keeps it for later when they've gone on. `again` is where they are when it didn't send. */
  const look = async (words: string, run: () => Promise<NewAnswer>, again: () => void, { offer, asked }: { offer?: About["offer"]; asked?: boolean } = {}) => {
    const base = piece;
    saved.current = null;
    setState({ at: "busy", text: words });
    let finish: (res: NewAnswer | null) => void = () => undefined;
    pending.current = new Promise((resolve) => { finish = resolve; });
    let res: NewAnswer;
    try {
      res = await run();
    } catch {
      finish(null);
      if (!here.current) { toast.error("Your idea didn't send. Try again later."); return; }
      again();
      toast.error("That didn't send. Try again.");
      return;
    }
    finish(res);
    if (saved.current) { await later(saved.current, words, res, base); return; }
    if (!here.current) { if (res.is === "ask") await unseen({ data: { id: res.id } }).catch(() => undefined); return; }
    setText(res.is === "limit" ? words : "");
    setMine("");
    setState(res.is === "known" || (onlyNew && (res.is === "can" || res.is === "same")) ? { at: "known" }
      : res.is === "can" ? { at: "offer", text: words, spell: res.spell, missing: res.missing, base: base.lines, asked }
      : res.is === "ask" ? { at: "ask", text: words, id: res.id, q: res.q, options: res.options, offer }
      : res.is === "sent" ? { at: "note", ...(res.cant ? { title: "We can't do that yet, but we got your request." } : GOT), line: NEWS }
      : res.is === "same" ? { at: "note", title: "Your piece already does that.", about: { text: words, offered: "Nothing, because the piece seems to do it already.", asked } }
      : res.is === "says" ? { at: "note", title: res.say, about: { text: words, offered: `Only an answer: ${res.say}`, asked } }
      : { at: "note", title: `You've sent ${NEW_A_DAY} ideas today.`, line: "Send this one tomorrow." });
  };

  const send = async (words = text.trim()) => {
    if (words.length < 3 || state.at === "busy") return;
    if (guest === true) { onGate(words); return; }
    const picture = pictureWish(words);
    if (picture !== null && !onlyNew) { setText(""); onLook(picture); return; }
    await look(words, () => ask({ data: { text: words, was: as(piece), ...(onlyNew ? { onlyNew: true } : {}) } }), () => { setText(words); setState({ at: "box" }); });
  };
  const replyTo = (q: Extract<State, { at: "ask" }>, said: string, was: PieceNow) =>
    answer({ data: { id: q.id, answer: said.slice(0, 200), was: as(was), ...(q.offer ? { offer: q.offer as never } : {}) } });
  const reply = async (said: string) => {
    if (state.at !== "ask" || !said.trim()) return;
    const q = state;
    await look(q.text, () => replyTo(q, said.trim(), piece), () => setState(q), { asked: true });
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
  const wrong = async (about: About) => {
    const from = state;
    await look(about.text, () => notThat({ data: { text: about.text, offered: about.offered.slice(0, 600), was: as(piece), ...(about.asked ? { asked: true } : {}), ...(onlyNew ? { onlyNew: true } : {}) } }), () => setState(from), { offer: about.offer });
  };

  /** Called with the saved piece. An idea that's still in the box goes along, as it always did. True when a request was kept. */
  const afterSave = async (pieceId: string): Promise<boolean> => {
    const kept = (res: NewAnswer) => keptNewRequest(res, onlyNew);
    if (state.at === "busy") {
      saved.current = pieceId;
      if (!onlyNew) return true;
      const res = await pending.current;
      return !!res && kept(res);
    }
    const base = piece;
    if (state.at === "ask") {
      // We have the idea already. An answer they were still writing goes along.
      const q = state, said = mine.trim();
      setState({ at: "box" });
      if (!said) return true;
      if (!onlyNew) { void replyTo(q, said, base).then((res) => later(pieceId, q.text, res, base), () => undefined); return true; }
      try {
        const res = await replyTo(q, said, base);
        await later(pieceId, q.text, res, base);
        return kept(res);
      } catch { return true; }
    }
    const words = text.trim();
    if (words.length < 3) return false;
    setText("");
    if (!onlyNew) {
      void ask({ data: { text: words, was: as(base), pieceId } }).then((res) => later(pieceId, words, res, base), () => { toast.error("Your piece is saved, but your idea didn't send."); });
      return true;
    }
    try {
      const res = await ask({ data: { text: words, was: as(base), pieceId, onlyNew: true } });
      await later(pieceId, words, res, base);
      return kept(res);
    } catch {
      toast.error("Your piece is saved, but your idea didn't send.");
      return false;
    }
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
  const notMeant = (about: About) => <button type="button" className="act -ml-2 underline underline-offset-4" onClick={() => void wrong(about)}>{about.asked ? <>Not what you meant? Send it to us</> : <>Not what you meant?</>}</button>;
  const card = (children: ReactNode) => <div role="status" className="space-y-3 rounded-lg border p-3 text-sm">{children}</div>;
  let inside: ReactNode;
  if (state.at === "box") inside = (
    <>
      <Textarea id={onlyNew ? "ability-wish" : "piece-wish"} value={text} onChange={(e) => setText(e.target.value)} maxLength={400} rows={3} placeholder="It attacks with a swarm of bees." />
      <Button type="button" variant="outline" className="h-11" disabled={text.trim().length < 3} onClick={() => void send()}>Send</Button>
    </>
  );
  else if (state.at === "busy") inside = card(<><p className="text-muted-foreground [overflow-wrap:anywhere]">{state.text}</p><p>One moment, we&rsquo;re looking into it…</p></>);
  else if (state.at === "ask") {
    const q = state, own = q.own || !q.options.length;
    inside = card(
      <>
        <p className="text-muted-foreground [overflow-wrap:anywhere]">{q.text}</p>
        <p id={questionId} className="text-[0.95rem] font-semibold leading-snug">{q.q}</p>
        {!own ? (
          <div className="flex flex-wrap gap-2" role="group" aria-labelledby={questionId}>
            {q.options.map((o) => <Button key={o} type="button" variant="outline" className="h-auto min-h-11 whitespace-normal py-2 text-left" onClick={() => void reply(o)}>{o}</Button>)}
            <Button type="button" variant="outline" className="h-11" onClick={() => setState({ ...q, own: true })}>Something else</Button>
          </div>
        ) : (
          <div className="flex gap-2">
            <Input autoFocus={q.own} aria-labelledby={questionId} value={mine} maxLength={200} onChange={(e) => setMine(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter" && !e.nativeEvent.isComposing) { e.preventDefault(); void reply(mine); } }} />
            <Button type="button" variant="outline" className="h-11 shrink-0" disabled={!mine.trim()} onClick={() => void reply(mine)}>Send</Button>
          </div>
        )}
        {/* We have the idea, with or without an answer. */}
        <button type="button" className="act -ml-2 underline underline-offset-4" onClick={() => { setMine(""); setState({ at: "note", ...GOT, line: NEWS }); }}>Skip</button>
      </>
    );
  }
  else if (state.at === "known") inside = card(
    <>
      <p className="font-semibold">{GAME_ALREADY_HAS}</p>
      <div className="flex flex-col items-start">
        {onCards && <button type="button" className="act -ml-2 underline underline-offset-4" onClick={() => { setState({ at: "box" }); onCards(); }}>{BACK_TO_CARDS}</button>}
        {onWizard && wizardWords && <button type="button" className="act -ml-2 underline underline-offset-4" onClick={() => { setState({ at: "box" }); onWizard(); }}>{wizardWords}</button>}
      </div>
    </>
  );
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
        {!state.paying && notMeant({ text: state.text, offered: gets.join(" ") || "A new look.", asked: state.asked, ...(looks ? {} : { offer: { structure: state.spell.structure, lines: state.spell.lines } }) })}
      </>
    );
  }
  return {
    send, open, afterSave, setText,
    box: (
      <div id={onlyNew ? "ability-new" : "something-new"} className="scroll-mb-28 space-y-2 lg:scroll-mb-24">
        {state.at === "box" ? <Label htmlFor={onlyNew ? "ability-wish" : "piece-wish"}>{onlyNew ? ASK_NEW_ABILITY : "Ask for something new"}</Label> : <p className="text-sm font-medium">{onlyNew ? ASK_NEW_ABILITY : "Ask for something new"}</p>}
        {inside}
      </div>
    ),
  };
}

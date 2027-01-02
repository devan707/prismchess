import { useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from "react";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import cardUrl from "@/assets/wizard/card.webp";
import faceUrl from "@/assets/wizard/face.webp";
import { ArtEditor, type EditedArt } from "@/components/art/ArtEditor";
import { Sparkles } from "@/components/icons";
import { LookPickerDialog, lookReference } from "@/components/looks/LookPicker";
import { MoreShards } from "@/components/levels/MoreShards";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { beforeDrawing, changeDrawing, drawBlack, drawPiece } from "@/lib/chest.functions";
import { drawnAs, drawnChoices, FIRST_LOOK, sealOf, styleOf, type DrawAsk, type DrawingLook } from "@/lib/drawing-looks";
import { contentBox, drawView, openDrawing, pictureUrlAsJpeg, standView } from "@/lib/image-edit";
import { inChest, SHARDS, type Chest } from "@/lib/shards";
import { Shards } from "@/components/levels/Shards";
import { useLooks } from "@/looks/context";
import type { PieceLook } from "@/looks/types";
import { KeepStyle, StylePicker } from "./Styles";
import { LikeThis } from "./LikeThis";
import { NotWhatIMeant } from "./NotWhatIMeant";
import { SHORT, ShardsLeft } from "./ShardsLeft";
import { usePaidDrawing } from "./usePaidDrawing";

/** A drawing in the size and place it gets on the board, without what's behind it. */
async function onBoard(url: string, black?: boolean): Promise<string> {
  const src = await openDrawing(url, 400), box = contentBox(src.getContext("2d")!.getImageData(0, 0, src.width, src.height));
  if (!box) return src.toDataURL();
  const out = document.createElement("canvas");
  out.width = out.height = 300;
  drawView(out, src, standView(src, box), { edge: black });
  return out.toDataURL();
}
function Cut({ url, black }: { url: string; black?: boolean }) {
  const [src, setSrc] = useState("");
  useEffect(() => {
    let on = true;
    void onBoard(url, black).catch(() => url).then((x) => { if (on) setSrc(x); });
    return () => { on = false; };
  }, [url, black]);
  return src ? <img src={src} alt="" className="max-h-full max-w-full object-contain" /> : null;
}

/** When the picture says it all. */
const LIKE_IT = "Like the picture I sent";

/** The first thing on "Pick a look": say what it looks like, get two pictures, and take one into the editor. */
export function Drawing({ words, about, fresh, startFrom, made, onMade, piece, busy, onBusy, chest, onChest, onDone, onAccount }: {
  /** What the player asked the Wizard to draw, or nothing yet. */
  words: string;
  /** The piece itself. He has to know what "it" is. */
  about: { name: string; wish?: string };
  /** It has a look already and gets another one, so they say what. */
  fresh?: boolean;
  /** A ready-made look handed in from the library to customize. */
  startFrom?: { look: PieceLook; seq: number } | null;
  /** The pictures he made last. The page keeps them, so closing this doesn't lose what was paid for. */
  made: string[];
  onMade: (pictures: string[]) => void;
  /** Which piece they're for, so they're still there after leaving the page. */
  piece: string | null;
  /** He's drawing. The page knows too, so closing this and opening it again can't pay twice. */
  busy: boolean;
  onBusy: (on: boolean) => void;
  chest: Chest | null;
  onChest: (chest: Chest) => void;
  onDone: (art: EditedArt) => void;
  /** It needs an account first. */
  onAccount: (text: string) => void;
}) {
  const draw = useServerFn(drawPiece), black = useServerFn(drawBlack), before = useServerFn(beforeDrawing), change = useServerFn(changeDrawing);
  const [text, setText] = useState(words || (fresh ? "" : about.name.trim()));
  const [look, setLook] = useState<DrawingLook>(FIRST_LOOK);
  /** The one they tapped. With a Black one it goes by that, because a White one can have two of those. */
  const [mine, setMine] = useState<string | null>(null);
  const [wish, setWish] = useState("");
  /** Pictures they show him: one for a new drawing, and one for what should change. */
  const [like, setLike] = useState<string | null>(null), [wishLike, setWishLike] = useState<string | null>(null);
  const [likeName, setLikeName] = useState<string | null>(null);
  const [pickingLook, setPickingLook] = useState(false);
  const { set: pieceSet } = useLooks();
  const askInput = useRef<HTMLInputElement>(null);
  /** What he asks when he can't tell what it looks like. */
  const [question, setQuestion] = useState<DrawAsk | null>(null);
  const [thinking, setThinking] = useState(false);
  /** There are pictures, and they want two new ones. */
  const [again, setAgain] = useState(false);
  /** They're saying what's wrong with the last one. */
  const [wrong, setWrong] = useState(false);
  const top = useRef<HTMLElement>(null);
  const toTop = () => requestAnimationFrame(() => top.current?.scrollIntoView({ block: "start", behavior: "smooth" }));
  const [source, setSource] = useState<{ white: HTMLCanvasElement; black?: HTMLCanvasElement } | null>(null);
  const choices = useMemo(() => drawnChoices(made), [made]);
  const picked = choices.find((c) => (c.black ?? c.url) === mine);
  /** It's a White one, and there's no Black one yet. */
  const alone = !!picked && !picked.black && drawnAs(picked.url) === "white";
  const none = !!chest && inChest(chest) < SHARDS.drawing;

  const { redraw, pay, free } = usePaidDrawing({ keep: piece, onMade, onBusy, onChest, onAccount: () => onAccount(text.trim()) });
  const called = about.name.trim(), wait = busy || thinking;
  const startWithLook = async (chosen: PieceLook) => {
    const ref = lookReference(chosen, pieceSet);
    if (!ref) { toast.error("We couldn't open that look."); return; }
    try {
      const jpeg = await pictureUrlAsJpeg(ref.src, 512);
      setLike(jpeg);
      setLikeName(ref.name);
      setMine(null);
      setQuestion(null);
      setAgain(true);
      setText((cur) => (cur.trim().toLowerCase() === called.toLowerCase() ? "" : cur));
      toTop();
      requestAnimationFrame(() => askInput.current?.focus({ preventScroll: true }));
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "We couldn't open that look.");
    }
  };
  useEffect(() => {
    if (startFrom) void startWithLook(startFrom.look);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [startFrom?.seq]);
  const thePiece = () => ({ name: called.slice(0, 60), wish: about.wish?.trim().slice(0, 400) });
  /** `sure`: he asked already, or they'd rather he just draws. */
  const go = async (words: string, sure = false) => {
    if (wait || none || words.length < 2) return;
    // A picture says what it is better than an answer would.
    if (!sure && !like) {
      setThinking(true);
      const ask = await before({ data: { text: words, piece: thePiece() } }).catch(() => null);
      setThinking(false);
      if (ask) return setQuestion(ask);
    }
    toTop();
    const job = { is: "piece" as const, text: words, look, piece: thePiece() };
    if (await pay(job, (id) => draw({ data: { text: words, id, ...look, piece: job.piece, ...(like ? { like } : {}) } }))) { setMine(null); setQuestion(null); setAgain(false); toTop(); }
  };
  /** Their answer says what it is, and whatever they had said about it stays. */
  const answer = (a: string) => {
    const more = text.trim(), words = (more && more.toLowerCase() !== called.toLowerCase() ? `${a}, ${more}` : a).slice(0, 200);
    setText(words);
    void go(words, true);
  };
  const take = async (url: string, twin?: string) => {
    try {
      const [first, second] = await Promise.all([openDrawing(url), twin ? openDrawing(twin) : undefined]);
      setSource({ white: first, ...(second ? { black: second } : {}) });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "We couldn't open that picture.");
    }
  };
  /** The same figure for Black. The White one is kept with it. */
  const goBlack = async () => {
    if (busy || none || !picked) return;
    const got = await pay({ is: "black", of: sealOf(picked.url) ?? "" }, (id) => black({ data: { white: picked.url, id } }), [picked.url]);
    if (got) { setMine(got[0]); void take(picked.url, got[0]); }
  };
  /** The same one with something different about it. It's picked right away, and the one before stays. */
  const goChange = async (e: FormEvent) => {
    e.preventDefault();
    const text = wish.trim() || (wishLike ? LIKE_IT : "");
    if (busy || none || !picked || text.length < 2) return;
    const got = await pay({ is: "change", text, of: sealOf(picked.url) ?? "" }, (id) => change({ data: { picture: picked.url, text, id, ...(wishLike ? { like: wishLike } : {}) } }), [picked.url, ...(picked.black ? [picked.black] : [])]);
    if (got) { setMine(got[0]); setWish(""); toTop(); }
  };
  /** The last one once more for free, made from the same picture as before. Without that picture he can't. */
  const job = redraw?.job, from = job && "of" in job ? made.find((u) => sealOf(u) === job.of) : undefined;
  const canAgain = job?.is === "piece" || !!from, saying = wrong && canAgain;
  const goAgain = async (what: string) => {
    if (busy || !job || !redraw) return;
    const more = { id: redraw.id, again: { id: redraw.id, wrong: what } };
    toTop();
    const got = job.is === "piece" ? await free(() => draw({ data: { text: job.text, ...job.look, piece: job.piece, ...more, ...(like ? { like } : {}) } }))
      : !from ? null
      : job.is === "black" ? await free(() => black({ data: { white: from, ...more } }), [from])
      : job.is === "change" ? await free(() => change({ data: { picture: from, text: job.text, ...more, ...(wishLike ? { like: wishLike } : {}) } }), [from])
      : null;
    if (got) { setMine(job.is === "piece" ? null : got[0]); setWrong(false); toTop(); }
  };

  return (
    <section ref={top} className="prism-panel prism-edge scroll-mt-16 space-y-3 rounded-xl border border-transparent p-3 sm:p-4" id="have-it-drawn">
      <div className="flex items-center gap-3">
        <img src={choices.length ? faceUrl : cardUrl} alt="The Wizard" className={choices.length ? "h-11 w-11 shrink-0 rounded-full bg-piece-tile object-contain p-0.5" : "h-[4.5rem] w-[4.5rem] shrink-0 rounded-lg"} />
        <div>
          <h2 className="font-display text-xl font-bold leading-tight">{busy ? "He's drawing" : choices.length ? (choices.length > 1 ? "Which one do you like?" : "Do you like it?") : "The Wizard draws it"}</h2>
          <p className="mt-0.5 text-[0.95rem] leading-snug text-muted-foreground">{busy ? "Give him a moment." : choices.length ? "Tap a picture." : look.colors === "sides" ? `You get two in White. Black to match takes ${SHARDS.drawing} more.` : fresh ? "Say what it should be. You get two pictures." : `You get two pictures of your ${called || "piece"}.`}</p>
        </div>
      </div>
      {busy && (
        <div className="grid grid-cols-2 gap-2" aria-hidden>
          {[0, 1].map((i) => <div key={i} className="grid aspect-square animate-pulse place-items-center rounded-md bg-piece-tile motion-reduce:animate-none"><Sparkles className="h-8 w-8 text-white/60" /></div>)}
        </div>
      )}
      {choices.length > 0 && !busy && (
        <div className="grid grid-cols-2 gap-2">
          {choices.map(({ url, black: twin }, i) => (
            <button key={url.slice(0, 160) + i} type="button" aria-pressed={mine === (twin ?? url)} onClick={() => { setMine(mine === (twin ?? url) ? null : twin ?? url); setWrong(false); }}
              aria-label={`Picture ${i + 1}${twin ? ", White and Black" : ""}`} className="pick aspect-square p-2">
              <span className="flex size-full items-center justify-center rounded-sm bg-piece-tile p-2">
                <span className={twin ? "w-[62%] shrink-0" : "contents"}><Cut url={url} /></span>
                {twin && <span className="-ml-[24%] w-[62%] shrink-0"><Cut url={twin} black /></span>}
              </span>
            </button>
          ))}
        </div>
      )}
      {picked && !busy && !saying && (
        <div className="space-y-2">
          {alone ? (
            <>
              <Button type="button" className="h-[3.25rem] w-full text-base font-bold" disabled={none} onClick={() => void goBlack()}>
                <Sparkles /> {none ? SHORT : <>Draw it in Black <Shards n={SHARDS.drawing} takes /></>}
              </Button>
              <button type="button" className="act mx-auto flex underline underline-offset-4" onClick={() => void take(picked.url)}>Use this one for both sides</button>
            </>
          ) : (
            <Button type="button" className="h-[3.25rem] w-full text-base font-bold" onClick={() => void take(picked.url, picked.black)}>{picked.black ? "Use these two" : "Use this one"}</Button>
          )}
          <form onSubmit={(e) => void goChange(e)} className="space-y-2 pt-1">
            <label htmlFor="change-drawing" className="block text-sm font-medium">Almost right? Say what to change.</label>
            <Input id="change-drawing" value={wish} onChange={(e) => setWish(e.target.value)} maxLength={200} autoComplete="off" placeholder={styleOf(picked.url) ? "Give it a cape and bigger horns" : "Give it a red cape"} className="h-12 text-base md:text-base" />
            <LikeThis value={wishLike} onChange={setWishLike} />
            <Button type="submit" variant="outline" className="h-12 w-full text-[0.95rem] font-semibold" disabled={none || (!wishLike && wish.trim().length < 2)}>
              <Sparkles /> {none ? SHORT : <>Change it <Shards n={SHARDS.drawing} takes /></>}
            </Button>
          </form>
        </div>
      )}
      {picked && !busy && !saying && !look.saved && <KeepStyle key={picked.url.slice(-60)} picture={picked.url} colors={look.colors} onKept={(s) => setLook(s)} />}
      {choices.length > 0 && !again && (
        <div className={busy ? "hidden" : "flex flex-wrap justify-center gap-x-6"}>
          {canAgain && <NotWhatIMeant key={redraw?.id} open={wrong} onOpen={setWrong} onAgain={(what) => void goAgain(what)} placeholder="It's missing its wings" />}
          {!saying && <button type="button" className="act underline underline-offset-4" onClick={() => { setMine(null); setAgain(true); }}>Draw two new ones</button>}
        </div>
      )}
      {(!choices.length || again) && !busy && (
        <form onSubmit={(e) => { e.preventDefault(); void go(text.trim() || (like ? LIKE_IT : ""), !!question); }} className="space-y-3">
          <div className="space-y-1.5">
            <label htmlFor="what-to-draw" className="block text-sm font-medium">{likeName ? `How should we change ${likeName}?` : "What should it look like?"}</label>
            <Input ref={askInput} id="what-to-draw" value={text} onChange={(e) => setText(e.target.value)} maxLength={200} autoComplete="off" placeholder={likeName ? "Give it armor, wings, or a crown" : "A dragon made of glass"} className="h-12 text-base md:text-base" />
            <LikeThis value={like} label={likeName} onChange={(v) => { setLike(v); if (!v) setLikeName(null); }} onPickLook={() => setPickingLook(true)} />
          </div>
          {question ? (
            <div className="space-y-2" role="group" aria-label={question.q}>
              <div className="flex items-center gap-2.5" role="status">
                <img src={faceUrl} alt="The Wizard" className="h-10 w-10 shrink-0 rounded-full bg-piece-tile object-contain p-0.5" />
                <p className="text-base font-semibold leading-snug">{question.q}</p>
              </div>
              <div className="grid gap-2">
                {question.a.map((a) => <button key={a} type="button" className="pick min-h-12 text-[0.95rem] font-semibold text-foreground" onClick={() => answer(a)}>{a}</button>)}
              </div>
              <p className="text-center text-sm text-muted-foreground">Tap one, or say it in the box. It takes {SHARDS.drawing} shards.</p>
            </div>
          ) : <StylePicker look={look} onChange={setLook} />}
          <Button type="submit" variant={question ? "outline" : "default"} className="h-[3.25rem] w-full text-base font-bold" disabled={wait || none || (!like && text.trim().length < 2)}>
            <Sparkles /> {thinking ? "Thinking…" : none ? SHORT : question ? "Just draw it" : <>Draw it <Shards n={SHARDS.drawing} takes /></>}
          </Button>
        </form>
      )}
      {!busy && <ShardsLeft chest={chest} none={none} />}
      {chest && none && <MoreShards chest={chest} />}
      {source && <ArtEditor drawn kind="piece" source={source.white} black={source.black} onClose={() => setSource(null)} onDone={(art) => { setSource(null); onDone(art); }} />}
      <LookPickerDialog open={pickingLook} onOpenChange={setPickingLook} title="Start from the library" value={null} onChange={(chosen) => { setPickingLook(false); void startWithLook(chosen); }} />
    </section>
  );
}

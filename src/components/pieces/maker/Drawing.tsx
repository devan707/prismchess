import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from "react";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { ArtEditor, type EditedArt } from "@/components/art/ArtEditor";
import { Sparkles } from "@/components/icons";
import { MoreShards } from "@/components/levels/MoreShards";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { changeDrawing, drawBlack, drawPiece } from "@/lib/chest.functions";
import { drawnAs, drawnChoices, FIRST_LOOK, HUES, STYLES, type DrawingLook } from "@/lib/drawing-looks";
import { contentBox, drawView, openDrawing, standView } from "@/lib/image-edit";
import { inChest, SHARDS, type Chest } from "@/lib/shards";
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

/** One of a few, with one picked already. */
function Pick({ on, onPick, children }: { on: boolean; onPick: () => void; children: ReactNode }) {
  return <button type="button" aria-pressed={on} onClick={onPick} className="pick grow whitespace-nowrap">{children}</button>;
}

/** What a player may choose before he draws. Nobody has to: the first of each is picked. */
function Looks({ look, onChange }: { look: DrawingLook; onChange: (look: DrawingLook) => void }) {
  const hue = HUES.find((h) => h.id === look.colors);
  return (
    <>
      <div className="space-y-1.5 pt-1" role="group" aria-label="Colors">
        <p aria-hidden className="text-sm text-muted-foreground">Colors</p>
        <div className="flex flex-wrap gap-2">
          <Pick on={look.colors === "own"} onPick={() => onChange({ ...look, colors: "own" })}>Its own</Pick>
          <Pick on={!!hue} onPick={() => hue || onChange({ ...look, colors: "blue" })}>One color</Pick>
          <Pick on={look.colors === "sides"} onPick={() => onChange({ ...look, colors: "sides" })}>White and Black</Pick>
        </div>
        {hue && (
          <div className="flex justify-between" role="group" aria-label="Which color">
            {HUES.map((h) => (
              <button key={h.id} type="button" aria-label={h.id} aria-pressed={h === hue} onClick={() => onChange({ ...look, colors: h.id })}
                className="grid h-11 min-w-0 flex-1 cursor-pointer place-items-center rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                <span className={`block h-7 w-7 rounded-full ${h === hue ? "ring-2 ring-foreground ring-offset-2 ring-offset-background" : ""}`} style={{ background: h.hex }} />
              </button>
            ))}
          </div>
        )}
      </div>
      <div className="space-y-1.5 pb-1" role="group" aria-label="Style">
        <p aria-hidden className="text-sm text-muted-foreground">Style</p>
        <div className="flex flex-wrap gap-2">
          {STYLES.map((x) => <Pick key={x.id} on={look.style === x.id} onPick={() => onChange({ ...look, style: x.id })}>{x.name}</Pick>)}
        </div>
      </div>
    </>
  );
}

/** "Have it drawn": say what it looks like, get two pictures, and take one into the editor. */
export function Drawing({ words, about, made, onMade, piece, busy, onBusy, chest, onChest, onDone, onAccount }: {
  /** What the player asked the Wizard to draw, or nothing yet. */
  words: string;
  /** The piece itself. He has to know what "it" is. */
  about: { name: string; wish?: string };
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
  const draw = useServerFn(drawPiece), black = useServerFn(drawBlack), change = useServerFn(changeDrawing);
  const [text, setText] = useState(words || about.name.trim());
  const [look, setLook] = useState<DrawingLook>(FIRST_LOOK);
  /** The one they tapped. */
  const [mine, setMine] = useState<string | null>(null);
  const [wish, setWish] = useState("");
  const [source, setSource] = useState<{ white: HTMLCanvasElement; black?: HTMLCanvasElement } | null>(null);
  const choices = useMemo(() => drawnChoices(made), [made]);
  const picked = choices.find((c) => c.url === mine);
  /** It's a White one, and there's no Black one yet. */
  const alone = !!picked && !picked.black && drawnAs(picked.url) === "white";
  const none = !!chest && inChest(chest) < SHARDS.drawing;

  const make = usePaidDrawing({ keep: piece, onMade, onBusy, onChest, onAccount: () => onAccount(text.trim()) });
  const go = async (e: FormEvent) => {
    e.preventDefault();
    if (busy || none || text.trim().length < 2) return;
    if (await make((id) => draw({ data: { text: text.trim(), id, ...look, piece: { name: about.name.trim().slice(0, 60), wish: about.wish?.trim().slice(0, 400) } } }))) setMine(null);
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
    const got = await make((id) => black({ data: { white: picked.url, id } }), [picked.url]);
    if (got) void take(picked.url, got[0]);
  };
  /** The same one with something different about it. It's picked right away, and the one before stays. */
  const goChange = async (e: FormEvent) => {
    e.preventDefault();
    if (busy || none || !picked || wish.trim().length < 2) return;
    const got = await make((id) => change({ data: { picture: picked.url, text: wish.trim(), id } }), [picked.url, ...(picked.black ? [picked.black] : [])]);
    if (got) { setMine(got[0]); setWish(""); }
  };

  return (
    <section className="space-y-3 rounded-lg border p-3.5" id="have-it-drawn">
      <div>
        <h2 className="text-[0.95rem] font-bold">What should it look like?</h2>
        <p className="text-sm text-muted-foreground">{choices.length ? `Tap ${choices.length > 1 ? "the one you like" : "it"} to use it or change it.` : look.colors === "sides" ? `He draws two in White. Black to match takes ${SHARDS.drawing} more.` : "The Wizard draws two pictures to pick from."}</p>
      </div>
      {choices.length > 0 && (
        <div className="grid grid-cols-2 gap-2">
          {choices.map(({ url, black: twin }, i) => (
            <button key={url.slice(0, 160) + i} type="button" aria-pressed={mine === url} onClick={() => setMine(mine === url ? null : url)}
              aria-label={`Picture ${i + 1}${twin ? ", White and Black" : ""}`} className="pick aspect-square p-2">
              <span className="flex size-full items-center justify-center rounded-sm bg-piece-tile p-2">
                <span className={twin ? "w-[62%] shrink-0" : "contents"}><Cut url={url} /></span>
                {twin && <span className="-ml-[24%] w-[62%] shrink-0"><Cut url={twin} black /></span>}
              </span>
            </button>
          ))}
        </div>
      )}
      {picked && (
        <div className="space-y-2 border-b pb-4">
          {alone ? (
            <>
              <Button type="button" className="h-12 w-full text-[0.95rem] font-semibold" disabled={busy || none} onClick={() => void goBlack()}>
                <Sparkles /> {busy ? "Drawing…" : none ? SHORT : `Draw it in Black for ${SHARDS.drawing} shards`}
              </Button>
              <button type="button" className="act mx-auto flex underline underline-offset-4" disabled={busy} onClick={() => void take(picked.url)}>Use this one for both sides</button>
            </>
          ) : (
            <Button type="button" className="h-12 w-full text-[0.95rem] font-semibold" disabled={busy} onClick={() => void take(picked.url, picked.black)}>{picked.black ? "Use these two" : "Use this one"}</Button>
          )}
          <form onSubmit={(e) => void goChange(e)} className="space-y-2">
            <Input value={wish} onChange={(e) => setWish(e.target.value)} maxLength={200} autoComplete="off" aria-label="What should be different?" placeholder="Give it a red cape" className="h-12 text-base md:text-base" />
            <Button type="submit" variant="outline" className="h-12 w-full text-[0.95rem] font-semibold" disabled={busy || none || wish.trim().length < 2}>
              <Sparkles /> {busy ? "Drawing…" : none ? SHORT : `Change it for ${SHARDS.drawing} shards`}
            </Button>
          </form>
        </div>
      )}
      <form onSubmit={(e) => void go(e)} className="space-y-2">
        {choices.length > 0 && <p className="text-sm text-muted-foreground">Or have two new ones drawn.</p>}
        <Input value={text} onChange={(e) => setText(e.target.value)} maxLength={200} autoComplete="off" aria-label="What should it look like?" placeholder="A dragon made of glass" className="h-12 text-base md:text-base" />
        <Looks look={look} onChange={setLook} />
        <Button type="submit" variant={made.length ? "outline" : "secondary"} className="h-12 w-full text-[0.95rem] font-semibold" disabled={busy || none || text.trim().length < 2}>
          <Sparkles /> {busy ? "Drawing…" : none ? SHORT : `${made.length ? "Draw two more" : "Draw it"} for ${SHARDS.drawing} shards`}
        </Button>
        <ShardsLeft chest={chest} none={none} />
      </form>
      {chest && none && <MoreShards chest={chest} />}
      {source && <ArtEditor drawn kind="piece" source={source.white} black={source.black} onClose={() => setSource(null)} onDone={(art) => { setSource(null); onDone(art); }} />}
    </section>
  );
}

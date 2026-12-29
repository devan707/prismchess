import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from "react";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { ArtEditor, type EditedArt } from "@/components/art/ArtEditor";
import { Sparkles } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { drawBlack, drawPiece, lostDrawing } from "@/lib/chest.functions";
import { drawnAs, drawnChoices, FIRST_LOOK, HUES, STYLES, type DrawingLook } from "@/lib/drawing-looks";
import { keepDrawn } from "@/lib/drawn-pictures";
import { getAccountUser } from "@/lib/guest";
import { drawingNow, setDrawingNow } from "@/lib/piece-draft";
import { contentBox, drawView, openDrawing, standView } from "@/lib/image-edit";
import { count, inChest, SHARDS, type Chest } from "@/lib/shards";

/** A drawing was paid for and its pictures never came: the phone lost its connection, or the page was closed. */
export async function settleLost(lost: (x: { data: { id: string } }) => Promise<{ back: number; chest: Chest | null }>, onChest: (chest: Chest) => void): Promise<boolean> {
  const id = drawingNow();
  if (!id) return false;
  const res = await lost({ data: { id } });
  setDrawingNow(null);
  if (res.chest) onChest(res.chest);
  if (res.back) toast.message("The drawing got lost on the way", { id: "lost-drawing", description: `Your ${res.back} shards are back in your chest.` });
  return res.back > 0;
}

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
export function Drawing({ words, made, onMade, piece, busy, onBusy, chest, onChest, onDone, onAccount }: {
  /** What the player asked the Wizard to draw, or nothing yet. */
  words: string;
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
  const draw = useServerFn(drawPiece), black = useServerFn(drawBlack), lost = useServerFn(lostDrawing);
  const [text, setText] = useState(words);
  const [look, setLook] = useState<DrawingLook>(FIRST_LOOK);
  /** The White one they tapped, before there's a Black one to go with it. */
  const [white, setWhite] = useState<string | null>(null);
  const [source, setSource] = useState<{ white: HTMLCanvasElement; black?: HTMLCanvasElement } | null>(null);
  const choices = useMemo(() => drawnChoices(made), [made]);
  const none = !!chest && inChest(chest) < SHARDS.drawing;

  /** Pays for one drawing. What comes back goes to the ones to pick from. */
  const make = async (ask: (id: string) => ReturnType<typeof draw>, along: string[] = []): Promise<string[] | null> => {
    onBusy(true);
    try {
      if (!(await getAccountUser())) {
        onAccount(text.trim());
        return null;
      }
      const id = crypto.randomUUID();
      setDrawingNow(id);
      const res = await ask(id);
      if (res.chest) onChest(res.chest);
      const pictures = res.ok ? [...along, ...res.pictures] : [];
      if (res.ok && piece) await keepDrawn(piece, pictures);
      setDrawingNow(null);
      if (res.ok) {
        onMade(pictures);
        if (res.half) toast.message("Only one picture came out, so half your shards are back.");
        return res.pictures;
      }
      toast.error(res.error);
    } catch {
      // What was paid goes back now, or the next time the page opens.
      if (!(await settleLost(lost, onChest).catch(() => false))) toast.error("We couldn't reach the Wizard. Check your connection and try again.");
    } finally {
      onBusy(false);
    }
    return null;
  };
  const go = async (e: FormEvent) => {
    e.preventDefault();
    if (busy || none || text.trim().length < 2) return;
    if (await make((id) => draw({ data: { text: text.trim(), id, ...look } }))) setWhite(null);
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
    if (busy || none || !white) return;
    const got = await make((id) => black({ data: { white, id } }), [white]);
    if (got) { setWhite(null); void take(white, got[0]); }
  };

  return (
    <section className="space-y-3 rounded-lg border p-3.5" id="have-it-drawn">
      <div>
        <h2 className="text-[0.95rem] font-bold">What should it look like?</h2>
        <p className="text-sm text-muted-foreground">{choices.length ? `Tap ${choices.length > 1 ? "one" : "it"} to use it.` : look.colors === "sides" ? `He draws two in White. Black to match takes ${SHARDS.drawing} more.` : "The Wizard draws two pictures to pick from."}</p>
      </div>
      {choices.length > 0 && (
        <div className="grid grid-cols-2 gap-2">
          {choices.map(({ url, black: twin }, i) => (
            <button key={url.slice(0, 160) + i} type="button" aria-pressed={white === url} onClick={() => (drawnAs(url) === "white" && !twin ? setWhite(white === url ? null : url) : void take(url, twin))}
              aria-label={`Use picture ${i + 1}${twin ? ", White and Black" : ""}`} className="pick aspect-square p-2">
              <span className="flex size-full items-center justify-center rounded-sm bg-piece-tile p-2">
                <span className={twin ? "w-1/2" : "contents"}><Cut url={url} /></span>
                {twin && <span className="w-1/2"><Cut url={twin} black /></span>}
              </span>
            </button>
          ))}
        </div>
      )}
      {white && (
        <div className="space-y-1">
          <Button type="button" variant="secondary" className="h-12 w-full text-[0.95rem] font-semibold" disabled={busy || none} onClick={() => void goBlack()}>
            <Sparkles /> {busy ? "Drawing…" : none ? `It takes ${SHARDS.drawing} shards` : `Draw it in Black for ${SHARDS.drawing} shards`}
          </Button>
          <button type="button" className="act mx-auto flex underline underline-offset-4" disabled={busy} onClick={() => void take(white)}>Use this one for both sides</button>
        </div>
      )}
      <form onSubmit={(e) => void go(e)} className="space-y-2">
        <Input value={text} onChange={(e) => setText(e.target.value)} maxLength={200} autoComplete="off" aria-label="What should it look like?" placeholder="A dragon made of glass" className="h-12 text-base md:text-base" />
        <Looks look={look} onChange={setLook} />
        <Button type="submit" variant={made.length ? "outline" : "secondary"} className="h-12 w-full text-[0.95rem] font-semibold" disabled={busy || none || text.trim().length < 2}>
          <Sparkles /> {busy ? "Drawing…" : none ? `It takes ${SHARDS.drawing} shards` : `${made.length ? "Draw two more" : "Draw it"} for ${SHARDS.drawing} shards`}
        </Button>
        {chest && <p className="text-center text-sm tabular-nums text-muted-foreground">You have {count(inChest(chest))} shards.{none && (chest.community ? " Your chest fills up again tomorrow." : " The community chest is empty until Monday.")}</p>}
      </form>
      {source && <ArtEditor drawn kind="piece" source={source.white} black={source.black} onClose={() => setSource(null)} onDone={(art) => { setSource(null); onDone(art); }} />}
    </section>
  );
}

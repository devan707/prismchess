import { useEffect, useState, type FormEvent } from "react";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { ArtEditor, type EditedArt } from "@/components/art/ArtEditor";
import { Sparkles } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { drawPiece, lostDrawing } from "@/lib/chest.functions";
import { keepDrawn } from "@/lib/drawn-pictures";
import { getAccountUser } from "@/lib/guest";
import { drawingNow, setDrawingNow } from "@/lib/piece-draft";
import { clearBackground, openPicture } from "@/lib/image-edit";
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

/** He draws on one flat, bright color. Here it's gone already, the way the piece will look on the board. */
function Cut({ url }: { url: string }) {
  const [src, setSrc] = useState("");
  useEffect(() => {
    let on = true;
    void (async () => {
      const blob = await (await fetch(url)).blob(), canvas = await openPicture(new File([blob], "piece", { type: blob.type }), 400);
      const ctx = canvas.getContext("2d")!, own = ctx.getImageData(0, 0, canvas.width, canvas.height);
      own.data.set(clearBackground(own, 35).data);
      ctx.putImageData(own, 0, 0);
      return canvas.toDataURL();
    })().catch(() => url).then((x) => { if (on) setSrc(x); });
    return () => { on = false; };
  }, [url]);
  return src ? <img src={src} alt="" className="max-h-full max-w-full object-contain" /> : null;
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
  const draw = useServerFn(drawPiece), lost = useServerFn(lostDrawing);
  const [text, setText] = useState(words);
  const [source, setSource] = useState<HTMLCanvasElement | null>(null);
  const none = !!chest && inChest(chest) < SHARDS.drawing;

  const go = async (e: FormEvent) => {
    e.preventDefault();
    if (busy || none || text.trim().length < 2) return;
    onBusy(true);
    try {
      if (!(await getAccountUser())) {
        onAccount(text.trim());
        return;
      }
      const id = crypto.randomUUID();
      setDrawingNow(id);
      const res = await draw({ data: { text: text.trim(), id } });
      if (res.chest) onChest(res.chest);
      if (res.ok && piece) await keepDrawn(piece, res.pictures);
      setDrawingNow(null);
      if (res.ok) {
        onMade(res.pictures);
        if (res.half) toast.message("Only one picture came out, so half your shards are back.");
      } else toast.error(res.error);
    } catch {
      // What was paid goes back now, or the next time the page opens.
      if (!(await settleLost(lost, onChest).catch(() => false))) toast.error("We couldn't reach the Wizard. Check your connection and try again.");
    } finally {
      onBusy(false);
    }
  };
  const take = async (url: string) => {
    try {
      const blob = await (await fetch(url)).blob();
      setSource(await openPicture(new File([blob], "piece", { type: blob.type })));
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "We couldn't open that picture.");
    }
  };

  return (
    <section className="space-y-3 rounded-lg border p-3.5" id="have-it-drawn">
      <div>
        <h2 className="text-[0.95rem] font-bold">What should it look like?</h2>
        <p className="text-sm text-muted-foreground">{made.length ? `Tap ${made.length > 1 ? "one" : "it"} to use it.` : "The Wizard draws two pictures to pick from."}</p>
      </div>
      {made.length > 0 && (
        <div className="grid grid-cols-2 gap-2">
          {made.map((url, i) => (
            <button key={i} type="button" onClick={() => void take(url)} aria-label={`Use picture ${i + 1}`} className="pick aspect-square p-2"><span className="grid size-full place-items-center rounded-sm bg-piece-tile p-2"><Cut url={url} /></span></button>
          ))}
        </div>
      )}
      <form onSubmit={(e) => void go(e)} className="space-y-2">
        <Input value={text} onChange={(e) => setText(e.target.value)} maxLength={200} autoComplete="off" aria-label="What should it look like?" placeholder="A dragon made of glass" className="h-12 text-base md:text-base" />
        <Button type="submit" variant={made.length ? "outline" : "secondary"} className="h-12 w-full text-[0.95rem] font-semibold" disabled={busy || none || text.trim().length < 2}>
          <Sparkles /> {busy ? "Drawing…" : none ? `It takes ${SHARDS.drawing} shards` : `${made.length ? "Draw two more" : "Draw it"} for ${SHARDS.drawing} shards`}
        </Button>
        {chest && <p className="text-center text-sm tabular-nums text-muted-foreground">You have {count(inChest(chest))} shards.{none && (chest.community ? " Your chest fills up again tomorrow." : " The community chest is empty until Monday.")}</p>}
      </form>
      {source && <ArtEditor drawn kind="piece" source={source} onClose={() => setSource(null)} onDone={(art) => { setSource(null); onDone(art); }} />}
    </section>
  );
}

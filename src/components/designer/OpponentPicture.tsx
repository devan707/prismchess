import { useServerFn } from "@tanstack/react-start";
import { useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { Sparkles } from "@/components/icons";
import { Shards } from "@/components/levels/Shards";
import { NotWhatIMeant } from "@/components/pieces/maker/NotWhatIMeant";
import { usePaid } from "@/components/pieces/maker/Paid";
import { settleLost, usePaidDrawing } from "@/components/pieces/maker/usePaidDrawing";
import { PieceAvatarPicker } from "@/components/profile/PieceAvatarPicker";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { cleanFace } from "@/game/ai/style";
import { drawFace, lostDrawing } from "@/lib/chest.functions";
import { loadDrawn, withDrawn } from "@/lib/drawn-pictures";
import { SHARDS } from "@/lib/shards";

/** Small enough to travel with the opponent, and sharp on a phone. */
const SIZE = 176;
async function small(url: string): Promise<string> {
  const picture = new Image();
  picture.src = url;
  await picture.decode();
  const out = document.createElement("canvas");
  out.width = out.height = SIZE;
  const c = out.getContext("2d")!;
  c.imageSmoothingQuality = "high";
  c.drawImage(picture, 0, 0, SIZE, SIZE);
  for (const q of [0.86, 0.7, 0.5]) { const face = cleanFace(out.toDataURL("image/jpeg", q)); if (face) return face; }
  throw new Error("too big");
}

/** A picture for the opponent: one of the game's pieces for free, or one the Wizard draws. */
export function OpponentPicture({ id, name, face, onFace }: { id: string; name?: string; face?: string; onFace: (face: string) => void }) {
  const draw = useServerFn(drawFace), lost = useServerFn(lostDrawing);
  const shop = usePaid(SHARDS.drawing, "The Wizard can draw your opponent.");
  const [text, setText] = useState("");
  const [made, setMade] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [wrong, setWrong] = useState(false);
  const keep = `opponent:${id}`, { setChest } = shop;
  // The ones that are paid for stay on this device.
  useEffect(() => { void loadDrawn(keep).then((all) => setMade((was) => withDrawn(was, all))); }, [keep]);
  // eslint-disable-next-line react-hooks/exhaustive-deps -- once, as it opens
  useEffect(() => { void settleLost(lost, setChest).catch(() => {}); }, []);
  const { redraw, pay, free } = usePaidDrawing({ keep, onBusy: setBusy, onChest: setChest, onMade: (more) => setMade((was) => withDrawn(more, was)), onAccount: () => shop.begin() });
  const job = redraw?.job.is === "face" ? redraw.job : undefined;
  const go = (e: FormEvent) => {
    e.preventDefault();
    const words = text.trim();
    if (busy || words.length < 2 || shop.short || !shop.begin()) return;
    setWrong(false);
    void pay({ is: "face", text: words }, (n) => draw({ data: { text: words, name, id: n } }));
  };
  const again = async (what: string) => {
    if (busy || !job || !redraw) return;
    if (await free(() => draw({ data: { text: job.text, name, id: redraw.id, again: { id: redraw.id, wrong: what } } }))) setWrong(false);
  };
  const take = (url: string) => void small(url).then(onFace).catch(() => toast.error("We couldn't use that picture. Try another one."));

  return (
    <div className="prism-panel space-y-3 rounded-xl border p-3">
      <h4 className="title-card">Its picture</h4>
      <PieceAvatarPicker value={face} onPick={onFace} line="It shows next to your opponent's name." />
      {made.length > 0 && (
        <div className="space-y-2">
          <p className="text-sm text-muted-foreground">Tap the one you like.</p>
          <div className="grid grid-cols-4 gap-2">
            {made.map((url, i) => (
              <button key={url.slice(-80)} type="button" aria-label={`Use picture ${i + 1}`} disabled={busy} onClick={() => take(url)} className="aspect-square cursor-pointer overflow-hidden rounded-full border transition hover:border-foreground/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                <img src={url} alt="" className="h-full w-full object-cover" />
              </button>
            ))}
          </div>
          {job && !busy && <div className="flex justify-center"><NotWhatIMeant key={redraw?.id} open={wrong} onOpen={setWrong} onAgain={(what) => void again(what)} placeholder="It should look friendlier" /></div>}
        </div>
      )}
      <form onSubmit={go} className={wrong && job && !busy ? "hidden" : "space-y-2"}>
        <label className="block space-y-1.5">
          <span className="block text-sm font-medium">Or have the Wizard draw it</span>
          <Textarea value={text} onChange={(e) => setText(e.target.value)} maxLength={200} rows={2} placeholder="A grumpy goblin with a golden crown" className="text-base md:text-base" />
        </label>
        <Button type="submit" variant="outline" className="h-11 w-full" disabled={busy || text.trim().length < 2 || shop.short}>
          <Sparkles /> {busy ? "Drawing…" : <>Draw it <Shards n={SHARDS.drawing} takes /></>}
        </Button>
        <p className="text-xs text-muted-foreground" role={busy ? "status" : undefined}>{busy ? "This can take half a minute." : `You get two to pick from. ${shop.note}`}</p>
        {shop.more}
      </form>
      {shop.sheet}
    </div>
  );
}

import { useEffect, useState, type FormEvent } from "react";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { ArtEditor, type EditedArt } from "@/components/art/ArtEditor";
import { GameCover } from "@/components/GameCover";
import { Sparkles } from "@/components/icons";
import { MoreShards } from "@/components/levels/MoreShards";
import { useChest } from "@/components/pieces/maker/Chest";
import { Shards } from "@/components/levels/Shards";
import { SHORT, ShardsLeft } from "@/components/pieces/maker/ShardsLeft";
import { settleLost, usePaidDrawing } from "@/components/pieces/maker/usePaidDrawing";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { drawCover, lostDrawing } from "@/lib/chest.functions";
import { loadDrawn, withDrawn } from "@/lib/drawn-pictures";
import { openPicture } from "@/lib/image-edit";
import { inChest, SHARDS } from "@/lib/shards";

/** The Wizard draws a cover from the game's own pieces. The ones that are paid for stay on this device. */
export function DrawnCover({ gameId, gameName, saving, onDone }: { gameId: string; gameName: string; saving: boolean; onDone: (art: EditedArt) => void }) {
  const draw = useServerFn(drawCover), lost = useServerFn(lostDrawing);
  const { chest, setChest } = useChest();
  const [text, setText] = useState("");
  const [made, setMade] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [source, setSource] = useState<HTMLCanvasElement | null>(null);
  const keep = `cover:${gameId}`, none = !!chest && inChest(chest) < SHARDS.drawing;
  useEffect(() => { void loadDrawn(keep).then((all) => setMade((was) => withDrawn(was, all))); }, [keep]);
  useEffect(() => { void settleLost(lost, setChest).catch(() => {}); }, [lost, setChest]);
  const make = usePaidDrawing({
    keep, onBusy: setBusy, onChest: setChest, onMade: (more) => setMade((was) => withDrawn(more, was)),
    onAccount: () => toast.error("Sign in again to have it drawn."),
  });
  const go = (e: FormEvent) => {
    e.preventDefault();
    if (!busy && !none) void make((id) => draw({ data: { gameId, text: text.trim(), id } }));
  };
  const take = async (url: string) => {
    try {
      const blob = await (await fetch(url)).blob();
      setSource(await openPicture(new File([blob], "cover", { type: blob.type }), 1216));
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "We couldn't open that picture.");
    }
  };

  return (
    <div className="space-y-3">
      {made.map((url, i) => (
        <button key={url.slice(-80)} type="button" className="pick block w-full max-w-md overflow-hidden p-0 text-left" disabled={saving} aria-label={`Use cover ${i + 1}`} onClick={() => void take(url)}>
          <GameCover name={gameName} id={`pub:${gameId}`} src={url} as="span" className="aspect-[1200/630] w-full" />
        </button>
      ))}
      <form onSubmit={go} className="max-w-md space-y-2">
        <label className="block space-y-1.5">
          <span className="block text-sm text-muted-foreground">{made.length ? "Tap one to use it, or say what he should draw." : "He puts the game's own pieces on it. Say what happens, or leave it to him."}</span>
          <Input value={text} onChange={(e) => setText(e.target.value)} maxLength={200} autoComplete="off" placeholder="A battle in the snow at night" className="h-12 text-base md:text-base" />
        </label>
        <Button type="submit" variant={made.length ? "outline" : "secondary"} className="h-12 w-full text-[0.95rem] font-semibold" disabled={busy || none}>
          <Sparkles /> {busy ? "Drawing…" : none ? SHORT : <>{made.length ? "Draw another" : "Draw it"} <Shards n={SHARDS.drawing} takes /></>}
        </Button>
        <ShardsLeft chest={chest} none={none} />
      </form>
      {chest && none && <MoreShards chest={chest} className="max-w-md" />}
      {source && <ArtEditor drawn kind="cover" source={source} onClose={() => setSource(null)} onDone={(art) => { setSource(null); onDone(art); }} />}
    </div>
  );
}

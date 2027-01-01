import { Fragment, useEffect, useState, type FormEvent } from "react";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import comicUrl from "@/assets/covers/comic.webp";
import pixelUrl from "@/assets/covers/pixel.webp";
import storybookUrl from "@/assets/covers/storybook.webp";
import tabletopUrl from "@/assets/covers/tabletop.webp";
import { ArtEditor, type EditedArt } from "@/components/art/ArtEditor";
import { GameCover } from "@/components/GameCover";
import { Sparkles } from "@/components/icons";
import { MoreShards } from "@/components/levels/MoreShards";
import { useChest } from "@/components/pieces/maker/Chest";
import { Shards } from "@/components/levels/Shards";
import { NotWhatIMeant } from "@/components/pieces/maker/NotWhatIMeant";
import { SHORT, ShardsLeft } from "@/components/pieces/maker/ShardsLeft";
import { settleLost, usePaidDrawing } from "@/components/pieces/maker/usePaidDrawing";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { drawCover, lostDrawing } from "@/lib/chest.functions";
import { COVER_STYLES, type CoverStyle } from "@/lib/drawing-looks";
import { loadDrawn, withDrawn } from "@/lib/drawn-pictures";
import { openPicture } from "@/lib/image-edit";
import { inChest, SHARDS } from "@/lib/shards";

/** The same Juggernaut in each style, so it's picked by eye. */
const SAMPLE: Record<CoverStyle, string> = { storybook: storybookUrl, comic: comicUrl, pixel: pixelUrl, tabletop: tabletopUrl };

/** The style of their last cover comes first the next time, so a maker's covers match. */
const LAST = "prism:cover-style";
function lastStyle(): CoverStyle {
  try { const was = localStorage.getItem(LAST); return COVER_STYLES.find((s) => s.id === was)?.id ?? "storybook"; } catch { return "storybook"; }
}
const keepStyle = (style: CoverStyle) => { try { localStorage.setItem(LAST, style); } catch { /* private mode */ } };

/** The Wizard draws a cover from the game's own pieces. The ones that are paid for stay on this device. */
export function DrawnCover({ gameId, gameName, saving, onDone, freeFirst = false, onDrawn }: { gameId: string; gameName: string; saving: boolean; onDone: (art: EditedArt) => void; freeFirst?: boolean; onDrawn?: () => void }) {
  const draw = useServerFn(drawCover), lost = useServerFn(lostDrawing);
  const { chest, setChest } = useChest();
  const [text, setText] = useState("");
  // This only opens after a tap, so there's no page from the server to match.
  const [style, setStyle] = useState<CoverStyle>(lastStyle);
  const [made, setMade] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  /** They're saying what's wrong with the last one. */
  const [wrong, setWrong] = useState(false);
  const [source, setSource] = useState<HTMLCanvasElement | null>(null);
  const keep = `cover:${gameId}`, none = !freeFirst && !!chest && inChest(chest) < SHARDS.drawing;
  useEffect(() => { void loadDrawn(keep).then((all) => setMade((was) => withDrawn(was, all))); }, [keep]);
  useEffect(() => { void settleLost(lost, setChest).catch(() => {}); }, [lost, setChest]);
  const { redraw, pay, free } = usePaidDrawing({
    keep, onBusy: setBusy, onChest: setChest, onMade: (more) => setMade((was) => withDrawn(more, was)),
    onAccount: () => toast.error("Sign in again to have it drawn."),
  });
  const go = (e: FormEvent) => {
    e.preventDefault();
    if (busy || none) return;
    keepStyle(style);
    const job = { is: "cover" as const, text: text.trim(), style };
    void pay(job, (id) => draw({ data: { gameId, text: job.text, id, style } })).then(() => onDrawn?.());
  };
  const job = redraw?.job.is === "cover" ? redraw.job : undefined;
  /** The last one once more for free, with what was wrong. The one before stays. */
  const goAgain = async (what: string) => {
    if (busy || !job || !redraw) return;
    if (await free(() => draw({ data: { gameId, text: job.text, style: job.style, id: redraw.id, again: { id: redraw.id, wrong: what } } }))) setWrong(false);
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
      <p className="max-w-md text-sm text-muted-foreground">{made.length ? "Tap a cover to use it, or have another one drawn." : "He puts the game's own pieces on it. Say how you want it, or leave it to him."}</p>
      {made.map((url, i) => (
        <Fragment key={url.slice(-80)}>
          <button type="button" className="pick block w-full max-w-md overflow-hidden p-0 text-left" disabled={saving} aria-label={`Use cover ${i + 1}`} onClick={() => void take(url)}>
            <GameCover name={gameName} id={`pub:${gameId}`} src={url} as="span" className="aspect-[1200/630] w-full" />
          </button>
          {i === 0 && job && <div className={busy ? "hidden" : "flex max-w-md justify-center"}><NotWhatIMeant key={redraw?.id} open={wrong} onOpen={setWrong} onAgain={(what) => void goAgain(what)} placeholder="The archer is missing" /></div>}
        </Fragment>
      ))}
      <form onSubmit={go} className={wrong && job && !busy ? "hidden" : "max-w-md space-y-2"}>
        <label className="block space-y-1.5">
          <span className="block text-sm font-medium">What should it look like?</span>
          <Textarea value={text} onChange={(e) => setText(e.target.value)} maxLength={300} rows={2} placeholder="Snow at night, all in blue, the Dragon big in front" className="text-base md:text-base" />
        </label>
        <div className="grid grid-cols-2 gap-1.5 min-[340px]:grid-cols-4" role="group" aria-label="Style">
          {COVER_STYLES.map((s) => (
            <button key={s.id} type="button" aria-pressed={style === s.id} onClick={() => setStyle(s.id)} className="pick flex-col gap-1 whitespace-nowrap p-1.5 text-[11px] min-[380px]:text-[13px]">
              <img src={SAMPLE[s.id]} alt="" width={96} height={96} className="aspect-square w-full rounded-sm object-cover" />
              {s.name}
            </button>
          ))}
        </div>
        <Button type="submit" variant={made.length ? "outline" : "secondary"} className="h-12 w-full text-[0.95rem] font-semibold" disabled={busy || none}>
          <Sparkles /> {busy ? "Drawing…" : none ? SHORT : <>{made.length ? "Draw another" : "Draw it"} {freeFirst ? <span>Free first cover</span> : <Shards n={SHARDS.drawing} takes />}</>}
        </Button>
        <ShardsLeft chest={chest} none={none} />
      </form>
      {chest && none && <MoreShards chest={chest} className="max-w-md" />}
      {source && <ArtEditor drawn kind="cover" name={gameName} source={source} onClose={() => setSource(null)} onDone={(art) => { setSource(null); onDone(art); }} />}
    </div>
  );
}

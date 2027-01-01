import { useState, type FormEvent, type ReactNode } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { ChevronDown, X } from "@/components/icons";
import { ask } from "@/components/ui/ask";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { deleteStyle, savedStyles, saveStyle } from "@/lib/chest.functions";
import { FIRST_LOOK, FIRST_STYLES, HUES, STYLE_WORDS, STYLES, type ColorsId, type DrawingLook, type StyleId } from "@/lib/drawing-looks";
import { openDrawing } from "@/lib/image-edit";

const files = import.meta.glob<string>("../../../assets/wizard/styles/*.webp", { eager: true, query: "?url", import: "default" });
/** The same dragon in each style, so it's picked by eye. */
const sampleOf = (id: StyleId) => files[`../../../assets/wizard/styles/${id}.webp`];
const MINE = ["drawing-styles"];

/** One of a few, with one picked already. */
function Pick({ on, onPick, children, className = "", label }: { on: boolean; onPick: () => void; children: ReactNode; className?: string; label?: string }) {
  return <button type="button" aria-pressed={on} aria-label={label} onClick={onPick} className={`pick whitespace-nowrap px-1.5 ${className}`}>{children}</button>;
}
const Tile = ({ src, name }: { src: string | undefined; name: string }) => (
  <>
    <span className="flex w-full items-center justify-center rounded-sm bg-piece-tile p-1"><img src={src} alt="" width={96} height={96} loading="lazy" className="aspect-square w-full max-w-20 object-contain" /></span>
    <span className="block w-full truncate">{name}</span>
  </>
);
const TILE = "min-w-0 flex-col gap-1 p-1 text-xs sm:text-[13px]";

/** How a drawing should look: one of our styles, one they saved, or one in their own words. Nobody has to choose, the first is picked. */
export function StylePicker({ look, onChange }: { look: DrawingLook; onChange: (look: DrawingLook) => void }) {
  const read = useServerFn(savedStyles), drop = useServerFn(deleteStyle), client = useQueryClient();
  const { data: mine = [] } = useQuery({ queryKey: MINE, queryFn: () => read(), staleTime: 300_000, retry: false });
  const [more, setMore] = useState(() => STYLES.findIndex((s) => s.id === look.style) >= FIRST_STYLES);
  const [inventing, setInventing] = useState(!!look.words);
  const hue = HUES.find((h) => h.id === look.colors), ours = !look.saved && !inventing;
  const pick = (style: StyleId) => {
    setInventing(false);
    // The library's pieces are White and Black, so that comes with it.
    onChange({ style, colors: style === "library" && look.colors === "own" ? "sides" : look.colors });
  };
  const forget = async (id: string, name: string) => {
    if (!(await ask({ title: `Delete ${name}?`, line: "Pieces you made in this style stay as they are. This can't be undone.", yes: "Delete", danger: true }))) return;
    try { await drop({ data: { id } }); if (look.saved === id) onChange(FIRST_LOOK); await client.invalidateQueries({ queryKey: MINE }); }
    catch { toast.error("That didn't work. Try again."); }
  };
  const held = mine.find((s) => s.id === look.saved);
  return (
    <>
      {mine.length > 0 && (
        <div className="space-y-1.5" role="group" aria-label="Your styles">
          <p className="text-sm font-medium">Your styles</p>
          <div className="grid grid-cols-5 gap-1.5">
            {mine.map((s) => <Pick key={s.id} on={look.saved === s.id} onPick={() => { setInventing(false); onChange(s.look); }} className={TILE}><Tile src={s.thumb} name={s.name} /></Pick>)}
          </div>
          {held && <button type="button" className="inline-flex min-h-11 cursor-pointer items-center gap-1.5 text-sm text-muted-foreground underline underline-offset-4 hover:text-foreground" onClick={() => void forget(held.id, held.name)}><X className="h-3.5 w-3.5" aria-hidden /> Delete {held.name}</button>}
        </div>
      )}
      <div className="grid grid-cols-5 gap-1.5" role="group" aria-label="Style">
        {STYLES.slice(0, more ? undefined : FIRST_STYLES).map((x) => <Pick key={x.id} on={ours && look.style === x.id} onPick={() => pick(x.id)} className={TILE}><Tile src={sampleOf(x.id)} name={x.name} /></Pick>)}
      </div>
      <div className="flex gap-1.5">
        {!more && <Pick on={false} onPick={() => setMore(true)} className="flex-1 text-[13px]"><ChevronDown className="h-4 w-4" aria-hidden /> {STYLES.length - FIRST_STYLES} more styles</Pick>}
        <Pick on={inventing && !look.saved} onPick={() => { setInventing(true); onChange({ style: FIRST_LOOK.style, colors: look.saved ? "own" : look.colors }); }} className="flex-1 text-[13px]">Invent a style</Pick>
      </div>
      {inventing && !look.saved && (
        <div className="space-y-1.5">
          <label htmlFor="style-words" className="block text-sm font-medium">What is your style like?</label>
          <Input id="style-words" autoFocus value={look.words ?? ""} maxLength={STYLE_WORDS} autoComplete="off" placeholder="Knitted wool with button eyes" className="h-12 text-base md:text-base"
            onChange={(e) => { const { words: _, ...rest } = look; onChange(e.target.value ? { ...rest, words: e.target.value } : rest); }} />
          <p className="text-sm text-muted-foreground">When you like how a drawing turns out, you can save its style for your other pieces.</p>
        </div>
      )}
      <div className="space-y-1.5" role="group" aria-label="Colors">
        <div className="grid grid-cols-3 gap-1.5">
          <Pick on={look.colors === "own"} onPick={() => onChange({ ...look, colors: "own" })} className="text-[13px]">{look.saved ? "Same colors" : "Its own colors"}</Pick>
          <Pick on={!!hue} onPick={() => hue || onChange({ ...look, colors: "blue" })} className="text-[13px]">One color</Pick>
          <Pick on={look.colors === "sides"} onPick={() => onChange({ ...look, colors: "sides" })} className="text-[13px]">White + Black</Pick>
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
    </>
  );
}

/** Small enough for a tile. */
async function thumbOf(url: string): Promise<string> {
  const src = await openDrawing(url, 400), out = document.createElement("canvas");
  out.width = out.height = 144;
  const k = 144 / Math.max(src.width, src.height);
  out.getContext("2d")!.drawImage(src, (144 - src.width * k) / 2, (144 - src.height * k) / 2, src.width * k, src.height * k);
  return out.toDataURL("image/webp", 0.8);
}

/** Saves how this drawing looks, so the next piece can look as if it came out of the same set. */
export function KeepStyle({ picture, colors, onKept }: { picture: string; colors: ColorsId; onKept: (look: DrawingLook) => void }) {
  const save = useServerFn(saveStyle), client = useQueryClient();
  const [open, setOpen] = useState(false), [name, setName] = useState(""), [busy, setBusy] = useState(false), [kept, setKept] = useState(false);
  const go = async (e: FormEvent) => {
    e.preventDefault();
    if (busy || !name.trim()) return;
    setBusy(true);
    try {
      const res = await save({ data: { name: name.trim(), picture, thumb: await thumbOf(picture), colors } });
      if ("error" in res) toast.error(res.error);
      else {
        await client.invalidateQueries({ queryKey: MINE });
        onKept({ ...FIRST_LOOK, colors, saved: res.id });
        setKept(true);
        toast.success("Style saved", { description: "You'll find it under Your styles the next time he draws." });
      }
    } catch { toast.error("We couldn't save that style. Try again."); }
    setBusy(false);
  };
  if (kept) return null;
  if (!open) return <button type="button" className="act mx-auto flex underline underline-offset-4" onClick={() => setOpen(true)}>Save this style for other pieces</button>;
  return (
    <form onSubmit={(e) => void go(e)} className="space-y-1.5">
      <label htmlFor="style-name" className="block text-sm font-medium">Name your style</label>
      <div className="flex gap-2">
        <Input id="style-name" autoFocus value={name} onChange={(e) => setName(e.target.value)} maxLength={30} autoComplete="off" placeholder="My woolly set" className="h-12 min-w-0 text-base md:text-base" />
        <Button type="submit" className="h-12 shrink-0" disabled={busy || !name.trim()}>{busy ? "Saving…" : "Save"}</Button>
      </div>
    </form>
  );
}

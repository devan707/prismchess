import { useId, useRef, useState } from "react";
import { toast } from "sonner";
import { ImagePlus, Images, X } from "@/components/icons";
import { wholePicture } from "@/lib/image-edit";

/** As big as he needs it to see what's on it. A bigger one costs more to look at. */
const MOST = 512;
const asUrl = (b: Blob) => new Promise<string>((ok, no) => { const r = new FileReader(); r.onload = () => ok(String(r.result)); r.onerror = () => no(new Error("We couldn't open that picture.")); r.readAsDataURL(b); });

/** A picture from the player's own device, to show the Wizard what they mean. It's sent along with the next drawing and isn't kept. */
export function LikeThis({ value, label, onChange, onPickLook, disabled }: {
  value: string | null;
  label?: string | null;
  onChange: (picture: string | null) => void;
  onPickLook?: () => void;
  disabled?: boolean;
}) {
  const input = useRef<HTMLInputElement>(null), id = useId();
  const [busy, setBusy] = useState(false);
  const open = async (file: File | undefined) => {
    if (!file) return;
    setBusy(true);
    try { onChange(await asUrl(await wholePicture(file, MOST))); }
    catch (e) { toast.error(e instanceof Error ? e.message : "We couldn't open that picture."); }
    setBusy(false);
  };
  return (
    <div>
      <input ref={input} id={id} type="file" accept="image/*" className="sr-only" tabIndex={-1} aria-label="A picture to show the Wizard" disabled={disabled} onChange={(e) => { void open(e.target.files?.[0]); e.target.value = ""; }} />
      {value ? (
        <div className="flex items-center gap-3 rounded-md border p-1.5">
          <img src={value} alt={label || "The picture he looks at"} className="h-12 w-12 shrink-0 rounded-sm bg-piece-tile object-contain" />
          <p className="min-w-0 flex-1 text-sm">{label ? `Starting from ${label}.` : "He\u2019ll look at this picture."}</p>
          <button type="button" aria-label="Take the picture away" onClick={() => onChange(null)} className="flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center text-muted-foreground hover:text-foreground"><X className="h-4 w-4" /></button>
        </div>
      ) : (
        <div className="flex flex-wrap items-center gap-x-5 gap-y-1">
          {onPickLook && (
            <button type="button" disabled={disabled || busy} onClick={onPickLook} className="inline-flex min-h-11 cursor-pointer items-center gap-2 text-sm font-medium underline underline-offset-4">
              <Images className="h-4 w-4" aria-hidden /> Start from the library
            </button>
          )}
          <button type="button" disabled={disabled || busy} onClick={() => input.current?.click()} className="inline-flex min-h-11 cursor-pointer items-center gap-2 text-sm font-medium underline underline-offset-4">
            <ImagePlus className="h-4 w-4" aria-hidden /> {busy ? "Opening it…" : "Show him a picture"}
          </button>
        </div>
      )}
    </div>
  );
}

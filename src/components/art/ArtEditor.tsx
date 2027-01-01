import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ImagePlus } from "@/components/icons";
import { toast } from "sonner";
import { CoverName } from "@/components/GameCover";
import { HouseRulesLink } from "@/components/HouseRulesLink";
import { Shards } from "@/components/levels/Shards";
import { OwnWork } from "@/components/art/OwnWork";
import { Stand } from "@/components/chess/PieceGlyph";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  clearBackground, contentBox, drawView, edgeColours, exportView, frameBox, hasClearParts, holdView, openPicture, sameView, standView, viewFor,
  type View,
} from "@/lib/image-edit";
import type { ArtKind as AnyKind } from "@/lib/art.functions";
import { SHARDS } from "@/lib/shards";
import { DEFAULT_SET, findSet } from "@/looks/catalog";

/** `black` when Black has a picture of its own. */
export type EditedArt = { blob: Blob; black?: Blob };
/** A look for one game is made in the same way as a piece's own picture. */
type ArtKind = Exclude<AnyKind, "look" | "post">;

const SETUP: Record<ArtKind, { title: string; help: string; width: number; height: number; type: "image/png" | "image/jpeg" }> = {
  piece: { title: "Your piece", help: "Drag to move it, slide to resize it.", width: 300, height: 300, type: "image/png" },
  cover: { title: "Your cover", help: "Drag to choose what shows, and use Size to zoom in.", width: 1200, height: 630, type: "image/jpeg" },
  avatar: { title: "Your picture", help: "Drag to choose what shows.", width: 512, height: 512, type: "image/jpeg" },
};
const MAX_ZOOM = 8;
const { finish } = findSet(DEFAULT_SET)!;

/** Button that asks for a photo or drawing, then opens the editor on it. */
export function ArtPickButton({ kind, name, onDone, label, takes, busy, free = false, variant = "outline", className = "" }: {
  kind: ArtKind;
  /** The game's name, shown where it lands on a cover. */
  name?: string;
  onDone: (art: EditedArt) => void | Promise<void>;
  label: string;
  /** Said after the shard it costs. */
  takes?: string;
  busy?: boolean;
  free?: boolean;
  variant?: "outline" | "default";
  className?: string;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [source, setSource] = useState<HTMLCanvasElement | null>(null);

  const open = async (file: File | undefined) => {
    if (!file) return;
    try {
      setSource(await openPicture(file));
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "We couldn't open that picture.");
    }
  };

  return (
    <>
      <Button type="button" variant={variant} className={`min-h-11 ${className}`} disabled={busy} onClick={() => input.current?.click()}>
        <ImagePlus className="h-4 w-4 mr-2" /> {busy ? "Saving…" : <>{label} <span className="ml-1 text-xs font-normal text-muted-foreground">{free ? "Free" : <Shards n={SHARDS.picture} takes />}{takes && ` ${takes}`}</span></>}
      </Button>
      <input
        ref={input}
        type="file"
        accept="image/*"
        aria-label={label}
        className="hidden"
        onChange={(e) => { void open(e.target.files?.[0]); e.target.value = ""; }}
      />
      {source && (
        <ArtEditor
          kind={kind}
          {...(name ? { name } : {})}
          source={source}
          onClose={() => setSource(null)}
          onDone={(art) => { setSource(null); void onDone(art); }}
        />
      )}
    </>
  );
}

export function ArtEditor({ kind, name, source, black, onClose, onDone, drawn }: {
  kind: ArtKind; name?: string; source: HTMLCanvasElement; onClose: () => void; onDone: (art: EditedArt) => void;
  /** The same figure for Black. It moves along with the White one. */
  black?: HTMLCanvasElement;
  /** The game drew it for them, so there is nothing to tick. */
  drawn?: boolean;
}) {
  const setup = SETUP[kind];
  const aspect = setup.width / setup.height;
  const isPiece = kind === "piece";
  const pixels = useMemo(() => source.getContext("2d")!.getImageData(0, 0, source.width, source.height), [source]);
  const alreadyClear = useMemo(() => isPiece && hasClearParts(pixels), [isPiece, pixels]);
  const plain = useMemo(() => isPiece && !alreadyClear && edgeColours(pixels).even > 0.55, [isPiece, alreadyClear, pixels]);

  const [cut, setCut] = useState(plain);
  const [strength, setStrength] = useState(35);
  // A photo with a busy background looks better as a round badge than as a square.
  const [round, setRound] = useState(isPiece && !alreadyClear && !plain);
  const [saving, setSaving] = useState(false);
  const [own, setOwn] = useState(!!drawn);

  const { picture, empty, home } = useMemo(() => {
    if (!isPiece || (!cut && !alreadyClear)) {
      return { picture: source, empty: false, home: { cx: source.width / 2, cy: source.height / 2, zoom: 1 } as View };
    }
    const px = cut ? clearBackground(pixels, strength) : pixels;
    const box = contentBox(px);
    const canvas = document.createElement("canvas");
    canvas.width = source.width; canvas.height = source.height;
    const ctx = canvas.getContext("2d")!;
    const img = ctx.createImageData(px.width, px.height);
    img.data.set(px.data);
    ctx.putImageData(img, 0, 0);
    return { picture: canvas, empty: !box, home: drawn && box ? standView(source, box) : viewFor(source, 1, box ?? { x: 0, y: 0, w: source.width, h: source.height }) };
  }, [source, pixels, isPiece, cut, strength, alreadyClear, drawn]);

  const hold = useCallback((v: View) => holdView(source, aspect, v, !isPiece), [source, aspect, isPiece]);
  const [view, setView] = useState<View>(() => hold(home));
  const blackHome = useMemo(() => {
    const box = black && contentBox(black.getContext("2d")!.getImageData(0, 0, black.width, black.height));
    return box ? standView(black, box) : null;
  }, [black]);
  // Line it up again when the cut changes what is left of it.
  useEffect(() => { setView(hold(home)); }, [home, hold]);

  const frame = useRef<HTMLCanvasElement>(null);
  const small = useRef<(HTMLCanvasElement | null)[]>([]);
  useEffect(() => {
    if (frame.current) drawView(frame.current, picture, view, { round: isPiece && round });
    small.current.forEach((c, n) => {
      if (c && n === 1 && black && blackHome) drawView(c, black, sameView(view, home, blackHome), { edge: true });
      else if (c) drawView(c, picture, view, { round });
    });
  }, [picture, view, round, isPiece, black, blackHome, home]);

  // One finger moves, two fingers pinch, and the wheel zooms.
  const fingers = useRef(new Map<number, { x: number; y: number }>());
  const spread = () => {
    const [a, b] = [...fingers.current.values()];
    return a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0;
  };
  const onMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const last = fingers.current.get(e.pointerId);
    if (!last) return;
    const before = spread();
    fingers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const after = spread();
    const share = fingers.current.size;
    const dx = (e.clientX - last.x) / share, dy = (e.clientY - last.y) / share;
    const shown = e.currentTarget.getBoundingClientRect().width || 1;
    setView((v) => {
      const perPixel = frameBox(source, aspect, v).w / shown;
      return hold({ cx: v.cx - dx * perPixel, cy: v.cy - dy * perPixel, zoom: before && after ? v.zoom * (after / before) : v.zoom });
    });
  };
  const lift = (e: React.PointerEvent) => { fingers.current.delete(e.pointerId); };
  const nudge = (e: React.KeyboardEvent) => {
    const by = ({ ArrowLeft: [1, 0], ArrowRight: [-1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] } as Record<string, number[]>)[e.key];
    if (!by) return;
    e.preventDefault();
    setView((v) => {
      const f = frameBox(source, aspect, v);
      return hold({ ...v, cx: v.cx + (by[0] * f.w) / 25, cy: v.cy + (by[1] * f.h) / 25 });
    });
  };

  const save = async () => {
    setSaving(true);
    try {
      const blob = await exportView(picture, view, setup, setup.type, isPiece && round);
      onDone({ blob, ...(black && blackHome ? { black: await exportView(black, sameView(view, home, blackHome), setup, setup.type, false, true) } : {}) });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "We couldn't save that picture.");
      setSaving(false);
    }
  };

  const minZoom = isPiece ? 0.4 : 1;
  const tile = (n: number, side: "w" | "b") => black ? (
    <canvas ref={(c) => { small.current[n] = c; }} width={144} height={144} className="h-full w-full" aria-hidden />
  ) : (
    <Stand finish={finish[side === "w" ? "white" : "black"]} size={{ width: "100%", height: "100%", fontSize: "1.875rem" }}>
      <canvas ref={(c) => { small.current[n] = c; }} width={96} height={96} className="h-full w-full" aria-hidden />
    </Stand>
  );

  return (
    <Dialog open onOpenChange={(o) => { if (!o) onClose(); }}>
      <DialogContent className="sm:max-w-md max-h-[92dvh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="font-display">{setup.title}</DialogTitle>
          <DialogDescription>{setup.help}{kind === "cover" && !drawn && " Keep faces near the middle, and leave your game's name out of the picture. We add it for you."}</DialogDescription>
        </DialogHeader>

        <div className="@container relative">
          <canvas
            ref={frame}
            width={kind === "cover" ? 1000 : 600}
            height={kind === "cover" ? 525 : 600}
            tabIndex={0}
            role="img"
            aria-label="Your picture in its frame. Use the arrow keys to move it."
            className={`mx-auto w-full touch-none select-none cursor-move border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
              kind === "cover" ? "" : "max-w-64"} ${kind === "avatar" ? "rounded-full" : "rounded-md"}`}
            style={isPiece ? {
              background: "repeating-conic-gradient(var(--board-dark) 0 25%, var(--board-light) 0 50%) 0 0 / 100% 100%",
            } : undefined}
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              fingers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
            }}
            onPointerMove={onMove}
            onPointerUp={lift}
            onPointerCancel={lift}
            onWheel={(e) => setView((v) => hold({ ...v, zoom: v.zoom * (e.deltaY < 0 ? 1.08 : 0.93) }))}
            onKeyDown={nudge}
          />
          {/* Where the name lands on the card, so they can keep what matters clear of it. */}
          {kind === "cover" && name && <div aria-hidden className="pointer-events-none"><CoverName name={name} className="rounded-b-md" /></div>}
        </div>

        <Slider
          label="Size"
          value={(Math.log(view.zoom / minZoom) / Math.log(MAX_ZOOM / minZoom)) * 100}
          onChange={(n) => setView((v) => hold({ ...v, zoom: minZoom * (MAX_ZOOM / minZoom) ** (n / 100) }))}
        />

        {isPiece && (
          <>
            {!alreadyClear && (
              <div className="space-y-1">
                <Toggle on={cut} onChange={(v) => { setCut(v); if (v) setRound(false); }}>Remove the background</Toggle>
                {cut && (
                  <>
                    <Slider label="How much" value={strength} onChange={setStrength} />
                    <p className="text-xs text-muted-foreground">
                      {empty ? "That took everything away. Slide it back a little." : "Works best on a plain background, like a drawing on paper."}
                    </p>
                  </>
                )}
              </div>
            )}
            {!black && <Toggle on={round} onChange={setRound}>Round frame</Toggle>}
            <div className="flex items-center gap-3">
              <span className="flex">
                <Square>{tile(0, "w")}</Square>
                <Square dark>{tile(1, "b")}</Square>
              </span>
              <p className="text-sm text-muted-foreground">{black ? "White and Black on the board." : "On the board it stands on a light base for White and a dark one for Black."}</p>
            </div>
          </>
        )}

        <div>
          {!drawn && <OwnWork checked={own} onChange={setOwn} />}
          <p className="text-xs text-muted-foreground"><HouseRulesLink /></p>
        </div>
        <div className="flex gap-2">
          <Button type="button" variant="outline" className="flex-1 min-h-11" onClick={onClose}>Cancel</Button>
          <Button type="button" className="flex-1 min-h-11" onClick={save} disabled={saving || empty || !own}>Use this picture</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function Square({ dark, children }: { dark?: boolean; children: React.ReactNode }) {
  return <span className="block h-14 w-14 p-1" style={{ background: dark ? "var(--board-dark)" : "var(--board-light)" }}>{children}</span>;
}

function Toggle({ on, onChange, children }: { on: boolean; onChange: (v: boolean) => void; children: React.ReactNode }) {
  return (
    <label className="flex min-h-11 cursor-pointer items-center gap-3 text-sm font-medium">
      <input type="checkbox" className="h-5 w-5" checked={on} onChange={(e) => onChange(e.target.checked)} />
      {children}
    </label>
  );
}

function Slider({ label, value, onChange }: { label: string; value: number; onChange: (n: number) => void }) {
  return (
    <label className="flex min-h-11 items-center gap-3 text-sm">
      <span className="w-20 shrink-0">{label}</span>
      <input type="range" className="h-8 w-full" min={0} max={100} value={value} onChange={(e) => onChange(Number(e.target.value))} />
    </label>
  );
}

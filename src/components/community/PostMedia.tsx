import { useState } from "react";
import { ChevronLeft, ChevronRight, Play } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { postPictures, type PostPicture, type PostVideo } from "@/lib/post-media";

/** A player's pictures in a post. One shows whole, more share a square grid, and a tap opens them. */
export function PostPictures({ pictures }: { pictures: unknown }) {
  const all = postPictures(pictures);
  const [gone, setGone] = useState<string[]>([]);
  const [open, setOpen] = useState<number | null>(null);
  // One that was hidden a moment ago doesn't leave a broken picture behind.
  const pics = all.filter((p) => !gone.includes(p.src));
  if (!pics.length) return null;
  const lost = (p: PostPicture) => setGone((g) => [...g, p.src]);
  const one = pics.length === 1;
  return (
    <>
      <div className={one ? "" : "grid grid-cols-2 gap-1.5"}>
        {pics.map((p, i) => (
          <button key={p.src} type="button" aria-label={`Open ${p.alt}`} onClick={() => setOpen(i)}
            className={`block w-full overflow-hidden rounded-xl border bg-muted ${one ? "min-h-40" : pics.length === 3 && i === 0 ? "col-span-2 aspect-[2/1]" : "aspect-square"}`}>
            <img src={p.src} alt="" loading="lazy" onError={() => lost(p)} className={one ? "mx-auto max-h-[32rem] w-full object-contain" : "h-full w-full object-cover"} />
          </button>
        ))}
      </div>
      {open !== null && pics[open] && <Viewer pics={pics} at={open} onGo={setOpen} onClose={() => setOpen(null)} />}
    </>
  );
}

function Viewer({ pics, at, onGo, onClose }: { pics: PostPicture[]; at: number; onGo: (i: number) => void; onClose: () => void }) {
  const go = (step: number) => onGo((at + step + pics.length) % pics.length);
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-4xl p-3" onKeyDown={(e) => { if (pics.length > 1 && e.key === "ArrowRight") go(1); if (pics.length > 1 && e.key === "ArrowLeft") go(-1); }}>
        <DialogTitle className="pr-10 text-base">{pics.length > 1 ? `Picture ${at + 1} of ${pics.length}` : "Picture"}</DialogTitle>
        <DialogDescription className="sr-only">{pics[at].alt}</DialogDescription>
        <img src={pics[at].src} alt={pics[at].alt} className="mx-auto max-h-[75dvh] max-w-full rounded-lg object-contain" />
        {pics.length > 1 && (
          <div className="flex justify-between">
            <Button type="button" variant="outline" onClick={() => go(-1)}><ChevronLeft /> Back</Button>
            <Button type="button" variant="outline" onClick={() => go(1)}>Next <ChevronRight /></Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

/** A YouTube video in a post. Nothing comes from YouTube until someone presses play. */
export function PostVideoPlayer({ video }: { video: PostVideo }) {
  const [on, setOn] = useState(false);
  const shape = video.tall ? "mx-auto aspect-[9/16] max-h-[32rem]" : "aspect-video w-full";
  if (on) {
    return (
      <iframe
        title="Video from YouTube"
        src={`https://www.youtube-nocookie.com/embed/${video.id}?autoplay=1&playsinline=1&rel=0`}
        allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
        allowFullScreen
        referrerPolicy="strict-origin-when-cross-origin"
        className={`${shape} block rounded-xl border bg-black`}
      />
    );
  }
  return (
    <button type="button" onClick={() => setOn(true)} aria-label="Play the video from YouTube" className={`${shape} relative block overflow-hidden rounded-xl border bg-black text-white`}>
      <img src={`/api/public/video-img/${video.id}`} alt="" loading="lazy" onError={(e) => { e.currentTarget.hidden = true; }} className="h-full w-full object-cover opacity-85" />
      <span className="absolute inset-0 grid place-items-center"><span className="grid h-16 w-16 place-items-center rounded-full bg-black/70"><Play className="h-8 w-8" aria-hidden /></span></span>
      <span className="absolute bottom-2 left-2 rounded-md bg-black/70 px-2 py-1 text-xs">YouTube</span>
    </button>
  );
}

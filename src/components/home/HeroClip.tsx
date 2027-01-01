import { useEffect, useRef, useState } from "react";
import clip from "@/assets/welcome/clip.mp4";
import still from "@/assets/welcome/clip.webp";
import { YouTubeFrame } from "@/components/YouTubeFrame";
import { HeroBoard } from "@/components/home/HeroBoard";
import { ChevronLeft, Play } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { useAnimations } from "@/fx/prefs";
import { TRAILER_ID, TRAILER_URL } from "@/lib/about";

/** The welcome clip, with the trailer behind a small button. The trailer has sound and comes from
 *  YouTube, so it never starts by itself and nothing goes to YouTube before the tap. */
export function HeroClip({ paused = false }: { paused?: boolean }) {
  const [trailer, setTrailer] = useState(false);
  const watch = useRef<HTMLButtonElement>(null);
  const back = useRef<HTMLButtonElement>(null);
  const tapped = useRef(false);
  // The button that was tapped is gone, so the keyboard goes on from the one that took its place.
  useEffect(() => { if (tapped.current) (trailer ? back : watch).current?.focus({ preventScroll: true }); }, [trailer]);
  const show = (on: boolean) => { tapped.current = true; setTrailer(on); };

  if (trailer) {
    return (
      <div>
        <YouTubeFrame id={TRAILER_ID} title="The Prism Chess trailer" className="aspect-video w-full" />
        <div className="mt-1 flex items-center justify-between gap-2">
          <Button ref={back} type="button" variant="ghost" className="min-h-11 px-2" onClick={() => show(false)}><ChevronLeft /> Close the trailer</Button>
          <a href={TRAILER_URL} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center px-2 text-sm text-muted-foreground underline underline-offset-4 hover:text-foreground">Watch on YouTube</a>
        </div>
      </div>
    );
  }
  return (
    <div className="relative">
      <Clip paused={paused} />
      {/* Small, under the clip's words. The space around it takes the tap too. */}
      <button
        ref={watch}
        type="button"
        onClick={() => show(true)}
        className="absolute bottom-1 left-2 inline-flex h-7 items-center gap-1.5 rounded-md border border-white/25 bg-black/75 px-2 text-xs font-medium text-white after:absolute after:-inset-x-2 after:-bottom-1 after:-top-3 hover:bg-black sm:bottom-3 sm:left-4 sm:h-9 sm:px-3 sm:text-sm"
      >
        <Play className="h-3.5 w-3.5 sm:h-4 sm:w-4" aria-hidden /> Watch the trailer, 1 minute
      </button>
    </div>
  );
}

/** What the game is, in 20 seconds without sound: normal chess, new pieces, one of your own,
 *  and a friend to play. With animations off, on a data saver, or where the clip can't play,
 *  the small board stands here instead. It stops while it's out of sight. */
function Clip({ paused }: { paused: boolean }) {
  const moving = useAnimations();
  const video = useRef<HTMLVideoElement>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const v = video.current;
    if (!moving || failed || !v) return;
    if (paused) { v.pause(); return; }
    if ((navigator as { connection?: { saveData?: boolean } }).connection?.saveData) return setFailed(true);
    const seen = new IntersectionObserver(([entry]) => {
      // A pause that comes before the start isn't a refusal.
      if (entry.isIntersecting) v.play().catch((e: DOMException) => { if (e.name !== "AbortError") setFailed(true); });
      else v.pause();
    }, { threshold: 0.25 });
    seen.observe(v);
    return () => { seen.disconnect(); v.pause(); };
  }, [moving, failed, paused]);

  if (!moving || failed) return <HeroBoard paused={paused} />;
  return (
    <video
      ref={video}
      src={clip}
      poster={still}
      muted
      loop
      playsInline
      preload="none"
      aria-hidden
      tabIndex={-1}
      onError={() => setFailed(true)}
      className="block aspect-[7/3] w-full rounded-xl border bg-black object-cover"
    />
  );
}

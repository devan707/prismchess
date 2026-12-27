import { useEffect, useRef, useState } from "react";
import clip from "@/assets/welcome/clip.mp4";
import still from "@/assets/welcome/clip.webp";
import { HeroBoard } from "@/components/home/HeroBoard";
import { useAnimations } from "@/fx/prefs";

/** What the game is, in 20 seconds without sound: normal chess, new pieces, one of your own,
 *  and a friend to play. With animations off, on a data saver, or where the clip can't play,
 *  the small board stands here instead. It stops while it's out of sight. */
export function HeroClip() {
  const moving = useAnimations();
  const video = useRef<HTMLVideoElement>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const v = video.current;
    if (!moving || failed || !v) return;
    if ((navigator as { connection?: { saveData?: boolean } }).connection?.saveData) return setFailed(true);
    const seen = new IntersectionObserver(([entry]) => {
      // A pause that comes before the start isn't a refusal.
      if (entry.isIntersecting) v.play().catch((e: DOMException) => { if (e.name !== "AbortError") setFailed(true); });
      else v.pause();
    }, { threshold: 0.25 });
    seen.observe(v);
    return () => seen.disconnect();
  }, [moving, failed]);

  if (!moving || failed) return <HeroBoard />;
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

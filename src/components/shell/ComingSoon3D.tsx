import { useEffect, useRef, useState } from "react";
import tallClip from "@/assets/teaser/3d-tall.mp4";
import tallStill from "@/assets/teaser/3d-tall.webp";
import wideClip from "@/assets/teaser/3d-wide.mp4";
import wideStill from "@/assets/teaser/3d-wide.webp";
import { EmailAsk } from "@/components/EmailAsk";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { useAnimations } from "@/fx/prefs";
import { hasGivenEmail } from "@/lib/email-ask";

/** A look at 3D chess on Home. It isn't in the game yet, so nothing here says it is.
 *  The clip loads when it scrolls into view and stops when it leaves. Anyone who
 *  asked for less motion sees the still picture. */
export function ComingSoon3D({ signedIn }: { signedIn: boolean }) {
  const box = useRef<HTMLElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const animations = useAnimations();
  const [clip, setClip] = useState<string | null>(null);
  // Nobody is asked twice.
  const [canAsk, setCanAsk] = useState(false);
  const [asking, setAsking] = useState(false);
  useEffect(() => { if (!asking) setCanAsk(!hasGivenEmail()); }, [asking]);

  useEffect(() => {
    if (!animations || !box.current || matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setClip(null);
      return;
    }
    const seen = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        setClip((c) => c ?? (matchMedia("(min-width: 640px)").matches ? wideClip : tallClip));
        void video.current?.play().catch(() => {});
      } else {
        video.current?.pause();
      }
    }, { threshold: 0.35 });
    seen.observe(box.current);
    return () => seen.disconnect();
  }, [animations]);

  const fill = "absolute inset-0 h-full w-full object-cover object-[50%_25%]";
  return (
    <section ref={box} aria-labelledby="soon-3d" className="relative aspect-[4/5] overflow-hidden rounded-xl border bg-black sm:aspect-video">
      <picture>
        <source media="(min-width: 640px)" srcSet={wideStill} />
        <img src={tallStill} alt="A crystal king falls as its square of the board crumbles" loading="lazy" className={fill} />
      </picture>
      {clip && <video ref={video} src={clip} autoPlay muted loop playsInline aria-hidden tabIndex={-1} className={fill} />}
      <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-3 bg-gradient-to-t from-black/90 to-transparent px-4 pb-4 pt-16 text-white">
        <div>
          <h2 id="soon-3d" className="font-display text-2xl font-bold">3D chess</h2>
          <p className="text-sm font-medium text-white/85">Coming soon</p>
        </div>
        {canAsk && <Button variant="secondary" onClick={() => setAsking(true)}>Tell me when it's ready</Button>}
      </div>
      <Dialog open={asking} onOpenChange={setAsking}>
        <DialogContent className="sm:max-w-md" aria-describedby={undefined}>
          <DialogTitle className="sr-only">3D chess by email</DialogTitle>
          <EmailAsk audience={signedIn ? "player" : "visitor"} title="Want an email when 3D chess is ready?" onClose={() => setAsking(false)} />
        </DialogContent>
      </Dialog>
    </section>
  );
}

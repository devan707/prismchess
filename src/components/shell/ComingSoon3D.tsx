import { useRef, useState } from "react";
import { Play } from "@/components/icons";
import { Card } from "@/components/ui/card";

// Drop 3d.webp (the still) and 3d.mp4 (the short clip, no sound) in
// src/assets/teaser. With no still there, nothing shows.
const files = import.meta.glob<string>("../../assets/teaser/3d.{webp,mp4}", { eager: true, query: "?url", import: "default" });
const still = files["../../assets/teaser/3d.webp"];
const clip = files["../../assets/teaser/3d.mp4"];

/** A small look at 3D chess, which isn't in the game yet. */
export function ComingSoon3D() {
  const video = useRef<HTMLVideoElement>(null);
  const [playing, setPlaying] = useState(false);
  if (!still) return null;
  const media = "aspect-video w-full object-cover";
  return (
    <section aria-label="3D chess, coming soon">
      <Card className="overflow-hidden">
        <div className="relative">
          {clip ? (
            <video
              ref={video}
              src={clip}
              poster={still}
              preload="none"
              muted
              playsInline
              aria-label="One chess piece captures another on a 3D board"
              className={media}
              onEnded={() => { setPlaying(false); video.current?.load(); }}
            />
          ) : (
            <img src={still} alt="A chess game on a 3D board" loading="lazy" width={960} height={540} className={media} />
          )}
          {clip && !playing && (
            <button
              type="button"
              aria-label="Play the clip"
              onClick={() => { setPlaying(true); video.current?.play().catch(() => setPlaying(false)); }}
              className="absolute inset-0 flex cursor-pointer items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
            >
              <span className="prism-glass flex h-14 w-14 items-center justify-center rounded-full"><Play className="h-6 w-6" /></span>
            </button>
          )}
        </div>
        <div className="flex items-baseline justify-between gap-3 border-t px-4 py-3">
          <h2 className="title-card">3D chess</h2>
          <p className="text-sm text-muted-foreground">Coming soon</p>
        </div>
      </Card>
    </section>
  );
}

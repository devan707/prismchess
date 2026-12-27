import { Link } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import clip from "@/assets/teaser/cube.mp4";
import still from "@/assets/teaser/cube.webp";
import { MessageSquare } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useAnimations } from "@/fx/prefs";
import { NEW_BOARDS_TOPIC } from "@/lib/new-boards";

/** New board shapes are on their way, and players can say which should come first. No shape can be
 *  played yet, so the button goes to the forum and not to a game. */
export function NewBoards() {
  if (!NEW_BOARDS_TOPIC) return null;
  return (
    <Card aria-labelledby="new-boards" role="region" className="flex items-center gap-4 overflow-hidden lg:gap-6">
      <TurningCube />
      <div className="min-w-0 flex-1 space-y-2.5 py-3 pr-4 lg:space-y-3">
        <h2 id="new-boards" className="title-section px-0 text-balance">New boards are coming</h2>
        <p className="text-sm text-muted-foreground lg:text-base">A cube, a hexagon or a sphere: which would you play first?</p>
        <Button asChild variant="secondary">
          <Link to="/forum/$topicId" params={{ topicId: NEW_BOARDS_TOPIC }}><MessageSquare /> Have your say</Link>
        </Button>
      </div>
    </Card>
  );
}

/** A glass chess cube that turns without sound. It loads when it scrolls into view and stops when
 *  it leaves. With animations off or on a data saver, it's a still picture. */
function TurningCube() {
  const animations = useAnimations();
  const box = useRef<HTMLDivElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const [near, setNear] = useState(false);

  useEffect(() => {
    const line = (navigator as { connection?: { saveData?: boolean } }).connection;
    if (!animations || line?.saveData || !box.current) return setNear(false);
    const seen = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        setNear(true);
        void video.current?.play().catch(() => {});
      } else {
        video.current?.pause();
      }
    }, { threshold: 0.35 });
    seen.observe(box.current);
    return () => seen.disconnect();
  }, [animations]);

  const fill = "absolute inset-0 h-full w-full object-cover";
  return (
    <div ref={box} className="relative aspect-square w-36 shrink-0 self-stretch overflow-hidden bg-black sm:w-48 lg:w-56">
      <img src={still} alt="A cube made of small glass cubes, dark and light in turn, with chess pieces inside" loading="lazy" className={fill} />
      {near && <video ref={video} src={clip} autoPlay muted loop playsInline aria-hidden tabIndex={-1} className={fill} />}
    </div>
  );
}

import { useEffect, useMemo, useRef, useState } from "react";
import { PieceById } from "@/components/chess/PieceGlyph";
import { Pause, Play } from "@/components/icons";
import { useAnimations } from "@/fx/prefs";
import type { PieceDef } from "@/game/types";
import { LIBRARY } from "@/looks/catalog";
import { groupName, takingTurns } from "@/looks/strip";

/** Pixels a second. Slow enough to look at each one. */
const SPEED = 24;
const def = (id: string, name: string): PieceDef => ({ id: "u:sample", name, glyph: "❓", emoji: true, look: { from: "library", id } });

/** Looks from the gallery in a row to swipe through, a few of each group in turn. It drifts along by itself
 *  while it's on the screen, until somebody touches it. */
export function LooksStrip({ groups, each = 8 }: { groups: string[]; each?: number }) {
  const looks = useMemo(() => takingTurns(Object.values(LIBRARY), groups, each), [groups.join(), each]);
  const row = useRef<HTMLUListElement>(null);
  const moving = useAnimations();
  const [on, setOn] = useState(true);
  const runs = moving && on;

  useEffect(() => {
    const el = row.current;
    if (!runs || !el) return;
    let frame = 0, last = 0, at = el.scrollLeft;
    const step = (now: number) => {
      // The place is kept here, because a browser may round what it's told.
      if (last) el.scrollLeft = at = Math.min(at + (SPEED * Math.min(now - last, 100)) / 1000, el.scrollWidth - el.clientWidth);
      last = now;
      if (at >= el.scrollWidth - el.clientWidth - 1) { setOn(false); return; }
      frame = requestAnimationFrame(step);
    };
    const eye = new IntersectionObserver(([e]) => {
      cancelAnimationFrame(frame);
      last = 0;
      at = el.scrollLeft;
      if (e?.isIntersecting) frame = requestAnimationFrame(step);
    }, { threshold: 0.5 });
    eye.observe(el);
    return () => { eye.disconnect(); cancelAnimationFrame(frame); };
  }, [runs]);

  if (!looks.length) return null;
  const stop = () => setOn(false);
  const again = () => {
    const el = row.current;
    if (el && el.scrollLeft >= el.scrollWidth - el.clientWidth - 2) el.scrollLeft = 0;
    setOn(true);
  };
  return (
    <div data-quiet className="prism-panel prism-edge relative overflow-hidden rounded-xl border border-transparent">
      <ul ref={row} tabIndex={0} aria-label="New looks, scroll to see more" onPointerDown={stop} onWheel={stop} onKeyDown={stop}
        className="flex gap-2 overflow-x-auto overscroll-x-contain p-3 [scrollbar-width:none] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring [&::-webkit-scrollbar]:hidden">
        {looks.map((l) => (
          <li key={l.id} className="w-36 shrink-0 text-center">
            <span aria-hidden className="flex items-center justify-center rounded-md bg-piece-tile py-2 text-[2.4rem]">
              <PieceById id="u:sample" color="w" def={def(l.id, l.name)} lazy />
              <PieceById id="u:sample" color="b" def={def(l.id, l.name)} lazy />
            </span>
            <span className="mt-1.5 block truncate text-sm font-medium">{l.name}</span>
            <span className="block truncate text-xs text-muted-foreground">{groupName(l.group)}</span>
          </li>
        ))}
      </ul>
      {moving && (
        <button type="button" onClick={runs ? stop : again} aria-label={runs ? "Stop the looks from moving" : "Let the looks move"}
          className="absolute right-1 top-1 flex h-11 w-11 cursor-pointer items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
          <span className="flex h-7 w-7 items-center justify-center rounded-full border border-foreground/15 bg-background/80">{runs ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}</span>
        </button>
      )}
    </div>
  );
}

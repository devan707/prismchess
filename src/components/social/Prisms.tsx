import { useState } from "react";
import { scoreOf, type Score } from "@/lib/rating";
import { cn } from "@/lib/utils";

/** Five prisms, one for each part of the light. */
const LIGHT = ["#f3b0a8", "#edd39a", "#a9dfb4", "#93cdf0", "#cdb4f0"];

/** One prism: a glass wedge with two sides. */
export function Prism({ lit, color = LIGHT[4], className }: { lit?: boolean; color?: string; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden className={cn("h-7 w-7", className)} strokeLinejoin="round" strokeWidth={1.4}>
      <path d="M11 3 2.6 18.4 14.4 21.2Z" fill={lit ? color : "none"} stroke={lit ? color : "currentColor"} />
      <path d="M11 3 14.4 21.2 21.4 16.4Z" fill={lit ? `color-mix(in oklch, ${color} 62%, black)` : "none"} stroke={lit ? color : "currentColor"} />
    </svg>
  );
}

/** Tap one to rate: it and the ones before it light up. */
export function PrismPicker({ value, onPick, name, disabled }: { value: number; onPick: (n: number) => void; name: string; disabled?: boolean }) {
  const [over, setOver] = useState(0);
  const lit = over || value;
  return (
    <div role="group" aria-label={`Rate ${name}`} className="flex justify-center" onPointerLeave={() => setOver(0)}>
      {LIGHT.map((color, i) => {
        const n = i + 1;
        return (
          <button
            key={color} type="button" disabled={disabled} aria-pressed={value === n} aria-label={`${n} ${n === 1 ? "prism" : "prisms"} out of 5`}
            onPointerEnter={(e) => { if (e.pointerType === "mouse") setOver(n); }}
            onClick={() => { setOver(0); onPick(n); }}
            className="flex h-12 w-12 cursor-pointer items-center justify-center rounded-md text-muted-foreground transition-transform active:scale-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring motion-reduce:transition-none motion-reduce:active:scale-100"
          >
            <Prism lit={n <= lit} color={color} className="h-8 w-8" />
          </button>
        );
      })}
    </div>
  );
}

/** What players gave a game on average, small, for its card. Nothing until enough of them rated it. */
export function ScoreMark({ score, className }: { score?: Score; className?: string }) {
  const average = score && scoreOf(score);
  if (!average) return null;
  return (
    <span role="img" aria-label={`Rated ${average} out of 5 by ${score.count} players`} className={cn("inline-flex items-center gap-1 text-sm tabular-nums text-muted-foreground", className)}>
      <Prism lit className="h-3.5 w-3.5" />
      <span><span className="text-foreground">{average}</span>/5</span>
    </span>
  );
}

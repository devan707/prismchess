import { useEffect, useMemo, useRef, useState } from "react";
import { Board } from "@/components/chess/Board";
import { Play } from "@/components/icons";
import { planMove, settled } from "@/fx/plan";
import { useAnimations } from "@/fx/prefs";
import { statesOf } from "@/game/moments";
import type { Color, Design, GameState, Move } from "@/game/types";
import { VariantLooks } from "@/looks/context";

/** A look at the board before it starts, a breath between two moves, and time to see how it ended. */
const FIRST = 1100;
const BREATH = 650;
const LAST = 3200;

/** The last few moves of a game, playing by themselves for as long as someone looks at them.
 *  `moves` ends with the one it's about. A tap stops it, and starts it again. With animations
 *  off it shows how it ended, until someone taps it. */
export function MomentClip({ design, moves, from, side, className }: { design: Design; moves: Move[]; from: number; side: Color; className?: string }) {
  const states = useMemo(() => {
    try { return statesOf(design, moves).slice(from); } catch { return null; }
  }, [design, moves, from]);
  if (!states?.length) return <p className="rounded-md border p-4 text-sm text-muted-foreground">This moment can't be shown.</p>;
  return <VariantLooks art={design.art}><Playing states={states} side={side} className={className} /></VariantLooks>;
}

const nothing = () => [];
const still = () => false;

function Playing({ states, side, className }: { states: GameState[]; side: Color; className?: string }) {
  const last = states.length - 1;
  const moving = useAnimations();
  const [on, setOn] = useState(moving);
  const [at, setAt] = useState(moving ? 0 : last);
  const [seen, setSeen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const eye = new IntersectionObserver(([e]) => setSeen(e.isIntersecting), { threshold: 0.6 });
    eye.observe(box.current!);
    return () => eye.disconnect();
  }, []);

  const runs = on && seen;
  useEffect(() => {
    if (!runs) return;
    const plan = at > 0 && moving ? planMove(states[at - 1], states[at]) : null;
    const wait = at === last ? LAST : at === 0 ? FIRST : (plan ? settled(plan) : 300) + BREATH;
    const t = setTimeout(() => setAt(at === last ? 0 : at + 1), wait);
    return () => clearTimeout(t);
  }, [runs, at, last, moving, states]);

  const tap = () => {
    if (!on && at === last) setAt(0);
    setOn(!on);
  };
  return (
    <div ref={box} className={`relative ${className ?? ""}`}>
      <Board quiet disabled state={states[at]} humanColor={side} flipped={false} legalFor={nothing} onMove={still} />
      <button type="button" onClick={tap} aria-label={on ? "Stop the clip" : "Play the clip"}
        className="absolute inset-0 z-30 grid cursor-pointer place-items-center rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
        {!on && <span className="grid h-14 w-14 place-items-center rounded-full bg-black/70 text-white"><Play className="h-7 w-7" aria-hidden /></span>}
      </button>
    </div>
  );
}

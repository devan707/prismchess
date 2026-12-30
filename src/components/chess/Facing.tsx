import { ArrowUp } from "@/components/icons";
import { wayWords } from "@/game/facing";
import { cn } from "@/lib/utils";

const GOLD = "#f2b632", EDGE = "rgb(38 26 4 / 0.75)";
/** How far round a way is on screen, clockwise from up. `turned` is Black's side at the bottom. */
export const angleOf = (way: number, turned?: boolean) => ((way + (turned ? 4 : 0)) % 8) * 45;

/** Which way a piece faces: an arc on that side of its square. */
export function FacingArc({ way, turned, inner }: { way: number; turned?: boolean; /** Its armor is drawn there too, so it moves in a little. */ inner?: boolean }) {
  const arc = "M20 13.5A47 47 0 0 1 80 13.5";
  return (
    <svg aria-hidden data-faces={way} viewBox="0 0 100 100" className="pointer-events-none absolute inset-0 z-[13] h-full w-full" style={{ transform: `rotate(${angleOf(way, turned)}deg)${inner ? " scale(0.86)" : ""}` }}>
      <path d={arc} fill="none" stroke={EDGE} strokeWidth="11" strokeLinecap="round" />
      <path d={arc} fill="none" stroke={GOLD} strokeWidth="6.5" strokeLinecap="round" />
    </svg>
  );
}

const STEEL = "#a9d6ff", HALVES = "M22 11.5Q31 6.2 41 4.7L37.5 9M78 11.5Q69 6.2 59 4.7L62 10";
/** The sides from which a piece can't be taken, by their place in SIDES: a plate on each. Where the
 *  armor broke, two bits of it are left. */
export function ArmorSides({ sides, broken = [], way, turned }: { sides: number[]; broken?: number[]; way: number; turned?: boolean }) {
  return (
    <svg aria-hidden data-armor={sides.join()} data-broken={broken.join() || undefined} viewBox="0 0 100 100" className="pointer-events-none absolute inset-0 z-[13] h-full w-full" style={{ transform: `rotate(${angleOf(way, turned)}deg)` }}>
      {sides.map((k) => (
        <g key={k} transform={`rotate(${k * 90} 50 50)`} fill="none" strokeLinecap="round">
          <path d="M22 11.5A47 47 0 0 1 78 11.5" stroke="rgb(10 24 40 / 0.8)" strokeWidth="9" />
          <path d="M22 11.5A47 47 0 0 1 78 11.5" stroke={STEEL} strokeWidth="5" />
        </g>
      ))}
      {broken.map((k) => (
        <g key={k} transform={`rotate(${k * 90} 50 50)`} fill="none" strokeLinecap="round" strokeLinejoin="round">
          <path d={HALVES} stroke="rgb(10 24 40 / 0.8)" strokeWidth="8" />
          <path d={HALVES} stroke={STEEL} strokeWidth="4" />
        </g>
      ))}
    </svg>
  );
}

/** On a square beside a piece that's being turned: tap it and the piece faces that way. */
export function TurnMark({ way, turned }: { way: number; turned?: boolean }) {
  const arrow = "M50 74V34M31 48 50 28 69 48";
  return (
    <svg aria-hidden data-turn={way} viewBox="0 0 100 100" className="pointer-events-none absolute inset-0 z-20 h-full w-full" style={{ transform: `rotate(${angleOf(way, turned)}deg)` }}>
      <path d={arrow} fill="none" stroke={EDGE} strokeWidth="17" strokeLinecap="round" strokeLinejoin="round" />
      <path d={arrow} fill="none" stroke={GOLD} strokeWidth="10" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** The ways that lead off the board have no square to tap, so they're buttons under it. */
export function TurnButtons({ ways, color, turned, onTurn }: { ways: number[]; color: "w" | "b"; turned?: boolean; onTurn: (way: number) => void }) {
  return ways.length ? (
    <span role="group" aria-label="Turn it off the board" className="flex gap-1.5">
      {[...ways].sort((a, b) => ((angleOf(a, turned) + 90) % 360) - ((angleOf(b, turned) + 90) % 360)).map((way) => (
        <button
          key={way}
          type="button"
          aria-label={`Turn it to face ${wayWords(way, color)}`}
          onClick={() => onTurn(way)}
          className={cn("flex h-10 w-10 items-center justify-center rounded-full bg-popover shadow-lg ring-2 focus-visible:outline-none focus-visible:ring-ring")}
          style={{ color: GOLD, ["--tw-ring-color" as string]: GOLD }}
        >
          <ArrowUp className="h-5 w-5" style={{ transform: `rotate(${angleOf(way, turned)}deg)` }} />
        </button>
      ))}
    </span>
  ) : null;
}

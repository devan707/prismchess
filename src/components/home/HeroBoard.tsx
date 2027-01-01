import { useEffect, useState } from "react";
import arrow from "@/assets/fx/arrow.webp";
import { useAnimations } from "@/fx/prefs";

const ART = import.meta.glob<string>("@/assets/sets/marble/{A_white,W_white,P_white,Q_white,N_black,R_black,P_black,K_black}.webp", {
  eager: true, query: "?url", import: "default",
});
const art = (name: string) => Object.entries(ART).find(([path]) => path.endsWith(`/${name}.webp`))?.[1];

/** Column and row on a board 7 wide and 3 tall. Null once it's captured. */
type Spot = [number, number] | null;
// Each line is one piece and where it stands after every move: the Archer shoots
// the knight, the rook takes a pawn, the queen takes the rook.
const PIECES: { name: string; at: Spot[] }[] = [
  { name: "W_white", at: [[0, 1]] },
  { name: "P_white", at: [[0, 2]] },
  { name: "A_white", at: [[1, 2]] },
  { name: "N_black", at: [[3, 0], null] },
  { name: "P_white", at: [[5, 2], [5, 2], null] },
  { name: "R_black", at: [[5, 0], [5, 0], [5, 2], null] },
  { name: "Q_white", at: [[2, 2], [2, 2], [2, 2], [5, 2]] },
  { name: "K_black", at: [[6, 0]] },
  { name: "P_black", at: [[4, 0]] },
  { name: "P_black", at: [[6, 1]] },
];
const WAIT = [1600, 1700, 1500, 2600];
const left = (c: number) => `${(c / 7) * 100}%`;
const top = (r: number) => `${(r / 3) * 100}%`;

/** A few moves that play by themselves, to show what the game is. It stands in
 *  where HeroClip can't play. With animations off it's a still picture. */
export function HeroBoard({ paused = false }: { paused?: boolean }) {
  const moving = useAnimations();
  const [move, setMove] = useState(0);
  const [round, setRound] = useState(0);

  useEffect(() => {
    if (!moving) { setMove(0); return; }
    if (paused) return;
    const t = setTimeout(() => {
      if (move === WAIT.length - 1) { setRound((n) => n + 1); setMove(0); } else setMove(move + 1);
    }, WAIT[move]);
    return () => clearTimeout(t);
  }, [moving, move, paused]);

  // Halfway in the still picture, otherwise from the Archer to the knight.
  const flight: [number, number] = !moving ? [2, 1] : move === 0 ? [1, 2] : [3, 0];
  return (
    <div
      aria-hidden
      className="relative aspect-[7/3] overflow-hidden rounded-xl border bg-board-dark"
      style={{ backgroundImage: "conic-gradient(var(--board-dark) 25%, var(--board-light) 0 50%, var(--board-dark) 0 75%, var(--board-light) 0)", backgroundSize: `${200 / 7}% ${200 / 3}%`, backgroundPosition: "0 0" }}
    >
      <div key={round} className="absolute inset-0 animate-in fade-in duration-500">
        {PIECES.map(({ name, at }, i) => {
          const now = at[Math.min(move, at.length - 1)];
          const spot = now ?? at.filter((s) => s !== null).at(-1)!;
          return (
            <img
              key={i}
              src={art(name)}
              alt=""
              className="absolute h-1/3 w-[14.2857%] object-contain p-[1%] transition-all duration-500"
              style={{ left: left(spot[0]), top: top(spot[1]), opacity: now ? 1 : 0, transitionDelay: now ? "0ms" : "350ms", zIndex: now ? 1 : 0 }}
            />
          );
        })}
        <span
          className="absolute z-[2] flex h-1/3 w-[14.2857%] items-center justify-center transition-all duration-300 ease-in"
          style={{ left: left(flight[0]), top: top(flight[1]), opacity: moving && move !== 1 ? 0 : 1 }}
        >
          <span
            className={`block aspect-[3/1] w-full -rotate-45 bg-left bg-no-repeat ${moving && move === 1 ? "animate-out fade-out fill-mode-forwards delay-300 duration-200" : ""}`}
            style={{ backgroundImage: `url(${arrow})`, backgroundSize: "800% auto", backgroundPosition: "0 50%" }}
          />
        </span>
      </div>
    </div>
  );
}

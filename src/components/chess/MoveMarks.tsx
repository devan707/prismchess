import type { CSSProperties, ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * The marks for where a piece can go. The board, the piece cards and their keys, the guides
 * and the piece builder all draw these, so a mark means and looks the same everywhere.
 *
 * Put one inside a square that is `relative`. On squares smaller than a board's, set
 * `--square` to the square's width, and the lines get thinner with it.
 */
export const MARK_COLOR = {
  /** It can go there, but not take there. */
  move: "var(--color-board-legal)",
  /** It can take there too. */
  attack: "var(--color-board-attack)",
  /** An enemy stands there to be taken. */
  capture: "var(--color-board-capture)",
  shoot: "var(--color-board-shoot)",
  magic: "var(--color-board-magic)",
};

/** A line this wide on the board, and less on smaller squares. */
const line = (px: number) => `clamp(1.5px, calc(var(--square, 60px) * ${px / 40}), ${px}px)`;
const INSET = "min(4px, calc(var(--square, 60px) * 0.1))";

export type MoveMarkKind = "move" | "attack" | "capture" | "swap" | "bring";

/** A dot where it can go, a ring round what it can take or trade places with. Purple is magic: a
 *  ring round a piece it works on, and a dot where it can put one.
 *  Dots are thin rings where someone only looks. */
export function MoveMark({ kind, looking, className }: { kind: MoveMarkKind; looking?: boolean; className?: string }) {
  const dot = kind === "move" || kind === "attack" || kind === "bring";
  const color = kind === "swap" || kind === "bring" ? MARK_COLOR.magic : MARK_COLOR[kind];
  const edge = (px: number) => `inset 0 0 0 ${line(px)} ${color}`;
  const style: CSSProperties = dot
    ? { width: "max(30%, 6px)", height: "max(30%, 6px)", ...(looking ? { boxShadow: edge(2) } : { background: color }) }
    : { inset: INSET, boxShadow: edge(kind === "swap" ? 3 : looking ? 2 : 4) };
  return <span aria-hidden className={cn("pointer-events-none absolute z-[2] block rounded-full", dot && "inset-0 m-auto", className)} style={style} />;
}

/** The target of a shot: a ring with a cross in it, in a color of its own. Red when an
 *  enemy stands there to be hit. Where the piece can also walk, the cross makes room for
 *  the dot of that move. The dark edge keeps it clear on every board. */
export function ShootMark({ hit, walks, className }: { hit?: boolean; walks?: "move" | "attack"; className?: string }) {
  const ink = hit ? MARK_COLOR.capture : MARK_COLOR.shoot;
  const lines = walks ? "" : "M12 3v18M3 12h18";
  return (
    <svg aria-hidden viewBox="0 0 24 24" fill="none" className={cn("pointer-events-none", className)}>
      <g stroke="rgb(20 12 24 / 0.55)" strokeWidth="4.6">
        <circle cx="12" cy="12" r="9" />
        <path d={lines} />
      </g>
      <g stroke={ink} strokeWidth="2.6">
        <circle cx="12" cy="12" r="9" />
        <path d={lines} />
      </g>
      <circle cx="12" cy="12" r={walks ? 5.6 : 2.8} fill={walks ? MARK_COLOR[walks] : ink} />
    </svg>
  );
}

/** The light of a fallen piece's ghost. With an edge where a Necromancer can raise it. */
export function GhostMark({ raise, className }: { raise?: boolean; className?: string }) {
  return (
    <span
      aria-hidden
      className={cn("pointer-events-none absolute block rounded-md", className)}
      style={{
        inset: INSET,
        background: "radial-gradient(circle, rgba(168,85,247,0.4) 0%, rgba(168,85,247,0.15) 55%, transparent 75%)",
        boxShadow: raise ? `inset 0 0 0 ${line(2)} rgba(168,85,247,0.9), 0 0 min(14px, calc(var(--square, 60px) * 0.25)) rgba(168,85,247,0.6)` : undefined,
      }}
    />
  );
}

/** A square beside a Prism, where a piece changes sides. */
export function PrismMark({ className }: { className?: string }) {
  return (
    <span
      aria-hidden
      className={cn("pointer-events-none absolute inset-0 block", className)}
      style={{
        background:
          "linear-gradient(135deg, rgba(255,59,59,0.18), rgba(255,159,28,0.18), rgba(255,225,77,0.18), rgba(74,222,128,0.18), rgba(56,189,248,0.18), rgba(167,139,250,0.18))",
        boxShadow: "inset 0 0 0 1px rgba(255,255,255,0.25)",
      }}
    />
  );
}

/** A Prism's square in the list of moves, under a piece that it turned. It is a few pixels wide
 *  there, so its light is stronger than on the board. */
export function TurnedMark() {
  return (
    <span
      aria-hidden
      className="pointer-events-none absolute inset-0 block rounded-sm"
      style={{
        // As in --prism-line, which is black on the light theme.
        background: "linear-gradient(100deg, oklch(0.82 0.09 20), oklch(0.88 0.08 85), oklch(0.87 0.08 155), oklch(0.83 0.08 235), oklch(0.81 0.1 310))",
      }}
    />
  );
}

/** Round the mark of a move that a piece has only before it first moves. For cards only:
 *  on the board, a mark shows only while the move is there. */
export function FirstMoveMark({ className }: { className?: string }) {
  return (
    <svg aria-hidden viewBox="0 0 24 24" fill="none" className={cn("pointer-events-none absolute inset-0 z-[2] h-full w-full", className)}>
      <circle cx="12" cy="12" r="7.6" stroke="rgb(20 12 24 / 0.8)" strokeWidth="2.6" />
      <circle cx="12" cy="12" r="7.6" stroke="white" strokeWidth="1.3" strokeDasharray="2.9 1.875" />
    </svg>
  );
}

/** Round a square that it can only go to now and then, in the color of what an ability does. */
export function RestMark() {
  return (
    <svg aria-hidden viewBox="0 0 24 24" fill="none" className="pointer-events-none absolute inset-0 z-[2] h-full w-full">
      <circle cx="12" cy="12" r="8.6" stroke="rgb(20 12 24 / 0.8)" strokeWidth="3.6" />
      <circle cx="12" cy="12" r="8.6" stroke="var(--color-board-magic)" strokeWidth="2.2" />
    </svg>
  );
}

/** A mark in a key, the size of a letter. On a square of the board, its color looks as it does there. */
export function KeyMark({ square, children }: { square?: CSSProperties; children: ReactNode }) {
  return (
    <span
      aria-hidden
      className={cn("relative block shrink-0", square ? "h-[1.125rem] w-[1.125rem] rounded-sm" : "h-4 w-4")}
      style={{ "--square": "16px", ...square } as CSSProperties}
    >
      {children}
    </span>
  );
}

/** What the marks mean, for the key under a picture. */
export const MARK_KEY: ["attack" | "move" | "capture" | "shoot", string, ReactNode][] = [
  ["attack", "Moves or takes", <MoveMark key="attack" kind="attack" />],
  ["move", "Only moves", <MoveMark key="move" kind="move" />],
  ["capture", "Only takes", <MoveMark key="capture" kind="capture" />],
  ["shoot", "Shoots", <ShootMark key="shoot" className="absolute inset-[8%] h-[84%] w-[84%]" />],
];

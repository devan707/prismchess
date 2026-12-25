import { useEffect, useState, type ReactNode } from "react";
import { Clock } from "@/components/icons";
import { formatClock } from "@/lib/time-control";

interface Props {
  name: string;
  /** A short note beside the name, such as the computer's level. */
  note?: string;
  isTurn: boolean;
  /** Reads the time left. Leave out for a game without a clock. */
  timeLeft?: () => number;
  /** The clock is counting down right now. */
  running?: boolean;
  /** Turns red below this many milliseconds. */
  lowAt?: number;
  children?: ReactNode;
  /** A second line under the name: what this player has captured. */
  under?: ReactNode;
  /** Takes the place of the name for a moment, such as a tip about a piece. */
  instead?: ReactNode;
}

/** One player above or below the board, with their clock. */
export function PlayerStrip({ name, note, isTurn, timeLeft, running = false, lowAt = 30_000, children, under, instead }: Props) {
  const [, tick] = useState(0);
  useEffect(() => {
    if (!running) return;
    const t = setInterval(() => tick((n) => n + 1), 100);
    return () => clearInterval(t);
  }, [running]);
  const left = timeLeft?.();
  const low = left !== undefined && left < lowAt;
  return (
    <div
      className={`w-full board-width rounded-lg border bg-card px-3 flex ${under ? "h-13 shrink-0 short:h-11" : "min-h-11 py-2"} items-center justify-between gap-3 ${isTurn ? "prism-edge" : ""}`}
    >
      {instead ?? (
        <div className="min-w-0 short:flex short:items-center short:gap-2">
          <div className="truncate leading-5 short:min-w-9">
            <span className="font-display font-semibold">{name}</span>
            {note && <span className="ml-2 text-xs text-muted-foreground">{note}</span>}
          </div>
          {under}
        </div>
      )}
      <div className="flex shrink-0 items-center gap-2">
        {children}
        {left !== undefined && (
          <div
            role="timer"
            aria-label={`${name}, time left`}
            className={`flex items-center gap-1 rounded-md px-2 py-0.5 font-mono text-base tabular-nums ${
              isTurn ? "bg-secondary font-semibold" : "text-muted-foreground"
            } ${low ? "text-destructive" : ""}`}
          >
            <Clock className="h-3.5 w-3.5" /> {formatClock(left)}
          </div>
        )}
      </div>
    </div>
  );
}

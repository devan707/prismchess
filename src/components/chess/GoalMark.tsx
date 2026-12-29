import type { Goal } from "@/game/game-rules";

const FILL: Record<Goal, string> = { both: "oklch(0.8 0.15 85)", w: "oklch(0.97 0.01 85)", b: "oklch(0.25 0.02 280)" };

/** A square that wins for whoever gets there: a gold star, or a white or black one for one side only. */
export function GoalMark({ whose }: { whose: Goal }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden className="pointer-events-none absolute inset-[14%] h-[72%] w-[72%] opacity-80">
      <path d="M12 1.8l3 6.6 7.2.8-5.4 4.8 1.5 7.1L12 17.5l-6.3 3.6 1.5-7.1L1.8 9.2 9 8.4z" fill={FILL[whose]} stroke={whose === "b" ? "oklch(0.9 0.02 85)" : "oklch(0.3 0.04 60)"} strokeWidth="1.2" strokeLinejoin="round" />
    </svg>
  );
}

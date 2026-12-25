import { cn } from "@/lib/utils";

/** The target of a shot: a ring with a cross in it, in a color of its own. Red when an
 *  enemy stands there to be hit. Where the piece can also walk, the cross makes room for
 *  the dot of a move. The dark edge keeps it clear on every board. */
export function ShootMark({ hit, walks, className }: { hit?: boolean; walks?: boolean; className?: string }) {
  const ink = hit ? "var(--color-board-capture)" : "var(--color-board-shoot)";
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
      <circle cx="12" cy="12" r={walks ? 5.6 : 2.8} fill={walks ? "var(--color-board-legal)" : ink} />
    </svg>
  );
}

/** Something that is neither a move nor a capture, such as raising a piece or swapping places. */
export function MagicMark({ className }: { className?: string }) {
  const shape = "M12 2.5 21.5 12 12 21.5 2.5 12Z";
  return (
    <svg aria-hidden viewBox="0 0 24 24" className={cn("pointer-events-none", className)}>
      <path d={shape} fill="none" stroke="rgb(20 12 24 / 0.55)" strokeWidth="4.4" strokeLinejoin="round" />
      <path d={shape} fill="var(--color-board-magic)" fillOpacity="0.28" stroke="var(--color-board-magic)" strokeWidth="2.4" strokeLinejoin="round" />
    </svg>
  );
}

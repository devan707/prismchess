import type { CSSProperties, ReactNode } from "react";

interface Props {
  board: ReactNode;
  rows: number;
  cols: number;
  /** The settings. They scroll while the board stays in view. */
  children: ReactNode;
  /** Shown above the board and pinned with it, like a title and a Done button. */
  bar?: ReactNode;
  /** Shown under the board and pinned with it. Keep it to a line. */
  note?: ReactNode;
  /** While the board itself is what they work on: it takes more of the screen than the settings do. */
  big?: boolean;
}

/**
 * A board that stays in view while its settings change. On an upright phone it
 * sticks to the top at under half the screen's height. On a computer, or a
 * phone on its side, it sits on the left with the settings on the right.
 *
 * Its scrolling parent must not clip it: no `overflow-hidden` in between.
 */
export function BoardBeside({ board, rows, cols, children, bar, note, big }: Props) {
  return (
    <div className="beside:grid beside:items-start beside:gap-x-6 beside:grid-cols-[minmax(0,1fr)_minmax(15rem,24rem)]">
      <div className="sticky top-[var(--bar,0px)] z-20 -mx-3 space-y-2 border-b border-border bg-background px-3 sm:-mx-4 sm:px-4 py-2.5 beside:mx-0 beside:border-b-0 beside:bg-transparent beside:px-0">
        {bar}
        <div
          className="mx-auto w-[min(100%,calc(var(--tall)*var(--shape)))] beside:w-[min(100%,40rem,calc((100svh-5.5rem)*var(--shape)))]"
          // A board with many rows needs more height, or its squares are too small to tap.
          style={{ "--shape": cols / rows, "--tall": big ? "60svh" : rows > 12 ? "46svh" : "38svh" } as CSSProperties}
        >
          {board}
        </div>
        {note}
      </div>
      <div className="min-w-0 pb-[max(2rem,env(safe-area-inset-bottom))] pt-4 beside:pt-2">
        {children}
      </div>
    </div>
  );
}

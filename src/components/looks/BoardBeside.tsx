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
  /** Space for two columns of settings on wide screens. */
  wide?: boolean;
}

/**
 * A board that stays in view while its settings change. On an upright phone it
 * sticks to the top at under half the screen's height. On a computer, or a
 * phone on its side, it sits on the left with the settings on the right.
 *
 * Its scrolling parent must not clip it: no `overflow-hidden` in between.
 */
export function BoardBeside({ board, rows, cols, children, bar, note, wide }: Props) {
  return (
    <div
      className={`beside:grid beside:items-start beside:gap-x-6 beside:grid-cols-[minmax(0,1fr)_minmax(15rem,24rem)] ${
        wide ? "xl:grid-cols-[minmax(0,1fr)_37rem]" : ""
      }`}
    >
      <div className="sticky top-0 z-20 -mx-4 space-y-2 bg-background px-4 py-2 shadow-[0_10px_12px_-10px_rgb(0_0_0/0.6)] beside:mx-0 beside:px-0 beside:shadow-none">
        {bar}
        <div
          className="mx-auto w-[min(100%,calc(38svh*var(--shape)))] beside:w-[min(100%,40rem,calc((100svh-5.5rem)*var(--shape)))]"
          style={{ "--shape": cols / rows } as CSSProperties}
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

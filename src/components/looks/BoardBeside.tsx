import { useEffect, useState, type CSSProperties, type ReactNode } from "react";

import { BoardViewport } from "@/components/designer/BoardViewport";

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
  const [size, setSize] = useState("small");
  useEffect(() => { const kept = localStorage.getItem("prism:board-view-size"); if (kept && ["small", "medium", "large"].includes(kept)) setSize(kept); }, []);
  const tall = size === "small" ? "18svh" : size === "large" ? "42svh" : "27svh";
  return (
    <div className="beside:grid beside:items-start beside:gap-x-6 beside:grid-cols-[minmax(0,1fr)_minmax(15rem,24rem)]">
      <div className="sticky top-[var(--bar,3.5rem)] z-20 -mx-3 space-y-2 border-b border-border bg-background px-3 sm:-mx-4 sm:px-4 py-2.5 beside:mx-0 beside:border-b-0 beside:bg-transparent beside:px-0">
        {bar}
        <div
          className="mx-auto w-full"
          // A board with many rows needs more height, or its squares are too small to tap.
          style={{ "--shape": cols / rows, "--tall": big ? "48svh" : tall } as CSSProperties}
        >
          <BoardViewport viewportClassName="mx-auto w-[min(100%,calc(var(--tall)*var(--shape)))] beside:w-[min(100%,40rem,calc(var(--tall)*var(--shape)))]" sizeControl={<select aria-label="Board size on screen" className="h-11 rounded-md border bg-background px-1 text-xs" value={size} onChange={e=>{setSize(e.target.value);localStorage.setItem("prism:board-view-size",e.target.value);}}>{["small","medium","large"].map(s=><option key={s} value={s}>{s.charAt(0).toUpperCase()+s.slice(1)}</option>)}</select>}>{board}</BoardViewport>
        </div>
        {note}
      </div>
      <div className="min-w-0 [&_button]:scroll-mt-[65svh] [&_input]:scroll-mt-[65svh] [&_select]:scroll-mt-[65svh] beside:[&_button]:scroll-mt-24 beside:[&_input]:scroll-mt-24 beside:[&_select]:scroll-mt-24 pb-[max(6rem,env(safe-area-inset-bottom))] pt-4 beside:pt-2">
        {children}
      </div>
    </div>
  );
}

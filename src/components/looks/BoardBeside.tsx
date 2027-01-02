import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";

import { Button } from "@/components/ui/button";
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
  /** The parts of what's being made, in view with the board on a phone and over the settings on a computer. */
  tabs?: ReactNode;
  /** Which of them is open. A new one starts at its top. */
  page?: string;
}

/**
 * A board that stays in view while its settings change. On an upright phone it
 * sticks to the top at under half the screen's height. On a computer, or a
 * phone on its side, it sits on the left with the settings on the right.
 *
 * Its scrolling parent must not clip it: no `overflow-hidden` in between.
 */
export function BoardBeside({ board, rows, cols, children, bar, note, big, tabs, page }: Props) {
  const [size, setSize] = useState("medium");
  const pinned = useRef<HTMLDivElement>(null), settings = useRef<HTMLDivElement>(null), was = useRef(page);
  useEffect(() => {
    if (was.current === page) return;
    was.current = page;
    const under = pinned.current?.getBoundingClientRect(), at = settings.current?.getBoundingClientRect();
    if (!under || !at) return;
    // Side by side, the page itself starts again. Under each other, the settings start right under the board.
    const by = at.left >= under.right ? -window.scrollY : at.top - under.bottom;
    if (by < 0) window.scrollBy({ top: by, behavior: "instant" });
  }, [page]);
  useEffect(() => { const kept = localStorage.getItem("prism:board-view-size"); if (kept && ["small", "medium", "large"].includes(kept)) setSize(kept); }, []);
  const tall = size === "small" ? "27svh" : size === "large" ? "44svh" : "34svh", wide = size === "small" ? "52svh" : size === "large" ? "80svh" : "66svh";
  const next = { small: "medium", medium: "large", large: "small" }[size]!;
  const resize = () => { setSize(next); localStorage.setItem("prism:board-view-size", next); };
  return (
    <div className="beside:grid beside:items-start beside:gap-x-6 beside:grid-cols-[minmax(0,1fr)_minmax(15rem,24rem)]">
      <div ref={pinned} className="sticky top-[var(--bar,3.5rem)] z-20 -mx-3 space-y-2 border-b border-border bg-background px-3 sm:-mx-4 sm:px-4 py-2.5 beside:mx-0 beside:border-b-0 beside:bg-transparent beside:px-0">
        {bar}
        <div
          className="mx-auto w-full"
          // A board with many rows needs more height, or its squares are too small to tap.
          style={{ "--shape": cols / rows, "--tall": big ? "48svh" : tall, "--wide": wide } as CSSProperties}
        >
          <BoardViewport beside viewportClassName="w-[min(calc(100%-3.25rem),calc(var(--tall)*var(--shape)))] beside:w-[min(calc(100%-3.25rem),44rem,calc(var(--wide)*var(--shape)))]" sizeControl={<Button type="button" variant="outline" className="h-10 w-11 px-0 text-xs" aria-label={`Board size on screen: ${size}. Make it ${next}`} title="Board size on screen" onClick={resize}>{size[0].toUpperCase()}</Button>}>{board}</BoardViewport>
        </div>
        {note}
        {tabs && <div className="beside:hidden">{tabs}</div>}
      </div>
      <div ref={settings} className="min-w-0 [&_button]:scroll-mt-[65svh] [&_input]:scroll-mt-[65svh] [&_select]:scroll-mt-[65svh] beside:[&_button]:scroll-mt-24 beside:[&_input]:scroll-mt-24 beside:[&_select]:scroll-mt-24 pb-[max(6rem,env(safe-area-inset-bottom))] pt-4 beside:pt-2">
        {tabs && <div className="mb-4 hidden beside:block">{tabs}</div>}
        {children}
      </div>
    </div>
  );
}

import type { ReactNode } from "react";

/** One thing to start from, in the row below. Give it a width for a phone. */
export const STARTER = "block shrink-0 snap-start overflow-hidden rounded-lg border transition hover:border-foreground/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:w-auto";

/** What something new can start from: slides sideways on a phone, and all in view on a wider screen. */
export function StartRow({ title, more, wide, children }: { title: string; more?: ReactNode; /** Its columns there, such as "sm:grid-cols-4". */ wide: string; children: ReactNode }) {
  return (
    <div>
      <div className="flex min-h-11 items-center justify-between gap-3">
        <h3 className="px-1 font-sans text-sm font-medium tracking-normal text-muted-foreground">{title}</h3>
        {more}
      </div>
      <div className={`-mx-3 flex snap-x scroll-px-3 gap-2.5 overflow-x-auto px-3 pb-1 pt-0.5 sm:mx-0 sm:grid sm:px-0 ${wide}`}>{children}</div>
    </div>
  );
}

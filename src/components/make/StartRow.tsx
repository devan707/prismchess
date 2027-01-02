import type { ReactNode } from "react";

/** One thing to start from, in the row below. Give it a width for a phone. */
export const STARTER = "block shrink-0 snap-start overflow-hidden rounded-lg border bg-card transition hover:border-foreground/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:w-auto";

/** What something new can start from: slides sideways on a phone, and all in view on a wider screen. It sits in a card. */
export function StartRow({ title, wide, children }: { title: string; /** Its columns there, such as "sm:grid-cols-4". */ wide: string; children: ReactNode }) {
  return (
    <div className="mt-3">
      <h3 className="mb-1.5 font-body text-xs font-medium tracking-normal text-muted-foreground">{title}</h3>
      <div className={`-mx-3 flex snap-x scroll-px-3 gap-2 overflow-x-auto px-3 pb-0.5 [scrollbar-width:none] sm:mx-0 sm:grid sm:px-0 [&::-webkit-scrollbar]:hidden ${wide}`}>{children}</div>
    </div>
  );
}

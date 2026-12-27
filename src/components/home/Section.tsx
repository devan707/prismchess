import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { ChevronRight } from "@/components/icons";

/** One part of Home: its name, and where the rest of it lives. */
export function Section({ title, to, search, onMore, moreOnPhone, more = "All", children }: {
  title: string;
  to?: string;
  search?: Record<string, string>;
  /** Shows the rest right here instead of on another page. */
  onMore?: () => void;
  /** On a computer everything already shows, so the button for it goes. */
  moreOnPhone?: boolean;
  more?: string;
  children: ReactNode;
}) {
  const look = "inline-flex min-h-11 shrink-0 cursor-pointer items-center gap-0.5 text-sm font-medium text-primary";
  return (
    <section className="space-y-2">
      <div className="flex min-h-11 items-center justify-between gap-3">
        <h2 className="title-section">{title}</h2>
        {to && (
          <Link to={to as never} search={search as never} aria-label={`${more}: ${title}`} className={look}>
            {more} <ChevronRight className="h-4 w-4" aria-hidden />
          </Link>
        )}
        {onMore && <button type="button" onClick={onMore} aria-label={`${more}: ${title}`} className={`${look} ${moreOnPhone ? "lg:hidden" : ""}`}>{more}</button>}
      </div>
      {children}
    </section>
  );
}

/** Cards side by side that slide sideways. Give each one a width and shrink-0.
 *  With `wide`, such as "lg:grid-cols-5", a computer shows them all as a grid instead. */
export function Row({ children, wide }: { children: ReactNode; wide?: string }) {
  return (
    <div className={`relative -mx-3 overflow-x-auto px-3 sm:-mx-4 sm:px-4 ${wide ? "lg:mx-0 lg:overflow-visible lg:px-0" : ""}`}>
      <div className={`flex snap-x scroll-px-3 gap-3 pb-2 ${wide ? `lg:grid lg:pb-0 lg:*:w-auto! ${wide}` : ""}`}>{children}</div>
    </div>
  );
}

import type { ReactNode } from "react";
import { Link, useCanGoBack, useRouter } from "@tanstack/react-router";
import { ArrowLeft } from "@/components/icons";

export const BAR = "sticky top-0 z-30 border-b border-foreground/10 bg-background/70 pt-[env(safe-area-inset-top)] backdrop-blur-xl";

const arrow = "inline-flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-md text-foreground/80 hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

/** The arrow at the top left. It goes back to wherever the player came from, or
 *  to `to` when this is the first page they opened. */
export function BackArrow({ to, onClick }: { to?: string; onClick?: () => void }) {
  const router = useRouter();
  const canGoBack = useCanGoBack();
  if (onClick) {
    return (
      <button type="button" aria-label="Back" onClick={onClick} className={arrow}>
        <ArrowLeft className="h-5 w-5" />
      </button>
    );
  }
  return (
    <Link
      to={(to ?? "/") as never}
      aria-label="Back"
      className={arrow}
      onClick={(e) => {
        if (!canGoBack || e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
        e.preventDefault();
        router.history.back();
      }}
    >
      <ArrowLeft className="h-5 w-5" />
    </Link>
  );
}

interface PageBarProps {
  title: ReactNode;
  /** A short line under the title, such as whose turn it is. */
  note?: ReactNode;
  /** Where the arrow goes when there is nothing to go back to. */
  back?: string;
  /** Replaces the arrow's own step, for a page that has to ask first. */
  onBack?: () => void;
  /** Up to three buttons at the right end. */
  children?: ReactNode;
  width?: string;
}

/** The bar at the top of every page that isn't one of the five tabs. */
export function PageBar({ title, note, back, onBack, children, width = "max-w-3xl" }: PageBarProps) {
  // On a phone, a long name takes two smaller lines instead of being cut off.
  const long = typeof title === "string" && title.length > 22;
  return (
    <header className={BAR}>
      <div className={`mx-auto flex h-14 items-center gap-1 pl-1 pr-2 sm:pr-3 ${width}`}>
        <BackArrow to={back} onClick={onBack} />
        <div className="min-w-0 flex-1">
          <h1
            title={typeof title === "string" ? title : undefined}
            className={`font-display font-bold leading-tight ${long ? "line-clamp-2 text-sm [overflow-wrap:anywhere] sm:block sm:truncate sm:text-lg" : "truncate text-lg"}`}
          >
            {title}
          </h1>
          {note && <div className="truncate text-xs text-muted-foreground">{note}</div>}
        </div>
        {children && <div className="flex shrink-0 items-center gap-1">{children}</div>}
      </div>
    </header>
  );
}

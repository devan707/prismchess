import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from "react";
import type { Home } from "@/components/icons";
import { cn } from "@/lib/utils";

/** The named buttons along the bottom of a game, where the tabs are elsewhere. */
export function GameTools({ children }: { children: ReactNode }) {
  return (
    <div role="toolbar" aria-label="Game" className="fixed inset-x-0 bottom-0 z-40 border-t border-foreground/10 bg-background/85 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl">
      <div className="mx-auto grid max-w-3xl auto-cols-fr grid-flow-col">{children}</div>
    </div>
  );
}

interface Props extends ButtonHTMLAttributes<HTMLButtonElement> {
  icon: typeof Home;
  label: string;
  /** For a tool that is on or off. */
  on?: boolean;
}

export const GameTool = forwardRef<HTMLButtonElement, Props>(({ icon: Icon, label, on, className, children, ...props }, ref) => (
  <button
    ref={ref}
    type="button"
    aria-pressed={on}
    className={cn(
      "relative flex h-14 cursor-pointer flex-col items-center justify-center gap-0.5 text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-40",
      on && "text-primary",
      className,
    )}
    {...props}
  >
    {on && <span aria-hidden className="absolute inset-x-0 -top-px h-0.5 bg-(image:--prism-line)" />}
    <Icon className="h-5 w-5" />
    <span className="text-[11px] font-semibold tracking-wide">{label}</span>
    {children}
  </button>
));
GameTool.displayName = "GameTool";

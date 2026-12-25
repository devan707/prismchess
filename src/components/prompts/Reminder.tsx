import type { ReactNode } from "react";
import { X } from "@/components/icons";
import { cn } from "@/lib/utils";

/** The one shape every reminder has: what to do next, and a way to close it. */
export function Reminder({ title, line, onClose, children, className }: {
  title: string;
  line?: string;
  onClose: () => void;
  children?: ReactNode;
  className?: string;
}) {
  return (
    <section aria-label={title} className={cn("relative rounded-xl border p-4 text-left animate-in fade-in duration-300 motion-reduce:animate-none", className)}>
      <h2 className="title-card pr-9">{title}</h2>
      {line && <p className="mt-1 text-sm text-muted-foreground">{line}</p>}
      {children && <div className="mt-3">{children}</div>}
      <button
        type="button"
        aria-label="Close"
        onClick={onClose}
        className="absolute right-0 top-0 flex h-11 w-11 cursor-pointer items-center justify-center text-muted-foreground hover:text-foreground"
      >
        <X className="h-4 w-4" />
      </button>
    </section>
  );
}

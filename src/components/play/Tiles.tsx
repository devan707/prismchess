import { useId, type ReactNode } from "react";

/** One question with a few large answers in a row. */
export function Tiles<T extends string>({ title, value, onChange, options, columns }: {
  title: string;
  /** null when none of the answers is the one in use. */
  value: T | null;
  onChange: (v: T) => void;
  options: { value: T; label: string; hint?: string; icon?: ReactNode }[];
  /** For more answers than fit in one row. */
  columns?: number;
}) {
  const id = useId();
  return (
    <section className="space-y-2">
      <h2 id={id} className="px-1 font-display text-base font-semibold">{title}</h2>
      <div
        role="radiogroup"
        aria-labelledby={id}
        className="grid gap-2"
        style={{ gridTemplateColumns: `repeat(${columns ?? options.length}, minmax(0, 1fr))` }}
      >
        {options.map((o) => (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={value === o.value}
            onClick={() => onChange(o.value)}
            className={`flex min-h-12 cursor-pointer flex-col items-center justify-center gap-0.5 rounded-md border bg-card px-1 py-2 text-center text-sm font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
              value === o.value ? "prism-edge" : "border-input hover:border-foreground/60"
            }`}
          >
            {o.icon}
            <span>{o.label}</span>
            {o.hint && <span className="text-xs font-normal text-muted-foreground">{o.hint}</span>}
          </button>
        ))}
      </div>
    </section>
  );
}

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
      <h2 id={id} className="title-section">{title}</h2>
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
            className="pick min-h-12 flex-col gap-0.5 px-1 py-2 font-semibold"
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

import type { LucideIcon } from "@/components/icons";

export interface Part<T extends string> { id: T; name: string; icon: LucideIcon; /** How many it has of this. */ n?: number }

/** Everything that something is made of, in view the whole time, with how much of each it has. One is open. */
export function PartTabs<T extends string>({ label, parts, on, onPick }: { label: string; parts: Part<T>[]; on: T; onPick: (id: T) => void }) {
  return (
    <div role="tablist" aria-label={label} className="flex gap-1">
      {parts.map(({ id, name, icon: Icon, n = 0 }) => (
        // data-free: a visitor may look around in what the Wizard made them, without an account.
        <button key={id} type="button" role="tab" aria-selected={on === id} data-then={`tab-${id}`} data-free onClick={() => onPick(id)} className={`pick relative min-h-12 min-w-0 flex-1 flex-col gap-0.5 px-0 py-1 leading-tight lg:min-h-14 ${parts.length > 5 ? "text-[0.68rem]" : "text-xs"}`}>
          <Icon aria-hidden className="h-[1.1rem] w-[1.1rem]" />
          {name}
          {n > 0 && <span aria-hidden className="absolute right-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[0.65rem] font-bold leading-none text-primary-foreground">{n}</span>}
        </button>
      ))}
    </div>
  );
}

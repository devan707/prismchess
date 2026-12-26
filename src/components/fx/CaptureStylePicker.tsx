import { useMemo, useState } from "react";
import { EXIT_CHOICES } from "@/fx/catalog";
import type { CaptureStyle } from "@/fx/types";
import { VariantLooks } from "@/looks/context";
import { CaptureSample } from "./CaptureSample";

const OWN = "Each piece's own way";
export const exitName = (id: CaptureStyle | undefined) =>
  EXIT_CHOICES.find((e) => e.id === id)?.name ?? OWN;

interface Props {
  value: CaptureStyle | undefined;
  onChange: (next: CaptureStyle | undefined) => void;
}

/** One way for every captured piece in a game to leave, normal pieces included. */
export function CaptureStylePicker({ value, onChange }: Props) {
  const [round, setRound] = useState(0);
  const art = useMemo(() => ({ capture: value }), [value]);
  const pick = (id: CaptureStyle | undefined) => {
    onChange(id);
    setRound((n) => n + 1);
  };
  return (
    <div className="grid items-start gap-3 sm:grid-cols-2">
      <div className="space-y-2">
        <div role="radiogroup" aria-label="Captures" className="flex flex-wrap gap-1.5">
          {[{ id: undefined, name: OWN }, ...EXIT_CHOICES].map((e) => (
            <button
              key={e.name}
              type="button"
              role="radio"
              aria-checked={value === e.id}
              onClick={() => pick(e.id)}
              className={`min-h-11 cursor-pointer rounded-md border px-3 py-2 text-left text-sm font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                value === e.id ? "prism-edge" : "hover:border-foreground/40"
              }`}
            >
              {e.name}
            </button>
          ))}
        </div>
        <p className="text-xs text-muted-foreground">
          For every piece in this game, normal ones too. A piece you made with its own pick keeps
          it.
        </p>
      </div>
      <VariantLooks art={art}>
        <CaptureSample round={round} />
      </VariantLooks>
    </div>
  );
}

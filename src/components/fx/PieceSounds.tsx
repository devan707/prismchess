import { useSoundPrefs } from "@/audio/prefs";
import type { SoundName } from "@/audio/sounds";
import { SoundButton } from "@/components/audio/SoundSettings";
import { attackSound, CAPTURE_SOUNDS, MOVE_SOUNDS } from "@/fx/catalog";
import type { PieceFx } from "@/fx/types";
import type { PieceDef } from "@/game/types";
import { sfx } from "@/lib/sfx";

interface Props {
  value: PieceFx | undefined;
  onChange: (next: PieceFx | undefined) => void;
  /** The piece as it stands in the builder. */
  piece: PieceDef;
}

type Which = "move" | "captureSound";
type Choice = { id?: string; name: string; sound: SoundName };
const list = (from: Record<string, { name: string; sound: SoundName }>): Choice[] =>
  Object.entries(from).map(([id, { name, sound }]) => ({ id, name, sound }));
const MOVES: Choice[] = [{ name: "Usual tap", sound: "move" }, ...list(MOVE_SOUNDS)];
const CAPTURES = list(CAPTURE_SOUNDS);

/** Lets a piece's maker pick what it sounds like. Each tap plays the sound. */
export function PieceSounds({ value, onChange, piece }: Props) {
  const { effects } = useSoundPrefs();
  const pick = (which: Which, { id, sound }: Choice) => {
    const { [which]: _was, ...rest } = value ?? {};
    const next = id ? ({ ...rest, [which]: id } as PieceFx) : rest;
    onChange(Object.keys(next).length ? next : undefined);
    void sfx.hear(sound);
  };
  const row = (which: Which, label: string, choices: Choice[]) => {
    // Something saved that we don't know plays the usual sound, so that is what is shown.
    const on = choices.find((c) => c.id && c.id === value?.[which]) ?? choices[0];
    return (
      <div className="space-y-1.5">
        <p id={`sound-${which}`} className="text-xs font-medium">
          {label}
        </p>
        <div role="group" aria-labelledby={`sound-${which}`} className="flex flex-wrap gap-2">
          {choices.map((c) => (
            <button
              key={c.name}
              type="button"
              className="pick"
              aria-pressed={c === on}
              onClick={() => pick(which, c)}
            >
              {c.name}
            </button>
          ))}
        </div>
      </div>
    );
  };

  return (
    <section className="prism-panel rounded-lg border p-4 space-y-3">
      <div>
        <h2 className="title-section">7. How it sounds (optional)</h2>
        <p className="text-xs text-muted-foreground">
          Tap one to hear it. Whoever plays with this piece hears it too.
        </p>
      </div>
      {!effects.on && (
        <div className="flex items-center gap-1 text-sm" role="status">
          <SoundButton /> Sound effects are off on this device.
        </div>
      )}
      {row("move", "When it moves", MOVES)}
      {row("captureSound", "When it captures", [
        { name: "Match the attack", sound: attackSound(piece) },
        ...CAPTURES,
      ])}
    </section>
  );
}

import type { ReactNode } from "react";
import { Check } from "@/components/icons";
import { PieceById } from "@/components/chess/PieceGlyph";
import { PIECE_LIBRARY } from "@/game/pieces";
import type { Color } from "@/game/types";
import { BOARDS, SETS } from "@/looks/catalog";
import { squareStyle, useLooks, VariantLooks } from "@/looks/context";
import type { BoardTheme } from "@/looks/types";

const SAMPLE: [string, Color][] = [
  ["K", "w"],
  ["N", "b"],
  ["A", "w"],
  ["Q", "b"],
];

interface PickerProps {
  /** null = no choice made here. */
  value: string | null;
  onChange: (id: string | null) => void;
  /** Name for "no choice", e.g. "Let each game choose". Leave out to hide it. */
  autoLabel?: string;
  /** Picture for "no choice": what would show. */
  auto?: ReactNode;
}

/** Choose a chess set. Each option shows four of its real pieces. */
export function SetPicker({ value, onChange, autoLabel, auto }: PickerProps) {
  return (
    <div role="radiogroup" aria-label="Chess set" className="grid grid-cols-2 gap-2">
      {autoLabel && (
        <Option selected={value === null} onClick={() => onChange(null)} name={autoLabel}>
          {auto}
        </Option>
      )}
      {SETS.map((s) => (
        <Option key={s.id} selected={value === s.id} onClick={() => onChange(s.id)} name={s.name}>
          <VariantLooks asMade art={{ set: s.id }}>
            <SetSample />
          </VariantLooks>
        </Option>
      ))}
    </div>
  );
}

/** Choose the colors of the board. */
export function BoardPicker({ value, onChange, autoLabel, auto }: PickerProps) {
  return (
    <div role="radiogroup" aria-label="Board" className="grid grid-cols-3 gap-2">
      {autoLabel && (
        <Option selected={value === null} onClick={() => onChange(null)} name={autoLabel}>
          {auto}
        </Option>
      )}
      {BOARDS.map((b) => (
        <Option key={b.id} selected={value === b.id} onClick={() => onChange(b.id)} name={b.name}>
          <BoardSample theme={b} />
        </Option>
      ))}
    </div>
  );
}

export function BoardSample({ theme }: { theme: BoardTheme }) {
  return (
    <span className="grid h-10 w-full grid-cols-4" aria-hidden>
      {Array.from({ length: 8 }, (_, i) => (
        <span key={i} style={squareStyle(theme, (i + Math.floor(i / 4)) % 2 === 0)} />
      ))}
    </span>
  );
}

/** Four pieces in the set that applies where this is rendered. */
export function SetSample() {
  const { board } = useLooks();
  return (
    <span className="grid w-full grid-cols-4" aria-hidden>
      {SAMPLE.map(([id, color], i) => (
        <span
          key={id}
          className="relative flex aspect-square items-center justify-center"
          style={squareStyle(board, i % 2 === 0)}
        >
          <PieceById id={id} color={color} def={PIECE_LIBRARY[id]} className="text-[1.3rem]" />
        </span>
      ))}
    </span>
  );
}

function Option({
  selected,
  onClick,
  name,
  children,
}: {
  selected: boolean;
  onClick: () => void;
  name: string;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      onClick={onClick}
      className={`flex cursor-pointer flex-col overflow-hidden rounded-md border text-left transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
        selected ? "prism-edge" : "hover:border-foreground/40"
      }`}
    >
      {children}
      <span className="flex items-start justify-between gap-1 px-2 py-1.5 text-xs font-medium">
        <span className="min-w-0 break-words">{name}</span>
        {selected && <Check aria-hidden className="h-3.5 w-3.5 shrink-0" />}
      </span>
    </button>
  );
}

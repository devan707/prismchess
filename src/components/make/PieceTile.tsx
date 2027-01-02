import { PieceById } from "@/components/chess/PieceGlyph";
import type { Slot } from "@/game/templates";

/** One kind of piece in a game. A tap opens everything that can change about it. */
export function PieceTile({ slot: { id, def, was }, changed, onClick }: { slot: Slot; changed: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      data-then={`piece:${id}`}
      onClick={onClick}
      aria-label={`Change the ${def.name}`}
      className={`flex cursor-pointer flex-col items-center rounded-md border p-1.5 text-center transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${changed ? "prism-edge" : "hover:border-foreground/40"}`}
    >
      <span aria-hidden className="flex w-full justify-center rounded-sm bg-piece-tile py-1 text-[2rem]"><PieceById id={id} color="w" def={def} /></span>
      <span className="mt-1 block w-full truncate text-sm font-medium">{def.name}</span>
      {was.length > 0 && <span className="block w-full truncate text-xs text-muted-foreground">was {was.map((d) => d.name).join(", ")}</span>}
    </button>
  );
}

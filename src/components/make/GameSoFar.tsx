import { ChevronRight } from "@/components/icons";
import { rulesInWords } from "@/game/explain";
import { buildRegistry } from "@/game/pieces";
import { pieceCount } from "@/game/placing";
import { sizeInWords } from "@/game/squares";
import type { Design } from "@/game/types";

/** The whole game in a few lines. Each one leads to where it's set. */
export function GameSoFar({ design, onOpen }: { design: Design; onOpen: (part: "board" | "pieces" | "rules") => void }) {
  const registry = buildRegistry(design.customPieces), names = [...new Set(design.placements.map((p) => registry[p.pieceId]?.name))].filter(Boolean);
  const rows = [
    ["board", "Board", sizeInWords(design)],
    ["pieces", "Pieces", names.length ? `${pieceCount(design)} on the board: ${names.join(", ")}` : "None yet"],
    ["rules", "Rules", rulesInWords(design).slice(0, 3).join(" ")],
  ] as const;
  return (
    <section aria-label="Your game so far" className="prism-panel rounded-lg border px-3.5 pb-1.5 pt-2.5">
      <h2 className="text-[0.95rem] font-bold">Your game so far</h2>
      <ul className="mt-1 divide-y">
        {rows.map(([part, name, says]) => (
          <li key={part}>
            <button type="button" data-free onClick={() => onOpen(part)} className="flex min-h-11 w-full cursor-pointer items-center gap-2 py-1.5 text-left text-sm leading-snug focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
              <span className="min-w-0 flex-1"><span className="text-muted-foreground">{name}: </span>{says}</span>
              <ChevronRight aria-hidden className="h-4 w-4 shrink-0 text-muted-foreground" />
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

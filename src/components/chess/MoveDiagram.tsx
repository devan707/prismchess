import { PIECE_LIBRARY } from "@/game/pieces";
import { PieceById } from "./PieceGlyph";
import { JuggernautGlyph } from "./JuggernautGlyph";
import type { PieceId } from "@/game/types";
import { MagicMark, ShootMark } from "./MoveMarks";
import { buildDiagram, type Marker, type Scenario } from "./diagrams";

// Fixed marker colors (oklch so they render correctly regardless of theme tokens).
const MOVE_FILL = "oklch(0.72 0.17 150 / 0.7)";
const MOVE_GLOW = "oklch(0.72 0.17 150 / 0.5)";
const CAPTURE_BORDER = "oklch(0.65 0.22 25 / 0.9)";
const CAPTURE_FILL = "oklch(0.65 0.22 25 / 0.22)";
const BOTH_BORDER = "oklch(0.78 0.17 75 / 0.9)";
const BOTH_FILL = "oklch(0.78 0.17 75 / 0.2)";
const BOTH_DOT = "oklch(0.78 0.17 75 / 0.95)";

const square = (border: string, background: string) => (
  <span className="inline-block h-2.5 w-2.5 rounded-sm" style={{ border: `2px solid ${border}`, background }} />
);
/** What each mark means, in the words that players' own pieces use. Only the ones in the picture are listed. */
const KEY: Array<[Marker, string, React.ReactNode]> = [
  ["m", "Moves", <span className="inline-block h-2 w-2 rounded-full" style={{ background: MOVE_FILL }} />],
  ["a", "Takes", square(CAPTURE_BORDER, CAPTURE_FILL)],
  ["b", "Moves or takes", square(BOTH_BORDER, BOTH_FILL)],
  ["s", "Shoots", <ShootMark className="h-3.5 w-3.5" />],
  ["g", "Magic", <MagicMark className="h-3.5 w-3.5" />],
];

interface Props {
  id: PieceId;
  color?: "w" | "b";
  /** Pixel size cap for the grid — diagram scales to fit. */
  maxSize?: number;
}

export function MoveDiagram({ id, color = "w", maxSize = 180 }: Props) {
  const diag = buildDiagram(id);
  const def = PIECE_LIBRARY[id];
  if (!diag || !def) return null;

  // Crop the grid to actually-used cells (in case markers fall off the edge).
  const cells: Array<{ r: number; c: number; kind: "center" | Marker | "empty"; magic?: boolean }> = [];
  for (let r = 0; r < diag.rows; r++) {
    for (let c = 0; c < diag.cols; c++) {
      const isCenter = diag.center.some((cc) => cc.r === r && cc.c === c);
      if (isCenter) {
        cells.push({ r, c, kind: "center" });
        continue;
      }
      const here = diag.markers.filter((m) => m.r === r && m.c === c);
      const hit = here.find((m) => m.type !== "g");
      cells.push({ r, c, kind: hit ? hit.type : "empty", magic: here.some((m) => m.type === "g") });
    }
  }

  const used = new Set(diag.markers.map((m) => m.type));
  const cellSize = Math.floor(Math.min(maxSize / diag.cols, maxSize / diag.rows));

  return (
    <div className="flex flex-col items-center gap-1.5">
      <div
        className="rounded-md border bg-muted/40 p-1"
        style={{
          display: "grid",
          gridTemplateColumns: `repeat(${diag.cols}, ${cellSize}px)`,
          gridTemplateRows: `repeat(${diag.rows}, ${cellSize}px)`,
          gap: 1,
        }}
        aria-hidden
      >
        {cells.map(({ r, c, kind, magic }) => {
          const checker = (r + c) % 2 === 0 ? "bg-piece-tile" : "bg-piece-tile/70";
          let overlay: React.ReactNode = null;
          if (kind === "m") {
            overlay = (
              <span
                className="absolute inset-0 m-auto rounded-full animate-pulse"
                style={{
                  width: "45%",
                  height: "45%",
                  background: MOVE_FILL,
                  boxShadow: `0 0 6px ${MOVE_GLOW}`,
                }}
              />
            );
          } else if (kind === "a") {
            overlay = (
              <span
                className="absolute inset-1 rounded-sm animate-pulse"
                style={{
                  border: `2px solid ${CAPTURE_BORDER}`,
                  background: CAPTURE_FILL,
                }}
              />
            );
          } else if (kind === "s") {
            overlay = <ShootMark className="absolute inset-0 m-auto h-[72%] w-[72%]" />;
          } else if (kind === "b") {
            overlay = (
              <>
                <span
                  className="absolute inset-1 rounded-sm"
                  style={{
                    border: `2px solid ${BOTH_BORDER}`,
                    background: BOTH_FILL,
                  }}
                />
                <span
                  className="absolute inset-0 m-auto rounded-full animate-pulse"
                  style={{
                    width: "30%",
                    height: "30%",
                    background: BOTH_DOT,
                  }}
                />
              </>
            );
          }

          const friend = diag.friends?.find((f) => f.r === r && f.c === c);

          // Juggernaut special: render the proper top-down titan glyph spanning
          // both occupied cells (anchored on the FRONT cell, extending downward).
          let centerNode: React.ReactNode = null;
          if (kind === "center") {
            if (id === "J") {
              // Horizontal pair — render the 2-wide glyph anchored on the LEFT half (center[0]).
              const isAnchor = diag.center[0] && r === diag.center[0].r && c === diag.center[0].c;
              centerNode = isAnchor ? (
                <JuggernautGlyph color={color} orientation="horizontal" facing="up" />
              ) : null;
            } else {
              centerNode = (
                <PieceById id={id} color={color} def={def} className="h-[80%] w-[80%]" />
              );
            }
          }


          return (
            <div
              key={`${r}-${c}`}
              className={`relative ${checker} rounded-[2px] flex items-center justify-center`}
              style={{ overflow: "visible" }}
            >
              {centerNode}
              {magic && <MagicMark className="absolute inset-0 h-full w-full" />}
              {friend && <PieceById id={friend.id} color={color} def={PIECE_LIBRARY[friend.id]} className="relative h-[66%] w-[66%]" />}
              {overlay}
            </div>
          );
        })}
      </div>

      {used.size > 0 && (
        <ul className="flex max-w-[240px] flex-wrap justify-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
          {KEY.filter(([type]) => used.has(type)).map(([type, words, mark]) => (
            <li key={type} className="flex items-center gap-1.5">
              {mark}
              {type === "g" ? (diag.magic ?? words) : words}
            </li>
          ))}
        </ul>
      )}

      {diag.note && (
        <p className="text-xs text-muted-foreground italic text-center max-w-[220px] leading-snug">
          {diag.note}
        </p>
      )}

      {diag.scenario && (
        <ScenarioGrid
          scenario={diag.scenario}
          color={color}
          cellSize={cellSize}
        />
      )}


      {/* Necromancer-only: miniature ghost + undead preview */}
      {id === "M" && (
        <div className="flex items-center justify-center gap-4 mt-1">
          <div className="flex flex-col items-center gap-0.5">
            <span className="text-[9px] uppercase tracking-wide text-muted-foreground">Ghost</span>
            <div
              className="relative flex items-center justify-center rounded-md"
              style={{ width: cellSize * 1.2, height: cellSize * 1.2 }}
            >
              {/* Spirit-glow background matching Board.tsx Spirit View */}
              <div
                className="absolute inset-0 rounded-md pointer-events-none"
                aria-hidden
                style={{
                  background:
                    "radial-gradient(circle, rgba(168,85,247,0.45) 0%, rgba(168,85,247,0.18) 55%, transparent 75%)",
                }}
              />
              <span className="opacity-50 text-[1.1rem]" aria-hidden>
                <PieceById id="P" color={color} def={PIECE_LIBRARY["P"]} className="h-[70%] w-[70%]" />
              </span>
            </div>
          </div>
          <div className="flex flex-col items-center gap-0.5">
            <span className="text-[9px] uppercase tracking-wide text-muted-foreground">Undead</span>
            <div
              className="relative flex items-center justify-center rounded-md"
              style={{ width: cellSize * 1.2, height: cellSize * 1.2 }}
            >
              {/* Green glow matching PieceGlyph undead filter */}
              <div
                className="absolute inset-0 pointer-events-none rounded-full"
                aria-hidden
                style={{
                  background:
                    "radial-gradient(circle, rgba(74,222,128,0.55) 0%, rgba(74,222,128,0.18) 45%, transparent 70%)",
                  filter: "blur(2px)",
                }}
              />
              <span
                className="text-[1.1rem]"
                aria-hidden
                style={{
                  filter: color === "w"
                    ? "brightness(0) saturate(100%) invert(1) drop-shadow(0 0 1.5px rgba(0,0,0,0.9)) drop-shadow(0 0 4px rgba(74,222,128,0.95)) drop-shadow(0 0 8px rgba(34,197,94,0.7))"
                    : "brightness(0) drop-shadow(0 0 1.5px rgba(255,255,255,0.95)) drop-shadow(0 0 4px rgba(74,222,128,0.95)) drop-shadow(0 0 8px rgba(34,197,94,0.7))",
                }}
              >
                {PIECE_LIBRARY["N"].glyph}
              </span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/** Compact worked-example grid: friendlies, enemies, and a numbered path. */
function ScenarioGrid({
  scenario,
  color,
  cellSize,
}: {
  scenario: Scenario;
  color: "w" | "b";
  cellSize: number;
}) {
  const enemyColor: "w" | "b" = color === "w" ? "b" : "w";
  const size = Math.max(20, Math.floor(cellSize * 0.85));
  const stepIndex = new Map<string, number>();
  scenario.path.forEach((p, i) => stepIndex.set(`${p.r},${p.c}`, i + 1));
  const finalKey = scenario.path.length
    ? `${scenario.path[scenario.path.length - 1].r},${scenario.path[scenario.path.length - 1].c}`
    : "";
  const friendAt = (r: number, c: number) =>
    scenario.friends.find((f) => f.r === r && f.c === c);
  const enemyAt = (r: number, c: number) =>
    scenario.enemies.find((e) => e.r === r && e.c === c);

  return (
    <div className="flex flex-col items-center gap-1 mt-2 border-t border-border/40 pt-2 w-full">
      <span className="text-[9px] uppercase tracking-wide text-muted-foreground">
        Example
      </span>
      <div
        className="rounded-md border bg-muted/30 p-1"
        style={{
          display: "grid",
          gridTemplateColumns: `repeat(${scenario.cols}, ${size}px)`,
          gridTemplateRows: `repeat(${scenario.rows}, ${size}px)`,
          gap: 1,
        }}
        aria-hidden
      >
        {Array.from({ length: scenario.rows * scenario.cols }, (_, idx) => {
          const r = Math.floor(idx / scenario.cols);
          const c = idx % scenario.cols;
          const checker = (r + c) % 2 === 0 ? "bg-piece-tile" : "bg-piece-tile/70";
          const isSelf = scenario.self.r === r && scenario.self.c === c;
          const friend = friendAt(r, c);
          const enemy = enemyAt(r, c);
          const step = stepIndex.get(`${r},${c}`);
          const isFinal = `${r},${c}` === finalKey;

          return (
            <div
              key={`s-${r}-${c}`}
              className={`relative ${checker} rounded-[2px] flex items-center justify-center`}
              style={{ overflow: "visible" }}
            >
              {step !== undefined && !isFinal && (
                <span
                  className="absolute inset-1 rounded-full"
                  style={{
                    border: `1.5px dashed ${MOVE_FILL}`,
                    background: "transparent",
                  }}
                />
              )}
              {step !== undefined && isFinal && (
                <span
                  className="absolute inset-1 rounded-sm animate-pulse"
                  style={{
                    border: `2px solid ${CAPTURE_BORDER}`,
                    background: CAPTURE_FILL,
                  }}
                />
              )}

              {isSelf && (
                <PieceById
                  id="Z"
                  color={color}
                  def={PIECE_LIBRARY["Z"]}
                  className="h-[78%] w-[78%]"
                />
              )}
              {friend && (
                <PieceById
                  id={friend.id}
                  color={color}
                  def={PIECE_LIBRARY[friend.id]}
                  className="h-[78%] w-[78%]"
                />
              )}
              {enemy && (
                <PieceById
                  id={enemy.id}
                  color={enemyColor}
                  def={PIECE_LIBRARY[enemy.id]}
                  className="h-[78%] w-[78%]"
                />
              )}

              {step !== undefined && (
                <span
                  className="absolute -top-1 -left-1 rounded-full text-[8px] font-bold flex items-center justify-center"
                  style={{
                    width: 12,
                    height: 12,
                    background: isFinal ? CAPTURE_BORDER : MOVE_FILL,
                    color: "white",
                    boxShadow: "0 0 0 1px rgba(0,0,0,0.5)",
                  }}
                >
                  {step}
                </span>
              )}
            </div>
          );
        })}
      </div>

      <div className="flex items-center gap-3 text-[9px] text-muted-foreground">
        <span className="flex items-center gap-1">
          <span
            className="inline-block rounded-full"
            style={{ width: 8, height: 8, border: `1.5px dashed ${MOVE_FILL}` }}
          />
          Path step
        </span>
        <span className="flex items-center gap-1">
          <span
            className="inline-block rounded-sm"
            style={{
              width: 9,
              height: 9,
              border: `2px solid ${CAPTURE_BORDER}`,
              background: CAPTURE_FILL,
            }}
          />
          Capture
        </span>
      </div>

      <p className="text-xs text-muted-foreground italic text-center max-w-[240px] leading-snug">
        {scenario.caption}
      </p>
    </div>
  );
}


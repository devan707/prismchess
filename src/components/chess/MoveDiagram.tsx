import { PIECE_LIBRARY } from "@/game/pieces";
import { PieceById } from "./PieceGlyph";
import { JuggernautGlyph } from "./JuggernautGlyph";
import type { PieceId } from "@/game/types";
import { squareStyle, useLooks } from "@/looks/context";
import { buildDiagram, type Diagram, type Marker, type Scenario } from "./diagrams";
import { GhostMark, KeyMark, MARK_KEY, MoveMark, PrismMark, ShootMark } from "./MoveMarks";

/** The mark of each piece's own magic, as the board draws it. */
export const MAGIC: Record<NonNullable<Diagram["magic"]>["mark"], React.ReactNode> = {
  swap: <MoveMark kind="swap" />,
  raise: <GhostMark raise />,
  prism: <PrismMark />,
};
/** What each mark in the picture is called in the shared key. */
const NAME = { m: "move", a: "capture", b: "attack", s: "shoot" } as const;

interface Props {
  id: PieceId;
  color?: "w" | "b";
  /** Pixel size cap for the grid — diagram scales to fit. */
  maxSize?: number;
}

export function MoveDiagram({ id, color = "w", maxSize = 180 }: Props) {
  const { board: theme } = useLooks();
  const diag = buildDiagram(id);
  const def = PIECE_LIBRARY[id];
  if (!diag || !def) return null;

  // Crop the grid to actually-used cells (in case markers fall off the edge).
  const cells: Array<{ r: number; c: number; kind: "center" | Marker | "empty"; walks?: boolean; magic?: boolean }> = [];
  for (let r = 0; r < diag.rows; r++) {
    for (let c = 0; c < diag.cols; c++) {
      const isCenter = diag.center.some((cc) => cc.r === r && cc.c === c);
      if (isCenter) {
        cells.push({ r, c, kind: "center" });
        continue;
      }
      const here = diag.markers.filter((m) => m.r === r && m.c === c);
      const has = (type: Marker) => here.some((m) => m.type === type);
      const kind = has("s") ? "s" : (here.find((m) => m.type !== "g")?.type ?? "empty");
      cells.push({ r, c, kind, walks: has("m"), magic: has("g") });
    }
  }

  const used = new Set(diag.markers.map((m) => m.type));
  const cellSize = Math.floor(Math.min(maxSize / diag.cols, maxSize / diag.rows));

  return (
    <div className="flex flex-col items-center gap-1.5">
      <div
        className="overflow-hidden rounded-md border"
        style={{
          display: "grid",
          gridTemplateColumns: `repeat(${diag.cols}, ${cellSize}px)`,
          gridTemplateRows: `repeat(${diag.rows}, ${cellSize}px)`,
          "--square": `${cellSize}px`,
        } as React.CSSProperties}
        aria-hidden
      >
        {cells.map(({ r, c, kind, walks, magic }) => {
          const overlay =
            kind === "m" ? <MoveMark kind="move" />
            : kind === "a" ? <MoveMark kind="capture" />
            : kind === "b" ? <MoveMark kind="attack" />
            : kind === "s" ? <ShootMark walks={walks ? "move" : undefined} className={`absolute inset-0 m-auto ${walks ? "h-[66%] w-[66%]" : "h-[58%] w-[58%]"}`} />
            : null;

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
              className="relative flex items-center justify-center"
              style={squareStyle(theme, (r + c) % 2 === 0)}
            >
              {centerNode}
              {magic && diag.magic && MAGIC[diag.magic.mark]}
              {friend && <PieceById id={friend.id} color={color} def={PIECE_LIBRARY[friend.id]} className="relative h-[80%] w-[80%]" />}
              {overlay}
            </div>
          );
        })}
      </div>

      {used.size > 0 && (
        <ul className="flex max-w-[240px] flex-wrap justify-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
          {MARK_KEY.filter(([mark]) => [...used].some((m) => m !== "g" && NAME[m] === mark)).map(([mark, words, picture]) => (
            <li key={mark} className="flex items-center gap-1.5"><KeyMark square={squareStyle(theme, true)}>{picture}</KeyMark>{words}</li>
          ))}
          {diag.magic && <li className="flex items-center gap-1.5"><KeyMark square={squareStyle(theme, true)}>{MAGIC[diag.magic.mark]}</KeyMark>{diag.magic.words}</li>}
        </ul>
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
              <GhostMark />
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
  const { board: theme } = useLooks();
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
        className="rounded-md border"
        style={{
          display: "grid",
          gridTemplateColumns: `repeat(${scenario.cols}, ${size}px)`,
          gridTemplateRows: `repeat(${scenario.rows}, ${size}px)`,
          "--square": `${size}px`,
        } as React.CSSProperties}
        aria-hidden
      >
        {Array.from({ length: scenario.rows * scenario.cols }, (_, idx) => {
          const r = Math.floor(idx / scenario.cols);
          const c = idx % scenario.cols;
          const isSelf = scenario.self.r === r && scenario.self.c === c;
          const friend = friendAt(r, c);
          const enemy = enemyAt(r, c);
          const step = stepIndex.get(`${r},${c}`);
          const isFinal = `${r},${c}` === finalKey;

          return (
            <div
              key={`s-${r}-${c}`}
              className="relative flex items-center justify-center"
              style={squareStyle(theme, (r + c) % 2 === 0)}
            >
              {step !== undefined && (isFinal ? <MoveMark kind="capture" /> : <MoveMark kind="move" />)}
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
                  className="absolute -top-1 -left-1 z-[3] flex h-3 w-3 items-center justify-center rounded-full bg-background text-[8px] font-bold text-foreground"
                >
                  {step}
                </span>
              )}
            </div>
          );
        })}
      </div>

      <div className="flex items-center gap-3 text-[9px] text-muted-foreground">
        <span className="flex items-center gap-1"><KeyMark square={squareStyle(theme, true)}><MoveMark kind="move" /></KeyMark>Path step</span>
        <span className="flex items-center gap-1"><KeyMark square={squareStyle(theme, true)}><MoveMark kind="capture" /></KeyMark>Capture</span>
      </div>

      <p className="text-xs text-muted-foreground italic text-center max-w-[240px] leading-snug">
        {scenario.caption}
      </p>
    </div>
  );
}


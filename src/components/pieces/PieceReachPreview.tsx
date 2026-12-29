import { useMemo, type CSSProperties } from "react";
import { compileOption, type MoveOption } from "@/game/customMovement";
import type { MovementSpec, PieceDef } from "@/game/types";
import { FirstMoveMark, KeyMark, MARK_KEY, MoveMark, RestMark, ShootMark } from "@/components/chess/MoveMarks";
import { squareStyle, useLooks } from "@/looks/context";
import { often } from "@/game/explain";
import { dashesOf } from "@/game/powers";
import { footprint, reachOf } from "./reach";

interface Props {
  /** Preferred: pass the full def so legacy built-ins (movement/capture
   *  MovementSpec) and v2 options-based pieces both render. */
  def?: PieceDef;
  /** Back-compat: explicit options (v2 movement). */
  options?: MoveOption[];
  /** Optional ranged-attack squares (relative offsets from center). */
  rangedSpec?: MovementSpec;
  size?: number; // grid dimension
}

/** Mini board that highlights every square the compiled piece can reach
 *  from a center cell. */
const KING_OFFSETS = [
  { dr: -1, dc: -1 }, { dr: -1, dc: 0 }, { dr: -1, dc: 1 },
  { dr: 0, dc: -1 },                      { dr: 0, dc: 1 },
  { dr: 1, dc: -1 },  { dr: 1, dc: 0 },  { dr: 1, dc: 1 },
];
const KNIGHT_OFFSETS = [
  { dr: -2, dc: -1 }, { dr: -2, dc: 1 }, { dr: -1, dc: -2 }, { dr: -1, dc: 2 },
  { dr: 1, dc: -2 },  { dr: 1, dc: 2 },  { dr: 2, dc: -1 },  { dr: 2, dc: 1 },
];

/** Synthesize movement specs for pieces whose behavior lives in code
 *  (driven by `special: "..."`). Returns null when the piece has no
 *  `special` field or when its existing movement spec is sufficient. */
function specsForSpecial(def?: PieceDef): {
  movement?: MovementSpec;
  capture?: MovementSpec;
  ranged?: MovementSpec;
} | undefined {
  if (!def?.special) return undefined;
  // dr = -1 means "forward" (toward the opponent) from the white perspective.
  switch (def.special) {
    case "pawn":
    case "shapeshifter":
      return {
        movement: { leaps: [{ dr: -1, dc: 0 }, { dr: -2, dc: 0 }] },
        capture: { leaps: [{ dr: -1, dc: -1 }, { dr: -1, dc: 1 }] },
      };
    case "juggernaut":
      return {
        movement: {
          leaps: [{ dr: 0, dc: -1 }, { dr: 0, dc: 1 }],
          slides: [{ dr: -1, dc: 0, max: 5 }],
        },
      };
    case "archer":
      // Adjacent king-step squares can move OR capture; the 2-step orthogonal
      // squares are move-only (no melee capture there).
      return {
        movement: {
          leaps: [
            ...KING_OFFSETS,
            { dr: -2, dc: 0 }, { dr: 2, dc: 0 },
            { dr: 0, dc: -2 }, { dr: 0, dc: 2 },
          ],
        },
        capture: { leaps: [...KING_OFFSETS] },
        ranged: {
          leaps: [
            { dr: -2, dc: -2 }, { dr: -2, dc: 2 }, { dr: 2, dc: -2 }, { dr: 2, dc: 2 },
            { dr: -3, dc: -3 }, { dr: -3, dc: 3 }, { dr: 3, dc: -3 }, { dr: 3, dc: 3 },
          ],
        },
      };
    case "dragon":
      return {
        movement: { leaps: KING_OFFSETS },
        ranged: {
          leaps: [
            { dr: -2, dc: 0 }, { dr: 2, dc: 0 }, { dr: 0, dc: -2 }, { dr: 0, dc: 2 },
            { dr: -2, dc: -2 }, { dr: -2, dc: 2 }, { dr: 2, dc: -2 }, { dr: 2, dc: 2 },
          ],
        },
      };
    case "assassin":
      // Lands exactly 2 or 3 king-steps away (not adjacent). Approximate the
      // reachable squares as everything within a Chebyshev distance of 2 or 3.
      return {
        movement: {
          leaps: (() => {
            const arr: { dr: number; dc: number }[] = [];
            for (let dr = -3; dr <= 3; dr++)
              for (let dc = -3; dc <= 3; dc++) {
                const d = Math.max(Math.abs(dr), Math.abs(dc));
                if (d === 2 || d === 3) arr.push({ dr, dc });
              }
            return arr;
          })(),
        },
      };
    case "wizard":
      return {
        movement: {
          slides: [
            { dr: -1, dc: -1 }, { dr: -1, dc: 1 }, { dr: 1, dc: -1 }, { dr: 1, dc: 1 },
            // Orthogonal "color-bound" slides — shown as ordinary slides; the
            // color restriction is documented in the description.
            { dr: -1, dc: 0 }, { dr: 1, dc: 0 }, { dr: 0, dc: -1 }, { dr: 0, dc: 1 },
          ],
        },
      };
    case "shadowKnight":
      return { movement: { leaps: KNIGHT_OFFSETS } };
    case "twinTower":
      return {
        movement: {
          slides: [
            { dr: -1, dc: 0 }, { dr: 1, dc: 0 }, { dr: 0, dc: -1 }, { dr: 0, dc: 1 },
          ],
        },
      };
    case "necromancer":
    case "portal":
    case "prism":
    default:
      return undefined;
  }
}

/** Room for the longest shot, 10 squares, on both sides. */
const LARGEST = 21;

export function PieceReachPreview({ def, options, rangedSpec, size: least = 9 }: Props) {
  // Resolve the effective options / specs from either source.
  const effOptions: MoveOption[] = options ?? def?.options ?? [];
  // Ways it can only go now and then are marked, and the key says how often.
  const dashes = options ? [] : dashesOf(def), resting = useMemo(() => dashes.flatMap(({ p }) => p.options!), [def, !options]); // eslint-disable-line react-hooks/exhaustive-deps
  const rest = new Set(dashes.map(({ p }) => often(p)));
  const special = specsForSpecial(def);
  const effRanged: MovementSpec | undefined =
    rangedSpec ?? def?.rangedCapture?.spec ?? special?.ranged;
  // Legacy specs only apply when no v2 options are provided.
  const legacyMovement: MovementSpec | undefined =
    effOptions.length === 0 ? (def?.movement ?? special?.movement) : undefined;
  const legacyCapture: MovementSpec | undefined =
    effOptions.length === 0 ? (def?.capture ?? special?.capture) : undefined;

  // Big enough for its longest jump or shot.
  const size = useMemo(() => {
    const leaps = [
      ...[...effOptions, ...resting].flatMap((o) => compileOption(o).spec.leaps ?? []),
      ...[legacyMovement, legacyCapture, effRanged].flatMap((s) => s?.leaps ?? []),
    ];
    const far = Math.max(0, ...leaps.flatMap((o) => [Math.abs(o.dr), Math.abs(o.dc)]));
    return Math.max(least, Math.min(LARGEST, 2 * far + 1));
  }, [effOptions, resting, legacyMovement, legacyCapture, effRanged, least]);
  const center = Math.floor(size / 2), body = useMemo(() => footprint(def), [def]);

  const { map, shots, slides, conditional, rests, error } = useMemo(
    () => reachOf({ options: effOptions, resting, movement: legacyMovement, capture: legacyCapture, ranged: effRanged }, size, def),
    [def, effOptions, resting, effRanged, legacyMovement, legacyCapture, size],
  );

  const { board: theme } = useLooks();
  const used = new Set<string>([...map.values(), ...(shots.size ? ["shoot"] : [])]);

  return (
    <div className="space-y-1">
      <div
        className="relative grid border border-border rounded-md overflow-hidden w-full max-w-[220px] aspect-square"
        style={{
          gridTemplateColumns: `repeat(${size}, minmax(0, 1fr))`,
          gridTemplateRows: `repeat(${size}, minmax(0, 1fr))`,
          "--square": `${220 / size}px`,
        } as CSSProperties}
      >
        {Array.from({ length: size * size }).map((_, i) => {
          const r = Math.floor(i / size), c = i % size;
          const isCenter = body.some(([dr, dc]) => r === center + dr && c === center + dc);
          const key = `${r},${c}`;
          const kind = map.get(key);
          const shot = shots.has(key);
          return (
            <div
              key={i}
              className="relative flex items-center justify-center aspect-square"
              style={squareStyle(theme, (r + c) % 2 === 0)}
            >
              {isCenter ? (
                <span className="absolute inset-0 z-[2] m-auto h-2 w-2 max-w-[80%] rounded-full bg-stone-900 ring-1 ring-white" />
              ) : (
                <>
                  {shot && <ShootMark walks={kind === "capture" ? undefined : kind} className="absolute inset-0 z-[2] m-auto h-[70%] w-[70%]" />}
                  {kind && (!shot || kind === "capture") && <MoveMark kind={kind} />}
                  {kind && conditional.has(key) && <FirstMoveMark />}
                  {rests.has(key) && <RestMark />}
                </>
              )}
            </div>
          );
        })}
        {slides.length > 0 && (
          <svg aria-hidden viewBox={`0 0 ${size} ${size}`} className="pointer-events-none absolute inset-0 z-[1] h-full w-full">
            {slides.map(({ dr, dc, n, endless, from }) => {
              // Off the edge where it goes on past the picture, else to the middle of its last square.
              const far = endless ? n + 0.5 : n;
              const at = (k: number) => ({ x: center + from[1] + 0.5 + dc * k, y: center + from[0] + 0.5 + dr * k });
              const a = at(0), b = at(far);
              return (
                <g key={`${from},${dr},${dc}`} strokeLinecap="round">
                  <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke="rgb(20 12 24 / 0.55)" strokeWidth={0.13} />
                  <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke="rgb(255 255 255 / 0.85)" strokeWidth={0.06} />
                </g>
              );
            })}
          </svg>
        )}
      </div>
      {error ? (
        <p className="text-xs text-destructive">{error}</p>
      ) : (
        <ul className="flex max-w-[220px] flex-wrap gap-x-3 gap-y-1 pt-1 text-xs text-muted-foreground">
          {MARK_KEY.filter(([mark]) => used.has(mark)).map(([mark, words, picture]) => (
            <li key={mark} className="inline-flex items-center gap-1.5"><KeyMark square={squareStyle(theme, true)}>{picture}</KeyMark>{words}</li>
          ))}
          {slides.length > 0 && (
            <li className="inline-flex items-center gap-1.5"><KeyMark square={squareStyle(theme, true)}><span className="absolute inset-x-0 top-1/2 block h-[3px] -translate-y-1/2 border-y border-black/50 bg-white" /></KeyMark>Slides</li>
          )}
          {conditional.size > 0 && (
            <li className="inline-flex items-center gap-1.5"><KeyMark square={squareStyle(theme, true)}><FirstMoveMark /></KeyMark>First move only</li>
          )}
          {rests.size > 0 && (
            <li className="inline-flex items-center gap-1.5"><KeyMark square={squareStyle(theme, true)}><RestMark /></KeyMark>{rest.size > 1 ? "Has to rest after" : [...rest][0].replace(/^./, (c) => c.toUpperCase())}</li>
          )}
        </ul>
      )}
    </div>
  );
}

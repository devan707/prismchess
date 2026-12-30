import { useId, useMemo, type CSSProperties, type ReactNode } from "react";
import { compileOption, type MoveOption } from "@/game/customMovement";
import type { MovementSpec, PieceDef } from "@/game/types";
import { FirstMoveMark, HurdleMark, HurdleShape, KeyMark, MARK_COLOR, MARK_KEY, MoveMark, PowerMark, powerLight, PrismMark, RestMark, ShootMark } from "@/components/chess/MoveMarks";
import { Expand } from "@/components/icons";
import { squareStyle, useLooks } from "@/looks/context";
import { cn } from "@/lib/utils";
import { often } from "@/game/explain";
import { dashesOf } from "@/game/powers";
import { footprint, powerRoom, powersOn, reachOf, sizeFor, turnedOver, type Hurdle, type PowerKey, type Slide } from "./reach";

interface Props {
  /** Preferred: pass the full def so legacy built-ins (movement/capture
   *  MovementSpec) and v2 options-based pieces both render. */
  def?: PieceDef;
  /** Back-compat: explicit options (v2 movement). */
  options?: MoveOption[];
  /** Optional ranged-attack squares (relative offsets from center). */
  rangedSpec?: MovementSpec;
  size?: number; // grid dimension
  /** The most it takes up across, in pixels. */
  width?: number;
}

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
/** On a tiny board more squares than this are only a blur, so what goes farther runs off its edge. */
const TINY = 13;
const NO_OPTIONS: MoveOption[] = [];
/** What the pawn in the picture means, for the key. */
const JUMPS: Record<Hurdle, string> = { any: "Only over a piece", foes: "Only over an enemy", mine: "Only over your own piece", take: "Takes what it jumps" };

const anything = (x: { map: Map<string, unknown>; shots: Set<string>; slow: Set<string>; area: Map<string, number>; aura: Set<string> }) =>
  x.map.size + x.shots.size + x.slow.size + x.area.size + x.aura.size > 0;

/** What a piece can reach on an empty board just big enough to show it. */
function useReach({ def, options, rangedSpec, least, tiny }: Omit<Props, "size" | "width"> & { least: number; tiny?: boolean }) {
  // Resolve the effective options / specs from either source.
  const effOptions: MoveOption[] = options ?? def?.options ?? NO_OPTIONS;
  // Ways it can only go now and then.
  const resting = useMemo(() => (options ? NO_OPTIONS : dashesOf(def).flatMap(({ p }) => p.options!)), [def, options]);
  const special = useMemo(() => specsForSpecial(def), [def]);
  const effRanged: MovementSpec | undefined =
    rangedSpec ?? def?.rangedCapture?.spec ?? special?.ranged;
  // Legacy specs only apply when no v2 options are provided.
  const legacyMovement: MovementSpec | undefined =
    effOptions.length === 0 ? (def?.movement ?? special?.movement) : undefined;
  const legacyCapture: MovementSpec | undefined =
    effOptions.length === 0 ? (def?.capture ?? special?.capture) : undefined;

  return useMemo(() => {
    const body = footprint(def);
    const at = (most: number) => {
      const size = sizeFor([...[...effOptions, ...resting].map((o) => compileOption(o).spec), legacyMovement, legacyCapture, effRanged, powerRoom(options ? undefined : def)], least, most, tiny);
      const moves = reachOf({ options: effOptions, resting, movement: legacyMovement, capture: legacyCapture, ranged: effRanged }, size, def);
      // A piece from before 1.2 goes the same way on the board for both sides. White looks at it from the other end.
      const seen = def && !options && !def.facesForward && !def.special ? turnedOver(moves, size) : moves;
      const powers = powersOn(options ? undefined : def, size);
      const shots = new Set([...seen.shots, ...powers.shots]);
      return { size, center: Math.floor(size / 2), body, ...seen, ...powers, shots, slow: new Set([...powers.slow].filter((k) => !shots.has(k))) };
    };
    const small = tiny ? at(TINY) : undefined;
    return small && anything(small) ? small : at(LARGEST);
  }, [def, options, effOptions, resting, legacyMovement, legacyCapture, effRanged, least, tiny]);
}

/** The lines a piece slides along: off the edge where it goes on past the picture, else to the middle
 *  of its last square. In an svg where a square is 1 wide. */
function SlideLines({ slides, center, bold = 1 }: { slides: Slide[]; center: number; bold?: number }) {
  return slides.map(({ dr, dc, n, endless, from: [r, c] }) => {
    const far = endless ? n + 0.5 : n, x = center + c + 0.5, y = center + r + 0.5;
    const ends = { x1: x, y1: y, x2: x + dc * far, y2: y + dr * far };
    return (
      <g key={`${r},${c},${dr},${dc}`} strokeLinecap="round">
        <line {...ends} stroke="rgb(20 12 24 / 0.55)" strokeWidth={0.13 * bold} />
        <line {...ends} stroke="rgb(255 255 255 / 0.85)" strokeWidth={0.06 * bold} />
      </g>
    );
  });
}

/** How a piece moves, the size of a thumbnail: the same marks and colors as the big picture, without
 *  words, and a button to see more. Nothing for a piece that can't be drawn, or never moves and does nothing to the squares round it. */
export function TinyReach({ def, className, label, onOpen }: { def: PieceDef; className?: string; label: string; onOpen: (button: HTMLElement) => void }) {
  const reach = useReach({ def, least: 7, tiny: true });
  const { size, center, body, map, shots, slow, area, aura, keys, hurdles, slides, conditional, rests, error } = reach;
  const { board: theme } = useLooks();
  const id = useId();
  if (error || !anything(reach)) return null;
  const places = (keys: Iterable<string>) => [...keys].map((key) => { const [r, c] = key.split(",").map(Number); return { key, cx: c + 0.5, cy: r + 0.5 }; });
  return (
    <button type="button" aria-label={label} aria-haspopup="dialog" onClick={(e) => onOpen(e.currentTarget)}
      className={cn("relative cursor-zoom-in rounded-md transition hover:ring-2 hover:ring-foreground/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring active:scale-95", className)}>
      <svg aria-hidden viewBox={`0 0 ${size} ${size}`} className="block h-full w-full rounded-md">
        <defs>
          <pattern id={id} width="2" height="2" patternUnits="userSpaceOnUse">
            {[[0, 0], [1, 1], [0, 1], [1, 0]].map(([x, y]) => {
              const light = x === y, picture = light ? theme.light : theme.dark;
              return (
                <g key={`${x}${y}`}>
                  <rect x={x} y={y} width="1" height="1" fill={light ? "var(--color-board-light)" : "var(--color-board-dark)"} />
                  {picture && <image href={picture} x={x} y={y} width="1" height="1" preserveAspectRatio="none" />}
                </g>
              );
            })}
          </pattern>
        </defs>
        <rect width={size} height={size} fill={`url(#${id})`} />
        {places(area.keys()).map(({ key, cx, cy }) => <rect key={key} x={cx - 0.5} y={cy - 0.5} width="1" height="1" fill={MARK_COLOR.magic} opacity={powerLight(area.get(key)!)} />)}
        {places(aura).map(({ key, cx, cy }) => <foreignObject key={key} x={cx - 0.5} y={cy - 0.5} width="1" height="1"><PrismMark className="h-full w-full" /></foreignObject>)}
        <SlideLines slides={slides} center={center} bold={1.6} />
        {/* Under the dots, for a square where a piece can stand and that it can also go to. */}
        {places(hurdles.keys()).map(({ key, cx, cy }) => (
          <svg key={key} x={cx - 0.5} y={cy - 0.5} width="1" height="1" viewBox="0 0 24 24"><HurdleShape take={hurdles.get(key) === "take"} /></svg>
        ))}
        {places(map.keys()).map(({ key, ...at }) => {
          const kind = map.get(key)!, color = MARK_COLOR[kind];
          return kind === "capture"
            ? <circle key={key} {...at} r={0.3} fill="none" stroke={color} strokeWidth={0.18} />
            : <circle key={key} {...at} r={hurdles.has(key) ? 0.18 : 0.3} fill={color} opacity={conditional.has(key) ? 0.5 : 1} />;
        })}
        {places(rests).map(({ key, ...at }) => <circle key={key} {...at} r={0.43} fill="none" stroke="var(--color-board-magic)" strokeWidth={0.1} />)}
        {places([...shots, ...slow]).map(({ key, ...at }) => (
          <g key={key} fill="none">
            <circle {...at} r={0.36} stroke="rgb(20 12 24 / 0.55)" strokeWidth={0.24} />
            <circle {...at} r={0.36} stroke={shots.has(key) ? MARK_COLOR.shoot : MARK_COLOR.magic} strokeWidth={0.15} />
          </g>
        ))}
        {/* A big one is one shape over all its squares. */}
        <rect x={center + Math.min(...body.map(([, c]) => c)) + 0.14} y={center + 0.14} rx={0.36} fill="#1c1917" stroke={hidden(keys) ? MARK_COLOR.magic : "white"} strokeWidth={hidden(keys) ? 0.2 : 0.12}
          width={new Set(body.map(([, c]) => c)).size - 0.28} height={new Set(body.map(([r]) => r)).size - 0.28} />
      </svg>
      {/* Says that a tap makes it bigger. It hangs off the corner, so the mark on the last square still shows. */}
      <span aria-hidden className="absolute -bottom-2.5 -right-2.5 flex h-4 w-4 items-center justify-center rounded-full border border-border bg-background text-foreground shadow-sm">
        <Expand className="h-2.5 w-2.5" strokeWidth={2.5} />
      </span>
    </button>
  );
}

/** Whether it has a power that no square of the picture can show. Then the piece itself is ringed in purple. */
const hidden = (keys: PowerKey[]) => keys.some((k) => k.mark === "power");
const CENTER = "absolute inset-0 z-[2] m-auto h-2 w-2 max-w-[80%] rounded-full bg-stone-900";
const ringed = { boxShadow: `0 0 0 2px ${MARK_COLOR.magic}` };
const POWER_KEY: Record<PowerKey["mark"], ReactNode> = {
  shot: <ShootMark rests className="absolute inset-[8%] h-[84%] w-[84%]" />,
  area: <PowerMark />,
  power: <span className={CENTER} style={ringed} />,
  prism: <PrismMark />,
};

export function PieceReachPreview({ def, options, rangedSpec, size: least = 9, width = 220 }: Props) {
  const { size, center, body, map, shots, slow, area, aura, keys, hurdles, landings, slides, conditional, rests, error } = useReach({ def, options, rangedSpec, least });
  // The key says how often it can go the ways that rest.
  const rest = new Set((options ? [] : dashesOf(def)).map(({ p }) => often(p)));
  const { board: theme } = useLooks();
  const used = new Set<string>([...[...map].flatMap(([key, kind]) => (landings.has(key) ? [] : [kind])), ...(shots.size ? ["shoot"] : [])]);

  return (
    <div className="space-y-1">
      <div
        className="relative grid border border-border rounded-md overflow-hidden w-full aspect-square"
        style={{
          gridTemplateColumns: `repeat(${size}, minmax(0, 1fr))`,
          gridTemplateRows: `repeat(${size}, minmax(0, 1fr))`,
          maxWidth: width,
          "--square": `${width / size}px`,
        } as CSSProperties}
      >
        {Array.from({ length: size * size }).map((_, i) => {
          const r = Math.floor(i / size), c = i % size;
          const isCenter = body.some(([dr, dc]) => r === center + dr && c === center + dc);
          const key = `${r},${c}`;
          const kind = map.get(key);
          const shot = shots.has(key) || slow.has(key), hurdle = hurdles.get(key);
          return (
            <div
              key={i}
              className="relative flex items-center justify-center aspect-square"
              style={squareStyle(theme, (r + c) % 2 === 0)}
            >
              {area.has(key) && <PowerMark powers={area.get(key)} />}
              {aura.has(key) && <PrismMark />}
              {isCenter ? (
                <span className={cn(CENTER, !hidden(keys) && "ring-1 ring-white")} style={hidden(keys) ? ringed : undefined} />
              ) : (
                <>
                  {hurdle && <HurdleMark take={hurdle === "take"} />}
                  {shot && <ShootMark rests={!shots.has(key)} walks={kind === "capture" ? undefined : kind} className="absolute inset-0 z-[2] m-auto h-[70%] w-[70%]" />}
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
            <SlideLines slides={slides} center={center} />
          </svg>
        )}
      </div>
      {error ? (
        <p className="text-xs text-destructive">{error}</p>
      ) : (
        <ul style={{ maxWidth: width }} className="flex flex-wrap gap-x-3 gap-y-1 pt-1 text-xs text-muted-foreground">
          {MARK_KEY.filter(([mark]) => used.has(mark)).map(([mark, words, picture]) => (
            <li key={mark} className="inline-flex items-center gap-1.5"><KeyMark square={squareStyle(theme, true)}>{picture}</KeyMark>{words}</li>
          ))}
          {slides.length > 0 && (
            <li className="inline-flex items-center gap-1.5"><KeyMark square={squareStyle(theme, true)}><span className="absolute inset-x-0 top-1/2 block h-[3px] -translate-y-1/2 border-y border-black/50 bg-white" /></KeyMark>Slides</li>
          )}
          {[...new Set(hurdles.values())].map((kind) => (
            <li key={kind} className="inline-flex items-center gap-1.5"><KeyMark square={squareStyle(theme, true)}><HurdleMark take={kind === "take"} /></KeyMark>{JUMPS[kind]}</li>
          ))}
          {conditional.size > 0 && (
            <li className="inline-flex items-center gap-1.5"><KeyMark square={squareStyle(theme, true)}><FirstMoveMark /></KeyMark>First move only</li>
          )}
          {rests.size > 0 && (
            <li className="inline-flex items-center gap-1.5"><KeyMark square={squareStyle(theme, true)}><RestMark /></KeyMark>{rest.size > 1 ? "Has to rest after" : [...rest][0].replace(/^./, (c) => c.toUpperCase())}</li>
          )}
          {keys.map(({ mark, words }) => (
            <li key={words} className="inline-flex items-center gap-1.5"><KeyMark square={squareStyle(theme, true)}>{POWER_KEY[mark]}</KeyMark>{words}</li>
          ))}
        </ul>
      )}
    </div>
  );
}

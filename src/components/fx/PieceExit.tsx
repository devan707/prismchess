import type { CSSProperties } from "react";
import { JuggernautGlyph } from "@/components/chess/JuggernautGlyph";
import { BigGlyph } from "@/components/chess/BigGlyph";
import { broad, tall } from "@/game/big";
import type { JuggernautPose } from "@/components/chess/juggernautPose";
import { PieceGlyph } from "@/components/chess/PieceGlyph";
import type { Exit } from "@/fx/catalog";
import type { Cue } from "@/fx/plan";
import type { GameState } from "@/game/types";

type ExitCue = Extract<Cue, { t: "exit" }>;
type Point = [x: number, y: number];

/** How the bits of a broken piece move, in squares over the whole time. */
interface Breaks {
  bits: Point[][];
  /** Away from the middle, on with the blow, and down (or up, below zero). */
  out: number;
  push: number;
  down: number;
  /** Degrees, and the size they end at. */
  spin: number;
  size: number;
  /** Stands this long first, frosted or charred. */
  hold?: number;
  /** Bits leave one after another over this long, the top ones first. */
  spread?: number;
}

/** The same numbers every time, between 0 and 1. */
const roll = (n: number) => {
  const x = Math.sin(n * 127.1 + 11.7) * 43758.5453;
  return x - Math.floor(x);
};

/** Cracks running out from a point: long splinters, like glass. */
function splinters(): Point[][] {
  const hub: Point = [47, 48];
  const rays = 7;
  const inner: Point[] = [];
  const outer: Point[] = [];
  for (let i = 0; i < rays; i++) {
    const a = ((i + roll(i) * 0.6) / rays) * 2 * Math.PI;
    const near = 17 + 13 * roll(i + 20);
    inner.push([hub[0] + Math.cos(a) * near, hub[1] + Math.sin(a) * near]);
    outer.push([hub[0] + Math.cos(a) * 82, hub[1] + Math.sin(a) * 82]);
  }
  return inner.flatMap((p, i) => {
    const j = (i + 1) % rays;
    const rim = [p, outer[i], outer[j], inner[j]];
    // Every other piece near the middle stays whole, so sizes differ.
    return i % 2 ? [[hub, ...rim]] : [[hub, p, inner[j]], rim];
  });
}

/** Rough blocks, like stone. */
function blocks(across: number, down: number): Point[][] {
  const corner = (i: number, j: number): Point => [
    (100 * i) / across + (i % across ? ((roll(i * 9 + j) - 0.5) * 60) / across : 0),
    (100 * j) / down + (j % down ? ((roll(i * 5 + j * 3 + 40) - 0.5) * 60) / down : 0),
  ];
  const out: Point[][] = [];
  for (let j = 0; j < down; j++) {
    for (let i = 0; i < across; i++) {
      out.push([corner(i, j), corner(i + 1, j), corner(i + 1, j + 1), corner(i, j + 1)]);
    }
  }
  return out;
}

const GLASS = splinters();
const STONE = blocks(3, 4);
const BREAKS: Partial<Record<Exit, Breaks>> = {
  shatter: { bits: GLASS, out: 0.62, push: 0.32, down: 0.3, spin: 150, size: 0.6 },
  frost: { bits: GLASS, out: 0.42, push: 0.16, down: 0.42, spin: 110, size: 0.6, hold: 150 },
  crumble: { bits: STONE, out: 0.3, push: 0.2, down: 0.36, spin: 60, size: 0.6 },
  ash: {
    bits: STONE,
    out: 0.14,
    push: 0,
    down: 0.26,
    spin: 24,
    size: 0.55,
    hold: 110,
    spread: 90,
  },
  dissolve: { bits: STONE, out: 0.16, push: 0, down: -0.42, spin: 40, size: 0.3, spread: 170 },
};

const sq = (n: number) => `calc(var(--sq) * ${n.toFixed(3)})`;
const FILL: CSSProperties = { position: "absolute", inset: 0 };
const GLYPH = "w-[94%] h-[94%]";

interface Props {
  cue: ExitCue;
  /** Where a square's middle is on screen, in squares from the top left. */
  place: (s: { r: number; c: number }) => { x: number; y: number };
  registry: GameState["registry"];
  juggernaut: JuggernautPose;
  turned?: boolean;
}

/** A captured piece leaving the board. Hidden before and after, like every effect. */
export function PieceExit({ cue, place, registry, juggernaut, turned }: Props) {
  const { how, piece, ms, delay } = cue;
  const { x, y } = place(cue.at), w = piece.part ? broad(piece.part >> 2) : 1, h = piece.part ? tall(piece.part >> 2) : 1;
  const box: CSSProperties = {
    position: "absolute",
    left: sq(x - w / 2),
    top: sq(y - h / 2),
    width: sq(w),
    height: sq(h),
  };
  const play = (name: string, ease = "linear", time = ms, wait = 0): CSSProperties => ({
    opacity: 0,
    animation: `${name} ${time}ms ${delay + wait}ms ${ease}`,
  });

  if (cue.also) {
    const other = place(cue.also);
    box.left = sq(Math.min(x, other.x) - 0.5);
    box.top = sq(Math.min(y, other.y) - 0.5);
    return (
      <div style={{ ...box, ...play("fx-leave") }}>
        <JuggernautGlyph color={piece.color} {...juggernaut} />
      </div>
    );
  }

  const glyph = (
    <div className="flex items-center justify-center" style={FILL}>
      {piece.part ? <BigGlyph piece={piece} def={registry[piece.id]} turned={turned} /> : <PieceGlyph piece={piece} def={registry[piece.id]} className={GLYPH} />}
    </div>
  );
  const start = place(cue.from);
  const far = Math.hypot(x - start.x, y - start.y) || 1;
  const push = { x: (x - start.x) / far, y: (y - start.y) / far };

  const breaks = BREAKS[how];
  if (breaks) {
    const { bits, hold = 0, spread = 0 } = breaks;
    return (
      <div data-exit={how} style={box}>
        {hold > 0 && (
          <div style={{ ...FILL, ...play(`fx-${how}-hold`, "ease-out", hold) }}>{glyph}</div>
        )}
        <div
          style={{
            ...FILL,
            animation: `fx-${how} ${ms - hold}ms ${delay + hold}ms ease-out backwards`,
          }}
        >
          {bits.map((bit, i) => {
            const cx =
              bit.reduce((n, p) => n + Math.min(100, Math.max(0, p[0])), 0) / bit.length / 100;
            const cy =
              bit.reduce((n, p) => n + Math.min(100, Math.max(0, p[1])), 0) / bit.length / 100;
            const loose = 0.7 + 0.6 * roll(i + 60);
            const wait = spread * cy;
            const dx = ((cx - 0.5) * 2 * breaks.out + push.x * breaks.push) * loose;
            const dy = ((cy - 0.5) * 2 * breaks.out + push.y * breaks.push) * loose;
            return (
              <div
                key={i}
                style={{
                  ...FILL,
                  ...play("fx-bit", "linear", ms - hold - spread, hold + wait),
                  // Whole until its turn comes, when bits leave one by one.
                  ...(spread ? { animationFillMode: "backwards" } : undefined),
                  clipPath: `polygon(${bit.map(([a, b]) => `${a.toFixed(1)}% ${b.toFixed(1)}%`).join(",")})`,
                  transformOrigin: `${(cx * 100).toFixed(0)}% ${(cy * 100).toFixed(0)}%`,
                  ["--bit-x" as string]: sq(dx),
                  ["--bit-y" as string]: sq(dy),
                  ["--bit-down" as string]: sq(breaks.down * loose),
                  ["--bit-turn" as string]: `${((roll(i + 90) - 0.5) * 2 * breaks.spin).toFixed(0)}deg`,
                  ["--bit-size" as string]: breaks.size,
                }}
              >
                {glyph}
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  if (how === "burn") {
    return (
      <div data-exit={how} style={box}>
        <div
          className="fx-burn-body"
          style={{ ...FILL, ...play("fx-burn-body", "cubic-bezier(.4,.15,.7,.9)") }}
        >
          {glyph}
        </div>
        <div
          className="fx-burn-edge"
          style={{ ...FILL, ...play("fx-burn-edge", "cubic-bezier(.4,.15,.7,.9)") }}
        >
          {glyph}
        </div>
      </div>
    );
  }
  if (how === "sink") {
    // Cut off at the waterline, near the bottom of the square.
    return (
      <div data-exit={how} style={{ ...box, clipPath: "inset(-60% -40% 12% -40%)" }}>
        <div style={{ ...FILL, ...play("fx-sink", "ease-in") }}>{glyph}</div>
      </div>
    );
  }
  if (how === "swallow") {
    return (
      <div data-exit={how} style={{ ...box, ...play("fx-swallow", "ease-in") }}>
        {glyph}
      </div>
    );
  }
  // Knocked over, away from the blow. From straight ahead, to one side.
  const side = Math.abs(push.x) > 0.2 ? Math.sign(push.x) : (cue.at.r + cue.at.c) % 2 ? 1 : -1;
  return (
    <div
      data-exit={how}
      style={{
        ...box,
        ...play("fx-fall"),
        transformOrigin: `${50 + side * 22}% 88%`,
        ["--bit-turn" as string]: `${side * 84}deg`,
        ["--bit-x" as string]: sq(push.x * 0.3 + side * 0.1),
        ["--bit-y" as string]: sq(push.y * 0.3),
      }}
    >
      {glyph}
    </div>
  );
}

import { memo, useEffect, type CSSProperties } from "react";
import { JuggernautGlyph } from "@/components/chess/JuggernautGlyph";
import { BigGlyph } from "@/components/chess/BigGlyph";
import { juggernautPose } from "@/components/chess/juggernautPose";
import { PieceGlyph } from "@/components/chess/PieceGlyph";
import { broad, tall } from "@/game/big";
import { SHEETS, type Sheet } from "@/fx/catalog";
import { picture } from "@/fx/pictures";
import type { Cue } from "@/fx/plan";
import type { Run } from "@/fx/useMoveFx";
import type { GameState, Square } from "@/game/types";
import { PieceExit } from "./PieceExit";

interface Props {
  runs: Run[];
  rows: number;
  cols: number;
  /** The board seen from Black's side (or flipped from White's). */
  turned: boolean;
  registry: GameState["registry"];
  /** Behind the pieces instead of in front. */
  under?: boolean;
  onDone?: (id: number) => void;
}

const sq = (n: number) => `calc(var(--sq) * ${n})`;

/** Attack animations on top of (or under) a board. Lets every click through. */
export const FxLayer = memo(function FxLayer({
  runs,
  rows,
  cols,
  turned,
  registry,
  under = false,
  onDone,
}: Props) {
  // Where a square's middle is on screen, in squares from the top left.
  const place = (s: Square) => ({
    x: (turned ? cols - 1 - s.c : s.c) + 0.5,
    y: (turned ? s.r : rows - 1 - s.r) + 0.5,
  });
  return (
    <div
      aria-hidden
      data-fx-layer={under ? "under" : "over"}
      className="absolute inset-0 pointer-events-none"
      style={{
        containerType: "inline-size",
        zIndex: under ? 5 : 20,
        // Big effects may spill past the edge, but never make the page scroll.
        overflowX: "clip",
        overflowClipMargin: "3vw",
      }}
    >
      <div
        className="absolute inset-0"
        style={{ ["--sq" as string]: `${100 / cols}cqw`, fontSize: `${60 / cols}cqw` }}
      >
        {runs.map((run) => (
          <RunCues key={run.id} run={run} onDone={onDone}>
            {run.cues.map((cue, i) =>
              (run.quick && cue.t === "ghost") ||
              ("under" in cue && !!cue.under) !== under ? null : (
                <CueView
                  key={i}
                  cue={cue}
                  place={place}
                  registry={registry}
                  turned={turned}
                  rows={rows}
                  cols={cols}
                />
              ),
            )}
          </RunCues>
        ))}
      </div>
    </div>
  );
});

function RunCues({
  run,
  onDone,
  children,
}: {
  run: Run;
  onDone?: (id: number) => void;
  children: React.ReactNode;
}) {
  const { id, ms } = run;
  useEffect(() => {
    if (!onDone) return;
    const t = setTimeout(() => onDone(id), ms + 100);
    return () => clearTimeout(t);
  }, [id, ms, onDone]);
  return <>{children}</>;
}

interface ViewProps {
  cue: Cue;
  place: (s: Square) => { x: number; y: number };
  registry: GameState["registry"];
  turned: boolean;
  rows: number;
  cols: number;
}

function CueView({ cue, place, registry, turned, rows, cols }: ViewProps) {
  if (cue.t === "exit") {
    return (
      <PieceExit
        cue={cue}
        place={place}
        registry={registry}
        turned={turned}
        juggernaut={juggernautPose(rows, cols, cue.piece.color, turned)}
      />
    );
  }

  if (cue.t === "ghost") {
    const { x, y } = place(cue.at);
    const box: CSSProperties = {
      position: "absolute",
      left: sq(x - 0.5),
      top: sq(y - 0.5),
      width: sq(1),
      height: sq(1),
      opacity: 0,
      animation: `${cue.shrink ? "fx-shrink" : "fx-stay"} ${cue.ms}ms linear`,
    };
    if (cue.also) {
      const other = place(cue.also);
      box.left = sq(Math.min(x, other.x) - 0.5);
      box.top = sq(Math.min(y, other.y) - 0.5);
      return (
        <div style={box}>
          <JuggernautGlyph
            color={cue.piece.color}
            {...juggernautPose(rows, cols, cue.piece.color, turned)}
          />
        </div>
      );
    }
    if (cue.piece.part) {
      const w = broad(cue.piece.part >> 2), h = tall(cue.piece.part >> 2);
      return <div style={{ ...box, left: sq(x - w / 2), top: sq(y - h / 2), width: sq(w), height: sq(h) }}><BigGlyph piece={cue.piece} def={registry[cue.piece.id]} turned={turned} /></div>;
    }
    return (
      <div className="flex items-center justify-center" style={box}>
        <PieceGlyph piece={cue.piece} def={registry[cue.piece.id]} className="w-[94%] h-[94%]" />
      </div>
    );
  }

  if (cue.t === "sprite") {
    const { x, y } = place(cue.at);
    const { w, h, frames } = SHEETS[cue.sheet];
    // Tall ones stand on the square: lightning comes from above on any board.
    const top = h > w ? y + 0.5 - h : y - h / 2;
    return (
      <div style={{ position: "absolute", left: sq(x - w / 2), top: sq(top) }}>
        <Frames
          sheet={cue.sheet}
          w={w}
          h={h}
          animation={`fx-frames ${cue.ms}ms ${cue.delay}ms steps(${frames})`}
        />
      </div>
    );
  }

  const a = place(cue.from);
  const b = place(cue.to);
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const turn = `rotate(${(Math.atan2(dy, dx) * 180) / Math.PI}deg)`;
  const { frames, ms: loop } = SHEETS[cue.sheet];

  if (cue.t === "beam") {
    // From just in front of the attacker to a little past the target's middle.
    const w = Math.hypot(dx, dy) + 0.1;
    const h = SHEETS[cue.sheet].h;
    return (
      <div
        style={{
          position: "absolute",
          left: sq(a.x),
          top: sq(a.y - h / 2),
          transform: `${turn} translateX(${sq(0.25)})`,
          transformOrigin: "0 50%",
        }}
      >
        <Frames
          sheet={cue.sheet}
          w={w}
          h={h}
          animation={`fx-frames ${cue.ms}ms ${cue.delay}ms steps(${frames})`}
        />
      </div>
    );
  }

  const w = cue.w ?? SHEETS[cue.sheet].w;
  const h = cue.h ?? SHEETS[cue.sheet].h;
  const timing = `${cue.ms}ms ${cue.delay}ms`;
  return (
    <div
      style={{
        position: "absolute",
        left: sq(a.x - w / 2),
        top: sq(a.y - h / 2),
        opacity: 0,
        ["--fx-x" as string]: sq(dx),
        ["--fx-y" as string]: sq(dy),
        animation: `fx-fly ${timing} linear`,
      }}
    >
      <div
        style={
          cue.arc
            ? { ["--fx-arc" as string]: cue.arc, animation: `fx-arc ${timing} linear` }
            : undefined
        }
      >
        <div style={{ transform: turn }}>
          <Frames
            sheet={cue.sheet}
            w={w}
            h={h}
            animation={
              frames > 1
                ? `fx-frames ${loop}ms ${cue.delay}ms steps(${frames}) infinite`
                : undefined
            }
          />
        </div>
      </div>
    </div>
  );
}

/** A window one frame wide, with the row of frames sliding behind it. */
function Frames({
  sheet,
  w,
  h,
  animation,
}: {
  sheet: Sheet;
  w: number;
  h: number;
  animation?: string;
}) {
  const { frames } = SHEETS[sheet];
  return (
    <div style={{ position: "relative", width: sq(w), height: sq(h), overflow: "hidden" }}>
      <img
        src={picture(sheet)}
        alt=""
        draggable={false}
        style={{
          position: "absolute",
          inset: 0,
          width: `${frames * 100}%`,
          height: "100%",
          maxWidth: "none",
          // Out of the window until its time comes, and again once it's over.
          transform: frames > 1 ? "translateX(-100%)" : undefined,
          animation,
        }}
      />
    </div>
  );
}

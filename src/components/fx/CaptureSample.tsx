import { useEffect, useMemo, useState } from "react";
import { Play } from "@/components/icons";
import { SoundButton } from "@/components/audio/SoundSettings";
import { Board } from "@/components/chess/Board";
import { Button } from "@/components/ui/button";
import { useAnimations } from "@/fx/prefs";
import { applyMove, initialStateFromDesign } from "@/game/rules";
import type { GameState, PieceDef } from "@/game/types";

export type CaptureKind = "shot" | "capture";

interface Props {
  /** The piece that attacks. A Rook, if left out. */
  piece?: PieceDef;
  kind?: CaptureKind;
  /** Goes up by one each time something is picked, which plays it. */
  round: number;
}

/** One capture on a small board, drawn by the real board. */
export function CaptureSample({ piece, kind = "capture", round }: Props) {
  const animations = useAnimations();
  const [before, after] = useMemo(() => sample(piece, kind), [piece, kind]);
  // `round` 0 is the first look: nothing has been picked yet, so nothing plays.
  const [played, setPlayed] = useState(0);
  const [again, setAgain] = useState(0);
  const turn = round + again;
  useEffect(() => {
    if (!turn) return;
    setPlayed(0);
    const t = setTimeout(() => setPlayed(turn), 350);
    return () => clearTimeout(t);
  }, [turn]);

  return (
    <div className="space-y-2">
      <Board
        state={played === turn && turn > 0 ? after : before}
        humanColor="w"
        flipped={false}
        legalFor={() => []}
        onMove={() => false}
        disabled
      />
      {animations ? (
        <div className="flex items-center gap-1">
          <Button type="button" size="sm" variant="outline" onClick={() => setAgain((n) => n + 1)}>
            <Play className="h-3.5 w-3.5 mr-1" /> Play it
          </Button>
          <SoundButton />
        </div>
      ) : (
        <p className="text-xs text-muted-foreground">
          Animations are off on this device. You can turn them on in your profile.
        </p>
      )}
    </div>
  );
}

function sample(piece: PieceDef | undefined, kind: CaptureKind): [GameState, GameState] {
  const id = piece?.id ?? "R";
  const from = { r: 0, c: 0 };
  const to = { r: 0, c: 3 };
  const before = initialStateFromDesign({
    rows: 2,
    cols: 4,
    placements: [
      { ...from, pieceId: id, color: "w" },
      { ...to, pieceId: "N", color: "b" },
    ],
    reserves: { w: {}, b: {} },
    customPieces: piece ? [piece] : [],
  });
  const after = applyMove(before, {
    from,
    to,
    piece: { id, color: "w" },
    captured: { id: "N", color: "b" },
    kind: kind === "shot" ? "archerShoot" : undefined,
  });
  return [before, after];
}

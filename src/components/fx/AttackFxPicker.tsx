import { useEffect, useMemo, useState } from "react";
import { Play } from "@/components/icons";
import { SoundButton } from "@/components/audio/SoundSettings";
import { Board } from "@/components/chess/Board";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { CAPTURE_CHOICES, captureFx, FX, SHOT_CHOICES, shotFx } from "@/fx/catalog";
import { useAnimations } from "@/fx/prefs";
import type { AttackFx, PieceFx } from "@/fx/types";
import { applyMove, initialStateFromDesign } from "@/game/rules";
import type { GameState, PieceDef } from "@/game/types";

interface Props {
  value: PieceFx | undefined;
  onChange: (next: PieceFx | undefined) => void;
  /** The piece as it stands in the builder. */
  piece: PieceDef;
}

type Kind = "shot" | "capture";

/** Lets a piece's maker pick its attack animations, and plays the pick. */
export function AttackFxPicker({ value, onChange, piece }: Props) {
  const shoots = !!piece.rangedCapture;
  const [kind, setKind] = useState<Kind>("capture");
  const [round, setRound] = useState(0);
  const pick = (k: Kind, id: AttackFx) => {
    onChange({ ...value, [k]: id });
    setKind(k);
    setRound((n) => n + 1);
  };
  const showing: Kind = shoots ? kind : "capture";

  return (
    <section className="rounded-lg border bg-card p-4 space-y-3">
      <h2 className="font-display text-lg font-semibold">5. Attack animation (optional)</h2>
      <p className="text-xs text-muted-foreground">
        Pick what plays when this piece captures. It only changes how the attack looks and sounds.
      </p>
      <div className="grid sm:grid-cols-2 gap-4 items-start">
        <div className="space-y-3">
          {shoots && (
            <Choice
              id="fx-shot"
              label="When it attacks from a distance"
              value={shotFx(piece)}
              choices={SHOT_CHOICES}
              onChange={(id) => pick("shot", id)}
            />
          )}
          <Choice
            id="fx-capture"
            label="When it moves onto a piece and takes it"
            value={captureFx(piece)}
            choices={CAPTURE_CHOICES}
            onChange={(id) => pick("capture", id)}
          />
        </div>
        <Sample piece={piece} kind={showing} round={round} />
      </div>
    </section>
  );
}

function Choice(props: {
  id: string;
  label: string;
  value: AttackFx;
  choices: AttackFx[];
  onChange: (id: AttackFx) => void;
}) {
  return (
    <div>
      <Label htmlFor={props.id} className="text-xs">
        {props.label}
      </Label>
      <select
        id={props.id}
        className="w-full h-9 rounded-md border bg-background px-2 text-sm"
        value={props.value}
        onChange={(e) => props.onChange(e.target.value as AttackFx)}
      >
        {props.choices.map((id) => (
          <option key={id} value={id}>
            {FX[id].name}
          </option>
        ))}
      </select>
    </div>
  );
}

/** One capture on a small board, drawn by the real board. */
function Sample({ piece, kind, round }: { piece: PieceDef; kind: Kind; round: number }) {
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
        <p className="text-[11px] text-muted-foreground">
          Animations are off on this device. You can turn them on in your profile.
        </p>
      )}
    </div>
  );
}

function sample(piece: PieceDef, kind: Kind): [GameState, GameState] {
  const from = { r: 0, c: 0 };
  const to = { r: 0, c: 3 };
  const before = initialStateFromDesign({
    rows: 2,
    cols: 4,
    placements: [
      { ...from, pieceId: piece.id, color: "w" },
      { ...to, pieceId: "N", color: "b" },
    ],
    reserves: { w: {}, b: {} },
    customPieces: [piece],
  });
  const after = applyMove(before, {
    from,
    to,
    piece: { id: piece.id, color: "w" },
    captured: { id: "N", color: "b" },
    kind: kind === "shot" ? "archerShoot" : undefined,
  });
  return [before, after];
}

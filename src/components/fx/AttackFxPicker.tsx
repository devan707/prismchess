import { useState } from "react";
import { NativeSelect } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  CAPTURE_CHOICES,
  captureFx,
  chosenExit,
  EXIT_CHOICES,
  FX,
  SHOT_CHOICES,
  shotFx,
} from "@/fx/catalog";
import type { AttackFx, CaptureStyle, PieceFx } from "@/fx/types";
import type { PieceDef } from "@/game/types";
import { CaptureSample, type CaptureKind } from "./CaptureSample";

interface Props {
  value: PieceFx | undefined;
  onChange: (next: PieceFx | undefined) => void;
  /** The piece as it stands in the builder. */
  piece: PieceDef;
}

const named = (ids: AttackFx[]) => ids.map((id) => ({ id, name: FX[id].name }));
const SHOTS = named(SHOT_CHOICES);
const CAPTURES = named(CAPTURE_CHOICES);
/** Nothing stored: the piece leaves the way its attack usually does it. */
const EXITS = [{ id: "match", name: "Match the attack" }, ...EXIT_CHOICES];

/** Lets a piece's maker pick its attack animations, and plays the pick. */
export function AttackFxPicker({ value, onChange, piece }: Props) {
  const shoots = !!piece.rangedCapture;
  const [kind, setKind] = useState<CaptureKind>("capture");
  const [round, setRound] = useState(0);
  const play = () => setRound((n) => n + 1);
  const pick = (k: CaptureKind, id: AttackFx) => {
    onChange({ ...value, [k]: id });
    setKind(k);
    play();
  };
  const pickExit = (id: string) => {
    const { exit: _was, ...rest } = value ?? {};
    const next = id === "match" ? rest : { ...rest, exit: id as CaptureStyle };
    onChange(Object.keys(next).length ? next : undefined);
    play();
  };
  const showing: CaptureKind = shoots ? kind : "capture";

  return (
    <section className="prism-panel rounded-lg border p-4 space-y-3">
      <h2 className="title-section">5. How it attacks (optional)</h2>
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
              choices={SHOTS}
              onChange={(id) => pick("shot", id as AttackFx)}
            />
          )}
          <Choice
            id="fx-capture"
            label="When it moves onto a piece and takes it"
            value={captureFx(piece)}
            choices={CAPTURES}
            onChange={(id) => pick("capture", id as AttackFx)}
          />
          <Choice
            id="fx-exit"
            label="What happens to the piece it takes"
            value={chosenExit(piece) ?? "match"}
            choices={EXITS}
            onChange={pickExit}
          />
        </div>
        <CaptureSample piece={piece} kind={showing} round={round} />
      </div>
    </section>
  );
}

function Choice(props: {
  id: string;
  label: string;
  value: string;
  choices: { id: string; name: string }[];
  onChange: (id: string) => void;
}) {
  return (
    <div>
      <Label htmlFor={props.id} className="text-xs">
        {props.label}
      </Label>
      <NativeSelect
        id={props.id}
        value={props.value}
        onChange={(e) => props.onChange(e.target.value)}
      >
        {props.choices.map(({ id, name }) => (
          <option key={id} value={id}>
            {name}
          </option>
        ))}
      </NativeSelect>
    </div>
  );
}

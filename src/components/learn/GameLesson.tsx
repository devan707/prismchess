import { useState } from "react";
import { GuideButton } from "@/components/chess/GuideButton";
import { Play } from "@/components/icons";
import { Button } from "@/components/ui/button";
import type { PieceLesson } from "@/game/lessons";
import type { GameTutorial } from "@/game/tutorials";
import type { Design } from "@/game/types";
import { DoBoard } from "./DoBoard";
import { BIG, LessonFrame } from "./LessonFrame";

/** Before the first game on one of our boards: its oddest pieces, each used once. */
export function GameLesson({ id, name, design, guide, lessons, onStart }: {
  id: string;
  name: string;
  design: Design;
  guide?: GameTutorial;
  lessons: PieceLesson[];
  /** They're ready, or they skipped the rest. */
  onStart: () => void;
}) {
  const [at, setAt] = useState(0);
  const [done, setDone] = useState(false);
  const [other, setOther] = useState(false);
  const l = lessons[at];
  const last = at === lessons.length - 1;
  const next = () => { setAt(at + 1); setDone(false); setOther(false); };
  return (
    <LessonFrame
      title={name}
      at={at + 1}
      of={lessons.length}
      skip="Skip to the game"
      onSkip={onStart}
      say={done ? l.doneTitle : l.title}
      line={done ? l.doneLine : l.line}
      footer={
        <>
          {done && (last
            ? <Button className={BIG} onClick={onStart}><Play aria-hidden /> Start the game</Button>
            : <Button className={BIG} onClick={next}>Next</Button>)}
          <GuideButton id={id} name={name} design={design} guide={guide} done="Back to the lesson" label="Read the guide" />
        </>
      }
    >
      <DoBoard key={at} board={l.board} onDone={() => setDone(true)} onOther={() => setOther(true)} />
      <p className="px-1 text-[0.95rem] text-muted-foreground">
        {done ? (last ? "Tap any other piece during the game to see what it does." : "") : other ? "It can go there too, but not this time." : l.note}
      </p>
    </LessonFrame>
  );
}

import { useState } from "react";
import { GuideButton } from "@/components/chess/GuideButton";
import { Play } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { lessonState, roundAt, type PieceLesson } from "@/game/lessons";
import type { GameTutorial } from "@/game/tutorials";
import type { Design, GameState } from "@/game/types";
import { DoBoard } from "./DoBoard";
import { LessonFrame, TAP } from "./LessonFrame";
import { TryBoard } from "./TryBoard";

/** Before the first game on one of our boards: its oddest pieces. Each is used once,
 *  and some then have a mini round to try them freely. */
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
  const [half, setHalf] = useState(false);
  const [other, setOther] = useState(false);
  // The mini round as it stands, and how often they started it over.
  const [play, setPlay] = useState<GameState | null>(null);
  const [tries, setTries] = useState(0);
  const l = lessons[at];
  const last = at === lessons.length - 1;
  const next = () => { setAt(at + 1); setDone(false); setHalf(false); setOther(false); setPlay(null); };
  const onward = last
    ? <Button className={TAP} onClick={onStart}><Play aria-hidden /> Start the game</Button>
    : <Button className={TAP} onClick={next}>Next</Button>;
  const guideButton = <GuideButton id={id} name={name} design={design} guide={guide} done="Back to the lesson" label="Read the guide" />;
  const frame = { title: name, at: at + 1, of: lessons.length, skip: "Skip to the game", onSkip: onStart };
  const ending = "Tap any other piece during the game to see what it does.";

  if (l.round && play) {
    const r = l.round;
    const { left, lost } = roundAt(play);
    const won = left === 0;
    const all = roundAt(lessonState(r.board)).left;
    const restart = () => { setPlay(lessonState(r.board)); setTries(tries + 1); };
    return (
      <LessonFrame {...frame}
        say={won ? r.doneTitle : lost ? r.lostTitle ?? "" : r.title}
        line={won ? r.doneLine : lost ? r.lostLine ?? "" : r.line}
        footer={won ? <>{onward}{guideButton}</> : lost ? <><Button className={TAP} onClick={restart}>Start over</Button>{guideButton}</> : guideButton}>
        <TryBoard key={`${at}:${tries}`} round={r} state={play} onChange={setPlay} />
        {won ? <p className="px-1 text-[0.95rem] text-muted-foreground">{last ? ending : ""}</p> : (
          <div className="flex min-h-11 items-center gap-1 px-1 text-[0.95rem] text-muted-foreground">
            <span className="flex-1">{!lost && `${all - left} of ${all} taken`}</span>
            {!lost && play.history.length > 0 && <Button variant="ghost" className="min-h-11" onClick={restart}>Start over</Button>}
            <Button variant="ghost" className="min-h-11" onClick={last ? onStart : next}>{last ? "Skip" : "Next piece"}</Button>
          </div>
        )}
      </LessonFrame>
    );
  }
  return (
    <LessonFrame {...frame}
      say={done ? l.doneTitle : l.title}
      line={done ? l.doneLine : half && l.thenLine ? l.thenLine : other ? `It can go there too. ${l.line}` : l.line}
      footer={
        <>
          {done && (l.round ? <Button className={TAP} onClick={() => setPlay(lessonState(l.round!.board))}>Now try it yourself</Button> : onward)}
          {guideButton}
        </>
      }
    >
      <DoBoard key={at} board={l.board} onHalf={() => setHalf(true)} onDone={() => setDone(true)} onOther={() => setOther(true)} />
      <p className="px-1 text-[0.95rem] text-muted-foreground">
        {done ? (last && !l.round ? ending : "") : l.note}
      </p>
    </LessonFrame>
  );
}

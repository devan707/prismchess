import { useEffect, useMemo, useState } from "react";
import { Play, RotateCcw } from "@/components/icons";
import { ask } from "@/components/ui/ask";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import {
  practicing,
  startPractice,
  type Progress as PracticeProgress,
} from "@/game/ai/practice-run";
import {
  boardCode,
  edgeInWords,
  forgetPractice,
  lengthInWords,
  loadTraining,
  resultInWords,
} from "@/game/ai/training";
import type { Design } from "@/game/types";

interface Props {
  id: string;
  design: Design;
  /** Why the game can't be played yet, if it can't. */
  problem?: string | null;
}

const NOW: Record<PracticeProgress["doing"], string> = {
  starting: "Getting ready",
  playing: "Playing practice games",
  testing: "Testing what it learned against how it played before",
  stopped: "",
  done: "",
  failed: "",
};

/** The computer practices this game against itself, and says what it found out about it. */
export function PracticePanel({ id, design, problem }: Props) {
  const [live, setLive] = useState<PracticeProgress | null>(null);
  const [forgot, setForgot] = useState(0);
  const [run, setRun] = useState(() => practicing(id));
  const board = useMemo(() => boardCode(design), [design]);

  useEffect(() => setRun(practicing(id)), [id]);
  useEffect(() => {
    setLive(null);
    return run?.listen(setLive);
  }, [run]);

  const mine = live?.id === id && live.training.board === board ? live : null;
  // eslint-disable-next-line react-hooks/exhaustive-deps -- `forgot` reads it again
  const saved = useMemo(() => loadTraining(id, design), [id, design, forgot]);
  const training = mine?.training ?? saved;
  const running = !!mine && ["starting", "playing", "testing"].includes(mine.doing);
  const games = training.sides.w + training.sides.b + training.sides.d;
  const result = resultInWords(training);

  const forget = async () => {
    const yes = await ask({
      title: "Forget this practice?",
      line: "The computer goes back to how it played this game before. The games it practiced are dropped too.",
      yes: "Forget it",
      danger: true,
    });
    if (!yes) return;
    forgetPractice(id);
    setRun(null);
    setForgot((n) => n + 1);
  };

  return (
    <div className="space-y-4">
      <p className="text-sm">
        The computer plays your game against itself to get better at it, and shows you if one side
        has an edge.
      </p>

      {running ? (
        <div className="prism-panel space-y-3 rounded-xl border p-3" role="status">
          <p className="text-sm">{NOW[mine.doing]}</p>
          <Progress value={Math.round(mine.part * 100)} aria-label="How far along" />
          <p className="text-xs text-muted-foreground">
            {games} games so far
            {mine.gamesPerMinute > 0 && `, about ${mine.gamesPerMinute} a minute on this device`}.
            Keep this page open.
          </p>
          <Button variant="outline" className="w-full" onClick={() => run?.stop()}>
            Stop
          </Button>
        </div>
      ) : (
        <div className="space-y-2">
          <Button
            className="w-full"
            disabled={!!problem}
            onClick={() => setRun(startPractice(id, design))}
          >
            <Play /> {games ? "Practice more" : "Practice"}
          </Button>
          <p className="text-xs text-muted-foreground">
            {problem ??
              "It takes a few minutes and runs on this device. Stop any time, and it picks up from there."}
          </p>
          {mine?.doing === "failed" && (
            <p className="text-sm text-destructive">
              The computer can't practice this board. You can still play it.
            </p>
          )}
        </div>
      )}

      {games > 0 && (
        <div className="prism-panel space-y-4 rounded-xl border p-3">
          <section className="space-y-2">
            <h3 className="title-card">Is it fair?</h3>
            <Sides {...training.sides} />
            <p className="text-sm">{edgeInWords(training)}</p>
            <p className="text-xs text-muted-foreground">{lengthInWords(training)}</p>
          </section>
          {result && (
            <section className="space-y-2">
              <h3 className="title-card">Is it better now?</h3>
              <p className="text-sm">{result}</p>
            </section>
          )}
          {!running && (
            <Button size="sm" variant="ghost" onClick={forget}>
              <RotateCcw /> Forget this practice
            </Button>
          )}
        </div>
      )}
    </div>
  );
}

/** Wins for each side and draws, as one bar. */
function Sides({ w, b, d }: { w: number; b: number; d: number }) {
  const all = Math.max(1, w + b + d);
  const parts = [
    { name: "White won", n: w, look: "bg-[#f2ede1]" },
    { name: "Draws", n: d, look: "bg-muted-foreground/60" },
    { name: "Black won", n: b, look: "bg-[#15181a]" },
  ];
  return (
    <div className="space-y-1.5">
      <div className="flex h-3 overflow-hidden rounded-full border" aria-hidden>
        {parts.map((p) => (
          <div key={p.name} className={p.look} style={{ width: `${(100 * p.n) / all}%` }} />
        ))}
      </div>
      <dl className="flex justify-between text-xs">
        {parts.map((p) => (
          <div key={p.name} className="flex gap-1">
            <dt className="text-muted-foreground">{p.name}</dt>
            <dd>{p.n}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

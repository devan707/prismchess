import { useServerFn } from "@tanstack/react-start";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { Play, RotateCcw } from "@/components/icons";
import { ask } from "@/components/ui/ask";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { keepOfficial, officialFrom } from "@/game/ai/official";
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
import { shipGameOpponent } from "@/lib/opponent.functions";

interface Props {
  id: string;
  design: Design;
  /** Why the game can't be played yet, if it can't. */
  problem?: string | null;
  /** The shared game this trains for, when the player is the one who made it. */
  shipTo?: { gameId: string; name: string } | null;
  /** The game isn't shared yet, and its opponent goes along when it is. */
  shipsOnShare?: boolean;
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
export function PracticePanel({ id, design, problem, shipTo, shipsOnShare }: Props) {
  const ship = useServerFn(shipGameOpponent);
  const [shipping, setShipping] = useState(false);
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

  const trained = officialFrom(training);

  const shipIt = async () => {
    if (!shipTo || !trained) return;
    const yes = await ask({
      title: "Put this opponent in the game?",
      line: `Everyone who plays ${shipTo.name} starts with it. Players who trained their own keep theirs.`,
      yes: "Put it in",
    });
    if (!yes) return;
    setShipping(true);
    try {
      await ship({ data: { gameId: shipTo.gameId, opponent: { ...trained } } });
      keepOfficial(`published:${shipTo.gameId}`, trained);
      toast.success("Everyone who plays it now gets this opponent.");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't add it. Try again.");
    } finally {
      setShipping(false);
    }
  };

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
        The computer plays this game against itself to get better at it, and shows you if one side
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
          {training.learned && shipsOnShare && (
            <p className="text-sm text-muted-foreground">
              When you share this game, this opponent goes along.
            </p>
          )}
          {!running && trained && shipTo && (
            <Button variant="outline" className="w-full" disabled={shipping} onClick={shipIt}>
              {shipping ? "One moment…" : "Put this opponent in the game"}
            </Button>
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

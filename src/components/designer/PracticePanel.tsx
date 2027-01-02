import { useServerFn } from "@tanstack/react-start";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { Play, RotateCcw } from "@/components/icons";
import { ask } from "@/components/ui/ask";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Shards } from "@/components/levels/Shards";
import { usePaid } from "@/components/pieces/maker/Paid";
import { OpponentTalk } from "@/components/designer/OpponentTalk";
import { keepOfficial, officialFor, officialFrom } from "@/game/ai/official";
import {
  practicing,
  startPractice,
  type Doing,
  type Progress as PracticeProgress,
} from "@/game/ai/practice-run";
import {
  boardCode,
  edgeInWords,
  forgetPractice,
  lengthInWords,
  loadTraining,
  resultInWords,
  saveTraining,
  type Training,
} from "@/game/ai/training";
import type { Design } from "@/game/types";
import { useMyOpponent } from "@/hooks/useMyOpponent";
import { endTraining, payForTraining, shipGameOpponent } from "@/lib/opponent.functions";
import { SHARDS } from "@/lib/shards";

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
  better: "",
  done: "",
  failed: "",
};

/** The opponent for this game: its name, how it likes to play, and training it a level at a time. */
export function PracticePanel({ id, design, problem, shipTo, shipsOnShare }: Props) {
  const ship = useServerFn(shipGameOpponent);
  const pay = useServerFn(payForTraining), end = useServerFn(endTraining);
  const { turn, paid, setPaid, save } = useMyOpponent(id, design);
  const shop = usePaid(SHARDS.training, "You can train your own computer opponents, and they stay with your account.");
  const [paying, setPaying] = useState(false);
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
  const saved = useMemo(() => loadTraining(id, design), [id, design, forgot, turn]);
  const training = mine?.training ?? saved;
  const running = !!mine && ["starting", "playing", "testing"].includes(mine.doing);
  const games = training.sides.w + training.sides.b + training.sides.d;
  const result = resultInWords(training);

  const came = officialFor(id);
  const trained = officialFrom(training, came);
  const style = training.style ?? (came?.board === board ? came.style : null) ?? null;
  const name = training.name ?? came?.name;
  const change = (next: Partial<Pick<Training, "name" | "face" | "style">>) => {
    run?.stop();
    saveTraining(id, { ...loadTraining(id, design), ...next });
    setRun(null);
    setLive(null);
    setForgot((n) => n + 1);
    void save().catch(() => {});
  };

  /** It may end after the player closed this, so it doesn't count on the page. */
  const over = (how: Doing) => {
    void save().catch(() => {});
    if (how === "stopped") return;
    void end({ data: { better: how === "better" } })
      .then(({ back, ...chest }) => {
        shop.setChest(chest);
        setPaid(false);
        if (how === "better") toast.success(`${loadTraining(id, design).name ?? "Your opponent"} is level ${loadTraining(id, design).level + 1} now.`);
        else if (back) toast.message("It couldn't get better this time", { description: `Your ${back} shards are back in your chest.` });
      })
      // It stays paid for, so the next training is free.
      .catch(() => {});
  };
  const train = async () => {
    if (paying || !shop.begin()) return;
    setPaying(true);
    try {
      const res = await pay();
      if (res.chest) shop.setChest(res.chest);
      if (!res.ok) { toast.error(res.error); return; }
      setPaid(true);
      setRun(startPractice(id, design, over));
    } catch {
      toast.error("We couldn't start the training. Check your connection and try again.");
    } finally {
      setPaying(false);
    }
  };

  const shipIt = async () => {
    if (!shipTo || !trained) return;
    const yes = await ask({
      title: `Put ${name ?? "this opponent"} in the game?`,
      line: `Everyone who plays ${shipTo.name} starts with it. Players who changed their own keep theirs.`,
      yes: "Put it in",
    });
    if (!yes) return;
    setShipping(true);
    try {
      await ship({ data: { gameId: shipTo.gameId, opponent: { ...trained } } });
      keepOfficial(`published:${shipTo.gameId}`, trained);
      keepOfficial(id, trained);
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
    void save().catch(() => {});
    setRun(null);
    setForgot((n) => n + 1);
  };

  return (
    <div className="space-y-4">
      {!problem && !running && <OpponentTalk id={id} name={name} face={training.face ?? came?.face} onFace={(face) => change({ face })} level={training.level} style={style} design={design} onName={(n) => change({ name: n })} onStyle={(s) => change({ style: s })} />}

      <div className="space-y-1">
        <h3 className="title-card">Make it stronger</h3>
        <p className="text-sm text-muted-foreground">You don't have to. It's ready to play, and training is for when you want a tougher one. It plays this game against itself until it's a level better.</p>
      </div>

      {running ? (
        <div className="prism-panel space-y-3 rounded-xl border p-3" role="status">
          <p className="text-sm">{NOW[mine.doing]}</p>
          <Progress value={Math.round(mine.part * 100)} aria-label="How far along" />
          <p className="text-xs text-muted-foreground">
            {games} {games === 1 ? "game" : "games"} so far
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
            variant="outline"
            className="w-full"
            disabled={!!problem || paying || shop.guest === null || (shop.short && !paid)}
            onClick={() => void train()}
          >
            <Play /> {paid ? "Go on training" : <>Train to level {training.level + 2} <Shards n={SHARDS.training} takes /></>}
          </Button>
          <p className="text-xs text-muted-foreground">
            {problem ??
              (paid ? "This one is paid for, so it goes on from where it stopped." : `${shop.note} You get them back if it can't get better. It runs on this device and takes a few minutes, or longer on a big board. Stop any time and go on later.`)}
          </p>
          {!paid && shop.more}
          {mine?.doing === "failed" && (
            <p className="text-sm text-destructive">
              The computer can't practice this board. You can still play it.
            </p>
          )}
        </div>
      )}

      {shop.sheet}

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
      {!running && trained && shipTo && (
        <Button className="w-full" disabled={shipping} onClick={shipIt}>
          {shipping ? "One moment…" : `Put ${name ?? "this opponent"} in the game`}
        </Button>
      )}
      {trained && shipsOnShare && <p className="text-sm text-muted-foreground">When you share this game, {name ?? "this opponent"} goes along.</p>}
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

import { useServerFn } from "@tanstack/react-start";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { Play, RotateCcw, Sparkles } from "@/components/icons";
import { ask } from "@/components/ui/ask";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { Shards } from "@/components/levels/Shards";
import { usePaid } from "@/components/pieces/maker/Paid";
import { keepOfficial, officialFor, officialFrom } from "@/game/ai/official";
import {
  practicing,
  startPractice,
  type Doing,
  type Progress as PracticeProgress,
} from "@/game/ai/practice-run";
import { piecesFor } from "@/game/ai/coach-facts";
import { STYLE_WORDS_MOST, styleCalled, STYLES, type PlayStyle } from "@/game/ai/style";
import {
  boardCode,
  edgeInWords,
  forgetPractice,
  lengthInWords,
  loadTraining,
  resultInWords,
  saveTraining,
} from "@/game/ai/training";
import type { Design } from "@/game/types";
import { useMyOpponent } from "@/hooks/useMyOpponent";
import { endTraining, payForTraining, shipGameOpponent, styleInWords } from "@/lib/opponent.functions";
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

/** Train the computer for this game: a level at a time by playing itself, and how it likes to play. */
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
  const pick = (next: PlayStyle) => {
    run?.stop();
    saveTraining(id, { ...loadTraining(id, design), style: next });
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
        if (how === "better") toast.success(`Your opponent is level ${loadTraining(id, design).level + 1} now.`);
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
    void save().catch(() => {});
    setRun(null);
    setForgot((n) => n + 1);
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm">It plays this game against itself until it's a level better.</p>
        <p className="title-card shrink-0">Level {training.level + 1}</p>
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

      {!problem && !running && <HowItPlays style={style} design={design} onPick={pick} />}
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
          {trained && shipsOnShare && (
            <p className="text-sm text-muted-foreground">
              When you share this game, this opponent goes along.
            </p>
          )}
          {!running && (
            <Button size="sm" variant="ghost" onClick={forget}>
              <RotateCcw /> Forget this practice
            </Button>
          )}
        </div>
      )}
      {!running && trained && shipTo && (
        <Button variant="outline" className="w-full" disabled={shipping} onClick={shipIt}>
          {shipping ? "One moment…" : "Put this opponent in the game"}
        </Button>
      )}
    </div>
  );
}

/** What it likes to do: one of ours for free, or in the player's own words. */
function HowItPlays({ style, design, onPick }: { style: PlayStyle | null; design: Design; onPick: (style: PlayStyle) => void }) {
  const ask = useServerFn(styleInWords);
  const shop = usePaid(SHARDS.training, "You can tell the computer how to play, in your own words.");
  const [words, setWords] = useState(style?.words ?? "");
  const [busy, setBusy] = useState(false);
  const on = style?.id ?? "even";
  const tell = async (e: FormEvent) => {
    e.preventDefault();
    if (busy || words.trim().length < 3 || shop.short || !shop.begin()) return;
    setBusy(true);
    try {
      const res = await ask({ data: { words: words.trim(), pieces: piecesFor(design) } });
      if (res.chest) shop.setChest(res.chest);
      if (res.ok) onPick(res.style); else toast.error(res.error);
    } catch {
      toast.error("That didn't go through. Try again.");
    } finally {
      setBusy(false);
    }
  };
  return (
    <section className="space-y-2">
      <h3 className="title-card">How it plays</h3>
      <div className="grid grid-cols-2 gap-1.5" role="group" aria-label="How it plays">
        {STYLES.map((s) => (
          <button key={s.id} type="button" aria-pressed={on === s.id} onClick={() => onPick(styleCalled(s.id))} className="pick px-2">{s.name}</button>
        ))}
      </div>
      <p className="text-sm text-muted-foreground" aria-live="polite">{on === "own" ? style?.says : STYLES.find((s) => s.id === on)?.line}</p>
      <form onSubmit={(e) => void tell(e)} className="space-y-2">
        <label htmlFor="opponent-words" className="block text-sm font-medium">Or tell it in your own words</label>
        <Input id="opponent-words" value={words} onChange={(e) => setWords(e.target.value)} maxLength={STYLE_WORDS_MOST} autoComplete="off" placeholder="Attack early, but keep your Queen safe" className="h-12 text-base md:text-base" />
        <Button type="submit" variant="outline" className="h-11 w-full" disabled={busy || words.trim().length < 3 || shop.short}>
          <Sparkles /> {busy ? "One moment…" : <>Tell it <Shards n={SHARDS.training} takes /></>}
        </Button>
      </form>
      {shop.sheet}
    </section>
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

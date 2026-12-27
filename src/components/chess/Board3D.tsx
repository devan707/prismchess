import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Box, Eye } from "@/components/icons";
import { GameTool } from "@/components/shell/GameTools";
import { Button } from "@/components/ui/button";
import { useAnimations } from "@/fx/prefs";
import { findRoyals } from "@/game/board";
import { inCheck, moveTargetsFrom } from "@/game/moves";
import { applyMove } from "@/game/rules";
import type { GameState, MoveTarget, Piece, Square } from "@/game/types";
import { toast } from "sonner";
import { lookAt } from "@/game/look";
import { ONLY_LOOKING } from "./Board";
import { musicByItself } from "@/audio/prefs";
import type { SoundName } from "@/audio/sounds";
import { sfx } from "@/lib/sfx";
import {
  beatsFor,
  endingBeat,
  menOf,
  type Beat,
  type Ending,
  type Man,
  type Spot,
} from "@/board3d/beats";
import { makeBoard, type Board3D as Engine, type Sound, type View } from "@/board3d/board";
import { useScenes } from "@/board3d/prefs";

const urls = import.meta.glob<string>("../../assets/board3d/*", {
  eager: true,
  query: "?url&no-inline",
  import: "default",
});
const asset = (name: string) => urls[`../../assets/board3d/${name}`];

const toSpot = (s: Square): Spot => ({ f: s.c, r: s.r });
const toSquare = (s: Spot): Square => ({ r: s.r, c: s.f });
const sameMen = (a: Man[], b: Man[]) => JSON.stringify(a) === JSON.stringify(b);
const lastOf = (s: GameState) => s.history[s.history.length - 1];
/** How the player looks at the board. */
const HOME = { above: false, turned: false, closer: false };
const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));

/** Is `now` one move after `then`? A take-back, a new game or a jump through the
 *  moves isn't, and then the pieces go straight to their squares. */
function oneMoveOn(then: GameState, now: GameState): boolean {
  if (now.history.length !== then.history.length + 1) return false;
  return sameMen(menOf(applyMove(then, lastOf(now)).board), menOf(now.board));
}

/** The page hands over the same position in a new object now and then, such as while the next
 *  move comes in. Nothing on the board changes then, and a scene mustn't stop for it. */
const samePlace = (a: GameState, b: GameState) =>
  a.history.length === b.history.length &&
  a.turn === b.turn &&
  sameMen(menOf(a.board), menOf(b.board));

/** What is heard for each thing that happens on the 3D board. */
const HEARD: Record<Sound, SoundName> = {
  move: "move",
  capture: "capture",
  check: "check",
  checkmate: "checkmate",
  promote: "sparkle",
  glass: "hit-magic",
  stone: "hit-stone",
  light: "magic-burst",
  blast: "explosion",
  scrape: "raise",
};

interface Props {
  state: GameState;
  humanColor: "w" | "b";
  /** As on the 2D board: the side nearest the player, when that isn't always the one they move. */
  bottom?: "w" | "b";
  flipped: boolean;
  legalFor: (sq: Square | null) => MoveTarget[];
  onMove: (from: Square, to: Square) => boolean;
  disabled?: boolean;
  /** As on the 2D board: any piece can be viewed at while it's disabled. */
  explore?: string;
  onSelectionChange?: (sq: Square | null) => void;
  allowEnemyInspect?: boolean;
  showHints?: boolean;
  /** Someone's time is running or a person is waiting: every move is shown at once and quickly. */
  hurry?: boolean;
  /** How the game ended, once it has. */
  ending?: Ending | null;
  /** True while something is being played. */
  onBusy?: (busy: boolean) => void;
  /** The 3D board can't be shown here (any more). */
  onFail: () => void;
  /** The id of a place among the tools of the game, for the look from above. */
  tools: string;
}

/** Normal chess on the 3D board. A view of the same game as Board.tsx: it has no rules of its own. */
export default function Board3D({
  state,
  humanColor,
  bottom = humanColor,
  flipped,
  legalFor,
  onMove,
  disabled,
  explore,
  onSelectionChange,
  allowEnemyInspect,
  showHints = true,
  hurry = false,
  ending = null,
  onBusy,
  onFail,
  tools,
}: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [engine, setEngine] = useState<Engine | null>(null);
  const [caption, setCaption] = useState<{ word: string; line: string } | null>(null);
  const [selected, setSelected] = useState<Square | null>(null);
  const [viewed, setViewed] = useState<Piece | null>(null);
  const looksOnly = !!disabled && explore !== undefined;
  const [closeup, setCloseup] = useState(false);
  const [look, setLook] = useState(HOME);
  const [bar, setBar] = useState<HTMLElement | null>(null);
  useEffect(() => setBar(document.getElementById(tools)), [tools]);
  const animations = useAnimations();
  const scenes = useScenes();

  const told = useRef({ onBusy, onFail });
  told.current = { onBusy, onFail };

  // ---------- the engine
  useEffect(() => {
    const el = canvas.current;
    if (!el) return;
    let gone = false;
    let made: Engine | null = null;
    let lost: ReturnType<typeof setTimeout> | undefined;
    // A phone on a poor line shouldn't be left looking at nothing.
    const late = setTimeout(() => !made && !gone && told.current.onFail(), 25_000);
    sfx.load(new Set(Object.values(HEARD)));
    makeBoard(el, {
      asset,
      onSay: (word, line) => setCaption(word ? { word, line: line ?? "" } : null),
      onSound: (name: Sound) => sfx.play(HEARD[name]),
      onState: (s) => {
        if (gone) return; // closing the board lets go of its picture too
        // The phone took the picture away. It mostly comes back in a moment.
        if (s === "lost") lost = setTimeout(() => told.current.onFail(), 5000);
        if (s === "back") clearTimeout(lost);
      },
    })
      .then((b) => {
        if (gone) return b.dispose();
        made = b;
        setEngine(b);
      })
      .catch((e) => {
        console.error("3D board", e);
        if (!gone) told.current.onFail();
      });
    return () => {
      gone = true;
      clearTimeout(late);
      clearTimeout(lost);
      made?.dispose();
    };
  }, []);

  useEffect(() => {
    const box = canvas.current?.parentElement;
    if (!engine || !box) return;
    const fit = () => engine.size(box.clientWidth, box.clientHeight);
    fit();
    const watch = new ResizeObserver(fit);
    watch.observe(box);
    return () => watch.disconnect();
  }, [engine]);

  useEffect(() => {
    musicByItself(true);
    return () => musicByItself(false);
  }, []);

  // White's side, or Black's.
  const fromWhite = (bottom === "w") !== flipped;
  useEffect(() => {
    engine?.front(fromWhite ? 0 : Math.PI);
    setLook(HOME);
  }, [engine, fromWhite]);

  // The finer models are only for captures and endings, so they come once the board is up.
  useEffect(() => {
    if (!engine || !animations) return;
    const line = (navigator as { connection?: { saveData?: boolean } }).connection;
    if (line?.saveData) return;
    const t = setTimeout(() => void engine.all().catch(() => {}), 600);
    return () => clearTimeout(t);
  }, [engine, animations]);

  // ---------- playing moves, one after the other
  const queue = useRef<{ beat: Beat; view: View }[]>([]);
  const running = useRef(false);
  const [busy, setBusy] = useState(false);

  const play = useCallback(async (e: Engine) => {
    if (running.current) return;
    running.current = true;
    for (let next = queue.current.shift(); next; next = queue.current.shift()) {
      let { beat } = next;
      if (!e.ready(beat)) {
        if (beat.do === "take" || beat.do === "passant") beat = { ...beat, do: "swap" };
        else await Promise.race([e.fetch(beat).catch(() => {}), wait(3000)]);
      }
      if (!e.ready(beat)) {
        e.put(beat.after);
        continue;
      }
      const over = e.run(beat, next.view);
      setCloseup(e.closeup);
      await over;
      setCloseup(false);
    }
    running.current = false;
    setBusy(false);
  }, []);

  /** Everyone to where they belong, now. */
  const settle = useCallback((e: Engine, men: Man[]) => {
    queue.current = [];
    setCaption(null);
    e.put(men);
  }, []);

  const shown = useRef<GameState | null>(null);
  const furthest = useRef(0);
  const endShown = useRef<string | null>(null);
  const endKey = ending ? `${ending.result}:${ending.reason}` : null;

  useEffect(() => {
    if (!engine) return;
    const before = shown.current;
    shown.current = state;
    const beats: { beat: Beat; view: View }[] = [];

    if (!before || !samePlace(before, state)) {
      const step = before && animations && oneMoveOn(before, state);
      if (!step) {
        settle(engine, menOf(state.board));
        if (before && state.history.length > before.history.length)
          sfx.play(lastOf(state).captured ? "capture" : "move");
      } else {
        // Someone looking back through the moves doesn't want every scene again.
        const fresh = state.history.length > furthest.current;
        const view = fresh && !hurry ? scenes : "quick";
        if (hurry) settle(engine, menOf(before.board));
        for (const beat of beatsFor(before, state)) {
          // The game is over, so nobody is waiting: the last scene may take its time.
          beats.push({
            beat: { ...beat, hurry },
            view: beat.do === "mate" && fresh ? scenes : view,
          });
        }
      }
      furthest.current =
        state.history.length === 0 ? 0 : Math.max(furthest.current, state.history.length);
    }
    if (
      before &&
      ending &&
      endShown.current !== endKey &&
      state.history.length >= furthest.current
    ) {
      const beat = animations ? endingBeat(state, ending) : null;
      if (beat) beats.push({ beat, view: scenes });
    }
    endShown.current = endKey;

    if (beats.length) {
      queue.current.push(...beats);
      setBusy(true);
      void play(engine);
    }
    // The choice of scenes and speed counts from the next move on.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [engine, state, endKey]);

  useEffect(() => told.current.onBusy?.(busy), [busy]);
  useEffect(() => () => told.current.onBusy?.(false), []);

  // Switched off in the middle of something.
  useEffect(() => {
    if (engine && !animations && shown.current) settle(engine, menOf(shown.current.board));
  }, [engine, animations, settle]);

  // The last picture of a finished game stays a moment, then the board stands as the game ended.
  useEffect(() => {
    if (!engine || busy || !ending) return;
    const t = setTimeout(() => shown.current && settle(engine, menOf(shown.current.board)), 2600);
    return () => clearTimeout(t);
  }, [engine, busy, ending, settle]);

  // A caption for something that isn't the end goes by itself.
  useEffect(() => {
    if (!caption || busy) return;
    const t = setTimeout(() => setCaption(null), ending ? 2600 : 900);
    return () => clearTimeout(t);
  }, [caption, busy, ending]);

  // ---------- the piece in hand and where it can go. The same as on the 2D board
  useEffect(() => {
    onSelectionChange?.(selected);
  }, [selected, onSelectionChange]);

  useEffect(() => {
    if (!looksOnly || !selected) return;
    const p = state.board[selected.r]?.[selected.c] ?? null;
    setViewed(p);
    if (!p) setSelected(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [looksOnly]);
  useEffect(() => {
    if (!selected || !viewed) return;
    const p = state.board[selected.r]?.[selected.c];
    if (p?.id === viewed.id && p.color === viewed.color) return;
    setSelected(null);
    setViewed(null);
  }, [state, selected, viewed]);

  const held = selected ? state.board[selected.r][selected.c] : null;
  const mine = held?.color === humanColor;
  const targets = useMemo(() => {
    if (!selected || !held) return [];
    if (viewed) return lookAt(state, selected);
    if (!mine) return moveTargetsFrom(state, selected, false);
    return legalFor(selected);
  }, [selected, held, viewed, mine, state, legalFor]);

  const last = lastOf(state);
  useEffect(() => {
    if (!engine) return;
    const wasTaken = (s: Square) => !!state.taken?.some((t) => t.square.r === s.r && t.square.c === s.c);
    const king = inCheck(state, state.turn) ? findRoyals(state, state.turn)[0] : null;
    engine.show({
      last: last ? [last.from, last.to].flatMap((s) => (s && !wasTaken(s) ? [toSpot(s)] : [])) : [],
      taken: (state.taken ?? []).map((t) => toSpot(t.square)),
      hand: selected && held ? toSpot(selected) : null,
      targets:
        mine && !showHints
          ? []
          : targets.flatMap((t) =>
              // Shots and magic only come with special pieces, which 3D doesn't have.
              t.kind === "ranged" || t.kind === "rangedCapture" || t.kind === "swap" || t.kind === "raise"
                ? []
                : [{ ...toSpot(t.square), kind: t.kind }],
            ),
      check: king ? toSpot(king) : null,
      quiet: !!viewed,
    });
  }, [engine, state, last, selected, held, viewed, mine, targets, showHints]);

  const tapSquare = (sq: Square) => {
    const p = state.board[sq.r][sq.c];
    if (disabled) {
      if (!looksOnly) return;
      const again = selected?.r === sq.r && selected.c === sq.c;
      if (p && !again && (p.color === humanColor || allowEnemyInspect !== false)) {
        setSelected(sq);
        setViewed(p);
      } else if (!p && mine && targets.some((t) => t.square.r === sq.r && t.square.c === sq.c)) {
        toast.message(explore, { id: ONLY_LOOKING });
      } else {
        setSelected(null);
        setViewed(null);
      }
      return;
    }
    if (viewed) {
      setViewed(null);
      return setSelected(p && (p.color === humanColor || allowEnemyInspect) ? sq : null);
    }
    if (selected && held) {
      if (selected.r === sq.r && selected.c === sq.c) return setSelected(null);
      if (onMove(selected, sq)) return setSelected(null);
    }
    if (!p || (p.color !== humanColor && !allowEnemyInspect)) return setSelected(null);
    setSelected(sq);
  };

  const tap = (x: number, y: number) => {
    if (!engine) return;
    const box = canvas.current!.getBoundingClientRect();
    if (engine.playing) {
      // Up close there is no board to tap on, so a tap only moves things along.
      if (engine.closeup) return engine.skip();
      settle(engine, menOf(state.board));
    }
    const { square, piece } = engine.pick((x - box.left) / box.width, (y - box.top) / box.height);
    const goes = (s: Spot | null) =>
      !!s && mine && targets.some((t) => t.square.r === s.r && t.square.c === s.f);
    const own = (s: Spot | null) => !!s && state.board[s.r][s.f]?.color === humanColor;
    // A tall piece can stand in front of a lit square. Whatever is touched wins, unless it means nothing.
    const at = goes(square) && piece && !goes(piece) && !own(piece) ? square : (piece ?? square);
    if (at) return tapSquare(toSquare(at));
    setSelected(null);
    setViewed(null);
  };

  // ---------- fingers: a tap plays, a drag turns the camera, two fingers bring it closer
  const drag = useRef<{ id: number; x: number; y: number; view: [number, number]; far: boolean }>(
    null,
  );
  // Every finger on the board, two at most.
  const fingers = useRef(new Map<number, { x: number; y: number }>());
  const looked = useCallback(() => {
    if (!engine) return;
    const { above, turned, closer } = engine;
    setLook((was) =>
      was.above === above && was.turned === turned && was.closer === closer
        ? was
        : { above, turned, closer },
    );
  }, [engine]);
  /** Where the two fingers are: the middle between them, and how far apart. */
  const pair = () => {
    const [a, b] = [...fingers.current.values()];
    const apart = Math.max(24, Math.hypot(a.x - b.x, a.y - b.y));
    return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, apart };
  };
  const down = (e: React.PointerEvent) => {
    if (!engine || (e.pointerType === "mouse" && e.button !== 0)) return;
    const on = fingers.current;
    if (on.size === 2) return;
    on.set(e.pointerId, { x: e.clientX, y: e.clientY });
    e.currentTarget.setPointerCapture(e.pointerId);
    // From the second finger on it's no tap and no turn, until both are gone.
    drag.current =
      on.size === 1
        ? { id: e.pointerId, x: e.clientX, y: e.clientY, view: engine.view, far: false }
        : null;
  };
  const move = (e: React.PointerEvent) => {
    const at = fingers.current.get(e.pointerId);
    if (!engine || !at) return;
    const box = e.currentTarget.getBoundingClientRect();
    if (fingers.current.size === 2) {
      const from = pair();
      at.x = e.clientX;
      at.y = e.clientY;
      if (engine.closeup) return;
      const to = pair();
      const across = (x: number) => (x - box.left) / box.width;
      const high = (y: number) => (y - box.top) / box.height;
      engine.pinch(to.apart / from.apart, across(from.x), high(from.y), across(to.x), high(to.y));
      return;
    }
    at.x = e.clientX;
    at.y = e.clientY;
    const d = drag.current;
    if (!d) return;
    const x = e.clientX - d.x;
    const y = e.clientY - d.y;
    if (!d.far && Math.hypot(x, y) < 9) return;
    d.far = true;
    if (engine.closeup) return;
    engine.turn(d.view[0] - (x / box.width) * 3.2, d.view[1] + (y / box.height) * 1.5, true);
  };
  const up = (e: React.PointerEvent) => {
    if (!fingers.current.delete(e.pointerId)) return;
    const d = drag.current;
    drag.current = null;
    if (!d || d.far) looked();
    else if (e.type === "pointerup") tap(e.clientX, e.clientY);
  };

  // A wheel does the same, and so do two fingers on a laptop's trackpad.
  useEffect(() => {
    const el = canvas.current;
    if (!engine || !el) return;
    const closer = (by: number, e: MouseEvent) => {
      if (engine.closeup) return;
      const box = el.getBoundingClientRect();
      engine.pinch(by, (e.clientX - box.left) / box.width, (e.clientY - box.top) / box.height);
      looked();
    };
    const wheel = (e: WheelEvent) => {
      e.preventDefault(); // the page stays where it is
      // A browser reports a trackpad pinch as small turns of the wheel with Ctrl held.
      const turns = e.deltaY * (e.deltaMode ? 33 : 1) * (e.ctrlKey ? 0.01 : 0.0018);
      closer(Math.exp(-Math.max(-0.3, Math.min(0.3, turns))), e);
    };
    // Safari on a Mac has events of its own for it. On an iPhone they come on top of the fingers.
    let size = 1;
    const pinch = (e: Event) => {
      e.preventDefault();
      const { scale } = e as unknown as { scale: number };
      if (e.type === "gesturechange" && !fingers.current.size)
        closer(scale / size, e as MouseEvent);
      size = scale;
    };
    const quiet = { passive: false };
    el.addEventListener("wheel", wheel, quiet);
    el.addEventListener("gesturestart", pinch, quiet);
    el.addEventListener("gesturechange", pinch, quiet);
    return () => {
      el.removeEventListener("wheel", wheel);
      el.removeEventListener("gesturestart", pinch);
      el.removeEventListener("gesturechange", pinch);
    };
  }, [engine, looked]);

  const above = () => {
    if (!engine) return;
    const [turn] = engine.view;
    engine.whole();
    if (look.above) engine.straighten();
    else engine.turn(turn, engine.top, true);
    looked();
  };
  const straighten = () => {
    if (look.closer) engine?.whole();
    else engine?.straighten();
    looked();
  };

  return (
    <div
      data-room="all"
      className="relative isolate h-full w-full max-w-5xl overflow-hidden rounded-2xl bg-[#0c0b11] shadow-2xl ring-1 ring-border"
    >
      <canvas
        ref={canvas}
        role="img"
        aria-label="The game on a 3D board. For a screen reader, switch back to the 2D board."
        className="absolute inset-0 h-full w-full cursor-pointer touch-none select-none"
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={up}
      />
      {!engine && (
        <p
          role="status"
          className="absolute inset-0 grid place-content-center text-sm text-white/80"
        >
          Setting up the 3D board…
        </p>
      )}
      {engine && !closeup && (look.closer || (look.turned && !look.above)) && (
        <Button
          variant="outline"
          className="absolute left-2 top-2 h-11 border-white/15 bg-black/45 px-3 text-xs text-white backdrop-blur hover:bg-black/70 hover:text-white"
          onClick={straighten}
        >
          {look.closer ? "Whole board" : "Straighten"}
        </Button>
      )}
      {bar &&
        createPortal(
          <GameTool
            icon={look.above ? Box : Eye}
            label={look.above ? "3D view" : "Above"}
            aria-label={look.above ? "Back to the 3D view" : "Look from above"}
            disabled={!engine || closeup}
            onClick={above}
          />,
          bar,
        )}
      <div
        aria-live="polite"
        className={`pointer-events-none absolute inset-x-0 bottom-[12%] text-center text-white transition-opacity duration-300 [text-shadow:0_1px_3px_#000c,0_2px_18px_#000] ${caption ? "opacity-100" : "opacity-0"}`}
      >
        <p className="font-display text-4xl font-bold">{caption?.word}</p>
        <p className="text-base">{caption?.line}</p>
      </div>
      {closeup && (
        <p className="pointer-events-none absolute inset-x-0 bottom-2 text-center text-xs text-white/70 [text-shadow:0_1px_4px_#000]">
          Tap to skip
        </p>
      )}
    </div>
  );
}

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { applyMove, gameStatus, initialStateFromDesign, isOver, outcomeOf, replayMoves } from "@/game/rules";
import { allLegalMoves, legalMovesFrom, moveTargetsFrom, promotionOptionsFor } from "@/game/moves";
import { takeBack } from "@/game/takeBack";
import { planMove, settled } from "@/fx/plan";
import { animationsOn } from "@/fx/prefs";
import { chooseMove } from "@/game/ai";
import { requestMove as engineRequestMove, cancel as engineCancel, type AiSearchStats } from "@/game/ai/engine";
import { isAiDebugEnabled } from "@/lib/ai-debug";
import { loadPlaybook, mergeCloudPlaybook, difficultyCloudScale, type Playbook } from "@/game/ai/playbook";
import { learnedFor } from "@/game/ai/training";
import { getVariantPlaybook, submitGameReport, type ReportedMove } from "@/lib/ai-learning.functions";
import { loadCurrentMeta } from "@/game/design";
import { recordCreationPlays } from "@/lib/player-email.functions";
import { recordVariantPlay } from "@/lib/variant-stats.functions";
import { canStillMate } from "@/game/chess/material";
import { newClock, pressClock, stopClock, timeLeft, type Clock, type ClockSetting } from "@/game/chess/clock";
import { askForDraw, computerMove, fairThinkingMs, warmUp } from "@/game/chess/play";
import { variantLevel } from "@/game/chess/levels";
import { dropStockfish } from "@/game/chess/stockfish";
import type { DrawAnswer } from "@/game/chess/opponent";
import type { Color, Design, Difficulty, GameState, Move, MoveTarget, PieceId, Square, VariantDifficulty } from "@/game/types";

export interface UseGameOptions {
  humanColor: Color;
  /** Both sides are moved here, by one or two people. There is no computer, and nothing is learned from the game. */
  both?: boolean;
  difficulty: Difficulty;
  design: Design;
  /** Leave out to play without a clock. */
  clock?: ClockSetting | null;
  /** The computer waits with its move, and so does the clock. */
  waiting?: boolean;
}

/** The variants' engine can't be told how long it has, so it thinks less hard as
 *  its clock runs down. */
function levelInTime(level: VariantDifficulty, left: number | undefined): VariantDifficulty {
  if (left === undefined || level === "easy") return level;
  return left < 30_000 ? "easy" : left < 120_000 ? "medium" : level;
}

/** How a game ended. `reason` is what gets saved with it. */
export interface GameEnd {
  result: Color | "draw";
  reason: string;
}

/** How long the board is busy showing the last move, and then `breath`. */
export function showingMs(state: GameState, design: Design, breath: number): number {
  if (!animationsOn() || !state.history.length) return 0;
  const before = replayMoves(state.history.slice(0, -1), initialStateFromDesign(design));
  const plan = planMove(before, state);
  return plan ? Math.min(1200, settled(plan) + breath) : 0;
}

export function useGame(opts: UseGameOptions) {
  const [state, setState] = useState<GameState>(() => initialStateFromDesign(opts.design));
  const [pendingPromotion, setPendingPromotion] = useState<{ from: Square; to: Square } | null>(null);
  const [selectedDrop, setSelectedDrop] = useState<PieceId | null>(null);
  const aiThinkingRef = useRef(false);
  const [aiThinking, setAiThinking] = useState(false);
  const [aiThinkingSince, setAiThinkingSince] = useState<number | null>(null);
  const [aiNudge, setAiNudge] = useState(0);
  const [aiStats, setAiStats] = useState<AiSearchStats | null>(null);

  // Endings that aren't on the board: resigning, a draw by agreement, the clock.
  const [ended, setEnded] = useState<GameEnd | null>(null);
  const status = useMemo(() => gameStatus(state), [state]);
  const gameOver = isOver(status) || ended !== null;
  const outcome = useMemo<GameEnd | null>(() => ended ?? outcomeOf(status), [ended, status]);
  const both = !!opts.both;
  const mine = both || state.turn === opts.humanColor;
  const computer: Color = opts.humanColor === "w" ? "b" : "w";

  const setting = opts.clock ?? null;
  const settingRef = useRef(setting);
  const [clock, setClock] = useState<Clock | null>(() => (setting ? newClock(setting) : null));
  const clockRef = useRef(clock);
  clockRef.current = clock;

  useEffect(() => {
    if (state.standard && !both) warmUp();
    // Only once, when the game begins.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (gameOver) setClock((c) => (c ? stopClock(c, Date.now()) : c));
  }, [gameOver]);

  // A player's time running out. The computer looks after its own.
  const stateRef = useRef(state);
  stateRef.current = state;
  const boardRef = useRef(state.board);
  boardRef.current = state.board;
  const chess = !!state.standard;
  const flag = useCallback((late: Color) => {
    const other: Color = late === "w" ? "b" : "w";
    // Only normal chess can still be a draw, the same as online.
    setEnded((e) =>
      e ?? (!chess || canStillMate(boardRef.current, other)
        ? { result: other, reason: "timeout" }
        : { result: "draw", reason: "timeout_draw" }),
    );
  }, [chess]);
  useEffect(() => {
    if (!clock || clock.since === null || gameOver || (!both && clock.side !== opts.humanColor)) return;
    const t = setTimeout(() => flag(clock.side), timeLeft(clock, clock.side, Date.now()));
    return () => clearTimeout(t);
  }, [clock, both, opts.humanColor, gameOver, flag]);

  const { registry, startingPieceIds } = state;
  // The same list the rules use, so every piece on offer is a legal choice.
  const promotionOptions = useMemo(() => promotionOptionsFor({ registry, startingPieceIds }), [registry, startingPieceIds]);

  const undo = useCallback(() => {
    setState((s) => {
      const targetUndo = s.history.length >= 2 ? 2 : s.history.length;
      const truncated = s.history.slice(0, s.history.length - targetUndo);
      return replayMoves(truncated, initialStateFromDesign(opts.design));
    });
    setPendingPromotion(null);
    setSelectedDrop(null);
  }, [opts.design]);

  const takeback = useCallback(() => {
    setState((s) => (s.history.length === 0 ? s : takeBack(s, initialStateFromDesign(opts.design), both ? "either" : opts.humanColor)));
    setPendingPromotion(null);
    setSelectedDrop(null);
  }, [opts.design, opts.humanColor, both]);

  const playMove = useCallback((move: Move, spent?: number) => {
    // Some pieces take two steps in one turn. The clock waits for the second.
    const turnOver = applyMove(stateRef.current, move).turn !== move.piece.color;
    setState((s) => applyMove(s, move));
    const now = Date.now();
    const rule = settingRef.current;
    if (rule && turnOver) setClock((c) => (c ? pressClock(c, move.piece.color, rule, now, spent) : c));
  }, []);

  const resign = useCallback(() => {
    setEnded((e) => e ?? { result: both ? (stateRef.current.turn === "w" ? "b" : "w") : computer, reason: "resign" });
  }, [computer, both]);
  /** Two people at one board only have to agree. */
  const callDraw = useCallback(() => setEnded((e) => e ?? { result: "draw", reason: "draw_agreed" }), []);

  // One offer every few moves, so asking again and again gets nowhere.
  const [lastOffer, setLastOffer] = useState<number | null>(null);
  const [offering, setOffering] = useState(false);
  const canOfferDraw =
    !!state.standard &&
    !both &&
    !gameOver &&
    !offering &&
    state.turn === opts.humanColor &&
    state.history.length >= 2 &&
    (lastOffer === null || state.history.length >= lastOffer + 10);
  const offerDraw = useCallback(async (): Promise<DrawAnswer> => {
    const at = state.history.length;
    setOffering(true);
    setLastOffer(at);
    const answer = await askForDraw(state, computer);
    setOffering(false);
    // The offer lapses if the player moved on in the meantime.
    if (answer === "accept" && boardRef.current === state.board) {
      setEnded((e) => e ?? { result: "draw", reason: "draw_agreed" });
    }
    return answer;
  }, [state, computer]);

  const tryMove = useCallback(
    (from: Square, to: Square, promotion?: PieceId) => {
      if (!mine || gameOver) return false;
      const c = clockRef.current;
      if (c && timeLeft(c, state.turn, Date.now()) <= 0) return false;
      const legal = legalMovesFrom(state, from);
      // Allow normal moves AND the new necroRaise (click corpse square while
      // necromancer is selected). The legacy `resurrect` kind is still skipped.
      const candidates = legal.filter(
        (m) => m.to.r === to.r && m.to.c === to.c && m.kind !== "resurrect",
      );
      if (candidates.length === 0) return false;
      const promos = candidates.filter((m) => m.promotion);
      if (promos.length > 0 && !promotion) {
        setPendingPromotion({ from, to });
        return true;
      }
      const chosen = promotion
        ? candidates.find((m) => m.promotion === promotion)
        : candidates[0];
      if (!chosen) return false;
      playMove(chosen);
      setPendingPromotion(null);
      return true;
    },
    [state, mine, gameOver, playMove],
  );

  const tryDrop = useCallback(
    (pieceId: PieceId, to: Square) => {
      if (!mine || gameOver) return false;
      const c = clockRef.current;
      if (c && timeLeft(c, state.turn, Date.now()) <= 0) return false;
      const legal = allLegalMoves(state).filter(
        (m) => m.kind === "drop" && m.dropPieceId === pieceId && m.to.r === to.r && m.to.c === to.c,
      );
      if (legal.length === 0) return false;
      playMove(legal[0]);
      setSelectedDrop(null);
      return true;
    },
    [state, mine, gameOver, playMove],
  );

  const tryResurrect = useCallback(
    (from: Square, to: Square, resurrectPieceId: PieceId) => {
      if (!mine || gameOver) return false;
      const c = clockRef.current;
      if (c && timeLeft(c, state.turn, Date.now()) <= 0) return false;
      const legal = legalMovesFrom(state, from);
      const chosen = legal.find(
        (m) =>
          m.kind === "resurrect" &&
          m.resurrectPieceId === resurrectPieceId &&
          m.to.r === to.r &&
          m.to.c === to.c,
      );
      if (!chosen) return false;
      playMove(chosen);
      return true;
    },
    [state, mine, gameOver, playMove],
  );


  // Cloud-merged playbook (refetched once per variant/difficulty change).
  const standard = !!state.standard;
  const [cloudPlaybook, setCloudPlaybook] = useState<Playbook | null>(null);
  useEffect(() => {
    if (standard || both) return; // Stockfish doesn't learn from our games.
    let cancelled = false;
    const variantId = typeof window !== "undefined" ? loadCurrentMeta()?.id : undefined;
    const vKey = variantId ?? "__default__";
    const base = loadPlaybook(variantId ?? undefined);
    // Optimistic: use local immediately so the first AI move isn't delayed.
    setCloudPlaybook(base);
    getVariantPlaybook({ data: { variantId: vKey } })
      .then((cloud) => {
        if (cancelled) return;
        setCloudPlaybook(mergeCloudPlaybook(base, cloud, difficultyCloudScale(variantLevel(opts.difficulty))));
      })
      .catch(() => {
        // Network or signed-out — local playbook is fine.
      });
    return () => { cancelled = true; };
  }, [opts.difficulty, opts.design, standard, both]);

  useEffect(() => {
    if (gameOver) return;
    if (mine || opts.waiting) return;
    if (aiThinkingRef.current) return;
    aiThinkingRef.current = true;
    setAiThinking(true);
    setAiThinkingSince(Date.now());
    let cancelled = false;
    // Off-thread AI: worker keeps UI responsive (spinner animates, Nudge works).
    // Snapshot this variant's playbook so the worker's evaluate() actually sees it.
    const variantId = typeof window !== "undefined" ? loadCurrentMeta()?.id : undefined;
    const training = variantId && !standard ? learnedFor(variantId, opts.design) : null;
    const playbook = {
      ...(cloudPlaybook ?? loadPlaybook(variantId ?? undefined)),
      trained: training?.learned,
      replies: training?.replies,
    };
    const debug = isAiDebugEnabled();
    const stop = new AbortController();
    const started = Date.now();
    const c = clockRef.current;
    const rule = settingRef.current;
    const turnClock =
      c && rule ? { left: timeLeft(c, state.turn, started), increment: rule.increment } : undefined;
    const thinking = state.standard
      ? computerMove(state, opts.difficulty, turnClock, stop.signal)
      : engineRequestMove(state, levelInTime(variantLevel(opts.difficulty), turnClock?.left), {
          hardTimeoutMs: 30000,
          playbook,
          verifyZobrist: debug,
          onStats: (s) => setAiStats(s),
        });
    thinking
      .then(async (move) => {
        // A tab that slept, or a slow download, shouldn't cost the computer its time.
        const spent = Date.now() - started;
        // The computer can have its answer in a few milliseconds. The player's piece gets to its
        // square first, and without a clock there is a short breath in between.
        const rest = showingMs(state, opts.design, turnClock ? 0 : 120) - spent;
        if (move && rest > 0) await new Promise((done) => setTimeout(done, rest));
        if (cancelled) return;
        if (move) {
          playMove(move, state.standard
            ? Math.min(spent, fairThinkingMs(opts.difficulty, turnClock))
            : Math.min(spent, (turnClock?.left ?? 0) / 3));
        } else {
          // Worker failed or timed out — synchronous fallback so the game
          // doesn't stall forever.
          const fb = chooseMove(state, "easy");
          if (fb) playMove(fb);
        }
      })
      .catch((err) => {
        if (cancelled) return;
        // Cancellation is expected when the user nudges; everything else logs.
        if (!(err instanceof Error && /cancel/i.test(err.message))) {
          console.error("AI move failed", err);
        }
      })
      .finally(() => {
        if (cancelled) return;
        aiThinkingRef.current = false;
        setAiThinking(false);
        setAiThinkingSince(null);
      });
    return () => {
      cancelled = true;
      stop.abort();
      aiThinkingRef.current = false;
      setAiThinking(false);
      setAiThinkingSince(null);
    };
  }, [state, mine, opts.difficulty, opts.waiting, gameOver, playMove, aiNudge, cloudPlaybook]);

  // Submit the finished game to the shared training pool (so the AI gets
  // better for everyone). Fire-and-forget; failures are silent.
  const reportedRef = useRef(false);
  useEffect(() => {
    if (!gameOver || ended || standard || both || reportedRef.current) return;
    reportedRef.current = true;
    const variantId = typeof window !== "undefined" ? loadCurrentMeta()?.id : "__default__";
    const aiColor: "w" | "b" = opts.humanColor === "w" ? "b" : "w";
    let result: "ai_win" | "ai_loss" | "draw" = "draw";
    if (status.kind === "checkmate" || status.kind === "royal-loss") {
      // The side whose turn it is has lost.
      result = state.turn === aiColor ? "ai_loss" : "ai_win";
    }
    const moves: ReportedMove[] = state.history.map((m) => ({
      m: m.from ? `${m.from.r * 100 + m.from.c}-${m.to.r * 100 + m.to.c}` : `drop@${m.to.r * 100 + m.to.c}`,
      p: m.piece.id,
      c: m.captured?.id,
      s: m.piece.color,
    }));
    submitGameReport({
      data: {
        variantId: variantId ?? "__default__",
        difficulty: variantLevel(opts.difficulty),
        result,
        aiColor,
        moves,
      },
    }).catch(() => { /* not signed in or offline — fine */ });
  }, [gameOver, ended, standard, status.kind, state.turn, state.history, opts.humanColor, opts.difficulty, both]);

  /** Re-kick the AI scheduler if it appears stuck. Terminates the worker. */
  const nudgeAi = useCallback(() => {
    engineCancel();
    if (standard) dropStockfish();
    aiThinkingRef.current = false;
    setAiThinking(false);
    setAiThinkingSince(null);
    setAiNudge((n) => n + 1);
  }, [standard]);

  // Record one "play" per match start (counts toward the gallery counters).
  const recordedRef = useRef(false);
  useEffect(() => {
    if (recordedRef.current) return;
    recordedRef.current = true;
    const meta = typeof window !== "undefined" ? loadCurrentMeta() : null;
    if (!meta?.id) return;
    // Only record plays for signed-in users — the server fn requires auth.
    // Skip silently for anon visitors instead of firing a guaranteed 401.
    (async () => {
      try {
        const { supabase } = await import("@/integrations/supabase/client");
        const { data } = await supabase.auth.getSession();
        if (!data.session) return;
        await recordVariantPlay({ data: { variantKey: meta.id } });
      } catch {
        // Best-effort telemetry.
      }
    })();
  }, []);

  // Count the game toward the makers of what's in it, once a real move is made.
  const countedRef = useRef(false);
  const started = state.history.length > 0;
  useEffect(() => {
    if (!started || countedRef.current) return;
    countedRef.current = true;
    const metaId = loadCurrentMeta()?.id ?? "";
    const onBoard = new Set(opts.design.placements.map((p) => p.pieceId));
    const pieceDefIds = [...onBoard].filter((id) => /^u:[a-z0-9]{1,20}$/.test(id)).slice(0, 40);
    const gameId = metaId.startsWith("published:") ? metaId.slice("published:".length) : null;
    const builtinId = metaId.startsWith("builtin:") ? metaId.slice("builtin:".length) : null;
    if (pieceDefIds.length === 0 && !gameId && !builtinId) return;
    recordCreationPlays({ data: { pieceDefIds, gameId, builtinId } }).catch(() => {
      // Best effort.
    });
  }, [started, opts.design]);

  const legalFor = useCallback(
    (from: Square | null): MoveTarget[] => {
      if (!from) return [];
      return moveTargetsFrom(state, from);
    },
    [state],
  );

  const legalDropSquares = useCallback(
    (pieceId: PieceId): Square[] => {
      if (!mine) return [];
      return allLegalMoves(state)
        .filter((m) => m.kind === "drop" && m.dropPieceId === pieceId)
        .map((m) => m.to);
    },
    [state, mine],
  );

  return {
    state,
    status,
    gameOver,
    outcome,
    clock,
    /** With a clock running, a move is final. */
    canTakeBack: !clock && !gameOver && state.history.length > 0,
    resign,
    callDraw,
    offerDraw,
    offering,
    canOfferDraw,
    undo,
    takeback,
    tryMove,
    tryDrop,
    tryResurrect,
    legalFor,
    legalDropSquares,
    aiThinking,
    aiThinkingSince,
    aiStats,
    nudgeAi,
    selectedDrop,
    setSelectedDrop,
    pendingPromotion,
    promotionOptions,
    cancelPromotion: () => setPendingPromotion(null),
    confirmPromotion: (piece: PieceId) => {
      if (!pendingPromotion) return;
      tryMove(pendingPromotion.from, pendingPromotion.to, piece);
    },
  };
}

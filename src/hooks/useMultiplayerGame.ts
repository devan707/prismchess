import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { supabase } from "@/integrations/supabase/client";
import { applyMove, gameStatus, initialStateFromDesign, isOver, outcomeOf, replayMoves } from "@/game/rules";
import { allLegalMoves, legalMovesFrom, moveTargetsFrom, promotionOptionsFor } from "@/game/moves";
import type { Color, Design, GameState, Move, MoveTarget, PieceId, Square } from "@/game/types";
import { getMatch, submitMove, markFinished, offerDraw, respondDraw, offerRematch, respondRematch } from "@/lib/multiplayer.functions";
import { heardServerTime, serverNow } from "@/lib/server-clock";
import { toast } from "sonner";

export interface MatchEvent {
  id: string;
  kind: string;
  actor_id: string | null;
  payload: unknown;
  created_at: string;
}

export interface MatchSnapshot {
  id: string;
  host_id: string;
  guest_id: string | null;
  host_color: Color;
  status: "open" | "ready_check" | "active" | "finished" | "aborted";
  turn: Color;
  white_time_ms: number;
  black_time_ms: number;
  last_clock_update_at: string | null;
  result: "w" | "b" | "draw" | null;
  result_reason: string | null;
  time_control: string;
  design: Design;
  design_name: string;
  ready_w: boolean;
  ready_b: boolean;
  visibility?: string;
  /** While open: when it goes away. While waiting for Ready: when the time for that is up. */
  expires_at?: string | null;
}

/** This player joined a game that never started, and is still looking at what they were told.
 *  The host may put it back up meanwhile, and then the seat isn't theirs any more. */
const stays = (prev: MatchSnapshot, me: string) => prev.status === "aborted" && prev.guest_id === me;

export interface UseMultiplayerGameOpts {
  matchId: string;
  meId: string;
  initialMatch: MatchSnapshot;
  initialMoves: Move[];
  initialEvents?: MatchEvent[];
}

export function useMultiplayerGame(opts: UseMultiplayerGameOpts) {
  const { matchId, meId } = opts;
  const [match, setMatch] = useState<MatchSnapshot>(opts.initialMatch);
  const [moves, setMoves] = useState<Move[]>(opts.initialMoves);
  const [events, setEvents] = useState<MatchEvent[]>(opts.initialEvents ?? []);
  const [pendingPromotion, setPendingPromotion] = useState<{ from: Square; to: Square } | null>(null);
  const [selectedDrop, setSelectedDrop] = useState<PieceId | null>(null);
  const submitFn = useServerFn(submitMove);
  const fetchMatch = useServerFn(getMatch);
  const markFinishedFn = useServerFn(markFinished);
  const offerDrawFn = useServerFn(offerDraw);
  const respondDrawFn = useServerFn(respondDraw);
  const offerRematchFn = useServerFn(offerRematch);
  const respondRematchFn = useServerFn(respondRematch);
  const lastTerminalReportedRef = useRef<string | null>(null);

  const myColor: Color =
    meId === match.host_id ? match.host_color
    : meId === match.guest_id ? (match.host_color === "w" ? "b" : "w")
    : match.host_color; // spectator fallback (shouldn't happen)
  const amPlayer = meId === match.host_id || meId === match.guest_id;
  /** They had the seat, and are out of it now. */
  const wasGuest = useRef(false);
  if (meId === match.guest_id) wasGuest.current = true;
  const letGo = !amPlayer && wasGuest.current;

  const state = useMemo<GameState>(() => {
    return replayMoves(moves, initialStateFromDesign(match.design));
  }, [moves, match.design]);

  const status = useMemo(() => gameStatus(state), [state]);
  const terminal =
    match.status === "finished" || isOver(status);

  // Report terminal board state to server (first player to notice wins the race; idempotent on server).
  useEffect(() => {
    if (match.status !== "active") return;
    if (!amPlayer) return;
    const outcome = outcomeOf(status);
    if (!outcome) return;
    const { reason } = outcome;
    const winner = outcome.result === "draw" ? null : outcome.result;
    const key = `${reason}:${winner ?? "draw"}`;
    if (lastTerminalReportedRef.current === key) return;
    lastTerminalReportedRef.current = key;
    markFinishedFn({ data: { matchId, reason, winner } }).catch(() => {});
  }, [status, match.status, amPlayer, markFinishedFn, matchId]);

  // Live updates stop when a phone puts the tab to sleep, which happens every
  // time someone leaves to send the invite link. So catch up from the server when
  // the tab comes back, and now and then while waiting on the other player.
  const movesPlayed = useRef(moves.length);
  movesPlayed.current = moves.length;
  // Their connection dropped: the board on screen may be behind, so say so.
  const [cutOff, setCutOff] = useState(false);
  const catchUp = useCallback(async () => {
    try {
      const asked = Date.now();
      const fresh = await fetchMatch({ data: { matchId } });
      heardServerTime(fresh.now, asked);
      setCutOff(false);
      const serverMoves = (fresh.moves ?? []).map((m) => m.move as unknown as Move);
      // A move went through while this was on its way: this copy is out of date.
      if (serverMoves.length < movesPlayed.current) return;
      setMoves((prev) => (serverMoves.length > prev.length ? serverMoves : prev));
      setMatch((prev) => (stays(prev, meId) ? prev : { ...prev, ...(fresh.match as unknown as Partial<MatchSnapshot>), design: prev.design }));
      setEvents((prev) => {
        const known = new Set(prev.map((e) => e.id));
        const added = ((fresh.events ?? []) as unknown as MatchEvent[]).filter((e) => !known.has(e.id));
        return added.length ? [...prev, ...added] : prev;
      });
    } catch (e) {
      // Not this player's game any more: the other one didn't wait for them.
      if (e instanceof Error && e.message === "Match not found." && navigator.onLine) {
        setMatch((prev) => (prev.guest_id === meId && !stays(prev, meId) ? { ...prev, guest_id: null, status: "open" } : prev));
        return;
      }
      setCutOff(true); // the next try catches up
    }
  }, [fetchMatch, matchId, meId]);
  const waitingOnThem = match.status === "open" || match.status === "ready_check" || (match.status === "active" && match.turn !== myColor);
  useEffect(() => {
    const onShow = () => { if (document.visibilityState === "visible") void catchUp(); };
    document.addEventListener("visibilitychange", onShow);
    const onOffline = () => setCutOff(true);
    window.addEventListener("online", onShow);
    window.addEventListener("offline", onOffline);
    // On your own turn too, because the other player can resign or offer a draw.
    const every = cutOff ? 3_000 : match.status === "active" ? (waitingOnThem ? 10_000 : 20_000) : waitingOnThem ? 4_000 : 0;
    const timer = every ? window.setInterval(onShow, every) : undefined;
    return () => {
      document.removeEventListener("visibilitychange", onShow);
      window.removeEventListener("online", onShow);
      window.removeEventListener("offline", onOffline);
      if (timer) window.clearInterval(timer);
    };
  }, [catchUp, waitingOnThem, match.status, cutOff]);

  // Realtime subscriptions
  useEffect(() => {
    const channel = supabase
      .channel(`match:${matchId}`)
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "matches", filter: `id=eq.${matchId}` },
        (payload) => {
          const next = payload.new as Record<string, unknown>;
          setMatch((prev) => (stays(prev, meId) ? prev : { ...prev, ...next, design: prev.design } as MatchSnapshot));
        },
      )
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "match_moves", filter: `match_id=eq.${matchId}` },
        (payload) => {
          const row = payload.new as { ply: number; move: Move };
          setMoves((prev) => {
            if (prev.length > row.ply) return prev; // already applied (optimistic)
            const next = [...prev];
            next[row.ply] = row.move;
            // Fill any gaps as safety (shouldn't happen)
            for (let i = 0; i < next.length; i++) if (next[i] === undefined) { void catchUp(); return prev; }
            return next;
          });
        },
      )
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "match_events", filter: `match_id=eq.${matchId}` },
        (payload) => {
          const row = payload.new as MatchEvent;
          setEvents((prev) => (prev.some((e) => e.id === row.id) ? prev : [...prev, row]));
          if (row.actor_id && row.actor_id !== meId) {
            if (row.kind === "draw_offer") toast.message("Opponent offered a draw");
            else if (row.kind === "draw_accept") toast.success("Draw accepted");
            else if (row.kind === "draw_decline") toast.message("Draw declined");
            else if (row.kind === "rematch_offer") toast.message("Opponent wants a rematch");
            else if (row.kind === "rematch_decline") toast.message("Rematch declined");
          }
        },
      )
      .subscribe((state) => {
        // A dropped line shows up here first, so ask the server right away if it's still there.
        if (state === "SUBSCRIBED" || state === "CHANNEL_ERROR" || state === "TIMED_OUT") void catchUp();
      });
    return () => { supabase.removeChannel(channel); };
  }, [matchId, meId, catchUp]);

  // A draw offer from either side is "pending" until a response or a subsequent move
  // (a new move auto-declines per chess convention).
  const pendingDrawOffer = useMemo<MatchEvent | null>(() => {
    if (match.status !== "active") return null;
    let lastOffer: MatchEvent | null = null;
    for (const e of events) {
      if (e.kind === "draw_offer") lastOffer = e;
      else if (e.kind === "draw_accept" || e.kind === "draw_decline") lastOffer = null;
    }
    if (!lastOffer) return null;
    const offerPly = (lastOffer.payload as { ply?: number } | null)?.ply ?? 0;
    if (moves.length > offerPly) return null;
    return lastOffer;
  }, [events, match.status, moves.length]);

  const incomingDrawOffer = pendingDrawOffer && pendingDrawOffer.actor_id !== meId ? pendingDrawOffer : null;
  const myPendingDrawOffer = pendingDrawOffer && pendingDrawOffer.actor_id === meId ? pendingDrawOffer : null;

  /** The other player said no, and nobody has moved since. */
  const drawDeclined = useMemo(() => {
    if (match.status !== "active") return false;
    let ply = 0;
    let no = false;
    for (const e of events) {
      if (e.kind === "draw_offer") { ply = (e.payload as { ply?: number } | null)?.ply ?? 0; no = false; }
      else if (e.kind === "draw_decline") no = !!e.actor_id && e.actor_id !== meId;
    }
    return no && moves.length <= ply;
  }, [events, match.status, meId, moves.length]);

  const sendDrawOffer = useCallback(async () => {
    try {
      await offerDrawFn({ data: { matchId } });
      toast.success("Draw offer sent");
      void catchUp();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed to send offer");
    }
  }, [offerDrawFn, matchId, catchUp]);

  const respondToDraw = useCallback(async (accept: boolean) => {
    try {
      await respondDrawFn({ data: { matchId, accept } });
      void catchUp();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed to respond");
    }
  }, [respondDrawFn, matchId, catchUp]);

  // Rematch state derived from match_events. The latest of these wins,
  // and an "accept" carries the new match id in payload so both sides can navigate.
  const rematchState = useMemo(() => {
    let latestOffer: MatchEvent | null = null;
    let latestResolution: MatchEvent | null = null;
    for (const e of events) {
      if (e.kind === "rematch_offer") {
        latestOffer = e;
        latestResolution = null;
      } else if (e.kind === "rematch_accept" || e.kind === "rematch_decline") {
        latestResolution = e;
      }
    }
    if (latestResolution?.kind === "rematch_accept") {
      const p = latestResolution.payload as { newMatchId?: string } | null;
      return { incoming: null as MatchEvent | null, mine: null as MatchEvent | null, newMatchId: p?.newMatchId ?? null, declined: false };
    }
    if (latestResolution?.kind === "rematch_decline") {
      return { incoming: null, mine: null, newMatchId: null, declined: true };
    }
    if (!latestOffer) return { incoming: null, mine: null, newMatchId: null, declined: false };
    return {
      incoming: latestOffer.actor_id !== meId ? latestOffer : null,
      mine: latestOffer.actor_id === meId ? latestOffer : null,
      newMatchId: null,
      declined: false,
    };
  }, [events, meId]);

  const sendRematchOffer = useCallback(async () => {
    try {
      const res = await offerRematchFn({ data: { matchId } });
      if (res?.newMatchId) return res.newMatchId;
      toast.success("Rematch offer sent");
      return null;
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed to send rematch");
      return null;
    }
  }, [offerRematchFn, matchId]);

  const respondToRematch = useCallback(async (accept: boolean) => {
    try {
      const res = await respondRematchFn({ data: { matchId, accept } });
      return res?.newMatchId ?? null;
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed to respond");
      return null;
    }
  }, [respondRematchFn, matchId]);



  // Some royals take two steps in one turn, so a second move can be made before
  // the first has reached the server. Send them one after the other.
  const sendQueue = useRef<Promise<unknown>>(Promise.resolve());
  const playMoveOptimistic = useCallback(
    (m: Move) => {
      const expectedPly = moves.length;
      setMoves((prev) => [...prev, m]);
      sendQueue.current = sendQueue.current
        .then(() => submitFn({ data: { matchId, ply: expectedPly, move: m as unknown as Record<string, unknown> } }))
        .then(({ ok, ...now }) => {
          // Skip it if the answer to this move is already on the board.
          if (!ok || movesPlayed.current > expectedPly + 1) return;
          setMatch((prev) => ({ ...prev, ...(now as Partial<MatchSnapshot>) }));
        })
        .catch((err: Error) => {
          // Rollback
          setMoves((prev) => prev.slice(0, expectedPly));
          const noLine = err instanceof TypeError || !navigator.onLine;
          toast.error(noLine ? "Your move didn't go through. Try it again in a moment." : err.message || "That move wasn't accepted");
          void catchUp(); // it may have arrived even though the answer didn't
        });
    },
    [moves.length, submitFn, matchId, catchUp],
  );

  const tryMove = useCallback(
    (from: Square, to: Square, promotion?: PieceId) => {
      if (!amPlayer || terminal || match.status !== "active") return false;
      if (match.turn !== myColor) return false;
      const legal = legalMovesFrom(state, from);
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
      playMoveOptimistic(chosen);
      setPendingPromotion(null);
      return true;
    },
    [amPlayer, terminal, match.status, match.turn, myColor, state, playMoveOptimistic],
  );

  const tryDrop = useCallback(
    (pieceId: PieceId, to: Square) => {
      if (!amPlayer || terminal || match.status !== "active") return false;
      if (match.turn !== myColor) return false;
      const legal = allLegalMoves(state).filter(
        (m) => m.kind === "drop" && m.dropPieceId === pieceId && m.to.r === to.r && m.to.c === to.c,
      );
      if (legal.length === 0) return false;
      playMoveOptimistic(legal[0]);
      setSelectedDrop(null);
      return true;
    },
    [amPlayer, terminal, match.status, match.turn, myColor, state, playMoveOptimistic],
  );

  const legalFor = useCallback(
    (from: Square | null): MoveTarget[] => {
      if (!from) return [];
      return moveTargetsFrom(state, from);
    },
    [state],
  );

  const legalDropSquares = useCallback(
    (pieceId: PieceId): Square[] => {
      if (match.turn !== myColor) return [];
      return allLegalMoves(state)
        .filter((m) => m.kind === "drop" && m.dropPieceId === pieceId)
        .map((m) => m.to);
    },
    [state, match.turn, myColor],
  );

  const { registry, startingPieceIds } = state;
  // The same list the rules use, so every piece on offer is a legal choice.
  const promotionOptions = useMemo(() => promotionOptionsFor({ registry, startingPieceIds }), [registry, startingPieceIds]);

  return {
    catchUp,
    cutOff,
    match,
    moves,
    state,
    status,
    terminal,
    myColor,
    amPlayer,
    letGo,
    tryMove,
    tryDrop,
    legalFor,
    legalDropSquares,
    selectedDrop,
    setSelectedDrop,
    events,
    incomingDrawOffer,
    myPendingDrawOffer,
    drawDeclined,
    sendDrawOffer,
    respondToDraw,
    incomingRematchOffer: rematchState.incoming,
    myPendingRematchOffer: rematchState.mine,
    rematchNewMatchId: rematchState.newMatchId,
    rematchDeclined: rematchState.declined,
    sendRematchOffer,
    respondToRematch,
    pendingPromotion,
    promotionOptions,
    cancelPromotion: () => setPendingPromotion(null),
    confirmPromotion: (piece: PieceId) => {
      if (!pendingPromotion) return;
      tryMove(pendingPromotion.from, pendingPromotion.to, piece);
    },
  };
}

/** Live remaining time for a side, given the server snapshot. */
export function liveTimeRemaining(match: MatchSnapshot, color: Color, now = serverNow()): number {
  const stored = color === "w" ? match.white_time_ms : match.black_time_ms;
  if (match.status !== "active") return stored;
  if (match.turn !== color) return stored;
  if (!match.last_clock_update_at) return stored;
  // During the countdown to the first move, the clock hasn't started yet.
  const elapsed = Math.max(0, now - new Date(match.last_clock_update_at).getTime());
  return Math.max(0, stored - elapsed);
}

// avoid unused warning when caller doesn't use applyMove import — keep for tree-shake clarity
export const _applyMove = applyMove;

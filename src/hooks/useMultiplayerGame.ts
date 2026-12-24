import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { supabase } from "@/integrations/supabase/client";
import { applyMove, gameStatus, initialStateFromDesign, replayMoves } from "@/game/rules";
import { allLegalMoves, legalMovesFrom, moveTargetsFrom } from "@/game/moves";
import type { Color, Design, GameState, Move, MoveTarget, PieceId, Square } from "@/game/types";
import { sfx } from "@/lib/sfx";
import { getMatch, submitMove, markFinished, offerDraw, respondDraw, offerRematch, respondRematch } from "@/lib/multiplayer.functions";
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
}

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

  const state = useMemo<GameState>(() => {
    return replayMoves(moves, initialStateFromDesign(match.design));
  }, [moves, match.design]);

  const status = useMemo(() => gameStatus(state), [state]);
  const terminal =
    match.status === "finished" ||
    status.kind === "checkmate" ||
    status.kind === "stalemate" ||
    status.kind === "royal-loss";

  // Report terminal board state to server (first player to notice wins the race; idempotent on server).
  useEffect(() => {
    if (match.status !== "active") return;
    if (!amPlayer) return;
    let reason: "checkmate" | "stalemate" | "royal_loss" | null = null;
    let winner: Color | null = null;
    if (status.kind === "checkmate") { reason = "checkmate"; winner = status.winner; }
    else if (status.kind === "royal-loss") { reason = "royal_loss"; winner = status.winner; }
    else if (status.kind === "stalemate") { reason = "stalemate"; winner = null; }
    if (!reason) return;
    const key = `${reason}:${winner ?? "draw"}`;
    if (lastTerminalReportedRef.current === key) return;
    lastTerminalReportedRef.current = key;
    markFinishedFn({ data: { matchId, reason, winner } }).catch(() => {});
  }, [status, match.status, amPlayer, markFinishedFn, matchId]);

  // Load the match again from the server. Live updates are lost while a phone is
  // locked or the connection drops, so this runs on every (re)connect and when
  // the player comes back to the tab.
  const getMatchFn = useServerFn(getMatch);
  const [guestName, setGuestName] = useState<string | null>(null);
  const movesPlayed = useRef(moves.length);
  movesPlayed.current = moves.length;
  const sync = useCallback(async () => {
    try {
      const fresh = await getMatchFn({ data: { matchId } });
      const serverMoves = fresh.moves.map((m) => m.move as unknown as Move);
      // A move went through while this was on its way: this copy is out of date.
      if (serverMoves.length < movesPlayed.current) return;
      setMatch((prev) => ({ ...prev, ...(fresh.match as unknown as MatchSnapshot), design: prev.design }));
      setGuestName(fresh.match.guest?.display_name ?? fresh.match.guest?.username ?? null);
      setMoves((prev) => (serverMoves.length >= prev.length ? serverMoves : prev));
      setEvents((prev) => (fresh.events.length > prev.length ? (fresh.events as unknown as MatchEvent[]) : prev));
    } catch {
      // Offline or signed out. The next reconnect tries again.
    }
  }, [getMatchFn, matchId]);
  useEffect(() => {
    const onVisible = () => { if (document.visibilityState === "visible") void sync(); };
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("online", onVisible);
    return () => {
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("online", onVisible);
    };
  }, [sync]);
  // A live update can also get lost without any sign of it, so look now and then
  // while waiting on the other player.
  const waitingOnThem = match.status === "open" || match.status === "ready_check" || (match.status === "active" && match.turn !== myColor);
  useEffect(() => {
    if (!waitingOnThem) return;
    const timer = window.setInterval(
      () => { if (document.visibilityState === "visible") void sync(); },
      match.status === "active" ? 10_000 : 4_000,
    );
    return () => window.clearInterval(timer);
  }, [sync, waitingOnThem, match.status]);
  // The opponent's name isn't known until they join.
  useEffect(() => {
    if (match.guest_id && !opts.initialMatch.guest_id) void sync();
  }, [match.guest_id, opts.initialMatch.guest_id, sync]);

  // Realtime subscriptions
  useEffect(() => {
    const channel = supabase
      .channel(`match:${matchId}`)
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "matches", filter: `id=eq.${matchId}` },
        (payload) => {
          const next = payload.new as Record<string, unknown>;
          setMatch((prev) => ({ ...prev, ...next, design: prev.design } as MatchSnapshot));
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
            for (let i = 0; i < next.length; i++) if (next[i] === undefined) { void sync(); return prev; }
            return next;
          });
          if (row.move?.captured) sfx.capture(); else sfx.move();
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
      .subscribe((state) => { if (state === "SUBSCRIBED") void sync(); });
    return () => { supabase.removeChannel(channel); };
  }, [matchId, meId, sync]);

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

  const sendDrawOffer = useCallback(async () => {
    try {
      await offerDrawFn({ data: { matchId } });
      toast.success("Draw offer sent");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed to send offer");
    }
  }, [offerDrawFn, matchId]);

  const respondToDraw = useCallback(async (accept: boolean) => {
    try {
      await respondDrawFn({ data: { matchId, accept } });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed to respond");
    }
  }, [respondDrawFn, matchId]);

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
      if (m.captured) sfx.capture(); else sfx.move();
      sendQueue.current = sendQueue.current
        .then(() => submitFn({ data: { matchId, ply: expectedPly, move: m as unknown as Record<string, unknown> } }))
        .catch((err: Error) => {
          // Rollback
          setMoves((prev) => prev.slice(0, expectedPly));
          toast.error(err.message || "Move rejected");
        });
    },
    [moves.length, submitFn, matchId],
  );

  const tryMove = useCallback(
    (from: Square, to: Square, promotion?: PieceId) => {
      if (!amPlayer || terminal) return false;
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
    [amPlayer, terminal, match.turn, myColor, state, playMoveOptimistic],
  );

  const tryDrop = useCallback(
    (pieceId: PieceId, to: Square) => {
      if (!amPlayer || terminal) return false;
      if (match.turn !== myColor) return false;
      const legal = allLegalMoves(state).filter(
        (m) => m.kind === "drop" && m.dropPieceId === pieceId && m.to.r === to.r && m.to.c === to.c,
      );
      if (legal.length === 0) return false;
      playMoveOptimistic(legal[0]);
      setSelectedDrop(null);
      return true;
    },
    [amPlayer, terminal, match.turn, myColor, state, playMoveOptimistic],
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

  const promotionOptions = useMemo<PieceId[]>(() => {
    const starting = state.startingPieceIds && state.startingPieceIds.length > 0
      ? new Set(state.startingPieceIds)
      : null;
    const out: PieceId[] = [];
    for (const id of Object.keys(state.registry)) {
      const def = state.registry[id];
      if (!def) continue;
      if (def.special === "pawn" || def.special === "shapeshifter") continue;
      if (def.royal) continue;
      if (def.immobile) continue;
      if (def.special === "juggernaut") continue;
      if (def.special === "portal") continue;
      if (starting) {
        if (!starting.has(id)) continue;
      } else if (!def.canBePromoted) continue;
      out.push(id);
    }
    const order = ["Q", "R", "B", "N"];
    out.sort((a, b) => {
      const ai = order.indexOf(a); const bi = order.indexOf(b);
      if (ai === -1 && bi === -1) return a.localeCompare(b);
      if (ai === -1) return 1; if (bi === -1) return -1;
      return ai - bi;
    });
    return out;
  }, [state.registry, state.startingPieceIds]);

  return {
    match,
    moves,
    state,
    status,
    terminal,
    guestName,
    myColor,
    amPlayer,
    tryMove,
    tryDrop,
    legalFor,
    legalDropSquares,
    selectedDrop,
    setSelectedDrop,
    events,
    incomingDrawOffer,
    myPendingDrawOffer,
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

/** Formats clock ms as MM:SS or D:HH:MM for long games. */
export function formatClock(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000));
  if (s >= 24 * 3600) {
    const d = Math.floor(s / (24 * 3600));
    const h = Math.floor((s % (24 * 3600)) / 3600);
    return `${d}d ${h}h`;
  }
  if (s >= 3600) {
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    return `${h}:${String(m).padStart(2, "0")}`;
  }
  const m = Math.floor(s / 60);
  const sec = s % 60;
  return `${m}:${String(sec).padStart(2, "0")}`;
}

/** Live remaining time for a side, given the server snapshot. */
export function liveTimeRemaining(match: MatchSnapshot, color: Color, now = Date.now()): number {
  const stored = color === "w" ? match.white_time_ms : match.black_time_ms;
  if (match.status !== "active") return stored;
  if (match.turn !== color) return stored;
  if (!match.last_clock_update_at) return stored;
  const elapsed = now - new Date(match.last_clock_update_at).getTime();
  return Math.max(0, stored - elapsed);
}

// avoid unused warning when caller doesn't use applyMove import — keep for tree-shake clarity
export const _applyMove = applyMove;

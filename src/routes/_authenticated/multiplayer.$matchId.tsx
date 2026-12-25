import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Button } from "@/components/ui/button";
import { AppShell } from "@/components/shell/AppShell";
import { GameTool, GameTools } from "@/components/shell/GameTools";
import { PageBar } from "@/components/shell/PageBar";
import { ask, askText } from "@/components/ui/ask";
import { EmptyState } from "@/components/ui/empty-state";
import { ResultPicture } from "@/components/chess/ResultPicture";
import { Board } from "@/components/chess/Board";
import { GuideButton } from "@/components/chess/GuideButton";
import { LastMoves, LastMovesSwitch } from "@/components/chess/LastMoves";
import { TapHint, usePieceHint } from "@/hooks/usePieceHint";
import { GameReview } from "@/components/chess/review/GameReview";
import { PromotionDialog } from "@/components/chess/PromotionDialog";
import { MoveHistory } from "@/components/chess/MoveHistory";
import { BarReserves, ReservesPanel, reservesFitBars } from "@/components/designer/ReservesPanel";
import { ScrollText, Settings2, Flag, RefreshCw, Handshake, Palette, Shield, UserPlus, Brain } from "@/components/icons";
import { MatchChatPanel } from "@/components/MatchChatPanel";
import { getFriendshipWith, sendFriendRequest } from "@/lib/social.functions";
import {
  cancelChallenge, getMatch, getMyInviteLink, resign, claimTimeout, markReady,
} from "@/lib/multiplayer.functions";
import {
  liveTimeRemaining, useMultiplayerGame, type MatchEvent, type MatchSnapshot,
} from "@/hooks/useMultiplayerGame";
import { Took } from "@/components/chess/Took";
import { GameRecord, MovesSheet } from "@/components/chess/MovesSheet";
import { TimelineTools } from "@/components/chess/TimelineTools";
import { PieceBeside, PieceTip } from "@/components/chess/PieceTip";
import { useBeside } from "@/hooks/useBeside";
import { useTimeline } from "@/hooks/useTimeline";
import { boardShape } from "@/game/board";
import { loadDefaultPrefs } from "@/lib/play-prefs";
import { useStillPage } from "@/hooks/useStillPage";
import { AnimationSwitch } from "@/components/fx/AnimationSwitch";
import { Sheet, SheetClose, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { PlayerStrip } from "@/components/chess/PlayerStrip";
import { InviteLinkBox } from "@/components/multiplayer/InviteLinkBox";
import { noteFinished } from "@/lib/recent-games";
import { FirstGame } from "@/components/prompts/FirstGame";
import { YourMove } from "@/components/prompts/YourMove";
import { PresentCard } from "@/components/badges/PresentCard";
import { usePresent } from "@/components/badges/usePresent";
import { wasPlayed } from "@/lib/badges";
import { useReminder } from "@/components/prompts/useReminder";
import { GuestAccountCard } from "@/components/multiplayer/GuestAccountCard";
import { isGuestUser } from "@/lib/guest";
import { toast } from "sonner";
import { linesHere } from "@/game/explain";
import { secondStepLine } from "@/game/moves";
import { isStandardChess } from "@/game/standard";
import { END_REASON_LABEL } from "@/game/rules";
import type { Square, Color, Move } from "@/game/types";
import { useIsAdmin } from "@/hooks/useIsAdmin";
import { useMusic } from "@/audio/music";
import { SoundSettings, SoundToggle } from "@/components/audio/SoundSettings";
import { LookSheet } from "@/components/looks/LookSheet";
import { StillBoard } from "@/components/looks/SampleBoard";
import { VariantLooks } from "@/looks/context";
import { adminCancelMatch } from "@/lib/admin.functions";

function AdminCancelMatchButton({ matchId }: { matchId: string }) {
  const { isModOrAdmin } = useIsAdmin();
  const cancel = useServerFn(adminCancelMatch);
  if (!isModOrAdmin) return null;
  const onClick = async () => {
    const reason = await askText({ title: "Cancel this game?", line: "It ends for both players, with no winner.", field: { label: "Why (optional)", value: "", optional: true }, yes: "Cancel the game", no: "Leave it", danger: true });
    if (reason === null) return;
    try {
      await cancel({ data: { matchId, reason: reason || undefined } });
      toast.success("Match canceled");
    } catch (e) { toast.error(e instanceof Error ? e.message : "Failed"); }
  };
  return (
    <Button variant="ghost" size="icon" aria-label="Admin cancel match" title="Cancel (admin)" onClick={onClick}>
      <Shield className="text-destructive" />
    </Button>
  );
}

export const Route = createFileRoute("/_authenticated/multiplayer/$matchId")({
  head: () => ({ meta: [{ title: "Multiplayer game · Prism Chess" }] }),
  component: MatchPage,
});

function MatchPage() {
  const { matchId } = Route.useParams();
  const fetchMatch = useServerFn(getMatch);
  const [bootstrap, setBootstrap] = useState<Awaited<ReturnType<typeof getMatch>> | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  const load = useCallback(() => {
    fetchMatch({ data: { matchId } })
      .then(setBootstrap)
      .catch((e) => setLoadError(e instanceof Error ? e.message : "Failed to load match"));
  }, [fetchMatch, matchId]);
  useEffect(() => { setBootstrap(null); setLoadError(null); load(); }, [load]);

  if (loadError) {
    return (
      <AppShell title="Online game" back="/multiplayer">
        <EmptyState art="offline" title="Couldn't open this game" line={loadError}>
          <Button asChild><Link to="/multiplayer">Your online games</Link></Button>
        </EmptyState>
      </AppShell>
    );
  }
  if (!bootstrap) {
    return (
      <AppShell title="Online game" back="/multiplayer">
        <p role="status" className="py-10 text-center text-sm text-muted-foreground">Setting up the board…</p>
      </AppShell>
    );
  }

  return <Game matchId={matchId} bootstrap={bootstrap} onFriendJoined={load} />;
}

/** Someone playing by link without an account is named guest_ and some letters. */
const hasAccount = (who: { username: string } | null) => !!who && !who.username.startsWith("guest_");

function Game({ matchId, bootstrap, onFriendJoined }: { matchId: string; bootstrap: Awaited<ReturnType<typeof getMatch>>; onFriendJoined: () => void }) {
  const { user } = Route.useRouteContext();
  const initialMatch: MatchSnapshot = {
    id: bootstrap.match.id,
    host_id: bootstrap.match.host_id,
    guest_id: bootstrap.match.guest_id,
    host_color: bootstrap.match.host_color as Color,
    status: bootstrap.match.status as MatchSnapshot["status"],
    turn: bootstrap.match.turn as Color,
    white_time_ms: Number(bootstrap.match.white_time_ms),
    black_time_ms: Number(bootstrap.match.black_time_ms),
    last_clock_update_at: bootstrap.match.last_clock_update_at,
    result: bootstrap.match.result as MatchSnapshot["result"],
    result_reason: bootstrap.match.result_reason,
    time_control: bootstrap.match.time_control as MatchSnapshot["time_control"],
    design: bootstrap.match.design as unknown as MatchSnapshot["design"],
    design_name: bootstrap.match.design_name,
    ready_w: (bootstrap.match as { ready_w?: boolean }).ready_w ?? false,
    ready_b: (bootstrap.match as { ready_b?: boolean }).ready_b ?? false,
  };
  const initialMoves = (bootstrap.moves ?? []).map((m) => m.move as unknown as Move);
  const initialEvents = (bootstrap.events ?? []) as unknown as MatchEvent[];

  return (
    <VariantLooks art={initialMatch.design.art}>
    <ActiveGameView
      matchId={matchId}
      meId={bootstrap.meId}
      initialMatch={initialMatch}
      initialMoves={initialMoves}
      initialEvents={initialEvents}
      hostName={bootstrap.match.host?.display_name ?? bootstrap.match.host?.username ?? "Host"}
      guestName={bootstrap.match.guest?.display_name ?? bootstrap.match.guest?.username ?? null}
      playingAsGuest={isGuestUser(user)}
      opponentHasAccount={hasAccount(bootstrap.match.host_id === bootstrap.meId ? bootstrap.match.guest : bootstrap.match.host)}
      onFriendJoined={onFriendJoined}
    />
    </VariantLooks>
  );
}

interface AGV {
  matchId: string;
  meId: string;
  initialMatch: MatchSnapshot;
  initialMoves: Move[];
  initialEvents: MatchEvent[];
  hostName: string;
  guestName: string | null;
  playingAsGuest: boolean;
  opponentHasAccount: boolean;
  onFriendJoined: () => void;
}

function ActiveGameView({ matchId, meId, initialMatch, initialMoves, initialEvents, hostName, guestName, playingAsGuest, opponentHasAccount, onFriendJoined }: AGV) {
  useMusic();
  const navigate = useNavigate();
  const game = useMultiplayerGame({ matchId, meId, initialMatch, initialMoves, initialEvents });
  const resignFn = useServerFn(resign);
  const claimFn = useServerFn(claimTimeout);
  const addFriendFn = useServerFn(sendFriendRequest);
  const readyFn = useServerFn(markReady);
  const cancelFn = useServerFn(cancelChallenge);
  const inviteLinkFn = useServerFn(getMyInviteLink);

  const [flipped] = useState(false);
  const [reviewOpen, setReviewOpen] = useState(false);
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(t);
  }, []);

  const {
    match, state, status, terminal, myColor, amPlayer, catchUp, cutOff,
    tryMove, tryDrop, legalFor, legalDropSquares, selectedDrop, setSelectedDrop,
    pendingPromotion, promotionOptions, confirmPromotion, cancelPromotion,
    incomingDrawOffer, myPendingDrawOffer, drawDeclined, sendDrawOffer, respondToDraw,
    incomingRematchOffer, myPendingRematchOffer, rematchNewMatchId, rematchDeclined,
    sendRematchOffer, respondToRematch,
  } = game;

  // When the rematch is accepted (by either side), both clients see the
  // accept event arrive via realtime and navigate to the new match.
  const [rematchBusy, setRematchBusy] = useState(false);
  useEffect(() => {
    if (rematchNewMatchId) {
      navigate({ to: "/multiplayer/$matchId", params: { matchId: rematchNewMatchId } });
    }
  }, [rematchNewMatchId, navigate]);


  const opponentColor: Color = myColor === "w" ? "b" : "w";
  const oppRemaining = liveTimeRemaining(match, opponentColor, now);
  // If opponent's clock has hit 0 mid-turn and game is still active, claim timeout once.
  const [timeoutClaimed, setTimeoutClaimed] = useState(false);
  useEffect(() => {
    if (timeoutClaimed) return;
    if (!amPlayer) return;
    if (match.status !== "active") return;
    if (match.turn !== opponentColor) return;
    if (oppRemaining > 0) return;
    if (match.time_control === "3day") return; // slow games have a Claim win button instead
    setTimeoutClaimed(true);
    claimFn({ data: { matchId } }).then(catchUp).catch(() => setTimeoutClaimed(false));
  }, [oppRemaining, match.status, match.turn, opponentColor, amPlayer, claimFn, matchId, timeoutClaimed, match.time_control, catchUp]);

  const playerWhiteName = match.host_color === "w" ? hostName : (guestName ?? "Waiting…");
  const playerBlackName = match.host_color === "b" ? hostName : (guestName ?? "Waiting…");

  const topName = myColor === "w" ? playerBlackName : playerWhiteName;
  const bottomName = myColor === "w" ? playerWhiteName : playerBlackName;
  const topIsTurn = match.turn === (myColor === "w" ? "b" : "w") && match.status === "active";
  const bottomIsTurn = match.turn === myColor && match.status === "active";

  const opponentId = match.host_id === meId ? match.guest_id : match.host_id;
  // Only for a player with an account who isn't a friend yet, and hasn't been asked.
  const friendshipFn = useServerFn(getFriendshipWith);
  const [canAdd, setCanAdd] = useState(false);
  useEffect(() => {
    if (!opponentId || !opponentHasAccount || playingAsGuest) return setCanAdd(false);
    let cancelled = false;
    friendshipFn({ data: { otherId: opponentId } }).then((row) => { if (!cancelled) setCanAdd(!row); }, () => {});
    return () => { cancelled = true; };
  }, [opponentId, opponentHasAccount, playingAsGuest, friendshipFn]);
  const handleAddFriend = async () => {
    if (!opponentId) return;
    try { await addFriendFn({ data: { targetId: opponentId } }); setCanAdd(false); toast.success("Friend request sent"); }
    catch (e) { toast.error(e instanceof Error ? e.message : "Couldn't send request"); }
  };

  const check = status.kind === "playing" ? status.check : false;

  const myReady = myColor === "w" ? match.ready_w : match.ready_b;
  const oppReady = myColor === "w" ? match.ready_b : match.ready_w;
  const [readyBusy, setReadyBusy] = useState(false);

  const handleReady = async () => {
    setReadyBusy(true);
    try { await readyFn({ data: { matchId } }); void catchUp(); }
    catch (e) { toast.error(e instanceof Error ? e.message : "Failed"); }
    finally { setReadyBusy(false); }
  };

  let banner: string;
  if (match.status === "open") {
    banner = "Waiting for your opponent";
  } else if (match.status === "ready_check") {
    banner = myReady ? (oppReady ? "Starting…" : "Waiting for your opponent") : "Tap Ready to start";
  } else if (match.status === "aborted") {
    banner = "This game was never started";
  } else if (match.status === "finished") {
    const winnerLabel = match.result === "draw" ? "Draw" :
      match.result === myColor ? "You won" : "You lost";
    const reasonLabel = END_REASON_LABEL[match.result_reason ?? ""] ?? "";
    banner = `${winnerLabel} ${reasonLabel}`.trim();
  } else if (!amPlayer) {
    banner = "Watching";
  } else if (match.turn === myColor && secondStepLine(state)) {
    banner = secondStepLine(state)!;
  } else if (check && match.turn === myColor) {
    banner = "You're in check";
  } else if (match.turn === myColor) {
    banner = "Your move";
  } else {
    banner = "Your opponent's move";
  }

  const hasReserves = useMemo(
    () =>
      Object.values(state.reserves.w).some((n) => n > 0) ||
      Object.values(state.reserves.b).some((n) => n > 0),
    [state.reserves],
  );

  const finished = amPlayer && match.status === "finished";
  useEffect(() => { if (finished) noteFinished(); }, [finished]);
  const [present, badgeKept] = usePresent(match.design, finished && wasPlayed(state.history.length, match.result_reason));
  const firstGame = useReminder("first-game", finished && !playingAsGuest);

  // Ratings are only for finished games: during play they would be cheating.
  const standard = useMemo(() => isStandardChess(match.design), [match.design]);
  // While a game is being played, everything stays on one screen.
  const oneScreen = match.status === "active";
  const timeline = useTimeline(state, match.design);
  const [optionsOpen, setOptionsOpen] = useState(false);
  const [held, setHeld] = useState<Square | null>(null);
  const [tipsOn] = useState(() => loadDefaultPrefs().showTips);
  const heldPiece = held && timeline.shown.board[held.r]?.[held.c];
  const heldDef = heldPiece && state.registry[heldPiece.id];
  const extra = heldDef ? linesHere(heldDef.id, state) : undefined;
  useStillPage(oneScreen);
  const beside = useBeside(state) && oneScreen;
  const hint = usePieceHint(state, { picked: !!heldPiece, off: !tipsOn || !oneScreen, beside });
  const tip = !tipsOn || !heldPiece || !heldDef ? undefined
    : beside ? <PieceBeside piece={heldPiece} def={heldDef} extra={extra} />
    : <PieceTip piece={heldPiece} def={heldDef} extra={extra} hint={hint.more} />;
  const canReview = standard && match.status === "finished" && state.history.length > 0;

  const offerDraw = async () => {
    if (await ask({ title: "Offer a draw?", line: "If your opponent says yes, nobody wins.", yes: "Offer a draw", no: "Keep playing" })) sendDrawOffer();
  };
  const handleResign = async () => {
    if (!(await ask({ title: "Resign this game?", line: "Your opponent gets the win.", yes: "Resign", no: "Keep playing", danger: true }))) return;
    try { await resignFn({ data: { matchId } }); void catchUp(); } catch (e) { toast.error(e instanceof Error ? e.message : "Failed"); }
  };

  // Waiting for a friend: show the link to send, right on the board.
  const [inviteUrl, setInviteUrl] = useState<string | null>(null);
  const waiting = match.status === "open" && meId === match.host_id;
  const inLobby = match.visibility === "public";
  useEffect(() => {
    if (!waiting) return;
    inviteLinkFn({ data: { matchId } })
      .then((r) => {
        if (r.shareToken) setInviteUrl(`${window.location.origin}/multiplayer/join/${encodeURIComponent(r.shareToken)}`);
      })
      .catch(() => {});
  }, [waiting, inviteLinkFn, matchId]);
  const handleCancelInvite = async () => {
    try {
      await cancelFn({ data: { matchId } });
      toast.success("Invite canceled");
      navigate({ to: "/" });
    } catch (e) { toast.error(e instanceof Error ? e.message : "Couldn't cancel"); }
  };

  // The friend's name isn't in the live update, so fetch it once they sit down.
  const seatTaken = !!match.guest_id;
  useEffect(() => {
    if (seatTaken && !guestName) onFriendJoined();
  }, [seatTaken, guestName, onFriendJoined]);

  return (
    <div className={`text-foreground ${oneScreen ? "game-screen" : "flex min-h-dvh flex-col pb-[calc(3.5rem+env(safe-area-inset-bottom))]"}`}>
      <PageBar title={match.design_name} note={<span role="status" className="text-foreground">{timeline.past ? `Looking back, move ${timeline.at} of ${timeline.last}` : banner}</span>} back={playingAsGuest ? "/" : "/multiplayer"}>
        <SoundToggle />
        <AdminCancelMatchButton matchId={matchId} />
        {canAdd && amPlayer && (
          <Button variant="ghost" size="icon" aria-label="Add your opponent as a friend" title="Add your opponent as a friend" onClick={handleAddFriend}><UserPlus /></Button>
        )}
      </PageBar>

      <main className={oneScreen ? "game-room" : "flex flex-1 flex-col items-center gap-3 p-3"} style={boardShape(state)}>
        {cutOff && !terminal && (
          <p role="status" className="w-full max-w-[min(92vw,640px)] prism-panel rounded-xl border px-3 py-2 text-center text-sm">
            Your connection dropped, so the board may be behind. Trying again.
          </p>
        )}
        {incomingDrawOffer && amPlayer && (
          <div className="w-full board-width prism-panel rounded-xl border px-3 py-2 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-sm">
              <Handshake className="h-4 w-4 text-primary" />
              <span>Your opponent offers a draw</span>
            </div>
            <div className="flex gap-2">
              <Button variant="outline" onClick={() => respondToDraw(false)}>No</Button>
              <Button onClick={() => respondToDraw(true)}>Accept</Button>
            </div>
          </div>
        )}
        {myPendingDrawOffer && amPlayer && !incomingDrawOffer && (
          <div className="w-full board-width prism-panel rounded-xl border px-3 py-2 text-sm text-muted-foreground text-center">
            You offered a draw. Waiting for an answer.
          </div>
        )}
        {drawDeclined && amPlayer && (
          <div role="status" className="w-full board-width prism-panel rounded-xl border px-3 py-2 text-sm text-muted-foreground text-center">
            Your opponent said no to a draw. The game goes on.
          </div>
        )}
        {amPlayer && match.status === "active" && match.time_control === "3day" && match.turn === opponentColor && oppRemaining <= 0 && (
          <div className="w-full board-width prism-panel rounded-xl border px-3 py-2 flex items-center justify-between gap-2 text-sm">
            <span>Your opponent ran out of time for this move.</span>
            <Button onClick={() => claimFn({ data: { matchId } }).then(catchUp).catch((e) => toast.error(e instanceof Error ? e.message : "Failed"))}>
              Claim win
            </Button>
          </div>
        )}
        {waiting && (
          <div className="w-full board-width prism-panel rounded-xl border p-4 space-y-3">
            <div className="text-center space-y-1">
              <h2 className="title-card">{inLobby ? "Looking for a player" : "Send this link to your friend"}</h2>
              <p className="text-xs text-muted-foreground">
                {inLobby
                  ? "Your game is in the lobby, and anyone can take it. Or send a friend this link."
                  : "They tap it and play. You can close this page and come back."}
              </p>
            </div>
            {inviteUrl && <InviteLinkBox url={inviteUrl} gameName={match.design_name} />}
            <Button variant="ghost" className="w-full" onClick={handleCancelInvite}>{inLobby ? "Stop looking" : "Cancel this invite"}</Button>
          </div>
        )}
        <PlayerStrip
          name={topName}
          isTurn={topIsTurn}
          running={topIsTurn}
          timeLeft={() => liveTimeRemaining(match, opponentColor)}
          lowAt={match.time_control === "3day" ? 0 : 30_000}
          under={<Took state={timeline.shown} by={myColor === "w" ? "b" : "w"} />}
          instead={beside ? undefined : tip}
        >
          {reservesFitBars(state) && <BarReserves state={timeline.shown} color={opponentColor} selectedDrop={null} onSelectDrop={() => {}} disabled />}
        </PlayerStrip>

        {match.status === "ready_check" && amPlayer && (
          <div className="w-full board-width prism-panel rounded-xl border p-4 text-center space-y-2">
            <h2 className="title-card">You're both here</h2>
            <p className="text-sm text-muted-foreground">The clock starts when you both tap Ready.</p>
            <div className="flex items-center justify-center gap-4 text-sm">
              <span className={oppReady ? "text-primary" : "text-muted-foreground"}>
                Opponent: {oppReady ? "ready" : "not yet"}
              </span>
              <span className={myReady ? "text-primary" : "text-muted-foreground"}>
                You: {myReady ? "ready" : "not yet"}
              </span>
            </div>
            <Button onClick={handleReady} disabled={myReady || readyBusy} className="w-full">
              {myReady ? "Waiting for your opponent" : readyBusy ? "One moment…" : "Ready"}
            </Button>
          </div>
        )}

        {hasReserves && !reservesFitBars(state) && (
          <ReservesPanel
            state={state}
            color={amPlayer ? myColor : "w"}
            selectedDrop={selectedDrop}
            onSelectDrop={setSelectedDrop}
            disabled={!amPlayer || terminal || match.status !== "active" || match.turn !== myColor}
          />
        )}

        <div className={oneScreen ? "game-board" : "contents"} style={boardShape(state)}>
          <Board
            state={timeline.shown}
            humanColor={amPlayer ? myColor : "w"}
            flipped={flipped}
            legalFor={legalFor}
            onMove={(f, t) => tryMove(f, t)}
            dropPiece={selectedDrop}
            dropTargets={selectedDrop ? legalDropSquares(selectedDrop) : []}
            onDrop={(id, to) => tryDrop(id, to)}
            disabled={!amPlayer || terminal || match.status !== "active" || match.turn !== myColor || timeline.past}
            onSelectionChange={setHeld}
          />
        </div>


        <PlayerStrip
          name={bottomName}
          isTurn={bottomIsTurn}
          running={bottomIsTurn}
          timeLeft={() => liveTimeRemaining(match, myColor)}
          lowAt={match.time_control === "3day" ? 0 : 30_000}
          under={hint.tap ? <TapHint /> : <Took state={timeline.shown} by={myColor} />}
        >
          {reservesFitBars(state) && (
            <BarReserves
              state={timeline.shown}
              color={myColor}
              selectedDrop={selectedDrop}
              onSelectDrop={setSelectedDrop}
              disabled={!amPlayer || terminal || match.status !== "active" || match.turn !== myColor || timeline.past}
            />
          )}
        </PlayerStrip>

        {match.status === "finished" && (
          <div className={`w-full board-width prism-panel overflow-hidden rounded-xl border text-center ${match.result === myColor ? "prism-edge" : ""}`}>
            {amPlayer && <ResultPicture outcome={match.result === "draw" ? "draw" : match.result === myColor ? "win" : "loss"} />}
            <div className="space-y-3 p-4">
            <h2 className="font-display text-xl font-bold">{banner}</h2>
            {canReview && (
              <Button variant="secondary" className="w-full" onClick={() => setReviewOpen(true)}>
                <Brain /> Review the game
              </Button>
            )}
            {amPlayer && incomingRematchOffer && (
              <div className="rounded-md border p-3 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-sm text-left">
                  <RefreshCw className="h-4 w-4 text-primary" />
                  <span>Your opponent wants a rematch</span>
                </div>
                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    disabled={rematchBusy}
                    onClick={async () => { setRematchBusy(true); try { await respondToRematch(false); } finally { setRematchBusy(false); } }}
                  >No</Button>
                  <Button
                    disabled={rematchBusy}
                    onClick={async () => {
                      setRematchBusy(true);
                      try {
                        const id = await respondToRematch(true);
                        if (id) navigate({ to: "/multiplayer/$matchId", params: { matchId: id } });
                      } finally { setRematchBusy(false); }
                    }}
                  >Accept</Button>
                </div>
              </div>
            )}
            {amPlayer && myPendingRematchOffer && !incomingRematchOffer && (
              <p className="text-sm text-muted-foreground">Waiting for your opponent to say yes.</p>
            )}
            {amPlayer && rematchDeclined && !myPendingRematchOffer && !incomingRematchOffer && (
              <p className="text-sm text-muted-foreground">Your opponent doesn't want a rematch.</p>
            )}
            <div className="flex flex-wrap justify-center gap-2">
              {amPlayer && !incomingRematchOffer && (
                <Button
                  className="flex-1"
                  disabled={rematchBusy || !!myPendingRematchOffer}
                  onClick={async () => {
                    setRematchBusy(true);
                    try {
                      const id = await sendRematchOffer();
                      if (id) navigate({ to: "/multiplayer/$matchId", params: { matchId: id } });
                    } finally { setRematchBusy(false); }
                  }}
                >
                  <RefreshCw /> {myPendingRematchOffer ? "Asked for a rematch" : "Rematch"}
                </Button>
              )}
              <Button variant="outline" className="flex-1" onClick={() => navigate({ to: playingAsGuest ? "/" : "/multiplayer" })}>{playingAsGuest ? "See the games" : "Other games"}</Button>
            </div>
            </div>
          </div>
        )}
        {present && <PresentCard present={present} onKept={badgeKept} className="prism-panel board-width w-full scroll-mb-24" />}
        {!present && playingAsGuest && match.status === "finished" && <GuestAccountCard />}
        {amPlayer && !playingAsGuest && match.status === "active" && <YourMove waiting={match.turn === opponentColor} />}
        {!present && firstGame.progress && <div className="prism-panel w-full board-width rounded-xl"><FirstGame progress={firstGame.progress} onClose={firstGame.close} /></div>}

        {!oneScreen && (
          <div className="w-full board-width">
            <MoveHistory state={state} />
                      </div>
        )}
        {oneScreen && !beside && <LastMoves state={state} shown={timeline.shown} names={{ w: playerWhiteName, b: playerBlackName }} onGo={timeline.go} />}
        {beside && (
          <div className="game-beside">
            {tip ?? <GameRecord state={state} names={{ w: playerWhiteName, b: playerBlackName }} onGo={timeline.go} />}
          </div>
        )}
      </main>

      {canReview && (
        <GameReview
          open={reviewOpen}
          onOpenChange={setReviewOpen}
          history={state.history}
          side={amPlayer ? myColor : "w"}
          names={{ w: playerWhiteName, b: playerBlackName }}
          result={banner}
        />
      )}
      {pendingPromotion && (
        <PromotionDialog
          open
          options={promotionOptions}
          registry={state.registry}
          color={myColor}
          onChoose={(p) => { confirmPromotion(p); cancelPromotion(); }}
          onCancel={cancelPromotion}
        />
      )}
      <GameTools>
        <TimelineTools timeline={timeline} />
        {amPlayer && !playingAsGuest && (match.status === "active" || match.status === "finished") && (
          <MatchChatPanel matchId={matchId} meId={meId} />
        )}
        <Sheet open={optionsOpen} onOpenChange={setOptionsOpen}>
          <SheetTrigger asChild><GameTool icon={Settings2} label="Options" /></SheetTrigger>
          <SheetContent className="overflow-y-auto">
            <SheetHeader><SheetTitle>Options</SheetTitle></SheetHeader>
            <div className="mt-4 space-y-4">
              <div className="grid grid-cols-2 gap-2">
                {match.status === "active" && amPlayer && (
                  <>
                    <SheetClose asChild>
                      <Button variant="outline" disabled={!!myPendingDrawOffer || !!incomingDrawOffer} onClick={offerDraw}>
                        <Handshake /> {myPendingDrawOffer ? "Draw offered" : "Offer a draw"}
                      </Button>
                    </SheetClose>
                    <SheetClose asChild><Button variant="outline" onClick={handleResign}><Flag /> Resign</Button></SheetClose>
                  </>
                )}
                <MovesSheet
                  state={state}
                  names={{ w: playerWhiteName, b: playerBlackName }}
                  onGo={(n) => { timeline.go(n); setOptionsOpen(false); }}
                  trigger={<Button variant="outline"><ScrollText /> Moves</Button>}
                />
                <LookSheet
                  art={match.design.art}
                  rows={state.rows}
                  cols={state.cols}
                  board={<StillBoard state={state} flipped={flipped} />}
                  trigger={<Button variant="outline"><Palette /> Looks</Button>}
                />
              </div>
              <div className="rounded-xl border p-3"><SoundSettings /></div>
              <div className="divide-y border-y">{oneScreen && !beside && <LastMovesSwitch />}<AnimationSwitch /></div>
              {!standard && <div className="grid"><GuideButton id={matchId} name={match.design_name} design={match.design} /></div>}
            </div>
          </SheetContent>
        </Sheet>
      </GameTools>
    </div>
  );
}

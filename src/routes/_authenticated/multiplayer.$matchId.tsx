import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Button } from "@/components/ui/button";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Board } from "@/components/chess/Board";
import { GameReview } from "@/components/chess/review/GameReview";
import { PromotionDialog } from "@/components/chess/PromotionDialog";
import { Captured, MoveHistory } from "@/components/chess/MoveHistory";
import { ReservesPanel } from "@/components/designer/ReservesPanel";
import { Home, Flag, RefreshCw, Handshake, UserPlus, Brain } from "@/components/icons";
import { MatchChatPanel } from "@/components/MatchChatPanel";
import { sendFriendRequest } from "@/lib/social.functions";
import {
  cancelChallenge, getMatch, getMyInviteLink, resign, claimTimeout, markReady,
} from "@/lib/multiplayer.functions";
import {
  liveTimeRemaining, useMultiplayerGame, type MatchEvent, type MatchSnapshot,
} from "@/hooks/useMultiplayerGame";
import { PlayerStrip } from "@/components/chess/PlayerStrip";
import { InviteLinkBox } from "@/components/multiplayer/InviteLinkBox";
import { GuestAccountCard } from "@/components/multiplayer/GuestAccountCard";
import { isGuestUser } from "@/lib/guest";
import { toast } from "sonner";
import { isStandardChess } from "@/game/standard";
import { END_REASON_LABEL } from "@/game/rules";
import type { Color, Move } from "@/game/types";
import { useIsAdmin } from "@/hooks/useIsAdmin";
import { useMusic } from "@/audio/music";
import { SoundButton } from "@/components/audio/SoundSettings";
import { LookSheet } from "@/components/looks/LookSheet";
import { StillBoard } from "@/components/looks/SampleBoard";
import { VariantLooks } from "@/looks/context";
import { adminCancelMatch } from "@/lib/admin.functions";
import { Shield } from "@/components/icons";

function AdminCancelMatchButton({ matchId }: { matchId: string }) {
  const { isModOrAdmin } = useIsAdmin();
  const cancel = useServerFn(adminCancelMatch);
  if (!isModOrAdmin) return null;
  const onClick = async () => {
    const reason = window.prompt("Cancel this match. Reason (optional):") ?? "";
    if (reason === null) return;
    try {
      await cancel({ data: { matchId, reason: reason || undefined } });
      toast.success("Match cancelled");
    } catch (e) { toast.error(e instanceof Error ? e.message : "Failed"); }
  };
  return (
    <Button variant="ghost" size="icon" aria-label="Admin cancel match" title="Cancel (admin)" onClick={onClick}>
      <Shield className="h-4 w-4 text-red-500" />
    </Button>
  );
}

export const Route = createFileRoute("/_authenticated/multiplayer/$matchId")({
  head: () => ({ meta: [{ title: "Multiplayer game — Prism Chess" }] }),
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
      <div className="min-h-screen flex flex-col items-center justify-center gap-3 p-4 text-center">
        <p className="text-sm text-muted-foreground">{loadError}</p>
        <Link to="/multiplayer"><Button size="sm" variant="outline">Back to lobby</Button></Link>
      </div>
    );
  }
  if (!bootstrap) {
    return <div className="min-h-screen flex items-center justify-center text-sm text-muted-foreground">Loading match…</div>;
  }

  return <Game matchId={matchId} bootstrap={bootstrap} onFriendJoined={load} />;
}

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
  onFriendJoined: () => void;
}

function ActiveGameView({ matchId, meId, initialMatch, initialMoves, initialEvents, hostName, guestName, playingAsGuest, onFriendJoined }: AGV) {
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
    match, state, status, terminal, myColor, amPlayer, catchUp,
    tryMove, tryDrop, legalFor, legalDropSquares, selectedDrop, setSelectedDrop,
    pendingPromotion, promotionOptions, confirmPromotion, cancelPromotion,
    incomingDrawOffer, myPendingDrawOffer, sendDrawOffer, respondToDraw,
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
  const handleAddFriend = async () => {
    if (!opponentId) return;
    try { await addFriendFn({ data: { targetId: opponentId } }); toast.success("Friend request sent"); }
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
    banner = "Waiting for opponent…";
  } else if (match.status === "ready_check") {
    banner = myReady ? (oppReady ? "Starting…" : "Waiting for opponent to ready up") : "Tap Ready to start";
  } else if (match.status === "aborted") {
    banner = "This game was never started";
  } else if (match.status === "finished") {
    const winnerLabel = match.result === "draw" ? "Draw" :
      match.result === myColor ? "You won" : "You lost";
    const reasonLabel = END_REASON_LABEL[match.result_reason ?? ""] ?? "";
    banner = `${winnerLabel} ${reasonLabel}`.trim();
  } else if (!amPlayer) {
    banner = "Spectating";
  } else if (check && match.turn === myColor) {
    banner = "You're in check";
  } else if (match.turn === myColor) {
    banner = "Your move";
  } else {
    banner = "Opponent's move";
  }

  const hasReserves = useMemo(
    () =>
      Object.values(state.reserves.w).some((n) => n > 0) ||
      Object.values(state.reserves.b).some((n) => n > 0),
    [state.reserves],
  );

  // Ratings are only for finished games: during play they would be cheating.
  const standard = useMemo(() => isStandardChess(match.design), [match.design]);
  const canReview = standard && match.status === "finished" && state.history.length > 0;

  const handleResign = async () => {
    try { await resignFn({ data: { matchId } }); void catchUp(); } catch (e) { toast.error(e instanceof Error ? e.message : "Failed"); }
  };

  // Waiting for a friend: show the link to send, right on the board.
  const [inviteUrl, setInviteUrl] = useState<string | null>(null);
  const waiting = match.status === "open" && meId === match.host_id;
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
      toast.success("Invite cancelled");
      navigate({ to: "/" });
    } catch (e) { toast.error(e instanceof Error ? e.message : "Couldn't cancel"); }
  };

  // The friend's name isn't in the live update, so fetch it once they sit down.
  const seatTaken = !!match.guest_id;
  useEffect(() => {
    if (seatTaken && !guestName) onFriendJoined();
  }, [seatTaken, guestName, onFriendJoined]);

  return (
    <div className="min-h-screen text-foreground flex flex-col">
      <header className="px-3 py-2 flex items-center justify-between gap-2 border-b">
        <Link to={playingAsGuest ? "/" : "/multiplayer"}>
          <Button variant="ghost" size="icon" aria-label={playingAsGuest ? "Home" : "Lobby"}><Home className="h-4 w-4" /></Button>
        </Link>
        <div className="text-sm font-display truncate">{banner}</div>
        <div className="flex items-center gap-1">
          <SoundButton />
          <LookSheet
            art={match.design.art}
            rows={state.rows}
            cols={state.cols}
            board={<StillBoard state={state} flipped={flipped} />}
          />
          {opponentId && amPlayer && !playingAsGuest && (
            <Button variant="ghost" size="icon" aria-label="Add friend" title="Add opponent as friend" onClick={handleAddFriend}>
              <UserPlus className="h-4 w-4" />
            </Button>
          )}
          {match.status === "active" && amPlayer && (
            <>
              <Button
                variant="ghost"
                size="icon"
                aria-label="Offer draw"
                title={myPendingDrawOffer ? "Draw offer sent — waiting" : "Offer a draw"}
                disabled={!!myPendingDrawOffer || !!incomingDrawOffer}
                onClick={sendDrawOffer}
              >
                <Handshake className={`h-4 w-4 ${myPendingDrawOffer ? "text-primary" : ""}`} />
              </Button>
              <AlertDialog>
                <AlertDialogTrigger asChild>
                  <Button variant="ghost" size="icon" aria-label="Resign"><Flag className="h-4 w-4" /></Button>
                </AlertDialogTrigger>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>Resign this game?</AlertDialogTitle>
                    <AlertDialogDescription>Your opponent will be awarded the win.</AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel>Keep playing</AlertDialogCancel>
                    <AlertDialogAction onClick={handleResign}>Resign</AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            </>
          )}
          <AdminCancelMatchButton matchId={matchId} />
        </div>
      </header>

      <main className="flex-1 flex flex-col items-center gap-3 p-3">
        {incomingDrawOffer && amPlayer && (
          <div className="w-full max-w-[min(92vw,640px)] rounded-lg border bg-card px-3 py-2 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-sm">
              <Handshake className="h-4 w-4 text-primary" />
              <span>Opponent offers a draw</span>
            </div>
            <div className="flex gap-2">
              <Button size="sm" variant="outline" onClick={() => respondToDraw(false)}>Decline</Button>
              <Button size="sm" onClick={() => respondToDraw(true)}>Accept</Button>
            </div>
          </div>
        )}
        {myPendingDrawOffer && amPlayer && !incomingDrawOffer && (
          <div className="w-full max-w-[min(92vw,640px)] rounded-lg border bg-card/50 px-3 py-1.5 text-xs text-muted-foreground text-center">
            Draw offer sent — waiting for opponent
          </div>
        )}
        {amPlayer && match.status === "active" && match.time_control === "3day" && match.turn === opponentColor && oppRemaining <= 0 && (
          <div className="w-full max-w-[min(92vw,640px)] rounded-lg border bg-card px-3 py-2 flex items-center justify-between gap-2 text-sm">
            <span>Your opponent ran out of time for this move.</span>
            <Button size="sm" onClick={() => claimFn({ data: { matchId } }).then(catchUp).catch((e) => toast.error(e instanceof Error ? e.message : "Failed"))}>
              Claim win
            </Button>
          </div>
        )}
        {waiting && (
          <div className="w-full max-w-[min(92vw,640px)] rounded-lg border bg-card p-4 space-y-3">
            <div className="text-center space-y-1">
              <div className="font-display font-semibold">Send this link to your friend</div>
              <p className="text-xs text-muted-foreground">They tap it and play. You can close this page and come back.</p>
            </div>
            {inviteUrl && <InviteLinkBox url={inviteUrl} gameName={match.design_name} />}
            <Button variant="ghost" size="sm" className="w-full" onClick={handleCancelInvite}>Cancel this invite</Button>
          </div>
        )}
        <PlayerStrip
          name={topName}
          isTurn={topIsTurn}
          running={topIsTurn}
          timeLeft={() => liveTimeRemaining(match, opponentColor)}
          lowAt={match.time_control === "3day" ? 0 : 30_000}
        />

        {match.status === "ready_check" && amPlayer && (
          <div className="w-full max-w-[min(92vw,640px)] rounded-lg border bg-card p-4 text-center space-y-2">
            <div className="font-display font-semibold">Both players present</div>
            <div className="text-xs text-muted-foreground">
              The clock won't start until you both tap Ready.
            </div>
            <div className="flex items-center justify-center gap-3 text-xs">
              <span className={oppReady ? "text-primary" : "text-muted-foreground"}>
                Opponent: {oppReady ? "Ready ✓" : "Not ready"}
              </span>
              <span className={myReady ? "text-primary" : "text-muted-foreground"}>
                You: {myReady ? "Ready ✓" : "Not ready"}
              </span>
            </div>
            <Button onClick={handleReady} disabled={myReady || readyBusy} size="sm" className="w-full">
              {myReady ? "Waiting for opponent…" : readyBusy ? "…" : "I'm ready"}
            </Button>
          </div>
        )}

        {hasReserves && (
          <ReservesPanel
            state={state}
            color={amPlayer ? myColor : "w"}
            selectedDrop={selectedDrop}
            onSelectDrop={setSelectedDrop}
            disabled={!amPlayer || terminal || match.status !== "active" || match.turn !== myColor}
          />
        )}

        <Board
          state={state}
          humanColor={amPlayer ? myColor : "w"}
          flipped={flipped}
          legalFor={legalFor}
          onMove={(f, t) => tryMove(f, t)}
          dropPiece={selectedDrop}
          dropTargets={selectedDrop ? legalDropSquares(selectedDrop) : []}
          onDrop={(id, to) => tryDrop(id, to)}
          disabled={!amPlayer || terminal || match.status !== "active" || match.turn !== myColor}
        />


        <PlayerStrip
          name={bottomName}
          isTurn={bottomIsTurn}
          running={bottomIsTurn}
          timeLeft={() => liveTimeRemaining(match, myColor)}
          lowAt={match.time_control === "3day" ? 0 : 30_000}
        />

        <div className="w-full max-w-[min(92vw,640px)] space-y-3">
          <MoveHistory state={state} />
          <Captured state={state} />
        </div>

        {match.status === "finished" && (
          <div className={`w-full max-w-[min(92vw,640px)] rounded-lg border bg-card p-4 text-center space-y-3 ${match.result === myColor ? "prism-edge" : ""}`}>
            <div className="font-display font-semibold">{banner}</div>
            {canReview && (
              <Button className="h-11 w-full" onClick={() => setReviewOpen(true)}>
                <Brain /> Review the game
              </Button>
            )}
            {amPlayer && incomingRematchOffer && (
              <div className="rounded-md border bg-background p-3 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-sm text-left">
                  <RefreshCw className="h-4 w-4 text-primary" />
                  <span>Opponent wants a rematch</span>
                </div>
                <div className="flex gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={rematchBusy}
                    onClick={async () => { setRematchBusy(true); try { await respondToRematch(false); } finally { setRematchBusy(false); } }}
                  >Decline</Button>
                  <Button
                    size="sm"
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
              <div className="text-xs text-muted-foreground">Rematch offer sent — waiting for opponent…</div>
            )}
            {amPlayer && rematchDeclined && !myPendingRematchOffer && !incomingRematchOffer && (
              <div className="text-xs text-muted-foreground">Rematch declined.</div>
            )}
            <div className="flex gap-2 justify-center flex-wrap">
              {!playingAsGuest && (
                <Link to="/multiplayer">
                  <Button size="sm" variant="outline"><Home className="h-3 w-3 mr-1" /> Lobby</Button>
                </Link>
              )}
              {amPlayer && !incomingRematchOffer && (
                <Button
                  size="sm"
                  disabled={rematchBusy || !!myPendingRematchOffer}
                  onClick={async () => {
                    setRematchBusy(true);
                    try {
                      const id = await sendRematchOffer();
                      if (id) navigate({ to: "/multiplayer/$matchId", params: { matchId: id } });
                    } finally { setRematchBusy(false); }
                  }}
                >
                  <RefreshCw className="h-3 w-3 mr-1" />
                  {myPendingRematchOffer ? "Rematch offered" : "Rematch"}
                </Button>
              )}
              <Button size="sm" variant="outline" onClick={() => navigate({ to: playingAsGuest ? "/" : "/multiplayer" })}>New game</Button>
            </div>
          </div>
        )}
        {playingAsGuest && match.status === "finished" && <GuestAccountCard />}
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
        />
      )}
      {amPlayer && !playingAsGuest && (match.status === "active" || match.status === "finished") && (
        <MatchChatPanel matchId={matchId} meId={meId} />
      )}
    </div>
  );
}

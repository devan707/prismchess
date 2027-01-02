import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { WrongPiece } from "@/components/pieces/maker/ToMaker";
import { Button } from "@/components/ui/button";
import { AppShell } from "@/components/shell/AppShell";
import { GameTool, GameTools } from "@/components/shell/GameTools";
import { PageBar } from "@/components/shell/PageBar";
import { ask, askText } from "@/components/ui/ask";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { ResultPicture } from "@/components/chess/ResultPicture";
import { Board } from "@/components/chess/Board";
import { GuideButton } from "@/components/chess/GuideButton";
import { EndTool, type Way } from "@/components/chess/EndTool";
import { LastMoves, LastMovesSwitch } from "@/components/chess/LastMoves";
import { TapHint, usePieceHint } from "@/hooks/usePieceHint";
import { GameReview } from "@/components/chess/review/GameReview";
import { choiceTitle } from "@/game/choose";
import { PromotionDialog } from "@/components/chess/PromotionDialog";
import { MoveHistory } from "@/components/chess/MoveHistory";
import { BarReserves, ReservesPanel, reservesFitBars } from "@/components/designer/ReservesPanel";
import { DoorOpen, ScrollText, Settings2, Flag, RefreshCw, Handshake, Palette, Shield, UserPlus, Brain } from "@/components/icons";
import { MatchChatPanel } from "@/components/MatchChatPanel";
import { did } from "@/lib/levels";
import { getFriendshipWith, sendFriendRequest } from "@/lib/social.functions";
import {
  backOut, cancelChallenge, getMatch, getMyInviteLink, resign, claimTimeout, markReady, putBackUp,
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
import { PlayerStrip, type StripPlayer } from "@/components/chess/PlayerStrip";
import { InviteLinkBox } from "@/components/multiplayer/InviteLinkBox";
import { noteFinished } from "@/lib/recent-games";
import { FirstGame } from "@/components/prompts/FirstGame";
import { AfterGame } from "@/components/social/AfterGame";
import { MomentShared, ShareMoment, type Shown } from "@/components/social/ShareMoment";
import { useMoments } from "@/hooks/useMoments";
import { clipStart, statesOf } from "@/game/moments";
import { momentTitle } from "@/lib/moment-words";
import { mayShareMoment } from "@/lib/moments.functions";
import { ShareMineLine } from "@/components/designer/ShareAsk";
import { hostedGame } from "@/lib/share-ask";
import { TurnAlerts } from "@/components/prompts/TurnAlerts";
import { YourMove } from "@/components/prompts/YourMove";
import { meantFor } from "@/lib/maker-challenge";
import { makeItSlow } from "@/lib/maker-challenge.functions";
import { PresentCard } from "@/components/badges/PresentCard";
import { usePresent } from "@/components/badges/usePresent";
import { badgeOf, wasPlayed } from "@/lib/badges";
import { useReminder } from "@/components/prompts/useReminder";
import { GuestAccountCard } from "@/components/multiplayer/GuestAccountCard";
import { isGuestUser } from "@/lib/guest";
import { toast } from "sonner";
import { cameDown, READY_GRACE_MS, readyLeft, startsIn } from "@/lib/ready-step";
import { heardServerTime, serverNow } from "@/lib/server-clock";
import { ReadyBox } from "@/components/multiplayer/ReadyBox";
import { playVersusComputer } from "@/lib/playable";
import { lastBackOut } from "@/lib/back-out";
import { sfx } from "@/lib/sfx";
import { checksNote, linesHere, moveNote } from "@/game/explain";
import { secondStepLine } from "@/game/moves";
import { isStandardChess } from "@/game/standard";
import { END_REASON_LABEL } from "@/game/rules";
import type { Square, Color, Move, PieceId } from "@/game/types";
import { useIsAdmin } from "@/hooks/useIsAdmin";
import { useMusic } from "@/audio/music";
import { SoundSettings, SoundToggle } from "@/components/audio/SoundSettings";
import { LookSheet } from "@/components/looks/LookSheet";
import { StillBoard } from "@/components/looks/SampleBoard";
import { useLooks, VariantLooks } from "@/looks/context";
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
    const asked = Date.now();
    fetchMatch({ data: { matchId } })
      .then((got) => { heardServerTime(got.now, asked); setBootstrap(got); })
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

type Seated = NonNullable<Awaited<ReturnType<typeof getMatch>>["match"]["host"]>;
const cardOf = (who: Seated | null): StripPlayer | undefined =>
  who ? { face: { ...who, name: who.display_name ?? who.username }, level: who.level, badge: badgeOf(who.badge) } : undefined;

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
    visibility: bootstrap.match.visibility,
    expires_at: bootstrap.match.expires_at,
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
      hostCard={cardOf(bootstrap.match.host)}
      guestCard={cardOf(bootstrap.match.guest)}
      guestShown={bootstrap.match.guest_id}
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
  hostCard?: StripPlayer;
  guestCard?: StripPlayer;
  /** Whose name `guestName` is, and whose picture `guestCard`. Someone else may have the seat by now. */
  guestShown: string | null;
  playingAsGuest: boolean;
  opponentHasAccount: boolean;
  onFriendJoined: () => void;
}

/** The last seconds before the first move, over the board and out of the way of a finger. */
function StartsIn({ seconds }: { seconds: number }) {
  return (
    <div className="pointer-events-none absolute inset-0 z-20 grid place-items-center" aria-hidden>
      <span key={seconds} className="grid size-24 place-items-center rounded-full border bg-background/85 font-display text-5xl font-bold tabular-nums text-foreground shadow-2xl animate-in fade-in zoom-in-90 motion-reduce:animate-none">
        {seconds}
      </span>
    </div>
  );
}

function ActiveGameView({ matchId, meId, initialMatch, initialMoves, initialEvents, hostName, guestName: knownGuest, hostCard, guestCard: knownCard, guestShown, playingAsGuest, opponentHasAccount, onFriendJoined }: AGV) {
  const navigate = useNavigate();
  const game = useMultiplayerGame({ matchId, meId, initialMatch, initialMoves, initialEvents });
  const resignFn = useServerFn(resign);
  const claimFn = useServerFn(claimTimeout);
  const addFriendFn = useServerFn(sendFriendRequest);
  const readyFn = useServerFn(markReady);
  const putBackFn = useServerFn(putBackUp);
  const cancelFn = useServerFn(cancelChallenge);
  const backOutFn = useServerFn(backOut);
  const slowFn = useServerFn(makeItSlow);
  const inviteLinkFn = useServerFn(getMyInviteLink);

  const [flipped] = useState(false);
  const [reviewOpen, setReviewOpen] = useState(false);
  const [now, setNow] = useState(serverNow);
  useEffect(() => {
    const t = setInterval(() => setNow(serverNow()), 250);
    return () => clearInterval(t);
  }, []);

  const {
    match, state, status, terminal, myColor, amPlayer, letGo, events, catchUp, cutOff,
    tryMove, tryDrop, legalFor, legalDropSquares, selectedDrop, setSelectedDrop,
    pendingPromotion, confirmPromotion, cancelPromotion,
    incomingDrawOffer, myPendingDrawOffer, drawDeclined, sendDrawOffer, respondToDraw,
    incomingRematchOffer, myPendingRematchOffer, rematchNewMatchId, rematchDeclined,
    sendRematchOffer, respondToRematch,
  } = game;
  useMusic(match.design_name, match.design, match.status === "active" && !terminal && state.history.length > 0);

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

  const sameGuest = !!match.guest_id && match.guest_id === guestShown;
  const guestName = sameGuest ? knownGuest : null;
  const guestCard = sameGuest ? knownCard : undefined;
  const playerWhiteName = match.host_color === "w" ? hostName : (guestName ?? "Waiting…");
  const playerBlackName = match.host_color === "b" ? hostName : (guestName ?? "Waiting…");

  const topName = myColor === "w" ? playerBlackName : playerWhiteName;
  const bottomName = myColor === "w" ? playerWhiteName : playerBlackName;
  const bottomCard = match.host_color === myColor ? hostCard : guestCard;
  const topCard = match.host_color === myColor ? guestCard : hostCard;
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
    try { await readyFn({ data: { matchId } }); }
    catch (e) { toast.error(e instanceof Error ? e.message : "Failed"); }
    finally { setReadyBusy(false); void catchUp(); }
  };

  // How long there is to tap Ready, the same on both phones. Then the server closes the game.
  const left = readyLeft(match, now);
  const timeUp = left === 0;
  useEffect(() => {
    if (!timeUp) return;
    const t = setTimeout(() => void catchUp(), READY_GRACE_MS + 400);
    return () => clearTimeout(t);
  }, [timeUp, catchUp]);

  // A friend who joined long ago is asked if they're still here. This page being open says yes.
  const wasReady = useRef(false);
  if (match.status !== "ready_check") wasReady.current = false;
  else if (myReady) wasReady.current = true;
  const stillHere = amPlayer && match.status === "ready_check" && !myReady && oppReady && wasReady.current && !document.hidden;
  useEffect(() => {
    if (stillHere) readyFn({ data: { matchId } }).then(catchUp, () => {});
  }, [stillHere, readyFn, matchId, catchUp]);

  // The last tap was made: a few seconds to look back at the board, then the clock runs.
  const soon = startsIn(match, game.moves.length, now);
  const starting = soon !== null;

  // Until the game starts, either player can still go. Nobody loses.
  const [leaving, setLeaving] = useState(false);
  const home = () => navigate({ to: playingAsGuest ? "/" : "/multiplayer" });
  const handleBackOut = async () => {
    setLeaving(true);
    try {
      const { reopened } = await backOutFn({ data: { matchId } });
      if (reopened && meId === match.host_id) {
        toast.success("Your challenge is open again");
        await catchUp();
        setLeaving(false);
      } else {
        toast.success("You backed out. Nobody loses.");
        home();
      }
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't back out. Try again.");
      void catchUp();
      setLeaving(false);
    }
  };

  // Whatever lies over the board makes way for the first move.
  useEffect(() => { if (starting) setOptionsOpen(false); }, [starting]);

  // Heard here when someone sits down or is ready. Anywhere else, the notice makes the sound.
  const heard = useRef({ status: match.status, oppReady });
  useEffect(() => {
    const before = heard.current;
    heard.current = { status: match.status, oppReady };
    if (!amPlayer) return;
    if (before.status === "open" && match.status !== "open") sfx.play("joined");
    else if (match.status === "active" && before.status === "ready_check") sfx.play("ready");
    else if (match.status === "ready_check" && oppReady && !before.oppReady) sfx.play("ready");
  }, [match.status, oppReady, amPlayer]);

  let banner: string;
  if (match.status === "open") {
    banner = "Waiting for your opponent";
  } else if (match.status === "ready_check") {
    banner = myReady ? "Waiting for your opponent" : "Tap Ready to start";
  } else if (match.status === "aborted") {
    banner = "This game was never started";
  } else if (match.status === "finished") {
    const winnerLabel = match.result === "draw" ? "Draw" :
      match.result === myColor ? "You won" : "You lost";
    const reasonLabel = END_REASON_LABEL[match.result_reason ?? ""] ?? "";
    banner = `${winnerLabel} ${reasonLabel}`.trim();
  } else if (soon !== null) {
    banner = `You play ${myColor === "w" ? "White" : "Black"}. Starting in ${soon}`;
  } else if (!amPlayer) {
    banner = "Watching";
  } else if (match.turn === myColor && secondStepLine(state)) {
    banner = secondStepLine(state)!;
  } else if (check && match.turn === myColor) {
    banner = "You're in check";
  } else if (match.turn === myColor) {
    banner = `Your move${moveNote(state)}`;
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
  const { set } = useLooks();
  useEffect(() => {
    if (!finished) return;
    noteFinished();
    did("You finished a game", set.id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [finished]);
  const [present, badgeKept] = usePresent(match.design, finished && wasPlayed(state.history.length, match.result_reason));
  // They brought a game they made themselves. Known only on the device that posted it.
  const ownGame = useMemo(() => (finished ? hostedGame(matchId, match) : null), [finished, matchId, match]);
  const firstGame = useReminder("first-game", finished && !playingAsGuest);
  // Rating the game comes before that.
  const [aboutGame, setAboutGame] = useState(false);
  // An awesome moment comes before both, when the game ended while they were here. Until it's over
  // nothing is said about one: it would tell them how good a move was. Undefined while looking.
  const { best } = useMoments(state, match.design, myColor, amPlayer && !playingAsGuest);
  const [moment, setMoment] = useState<(Shown & { own: boolean }) | null | undefined>(initialMatch.status === "finished" || playingAsGuest ? null : undefined);
  const [momentPost, setMomentPost] = useState<{ topicId: string; title: string } | null>(null);
  const lookBack = useRef<() => Promise<void>>(async () => {});
  lookBack.current = async () => {
    const it = best();
    const may = it && await mayShareMoment({ data: { source: "multiplayer", id: matchId } }).catch(() => null);
    if (!it || !may) return setMoment(null);
    const moves = state.history.slice(0, it.ply);
    setMoment({ moment: it, design: match.design, moves, from: clipStart(statesOf(match.design, moves), it), side: myColor, pieces: state.registry, own: may.own });
  };
  useEffect(() => {
    if (!finished || moment !== undefined) return;
    const t = setTimeout(() => void lookBack.current(), 1500); // the last move is still arriving
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, as the game ends
  }, [finished]);

  // Ratings are only for finished games: during play they would be cheating.
  const standard = useMemo(() => isStandardChess(match.design), [match.design]);
  // While a game is being played, everything stays on one screen.
  const oneScreen = match.status === "active";
  const timeline = useTimeline(state, match.design);
  const [optionsOpen, setOptionsOpen] = useState(false);
  const [held, setHeldSquare] = useState<Square | null>(null);
  /** A piece beside the board that someone looks at while it isn't their turn. */
  const [spare, setSpare] = useState<{ id: PieceId; color: Color } | null>(null);
  const setHeld = useCallback((sq: Square | null) => { setHeldSquare(sq); if (sq) setSpare(null); }, []);
  const pickDrop = (id: PieceId | null) => { setSpare(null); setSelectedDrop(id); };
  const lookAtSpare = (color: Color) => (id: PieceId) => setSpare((s) => (s?.id === id && s.color === color ? null : { id, color }));
  const [tipsOn] = useState(() => loadDefaultPrefs().showTips);
  const heldPiece = spare ?? (held && timeline.shown.board[held.r]?.[held.c]);
  const heldDef = heldPiece && state.registry[heldPiece.id];
  const extra = heldDef ? linesHere(heldDef.id, state) : undefined;
  useStillPage(oneScreen);
  const beside = useBeside(state) && oneScreen;
  const hint = usePieceHint(state, { picked: !!heldPiece, off: !tipsOn || !["open", "ready_check", "active"].includes(match.status), beside });
  const myTurn = amPlayer && !terminal && match.status === "active" && match.turn === myColor && !timeline.past && !starting;
  // What a tap on a piece they can't move answers.
  const explore = match.status === "open" ? "The game starts when someone joins."
    : match.status === "ready_check" ? myReady ? "The game starts when your opponent taps Ready." : "Tap Ready to start the game."
    : starting ? "The game is about to start."
    : timeline.past ? "You're looking back. Go forward to make a move."
    : terminal || match.status !== "active" ? "This game is over."
    : !amPlayer ? "You're watching this game."
    : "It's your opponent's move.";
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
  // And again for the next one, when the first backed out.
  const seated = match.guest_id;
  useEffect(() => {
    if (seated && seated !== guestShown) onFriendJoined();
  }, [seated, guestShown, onFriendJoined]);

  const opponentName = match.host_id === meId ? guestName : hostName;
  // Someone who plays by link without an account can't write here, or be written to.
  const canChat = amPlayer && !playingAsGuest && opponentHasAccount && ["ready_check", "active", "finished"].includes(match.status);
  const lastOut = waiting ? lastBackOut(events) : null;
  /** A challenge to whoever made the game. For a day it's only theirs to take. */
  const asked = waiting ? meantFor(events) : null;
  const slow = match.time_control === "3day";
  const leftUs = !!lastOut && lastOut.actor_id !== meId;

  // Nobody tapped Ready in time.
  const down = !amPlayer || !cameDown(match) ? null : meId === match.host_id ? "mine" : "theirs";
  const [puttingBack, setPuttingBack] = useState(false);
  const handlePutBack = async () => {
    setPuttingBack(true);
    try { await putBackFn({ data: { matchId } }); toast.success("Your challenge is back in the lobby"); }
    catch (e) { toast.error(e instanceof Error ? e.message : "Couldn't put it back. Try again."); }
    finally { await catchUp(); setPuttingBack(false); }
  };
  const [slowing, setSlowing] = useState(false);
  const handleSlow = async () => {
    setSlowing(true);
    try { await slowFn({ data: { matchId } }); toast.success("It's 3 days a move now. You don't have to wait here."); }
    catch (e) { toast.error(e instanceof Error ? e.message : "That didn't work. Try again."); }
    finally { await catchUp(); setSlowing(false); }
  };
  const withComputer = () => navigate(playVersusComputer({ id: `online:${matchId}`, name: match.design_name, design: match.design }));

  const comeBack = playingAsGuest ? "Open the invite link again to come back." : "Find it again under Your games.";
  const leave: Way = { icon: DoorOpen, label: "Leave for now", line: "", onPick: home };
  const ways: Way[] = !amPlayer ? (match.status === "active" ? [{ ...leave, label: "Leave", line: "The game goes on without you." }] : [])
    : match.status === "open" ? [
      { icon: Flag, label: inLobby ? "Stop looking" : "Cancel this invite", line: "Takes your challenge down.", onPick: handleCancelInvite },
      { ...leave, line: `Your challenge stays open. ${comeBack}` },
    ]
    : match.status === "ready_check" ? [
      { icon: Flag, label: "Back out", line: "Nobody loses, and the challenge is open again.", onPick: handleBackOut, disabled: leaving },
      { ...leave, line: `${myReady ? "The game can start without you, and then your clock runs." : left === null ? "The game waits for you." : "If you're not back in time, your challenge comes off the list."} ${comeBack}` },
    ]
    : match.status === "active" ? [
      { icon: Handshake, label: myPendingDrawOffer ? "Draw offered" : "Offer a draw", line: "If your opponent says yes, nobody wins.", onPick: offerDraw, disabled: !!myPendingDrawOffer || !!incomingDrawOffer },
      { icon: Flag, label: "Resign", line: "Your opponent gets the win.", onPick: handleResign, danger: true },
      { ...leave, line: `${match.time_control === "3day" ? "The game waits, with 3 days for each move." : "Your clock keeps running on your turns."} ${comeBack}` },
    ]
    : [];

  if (letGo) {
    if (leaving) return null; // their own choice, and on the way out
    return (
      <AppShell title={match.design_name} back={playingAsGuest ? "/" : "/multiplayer"} prompts={false}>
        <EmptyState art="nothing" title="Your opponent couldn't wait" line={`The game never started, so nobody loses. ${match.visibility === "public" ? "It's open to others now." : "Your friend's link still works."}`}>
          <Button onClick={home}>{playingAsGuest ? "See the games" : "Find another game"}</Button>
        </EmptyState>
      </AppShell>
    );
  }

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
          <div className="w-full board-width prism-panel rounded-xl border p-3 space-y-2">
            <div className="text-center space-y-1">
              {leftUs && <p role="status" className="text-sm font-semibold">Your opponent backed out before the start. Your game is open again.</p>}
              <h2 className="title-card">{inLobby ? "Looking for a player" : asked ? `Waiting for ${asked.name}` : "Send this link to your friend"}</h2>
              <p className="text-xs text-muted-foreground">
                {asked && !inLobby && !slow
                  ? "They were online just now, and we told them. If they don't answer, play at 3 days a move instead: then you don't have to be here together."
                  : asked && !inLobby
                  ? "We told them. If they haven't joined in a day, anyone can. You don't have to wait here."
                  : inLobby && slow
                  ? "Anyone can join in the next 7 days. You don't have to wait here."
                  : inLobby
                  ? "Your game is in the lobby, and anyone can take it. Or send a friend this link."
                  : "They tap it and play. You can close this page and come back."}
              </p>
            </div>
            {asked && !inLobby && !slow && <Button variant="secondary" className="min-h-11 w-full" disabled={slowing} onClick={() => void handleSlow()}>{slowing ? "One moment…" : "Make it 3 days a move"}</Button>}
            {inviteUrl && !asked && <InviteLinkBox url={inviteUrl} gameName={match.design_name} snug />}
            <div className="grid auto-cols-fr grid-flow-col gap-2">
              {!standard && <GuideButton id={matchId} name={match.design_name} design={match.design} done="Done" />}
              <Button variant="ghost" className="min-h-11 w-full px-1" onClick={handleCancelInvite}>{inLobby ? "Stop looking" : asked ? "Take it back" : "Cancel this invite"}</Button>
            </div>
            {!playingAsGuest && !slow && <YourMove waiting joining />}
          </div>
        )}
        {waiting && slow && !playingAsGuest && <TurnAlerts matchId={matchId} waiting joining />}
        <PlayerStrip
          name={topName}
          player={topCard}
          note={checksNote(timeline.shown, opponentColor)}
          isTurn={topIsTurn}
          running={topIsTurn}
          timeLeft={() => liveTimeRemaining(match, opponentColor)}
          lowAt={match.time_control === "3day" ? 0 : 30_000}
          under={<Took state={timeline.shown} by={myColor === "w" ? "b" : "w"} />}
        >
          {reservesFitBars(state) && <BarReserves state={timeline.shown} color={opponentColor} selectedDrop={null} onSelectDrop={() => {}} disabled onLook={lookAtSpare(opponentColor)} />}
        </PlayerStrip>

        {match.status === "ready_check" && amPlayer && (
          <ReadyBox
            opponent={opponentName}
            player={match.host_id === meId ? guestCard : hostCard}
            ready={myReady}
            left={left}
            canChat={canChat}
            busy={readyBusy}
            leaving={leaving}
            onReady={handleReady}
            onBackOut={handleBackOut}
            guide={standard ? null : <GuideButton id={matchId} name={match.design_name} design={match.design} done="Done" />}
          />
        )}

        {match.status === "aborted" && amPlayer && (
          <div className="w-full board-width prism-panel space-y-3 rounded-xl border p-3 text-center">
            {down ? (
              <div className="space-y-1">
                <h2 className="title-card">{down === "mine" ? "Your challenge came off the list" : "Your opponent didn't start in time"}</h2>
                <p className="text-sm text-muted-foreground">
                  {down === "mine"
                    ? `${opponentName ?? "Someone"} joined, but the 2 minutes to start ran out. Nobody loses.`
                    : "Nobody loses. Find another player, or play this one with the computer."}
                </p>
              </div>
            ) : (
              <p className="text-sm">{(lastBackOut(events)?.actor_id ?? meId) !== meId ? "Your opponent had to go before the start. Nobody loses." : "This game never started, so nobody loses."}</p>
            )}
            <div className="flex flex-col gap-2">
              {down === "mine" && <Button className="min-h-11 w-full" disabled={puttingBack} onClick={handlePutBack}>{puttingBack ? "One moment…" : "Put it back up"}</Button>}
              <Button variant={down === "theirs" ? "default" : "outline"} className="min-h-11 w-full" onClick={home}>{playingAsGuest ? "See the games" : "Other games"}</Button>
              {down === "theirs" && <Button variant="outline" className="min-h-11 w-full" onClick={withComputer}>Play the computer</Button>}
            </div>
          </div>
        )}

        {hasReserves && !reservesFitBars(state) && (
          <ReservesPanel
            state={state}
            color={amPlayer ? myColor : "w"}
            selectedDrop={selectedDrop}
            onSelectDrop={pickDrop}
            disabled={!myTurn}
            onLook={lookAtSpare(amPlayer ? myColor : "w")}
          />
        )}

        <div className={oneScreen ? "game-board" : "contents"} style={boardShape(state)}>
          <Board
            state={timeline.shown}
            humanColor={amPlayer ? myColor : "w"}
            flipped={flipped}
            legalFor={legalFor}
            onMove={tryMove}
            dropPiece={selectedDrop}
            dropTargets={selectedDrop ? legalDropSquares(selectedDrop) : []}
            onDrop={(id, to) => tryDrop(id, to)}
            disabled={!myTurn}
            explore={explore}
            onSelectionChange={setHeld}
          />
          {soon !== null && <StartsIn seconds={soon} />}
        </div>


        <PlayerStrip
          name={bottomName}
          player={bottomCard}
          note={checksNote(timeline.shown, myColor)}
          isTurn={bottomIsTurn}
          running={bottomIsTurn}
          timeLeft={() => liveTimeRemaining(match, myColor)}
          lowAt={match.time_control === "3day" ? 0 : 30_000}
          under={hint.tap ? <TapHint /> : <Took state={timeline.shown} by={myColor} />}
          instead={beside ? undefined : tip}
        >
          {reservesFitBars(state) && (
            <BarReserves
              state={timeline.shown}
              color={myColor}
              selectedDrop={selectedDrop}
              onSelectDrop={pickDrop}
              disabled={!myTurn}
              onLook={lookAtSpare(myColor)}
            />
          )}
        </PlayerStrip>

        {/* Over the page, like the end of a game against the computer: how it ended is further down. */}
        {moment && (
          <Dialog open onOpenChange={(open) => { if (!open) setMoment(null); }}>
            <DialogContent aria-describedby={undefined} onInteractOutside={(e) => e.preventDefault()} className="max-w-sm p-4 sm:p-4">
              <DialogTitle className="sr-only">An awesome moment</DialogTitle>
              <ShareMoment
                it={moment} own={moment.own} result={banner} game={async () => ({ source: "multiplayer", id: matchId })}
                onDone={(id) => {
                  if (id) { setMomentPost({ topicId: id, title: momentTitle(moment.moment.why, moment.pieces, null) }); toast.success("Your moment is in the feed."); }
                  setMoment(null);
                }}
              />
            </DialogContent>
          </Dialog>
        )}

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
            {/* A guest is asked about an account below, and one thing at a time. */}
            {momentPost && <MomentShared {...momentPost} />}
            {amPlayer && !playingAsGuest && moment === null && state.history.length > 0 && <AfterGame matchId={matchId} skip={!present && !aboutGame && !!firstGame.progress} onDone={() => setAboutGame(true)} />}
            {amPlayer && !playingAsGuest && moment === null && state.history.length > 0 && !present && !firstGame.progress && <ShareMineLine game={ownGame} />}
            </div>
          </div>
        )}
        {present && <PresentCard present={present} onKept={badgeKept} className="prism-panel board-width w-full scroll-mb-24" />}
        {!present && playingAsGuest && match.status === "finished" && <GuestAccountCard />}
        {amPlayer && !playingAsGuest && match.status === "active" && (slow ? <TurnAlerts matchId={matchId} waiting={match.turn === opponentColor} /> : <YourMove waiting={match.turn === opponentColor} />)}
        {!present && firstGame.progress && (aboutGame || state.history.length === 0) && <div className="prism-panel w-full board-width rounded-xl"><FirstGame progress={firstGame.progress} onClose={firstGame.close} /></div>}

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
          options={pendingPromotion.options}
          title={choiceTitle(state, pendingPromotion)}
          registry={state.registry}
          color={myColor}
          onChoose={(p) => { confirmPromotion(p); cancelPromotion(); }}
          onCancel={cancelPromotion}
        />
      )}
      <GameTools>
        <TimelineTools timeline={timeline} />
        {canChat && opponentId && (
          <MatchChatPanel matchId={matchId} meId={meId} opponentId={opponentId} opponentName={opponentName ?? "Your opponent"} />
        )}
        {ways.length > 0 && (
          match.status === "active" && amPlayer
            ? <EndTool key="on" label="End" title="End or leave the game" ways={ways} />
            : <EndTool key={match.status} label="Leave" title="Leave the game" icon={DoorOpen} ways={ways} />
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
              <WrongPiece name={match.design_name} design={match.design} moves={state.history} online />
              {!standard && <div className="grid"><GuideButton id={matchId} name={match.design_name} design={match.design} /></div>}
            </div>
          </SheetContent>
        </Sheet>
      </GameTools>
    </div>
  );
}

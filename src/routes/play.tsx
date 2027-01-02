import { createFileRoute, Link, useBlocker, useNavigate } from "@tanstack/react-router";
import { createPortal } from "react-dom";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { BOARD_TOOLS, BoardSwitch, GameBoard } from "@/components/chess/GameBoard";
import { BetaNote } from "@/components/play/Try3D";
import { SceneSwitch } from "@/components/play/SceneSwitch";
import { showingMs, useGame } from "@/hooks/useGame";
import { choiceTitle } from "@/game/choose";
import { PromotionDialog } from "@/components/chess/PromotionDialog";
import { BarReserves, ReservesPanel, reservesFitBars } from "@/components/designer/ReservesPanel";
import { WrongPiece } from "@/components/pieces/maker/ToMaker";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Sheet, SheetClose, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { did } from "@/lib/levels";
import { loadDefaultPrefs } from "@/lib/play-prefs";
import { startOf } from "@/lib/playable";
import { drawColor, loadSetup, saveSetup, type ChessSetup } from "@/lib/chess-setup";
import { checksNote, linesHere, moveNote } from "@/game/explain";
import { secondStepLine } from "@/game/moves";
import { loadDesign, loadCurrentMeta, type CurrentGameMeta } from "@/game/design";
import { END_REASON_LABEL } from "@/game/rules";
import { isStandardChess, STANDARD_NAME } from "@/game/standard";
import { OpponentFace } from "@/components/play/OpponentFace";
import { opponentFace, opponentName } from "@/game/ai/training";
import { CHESS_LEVELS, levelName, variantLevel } from "@/game/chess/levels";
import { timeLeft, type ClockSetting } from "@/game/chess/clock";
import { PlayerStrip, type StripPlayer } from "@/components/chess/PlayerStrip";
import { useMyStrip } from "@/hooks/useMyStrip";
import { Took } from "@/components/chess/Took";
import { PieceBeside, PieceTip } from "@/components/chess/PieceTip";
import { useBeside } from "@/hooks/useBeside";
import { useBoardChoice } from "@/board3d/prefs";
import { GameRecord, MovesSheet } from "@/components/chess/MovesSheet";
import { TimelineTools } from "@/components/chess/TimelineTools";
import { boardShape } from "@/game/board";
import { DRAW_WORDS } from "@/game/chess/opponent";
import { useTimeline } from "@/hooks/useTimeline";
import { useStillPage } from "@/hooks/useStillPage";
import { toast } from "sonner";
import type { Color, Design, Difficulty, Square } from "@/game/types";
import { GuideButton } from "@/components/chess/GuideButton";
import { useMusic } from "@/audio/music";
import { GameReview } from "@/components/chess/review/GameReview";
import { PostGameAnalysis } from "@/components/chess/PostGameAnalysis";
import { AiThinkingIndicator } from "@/components/chess/AiThinkingIndicator";
import { AiDebugPanel } from "@/components/chess/AiDebugPanel";
import { isAiDebugEnabled } from "@/lib/ai-debug";
import { EmailAsk } from "@/components/EmailAsk";
import { emailAskAudience, type EmailAskAudience } from "@/lib/email-ask";
import { PresentCard } from "@/components/badges/PresentCard";
import { usePresent } from "@/components/badges/usePresent";
import { wasPlayed } from "@/lib/badges";
import { FirstGame } from "@/components/prompts/FirstGame";
import { AfterGame } from "@/components/social/AfterGame";
import { MomentShared, ShareMoment, type Shown } from "@/components/social/ShareMoment";
import { Cheer } from "@/components/chess/Cheer";
import { useMoments } from "@/hooks/useMoments";
import { clipStart, statesOf } from "@/game/moments";
import { momentTitle } from "@/lib/moment-words";
import { ShareMineLine } from "@/components/designer/ShareAsk";
import { mineOf } from "@/lib/share-ask";
import { pageOf, postOfGame } from "@/lib/post";
import { ChallengeButton, ChallengeDialog, useMaker } from "@/components/multiplayer/ChallengeButton";
import { useSocial, useViewer } from "@/lib/social-store";
import { closeReminder, myProgress, reminderFits, type Progress } from "@/lib/get-started";
import { recordSoloGame } from "@/lib/history.functions";
import { useServerFn } from "@tanstack/react-start";
import { supabase } from "@/integrations/supabase/client";
import { TutorialDialog } from "@/components/TutorialDialog";
import { learnFromLoss } from "@/game/ai/learn-from-loss";
import { GameLesson } from "@/components/learn/GameLesson";
import { lessonFor } from "@/game/lessons";
import { noteFinished, notePlaying } from "@/lib/recent-games";
import { hasSeenTutorial, markTutorialSeen } from "@/lib/tutorial-state";
import { buildBaseTutorial, type GameTutorial } from "@/game/tutorials";
import { Gift, Undo, RefreshCw, FlipVertical2, Handshake, ScrollText, Settings2, Flag, DoorOpen, Brain, Palette, MessagesSquare } from "@/components/icons";
import { GameTool, GameTools } from "@/components/shell/GameTools";
import { PageBar } from "@/components/shell/PageBar";
import { EndTool } from "@/components/chess/EndTool";
import { ask } from "@/components/ui/ask";
import { ResultPicture } from "@/components/chess/ResultPicture";
import { AnimationSwitch } from "@/components/fx/AnimationSwitch";
import { SoundSettings, SoundToggle } from "@/components/audio/SoundSettings";
import { PlayShareSheet } from "@/components/social/PlayShareSheet";
import { LastMoves, LastMovesSwitch } from "@/components/chess/LastMoves";
import { TapHint, usePieceHint } from "@/hooks/usePieceHint";
import { LookSheet } from "@/components/looks/LookSheet";
import { StillBoard } from "@/components/looks/SampleBoard";
import { useLooks, VariantLooks } from "@/looks/context";


export const Route = createFileRoute("/play")({
  head: () => ({
    meta: [
      { title: "Play · Prism Chess" },
      { name: "description", content: "Play your chosen chess game against the computer." },
    ],
  }),
  component: PlayRoute,
});

function PlayRoute() {
  const navigate = useNavigate();
  const [design, setDesign] = useState<Design | null>(null);
  const [meta, setMeta] = useState<CurrentGameMeta | null>(null);
  const [tutorialOpen, setTutorialOpen] = useState(false);

  useEffect(() => {
    const d = loadDesign();
    const m = loadCurrentMeta();
    if (!d || !m) { navigate({ to: "/lobby", replace: true }); return; }
    // Who, how strong and which color come first, on the game's own page.
    if (!m.setup) { navigate({ ...startOf(m.id), replace: true }); return; }
    setDesign(d);
    setMeta(m);
    if (m?.tutorial && !hasSeenTutorial(m.id)) {
      setTutorialOpen(true);
    }
  }, [navigate]);

  if (!design || !meta?.setup) return null;
  const tutorial: GameTutorial = meta.tutorial
    ? { slides: meta.tutorial.slides as GameTutorial["slides"] }
    : buildBaseTutorial({ name: meta.name, description: meta.description ?? "", design });

  // A game with a lesson starts with that. The guide waits behind its button.
  const lessons = lessonFor(meta.id);
  if (tutorialOpen && lessons) {
    return (
      <VariantLooks art={design.art}>
        <GameLesson id={meta.id} name={meta.name} design={design} guide={tutorial} lessons={lessons}
          onStart={() => { markTutorialSeen(meta.id); setTutorialOpen(false); }} />
      </VariantLooks>
    );
  }

  return (
    <VariantLooks art={design.art}>
      <Play design={design} name={meta.name} setup={meta.setup} board3d={meta.board3d} waiting={tutorialOpen} guide={<GuideButton id={meta.id} name={meta.name} design={design} guide={tutorial} />} />
      <TutorialDialog
        gameId={meta.id}
        gameName={meta.name}
        tutorial={tutorial}
        open={tutorialOpen}
        onOpenChange={setTutorialOpen}
        design={design}
      />
    </VariantLooks>
  );
}

const SIDE: Record<Color, string> = { w: "White", b: "Black" };
const OTHER: Record<Color, Color> = { w: "b", b: "w" };

/** `waiting`: the first look at how the game works is still open. */
function Play({ design, name, setup, board3d, waiting, guide }: { design: Design; name: string; setup: ChessSetup; board3d?: string; waiting: boolean; guide: ReactNode }) {
  // On one device White starts at the bottom, and there is no side to choose.
  const both = setup.opponent === "same";
  const [humanColor, setHumanColor] = useState<Color>(() => (both ? "w" : drawColor(setup.color)));
  const [turnBoard, setTurnBoard] = useState(!!setup.turnBoard);
  const me = useMyStrip(both);
  const prefs = useMemo(() => loadDefaultPrefs(), []);
  const [difficulty, setDifficulty] = useState<Difficulty>(setup.level);
  const [showHints, setShowHints] = useState<boolean>(prefs.showHints);
  const [tipsOn, setTipsOn] = useState<boolean>(prefs.showTips);
  const [flipped, setFlipped] = useState(false);
  const [resetKey, setResetKey] = useState(0);
  const standard = useMemo(() => isStandardChess(design), [design]);
  const clock = useMemo<ClockSetting | null>(
    () => (setup.minutes ? { minutes: setup.minutes, increment: setup.increment } : null),
    [setup.minutes, setup.increment],
  );

  const newGame = () => {
    setResetKey((k) => k + 1);
    if (setup.color === "random" && !both) setHumanColor(drawColor("random"));
  };

  return (
    <GameView
      key={resetKey}
      humanColor={humanColor}
      me={me}
      both={both}
      turnBoard={turnBoard}
      setTurnBoard={(on) => {
        setTurnBoard(on);
        const kind = standard ? "chess" : "variant";
        saveSetup({ ...loadSetup(kind), turnBoard: on }, kind);
      }}
      difficulty={standard ? difficulty : variantLevel(difficulty)}
      clock={clock}
      waiting={waiting}
      showHints={showHints}
      tipsOn={tipsOn}
      design={design}
      name={name}
      guide={guide}
      board3d={board3d}
      flipped={flipped}
      setHumanColor={(c) => { setHumanColor(c); setResetKey((k) => k + 1); }}
      setDifficulty={setDifficulty}
      setShowHints={setShowHints}
      setTipsOn={setTipsOn}
      setFlipped={setFlipped}
      onNewGame={newGame}
    />
  );
}

interface GVProps {
  /** The side the player has. With both sides here, the one that starts at the bottom. */
  humanColor: Color;
  /** Their picture, level and badge, for a player with an account. */
  me?: StripPlayer;
  /** Both sides are moved on this device, and there is no computer. */
  both: boolean;
  /** Then the side to move can always be at the bottom. */
  turnBoard: boolean;
  setTurnBoard: (on: boolean) => void;
  difficulty: Difficulty;
  clock: ClockSetting | null;
  waiting: boolean;
  showHints: boolean;
  tipsOn: boolean;
  design: Design;
  /** What the game is called. */
  name: string;
  /** Opens how to play this game. */
  guide: ReactNode;
  /** Set for a game begun from "Try 3D": see board3d/prefs. */
  board3d?: string;
  flipped: boolean;
  setHumanColor: (c: Color) => void;
  setDifficulty: (d: Difficulty) => void;
  setShowHints: (v: boolean) => void;
  setTipsOn: (v: boolean) => void;
  setFlipped: (f: boolean) => void;
  onNewGame: () => void;
}

function GameView({ humanColor, me, both, turnBoard, setTurnBoard, difficulty, clock: clockSetting, waiting, showHints, tipsOn, design, name, guide, board3d, flipped, setHumanColor, setDifficulty, setShowHints, setTipsOn, setFlipped, onNewGame }: GVProps) {
  const navigate = useNavigate();
  const game = useGame({ humanColor, both, difficulty, design, clock: clockSetting, waiting });
  const {
    state, status, tryMove, tryDrop, legalFor, legalDropSquares,
    selectedDrop, setSelectedDrop,
    takeback, pendingPromotion, confirmPromotion, cancelPromotion,
    aiThinking, aiThinkingSince, aiStats, nudgeAi,
    gameOver: terminal, outcome, clock, canTakeBack, resign, callDraw, offerDraw, offering, canOfferDraw,
  } = game;
  const standard = !!state.standard;
  const humanTurn = (both || state.turn === humanColor) && !terminal;

  const [reviewOpen, setReviewOpen] = useState(false);
  // Normal chess has its own review, and the chat beside it.
  const [talkOpen, setTalkOpen] = useState(false);
  const [challenging, setChallenging] = useState(false);
  // tipsOn and showHints come from the parent (driven by profile defaults and the setup screen).

  const [enemyInspect, setEnemyInspect] = useState<boolean>(() => {
    try { return localStorage.getItem("play:enemyInspect") !== "0"; } catch { return true; }
  });
  useEffect(() => {
    try { localStorage.setItem("play:enemyInspect", enemyInspect ? "1" : "0"); } catch {}
  }, [enemyInspect]);
  const [selectedSquare, setSelectedSquare] = useState<Square | null>(null);
  const [overlayHost, setOverlayHost] = useState<HTMLElement | null>(null);

  useEffect(() => {
    setOverlayHost(document.body);
  }, []);

  const timeline = useTimeline(state, design);
  const { shown: displayedState, past: viewingPast } = timeline;
  // A game stays on one screen: what isn't needed for the next move is in the options.
  useStillPage(true);
  const beside = useBeside(design, useBoardChoice(board3d) === "3d");
  const [optionsOpen, setOptionsOpen] = useState(false);
  const [scenePlaying, setScenePlaying] = useState(false);

  const handleSelectionChange = useCallback((sq: Square | null) => {
    setSelectedSquare(sq);
  }, []);

  // With both sides here, the one at the bottom. It changes once the last move has been shown.
  const [bottom, setBottom] = useState<Color>(humanColor);
  const wanted: Color = both && turnBoard && !terminal ? state.turn : both && turnBoard ? bottom : humanColor;
  useEffect(() => {
    if (bottom === wanted || scenePlaying) return;
    const t = setTimeout(() => setBottom(wanted), state.history.length ? showingMs(state, design, 250) || 250 : 0);
    return () => clearTimeout(t);
  }, [bottom, wanted, scenePlaying, state, design]);
  // The two name bars. Against the computer they stay put when the board is turned.
  const near: Color = both && flipped ? OTHER[bottom] : bottom;
  const far = OTHER[near];
  /** Whose pieces can be moved. */
  const mover = both ? displayedState.turn : humanColor;

  const selectedPiece = selectedSquare ? displayedState.board[selectedSquare.r][selectedSquare.c] : null;
  const selectedDef = selectedPiece ? displayedState.registry[selectedPiece.id] : null;
  const extra = selectedDef ? linesHere(selectedDef.id, displayedState) : undefined;



  const check = status.kind === "playing" ? status.check : false;
  const winner = outcome && outcome.result !== "draw" ? outcome.result : null;
  const endTitle = !outcome ? null : winner === null ? "Draw" : both ? `${SIDE[winner]} won` : winner === humanColor ? "You won" : "You lost";
  const endReason = outcome ? (END_REASON_LABEL[outcome.reason] ?? "") : "";

  const statusLabel =
    endTitle
    ?? (both ? (secondStepLine(displayedState) ?? `${SIDE[state.turn]} ${check ? "is in check" : "to move"}${moveNote(displayedState)}`)
    : humanTurn ? (secondStepLine(displayedState) ?? (check ? "You're in check" : `Your move${moveNote(displayedState)}`))
    : (check ? "The computer is in check" : "The computer's move"));

  // What was played, when it's a game everyone has. Its comments open in place of the end box.
  const [played] = useState(() => postOfGame(loadCurrentMeta()));
  // A person to play it with next: whoever made it, or anyone.
  const maker = useMaker(terminal && played?.kind === "game" ? { kind: "game", id: played.id } : null);
  const { sheet, sharing, mine: sharingMine, join } = useSocial();
  // The game itself comes first at the end. What else there is to ask waits for it.
  const [aboutGame, setAboutGame] = useState(false);
  const talking = !!(sheet || sharing || sharingMine || join);
  // Or a game they made themselves, which nobody else may have yet.
  const [ownGame] = useState(() => { const meta = loadCurrentMeta(); return meta ? mineOf({ ...meta, design, tutorial: meta.tutorial as never }) : null; });

  // An awesome moment is cheered as it happens, and comes first in the end box, for someone who
  // can post it. A game with both sides here isn't kept, so there's nothing to share.
  const { cheer, hush, best } = useMoments(state, design, humanColor, !both);
  const viewer = useViewer();
  const [moment, setMoment] = useState<Shown | null>(null);
  const [momentPost, setMomentPost] = useState<{ topicId: string; title: string } | null>(null);
  const savedGame = useRef<Promise<string | null>>(Promise.resolve(null));

  // Delay the end-of-game modal so the player can see the final board.
  const [showEndModal, setShowEndModal] = useState(false);
  const [endSeen, setEndSeen] = useState(false);
  useEffect(() => {
    if (!terminal) { setShowEndModal(false); setEndSeen(false); setAboutGame(false); setMoment(null); setMomentPost(null); return; }
    if (scenePlaying) return; // the 3D board is still showing how it ended
    const t = setTimeout(() => {
      const it = viewer === "player" && !endSeen ? best() : null;
      if (it) {
        const moves = state.history.slice(0, it.ply);
        setMoment({ moment: it, design, moves, from: clipStart(statesOf(design, moves), it), side: humanColor, pieces: state.registry });
      }
      setShowEndModal(true);
      setEndSeen(true);
    }, 2200);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, as the game ends
  }, [terminal, scenePlaying]);

  // Home remembers what was played here.
  const started = state.history.length > 0;
  useEffect(() => { if (started) notePlaying(both); }, [started, both]);
  useEffect(() => { if (terminal && started) noteFinished(); }, [terminal, started]);

  // When the computer loses, it works out what it should have played.
  const beaten = !both && !standard && winner === humanColor && state.history.length > 5;
  useEffect(() => {
    const id = loadCurrentMeta()?.id;
    if (!beaten || !id) return;
    learnFromLoss(id, design, state.history, OTHER[humanColor]).catch(() => {
      /* it couldn't look back at this game, so it learns nothing from it */
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once for each finished game
  }, [beaten]);

  // One thing to ask at the end, or nothing. A player's first game gets its own
  // reminder. After a full game, not one they gave up on, ask about email now and then.
  const [askEmail, setAskEmail] = useState<EmailAskAudience | null>(null);
  const [firstGame, setFirstGame] = useState<Progress | null>(null);
  // Whether those two had their say, so nothing comes up beside them.
  const [askedEnough, setAskedEnough] = useState(false);
  useEffect(() => {
    setAskEmail(null);
    setFirstGame(null);
    setAskedEnough(false);
    if (!terminal || !started) return;
    let cancelled = false;
    (async () => {
      const progress = await myProgress().catch(() => null);
      if (cancelled) return;
      if (reminderFits("first-game", progress)) return setFirstGame(progress);
      if (outcome?.reason === "resign") return;
      const who = await emailAskAudience();
      if (!cancelled) setAskEmail(who);
    })().catch(() => {}).finally(() => { if (!cancelled) setAskedEnough(true); });
    return () => { cancelled = true; };
  }, [terminal, started, outcome?.reason]);

  // A game that brings a present shows that, and asks nothing else.
  const [present, badgeKept] = usePresent(design, terminal && wasPlayed(state.history.length, outcome?.reason));

  // Persist the finished solo game once (if the user is signed in). A game with both
  // sides here is nobody's win or loss, so it stays out of their record.
  const recordSoloFn = useServerFn(recordSoloGame);
  const setId = useRef("");
  setId.current = useLooks().set.id;
  const [savedKey, setSavedKey] = useState<string | null>(null);
  useEffect(() => {
    if (both || !outcome || state.history.length === 0) return;
    const { result, reason } = outcome;
    const key = `${state.history.length}:${reason}:${result}`;
    if (savedKey === key) return;
    setSavedKey(key);
    savedGame.current = (async () => {
      try {
        const { data: auth } = await supabase.auth.getUser();
        if (!auth.user) return null;
        const { id } = await recordSoloFn({
          data: {
            designName: standard ? STANDARD_NAME : name.slice(0, 120),
            design: design as unknown as Record<string, unknown>,
            difficulty,
            humanColor,
            result,
            resultReason: reason,
            moves: state.history as unknown as Record<string, unknown>[],
          },
        });
        did("You finished a game", setId.current);
        return id;
      } catch {
        // Non-fatal; the player can still review the game.
        return null;
      }
    })();
  }, [both, outcome, standard, name, state.history, design, difficulty, humanColor, recordSoloFn, savedKey]);

  const dropTargets = selectedDrop ? legalDropSquares(selectedDrop) : [];
  const hasReserves = Object.values(state.reserves.w).some((n) => n > 0) ||
                      Object.values(state.reserves.b).some((n) => n > 0);

  useMusic(name, design, started && !terminal);
  const underWay = state.history.length > 0 && !terminal;
  // A game against the computer isn't saved, so ask before any way out of it,
  // the phone's own back button included.
  useBlocker({
    disabled: !underWay,
    enableBeforeUnload: false,
    // Putting a piece's card away with the back button stays here: see useBackCloses.
    shouldBlockFn: async ({ current, next }) =>
      next.pathname !== current.pathname &&
      !(await ask({ title: "Leave this game?", line: "Your moves aren't saved, so you'd start over.", yes: "Leave", no: "Keep playing", danger: true })),
  });
  const handleQuit = () => navigate({ to: "/lobby" });
  const handleNewGame = async () => {
    if (underWay && !(await ask({ title: "Start a new game?", line: "This one ends here.", yes: "New game", no: "Keep playing" }))) return;
    onNewGame();
  };
  const changeSide = async (c: Color) => {
    if (underWay && !(await ask({ title: `Play ${c === "w" ? "White" : "Black"}?`, line: "This starts a new game.", yes: "New game", no: "Keep playing" }))) return;
    setHumanColor(c);
  };
  const handleResign = async () => {
    if (both) {
      const side = state.turn;
      if (await ask({ title: `${SIDE[side]} resigns?`, line: `${SIDE[OTHER[side]]} gets the win.`, yes: "Resign", no: "Keep playing", danger: true })) resign();
      return;
    }
    if (await ask({ title: "Resign this game?", line: "The computer gets the win. You can look back at the game right after.", yes: "Resign", no: "Keep playing", danger: true })) resign();
  };
  const handleDraw = async () => {
    if (both) {
      if (await ask({ title: "Call it a draw?", line: "If you both agree, nobody wins.", yes: "It's a draw", no: "Keep playing" })) callDraw();
      return;
    }
    const answer = await offerDraw();
    if (answer === "accept") toast.success(DRAW_WORDS.accept);
    else toast.message(DRAW_WORDS[answer]);
  };
  const called = useMemo(() => (standard ? null : opponentName(loadCurrentMeta()?.id ?? "")) ?? "Computer", [standard]);
  const face = useMemo(() => (standard || both ? undefined : opponentFace(loadCurrentMeta()?.id ?? "")), [standard, both]);
  const names = both ? SIDE : ({ [humanColor]: "You", [OTHER[humanColor]]: called } as Record<Color, string>);
  const canDraw = both || standard;
  // The computer looks at a game of ours to learn from it, and here it had no part in it.
  const canReview = standard || !both;
  const hint = usePieceHint(state, { picked: !!selectedPiece, off: !tipsOn, beside });
  const tip = !tipsOn || !selectedDef || !selectedPiece ? undefined
    : beside ? <PieceBeside piece={selectedPiece} def={selectedDef} extra={extra} />
    : <PieceTip piece={selectedPiece} def={selectedDef} extra={extra} hint={hint.more} />;

  return (
    <div className="game-screen text-foreground">
      <PageBar title={name} note={<span className="text-foreground">{viewingPast ? `Looking back, move ${timeline.at} of ${timeline.last}` : statusLabel}</span>} back="/lobby">
        <SoundToggle />
        <PlayShareSheet design={design} />
      </PageBar>

      <main className="game-room" style={boardShape(state)}>
        {hasReserves && !reservesFitBars(state) && (
          <ReservesPanel
            state={displayedState}
            color={both ? state.turn : humanColor}
            selectedDrop={selectedDrop}
            onSelectDrop={setSelectedDrop}
            disabled={viewingPast || !humanTurn}
          />
        )}
        <PlayerStrip
          name={names[far]}
          player={face ? { face: null, picture: <OpponentFace face={face} /> } : undefined}
          note={checksNote(displayedState, far) ?? (both ? undefined : levelName(difficulty))}
          isTurn={!terminal && state.turn === far}
          running={!!clock?.since && clock.side === far}
          timeLeft={clock ? () => timeLeft(clock, far, Date.now()) : undefined}
          under={<Took state={displayedState} by={far} />}
        >
          {reservesFitBars(state) && <BarReserves state={displayedState} color={far} selectedDrop={both && state.turn === far ? selectedDrop : null} onSelectDrop={setSelectedDrop} disabled={!both || viewingPast || terminal || state.turn !== far} />}
        </PlayerStrip>
        <div className="game-board" style={boardShape(state)} onPointerDown={cheer ? hush : undefined}>
          <Cheer moment={cheer} state={state} top={(bottom === "w") !== flipped ? "b" : "w"} />
          <GameBoard
            standard={standard}
            game={board3d}
            hurry={!!clockSetting}
            ending={outcome}
            onBusy={setScenePlaying}
            state={displayedState}
            humanColor={mover}
            bottom={bottom}
            flipped={flipped}
            legalFor={legalFor}
            onMove={(f, t, power) => {
              if (viewingPast) return false;
              return tryMove(f, t, power);
            }}
            dropPiece={selectedDrop}
            dropTargets={dropTargets}
            onDrop={(id, to) => viewingPast ? false : tryDrop(id, to)}
            disabled={viewingPast || terminal}
            explore={viewingPast ? "You're looking back. Go forward to make a move." : "This game is over."}
            onSelectionChange={handleSelectionChange}
            allowEnemyInspect={enemyInspect}
            showHints={showHints}
          />
        </div>

        <PlayerStrip
          name={names[near]}
          player={me}
          note={checksNote(displayedState, near)}
          isTurn={!terminal && state.turn === near}
          running={!!clock?.since && clock.side === near}
          timeLeft={clock ? () => timeLeft(clock, near, Date.now()) : undefined}
          under={hint.tap ? <TapHint /> : <Took state={displayedState} by={near} />}
          instead={beside ? undefined : tip}
        >
          {reservesFitBars(state) && <BarReserves state={displayedState} color={near} selectedDrop={both && state.turn !== near ? null : selectedDrop} onSelectDrop={setSelectedDrop} disabled={viewingPast || terminal || state.turn !== near} />}
        </PlayerStrip>
        {!beside && <LastMoves state={state} shown={displayedState} names={names} onGo={timeline.go} />}
        {beside && (
          <div className="game-beside">
            {tip ?? <GameRecord state={state} names={names} onGo={timeline.go} />}
          </div>
        )}
      </main>

      {/* Instead of the window below, which covers everything. Closing it brings that one back. */}
      {played && maker && <ChallengeDialog open={challenging} onOpenChange={setChallenging} game={{ kind: "game", id: played.id }} name={played.name} maker={maker} from={pageOf(played)} />}
      {terminal && showEndModal && !reviewOpen && !talkOpen && !talking && !challenging && overlayHost && createPortal(
        <div
          className="fixed inset-0 z-[2147483647] flex items-center justify-center bg-background/80 backdrop-blur-sm p-4 pointer-events-auto touch-none"
          role="presentation"
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => e.stopPropagation()}
          onTouchMove={(e) => e.preventDefault()}
        >
          <div role="dialog" aria-modal="true" aria-labelledby="game-over" className={`flex max-h-full w-full max-w-sm flex-col rounded-xl border bg-popover text-center text-popover-foreground shadow-2xl ${winner && (both || winner === humanColor) ? "prism-edge" : ""}`}>
            {/* On a short screen this part scrolls, and the buttons below stay in reach. */}
            {moment ? (
              <div className="min-h-0 touch-pan-y overflow-y-auto overscroll-contain p-4" onTouchMove={(e) => e.stopPropagation()}>
                <ShareMoment
                  titleId="game-over" it={moment} own={!played} result={`${statusLabel} ${endReason}`.trim()}
                  game={() => savedGame.current.then((id) => (id ? { source: "solo" as const, id } : null))}
                  onDone={(id) => { setMomentPost(id ? { topicId: id, title: momentTitle(moment.moment.why, moment.pieces, played?.name ?? null) } : null); setMoment(null); }}
                />
              </div>
            ) : <>
            <div className="min-h-0 flex-1 touch-pan-y overflow-y-auto overscroll-contain rounded-t-xl" onTouchMove={(e) => e.stopPropagation()}>
            <ResultPicture outcome={winner === null ? "draw" : both || winner === humanColor ? "win" : "loss"} className="rounded-t-xl object-cover [@media(max-height:30rem)]:h-20" />
            <div className="space-y-3 p-5 pb-3">
              <div>
                <h2 id="game-over" className="font-display text-2xl font-bold">{statusLabel}</h2>
                {endReason && <p className="text-sm text-muted-foreground first-letter:uppercase">{endReason}</p>}
              </div>
              {momentPost && <MomentShared {...momentPost} />}
              {present && <PresentCard present={present} onKept={badgeKept} className="scroll-mb-3" />}
              {started && <AfterGame post={played} skip={!present && !aboutGame && !!(firstGame || askEmail)} onDone={() => setAboutGame(true)} />}
              {!present && aboutGame && firstGame && <FirstGame progress={firstGame} onClose={() => { setFirstGame(null); void closeReminder("first-game"); }} />}
              {!present && aboutGame && askEmail && (
                <div className="rounded-lg border p-3">
                  <EmailAsk audience={askEmail} onClose={() => setAskEmail(null)} />
                </div>
              )}
              {started && !present && !firstGame && !askEmail && askedEnough && aboutGame && <ShareMineLine game={ownGame} />}
            </div>
            </div>
              <div className="grid shrink-0 grid-cols-2 gap-2 px-5 pb-5">
                <Button className="col-span-2" variant={present && !present.kept ? "outline" : "default"} autoFocus onClick={handleNewGame}><RefreshCw /> New game</Button>
                {played && !standard && !both && maker !== undefined && (
                  <ChallengeButton className="col-span-2 min-w-0" variant="secondary" game={{ kind: played.kind === "builtin" ? "builtin" : "game", id: played.id }} name={played.name} maker={maker} from={pageOf(played)} onAsk={() => setChallenging(true)} />
                )}
                {canReview && (
                  <Button className={standard && !both ? "" : "col-span-2"} onClick={() => setReviewOpen(true)} variant="secondary">
                    <Brain /> {standard ? "Review" : "Review the game"}
                  </Button>
                )}
                {standard && !both && (
                  <Button onClick={() => setTalkOpen(true)} variant="secondary">
                    <MessagesSquare /> Talk it over
                  </Button>
                )}
                <Button variant="outline" onClick={() => setShowEndModal(false)}>See the board</Button>
                <Button variant="outline" onClick={handleQuit}>Leave</Button>
              </div>
            </>}
          </div>
        </div>,
        overlayHost,
      )}

      {standard && (
        <GameReview
          open={reviewOpen && terminal}
          onOpenChange={setReviewOpen}
          history={state.history}
          side={humanColor}
          names={both ? SIDE : ({ [humanColor]: "You", [OTHER[humanColor]]: `Computer, ${levelName(difficulty)}` } as Record<Color, string>)}
          result={`${statusLabel} ${endReason}`.trim()}
          onTalk={both ? undefined : () => { setReviewOpen(false); setTalkOpen(true); }}
        />
      )}

      {!both && <PostGameAnalysis
        open={standard ? talkOpen && terminal : reviewOpen}
        onOpenChange={standard ? setTalkOpen : setReviewOpen}
        normalChess={standard}
        state={state}
        design={design}
        humanColor={humanColor}
        aiColor={OTHER[humanColor]}
        difficulty={difficulty}
        outcome={
          !terminal ? "unknown"
          : winner == null ? "draw"
          : winner === humanColor ? "aiLost"
          : "aiWon"
        }
        designName={name}
      />}

      <GameTools>
        {terminal ? (
          <>
            <GameTool icon={RefreshCw} label="New game" onClick={handleNewGame} />
            {canReview && <GameTool icon={Brain} label="Review" onClick={() => setReviewOpen(true)} />}
            {present && !present.kept && endSeen && <GameTool icon={Gift} label="Present" onClick={() => { setReviewOpen(false); setTalkOpen(false); setShowEndModal(true); }} />}
          </>
        ) : (
          !clockSetting && <GameTool icon={Undo} label="Take back" onClick={takeback} disabled={!canTakeBack || viewingPast} />
        )}
        <TimelineTools timeline={timeline} />
        <span id={BOARD_TOOLS} className="contents" />
        {!terminal && (
          <EndTool
            label="End"
            title="End or leave the game"
            ways={[
              ...(canDraw ? [{ icon: Handshake, label: both ? "Call it a draw" : offering ? "Asking…" : "Offer a draw", line: both ? "If you both agree, nobody wins." : "If the computer says yes, nobody wins.", onPick: () => void handleDraw(), disabled: !both && !canOfferDraw }] : []),
              { icon: Flag, label: both ? `${SIDE[state.turn]} resigns` : "Resign", line: `${both ? SIDE[OTHER[state.turn]] : "The computer"} gets the win.`, onPick: () => void handleResign(), danger: true },
              { icon: DoorOpen, label: "Leave the game", line: "Your moves aren't saved, so you'd start over.", onPick: () => void handleQuit() },
            ]}
          />
        )}
        <Sheet open={optionsOpen} onOpenChange={setOptionsOpen}>
          <SheetTrigger asChild><GameTool icon={Settings2} label="Options" /></SheetTrigger>
          <SheetContent className="overflow-y-auto">
            <SheetHeader><SheetTitle>Options</SheetTitle></SheetHeader>
            <div className="mt-4 space-y-4">
              {!terminal && (
                <div className="grid auto-cols-fr grid-flow-col gap-2">
                  {canDraw && <SheetClose asChild><Button variant="outline" onClick={handleDraw} disabled={!both && !canOfferDraw}><Handshake /> {both ? "Draw" : offering ? "Asking…" : "Offer draw"}</Button></SheetClose>}
                  <SheetClose asChild><Button variant="outline" onClick={handleResign}><Flag /> Resign</Button></SheetClose>
                </div>
              )}
              <div className="grid grid-cols-2 gap-2">
                <SheetClose asChild><Button variant="outline" onClick={handleNewGame}><RefreshCw /> New game</Button></SheetClose>
                <SheetClose asChild><Button variant="outline" onClick={() => setFlipped(!flipped)}><FlipVertical2 /> Turn board</Button></SheetClose>
                <MovesSheet
                  state={state}
                  names={names}
                  onGo={(n) => { timeline.go(n); setOptionsOpen(false); }}
                  trigger={<Button variant="outline"><ScrollText /> Moves</Button>}
                />
                <LookSheet
                  art={design.art}
                  rows={design.rows}
                  cols={design.cols}
                  board={<StillBoard state={displayedState} flipped={flipped} />}
                  trigger={<Button variant="outline"><Palette /> Looks</Button>}
                />
              </div>
              {standard && <BoardSwitch game={board3d} />}
              {standard && board3d && !clockSetting && <SceneSwitch game={board3d} />}
              {!both && <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1.5">
                  <Label id="play-as">You play</Label>
                  <Select value={humanColor} onValueChange={(v) => void changeSide(v as Color)}>
                    <SelectTrigger aria-labelledby="play-as"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="w">White</SelectItem>
                      <SelectItem value="b">Black</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label id="play-level">Computer</Label>
                  <Select value={difficulty} onValueChange={(v) => setDifficulty(v as Difficulty)}>
                    <SelectTrigger aria-labelledby="play-level"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {CHESS_LEVELS.filter((l) => standard || variantLevel(l.id) === l.id).map((l) => (
                        <SelectItem key={l.id} value={l.id}>{l.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>}
              <div className="rounded-xl border p-3"><SoundSettings /></div>
              <div className="divide-y border-y">
                {both && <Toggle id="opt-turn" label="Turn the board after each move" line="The side to move is always at the bottom." checked={turnBoard} onChange={setTurnBoard} />}
                <Toggle id="opt-hints" label="Show where a piece can go" line="Lights up its squares when you tap it." checked={showHints} onChange={setShowHints} />
                <Toggle id="opt-inspect" label="Look at the other side's moves" line="Tap one of their pieces to see where it can go." checked={enemyInspect} onChange={setEnemyInspect} />
                <Toggle id="opt-tips" label="Piece tips" line="What the piece you tap does, under the board." checked={tipsOn} onChange={setTipsOn} />
                {!beside && <LastMovesSwitch />}
                <AnimationSwitch />
              </div>
              {guide && <div className="grid">{guide}</div>}
              <WrongPiece name={name} design={design} moves={state.history} />
              {board3d && <BetaNote />}
              <Button variant="ghost" className="w-full" onClick={handleQuit}><DoorOpen /> Leave the game</Button>
            </div>
          </SheetContent>
        </Sheet>
      </GameTools>

      <PromotionDialog
        open={!!pendingPromotion}
        color={both ? state.turn : humanColor}
        options={pendingPromotion?.options ?? []}
        title={choiceTitle(state, pendingPromotion)}
        registry={state.registry}
        onChoose={(p) => confirmPromotion(p)}
        onCancel={cancelPromotion}
      />

      <AiThinkingIndicator
        thinking={aiThinking}
        since={aiThinkingSince}
        onNudge={nudgeAi}
      />

      {isAiDebugEnabled() && (
        <AiDebugPanel stats={aiStats} thinking={aiThinking} />
      )}
    </div>
  );
}

function Toggle({ id, label, line, checked, onChange }: { id: string; label: string; line: string; checked: boolean; onChange: (on: boolean) => void }) {
  return (
    <div className="flex min-h-14 items-center justify-between gap-3 py-2">
      <div className="min-w-0">
        <Label htmlFor={id} className="text-sm">{label}</Label>
        <p className="text-xs text-muted-foreground">{line}</p>
      </div>
      <Switch id={id} checked={checked} onCheckedChange={onChange} />
    </div>
  );
}

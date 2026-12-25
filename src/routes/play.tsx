import { createFileRoute, useBlocker, useNavigate } from "@tanstack/react-router";
import { createPortal } from "react-dom";
import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { BoardTool, GameBoard } from "@/components/chess/GameBoard";
import { BetaNote } from "@/components/play/Try3D";
import { useGame } from "@/hooks/useGame";
import { PromotionDialog } from "@/components/chess/PromotionDialog";
import { Captured, MoveHistory } from "@/components/chess/MoveHistory";
import { Graveyard } from "@/components/chess/Graveyard";
import { ReservesPanel } from "@/components/designer/ReservesPanel";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Sheet, SheetClose, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { loadDefaultPrefs } from "@/lib/play-prefs";
import { startOf } from "@/lib/playable";
import { drawColor, type ChessSetup } from "@/lib/chess-setup";
import { secondStepLine } from "@/game/moves";
import { loadDesign, loadCurrentMeta, type CurrentGameMeta } from "@/game/design";
import { END_REASON_LABEL, initialStateFromDesign, replayMoves } from "@/game/rules";
import { isStandardChess, STANDARD_NAME } from "@/game/standard";
import { CHESS_LEVELS, levelName, variantLevel } from "@/game/chess/levels";
import { timeLeft, type ClockSetting } from "@/game/chess/clock";
import { PlayerStrip } from "@/components/chess/PlayerStrip";
import { GameActions } from "@/components/chess/GameActions";
import type { Color, Design, Difficulty, PieceId, Square } from "@/game/types";
import { PieceById } from "@/components/chess/PieceGlyph";
import { PIECE_LIBRARY } from "@/game/pieces";
import { GuideButton } from "@/components/chess/GuideButton";
import { MoveDiagram } from "@/components/chess/MoveDiagram";
import { HowItMoves } from "@/components/pieces/HowItMoves";
import { PieceReachPreview } from "@/components/pieces/PieceReachPreview";
import { useMusic } from "@/audio/music";
import { GameReview } from "@/components/chess/review/GameReview";
import { PostGameAnalysis } from "@/components/chess/PostGameAnalysis";
import { AiThinkingIndicator } from "@/components/chess/AiThinkingIndicator";
import { AiDebugPanel } from "@/components/chess/AiDebugPanel";
import { isAiDebugEnabled } from "@/lib/ai-debug";
import { EmailAsk } from "@/components/EmailAsk";
import { emailAskAudience, type EmailAskAudience } from "@/lib/email-ask";
import { FirstGame } from "@/components/prompts/FirstGame";
import { closeReminder, myProgress, reminderFits, type Progress } from "@/lib/get-started";
import { recordSoloGame } from "@/lib/history.functions";
import { useServerFn } from "@tanstack/react-start";
import { supabase } from "@/integrations/supabase/client";
import { TutorialDialog } from "@/components/TutorialDialog";
import { noteFinished, notePlaying } from "@/lib/recent-games";
import { hasSeenTutorial } from "@/lib/tutorial-state";
import { buildBaseTutorial, type GameTutorial } from "@/game/tutorials";
import { Undo, RefreshCw, FlipVertical2, ScrollText, Settings2, Flag, DoorOpen, Info, Brain, Palette, ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight, MessagesSquare } from "@/components/icons";
import { GameTool, GameTools } from "@/components/shell/GameTools";
import { PageBar } from "@/components/shell/PageBar";
import { ask } from "@/components/ui/ask";
import { ResultPicture } from "@/components/chess/ResultPicture";
import { AnimationSwitch } from "@/components/fx/AnimationSwitch";
import { SoundTool } from "@/components/audio/SoundSettings";
import { PlayShareSheet } from "@/components/social/PlayShareSheet";
import { LookSheet } from "@/components/looks/LookSheet";
import { StillBoard } from "@/components/looks/SampleBoard";
import { VariantLooks } from "@/looks/context";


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

/** `waiting`: the first look at how the game works is still open. */
function Play({ design, name, setup, board3d, waiting, guide }: { design: Design; name: string; setup: ChessSetup; board3d?: string; waiting: boolean; guide: ReactNode }) {
  const [humanColor, setHumanColor] = useState<Color>(() => drawColor(setup.color));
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
    if (setup.color === "random") setHumanColor(drawColor("random"));
  };

  return (
    <GameView
      key={resetKey}
      humanColor={humanColor}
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
  humanColor: Color;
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

function GameView({ humanColor, difficulty, clock: clockSetting, waiting, showHints, tipsOn, design, name, guide, board3d, flipped, setHumanColor, setDifficulty, setShowHints, setTipsOn, setFlipped, onNewGame }: GVProps) {
  const navigate = useNavigate();
  const game = useGame({ humanColor, difficulty, design, clock: clockSetting, waiting });
  const {
    state, status, tryMove, tryDrop, legalFor, legalDropSquares,
    selectedDrop, setSelectedDrop,
    takeback, pendingPromotion, promotionOptions, confirmPromotion, cancelPromotion,
    aiThinking, aiThinkingSince, aiStats, nudgeAi,
    gameOver: terminal, outcome, clock, canTakeBack, resign, offerDraw, offering, canOfferDraw,
  } = game;
  const standard = !!state.standard;
  const computerColor: Color = humanColor === "w" ? "b" : "w";
  const humanTurn = state.turn === humanColor && !terminal;

  const [reviewOpen, setReviewOpen] = useState(false);
  // Normal chess has its own review, and the chat beside it.
  const [talkOpen, setTalkOpen] = useState(false);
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

  // History navigation: viewIndex = number of moves to show (0..history.length).
  // When equal to history.length the live state is shown.
  const [viewIndex, setViewIndex] = useState<number>(state.history.length);
  useEffect(() => {
    // Snap to latest whenever a new move is played.
    setViewIndex(state.history.length);
  }, [state.history.length]);

  const displayedState = useMemo(() => {
    if (viewIndex >= state.history.length) return state;
    return replayMoves(state.history.slice(0, viewIndex), initialStateFromDesign(design));
  }, [viewIndex, state, design]);
  const viewingPast = viewIndex < state.history.length;

  const handleSelectionChange = useCallback((sq: Square | null) => {
    setSelectedSquare(sq);
  }, []);

  const selectedPiece = selectedSquare ? displayedState.board[selectedSquare.r][selectedSquare.c] : null;
  const selectedDef = selectedPiece ? displayedState.registry[selectedPiece.id] : null;
  const hasJuggernaut = useMemo(() => {
    for (const row of displayedState.board) {
      for (const cell of row) {
        if (cell && displayedState.registry[cell.id]?.special === "juggernaut") return true;
      }
    }
    return false;
  }, [displayedState.board, displayedState.registry]);
  const selectedDescription = useMemo(() => {
    if (!selectedDef) return "";
    let d = selectedDef.description ?? "";
    if (selectedDef.id === "K" && hasJuggernaut) {
      d += " JUGGERNAUT CASTLE: instead of castling with a rook, the King may jump 3 squares sideways toward an un-moved Juggernaut pair on its back rank; the Juggernaut then slides into the two squares the King crossed, landing right next to him on the other side. Same safety rules as normal castling — the King cannot be in check, may not pass through or land on an attacked square, neither the King nor the Juggernaut may have moved, and every square between them must be empty.";
    }
    return d;
  }, [selectedDef, hasJuggernaut]);



  const check = status.kind === "playing" ? status.check : false;
  const winner = outcome && outcome.result !== "draw" ? outcome.result : null;
  const endTitle = !outcome ? null : winner === null ? "Draw" : winner === humanColor ? "You won" : "You lost";
  const endReason = outcome ? (END_REASON_LABEL[outcome.reason] ?? "") : "";

  const statusLabel =
    endTitle
    ?? (humanTurn ? (secondStepLine(displayedState) ?? (check ? "You're in check" : "Your move"))
    : (check ? "The computer is in check" : "The computer's move"));

  // Delay the end-of-game modal so the player can see the final board.
  const [showEndModal, setShowEndModal] = useState(false);
  const [endSeen, setEndSeen] = useState(false);
  const [scenePlaying, setScenePlaying] = useState(false);
  useEffect(() => {
    if (!terminal) { setShowEndModal(false); setEndSeen(false); return; }
    if (scenePlaying) return; // the 3D board is still showing how it ended
    const t = setTimeout(() => { setShowEndModal(true); setEndSeen(true); }, 2200);
    return () => clearTimeout(t);
  }, [terminal, scenePlaying]);

  // Home remembers what was played here.
  const started = state.history.length > 0;
  useEffect(() => { if (started) notePlaying(); }, [started]);
  useEffect(() => { if (terminal && started) noteFinished(); }, [terminal, started]);

  // One thing to ask at the end, or nothing. A player's first game gets its own
  // reminder. After a full game, not one they gave up on, ask about email now and then.
  const [askEmail, setAskEmail] = useState<EmailAskAudience | null>(null);
  const [firstGame, setFirstGame] = useState<Progress | null>(null);
  useEffect(() => {
    setAskEmail(null);
    setFirstGame(null);
    if (!terminal || !started) return;
    let cancelled = false;
    (async () => {
      const progress = await myProgress().catch(() => null);
      if (cancelled) return;
      if (reminderFits("first-game", progress)) return setFirstGame(progress);
      if (outcome?.reason === "resign") return;
      const who = await emailAskAudience();
      if (!cancelled) setAskEmail(who);
    })().catch(() => {});
    return () => { cancelled = true; };
  }, [terminal, started, outcome?.reason]);

  // Persist the finished solo game once (if the user is signed in).
  const recordSoloFn = useServerFn(recordSoloGame);
  const [savedKey, setSavedKey] = useState<string | null>(null);
  useEffect(() => {
    if (!outcome || state.history.length === 0) return;
    const { result, reason } = outcome;
    const key = `${state.history.length}:${reason}:${result}`;
    if (savedKey === key) return;
    setSavedKey(key);
    (async () => {
      try {
        const { data: auth } = await supabase.auth.getUser();
        if (!auth.user) return;
        await recordSoloFn({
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
      } catch {
        // Non-fatal; the player can still review the game.
      }
    })();
  }, [outcome, standard, name, state.history, design, difficulty, humanColor, recordSoloFn, savedKey]);

  const dropTargets = selectedDrop ? legalDropSquares(selectedDrop) : [];
  const hasReserves = Object.values(state.reserves.w).some((n) => n > 0) ||
                      Object.values(state.reserves.b).some((n) => n > 0);

  useMusic();
  const underWay = state.history.length > 0 && !terminal;
  // A game against the computer isn't saved, so ask before any way out of it,
  // the phone's own back button included.
  useBlocker({
    disabled: !underWay,
    enableBeforeUnload: false,
    shouldBlockFn: async () =>
      !(await ask({ title: "Leave this game?", line: "It isn't saved, so you'd start over.", yes: "Leave", no: "Keep playing", danger: true })),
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
    if (await ask({ title: "Resign this game?", line: "The computer gets the win.", yes: "Resign", no: "Keep playing", danger: true })) resign();
  };

  return (
    <div className="flex min-h-dvh flex-col pb-[calc(3.5rem+env(safe-area-inset-bottom))] text-foreground">
      <PageBar title={name} note={<span className="text-foreground">{statusLabel}</span>} back="/lobby">
        <PlayShareSheet design={design} />
      </PageBar>

      <main className="relative flex flex-1 flex-col items-center gap-3 p-3 sm:justify-center">
        {hasReserves && (
          <ReservesPanel
            state={displayedState}
            color={state.turn === humanColor ? humanColor : (humanColor === "w" ? "b" : "w")}
            selectedDrop={selectedDrop}
            onSelectDrop={setSelectedDrop}
            disabled={viewingPast || state.turn !== humanColor || terminal}
          />
        )}
        {(standard || clock) && (
          <PlayerStrip
            name="Computer"
            note={levelName(difficulty)}
            isTurn={!terminal && !humanTurn}
            running={!!clock?.since && clock.side === computerColor}
            timeLeft={clock ? () => timeLeft(clock, computerColor, Date.now()) : undefined}
          />
        )}
        <GameBoard
          standard={standard}
          game={board3d}
          hurry={!!clockSetting}
          ending={outcome}
          onBusy={setScenePlaying}
          state={displayedState}
          humanColor={humanColor}
          flipped={flipped}
          legalFor={legalFor}
          onMove={(f, t) => {
            if (viewingPast) return false;
            return tryMove(f, t);
          }}
          dropPiece={selectedDrop}
          dropTargets={dropTargets}
          onDrop={(id, to) => viewingPast ? false : tryDrop(id, to)}
          disabled={viewingPast || terminal}
          onSelectionChange={handleSelectionChange}
          allowEnemyInspect={enemyInspect}
          showHints={showHints}
        />

        {(standard || clock) && (
          <PlayerStrip
            name="You"
            isTurn={humanTurn}
            running={!!clock?.since && clock.side === humanColor}
            timeLeft={clock ? () => timeLeft(clock, humanColor, Date.now()) : undefined}
          />
        )}
        {standard && (
          <GameActions
            over={terminal}
            onTakeBack={canTakeBack ? takeback : undefined}
            hideTakeBack={!!clockSetting}
            canOfferDraw={canOfferDraw}
            offering={offering}
            onOfferDraw={offerDraw}
            onResign={resign}
          />
        )}

        {!standard && !terminal && (
          <div className="flex w-full board-width gap-2">
            {!clockSetting && <Button variant="outline" className="flex-1" onClick={takeback} disabled={!canTakeBack || viewingPast}><Undo /> Take back</Button>}
            <Button variant="outline" className="flex-1" onClick={handleResign}><Flag /> Resign</Button>
          </div>
        )}

        {terminal && !showEndModal && endSeen && (
          <div className="flex w-full board-width gap-2">
            <Button className="flex-1" onClick={handleNewGame}><RefreshCw /> New game</Button>
            <Button variant="outline" className="flex-1" onClick={() => setReviewOpen(true)}><Brain /> Review</Button>
          </div>
        )}

        {/* History scrubber */}
        {state.history.length > 0 && (
          <div className="flex items-center gap-1 text-sm text-muted-foreground">
            <Button variant="ghost" size="icon" aria-label="Jump to start"
              onClick={() => setViewIndex(0)} disabled={viewIndex === 0}>
              <ChevronsLeft />
            </Button>
            <Button variant="ghost" size="icon" aria-label="Step back"
              onClick={() => setViewIndex((i) => Math.max(0, i - 1))} disabled={viewIndex === 0}>
              <ChevronLeft />
            </Button>
            <span className="tabular-nums min-w-[5rem] text-center">
              {viewingPast ? `Move ${viewIndex} of ${state.history.length}` : `Move ${state.history.length}`}
            </span>
            <Button variant="ghost" size="icon" aria-label="Step forward"
              onClick={() => setViewIndex((i) => Math.min(state.history.length, i + 1))}
              disabled={!viewingPast}>
              <ChevronRight />
            </Button>
            <Button variant="ghost" size="icon" aria-label="Jump to latest"
              onClick={() => setViewIndex(state.history.length)} disabled={!viewingPast}>
              <ChevronsRight />
            </Button>
          </div>
        )}

        <Graveyard state={displayedState} humanColor={humanColor} />
        {board3d && <BetaNote />}





        {tipsOn && (
          <div
            className="w-full board-width prism-panel overflow-y-auto rounded-xl border px-3 py-2 text-sm"
            style={{ minHeight: "9rem", maxHeight: "20rem" }}
          >
            {selectedDef && selectedPiece ? (
              <div className="flex items-start gap-3">
                <div className="shrink-0 flex flex-col items-center gap-2">
                  <div className="flex h-10 w-10 items-center justify-center rounded-md bg-piece-tile">
                    <PieceById id={selectedPiece.id} color={selectedPiece.color} def={selectedDef} className="h-7 w-7" />
                  </div>
                  {PIECE_LIBRARY[selectedPiece.id]
                    ? <MoveDiagram id={selectedPiece.id as PieceId} color={selectedPiece.color} maxSize={130} />
                    : <div className="w-[130px]"><PieceReachPreview def={selectedDef} size={9} /></div>}
                </div>
                <div className="flex-1 min-w-0">
                  <h2 className="title-card">{selectedPiece.color === "w" ? "White" : "Black"} {selectedDef.name}</h2>
                  <HowItMoves def={selectedDef} />
                  <p className="mt-1 text-sm leading-snug text-muted-foreground">
                    {selectedDescription}
                  </p>
                </div>
              </div>
            ) : (
              <div className="flex h-full flex-col items-center justify-center gap-3 py-6 text-sm text-muted-foreground">
                Tap a piece to see how it moves.
                {!standard && guide}
              </div>
            )}
          </div>
        )}


      </main>

      {terminal && showEndModal && !reviewOpen && !talkOpen && overlayHost && createPortal(
        <div
          className="fixed inset-0 z-[2147483647] flex items-center justify-center bg-background/80 backdrop-blur-sm p-4 pointer-events-auto touch-none"
          role="presentation"
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => e.stopPropagation()}
          onTouchMove={(e) => e.preventDefault()}
        >
          <div role="dialog" aria-modal="true" aria-labelledby="game-over" className={`flex max-h-full w-full max-w-sm flex-col rounded-xl border bg-popover text-center text-popover-foreground shadow-2xl ${winner === humanColor ? "prism-edge" : ""}`}>
            {/* On a short screen this part scrolls, and the buttons below stay in reach. */}
            <div className="min-h-0 flex-1 touch-pan-y overflow-y-auto overscroll-contain rounded-t-xl" onTouchMove={(e) => e.stopPropagation()}>
            <ResultPicture outcome={winner === null ? "draw" : winner === humanColor ? "win" : "loss"} className="rounded-t-xl object-cover [@media(max-height:30rem)]:h-20" />
            <div className="space-y-3 p-5 pb-3">
              <div>
                <h2 id="game-over" className="font-display text-2xl font-bold">{statusLabel}</h2>
                {endReason && <p className="text-sm text-muted-foreground first-letter:uppercase">{endReason}</p>}
              </div>
              {firstGame && <FirstGame progress={firstGame} onClose={() => { setFirstGame(null); void closeReminder("first-game"); }} />}
              {askEmail && (
                <div className="rounded-lg border p-3">
                  <EmailAsk audience={askEmail} onClose={() => setAskEmail(null)} />
                </div>
              )}
            </div>
            </div>
              <div className="grid shrink-0 grid-cols-2 gap-2 px-5 pb-5">
                <Button className="col-span-2" autoFocus onClick={handleNewGame}><RefreshCw /> New game</Button>
                <Button className={standard ? "" : "col-span-2"} onClick={() => setReviewOpen(true)} variant="secondary">
                  <Brain /> {standard ? "Review" : "Review with AI"}
                </Button>
                {standard && (
                  <Button onClick={() => setTalkOpen(true)} variant="secondary">
                    <MessagesSquare /> Talk it over
                  </Button>
                )}
                <Button variant="outline" onClick={() => setShowEndModal(false)}>See the board</Button>
                <Button variant="outline" onClick={handleQuit}>Leave</Button>
              </div>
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
          names={{ [humanColor]: "You", [computerColor]: `Computer, ${levelName(difficulty)}` } as Record<Color, string>}
          result={`${statusLabel} ${endReason}`.trim()}
          onTalk={() => { setReviewOpen(false); setTalkOpen(true); }}
        />
      )}

      <PostGameAnalysis
        open={standard ? talkOpen && terminal : reviewOpen}
        onOpenChange={standard ? setTalkOpen : setReviewOpen}
        normalChess={standard}
        state={state}
        design={design}
        humanColor={humanColor}
        aiColor={humanColor === "w" ? "b" : "w"}
        difficulty={difficulty}
        outcome={
          !terminal ? "unknown"
          : winner == null ? "draw"
          : winner === humanColor ? "aiLost"
          : "aiWon"
        }
        designName={name}
      />

      <GameTools>
        <BoardTool standard={standard} game={board3d} />
        <GameTool icon={Info} label="Tips" on={tipsOn} onClick={() => setTipsOn(!tipsOn)} />
        <Sheet>
          <SheetTrigger asChild><GameTool icon={ScrollText} label="Moves" /></SheetTrigger>
          <SheetContent className="overflow-y-auto">
            <SheetHeader><SheetTitle>Moves</SheetTitle></SheetHeader>
            <div className="mt-4 space-y-3">
              <MoveHistory state={state} bare />
              <Captured state={state} />
            </div>
          </SheetContent>
        </Sheet>
        <LookSheet
          art={design.art}
          rows={design.rows}
          cols={design.cols}
          board={<StillBoard state={displayedState} flipped={flipped} />}
          trigger={<GameTool icon={Palette} label="Looks" />}
        />
        <SoundTool />
        <Sheet>
          <SheetTrigger asChild><GameTool icon={Settings2} label="Options" /></SheetTrigger>
          <SheetContent className="overflow-y-auto">
            <SheetHeader><SheetTitle>Options</SheetTitle></SheetHeader>
            <div className="mt-4 space-y-4">
              <div className="grid grid-cols-2 gap-2">
                <SheetClose asChild><Button variant="outline" onClick={handleNewGame}><RefreshCw /> New game</Button></SheetClose>
                <SheetClose asChild><Button variant="outline" onClick={() => setFlipped(!flipped)}><FlipVertical2 /> Turn board</Button></SheetClose>
              </div>
              <div className="grid grid-cols-2 gap-2">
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
              </div>
              <div className="divide-y border-y">
                <Toggle id="opt-hints" label="Show where a piece can go" line="Lights up its squares when you tap it." checked={showHints} onChange={setShowHints} />
                <Toggle id="opt-inspect" label="Look at the other side's moves" line="Tap one of their pieces to see where it can go." checked={enemyInspect} onChange={setEnemyInspect} />
                <Toggle id="opt-tips" label="Piece tips" line="What the piece you tap does, under the board." checked={tipsOn} onChange={setTipsOn} />
                <AnimationSwitch />
              </div>
              {guide && <div className="grid">{guide}</div>}
              <Button variant="ghost" className="w-full" onClick={handleQuit}><DoorOpen /> Leave the game</Button>
            </div>
          </SheetContent>
        </Sheet>
      </GameTools>

      <PromotionDialog
        open={!!pendingPromotion}
        color={humanColor}
        options={promotionOptions}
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

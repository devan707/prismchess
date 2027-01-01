import { ask } from "@/components/ui/ask";
import { useEffect, useMemo, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import ReactMarkdown from "react-markdown";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Brain, ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight, Loader2, RotateCcw, Send, Sparkles, ChevronDown } from "@/components/icons";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Board } from "@/components/chess/Board";
import { analyzeGame, fmtMove } from "@/lib/api/analyze-game.functions";
import { lookBackOnce } from "@/game/ai/ask-look-back";
import { forgetTraining, learnedFor } from "@/game/ai/training";
import { askStockfish } from "@/game/chess/look-back";
import { factsInWords, piecesInWords, plainReview } from "@/game/ai/coach-facts";
import type { LookBack, Moment } from "@/game/ai/look-back";
import { loadPlaybook, resetPlaybook, type Playbook } from "@/game/ai/playbook";
import { usePaid } from "@/components/pieces/maker/Paid";
import { forgetMyOpponent } from "@/lib/opponent.functions";
import { SHARDS, type Chest } from "@/lib/shards";
import { BoardMarks } from "@/components/chess/review/BoardMarks";
import { initialStateFromDesign, replayMoves } from "@/game/rules";
import { loadCurrentMeta } from "@/game/design";
import type { Color, Design, Difficulty, GameState, MoveTarget, Square } from "@/game/types";

type Turn = { role: "user" | "assistant"; content: string };

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  state: GameState;
  design: Design;
  aiColor: Color;
  humanColor: Color;
  difficulty: Difficulty;
  outcome: "aiWon" | "aiLost" | "draw" | "unknown";
  designName: string;
  /** Normal chess: talk about the game, with nothing for the computer to learn. */
  normalChess?: boolean;
}

export function PostGameAnalysis({ open, onOpenChange, state, design, aiColor, humanColor, difficulty, outcome, designName, normalChess = false }: Props) {
  const variantId = useMemo(() => (typeof window !== "undefined" ? loadCurrentMeta()?.id : undefined), []);
  const [turns, setTurns] = useState<Turn[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [playbook, setPlaybookState] = useState<Playbook>(() => loadPlaybook(variantId));
  const [error, setError] = useState<string | null>(null);
  // viewIndex: number of moves applied. 0 = starting position, history.length = final position.
  const [viewIndex, setViewIndex] = useState<number>(state.history.length);
  const [look, setLook] = useState<LookBack | null>(null);
  const [part, setPart] = useState(0);
  /** The moment whose better move is drawn on the board. */
  const [better, setBetter] = useState<Moment | null>(null);
  const initRef = useRef(false);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const runAnalyze = useServerFn(analyzeGame);

  const moves = useMemo(
    () => state.history.map((m, i) => fmtMove(m, state.cols, i + 1, state.registry)),
    [state.history, state.cols, state.registry],
  );
  const displayed = useMemo(() => {
    if (viewIndex >= state.history.length) return state;
    return replayMoves(state.history.slice(0, viewIndex), initialStateFromDesign(design));
  }, [viewIndex, state, design]);

  const currentMoveLabel = viewIndex > 0 ? moves[viewIndex - 1] : null;

  const go = (i: number) => {
    setViewIndex(Math.max(0, Math.min(state.history.length, i)));
    setBetter(null);
  };
  const show = (m: Moment, betterMove: boolean) => {
    // The better move is drawn on the board as it stood before the real one.
    setViewIndex(betterMove ? m.ply : m.ply + 1);
    setBetter(betterMove ? m : null);
  };
  const howItEnded =
    outcome === "aiWon" ? `The computer (${aiColor === "w" ? "White" : "Black"}) won.`
    : outcome === "aiLost" ? `The player (${humanColor === "w" ? "White" : "Black"}) won.`
    : outcome === "draw" ? "A draw." : "The game wasn't finished.";

  const runReview = async (found: LookBack, onChest: (c: Chest) => void, userMessage?: string) => {
    setError(null);
    setLoading(true);
    try {
      const result = await runAnalyze({
        data: {
          design: { name: designName.slice(0, 120), rows: state.rows, cols: state.cols, pieces: piecesInWords(state).slice(0, 12000) },
          aiSide: aiColor,
          aiDifficulty: difficulty,
          facts: factsInWords(found, state, howItEnded).slice(0, 8000),
          outcome,
          moves: moves.slice(-400),
          priorTurns: turns.slice(-20).map((t) => ({ ...t, content: t.content.slice(0, 4000) })),
          userMessage,
        },
      });
      if (result.chest) onChest(result.chest);
      if (!result.ok) {
        setError(result.error);
        // Their words are still there to send again.
        if (userMessage) setInput((now) => now || userMessage.replace(/^\[Viewing [^\]]*\]\n/, ""));
        return;
      }
      setTurns((prev) => [
        ...prev,
        ...(userMessage ? [{ role: "user" as const, content: userMessage }] : []),
        { role: "assistant" as const, content: result.analysis },
      ]);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  };

  // When it opens, the computer looks back over the game. That runs on this device and is free. The
  // coach explains what it found when the player asks for it.
  useEffect(() => {
    if (!open) { initRef.current = false; return; }
    if (initRef.current) return;
    initRef.current = true;
    const stop = new AbortController();
    setTurns([]);
    setError(null);
    setLook(null);
    setPart(0);
    setBetter(null);
    // Start at the final position so the player sees how it ended.
    setViewIndex(state.history.length);
    const loser = outcome === "aiWon" ? humanColor : outcome === "aiLost" ? aiColor : null;
    const looking = { loser, signal: stop.signal, onProgress: (p: number) => { if (!stop.signal.aborted) setPart(p); } };
    (normalChess ? askStockfish(state.history, looking) : lookBackOnce(design, state.history, looking))
      .then((found) => {
        if (stop.signal.aborted) return;
        setLook(found);
        if (found.turning) show(found.turning, false);
      })
      .catch(() => { if (!stop.signal.aborted) setError("The computer couldn't look back over this game. You can still step through it."); });
    return () => { stop.abort(); initRef.current = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [turns, loading]);

  const onSend = async (onChest: (c: Chest) => void) => {
    const text = input.trim();
    if (!text || loading || !look) return;
    // Tag feedback with the move the user is currently viewing so the coach knows what they mean.
    const tagged = currentMoveLabel
      ? `[Viewing move ${viewIndex}: ${currentMoveLabel}]\n${text}`
      : text;
    setInput("");
    await runReview(look, onChest, tagged);
  };

  const forgetMine = useServerFn(forgetMyOpponent);
  const onReset = async () => {
    if (!(await ask({ title: "Make the computer forget?", line: `It drops what it learned about ${designName}, from chats, practice and lost games. This can't be undone.`, yes: "Forget it", danger: true }))) return;
    if (variantId) { forgetTraining(variantId); void forgetMine({ data: { game: variantId } }).catch(() => {}); }
    const fresh = resetPlaybook(variantId);
    setPlaybookState(fresh);
  };

  const trained = variantId && open ? learnedFor(variantId, design) : null;
  const total = state.history.length;
  const noopMove = (_f: Square, _t: Square) => false;
  const noLegal = (_sq: Square | null): MoveTarget[] => [];

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-5xl w-[95vw] h-[92dvh] md:h-auto max-h-[92dvh] flex flex-col gap-0 p-0">
        <DialogHeader className="border-b py-2 pl-4 pr-12">
          <div className="flex items-center gap-2 flex-wrap">
            <DialogTitle className="flex items-center gap-2 mr-auto text-base">
              <Brain className="h-4 w-4" /> {normalChess ? "Talk about this game" : "Looking back"}
            </DialogTitle>
            {!normalChess && <Popover>
              <PopoverTrigger asChild>
                <Button size="sm" variant="outline" className="h-6 px-2 text-[11px]">
                  <Sparkles className="h-3 w-3 mr-1" />
                  What it learned
                  <ChevronDown className="h-3 w-3 ml-1" />
                </Button>
              </PopoverTrigger>
              <PopoverContent align="end" className="w-80 max-h-[60vh] overflow-y-auto">
                <div className="flex flex-wrap gap-1.5 text-xs">
                  <Badge variant="secondary">caution ×{playbook.cautionMultiplier.toFixed(2)}</Badge>
                  <Badge variant="secondary">aggression {playbook.aggressionBonus >= 0 ? "+" : ""}{Math.round(playbook.aggressionBonus)}</Badge>
                  <Badge variant="secondary">{playbook.gamesReviewed} games reviewed</Badge>
                  {trained?.learned && <Badge variant="secondary">trained for this game</Badge>}
                  {!!trained?.losses && <Badge variant="secondary">better moves from {trained.losses} lost {trained.losses === 1 ? "game" : "games"}</Badge>}
                  {Object.entries(playbook.pieceValueMultipliers).map(([id, m]) => (
                    <Badge key={`pv-${id}`} variant="secondary" title="Piece value multiplier the engine applies next game">
                      {state.registry[id]?.name ?? id} ×{m.toFixed(2)}
                    </Badge>
                  ))}
                  {Object.entries(playbook.squareDefenseBonuses).map(([sq, w]) => (
                    <Badge key={`sq-${sq}`} variant={w >= 0 ? "default" : "destructive"} title="Square the engine actively fights to control next game">
                      {sq} {w >= 0 ? "+" : ""}{Math.round(w)}
                    </Badge>
                  ))}
                </div>
                <Button size="sm" variant="ghost" className="mt-3 w-full h-7 px-2 text-xs" onClick={onReset} title={`Wipe the AI's learned lessons for ${designName}`}>
                  <RotateCcw className="h-3 w-3 mr-1" /> Reset AI memory for {designName}
                </Button>
              </PopoverContent>
            </Popover>}
          </div>
        </DialogHeader>

        <div className="flex-1 min-h-0 grid grid-rows-[auto_minmax(0,1fr)] md:grid-rows-[minmax(0,1fr)] md:grid-cols-[minmax(260px,360px)_1fr] gap-0 overflow-hidden">
          {/* Replay panel */}
          <div className="border-b md:border-b-0 md:border-r p-2 md:p-3 flex flex-col gap-1 md:gap-2 min-h-0 overflow-y-auto">
            <div className="text-xs font-semibold text-muted-foreground">
              {viewIndex === 0
                ? "Starting position"
                : `Move ${viewIndex} of ${total}${currentMoveLabel ? `: ${currentMoveLabel.replace(/^\d+\. /, "")}` : ""}`}
            </div>
            <div className="relative mx-auto w-full max-w-[min(320px,30svh)] md:max-w-[320px]">
              <Board
                state={displayed}
                humanColor={humanColor}
                flipped={false}
                quiet
                legalFor={noLegal}
                onMove={noopMove}
                disabled
              />
              {better?.better.from && (
                <BoardMarks side={humanColor} rows={state.rows} cols={state.cols} arrow={{ from: better.better.from, to: better.better.to }} />
              )}
            </div>
            <div className="flex items-center justify-center gap-1">
              <Button variant="ghost" size="icon" aria-label="Jump to start"
                onClick={() => go(0)} disabled={viewIndex === 0}>
                <ChevronsLeft className="h-4 w-4" />
              </Button>
              <Button variant="ghost" size="icon" aria-label="Previous move"
                onClick={() => go(viewIndex - 1)} disabled={viewIndex === 0}>
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <span className="tabular-nums text-xs min-w-[4.5rem] text-center">{viewIndex} / {total}</span>
              <Button variant="ghost" size="icon" aria-label="Next move"
                onClick={() => go(viewIndex + 1)} disabled={viewIndex >= total}>
                <ChevronRight className="h-4 w-4" />
              </Button>
              <Button variant="ghost" size="icon" aria-label="Jump to end"
                onClick={() => go(total)} disabled={viewIndex >= total}>
                <ChevronsRight className="h-4 w-4" />
              </Button>
            </div>
            <p className="hidden text-[11px] text-muted-foreground text-center px-1 md:block">
              {better ? "The arrow is the better move." : "Ask about the move shown here."}
            </p>
          </div>

          {/* Conversation panel */}
          <div className="flex flex-col min-h-0">
            <div ref={scrollRef} className="flex-1 overflow-y-auto px-4 py-3 md:px-5 md:py-4 space-y-3">
              {!look && !error && (
                <div className="space-y-1.5" role="status">
                  <p className="text-sm text-muted-foreground">Looking back over the game</p>
                  <div className="h-1.5 overflow-hidden rounded-full bg-muted">
                    <div className="h-full bg-primary transition-[width]" style={{ width: `${Math.round(part * 100)}%` }} />
                  </div>
                </div>
              )}
              {look && (
                <div className="space-y-3 rounded-lg border bg-muted/40 p-3">
                  <div className="prose prose-sm dark:prose-invert max-w-none text-sm">
                    <ReactMarkdown>{plainReview(look, state, humanColor)}</ReactMarkdown>
                  </div>
                  {look.moments.length > 0 && (
                    <div className="flex flex-wrap gap-2">
                      {[look.turning, ...look.moments.filter((m) => m !== look.turning)]
                        .filter((m): m is Moment => !!m)
                        .slice(0, 4)
                        .map((m) => (
                          <Button
                            key={m.ply}
                            size="sm"
                            variant={better === m ? "default" : "outline"}
                            className="h-9"
                            aria-pressed={better === m}
                            onClick={() => show(m, better !== m)}
                          >
                            {better === m ? `Back to move ${m.ply + 1}` : `Better move ${m.ply + 1}`}
                          </Button>
                        ))}
                    </div>
                  )}
                  {!normalChess && outcome === "aiLost" && total > 5 && (
                    <p className="text-sm">The computer went over this loss too. It keeps the better moves it found, for the next time you play it this way.</p>
                  )}
                  <p className="text-[11px] text-muted-foreground">Worked out by the computer, looking ahead from every move. Chances are its estimate.</p>
                </div>
              )}
              {turns.map((t, i) => (
                <div key={i} className={t.role === "user" ? "flex justify-end" : ""}>
                  {t.role === "user" ? (
                    <div className="max-w-[85%] rounded-lg bg-primary text-primary-foreground px-3 py-2 text-sm whitespace-pre-wrap">
                      {t.content}
                    </div>
                  ) : (
                    <div className="prose prose-sm dark:prose-invert max-w-none text-sm">
                      <ReactMarkdown>{t.content}</ReactMarkdown>
                    </div>
                  )}
                </div>
              ))}
              {loading && (
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <Loader2 className="h-4 w-4 animate-spin" /> Thinking…
                </div>
              )}
              {error && (
                <div className={look ? "text-sm text-muted-foreground" : "text-sm text-destructive bg-destructive/10 rounded-md px-3 py-2"}>{error}</div>
              )}
              {!normalChess && playbook.lessons.length > 0 && (
                <details className="mt-4 rounded-md border bg-muted/40">
                  <summary className="cursor-pointer px-3 py-2 text-xs font-semibold">Lessons from earlier games ({playbook.lessons.length})</summary>
                  <ul className="px-5 py-2 list-disc text-xs space-y-1">
                    {playbook.lessons.map((l, i) => <li key={i}>{l}</li>)}
                  </ul>
                </details>
              )}
            </div>

            {open && look && (
              <CoachBar
                input={input}
                onInput={setInput}
                loading={loading}
                begun={turns.length > 0}
                hint={currentMoveLabel ? `Ask about move ${viewIndex}, or the whole game` : "Ask about the game, like 'Why was that better?'"}
                onStart={(onChest) => void runReview(look, onChest)}
                onSend={(onChest) => void onSend(onChest)}
              />
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

/** The coach talks when he's asked, and each answer takes a few shards. What the computer found itself is free. */
function CoachBar({ input, onInput, loading, begun, hint, onStart, onSend }: {
  input: string; onInput: (text: string) => void; loading: boolean; begun: boolean; hint: string;
  onStart: (onChest: (c: Chest) => void) => void; onSend: (onChest: (c: Chest) => void) => void;
}) {
  const paid = usePaid(SHARDS.coach, "The coach can talk your games through with you.");
  const send = () => { if (input.trim() && !loading && !paid.short && paid.begin()) onSend(paid.setChest); };
  return (
    <div className="space-y-2 border-t p-3">
      {!begun && (
        <Button type="button" variant="outline" className="h-11 w-full" disabled={loading || paid.short} onClick={() => { if (paid.begin()) onStart(paid.setChest); }}>
          <Brain className="h-4 w-4" /> Have the coach talk me through it
        </Button>
      )}
      <div className="flex items-end gap-2">
        <Textarea
          value={input}
          onChange={(e) => onInput(e.target.value)}
          aria-label="Ask the coach"
          placeholder={hint}
          className="min-h-[60px] max-h-32 resize-none text-sm"
          onKeyDown={(e) => {
            if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) { e.preventDefault(); send(); }
          }}
          disabled={loading}
        />
        <Button onClick={send} disabled={loading || !input.trim() || paid.short} size="icon" className="h-11 w-11" aria-label="Ask">
          {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
        </Button>
      </div>
      {paid.note && <p className="text-xs tabular-nums text-muted-foreground">{paid.note}</p>}
      {paid.more}
      {paid.sheet}
    </div>
  );
}

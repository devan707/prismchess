import { useEffect, useMemo, useState, type ReactNode } from "react";
import { canonical } from "@/lib/share";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";
import { PieceById } from "@/components/chess/PieceGlyph";
import { DesignerBoard } from "@/components/designer/DesignerBoard";
import { openWhereMade } from "@/components/designer/openWhereMade";
import { useKeepGame } from "@/components/designer/useKeepGame";
import { ChevronRight, Images, Play, Share2, Wand2, X, Zap } from "@/components/icons";
import { DoBoard } from "@/components/learn/DoBoard";
import { GameLesson } from "@/components/learn/GameLesson";
import { BIG, LessonFrame, TAP } from "@/components/learn/LessonFrame";
import { LookPickerDialog, sampleDef } from "@/components/looks/LookPicker";
import { AlsoLike } from "@/components/pieces/AlsoLike";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { BUILTIN_GAMES, loadSavedGames, tutorialForBuiltin, type SavedGame } from "@/game/library";
import { lessonFor, lessonMove, lessonState } from "@/game/lessons";
import { buildRegistry, PIECE_LIBRARY } from "@/game/pieces";
import { STANDARD_ID } from "@/game/standard";
import { describeGame, NORMAL_MOVES } from "@/game/templates";
import type { ChessSetup } from "@/lib/chess-setup";
import {
  FIRST_LOOKS, firstBoard, firstGame, gameNameOf, loadFirstPiece, newFirstPiece, pieceDef, pieceName, saveFirstPiece, skipLessons, type FirstPiece,
} from "@/lib/first-piece";
import { keepFirstPiece } from "@/lib/keep-first-piece";
import { did } from "@/lib/levels";
import { rememberMade } from "@/lib/make-draft";
import { putOnBoard, startOf } from "@/lib/playable";
import { savedAsMine } from "@/lib/share-ask";
import { openShareMine } from "@/lib/social-store";
import { markTutorialSeen } from "@/lib/tutorial-state";
import { LIBRARY } from "@/looks/catalog";
import { VariantLooks } from "@/looks/context";
import type { PieceLook } from "@/looks/types";

/** `game`: the short lesson of one of our games. `again`: the first three lessons from the start.
 *  `step`: which of them is showing, so the phone's back button goes to the one before.
 *  `from`: the page they came from. */
export const Route = createFileRoute("/learn")({
  validateSearch: (s: Record<string, unknown>): { game?: string; again?: boolean; step?: number; from?: "create" } => ({
    ...(typeof s.game === "string" ? { game: s.game } : {}),
    ...(s.from === "create" ? { from: "create" as const } : {}),
    ...([1, 2, 3, 4].includes(Number(s.step)) ? { step: Number(s.step) } : {}),
    ...(s.again === true || s.again === "true" ? { again: true } : {}),
  }),
  head: () => ({
    links: canonical("/learn"),
    meta: [
      { title: "Make your first piece · Prism Chess" },
      { name: "description", content: "Three short lessons: give a chess piece a new move, make it yours, then play a game with it." },
    ],
  }),
  component: LearnPage,
});

function LearnPage() {
  const { game, again, step, from } = Route.useSearch();
  const navigate = useNavigate();
  const ours = game ? BUILTIN_GAMES.find((g) => g.id === game) : undefined;
  const lessons = ours && lessonFor(`builtin:${ours.id}`);
  if (ours && lessons) {
    const id = `builtin:${ours.id}`;
    const design = ours.build();
    return (
      <VariantLooks art={design.art}>
        <GameLesson id={id} name={ours.name} design={design} guide={tutorialForBuiltin(ours)} lessons={lessons}
          onStart={() => { markTutorialSeen(id); void navigate(startOf(id)); }} />
      </VariantLooks>
    );
  }
  return <FirstPieceLessons again={!!again} step={step} from={from} />;
}

/** Easy and without a clock: this game is to see the new piece move. */
const FIRST_SETUP: ChessSetup = { opponent: "computer", level: "easy", color: "w", minutes: null, increment: 0 };

function FirstPieceLessons({ again, step, from }: { again: boolean; step?: number; from?: "create" }) {
  const navigate = useNavigate();
  const [piece, setPiece] = useState<FirstPiece | null>(null);
  const [saved, setSaved] = useState<SavedGame | null>(null);

  // What this device knows, once the page is there.
  useEffect(() => {
    const there = again ? null : loadFirstPiece();
    // Back from the piece builder, after skipping the lessons: past them, not into them again.
    if (there?.skipped && step) return void navigate({ to: from ? "/create" : "/", replace: true });
    const game = there?.step === 4 ? loadSavedGames().find((g) => g.id === there.savedId) : undefined;
    setSaved(game ?? null);
    // A game they deleted since can't be shown again.
    const now = there && (there.step < 4 || game) ? { ...there, skipped: undefined } : newFirstPiece();
    setPiece(now);
    if (again || there?.skipped) saveFirstPiece(now);
    // Back on what they made from one of the lessons before it: there is nothing left to do there.
    if (now.step === 4 && step && step < 4) void navigate({ to: "/", replace: true });
    else if (again || !step) void navigate({ to: "/learn", search: { step: now.step, from }, replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [again]);
  const showing = piece?.step === 4 ? 4 : Math.min(step ?? 1, piece?.step ?? 1);
  useEffect(() => { window.scrollTo(0, 0); }, [showing]);

  const change = (patch: Partial<FirstPiece>) => {
    if (!piece) return;
    const next = { ...piece, ...patch };
    setPiece(next);
    saveFirstPiece(next);
  };
  const go = (to: 1 | 2 | 3) => {
    if (piece && to > piece.step) change({ step: to });
    void navigate({ to: "/learn", search: { step: to, from } });
  };
  // They came to make a piece, so skipping the lessons goes on to where pieces are made.
  const skip = () => {
    if (piece) skipLessons(piece);
    void navigate({ to: "/pieces/new", replace: true });
  };

  if (!piece) return <p role="status" className="py-24 text-center text-sm text-muted-foreground">Loading…</p>;
  const at = { piece, change, go, onSkip: skip };
  if (showing === 1) return <NewMove {...at} />;
  if (showing === 2) return <MakeItYours {...at} />;
  if (showing === 3) return <PlayWithIt {...at} />;
  return saved ? <Made piece={piece} game={saved} /> : null;
}

interface StepProps { piece: FirstPiece; change: (patch: Partial<FirstPiece>) => void; go: (to: 1 | 2 | 3) => void; onSkip: () => void }

function NewMove({ piece, change, go, onSkip }: StepProps) {
  const own = useMemo(() => [pieceDef(piece)], [piece]);
  const board = useMemo(() => firstBoard(piece), [piece]);
  const reaches = useMemo(() => !!lessonMove(lessonState(board, own), board), [board, own]);
  const [took, setTook] = useState(false);
  const [other, setOther] = useState(false);
  // Someone who comes back to this lesson has done it, and wants other moves.
  const [mixing, setMixing] = useState(piece.step > 1);
  const next = <Button className={TAP} onClick={() => go(2)}>Next</Button>;
  if (mixing) {
    return (
      <LessonFrame title="1. Give it a new move" at={1} of={3} onSkip={onSkip} say="Mix any moves you like." line="The dots show where it can go. Then tap Next." footer={next}>
        <DoBoard key="mix" board={board} own={own} look />
        <div className="px-1"><AlsoLike options={piece.options} onChange={(options) => change({ options })} /></div>
      </LessonFrame>
    );
  }
  return (
    <LessonFrame title="1. Give it a new move" at={1} of={3} onSkip={onSkip}
      say={took ? "It took the pawn!" : reaches ? "Now it can. Take the pawn." : "Your Knight can't reach the black pawn."}
      line={took ? "You gave a Knight a move that no Knight has." : reaches ? `${other ? "It can go there too. " : ""}Tap the glowing pawn.` : "Tap the glowing button to teach it a new move."}
      footer={took && next}>
      <DoBoard board={board} own={own} onDone={() => setTook(true)} onOther={() => setOther(true)} />
      {took ? <Button variant="ghost" className="min-h-11 px-1" onClick={() => setMixing(true)}>Or try other moves <ChevronRight /></Button>
        : reaches ? <p className="px-1 text-[0.95rem] text-muted-foreground">The new dots are the Bishop's moves.</p>
        : <Button className={`${TAP} h-16 gap-3 [&_img]:h-12 [&_img]:w-12`} onClick={() => change({ options: [...piece.options, ...structuredClone(NORMAL_MOVES.B)] })}>
            <span aria-hidden className="flex size-12 items-center justify-center rounded-md bg-piece-tile text-[2.6rem]"><PieceById id="B" color="w" def={PIECE_LIBRARY.B} /></span>
            Add the Bishop's moves
          </Button>}
    </LessonFrame>
  );
}

const lookKey = (l: PieceLook) => (l.from === "library" ? l.id : null);

function MakeItYours({ piece, change, go, onSkip }: StepProps) {
  const [all, setAll] = useState(false);
  const [kept, setKept] = useState(false);
  const now = lookKey(piece.look);
  // The look's own name, until they type one.
  const names = [...FIRST_LOOKS.map(([, n]) => n), ...Object.values(LIBRARY).map((l) => l.name)];
  const typed = piece.name !== "" && !names.includes(piece.name);
  const pick = (look: PieceLook, name?: string) => change({ look, ...(typed || !name ? {} : { name }) });
  const picked = piece.look.from !== "set" || kept || piece.step > 2;
  return (
    <LessonFrame title="2. Make it yours" at={2} of={3} onSkip={onSkip} onBack={() => go(1)}
      say={picked ? `Meet ${pieceName(piece)}.` : "Give your piece a new look."}
      line={picked ? "Tap Next, or change its name first." : "Tap one of the glowing pictures."}
      footer={picked && <Button className={TAP} onClick={() => go(3)}>Next</Button>}>
      <div className="flex items-center gap-4 px-1">
        <div aria-hidden className="flex w-24 shrink-0 justify-center rounded-lg bg-piece-tile py-1.5 text-[4.6rem]">
          <PieceById id={piece.id} color="w" def={pieceDef(piece)} />
        </div>
        {picked ? (
          <div className="min-w-0 flex-1 space-y-1.5">
            <Label htmlFor="piece-name">Name</Label>
            <Input id="piece-name" className="h-12" value={piece.name} maxLength={40} placeholder="My Knight" onChange={(e) => change({ name: e.target.value })} />
          </div>
        ) : <p className="text-[0.95rem] text-muted-foreground">It keeps the moves you gave it.</p>}
      </div>
      <div className={`grid grid-cols-4 gap-2 rounded-lg ${picked ? "" : "tap-me"}`}>
        {FIRST_LOOKS.map(([id, name]) => (
          <button key={id} type="button" aria-label={name} aria-pressed={id === now} onClick={() => pick({ from: "library", id }, name)}
            className={`flex aspect-square cursor-pointer items-center justify-center rounded-md border bg-piece-tile text-[3.4rem] transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${id === now ? "prism-edge" : "hover:border-foreground/40"}`}>
            <PieceById id="u:sample" color="w" def={sampleDef({ from: "library", id }, name)} />
          </button>
        ))}
      </div>
      <div className="flex justify-between">
        <Button variant="ghost" className="min-h-11 px-1" onClick={() => setAll(true)}>See all looks <ChevronRight /></Button>
        {!picked && <Button variant="ghost" className="min-h-11 px-1" onClick={() => setKept(true)}>Keep the Knight</Button>}
      </div>
      <LookPickerDialog open={all} onOpenChange={setAll} value={piece.look}
        onChange={(look) => { pick(look, look.from === "library" ? LIBRARY[look.id]?.name : undefined); setAll(false); }} />
    </LessonFrame>
  );
}

function PlayWithIt({ piece, change, go, onSkip }: StepProps) {
  const navigate = useNavigate();
  const keep = useKeepGame();
  const { design, base } = useMemo(() => firstGame(piece), [piece]);
  const registry = useMemo(() => buildRegistry(design.customPieces), [design]);
  const play = async () => {
    try {
      const name = gameNameOf(piece);
      const g = keep.keepHere({ name, description: describeGame({ name: "Standard chess" }, design, base) }, design);
      rememberMade(g.id, STANDARD_ID);
      change({ step: 4, savedId: g.id });
      // Back from the game shows what they made, not this lesson.
      await navigate({ to: "/learn", search: { step: 4 }, replace: true });
      startSaved(g, navigate);
      // The game doesn't wait for this. If it fails, it goes the next time they open the app.
      void keepFirstPiece().then((kept) => { if (kept) did("You made a piece"); }).catch(() => {});
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't save it.");
    }
  };
  return (
    <LessonFrame title="3. Play with it" at={3} of={3} onSkip={onSkip} onBack={() => go(2)} say="Your new piece replaces the Knights." line="Tap Play it to try it against the computer."
      footer={<><Button className={TAP} onClick={() => void play()}><Play aria-hidden /> Play it</Button><p className="text-center text-xs text-muted-foreground">The computer plays on Easy, with the same new piece.</p></>}>
      <div className="[&>.grid]:mx-auto"><DesignerBoard still design={design} registry={registry} selectedSquare={null} onSelectSquare={() => {}} /></div>
      <div className="space-y-1.5 px-1">
        <Label htmlFor="game-name">Name your game, if you like</Label>
        <Input id="game-name" className="h-12" value={piece.gameName} maxLength={80} placeholder={gameNameOf({ ...piece, gameName: "" })} onChange={(e) => change({ gameName: e.target.value })} />
      </div>
    </LessonFrame>
  );
}

function startSaved(g: SavedGame, navigate: ReturnType<typeof useNavigate>) {
  const id = `saved:${g.id}`;
  markTutorialSeen(id); // they made it, so they know how it works
  putOnBoard({ id, name: g.name, description: g.description, design: g.design, tutorial: g.tutorial, savedId: g.id }, FIRST_SETUP);
  void navigate({ to: "/play" });
}

/** After the first game: what they have now, and what else a piece can do. */
function Made({ piece, game }: { piece: FirstPiece; game: SavedGame }) {
  const navigate = useNavigate();
  // As it is now, if they changed it since.
  const def = game.design.customPieces.find((p) => p.id === piece.id) ?? game.design.customPieces[0] ?? pieceDef(piece);
  const edit = async (step: "menu" | "moves") => {
    const made = await openWhereMade(game.id, async () => ({
      name: game.name, about: game.description || undefined, design: game.design, guide: game.tutorial, savedId: game.id, sharedId: game.sharedId,
    }));
    if (made && made !== "stay") void navigate({ to: "/make", search: { ...made, piece: def.id, ...(step === "moves" ? { step } : {}) } });
  };
  return (
    <VariantLooks art={game.design.art} asMade>
      <div className="flex min-h-dvh flex-col text-foreground">
        <div className="mx-auto flex w-full max-w-md justify-end p-1.5">
          <Button size="icon" variant="ghost" aria-label="Close" onClick={() => void navigate({ to: "/" })}><X /></Button>
        </div>
        <main className="mx-auto w-full max-w-md flex-1 space-y-5 px-3 pb-6">
          <div className="space-y-2 text-center">
            <div aria-hidden className="mx-auto flex w-36 justify-center rounded-lg bg-piece-tile py-2 text-[7rem]"><PieceById id={def.id} color="w" def={def} /></div>
            <h1 className="font-display text-2xl font-bold text-balance [overflow-wrap:anywhere]">You made {def.name}</h1>
            <p className="px-3 text-sm text-muted-foreground text-balance">{piece.kept ? `It's saved to your account, and ${game.name} is on this device. You'll find both under Create.` : `It's kept on this device, in ${game.name}. You'll find it under Create.`}</p>
          </div>
          <section className="space-y-2">
            <h2 className="title-section">Change something else</h2>
            <More icon={<Zap />} name="Let it shoot" line="Take a piece without moving." onClick={() => void edit("moves")} />
            <More icon={<Images />} name="Use your own picture" line="A drawing or a photo." onClick={() => void edit("menu")} />
            <More icon={<Wand2 />} name="Set every step yourself" line="The full way to make moves." onClick={() => void edit("moves")} />
          </section>
        </main>
        <div className="sticky bottom-0 z-20 border-t bg-background px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3">
          <div className="mx-auto grid max-w-md gap-2">
            <Button className={BIG} onClick={() => openShareMine(savedAsMine(game))}><Share2 aria-hidden /> <span className="truncate">Share {game.name}</span></Button>
            <Button variant="outline" className="min-h-12" onClick={() => startSaved(game, navigate)}><Play /> Play again</Button>
          </div>
        </div>
      </div>
    </VariantLooks>
  );
}

function More({ icon, name, line, onClick }: { icon: ReactNode; name: string; line: string; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick}
      className="flex min-h-14 w-full cursor-pointer items-center gap-3 rounded-md border px-3 py-2 text-left transition hover:border-foreground/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring [&_svg]:size-5 [&_svg]:shrink-0">
      {icon}
      <span className="min-w-0 flex-1"><span className="block font-semibold">{name}</span><span className="block text-sm text-muted-foreground">{line}</span></span>
      <ChevronRight aria-hidden className="text-muted-foreground" />
    </button>
  );
}

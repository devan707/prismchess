import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useMemo, useRef, useState, type MouseEvent } from "react";
import { toast } from "sonner";
import { PieceById } from "@/components/chess/PieceGlyph";
import { DesignerBoard } from "@/components/designer/DesignerBoard";
import { askAfterSaving } from "@/components/designer/ShareAsk";
import { ShareGame } from "@/components/designer/ShareGame";
import { noteShared } from "@/game/library";
import { noteAnswer, shareNext } from "@/lib/share-ask";
import { GONE_LINE, SHARED_COPY_GONE, useKeepGame } from "@/components/designer/useKeepGame";
import { Box, Flag, Hammer, Play, RotateCcw, Save, Share2, Swords, Wand2 } from "@/components/icons";
import { BoardBeside } from "@/components/looks/BoardBeside";
import { CaptureStylePicker } from "@/components/fx/CaptureStylePicker";
import { exitName } from "@/fx/catalog";
import { tidyArt } from "@/components/looks/LooksPanel";
import { BoardPicker, SetPicker } from "@/components/looks/SetPicker";
import { useGameWizard } from "@/components/make/GameWizard";
import { Fold } from "@/components/make/Fold";
import { GameSoFar } from "@/components/make/GameSoFar";
import { PartTabs, type Part } from "@/components/make/PartTabs";
import { GameRules } from "@/components/make/GameRules";
import { PieceSheet } from "@/components/make/PieceSheet";
import { useLookDrawings } from "@/components/make/useLookDrawings";
import { AccountSheet } from "@/components/pieces/maker/AccountSheet";
import { MyChest } from "@/components/pieces/maker/Chest";
import { ToMaker, type ForMaker } from "@/components/pieces/maker/ToMaker";
import { FIX_FREE, forMaker, givenUp, SENT, Speech, whatsWrong, WizardLine, type AskMade, type Said } from "@/components/pieces/maker/Wizard";
import { AppShell } from "@/components/shell/AppShell";
import { gamePost } from "@/lib/post";
import { openShare } from "@/lib/social-store";
import { ask } from "@/components/ui/ask";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { loadUserPresets, saveCurrentMeta, saveDesign, validateDesign } from "@/game/design";
import { gameAnswered } from "@/game/game-talk";
import { gameAsAnswer, gameProblem } from "@/game/game-wish";
import { FIXES } from "@/lib/shards";
import { giveUpAsk, rightAsk } from "@/lib/wizard.functions";
import { buildRegistry } from "@/game/pieces";
import { SIZE_WORDS, sizeOf } from "@/game/big";
import { mirrorSquare } from "@/game/placing";
import { markGoals } from "@/game/squares";
import { STANDARD_ID } from "@/game/standard";
import {
  describeGame, findTemplate, isOwn, keepOwn, lostCastling, onlyUsedLooks, ownBase, putBack, slotsOf, swapPiece, type Slot, type Template,
} from "@/game/templates";
import { buildBaseTutorial, fitGuide } from "@/game/tutorials";
import type { Design, PieceDef, PieceId } from "@/game/types";
import { getAccountUser } from "@/lib/guest";
import { dropDraft, loadDraft, rememberMade, rememberWish, roomFor, saveDraft, type MakeDraft, wishOf } from "@/lib/make-draft";
import { sendSupportMessage } from "@/lib/support.functions";
import { rememberThen, takeThen } from "@/lib/piece-draft";
import { startOf } from "@/lib/playable";
import { signInTo, signUpTo } from "@/lib/redirect-after-auth";
import { mayReplaceWork } from "@/components/designer/mayReplaceWork";
import { saveWork } from "@/lib/sandbox-work";
import { DEFAULT_SET, findBoard, findSet } from "@/looks/catalog";
import { useLooks, VariantLooks } from "@/looks/context";
import type { PieceLook, VariantArt } from "@/looks/types";

type MakePart = "pieces" | "board" | "rules" | "looks" | "keep";
const PARTS: Part<MakePart>[] = [
  { id: "pieces", name: "Pieces", icon: Swords }, { id: "board", name: "Board", icon: Box }, { id: "rules", name: "Rules", icon: Flag }, { id: "looks", name: "Looks", icon: Wand2 }, { id: "keep", name: "Save", icon: Save },
];

export const Route = createFileRoute("/make")({
  validateSearch: (search: Record<string, unknown>) => ({
    template: typeof search.template === "string" ? search.template : STANDARD_ID,
    // Opens with this piece in hand, at its list of changes or right at its moves.
    ...(typeof search.piece === "string" ? { piece: search.piece } : {}),
    ...(search.step === "moves" ? { step: "moves" as const } : {}),
  }),
  head: () => ({
    meta: [
      { title: "Make your own game · Prism Chess" },
      { name: "description", content: "Start from standard chess, change a piece or two, name your game and play it." },
    ],
  }),
  component: MakePage,
});

/** A template with nothing changed yet. A game the Wizard made starts with its own name. */
function fresh(template: Template): MakeDraft {
  const own = isOwn(template.id) && ownBase(template.id);
  return own ? { name: own.name, about: own.about, design: template.build(), wizard: true } : { name: "", design: template.build() };
}

/** What a change of his may take on the device. */
const ROOM = 40_000;
/** The pieces to put back to. Pictures of their own stay with the game itself. */
const bareBase = (d: Design): Design => ({ ...d, art: undefined, customPieces: d.customPieces.map(({ imageUrl: _i, ...p }) => p) });

function MakePage() {
  const { template: id, piece, step } = Route.useSearch();
  const [start, setStart] = useState<{ template: Template; draft: MakeDraft } | "gone" | null>(null);
  useEffect(() => {
    const template = findTemplate(id, loadUserPresets());
    setStart(template ? { template, draft: loadDraft(id) ?? fresh(template) } : "gone");
  }, [id]);

  if (start && start !== "gone") return <Make key={start.template.id} {...start} piece={piece} step={step} />;
  return (
    <AppShell title="Make your own game" back="/create">
      {start === "gone" ? (
        <EmptyState art="lost" title="This template isn't here" line="It may be a layout you saved on another device.">
          <Button asChild><Link to="/create">Pick another</Link></Button>
        </EmptyState>
      ) : (
        <p role="status" className="py-16 text-center text-sm text-muted-foreground">Loading…</p>
      )}
    </AppShell>
  );
}

/** Standard chess, or any other template, changed one kind of piece at a time. */
function Make({ template, draft: first, piece, step }: { template: Template; draft: MakeDraft; piece?: PieceId; step?: "moves" }) {
  const navigate = useNavigate();
  const [draft, setDraft] = useState(first);
  const base = useMemo(() => draft.base ?? template.build(), [template, draft.base]);
  // Writing the guide takes a moment, and what happened meanwhile has to stay.
  const latest = useRef(first);
  const [open, setOpen] = useState<PieceId | null>(piece ?? null);
  const [sharing, setSharing] = useState(false);
  const drawings = useLookDrawings(template.id);
  /** What a visitor asked him to draw for a piece, once they have an account. */
  const [drawn, setDrawn] = useState<{ id: PieceId; text: string } | null>(null);
  // While it's on, a tap on the board marks a square to get to.
  const [marking, setMarking] = useState(false);
  const [busy, setBusy] = useState(false);
  const keep = useKeepGame();

  const [part, setPart] = useState<MakePart>("pieces");

  const { design } = draft;
  const registry = useMemo(() => buildRegistry(design.customPieces), [design.customPieces]);
  const slots = useMemo(() => slotsOf(design, base), [design, base]);
  // What he made has been tried already. A change by hand can still end a game before it starts.
  const problem = useMemo(() => validateDesign(design, registry) ?? (draft.wizard ? gameProblem(design) : null), [design, registry, draft.wizard]);
  const noCastling = lostCastling(design, base);
  const name = draft.name.trim() || `My ${template.name}`;
  const about = draft.about ?? describeGame(template, design, base);
  const slot = slots.find((s) => s.id === open);

  // ── The Wizard ──
  const wizard = useGameWizard();
  const [before, setBefore] = useState<MakeDraft | null>(null);
  const top = useRef<HTMLDivElement>(null);
  /** A visitor tapped something that needs an account: what happens once they have one. */
  const [gate, setGate] = useState<string | null>(null);
  const tell = async (text: string) => {
    if (wizard.guest ?? !(await getAccountUser().catch(() => null))) return setGate(`wish:${text}`);
    requestAnimationFrame(() => top.current?.scrollIntoView({ block: "start", behavior: "smooth" }));
    if (!roomFor(ROOM)) return toast.error("There's no room left on this device to keep another change. Delete a game you don't need first.");
    const was = latest.current, asking = was.asks?.[0], fix = was.said?.fix;
    // An answer in their own words is about what he asked.
    const { game, said, asks, past, told } = await wizard.wish(asking ? `${asking.q} ${text}`.slice(0, 400) : text, { design: was.design, name, about: was.about }, was.past, fix);
    if (!game) { if (here.current) change({ said: { ...said, you: text, ...(was.asks?.length ? { asks: was.asks, ...(told ? {} : { log: was.said?.log }) } : {}), ...(told && was.said?.ask ? { ask: was.said.ask } : {}) }, ...(told ? { past } : {}) }); return; }
    const made: MakeDraft = { ...latest.current, design: game.design, name: game.name, about: game.about ?? was.about, wizard: true, said: { ...said, you: text }, asks, past, guide: undefined, kept: false, base: isOwn(template.id) ? undefined : bareBase(game.design) };
    if (!here.current) {
      // They left the page. It goes where they'd look for it, unless that has changed meanwhile.
      if (JSON.stringify(loadDraft(template.id)?.design) === JSON.stringify(was.design)) saveDraft(template.id, made);
      else {
        const id = keepOwn({ name: made.name, about: made.about, design: made.design });
        if (id) saveDraft(id, { name: made.name, about: made.about, design: made.design, wizard: true, said, past });
      }
      toast.message(`The Wizard changed ${made.name}`, { description: "It waits on Create." });
      return;
    }
    // Undo doesn't bring his question about it back.
    setBefore(fix ? { ...was, said: undefined } : was);
    put(made);
  };
  /** "Not what I meant": he asks what was wrong, and puts it right for free. After two tries the shards go back. */
  const giveUp = useServerFn(giveUpAsk), right = useServerFn(rightAsk);
  const wrong = async (ask: AskMade) => {
    if (ask.left > 0) { change({ asks: undefined, said: whatsWrong(ask) }); requestAnimationFrame(() => document.getElementById("tell-wizard")?.focus()); return; }
    const got = await giveUp({ data: { id: ask.id, wish: ask.wish, makes: "game", made: gameAsAnswer(latest.current.design, name, latest.current.about) } }).catch(() => null);
    if (got) wizard.setChest(got.chest);
    change({ asks: undefined, said: givenUp(ask, got?.back ?? 0) });
  };
  const here = useRef(true);
  useEffect(() => { here.current = true; return () => { here.current = false; }; }, []);
  /** One of his answers, tapped. It costs nothing. */
  const answer = (i: number) => {
    const was = latest.current, [now, ...rest] = was.asks ?? [], a = now?.answers[i];
    if (!a) return change({ asks: undefined, said: undefined });
    const got = gameAnswered(was.design, name, was.about, a);
    if (typeof got === "string") return void toast.error(`That doesn't work here. ${got}`);
    const log = [...(was.said?.log ?? []), { q: now.q, a: a.say }];
    setBefore(was);
    put({
      ...was, kept: false, design: got.design, about: got.about, guide: undefined, asks: rest.length ? rest : undefined,
      said: rest.length ? { title: "", asks: rest, log } : { title: "That's all I wanted to know", line: "Play it, tap a piece to change it, or tell me what else.", log },
    });
  };
  /** All of it back as it was, with nothing of his left in it. */
  const undo = () => { if (before) put({ ...before, kept: false }); setBefore(null); };
  /** What he can't do yet goes to the people who make the game. */
  const send = useServerFn(sendSupportMessage);
  const [sent, setSent] = useState<Said | null>(null);
  const [toMaker, setToMaker] = useState<ForMaker | null>(null);
  const [opened] = useState(() => Date.now());
  const askFor = () => { const { said, wish } = latest.current; if (said) setToMaker(forMaker(said, wish, gameAsAnswer(latest.current.design, name, latest.current.about))); };
  // A visitor sees all of the game he made, and any tap on it asks for an account.
  const locked = wizard.guest === true && !!draft.wizard && isOwn(template.id);
  const stop = (e: MouseEvent) => {
    const at = locked && !(e.target as Element).closest?.("[data-free]") && (e.target as Element).closest?.("button, a, input, textarea, label, [data-then]");
    if (!at) return;
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "click") setGate(at.closest<HTMLElement>("[data-then]")?.dataset.then ?? "");
  };
  // Back with an account: what they tapped happens now.
  useEffect(() => {
    if (wizard.guest !== false) return;
    const [what, ...more] = (takeThen(`game:${template.id}`) ?? "").split(":"), rest = more.join(":");
    if (what === "wish") void tell(rest);
    else if (what === "wrong") void wrong({ id: more[0], wish: more.slice(1).join(":"), left: FIXES.each });
    else if (what === "say") answer(Number(rest) || 0);
    else if (what === "piece") setOpen(rest);
    else if (what === "draw") { const id = decodeURIComponent(more[0]); setDrawn({ id, text: more.slice(1).join(":") }); setOpen(id); }
    else if (what === "play" && !problem) play();
    else if (what === "save") void save();
    else if (what === "share") setSharing(true);
    else if (what === "tell") document.getElementById("tell-wizard")?.focus();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wizard.guest]);

  const change = (patch: Partial<MakeDraft>) => put({ ...latest.current, kept: false, ...patch });
  const put = (next: MakeDraft) => {
    latest.current = next;
    setDraft(next);
    if (!saveDraft(template.id, next)) toast.error("There's no room left on this device to keep your changes. Try fewer pictures of your own.");
  };
  const setDesign = (d: Design) => { const { asks, said } = latest.current; change({ design: d, said: asks?.length ? { title: "", asks, log: said?.log } : undefined }); setBefore(null); setOpen(null); };
  const setArt = (art: VariantArt) => {
    const tidy = tidyArt(art);
    const { art: _old, ...rest } = design;
    change({ design: tidy ? { ...rest, art: tidy } : rest });
    // What he did can be undone until something else is changed.
    setBefore(null);
  };
  const setLook = (id: PieceId, look: PieceLook | null) => {
    const { [id]: _old, ...looks } = design.art?.looks ?? {};
    setArt({ ...design.art, looks: look ? { ...looks, [id]: look } : looks });
    setOpen(null);
    setDrawn(null);
  };
  const swap = (s: Slot, to: PieceDef, keepLook?: boolean) => {
    const next = swapPiece(design, s.id, to, base), size = sizeOf(to), stand = (d: Design) => d.placements.filter((p) => p.pieceId !== s.id && p.pieceId !== to.id);
    if (size && !next.placements.some((p) => p.pieceId === to.id)) return void toast.error(`${to.name} stands on ${SIZE_WORDS[size]}, and there's no room for that here. Pick another piece to swap.`);
    if (size && stand(next).length < stand(design).length) toast.message(`${to.name} stands on ${SIZE_WORDS[size]}, so what was beside it made room.`);
    else if (to.size && !size) toast.message("A king always stands on one square.");
    const look = design.art?.looks?.[s.id];
    setDesign(keepLook && look ? { ...next, art: { ...next.art, looks: { ...next.art?.looks, [to.id]: look } } } : next);
    if (!noCastling && lostCastling(next, base)) toast.message("There's no castling in this game now. It needs the normal King and Rook.");
  };

  /** The game as it leaves this page. */
  const finished = () => onlyUsedLooks(design);
  const words = { name, description: about.trim() || describeGame(template, design, base) };

  const guideFor = (d: Design) => (draft.guide ? fitGuide(draft.guide, d) : buildBaseTutorial({ ...words, design: d }));

  const play = () => {
    const id = `draft:make:${template.id}`;
    const d = finished();
    saveDesign(d);
    saveCurrentMeta({ id, ...words, tutorial: guideFor(d), savedId: draft.savedId });
    navigate(startOf(id));
  };
  const save = async () => {
    try {
      const g = keep.keepHere(words, finished(), { id: draft.savedId, tutorial: guideFor(finished()), sharedId: draft.sharedId });
      change({ savedId: g.id, kept: true });
      rememberMade(g.id, template.id);
      if (draft.wizard) rememberWish(g.id, draft.wish ?? "");
      toast.success(`Saved ${name}. It's under Create.`);
      if (await askAfterSaving({ ...words, design: finished(), savedId: g.id, sharedId: draft.sharedId })) void askShare();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't save it.");
    }
  };
  // Back from signing in to share it.
  useEffect(() => {
    if (shareNext()) void getAccountUser().then((user) => { if (user) setSharing(true); });
  }, []);
  const askShare = async () => {
    if (await getAccountUser()) return setSharing(true);
    shareNext(true);
    toast.message("Sharing with everyone needs a free account. Your game waits here.");
    navigate({ to: "/auth", search: { redirect: window.location.pathname + window.location.search } as never });
  };
  /** What they asked him goes with a game they share, unless they'd rather not. */
  const [showWish, setShowWish] = useState(true);
  const his = draft.wizard ? draft.wish ?? "" : wishOf(draft.savedId);
  const share = async () => {
    setBusy(true);
    try {
      const res = await keep.share(words, finished(), guideFor(finished()), { gameId: draft.sharedId, ...(his !== null ? { wizard: true, wish: showWish && his ? his : null } : {}) });
      change({ sharedId: res.id, kept: true });
      if (draft.savedId) noteShared(draft.savedId, res.id);
      noteAnswer({ name, design: finished(), savedId: draft.savedId }, "done");
      rememberMade(res.id, template.id);
      setSharing(false);
      openShare({ post: gamePost({ id: res.id, slug: res.slug, name }), name, path: `/g/${res.slug}`, fresh: true });
    } catch (e) {
      const why = e instanceof Error ? e.message : "Couldn't share it. Try again.";
      const gone = !!draft.sharedId && SHARED_COPY_GONE.test(why);
      if (gone) { change({ sharedId: undefined }); if (draft.savedId) noteShared(draft.savedId, undefined); }
      toast.error(gone ? GONE_LINE : why);
    } finally {
      setBusy(false);
    }
  };
  const fullEditor = async () => {
    if (!(await mayReplaceWork())) return;
    saveWork({ name: draft.name, description: about, design, guide: draft.guide, savedId: draft.savedId, publishedId: draft.sharedId, make: template.id });
    navigate({ to: "/sandbox", search: { open: "work", tab: "board" } });
  };
  const startOver = async () => {
    if (!(await ask({ title: "Start over?", line: "Your changes on this page go away. Games you saved or shared stay.", yes: "Start over", danger: true }))) return;
    const clean = fresh(template);
    // A game of the Wizard's has no other place it can be found.
    if (isOwn(template.id)) saveDraft(template.id, clean); else dropDraft(template.id);
    latest.current = clean;
    setDraft(clean);
    setBefore(null);
  };

  const tellHim = <div data-then="tell"><WizardLine onWish={(t) => void tell(t)} busy={wizard.busy} price={draft.said?.fix ? FIX_FREE : wizard.price(false)} asking={!!draft.asks?.length} fixing={!!draft.said?.fix} /></div>;
  return (
    <VariantLooks art={design.art} asMade>
      <AppShell title={isOwn(template.id) ? "Your game" : template.name} back="/create" width="full" whole className="pt-0" actions={<><MyChest /><Button data-then="play" onClick={play} disabled={!!problem}><Play aria-hidden /> Play</Button></>}>
        <div className="contents" onMouseDownCapture={stop} onClickCapture={stop}>
        <BoardBeside
          rows={design.rows}
          cols={design.cols}
          page={part}
          tabs={<PartTabs label="Parts of your game" parts={PARTS.map((x) => (x.id === "pieces" ? { ...x, n: slots.length } : x))} on={part} onPick={(t) => { setPart(t); if (t !== "rules") setMarking(false); }} />}
          bar={
            <Input aria-label="Name of your game" value={draft.name} maxLength={80} onChange={(e) => { change({ name: e.target.value }); setBefore(null); }} placeholder="Name your game" className="h-11" />
          }
          board={
            <div data-then={locked ? "" : undefined}><DesignerBoard
              still
              design={design}
              registry={registry}
              selectedSquare={null}
              onMark={marking ? (cells, on) => setDesign(markGoals(design, [...cells, ...cells.map((s) => mirrorSquare(s, design.rows, design.cols))], on)) : undefined}
              onSelectSquare={(sq) => setOpen(design.placements.find((p) => p.r === sq?.r && p.c === sq?.c)?.pieceId ?? null)}
            /></div>
          }
          note={marking ? (
            <div role="status" className="flex items-center justify-between gap-2 text-sm">
              <span>Tap the squares to get to. Tap one again to take its star off.</span>
              <Button className="min-h-11" onClick={() => setMarking(false)}>Done</Button>
            </div>
          ) : problem ? <p className="text-center text-xs text-destructive">{problem}</p> : undefined}
        >
          <div ref={top} inert={wizard.busy || undefined} className="scroll-mt-[65svh] space-y-5 beside:scroll-mt-20">
            {(draft.said || wizard.busy || draft.wizard) && (
              <section className="space-y-3">
                {wizard.busy ? <p role="status" className="px-1 text-sm text-muted-foreground">The Wizard is changing it. This can take half a minute.</p>
                  : draft.said && <Speech earlier={draft.past} said={locked ? { ...draft.said, line: `${draft.said.line ?? ""} With a free account you can play it, change it and keep it.`.trim() } : draft.said} onAnswer={draft.asks?.length ? answer : undefined} onEnough={() => change({ asks: undefined, said: { title: "Done", line: "Play it, tap a piece to change it, or tell me what else.", log: draft.said?.log } })} onUndo={before ? undo : undefined} onWrong={(a) => void wrong(a)} onRight={wizard.guest !== false ? undefined : (a) => void right({ data: { id: a.id, wish: a.wish, makes: "game", made: gameAsAnswer(latest.current.design, name, latest.current.about) } }).catch(() => {})} onAsk={askFor} asked={sent && sent === draft.said ? SENT : undefined} />}
                {draft.wizard && tellHim}
              </section>
            )}

            {part === "pieces" && <section className="space-y-2">
              <div>
                <h2 className="title-section">Tap a piece to change it</h2>
                <p className="px-1 text-sm text-muted-foreground">Its look, your own picture, or how it moves.</p>
              </div>
              <div className="grid grid-cols-3 gap-2">
                {slots.map((s) => <PieceTile key={s.id} slot={s} changed={s.was.length > 0 || !!design.art?.looks?.[s.id]} onClick={() => setOpen(s.id)} />)}
              </div>
              {noCastling && <p className="px-1 text-sm text-muted-foreground">No castling in this one. It needs the normal King and Rook.</p>}
            </section>}
            {part === "board" && (
              <section className="space-y-3">
                <h2 className="title-section">The board and where pieces stand</h2>
                <p className="px-1 text-sm text-muted-foreground">Change its size, cut squares out, and add, move or take away single pieces. Everything you changed so far comes along.</p>
                <Button className="h-12 w-full" onClick={() => void fullEditor()}><Hammer /> Open the board editor</Button>
              </section>
            )}

            {part === "rules" && (
              <section className="space-y-2">
                <h2 className="title-section">How it's played</h2>
                <GameRules design={design} onDesign={setDesign} marking={{ on: marking, set: setMarking }} />
              </section>
            )}
            {part === "looks" && <Looks art={design.art ?? {}} onArt={setArt} />}
            {part === "keep" && (
              <section className="space-y-2">
                <h2 className="title-section">Keep it</h2>
                <div className="grid grid-cols-2 gap-2">
                  <Button variant="outline" data-then="save" onClick={() => void save()} disabled={!!problem}><Save /> Save</Button>
                  <Button variant="outline" data-then="share" onClick={() => void askShare()} disabled={!!problem}><Share2 /> {draft.sharedId ? "Update" : "Share"}</Button>
                </div>
                <p className="px-1 text-sm text-muted-foreground">Save keeps it on this device. Share puts it in the feed on Home for everyone.</p>
                <Button variant="ghost" onClick={() => void startOver()}><RotateCcw /> Start over</Button>
              </section>
            )}
            {!draft.wizard && (
              <section className="space-y-2">
                <h2 className="title-section">Or tell the Wizard</h2>
                {tellHim}
              </section>
            )}
            <GameSoFar design={design} onOpen={setPart} />
          </div>
        </BoardBeside>
        </div>
        {gate !== null && (
          <AccountSheet
            name={draft.name.trim()}
            what="game"
            onClose={() => setGate(null)}
            onGo={(how) => { rememberThen(gate, `game:${template.id}`); void navigate(how === "new" ? signUpTo() : signInTo()); }}
          />
        )}

        {slot && (
          <PieceSheet
            key={slot.id}
            first={slot.id === drawn?.id ? "draw" : slot.id === piece ? step : undefined}
            drawings={drawings}
            asked={slot.id === drawn?.id ? drawn.text : undefined}
            onAccount={(text) => setGate(`draw:${encodeURIComponent(slot.id)}:${text}`)}
            design={design}
            slot={slot}
            noCastling={noCastling && (slot.def.royal === true || slot.was.some((d) => d.id === "R" || d.id === "K"))}
            onClose={() => { setOpen(null); setDrawn(null); }}
            onLook={(look) => setLook(slot.id, look)}
            onSwap={(to, keepLook) => swap(slot, to, keepLook)}
            onPutBack={() => setDesign(putBack(design, slot.id, base))}
          />
        )}

        <ToMaker it={toMaker} onClose={() => setToMaker(null)} onSent={() => setSent(latest.current.said ?? null)} />
        <ShareGame
          open={sharing}
          onOpenChange={setSharing}
          name={name}
          about={about}
          onAbout={(text) => change({ about: text })}
          design={design}
          guide={draft.guide}
          onGuide={(guide) => change({ guide })}
          write={keep.tutorialFor}
          updating={!!draft.sharedId}
          busy={busy}
          onShare={() => void share()}
          wish={his ? { words: his, on: showWish, onChange: setShowWish } : undefined}
        />
      </AppShell>
    </VariantLooks>
  );
}

function PieceTile({ slot: { id, def, was }, changed, onClick }: { slot: Slot; changed: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      data-then={`piece:${id}`}
      onClick={onClick}
      aria-label={`Change the ${def.name}`}
      className={`flex cursor-pointer flex-col items-center rounded-md border p-1.5 text-center transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${changed ? "prism-edge" : "hover:border-foreground/40"}`}
    >
      <span aria-hidden className="flex w-full justify-center rounded-sm bg-piece-tile py-1 text-[2rem]"><PieceById id={id} color="w" def={def} /></span>
      <span className="mt-1 block w-full truncate text-sm font-medium">{def.name}</span>
      {was.length > 0 && <span className="block w-full truncate text-xs text-muted-foreground">was {was.map((d) => d.name).join(", ")}</span>}
    </button>
  );
}

function Looks({ art, onArt }: { art: VariantArt; onArt: (art: VariantArt) => void }) {
  const { board } = useLooks();
  return (
    <section className="space-y-2">
      <h2 className="title-section">The whole set</h2>
      <Fold name="Chess set" now={findSet(art.set ?? DEFAULT_SET)?.name}>
        <SetPicker value={art.set ?? DEFAULT_SET} onChange={(set) => onArt({ ...art, set: set ?? undefined })} />
      </Fold>
      <Fold name="Board" now={findBoard(art.board)?.name ?? board.name}>
        <BoardPicker value={art.board ?? board.id} onChange={(id) => onArt({ ...art, board: id ?? undefined })} />
      </Fold>
      <Fold name="Captures" now={exitName(art.capture)}>
        <CaptureStylePicker value={art.capture} onChange={(capture) => onArt({ ...art, capture })} />
      </Fold>
    </section>
  );
}

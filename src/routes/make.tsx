import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { toast } from "sonner";
import { PieceById } from "@/components/chess/PieceGlyph";
import { DesignerBoard } from "@/components/designer/DesignerBoard";
import { askAfterSaving } from "@/components/designer/ShareAsk";
import { ShareGame } from "@/components/designer/ShareGame";
import { noteShared } from "@/game/library";
import { noteAnswer, shareNext } from "@/lib/share-ask";
import { GONE_LINE, SHARED_COPY_GONE, useKeepGame } from "@/components/designer/useKeepGame";
import { ChevronDown, Hammer, Play, RotateCcw, Save, Share2 } from "@/components/icons";
import { BoardBeside } from "@/components/looks/BoardBeside";
import { CaptureStylePicker } from "@/components/fx/CaptureStylePicker";
import { exitName } from "@/fx/catalog";
import { tidyArt } from "@/components/looks/LooksPanel";
import { BoardPicker, SetPicker } from "@/components/looks/SetPicker";
import { PieceSheet } from "@/components/make/PieceSheet";
import { AppShell } from "@/components/shell/AppShell";
import { gamePost } from "@/lib/post";
import { openShare } from "@/lib/social-store";
import { ask } from "@/components/ui/ask";
import { Button } from "@/components/ui/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { loadUserPresets, saveCurrentMeta, saveDesign, validateDesign } from "@/game/design";
import { buildRegistry } from "@/game/pieces";
import { STANDARD_ID } from "@/game/standard";
import {
  describeGame, findTemplate, lostCastling, onlyUsedLooks, putBack, slotsOf, swapPiece, type Slot, type Template,
} from "@/game/templates";
import { buildBaseTutorial, fitGuide } from "@/game/tutorials";
import type { Design, PieceDef, PieceId } from "@/game/types";
import { getAccountUser } from "@/lib/guest";
import { dropDraft, loadDraft, rememberMade, saveDraft, type MakeDraft } from "@/lib/make-draft";
import { startOf } from "@/lib/playable";
import { mayReplaceWork } from "@/components/designer/mayReplaceWork";
import { saveWork } from "@/lib/sandbox-work";
import { DEFAULT_SET, findBoard, findSet } from "@/looks/catalog";
import { useLooks, VariantLooks } from "@/looks/context";
import type { PieceLook, VariantArt } from "@/looks/types";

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

function MakePage() {
  const { template: id, piece, step } = Route.useSearch();
  const [start, setStart] = useState<{ template: Template; draft: MakeDraft } | "gone" | null>(null);
  useEffect(() => {
    const template = findTemplate(id, loadUserPresets());
    setStart(template ? { template, draft: loadDraft(id) ?? { name: "", design: template.build() } } : "gone");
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
  const base = useMemo(() => template.build(), [template]);
  const [draft, setDraft] = useState(first);
  // Writing the guide takes a moment, and what happened meanwhile has to stay.
  const latest = useRef(first);
  const [open, setOpen] = useState<PieceId | null>(piece ?? null);
  const [sharing, setSharing] = useState(false);
  const [busy, setBusy] = useState(false);
  const keep = useKeepGame();

  const { design } = draft;
  const registry = useMemo(() => buildRegistry(design.customPieces), [design.customPieces]);
  const slots = useMemo(() => slotsOf(design, base), [design, base]);
  const problem = validateDesign(design, registry);
  const noCastling = lostCastling(design, base);
  const name = draft.name.trim() || `My ${template.name}`;
  const about = draft.about ?? describeGame(template, design, base);
  const slot = slots.find((s) => s.id === open);

  const change = (patch: Partial<MakeDraft>) => {
    const next = { ...latest.current, kept: false, ...patch };
    latest.current = next;
    setDraft(next);
    if (!saveDraft(template.id, next)) toast.error("There's no room left on this device to keep your changes. Try fewer pictures of your own.");
  };
  const setDesign = (d: Design) => { change({ design: d }); setOpen(null); };
  const setArt = (art: VariantArt) => {
    const tidy = tidyArt(art);
    const { art: _old, ...rest } = design;
    change({ design: tidy ? { ...rest, art: tidy } : rest });
  };
  const setLook = (id: PieceId, look: PieceLook | null) => {
    const { [id]: _old, ...looks } = design.art?.looks ?? {};
    setArt({ ...design.art, looks: look ? { ...looks, [id]: look } : looks });
    setOpen(null);
  };
  const swap = (s: Slot, to: PieceDef, keepLook?: boolean) => {
    const next = swapPiece(design, s.id, to);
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
  const share = async () => {
    setBusy(true);
    try {
      const res = await keep.share(words, finished(), guideFor(finished()), { gameId: draft.sharedId });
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
    navigate({ to: "/sandbox", search: { open: "work" } });
  };
  const startOver = async () => {
    if (!(await ask({ title: "Start over?", line: "Your changes on this page go away. Games you saved or shared stay.", yes: "Start over", danger: true }))) return;
    dropDraft(template.id);
    latest.current = { name: "", design: template.build() };
    setDraft(latest.current);
  };

  return (
    <VariantLooks art={design.art} asMade>
      <AppShell title={template.name} back="/create" width="full" className="pt-0">
        <BoardBeside
          rows={design.rows}
          cols={design.cols}
          bar={
            <Input aria-label="Name of your game" value={draft.name} maxLength={80} onChange={(e) => change({ name: e.target.value })} placeholder="Name your game" className="h-11" />
          }
          board={
            <DesignerBoard
              still
              design={design}
              registry={registry}
              selectedSquare={null}
              onSelectSquare={(sq) => setOpen(design.placements.find((p) => p.r === sq?.r && p.c === sq?.c)?.pieceId ?? null)}
            />
          }
          note={problem ? <p className="text-center text-xs text-destructive">{problem}</p> : undefined}
        >
          <div className="space-y-6">
            <section className="space-y-2">
              <div>
                <h2 className="title-section">Tap a piece to change it</h2>
                <p className="px-1 text-sm text-muted-foreground">Its look, your own picture, or how it moves.</p>
              </div>
              <div className="grid grid-cols-3 gap-2">
                {slots.map((s) => <PieceTile key={s.id} slot={s} changed={s.was.length > 0 || !!design.art?.looks?.[s.id]} onClick={() => setOpen(s.id)} />)}
              </div>
              {noCastling && <p className="px-1 text-sm text-muted-foreground">No castling in this one. It needs the normal King and Rook.</p>}
            </section>

            <Looks art={design.art ?? {}} onArt={setArt} />

            <section className="space-y-2">
              <h2 className="title-section">Keep it</h2>
              <div className="grid grid-cols-2 gap-2">
                <Button variant="outline" onClick={() => void save()} disabled={!!problem}><Save /> Save</Button>
                <Button variant="outline" onClick={() => void askShare()} disabled={!!problem}><Share2 /> {draft.sharedId ? "Update" : "Share"}</Button>
                <Button variant="ghost" onClick={() => void fullEditor()}><Hammer /> Full editor</Button>
                <Button variant="ghost" onClick={() => void startOver()}><RotateCcw /> Start over</Button>
              </div>
              <p className="px-1 text-sm text-muted-foreground">
                Save keeps it on this device. Share puts it in Community for everyone. The full editor changes single squares and the size of the board.
              </p>
            </section>

            <div className="sticky bottom-[calc(3.5rem+env(safe-area-inset-bottom))] z-20 lg:bottom-4">
              <Button onClick={play} disabled={!!problem} className="h-14 w-full text-base font-bold [&_svg]:size-5"><Play aria-hidden /> Play it</Button>
            </div>
          </div>
        </BoardBeside>

        {slot && (
          <PieceSheet
            key={slot.id}
            first={slot.id === piece ? step : undefined}
            design={design}
            slot={slot}
            noCastling={noCastling && (slot.def.royal === true || slot.was.some((d) => d.id === "R" || d.id === "K"))}
            onClose={() => setOpen(null)}
            onLook={(look) => setLook(slot.id, look)}
            onSwap={(to, keepLook) => swap(slot, to, keepLook)}
            onPutBack={() => setDesign(putBack(design, slot.id, base))}
          />
        )}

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
        />
      </AppShell>
    </VariantLooks>
  );
}

function PieceTile({ slot: { id, def, was }, changed, onClick }: { slot: Slot; changed: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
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

function Fold({ name, now, children }: { name: string; now?: string; children: ReactNode }) {
  return (
    <Collapsible className="rounded-md border">
      <CollapsibleTrigger className="group flex min-h-12 w-full cursor-pointer items-center gap-2 px-3 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
        <span className="flex-1 font-semibold">{name}</span>
        <span className="text-sm text-muted-foreground">{now}</span>
        <ChevronDown aria-hidden className="h-4 w-4 transition group-data-[state=open]:rotate-180" />
      </CollapsibleTrigger>
      <CollapsibleContent className="p-3 pt-0">{children}</CollapsibleContent>
    </Collapsible>
  );
}

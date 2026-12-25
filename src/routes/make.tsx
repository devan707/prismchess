import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { toast } from "sonner";
import { PieceById } from "@/components/chess/PieceGlyph";
import { DesignerBoard } from "@/components/designer/DesignerBoard";
import { useKeepGame } from "@/components/designer/useKeepGame";
import { ChevronDown, Hammer, Play, RotateCcw, Save, Share2 } from "@/components/icons";
import { BoardBeside } from "@/components/looks/BoardBeside";
import { tidyArt } from "@/components/looks/LooksPanel";
import { BoardPicker, SetPicker } from "@/components/looks/SetPicker";
import { PieceSheet } from "@/components/make/PieceSheet";
import { AppShell } from "@/components/shell/AppShell";
import { ShareDialog } from "@/components/social/ShareDialog";
import { ask } from "@/components/ui/ask";
import { Button } from "@/components/ui/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { loadUserPresets, saveCurrentMeta, saveDesign, validateDesign } from "@/game/design";
import { buildRegistry } from "@/game/pieces";
import { STANDARD_ID } from "@/game/standard";
import {
  describeGame, findTemplate, lostCastling, onlyUsedLooks, putBack, slotsOf, swapPiece, type Slot, type Template,
} from "@/game/templates";
import { buildBaseTutorial } from "@/game/tutorials";
import type { Design, PieceDef, PieceId } from "@/game/types";
import { getAccountUser } from "@/lib/guest";
import { dropDraft, loadDraft, saveDraft, type MakeDraft } from "@/lib/make-draft";
import { startOf } from "@/lib/playable";
import { saveWork } from "@/lib/sandbox-work";
import { shareImagePath } from "@/lib/share";
import { findBoard, findSet } from "@/looks/catalog";
import { DEFAULT_SET } from "@/looks/catalog";
import { useLooks, VariantLooks } from "@/looks/context";
import type { PieceLook, VariantArt } from "@/looks/types";

export const Route = createFileRoute("/make")({
  validateSearch: (search: Record<string, unknown>) => ({ template: typeof search.template === "string" ? search.template : STANDARD_ID }),
  head: () => ({
    meta: [
      { title: "Make your own game · Prism Chess" },
      { name: "description", content: "Start from standard chess, change a piece or two, name your game and play it." },
    ],
  }),
  component: MakePage,
});

function MakePage() {
  const { template: id } = Route.useSearch();
  const [start, setStart] = useState<{ template: Template; draft: MakeDraft } | "gone" | null>(null);
  useEffect(() => {
    const template = findTemplate(id, loadUserPresets());
    setStart(template ? { template, draft: loadDraft(id) ?? { name: "", design: template.build() } } : "gone");
  }, [id]);

  if (start && start !== "gone") return <Make key={start.template.id} {...start} />;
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
function Make({ template, draft: first }: { template: Template; draft: MakeDraft }) {
  const navigate = useNavigate();
  const base = useMemo(() => template.build(), [template]);
  const [draft, setDraft] = useState(first);
  const [open, setOpen] = useState<PieceId | null>(null);
  const [sharing, setSharing] = useState(false);
  const [shared, setShared] = useState<{ slug: string; name: string } | null>(null);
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
    const next = { ...draft, kept: false, ...patch };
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

  const play = () => {
    const id = `draft:make:${template.id}`;
    const d = finished();
    saveDesign(d);
    saveCurrentMeta({ id, ...words, tutorial: buildBaseTutorial({ ...words, design: d }) });
    navigate(startOf(id));
  };
  const save = () => {
    try {
      const g = keep.keepHere(words, finished(), { id: draft.savedId });
      change({ savedId: g.id, kept: true });
      toast.success(`Saved ${name}. It's under Create.`);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't save it.");
    }
  };
  const askShare = async () => {
    if (await getAccountUser()) return setSharing(true);
    toast.message("Sharing with everyone needs a free account. Your game waits here.");
    navigate({ to: "/auth", search: { redirect: window.location.pathname + window.location.search } as never });
  };
  const share = async () => {
    setBusy(true);
    try {
      const res = await keep.share(words, finished(), { gameId: draft.sharedId });
      change({ sharedId: res.id, kept: true });
      setSharing(false);
      setShared({ slug: res.slug, name });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't share it. Try again.");
    } finally {
      setBusy(false);
    }
  };
  const fullEditor = () => {
    saveWork({ name: draft.name, description: draft.about ?? "", design, savedId: draft.savedId, publishedId: draft.sharedId, make: template.id });
    navigate({ to: "/sandbox", search: { open: "work" } });
  };
  const startOver = async () => {
    if (!(await ask({ title: "Start over?", line: "Your changes on this page go away. Games you saved or shared stay.", yes: "Start over", danger: true }))) return;
    dropDraft(template.id);
    setDraft({ name: "", design: template.build() });
  };

  return (
    <VariantLooks art={design.art} asMade>
      <AppShell title={`From ${template.name}`} back="/create" width="full" className="pt-0">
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
              onChange={() => {}}
              mirror={false}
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
                <Button variant="outline" onClick={save} disabled={!!problem}><Save /> Save</Button>
                <Button variant="outline" onClick={() => void askShare()} disabled={!!problem}><Share2 /> {draft.sharedId ? "Update" : "Share"}</Button>
                <Button variant="ghost" onClick={fullEditor}><Hammer /> Full editor</Button>
                <Button variant="ghost" onClick={() => void startOver()}><RotateCcw /> Start over</Button>
              </div>
              <p className="px-1 text-sm text-muted-foreground">
                Save keeps it on this device. Share puts it in Discover for everyone. The full editor changes single squares and the size of the board.
              </p>
            </section>

            <div className="sticky bottom-[calc(3.5rem+env(safe-area-inset-bottom))] z-20">
              <Button onClick={play} disabled={!!problem} className="h-14 w-full text-base font-bold [&_svg]:size-5"><Play aria-hidden /> Play it</Button>
            </div>
          </div>
        </BoardBeside>

        {slot && (
          <PieceSheet
            key={slot.id}
            design={design}
            slot={slot}
            noCastling={noCastling && (slot.def.royal === true || slot.was.some((d) => d.id === "R" || d.id === "K"))}
            onClose={() => setOpen(null)}
            onLook={(look) => setLook(slot.id, look)}
            onSwap={(to, keepLook) => swap(slot, to, keepLook)}
            onPutBack={() => setDesign(putBack(design, slot.id, base))}
          />
        )}

        <Dialog open={sharing} onOpenChange={setSharing}>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle className="font-display">Share {name}</DialogTitle>
              <DialogDescription>Everyone can find it in Discover, play it and send it on.</DialogDescription>
            </DialogHeader>
            <div className="space-y-1.5">
              <Label htmlFor="about">How it works</Label>
              <Textarea id="about" value={about} onChange={(e) => change({ about: e.target.value })} maxLength={2000} rows={4} />
              <p className="text-xs text-muted-foreground">New players see this first, and we turn it into a short tutorial.</p>
            </div>
            <Button onClick={() => void share()} disabled={busy}><Share2 /> {busy ? "One moment…" : draft.sharedId ? "Update the shared game" : "Share with everyone"}</Button>
          </DialogContent>
        </Dialog>
        {shared && (
          <ShareDialog
            open
            onOpenChange={() => setShared(null)}
            name={shared.name}
            path={`/g/${shared.slug}`}
            text={`Play ${shared.name} on Prism Chess`}
            image={shareImagePath("g", shared.slug)}
          />
        )}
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

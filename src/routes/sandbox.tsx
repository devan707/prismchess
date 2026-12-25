import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { BoardSizePicker } from "@/components/designer/BoardSizePicker";
import { PresetPicker } from "@/components/designer/PresetPicker";
import { PiecePalette } from "@/components/designer/PiecePalette";
import { DesignerBoard } from "@/components/designer/DesignerBoard";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import {
  buildDefaultDesign,
  buildUserPresetPlacements,
  deleteUserPreset,
  draftId,
  extractPresetFromDesign,
  juggPartnerCandidates,
  loadUserPresets,
  oldDraftId,
  PRESETS,
  saveCurrentMeta,
  saveDesign,
  upsertUserPreset,
  validateDesign,
  type UserPreset,
} from "@/game/design";
import { copyLessons, keepDraftLessons } from "@/game/ai/playbook";
import { stopPractice } from "@/game/ai/practice-run";
import { officialFrom } from "@/game/ai/official";
import { boardCode, copyTraining, loadTraining } from "@/game/ai/training";
import { shipGameOpponent } from "@/lib/opponent.functions";
import { PracticePanel } from "@/components/designer/PracticePanel";
import { startOf } from "@/lib/playable";
import { saveSavedGame } from "@/game/library";
import { buildBaseTutorial, type GameTutorial } from "@/game/tutorials";
import { buildRegistry, PIECE_LIBRARY, STANDARD_PIECE_IDS, BUILTIN_CUSTOM_IDS } from "@/game/pieces";
import type { Color, Design, PieceId, Placement, Square } from "@/game/types";
import { AppShell } from "@/components/shell/AppShell";
import { Play, Save, Sparkles, Wand2, Share2 } from "@/components/icons";
import { toast } from "sonner";
import { useServerFn } from "@tanstack/react-start";
import { generateGameTutorial, suggestGameDescription } from "@/lib/tutorial.functions";
import { publishGame, getMyPublishedGame, getPublishedGame } from "@/lib/social.functions";
import { PieceLibraryPanel } from "@/components/pieces/PieceLibraryPanel";
import { BoardBeside } from "@/components/looks/BoardBeside";
import { LOOKS_LINE, LooksPanel, type Audience } from "@/components/looks/LooksPanel";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { VariantLooks } from "@/looks/context";

type Tab = "rules" | "looks" | "practice" | "save";

export const Route = createFileRoute("/sandbox")({
  validateSearch: (search: Record<string, unknown>): { edit?: string; duplicate?: string; remix?: string } => ({
    edit: typeof search.edit === "string" ? search.edit : undefined,
    duplicate: typeof search.duplicate === "string" ? search.duplicate : undefined,
    remix: typeof search.remix === "string" ? search.remix : undefined,
  }),
  head: () => ({
    meta: [
      { title: "Design a game · Prism Chess" },
      { name: "description", content: "Design custom chess boards and pieces. Save your inventions and play them against the computer." },
    ],
  }),
  component: Sandbox,
});

function Sandbox() {
  const navigate = useNavigate();
  const search = Route.useSearch();
  const [design, setDesign] = useState<Design>(() => buildDefaultDesign(8, 8, "classic"));
  const [paletteColor, setPaletteColor] = useState<Color>("w");
  const [mirror, setMirror] = useState(true);
  const [tab, setTab] = useState<Tab>("rules");
  const [audience, setAudience] = useState<Audience>("everyone");
  const [saveName, setSaveName] = useState("");
  const [description, setDescription] = useState("");
  const [aiBusy, setAiBusy] = useState(false);
  const [saving, setSaving] = useState(false);
  const [selectedSquare, setSelectedSquare] = useState<Square | null>(null);
  const [selectedPiece, setSelectedPiece] = useState<PieceId | "erase" | null>(null);
  const suggestDesc = useServerFn(suggestGameDescription);
  const genTutorial = useServerFn(generateGameTutorial);
  const publish = useServerFn(publishGame);
  const ship = useServerFn(shipGameOpponent);
  const fetchMyGame = useServerFn(getMyPublishedGame);
  const fetchPublicGame = useServerFn(getPublishedGame);
  const [publishing, setPublishing] = useState(false);
  const [publishedGameId, setPublishedGameId] = useState<string | null>(null);
  // Set when this sandbox session is a remix of an existing published variant —
  // recorded on publish so the new listing keeps a link back to the original
  // author for credit display.
  const [remixedFromId, setRemixedFromId] = useState<string | null>(null);

  // ?edit=<gameId>    → owner edit: updates the same listing on Publish.
  // ?duplicate=<gameId> → owner duplicate: hydrate then save as NEW.
  // ?remix=<slug>     → public remix: hydrate from any published variant
  //                     (yours or someone else's) and save as a NEW listing.
  useEffect(() => {
    const sourceId = search.edit ?? search.duplicate;
    const remixSlug = search.remix;
    if (!sourceId && !remixSlug) return;
    const isDuplicate = !!search.duplicate;
    const isRemix = !!remixSlug;
    let cancelled = false;
    (async () => {
      try {
        let row: { id: string; name: string; description: string; design: unknown } | null = null;
        if (remixSlug) {
          const res = await fetchPublicGame({ data: { slug: remixSlug } });
          if (res?.game) row = { id: res.game.id, name: res.game.name, description: res.game.description, design: res.game.design };
        } else if (sourceId) {
          const mine = await fetchMyGame({ data: { gameId: sourceId } });
          if (mine) row = mine as unknown as typeof row;
        }
        if (cancelled || !row) return;
        setDesign(row.design as unknown as Design);
        setSaveName((isDuplicate || isRemix) ? `${row.name} (remix)` : row.name);
        setDescription(row.description);
        setPublishedGameId((isDuplicate || isRemix) ? null : row.id);
        // Record the original-author link so credit survives republish.
        setRemixedFromId((isDuplicate || isRemix) ? row.id : null);
        toast.info(
          isRemix
            ? `Remixing "${row.name}". Change what you like, then share it as your own.`
            : isDuplicate
              ? `A copy of "${row.name}". Give it a new name before you share it.`
              : `Editing "${row.name}". Sharing updates the game players see.`,
        );
      } catch (e) {
        toast.error(e instanceof Error ? e.message : "Couldn't load that game");
      }
    })();
    return () => { cancelled = true; };
  }, [search.edit, search.duplicate, search.remix, fetchMyGame, fetchPublicGame]);


  const registry = useMemo(() => buildRegistry(design.customPieces), [design.customPieces]);

  const allPieceDefs = useMemo(() => [
    ...STANDARD_PIECE_IDS.map((id) => PIECE_LIBRARY[id]),
    ...BUILTIN_CUSTOM_IDS.map((id) => PIECE_LIBRARY[id]),
    ...design.customPieces,
  ], [design.customPieces]);

  const piecesInGame = useMemo(
    () =>
      [...new Set(design.placements.map((p) => p.pieceId))]
        .map((id) => registry[id])
        .filter(Boolean),
    [design.placements, registry],
  );

  const setSize = (rows: number, cols: number) => {
    setDesign((d) => ({ ...d, rows, cols, placements: d.placements.filter((p) => p.r < rows && p.c < cols) }));
    setSelectedSquare(null);
  };


  const [userPresets, setUserPresets] = useState<UserPreset[]>(() => {
    if (typeof window === "undefined") return [];
    return loadUserPresets();
  });

  const applyPreset = (id: string) => {
    if (id.startsWith("user:")) {
      const uid = id.slice(5);
      const preset = userPresets.find((p) => p.id === uid);
      if (!preset) return;
      setDesign((d) => ({ ...d, placements: buildUserPresetPlacements(preset, d.rows, d.cols) }));
      setSelectedSquare(null);
      return;
    }
    const preset = PRESETS.find((p) => p.id === id);
    if (!preset) return;
    setDesign((d) => ({ ...d, placements: preset.build(d.rows, d.cols) }));
    setSelectedSquare(null);
  };

  const saveCurrentAsPreset = (name: string) => {
    const preset = extractPresetFromDesign(design, name);
    if (preset.backRank.length === 0) {
      toast.error("Place at least one piece on White's back rank before saving a layout.");
      return;
    }
    const next = upsertUserPreset(preset);
    setUserPresets(next);
    toast.success(`Saved layout "${name}"`);
  };

  const renameUserPreset = (id: string, name: string) => {
    const existing = userPresets.find((p) => p.id === id);
    if (!existing) return;
    const next = upsertUserPreset({ ...existing, name });
    setUserPresets(next);
  };

  const removeUserPreset = (id: string) => {
    const next = deleteUserPreset(id);
    setUserPresets(next);
    toast.success("Layout deleted.");
  };


  const swapPawns = (from: PieceId, to: PieceId) => {
    setDesign((d) => {
      const count = d.placements.filter((p) => p.pieceId === from).length;
      if (count === 0) {
        toast.info(`No ${from === "P" ? "regular pawns" : "shapeshifter pawns"} to swap.`);
        return d;
      }
      toast.success(`Swapped ${count} ${from === "P" ? "pawn" : "shapeshifter"}${count === 1 ? "" : "s"}.`);
      return {
        ...d,
        placements: d.placements.map((p) => (p.pieceId === from ? { ...p, pieceId: to } : p)),
      };
    });
    setSelectedSquare(null);
  };


  const setPlacements = (placements: Placement[]) => setDesign((d) => ({ ...d, placements }));


  /** Off-board reserves follow "Mirror to Black" too, so both sides start with the same. */
  const setReserve = (pieceId: PieceId, color: Color, count: number) => {
    const sides: Color[] = mirror ? ["w", "b"] : [color];
    setDesign((d) => {
      const reserves = { ...d.reserves };
      for (const side of sides) reserves[side] = { ...reserves[side], [pieceId]: count };
      return { ...d, reserves };
    });
  };

  /** Write a piece (or empty) at a square, honoring mirror. Juggernauts auto-place their partner. */
  const writeAt = (sq: Square, pieceId: PieceId | null, color: Color) => {
    const { rows, cols } = design;
    const wide = cols > rows;
    const mirrorOf = (s: Square): Square =>
      wide ? { r: s.r, c: cols - 1 - s.c } : { r: rows - 1 - s.r, c: s.c };

    // Cells we want to clear before writing (so re-clicks toggle cleanly).
    const cellsToClear: Square[] = [sq];
    if (mirror) cellsToClear.push(mirrorOf(sq));

    let next: Placement[] = design.placements.filter(
      (p) => !cellsToClear.some((s) => s.r === p.r && s.c === p.c),
    );

    if (pieceId === "J") {
      // Place primary pair
      for (const o of juggPartnerCandidates(rows, cols)) {
        const pr = sq.r + o.dr, pc = sq.c + o.dc;
        if (pr < 0 || pr >= rows || pc < 0 || pc >= cols) continue;
        if (next.some((p) => p.r === pr && p.c === pc)) continue;
        next = next.filter((p) => !(p.r === sq.r && p.c === sq.c));
        next.push({ r: sq.r, c: sq.c, pieceId: "J", color });
        next.push({ r: pr, c: pc, pieceId: "J", color });
        if (mirror) {
          const mSq = mirrorOf(sq);
          const mPartner = mirrorOf({ r: pr, c: pc });
          const mColor: Color = color === "w" ? "b" : "w";
          // Clear any existing pieces on mirror cells
          next = next.filter((p) =>
            !(p.r === mSq.r && p.c === mSq.c) && !(p.r === mPartner.r && p.c === mPartner.c),
          );
          next.push({ r: mSq.r, c: mSq.c, pieceId: "J", color: mColor });
          next.push({ r: mPartner.r, c: mPartner.c, pieceId: "J", color: mColor });
        }
        setPlacements(next);
        return;
      }
      toast.error("No adjacent square available to pair the Juggernaut.");
      return;
    }

    if (pieceId) {
      next.push({ r: sq.r, c: sq.c, pieceId, color });
      if (mirror) {
        const mSq = mirrorOf(sq);
        next.push({ r: mSq.r, c: mSq.c, pieceId, color: color === "w" ? "b" : "w" });
      }
    }
    setPlacements(next);
  };

  /** Click-to-edit orchestration */
  const handleSelectSquare = (sq: Square | null) => {
    if (!sq) { setSelectedSquare(null); return; }
    if (selectedPiece) {
      writeAt(sq, selectedPiece === "erase" ? null : selectedPiece, paletteColor);
      setSelectedPiece(null);
      setSelectedSquare(null);
      return;
    }
    setSelectedSquare(sq);
  };

  const handleSelectPiece = (id: PieceId | "erase" | null) => {
    if (selectedSquare && id) {
      writeAt(selectedSquare, id === "erase" ? null : id, paletteColor);
      setSelectedSquare(null);
      setSelectedPiece(null);
      return;
    }
    setSelectedPiece(id);
  };

  const clearSelectedSquare = () => {
    if (!selectedSquare) return;
    writeAt(selectedSquare, null, paletteColor);
    setSelectedSquare(null);
  };

  const validationError = validateDesign(design, registry);

  /** Build a piece legend string for the AI prompt: "P=Pawn, K=King, ..." */
  const buildPieceLegend = (): string => {
    const ids = Array.from(new Set(design.placements.map((p) => p.pieceId)));
    return ids
      .map((id) => {
        const def = registry[id] ?? PIECE_LIBRARY[id];
        return def ? `${id}=${def.name}` : id;
      })
      .join(", ");
  };

  const customPiecesPresent = useMemo(() => {
    const present = new Set(design.placements.map((p) => p.pieceId));
    return Array.from(present)
      .filter((id) => !STANDARD_PIECE_IDS.includes(id as PieceId))
      .map((id) => {
        const def = registry[id] ?? PIECE_LIBRARY[id];
        return { id, name: def?.name ?? id, description: def?.description };
      });
  }, [design.placements, registry]);

  const handleAiDescription = async () => {
    if (validationError) { toast.error(validationError); return; }
    setAiBusy(true);
    try {
      const res = await suggestDesc({
        data: {
          name: saveName.trim() || `Custom ${design.rows}×${design.cols}`,
          pieceLegend: buildPieceLegend(),
          rows: design.rows,
          cols: design.cols,
        },
      });
      if (res.ok) {
        setDescription(res.description);
        toast.success("Description suggested by AI.");
      } else {
        toast.error(res.error);
      }
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "AI request failed.");
    } finally {
      setAiBusy(false);
    }
  };

  /** Try AI tutorial generation; fall back to the programmatic builder on any failure. */
  const buildTutorialBestEffort = async (name: string, desc: string): Promise<GameTutorial> => {
    try {
      const res = await genTutorial({
        data: {
          name,
          description: desc,
          pieceLegend: buildPieceLegend(),
          rows: design.rows,
          cols: design.cols,
          customPieces: customPiecesPresent,
        },
      });
      if (res.ok) return { slides: res.slides, generatedBy: "ai" };
    } catch {
      // fall through to programmatic builder
    }
    return { ...buildBaseTutorial({ name, description: desc, design }), generatedBy: "fallback" };
  };

  // Practice is about this exact board, and it stops when the player leaves the builder.
  const board = boardCode(design);
  useEffect(() => stopPractice, [board]);

  const startGame = async () => {
    if (validationError) { toast.error(validationError); return; }
    const name = saveName.trim() || `Custom ${design.rows}×${design.cols}`;
    saveDesign(design);
    const id = draftId(design);
    keepDraftLessons(oldDraftId(design), id, new Set(design.placements.map((p) => p.pieceId)));
    saveCurrentMeta({
      id,
      name,
      description,
      tutorial: buildBaseTutorial({ name, description, design }),
    });
    navigate(startOf(id));
  };

  const handleSave = async () => {
    if (validationError) { toast.error(validationError); return; }
    const name = saveName.trim() || `Custom ${design.rows}×${design.cols}`;
    const desc = description.trim();
    if (!desc) {
      setTab("save");
      toast.error("Add a description so other players know what makes this game special. You can ask the AI to help.");
      return;
    }
    setSaving(true);
    try {
      toast.info("Saving, and drawing the tutorial…");
      const tutorial = await buildTutorialBestEffort(name, desc);
      const saved = saveSavedGame(name, design, { description: desc, tutorial });
      copyLessons(draftId(design), `saved:${saved.id}`);
      copyTraining(draftId(design), `saved:${saved.id}`);
      toast.success(`Saved "${name}"`);
      setSaveName("");
      setDescription("");
    } finally {
      setSaving(false);
    }
  };

  const handlePublish = async () => {
    if (validationError) { toast.error(validationError); return; }
    const name = saveName.trim() || `Custom ${design.rows}×${design.cols}`;
    const desc = description.trim();
    if (!desc) {
      setTab("save");
      toast.error("Say how it works first, under Save.");
      return;
    }
    setPublishing(true);
    try {
      toast.info("Sharing it and writing the tutorial…");
      const tutorial = await buildTutorialBestEffort(name, desc);
      const res = await publish({
        data: {
          gameId: publishedGameId,
          name,
          description: desc,
          design: design as unknown as Record<string, unknown>,
          tutorial: (tutorial ?? null) as unknown as Record<string, unknown> | null,
          // Only set for brand-new listings — updates ignore this field server-side.
          remixedFromId: publishedGameId ? null : remixedFromId,
        },
      });
      setPublishedGameId(res.id);
      copyLessons(draftId(design), `published:${res.id}`);
      copyTraining(draftId(design), `published:${res.id}`);
      // What was trained here goes along with a new game. For a game that's already out, the
      // maker decides that under Practice.
      const trained = res.updated ? null : officialFrom(loadTraining(draftId(design), design));
      if (trained?.learned) {
        await ship({ data: { gameId: res.id, opponent: { ...trained } } }).catch(() => {
          toast.message("The game is shared, but its trained opponent didn't go along. You can add it under Practice.");
        });
      }
      const url = `${window.location.origin}/g/${res.slug}`;
      try { await navigator.clipboard.writeText(url); } catch {}
      toast.success(res.updated ? "Updated for everyone." : "Shared. The link is copied.");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't publish");
    } finally {
      setPublishing(false);
    }
  };

  return (
    <VariantLooks art={design.art} asMade={audience === "everyone"}>
    <AppShell
      title="Design a game"
      back="/create"
      width="full"
      className="pt-0"
      actions={<Button onClick={startGame} disabled={!!validationError}><Play /> Play</Button>}
    >
        <BoardBeside
          rows={design.rows}
          cols={design.cols}
          bar={
            <div className="flex items-center gap-2">
              <Input aria-label="Name" value={saveName} onChange={(e) => setSaveName(e.target.value)} placeholder="Name it" className="h-11 min-w-0 flex-1" />
              <Button onClick={handleSave} variant="outline" className="h-11 px-3" disabled={!!validationError || saving || publishing} title="Save on this device. Only you can play it.">
                <Save /> {saving ? "Saving…" : "Save"}
              </Button>
              <Button onClick={handlePublish} variant="outline" className="h-11 px-3" disabled={!!validationError || saving || publishing} title={publishedGameId ? "Update the shared game" : "Share with everyone"}>
                <Share2 /> {publishing ? "One moment…" : publishedGameId ? "Update" : "Share"}
              </Button>
            </div>
          }
          board={
            <DesignerBoard
              design={design}
              registry={registry}
              onChange={setPlacements}
              mirror={mirror}
              selectedSquare={selectedSquare}
              onSelectSquare={(sq) => {
                if (sq) setTab("rules");
                handleSelectSquare(sq);
              }}
            />
          }
          note={
            <>
              {selectedSquare && (
                <div className="flex items-center gap-2 text-xs">
                  <span className="text-muted-foreground">
                    Pick a piece, or
                  </span>
                  <Button size="sm" variant="outline" onClick={clearSelectedSquare}>Clear square</Button>
                  <Button size="sm" variant="ghost" onClick={() => setSelectedSquare(null)}>Cancel</Button>
                </div>
              )}
              {validationError && (
                <div className="text-xs text-destructive flex items-center gap-1">
                  <Sparkles className="h-3 w-3" /> {validationError}
                </div>
              )}
            </>
          }
        >
          <Tabs value={tab} onValueChange={(v) => setTab(v as Tab)}>
            <TabsList>
              <TabsTrigger value="rules">Rules</TabsTrigger>
              <TabsTrigger value="looks">Looks</TabsTrigger>
              <TabsTrigger value="practice">Practice</TabsTrigger>
              <TabsTrigger value="save">Save</TabsTrigger>
            </TabsList>
            <TabsContent value="rules" className="mt-4 space-y-3">
              <p className="text-sm">Change how pieces move and how you win.</p>
              <div className="w-full flex min-h-11 items-center justify-between text-sm">
                <span className="text-muted-foreground">
                  {design.rows}×{design.cols}, {design.placements.length} pieces
                </span>
                <label className="flex items-center gap-2 cursor-pointer">
                  <Checkbox checked={mirror} onCheckedChange={(v) => setMirror(v === true)} />
                  Black mirrors White
                </label>
              </div>
              <div className="space-y-3">
                <aside className="space-y-3">
                  <BoardSizePicker rows={design.rows} cols={design.cols} onChange={setSize} />
                  <PresetPicker
                    onApply={applyPreset}
                    userPresets={userPresets}
                    onSaveCurrentAsPreset={saveCurrentAsPreset}
                    onRenameUserPreset={renameUserPreset}
                    onDeleteUserPreset={removeUserPreset}
                  />
                  <div className="prism-panel space-y-2 rounded-xl border p-3">
                    <h3 className="title-card">Pawn swap</h3>
                    <p className="text-xs text-muted-foreground">
                      Turn every pawn on the board into a Shapeshifter Pawn, or back.
                    </p>
                    <div className="flex flex-col gap-1.5">
                      <Button size="sm" variant="outline" onClick={() => swapPawns("P", "S")}>
                        Pawns to Shapeshifters
                      </Button>
                      <Button size="sm" variant="outline" onClick={() => swapPawns("S", "P")}>
                        Shapeshifters to pawns
                      </Button>
                    </div>
                  </div>
                </aside>
                <aside className="space-y-3">
                  <PiecePalette
                    pieces={allPieceDefs}
                    color={paletteColor}
                    onColorChange={setPaletteColor}
                    reserves={design.reserves}
                    onReserveChange={setReserve}
                    selectedPiece={selectedPiece}
                    onSelectPiece={handleSelectPiece}
                    hasSquareSelected={!!selectedSquare}
                    removableIds={design.customPieces.map((p) => p.id)}
                    onRemovePiece={(id) => {
                      setDesign((d) => ({
                        ...d,
                        customPieces: d.customPieces.filter((p) => p.id !== id),
                        placements: d.placements.filter((p) => p.pieceId !== id),
                        reserves: {
                          w: Object.fromEntries(Object.entries(d.reserves.w).filter(([k]) => k !== id)) as typeof d.reserves.w,
                          b: Object.fromEntries(Object.entries(d.reserves.b).filter(([k]) => k !== id)) as typeof d.reserves.b,
                        },
                      }));
                      if (selectedPiece === id) setSelectedPiece(null);
                      toast.success("Removed from this game.");
                    }}
                  />
                  <PieceLibraryPanel
                    alreadyInDesign={design.customPieces.map((p) => p.id)}
                    onAdd={(def) => {
                      setDesign((d) => ({
                        ...d,
                        customPieces: d.customPieces.some((p) => p.id === def.id)
                          ? d.customPieces
                          : [...d.customPieces, def],
                      }));
                    }}
                    onRemoveFromDesign={(id) => {
                      setDesign((d) => ({
                        ...d,
                        customPieces: d.customPieces.filter((p) => p.id !== id),
                        placements: d.placements.filter((p) => p.pieceId !== id),
                        reserves: {
                          w: Object.fromEntries(Object.entries(d.reserves.w).filter(([k]) => k !== id)) as typeof d.reserves.w,
                          b: Object.fromEntries(Object.entries(d.reserves.b).filter(([k]) => k !== id)) as typeof d.reserves.b,
                        },
                      }));
                      if (selectedPiece === id) setSelectedPiece(null);
                    }}
                  />
                  <div className="prism-panel space-y-2 rounded-xl border p-3">
                    <h3 className="title-card">Our special pieces</h3>
                    <p className="text-xs text-muted-foreground">
                      King's Hand, Archer, Dragon, Barricade, Portal, Necromancer, Shapeshifter Pawn, Juggernaut, Assassin, Wizard and Prism.
                    </p>
                  </div>
                </aside>
              </div>
            </TabsContent>
            <TabsContent value="looks" className="mt-4 space-y-5">
              <p className="text-sm">{LOOKS_LINE}</p>
              <LooksPanel
                art={design.art}
                maker={{
                  audience,
                  onAudience: setAudience,
                  onArt: (art) => setDesign((d) => ({ ...d, art })),
                  pieces: piecesInGame,
                }}
              />
            </TabsContent>
            <TabsContent value="practice" className="mt-4">
              <PracticePanel
                id={draftId(design)}
                design={design}
                problem={validationError}
                shipTo={publishedGameId ? { gameId: publishedGameId, name: saveName.trim() || "this game" } : null}
                shipsOnShare={!publishedGameId}
              />
            </TabsContent>
            <TabsContent value="save" className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="game-name">Name</Label>
                <Input id="game-name" value={saveName} onChange={(e) => setSaveName(e.target.value)} placeholder="What's it called?" />
              </div>
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <Label htmlFor="game-desc">How it works</Label>
                  <Button type="button" size="sm" variant="ghost" onClick={handleAiDescription} disabled={aiBusy || !!validationError}>
                    <Wand2 /> {aiBusy ? "Writing…" : "Write it for me"}
                  </Button>
                </div>
                <Textarea
                  id="game-desc"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  maxLength={2000}
                  rows={4}
                  placeholder="The board, the special pieces, and how you win."
                />
                <p className="text-xs text-muted-foreground">New players see this first, and we turn it into a short tutorial.</p>
              </div>
              <div className="grid gap-2 sm:grid-cols-2">
                <Button onClick={handleSave} variant="outline" disabled={!!validationError || saving || publishing}>
                  <Save /> {saving ? "Saving…" : "Save on this device"}
                </Button>
                <Button onClick={handlePublish} variant="outline" disabled={!!validationError || saving || publishing}>
                  <Share2 /> {publishing ? "One moment…" : publishedGameId ? "Update the shared game" : "Share with everyone"}
                </Button>
              </div>
            </TabsContent>
          </Tabs>
        </BoardBeside>
    </AppShell>
    </VariantLooks>
  );
}

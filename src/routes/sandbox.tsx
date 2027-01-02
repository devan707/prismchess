import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { BoardSizePicker } from "@/components/designer/BoardSizePicker";
import { PresetPicker } from "@/components/designer/PresetPicker";
import { QuickPieces } from "@/components/designer/QuickPieces";
import { PiecePalette } from "@/components/designer/PiecePalette";
import { GameRules } from "@/components/make/GameRules";
import { DesignerBoard } from "@/components/designer/DesignerBoard";
import { MirrorNote, mirrorExplained, noteMirrorExplained } from "@/components/designer/MirrorNote";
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
import { askAfterSaving } from "@/components/designer/ShareAsk";
import { ShareGame } from "@/components/designer/ShareGame";
import { noteShared } from "@/game/library";
import { noteAnswer, shareNext } from "@/lib/share-ask";
import { GONE_LINE, pieceLegend, SHARED_COPY_GONE, useKeepGame } from "@/components/designer/useKeepGame";
import { startOf } from "@/lib/playable";
import { rememberMade } from "@/lib/make-draft";
import { loadWork, saveWork, takeJustMade, unfinishedWork, type SandboxWork } from "@/lib/sandbox-work";
import { mayReplaceWork } from "@/components/designer/mayReplaceWork";
import { getAccountUser } from "@/lib/guest";
import { signInTo } from "@/lib/redirect-after-auth";
import { ask } from "@/components/ui/ask";
import { buildBaseTutorial, fitGuide, type GameTutorial } from "@/game/tutorials";
import { list } from "@/game/explain";
import { SIZE_WORDS, sizeOf } from "@/game/big";
import { mirrorSquare, pieceCount, refit, undoMirrored, writeSquare, type MirroredStep } from "@/game/placing";
import { cutSquares, goneAt, goneSquares, markGoals, sizeInWords, withSquares } from "@/game/squares";
import { startProblem } from "@/game/rules";
import { buildRegistry, PIECE_LIBRARY, STANDARD_PIECE_IDS, BUILTIN_CUSTOM_IDS } from "@/game/pieces";
import type { Color, Design, PieceDef, PieceId, Placement, Square } from "@/game/types";
import { AppShell } from "@/components/shell/AppShell";
import { Bot, Box, Flag, Pencil, Play, Plus, Save, Sparkles, Swords, Wand2, Share2 } from "@/components/icons";
import { toast } from "sonner";
import { useServerFn } from "@tanstack/react-start";
import { MyChest } from "@/components/pieces/maker/Chest";
import { usePaid } from "@/components/pieces/maker/Paid";
import { SHARDS } from "@/lib/shards";
import { suggestGameDescription } from "@/lib/tutorial.functions";
import { gamePost } from "@/lib/post";
import { openShare } from "@/lib/social-store";
import { getMyPublishedGame, getPublishedGame } from "@/lib/social.functions";
import { PieceLibraryPanel } from "@/components/pieces/PieceLibraryPanel";
import { BoardBeside } from "@/components/looks/BoardBeside";
import { LOOKS_LINE, LooksPanel, tidyArt, type Audience } from "@/components/looks/LooksPanel";
import { PieceSheet } from "@/components/make/PieceSheet";
import { PieceTile } from "@/components/make/PieceTile";
import { useLookDrawings } from "@/components/make/useLookDrawings";
import { slotsOf, swapPiece } from "@/game/templates";
import type { PieceLook } from "@/looks/types";
import { GameSoFar } from "@/components/make/GameSoFar";
import { PartTabs, type Part } from "@/components/make/PartTabs";
import { VariantLooks } from "@/looks/context";

type Tab = "pieces" | "board" | "rules" | "looks" | "practice" | "save";

/** What counts as the maker's work. The guide is written for them. */
const snapshot = (name: string, description: string, design: Design) => JSON.stringify([name, description, design]);

const PARTS: Part<Tab>[] = [
  { id: "pieces", name: "Pieces", icon: Swords }, { id: "board", name: "Board", icon: Box }, { id: "rules", name: "Rules", icon: Flag },
  { id: "looks", name: "Looks", icon: Wand2 }, { id: "practice", name: "Opponent", icon: Bot }, { id: "save", name: "About", icon: Pencil },
];

export const Route = createFileRoute("/sandbox")({
  validateSearch: (search: Record<string, unknown>): { edit?: string; duplicate?: string; remix?: string; open?: "work" | "blank"; tab?: string } => ({
    tab: typeof search.tab === "string" ? search.tab : undefined,
    edit: typeof search.edit === "string" ? search.edit : undefined,
    duplicate: typeof search.duplicate === "string" ? search.duplicate : undefined,
    remix: typeof search.remix === "string" ? search.remix : undefined,
    open: search.open === "work" || search.open === "blank" ? search.open : undefined,
  }),
  head: () => ({
    meta: [
      { title: "Design a game · Prism Chess" },
      { name: "description", content: "Design custom chess boards and pieces. Save your inventions and play them against the computer." },
      { property: "og:title", content: "Design a game · Prism Chess" },
      { property: "og:description", content: "Create your own chess board, pieces and rules." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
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
  // What mirroring did since its note came up. Empty: no note.
  const [mirrored, setMirrored] = useState<MirroredStep[]>([]);
  const tab = (["pieces", "board", "rules", "looks", "practice", "save"].includes(search.tab ?? "") ? search.tab : "pieces") as Tab;
  const setTab = (tab: Tab) => void navigate({ to: "/sandbox", search: { ...search, tab }, replace: true, resetScroll: false });
  const [audience, setAudience] = useState<Audience>("everyone");
  const [saveName, setSaveName] = useState("");
  const [description, setDescription] = useState("");
  const [aiBusy, setAiBusy] = useState(false);
  const [saving, setSaving] = useState(false);
  const [selectedSquare, setSelectedSquare] = useState<Square | null>(null);
  // While it's on, a tap on the board cuts a square out or brings it back.
  const [cutting, setCutting] = useState(false);
  // The same for the squares to get to, for both sides or one.
  const [marking, setMarking] = useState<{ whose?: Color } | null>(null);
  // What stood on the squares cut out since then, so one tapped by mistake comes back with its piece.
  const lifted = useRef(new Map<string, Placement>());
  const [selectedPiece, setSelectedPiece] = useState<PieceId | "erase" | null>(null);
  /** They came here from making this one, so it's picked already. */
  const [justMade, setJustMade] = useState<PieceId | null>(null);
  const suggestDesc = useServerFn(suggestGameDescription);
  const paid = usePaid(SHARDS.small, "The Wizard can write a line about your game.");
  const ship = useServerFn(shipGameOpponent);
  const keep = useKeepGame();
  const fetchMyGame = useServerFn(getMyPublishedGame);
  const fetchPublicGame = useServerFn(getPublishedGame);
  const [publishing, setPublishing] = useState(false);
  const [publishedGameId, setPublishedGameId] = useState<string | null>(null);
  // Set when this sandbox session is a remix of an existing published variant —
  // recorded on publish so the new listing keeps a link back to the original
  // author for credit display.
  const [remixedFromId, setRemixedFromId] = useState<string | null>(null);
  // The game saved on this device that is being edited, and the template page it came from.
  const [savedId, setSavedId] = useState<string | undefined>();
  const [make, setMake] = useState<string | undefined>();
  // The guide new players get, once the maker has seen or written it.
  const [guide, setGuide] = useState<GameTutorial | undefined>();
  const [sharing, setSharing] = useState(false);

  // ?open=work  → what was open here a moment ago, a saved game, or a game from /make.
  // ?open=blank → an empty board.
  // ?edit=<gameId>    → owner edit: updates the same listing on Publish.
  // ?duplicate=<gameId> → owner duplicate: hydrate then save as NEW.
  // ?remix=<slug>     → public remix: hydrate from any published variant
  //                     (yours or someone else's) and save as a NEW listing.
  // Nothing     → the game they hadn't finished, or standard chess.
  const [ready, setReady] = useState(false);
  const [resumed, setResumed] = useState(false);
  // The game as it was opened or last saved, to know whether anything changed since.
  const clean = useRef(snapshot("", "", design));
  const [keptCount, setKeptCount] = useState(0);

  const open = (w: SandboxWork) => {
    setDesign(w.design);
    setMirrored([]);
    setCutting(false);
    lifted.current.clear();
    setSaveName(w.name);
    setDescription(w.description);
    setSavedId(w.savedId);
    setPublishedGameId(w.publishedId ?? null);
    setRemixedFromId(w.remixedFromId ?? null);
    setMake(w.make);
    setGuide(w.guide);
    clean.current = w.unsaved ? "" : snapshot(w.name, w.description, w.design);
    setReady(true);
  };
  const resume = (w: SandboxWork) => { open(w); setResumed(true); };
  const fresh = (preset: "classic" | "empty") => open({ name: "", description: "", design: buildDefaultDesign(8, 8, preset) });

  useEffect(() => {
    const { edit, duplicate, remix } = search;
    // The address changes to "work" once something is open, so a reload finds it. It's all here already.
    if (ready && search.open === "work") return;
    let cancelled = false;
    (async () => {
      const left = unfinishedWork();
      if (search.open === "work") {
        const w = loadWork(), made = takeJustMade();
        if (!w) return fresh("classic");
        open(w);
        if (made && w.design.customPieces.some((p) => p.id === made)) { setSelectedPiece(made); setJustMade(made); }
        return;
      }
      if (!search.open && !edit && !duplicate && !remix) return left ? resume(left) : fresh("classic");
      if (left && edit && left.publishedId === edit) return resume(left);
      await null; // The page has to be drawn before it can ask.
      if (left && !(await mayReplaceWork())) return cancelled ? undefined : resume(left);
      if (cancelled) return;
      if (search.open === "blank") return fresh("empty");
      try {
        let row: { id: string; name: string; description: string; design: unknown; tutorial?: unknown } | null = null;
        if (remix) {
          const res = await fetchPublicGame({ data: { slug: remix } });
          if (res?.game) row = { id: res.game.id, name: res.game.name, description: res.game.description, design: res.game.design, tutorial: res.game.tutorial };
        } else {
          const mine = await fetchMyGame({ data: { gameId: (edit ?? duplicate)! } });
          if (mine) row = mine as unknown as typeof row;
        }
        if (cancelled) return;
        if (!row) return left ? resume(left) : fresh("classic");
        const copy = !edit;
        open({
          name: copy ? `${row.name} (remix)` : row.name,
          description: row.description,
          design: row.design as unknown as Design,
          guide: (row.tutorial as GameTutorial | null) ?? undefined,
          publishedId: copy ? null : row.id,
          // Record the original-author link so credit survives republish.
          remixedFromId: copy ? row.id : null,
        });
        toast.info(
          remix
            ? `Remixing "${row.name}". Change what you like, then share it as your own.`
            : duplicate
              ? `A copy of "${row.name}". Give it a new name before you share it.`
              : `Editing "${row.name}". Sharing updates the game players see.`,
        );
      } catch (e) {
        if (cancelled) return;
        toast.error(e instanceof Error ? e.message : "Couldn't load that game");
        if (left) resume(left);
        else fresh("classic");
      }
    })();
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search.open, search.edit, search.duplicate, search.remix, fetchMyGame, fetchPublicGame]);

  const work: SandboxWork = {
    name: saveName, description, design, guide, savedId, publishedId: publishedGameId, remixedFromId, make,
    unsaved: snapshot(saveName, description, design) !== clean.current,
  };
  useEffect(() => {
    if (!ready) return;
    saveWork(work);
    if (search.open !== "work" && work.unsaved) void navigate({ to: "/sandbox", search: { ...search, open: "work" }, replace: true, resetScroll: false });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, saveName, description, design, guide, savedId, publishedGameId, remixedFromId, make, keptCount]);
  /** Saved or shared as it stands. */
  const nowKept = (name: string, words: string) => {
    clean.current = snapshot(name, words, design);
    setResumed(false);
    setKeptCount((n) => n + 1);
  };
  /** Leaves for another page. Coming back finds the board as it was. */
  const leaveFor = async (go: () => unknown) => {
    saveWork(work);
    await navigate({ to: "/sandbox", search: { ...search, open: "work" }, replace: true });
    go();
  };
  const startFresh = async () => {
    if (!(await ask({ title: `Leave ${saveName.trim() || "this game"} for good?`, line: savedId || publishedGameId ? "The changes you haven't saved go away. The copy you saved or shared stays." : "It isn't saved anywhere else.", yes: "Start fresh", no: "Keep it", danger: true }))) return;
    setResumed(false);
    fresh("classic");
  };
  // Back from signing in to share it.
  useEffect(() => {
    if (ready && shareNext()) void getAccountUser().then((user) => { if (user) setSharing(true); });
  }, [ready]);
  const askShare = async () => {
    if (await getAccountUser()) return setSharing(true);
    shareNext(true);
    toast.message("Sharing with everyone needs a free account. Your game waits here.");
    void leaveFor(() => navigate(signInTo("/sandbox?open=work")));
  };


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
    setDesign((d) => refit(withSquares({ ...d, rows, cols, placements: d.placements.filter((p) => p.r < rows && p.c < cols) }, d.squares ?? [])));
    setMirrored([]);
    lifted.current.clear();
    setSelectedSquare(null);
  };


  const changeCutting = (on: boolean) => {
    setCutting(on);
    setMarking(null);
    setSelectedSquare(null);
    setSelectedPiece(null);
    lifted.current.clear();
  };
  const changeMarking = (on: boolean, whose?: Color) => {
    changeCutting(false);
    setMarking(on ? { whose } : null);
  };
  /** Stars on squares. "Black mirrors White" puts Black's on the other side. */
  const mark = (cells: Square[], on: boolean) => {
    const whose = marking?.whose, far = mirror ? cells.map((s) => mirrorSquare(s, design.rows, design.cols)) : [];
    setDesign((d) => markGoals(markGoals(d, far, on, whose && (whose === "w" ? "b" : "w")), cells, on, whose));
  };
  /** Cuts squares out or brings them back. "Black mirrors White" does the same on the other side. */
  const cut = (cells: Square[], gone: boolean) => {
    const all = mirror ? [...cells, ...cells.map((s) => mirrorSquare(s, design.rows, design.cols))] : cells;
    const on = (p: Square) => all.some((s) => s.r === p.r && s.c === p.c);
    if (gone) for (const p of design.placements) if (on(p)) lifted.current.set(`${p.r},${p.c}`, p);
    const back = gone ? [] : all.flatMap((s) => lifted.current.get(`${s.r},${s.c}`) ?? []);
    for (const p of back) lifted.current.delete(`${p.r},${p.c}`);
    setMirrored([]);
    setDesign((d) => {
      const next = cutSquares(d, all, gone);
      const free = back.filter((p) => !next.placements.some((q) => q.r === p.r && q.c === p.c));
      return refit(free.length ? { ...next, placements: [...next.placements, ...free] } : next);
    });
  };
  /** A starting layout skips the squares that aren't there. */
  const onBoard = (d: Design, placements: Placement[]) => {
    const gone = goneAt(d);
    return placements.filter((p) => !gone(p.r, p.c));
  };

  const [userPresets, setUserPresets] = useState<UserPreset[]>(() => {
    if (typeof window === "undefined") return [];
    return loadUserPresets();
  });

  const applyPreset = (id: string) => {
    setMirrored([]);
    lifted.current.clear();
    if (id.startsWith("user:")) {
      const uid = id.slice(5);
      const preset = userPresets.find((p) => p.id === uid);
      if (!preset) return;
      setDesign((d) => refit({ ...d, placements: onBoard(d, buildUserPresetPlacements(preset, d.rows, d.cols)) }));
      setSelectedSquare(null);
      return;
    }
    const preset = PRESETS.find((p) => p.id === id);
    if (!preset) return;
    setDesign((d) => ({ ...d, placements: onBoard(d, preset.build(d.rows, d.cols)) }));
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


  // ── Changing a kind of piece: its look, its moves, or another piece in its place ──
  const [changing, setChanging] = useState<PieceId | null>(null);
  const drawings = useLookDrawings(make ?? savedId ?? "work");
  const slots = useMemo(() => slotsOf(design, design), [design]), slot = slots.find((x) => x.id === changing);
  const setLook = (id: PieceId, look: PieceLook | null) => {
    setDesign((d) => {
      const { [id]: _was, ...looks } = d.art?.looks ?? {}, { art: _art, ...rest } = d, art = tidyArt({ ...d.art, looks: look ? { ...looks, [id]: look } : looks });
      return art ? { ...rest, art } : rest;
    });
    setChanging(null);
  };
  const swap = (from: PieceId, to: PieceDef, keepLook?: boolean) => {
    const next = swapPiece(design, from, to, design), size = sizeOf(to);
    if (size && !next.placements.some((p) => p.pieceId === to.id)) return void toast.error(`${to.name} stands on ${SIZE_WORDS[size]}, and there's no room for that here. Pick another piece.`);
    // Those that wait beside the board change along.
    const waiting = (side: Color) => { const { [from]: n, ...rest } = next.reserves[side]; return n && from !== to.id ? { ...rest, [to.id]: n } : next.reserves[side]; };
    const look = design.art?.looks?.[from];
    setDesign({ ...next, reserves: { w: waiting("w"), b: waiting("b") }, ...(keepLook && look ? { art: { ...next.art, looks: { ...next.art?.looks, [to.id]: look } } } : {}) });
    setSelectedPiece(null); setSelectedSquare(null); setMirrored([]);
    setChanging(null);
  };

  /** Off-board reserves follow "Mirror to Black" too, so both sides start with the same. */
  const setReserve = (pieceId: PieceId, color: Color, count: number) => {
    const sides: Color[] = mirror ? ["w", "b"] : [color];
    setDesign((d) => {
      const reserves = { ...d.reserves };
      for (const side of sides) reserves[side] = { ...reserves[side], [pieceId]: count };
      return { ...d, reserves };
    });
  };

  /** Every way to place, move or clear a piece ends here. */
  const writeAt = (sq: Square, pieceId: PieceId | null, color: Color) => {
    const done = writeSquare(design.placements, design.rows, design.cols, sq, pieceId, color, mirror, goneAt(design), registry);
    if (!done) return void toast.error(`There's no room here. ${registry[pieceId!]?.name ?? "It"} stands on ${SIZE_WORDS[sizeOf(registry[pieceId!]) ?? "wide"]}, and all of them have to be free.`);
    setPlacements(done.placements);
    const step = done.mirrored;
    if (step && !mirrorExplained()) setMirrored((steps) => [...steps, step]);
  };

  /** Turning it off by hand only stops new copies. The note's button also takes back the ones it's about. */
  const changeMirror = (on: boolean) => {
    setMirror(on);
    setMirrored([]);
    noteMirrorExplained();
  };
  const turnMirrorOff = () => {
    setPlacements(undoMirrored(design.placements, mirrored));
    changeMirror(false);
    toast.message("Black no longer mirrors White. You can turn it back on under Pieces.");
  };

  /** Click-to-edit orchestration */
  const handleSelectSquare = (sq: Square | null) => {
    if (!sq) { setSelectedSquare(null); return; }
    if (selectedPiece) {
      // It stays in hand, so that a row of pawns is one pick and eight taps.
      turned.current = false;
      writeAt(sq, selectedPiece === "erase" ? null : selectedPiece, paletteColor);
      setSelectedSquare(null);
      return;
    }
    setSelectedSquare(sq);
  };

  // "Black, then Pawn" with a white pawn still in hand means a black pawn, not putting it away.
  const turned = useRef(false);
  const changeColor = (c: Color) => { turned.current = c !== paletteColor && !!selectedPiece; setPaletteColor(c); };
  const handleSelectPiece = (id: PieceId | "erase" | null) => {
    const keep = !id && turned.current;
    turned.current = false;
    if (keep) return;
    if (id) { setCutting(false); setMarking(null); }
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

  const validationError = useMemo(() => validateDesign(design, registry) ?? startProblem(design), [design, registry]);

  const handleAiDescription = async () => {
    if (validationError) { toast.error(validationError); return; }
    if (!paid.begin()) return;
    setAiBusy(true);
    try {
      const res = await suggestDesc({
        data: {
          name: saveName.trim() || `Custom ${design.rows}×${design.cols}`,
          pieceLegend: pieceLegend(design),
          rows: design.rows,
          cols: design.cols,
        },
      });
      if (res.chest) paid.setChest(res.chest);
      if (res.ok) {
        setDescription(res.description);
      } else {
        toast.error(res.error);
      }
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "AI request failed.");
    } finally {
      setAiBusy(false);
    }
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
      tutorial: guide ? fitGuide(guide, design) : buildBaseTutorial({ name, description, design }),
      savedId,
      remixedFromId,
    });
    void leaveFor(() => navigate(startOf(id)));
  };

  const handleSave = async () => {
    if (validationError) { toast.error(validationError); return; }
    const name = saveName.trim() || `Custom ${design.rows}×${design.cols}`;
    const desc = description.trim();
    if (!desc) {
      setTab("save");
      toast.error("Add a description so other players know what makes this game special. The Wizard can write it for you.");
      return;
    }
    setSaving(true);
    try {
      const words = { name, description: desc };
      const tutorial = guide ? fitGuide(guide, design) : buildBaseTutorial({ ...words, design });
      // The copy kept for a closed tab makes room for the real one.
      saveWork({ ...work, unsaved: false });
      const game = keep.keepHere(words, design, { id: savedId, tutorial, sharedId: publishedGameId ?? undefined, remixedFromId });
      setSavedId(game.id);
      if (make) rememberMade(game.id, make);
      setSaveName(name);
      setDescription(desc);
      nowKept(name, desc);
      copyLessons(draftId(design), `saved:${game.id}`);
      copyTraining(draftId(design), `saved:${game.id}`);
      toast.success(`Saved "${name}"`);
      if (await askAfterSaving({ ...words, design, tutorial, savedId: game.id, sharedId: publishedGameId ?? undefined })) void askShare();
    } catch (e) {
      saveWork(work);
      toast.error(e instanceof Error ? e.message : "Couldn't save it.");
    } finally {
      setSaving(false);
    }
  };

  const handlePublish = async () => {
    if (validationError || !guide) { toast.error(validationError ?? "Write the guide first."); return; }
    const name = saveName.trim() || `Custom ${design.rows}×${design.cols}`;
    const desc = description.trim();
    setPublishing(true);
    try {
      const res = await keep.share({ name, description: desc }, design, guide, { gameId: publishedGameId, remixedFromId });
      setPublishedGameId(res.id);
      copyLessons(draftId(design), `published:${res.id}`);
      copyTraining(draftId(design), `published:${res.id}`);
      if (savedId) noteShared(savedId, res.id);
      noteAnswer({ name, design, savedId }, "done");
      if (make) rememberMade(res.id, make);
      setSaveName(name);
      setDescription(desc);
      nowKept(name, desc);
      setSharing(false);
      if (res.updated) toast.success(res.draft ? "Saved privately. Add a cover to publish." : "Updated for everyone.");
      openShare({ post: gamePost({ id: res.id, slug: res.slug, name }), name, path: `/g/${res.slug}`, fresh: true });
      // What was trained here goes along with a new game. For a game that's already out, the
      // maker decides that under Opponent.
      const trained = res.updated ? null : officialFrom(loadTraining(draftId(design), design));
      if (trained) {
        await ship({ data: { gameId: res.id, opponent: { ...trained } } }).catch(() => {
          toast.message("The game is shared, but its trained opponent didn't go along. You can add it under Opponent.");
        });
      }
    } catch (e) {
      const why = e instanceof Error ? e.message : "Couldn't share it. Try again.";
      const gone = !!publishedGameId && SHARED_COPY_GONE.test(why);
      if (gone) { setPublishedGameId(null); if (savedId) noteShared(savedId, undefined); }
      toast.error(gone ? GONE_LINE : why);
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
      whole
      className="pt-0"
      actions={<><MyChest /><Button onClick={startGame} disabled={!!validationError}><Play /> Play</Button></>}
    >
        <BoardBeside
          rows={design.rows}
          cols={design.cols}
          big={cutting || !!marking}
          page={tab}
          tabs={<PartTabs label="Parts of your game" parts={PARTS.map((x) => (x.id === "pieces" ? { ...x, n: piecesInGame.length } : x))} on={tab} onPick={(t) => { setTab(t); changeCutting(false); if (marking && t !== "rules") changeMarking(false); if (t !== "pieces") { setSelectedPiece(null); setSelectedSquare(null); } }} />}
          bar={
            <div className="flex items-center gap-2">
              <Input aria-label="Name" value={saveName} onChange={(e) => setSaveName(e.target.value)} placeholder="Name it" className="h-11 min-w-0 flex-1" />
              <Button onClick={handleSave} variant="outline" className="h-11 px-3" disabled={!!validationError || saving || publishing} title="Save on this device. Only you can play it.">
                <Save /> {saving ? "Saving…" : "Save"}
              </Button>
              <Button onClick={() => void askShare()} variant="outline" className="h-11 px-3" disabled={!!validationError || saving || publishing} title={publishedGameId ? "Update the shared game" : "Share with everyone"}>
                <Share2 /> {publishing ? "One moment…" : publishedGameId ? "Update" : "Share"}
              </Button>
            </div>
          }
          board={
            <DesignerBoard
              design={design}
              registry={registry}
              onWrite={writeAt}
              onCut={cutting ? cut : undefined}
              onMark={marking ? mark : undefined}
              selectedSquare={selectedSquare}
              onSelectSquare={(sq) => {
                if (sq) setTab("pieces");
                handleSelectSquare(sq);
              }}
            />
          }
          note={
            <>
              {tab === "pieces" && !cutting && !marking && <QuickPieces pieces={allPieceDefs} color={paletteColor} selected={selectedPiece} onColor={changeColor} onSelect={handleSelectPiece} />}
              {/* One line that's always there, so picking a piece up moves nothing. */}
              {tab === "pieces" && !cutting && !marking && (
                <div role="status" className="flex h-9 items-center justify-between gap-2 text-sm leading-tight">
                  {selectedSquare ? <><span className="min-w-0 flex-1">Pick a piece for that square</span><button type="button" className="act h-9 min-h-9 underline underline-offset-4" onClick={clearSelectedSquare}>Empty it</button><button type="button" className="act h-9 min-h-9" onClick={() => setSelectedSquare(null)}>Cancel</button></>
                    : selectedPiece ? <><span className="min-w-0 flex-1">{selectedPiece === "erase" ? "Tap every square to clear." : `Tap every square for a ${paletteColor === "w" ? "white" : "black"} ${registry[selectedPiece]?.name ?? "piece"}.`}</span><button type="button" className="act h-9 min-h-9 font-semibold text-foreground underline underline-offset-4" onClick={() => setSelectedPiece(null)}>Done</button></>
                    : <span className={validationError ? "text-destructive" : "text-muted-foreground"}>{validationError ?? "Pick a piece, then tap squares to place it."}</span>}
                </div>
              )}
              {resumed && (
                <div role="status" className="flex items-center justify-between gap-2 text-sm">
                  <span className="text-muted-foreground">You left this one without saving it.</span>
                  <Button size="sm" variant="ghost" className="min-h-11" onClick={() => void startFresh()}>Start fresh</Button>
                </div>
              )}
              {cutting && (
                <div role="status" className="flex items-center justify-between gap-2 text-sm">
                  <span>Tap a square to cut it out. Tap the gap to bring it back.</span>
                  <Button className="min-h-11" onClick={() => changeCutting(false)}>Done</Button>
                </div>
              )}
              {marking && (
                <div role="status" className="flex items-center justify-between gap-2 text-sm">
                  <span>{marking.whose ? `Tap the squares ${marking.whose === "w" ? "White" : "Black"} has to get to.` : "Tap the squares to get to."} Tap one again to take its star off.</span>
                  <Button className="min-h-11" onClick={() => changeMarking(false)}>Done</Button>
                </div>
              )}
              {validationError && !cutting && !marking && tab !== "pieces" && (
                <div className="text-xs text-destructive flex items-center gap-1">
                  <Sparkles className="h-3 w-3" /> {validationError}
                </div>
              )}
            </>
          }
        >
          <>
          <div className="mb-3"><MirrorNote steps={mirrored} onTurnOff={turnMirrorOff} onKeep={() => changeMirror(true)} /></div>
            {tab === "pieces" && <div role="tabpanel" aria-label="pieces" className="space-y-3">
              {justMade && selectedPiece === justMade
                ? <p role="status" className="text-sm font-semibold">Your {registry[justMade]?.name ?? "piece"} is ready. Tap a square to put it on the board.</p>
                : null}
              <div className="w-full flex min-h-11 items-center justify-between text-sm">
                <span className="text-muted-foreground">
                  {sizeInWords(design)}, {pieceCount(design)} pieces
                </span>
                <label className="flex items-center gap-2 cursor-pointer">
                  <Checkbox checked={mirror} onCheckedChange={(v) => changeMirror(v === true)} />
                  Black mirrors White
                </label>
              </div>
                <section className="space-y-2">
                  <div>
                    <h2 className="title-card">Tap a piece to change it</h2>
                    <p className="text-sm text-muted-foreground">How it moves, what it can do and how it looks.</p>
                  </div>
                  <div className="grid grid-cols-4 gap-2">
                    {slots.map((x) => <PieceTile key={x.id} slot={x} changed={!!design.art?.looks?.[x.id]} onClick={() => setChanging(x.id)} />)}
                    <button type="button" onClick={() => void leaveFor(() => navigate({ to: "/pieces/new", search: { for: "game" } }))} className="flex min-h-20 cursor-pointer flex-col items-center justify-center gap-1 rounded-md border border-dashed p-1.5 text-center text-sm font-medium transition hover:border-foreground/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"><Plus aria-hidden className="h-6 w-6" /> New piece</button>
                  </div>
                </section>
                <aside className="space-y-3">
                  <PiecePalette
                    pieces={allPieceDefs}
                    color={paletteColor}
                    onColorChange={changeColor}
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
                    onNewPiece={() => void leaveFor(() => navigate({ to: "/pieces/new", search: { for: "game" } }))}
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
            </div>}
            {tab === "board" && <div role="tabpanel" aria-label="board" className="space-y-3">
                  <BoardSizePicker
                    rows={design.rows}
                    cols={design.cols}
                    onChange={setSize}
                    cutting={cutting}
                    onCutting={changeCutting}
                    cut={goneSquares(design).length}
                    onRestore={() => cut(goneSquares(design), false)}
                  />
                  <PresetPicker
                    onApply={applyPreset}
                    userPresets={userPresets}
                    onSaveCurrentAsPreset={saveCurrentAsPreset}
                    onRenameUserPreset={renameUserPreset}
                    onDeleteUserPreset={removeUserPreset}
                  />

            </div>}
            {tab === "rules" && <div role="tabpanel" aria-label="rules" className="space-y-3">
              <div className="space-y-3">
                <aside className="space-y-3">
                  <div className="prism-panel space-y-3 rounded-lg border p-3">
                    <h3 className="title-card">How it's played</h3>
                    <GameRules design={design} onDesign={setDesign} mirror={mirror} marking={{ on: !!marking, whose: marking?.whose, sides: true, set: changeMarking }} />
                  </div>
                </aside>

              </div>
            </div>}
            {tab === "looks" && <div role="tabpanel" aria-label="looks" className="space-y-5">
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
            </div>}
            {tab === "practice" && <div role="tabpanel" aria-label="practice" className="mt-4">
              <PracticePanel
                id={draftId(design)}
                design={design}
                problem={validationError}
                shipTo={publishedGameId ? { gameId: publishedGameId, name: saveName.trim() || "this game" } : null}
                shipsOnShare={!publishedGameId}
              />
            </div>}
            {tab === "save" && <div role="tabpanel" aria-label="save" className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="game-name">Name</Label>
                <Input id="game-name" value={saveName} onChange={(e) => setSaveName(e.target.value)} placeholder="What's it called?" />
              </div>
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <Label htmlFor="game-desc">How it works</Label>
                  <Button type="button" size="sm" variant="ghost" onClick={handleAiDescription} disabled={aiBusy || !!validationError || paid.short}>
                    <Wand2 /> {aiBusy ? "Writing…" : "Write it for me"}
                  </Button>
                </div>
                {paid.note && <p className="text-right text-xs tabular-nums text-muted-foreground">{paid.note}</p>}
                {paid.sheet}
                <Textarea
                  id="game-desc"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  maxLength={2000}
                  rows={4}
                  placeholder="The board, the special pieces, and how you win."
                />
                <p className="text-xs text-muted-foreground">New players see this first. When you share it, you can read and change the guide we write from it.</p>
              </div>
              <div className="grid gap-2 sm:grid-cols-2">
                <Button onClick={handleSave} variant="outline" disabled={!!validationError || saving || publishing}>
                  <Save /> {saving ? "Saving…" : "Save on this device"}
                </Button>
                <Button onClick={() => void askShare()} variant="outline" disabled={!!validationError || saving || publishing}>
                  <Share2 /> {publishing ? "One moment…" : publishedGameId ? "Update the shared game" : "Share with everyone"}
                </Button>
              </div>
            </div>}
          {tab !== "practice" && <div className="mt-4"><GameSoFar design={design} onOpen={setTab} /></div>}
          </>
        </BoardBeside>
        {slot && (
          <PieceSheet
            key={slot.id}
            design={design}
            slot={slot}
            drawings={drawings}
            noCastling={false}
            onAccount={() => { toast.message("Having something drawn needs a free account. Your game waits here."); void leaveFor(() => navigate(signInTo("/sandbox?open=work"))); }}
            onClose={() => setChanging(null)}
            onLook={(look) => setLook(slot.id, look)}
            onSwap={(to, keepLook) => swap(slot.id, to, keepLook)}
            onPutBack={() => setChanging(null)}
          />
        )}
        <ShareGame
          open={sharing}
          onOpenChange={setSharing}
          name={saveName.trim() || `Custom ${design.rows}×${design.cols}`}
          about={description}
          onAbout={setDescription}
          design={design}
          guide={guide}
          onGuide={setGuide}
          write={keep.tutorialFor}
          updating={!!publishedGameId}
          busy={publishing}
          onShare={() => void handlePublish()}
        />
    </AppShell>
    </VariantLooks>
  );
}

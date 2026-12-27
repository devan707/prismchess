import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { Button } from "@/components/ui/button";
import { Input, NativeSelect } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  ABSOLUTE_DIR_OPTIONS,
  RELATIVE_DIR_OPTIONS,
  RANGED_TIMING_OPTIONS,
  OPTION_KIND_OPTIONS,
  CONDITION_OPTIONS,
  RANGED_MAX_DISTANCE,
  MAX_RANGED_OPTIONS,
  compileOption,
  compileRangedAttack,
  defaultStep,
  defaultOption,
  defaultRangedAttack,
  defaultRangedAttackOption,
  type MoveOption,
  type MoveOptionKind,
  type MoveCondition,
  type MoveStep,
  type RangedAttack,
  type RangedAttackOption,
  type RangedTiming,
  type StepDirAbs,
  type StepDirRel,
} from "@/game/customMovement";
import { PieceReachPreview } from "./PieceReachPreview";
import { FarSide, giftError, PowerStep } from "./PowerFields";
import { PieceTestBoard } from "./PieceTestBoard";
import { HowItMoves } from "./HowItMoves";
import { AlsoLike, MAX_OPTIONS } from "./AlsoLike";
import { StartFrom } from "./StartFrom";
import { PieceById } from "@/components/chess/PieceGlyph";
import { PieceWorthBadge } from "@/components/pieces/PieceWorthBadge";
import type { Power } from "@/game/powers";
import type { PieceDef, PieceId } from "@/game/types";
import { AttackFxPicker } from "@/components/fx/AttackFxPicker";
import { PieceSounds } from "@/components/fx/PieceSounds";
import type { PieceFx } from "@/fx/types";
import { estimatePiecePoints } from "@/game/pieceValue";
import { did } from "@/lib/levels";
import { requestPieceAbility, savePiece, updatePiece } from "@/lib/piece-builder.functions";
import { getMyArt, removeArt, uploadArt, type ArtStatus } from "@/lib/art.functions";
import { ArtPickButton, type EditedArt } from "@/components/art/ArtEditor";
import { ArtStatusNote } from "@/components/art/ArtStatusNote";
import { EmojiFinder } from "@/components/pieces/EmojiFinder";
import { LookPicker } from "@/components/looks/LookPicker";
import type { PieceLook } from "@/looks/types";
import { Images, Plus, Sparkles, Trash2, Upload } from "@/components/icons";
import { toast } from "sonner";
import { ask } from "@/components/ui/ask";
import { getAccountUser } from "@/lib/guest";
import { dropPieceDraft, loadPieceDraft, pictureToText, savePieceDraft, textToPicture, type PieceDraft, type PieceFields } from "@/lib/piece-draft";
import { ownLook, ownMoves, startFields, startName, type PieceStart } from "@/lib/piece-start";
import { signInTo } from "@/lib/redirect-after-auth";

export interface PieceBuilderInitial {
  pieceId: string;
  slug: string;
  name: string;
  description: string;
  def: PieceDef;
  visibility: "private" | "public";
  imageUrl: string | null;
}

interface Props {
  onSaved?: (pieceId: string, def: PieceDef, slug?: string) => void;
  /** Pre-fill from an existing piece AND save back to that same record (edit
   *  in place). The user's own published games that embed this piece are
   *  auto-refreshed server-side; other people's games stay frozen. */
  initial?: PieceBuilderInitial;
  /** Pre-fill from an existing piece but save as a brand-new piece (duplicate). */
  template?: PieceBuilderInitial;
  /** Makes a piece for one game only: nothing is saved, no account is needed, and
   *  the game gets it straight away. Its look is changed in the game itself. */
  onUse?: (def: PieceDef) => void;
}

const MAX_STEPS = 4;

/** A way made of two or more steps goes a set distance and jumps over whatever is between. */
const asPlayed = (o: MoveOption): MoveOption =>
  o.steps.length > 1 ? { ...o, steps: o.steps.map((s) => ({ ...s, jumps: true, exact: undefined, over: undefined, distance: s.distance === "unlimited" ? 1 : s.distance })) } : o;

function buildPieceDef(opts: {
  id: string;
  name: string;
  description: string;
  emoji: string;
  options: MoveOption[];
  ranged: RangedAttack;
  power?: Power;
  promotes?: PieceId[];
  pointsOverride?: number;
}): PieceDef | { error: string } {
  if (!opts.options.length) return { error: "Add at least one way to move." };
  for (let i = 0; i < opts.options.length; i++) {
    const c = compileOption(opts.options[i]);
    if (c.error) return { error: `Way ${i + 1}: ${c.error}` };
  }
  const ranged = compileRangedAttack(opts.ranged);
  if (ranged.error) return { error: ranged.error };
  const def: PieceDef = {
    id: opts.id,
    name: opts.name,
    glyph: opts.emoji,
    emoji: true,
    options: opts.options,
    facesForward: true,
    description: opts.description,
    builtinCustom: false,
  };
  if (opts.ranged.enabled && (ranged.spec.leaps?.length ?? 0) > 0) {
    def.rangedCapture = { spec: ranged.spec, timing: opts.ranged.timing };
  }
  if (opts.power) def.power = opts.power;
  if (opts.promotes?.length) def.promotes = opts.promotes;
  if (opts.pointsOverride != null) def.pointsOverride = opts.pointsOverride;
  // Persist the editable source for the ranged attack so re-editing later
  // can restore the exact direction/range bands. Ignored by the engine.
  (def as unknown as { __rangedSource?: RangedAttack }).__rangedSource = opts.ranged;
  return def;
}

function genId(): string {
  return "u:" + Math.random().toString(36).slice(2, 8);
}

function summarizeOption(opt: MoveOption): string {
  const kindLabel =
    opt.kind === "move-only" ? "Move only"
    : opt.kind === "capture-only" ? "Capture only"
    : "Move or capture";
  const s = opt.steps[0];
  let dir = "";
  if (s) {
    const d = s.direction;
    if (d.kind === "absolute") {
      dir = ABSOLUTE_DIR_OPTIONS.find((o) => o.value === d.dir)?.label ?? "";
    } else {
      dir = "turning";
    }
  }
  const some = !!s && opt.steps.length === 1 && !s.jumps && s.distance !== 1 ? (s.exact ? "exactly " : "up to ") : "";
  const dist = s ? (s.distance === "unlimited" ? "any distance" : `${some}${s.distance} ${s.distance === 1 ? "square" : "squares"}`) : "";
  const cond = opt.condition === "from-starting-square" ? " · first move only" : "";
  return `${kindLabel} · ${dir} · ${dist}${cond}`;
}

const EMPTY: PieceFields = {
  name: "", description: "", emoji: "", iconMode: "library", options: [defaultOption()], ranged: defaultRangedAttack(),
  overrideEnabled: false, overridePts: 3, abilityRequest: "", start: "",
};
/** To tell whether anything was changed. */
const snapshot = (f: PieceFields, picture: boolean) =>
  JSON.stringify([f.name, f.description, f.look, f.emoji, f.iconMode, f.options, f.ranged, f.overrideEnabled, f.overridePts, f.fx, f.abilityRequest, picture, f.power, f.promotes]);

/** The form, filled in with what was left unsaved the last time. */
export function PieceBuilderForm(props: Props) {
  // A piece for one game is made inside that game, which has a draft of its own.
  const key = props.onUse ? null
    : props.initial ? `edit:${props.initial.pieceId}`
    : props.template ? `copy:${props.template.pieceId}`
    : "new";
  const [draft, setDraft] = useState<PieceDraft | null>(null);
  const [round, setRound] = useState(0);
  useEffect(() => { setDraft(key ? loadPieceDraft(key) : null); }, [key]);
  const startOver = async () => {
    if (!(await ask({ title: "Start over?", line: "What you changed here goes away. A piece you saved stays as it is.", yes: "Start over", danger: true }))) return;
    if (key) dropPieceDraft(key);
    setDraft(null);
    setRound((n) => n + 1);
  };
  return <PieceForm key={draft ? "draft" : round} {...props} draftKey={key} draft={draft} onStartOver={startOver} />;
}

interface FormProps extends Props {
  draftKey: string | null;
  draft: PieceDraft | null;
  onStartOver: () => Promise<void>;
}

function PieceForm({ onSaved, initial, template, onUse, draftKey, draft, onStartOver }: FormProps) {
  const navigate = useNavigate();
  const isEdit = !!initial;
  const seed = initial ?? template;
  const initDef = seed?.def;
  const initRangedSource = (initDef as unknown as { __rangedSource?: RangedAttack } | undefined)?.__rangedSource;
  const hasUploadedImage = !!(seed?.imageUrl || initDef?.imageUrl);
  // The piece as it was opened, before anything is changed.
  const [opened] = useState<PieceFields>(() => ({
    name: initial?.name ?? (template ? (onUse ? template.name : `${template.name} (copy)`) : ""),
    description: seed?.description ?? "",
    look: initDef?.look,
    emoji: initDef?.glyph && initDef.glyph !== "🖼️" ? initDef.glyph : "",
    iconMode: hasUploadedImage ? "upload" : "library",
    options: initDef?.options && initDef.options.length > 0 ? initDef.options : [defaultOption()],
    ranged: initRangedSource
      ? initRangedSource
      : initDef?.rangedCapture
        ? { ...defaultRangedAttack(), enabled: true, timing: initDef.rangedCapture.timing }
        : defaultRangedAttack(),
    power: initDef?.power,
    promotes: initDef?.promotes,
    overrideEnabled: initDef?.pointsOverride != null,
    overridePts: initDef?.pointsOverride ?? 3,
    fx: initDef?.fx,
    abilityRequest: "",
    start: seed ? undefined : "",
  }));
  const start = draft ?? opened;
  const [name, setName] = useState(start.name);
  const [description, setDescription] = useState(start.description);
  // The emoji always stays on the piece. It shows wherever a look or picture can't.
  const [look, setLook] = useState<PieceLook | undefined>(start.look);
  const [emoji, setEmoji] = useState(start.emoji);
  const [iconMode, setIconMode] = useState<"library" | "upload">(start.iconMode);
  // A picture already on the piece, or on the piece this one starts from.
  const [kept, setKept] = useState<string | null>(
    hasUploadedImage ? (seed?.imageUrl ?? initDef?.imageUrl)! : null,
  );
  const [art, setArt] = useState<(EditedArt & { url: string }) | null>(() => {
    const blob = draft?.picture ? textToPicture(draft.picture) : null;
    return blob && { blob, url: URL.createObjectURL(blob) };
  });
  const [artStatus, setArtStatus] = useState<ArtStatus | null>(null);
  const [chosen, setOptions] = useState<MoveOption[]>(start.options);
  const options = useMemo(() => chosen.map(asPlayed), [chosen]);
  const [ranged, setRanged] = useState<RangedAttack>(start.ranged);
  const [power, setPower] = useState<Power | undefined>(start.power);
  const [promotes, setPromotes] = useState<PieceId[] | undefined>(start.promotes);
  const [overrideEnabled, setOverrideEnabled] = useState(start.overrideEnabled);
  const [overridePts, setOverridePts] = useState<number>(start.overridePts);
  const [fx, setFx] = useState<PieceFx | undefined>(start.fx);
  const [abilityRequest, setAbilityRequest] = useState(start.abilityRequest);
  // Asking for a power that isn't in the list. The same box, in that step instead of the last one.
  const [askPower, setAskPower] = useState(false);
  const requestBox = (props: { id?: string; placeholder: string; "aria-label"?: string }) => (
    <>
      <Textarea {...props} value={abilityRequest} onChange={(e) => setAbilityRequest(e.target.value.slice(0, 800))} maxLength={800} rows={3} />
      <p className="text-xs text-muted-foreground text-right">{abilityRequest.length} / 800</p>
    </>
  );
  const [madeFrom, setMadeFrom] = useState<PieceStart | undefined>(start.start);
  const [saving, setSaving] = useState(false);
  const save = useServerFn(savePiece);
  const update = useServerFn(updatePiece);
  const uploadPicture = useServerFn(uploadArt);
  const removePicture = useServerFn(removeArt);
  const myArt = useServerFn(getMyArt);
  const submitAbility = useServerFn(requestPieceAbility);

  const editId = initial?.pieceId;
  useEffect(() => {
    if (!editId || !hasUploadedImage) return;
    // Also lets this browser see the maker's own picture while it waits.
    myArt({ data: { kind: "piece", targetId: editId } }).then((a) => {
      if (!a) return;
      setArtStatus(a.status);
      setKept((k) => k && a.url);
    }).catch(() => {});
  }, [editId, hasUploadedImage, myArt]);
  useEffect(() => () => { if (art) URL.revokeObjectURL(art.url); }, [art]);

  const picture = iconMode === "upload" ? art?.url ?? kept : null;

  // Kept on this device until it's saved, so leaving the page loses nothing.
  const [resumed, setResumed] = useState(!!draft);
  const clean = useRef(snapshot(opened, false));
  const changed = useRef(false);
  const fields: PieceFields = { name, description, look, emoji, iconMode, options: chosen, ranged, power, promotes, overrideEnabled, overridePts, fx, abilityRequest, start: madeFrom };
  const now = snapshot(fields, !!art);
  const [artText, setArtText] = useState<string | undefined>(draft?.picture);
  useEffect(() => {
    if (!art) return setArtText(undefined);
    let cancelled = false;
    pictureToText(art.blob).then((t) => { if (!cancelled) setArtText(t); }).catch(() => {});
    return () => { cancelled = true; };
  }, [art]);
  const keepDraft = (text: string | undefined) =>
    !!draftKey && (savePieceDraft(draftKey, { ...fields, picture: text }) || savePieceDraft(draftKey, fields));
  useEffect(() => {
    if (!draftKey) return;
    if (now !== clean.current) {
      changed.current = true;
      keepDraft(artText);
    } else if (changed.current) dropPieceDraft(draftKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draftKey, now, artText]);

  // Edit reuses the original piece id; new pieces (including duplicates) get a fresh id.
  const [id] = useState<string>(() => (isEdit && initDef?.id) ? initDef.id : genId());

  const compiledRanged = useMemo(() => compileRangedAttack(ranged), [ranged]);

  const optionError = useMemo(() => {
    if (!options.length) return "Add at least one way to move.";
    for (let i = 0; i < options.length; i++) {
      const c = compileOption(options[i]);
      if (c.error) return `Way ${i + 1}: ${c.error}`;
    }
    return null;
  }, [options]);

  const validation = useMemo(() => {
    if (!name.trim()) return "Name your piece.";
    if (iconMode === "library" && !look && !emoji) return "Pick a look for your piece.";
    if (iconMode === "upload" && !picture) return "Add your picture, or pick a look from the library.";
    if (optionError) return optionError;
    if (compiledRanged.error) return compiledRanged.error;
    return giftError(power, promotes);
  }, [name, emoji, look, iconMode, picture, optionError, compiledRanged, power, promotes]);

  const previewDef: PieceDef = {
    facesForward: true,
    id,
    fx,
    name: name || "New piece",
    glyph: emoji || (picture || look ? "♟" : "❓"),
    emoji: true,
    imageUrl: picture ?? undefined,
    look: iconMode === "library" ? look : undefined,
    options,
    description,
    rangedCapture: ranged.enabled && (compiledRanged.spec.leaps?.length ?? 0) > 0
      ? { spec: compiledRanged.spec, timing: ranged.timing }
      : undefined,
    ...(power ? { power } : {}),
    ...(promotes?.length ? { promotes } : {}),
  };

  const estimatedPts = useMemo(() => estimatePiecePoints(previewDef), [previewDef]);
  const finalPts = overrideEnabled ? overridePts : estimatedPts;

  // Auto-size the reach/playtest boards so far-flung ranged shots stay visible.
  const previewBoardSize = useMemo(() => {
    let maxAbs = 2;
    const consider = (dr: number, dc: number) => {
      maxAbs = Math.max(maxAbs, Math.abs(dr), Math.abs(dc));
    };
    for (const opt of options) {
      const c = compileOption(opt);
      for (const o of c.spec.leaps ?? []) consider(o.dr, o.dc);
      for (const s of c.spec.slides ?? []) {
        const k = s.max && s.max > 0 ? s.max : 4;
        consider(s.dr * k, s.dc * k);
      }
    }
    if (ranged.enabled) {
      for (const o of compiledRanged.spec.leaps ?? []) consider(o.dr, o.dc);
    }
    // Need (2 * maxAbs + 1) cells to keep the center cell + farthest reach visible.
    const needed = 2 * maxAbs + 1;
    // Clamp to a sensible window so the board doesn't get microscopic.
    return Math.min(15, Math.max(9, needed));
  }, [options, ranged.enabled, compiledRanged]);


  const updateOption = (idx: number, patch: Partial<MoveOption>) =>
    setOptions((arr) => arr.map((o, i) => (i === idx ? { ...o, ...patch } : o)));
  const updateStep = (optIdx: number, stepIdx: number, patch: Partial<MoveStep>) =>
    setOptions((arr) =>
      arr.map((o, i) =>
        i !== optIdx ? o : { ...o, steps: o.steps.map((s, j) => (j === stepIdx ? { ...s, ...patch } : s)) },
      ),
    );
  const addStep = (optIdx: number) =>
    setOptions((arr) =>
      arr.map((o, i) =>
        i !== optIdx
          ? o
          : {
              ...o,
              steps: [
                ...o.steps,
                { direction: { kind: "relative", rel: "any-perp" }, distance: 1, jumps: true, captures: true },
              ],
            },
      ),
    );
  const removeStep = (optIdx: number, stepIdx: number) =>
    setOptions((arr) =>
      arr.map((o, i) => {
        if (i !== optIdx) return o;
        const [first, ...rest] = o.steps.filter((_, j) => j !== stepIdx);
        // There's no step before the first one to turn from.
        return { ...o, steps: [first.direction.kind === "absolute" ? first : { ...first, direction: { kind: "absolute", dir: "any-8" } }, ...rest] };
      }),
    );

  const addOption = () => setOptions((arr) => [...arr, defaultOption()]);
  const removeOption = (idx: number) => setOptions((arr) => arr.filter((_, i) => i !== idx));

  /** Fills in the moves and look of a normal piece. What the player made stays, unless they say so. */
  const startFrom = async (next: PieceStart) => {
    if (ownMoves(chosen) && !(await ask({
      title: next ? `Start from the ${startName(next)}?` : "Start from blank?",
      line: "The moves you set go away. Everything else you made stays.",
      yes: "Replace my moves",
      danger: true,
    }))) return;
    const filled = startFields(next);
    setOptions(filled.options);
    setPromotes(filled.promotes);
    if (!ownLook({ look, emoji, iconMode }, madeFrom, !!picture)) {
      setLook(filled.look);
      setEmoji(filled.emoji);
      setIconMode("library");
    }
    setMadeFrom(next);
  };

  /** The piece as it goes into a game, without a picture that still has to be uploaded. */
  const finished = (): PieceDef | null => {
    const def = buildPieceDef({
      id, name: name.trim(), description: description.trim(), emoji: emoji || "♟", options, ranged, power, promotes,
      pointsOverride: overrideEnabled ? overridePts : undefined,
    });
    if ("error" in def) { toast.error(def.error); return null; }
    if (fx) def.fx = fx;
    // A piece made from another one starts with that one's picture.
    if (!isEdit && picture && !art) { def.imageUrl = picture; }
    if (iconMode === "library" && look) def.look = look;
    return def;
  };

  const doSave = async (visibility: "private" | "public") => {
    if (validation) { toast.error(validation); return; }
    const def = finished();
    if (!def) return;
    setSaving(true);
    try {
      if (!(await getAccountUser())) {
        keepDraft(art ? await pictureToText(art.blob).catch(() => undefined) : undefined);
        toast.message("Saving a piece needs a free account. Your piece waits here.");
        await navigate(signInTo());
        return;
      }
      const row = isEdit
        ? await update({
            data: {
              pieceId: initial!.pieceId,
              name: name.trim(),
              description: description.trim(),
              def: def as unknown as Record<string, unknown>,
              visibility,
            },
          })
        : await save({
            data: {
              name: name.trim(),
              description: description.trim(),
              def: def as unknown as Record<string, unknown>,
              visibility,
              // Preserve original-author credit when this is a remix/duplicate.
              remixedFromId: template?.pieceId ?? null,
            },
          });

      let waiting = false;
      if (iconMode === "upload" && art) {
        const fd = new FormData();
        fd.set("kind", "piece");
        fd.set("targetId", row.id);
        fd.set("file", art.blob, "piece.png");
        try {
          const res = await uploadPicture({ data: fd });
          def.imageUrl = res.url;
          waiting = res.status === "pending";
        } catch (e) {
          // The piece itself is safe, so say what is missing instead of failing it all.
          toast.error(`Your piece is saved, but the picture isn't. ${e instanceof Error ? e.message : ""}`);
        }
      } else if (isEdit && iconMode === "library" && hasUploadedImage) {
        await removePicture({ data: { kind: "piece", targetId: row.id } });
      }

      if (abilityRequest.trim()) {
        try {
          await submitAbility({ data: { pieceId: row.id, requestText: abilityRequest.trim() } });
          toast.success("Special ability request submitted for review.");
        } catch (e) {
          toast.error(e instanceof Error ? e.message : "Couldn't submit ability request.");
        }
      }

      if (isEdit) {
        const refreshed = (row as { refreshedGames?: number }).refreshedGames ?? 0;
        toast.success(
          refreshed > 0
            ? `Saved "${name.trim()}" and updated it in ${refreshed} of your shared games.`
            : `Saved changes to "${name.trim()}". Other people's games keep the old version.`,
        );
      } else {
        toast.success(
          visibility === "public"
            ? `Published "${name.trim()}" to the community library`
            : `Saved "${name.trim()}" to your library`,
        );
      }
      if (waiting) toast.message("You can use your picture right away. Others see it once we've looked at it.");
      if (draftKey) dropPieceDraft(draftKey);
      setResumed(false);
      clean.current = isEdit ? now : snapshot(EMPTY, false);
      if (!isEdit || visibility === "public") did(visibility === "public" ? "You shared a piece" : "You made a piece");
      onSaved?.(row.id, def, visibility === "public" ? (row as { slug?: string }).slug : undefined);
      if (!isEdit) {
        // Reset for the next piece (creation mode only).
        setName(EMPTY.name); setDescription(EMPTY.description); setEmoji(EMPTY.emoji);
        setIconMode(EMPTY.iconMode); setLook(undefined); setArt(null); setKept(null);
        setOptions(EMPTY.options);
        setRanged(EMPTY.ranged);
        setPower(undefined);
        setPromotes(undefined);
        setOverrideEnabled(EMPTY.overrideEnabled);
        setOverridePts(EMPTY.overridePts);
        setAbilityRequest(EMPTY.abilityRequest);
        setAskPower(false);
        setFx(undefined);
        setMadeFrom(EMPTY.start);
      }
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't save the piece.");
    } finally {
      setSaving(false);
    }
  };

  const ways = (
    <>
      <div className="space-y-3">
        {options.map((opt, idx) => (
          <OptionCard
            key={idx}
            idx={idx}
            option={opt}
            canRemove={options.length > 1}
            onChange={(patch) => updateOption(idx, patch)}
            onRemove={() => removeOption(idx)}
            onStepChange={(stepIdx, patch) => updateStep(idx, stepIdx, patch)}
            onAddStep={() => addStep(idx)}
            onRemoveStep={(stepIdx) => removeStep(idx, stepIdx)}
          />
        ))}
      </div>
      {options.length < MAX_OPTIONS && (
        <Button variant="outline" size="sm" onClick={addOption}>
          <Plus className="h-4 w-4 mr-1" /> Add another way to move
        </Button>
      )}
    </>
  );

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] lg:grid-cols-[minmax(0,1fr)_280px] gap-6">
      <div className="space-y-6">
        {resumed && (
          <div role="status" className="flex items-center justify-between gap-2 text-sm">
            <span className="text-muted-foreground">{isEdit ? "Your last changes weren't saved. Here they are." : "You left this piece without saving it."}</span>
            <Button size="sm" variant="ghost" className="min-h-11" onClick={() => void onStartOver()}>Start over</Button>
          </div>
        )}
        {!seed && !onUse && <StartFrom value={madeFrom} onPick={(s) => void startFrom(s)} />}

        {/* Identity */}
        <section className="prism-panel rounded-lg border p-4 space-y-3">
          <h2 className="title-section">1. Name</h2>
          <div className="grid sm:grid-cols-[1fr_2fr] gap-3">
            <div>
              <Label htmlFor="piece-name">Name</Label>
              <Input id="piece-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Coiled Serpent" maxLength={60} />
            </div>
            <div>
              <Label htmlFor="piece-desc">Short description</Label>
              <Input id="piece-desc" value={description} onChange={(e) => setDescription(e.target.value)} placeholder="What makes it special?" maxLength={400} />
            </div>
          </div>
        </section>

        {/* Look */}
        {!onUse && <section className="prism-panel rounded-lg border p-4 space-y-3">
          <h2 className="title-section">2. Look</h2>
          <div className="grid grid-cols-2 gap-2">
            {([
              { key: "library", label: "Pick one", icon: Images },
              { key: "upload", label: "Use your own", icon: Upload },
            ] as const).map(({ key, label, icon: Icon }) => (
              <button
                key={key}
                type="button"
                aria-pressed={iconMode === key}
                onClick={() => setIconMode(key)}
                className="pick min-h-16 flex-col p-2"
              >
                <Icon className="h-5 w-5" /> {label}
              </button>
            ))}
          </div>

          {iconMode === "library" ? (
            <>
              <LookPicker value={look} onChange={setLook} />
              <EmojiFinder
                value={look ? "" : emoji}
                onPick={(e) => { setEmoji(e); setLook(undefined); }}
                name={name}
                description={description}
              />
            </>
          ) : (
            <div className="space-y-3">
              <p className="text-sm text-muted-foreground">
                Use a photo or a drawing. You can crop it and take the background away on your phone.
              </p>
              <div className="flex items-center gap-3">
                {picture && (
                  <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-md p-1" style={{ background: "var(--board-light)" }}>
                    <img src={picture} alt="Your picture" className="max-h-full max-w-full object-contain" />
                  </span>
                )}
                <ArtPickButton
                  kind="piece"
                  label={picture ? "Change picture" : "Add a picture"}
                  busy={saving}
                  onDone={(a) => { setArt({ ...a, url: URL.createObjectURL(a.blob) }); setArtStatus(null); }}
                />
              </div>
              {!art && <ArtStatusNote status={artStatus} />}
              <p className="text-xs text-muted-foreground">
                Only use art you made or are allowed to use, and no photos of people without their okay. It works in your own games
                right away. Others see it once it passes a quick automatic check.
              </p>
            </div>
          )}
        </section>}

        {/* Movement options */}
        <section className="prism-panel rounded-lg border p-4 space-y-3">
          <h2 className="title-section">{onUse ? 2 : 3}. How it moves</h2>
          <p className="text-xs text-muted-foreground">
            {onUse ? "Tap the pieces it should move like. You can mix them." : "Give it one way to move, or several. A pawn has four: one square forward, two on its first move, and a capture to each side."}
          </p>
          {onUse ? (
            <>
              <AlsoLike options={options} onChange={setOptions} />
              {!validation && <HowItMoves def={{ ...previewDef, id: "new" }} />}
              <details className="space-y-3">
                <summary className="flex min-h-11 cursor-pointer items-center text-sm font-semibold underline underline-offset-4">Set every step yourself</summary>
                {ways}
              </details>
            </>
          ) : ways}
          <FarSide value={promotes} onChange={setPromotes} />
        </section>

        {/* Ranged attack */}
        <section className="prism-panel rounded-lg border p-4 space-y-3">
          <h2 className="title-section">{onUse ? 3 : 4}. Shooting (optional)</h2>
          <p className="text-xs text-muted-foreground">
            Like the Archer, it captures from a distance without moving. Shots fly over other pieces.
          </p>
          <label className="flex items-center gap-2 text-sm cursor-pointer">
            <input
              type="checkbox"
              checked={ranged.enabled}
              onChange={(e) => setRanged((r) => ({ ...r, enabled: e.target.checked }))}
            />
            This piece can shoot
          </label>
          {ranged.enabled && (
            <div className="space-y-3 text-sm">
              <div>
                <Label className="text-xs">When it shoots</Label>
                <NativeSelect
                  value={ranged.timing}
                  onChange={(e) => setRanged((r) => ({ ...r, timing: e.target.value as RangedTiming }))}
                >
                  {RANGED_TIMING_OPTIONS.map((o) => (
                    <option key={o.value} value={o.value}>{o.label}</option>
                  ))}
                </NativeSelect>
                <p className="text-xs text-muted-foreground mt-1">
                  {RANGED_TIMING_OPTIONS.find((o) => o.value === ranged.timing)?.hint}
                </p>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <Label className="text-xs">Where it shoots</Label>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={ranged.options.length >= MAX_RANGED_OPTIONS}
                    onClick={() => setRanged((r) => ({
                      ...r,
                      options: [...r.options, defaultRangedAttackOption()],
                    }))}
                  >
                    <Plus className="size-3.5 mr-1" /> Add a direction
                  </Button>
                </div>
                {ranged.options.map((opt, idx) => {
                  const updateOpt = (patch: Partial<RangedAttackOption>) =>
                    setRanged((r) => ({
                      ...r,
                      options: r.options.map((o, i) => (i === idx ? { ...o, ...patch } : o)),
                    }));
                  const removeOpt = () =>
                    setRanged((r) => ({
                      ...r,
                      options: r.options.filter((_, i) => i !== idx),
                    }));
                  const distOptions = Array.from({ length: RANGED_MAX_DISTANCE }, (_, i) => i + 1);
                  return (
                    <div key={idx} className="rounded-md border bg-background/40 p-3 space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-medium text-muted-foreground">Direction {idx + 1}</span>
                        {ranged.options.length > 1 && (
                          <Button type="button" size="sm" variant="ghost" onClick={removeOpt} aria-label="Remove">
                            <Trash2 className="size-3.5" />
                          </Button>
                        )}
                      </div>
                      <div className="grid sm:grid-cols-3 gap-2">
                        <div>
                          <Label className="text-xs">Direction</Label>
                          <NativeSelect
                            value={opt.direction}
                            onChange={(e) => updateOpt({ direction: e.target.value as StepDirAbs })}
                          >
                            {ABSOLUTE_DIR_OPTIONS.map((o) => (
                              <option key={o.value} value={o.value}>{o.label}</option>
                            ))}
                          </NativeSelect>
                        </div>
                        <div>
                          <Label className="text-xs">From</Label>
                          <NativeSelect
                            value={String(opt.minDistance)}
                            onChange={(e) => {
                              const v = Number(e.target.value);
                              updateOpt({ minDistance: v, maxDistance: Math.max(v, opt.maxDistance) });
                            }}
                          >
                            {distOptions.map((n) => (
                              <option key={n} value={n}>{n} {n === 1 ? "square" : "squares"}</option>
                            ))}
                          </NativeSelect>
                        </div>
                        <div>
                          <Label className="text-xs">To</Label>
                          <NativeSelect
                            value={String(opt.maxDistance)}
                            onChange={(e) => {
                              const v = Number(e.target.value);
                              updateOpt({ maxDistance: v, minDistance: Math.min(v, opt.minDistance) });
                            }}
                          >
                            {distOptions.map((n) => (
                              <option key={n} value={n}>{n} {n === 1 ? "square" : "squares"}</option>
                            ))}
                          </NativeSelect>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </section>

        <PowerStep step={onUse ? 4 : 5} value={power} onChange={setPower} asking={askPower} onAsking={onUse ? undefined : setAskPower}>
          <div>
            <Label className="text-xs" htmlFor="power-request">What should it do?</Label>
            {requestBox({ id: "power-request", placeholder: "It can move twice in one turn." })}
            <p className="text-xs text-muted-foreground">
              We read every one, and you can save the piece now. The answer comes to your messages here, and maybe by email.
            </p>
          </div>
        </PowerStep>

        {!onUse && <AttackFxPicker value={fx} onChange={setFx} piece={previewDef} />}
        {!onUse && <PieceSounds value={fx} onChange={setFx} piece={previewDef} />}

        {/* Special request (ability or general) */}
        {!onUse && !askPower && <section className="prism-panel rounded-lg border p-4 space-y-3">
          <h2 className="title-section">8. Ask for something new (optional)</h2>
          <p className="text-xs text-muted-foreground">
            An animation or a sound we don't have yet. We read every one. The answer comes to your messages here, and maybe by email.
          </p>
          {requestBox({ "aria-label": "Ask for something new", placeholder: "It attacks with a swarm of bees." })}
        </section>}
      </div>

      {/* Right rail: live preview + save */}
      <aside className="space-y-4">
        <div className="prism-panel space-y-3 rounded-lg border p-4 lg:sticky lg:top-20">
          <h2 className="title-section">Preview</h2>
          <div className="flex flex-col items-center gap-2">
            <div className="w-20 h-20 rounded-lg bg-piece-tile flex items-center justify-center">
              <PieceById id={previewDef.id} color="w" def={previewDef} className="text-5xl" />
            </div>
            <div className="w-20 h-20 rounded-lg bg-piece-tile flex items-center justify-center">
              <PieceById id={previewDef.id} color="b" def={previewDef} className="text-5xl" />
            </div>
          </div>
          <div>
            <p className="text-xs text-muted-foreground mb-1">Where it can go</p>
            <PieceReachPreview
              options={options}
              rangedSpec={ranged.enabled ? compiledRanged.spec : undefined}
              size={previewBoardSize}
            />
            {!validation && !onUse && <HowItMoves def={{ ...previewDef, id: "new" }} />}
          </div>

          <div className="border-t pt-3">
            <p className="text-xs font-semibold mb-1">Try it</p>
            <p className="text-xs text-muted-foreground mb-2">
              Put other pieces on the board, then tap yours to move it.
              {ranged.enabled && " Pink targets show how far it shoots. Put an enemy on one to fire."}
            </p>
            <PieceTestBoard
              def={previewDef}
              options={options}
              rangedSpec={ranged.enabled ? compiledRanged.spec : undefined}
              size={previewBoardSize}
            />
          </div>

          {/* Worth */}
          <div className="border-t pt-3 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold">Worth</span>
              <PieceWorthBadge
                id={previewDef.id}
                def={{ ...previewDef, pointsOverride: finalPts }}
              />
            </div>
            <p className="text-xs text-muted-foreground">
              Our guess: <span className="font-mono tabular-nums">{estimatedPts}</span> points. A pawn is 1, a knight 3, a rook 5, a queen 9.
            </p>
            <label className="flex items-center gap-2 text-xs cursor-pointer">
              <input
                type="checkbox"
                checked={overrideEnabled}
                onChange={(e) => {
                  setOverrideEnabled(e.target.checked);
                  if (e.target.checked) setOverridePts(estimatedPts);
                }}
              />
              Set it myself
            </label>
            {overrideEnabled && (
              <div className="flex items-center gap-2">
                <input
                  type="range"
                  min={0.5}
                  max={14}
                  step={0.5}
                  value={overridePts}
                  onChange={(e) => setOverridePts(Number(e.target.value))}
                  className="flex-1"
                />
                <span className="font-mono text-xs tabular-nums w-8 text-right">{overridePts}</span>
              </div>
            )}
          </div>
          <div className="border-t pt-3 space-y-2">
            {validation && (
              <p className="text-xs text-destructive flex items-center gap-1">
                <Sparkles className="h-3 w-3" /> {validation}
              </p>
            )}
            {onUse ? (
              <Button className="w-full" disabled={!!validation} onClick={() => { const def = finished(); if (def) onUse(def); }}>
                Put it in my game
              </Button>
            ) : (
              <>
                <Button className="w-full" variant="outline" disabled={!!validation || saving} onClick={() => doSave("private")}>
                  Save for myself
                </Button>
                <Button className="w-full" disabled={!!validation || saving} onClick={() => doSave("public")}>
                  Save and share with everyone
                </Button>
              </>
            )}
          </div>
        </div>
      </aside>
    </div>
  );
}

interface OptionCardProps {
  idx: number;
  option: MoveOption;
  canRemove: boolean;
  onChange: (patch: Partial<MoveOption>) => void;
  onRemove: () => void;
  onStepChange: (stepIdx: number, patch: Partial<MoveStep>) => void;
  onAddStep: () => void;
  onRemoveStep: (stepIdx: number) => void;
}

function OptionCard({ idx, option, canRemove, onChange, onRemove, onStepChange, onAddStep, onRemoveStep }: OptionCardProps) {
  return (
    <div className="space-y-3 rounded-md border bg-background/60 p-3">
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <h4 className="text-sm font-semibold">Way {idx + 1}</h4>
          <p className="text-xs text-muted-foreground truncate">{summarizeOption(option)}</p>
        </div>
        {canRemove && (
          <Button size="sm" variant="ghost" onClick={onRemove} className="h-9 w-9 p-0" aria-label="Remove">
            <Trash2 className="h-4 w-4" />
          </Button>
        )}
      </div>

      <div className="grid sm:grid-cols-2 gap-2 text-sm">
        <div>
          <Label className="text-xs">What it does</Label>
          <NativeSelect
            value={option.kind}
            onChange={(e) => onChange({ kind: e.target.value as MoveOptionKind })}
          >
            {OPTION_KIND_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>{o.label}</option>
            ))}
          </NativeSelect>
          <p className="text-xs text-muted-foreground mt-1">
            {OPTION_KIND_OPTIONS.find((o) => o.value === option.kind)?.hint}
          </p>
        </div>
        <div>
          <Label className="text-xs">When</Label>
          <NativeSelect
            value={option.condition}
            onChange={(e) => onChange({ condition: e.target.value as MoveCondition })}
          >
            {CONDITION_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>{o.label}</option>
            ))}
          </NativeSelect>
        </div>
      </div>

      <div className="space-y-2">
        {option.steps.map((step, stepIdx) => (
          <StepRow
            key={stepIdx}
            idx={stepIdx}
            step={step}
            several={option.steps.length > 1}
            onChange={(patch) => onStepChange(stepIdx, patch)}
            onRemove={() => onRemoveStep(stepIdx)}
          />
        ))}
        {option.steps.length > 1 && <p className="text-xs text-muted-foreground">It jumps over any pieces between where it starts and where it lands.</p>}
        {option.steps.length < MAX_STEPS && (
          <Button variant="outline" size="sm" onClick={onAddStep}>
            <Plus className="h-4 w-4 mr-1" /> Add step
          </Button>
        )}
      </div>
    </div>
  );
}

interface StepProps {
  idx: number;
  step: MoveStep;
  /** One of two or more: it can be removed, and it always jumps. */
  several: boolean;
  onChange: (patch: Partial<MoveStep>) => void;
  onRemove: () => void;
}

function StepRow({ idx, step, several, onChange, onRemove }: StepProps) {
  const isFirst = idx === 0;
  const dirKind = step.direction.kind;

  return (
    <div className="rounded-md border bg-muted/30 p-3 space-y-2">
      <div className="flex items-center justify-between">
        <h5 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Step {idx + 1}</h5>
        {several && (
          <Button size="sm" variant="ghost" onClick={onRemove} className="h-9 w-9 p-0" aria-label="Remove">
            <Trash2 className="h-3 w-3" />
          </Button>
        )}
      </div>

      {!isFirst && (
        <div className="flex items-center gap-3 text-xs">
          <label className="flex items-center gap-1">
            <input
              type="radio"
              checked={dirKind === "absolute"}
              onChange={() => onChange({ direction: { kind: "absolute", dir: "any-8" } })}
            />
            Pick a direction
          </label>
          <label className="flex items-center gap-1">
            <input
              type="radio"
              checked={dirKind === "relative"}
              onChange={() => onChange({ direction: { kind: "relative", rel: "any-perp" } })}
            />
            Turn from the last step
          </label>
        </div>
      )}

      <div className="grid sm:grid-cols-3 gap-2 text-sm">
        <div>
          <Label className="text-xs">Direction</Label>
          {dirKind === "absolute" ? (
            <NativeSelect
              value={step.direction.kind === "absolute" ? step.direction.dir : "any-8"}
              onChange={(e) => onChange({ direction: { kind: "absolute", dir: e.target.value as StepDirAbs } })}
            >
              {ABSOLUTE_DIR_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>{o.label}</option>
              ))}
            </NativeSelect>
          ) : (
            <NativeSelect
              value={step.direction.kind === "relative" ? step.direction.rel : "same"}
              onChange={(e) => onChange({ direction: { kind: "relative", rel: e.target.value as StepDirRel } })}
            >
              {RELATIVE_DIR_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>{o.label}</option>
              ))}
            </NativeSelect>
          )}
        </div>
        <div>
          <Label className="text-xs">Distance</Label>
          <NativeSelect
            value={typeof step.distance === "number" ? String(step.distance) : "unlimited"}
            onChange={(e) => {
              const v = e.target.value;
              const distance = v === "unlimited" ? "unlimited" : Number(v);
              onChange(distance === 2 || distance === 3 ? { distance } : { distance, exact: undefined, over: undefined });
            }}
          >
            <option value="1">1 square</option>
            <option value="2">2 squares</option>
            <option value="3">3 squares</option>
            {!several && <option value="unlimited">Any distance</option>}
          </NativeSelect>
        </div>
        {!several && <div className="flex items-end pb-1">
          <label className="flex items-center gap-2 text-xs cursor-pointer">
            <input
              type="checkbox"
              checked={step.jumps}
              onChange={(e) => onChange({ jumps: e.target.checked, exact: undefined, over: undefined })}
            />
            Jumps over pieces
          </label>
        </div>}
      </div>
      {!several && !step.jumps && (step.distance === 2 || step.distance === 3) && (
        <div>
          <label className="flex min-h-11 cursor-pointer items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={!!step.exact}
              onChange={(e) => onChange({ exact: e.target.checked || undefined })}
            />
            Must go exactly {step.distance} squares
          </label>
          <p className="text-xs text-muted-foreground">
            {step.exact ? "It can't go if a piece is in the way." : `Now it can also stop after ${step.distance === 2 ? "1 square" : "1 or 2 squares"}.`}
          </p>
        </div>
      )}
      {!several && step.jumps && (step.distance === 2 || step.distance === 3) && (
        <label className="flex min-h-11 cursor-pointer items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={!!step.over}
            onChange={(e) => onChange({ over: e.target.checked || undefined })}
          />
          Only when there's a piece to jump over
        </label>
      )}
    </div>
  );
}

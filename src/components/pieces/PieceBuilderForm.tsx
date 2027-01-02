import { withoutLine } from "@/game/sentences";
import { isTrain } from "@/game/big";
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type MouseEvent, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { freeId, lastWay, nextWords, shelfOf, withIdea, withNextMove, type Idea } from "./maker/ideas";
import { Tiles } from "./maker/Tiles";
import { MakerTabs, SoFar, StartStrip, type MakerTab } from "./maker/Outline";
import { ThenControls } from "./maker/ThenControls";
import { MoveCard } from "./maker/MoveCard";
import { ArtPickButton, type EditedArt } from "@/components/art/ArtEditor";
import { ArtStatusNote } from "@/components/art/ArtStatusNote";
import { PieceById } from "@/components/chess/PieceGlyph";
import { AttackFxPicker } from "@/components/fx/AttackFxPicker";
import { PieceSounds } from "@/components/fx/PieceSounds";
import { ChevronDown, Play } from "@/components/icons";
import { LookPicker } from "@/components/looks/LookPicker";
import { lookFor } from "@/components/looks/look-for";
import { FullScreen } from "@/components/make/FullScreen";
import { EmojiFinder } from "@/components/pieces/EmojiFinder";
import { ask } from "@/components/ui/ask";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import type { PieceFx } from "@/fx/types";
import { ideaFor } from "@/game/ideas";
import { OUR_LINES } from "@/game/ours";
import { PIECE_LIBRARY, rememberNames } from "@/game/pieces";
import { estimatePiecePoints, facingMatters } from "@/game/pieceValue";
import { MAX_ABILITIES } from "@/game/powers";
import {
  abilityCount, build, FAR_END, isAbility, isWay, KIND, line as newLine, linesOf, MAX_WAYS, plainLine, problemWith, START_WAYS, stillLike, STRUCTURE_KINDS,
  type Line, type StructureKind,
} from "@/game/sentences";
import type { PieceDef } from "@/game/types";
import { pictureWish } from "@/game/spell-extras";
import { answered, type Ask } from "@/game/talk";
import { dropWords, wordsFor } from "@/game/which-maker";
import { readWish, withAsks, type Spell } from "@/game/wish";
import { getMyArt, removeArt, uploadArt } from "@/lib/art.functions";
import { playerNote } from "@/lib/picture-verdict";
import { getAccountUser } from "@/lib/guest";
import { dropDrawn, keepDrawn, loadDrawn, withDrawn } from "@/lib/drawn-pictures";
import { did } from "@/lib/levels";
import type { MakeWay } from "@/lib/piece-start";
import { dropPieceDraft, loadPieceDraft, pictureToText, rememberThen, savePieceDraft, setWizardTried, takeThen, textToPicture, wizardTried, type PieceDraft, type PieceFields } from "@/lib/piece-draft";
import { savePiece, updatePiece } from "@/lib/piece-builder.functions";
import { signInTo, signUpTo } from "@/lib/redirect-after-auth";
import { FIRST_SHARE, FIXES, notNow, pieceBase } from "@/lib/shards";
import { WIZARD_ADD_FROM_THESE, WIZARD_MAKE_FROM_THESE } from "@/lib/something-new";
import { lostDrawing } from "@/lib/chest.functions";
import { BY_HAND, heSaid, remember, type PieceThen, type Turn } from "@/game/wizard-talk";
import { castSpell, giveUpAsk, rightAsk, type NotCast } from "@/lib/wizard.functions";
import { cn } from "@/lib/utils";
import type { PieceLook } from "@/looks/types";
import { AccountSheet } from "./maker/AccountSheet";
import { ShowWish } from "./maker/AskedHim";
import { AskPrice } from "./maker/AskPrice";
import { ChestButton, useChest } from "./maker/Chest";
import { Drawing } from "./maker/Drawing";
import { settleLost } from "./maker/usePaidDrawing";
import type { OwnPieces } from "./maker/PieceChoice";
import { AbilityCard, CARD, KindPicker, QUIET, UNDER_BOARD } from "./maker/Sentence";
import { SceneBoard } from "./maker/SceneBoard";
import { AbilityAskPair } from "./maker/AbilityAsk";
import { useSomethingNew } from "./maker/SomethingNew";
import { ToMaker, type ForMaker } from "./maker/ToMaker";
import { TryPiece } from "./maker/TryPiece";
import { askMade, FIX_FREE, forMaker, SENT, freshIdeas, givenUp, Speech, whatsWrong, WizardCard, WizardLine, type AskMade, type Said } from "./maker/Wizard";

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
  /** Which way they make it, by hand or with the Wizard. The page keeps it, so its back button works. */
  way?: MakeWay;
  onWay?: (way: MakeWay | undefined, replace?: boolean) => void;
  /** Picked on Create: the piece a new one starts from, or `FROM_NOTHING`. `onStarted` says it has been used. */
  start?: string;
  onStarted?: () => void;
}

/** Where the page keeps "Start over", at the end of its top bar. */
export const MAKER_BAR = "piece-maker-bar";

const genId = () => "u:" + Math.random().toString(36).slice(2, 8);
const EMPTY: PieceFields = { name: "", description: "", emoji: "", iconMode: "library", structure: false, lines: [], needs: [], overrideEnabled: false, overridePts: 3 };
/** To tell whether anything was changed. */
const snapshot = (f: PieceFields, picture: boolean) =>
  JSON.stringify([f.name, f.description, f.look, f.emoji, f.iconMode, f.structure, f.lines, f.overrideEnabled, f.overridePts, f.fx, picture]);

/** What a visitor is told about the piece he made them. It goes once they have an account. */
/** With every place taken. */
const FULL = `That's all ${MAX_ABILITIES} attacks and abilities it can have. Take one off first.`;
const FREE_LINE = "With a free account you can try it, change it and keep it.";
/** Starting from nothing. */
const SCRATCH = "";
/** What it does then: one square any way, so there's a piece on the board to change from the first look. */
const BLANK = (): Line[] => [{ ...newLine("own"), id: "move-1" }];
/** What a piece that starts from this one can't do. En passant and being the king belong to the game's own. */
const LIMITS: Record<string, string> = {
  K: "It's a normal piece, not your king. To let it castle, add Team up.",
  P: "There's no en passant. Only the game's own Pawns do that.",
};
/** What a structure looks like until a look is picked. */
const STILL_LOOKS: Record<StructureKind, PieceLook> = {
  block: { from: "set", piece: "X" }, carry: { from: "set", piece: "T" }, flip: { from: "set", piece: "Y" }, boost: { from: "library", id: "medieval-and-war/watchtower" },
};
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

/** A picture that isn't uploaded yet, and the one for Black when it has its own. */
type OwnArt = EditedArt & { url: string; blackUrl?: string };
const withUrls = (a: EditedArt): OwnArt => ({ ...a, url: URL.createObjectURL(a.blob), ...(a.black ? { blackUrl: URL.createObjectURL(a.black) } : {}) });
type ArtText = { picture?: string; black?: string };
const artToText = async (a: EditedArt): Promise<ArtText> => ({ picture: await pictureToText(a.blob), ...(a.black ? { black: await pictureToText(a.black) } : {}) });

/** The form, filled in with what was left unsaved the last time. */
export function PieceBuilderForm(props: Props) {
  // A piece for one game is made inside that game, which has a draft of its own.
  const key = props.onUse ? null
    : props.initial ? `edit:${props.initial.pieceId}`
    : props.template ? `copy:${props.template.pieceId}`
    : "new";
  const [draft, setDraft] = useState<PieceDraft | null>(null);
  const [round, setRound] = useState(0);
  /** What was left the last time has been looked for. Before that, the empty form is only there for a moment. */
  const [ready, setReady] = useState(false);
  const asked = useRef(false);
  useEffect(() => {
    const left = key ? loadPieceDraft(key) : null;
    setDraft(left);
    setReady(true);
    // They come for the Wizard, with words for a new piece or with one to start from, and one they didn't finish is still here.
    const wizard = props.way === "wizard";
    if (left?.lines.length && key === "new" && !asked.current && (wizard || wordsFor("piece") || props.start)) {
      // Once: a second question would answer the first one with no.
      asked.current = true;
      void startOver("Start a new piece?", "The one you didn't finish goes away", wizard ? "wizard" : undefined).then((yes) => { if (!yes) { dropWords("piece"); props.onStarted?.(); } });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  const startOver = async (title = "Start over?", line = "What you changed here goes away", next?: MakeWay) => {
    const drawn = key ? (await loadDrawn(key)).length : 0;
    if (!(await ask({ title, line: `${line}${drawn ? ", and so do the pictures the Wizard drew for it" : ""}. A piece you saved stays as it is.`, yes: title.replace("?", ""), danger: true }))) return false;
    if (key) { dropPieceDraft(key); void dropDrawn(key); }
    setDraft(null);
    setRound((n) => n + 1);
    // With a piece to start from, they know how they make it.
    if (!props.start) props.onWay?.(next, true);
    window.scrollTo({ top: 0 });
    return true;
  };
  return <PieceForm key={draft ? "draft" : round} {...props} draftKey={key} draft={draft} ready={ready} onStartOver={async () => void (await startOver())} onDone={() => { setRound((n) => n + 1); props.onWay?.(undefined, true); }} />;
}

interface FormProps extends Props {
  draftKey: string | null;
  draft: PieceDraft | null;
  ready: boolean;
  onStartOver: () => Promise<void>;
  /** A new piece is saved, so the next one starts empty. */
  onDone: () => void;
}

function PieceForm({ onSaved, initial, template, onUse, way, onWay, start, onStarted, draftKey, draft, ready, onStartOver, onDone }: FormProps) {
  const navigate = useNavigate();
  const isEdit = !!initial;
  const seed = initial ?? template;
  const initDef = seed?.def;
  const hasUploadedImage = !!(seed?.imageUrl || initDef?.imageUrl);
  // The piece as it was opened, before anything is changed.
  const [opened] = useState<PieceFields>(() => {
    if (!initDef) return EMPTY;
    rememberNames(initDef.needs ?? []);
    return {
      ...EMPTY,
      ...linesOf(initDef),
      needs: initDef.needs ?? [],
      name: initial?.name ?? (onUse ? template!.name : `${template!.name} (copy)`),
      description: seed!.description ?? "",
      look: initDef.look?.from === "upload" ? undefined : initDef.look,
      emoji: initDef.glyph && initDef.glyph !== "🖼️" ? initDef.glyph : "",
      iconMode: hasUploadedImage ? "upload" : "library",
      overrideEnabled: initDef.pointsOverride != null,
      overridePts: initDef.pointsOverride ?? 3,
      fx: initDef.fx,
    };
  });
  const [f, setF] = useState<PieceFields>(() => {
    if (!draft) return opened;
    const { picture: _, black: _b, talk: _t, ...fields } = draft;
    rememberNames(fields.needs);
    return fields;
  });
  const set = (patch: Partial<PieceFields>) => setF((was) => ({ ...was, ...patch }));
  const { name, description, structure, lines, iconMode, emoji, fx } = f;

  // A picture already on the piece, or on the piece this one starts from.
  const [kept, setKept] = useState<string | null>(hasUploadedImage ? (seed?.imageUrl ?? initDef?.imageUrl)! : null);
  /** The one for Black that goes with it, when it has its own. */
  const keptBlack = initDef?.look?.from === "upload" ? initDef.look.black : undefined;
  const [art, setArt] = useState<OwnArt | null>(() => {
    const blob = draft?.picture ? textToPicture(draft.picture) : null, black = draft?.black ? textToPicture(draft.black) : null;
    return blob && withUrls({ blob, ...(black ? { black } : {}) });
  });
  const [artStatus, setArtStatus] = useState<Awaited<ReturnType<typeof getMyArt>>>(null);
  const [saving, setSaving] = useState(false);
  const save = useServerFn(savePiece);
  const update = useServerFn(updatePiece);
  const uploadPicture = useServerFn(uploadArt);
  const removePicture = useServerFn(removeArt);
  const myArt = useServerFn(getMyArt);
  const cast = useServerFn(castSpell);

  const editId = initial?.pieceId;
  useEffect(() => {
    if (!editId || !hasUploadedImage) return;
    // Also lets this browser see the maker's own picture while it waits.
    myArt({ data: { kind: "piece", targetId: editId } }).then((a) => {
      if (!a) return;
      setArtStatus(a);
      setKept((k) => k && a.url);
    }).catch(() => {});
  }, [editId, hasUploadedImage, myArt]);
  useEffect(() => () => { if (art) { URL.revokeObjectURL(art.url); if (art.blackUrl) URL.revokeObjectURL(art.blackUrl); } }, [art]);
  const picture = iconMode === "upload" ? art?.url ?? kept : null;
  const blackPicture = !picture ? undefined : art ? art.blackUrl : keptBlack;

  // ── Kept on this device until it's saved, so leaving the page loses nothing ──
  const [resumed, setResumed] = useState(!!draft);
  const clean = useRef(snapshot(opened, false));
  const changed = useRef(false);
  const now = snapshot(f, !!art);
  const [artText, setArtText] = useState<ArtText>({ picture: draft?.picture, black: draft?.black });
  useEffect(() => {
    if (!art) return setArtText({});
    let cancelled = false;
    artToText(art).then((t) => { if (!cancelled) setArtText(t); }).catch(() => {});
    return () => { cancelled = true; };
  }, [art]);
  const talk = useRef<PieceDraft["talk"]>(draft?.talk);
  const keepDraft = (text: ArtText) => !!draftKey && (savePieceDraft(draftKey, { ...f, ...text, talk: talk.current }) || savePieceDraft(draftKey, f));
  useEffect(() => {
    if (!draftKey) return;
    if (now !== clean.current) {
      changed.current = true;
      keepDraft(artText);
    } else if (changed.current) dropPieceDraft(draftKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draftKey, now, artText]);

  // ── The piece as it stands ──
  // Edit reuses the original piece id; new pieces (including duplicates) get a fresh id.
  const [id] = useState<string>(() => (isEdit && initDef?.id) ? initDef.id : genId());
  const begun = lines.length > 0;
  const like = structure ? undefined : stillLike(lines);
  const does = lines.find((l) => (STRUCTURE_KINDS as string[]).includes(l.k))?.k as StructureKind | undefined;
  const look: PieceLook | undefined = f.look ?? (emoji ? undefined : structure ? STILL_LOOKS[does ?? "boost"] : { from: "set", piece: f.from || (f.from === SCRATCH ? "P" : like) || "P" });
  const def = useMemo<PieceDef>(() => {
    const built = build(lines, structure);
    const named = new Set(lines.flatMap((l) => Object.values(l.v).flatMap((v) => v.split(",")).concat(l.raw?.pieces ?? [])));
    const needs = f.needs.filter((n) => named.has(n.id));
    return {
      id, name: name.trim(), glyph: emoji || "♟", emoji: true, ...(initDef && !initDef.facesForward ? {} : {facesForward: true as const}), description: description.trim(), builtinCustom: false,
      ...built, ...(needs.length ? { needs } : {}), ...(fx ? { fx } : {}),
      ...(iconMode === "upload" && picture ? { imageUrl: picture, ...(blackPicture ? { look: { from: "upload", white: picture, black: blackPicture } } : {}) } : look ? { look } : {}),
    } as PieceDef;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, name, emoji, description, lines, structure, f.needs, fx, iconMode, picture, blackPicture, JSON.stringify(look)]);
  const guess = useMemo(() => (begun ? estimatePiecePoints(def) : 0), [def, begun]);
  const worth = f.overrideEnabled ? f.overridePts : guess;
  const problem = begun || seed ? problemWith(lines, structure) : null;
  const own: OwnPieces = {
    id,
    known: f.needs,
    add: (d) => {
      const { needs: _n, ...rest } = d as PieceDef & { __lines?: unknown };
      delete rest.__lines;
      setF((was) => ({ ...was, needs: [...was.needs.filter((n) => n.id !== d.id), rest as PieceDef] }));
    },
  };

  // ── What's open, and every change ──
  const [open, setOpen] = useState<{ i: number; part: string } | null>(null);
  /** What a maker can work on. All of it is in view the whole time, and this one is open. */
  const [tab, setTabTo] = useState<MakerTab>("moves");
  /** The move that something comes right after, while they pick what. */
  const [thenMove, setThenMove] = useState<string | null>(null);
  /** The moves that are open, by their place. The only one it has is, and of several they pick. */
  const [openWays, setOpenWays] = useState<number[] | null>(null);
  const [sheet, setSheet] = useState<"look" | "save" | "try" | null>(null);
  // Where the notice about a picture that was turned down leads.
  useEffect(() => { if (window.location.hash === "#look") setSheet("look"); }, []);
  const [said, setSaid] = useState<Said | null>(draft?.talk?.asks?.length ? draft.talk.said : null);
  /** The questions behind what's shown, with what each answer changes. */
  const [asks, setAsks] = useState<Ask[]>(draft?.talk?.asks ?? []);
  /** What was said before, with the piece as it was then, so he can go back to it. */
  const [past, setPast] = useState<Turn<PieceThen>[]>(draft?.talk?.past ?? []);
  const [before, setBefore] = useState<{ f: PieceFields; said: Said | null; asks: Ask[]; past: Turn<PieceThen>[] } | null>(null);
  const [busy, setBusy] = useState(false);
  /** He was asked about a piece that was already there. */
  const [asked, setAsked] = useState(false);
  /** Building by hand, and they want his help. */
  const [calling, setCalling] = useState(false);
  const top = useRef<HTMLDivElement>(null), panel = useRef<HTMLDivElement>(null), pinned = useRef<HTMLDivElement>(null);
  /** His answer is at the top, on the page and inside a game. */
  const toTop = () => requestAnimationFrame(() => top.current?.scrollIntoView({ block: "start", behavior: "smooth" }));
  const [ideas, setIdeas] = useState<ReturnType<typeof freshIdeas>>([]);
  useEffect(() => { setIdeas(freshIdeas(structure)); }, [structure]);
  const { chest, setChest, guest, look: lookInChest } = useChest();
  const lost = useServerFn(lostDrawing), giveUp = useServerFn(giveUpAsk), right = useServerFn(rightAsk);
  // A drawing that was paid for when the page closed, and never came.
  useEffect(() => { if (guest === false && !onUse) void settleLost(lost, setChest).catch(() => {}); }, [guest, onUse, lost, setChest]);
  /** They were asked to sign up, and here they are. */
  const [joined, setJoined] = useState(false);
  /** A visitor tapped something that needs an account: what happens once they have one. */
  const [gate, setGate] = useState<{ then: string; again?: boolean } | null>(null);
  const [drawing, setDrawing] = useState("");
  const [drawings, setDrawings] = useState<string[]>([]);
  const [startLook, setStartLook] = useState<{ look: PieceLook; seq: number } | null>(null);
  /** On "Pick a look", under the Wizard. */
  const [other, setOther] = useState<"ready" | "picture" | "emoji">("ready");
  const [drawBusy, setDrawBusy] = useState(false);
  // The ones that are paid for and not used yet.
  useEffect(() => { if (draftKey) void loadDrawn(draftKey).then((all) => { if (all.length) { setDrawings((was) => (was.length ? was : all)); } }); }, [draftKey]);
  /** Brings something new into view. What can be seen well enough already stays where it is. */
  const show = (what: string) => requestAnimationFrame(() => {
    const it = document.querySelector(what);
    if (!it) return;
    const { top: from, bottom: to } = it.getBoundingClientRect(), wide = matchMedia("(min-width: 1024px)").matches;
    const ceiling = wide ? 80 : pinned.current?.getBoundingClientRect().bottom ?? 56, floor = window.innerHeight;
    if (from >= ceiling && (to <= floor || from <= (ceiling + floor) / 2)) return;
    it.scrollIntoView({ block: "start", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  });
  /** A card that opens or closes stays under the thumb, whatever that does to the ones above it. */
  const hold = useRef<{ i: number; edge: "top" | "bottom"; at: number } | null>(null);
  const cardAt = (i: number) => top.current?.querySelector(`[data-then="word:${i}"]`);
  useLayoutEffect(() => {
    const was = hold.current, card = was && cardAt(was.i);
    hold.current = null;
    if (!was || !card) return;
    const moved = card.getBoundingClientRect()[was.edge] - was.at;
    if (Math.abs(moved) > 1) scrollerOf(card).scrollBy({ top: moved, behavior: "instant" });
  });
  const openAt = (i: number, part: string | null) => {
    // "Done" is at the end of a way to move, so that's the edge that stays.
    const edge = part === null && lines[i] && isWay(lines[i]) ? "bottom" : "top", at = cardAt(i)?.getBoundingClientRect()[edge];
    if (at !== undefined) hold.current = { i, edge, at };
    setOpen(part === null ? null : { i, part });
  };
  const setTab = (next: MakerTab) => {
    if (next === tab) return;
    setTabTo(next); setOpen(null); setPreviewMove(null); setAbilityAsk(false);
    // A new page of settings starts at its top, right under the board.
    requestAnimationFrame(() => { const at = panel.current?.getBoundingClientRect().top, under = pinned.current?.getBoundingClientRect().bottom ?? 0; if (at !== undefined && at < under && !matchMedia("(min-width: 1024px)").matches) scrollerOf(panel.current!).scrollBy({ top: at - under - 12, behavior: "instant" }); });
  };
  /** Changed by hand, so what the Wizard said last isn't about this any more. What he still asks may be. */
  const change = (next: Line[]) => {
    const left = asks.filter((a) => answered(next, a.answers[a.pick]));
    let serial=1;
    const existing = new Set(next.flatMap(l=>l.id?[l.id]:[]));
    next = next.map(l=>{ if(!isWay(l)||l.id) return l; while(existing.has(`move-${serial}`))serial++;const id=`move-${serial++}`;existing.add(id);return {...l,id}; });
    set({ lines: next });
    setBefore(null);
    heSays(left.length && said ? { title: "", asks: left, log: said.log } : null, left);
  };
  const heSays = (now: Said | null, left: Ask[] = [], turns = past) => { setSaid(now); setAsks(left); setPast(turns); talk.current = now || turns.length ? { said: now, asks: left, past: turns } : undefined; };
  /** Something went wrong with an ask. What he wanted to know still stands. */
  const stillAsking = (now: Said) => { if (said?.fix) return heSays({ ...now, fix: said.fix }); setBefore(null); return begun && asks.length ? heSays({ ...now, asks, log: said?.log }, asks) : heSays(now); };
  /** One of his answers, tapped. It costs nothing. */
  const answer = (i: number) => {
    const [now, ...rest] = asks, a = now?.answers[i], next = a && answered(lines, a);
    if (!next) return heSays(null);
    const left = rest.filter((x) => answered(next, x.answers[x.pick])), log = [...(said?.log ?? []), { q: now.q, a: a.say }];
    setBefore({ f, said, asks, past });
    setOpen(null);
    set({ lines: next });
    heSays(left.length ? { title: "", asks: left, log } : { title: "That's all I wanted to know", line: "Try it. Change anything you like, or tell me what else it does.", log }, left);
  };
  const setLine = (i: number, l: Line) => change(i === lines.length ? [...lines, l] : lines.map((x, k) => (k === i ? l : x)));
  const drop = async (i: number) => {
    const next=withoutLine(lines,i),linked=lines.length-next.length-1;
    if(linked && !(await ask({title:"Remove this move and its linked abilities?",line:`This removes ${linked} linked ${linked===1?"ability":"abilities"} too. Other moves stay as they are.`,yes:"Remove them",danger:true}))) return;
    setOpen(null);setPreviewMove(null);if(isWay(lines[i]))setOpenWays(next.filter(isWay).length>1?[]:null);change(next);
  };
  const ways = lines.flatMap((l, i) => (isWay(l) ? [i] : [])), others = lines.flatMap((l, i) => (isWay(l) || l.k === "body" ? [] : [i]));
  const waysOpen = openWays ?? (ways.length === 1 ? [0] : []);
  const numberOf = (id?: string) => ways.findIndex((i) => lines[i].id === id) + 1;
  /** Nothing of their own yet: as it was opened, with one square any way. */
  const untouchedBlank = !seed && !structure && same(lines, BLANK());
  /** Which way it faces has a card of its own. Until it's changed it's in none of its lines. */
  const bodyAt = lines.findIndex((l) => l.k === "body"), body = lines[bodyAt] ?? newLine("body"), atBody = bodyAt < 0 ? lines.length : bodyAt;
  const used = abilityCount(lines);

  /** Fills in the moves of a normal piece. Moves of the player's own stay, unless they say so. */
  const startFrom = async (from: string) => {
    // One of ours that nobody has changed yet is nothing of the player's own.
    const ours = OUR_LINES[from]?.(), untouched = untouchedBlank || (!!f.from && !!OUR_LINES[f.from] && same(lines, OUR_LINES[f.from]()));
    setOpenWays(null); setPreviewMove(null);
    if (ours && !untouched && lines.some((l) => !isWay(l) && !same(l, FAR_END())) && !(await ask({ title: `Start from the ${PIECE_LIBRARY[from].name}?`, line: "What your piece does now goes away.", yes: "Start from it", danger: true }))) return;
    if (!ours && !untouched && ways.length && (!like || f.from === SCRATCH) && !(await ask({
      title: from === SCRATCH ? "Start from nothing?" : `Start from the ${PIECE_LIBRARY[from].name}?`, line: "The moves you set go away. Everything else you made stays.", yes: "Replace my moves", danger: true,
    }))) return;
    if (ours) {
      set({ structure: false, from, lines: ours });
      setOpen(null); heSays(null); setBefore(null);
      if (!begun) window.scrollTo({ top: 0 });
      return;
    }
    const rest = untouched ? [] : lines.filter((l) => !isWay(l) && !(f.from === "P" && same(l, FAR_END())));
    // With nothing left of it, it isn't the Wizard's piece any more.
    set({ structure: false, from, ...(from === SCRATCH && !rest.length ? { wizard: false, wish: undefined } : {}), lines: [...(START_WAYS[from] ?? BLANK()), ...rest, ...(from === "P" && rest.filter(isAbility).length < MAX_ABILITIES ? [FAR_END()] : [])] });
    setOpen(null); heSays(null); setBefore(null);
    if (!begun) window.scrollTo({ top: 0 });
  };
  const addWay = (more: Line[]) => {
    const fresh = more.slice(0, MAX_WAYS - ways.length);
    change([...lines.filter(isWay), ...fresh, ...lines.filter((l) => !isWay(l))]);
    setPreviewMove(null);
    // One that's filled in says what it does. An empty one is there to be set.
    setOpenWays(fresh.length === 1 ? [...waysOpen.filter((n) => n < ways.length), ways.length] : waysOpen);
  };
  const toggleWay = (n: number) => {
    const i = ways[n], at = cardAt(i)?.getBoundingClientRect().top, on = waysOpen.includes(n);
    if (at !== undefined) hold.current = { i, edge: "top", at };
    setOpenWays(on ? waysOpen.filter((x) => x !== n) : [...waysOpen, n]);
    setPreviewMove(on ? null : i);
  };
  const [previewMove, setPreviewMove] = useState<number | null>(null);
  const [bigBoard, setBigBoard] = useState(false);
  /** Everything with its own name first, so that what follows a move can say which. */
  const withIds = (all: Line[]) => all.reduce<Line[]>((done, l, i) => [...done, isWay(l) && !l.id ? { ...l, id: freeId([...done, ...all.slice(i)]) } : l], []);
  const addIdea = (idea: Idea) => {
    const next = withIdea(withIds(lines), idea, thenMove ?? undefined);
    if (!next) return void toast.message(FULL);
    change(next);
    setOpen({ i: next.length - 1, part: next[next.length - 1].k === "attack" ? "dir" : KIND[next[next.length - 1].k as "own"].first });
    setPreviewMove(null);
    setThenMove(null);
    show("[data-open]");
  };
  /** "Then it jumps to the side": a second move in the same turn, open to be set. */
  const addNextMove = () => {
    const next = thenMove && withNextMove(withIds(lines), thenMove);
    setThenMove(null);
    if (!next) return void toast.message(FULL);
    if (ways.length >= MAX_WAYS) return void toast.message(`A piece has room for ${MAX_WAYS} moves.`);
    change(next);
    setOpen(null);
    setOpenWays([ways.length]);
    setPreviewMove(lastWay(next));
    show(`[data-then="word:${lastWay(next)}"]`);
  };
  const addStructure = (k: StructureKind) => {
    change([newLine(k), newLine("stand"), newLine("fall", k === "flip" ? { how: "never" } : {})]);
    setOpen({ i: 0, part: KIND[k].first });
    window.scrollTo({ top: 0 });
  };
  /** From a piece that moves to one that stays put, and back. */
  const setStill = async (still: boolean) => {
    if (!untouchedBlank && begun && !(await ask({ title: still ? "Make a structure?" : "Make a piece that moves?", line: "What your piece does now goes away. Its name and its look stay.", yes: still ? "Make a structure" : "Make one that moves", danger: true }))) return;
    setOpen(null); setOpenWays(null); setPreviewMove(null); setTabTo("moves"); heSays(null); setBefore(null);
    set({ structure: still, lines: still ? [] : BLANK(), from: still ? undefined : SCRATCH, wizard: false, wish: undefined });
  };

  // ── The Wizard ──
  /** "Draw it made of glass": what it is goes in front. */
  const askDrawing = (what: string) => {
    setDrawing(/^(?:an?|the|my)\b/i.test(what) || what.split(/\s+/).length > 5 ? what : /^(?:made|with|in|as|like)\b/i.test(what) ? `${name.trim() || "A chess piece"} ${what}` : `A ${what}`);
  };
  /** "Not what I meant": he asks what was wrong, and puts it right for free. After two tries the shards go back. */
  const [toMaker, setToMaker] = useState<ForMaker | null>(null);
  const [sentTo, setSentTo] = useState<Said | null>(null);
  const tellBox = () => requestAnimationFrame(() => { const box = document.getElementById("tell-wizard"); box?.scrollIntoView({ block: "center" }); box?.focus({ preventScroll: true }); });
  const callHim = () => {
    // There's nothing of their own to change yet, so he makes one.
    if (untouchedBlank && !onUse && !said) { beginning.current = true; setF({ ...EMPTY, name }); setResumed(false); heSays(null); onWay?.("wizard", true); window.scrollTo({ top: 0 }); return; }
    setCalling(true); tellBox();
  };
  const wrong = async (ask: AskMade) => {
    if (ask.left > 0) { heSays(whatsWrong(ask)); toTop(); return tellBox(); }
    const got = await giveUp({ data: { id: ask.id, wish: ask.wish, makes: "piece", made: { structure, lines } } }).catch(() => null);
    if (got) setChest(got.chest);
    heSays(givenUp(ask, got?.back ?? 0));
  };
  const wish = async (text: string) => {
    const fix = begun ? said?.fix : undefined, looksLike = fix ? null : pictureWish(text);
    if (onUse && looksLike !== null) {
      stillAsking({ you: text, title: "I can't draw it in here", line: "Put it in your game first. Then tap the piece and pick a new look." });
      setAsked(true);
      toTop();
      return;
    }
    if (begun && !onUse && looksLike !== null) {
      if (looksLike) askDrawing(looksLike);
      setSheet("look");
      return;
    }
    // A visitor gets one piece from him. Inside a game there's no account to come back with, so the plain reader does it.
    const visitor = guest ?? !(await getAccountUser().catch(() => null));
    const had = visitor && (begun || !!onUse || wizardTried());
    if (had && !onUse) { setGate({ then: `wish:${text}`, again: wizardTried() }); return; }
    setBusy(true);
    setOpen(null);
    if (begun) { setAsked(true); toTop(); }
    try {
      const idea = begun ? undefined : ideaFor(text);
      let ask: AskMade | undefined;
      let spell: Spell | null = idea ? { name: idea.name, structure: !!idea.structure, lines: idea.lines } : null;
      // A simple guess of ours isn't his, so it isn't a visitor's free try either.
      let his = !!idea, say: string | undefined, not: NotCast | undefined, mine = chest;
      if (!spell) {
        const was = begun ? { structure, lines, name, ...(fx ? { fx } : {}) } : undefined;
        if (!had) try {
          // An answer in their own words is about what he asked.
          const res = await cast({ data: {
            text: begun && asks[0] ? `${asks[0].q} ${text}`.slice(0, 400) : text, was: was as never, ...(past.length ? { past: past as never } : {}),
            ...(fix ? { fix: { id: fix.id, wish: fix.wish, ...(before?.f.lines.length ? { before: { structure: before.f.structure, lines: before.f.lines } as never } : {}) } } : {}),
          } });
          if (res.chest) { setChest(res.chest); mine = res.chest; }
          say = res.ok ? res.say : undefined;
          // Only a question. The piece stays as it is, and so does the way back.
          if (res.ok && !res.spell) return heSays({ you: text, title: "", line: say, ...(asks.length ? { asks } : {}), ...(said?.ask ? { ask: said.ask } : {}) }, asks, remember(past, { you: text, he: say ?? "" }));
          if (res.ok) { spell = res.spell; his = true; ask = askMade(res.ask, text, fix); } else not = res.why;
        } catch { /* The plain reader has a go. */ }
        // What was wrong isn't a wish of its own, so the plain reader leaves it.
        if (!fix) spell ??= readWish(text, was);
      }
      const until = notNow(not, visitor, mine, pieceBase(begun));
      if (!spell && fix) {
        return not === "fixes" ? heSays({ you: text, title: until!, line: "Say it again as a new wish, or change it yourself." })
          : heSays({ you: text, title: until ?? "I couldn't answer just now", line: until ? "You can still change it yourself." : "Tell me again. It's still free.", ...(until ? {} : { fix }) });
      }
      if (!spell && until) {
        stillAsking({ you: text, title: until, line: begun ? "You can still change it yourself." : "You can still build it yourself." });
        return;
      }
      if (!spell) {
        stillAsking({ you: text, title: "I couldn't read that one", ...(begun && !onUse ? { missing: text } : {}), line: begun ? (structure ? "Say it in other words, like \"swap places with one of my pieces up to 3 squares away\"." : "Say it in other words, like \"freeze a piece beside it every 3 turns\".") : "Say what it does, like \"a spider that freezes pieces beside it\"." });
        return;
      }
      const unchanged = begun && same(spell.lines, lines), newLook = begun ? lookFor(spell.look) : undefined;
      const dressed = !!(newLook || spell.draw || (spell.fx && !same({ ...fx, ...spell.fx }, fx)));
      if (begun && unchanged && !dressed && !spell.missing && (!spell.name || spell.name === name)) {
        if (fix) return ask && ask.left > 0 ? heSays({ you: text, title: "That's how it is now", line: "Tell me what's different. It's still free.", fix: ask }) : void wrong(ask ?? { ...fix, left: 0 });
        stillAsking({ you: text, title: used >= MAX_ABILITIES ? "It has three abilities already" : "That's how it is now", line: used >= MAX_ABILITIES ? "Take one off first, then ask me again." : "Change it yourself, or tell me what's different." });
        return;
      }
      setBefore(begun ? { f, said: fix ? null : said, asks, past } : null);
      if (!begun) spell = withAsks(spell, text);
      const named = spell.name && (!name || begun) ? spell.name : name;
      set({
        structure: spell.structure, lines: spell.lines, name: named,
        ...(begun ? (newLook ? { look: newLook, iconMode: "library" as const } : {}) : { look: idea?.look ?? (spell.draw ? lookFor(spell.name) : undefined) ?? lookFor(spell.look) ?? lookFor(spell.name) }),
        ...(spell.fx ? { fx: { ...fx, ...spell.fx } } : {}),
        // Inside a game a visitor only gets the plain reader, and nothing there asks for an account.
        ...(onUse || !his ? {} : { wizard: true, ...(begun ? {} : { wish: text }) }),
      });
      if (visitor && !onUse && his) setWizardTried();
      const changedLine = spell.lines.find((l) => !lines.some((x) => plainLine(x) === plainLine(l)));
      const stays = begun && unchanged && !dressed;
      // New questions, or the ones that were left.
      const left = onUse ? [] : spell.asks ?? asks.slice(1).filter((a) => answered(spell!.lines, a.answers[a.pick]));
      const now: Said = {
        you: text,
        title: spell.missing ? `The game can't do ${stays ? "that" : "all of that"} yet` : begun ? (spell.name && spell.name !== name && unchanged ? `It's called ${spell.name} now` : "Done") : `Here's your ${named.replace(/^my\s+/i, "") || "piece"}`,
        ...(spell.missing && !onUse ? { missing: spell.missing } : {}),
        ...(spell.draw && !onUse ? { draw: spell.draw } : {}),
        line: spell.missing ? `${stays ? "Your piece stays as it was." : "Here's the closest I can make."} What's missing: ${spell.missing.replace(/[.\s]+$/, "")}.`
          : until ? `${until}, so this is a simple guess. You can change all of it.`
          : had ? "That's a simple guess. With a free account the Wizard does it himself."
          : say ? say
          : begun ? (changedLine ? plainLine(changedLine, { name: named }) : newLook ? "It has a new look." : spell.fx && dressed ? "Tap Try it to see it." : undefined)
          : visitor && his ? FREE_LINE : left.length ? undefined : "Try it. Change anything you like, or tell me.",
        ...(left.length ? { asks: left } : {}),
        ...(ask && !onUse ? { ask } : {}),
        ...(begun && said?.log && left.length ? { log: [...said.log, ...(asks[0] ? [{ q: asks[0].q, a: text }] : [])] } : {}),
      };
      const start: Turn<PieceThen>[] = begun && !past.length ? [{ you: BY_HAND, he: "", made: { name, structure, lines } }] : past;
      heSays(now, left, his || past.length ? remember(start, { you: text, he: heSaid(now), made: { name: named, structure: spell.structure, lines: spell.lines, ...(spell.look ? { look: spell.look } : {}) } }) : past);
      if (!begun) window.scrollTo({ top: 0 });
    } finally {
      setBusy(false);
    }
  };

  // ── Ask for something new ──
  const [more, setMore] = useState(false);
  const toNew = () => { setMore(true); setTimeout(() => document.getElementById("something-new")?.scrollIntoView({ block: "end", behavior: "smooth" }), 60); };
  const somethingNew = useSomethingNew({
    piece: { name, structure, lines, fx }, guest, setChest,
    onGate: (text) => setGate({ then: `new:${text}` }),
    onAdd: (spell) => {
      const was = f;
      setOpen(null);
      setBefore(null);
      if (said) heSays(null);
      set({ structure: spell.structure, lines: spell.lines, helped: true, ...(spell.fx ? { fx: { ...fx, ...spell.fx } } : {}) });
      return () => set({ structure: was.structure, lines: was.lines, helped: was.helped, fx: was.fx });
    },
    onLook: (what) => { if (what) askDrawing(what); setSheet("look"); },
  });
  const [abilityAsk, setAbilityAsk] = useState(false);
  const toAbilityAsk = () => { setAbilityAsk(true); setTimeout(() => document.getElementById("ability-new")?.scrollIntoView({ block: "nearest", behavior: "smooth" }), 60); };
  const abilityNew = useSomethingNew({
    piece: { name, structure, lines, fx }, guest, setChest, onlyNew: true,
    onGate: (text) => setGate({ then: `abilityask:${text}` }),
    onAdd: () => () => undefined,
    onLook: (what) => { if (what) askDrawing(what); setSheet("look"); },
    onCards: () => setAbilityAsk(false),
    onWizard: () => {
      setAbilityAsk(false);
      if (!begun) { heSays(null); onWay?.("wizard", true); }
      else callHim();
    },
    wizardWords: structure ? WIZARD_MAKE_FROM_THESE : WIZARD_ADD_FROM_THESE,
  });
  // The notice that says "We can make that!" opens the piece with the offer.
  useEffect(() => {
    if (!ready || !isEdit || onUse || guest !== false) return;
    const id = new URLSearchParams(window.location.search).get("offer");
    if (id && /^[0-9a-f-]{36}$/.test(id)) void somethingNew.open(id).then((there) => { if (there) toNew(); });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, guest]);

  // ── Saving ──
  /** The piece as it goes into a game, without a picture that still has to be uploaded. */
  const finished = (): PieceDef => {
    const { imageUrl: _, ...rest } = def;
    // Only here on this device, until it's uploaded.
    if (art && rest.look?.from === "upload") delete rest.look;
    return {
      ...rest,
      ...(f.overrideEnabled ? { pointsOverride: f.overridePts } : {}),
      // A piece made from another one starts with that one's picture.
      ...(!isEdit && picture && !art ? { imageUrl: picture } : {}),
    };
  };
  const askSave = () => {
    const wrong = problem ?? (iconMode === "upload" && !picture ? "Add your picture, or pick a look from the gallery." : null);
    if (wrong) { toast.error(wrong); return; }
    if (!name.trim()) {
      document.getElementById("piece-name")?.focus({ preventScroll: true });
      toast.message("Give it a name first.");
      return;
    }
    if (onUse) onUse(finished()); else if (guest) setGate({ then: "save" }); else setSheet("save");
  };
  /** What they asked him goes with a piece they share, unless they'd rather not. */
  const [showWish, setShowWish] = useState(true);
  const doSave = async (visibility: "private" | "public") => {
    setSheet(null);
    const made = finished();
    setSaving(true);
    try {
      if (!(await getAccountUser())) { setGate({ then: "save" }); return; }
      const madeWith = [...(f.wizard || f.helped ? ["wizard" as const] : []), ...(f.drawn && iconMode === "upload" ? ["drawing" as const] : [])];
      const fields = { name: name.trim(), description: description.trim(), def: made as unknown as Record<string, unknown>, visibility, madeWith, ...(visibility === "public" && f.wizard && f.wish ? { wish: showWish ? f.wish : null } : {}) };
      const row = isEdit
        ? await update({ data: { pieceId: initial!.pieceId, ...fields } })
        // Preserve original-author credit when this is a remix/duplicate.
        : await save({ data: { ...fields, remixedFromId: template?.pieceId ?? null } });

      let waiting = false, noPicture = false;
      if (iconMode === "upload" && art) {
        const fd = new FormData();
        fd.set("kind", "piece");
        fd.set("targetId", row.id);
        fd.set("own", "yes"); // ticked in the editor, or drawn by the game
        fd.set("file", art.blob, "piece.png");
        if (art.black) fd.set("black", art.black, "black.png");
        if (f.drawn) fd.set("drawn", "1");
        try {
          const res = await uploadPicture({ data: fd });
          made.imageUrl = res.url;
          if (res.black) made.look = { from: "upload", white: res.url, black: res.black };
          waiting = res.status === "pending";
          if (res.status === "rejected") toast.error(`Your piece is saved. ${playerNote("rejected", res.why, true)}`);
        } catch (e) {
          // The piece itself is safe, so say what is missing instead of failing it all.
          noPicture = true;
          toast.error(`Your piece is saved, but the picture isn't. ${e instanceof Error ? e.message : ""} Open the piece again to try once more.`);
        }
      } else if (isEdit && iconMode === "library" && hasUploadedImage) {
        await removePicture({ data: { kind: "piece", targetId: row.id } });
      }

      // Said together with the save, or one would cover the other.
      const sentGeneral = await somethingNew.afterSave(row.id), sentAbility = await abilityNew.afterSave(row.id);
      const alsoSent = sentGeneral || sentAbility ? { description: "We got your idea too. We'll get back to you." } : undefined;
      if (isEdit) {
        const refreshed = (row as { refreshedGames?: number }).refreshedGames ?? 0;
        toast.success(refreshed > 0
          ? `Saved "${made.name}" and updated it in ${refreshed} of your shared games.`
          : `Saved changes to "${made.name}". Other people's games keep the old version.`, alsoSent);
      } else {
        toast.success(visibility === "public" ? `Everyone can use "${made.name}" now` : `Saved "${made.name}" to your pieces`, alsoSent);
      }
      if (waiting) toast.message("You can use your picture right away. Others see it once we've looked at it.");
      if (noPicture) {
        // It waits with the saved piece, along with the ones the Wizard drew.
        savePieceDraft(`edit:${row.id}`, { ...f, ...artText });
        if (drawings.length && !isEdit) await keepDrawn(`edit:${row.id}`, drawings);
      }
      if (draftKey && !(noPicture && isEdit)) {
        dropPieceDraft(draftKey);
        // What he drew for it stays with the piece, so it can still be changed when they come back to it.
        const kept = `edit:${row.id}`, stay = iconMode === "upload" && drawings.length > 0 && (!!f.drawn || (isEdit && !art));
        if (stay && draftKey !== kept) await keepDrawn(kept, drawings);
        if (!stay || draftKey !== kept) void dropDrawn(draftKey);
      }
      setDrawings([]);
      setResumed(false);
      clean.current = now;
      if (!isEdit || visibility === "public") did(visibility === "public" ? "You shared a piece" : "You made a piece");
      onSaved?.(row.id, made, visibility === "public" ? (row as { slug?: string }).slug : undefined);
      if (!isEdit) onDone();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't save the piece.");
    } finally {
      setSaving(false);
    }
  };

  // ── A visitor and the piece the Wizard made: all of it is there to see, and any tap on it asks for an account ──
  const locked = guest === true && !onUse && !!f.wizard;
  const THINGS = "button, a, input, textarea, summary, label, [data-then]";
  const stop = (e: MouseEvent) => {
    const at = locked && !(e.target as Element).closest?.("[data-free]") && (e.target as Element).closest?.(THINGS);
    if (!at) return;
    e.preventDefault();
    e.stopPropagation();
    if (e.type !== "click") return;
    const place = at.closest<HTMLElement>("[data-then]")?.dataset.then ?? "", part = at.closest<HTMLElement>("[data-part]")?.dataset.part;
    setGate({ then: /^word:\d+$/.test(place) ? (part ? `${place}:${part}` : "") : place });
  };
  const toAccount = async (how: "new" | "back") => {
    keepDraft(art ? await artToText(art).catch(() => ({})) : {});
    rememberThen(gate?.then ?? "", draftKey ?? "new");
    await navigate(how === "new" ? signUpTo() : signInTo());
  };
  const account = gate && (
    <AccountSheet
      name={name.trim()}
      picture={begun && <PieceById id={def.id} color="w" def={def} />}
      again={gate.again}
      onGo={(how) => void toAccount(how)}
      onClose={() => setGate(null)}
    />
  );
  // Back with an account: what they tapped happens now.
  useEffect(() => {
    if (!ready || guest !== false || onUse) return;
    const then = takeThen(draftKey ?? "new");
    if (then === null) return;
    setJoined(true);
    const [what, ...more] = then.split(":"), rest = more.join(":");
    if (what === "wrong") { if (begun) void wrong({ id: more[0], wish: more.slice(1).join(":"), left: FIXES.each }); }
    else if (what === "wish") { if (!begun) onWay?.("wizard", true); void wish(rest); }
    else if (what === "abilityask") { if (!structure) setTabTo("abilities"); toAbilityAsk(); void abilityNew.send(rest); }
    else if (!begun) return;
    else if (what === "say") answer(Number(rest) || 0);
    else if (what === "try" || what === "look") setSheet(what);
    else if (what === "draw") { setDrawing(rest); setSheet("look"); }
    else if (what === "save") askSave();
    else if (what === "new") { toNew(); void somethingNew.send(rest); }
    else if (what === "tell") document.getElementById("tell-wizard")?.focus();
    else if (what.startsWith("tab-")) setTabTo(what.slice(4) as MakerTab);
    else if (what === "ability") setTabTo("abilities");
    else if (what === "word" && +more[0] <= lines.length && more[1]) { const l = lines[+more[0]]; if (l && !structure) setTabTo(shelfOf(l)); openAt(+more[0], more[1]); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [guest, ready]);

  // They come from Create with words for him.
  useEffect(() => {
    if (ready && !begun && !onUse && wordsFor("piece")) onWay?.("wizard", true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready]);

  // Once he has made it, it's a piece like any other. Coming back to this address later doesn't ask him for a new one.
  const wasBegun = useRef(begun);
  useEffect(() => {
    if (begun && !wasBegun.current && way === "wizard") onWay?.("hand", true);
    wasBegun.current = begun;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [begun, way]);

  const beginning = useRef(false);
  // A new piece made by hand is there from the first look: the one they picked on Create, or one that goes a square
  // any way. Nothing of it is theirs yet, so leaving it keeps nothing.
  useEffect(() => {
    // The address changes before the piece is there, which would bring this round again.
    if (begun || way === "wizard") { beginning.current = false; return; }
    if (!ready || beginning.current || seed || onUse || structure || wordsFor("piece")) return;
    beginning.current = true;
    if (start && (START_WAYS[start] || OUR_LINES[start])) void startFrom(start);
    else { const blank = { ...f, structure: false, from: SCRATCH, lines: BLANK() }; clean.current = snapshot(blank, !!art); setF(blank); }
    if (start) onStarted?.();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, start, way, begun, structure]);

  // ── The page ──
  const bar = useBar();
  const price = guest === true ? (begun || wizardTried() || onUse ? undefined : "Your first one needs no account.")
    : said?.fix ? FIX_FREE : chest ? <AskPrice chest={chest} change={begun} /> : undefined;
  const chestButton = bar && !onUse && (chest || guest) && <ChestButton chest={chest} onLook={() => void lookInChest()} />;

  if (!begun && !seed) return (
    <div className="mx-auto max-w-xl space-y-3">
      {chestButton && createPortal(chestButton, bar!)}
      {way === "wizard" && !onUse ? (
        <>
          <WizardCard makes="piece" ideas={ideas} onWish={(t) => void wish(t)} busy={busy} said={said} price={price} />
          <button type="button" className="act mx-auto flex underline underline-offset-4" onClick={() => { heSays(null); onWay?.("hand", true); }}>Build it yourself instead</button>
        </>
      ) : structure ? (
        <section className="space-y-2">
          <h2 className="title-card">What does your structure do?</h2>
          <p className="text-sm text-muted-foreground">It stays where it is and changes what happens around it.</p>
          <KindPicker onPick={addStructure} />
          {!onUse && (
            <>
              <AbilityAskPair wizard={WIZARD_MAKE_FROM_THESE} onAsk={toAbilityAsk} onWizard={() => { heSays(null); onWay?.("wizard", true); }} />
              {abilityAsk && abilityNew.box}
            </>
          )}
          <button type="button" className="act mx-auto flex underline underline-offset-4" onClick={() => void setStill(false)}>Make a piece that moves instead</button>
        </section>
      ) : <p role="status" className="min-h-[70vh] py-10 text-center text-sm text-muted-foreground">Setting up the board…</p>}
      {account}
    </div>
  );

  // By hand, he's only there when they call him. Once he has helped, he's by his answer on top.
  const withHim = f.wizard || asked;
  const tell = <div data-then="tell"><WizardLine onWish={(t) => void wish(t)} busy={busy} price={price} asking={asks.length > 0} fixing={!!said?.fix} /></div>;

  const card = (i: number, it = lines[i], note?: string): ReactNode => (
    <div key={i} data-then={`word:${i}`}><AbilityCard
      line={it}
      note={note}
      open={open?.i === i}
      part={open?.i === i ? open.part : null}
      onOpen={(part) => openAt(i, part)}
      onChange={(l) => setLine(i, l)}
      onRemove={isAbility(it) ? () => (structure ? (setOpen(null), change([])) : drop(i)) : undefined}
      me={def}
      own={own}
      words={nextWords(it, lines)}
      after={it.v.moveIds && numberOf(it.v.moveIds) ? `${it.v.when === "cap" ? "when move" : "after move"} ${numberOf(it.v.moveIds)}${it.v.when === "cap" ? " takes" : ""}` : undefined}
      more={structure ? undefined : <ThenControls line={it} lines={lines} onChange={(l) => setLine(i, l)} />}
    /></div>
  );
  const shelf = (which: "attacks" | "abilities") => {
    const here = others.filter((i) => shelfOf(lines[i]) === which);
    return (
      <div className="space-y-3">
        {which === "attacks" && <p className="text-sm text-muted-foreground">It takes what it lands on. {ways.length > 1 ? "Each move" : "Its move"} says if it can, under <button type="button" className="underline underline-offset-4" onClick={() => setTab("moves")}>Moves</button>. Here's what else it can do to an enemy.</p>}
        {here.map((i) => card(i))}
        <div className="flex items-baseline justify-between gap-3">
          <h2 className="title-card">{which === "attacks" ? "Add an attack" : "Add an ability"}</h2>
          <p className="shrink-0 text-xs text-muted-foreground">{used} of {MAX_ABILITIES} used</p>
        </div>
        {used >= MAX_ABILITIES ? <p className="text-sm text-muted-foreground">{FULL}</p> : <div data-then={`tab-${which}`}><Tiles shelf={which} onPick={addIdea} /></div>}
        {!onUse && (
          <>
            <AbilityAskPair wizard={WIZARD_ADD_FROM_THESE} onAsk={toAbilityAsk} onWizard={callHim} />
            {abilityAsk && abilityNew.box}
          </>
        )}
      </div>
    );
  };
  const worthBox = (
    <section className={cn(CARD, "space-y-1.5")}>
      <h2 className="text-[0.95rem] font-bold">What it's worth</h2>
      <p className="text-sm text-muted-foreground">Our guess is {guess}. A Pawn is 1, a Knight 3, a Rook 5, a Queen 9.</p>
      <label className="flex min-h-11 cursor-pointer items-center gap-2 text-sm">
        <input type="checkbox" checked={f.overrideEnabled} onChange={(e) => set({ overrideEnabled: e.target.checked, ...(e.target.checked ? { overridePts: guess } : {}) })} /> Set it myself
      </label>
      {f.overrideEnabled && (
        <div className="flex items-center gap-3">
          <input type="range" aria-label="Worth" min={0.5} max={14} step={0.5} value={f.overridePts} onChange={(e) => set({ overridePts: Number(e.target.value) })} className="h-11 flex-1" />
          <span className="w-8 text-right text-sm font-semibold tabular-nums">{f.overridePts}</span>
        </div>
      )}
    </section>
  );
  const tabs: MakerTab[] = structure ? (onUse ? ["moves"] : ["moves", "style"]) : ["moves", "attacks", "abilities", "body", ...(onUse ? [] : ["style" as const])];
  const on = tabs.includes(tab) ? tab : "moves";
  const count = (which: "attacks" | "abilities") => others.filter((i) => shelfOf(lines[i]) === which).length;
  const tabRow = <MakerTabs tabs={tabs} on={on} structure={structure} counts={{ moves: ways.length, attacks: count("attacks"), abilities: count("abilities") }} onTab={setTab} />;
  const soFar = (
    <SoFar lines={lines} structure={structure} name={name} body={bodyAt < 0 ? undefined : bodyAt} worth={worth}
      onOpen={(i) => {
        if (!structure) setTab(shelfOf(lines[i]));
        if (isWay(lines[i])) { const n = ways.indexOf(i); if (!waysOpen.includes(n)) setOpenWays([...waysOpen, n]); setPreviewMove(i); } else setOpen({ i, part: "all" });
        setTimeout(() => show(`[data-then="word:${i}"]`), 60);
      }} />
  );
  const boardAt = open?.i ?? previewMove;
  return (
    <div ref={top} className="scroll-mt-40 [overflow-anchor:none] lg:grid lg:grid-cols-[22rem_minmax(0,1fr)] lg:items-start lg:gap-8">
      {bar && !onUse && createPortal(<div className="flex items-center">{chestButton}<Button type="button" size="sm" variant="ghost" className="h-11 underline underline-offset-4" onClick={() => void onStartOver()}>Start over</Button></div>, bar)}
      <div className="contents" onMouseDownCapture={stop} onClickCapture={stop}>
      {/* The board stays in view while the settings change. */}
      <div ref={pinned} className="sticky top-[calc(3.5rem+env(safe-area-inset-top))] z-20 -mx-3 -mt-4 mb-3 border-b bg-background/85 px-3 pb-2 pt-2.5 backdrop-blur-xl sm:-mx-4 sm:px-4 lg:top-20 lg:mx-0 lg:mt-0 lg:max-h-[calc(100dvh-6rem)] lg:overflow-y-auto lg:rounded-lg lg:border lg:p-4">
        <div className="flex gap-3 lg:block lg:space-y-3">
          <div data-then={locked ? "try" : undefined} className="w-[min(40%,21dvh,9.25rem)] shrink-0 self-start lg:w-full"><button type="button" aria-label="Enlarge movement board" className="block w-full" onClick={() => setBigBoard(true)}><SceneBoard def={def} lines={lines} open={boardAt} /></button></div>
          <div className="flex min-w-0 flex-1 flex-col justify-between gap-1.5 lg:gap-3">
            <Input id="piece-name" value={name} onChange={(e) => set({ name: e.target.value })} aria-label="Name" placeholder="Name it" maxLength={60} autoComplete="off" className="h-11 px-2.5 text-base font-semibold md:text-base" />
            <div className="flex gap-2">
              {!onUse && <Button type="button" data-then="look" variant="outline" aria-label="Pick a look" className="h-11 min-w-0 flex-1 gap-1.5 px-1" onClick={() => setSheet("look")}><span aria-hidden className="text-[1.35rem]"><PieceById id={def.id} color="w" def={def} /></span> Look</Button>}
              <Button type="button" data-then="try" variant="outline" aria-label="Try it" className="h-11 min-w-0 flex-1 gap-1 px-1" disabled={!!problem} onClick={() => setSheet("try")}><Play /> Try</Button>
            </div>
            <Button type="button" data-then="save" className="h-11 w-full px-1 font-bold" disabled={saving} onClick={askSave}>{saving ? "Saving…" : onUse ? "Put it in my game" : "Save"}</Button>
          </div>
        </div>
        {tabs.length > 1 && <div className="mt-2 lg:hidden">{tabRow}</div>}
        <div className="mt-4 hidden lg:block">{soFar}</div>
      </div>

      <div className="min-w-0 space-y-3">
        {resumed && !said && (
          <div role="status" className="flex items-center justify-between gap-2 text-sm text-muted-foreground">
            <span>{joined ? `Here's your ${name.trim() || "piece"}, just as you left it.` : isEdit ? "Your last changes weren't saved. Here they are." : "You left this piece without saving it. Here it is."}</span>
            {!bar && <Button type="button" size="sm" variant="ghost" className="h-11 shrink-0" onClick={() => void onStartOver()}>Start over</Button>}
          </div>
        )}
        {said && (
          <Speech
            said={guest === false && said.line === FREE_LINE ? { ...said, line: undefined } : said}
            earlier={past}
            onAnswer={asks.length ? answer : undefined}
            onEnough={() => heSays({ title: "Done", line: "Try it. Change anything you like, or tell me what else it does.", log: said.log })}
            onUndo={before ? () => { setOpen(null); setF(before.f); heSays(before.said, before.asks, before.past); setBefore(null); } : undefined}
            onDraw={onUse || f.drawn ? undefined : () => { if (said.draw) askDrawing(said.draw); setSheet("look"); }}
            onWrong={onUse ? undefined : (a) => void wrong(a)}
            onRight={onUse || guest !== false ? undefined : (a) => void right({ data: { id: a.id, wish: a.wish, makes: "piece", made: { structure, lines } } }).catch(() => {})}
            onAsk={() => setToMaker(forMaker(said, f.wish, { name, structure, lines }))}
            asked={sentTo === said ? SENT : undefined}
          />
        )}
        {busy && <p role="status" className="text-sm text-muted-foreground">The Wizard is thinking…</p>}
        {withHim && tell}

        {tabs.length > 1 && <div className="hidden lg:block">{tabRow}</div>}
        {problem && <p role="alert" className="text-sm text-destructive">{problem}</p>}

        <div ref={panel} role="tabpanel" aria-label={on} className="space-y-3">
          {on === "moves" && structure && others.map((i) => card(i))}
          {on === "moves" && !structure && (
            <>
              {!seed && !said && !f.wizard && <StartStrip on={f.from === SCRATCH || !like ? f.from ?? SCRATCH : like} onPick={(p) => void startFrom(p)} onStill={() => void setStill(true)} note={f.from !== SCRATCH && like ? LIMITS[like] : undefined} />}
              {(seed || said || f.wizard) && (
                <details className="rounded-lg border px-3">
                  <summary className="flex min-h-11 cursor-pointer items-center text-sm text-muted-foreground">Start again from another piece</summary>
                  <div className="pb-2.5"><StartStrip on={f.from === SCRATCH || !like ? f.from : like} onPick={(p) => void startFrom(p)} onStill={seed || onUse ? undefined : () => void setStill(true)} /></div>
                </details>
              )}
              {ways.map((i, n) => {
                const mine = others.filter((a) => lines[a].v.moveIds && lines[a].v.moveIds === lines[i].id), later = lines[i].v.when === "then", from = later ? lines.find((l) => l.k === "again" && l.v.use?.split(",").includes(lines[i].id ?? "")) : undefined;
                return (
                  <div key={lines[i].id ?? n} data-then={`word:${i}`} className={UNDER_BOARD}>
                    <MoveCard
                      number={n + 1} name={name} line={lines[i]} open={waysOpen.includes(n)} full={used >= MAX_ABILITIES}
                      after={later ? (from && numberOf(from.v.moveIds) ? `Right after move ${numberOf(from.v.moveIds)}, in the same turn` : "An extra move in the same turn") : undefined}
                      onOpen={() => toggleWay(n)} onFocus={() => { setPreviewMove(i); if (open && !mine.includes(open.i)) setOpen(null); }}
                      onChange={(l) => setLine(i, l)} onRemove={ways.length > 1 ? () => void drop(i) : undefined}
                      onThen={later ? undefined : () => { const named = withIds(lines); if (!lines[i].id) change(named); setThenMove(named[i].id!); }}
                    >
                      {mine.length > 0 && mine.map((a) => card(a))}
                    </MoveCard>
                  </div>
                );
              })}
              {ways.length < MAX_WAYS && <StartStrip add onPick={(p) => addWay(p === SCRATCH ? [newLine("own")] : START_WAYS[p])} />}
            </>
          )}
          {on === "attacks" && shelf("attacks")}
          {on === "abilities" && shelf("abilities")}
          {on === "body" && (
            <>
              {card(atBody, body, isTrain(def) ? "It moves only straight, like a train." : def.faces && !facingMatters(def) ? "All it does so far goes the same every way, so this changes nothing yet." : undefined)}
              {worthBox}
            </>
          )}
          {on === "style" && (
            <>
              <button type="button" data-then="look" className={cn(CARD, "flex w-full cursor-pointer items-center gap-3 py-3 text-left")} onClick={() => setSheet("look")}>
                <span aria-hidden className="flex shrink-0 gap-1 rounded-md bg-piece-tile px-1.5 py-1 text-[2.6rem]"><PieceById id={def.id} color="w" def={def} /><PieceById id={def.id} color="b" def={def} /></span>
                <span><span className="block font-semibold">Change how it looks</span><span className="block text-sm text-muted-foreground">From the gallery, your own picture, or drawn by the Wizard.</span></span>
              </button>
              <AttackFxPicker value={fx} onChange={(next: PieceFx | undefined) => set({ fx: next })} piece={def} />
              <PieceSounds value={fx} onChange={(next: PieceFx | undefined) => set({ fx: next })} piece={def} />
              <div className="space-y-1.5">
                <Label htmlFor="piece-desc">A short description</Label>
                <Input id="piece-desc" value={description} onChange={(e) => set({ description: e.target.value })} placeholder="What makes it special?" maxLength={400} />
              </div>
              {structure && worthBox}
            </>
          )}
        </div>

        <div className="lg:hidden">{soFar}</div>

        {!withHim && (calling || onUse ? tell : (
          <button type="button" data-then="tell" className="act mx-auto flex underline underline-offset-4" onClick={callHim}>{untouchedBlank ? "Or describe it to the Wizard" : "Ask the Wizard to change it"}</button>
        ))}
        {!onUse && (
          <details className="group rounded-lg border" open={more} onToggle={(e) => setMore(e.currentTarget.open)}>
            <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between px-3.5 text-[0.95rem] font-medium [&::-webkit-details-marker]:hidden">Missing something? Ask for it <ChevronDown className="h-5 w-5 text-muted-foreground transition-transform group-open:rotate-180" /></summary>
            <div className="border-t p-3.5">{somethingNew.box}</div>
          </details>
        )}
      </div>
      </div>
      {account}

      {thenMove && (
        <FullScreen title={`After move ${numberOf(thenMove)}`} line="What does it do right after that, in the same turn? You can set how far, who and how often next." onClose={() => setThenMove(null)} narrow>
          <Tiles after onPick={addIdea} onNextMove={addNextMove} />
        </FullScreen>
      )}
      <ToMaker it={toMaker} onClose={() => setToMaker(null)} onSent={() => setSentTo(said ?? null)} />
      {bigBoard && <FullScreen title="Movement preview" line="Numbered squares show the steps of the move you are editing." onClose={()=>setBigBoard(false)} narrow><SceneBoard def={def} lines={lines} open={boardAt} /></FullScreen>}
      {sheet === "try" && <TryPiece def={{ ...def, name: name.trim() || "it" }} onClose={() => setSheet(null)} back={!!onUse} />}
      {sheet === "look" && (
        <FullScreen title="Pick a look" line={`How should your ${name.trim() || "piece"} look?`} onClose={() => setSheet(null)} narrow
          footer={
            <div className="flex items-center gap-3">
              <span className="flex h-12 shrink-0 items-center justify-center gap-1 rounded-md bg-piece-tile px-1.5" role="img" aria-label="How it looks now"><PieceById className="h-10 w-10" id={def.id} color="w" def={def} /><PieceById className="h-10 w-10" id={def.id} color="b" def={def} /></span>
              <Button variant="outline" className="h-12 flex-1 text-base" onClick={() => setSheet(null)}>Done</Button>
            </div>
          }>
          <div className="space-y-6">
            <Drawing
              key={drawing}
              words={drawing}
              about={{ name, wish: f.wish || description }}
              startFrom={startLook}
              made={drawings}
              onMade={(more) => setDrawings((was) => withDrawn(more, was))}
              piece={draftKey}
              busy={drawBusy}
              onBusy={setDrawBusy}
              chest={chest}
              onChest={setChest}
              onAccount={(text) => setGate({ then: `draw:${text}` })}
              onDone={(a) => { setArt(withUrls(a)); setArtStatus(null); set({ iconMode: "upload", drawn: true }); }}
            />
            <section className="space-y-3">
              <h2 className="title-card">Or pick another look</h2>
              <div role="group" aria-label="Another look" className="grid grid-cols-3 gap-1.5">
                {([["ready", "Ready-made"], ["picture", "My picture"], ["emoji", "Emoji"]] as const).map(([way, called]) => (
                  <button key={way} type="button" className="pick whitespace-nowrap px-1.5" aria-pressed={other === way} onClick={() => setOther(way)}>{called}</button>
                ))}
              </div>
              {other === "ready" && (
                <LookPicker
                  flat
                  value={iconMode === "library" ? look : null}
                  onChange={(next) => set({ look: next, iconMode: "library" })}
                  onCustomize={(next) => setStartLook({ look: next, seq: Date.now() })}
                />
              )}
              {other === "picture" && (
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center gap-3">
                    {picture && !f.drawn && [picture, blackPicture].map((src, i) => src && <span key={src} className="flex h-16 w-16 shrink-0 items-center justify-center rounded-md bg-piece-tile p-1"><img src={src} alt={i ? "Your picture for Black" : "Your picture"} className="max-h-full max-w-full object-contain" /></span>)}
                    <ArtPickButton
                      kind="piece"
                      label={picture && !f.drawn ? "Change my picture" : "Use my own picture"}
                      busy={saving}
                      onDone={(a) => { setArt(withUrls(a)); setArtStatus(null); set({ iconMode: "upload", drawn: false }); }}
                    />
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Only use art you made or are allowed to use, and no photos of people without their okay. It works in your own games right away.
                    Others see it once it passes a quick automatic check.
                  </p>
                </div>
              )}
              {other === "emoji" && <EmojiFinder value={f.look ? "" : emoji} onPick={(e) => set({ emoji: e, look: undefined, iconMode: "library" })} name={name} description={description} />}
              {picture && !art && <ArtStatusNote status={artStatus?.status} why={artStatus?.why} again={artStatus?.again} wizard />}
              {iconMode === "library" && (art || kept) && <button type="button" className={QUIET} onClick={() => set({ iconMode: "upload" })}>Back to my picture</button>}
            </section>
          </div>
        </FullScreen>
      )}
      <Sheet open={sheet === "save"} onOpenChange={(on) => { if (!on) setSheet(null); }}>
        <SheetContent side="bottom" className="mx-auto max-w-xl space-y-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:border-x">
          <SheetHeader>
            <SheetTitle className="font-display">Save {name.trim()}</SheetTitle>
            <SheetDescription>{isEdit ? "Your own shared games that use it change too." : "You can change it later."}</SheetDescription>
          </SheetHeader>
          <div className="space-y-2">
            {([["private", "Just for me", "It's in your pieces, ready for your games."], ["public", "Share it with everyone", "Others can play it and like it."]] as const).map(([v, title, line]) => (
              <button key={v} type="button" onClick={() => void doSave(v)} className="pick w-full flex-col items-start gap-0.5 px-4 py-3 text-left">
                <span className="text-base font-semibold text-foreground">{title}</span>
                <span className="text-sm font-normal">{line}{v === "public" && (f.wizard || f.helped) && chest?.to_share && <> Your first one from the Wizard brings you <b className="font-semibold text-foreground">{FIRST_SHARE.shards} shards</b>.</>}</span>
              </button>
            ))}
          </div>
          {f.wizard && f.wish && <ShowWish wish={f.wish} on={showWish} onChange={setShowWish} />}
        </SheetContent>
      </Sheet>
    </div>
  );
}

/** What scrolls around it: the page, or the full screen it's in when it's made inside a game. */
function scrollerOf(el: Element): Element | Window {
  for (let at = el.parentElement; at; at = at.parentElement) if (at.scrollHeight > at.clientHeight && /auto|scroll/.test(getComputedStyle(at).overflowY) && at !== document.body && at !== document.documentElement) return at;
  return window;
}

/** The place in the page's top bar, once it's there. */
function useBar(): HTMLElement | null {
  const [bar, setBar] = useState<HTMLElement | null>(null);
  useEffect(() => { setBar(document.getElementById(MAKER_BAR)); }, []);
  return bar;
}

import { GoalMark } from "@/components/chess/GoalMark";
import { goalMarks } from "@/game/game-rules";
import { toast } from "sonner";
import { useEffect, useMemo, useRef, useState } from "react";
import type { GameState, Move, MoveTarget, Piece, PieceId, Square } from "@/game/types";
import { PieceGlyph } from "./PieceGlyph";
import { JuggernautGlyph } from "./JuggernautGlyph";
import { juggernautPose } from "./juggernautPose";
import { ArmorSides, FacingArc, TurnButtons, TurnMark } from "./Facing";
import { EndTurn, PieceState, PowerSign, PowerSwitch, readyButtons, TurnButton } from "./Power";
import { GhostMark, MoveMark, PrismMark, ShootMark } from "./MoveMarks";
import { atEdge, bodyAt, cellsOf, firstOf, inBody } from "@/game/big";
import { drawnFrom, OnSquare, signedAt } from "./BigGlyph";
import { juggernautPairs } from "@/game/juggernautPairs";
import { FILES, findRoyals } from "@/game/board";
import { facesOf, wayOf, WAYS } from "@/game/facing";
import { lookAt } from "@/game/look";
import { armorOf, crackedOf, inCheck, legalMovesFrom, markFor, marksFrom, mayStay, moveTargetsFrom, powerMovesFrom, prismForbids, rotationsFrom, tooLate, TURN } from "@/game/moves";
import { abilitiesOf, bringsFrom, canBeBrought, isAction, isPowerMove, powerPieces, POWERS, raises, type Action } from "@/game/powers";
import { edgeStyle, gapStyle, squareStyle, useLooks } from "@/looks/context";
import { FxLayer } from "@/components/fx/FxLayer";
import { squareKey, type Motion } from "@/fx/plan";
import { useMoveFx } from "@/fx/useMoveFx";

/** Why nothing moves, said once at a time. */
export const ONLY_LOOKING = "only-looking";

/** A power has marks of its own: a piece it works on, and an empty square it can go to or fill. */
type Marked = MoveTarget["kind"] | "power" | "bring";

/** Says what to tap once a piece's power is picked. */
const POWER = "power";

/** One toast, however often someone taps elsewhere between two steps. */
const SECOND_STEP = "second-step";

interface BoardProps {
  state: GameState;
  humanColor: "w" | "b";
  /** The side nearest the player, when that isn't always the one they move. */
  bottom?: "w" | "b";
  flipped: boolean;
  /** No sounds: this is a second look at a game that has its own board. */
  quiet?: boolean;
  legalFor: (sq: Square | null) => MoveTarget[];
  /** With `power`, the piece uses that ability there instead of moving: its place in `abilitiesOf`. */
  onMove: (from: Square, to: Square, power?: number) => boolean;
  /** Currently-selected drop piece (renders legal-drop indicators). */
  dropPiece?: PieceId | null;
  dropTargets?: Square[];
  onDrop?: (pieceId: PieceId, to: Square) => boolean;
  disabled?: boolean;
  /** While it's disabled, a tap on any piece still shows where it can go, and never moves it.
   *  The words say why, to someone who tries. */
  explore?: string;
  /** Notified whenever the on-board selection changes (or clears). */
  onSelectionChange?: (sq: Square | null) => void;
  /** Allow clicking an opponent piece to inspect its move/attack pattern.
   *  Only enabled in PvComputer (and analysis); disabled in PvP matches. */
  allowEnemyInspect?: boolean;
  /** When false, hides the legal-move dots for your own selected piece. */
  showHints?: boolean;
  /** The piece in hand when the board first shows, so a lesson can point at its moves.
   *  Another square later on puts the piece there in hand. */
  startWith?: Square;
  /** A lesson that waits for the second of two steps: the piece can't stay where it is. */
  noStay?: boolean;
}

export function Board({ state, humanColor, bottom = humanColor, flipped, legalFor, onMove, dropPiece, dropTargets, onDrop, disabled, onSelectionChange, allowEnemyInspect, showHints = true, quiet, explore, startWith, noStay }: BoardProps) {
  const { board: theme, capture } = useLooks();
  const fx = useMoveFx(state, quiet, capture);
  const [selected, setSelected] = useState<Square | null>(startWith ?? null);
  const [dragFrom, setDragFrom] = useState<Square | null>(null);
  // Set while the selected piece is only being looked at. It stays that way when the turn
  // comes, so a tap meant for looking is never a move.
  const [looked, setLooked] = useState<Piece | null>(null);
  // The piece in hand is about to use this ability, so the board shows that and not its moves.
  const [powerOn, setPowerOn] = useState<number | null>(null);
  useEffect(() => { setPowerOn(null); toast.dismiss(POWER); }, [selected, state]);
  const looksOnly = !!disabled && explore !== undefined;
  const looking = !!selected && !!looked;

  useEffect(() => { onSelectionChange?.(selected); }, [selected, onSelectionChange]);

  // King's Hand mid-turn: auto-select the piece so the player sees that a
  // second king-step is still required (and the legal targets are painted).
  useEffect(() => {
    const ph = state.pendingHand;
    if (!ph) return;
    if (looksOnly && looked) return; // the other player's turn, and they're looking at something
    setLooked(null);
    setSelected({ r: ph.r, c: ph.c });
    // Once that turn is over, let go of the piece, or the other player is left
    // looking at its moves.
    return () => setSelected((s) => (s?.r === ph.r && s.c === ph.c ? null : s));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.pendingHand?.r, state.pendingHand?.c]);

  useEffect(() => {
    if (startWith) setSelected(startWith);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [startWith?.r, startWith?.c]);

  // A piece in hand when the turn ends, or when they step back through the game: now it's to look at.
  useEffect(() => {
    if (!looksOnly || !selected) return;
    const p = state.board[selected.r]?.[selected.c] ?? null;
    setLooked(p);
    if (!p) setSelected(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [looksOnly]);
  // The piece they look at was taken or has moved.
  useEffect(() => {
    if (!selected || !looked) return;
    const p = state.board[selected.r]?.[selected.c];
    if (p?.id === looked.id && p.color === looked.color) return;
    setSelected(null);
    setLooked(null);
  }, [state, selected, looked]);

  const rows = state.board.length;
  const cols = state.board[0]?.length ?? 0;
  const selectedPieceForInspect = selected ? state.board[selected.r][selected.c] : null;
  const isEnemyInspect = !!selectedPieceForInspect && selectedPieceForInspect.color !== humanColor;
  const lookTargets = useMemo(() => (looked && selected ? lookAt(state, selected) : null), [state, selected, looked]);
  const registry = state.registry;
  const abilities = useMemo(
    () => (selectedPieceForInspect && !disabled && !looking && !state.pendingHand && !isEnemyInspect && selectedPieceForInspect.color === state.turn
      ? readyButtons(selectedPieceForInspect, registry).filter(({ i }) => !tooLate(state, selected!, i)) : []),
    [state, selected, selectedPieceForInspect, disabled, looking, state.pendingHand, isEnemyInspect, state.turn, registry],
  );
  // An ability that comes in the same turn as a move: which one it is, while the turn waits for it.
  // Going again is a move like any other.
  const usesNow = state.pendingHand && (state.pendingUse ?? -1) >= 0 && abilitiesOf(state.registry[state.board[state.pendingHand.r]?.[state.pendingHand.c]?.id ?? ""])[state.pendingUse!]?.does !== "again" ? state.pendingUse! : null;
  // The ways the piece in hand can be turned right now, and whether they're on the board to tap.
  const canTurn = useMemo(() => {
    const p = selected && state.board[selected.r]?.[selected.c], ph = state.pendingHand;
    if (!p || disabled || looking || p.color !== humanColor || p.color !== state.turn || (ph && !inBody(state.board, ph, selected))) return [];
    return rotationsFrom(state, selected).map((m) => m.face!);
  }, [state, selected, disabled, looking, humanColor]);
  const turning = canTurn.length > 0 && (powerOn === TURN || (!!state.pendingHand && state.pendingUse === TURN));
  const besideIt = (way: number, k = 1): Square => ({ r: selected!.r + k * WAYS[way].dr, c: selected!.c + k * WAYS[way].dc });
  // The arrow for a way: on the first square that way, past the rest of a big piece.
  const arrowAt = (way: number): Square => besideIt(way, inBody(state.board, selected!, besideIt(way)) ? 2 : 1);
  const turnBy = new Map(turning ? canTurn.map((way) => [squareKey(arrowAt(way)), way]) : []);
  const marksFor = (moves: Move[]) => moves.flatMap((m) =>
    // Everything that a blast takes is marked, and any of those squares sets it off.
    (m.kind === "powerBlast" ? m.blown! : [m.to, ...(m.more ?? []), ...(m.also ?? []).map((x) => x.square)].map((square) => ({ square }))).map(({ square }) => ({ square, kind: m.kind !== "teamThrow" && (m.captured || m.cracks || m.target || m.blown || m.promotion) ? "power" as const : "bring" as const })));
  const powerTargets = useMemo<{ square: Square; kind: Marked; walks?: undefined }[]>(
    () => (powerOn === TURN ? [] : usesNow !== null ? marksFor(legalMovesFrom(state, state.pendingHand!).filter((m) => m.kind !== "handPass" && m.kind !== "rotate"))
      : powerOn !== null && selected ? marksFor(powerMovesFrom(state, selected, powerOn)) : []),
    [powerOn, usesNow, selected, state],
  );
  const abilityOf = (sq: Square | null, i: number | null) => (sq && i !== null ? abilitiesOf(registry[state.board[sq.r]?.[sq.c]?.id ?? ""])[i] as Action | undefined : undefined);
  const pickPower = (i: number) => {
    if (powerOn !== null) { toast.dismiss(POWER); setPowerOn(null); return; }
    if (i === TURN) { toast.message("Tap the way it should face.", { id: POWER }); setPowerOn(TURN); return; }
    const moves = powerMovesFrom(state, selected!, i);
    const { ask, none, on } = POWERS[abilityOf(selected, i)!.does];
    // Nothing to tap when the only question is what it turns into.
    if (on === "itself" && moves.length > 1) { if (onMove(selected!, selected!, i)) setSelected(null); return; }
    toast.message(moves.length ? ask : none, { id: POWER });
    if (moves.length) setPowerOn(i);
  };
  const selectedTargets = powerOn !== null || (usesNow !== null && !looked) ? powerTargets : lookTargets
    ?? (selected ? marksFrom(state, selected, isEnemyInspect ? (sq) => moveTargetsFrom(state, sq, false) : legalFor) : legalFor(dragFrom));
  const targetKindBySquare = new Map<string, Marked>(selectedTargets.map((t) => [`${t.square.r},${t.square.c}`, t.kind]));
  const walkToo = new Map(selectedTargets.map((t) => [squareKey(t.square), t.walks]));
  const last = state.history[state.history.length - 1];
  const lastCells = new Set(last?.from && last.cells ? [...last.cells, ...cellsOf(firstOf(last.from, last.piece.part), last.piece.part! >> 2)].map(squareKey) : []);
  const taken = new Set(state.taken?.map((t) => squareKey(t.square)));

  // Where a square sits on screen, and how the piece that just moved gets there.
  // What plays for each move is decided in src/fx/plan.ts.
  const turned = (bottom === "w") === flipped;
  const dispR = (r: number) => (turned ? r : rows - 1 - r);
  const dispC = (c: number) => (turned ? cols - 1 - c : c);
  const arrive = (sq: Square, m: Motion): React.CSSProperties => {
    if (!("from" in m)) {
      const toward = dispC(sq.c) * 2 < cols ? 1 : -1;
      return {
        ["--toss" as string]: toward,
        animation: `piece-${m.kind} ${m.ms}ms ${m.delay}ms ease-out backwards`,
      };
    }
    return {
      ["--slide-x" as string]: `${(dispC(m.from.c) - dispC(sq.c)) * 100}%`,
      ["--slide-y" as string]: `${(dispR(m.from.r) - dispR(sq.r)) * 100}%`,
      animation: `piece-${m.kind} ${m.ms}ms ${m.delay}ms ${m.kind === "slide" ? "cubic-bezier(.3,.1,.25,1)" : "ease-out"} backwards`,
    };
  };

  // Which square is the other half of each two-square Juggernaut.
  const juggPartnerMap = juggernautPairs(rows, cols, (r, c) => {
    const p = state.board[r]?.[c];
    return p && state.registry[p.id]?.special === "juggernaut" ? p.color : null;
  });

  // If a juggernaut is selected, also highlight its partner square as "selected".
  const selectedPartner: Square | null = (() => {
    if (!selected) return null;
    const p = state.board[selected.r][selected.c];
    if (!p || state.registry[p.id]?.special !== "juggernaut") return null;
    return juggPartnerMap.get(`${selected.r},${selected.c}`) ?? null;
  })();


  // ── A piece on two squares or four ──
  // Its foremost square goes where they tap next, so those squares have the marks. All the others that it
  // would cover are shaded, and a tap on one of them, such as on an enemy that only its other half reaches,
  // means the nearest way to get there.
  const inHand = new Set(selected ? bodyAt(state.board, selected).map(squareKey) : []);
  const covers = useMemo(() => {
    const out = new Map<string, Square>();
    if (!selected || !state.board[selected.r]?.[selected.c]?.part || disabled || looking || powerOn !== null || (usesNow !== null)) return out;
    const far = (q: Square) => Math.hypot(q.r - selected.r, q.c - selected.c), all = state.board[selected.r][selected.c]!.color === state.turn ? legalMovesFrom(state, selected) : [];
    const moves = all.filter((m) => m.cells && m.kind !== "rotate");
    for (const m of moves.sort((a, b) => far(a.to) - far(b.to))) for (const q of m.cells!) if (!out.has(squareKey(q)) && !inBody(state.board, selected, q)) out.set(squareKey(q), m.to);
    for (const m of moves) out.set(squareKey(markFor(state, selected, m.to)), m.to);
    // A shot goes where they tap.
    for (const m of all) if (!m.cells && !isPowerMove(m)) out.delete(squareKey(m.to));
    return out;
  }, [state, selected, disabled, looking, powerOn, usesNow]);

  // ── Juggernaut multi-cell move preview ─────────────────────────────────
  // When a juggernaut is selected we need to highlight the FULL 2-square
  // footprint at every legal destination, plus any trampled / path cells
  // for forward charges. Clicking on either cell of a destination footprint
  // must commit the move (translated to the lead cell stored in `to`).
  type SquareKey = string;
  const k = (r: number, c: number) => `${r},${c}`;
  const juggInfo: {
    footprint: Set<SquareKey>;         // every cell that becomes part of the titan after a legal move
    tramplePath: Set<SquareKey>;       // path cells a forward charge sweeps through (lead + partner lanes)
    trampleEnemies: Set<SquareKey>;    // cells where an enemy would be destroyed
    leadOf: Map<SquareKey, Square>;    // map any footprint cell → the move.to (lead) cell to send to onMove
  } | null = (() => {
    if (!selected) return null;
    const sp = state.board[selected.r][selected.c];
    if (!sp || state.registry[sp.id]?.special !== "juggernaut") return null;
    if (sp.color !== state.turn || sp.color !== humanColor) return null;
    if (!selectedPartner) return null;
    const offDr = selectedPartner.r - selected.r;
    const offDc = selectedPartner.c - selected.c;
    const footprint = new Set<SquareKey>();
    const tramplePath = new Set<SquareKey>();
    const trampleEnemies = new Set<SquareKey>();
    const leadOf = new Map<SquareKey, Square>();
    const moves = legalMovesFrom(state, selected);
    for (const m of moves) {
      const leadTo = m.to;
      const partnerTo = { r: leadTo.r + offDr, c: leadTo.c + offDc };
      footprint.add(k(leadTo.r, leadTo.c));
      footprint.add(k(partnerTo.r, partnerTo.c));
      leadOf.set(k(leadTo.r, leadTo.c), leadTo);
      leadOf.set(k(partnerTo.r, partnerTo.c), leadTo);
      if (m.kind === "juggCharge") {
        const dr = leadTo.r - selected.r;
        const dc = leadTo.c - selected.c;
        const steps = Math.max(Math.abs(dr), Math.abs(dc));
        const sDr = steps ? Math.sign(dr) : 0;
        const sDc = steps ? Math.sign(dc) : 0;
        for (let s = 1; s <= steps; s++) {
          const a = { r: selected.r + s * sDr, c: selected.c + s * sDc };
          const b = { r: selectedPartner.r + s * sDr, c: selectedPartner.c + s * sDc };
          tramplePath.add(k(a.r, a.c));
          tramplePath.add(k(b.r, b.c));
          const ta = state.board[a.r]?.[a.c];
          const tb = state.board[b.r]?.[b.c];
          if (ta && ta.color !== sp.color) trampleEnemies.add(k(a.r, a.c));
          if (tb && tb.color !== sp.color) trampleEnemies.add(k(b.r, b.c));
        }
      }
    }
    return { footprint, tramplePath, trampleEnemies, leadOf };
  })();

  const checkColor = inCheck(state, state.turn) ? state.turn : null;
  const checkSquares = checkColor ? findRoyals(state, checkColor) : [];

  // Spirit View: when the human's Necromancer, or another piece that brings others back where they fell, is selected, expose a map of
  // corpses keyed by "r,c" → most-recent corpse to render as a ghost overlay.
  const selectedPiece = selected ? state.board[selected.r][selected.c] : null;
  const selectedDef = selectedPiece ? state.registry[selectedPiece.id] : null;
  const necromancerSelected =
    !!selectedPiece &&
    selectedPiece.color === humanColor &&
    raises(selectedDef ?? undefined);
  const lifts = abilitiesOf(selectedDef ?? undefined).find((p) => p.does === "return" && p.fell);
  type GhostInfo = {
    id: string;
    color: "w" | "b";
    originalOwner: "w" | "b";
    occupied: boolean; // square has a piece on it (corpse buried under another piece)
  };
  const ghostMap = new Map<string, GhostInfo>();
  if (necromancerSelected && selected) {
    // Only the MOST RECENT corpse on each square is shown. If that latest
    // corpse is an "object" piece (portal, juggernaut, barricade/immobile)
    // the square is not raisable — skip. Show ghosts for ALL remaining
    // corpses across the board; the raise highlight only lights up when
    // the necromancer is adjacent and a matching piece is in the graveyard.
    const latest = new Map<string, (typeof state.corpses)[number]>();
    for (const corp of state.corpses ?? []) {
      latest.set(`${corp.square.r},${corp.square.c}`, corp);
    }
    for (const [key, corp] of latest) {
      const cdef = state.registry[corp.pieceId];
      if (!cdef) continue;
      if (cdef.special === "juggernaut" || cdef.special === "portal") continue;
      if (lifts ? !canBeBrought(cdef) || !bringsFrom(lifts, humanColor, corp.originalOwner) || (lifts.pieces?.length && !powerPieces(selectedDef!, lifts)!.includes(corp.pieceId)) : cdef.immobile) continue;
      const occupied = !!state.board[corp.square.r][corp.square.c];
      ghostMap.set(key, {
        id: corp.pieceId,
        color: humanColor,
        originalOwner: corp.originalOwner,
        occupied,
      });
    }
  }

  const rowIndices = Array.from({ length: rows }, (_, i) => i);
  const colIndices = Array.from({ length: cols }, (_, i) => i);
  const displayRows = (bottom === "w" ? rowIndices.slice().reverse() : rowIndices.slice());
  const displayCols = (bottom === "w" ? colIndices : colIndices.slice().reverse());
  if (flipped) { displayRows.reverse(); displayCols.reverse(); }

  // Prism aura: all king-distance-1 neighbors of every Prism on the board.
  // Pieces that enter or remain in these squares get color-flipped.
  const prismAura = new Set<string>();
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const p = state.board[r][c];
      if (!p || state.registry[p.id]?.special !== "prism") continue;
      for (let dr = -1; dr <= 1; dr++) {
        for (let dc = -1; dc <= 1; dc++) {
          if (dr === 0 && dc === 0) continue;
          const nr = r + dr, nc = c + dc;
          if (nr < 0 || nr >= rows || nc < 0 || nc >= cols) continue;
          const o = state.board[nr][nc];
          if (o === undefined) continue; // cut out of the board
          if (o && state.registry[o.id]?.special === "prism") continue;
          prismAura.add(`${nr},${nc}`);
        }
      }
    }
  }

  const pendingHand = state.pendingHand ?? null;
  const owesStep = !!pendingHand && state.turn === humanColor && !disabled;
  const staying = useMemo(() => owesStep && !noStay && mayStay(state), [owesStep, noStay, state]);
  // Said when they tap somewhere else, or once by itself if they wait a while.
  const saidStep = useRef(false);
  const sayStep = () => {
    saidStep.current = true;
    const use = abilityOf(pendingHand, usesNow);
    toast.message(turning ? "Tap the way it should face, or end your turn." : use && isAction(use) ? `${POWERS[use.does].ask.replace(/\.$/, "")}, or end your turn.`
      : staying ? "Make your second move, or tap the same square to stay." : "Make your second move.", { id: SECOND_STEP });
  };
  const latestSay = useRef(sayStep);
  latestSay.current = sayStep;
  useEffect(() => {
    if (!owesStep) return;
    saidStep.current = false;
    const timer = setTimeout(() => { if (!saidStep.current) latestSay.current(); }, 8000);
    return () => { clearTimeout(timer); toast.dismiss(SECOND_STEP); };
  }, [owesStep]);

  const look = (sq: Square) => {
    const p = state.board[sq.r][sq.c];
    const again = !!selected && (inHand.has(squareKey(sq)) || (selectedPartner?.r === sq.r && selectedPartner.c === sq.c));
    if (p && !again && (p.color === humanColor || allowEnemyInspect !== false)) {
      setSelected(sq);
      setLooked(p);
    } else if (!p && looked?.color === humanColor && targetKindBySquare.has(`${sq.r},${sq.c}`)) {
      toast.message(explore, { id: ONLY_LOOKING });
    } else {
      setSelected(null);
      setLooked(null);
    }
  };

  /** A blast starts from the piece itself, whichever of its squares they tap. */
  const squareOf = (from: Square, i: number, sq: Square) =>
    POWERS[abilityOf(from, i)!.does].on === "around" && targetKindBySquare.has(squareKey(sq)) ? from : sq;

  const turnIt = (way: number) => { if (onMove(selected!, besideIt(way), TURN)) { toast.dismiss(POWER); setSelected(null); } };
  const handleSquareClick = (sq: Square) => {
    if (disabled) {
      if (looksOnly) look(sq);
      return;
    }
    if (turnBy.has(squareKey(sq))) { turnIt(turnBy.get(squareKey(sq))!); return; }
    // Anywhere else puts its moves back, and turns nothing.
    if (powerOn === TURN) { setPowerOn(null); toast.dismiss(POWER); return; }
    if (looked) {
      // Picked before it was their turn. This first tap only picks.
      setLooked(null);
      if (!owesStep && !dropPiece) {
        const p = state.board[sq.r][sq.c];
        setSelected(p && (p.color === humanColor || allowEnemyInspect) ? sq : null);
        return;
      }
    }
    if (owesStep) {
      // The turn isn't over, so nothing else can move. Its own square means staying there.
      const stays = inBody(state.board, pendingHand, sq);
      // Two squares can be turned round either of them.
      if (stays && turning && !(selected?.r === sq.r && selected.c === sq.c)) { setSelected(sq); return; }
      const does = usesNow !== null && targetKindBySquare.has(squareKey(sq));
      if (does ? onMove(pendingHand, squareOf(pendingHand, usesNow!, sq), usesNow!) : (usesNow === null || stays) && onMove(pendingHand, covers.get(squareKey(sq)) ?? (stays ? pendingHand : sq))) {
        setSelected(null);
      } else {
        setSelected({ ...pendingHand });
        sayStep();
      }
      return;
    }
    if (dropPiece && dropTargets?.some((t) => t.r === sq.r && t.c === sq.c)) {
      onDrop?.(dropPiece, sq);
      return;
    }
    const p = state.board[sq.r][sq.c];
    if (selected) {
      // Juggernaut: clicking either half of a legal-destination footprint
      // commits the move (routed through the move's lead-cell `to`).
      if (juggInfo) {
        const lead = juggInfo.leadOf.get(`${sq.r},${sq.c}`);
        if (lead) {
          const ok = onMove(selected, lead);
          if (ok) { setSelected(null); return; }
        }
      }
      const goes = powerOn === null ? covers.get(squareKey(sq)) : undefined;
      if (goes && onMove(selected, goes)) { setSelected(null); return; }
      if (selected.r === sq.r && selected.c === sq.c && !(powerOn !== null && targetKindBySquare.has(squareKey(sq)))) {
        setSelected(null);
        return;
      }
      // Another square of the same big piece: that one is in hand now.
      if (powerOn === null && inHand.has(squareKey(sq))) { setSelected(sq); return; }
      // Clicking the partner half of the selected juggernaut keeps it selected.
      if (selectedPartner && selectedPartner.r === sq.r && selectedPartner.c === sq.c) {
        setSelected(sq); return;
      }
      const ok = powerOn === null ? onMove(selected, sq) : onMove(selected, squareOf(selected, powerOn, sq), powerOn);
      if (ok) { setSelected(null); return; }
      if (powerOn !== null) { setPowerOn(null); toast.dismiss(POWER); return; }
      if (state.turn === humanColor && prismForbids(state, selected, sq)) {
        toast.message("Not allowed: the Prism would then change a piece's side and put your king in check.", { id: "prism-forbids" });
        return;
      }
      if (p) { setSelected(sq); return; }
      setSelected(null);
    } else {
      if (p) {
        // Enemy-piece inspection is opt-in (PvComputer only).
        if (p.color !== humanColor && !allowEnemyInspect) return;
        setSelected(sq);
      }
    }

  };

  // A square that was cut out of the board isn't there at all: nothing to see, nothing to tap.
  const real = (r: number, c: number) => state.board[r]?.[c] !== undefined;
  const goals = goalMarks(state.goals, state.rules);
  const shaped = state.board.some((row) => row.includes(undefined as never));
  // The edge a color sits at, where the letters and numbers go: on the first square that's there.
  const nearest = (list: number[], at: number, there: (i: number) => boolean) => (bottom === "w" ? list : list.slice().reverse()).find(there) === at;

  // Aspect ratio: cols / rows
  const grid = (
    <div
      data-looking={looking || undefined}
      className={`relative isolate grid w-full overflow-hidden data-[looking]:[&>div>svg]:opacity-60 ${shaped ? "rounded-lg" : "rounded-2xl shadow-2xl ring-1 ring-border"}`}
      style={{
        gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`,
        gridTemplateRows: `repeat(${rows}, minmax(0, 1fr))`,
        aspectRatio: `${cols} / ${rows}`,
        // Lets pieces size themselves from this board, however wide it is.
        containerType: "inline-size",
      }}
    >
      {displayRows.map((r) =>
        displayCols.map((c) => {
          if (!real(r, c)) return <div key={`${r}-${c}`} aria-hidden style={gapStyle(real(turned ? r - 1 : r + 1, c))} />;
          const sq: Square = { r, c };
          const piece = state.board[r][c];
          const def = piece ? state.registry[piece.id] : undefined;
          // While they pick a move, they see what can't be taken from where.
          const way = piece ? wayOf(piece, def) : 0, edge = (k: number) => atEdge(state.board, sq, (way + k) % 8);
          const armor = piece && selected ? armorOf(state, sq).filter((k) => edge(2 * k)) : [];
          const broken = piece?.cracked ? crackedOf(state, sq).filter((k) => edge(2 * k) && !armor.includes(k)) : [];
          const light = (r + c) % 2 === 1;
          const isSelected = inHand.has(`${r},${c}`) || (selectedPartner && selectedPartner.r === r && selectedPartner.c === c);
          const juggFoot = juggInfo?.footprint.has(`${r},${c}`) ?? false;
          const juggPath = juggInfo?.tramplePath.has(`${r},${c}`) ?? false;
          const juggTrample = juggInfo?.trampleEnemies.has(`${r},${c}`) ?? false;
          const isDropTarget = !!dropPiece && (dropTargets?.some((t) => t.r === r && t.c === c) ?? false);
          const isPendingHandSquare = !!pendingHand && pendingHand.r === r && pendingHand.c === c;

          // What each mark means (they are all drawn in MoveMarks.tsx):
          //   BLUE dot   = it can go to this empty square, but couldn't take here.
          //   ORANGE dot = an empty square where it could take an enemy. Also where a king may castle to.
          //   RED ring   = an enemy it can take now (or that a Juggernaut would trample).
          //   PINK target = a shot could land here. It turns red with an enemy to hit.
          //           With a dot in it, the piece can also walk there.
          //   PURPLE ring = a piece the Portal can trade places with, or one a power works on.
          //   PURPLE dot = an empty square where a power can bring in a piece, or take this one.
          let markerKind: Marked | null = null;
          if (juggTrample) {
            markerKind = "capture";
          } else if (juggFoot) {
            markerKind = null; // juggernaut footprint paints its own overlay
          } else if (selectedPieceForInspect && selectedPieceForInspect.color === humanColor) {
            if (showHints || powerOn !== null || usesNow !== null) markerKind = targetKindBySquare.get(`${r},${c}`) ?? null;
          } else if (isEnemyInspect) {
            markerKind = targetKindBySquare.get(`${r},${c}`) ?? null;
          }
          // An enemy that another square of a big piece would take.
          const covered = covers.has(`${r},${c}`) && (showHints || isEnemyInspect);
          if (covered && !markerKind && piece && piece.color !== selectedPieceForInspect?.color) markerKind = "capture";
          // The pending-hand square shows a dedicated "↺ stay" badge below,
          // so suppress the generic move dot the pass move would add
          // on top of the piece itself.
          if (isPendingHandSquare && markerKind === "move") markerKind = null;

          const isLast = last && (last.from && last.from.r === r && last.from.c === c) || (last && last.to.r === r && last.to.c === c) || lastCells.has(`${r},${c}`);
          const isCheck = checkSquares.some((k) => k.r === r && k.c === c);

          const showFile = nearest(rowIndices, r, (i) => real(i, c));
          const showRank = nearest(colIndices, c, (i) => real(r, i));
          const fileLabel = FILES[c];
          const rankLabel = String(r + 1);

          return (
            <div
              key={`${r}-${c}`}
              className="relative flex items-center justify-center select-none cursor-pointer"
              style={{
                ...squareStyle(theme, light),
                ...(shaped ? edgeStyle(r, c, real, turned) : null),
                fontSize: `${60 / cols}cqw`,
              }}
              onClick={() => handleSquareClick(sq)}
              onDragOver={(e) => { if (dragFrom) e.preventDefault(); }}
              onDrop={(e) => {
                e.preventDefault();
                if (dragFrom && !disabled) { onMove(dragFrom, covers.get(squareKey(sq)) ?? sq); setDragFrom(null); setSelected(null); }
              }}
            >
              {goals.has(`${r},${c}`) && <GoalMark whose={goals.get(`${r},${c}`)!} />}
              {(isLast || taken.has(squareKey(sq))) && (
                <div
                  className="absolute inset-0 pointer-events-none"
                  style={{ background: taken.has(squareKey(sq)) ? "var(--color-board-taken)" : "var(--color-board-last)" }}
                />
              )}
              {prismAura.has(`${r},${c}`) && (
                <PrismMark />
              )}
              {/* Juggernaut charge path — faint sweep so players see the lane. */}
              {juggPath && !juggFoot && (
                <div className="absolute inset-0 pointer-events-none"
                  style={{ background: "color-mix(in oklab, var(--color-board-capture) 22%, transparent)" }} />
              )}
              {/* Juggernaut destination footprint — both cells shaded together. */}
              {juggFoot && (
                <div className="absolute inset-0 pointer-events-none"
                  style={{
                    background: looking ? undefined : "color-mix(in oklab, var(--color-board-legal) 30%, transparent)",
                    boxShadow: "inset 0 0 0 2px var(--color-board-legal)",
                  }} />
              )}
              {covered && !inHand.has(`${r},${c}`) && (
                <div className="absolute inset-0 pointer-events-none" style={{ background: "color-mix(in oklab, var(--color-board-legal) 24%, transparent)" }} />
              )}
              {isSelected && (
                <div className="absolute inset-0 pointer-events-none" style={looking ? { boxShadow: "inset 0 0 0 3px var(--color-board-highlight)" } : { background: "var(--color-board-highlight)" }} />
              )}
              {isPendingHandSquare && staying && (
                <>
                  <div
                    className="absolute inset-1 rounded-lg pointer-events-none ring-2 ring-dashed animate-pulse"
                    style={{
                      borderColor: "var(--color-board-legal)",
                      boxShadow: "inset 0 0 0 2px var(--color-board-legal)",
                    }}
                    aria-hidden
                  />
                  <span
                    className="absolute z-20 bottom-0 left-1/2 -translate-x-1/2 rounded-full px-1.5 py-0.5 text-[11px] font-bold leading-none pointer-events-none"
                    style={{ background: "var(--color-board-legal)", color: "oklch(0.18 0.04 145)" }}
                  >
                    Stay
                  </span>
                </>
              )}
              {isCheck && (
                <div className="absolute inset-0 pointer-events-none animate-pulse"
                  style={{ background: "radial-gradient(circle, var(--color-board-check), transparent 70%)" }} />
              )}
              {showFile && (
                <span data-label className="absolute bottom-0.5 right-1 text-[10px] font-semibold opacity-60"
                  style={{ color: light ? "oklch(0.3 0.04 145)" : "oklch(0.92 0.02 85)" }}>{fileLabel}</span>
              )}
              {showRank && (
                <span data-label className="absolute top-0.5 left-1 text-[10px] font-semibold opacity-60"
                  style={{ color: light ? "oklch(0.3 0.04 145)" : "oklch(0.92 0.02 85)" }}>{rankLabel}</span>
              )}
              {markerKind === "move" && <MoveMark kind="move" looking={looking} />}
              {(markerKind === "attack" || markerKind === "castle") && <MoveMark kind="attack" looking={looking} />}
              {(markerKind === "ranged" || markerKind === "rangedCapture") && (
                <ShootMark
                  hit={markerKind === "rangedCapture"}
                  walks={walkToo.get(squareKey(sq))}
                  // Around the piece it can hit, as a capture is. Any smaller and the piece hides it.
                  className={`absolute z-[2] ${markerKind === "rangedCapture" ? "h-[92%] w-[92%]" : walkToo.get(squareKey(sq)) ? "h-[56%] w-[56%]" : "h-[46%] w-[46%]"}`}
                />
              )}
              {markerKind === "capture" && !juggFoot && <MoveMark kind="capture" looking={looking} />}
              {(markerKind === "swap" || markerKind === "power") && <MoveMark kind="swap" />}
              {markerKind === "bring" && <MoveMark kind="bring" />}
              {armor.length + broken.length > 0 && <ArmorSides sides={armor} broken={broken} way={way} turned={turned} />}
              {piece && facesOf(def) && edge(0) && <FacingArc way={way} turned={turned} inner={armor.includes(0)} />}
              {turnBy.has(squareKey(sq)) && <TurnMark way={turnBy.get(squareKey(sq))!} turned={turned} />}
              {piece && signedAt(piece, turned) && <PowerSign piece={piece} registry={state.registry} gone={(i) => tooLate(state, sq, i)} />}
              {piece && <PieceState piece={piece} />}
              {isDropTarget && (
                <div className="absolute z-[2] inset-1 rounded-lg pointer-events-none ring-2 ring-dashed"
                  style={{ borderColor: "var(--color-board-legal)", boxShadow: "inset 0 0 0 2px var(--color-board-legal)" }} />
              )}
              {piece && (() => {
                const isJugg = state.registry[piece.id]?.special === "juggernaut";
                if (isJugg) {
                  const partner = juggPartnerMap.get(`${r},${c}`) ?? null;
                  // Render the unified 2-cell glyph only on the "lead" half (the one further
                  // left or up on this screen); the trailing half stays visually empty
                  // but still clickable/highlightable as its own square.
                  if (partner) {
                    const isLead = dispC(c) < dispC(partner.c);
                    if (!isLead) return null;
                    const motion = fx.motion[squareKey(sq)];
                    return (
                      <div
                        key={motion ? `anim-${motion.seq}` : undefined}
                        draggable={!disabled && piece.color === state.turn && piece.color === humanColor}
                        onDragStart={() => { setDragFrom(sq); setSelected(sq); }}
                        onDragEnd={() => setDragFrom(null)}
                        className="relative z-10 w-full h-full"
                        style={motion && arrive(sq, motion)}
                      >
                        <JuggernautGlyph color={piece.color} {...juggernautPose(rows, cols, piece.color, turned)} />
                      </div>
                    );
                  }
                  // Orphan juggernaut (no partner) — fall through to normal glyph.
                }

                // Each square of a big piece can be picked up. All of it is drawn from one of them, and comes
                // the way the plan has it for any of them.
                const lead = drawnFrom(piece, turned), moved = piece.part ? bodyAt(state.board, sq).find((q) => fx.motion[squareKey(q)]) ?? sq : sq;
                const motion = lead ? fx.motion[squareKey(moved)] : undefined;
                return (
                  <div
                    key={motion ? `anim-${motion.seq}` : undefined}
                    draggable={!disabled && piece.color === state.turn && piece.color === humanColor}
                    onDragStart={() => { setDragFrom(sq); setSelected(sq); }}
                    onDragEnd={() => setDragFrom(null)}
                    className={`relative ${piece.part && !lead ? "z-[11]" : "z-10"} flex items-center justify-center w-full h-full`}
                    style={motion && arrive(moved, motion)}
                  >
                    <OnSquare piece={piece} def={def} turned={turned} className="w-[94%] h-[94%]" />
                  </div>
                );
              })()}
              {/* Spirit View overlay — render ghost over every corpse square,
                   including occupied ones, so pieces underneath remain visible. */}
              {necromancerSelected && ghostMap.has(`${r},${c}`) && (() => {
                const g = ghostMap.get(`${r},${c}`)!;
                const gdef = state.registry[g.id];
                const isEnemy = g.originalOwner !== humanColor;
                const canRaise = targetKindBySquare.get(`${r},${c}`) === "raise";
                return (
                  <>
                    <GhostMark raise={canRaise} />
                    <div
                      className="absolute inset-0 z-[30] flex items-center justify-center pointer-events-none"
                      style={{ opacity: 0.5 }}
                      aria-hidden
                      title={`Ghost ${gdef?.name ?? g.id}${isEnemy ? " — will rise as Undead" : ""}${g.occupied ? " — square occupied, clear to raise" : ""}`}
                    >
                      <PieceGlyph piece={{ id: g.id, color: g.color, undead: isEnemy }} def={gdef} className="w-[94%] h-[94%]" />
                    </div>
                  </>
                );
              })()}
            </div>
          );
        }),
      )}
      <FxLayer under runs={fx.runs} rows={rows} cols={cols} turned={turned} registry={state.registry} />
    </div>
  );
  const turnButtons = turning ? <TurnButtons ways={canTurn.filter((way) => { const q = arrowAt(way); return !real(q.r, q.c); })} color={humanColor} turned={turned} onTurn={turnIt} />
    : canTurn.length > 0 ? <TurnButton onPick={() => pickPower(TURN)} /> : null;
  return (
    <div className="relative w-full board-width">
      {grid}
      {!owesStep && (abilities.length > 0 || canTurn.length > 0) && <PowerSwitch abilities={abilities} on={powerOn} onPick={pickPower} turns={turnButtons} />}
      {owesStep && (usesNow !== null || canTurn.length > 0) && <EndTurn turns={turnButtons} onEnd={() => { if (onMove(pendingHand!, pendingHand!)) setSelected(null); }} />}
      <FxLayer runs={fx.runs} rows={rows} cols={cols} turned={turned} registry={state.registry} onDone={fx.done} />
    </div>
  );
}

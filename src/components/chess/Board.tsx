import { toast } from "sonner";
import { useEffect, useMemo, useRef, useState } from "react";
import type { GameState, MoveTarget, Piece, PieceId, Square } from "@/game/types";
import { PieceGlyph } from "./PieceGlyph";
import { JuggernautGlyph } from "./JuggernautGlyph";
import { ShootMark } from "./MoveMarks";
import { juggernautPairs } from "@/game/juggernautPairs";
import { findRoyals } from "@/game/board";
import { lookAt } from "@/game/look";
import { inCheck, legalMovesFrom, mayStay, moveTargetsFrom, prismForbids } from "@/game/moves";
import { squareStyle, useLooks } from "@/looks/context";
import { FxLayer } from "@/components/fx/FxLayer";
import { squareKey, type Motion } from "@/fx/plan";
import { useMoveFx } from "@/fx/useMoveFx";

/** Why nothing moves, said once at a time. */
export const ONLY_LOOKING = "only-looking";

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
  onMove: (from: Square, to: Square) => boolean;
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
}

export function Board({ state, humanColor, bottom = humanColor, flipped, legalFor, onMove, dropPiece, dropTargets, onDrop, disabled, onSelectionChange, allowEnemyInspect, showHints = true, quiet, explore }: BoardProps) {
  const { board: theme } = useLooks();
  const fx = useMoveFx(state, quiet);
  const [selected, setSelected] = useState<Square | null>(null);
  const [dragFrom, setDragFrom] = useState<Square | null>(null);
  // Set while the selected piece is only being looked at. It stays that way when the turn
  // comes, so a tap meant for looking is never a move.
  const [looked, setLooked] = useState<Piece | null>(null);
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
  const selectedTargets = lookTargets
    ?? (isEnemyInspect && selected ? moveTargetsFrom(state, selected, false) : legalFor(selected ?? dragFrom));
  const targetKindBySquare = new Map(selectedTargets.map((t) => [`${t.square.r},${t.square.c}`, t.kind]));
  const walkToo = new Set(selectedTargets.filter((t) => t.walks).map((t) => squareKey(t.square)));
  const last = state.history[state.history.length - 1];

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

  // Spirit View: when the human's Necromancer is selected, expose a map of
  // corpses keyed by "r,c" → most-recent corpse to render as a ghost overlay.
  const selectedPiece = selected ? state.board[selected.r][selected.c] : null;
  const selectedDef = selectedPiece ? state.registry[selectedPiece.id] : null;
  const necromancerSelected =
    !!selectedPiece &&
    selectedPiece.color === humanColor &&
    selectedDef?.special === "necromancer";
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
      if (cdef.immobile) continue;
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
          if (o && state.registry[o.id]?.special === "prism") continue;
          prismAura.add(`${nr},${nc}`);
        }
      }
    }
  }

  const pendingHand = state.pendingHand ?? null;
  const owesStep = !!pendingHand && state.turn === humanColor && !disabled;
  const staying = useMemo(() => owesStep && mayStay(state), [owesStep, state]);
  // Said when they tap somewhere else, or once by itself if they wait a while.
  const saidStep = useRef(false);
  const sayStep = () => {
    saidStep.current = true;
    toast.message(staying ? "Make your second move, or tap the same square to stay." : "Make your second move.", { id: SECOND_STEP });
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
    const again = !!selected && ((selected.r === sq.r && selected.c === sq.c) || (selectedPartner?.r === sq.r && selectedPartner.c === sq.c));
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

  const handleSquareClick = (sq: Square) => {
    if (disabled) {
      if (looksOnly) look(sq);
      return;
    }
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
      if (onMove(pendingHand, sq)) {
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
      if (selected.r === sq.r && selected.c === sq.c) {
        setSelected(null);
        return;
      }
      // Clicking the partner half of the selected juggernaut keeps it selected.
      if (selectedPartner && selectedPartner.r === sq.r && selectedPartner.c === sq.c) {
        setSelected(sq); return;
      }
      const ok = onMove(selected, sq);
      if (ok) { setSelected(null); return; }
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

  // Filled where the piece can go now, a thin ring where someone only looks.
  const dot = (color: string): React.CSSProperties => (looking ? { boxShadow: `inset 0 0 0 2px ${color}` } : { background: color });

  // Aspect ratio: cols / rows
  const grid = (
    <div
      data-looking={looking || undefined}
      className="relative isolate grid w-full rounded-2xl overflow-hidden shadow-2xl ring-1 ring-border data-[looking]:[&>div>svg]:opacity-60"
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
          const sq: Square = { r, c };
          const piece = state.board[r][c];
          const def = piece ? state.registry[piece.id] : undefined;
          const light = (r + c) % 2 === 1;
          const isSelected = (selected && selected.r === r && selected.c === c) || (selectedPartner && selectedPartner.r === r && selectedPartner.c === c);
          const juggFoot = juggInfo?.footprint.has(`${r},${c}`) ?? false;
          const juggPath = juggInfo?.tramplePath.has(`${r},${c}`) ?? false;
          const juggTrample = juggInfo?.trampleEnemies.has(`${r},${c}`) ?? false;
          const isDropTarget = !!dropPiece && (dropTargets?.some((t) => t.r === r && t.c === c) ?? false);
          const isPendingHandSquare = !!pendingHand && pendingHand.r === r && pendingHand.c === c;

          // Three-color move indicator:
          //   RED  = piece can capture an enemy here (or juggernaut trample target).
          //   GREEN= legal/pseudo move to an empty square (no attack threatened).
          //   ORANGE= square is threatened (could capture if enemy were here),
          //           but no enemy currently stands there. Also where a king may castle to.
          //   PINK TARGET= a shot could land here. It turns red with an enemy to hit.
          //           With a green dot in it, the piece can also walk there.
          //   PURPLE RING = a piece the Portal can trade places with.
          let markerKind: MoveTarget["kind"] | null = null;
          if (juggTrample) {
            markerKind = "capture";
          } else if (juggFoot) {
            markerKind = null; // juggernaut footprint paints its own overlay
          } else if (selectedPieceForInspect && selectedPieceForInspect.color === humanColor) {
            if (showHints) markerKind = targetKindBySquare.get(`${r},${c}`) ?? null;
          } else if (isEnemyInspect) {
            markerKind = targetKindBySquare.get(`${r},${c}`) ?? null;
          }
          // The pending-hand square shows a dedicated "↺ stay" badge below,
          // so suppress the generic green move dot the pass move would add
          // on top of the piece itself.
          if (isPendingHandSquare && markerKind === "move") markerKind = null;

          const isLast = last && (last.from && last.from.r === r && last.from.c === c) || (last && last.to.r === r && last.to.c === c);
          const isCheck = checkSquares.some((k) => k.r === r && k.c === c);

          const showFile = (bottom === "w" ? r === 0 : r === rows - 1);
          const showRank = (bottom === "w" ? c === 0 : c === cols - 1);
          const fileLabel = "abcdefghijkl"[c];
          const rankLabel = String(r + 1);

          return (
            <div
              key={`${r}-${c}`}
              className="relative flex items-center justify-center select-none cursor-pointer"
              style={{
                ...squareStyle(theme, light),
                fontSize: `${60 / cols}cqw`,
              }}
              onClick={() => handleSquareClick(sq)}
              onDragOver={(e) => { if (dragFrom) e.preventDefault(); }}
              onDrop={(e) => {
                e.preventDefault();
                if (dragFrom && !disabled) { onMove(dragFrom, sq); setDragFrom(null); setSelected(null); }
              }}
            >
              {isLast && (
                <div className="absolute inset-0 pointer-events-none" style={{ background: "var(--color-board-last)" }} />
              )}
              {prismAura.has(`${r},${c}`) && (
                <div
                  className="absolute inset-0 pointer-events-none"
                  aria-hidden
                  title="Prism aura — pieces here flip color"
                  style={{
                    background:
                      "linear-gradient(135deg, rgba(255,59,59,0.18), rgba(255,159,28,0.18), rgba(255,225,77,0.18), rgba(74,222,128,0.18), rgba(56,189,248,0.18), rgba(167,139,250,0.18))",
                    boxShadow: "inset 0 0 0 1px rgba(255,255,255,0.25)",
                  }}
                />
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
              {markerKind === "move" && (
                <div className="absolute z-[2] rounded-full pointer-events-none"
                  style={{ width: "30%", height: "30%", ...dot("var(--color-board-legal)") }} />
              )}
              {(markerKind === "attack" || markerKind === "castle") && (
                <div className="absolute z-[2] rounded-full pointer-events-none"
                  style={{ width: "30%", height: "30%", ...dot("var(--color-board-attack)") }} />
              )}
              {(markerKind === "ranged" || markerKind === "rangedCapture") && (
                <ShootMark
                  hit={markerKind === "rangedCapture"}
                  walks={walkToo.has(squareKey(sq))}
                  className={`absolute z-[2] ${walkToo.has(squareKey(sq)) ? "h-[56%] w-[56%]" : "h-[46%] w-[46%]"}`}
                />
              )}
              {markerKind === "capture" && !juggFoot && (
                <div className={`absolute z-[2] inset-1 rounded-full pointer-events-none ${looking ? "" : "ring-4"}`}
                  style={{ borderColor: "var(--color-board-capture)", boxShadow: `inset 0 0 0 ${looking ? 2 : 4}px var(--color-board-capture)` }} />
              )}
              {markerKind === "swap" && (
                <div className="absolute z-[2] inset-1 rounded-full pointer-events-none"
                  style={{ boxShadow: "inset 0 0 0 3px var(--color-board-magic)" }} />
              )}
              {isDropTarget && (
                <div className="absolute z-[2] inset-1 rounded-lg pointer-events-none ring-2 ring-dashed"
                  style={{ borderColor: "var(--color-board-legal)", boxShadow: "inset 0 0 0 2px var(--color-board-legal)" }} />
              )}
              {piece && (() => {
                const isJugg = state.registry[piece.id]?.special === "juggernaut";
                if (isJugg) {
                  const wide = cols > rows;
                  const partner = juggPartnerMap.get(`${r},${c}`) ?? null;
                  // Render the unified 2-cell glyph only on the "lead" half (the one further
                  // left or up on this screen); the trailing half stays visually empty
                  // but still clickable/highlightable as its own square.
                  if (partner) {
                    const isLead = wide
                      ? dispR(r) < dispR(partner.r)
                      : dispC(c) < dispC(partner.c);
                    if (!isLead) return null;
                    const orientation = wide ? "vertical" : "horizontal";
                    const facing: "up" | "down" | "left" | "right" = wide
                      ? (piece.color === "w" ? "right" : "left")
                      : (piece.color === "w" ? "up" : "down");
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
                        <JuggernautGlyph color={piece.color} orientation={orientation} facing={facing} />
                      </div>
                    );
                  }
                  // Orphan juggernaut (no partner) — fall through to normal glyph.
                }

                const motion = fx.motion[squareKey(sq)];
                return (
                  <div
                    key={motion ? `anim-${motion.seq}` : undefined}
                    draggable={!disabled && piece.color === state.turn && piece.color === humanColor}
                    onDragStart={() => { setDragFrom(sq); setSelected(sq); }}
                    onDragEnd={() => setDragFrom(null)}
                    className="relative z-10 flex items-center justify-center w-full h-full"
                    style={motion && arrive(sq, motion)}
                  >
                    <PieceGlyph piece={piece} def={def} className="w-[94%] h-[94%]" />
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
                    <div
                      className="absolute inset-1 rounded-md pointer-events-none"
                      aria-hidden
                      style={{
                        background:
                          "radial-gradient(circle, rgba(168,85,247,0.4) 0%, rgba(168,85,247,0.15) 55%, transparent 75%)",
                        boxShadow: canRaise
                          ? "inset 0 0 0 2px rgba(168,85,247,0.9), 0 0 14px rgba(168,85,247,0.6)"
                          : undefined,
                      }}
                    />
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
  return (
    <div className="relative w-full board-width">
      {grid}
      <FxLayer runs={fx.runs} rows={rows} cols={cols} turned={turned} registry={state.registry} onDone={fx.done} />
    </div>
  );
}

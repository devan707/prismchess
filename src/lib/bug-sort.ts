/** The Blacksmith reads a bug report. He does not fix the game, and he does not add an ability. */
import { allLegalMoves, legalMovesFrom } from "@/game/moves";
import { gameStatus, initialStateFromDesign, replayMoves } from "@/game/rules";
import { linesOf, type Line } from "@/game/sentences";
import type { Design, GameState, Move, PieceDef } from "@/game/types";
import { sameAsk, type OpenAsk } from "@/lib/ability-sort";

export const BUG_HAS_IT =
  "The game already has this. Look for Magic, Teleport, Anywhere on the cards. That is Dragon flight. Open the piece, tap Edit, add Magic, choose Teleport, and set how far to Anywhere.";
export const BUG_FLIPPED =
  "The board saved with the report was flipped, so the pawns could not move forward.";
export const BUG_PASSED = "I've passed this on to a person. Someone will look at it.";
export const BUG_FIXED = "This is fixed. Thank you for telling us.";
export const BUG_SAME =
  "Someone already sent this. It's being looked at. I'll write to you when there's news.";
export const noBugFit = (why: string) =>
  `This doesn't fit how pieces work. ${why}`.replace(/\s+/g, " ").trim();

export type SortedBug =
  | { do: "known"; say: string; list: false; notify: false }
  | { do: "explain"; say: string; list: false; notify: false }
  | { do: "same"; of: string; say: string; list: false; notify: false }
  | { do: "no_fit"; why: string; say: string; list: false; notify: false }
  | { do: "person"; why: string; say: string; list: false; notify: true };

export interface BugLook {
  readable: boolean;
  replayFailed: boolean;
  piecesCanMove: boolean;
  movers: string[];
  stuck: { name: string; stepsOne: boolean; blockedByOwn: boolean } | null;
  flipped: boolean;
  knightsOnly: boolean;
  over: boolean;
}

const ANYWHERE = /\b(anywhere|any square|any place|whole (?:map|board)|(?:map|board))\b/i;
const GO_ANYWHERE =
  /\b(?:go|goes|going|move|moves|fly|flies|teleport|jump)\b[\s\S]{0,40}\b(?:anywhere|any square|any place|whole (?:map|board))\b|\b(?:anywhere|any square) on the (?:map|board)\b/i;
const CANT_MOVE =
  /\b(?:can(?:no|')t|cannot|could(?:n't| not)|won't|will not|does(?:n't| not)|did(?:n't| not)|not)\s+(?:move|moving)\b|\b(?:stuck|frozen|blocked|no moves?)\b|\bpieces? (?:won't|will not|don't|do not) move\b/i;
const NONSENSE = /\b(sandwich|pizza|banana|asdf|qwerty|lorem ipsum)\b/i;

/** True when the report asks for a move the game already has as Dragon flight. */
export function asksDragonFlight(text: string): boolean {
  const t = text.replace(/\s+/g, " ");
  return (
    GO_ANYWHERE.test(t) ||
    (ANYWHERE.test(t) && /\b(go|move|fly|jump|teleport|map|board)\b/i.test(t))
  );
}

function asDesign(raw: unknown): Design | null {
  const d = raw && typeof raw === "object" ? (raw as Partial<Design>) : null;
  if (!d || !Number.isInteger(d.rows) || !Number.isInteger(d.cols)) return null;
  if ((d.rows ?? 0) < 2 || (d.cols ?? 0) < 2 || (d.rows ?? 0) > 16 || (d.cols ?? 0) > 16)
    return null;
  if (!Array.isArray(d.placements) || !Array.isArray(d.customPieces)) return null;
  return {
    rows: d.rows!,
    cols: d.cols!,
    placements: d.placements,
    customPieces: d.customPieces,
    reserves: d.reserves && typeof d.reserves === "object" ? d.reserves : { w: {}, b: {} },
    ...(Array.isArray(d.squares) ? { squares: d.squares } : {}),
    ...(d.rules && typeof d.rules === "object" ? { rules: d.rules } : {}),
  };
}

function asMoves(raw: unknown): Move[] | null {
  if (raw == null) return [];
  if (!Array.isArray(raw) || raw.length > 800) return null;
  return raw as Move[];
}

type Cell = { id: string; color: string } | null;
function asBoard(raw: unknown): Cell[][] | null {
  if (!Array.isArray(raw) || !raw.length || !Array.isArray(raw[0])) return null;
  return raw.map((row) =>
    Array.isArray(row)
      ? row.map((p) =>
          p && typeof p === "object" && "id" in p
            ? { id: String((p as Cell)!.id), color: String((p as { color?: string }).color ?? "") }
            : null,
        )
      : [],
  );
}

const keyOf = (board: Cell[][]) =>
  board.map((row) => row.map((p) => (p ? `${p.color}:${p.id}` : ".")).join(",")).join("/");
const cellsOf = (state: GameState): Cell[][] =>
  state.board.map((row) => row.map((p) => (p ? { id: p.id, color: p.color } : null)));
const flipRows = (board: Cell[][]) =>
  board
    .slice()
    .reverse()
    .map((row) => row.slice());

function stepsOne(def: PieceDef | undefined): boolean {
  if (!def) return false;
  const ways = linesOf(def).lines.filter((l: Line) => l.k === "own" || l.k === "path");
  if (!ways.length)
    return !def.options?.some((o) =>
      o.steps?.some(
        (s) => s.distance === "unlimited" || (typeof s.distance === "number" && s.distance > 1),
      ),
    );
  return ways.every((l) =>
    l.k === "path" ? (l.steps ?? []).every((s) => s.distance === 1) : (l.v.far ?? "1") === "1",
  );
}

function ownBlocks(state: GameState, r: number, c: number): boolean {
  const piece = state.board[r]?.[c];
  if (!piece) return false;
  for (let dr = -1; dr <= 1; dr++)
    for (let dc = -1; dc <= 1; dc++) {
      if (!dr && !dc) continue;
      const other = state.board[r + dr]?.[c + dc];
      if (other && other.color === piece.color) return true;
    }
  return false;
}

function namesOf(state: GameState, moves: Move[]): string[] {
  const seen = new Set<string>();
  const names: string[] = [];
  for (const m of moves) {
    const name = state.registry[m.piece.id]?.name ?? m.piece.id;
    if (!seen.has(name)) {
      seen.add(name);
      names.push(name);
    }
  }
  return names;
}

const onlyKnights = (movers: string[]) =>
  movers.length > 0 && movers.every((name) => name === "Knight");

function moversOnSaved(design: Design, saved: Cell[][] | null): string[] | null {
  if (!saved || saved.length !== design.rows || saved.some((row) => row.length !== design.cols))
    return null;
  const placements = saved.flatMap((row, r) =>
    row.flatMap((p, c) =>
      p && (p.color === "w" || p.color === "b")
        ? [{ r, c, pieceId: p.id, color: p.color as "w" | "b" }]
        : [],
    ),
  );
  if (!placements.length) return null;
  try {
    const state = initialStateFromDesign({ ...design, placements });
    return namesOf(state, allLegalMoves(state));
  } catch {
    return null;
  }
}

function namedIn(text: string, state: GameState): string | null {
  const names = Object.values(state.registry)
    .map((p) => p.name)
    .filter((n) => n && n.length > 2);
  const hit = names.find((n) => text.toLowerCase().includes(n.toLowerCase()));
  return hit ?? null;
}

function designFlipped(design: Design): boolean {
  const white = design.placements.filter((p) => p.color === "w");
  const black = design.placements.filter((p) => p.color === "b");
  if (!white.length || !black.length) return false;
  const avg = (ps: typeof white) => ps.reduce((s, p) => s + p.r, 0) / ps.length;
  return avg(white) > avg(black);
}

/** What the saved board and moves show. Unreadable details stay unread. */
export function lookAtBug(details: unknown, text = ""): BugLook {
  const empty: BugLook = {
    readable: false,
    replayFailed: false,
    piecesCanMove: false,
    movers: [],
    stuck: null,
    flipped: false,
    knightsOnly: false,
    over: false,
  };
  const d = details && typeof details === "object" ? (details as Record<string, unknown>) : null;
  if (!d) return empty;
  const design =
    asDesign(d.design) ?? (d.piece && typeof d.piece === "object" ? tryDesign(d) : null);
  if (!design) return empty;
  const moves = asMoves(d.moves);
  if (!moves) return { ...empty, readable: true, replayFailed: true };
  let start: GameState, now: GameState;
  try {
    start = initialStateFromDesign(design);
    now = moves.length ? replayMoves(moves, start) : start;
  } catch {
    return { ...empty, readable: true, replayFailed: true, flipped: designFlipped(design) };
  }
  const legal = allLegalMoves(now);
  const movers = namesOf(now, legal);
  const saved = asBoard(d.board) ?? asBoard(d.start);
  const engine = cellsOf(now);
  const flipped =
    designFlipped(design) ||
    (!!saved && keyOf(saved) === keyOf(flipRows(engine)) && keyOf(saved) !== keyOf(engine));
  const savedMovers = moversOnSaved(design, saved);
  const knightsOnly = onlyKnights(savedMovers ?? movers);
  const want = namedIn(text, now);
  let stuck: BugLook["stuck"] = null;
  for (let r = 0; r < now.rows; r++)
    for (let c = 0; c < now.cols; c++) {
      const p = now.board[r][c];
      if (!p || p.color !== now.turn) continue;
      const name = now.registry[p.id]?.name ?? p.id;
      if (want && name !== want) continue;
      const mine = legalMovesFrom(now, { r, c });
      if (mine.length) continue;
      stuck = { name, stepsOne: stepsOne(now.registry[p.id]), blockedByOwn: ownBlocks(now, r, c) };
      if (stuck.stepsOne && stuck.blockedByOwn) break;
    }
  const status = gameStatus(now);
  return {
    readable: true,
    replayFailed: false,
    piecesCanMove: legal.length > 0,
    movers,
    stuck,
    flipped,
    knightsOnly,
    over: status.kind !== "playing",
  };
}

function tryDesign(d: Record<string, unknown>): Design | null {
  const piece = d.piece as PieceDef;
  if (!piece?.id) return null;
  const start = asBoard(d.start);
  const rows = start?.length ?? 8,
    cols = start?.[0]?.length ?? 8;
  const placements = (start ?? []).flatMap((row, r) =>
    row.flatMap((p, c) => (p ? [{ r, c, pieceId: p.id, color: p.color as "w" | "b" }] : [])),
  );
  if (!placements.length) {
    placements.push(
      { r: 0, c: 0, pieceId: piece.id, color: "w" },
      { r: rows - 1, c: cols - 1, pieceId: "K", color: "b" },
      { r: 0, c: 1, pieceId: "K", color: "w" },
    );
  }
  return { rows, cols, placements, reserves: { w: {}, b: {} }, customPieces: [piece] };
}

function explainMove(look: BugLook): string {
  const bits: string[] = [];
  if (look.piecesCanMove && !look.knightsOnly) {
    const who = look.movers.slice(0, 3).join(", ");
    bits.push(
      who
        ? `Pieces can move. ${who} ${look.movers.length === 1 ? "has" : "have"} a move.`
        : "Pieces can move.",
    );
  }
  if (!look.knightsOnly && look.stuck?.stepsOne && look.stuck.blockedByOwn) {
    bits.push(
      `${look.stuck.name} cannot move at the start because its own pieces are in the way and it only steps one square.`,
    );
  } else if (!look.knightsOnly && look.stuck && look.piecesCanMove) {
    bits.push(`${look.stuck.name} has no move from that square right now.`);
  }
  if (look.flipped) bits.push("The board saved with the report was flipped.");
  bits.push("Tap a piece to see where it can go.");
  return bits.join(" ").replace(/\s+/g, " ").trim();
}

function nonsense(text: string): string | null {
  const t = text.trim();
  if (t.replace(/[^a-z0-9]+/gi, "").length < 3) return "There are no words to go on.";
  if (NONSENSE.test(t)) return "It isn't about a piece or a game.";
  return null;
}

/** Sort one bug report. Known, explained, duplicate and nonsense leave the waiting list. A real bug, or one he isn't sure of, stays for a person. */
export function sortBug({
  text,
  details,
  open,
  self,
}: {
  text: string;
  details: unknown;
  open: OpenAsk[];
  self?: string;
}): SortedBug {
  const why = nonsense(text);
  if (why) return { do: "no_fit", why, say: noBugFit(why), list: false, notify: false };
  const match = open.find((o) => o.id !== self && sameAsk(text, o.asked || o.note));
  if (match) return { do: "same", of: match.id, say: BUG_SAME, list: false, notify: false };
  if (asksDragonFlight(text)) return { do: "known", say: BUG_HAS_IT, list: false, notify: false };
  const look = lookAtBug(details, text);
  if (look.replayFailed)
    return {
      do: "person",
      why: "The saved game could not be replayed.",
      say: BUG_PASSED,
      list: false,
      notify: true,
    };
  if (CANT_MOVE.test(text) && look.readable && look.knightsOnly && !look.over) {
    if (look.flipped) return { do: "explain", say: BUG_FLIPPED, list: false, notify: false };
    return {
      do: "person",
      why: "Only the knights can move, and it is not clear why.",
      say: BUG_PASSED,
      list: false,
      notify: true,
    };
  }
  if (CANT_MOVE.test(text) && look.readable && look.piecesCanMove && !look.over) {
    const say = explainMove(look);
    if (!/seems fine|looks fine|it's fine/i.test(say) && say.length > 20)
      return { do: "explain", say, list: false, notify: false };
  }
  if (CANT_MOVE.test(text) && look.readable && !look.piecesCanMove && !look.over) {
    return {
      do: "person",
      why: "No piece can move, and the game is still going.",
      say: BUG_PASSED,
      list: false,
      notify: true,
    };
  }
  if (!look.readable)
    return {
      do: "person",
      why: "The board that came with this can't be read.",
      say: BUG_PASSED,
      list: false,
      notify: true,
    };
  return { do: "person", why: "It may be a real bug.", say: BUG_PASSED, list: false, notify: true };
}

export function statusAfterBug(sorted: SortedBug): "pending" | "answered" | "declined" {
  if (sorted.do === "no_fit") return "declined";
  if (sorted.do === "known" || sorted.do === "explain" || sorted.do === "same") return "answered";
  return "pending";
}

/** The closing line after staff mark a real bug fixed. It waits for staff okay. */
export function bugFixedReply(): { body: string; status: "waiting" } {
  return { body: BUG_FIXED, status: "waiting" };
}

/** True when staff marked a bug fixed and the player has not been told yet. */
export function bugCloseReady(row: {
  kind: string | null;
  status: string;
  list_told_at: string | null;
}): boolean {
  return (
    row.kind === "bug" &&
    (row.status === "answered" || row.status === "approved") &&
    !row.list_told_at
  );
}

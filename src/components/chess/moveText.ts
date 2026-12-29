import type { Color, GameState, Move, Piece, PieceId } from "@/game/types";
import { FILES } from "@/game/board";
import { eachOnce } from "@/game/big";
import { wayWords } from "@/game/facing";
import { isPowerMove, POWERS, powerOfMove, type PowerAction } from "@/game/powers";
import { matesOf } from "@/game/moves";

const fileRank = (c: number, r: number) => `${FILES[c] ?? "?"}${r + 1}`;

const stays = (m: Move) =>
  !!m.from && m.kind !== "rotate" && !isPowerMove(m) && m.from.c === m.to.c && m.from.r === m.to.r && !m.captured && !m.cracks && !m.mate;
const isShot = (m: Move) => m.kind === "dragonAttack" || m.kind === "archerShoot" || m.kind === "powerTake" || m.kind === "powerFire" || m.kind === "volley" || m.kind === "bite";
/** What a power that takes nothing and brings nothing did, with the square it did it on. */
const POWER_WORDS: Partial<Record<PowerAction, (to: string, piece: string) => string>> = {
  freeze: (to, piece) => `freezes ${piece} on ${to}`,
  turn: (to, piece) => `turns ${piece} on ${to} to its side`,
  shield: (to, piece) => `shields ${piece} on ${to}`,
  swap: (to, piece) => `trades places with ${piece} on ${to}`,
  teleport: (to) => `teleports to ${to}`,
};

/** One move, ready to be drawn or said. */
export interface MoveLine {
  piece: Piece;
  /** Empty for a piece put on the board. */
  from: string;
  to: string;
  /** What it did there. All but `go` and `put` have a mark of their own on the board. */
  did: "go" | "put" | "take" | "shoot" | "swap" | "raise" | "power" | "turn";
  /** For one that turned: the way it faces now, by its number in facing.ts. */
  way?: number;
  /** The pieces it did it to. */
  others: Piece[];
  /** What a pawn became. */
  became?: Piece;
  inPassing?: boolean;
  /** The pieces a Prism turned as the move ended, on their new side. No square for the piece that moved. */
  turned?: { piece: Piece; at?: string }[];
  /** All of it in words. */
  said: string;
}

const list = (words: string[]) => (words.length < 3 ? words.join(" and ") : `${words.slice(0, -1).join(", ")} and ${words[words.length - 1]}`);

/** One attack that hits several. Otherwise what goes with a taken piece went up with it. */
const manyHit = (m: Move) => m.kind === "powerFire" || m.kind === "volley";
export function moveLine(state: GameState, m: Move): MoveLine {
  const name = (id: PieceId) => state.registry[id]?.name ?? "piece";
  const mine = m.piece.color;
  const to = fileRank(m.to.c, m.to.r);
  const from = m.from ? fileRank(m.from.c, m.from.r) : "";
  const power = powerOfMove(m);
  // One on several squares is one piece.
  const blown = eachOnce((m.blown ?? []).filter((b) => !b.falls));
  // Gone only because they share one life with what was taken.
  const fell = (m.blown ?? []).filter((b) => b.falls);
  const cracked = eachOnce(m.cracks ?? []);
  const raises = m.kind === "necroRaise" || m.kind === "resurrect" || (!!power && POWERS[power].brings);
  // A charge lists everything it ran over, the first of them in `captured` as well.
  const taken = [...(m.juggTrampled?.length ? m.juggTrampled : m.captured ? [m.captured] : []), ...(m.took ?? []).map((t) => t.piece), ...(m.partnerCaptured ? [m.partnerCaptured] : []), ...(m.kind === "powerBlast" || !manyHit(m) ? [] : blown.map((b) => b.piece))];

  let did: MoveLine["did"] = taken.length ? "take" : m.from ? "go" : "put";
  let others = taken;
  let what = from ? `${from} to ${to}` : `put on ${to}`;
  const broke = `breaks the armor of ${list(cracked.map((x) => `${name(x.piece.id)} on ${fileRank(x.square.c, x.square.r)}`))}`;
  if (m.kind === "rotate") {
    did = "turn";
    what = `${from} turns to face ${wayWords(m.face!, mine)}`;
  } else if (m.kind === "bite") {
    did = "power";
    what = `${from} turns ${name(m.captured!.id)} on ${to}${m.resurrectPieceId === m.captured!.id ? " to its side" : ` into ${name(m.resurrectPieceId!)}`}`;
  } else if (cracked.length && !taken.length) {
    // It stays where it is, and so does what it hit.
    did = isPowerMove(m) ? "power" : "shoot";
    others = cracked.map((x) => x.piece);
    what = `${from} ${broke}`;
  } else if (m.kind === "powerFire" || m.kind === "volley") {
    did = "shoot";
    what = `${from} hits ${list(taken.map((p) => name(p.id)))} ${taken.length > 1 ? "at" : "on"} ${to}`;
  } else if (m.kind === "powerBecome") {
    did = "power";
    what = `${from} changes`;
  } else if (m.kind === "teamCastle") {
    what = `castles, ${from} to ${to}`;
  } else if (m.kind === "teamThrow") {
    did = "power";
    others = m.target ? [m.target] : [];
    const near = !!m.mate && !!m.from && Math.max(Math.abs(m.to.r - m.from.r), Math.abs(m.to.c - m.from.c)) < Math.max(Math.abs(m.mate.from.r - m.from.r), Math.abs(m.mate.from.c - m.from.c));
    what = `${from} ${near ? "pulls" : "throws"} ${m.target ? name(m.target.id) : "the piece beside it"} to ${to}`;
  } else if (isShot(m)) {
    did = isPowerMove(m) ? "power" : "shoot";
    what = `${from} ${isPowerMove(m) ? "uses its power to take" : "shoots"} ${taken.length ? list(taken.map((p) => name(p.id))) : "at"} on ${to}`;
  } else if (m.kind === "portalSwap") {
    did = "swap";
    others = m.swappedWith ? [m.swappedWith] : [];
    what = `${from} trades places with ${m.swappedWith ? name(m.swappedWith.id) : "the piece"} on ${to}`;
  } else if (m.kind === "powerBlast" && m.blown) {
    did = "power";
    others = blown.slice(1).map((b) => b.piece);
    what = `${from} blows itself up${others.length ? `, and ${list(others.map((p) => name(p.id)))} with it` : ""}`;
  } else if (power && POWER_WORDS[power]) {
    did = "power";
    const itself = m.from?.r === m.to.r && m.from.c === m.to.c;
    others = m.target && !itself ? [m.target] : [];
    const more = (m.also ?? []).map((x) => ({ ...x, self: x.square.r === m.from?.r && x.square.c === m.from.c }));
    others = [...others, ...more.filter((x) => !x.self).map((x) => x.piece)];
    const all = [itself ? "itself" : m.target ? `${name(m.target.id)} on ${to}` : "", ...more.map((x) => (x.self ? "itself" : `${name(x.piece.id)} on ${fileRank(x.square.c, x.square.r)}`))];
    what = more.length ? `${from} ${POWERS[power].verb}s ${list(all)}` : itself ? `${from} ${POWERS[power].verb}s itself` : `${from} ${POWER_WORDS[power](to, m.target ? name(m.target.id) : "")}`;
  } else if (raises) {
    did = "raise";
    others = m.resurrectPieceId ? [{ id: m.resurrectPieceId, color: mine, undead: !!m.resurrectOriginalOwner && m.resurrectOriginalOwner !== mine }] : [];
    what = `${from} ${power ? `uses its power to ${POWERS[power].verb}` : "raises"} ${m.resurrectPieceId ? name(m.resurrectPieceId) : "a piece"} on ${list([m.to, ...(m.more ?? [])].map((q) => fileRank(q.c, q.r)))}`;
  } else if (taken.length) {
    // A pair takes on two squares, and a charge along the way.
    what = `${from} takes ${list(taken.map((p) => name(p.id)))}${taken.length > 1 ? `, to ${to}` : ` on ${to}`}`;
  }
  if (m.kind === "castle" || m.kind === "juggCastle") what = `castles, ${what}`;
  if (m.kind === "ep") what += ", in passing";
  if (m.kind === "jumpTake" && m.epCapture) what = `${from} jumps over ${name(m.captured!.id)} on ${fileRank(m.epCapture.c, m.epCapture.r)} and takes it, to ${to}`;
  const hits = (m.captured ? [{ square: m.epCapture ?? m.to, piece: m.captured }, ...(m.took ?? [])] : []).map((x) => `${name(x.piece.id)} on ${fileRank(x.square.c, x.square.r)}`);
  if (m.kind === "run") what = `${from} runs over ${list(hits)}, to ${to}`;
  if (m.kind === "pair") what = `${from} and ${fileRank(m.mate!.from.c, m.mate!.from.r)} go to ${to} and ${fileRank(m.mate!.to.c, m.mate!.to.r)}${hits.length ? `, taking ${list(hits)}` : ""}`;
  if (fell.length) what += `, and ${list(fell.map((x) => `${name(x.piece.id)} on ${fileRank(x.square.c, x.square.r)}`))} ${fell.length > 1 ? "fall" : "falls"} with ${taken.length > 1 || m.kind === "powerBlast" ? "them" : "it"}`;
  if (blown.length && !manyHit(m) && m.kind !== "powerBlast") what += `, which blows up with ${list(blown.map((b) => name(b.piece.id)))}`;
  if (cracked.length && taken.length) what += `, and ${broke}`;
  if (m.promotion) what += `, and becomes a ${name(m.promotion)}`;
  else if (m.shapeshiftTo && state.registry[m.piece.id]?.special !== "shapeshifter") what += `, and turns into a ${name(m.shapeshiftTo)}`;
  if (m.kind !== "teamCastle" && m.kind !== "teamThrow" && m.kind !== "pair") for (const { from: was, to: now } of matesOf(m)) what += `, and the piece from ${fileRank(was.c, was.r)} goes along to ${fileRank(now.c, now.r)}`;
  if (m.leaves?.length) what += `, and ${name(m.leaves[0].piece.id)} is left on ${list(m.leaves.map(({ square }) => fileRank(square.c, square.r)))}`;
  const wentTo = did === "go" || did === "put" || did === "take";
  const turned = m.turned?.map(({ piece, square }) => ({
    piece,
    ...(wentTo && square.r === m.to.r && square.c === m.to.c ? {} : { at: fileRank(square.c, square.r) }),
  }));
  for (const side of ["w", "b"] as const) {
    const now = turned?.filter((t) => t.piece.color === side) ?? [];
    if (now.length) what += `, and the Prism turns ${list(now.map((t) => (t.at ? `${name(t.piece.id)} on ${t.at}` : "it")))} to ${side === "w" ? "White" : "Black"}`;
  }
  return {
    piece: m.piece,
    from,
    to,
    did,
    others,
    ...(m.promotion ? { became: { id: m.promotion, color: mine } } : m.kind === "bite" ? { became: { id: m.resurrectPieceId!, color: mine } } : m.shapeshiftTo && state.registry[m.piece.id]?.special !== "shapeshifter" ? { became: { id: m.shapeshiftTo, color: mine } } : {}),
    ...(m.kind === "ep" ? { inPassing: true } : {}),
    ...(turned?.length ? { turned } : {}),
    ...(did === "turn" ? { way: m.face } : {}),
    said: `${mine === "w" ? "White" : "Black"} ${name(m.piece.id)} ${what}`,
  };
}

/** The moves without the second steps that stayed put. What a Prism turned as such a step ended the
 *  turn goes with the step before it. */
function played(history: Move[]): Move[] {
  const out: Move[] = [];
  let last: Color | undefined;
  for (const m of history) {
    const second = last === m.piece.color;
    last = m.piece.color;
    if (!second || !stays(m)) out.push(m);
    else if (m.turned && out.length) {
      const step = out[out.length - 1];
      out[out.length - 1] = { ...step, turned: [...(step.turned ?? []), ...m.turned] };
    }
  }
  return out;
}

/** The last few moves, newest last, for the line on the game screen. */
export function lastMoves(state: GameState, count = 2): MoveLine[] {
  // No turn has more than two moves in its history.
  return played(state.history.slice(-2 * count - 1)).slice(-count).map((m) => moveLine(state, m));
}

/** White's turns on the left and Black's on the right. A piece with two steps
 *  has both in one turn, and a step that stays put is left out. */
export function moveRows(state: GameState): { n: number; w: MoveLine[]; b: MoveLine[] }[] {
  const rows: { n: number; w: MoveLine[]; b: MoveLine[] }[] = [];
  let last: Color | undefined;
  for (const m of played(state.history)) {
    const side = m.piece.color;
    const second = last === side;
    last = side;
    let row = rows[rows.length - 1];
    if (!row || (!second && (side === "w" || row.b.length))) {
      row = { n: rows.length + 1, w: [], b: [] };
      rows.push(row);
    }
    row[side].push(moveLine(state, m));
  }
  return rows;
}

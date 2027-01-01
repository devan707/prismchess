/**
 * What the coach is allowed to know and say about a game.
 *
 * The facts come from the rules and from `lookBack`. A language model may put
 * them into friendlier words, and `keepToFacts` drops what it makes up. Without
 * a language model, `plainReview` says the same thing.
 */
import { eachOnce } from "../big";
import { FILES } from "../board";
import { describePiece } from "../describe-piece";
import { list, pieceLines } from "../explain";
import { matesOf } from "../moves";
import { POWERS, powerOfMove } from "../powers";
import { initialStateFromDesign } from "../rules";
import type { Color, Design, GameState, Move, PieceDef, PieceId, Square } from "../types";
import type { LookBack, Moment } from "./look-back";

type Registry = Record<PieceId, PieceDef>;
const at = (s: Square) => `${FILES[s.c] ?? "?"}${s.r + 1}`;
export const sideName = (c: Color) => (c === "w" ? "White" : "Black");

/** "Wizard c1 to g5, taking the Archer" */
export function sayMove(m: Move, registry: Registry): string {
  const name = (id?: string) => (id && registry[id]?.name) || "piece";
  const who = name(m.piece.id);
  const took = m.captured ? `, taking the ${name(m.captured.id)}` : "";
  if (m.kind === "drop") return `${name(m.dropPieceId ?? m.piece.id)} placed on ${at(m.to)}`;
  if (m.kind === "castle" || m.kind === "juggCastle") return `${who} castles to ${at(m.to)}`;
  if (!m.from) return `${who} to ${at(m.to)}`;
  const from = `${who} ${at(m.from)}`;
  // Armor that breaks takes the hit, and nothing goes.
  const broke = m.cracks?.length ? `breaks the armor of ${list(eachOnce(m.cracks).map((x) => `the ${name(x.piece.id)} on ${at(x.square)}`), "and")}` : "";
  if (broke && !m.captured && !m.blown) return `${from} ${broke}`;
  if (m.kind === "archerShoot") return `${from} shoots the ${name(m.captured?.id)} on ${at(m.to)}`;
  if (m.kind === "dragonAttack") return `${from} burns the ${name(m.captured?.id)} on ${at(m.to)}`;
  if (m.kind === "portalSwap") return `${from} swaps with the piece on ${at(m.to)}`;
  if (m.kind === "resurrect" || m.kind === "necroRaise")
    return `${from} raises a ${name(m.resurrectPieceId)} on ${at(m.to)}`;
  const also = `${matesOf(m).map((x) => `, and the piece beside it goes from ${at(x.from)} to ${at(x.to)}`).join("")}${m.leaves?.length ? `, which leaves a ${name(m.leaves[0].piece.id)} on ${list(m.leaves.map((l) => at(l.square)), "and")}` : ""}`;
  const fell = (m.blown ?? []).filter((b) => b.falls), falls = fell.length ? `, and ${list(fell.map((b) => `the ${name(b.piece.id)} on ${at(b.square)}`), "and")} ${fell.length > 1 ? "fall" : "falls"} with it, since they share one life` : "";
  if (m.kind === "pair") {
    const all = m.captured ? [{ square: m.epCapture ?? m.to, piece: m.captured }, ...(m.took ?? [])] : [];
    return `${from} to ${at(m.to)} and its twin from ${at(m.mate!.from)} to ${at(m.mate!.to)}${all.length ? `, taking ${list(all.map((x) => `the ${name(x.piece.id)} on ${at(x.square)}`), "and")}` : ""}${falls}${m.promotion ? `, becoming a ${name(m.promotion)}` : ""}`;
  }
  const hits = (m.blown && m.captured && m.kind !== "powerBlast" ? `, and ${list(m.blown.map((b) => `the ${name(b.piece.id)}`), "and")} as well` : "") + (broke && `, and ${broke}`);
  if (m.kind === "volley" || m.kind === "powerFire") return m.captured ? `${from} hits the ${name(m.captured.id)} on ${at(m.to)}${hits}${also}` : `${from} ${broke}, and hits ${list((m.blown ?? []).map((b) => `the ${name(b.piece.id)}`), "and")}${also}`;
  if (m.kind === "bite") return `${from} turns the ${name(m.captured?.id)} on ${at(m.to)} into a ${name(m.resurrectPieceId)} on its side`;
  if (m.kind === "powerBecome") return `${from} turns into a ${name(m.promotion)}`;
  if (m.kind === "teamCastle") return `${from} castles to ${at(m.to)}, with the piece from ${at(m.mate!.from)} on ${at(m.mate!.to)}`;
  if (m.kind === "teamThrow") return `${from} throws the piece on ${at(m.mate!.from)} to ${at(m.to)}`;
  const power = powerOfMove(m);
  if (power === "blast") {
    const lost = m.blown!.slice(1).map((b) => `the ${sideName(b.piece.color)} ${name(b.piece.id)}`);
    return `${from} blows itself up${lost.length ? `, taking ${list(lost, "and")} along` : ""}`;
  }
  if (power === "teleport") return `${from} teleports to ${at(m.to)}`;
  if (power && m.also?.length) return `${from} uses its power to ${POWERS[power].verb} ${list([{ piece: m.target!, square: m.to }, ...m.also].map((x) => `the ${name(x.piece.id)} on ${at(x.square)}`), "and")}`;
  if (power) return `${from} uses its power to ${POWERS[power].verb} a ${name((m.captured ?? m.target)?.id ?? m.resurrectPieceId)} on ${at(m.to)}`;
  if (m.kind === "handPass") return `${who} stays on ${at(m.to)}`;
  const trampled = m.juggTrampled?.length
    ? `, trampling ${m.juggTrampled.map((p) => `the ${name(p.id)}`).join(" and ")}`
    : "";
  return `${from} to ${at(m.to)}${took}${trampled}${m.promotion ? `, becoming a ${name(m.promotion)}` : ""}${m.shapeshiftTo ? `, turning into a ${name(m.shapeshiftTo)}` : ""}${also}`;
}

const outOf100 = (x: number) => Math.round(x * 100);

/** How each piece in the game moves, for the coach. */
export function piecesInWords(state: GameState): string {
  const ids = new Set(state.startingPieceIds ?? []);
  for (const m of state.history) for (const id of [m.promotion, m.resurrectPieceId, m.shapeshiftTo, ...(m.leaves ?? []).map((l) => l.piece.id)]) if (id) ids.add(id);
  return [...ids]
    .map((id) => state.registry[id])
    .filter((d): d is PieceDef => !!d)
    .map((d) => `${d.name}: ${pieceLines(d)?.join(" ") ?? describePiece(d)}`.slice(0, 700))
    .join("\n");
}

/** The pieces a game starts with, for telling the computer how to play. */
export function piecesFor(design: Design): { id: string; name: string; how: string }[] {
  const s = initialStateFromDesign(design);
  return [...new Set([...design.placements.map((p) => p.pieceId)])].flatMap((id) => {
    const d = s.registry[id];
    return d ? [{ id, name: d.name.slice(0, 60), how: (pieceLines(d)?.join(" ") ?? describePiece(d)).slice(0, 400) }] : [];
  }).slice(0, 40);
}

function sayMoment(m: Moment, registry: Registry): string {
  const lines = [
    `Move ${m.ply + 1}, ${sideName(m.color)}: ${sayMove(m.played, registry)}.`,
    `Better: ${sayMove(m.better, registry)}.`,
    `${m.depth ? `The computer looked ${m.depth} moves ahead, counting both sides. ` : ""}The computer put ${sideName(m.color)}'s chances at ${outOf100(m.could)} in 100 with the better move and ${outOf100(m.got)} in 100 after the real one.`,
  ];
  if (m.missedWin) lines.push(`The better move led to checkmate in ${m.missedWin}.`);
  if (m.allowedLoss) lines.push(`The real move allowed checkmate in ${m.allowedLoss}.`);
  if (m.line.length > 1)
    lines.push(
      `The better line went on: ${m.line
        .slice(1)
        .map((x) => sayMove(x, registry))
        .join("; then ")}.`,
    );
  return lines.join(" ");
}

/** Everything the coach gets told about how the game went. */
export function factsInWords(look: LookBack, state: GameState, result: string): string {
  const out = [`Result: ${result}`];
  if (look.unevenFor)
    out.push(
      `${sideName(look.unevenFor)} was already far ahead in the starting position, before any move.`,
    );
  if (look.turning) out.push(`The game turned here. ${sayMoment(look.turning, state.registry)}`);
  for (const m of look.moments) if (m !== look.turning) out.push(sayMoment(m, state.registry));
  if (look.moments.length === 0)
    out.push("The computer found no single costly move by either side.");
  return out.join("\n");
}

/** The review without a language model. */
export function plainReview(look: LookBack, state: GameState, human: Color): string {
  const you = (c: Color) => (c === human ? "you" : "the computer");
  const You = (c: Color) => (c === human ? "You" : "The computer");
  const say = (m: Move) => sayMove(m, state.registry);
  const chances = (m: Moment) =>
    `${m.color === human ? "Your" : "Its"} chances went from ${outOf100(m.could)} to ${outOf100(m.got)} in 100.`;
  const out: string[] = [];
  if (look.unevenFor)
    out.push(`The starting position already favored ${you(look.unevenFor)}, before anyone moved.`);
  const t = look.turning;
  if (t)
    out.push(
      `**The game turned on move ${t.ply + 1}.** ${You(t.color)} played ${say(t.played)}. Better was ${say(t.better)}${t.missedWin ? `, with checkmate in ${t.missedWin}` : ""}. ${chances(t)}`,
    );
  const rest = look.moments.filter((m) => m !== t).slice(0, 3);
  if (rest.length) {
    out.push(t ? "Other moments:" : "The moves that cost the most:");
    out.push(
      rest
        .map(
          (m) =>
            `- Move ${m.ply + 1}, ${you(m.color)}: ${say(m.played)}. Better was ${say(m.better)}.`,
        )
        .join("\n"),
    );
  }
  if (!t && !rest.length)
    out.push("No single move decided this game. The computer found no big mistake by either side.");
  return out.join("\n\n");
}

const SQUARE = /\b([a-p](?:1[0-6]|[1-9]))\b/g;
const JOURNEY =
  /\b([a-p](?:1[0-6]|[1-9]))\b\s*(?:→|->|-|to|x|takes)\s*(?:the\s+\w+\s+on\s+)?\b([a-p](?:1[0-6]|[1-9]))\b/gi;
/** Claims nothing here can prove. */
const TOO_SURE =
  /\b(balanced|unbeatable|perfect(?:ly)? play|solved|guarantee[ds]?|always wins?|always loses?|forced (?:win|loss|mate|checkmate))\b/i;

/**
 * Drops each sentence that names a square or a move that isn't in the game or
 * the facts, a percentage or checkmate nobody worked out, or a claim too big to
 * prove. `known` is every text the coach was given.
 */
export function keepToFacts(text: string, known: string): { text: string; dropped: number } {
  const lower = known.toLowerCase();
  const squares = new Set(lower.match(SQUARE) ?? []);
  const journeys = new Set([...lower.matchAll(JOURNEY)].map((m) => `${m[1]} ${m[2]}`));
  const numbers = new Set(lower.match(/\d+/g) ?? []);
  let dropped = 0;
  const fine = (sentence: string) => {
    const s = sentence.toLowerCase();
    if (TOO_SURE.test(s)) return false;
    if ((s.match(SQUARE) ?? []).some((q) => !squares.has(q))) return false;
    if ([...s.matchAll(JOURNEY)].some((m) => !journeys.has(`${m[1]} ${m[2]}`))) return false;
    if ([...s.matchAll(/(\d+)\s*(?:%|percent|in 100)/g)].some((m) => !numbers.has(m[1])))
      return false;
    if (
      [...s.matchAll(/(?:check)?mate in (\d+)/g)].some(
        (m) => !lower.includes(`checkmate in ${m[1]}`),
      )
    )
      return false;
    return true;
  };
  const lines = text.split("\n").map((line) => {
    const lead = /^\s*(?:[-*•]\s+|\d+\.\s+|#+\s+)?/.exec(line)?.[0] ?? "";
    const parts = line
      .slice(lead.length)
      .match(/[^.!?]+(?:[.!?]+(?=\s|$|["')*])["')*]*|[.!?](?=\S)|$)\s*/g);
    if (!parts) return line;
    const sentences: string[] = [];
    for (const p of parts) {
      // Glue "e4.5" style breaks back together.
      if (sentences.length && !/[.!?]["')*]*\s*$/.test(sentences[sentences.length - 1]))
        sentences[sentences.length - 1] += p;
      else sentences.push(p);
    }
    const kept = sentences.filter((s) => {
      const ok = fine(s);
      if (!ok) dropped++;
      return ok;
    });
    return kept.length ? lead + kept.join("").trimEnd() : sentences.length ? null : line;
  });
  return {
    text: lines
      .filter((l): l is string => l !== null)
      .join("\n")
      .replace(/\n{3,}/g, "\n\n")
      .trim(),
    dropped,
  };
}

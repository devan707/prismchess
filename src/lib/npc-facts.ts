/** What's true about a post, worked out from the game itself, so an NPC never has to guess. */
import { playedInWords, playItself } from "@/game/ai/self-play";
import { statesOf } from "@/game/moments";
import { getPiecePoints, ROYAL_OR_FIXTURE_IDS } from "@/game/pieceValue";
import { gameStatus } from "@/game/rules";
import type { Color, Design, GameState, Move, Piece } from "@/game/types";
import { gameInWords } from "@/game/wish-check";
import type { BoardPost } from "@/lib/board-post";
import { HAPPENED } from "@/lib/npc-voice";

const SIDE: Record<Color, string> = { w: "White", b: "Black" };
/** Long rules of a big game would bury the rest. */
const MOST = 4000;
const cut = (t: string) => (t.length <= MOST ? t : t.slice(0, t.lastIndexOf("\n", MOST)));

/** In points, how far ahead White is. */
function ahead(s: GameState): number {
  let sum = 0;
  for (const row of s.board) for (const p of row)
    if (p && !p.part && !ROYAL_OR_FIXTURE_IDS.has(p.id)) sum += (p.color === "w" ? 1 : -1) * getPiecePoints(p.id, s.registry[p.id]);
  return Math.round(sum);
}

/** What happened on a board that somebody posted. `own` leaves out names that nobody checked. */
export function boardFacts({ meta, design, moves }: Pick<BoardPost, "meta" | "design" | "moves">): string {
  const states = statesOf(design, moves as Move[]), last = states[states.length - 1];
  const name = (p: Piece) => (meta.own && p.id.startsWith("u:") ? "piece they made" : (last.registry[p.id]?.name ?? "piece"));
  const did = (m: Move) => {
    const gone = [...(m.captured ? [m.captured] : []), ...(m.blown ?? []).map((b) => b.piece), ...(m.juggTrampled ?? [])];
    if (gone.length) return ` takes ${gone.map(name).join(" and ")}`;
    return m.resurrectPieceId ? " puts a new piece on the board" : m.kind?.startsWith("power") ? " uses its ability" : " moves";
  };
  const from = Math.max(meta.clip?.from ?? 0, moves.length - 5);
  // A side can move twice in a turn here, so a turn is over when the other side moves.
  const turn = (n: number) => moves.slice(0, n + 1).filter((m, i) => m.piece.color === "w" && moves[i - 1]?.piece.color !== "w").length;
  const said = moves.slice(from).map((m, i) => `Move ${turn(from + i) || 1}, ${SIDE[m.piece.color]}: ${name(m.piece)}${did(m)}${m.promotion ? " and gets promoted" : ""}.`);
  const st = gameStatus(last), lead = ahead(last);
  return [
    `The game: ${meta.own ? "one they made themselves" : meta.name}, ${meta.rows} by ${meta.cols} squares.`,
    ...(meta.clip ? [`They played ${SIDE[meta.clip.side]}.`] : []),
    ...said,
    st.kind === "checkmate" || st.kind === "royal-loss" || st.kind === "won" ? `Then ${SIDE[st.winner]} had won.`
      : st.kind === "playing" ? (lead ? `After that ${lead > 0 ? "White" : "Black"} was ${Math.abs(lead)} ${Math.abs(lead) === 1 ? "point" : "points"} ahead in pieces.` : "After that both sides were even in pieces.") : "Then it was a draw.",
    ...(meta.puzzle ? ["They ask others to find the winning move. Never give it away."] : []),
  ].join("\n");
}

/** A shared game: what it is, and how it went when the computer played it. Null when it can't. */
export function gameFacts(name: string, about: string, design: Design, how: Parameters<typeof playItself>[1] = {}): string | null {
  const played = playItself(design, how);
  if (!played) return null;
  // The score goes in one line. What they may say something about is a list, so two things never run into one.
  const { games, white, black, draws, turns } = played;
  return [
    // So the second look knows what kind of line it is: one about a game that was played.
    "The player shared this game. The character played it, and says something about one thing that happened there.",
    `The game: ${name}.`, ...(about ? [`Its maker says: ${JSON.stringify(about.slice(0, 400))}`] : []), cut(gameInWords(design)),
    `How it went when you played it against yourself: ${playedInWords({ games, white, black, draws, turns, idle: [] })}`,
    ...(played.happened?.length ? [`${HAPPENED}:\n${played.happened.map((h) => `- ${h}`).join("\n")}`] : []),
  ].join("\n");
}

import type { Rating } from "@/game/chess/rating";
import type { MoveReview } from "@/game/chess/review";

/** How each rating looks. The sign says it too, so color is never the only clue. */
export const RATING_LOOK: Record<Rating, { name: string; sign: string; color: string }> = {
  brilliant: { name: "Brilliant", sign: "!!", color: "#5cc9c0" },
  great: { name: "Great", sign: "!", color: "#8fb0ea" },
  best: { name: "Best", sign: "★", color: "#93c47d" },
  excellent: { name: "Excellent", sign: "✓", color: "#a9c79b" },
  good: { name: "Good", sign: "·", color: "#b3b8b0" },
  book: { name: "Book", sign: "≡", color: "#c9ac8a" },
  inaccuracy: { name: "Inaccuracy", sign: "?!", color: "#e3c25f" },
  mistake: { name: "Mistake", sign: "?", color: "#e09a62" },
  miss: { name: "Miss", sign: "×", color: "#e58f86" },
  blunder: { name: "Blunder", sign: "??", color: "#df7272" },
};

/** One plain sentence or two about a move. */
export function describeMove(m: MoveReview): string {
  const best = m.best?.san ?? "";
  if (m.allowsMate) {
    return `This lets the other side checkmate in ${m.allowsMate}.${best ? ` ${best} was the move.` : ""}`;
  }
  if (m.missedMate) return `There was a checkmate in ${m.missedMate}, starting with ${best}.`;
  switch (m.rating) {
    case "brilliant":
      return "A sacrifice that works.";
    case "great":
      return "The one move that made the difference.";
    case "best":
      return "Nothing was stronger.";
    case "excellent":
      return best ? `About as good as ${best}, the top choice.` : "A sound opening move.";
    case "good":
      return `Solid. ${best} was a little better.`;
    case "book":
      return "A known opening move.";
    case "inaccuracy":
      return `Not quite. ${best} was better.`;
    case "mistake":
      return `This gives something away. ${best} was better.`;
    case "miss":
      return `The other side slipped, and this lets it pass. ${best} was the chance.`;
    case "blunder":
      return `This changes the game. ${best} was the move.`;
  }
}

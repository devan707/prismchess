import type { Why } from "@/game/moments";
import type { GameState, PieceId } from "@/game/types";

type Pieces = GameState["registry"];

const a = (name: string) => `${/^[aeiou]/i.test(name) ? "an" : "a"} ${name}`;

/** What happened, said to whoever did it: "Your Pawn took a Queen." */
export function whyLine(why: Why, pieces: Pieces): string {
  const name = (id: PieceId) => pieces[id]?.name ?? "piece";
  switch (why.kind) {
    case "took": return `Your ${name(why.by)} took ${a(name(why.what))}.`;
    case "many": return `Your ${name(why.by)} took ${why.n} pieces in one turn.`;
    case "turned": return `You turned ${a(name(why.what))} to your side.`;
    case "fell": return `You lost your ${name(why.what)}, then won ${why.turns === 1 ? "on your next move" : "two moves later"}.`;
    case "behind": return `You were ${why.points} points behind, and you won.`;
  }
}

/** The same as the title of their post: "My Pawn took a Queen in Menagerie". Anyone can read
 *  a title, and nobody checked what a player called the pieces of a game that isn't shared:
 *  leave `game` out for that, and those pieces go without their names. */
export function momentTitle(why: Why, pieces: Pieces, game: string | null): string {
  const known = (id: PieceId) => (game === null && /^u:/.test(id) ? null : (pieces[id]?.name ?? null));
  const my = (id: PieceId) => `My ${known(id) ?? "piece"}`;
  const line = (() => {
    switch (why.kind) {
      case "took": { const what = known(why.what); return `${my(why.by)} took ${what ? a(what) : "a much bigger piece"}`; }
      case "many": return `${my(why.by)} took ${why.n} pieces in one turn`;
      case "turned": { const what = known(why.what); return `I turned ${what ? a(what) : "an enemy piece"} to my side`; }
      case "fell": return `I lost my ${known(why.what) ?? "best piece"}, then won ${why.turns === 1 ? "on my next move" : "two moves later"}`;
      case "behind": return `I was ${why.points} points behind, and I won`;
    }
  })();
  const all = game ? `${line} in ${game}` : line;
  return (all.length <= 140 ? all : line).slice(0, 140);
}

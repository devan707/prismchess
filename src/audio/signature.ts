/** Which of our own games has music of its own. A game not listed here plays the two
 *  tracks that every game shares: classic chess and what players make. */
export type SignatureTrack =
  | "castle-siege"
  | "the-knight-before-christmas"
  | "menagerie"
  | "grand-menagerie"
  | "house-of-mirrors"
  | "battle-of-the-knights"
  | "mini-chess"
  | "pawns-and-king";

/** Name and board size, because a player may call their own game the same. An online game
 *  only knows these two, so they are what both kinds go by. */
const OURS: Record<string, [track: SignatureTrack, rows: number, cols: number]> = {
  "castle siege": ["castle-siege", 10, 10],
  "the knight before christmas": ["the-knight-before-christmas", 8, 8],
  menagerie: ["menagerie", 8, 8],
  "grand menagerie": ["grand-menagerie", 12, 12],
  "house of mirrors": ["house-of-mirrors", 8, 8],
  "battle of the knights": ["battle-of-the-knights", 5, 5],
  "mini chess": ["mini-chess", 6, 6],
  "pawns & king": ["pawns-and-king", 8, 8],
};

export function signatureTrack(name: string, board: { rows: number; cols: number }): SignatureTrack | null {
  const key = name.trim().toLowerCase();
  if (!Object.hasOwn(OURS, key)) return null;
  const [track, rows, cols] = OURS[key];
  return board.rows === rows && board.cols === cols ? track : null;
}

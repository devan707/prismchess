import type { Win } from "../wins";
import rooms from "./rooms.js";
import throne from "./throne.js";

// Goes over a won game of the castle. Every number says which of the moves there were was made, 0 for a turn
// nobody could use. The sorcerer's moves have to be allowed, but not the ones he'd think of himself.
const ROOMS = ["the-locked-hall", "the-courtyard", "the-doorkeepers"], HALLS = ["the-throne-room", "the-roof"];

/** Whether it was won, or null for a quest that isn't in the castle. */
export function castleWon({ quest, level, moves }: Win): boolean | null {
  const room = ROOMS.indexOf(quest) + 1, hall = HALLS.indexOf(quest) + 1, as = level === "normal" ? "medium" : level;
  if (!room && !hall) return null;
  const C = room ? rooms() : throne();
  if (!C.LEVELS[as]) return false;
  if (room) C.room(room, as); else C.level(as, hall);
  const g = C.start(), over = () => (room ? g[C.OVER] : C.over(g));
  for (const [i, n] of moves.entries()) {
    if (over()) return false;
    const m = n ? C.moves(g)[n - 1] : null;
    if (n ? !m : room || i % 2 === 0) return false;
    C.play(g, m);
  }
  return over() > 0;
}

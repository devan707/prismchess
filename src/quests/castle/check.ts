import type { Win } from "../wins";
import rooms from "./rooms.js";
import throne from "./throne.js";

// Goes over a won game of the castle. Every number says which of the moves there were was made, 0 for a turn
// nobody could use. The sorcerer's moves have to be allowed, but not the ones he'd think of himself.
const ROOMS = ["the-locked-hall", "the-courtyard", "the-doorkeepers"], HALLS = ["the-throne-room", "the-roof"];

// The courtyard as it was until January 1, 2027. A win from then can still be waiting on a device.
const BEFORE: Record<string, object> = { easy: {}, medium: { every: 3, most: 4, rush: 3, yard: null }, hard: { every: 2, most: 5, rush: 4 } };

/** Whether it was won, or null for a quest that isn't in the castle. */
export function castleWon(win: Win): boolean | null {
  const won = played(win);
  return won === false && win.quest === "the-courtyard" ? played(win, true) : won;
}

function played({ quest, level, moves }: Win, before = false): boolean | null {
  const room = ROOMS.indexOf(quest) + 1, hall = HALLS.indexOf(quest) + 1, as = level === "normal" ? "medium" : level;
  if (!room && !hall) return null;
  const C = room ? rooms() : throne();
  if (!C.LEVELS[as]) return false;
  if (room) C.room(room, before ? { ...C.LEVELS[as], ...BEFORE[as], tall: true } : as); else C.level(as, hall);
  const g = C.start(), over = () => (room ? g[C.OVER] : C.over(g));
  for (const [i, n] of moves.entries()) {
    if (over()) return false;
    const m = n ? C.moves(g)[n - 1] : null;
    if (n ? !m : room || i % 2 === 0) return false;
    C.play(g, m);
  }
  return over() > 0;
}

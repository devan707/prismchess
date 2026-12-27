import { useSyncExternalStore } from "react";
import { BAR_ROOM, boardWidth } from "@/game/board";

/** The narrowest a card can be and still read well, with the space around it. */
const CARD = 260 + 40;

const watch = (heard: () => void) => {
  window.addEventListener("resize", heard);
  return () => window.removeEventListener("resize", heard);
};

/** Whether a card fits beside the board, as on a computer, with the board staying
 *  where it is and as large as it was. Never on a phone. */
export function useBeside({ rows, cols }: { rows: number; cols: number }, in3d = false) {
  return useSyncExternalStore(
    watch,
    () => {
      const { innerWidth: w, innerHeight: h } = window;
      if (h <= 500) return false;
      // The 3D picture needs a little more than a square, for the table around the board.
      const board = in3d ? (h - BAR_ROOM) * 1.15 : boardWidth(h, cols / rows);
      return (w - board) / 2 >= CARD;
    },
    () => false,
  );
}

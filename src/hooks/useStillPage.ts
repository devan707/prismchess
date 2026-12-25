import { useEffect } from "react";

/** Keeps the page itself from moving while `on`: a game fills the screen, and a finger that
 *  misses a piece shouldn't scroll it away. Sheets and lists still scroll. */
export function useStillPage(on: boolean) {
  useEffect(() => {
    if (!on) return;
    window.scrollTo(0, 0);
    const { classList } = document.documentElement;
    classList.add("still-page");
    return () => classList.remove("still-page");
  }, [on]);
}

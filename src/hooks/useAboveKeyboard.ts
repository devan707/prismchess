import { useEffect, useState } from "react";

/** A phone's keyboard lies over the page without telling it. How much of the bottom it
 *  covers, and how high what's left is, for something that has to stay above it. */
export function useAboveKeyboard(on: boolean): { bottom: number; height: number } | null {
  const [room, setRoom] = useState<{ bottom: number; height: number } | null>(null);
  useEffect(() => {
    const view = window.visualViewport;
    if (!on || !view) return;
    const look = () => {
      const bottom = Math.max(0, Math.round(window.innerHeight - view.height - view.offsetTop));
      // Less than this is only the browser's own bars moving, or the page zoomed a little.
      setRoom(bottom > 120 ? { bottom, height: Math.round(view.height) } : null);
    };
    look();
    view.addEventListener("resize", look);
    view.addEventListener("scroll", look);
    return () => { view.removeEventListener("resize", look); view.removeEventListener("scroll", look); setRoom(null); };
  }, [on]);
  return room;
}

import { useEffect, useRef } from "react";

/** While something is open over the page, the phone's back button closes it and
 *  stays on the page, as it would in an app. */
export function useBackCloses(open: boolean, close: () => void) {
  const shut = useRef(close);
  shut.current = close;
  useEffect(() => {
    if (!open) return;
    // All of this stays between us and the browser. The router would take the step back
    // for leaving the game, and ask about it.
    History.prototype.pushState.call(window.history, window.history.state, "");
    let gone = false;
    const back = (e: Event) => {
      e.stopImmediatePropagation();
      gone = true;
      shut.current();
    };
    window.addEventListener("popstate", back, { capture: true });
    return () => {
      window.removeEventListener("popstate", back, { capture: true });
      if (gone) return;
      window.addEventListener("popstate", (e) => e.stopImmediatePropagation(), { capture: true, once: true });
      window.history.back();
    };
  }, [open]);
}

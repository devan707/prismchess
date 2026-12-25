import { useEffect, useRef } from "react";

/** While something is open over the page, the phone's back button closes it and
 *  stays on the page, as it would in an app. */
export function useBackCloses(open: boolean, close: () => void) {
  const shut = useRef(close);
  shut.current = close;
  useEffect(() => {
    if (!open) return;
    // The same place once more, for the back button to use up. The router sees no change.
    History.prototype.pushState.call(window.history, window.history.state, "");
    let gone = false;
    const back = () => {
      gone = true;
      shut.current();
    };
    window.addEventListener("popstate", back);
    return () => {
      window.removeEventListener("popstate", back);
      if (!gone) window.history.back();
    };
  }, [open]);
}

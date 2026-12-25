import { useEffect, useRef } from "react";
import { openLayer } from "@/lib/back-layers";

/** While something is open over the page, the phone's back button closes it and
 *  stays on the page, as it would in an app. With several open, the newest goes first. */
export function useBackCloses(open: boolean, close: () => void) {
  const shut = useRef(close);
  shut.current = close;
  useEffect(() => (open ? openLayer(() => shut.current()) : undefined), [open]);
}

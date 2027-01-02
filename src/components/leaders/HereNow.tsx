import { useEffect } from "react";
import { countsHere } from "@/lib/leaders";
import { imHere } from "@/lib/leaders.functions";
import { HERE_EVERY_MS as EVERY } from "@/lib/maker-challenge";


/** Says every 2 minutes that somebody is here, while they can see the page. */
export function HereNow() {
  useEffect(() => {
    if (!countsHere(location.hostname)) return;
    let last = 0;
    const say = () => {
      if (document.hidden || Date.now() - last < EVERY - 1000) return;
      last = Date.now();
      imHere().catch(() => { /* the next one says it again */ });
    };
    const first = setTimeout(say, 5000), every = setInterval(say, EVERY);
    document.addEventListener("visibilitychange", say);
    return () => { clearTimeout(first); clearInterval(every); document.removeEventListener("visibilitychange", say); };
  }, []);
  return null;
}

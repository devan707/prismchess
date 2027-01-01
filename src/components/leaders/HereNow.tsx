import { useEffect } from "react";
import { countsHere } from "@/lib/leaders";
import { imHere } from "@/lib/leaders.functions";

const EVERY = 4 * 60_000;

/** Says every 4 minutes that somebody is here, while they can see the page. */
export function HereNow() {
  useEffect(() => {
    if (!countsHere(location.hostname)) return;
    let last = 0;
    const say = () => {
      if (document.hidden || Date.now() - last < EVERY - 1000) return;
      last = Date.now();
      imHere().catch(() => { /* only a number */ });
    };
    const first = setTimeout(say, 5000), every = setInterval(say, EVERY);
    document.addEventListener("visibilitychange", say);
    return () => { clearTimeout(first); clearInterval(every); document.removeEventListener("visibilitychange", say); };
  }, []);
  return null;
}

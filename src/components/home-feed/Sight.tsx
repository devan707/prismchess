import { useEffect, useRef, type ReactNode } from "react";
import { looked, noteSeen } from "@/lib/feed-seen";
import type { Entry } from "@/lib/home-feed";

/** On the screen for this long, it has been seen. Less is scrolling past. */
const SEEN_AFTER = 1500;

/** Watches one card: how long most of it is on the screen, and whether they do something with it. */
export function Sight({ entry, children }: { entry: Entry; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const what = useRef(entry);
  what.current = entry;
  const acted = useRef(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let since = 0, total = 0, inView = false, seen = false, timer = 0;
    const stop = () => {
      if (!since) return;
      total += performance.now() - since;
      since = 0;
      clearTimeout(timer);
    };
    const start = () => {
      if (since || !inView || document.hidden) return;
      since = performance.now();
      if (!seen) timer = window.setTimeout(() => { seen = true; noteSeen(what.current.id); }, Math.max(0, SEEN_AFTER - total));
    };
    const tell = () => {
      stop();
      if (!total && !acted.current) return;
      looked(what.current, total / 1000, acted.current);
      total = 0;
      acted.current = false;
    };
    const eye = new IntersectionObserver(([e]) => {
      if (!e) return;
      // Half of it, or half of the screen for one that's taller.
      const now = e.isIntersecting && e.intersectionRect.height >= 0.5 * Math.min(e.boundingClientRect.height, window.innerHeight);
      if (now === inView) return;
      inView = now;
      if (now) start(); else tell();
    }, { threshold: [0, 0.25, 0.5, 0.75] });
    const hidden = () => { if (document.hidden) tell(); else start(); };
    eye.observe(el);
    document.addEventListener("visibilitychange", hidden);
    return () => { eye.disconnect(); document.removeEventListener("visibilitychange", hidden); tell(); };
  }, []);
  const did = (e: React.MouseEvent) => {
    const at = e.target as Element;
    if (at.closest("a, button, .cursor-pointer") && !at.closest("[data-quiet]")) acted.current = true;
  };
  return <div ref={ref} onClickCapture={did}>{children}</div>;
}

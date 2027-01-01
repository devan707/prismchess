import { useCallback, useEffect, useMemo, useRef } from "react";

/** How long the page has to rest before a board opens, so a fast scroll opens none. The boards near
 *  the screen are set up already, so this is all the waiting there is. */
const REST = 200;
/** How near the middle a card has to come, and how far it may go before it closes, in screens. */
const NEAR = 0.24, FAR = 0.34;

const offMiddle = (el: Element) => {
  const { top, height } = el.getBoundingClientRect();
  return Math.abs(top + height / 2 - window.innerHeight / 2) / window.innerHeight;
};
const offScreen = (el: Element) => {
  const { top, bottom } = el.getBoundingClientRect();
  return bottom < 0 || top > window.innerHeight;
};

/** Which card is open. Each card asks for itself, so opening one doesn't draw the whole feed again. */
export interface OpenCard { is: (id: string) => boolean; watch: (told: () => void) => () => void }

/** Which one card's board is open: the one that came to rest in the middle, or the one somebody
 *  opened. With animations turned off only a tap opens one. `list` changes with what's on the page. */
export function useCentered(list: unknown) {
  const now = useRef<string | null>(null);
  const told = useRef(new Set<() => void>());
  const open = useMemo((): OpenCard => ({
    is: (id) => now.current === id,
    watch: (f) => { told.current.add(f); return () => { told.current.delete(f); }; },
  }), []);
  const cards = useRef(new Map<string, Element>());
  /** Closed by hand, until it leaves the middle. */
  const closed = useRef<string | null>(null);
  /** On its way to the middle after a tap. */
  const coming = useRef(false);
  const calm = useRef(false);
  const show = useCallback((id: string | null) => { if (now.current === id) return; now.current = id; told.current.forEach((f) => f()); }, []);

  useEffect(() => {
    const asked = window.matchMedia("(prefers-reduced-motion: reduce)");
    const read = () => { calm.current = asked.matches; };
    read();
    asked.addEventListener("change", read);
    let timer = 0;
    const rest = () => {
      coming.current = false;
      if (calm.current) return;
      const [best] = [...cards.current].map(([id, el]) => ({ id, off: offMiddle(el) })).sort((a, b) => a.off - b.off);
      if (best && best.off < NEAR && best.id !== closed.current) show(best.id);
    };
    const moved = () => {
      const away = (id: string | null) => {
        const el = id ? cards.current.get(id) : null;
        return !el || (calm.current ? offScreen(el) : offMiddle(el) > FAR);
      };
      if (now.current && !coming.current && away(now.current)) show(null);
      if (closed.current && away(closed.current)) closed.current = null;
      clearTimeout(timer);
      timer = window.setTimeout(rest, REST);
    };
    moved();
    window.addEventListener("scroll", moved, { passive: true });
    window.addEventListener("resize", moved);
    return () => {
      clearTimeout(timer);
      asked.removeEventListener("change", read);
      window.removeEventListener("scroll", moved);
      window.removeEventListener("resize", moved);
    };
  }, [list, show]);

  const put = useCallback((id: string, el: Element | null) => { if (el) cards.current.set(id, el); else cards.current.delete(id); }, []);
  const tryIt = useCallback((id: string) => {
    closed.current = null;
    coming.current = true;
    show(id);
    cards.current.get(id)?.scrollIntoView({ block: "center", behavior: calm.current ? "auto" : "smooth" });
  }, [show]);
  const close = useCallback((id: string) => { closed.current = id; show(null); }, [show]);
  return { open, put, tryIt, close };
}

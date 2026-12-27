import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";

/** Calls once, when it's about to come into view. */
export function useOnSight<T extends Element>(onSight: () => void, on = true) {
  const ref = useRef<T>(null);
  const tell = useRef(onSight);
  tell.current = onSight;
  useEffect(() => {
    const el = ref.current;
    if (!on || !el) return;
    const eye = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      eye.disconnect();
      tell.current();
    }, { rootMargin: "500px 0px" });
    eye.observe(el);
    return () => eye.disconnect();
  }, [on]);
  return ref;
}

/** Keeps the room for something heavy, such as a board, and draws it once someone gets near. */
export function OnSight({ shape, children }: { shape?: CSSProperties; children: ReactNode }) {
  const [near, setNear] = useState(false);
  const ref = useOnSight<HTMLDivElement>(() => setNear(true));
  return near ? children : <Room ref={ref} shape={shape} />;
}

/** The empty place of a board. */
export function Room({ ref, shape }: { ref?: React.Ref<HTMLDivElement>; shape?: CSSProperties }) {
  return <div ref={ref} role="status" aria-label="Loading" style={shape} className="w-full animate-pulse rounded-md border bg-muted/40 motion-reduce:animate-none" />;
}
/** As tall as the board will be, with the line under it. */
export const boardRoom = (rows: number, cols: number): CSSProperties => ({ aspectRatio: `${cols} / ${rows}`, marginBottom: "3rem" });

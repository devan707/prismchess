import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { Expand, Minus, Plus } from '@/components/icons';
import { cn } from '@/lib/utils';
import { FIT, wheelZoom, zoomAt, type BoardView } from './board-view';

/** View gestures are isolated from placing, cutting and marking squares. */
export function BoardViewport({ children, sizeControl, viewportClassName = "", beside }: { /** Its buttons in a column at its side, which leaves the height to the board. */ beside?: boolean; children: ReactNode; sizeControl?: ReactNode; viewportClassName?:string }) {
  const ref = useRef<HTMLDivElement>(null), live = useRef<BoardView>(FIT);
  const [view, setView] = useState(FIT), [hand, setHand] = useState(false);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const put = (v: BoardView) => { live.current = v; setView(v); };
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const wheel = (e: WheelEvent) => {
      if (!e.ctrlKey && !hand) return;
      e.preventDefault();
      const b = el.getBoundingClientRect();
      put(wheelZoom(live.current, e.deltaY, e.deltaMode, e.clientX - b.left, e.clientY - b.top));
    };
    el.addEventListener('wheel', wheel, { passive: false });
    return () => el.removeEventListener('wheel', wheel);
  }, [hand]);
  const center = (by: number) => {
    const b = ref.current?.getBoundingClientRect();
    if (b) put(zoomAt(live.current, live.current.zoom * by, b.width / 2, b.height / 2));
  };
  const key = beside ? "h-10 w-11 px-0" : "h-11 w-11 px-0";
  return <div className={beside ? "flex items-start justify-center gap-2" : "space-y-1.5"}>
    <div ref={ref} data-testid="board-viewport" title="Pinch to zoom. Hold Ctrl while scrolling, or turn on Move view to pan and scroll-zoom." className={`relative overflow-hidden rounded-lg ${viewportClassName}`} style={{ touchAction: hand ? 'none' : 'pan-y' }}
      onPointerDownCapture={e => {
        pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
        if (hand || pointers.current.size > 1) { e.preventDefault(); e.stopPropagation(); e.currentTarget.setPointerCapture(e.pointerId); }
      }}
      onPointerMoveCapture={e => {
        const old = pointers.current.get(e.pointerId); if (!old) return;
        if (hand || pointers.current.size > 1) {
          e.preventDefault(); e.stopPropagation();
          const other = [...pointers.current.entries()].find(([id]) => id !== e.pointerId)?.[1];
          if (other) {
            const before = Math.hypot(old.x - other.x, old.y - other.y), after = Math.hypot(e.clientX - other.x, e.clientY - other.y);
            const b = e.currentTarget.getBoundingClientRect();
            if (before > 0) put(zoomAt(live.current, live.current.zoom * after / before, (old.x + other.x) / 2 - b.left, (old.y + other.y) / 2 - b.top));
          } else put({ ...live.current, x: live.current.x + e.clientX - old.x, y: live.current.y + e.clientY - old.y });
        }
        pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
      }}
      onPointerUpCapture={e => { pointers.current.delete(e.pointerId); if (hand) { e.preventDefault(); e.stopPropagation(); } }}
      onPointerCancel={e => pointers.current.delete(e.pointerId)}
      onClickCapture={e => { if (hand) { e.preventDefault(); e.stopPropagation(); } }}>
      <div style={{ transform: `translate(${view.x}px,${view.y}px) scale(${view.zoom})`, transformOrigin: '0 0' }}>{children}</div>
    </div>
    <div className={cn("flex items-center gap-1", beside ? "shrink-0 flex-col" : "flex-wrap justify-center")} role="group" aria-label="Board view">
      <Button type="button" variant="outline" className={key} aria-label="Zoom in" title="Zoom in" disabled={view.zoom >= 6} onClick={() => center(1.25)}><Plus /></Button>
      <Button type="button" variant="outline" className={key} aria-label="Zoom out" title="Zoom out" disabled={view.zoom <= .5} onClick={() => center(1/1.25)}><Minus /></Button>
      <Button type="button" variant="outline" className={cn(key, "text-xs")} aria-label={`Show the whole board. Now ${Math.round(view.zoom * 100)}%`} title="Show the whole board" onClick={() => put(FIT)}>{view.zoom === 1 ? "Fit" : `${Math.round(view.zoom * 100)}%`}</Button>
      <Button type="button" variant={hand ? "secondary" : "outline"} className={key} aria-label="Move view" title="Move the view around" aria-pressed={hand} onClick={() => setHand(!hand)}><Expand className="rotate-45" /></Button>{sizeControl}
    </div>
  </div>;
}

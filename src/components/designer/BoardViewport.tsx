import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { FIT, wheelZoom, zoomAt, type BoardView } from './board-view';

/** View gestures are isolated from placing, cutting and marking squares. */
export function BoardViewport({ children, sizeControl, viewportClassName = "" }: { children: ReactNode; sizeControl?: ReactNode; viewportClassName?:string }) {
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
  return <div className="space-y-1.5">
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
    <div className="flex flex-wrap items-center justify-center gap-1" role="group" aria-label="Board view">
      <Button type="button" variant="outline" className="h-11 w-11 px-0" aria-label="Zoom out" disabled={view.zoom <= .5} onClick={() => center(1/1.25)}>−</Button>
      <span className="min-w-12 text-center text-xs tabular-nums" role="status">{Math.round(view.zoom * 100)}%</span>
      <Button type="button" variant="outline" className="h-11 w-11 px-0" aria-label="Zoom in" disabled={view.zoom >= 6} onClick={() => center(1.25)}>+</Button>
      <Button type="button" variant="ghost" className="h-11 px-2" onClick={() => put(FIT)}>Fit</Button>
      <Button type="button" variant={hand ? 'secondary' : 'ghost'} className="h-11 px-2 text-xs" aria-pressed={hand} onClick={() => setHand(!hand)}>Move view</Button>{sizeControl}
    </div>
  </div>;
}

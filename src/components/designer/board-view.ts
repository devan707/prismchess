export interface BoardView { zoom: number; x: number; y: number }
export const FIT: BoardView = { zoom: 1, x: 0, y: 0 };
/** Keep the point under the pointer fixed while changing magnification. */
export function zoomAt(v: BoardView, zoom: number, x: number, y: number): BoardView {
  const z = Math.max(0.5, Math.min(6, zoom)), k = z / v.zoom;
  return { zoom: z, x: x - (x - v.x) * k, y: y - (y - v.y) * k };
}
export function wheelZoom(v: BoardView, delta: number, mode: number, x: number, y: number) {
  return zoomAt(v, v.zoom * Math.exp(-delta * (mode === 1 ? 16 : mode === 2 ? 100 : 1) * 0.0015), x, y);
}

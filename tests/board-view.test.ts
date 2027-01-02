import { expect, test } from 'bun:test';
import { FIT, zoomAt, wheelZoom } from '../src/components/designer/board-view';
test('zoom keeps the square under the pointer fixed', () => {
  const v = zoomAt(FIT, 2, 100, 80);
  expect(v).toEqual({ zoom: 2, x: -100, y: -80 });
  expect((100-v.x)/v.zoom).toBe(100);
});
test('small trackpad deltas do not jump to maximum zoom', () => {
  expect(wheelZoom(FIT, -1, 0, 100, 80).zoom).toBeLessThan(1.01);
  expect(zoomAt(FIT, 999, 0, 0).zoom).toBe(6);
});

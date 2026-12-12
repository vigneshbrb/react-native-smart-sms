import {snapZoom, stepZoom, zoomed, ZOOM_STEPS} from '../src/util/zoom';

test('snaps to the nearest step within 0.8x-2x', () => {
  expect(snapZoom(0.1)).toBe(0.8);
  expect(snapZoom(5)).toBe(2);
  expect(snapZoom(1.2)).toBe(1.25);
  expect(ZOOM_STEPS).toContain(1);
});

test('steps stop at the ends', () => {
  expect(stepZoom(1, 1)).toBe(1.1);
  expect(stepZoom(1, -1)).toBe(0.9);
  expect(stepZoom(2, 1)).toBe(2);
  expect(stepZoom(0.8, -1)).toBe(0.8);
});

test('zoomed scales size and line height, and is a no-op at 1', () => {
  const s = {fontSize: 16, lineHeight: 24};
  expect(zoomed(s, 1)).toBe(s);
  expect(zoomed(s, 1.5)).toEqual({fontSize: 24, lineHeight: 36});
});

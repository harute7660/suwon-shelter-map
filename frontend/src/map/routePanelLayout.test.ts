import { describe, expect, it } from 'vitest';
import { layoutRoutePanels } from './routePanelLayout';

type Box = { x: number; y: number; width: number; height: number };

const phone = { width: 360, height: 640 };
const endpoint = (x: number, y: number): Box => ({ x, y, width: 86, height: 44 });

function overlap(a: Box, b: Box) {
  return a.x < b.x + b.width && b.x < a.x + a.width
    && a.y < b.y + b.height && b.y < a.y + a.height;
}

function displayedBoxes(points: Box[], obstacles: Box[] = []) {
  return layoutRoutePanels(points, phone, obstacles).map((position, index) => {
    expect(position).not.toBeNull();
    return { ...points[index], ...position! };
  });
}

describe('walking comparison label placement', () => {
  it('keeps all three panels readable near the edges of a phone map', () => {
    const boxes = displayedBoxes([endpoint(3, 3), endpoint(357, 3), endpoint(357, 637)]);
    for (const box of boxes) {
      expect(box.x).toBeGreaterThanOrEqual(0);
      expect(box.y).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width).toBeLessThanOrEqual(phone.width);
      expect(box.y + box.height).toBeLessThanOrEqual(phone.height);
    }
  });

  it.each([[150, 280], [4, 4], [356, 636]])('separates three walking routes ending at the same doorway at (%i,%i)', (x, y) => {
    const points = [endpoint(x, y), endpoint(x, y), endpoint(x, y)];
    const boxes = displayedBoxes(points);
    for (let i = 0; i < boxes.length; i++) {
      for (const other of boxes.slice(i + 1)) expect(overlap(boxes[i], other)).toBe(false);
    }
  });

  it('avoids the map controls when the opposite side of the endpoint is clear', () => {
    const controlRail = { x: 265, y: 0, width: 95, height: phone.height };
    const [box] = displayedBoxes([endpoint(252, 256)], [controlRail]);
    expect(overlap(box, controlRail)).toBe(false);
  });

  it('hides offscreen endpoints without shifting the indexes of visible routes', () => {
    const placements = layoutRoutePanels([endpoint(-400, 50), endpoint(120, 320), endpoint(650, 150)], phone);
    expect(placements).toEqual([null, expect.objectContaining({ x: expect.any(Number), y: expect.any(Number) }), null]);
    expect(layoutRoutePanels([], phone)).toEqual([]);
  });
});

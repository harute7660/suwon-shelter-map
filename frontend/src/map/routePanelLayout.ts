type Point = { x: number; y: number };
type Size = { width: number; height: number };
type Box = Point & Size;

function overlap(a: Box, b: Box) {
  const width = Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x);
  const height = Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y);
  return Math.max(0, width) * Math.max(0, height);
}

function expand(box: Box, margin: number): Box {
  return { x: box.x - margin, y: box.y - margin, width: box.width + margin * 2, height: box.height + margin * 2 };
}

/** Place a maximum of three cards beside their projected endpoints, in server rank order. */
export function layoutRoutePanels(points: Box[], viewport: Size, obstacles: Box[] = []): (Point | null)[] {
  const reserved = obstacles.map(box => expand(box, 3));
  const pins = points.map(({ x, y }) => ({ x: x - 6, y: y - 6, width: 12, height: 12 }));
  return points.map(({ x, y, width, height }) => {
    if (x < 0 || y < 0 || x > viewport.width || y > viewport.height) return null;
    const gap = 12;
    const above = y - height - gap, below = y + gap;
    const left = x - width - gap, right = x + gap;
    const center = x - width / 2, middle = y - height / 2;
    const candidates = [[right, middle], [left, middle], [center, above], [center, below],
      [right, above], [left, above], [right, below], [left, below]];
    // Stagger even coincident destinations near a screen corner instead of covering one card with another.
    const startY = Math.max(4, Math.min(middle, viewport.height - height - 4));
    for (const offset of [height + 6, -height - 6, 2 * height + 12, -2 * height - 12]) {
      candidates.push([right, startY + offset], [left, startY + offset]);
    }
    let best = { x: 0, y: 0, width, height };
    let bestScore = Infinity;
    for (const [cx, cy] of candidates) {
      const box = { x: Math.max(4, Math.min(cx, viewport.width - width - 4)),
        y: Math.max(4, Math.min(cy, viewport.height - height - 4)), width, height };
      const covered = reserved.reduce((total, other) => total + overlap(box, other), 0);
      const coveredPins = pins.reduce((total, pin) => total + overlap(box, pin), 0);
      const dx = Math.max(box.x - x, x - box.x - width, 0);
      const dy = Math.max(box.y - y, y - box.y - height, 0);
      const score = covered * 1000 + coveredPins * 10 + Math.hypot(dx, dy);
      if (score < bestScore) { best = box; bestScore = score; }
    }
    reserved.push(expand(best, 4));
    return { x: best.x, y: best.y };
  });
}

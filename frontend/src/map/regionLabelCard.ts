/** Translucent label backing; MapLibre still handles text and collision placement. */
export function regionLabelCard() {
  const width = 32, height = 32, radius = 10;
  const data = new Uint8Array(width * height * 4);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const dx = Math.max(radius - x, x - (width - 1 - radius), 0);
    const dy = Math.max(radius - y, y - (height - 1 - radius), 0);
    if (dx * dx + dy * dy > radius * radius) continue;
    const index = (y * width + x) * 4;
    const edge = x < 1 || y < 1 || x >= width - 1 || y >= height - 1
      || dx * dx + dy * dy > (radius - 1) * (radius - 1);
    data.set(edge ? [101, 120, 128, 180] : [28, 41, 47, 230], index);
  }
  return { width, height, data };
}

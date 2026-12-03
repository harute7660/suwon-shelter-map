import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { GUIDES } from './content';

it.each(GUIDES)('$title has two captioned, distinct local WebP illustrations', guide => {
  expect(guide.examples).toHaveLength(2);
  expect(new Set(guide.examples.map(example => example.caption)).size).toBe(2);
  const panels = guide.examples.map(({ caption, alt }, index) => {
    expect(caption.trim().length).toBeGreaterThan(0);
    expect(alt.trim().length).toBeGreaterThan(0);
    const file = new URL(`../../../public/images/preparedness/examples/${guide.id}-${index + 1}.webp`, import.meta.url);
    const image = readFileSync(file);
    expect(image.toString('ascii', 0, 4)).toBe('RIFF');
    expect(image.toString('ascii', 8, 12)).toBe('WEBP');
    return image;
  });
  expect(panels[0].equals(panels[1])).toBe(false);
});

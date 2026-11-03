import type { Point, Shelter } from '../shared/types';

export const REGION_DETAIL_ZOOM = 8;
export type ShelterRegion = { name: string; count: number; center: Point };

// Keep source address names, including renamed regions. Do not infer a province
// from a spatial cluster: nearby shelters can belong to different provinces.
export function groupSheltersByRegion(shelters: Shelter[]): ShelterRegion[] {
  const groups = new Map<string, ShelterRegion>();
  for (const shelter of shelters) {
    const prefix = shelter.address.trim().split(/\s+/u)[0];
    const name = /(?:특별자치시|특별자치도|특별시|광역시|도)$/u.test(prefix) ? prefix : '지역 미확인';
    let group = groups.get(name);
    if (!group) {
      group = { name, count: 0, center: { longitude: 0, latitude: 0 } };
      groups.set(name, group);
    }
    group.count += 1;
    group.center.longitude += shelter.location.longitude;
    group.center.latitude += shelter.location.latitude;
  }
  return [...groups.values()].map(group => ({ ...group, center: {
    longitude: group.center.longitude / group.count,
    latitude: group.center.latitude / group.count,
  } }));
}

export type RegionAnchor = { region: ShelterRegion; x: number; y: number };
export type RegionLabel = RegionAnchor & { left: number; top: number; width: number; height: number };

export function layoutRegionLabels(anchors: RegionAnchor[], width: number, height: number): RegionLabel[] {
  const cardWidth = width < 500 ? 112 : 124;
  const cardHeight = 44;
  const left = 12, top = 76, right = width - cardWidth - 12, bottom = height - cardHeight - 76;
  const placed: RegionLabel[] = [];
  const fits = (x: number, y: number) => !(x + cardWidth > width - 54 && y < 160)
    && !placed.some(p => x < p.left + p.width + 6 && x + cardWidth + 6 > p.left
      && y < p.top + p.height + 6 && y + cardHeight + 6 > p.top);
  const separation = (a: RegionAnchor) => Math.min(...anchors.filter(b => b !== a)
    .map(b => (a.x - b.x) ** 2 + (a.y - b.y) ** 2));
  // Reserve space for isolated regions (e.g. Jeju) before crowded metro areas.
  const ordered = [...anchors].sort((a, b) => separation(b) - separation(a) || a.y - b.y);
  for (const anchor of ordered) {
    const desiredX = anchor.x - cardWidth / 2, desiredY = anchor.y - cardHeight / 2;
    let best: { x: number; y: number; score: number } | undefined;
    const consider = (x: number, y: number) => {
      x = Math.max(left, Math.min(right, x));
      y = Math.max(top, Math.min(bottom, y));
      const score = (x - desiredX) ** 2 + 9 * (y - desiredY) ** 2;
      if ((!best || score < best.score) && fits(x, y)) best = { x, y, score };
    };
    consider(desiredX, desiredY);
    // A small screen-space search keeps neighbouring metro labels separate.
    for (let x = left; x <= right; x += 12) {
      for (let y = top; y <= bottom; y += 10) consider(x, y);
    }
    if (best) placed.push({ ...anchor, left: best.x, top: best.y, width: cardWidth, height: cardHeight });
  }
  // If free placement fragments a narrow viewport, repack all labels into
  // non-overlapping slots instead of silently losing a region.
  if (placed.length < anchors.length) {
    const slots: { left: number; top: number }[] = [];
    for (let x = left; x <= right; x += cardWidth + 8) {
      for (let y = top; y <= bottom; y += cardHeight + 8) {
        if (!(x + cardWidth > width - 54 && y < 160)) slots.push({ left: x, top: y });
      }
    }
    if (slots.length >= anchors.length) {
      // Preserve north-to-south order when a compact grid is needed.
      slots.sort((a, b) => a.top - b.top || a.left - b.left);
      return [...anchors].sort((a, b) => a.y - b.y || a.x - b.x)
        .map((anchor, i) => ({ ...anchor, ...slots[i], width: cardWidth, height: cardHeight }));
    }
  }
  return placed;
}

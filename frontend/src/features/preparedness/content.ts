import { CIVILIAN_GUIDES, GUIDE_CATEGORIES, GUIDE_SOURCES } from './civilianGuides';
import { BAG_SOURCES } from './evacuationBag';
import { DISPLACEMENT_GUIDES, DISPLACEMENT_SOURCES } from './displacementGuides';
import { HOUSEHOLD_GUIDES, HOUSEHOLD_SOURCES } from './householdGuides';

export type { Guide } from './civilianGuides';
export const GUIDES = [...CIVILIAN_GUIDES, ...DISPLACEMENT_GUIDES, ...HOUSEHOLD_GUIDES];
export const GUIDE_GROUPS = GUIDE_CATEGORIES.map(category => ({
  category,
  entries: GUIDES.filter(guide => guide.category === category),
}));
export { BAG_GROUPS, BAG_ITEMS, BAG_PLANNING, type BagItem } from './evacuationBag';

export const SOURCES = {
  civil: { label: '국민안전24 · 비상사태 행동요령', url: 'https://www.safekorea.go.kr/safekorea-kor/acts/nacts/action-guide.do?category=stateOfEmergency&menuSn=4' },
  supplies: { label: '국민안전24 · 비상대비 물자', url: 'https://safekorea.go.kr/safekorea-kor/acts/nacts/action-guide.do?category=preparationEmcSuply&menuSn=4' },
  kit: { label: '미시간주 · 비상용품 체크리스트', url: 'https://www.michigan.gov/miready/plan-ahead/emergency-preparedness-kit-checklist' },
  health: { label: 'CDC · 개인별 비상 준비물', url: 'https://www.cdc.gov/prepare-your-health/take-action/personal-needs.html' },
  ...GUIDE_SOURCES,
  ...BAG_SOURCES,
  ...DISPLACEMENT_SOURCES,
  ...HOUSEHOLD_SOURCES,
} as const;
export type SourceId = keyof typeof SOURCES;

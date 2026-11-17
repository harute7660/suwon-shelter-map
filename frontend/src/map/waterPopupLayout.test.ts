import { expect, it } from 'vitest';
import { nearbyCameraPadding } from './nearbyCamera';
import { waterPopupLayout } from './waterPopupLayout';

it('keeps a selected popup between controls and the collapsed list on a 360px phone', () => {
  const layout = waterPopupLayout(360, 550, 305, 475);
  const pinY = (layout.padding.top + 550 - layout.padding.bottom) / 2 + layout.offset[1];
  const popupTop = pinY - 32 - 10 - 20 - layout.maxContentHeight!;
  expect(popupTop).toBeGreaterThanOrEqual(305 + 8);
  expect(pinY).toBeLessThan(475 - 8);
  expect(layout.maxContentHeight).toBeGreaterThan(40);
  expect(layout.maxContentHeight).toBeLessThan(150);
});

it('leaves clearance for popup chrome above the short-phone map strip', () => {
  const layout = waterPopupLayout(360, 550, 291.33, 473.67);
  const pinY = (layout.padding.top + 550 - layout.padding.bottom) / 2 + layout.offset[1];
  const popupTopWithFrame = pinY - 32 - 10 - 40 - layout.maxContentHeight!;
  expect(popupTopWithFrame).toBeGreaterThanOrEqual(291.33 + 8);
});

it('adapts to controls changing height and retains the desktop camera settings', () => {
  const shortControls = waterPopupLayout(390, 650, 250, 580);
  const tallControls = waterPopupLayout(390, 650, 350, 580);
  expect(tallControls.maxContentHeight).toBeLessThan(shortControls.maxContentHeight!);
  const desktop = waterPopupLayout(1200, 800, 350, 750);
  expect(desktop.padding).toEqual(nearbyCameraPadding(1200));
  expect(desktop.offset).toEqual([0, 0]);
  expect(desktop.maxContentHeight).toBeUndefined();
});

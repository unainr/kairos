import test from 'node:test';
import assert from 'node:assert/strict';
import {
  clampOptionIndex,
  computeCamera,
  computeLayout,
  formatCurrency,
  inOutCubic,
  inOutQuart,
  interpLogRadius,
  outCubic,
  tickerEase,
  wheelLandingAngle,
  wipeEase,
} from './configurator-math';
import {
  COLOUR_CIRCLE_TABLE,
  INTERIOR_DISC_TABLE,
  MATERIAL_CIRCLE_TABLE,
} from './configurator-tables';

test('easing functions start at 0, end at 1, and stay bounded', () => {
  for (const fn of [outCubic, inOutCubic, inOutQuart, tickerEase, wipeEase]) {
    assert.equal(fn(0), 0);
    assert.equal(fn(1), 1);
    const mid = fn(0.5);
    assert.ok(mid > 0 && mid < 1, `Expected 0 < mid < 1, got ${mid}`);
  }
});

test('log-space radius interpolation matches endpoints and geometric midpoints', () => {
  assert.ok(Math.abs(interpLogRadius(COLOUR_CIRCLE_TABLE, 0) - 15) < 1e-6);
  assert.ok(Math.abs(interpLogRadius(COLOUR_CIRCLE_TABLE, 0.25) - 64) < 1e-6);
  assert.ok(Math.abs(interpLogRadius(COLOUR_CIRCLE_TABLE, 0.53) - 316) < 1e-6);

  const expectedMid = Math.sqrt(15 * 64);
  assert.ok(Math.abs(interpLogRadius(COLOUR_CIRCLE_TABLE, 0.125) - expectedMid) < 1e-6);

  assert.ok(Math.abs(interpLogRadius(INTERIOR_DISC_TABLE, 0.65) - 330) < 1e-6);
  assert.ok(Math.abs(interpLogRadius(MATERIAL_CIRCLE_TABLE, 0) - 2.6) < 1e-6);
  assert.ok(Math.abs(interpLogRadius(MATERIAL_CIRCLE_TABLE, 0.99) - 350) < 1e-6);
});

test('wheel landing spin goes counter-clockwise ~152 deg over 3.2s', () => {
  assert.equal(wheelLandingAngle(0), 0);
  const endAngle = wheelLandingAngle(3.2);
  assert.ok(Math.abs(endAngle - -152) < 1e-6, `Expected -152, got ${endAngle}`);
});

test('camera zoom lands wheel hub exactly on target x and keeps ground pinned', () => {
  const layout = computeLayout(1440, 900, 100);
  const camUnzoomed = computeCamera(layout, 0, 0);
  assert.ok(Math.abs(camUnzoomed.liveHubX - layout.rightHubX) < 1e-6);
  assert.ok(Math.abs(camUnzoomed.liveHubY - layout.hubY) < 1e-6);

  const camZoomed = computeCamera(layout, 1, 0);
  assert.ok(Math.abs(camZoomed.s - 2.23) < 1e-6);
  assert.ok(
    Math.abs(camZoomed.liveHubX - layout.targetHubX) < 1e-6,
    `Expected ${layout.targetHubX}, got ${camZoomed.liveHubX}`
  );
  const groundAtZoom = camZoomed.oy + camZoomed.s * (layout.oy - camZoomed.oy);
  assert.ok(Math.abs(groundAtZoom - layout.oy) < 1e-6);
});

test('layout adapts correctly across desktop, tablet, and mobile breakpoints', () => {
  const desktop = computeLayout(1440, 900, 100);
  const tablet = computeLayout(768, 1024, 108);
  const mobile = computeLayout(390, 844, 96);

  assert.equal(desktop.tab, false);
  assert.equal(desktop.mob, false);
  assert.equal(desktop.tickerSpacing, 242);

  assert.equal(tablet.tab, true);
  assert.equal(tablet.mob, false);
  assert.equal(tablet.targetHubX, 768 * 0.5);

  assert.equal(mobile.tab, true);
  assert.equal(mobile.mob, true);
  assert.equal(mobile.tickerSpacing, 130);
});

test('option clamping never wraps around and currency formats cleanly', () => {
  assert.equal(clampOptionIndex(0, -1, 4), 0);
  assert.equal(clampOptionIndex(3, 1, 4), 3);
  assert.equal(clampOptionIndex(1, 1, 4), 2);
  assert.equal(formatCurrency(214000), '$ 214,000');
  assert.equal(formatCurrency(223600), '$ 223,600');
});

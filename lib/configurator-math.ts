import { WIPE_TABLE } from './configurator-tables';

// Source geometry of 1376x768 kairos_side_profile & kairos_top_view
export const SIDE_SRC_W = 1376;
export const SIDE_SRC_H = 768;
export const SIDE_CAR_W = 1207;
export const SIDE_CAR_H = 346;
export const SIDE_CAR_CX = 691.5;
export const SIDE_CAR_CY = 418;
export const SIDE_WHEEL_BOTTOM_Y = 591;
export const SIDE_LEFT_HUB_X = 336;
export const SIDE_RIGHT_HUB_X = 1080;
export const SIDE_HUB_Y = 496;
export const SIDE_RIM_RADIUS = 76;
export const SIDE_DISC_RADIUS = 95;

export function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

export function outCubic(t: number): number {
  const u = clamp(t, 0, 1);
  return 1 - Math.pow(1 - u, 3);
}

export function inOutCubic(t: number): number {
  const u = clamp(t, 0, 1);
  return u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;
}

export function inOutQuart(t: number): number {
  const u = clamp(t, 0, 1);
  return u < 0.5 ? 8 * u * u * u * u : 1 - Math.pow(-2 * u + 2, 4) / 2;
}

export function cubicBezier(x1: number, y1: number, x2: number, y2: number, t: number): number {
  const u = clamp(t, 0, 1);
  if (u === 0 || u === 1) return u;
  let s = u;
  for (let i = 0; i < 6; i++) {
    const inv = 1 - s;
    const x = 3 * inv * inv * s * x1 + 3 * inv * s * s * x2 + s * s * s;
    const dx =
      3 * inv * inv * x1 + 6 * inv * s * (x2 - x1) + 3 * s * s * (1 - x2);
    if (Math.abs(dx) < 1e-6) break;
    s = clamp(s - (x - u) / dx, 0, 1);
  }
  const inv = 1 - s;
  return 3 * inv * inv * s * y1 + 3 * inv * s * s * y2 + s * s * s;
}

export function tickerEase(t: number): number {
  return cubicBezier(0.6, 0, 0.2, 1, t);
}

export function interpLinearTable(table: Array<[number, number]>, x: number): number {
  if (x <= table[0][0]) return table[0][1];
  const last = table[table.length - 1];
  if (x >= last[0]) return last[1];
  for (let i = 0; i < table.length - 1; i++) {
    const [x0, y0] = table[i];
    const [x1, y1] = table[i + 1];
    if (x >= x0 && x <= x1) {
      const f = (x - x0) / (x1 - x0);
      return y0 + (y1 - y0) * f;
    }
  }
  return last[1];
}

export function wipeEase(t: number): number {
  return interpLinearTable(WIPE_TABLE, clamp(t, 0, 1));
}

export function interpLogRadius(table: Array<[number, number]>, timeSec: number): number {
  if (timeSec <= table[0][0]) return table[0][1];
  const last = table[table.length - 1];
  if (timeSec >= last[0]) return last[1];
  for (let i = 0; i < table.length - 1; i++) {
    const [t0, r0] = table[i];
    const [t1, r1] = table[i + 1];
    if (timeSec >= t0 && timeSec <= t1) {
      const f = (timeSec - t0) / (t1 - t0);
      const lr0 = Math.log(r0);
      const lr1 = Math.log(r1);
      return Math.exp(lr0 + (lr1 - lr0) * f);
    }
  }
  return last[1];
}

export function wheelLandingAngle(tSec: number): number {
  const t = clamp(tSec, 0, 3.2);
  if (t <= 0) return 0;
  if (t < 0.3) {
    return -(95 * t * t) / 0.6;
  }
  const dt = t - 0.3;
  return -(14.25 + 95 * dt - (95 * dt * dt) / 5.8);
}

export function formatCurrency(amount: number): string {
  return `$ ${amount.toLocaleString('en-US')}`;
}

export interface LayoutMetrics {
  vw: number;
  vh: number;
  mob: boolean;
  tab: boolean;
  hdr: number;
  // Side car
  carW: number;
  k: number;
  cy: number;
  boxLeft: number;
  boxTop: number;
  boxWidth: number;
  boxHeight: number;
  leftHubX: number;
  rightHubX: number;
  hubY: number;
  rimRadius: number;
  discRadius: number;
  // Ground & camera anchor
  oy: number;
  ox: number;
  targetHubX: number;
  // Ticker
  tickerTop: number;
  tickerSpacing: number;
  // Wheel cards
  wheelCardsTop: number;
  // Summary
  sumCarW: number;
  sumCx: number;
  sumCy: number;
  topBoxW: number;
  topBoxH: number;
  topBoxLeft: number;
  topBoxTop: number;
  specsWidth: number;
  specsRight: number;
  specsTop: number;
  specsCentered: boolean;
  slidePx: number;
}

export function computeLayout(vw: number, vh: number, hdr: number): LayoutMetrics {
  const mob = vw <= 600;
  const tab = vw <= 1100;

  const avail = (mob ? 0.36 : tab ? 0.34 : 0.42) * vh;
  const rawCarW = (mob ? 0.94 : tab ? 0.8 : 0.56) * vw;
  const carW = Math.min(rawCarW, (avail * SIDE_CAR_W) / SIDE_CAR_H);
  const k = carW / SIDE_CAR_W;

  const cy = mob
    ? hdr + 0.38 * (vh - hdr)
    : tab
      ? hdr + 0.43 * (vh - hdr)
      : 0.46 * vh;

  const boxLeft = vw / 2 - SIDE_CAR_CX * k;
  const boxTop = cy - SIDE_CAR_CY * k;
  const boxWidth = SIDE_SRC_W * k;
  const boxHeight = SIDE_SRC_H * k;

  const leftHubX = boxLeft + SIDE_LEFT_HUB_X * k;
  const rightHubX = boxLeft + SIDE_RIGHT_HUB_X * k;
  const hubY = boxTop + SIDE_HUB_Y * k;
  const rimRadius = SIDE_RIM_RADIUS * k;
  const discRadius = SIDE_DISC_RADIUS * k;

  const oy = boxTop + SIDE_WHEEL_BOTTOM_Y * k;
  const targetHubX = (tab ? 0.5 : 0.36) * vw;
  const ox = (2.23 * rightHubX - targetHubX) / 1.23;

  const rawTickerTop = mob
    ? oy + 60
    : tab
      ? oy + 70
      : vh * 0.57 + Math.max(0, oy - 0.57 * vh) + 40;
  const tickerTop = Math.min(rawTickerTop, vh - (mob ? 110 : 130));
  const tickerSpacing = mob ? 130 : 242;

  const wheelCardsTop = Math.max(hdr + 20, 0.5 * vh - 176);

  // Summary layout (Redesigned Atelier Split)
  let sumCarW: number;
  let sumCx: number;
  let sumCy: number;
  if (!tab) {
    sumCarW = 0.42 * vw;
    sumCx = 0.285 * vw;
    sumCy = 0.49 * vh;
  } else if (!mob) {
    sumCarW = Math.min(0.68 * vw, (vh - hdr) * 0.85);
    sumCx = 0.5 * vw;
    sumCy = hdr + 0.21 * (vh - hdr) + 8;
  } else {
    sumCarW = 0.86 * vw;
    sumCx = 0.5 * vw;
    sumCy = hdr + 0.17 * (vh - hdr);
  }

  // Top car occupies ~1039/1376 of top image width
  const topBoxW = sumCarW / (1039 / 1376);
  const topBoxH = (topBoxW * 768) / 1376;
  const topBoxLeft = sumCx - 0.5 * topBoxW;
  const topBoxTop = sumCy - 0.5 * topBoxH;

  let specsWidth: number;
  let specsRight: number;
  let specsTop: number;
  let specsCentered: boolean;
  if (!tab) {
    specsWidth = Math.min(540, 0.41 * vw);
    specsRight = 0.045 * vw;
    specsTop = hdr + 0.5 * (vh - hdr);
    specsCentered = false;
  } else {
    specsWidth = Math.min(640, vw - (mob ? 32 : 56));
    specsRight = (vw - specsWidth) / 2;
    specsTop = topBoxTop + topBoxH + (mob ? 124 : 132);
    specsCentered = true;
  }

  const slidePx = tab ? 0.16 * vw : 0.3125 * vw;

  return {
    vw,
    vh,
    mob,
    tab,
    hdr,
    carW,
    k,
    cy,
    boxLeft,
    boxTop,
    boxWidth,
    boxHeight,
    leftHubX,
    rightHubX,
    hubY,
    rimRadius,
    discRadius,
    oy,
    ox,
    targetHubX,
    tickerTop,
    tickerSpacing,
    wheelCardsTop,
    sumCarW,
    sumCx,
    sumCy,
    topBoxW,
    topBoxH,
    topBoxLeft,
    topBoxTop,
    specsWidth,
    specsRight,
    specsTop,
    specsCentered,
    slidePx,
  };
}

export function computeCamera(
  layout: LayoutMetrics,
  zoom: number,
  push: number
): {
  s: number;
  ox: number;
  oy: number;
  liveHubX: number;
  liveHubY: number;
  liveRimRadius: number;
  wheelScale: number;
  transform: string;
} {
  const s = 1 + 1.23 * zoom + push;
  const { ox, oy, rightHubX, hubY, rimRadius, k } = layout;
  const liveHubX = ox + s * (rightHubX - ox);
  const liveHubY = oy + s * (hubY - oy);
  const liveRimRadius = rimRadius * s;
  // Normalize scale against 1440px desktop reference (~0.55)
  const wheelScale = k * (3296 / SIDE_CAR_W) * s;
  const transform = `translate(${ox}px, ${oy}px) scale(${s}) translate(${-ox}px, ${-oy}px)`;
  return { s, ox, oy, liveHubX, liveHubY, liveRimRadius, wheelScale, transform };
}

export function clampOptionIndex(current: number, delta: number, count: number): number {
  return clamp(current + delta, 0, count - 1);
}

export function maxCornerDist(cx: number, cy: number, vw: number, vh: number): number {
  return Math.max(
    Math.hypot(cx, cy),
    Math.hypot(vw - cx, cy),
    Math.hypot(cx, vh - cy),
    Math.hypot(vw - cx, vh - cy)
  );
}

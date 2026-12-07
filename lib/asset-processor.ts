import {
  MATERIALS,
  PAINTS,
  PaintOption,
  SIDE_SOURCE_URL,
  TOP_SOURCE_URL,
  WHEELS,
  WHEEL_SHEET_URL,
} from './configurator-data';
import {
  clamp,
  SIDE_HUB_Y,
  SIDE_LEFT_HUB_X,
  SIDE_RIGHT_HUB_X,
  SIDE_SRC_H,
  SIDE_SRC_W,
} from './configurator-math';

export interface ProcessedWheelAssets {
  rimUrl: string;
  caliperUrl: string;
  thumbUrl: string;
}

export interface ProcessedAssets {
  sideUrls: string[];
  topUrls: string[];
  interiorUrls: string[];
  swatchUrls: string[];
  wheels: ProcessedWheelAssets[];
  cleanup: () => void;
}

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.decoding = 'async';
    img.onload = async () => {
      try {
        if (typeof img.decode === 'function') {
          await img.decode();
        }
      } catch {
        // Ignore decode errors on already-loaded images
      }
      resolve(img);
    };
    img.onerror = () => reject(new Error(`Failed to load image: ${url}`));
    img.src = url;
  });
}

function canvasToBlobUrl(
  canvas: HTMLCanvasElement,
  type: string,
  quality: number
): Promise<string> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          reject(new Error(`toBlob returned null for ${type}`));
          return;
        }
        resolve(URL.createObjectURL(blob));
      },
      type,
      quality
    );
  });
}

async function decodeUrl(url: string): Promise<void> {
  try {
    const img = new Image();
    img.src = url;
    if (typeof img.decode === 'function') {
      await img.decode();
    }
  } catch {
    // Ignore decode errors
  }
}

function tintMetallicPixel(
  r: number,
  g: number,
  b: number,
  tint: [number, number, number],
  strength: number
): [number, number, number] {
  const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  const specKeep = lum > 0.78 ? clamp((lum - 0.78) / 0.22, 0, 1) * 0.72 : 0;
  const tr = clamp(Math.round(lum * tint[0] * 1.48), 0, 255);
  const tg = clamp(Math.round(lum * tint[1] * 1.48), 0, 255);
  const tb = clamp(Math.round(lum * tint[2] * 1.48), 0, 255);

  const mr = Math.round(tr * (1 - specKeep) + r * specKeep);
  const mg = Math.round(tg * (1 - specKeep) + g * specKeep);
  const mb = Math.round(tb * (1 - specKeep) + b * specKeep);

  return [
    Math.round(r * (1 - strength) + mr * strength),
    Math.round(g * (1 - strength) + mg * strength),
    Math.round(b * (1 - strength) + mb * strength),
  ];
}

async function processSideVariants(
  img: HTMLImageElement,
  paints: PaintOption[]
): Promise<string[]> {
  const w = img.naturalWidth || SIDE_SRC_W;
  const h = img.naturalHeight || SIDE_SRC_H;
  const srcCanvas = document.createElement('canvas');
  srcCanvas.width = w;
  srcCanvas.height = h;
  const srcCtx = srcCanvas.getContext('2d', { willReadFrequently: true });
  if (!srcCtx) throw new Error('2D context unavailable');
  srcCtx.drawImage(img, 0, 0, w, h);
  const baseData = srcCtx.getImageData(0, 0, w, h).data;

  // Levels clip lookup: round((v - 14) * 255 / 241)
  const lut = new Uint8ClampedArray(256);
  for (let v = 0; v < 256; v++) {
    lut[v] = clamp(Math.round(((v - 14) * 255) / 241), 0, 255);
  }

  const outUrls: string[] = [];
  const sx = w / SIDE_SRC_W;
  const sy = h / SIDE_SRC_H;
  const lhx = SIDE_LEFT_HUB_X * sx;
  const rhx = SIDE_RIGHT_HUB_X * sx;
  const hy = SIDE_HUB_Y * sy;
  const wheelMaskR = 94 * sx;

  for (const paint of paints) {
    const outCanvas = document.createElement('canvas');
    outCanvas.width = w;
    outCanvas.height = h;
    const outCtx = outCanvas.getContext('2d');
    if (!outCtx) throw new Error('2D context unavailable');
    const outImg = outCtx.createImageData(w, h);
    const dst = outImg.data;

    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i = (y * w + x) * 4;
        const r = lut[baseData[i]];
        const g = lut[baseData[i + 1]];
        const b = lut[baseData[i + 2]];

        if (!paint.tintRgb) {
          dst[i] = r;
          dst[i + 1] = g;
          dst[i + 2] = b;
          dst[i + 3] = 255;
          continue;
        }

        const inWheel =
          Math.hypot(x - lhx, y - hy) < wheelMaskR ||
          Math.hypot(x - rhx, y - hy) < wheelMaskR;
        const maxC = Math.max(r, g, b);
        const minC = Math.min(r, g, b);
        const chroma = maxC - minC;
        const lum = 0.299 * r + 0.587 * g + 0.114 * b;
        const isTaillight = r - b > 32 && x > 1140 * sx;

        let strength = 0;
        if (!inWheel && !isTaillight && chroma < 38 && lum > 28) {
          const lumRamp = clamp((lum - 36) / 68, 0, 1);
          const chromaFade = clamp(1 - (chroma - 16) / 22, 0, 1);
          strength = lumRamp * chromaFade;
        }

        if (strength > 0.01) {
          const [tr, tg, tb] = tintMetallicPixel(r, g, b, paint.tintRgb, strength);
          dst[i] = tr;
          dst[i + 1] = tg;
          dst[i + 2] = tb;
        } else {
          dst[i] = r;
          dst[i + 1] = g;
          dst[i + 2] = b;
        }
        dst[i + 3] = 255;
      }
    }

    outCtx.putImageData(outImg, 0, 0);
    const url = await canvasToBlobUrl(outCanvas, 'image/jpeg', 0.92);
    await decodeUrl(url);
    outUrls.push(url);
  }

  return outUrls;
}

async function processTopVariants(
  img: HTMLImageElement,
  paints: PaintOption[]
): Promise<string[]> {
  const w = img.naturalWidth || 1376;
  const h = img.naturalHeight || 768;
  const srcCanvas = document.createElement('canvas');
  srcCanvas.width = w;
  srcCanvas.height = h;
  const srcCtx = srcCanvas.getContext('2d', { willReadFrequently: true });
  if (!srcCtx) throw new Error('2D context unavailable');
  srcCtx.drawImage(img, 0, 0, w, h);
  const baseData = srcCtx.getImageData(0, 0, w, h).data;

  const sx = w / 1376;
  const sy = h / 768;

  // Flood-fill exterior warm alabaster floor & floor contact shadow from corners without entering cool silver bodywork
  const exterior = new Uint8Array(w * h);
  const queue = new Int32Array(w * h);
  let head = 0;
  let tail = 0;

  const inWheelEllipses = (nx: number, ny: number) => {
    const f = Math.hypot((nx - 360) / 86, (ny - 626) / 48);
    const r = Math.hypot((nx - 1004) / 82, (ny - 626) / 45);
    return f < 1 || r < 1;
  };

  const maxBodyY = (nx: number) => {
    if (nx < 274) return 546 + clamp((nx - 174) / 100, 0, 1) * 32;
    if (nx <= 446) return 585;
    if (nx <= 922) return 618;
    if (nx <= 1086) return 586;
    return 586 - clamp((nx - 1086) / 116, 0, 1) * 40;
  };

  const isFloorOrOuterShadow = (idx: number) => {
    const x = idx % w;
    const y = (idx - x) / w;
    const p = idx * 4;
    const r = baseData[p];
    const g = baseData[p + 1];
    const b = baseData[p + 2];
    const lum = 0.299 * r + 0.587 * g + 0.114 * b;
    const cool = b - r;
    const nx = x / sx;
    const ny = y / sy;
    if (lum > 224 && cool <= 2) return true;
    if (cool <= -10 && lum > 80) return true;
    if (
      cool <= -2 &&
      (ny > maxBodyY(nx) || ny < 170 || nx < 176 || nx > 1198 || inWheelEllipses(nx, ny))
    ) {
      return true;
    }
    return false;
  };

  for (const corner of [0, w - 1, (h - 1) * w, h * w - 1]) {
    if (!exterior[corner] && isFloorOrOuterShadow(corner)) {
      exterior[corner] = 1;
      queue[tail++] = corner;
    }
  }
  while (head < tail) {
    const idx = queue[head++];
    const x = idx % w;
    const y = (idx - x) / w;
    if (x > 0 && !exterior[idx - 1] && isFloorOrOuterShadow(idx - 1)) {
      exterior[idx - 1] = 1;
      queue[tail++] = idx - 1;
    }
    if (x < w - 1 && !exterior[idx + 1] && isFloorOrOuterShadow(idx + 1)) {
      exterior[idx + 1] = 1;
      queue[tail++] = idx + 1;
    }
    if (y > 0 && !exterior[idx - w] && isFloorOrOuterShadow(idx - w)) {
      exterior[idx - w] = 1;
      queue[tail++] = idx - w;
    }
    if (y < h - 1 && !exterior[idx + w] && isFloorOrOuterShadow(idx + w)) {
      exterior[idx + w] = 1;
      queue[tail++] = idx + w;
    }
  }

  const outUrls: string[] = [];
  for (const paint of paints) {
    const outCanvas = document.createElement('canvas');
    outCanvas.width = w;
    outCanvas.height = h;
    const outCtx = outCanvas.getContext('2d');
    if (!outCtx) throw new Error('2D context unavailable');
    const outImg = outCtx.createImageData(w, h);
    const dst = outImg.data;

    for (let y = 0; y < h; y++) {
      const ny = y / sy;
      for (let x = 0; x < w; x++) {
        const idx = y * w + x;
        const i = idx * 4;
        const r = baseData[i];
        const g = baseData[i + 1];
        const b = baseData[i + 2];

        const nx = x / sx;
        const inUpperPocket = ny < 202 && nx >= 560 && nx <= 975;
        const inBodyBounds =
          nx >= 174 &&
          nx <= 1202 &&
          ny >= 170 &&
          ny <= maxBodyY(nx) &&
          !inWheelEllipses(nx, ny) &&
          !inUpperPocket;

        if (exterior[idx] || !inBodyBounds || !paint.tintRgb) {
          dst[i] = r;
          dst[i + 1] = g;
          dst[i + 2] = b;
          dst[i + 3] = 255;
          continue;
        }

        const maxC = Math.max(r, g, b);
        const minC = Math.min(r, g, b);
        const chroma = maxC - minC;
        const lum = 0.299 * r + 0.587 * g + 0.114 * b;
        const isTaillight = r - b > 20;

        // Soft feathered masks around panoramic glass canopy and driver side window
        const gx = clamp(Math.min(nx - 498, 1076 - nx) / 14, 0, 1);
        const gy = clamp(Math.min(ny - 246, 444 - ny) / 14, 0, 1);
        let glassMask = 1 - gx * gy;
        const sx1 = clamp(Math.min(nx - 525, 915 - nx) / 12, 0, 1);
        const sy1 = clamp(Math.min(ny - 454, 516 - ny) / 10, 0, 1);
        glassMask *= 1 - sx1 * sy1;

        let strength = 0;
        if (!isTaillight && glassMask > 0.01 && chroma < 24 && lum > 68) {
          const lumRamp = clamp((lum - 68) / 36, 0, 1);
          const chromaFade = clamp(1 - (chroma - 14) / 10, 0, 1);
          const coolRamp = clamp((b - r + 10) / 5, 0, 1);
          strength = lumRamp * chromaFade * coolRamp * glassMask;
        }

        if (strength > 0.01) {
          const [tr, tg, tb] = tintMetallicPixel(r, g, b, paint.tintRgb, strength);
          dst[i] = tr;
          dst[i + 1] = tg;
          dst[i + 2] = tb;
        } else {
          dst[i] = r;
          dst[i + 1] = g;
          dst[i + 2] = b;
        }
        dst[i + 3] = 255;
      }
    }

    outCtx.putImageData(outImg, 0, 0);
    const url = await canvasToBlobUrl(outCanvas, 'image/jpeg', 0.92);
    await decodeUrl(url);
    outUrls.push(url);
  }

  return outUrls;
}

async function processWheelSheet(
  sheetImg: HTMLImageElement
): Promise<ProcessedWheelAssets[]> {
  const targetW = 1376;
  const targetH = 768;
  const sheetCanvas = document.createElement('canvas');
  sheetCanvas.width = targetW;
  sheetCanvas.height = targetH;
  const sheetCtx = sheetCanvas.getContext('2d', { willReadFrequently: true });
  if (!sheetCtx) throw new Error('2D context unavailable');

  sheetCtx.imageSmoothingEnabled = true;
  sheetCtx.imageSmoothingQuality = 'high';
  sheetCtx.drawImage(sheetImg, 0, 0, targetW, targetH);

  const results: ProcessedWheelAssets[] = [];
  const size = 448;
  const half = 224;

  for (const wheel of WHEELS) {
    const sx = wheel.hubX - half;
    const sy = wheel.hubY - half;
    const srcData = sheetCtx.getImageData(sx, sy, size, size);
    const src = srcData.data;
    const count = size * size;

    // Gold caliper isolation with spatial gate on right side of rotor
    const goldness = new Float32Array(count);
    for (let y = 0; y < size; y++) {
      const dy = y - half;
      for (let x = 0; x < size; x++) {
        const dx = x - half;
        const dist = Math.hypot(dx, dy);
        const idx = y * size + x;
        if (dx >= 34 && dx <= 156 && Math.abs(dy) <= 116 && dist >= 68 && dist <= 165) {
          const p = idx * 4;
          const r = src[p];
          const g = src[p + 1];
          const b = src[p + 2];
          const minRG = Math.min(r, g * 1.18);
          const goldScore = (minRG - b - 42) / 42;
          goldness[idx] = clamp(goldScore, 0, 1);
        } else {
          goldness[idx] = 0;
        }
      }
    }

    // 7x7 max filter weighted by 1 - 0.12 * max(|dx|, |dy|)
    const grown = new Float32Array(count);
    for (let y = 0; y < size; y++) {
      const yMin = Math.max(0, y - 3);
      const yMax = Math.min(size - 1, y + 3);
      for (let x = 0; x < size; x++) {
        const xMin = Math.max(0, x - 3);
        const xMax = Math.min(size - 1, x + 3);
        let maxVal = 0;
        for (let ny = yMin; ny <= yMax; ny++) {
          const ady = Math.abs(ny - y);
          const rowOff = ny * size;
          for (let nx = xMin; nx <= xMax; nx++) {
            const adx = Math.abs(nx - x);
            const weight = 1 - 0.12 * (adx > ady ? adx : ady);
            const val = goldness[rowOff + nx] * weight;
            if (val > maxVal) maxVal = val;
          }
        }
        grown[y * size + x] = maxVal;
      }
    }

    const rimCanvas = document.createElement('canvas');
    rimCanvas.width = size;
    rimCanvas.height = size;
    const rimCtx = rimCanvas.getContext('2d');

    const calCanvas = document.createElement('canvas');
    calCanvas.width = size;
    calCanvas.height = size;
    const calCtx = calCanvas.getContext('2d');
    if (!rimCtx || !calCtx) throw new Error('2D context unavailable');

    const rimImg = rimCtx.createImageData(size, size);
    const calImg = calCtx.createImageData(size, size);
    const rd = rimImg.data;
    const cd = calImg.data;

    for (let y = 0; y < size; y++) {
      const dy = y - half;
      for (let x = 0; x < size; x++) {
        const dx = x - half;
        const dist = Math.hypot(dx, dy);
        const roundAlpha = clamp((216 - dist) / 5, 0, 1);

        const idx = y * size + x;
        const p = idx * 4;
        const r = src[p];
        const g = src[p + 1];
        const b = src[p + 2];
        const gr = grown[idx];

        // Rotating rim: blend caliper toward dark rotor grey rgb(36, 36, 38)
        rd[p] = Math.round(r * (1 - gr) + 36 * gr);
        rd[p + 1] = Math.round(g * (1 - gr) + 36 * gr);
        rd[p + 2] = Math.round(b * (1 - gr) + 38 * gr);
        rd[p + 3] = Math.round(255 * roundAlpha);

        // Static gold caliper
        cd[p] = r;
        cd[p + 1] = g;
        cd[p + 2] = b;
        cd[p + 3] = Math.round(255 * roundAlpha * gr);
      }
    }

    rimCtx.putImageData(rimImg, 0, 0);
    calCtx.putImageData(calImg, 0, 0);

    // 300x300 round thumbnail
    const thumbOutCanvas = document.createElement('canvas');
    thumbOutCanvas.width = 300;
    thumbOutCanvas.height = 300;
    const thumbOutCtx = thumbOutCanvas.getContext('2d');
    if (!thumbOutCtx) throw new Error('2D context unavailable');

    const thumbSrcCanvas = document.createElement('canvas');
    thumbSrcCanvas.width = size;
    thumbSrcCanvas.height = size;
    const thumbSrcCtx = thumbSrcCanvas.getContext('2d');
    if (!thumbSrcCtx) throw new Error('2D context unavailable');
    const thumbSrcData = sheetCtx.getImageData(sx, sy, size, size);
    const td = thumbSrcData.data;
    for (let y = 0; y < size; y++) {
      const dy = y - half;
      for (let x = 0; x < size; x++) {
        const dx = x - half;
        const dist = Math.hypot(dx, dy);
        const alpha = clamp((218 - dist) / 4, 0, 1);
        const p = (y * size + x) * 4;
        td[p + 3] = Math.round(td[p + 3] * alpha);
      }
    }
    thumbSrcCtx.putImageData(thumbSrcData, 0, 0);

    thumbOutCtx.imageSmoothingEnabled = true;
    thumbOutCtx.imageSmoothingQuality = 'high';
    thumbOutCtx.drawImage(thumbSrcCanvas, 0, 0, 300, 300);

    const [rimUrl, caliperUrl, thumbUrl] = await Promise.all([
      canvasToBlobUrl(rimCanvas, 'image/webp', 0.9),
      canvasToBlobUrl(calCanvas, 'image/webp', 0.9),
      canvasToBlobUrl(thumbOutCanvas, 'image/webp', 0.9),
    ]);

    await Promise.all([decodeUrl(rimUrl), decodeUrl(caliperUrl), decodeUrl(thumbUrl)]);
    results.push({ rimUrl, caliperUrl, thumbUrl });
  }

  return results;
}

async function processInteriorAndSwatch(
  img: HTMLImageElement,
  monochromeCarbon?: boolean
): Promise<{ interiorUrl: string; swatchUrl: string }> {
  const w = img.naturalWidth || 1376;
  const h = img.naturalHeight || 768;

  let sourceCanvas: HTMLCanvasElement | null = null;
  let interiorUrl = img.src;

  if (monochromeCarbon) {
    sourceCanvas = document.createElement('canvas');
    sourceCanvas.width = w;
    sourceCanvas.height = h;
    const ctx = sourceCanvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) throw new Error('2D context unavailable');
    ctx.drawImage(img, 0, 0, w, h);
    const data = ctx.getImageData(0, 0, w, h);
    const d = data.data;
    for (let i = 0; i < d.length; i += 4) {
      const r = d[i];
      const g = d[i + 1];
      const b = d[i + 2];
      // Convert ice-blue harness & stitching into crisp monochrome titanium-carbon
      const lum = Math.round(0.26 * r + 0.58 * g + 0.16 * b);
      const c = clamp(Math.round((lum - 10) * 1.05), 0, 255);
      d[i] = c;
      d[i + 1] = c;
      d[i + 2] = clamp(c + 3, 0, 255);
    }
    ctx.putImageData(data, 0, 0);
    interiorUrl = await canvasToBlobUrl(sourceCanvas, 'image/jpeg', 0.92);
    await decodeUrl(interiorUrl);
  }

  // Swatch crop from seat upholstery region
  const swCanvas = document.createElement('canvas');
  swCanvas.width = 240;
  swCanvas.height = 240;
  const swCtx = swCanvas.getContext('2d');
  if (!swCtx) throw new Error('2D context unavailable');
  swCtx.imageSmoothingEnabled = true;
  swCtx.imageSmoothingQuality = 'high';

  const sx = Math.round(0.46 * w);
  const sy = Math.round(0.46 * h);
  const sSize = Math.round(0.28 * w);
  swCtx.drawImage(sourceCanvas ?? img, sx, sy, sSize, sSize, 0, 0, 240, 240);

  const swatchUrl = await canvasToBlobUrl(swCanvas, 'image/webp', 0.9);
  await decodeUrl(swatchUrl);

  return { interiorUrl, swatchUrl };
}

export async function buildConfiguratorAssets(): Promise<ProcessedAssets> {
  const createdUrls: string[] = [];
  const track = (u: string) => {
    createdUrls.push(u);
    return u;
  };

  const uniqueInteriorSrcs = Array.from(new Set(MATERIALS.map((m) => m.src)));

  const [sideImg, topImg, wheelSheetImg, interiorImgs] = await Promise.all([
    loadImage(SIDE_SOURCE_URL),
    loadImage(TOP_SOURCE_URL),
    loadImage(WHEEL_SHEET_URL),
    Promise.all(uniqueInteriorSrcs.map((src) => loadImage(src))),
  ]);

  const imgBySrc = new Map<string, HTMLImageElement>();
  uniqueInteriorSrcs.forEach((src, i) => imgBySrc.set(src, interiorImgs[i]));

  const [sideUrls, topUrls, wheels, interiorPairs] = await Promise.all([
    processSideVariants(sideImg, PAINTS).then((urls) => urls.map(track)),
    processTopVariants(topImg, PAINTS).then((urls) => urls.map(track)),
    processWheelSheet(wheelSheetImg).then((ws) =>
      ws.map((w) => ({
        rimUrl: track(w.rimUrl),
        caliperUrl: track(w.caliperUrl),
        thumbUrl: track(w.thumbUrl),
      }))
    ),
    Promise.all(
      MATERIALS.map(async (m) => {
        const img = imgBySrc.get(m.src)!;
        const pair = await processInteriorAndSwatch(img, m.monochromeCarbon);
        return {
          interiorUrl: m.monochromeCarbon ? track(pair.interiorUrl) : pair.interiorUrl,
          swatchUrl: track(pair.swatchUrl),
        };
      })
    ),
  ]);

  return {
    sideUrls,
    topUrls,
    interiorUrls: interiorPairs.map((p) => p.interiorUrl),
    swatchUrls: interiorPairs.map((p) => p.swatchUrl),
    wheels,
    cleanup: () => {
      for (const u of createdUrls) {
        URL.revokeObjectURL(u);
      }
    },
  };
}

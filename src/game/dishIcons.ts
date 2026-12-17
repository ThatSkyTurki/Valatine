import { RESTAURANT_DISHES, type RestaurantDishId } from './types';

export const RESTAURANT_DISH_SHEET_SRC =
  '/assets/aistudio/file_00000000ff8481f49ddf2057e8348d50_eebd0917.webp';

let cachedDishIcons: Partial<Record<RestaurantDishId, string>> | null = null;
let pendingPromise: Promise<Partial<Record<RestaurantDishId, string>>> | null = null;

function isBlueChroma(r: number, g: number, b: number): boolean {
  return b > 105 && b > r * 1.5 && b > g * 1.5;
}

function isNearBlack(r: number, g: number, b: number): boolean {
  return r < 30 && g < 30 && b < 30;
}

function isBrownBackdrop(r: number, g: number, b: number): boolean {
  return r <= 122 && g <= 96 && b <= 88 && r - b <= 56 && r >= b - 8;
}

function sliceDishIconCell(
  img: HTMLImageElement,
  col: number,
  row: number,
): string | null {
  const cols = 5;
  const rows = 2;
  const cellW = Math.floor(img.naturalWidth / cols);
  const cellH = Math.floor(img.naturalHeight / rows);
  const sx = col * cellW;
  const sy = row * cellH;
  if (cellW <= 4 || cellH <= 4) return null;

  const workCanvas = document.createElement('canvas');
  workCanvas.width = cellW;
  workCanvas.height = cellH;
  const wCtx = workCanvas.getContext('2d', { willReadFrequently: true });
  if (!wCtx) return null;

  wCtx.drawImage(img, sx, sy, cellW, cellH, 0, 0, cellW, cellH);
  const imgData = wCtx.getImageData(0, 0, cellW, cellH);
  const data = imgData.data;
  const total = cellW * cellH;
  const bgMask = new Uint8Array(total);
  const queue = new Int32Array(total);
  let qHead = 0;
  let qTail = 0;

  const trySeed = (idx: number) => {
    if (bgMask[idx]) return;
    const p = idx * 4;
    const r = data[p];
    const g = data[p + 1];
    const b = data[p + 2];
    if (isBlueChroma(r, g, b) || isNearBlack(r, g, b) || isBrownBackdrop(r, g, b)) {
      bgMask[idx] = 1;
      queue[qTail++] = idx;
    }
  };

  for (let x = 0; x < cellW; x++) {
    trySeed(x);
    trySeed((cellH - 1) * cellW + x);
  }
  for (let y = 0; y < cellH; y++) {
    trySeed(y * cellW);
    trySeed(y * cellW + (cellW - 1));
  }

  while (qHead < qTail) {
    const idx = queue[qHead++];
    const x = idx % cellW;
    const y = (idx - x) / cellW;
    const p = idx * 4;
    const pr = data[p];
    const pg = data[p + 1];
    const pb = data[p + 2];

    const neighbors = [
      x > 0 ? idx - 1 : -1,
      x < cellW - 1 ? idx + 1 : -1,
      y > 0 ? idx - cellW : -1,
      y < cellH - 1 ? idx + cellW : -1,
    ];

    for (let i = 0; i < 4; i++) {
      const nIdx = neighbors[i];
      if (nIdx < 0 || bgMask[nIdx]) continue;
      const np = nIdx * 4;
      const nr = data[np];
      const ng = data[np + 1];
      const nb = data[np + 2];

      if (isBlueChroma(nr, ng, nb) || isNearBlack(nr, ng, nb)) {
        bgMask[nIdx] = 1;
        queue[qTail++] = nIdx;
        continue;
      }

      if (isBrownBackdrop(nr, ng, nb)) {
        const diff = Math.abs(nr - pr) + Math.abs(ng - pg) + Math.abs(nb - pb);
        if (diff <= 48 || isBlueChroma(pr, pg, pb) || isNearBlack(pr, pg, pb)) {
          bgMask[nIdx] = 1;
          queue[qTail++] = nIdx;
        }
      }
    }
  }

  // Softly clean remaining isolated blue chroma pixels touching dishes
  for (let i = 0; i < total; i++) {
    const p = i * 4;
    const r = data[p];
    const g = data[p + 1];
    const b = data[p + 2];
    if (bgMask[i] || isBlueChroma(r, g, b)) {
      data[p + 3] = 0;
    }
  }

  // Light 1px anti-fringe feather on pixels directly adjacent to removed background
  for (let y = 1; y < cellH - 1; y++) {
    for (let x = 1; x < cellW - 1; x++) {
      const idx = y * cellW + x;
      const p = idx * 4;
      if (data[p + 3] === 0) continue;
      const touchesBg =
        bgMask[idx - 1] || bgMask[idx + 1] || bgMask[idx - cellW] || bgMask[idx + cellW];
      if (touchesBg && isBrownBackdrop(data[p], data[p + 1], data[p + 2])) {
        data[p + 3] = 96;
      }
    }
  }

  wCtx.putImageData(imgData, 0, 0);

  // Tightly crop non-transparent dish bounds
  let minX = cellW;
  let minY = cellH;
  let maxX = -1;
  let maxY = -1;
  for (let y = 0; y < cellH; y++) {
    for (let x = 0; x < cellW; x++) {
      if (data[(y * cellW + x) * 4 + 3] > 24) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  if (maxX <= minX || maxY <= minY) return null;
  const bw = maxX - minX + 1;
  const bh = maxY - minY + 1;
  const outSize = 128;
  const outCanvas = document.createElement('canvas');
  outCanvas.width = outSize;
  outCanvas.height = outSize;
  const oCtx = outCanvas.getContext('2d');
  if (!oCtx) return null;

  const pad = 6;
  const scale = Math.min((outSize - pad * 2) / bw, (outSize - pad * 2) / bh);
  const dw = bw * scale;
  const dh = bh * scale;
  oCtx.imageSmoothingEnabled = true;
  oCtx.imageSmoothingQuality = 'high';
  oCtx.drawImage(
    workCanvas,
    minX,
    minY,
    bw,
    bh,
    (outSize - dw) * 0.5,
    (outSize - dh) * 0.5,
    dw,
    dh,
  );
  return outCanvas.toDataURL('image/png');
}

export function loadRestaurantDishIcons(): Promise<Partial<Record<RestaurantDishId, string>>> {
  if (cachedDishIcons) return Promise.resolve(cachedDishIcons);
  if (pendingPromise) return pendingPromise;

  pendingPromise = new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      const result: Partial<Record<RestaurantDishId, string>> = {};
      for (const dish of RESTAURANT_DISHES) {
        const iconUrl = sliceDishIconCell(img, dish.iconCol, dish.iconRow);
        if (iconUrl) {
          result[dish.id] = iconUrl;
        }
      }
      cachedDishIcons = result;
      resolve(result);
    };
    img.onerror = () => {
      resolve({});
    };
    img.src = RESTAURANT_DISH_SHEET_SRC;
  });

  return pendingPromise;
}

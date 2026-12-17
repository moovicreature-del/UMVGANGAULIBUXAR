import { useEffect, useState } from 'react';

export type InkDarkenMode = 'stamp' | 'signature' | 'combined';

const INK_CACHE_VERSION = 'v3';
const inkCache = new Map<string, string>();
const inflightMap = new Map<string, Promise<string>>();

function getCacheKey(src: string, mode: InkDarkenMode): string {
  return `${INK_CACHE_VERSION}::${mode}::${src}`;
}

function clampByte(n: number): number {
  return n < 0 ? 0 : n > 255 ? 255 : Math.round(n);
}

function loadImageForCanvas(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    if (!src.startsWith('data:') && !src.startsWith('blob:')) {
      img.crossOrigin = 'anonymous';
    }
    const timer = setTimeout(() => resolve(null), 6000);
    img.onload = async () => {
      clearTimeout(timer);
      if (typeof img.decode === 'function') {
        await img.decode().catch(() => {});
      }
      resolve(img);
    };
    img.onerror = () => {
      clearTimeout(timer);
      resolve(null);
    };
    img.src = src;
  });
}

/**
 * Unsharp-mask edge crispening on RGBA buffer (white-padded alpha-aware) so
 * upscaled signatures and rubber stamp Devanagari lettering stay razor-sharp.
 */
function sharpenImageDataInPlace(
  src: Uint8ClampedArray,
  w: number,
  h: number,
  amount = 0.44
): void {
  if (w < 3 || h < 3) return;
  const copy = new Uint8ClampedArray(src);
  const rowStride = w * 4;

  for (let y = 1; y < h - 1; y++) {
    const yOff = y * rowStride;
    for (let x = 1; x < w - 1; x++) {
      const idx = yOff + x * 4;
      const a = copy[idx + 3];
      if (a < 8) continue;

      const idxL = idx - 4;
      const idxR = idx + 4;
      const idxU = idx - rowStride;
      const idxD = idx + rowStride;

      for (let c = 0; c < 3; c++) {
        const center = copy[idx + c];
        const avgNeighbor =
          (copy[idxL + c] + copy[idxR + c] + copy[idxU + c] + copy[idxD + c]) * 0.25;
        src[idx + c] = clampByte(center + (center - avgNeighbor) * amount);
      }
    }
  }
}

/**
 * Permanently enhances scanned/uploaded stamp & signature PNG/JPG assets into
 * high-resolution (1400px+ HD), solid, deep dark ink with clean transparent
 * backgrounds so every seal and signature stays razor-sharp on screen, print,
 * JPG, and PDF exports across every card and re-render.
 */
export async function getDarkenedInkDataUrl(
  rawSrc: string,
  mode: InkDarkenMode = 'stamp'
): Promise<string> {
  const trimmed = (rawSrc || '').trim();
  if (!trimmed || typeof document === 'undefined') return trimmed;

  const key = getCacheKey(trimmed, mode);
  const cached = inkCache.get(key);
  if (cached) return cached;

  const pending = inflightMap.get(key);
  if (pending) return pending;

  const task = (async () => {
    const img = await loadImageForCanvas(trimmed);
    if (!img) return trimmed;

    const naturalW = img.naturalWidth || 0;
    const naturalH = img.naturalHeight || 0;
    if (naturalW <= 0 || naturalH <= 0) return trimmed;

    try {
      // Upscale lower-res stamps/signatures so zoomed 4K exports stay Ultra-HD
      let targetW = naturalW;
      let targetH = naturalH;
      const minTargetW = mode === 'signature' ? 1400 : 1600;
      if (naturalW < minTargetW) {
        const scale = Math.min(3.2, minTargetW / naturalW);
        targetW = Math.min(2200, Math.round(naturalW * scale));
        targetH = Math.min(1400, Math.round(naturalH * scale));
      }

      const canvas = document.createElement('canvas');
      canvas.width = targetW;
      canvas.height = targetH;
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      if (!ctx) return trimmed;

      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.clearRect(0, 0, targetW, targetH);
      ctx.drawImage(img, 0, 0, targetW, targetH);

      const imageData = ctx.getImageData(0, 0, targetW, targetH);
      const data = imageData.data;

      // Subtle edge sharpening before ink deepening
      sharpenImageDataInPlace(data, targetW, targetH, targetW > naturalW ? 0.48 : 0.32);

      // Ink darkening parameters tuned for ultra-dark high-visibility official print
      const targetMax = mode === 'signature' ? 46 : mode === 'combined' ? 50 : 54;
      const gamma = mode === 'signature' ? 2.45 : 2.25;

      for (let i = 0; i < data.length; i += 4) {
        const a = data[i + 3];
        if (a < 10) {
          data[i + 3] = 0;
          continue;
        }

        const r = data[i];
        const g = data[i + 1];
        const b = data[i + 2];

        const maxC = Math.max(r, g, b);
        const minC = Math.min(r, g, b);
        const chroma = maxC - minC;
        const luma = 0.299 * r + 0.587 * g + 0.114 * b;

        // Cleanly strip white/off-white paper background while preserving colored ink
        if ((luma >= 240 && chroma < 24) || (luma >= 230 && chroma < 14)) {
          data[i + 3] = 0;
          continue;
        }

        // Compute stroke density: colored pen/stamp midtones get a strong boost
        const lumaDensity = Math.max(0, Math.min(1, (242 - luma) / 108));
        const chromaBoost = Math.max(0, Math.min(0.45, chroma / 52));
        const strokeStrength = Math.max(0, Math.min(1, lumaDensity + chromaBoost));

        const alphaNorm = Math.pow(a / 255, 0.38);
        const solidAlpha = clampByte(alphaNorm * strokeStrength * 1.52 * 255);
        if (solidAlpha < 8) {
          data[i + 3] = 0;
          continue;
        }

        // Deepen ink RGB strongly while keeping rich royal-blue/violet ink undertone
        const blueBias = b > r + 14 ? 32 : b > r + 4 ? 14 : 6;
        const outR = clampByte(Math.pow(r / 255, gamma) * targetMax);
        const outG = clampByte(Math.pow(g / 255, gamma) * (targetMax * 0.88));
        const outB = clampByte(Math.pow(b / 255, gamma) * (targetMax + blueBias));

        data[i] = outR;
        data[i + 1] = outG;
        data[i + 2] = outB;
        data[i + 3] = solidAlpha;
      }

      ctx.putImageData(imageData, 0, 0);
      const outUrl = canvas.toDataURL('image/png');
      inkCache.set(key, outUrl);
      return outUrl;
    } catch {
      // Cross-origin tainted canvas fallback
      return trimmed;
    }
  })();

  inflightMap.set(key, task);
  try {
    return await task;
  } finally {
    inflightMap.delete(key);
  }
}

export function getCachedDarkenedInk(rawSrc: string, mode: InkDarkenMode = 'stamp'): string {
  const trimmed = (rawSrc || '').trim();
  if (!trimmed) return trimmed;
  return inkCache.get(getCacheKey(trimmed, mode)) || trimmed;
}

export function isDarkenedInkCached(rawSrc: string, mode: InkDarkenMode = 'stamp'): boolean {
  const trimmed = (rawSrc || '').trim();
  if (!trimmed) return false;
  return inkCache.has(getCacheKey(trimmed, mode));
}

export function preloadDarkenedInks(
  entries: Array<{ src?: string; mode: InkDarkenMode }>
): void {
  if (typeof document === 'undefined') return;
  for (const entry of entries) {
    const clean = (entry.src || '').trim();
    if (!clean) continue;
    void getDarkenedInkDataUrl(clean, entry.mode);
  }
}

export function useDarkenedInkState(
  rawSrc: string,
  mode: InkDarkenMode = 'stamp'
): { src: string; isDarkened: boolean } {
  const trimmed = (rawSrc || '').trim();
  const key = trimmed ? getCacheKey(trimmed, mode) : '';
  const syncHit = key ? inkCache.get(key) : undefined;
  const [, setRevision] = useState(0);

  useEffect(() => {
    if (!trimmed || !key || inkCache.has(key)) return;
    let active = true;
    void getDarkenedInkDataUrl(trimmed, mode).then(() => {
      if (active) setRevision((v) => v + 1);
    });
    return () => {
      active = false;
    };
  }, [trimmed, key, mode]);

  if (!trimmed) {
    return { src: '', isDarkened: false };
  }
  if (syncHit) {
    return { src: syncHit, isDarkened: true };
  }
  return { src: trimmed, isDarkened: false };
}

export function useDarkenedInkSrc(rawSrc: string, mode: InkDarkenMode = 'stamp'): string {
  return useDarkenedInkState(rawSrc, mode).src;
}

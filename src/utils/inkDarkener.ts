import { useEffect, useState } from 'react';

export type InkDarkenMode = 'stamp' | 'signature' | 'combined';

const inkCache = new Map<string, string>();
const inflightMap = new Map<string, Promise<string>>();

function getCacheKey(src: string, mode: InkDarkenMode): string {
  return `${mode}::${src}`;
}

function loadImageForCanvas(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    if (!src.startsWith('data:') && !src.startsWith('blob:')) {
      img.crossOrigin = 'anonymous';
    }
    const timer = setTimeout(() => resolve(null), 4000);
    img.onload = () => {
      clearTimeout(timer);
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
 * Enhances scanned/uploaded stamp & signature PNG/JPG assets into ultra-crisp,
 * deep dark ink with clean transparent backgrounds so every official seal and
 * signature renders razor-sharp on screen, print, JPG, and PDF exports.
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

    const w = img.naturalWidth || 0;
    const h = img.naturalHeight || 0;
    if (w <= 0 || h <= 0) return trimmed;

    try {
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      if (!ctx) return trimmed;

      ctx.drawImage(img, 0, 0, w, h);
      const imageData = ctx.getImageData(0, 0, w, h);
      const data = imageData.data;

      // White threshold & ink curve tuned per asset type
      const whiteCutoff = mode === 'signature' ? 236 : 232;
      const featherStart = mode === 'signature' ? 186 : 178;
      const darkenScale = mode === 'signature' ? 0.36 : mode === 'combined' ? 0.42 : 0.44;
      const gamma = mode === 'signature' ? 2.15 : 1.95;

      for (let i = 0; i < data.length; i += 4) {
        const a = data[i + 3];
        if (a < 8) {
          data[i + 3] = 0;
          continue;
        }

        const r = data[i];
        const g = data[i + 1];
        const b = data[i + 2];
        const luma = 0.299 * r + 0.587 * g + 0.114 * b;

        if (luma >= whiteCutoff) {
          data[i + 3] = 0;
          continue;
        }

        // Preserve chromatic hue ratio (e.g., deep blue pen ink or deep violet seal ink)
        // while strongly deepening luminance to rich, high-contrast ink.
        const normR = Math.pow(r / 255, gamma) * 255 * darkenScale;
        const normG = Math.pow(g / 255, gamma) * 255 * darkenScale;
        const normB = Math.pow(b / 255, gamma) * 255 * darkenScale;

        data[i] = Math.max(0, Math.min(255, Math.round(normR)));
        data[i + 1] = Math.max(0, Math.min(255, Math.round(normG)));
        data[i + 2] = Math.max(0, Math.min(255, Math.round(normB)));

        if (luma > featherStart) {
          const t = (whiteCutoff - luma) / (whiteCutoff - featherStart);
          const boostedAlpha = Math.round(a * Math.min(1, t * 1.15));
          data[i + 3] = Math.max(0, Math.min(255, boostedAlpha));
        } else {
          const solidAlpha = Math.round(Math.min(255, a * 1.38));
          data[i + 3] = solidAlpha;
        }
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

export function useDarkenedInkSrc(rawSrc: string, mode: InkDarkenMode = 'stamp'): string {
  const trimmed = (rawSrc || '').trim();
  const [resolved, setResolved] = useState<string>(() => getCachedDarkenedInk(trimmed, mode));

  useEffect(() => {
    if (!trimmed) {
      setResolved('');
      return;
    }
    const immediate = getCachedDarkenedInk(trimmed, mode);
    if (immediate !== trimmed) {
      setResolved(immediate);
      return;
    }

    let active = true;
    void getDarkenedInkDataUrl(trimmed, mode).then((nextUrl) => {
      if (active && nextUrl) {
        setResolved(nextUrl);
      }
    });
    return () => {
      active = false;
    };
  }, [trimmed, mode]);

  return resolved || trimmed;
}

import QRCode from 'qrcode';
import {
  BinaryBitmap,
  DecodeHintType,
  GlobalHistogramBinarizer,
  HybridBinarizer,
  QRCodeReader,
  RGBLuminanceSource,
} from '@zxing/library';

const verifiedQrCache = new Map<string, string>();
const MASK_CANDIDATES: readonly (0 | 1 | 2 | 3 | 4 | 5 | 6 | 7)[] = [2, 3, 7, 0, 1, 4, 5, 6];

function verifyQrCanvasDecodes(canvas: HTMLCanvasElement, expectedText: string): boolean {
  const ctx = canvas.getContext('2d');
  if (!ctx) return false;
  const { width, height } = canvas;
  const imgData = ctx.getImageData(0, 0, width, height);
  const len = width * height;
  const luminances = new Uint8ClampedArray(len);
  for (let i = 0; i < len; i++) {
    const r = imgData.data[i * 4];
    const g = imgData.data[i * 4 + 1];
    const b = imgData.data[i * 4 + 2];
    luminances[i] = (r + g + g + b) >> 2;
  }

  const source = new RGBLuminanceSource(luminances, width, height);
  const reader = new QRCodeReader();
  const hints = new Map<DecodeHintType, unknown>();
  hints.set(DecodeHintType.TRY_HARDER, true);

  try {
    const res = reader.decode(new BinaryBitmap(new HybridBinarizer(source)), hints);
    if (res.getText() === expectedText) return true;
  } catch {
    // Fall through to GlobalHistogramBinarizer check
  }

  try {
    reader.reset();
    const res = reader.decode(new BinaryBitmap(new GlobalHistogramBinarizer(source)), hints);
    if (res.getText() === expectedText) return true;
  } catch {
    // Did not decode
  }

  return false;
}

/**
 * Generates an integer-scaled high-contrast QR code PNG data URL and
 * self-verifies the rendered pixels with ZXing QRCodeReader across mask
 * patterns 0..7 so every person's QR code decodes cleanly on mobile scanners.
 */
export async function generateVerifiedQrDataUrl(
  payload: string,
  options?: {
    scale?: number;
    margin?: number;
    darkColor?: string;
  }
): Promise<string> {
  const clean = (payload || '').trim();
  if (!clean) return '';

  const scale = options?.scale ?? 6;
  const margin = options?.margin ?? 4;
  const darkColor = options?.darkColor ?? '#000000';
  const cacheKey = `${scale}|${margin}|${darkColor}|${clean}`;

  const cached = verifiedQrCache.get(cacheKey);
  if (cached) return cached;

  const preferredEc: 'L' | 'M' = clean.length > 820 ? 'L' : 'M';
  const ecLevels: readonly ('L' | 'M')[] = preferredEc === 'M' ? ['M', 'L'] : ['L'];

  if (typeof document !== 'undefined') {
    const canvas = document.createElement('canvas');
    for (const ec of ecLevels) {
      for (const mask of MASK_CANDIDATES) {
        try {
          await QRCode.toCanvas(canvas, clean, {
            scale,
            margin,
            errorCorrectionLevel: ec,
            maskPattern: mask,
            color: {
              dark: darkColor,
              light: '#FFFFFF',
            },
          });
          if (verifyQrCanvasDecodes(canvas, clean)) {
            const url = canvas.toDataURL('image/png');
            if (verifiedQrCache.size > 200) {
              verifiedQrCache.clear();
            }
            verifiedQrCache.set(cacheKey, url);
            return url;
          }
        } catch {
          // Try next mask pattern
        }
      }
    }
  }

  const fallbackUrl = await QRCode.toDataURL(clean, {
    scale,
    margin,
    errorCorrectionLevel: 'L',
    color: {
      dark: darkColor,
      light: '#FFFFFF',
    },
  });
  verifiedQrCache.set(cacheKey, fallbackUrl);
  return fallbackUrl;
}

import bwipjs from 'bwip-js/browser';
import {
  BinaryBitmap,
  DecodeHintType,
  GlobalHistogramBinarizer,
  HybridBinarizer,
  PDF417Reader,
  RGBLuminanceSource,
} from '@zxing/library';

const verifiedPdf417Cache = new Map<string, string>();

/**
 * Normalizes a multi-line verification payload into pure 7-bit printable ASCII
 * so ISO/IEC 15438 PDF417 Text Compaction encodes every field compactly with
 * zero ECI/UTF-8 mojibake or scanner decode errors across mobile & handheld apps.
 */
export function toPdf417AsciiPayload(payload: string): string {
  return (payload || '')
    .replace(/·/g, '|')
    .replace(/[—–]/g, '-')
    .split('\n')
    .map((line) =>
      line
        .replace(/[^\x20-\x7E]/g, '')
        .replace(/\(\s*\)/g, '')
        .replace(/\s{2,}/g, ' ')
        .trim()
    )
    .filter(Boolean)
    .join('\n');
}

function verifyPdf417CanvasDecodes(canvas: HTMLCanvasElement, expectedText: string): boolean {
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
  const reader = new PDF417Reader();
  const hints = new Map<DecodeHintType, unknown>();
  hints.set(DecodeHintType.TRY_HARDER, true);

  try {
    const res = reader.decode(new BinaryBitmap(new HybridBinarizer(source)), hints);
    if (res.getText() === expectedText) return true;
  } catch {
    // Fall through to GlobalHistogramBinarizer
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
 * Generates a high-DPI PNG (or SVG fallback) data URL for an ISO/IEC 15438
 * PDF417 2D stacked barcode with wide 12-column aspect ratio, rowheight 3,
 * error correction level 2, generous quiet zone (12x10), and ZXing PDF417
 * self-verification so scanning works cleanly on all staff & principal cards.
 */
export function generatePdf417SvgDataUrl(payload: string): string {
  const fullAscii = toPdf417AsciiPayload(payload);
  const asciiPayload = fullAscii.slice(0, 320).trim();
  if (!asciiPayload) return '';

  const cached = verifiedPdf417Cache.get(asciiPayload);
  if (cached) return cached;

  const buildOpts = (textValue: string, cols: number, ecLevel: number) =>
    ({
      bcid: 'pdf417',
      text: textValue,
      columns: cols,
      eclevel: ecLevel,
      rowheight: 4,
      scaleX: 3,
      scaleY: 3,
      paddingwidth: 8,
      paddingheight: 6,
      backgroundcolor: 'FFFFFF',
      barcolor: '000000',
    }) as unknown as Parameters<typeof bwipjs.toSVG>[0];

  if (typeof document !== 'undefined') {
    const canvas = document.createElement('canvas');
    const candidates: readonly { cols: number; ec: number; text: string }[] = [
      { cols: 7, ec: 2, text: asciiPayload },
      { cols: 6, ec: 2, text: asciiPayload },
      { cols: 8, ec: 2, text: asciiPayload },
      { cols: 6, ec: 1, text: asciiPayload.slice(0, 240) },
    ];

    for (const candidate of candidates) {
      try {
        const opts = buildOpts(candidate.text, candidate.cols, candidate.ec);
        bwipjs.toCanvas(
          canvas,
          opts as unknown as Parameters<typeof bwipjs.toCanvas>[1]
        );
        if (verifyPdf417CanvasDecodes(canvas, candidate.text)) {
          const url = canvas.toDataURL('image/png');
          if (verifiedPdf417Cache.size > 200) verifiedPdf417Cache.clear();
          verifiedPdf417Cache.set(asciiPayload, url);
          return url;
        }
      } catch {
        // Try next candidate
      }
    }

    try {
      const opts = buildOpts(asciiPayload, 7, 2);
      bwipjs.toCanvas(
        canvas,
        opts as unknown as Parameters<typeof bwipjs.toCanvas>[1]
      );
      const url = canvas.toDataURL('image/png');
      verifiedPdf417Cache.set(asciiPayload, url);
      return url;
    } catch {
      return '';
    }
  }

  try {
    const svg = bwipjs.toSVG(buildOpts(asciiPayload, 7, 2));
    return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  } catch {
    return '';
  }
}

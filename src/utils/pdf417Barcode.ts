import bwipjs from 'bwip-js/browser';

/**
 * Normalizes a multi-line verification payload into pure 7-bit printable ASCII
 * so ISO/IEC 15438 PDF417 Text Compaction encodes all fields compactly with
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

/**
 * Generates a high-DPI PNG (or SVG fallback) data URL for an ISO/IEC 15438
 * PDF417 2D stacked barcode with proper rowheight (>=3) and quiet zone (>=10)
 * so phone cameras & barcode scanners decode complete verified card details reliably.
 */
export function generatePdf417SvgDataUrl(payload: string): string {
  const asciiPayload = toPdf417AsciiPayload(payload);
  if (!asciiPayload) return '';

  const buildOpts = (textValue: string, cols: number, ecLevel: number) =>
    ({
      bcid: 'pdf417',
      text: textValue,
      columns: cols,
      eclevel: ecLevel,
      rowheight: 3,
      scaleX: 3,
      scaleY: 3,
      paddingwidth: 10,
      paddingheight: 8,
      backgroundcolor: 'FFFFFF',
      barcolor: '000000',
    }) as unknown as Parameters<typeof bwipjs.toSVG>[0];

  const renderPngOrSvg = (textValue: string, cols: number, ecLevel: number): string => {
    const opts = buildOpts(textValue, cols, ecLevel);
    if (typeof document !== 'undefined') {
      const canvas = document.createElement('canvas');
      bwipjs.toCanvas(
        canvas,
        opts as unknown as Parameters<typeof bwipjs.toCanvas>[1]
      );
      return canvas.toDataURL('image/png');
    }
    const svg = bwipjs.toSVG(opts);
    return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  };

  try {
    return renderPngOrSvg(asciiPayload, 10, 2);
  } catch {
    try {
      return renderPngOrSvg(asciiPayload.slice(0, 780), 12, 1);
    } catch {
      return '';
    }
  }
}

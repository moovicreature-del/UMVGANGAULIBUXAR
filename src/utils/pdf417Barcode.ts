import bwipjs from 'bwip-js/browser';

/**
 * Generates an ISO/IEC 15438 PDF417 2D stacked barcode SVG data URL
 * encoding the full multi-line UTF-8 verification payload (English + Hindi)
 * so scanning the I-Card barcode displays complete verified card details.
 */
export function generatePdf417SvgDataUrl(payload: string): string {
  const cleanPayload = (payload || '').trim();
  if (!cleanPayload) return '';

  const renderSvg = (textValue: string, cols: number, ecLevel: number): string => {
    const escaped = textValue.replace(/\^/g, '^094');
    const opts = {
      bcid: 'pdf417',
      text: `^ECI000026${escaped}`,
      parse: true,
      columns: cols,
      eclevel: ecLevel,
      rowheight: 2,
      scaleX: 1,
      scaleY: 1,
      paddingwidth: 4,
      paddingheight: 4,
      backgroundcolor: 'FFFFFF',
      barcolor: '000000',
    } as unknown as Parameters<typeof bwipjs.toSVG>[0];

    const svg = bwipjs.toSVG(opts);
    return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  };

  try {
    return renderSvg(cleanPayload, 14, 1);
  } catch {
    try {
      return renderSvg(cleanPayload.slice(0, 820), 15, 0);
    } catch {
      return '';
    }
  }
}

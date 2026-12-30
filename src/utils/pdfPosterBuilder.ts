export const OFFICIAL_SCHOOL_WEBSITE_URL = 'https://umvgangaulibuxar-psi.vercel.app';
export const OFFICIAL_SCHOOL_SHARE_URL = `${OFFICIAL_SCHOOL_WEBSITE_URL}/share`;
export const OFFICIAL_FACEBOOK_URL = 'https://www.facebook.com/umvgangaulibuxar';
export const OFFICIAL_WHATSAPP_DISPLAY = '+91 79798 26534';
export const OFFICIAL_WHATSAPP_NUMBER = '917979826534';
export const OFFICIAL_WHATSAPP_CHAT_URL = `https://wa.me/${OFFICIAL_WHATSAPP_NUMBER}`;

export interface PdfPageLink {
  /** Top-left X in canvas pixels */
  x: number;
  /** Top-left Y in canvas pixels */
  y: number;
  /** Width in canvas pixels */
  w: number;
  /** Height in canvas pixels */
  h: number;
  /** Target URI */
  uri: string;
}

export interface PdfImageOverlay {
  /** Key to deduplicate identical embedded images across all PDF pages */
  cacheKey: string;
  /** Top-left X in canvas pixels */
  x: number;
  /** Top-left Y in canvas pixels */
  y: number;
  /** Rendered width in canvas pixels */
  w: number;
  /** Rendered height in canvas pixels */
  h: number;
  /** Source RGB image pixel width */
  imgWidth: number;
  /** Source RGB image pixel height */
  imgHeight: number;
  /** RFC-1950 zlib/deflate compressed DeviceRGB bytes (3 bytes/pixel) — legacy shorthand */
  flateRgbBytes?: Uint8Array;
  /** Encoded image stream bytes (either FlateDecode RGB or DCTDecode JPEG) */
  imageBytes?: Uint8Array;
  /** PDF stream compression filter (defaults to 'FlateDecode') */
  filter?: 'FlateDecode' | 'DCTDecode';
  /** Clip image cleanly to a vector circle */
  clipCircle?: boolean;
  /** Optional vector circle ring stroke color (e.g. '#0C7D3E') */
  ringColorHex?: string;
  /** Stroke thickness ratio relative to circle diameter */
  ringWidthRatio?: number;
}

export const PDF_MM_TO_PT = 72 / 25.4;

export interface PdfImageRectMm {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface PdfJpegPageInput {
  jpegBytes: Uint8Array;
  widthPx: number;
  heightPx: number;
  links?: PdfPageLink[];
  overlays?: PdfImageOverlay[];
  /** Optional exact physical PDF page width in millimeters (e.g. 54 for CR80 PVC, 210 for A4) */
  pageWidthMm?: number;
  /** Optional exact physical PDF page height in millimeters (e.g. 85.6 for CR80 PVC, 297 for A4) */
  pageHeightMm?: number;
  /** Optional exact physical placement rect (mm from top-left) for the raster page & overlays */
  imageRectMm?: PdfImageRectMm;
}

function escapePdfString(str: string): string {
  return str.replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');
}

function parseHexToPdfRgb(hex: string): string {
  const clean = hex.replace('#', '').trim();
  if (clean.length !== 6) return '0.047 0.490 0.243';
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  if ([r, g, b].some((v) => Number.isNaN(v))) return '0.047 0.490 0.243';
  return `${r.toFixed(3)} ${g.toFixed(3)} ${b.toFixed(3)}`;
}

function buildPdfEllipsePath(cx: number, cy: number, rx: number, ry: number): string {
  const k = 0.5522847498;
  const ox = rx * k;
  const oy = ry * k;
  return [
    `${(cx + rx).toFixed(3)} ${cy.toFixed(3)} m`,
    `${(cx + rx).toFixed(3)} ${(cy + oy).toFixed(3)} ${(cx + ox).toFixed(3)} ${(cy + ry).toFixed(3)} ${cx.toFixed(3)} ${(cy + ry).toFixed(3)} c`,
    `${(cx - ox).toFixed(3)} ${(cy + ry).toFixed(3)} ${(cx - rx).toFixed(3)} ${(cy + oy).toFixed(3)} ${(cx - rx).toFixed(3)} ${cy.toFixed(3)} c`,
    `${(cx - rx).toFixed(3)} ${(cy - oy).toFixed(3)} ${(cx - ox).toFixed(3)} ${(cy - ry).toFixed(3)} ${cx.toFixed(3)} ${(cy - ry).toFixed(3)} c`,
    `${(cx + ox).toFixed(3)} ${(cy - ry).toFixed(3)} ${(cx + rx).toFixed(3)} ${(cy - oy).toFixed(3)} ${(cx + rx).toFixed(3)} ${cy.toFixed(3)} c`,
    'h',
  ].join('\n');
}

export function dataUrlToUint8Array(dataUrl: string): Uint8Array {
  const base64 = dataUrl.split(',')[1] || '';
  const binStr = atob(base64);
  const bytes = new Uint8Array(binStr.length);
  for (let i = 0; i < binStr.length; i++) {
    bytes[i] = binStr.charCodeAt(i);
  }
  return bytes;
}

export function loadImageSafe(src?: string): Promise<HTMLImageElement | null> {
  if (!src) return Promise.resolve(null);
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    const timer = setTimeout(() => resolve(null), 2400);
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

export function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

export function wrapCanvasLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const words = text.trim().split(/\s+/);
  const lines: string[] = [];
  let currentLine = '';

  for (const word of words) {
    const testLine = currentLine ? `${currentLine} ${word}` : word;
    if (ctx.measureText(testLine).width <= maxWidth) {
      currentLine = testLine;
    } else {
      if (currentLine) lines.push(currentLine);
      currentLine = word;
    }
  }
  if (currentLine) lines.push(currentLine);
  return lines;
}

/**
 * Pure-TypeScript %PDF-1.4 builder supporting proportional page sizing,
 * lossless deduplicated /FlateDecode RGB circular overlays (ultra-crisp logos at any zoom),
 * and clickable PDF /Link /URI annotations over canvas coordinates.
 */
export function buildPdfFromJpegPages(pages: PdfJpegPageInput[]): Blob {
  const encoder = new TextEncoder();
  const chunks: Uint8Array[] = [];
  let byteOffset = 0;

  const pushStr = (s: string) => {
    const b = encoder.encode(s);
    chunks.push(b);
    byteOffset += b.length;
  };
  const pushBytes = (b: Uint8Array) => {
    chunks.push(b);
    byteOffset += b.length;
  };

  // Pre-assign object IDs cleanly:
  // 1 = Catalog, 2 = Pages
  let nextObjId = 3;

  // Deduplicate high-resolution overlay images once across the entire PDF
  const sharedOverlayMap = new Map<
    string,
    {
      objId: number;
      xObjName: string;
      imgWidth: number;
      imgHeight: number;
      imageBytes: Uint8Array;
      filter: 'FlateDecode' | 'DCTDecode';
    }
  >();
  for (const page of pages) {
    for (const ov of page.overlays || []) {
      const streamBytes = ov.imageBytes || ov.flateRgbBytes;
      if (!streamBytes || streamBytes.length === 0) continue;
      if (!sharedOverlayMap.has(ov.cacheKey)) {
        const idx = sharedOverlayMap.size;
        sharedOverlayMap.set(ov.cacheKey, {
          objId: nextObjId++,
          xObjName: `Ov${idx}`,
          imgWidth: ov.imgWidth,
          imgHeight: ov.imgHeight,
          imageBytes: streamBytes,
          filter: ov.filter === 'DCTDecode' ? 'DCTDecode' : 'FlateDecode',
        });
      }
    }
  }

  const pageEntries = pages.map((page) => {
    const pageId = nextObjId++;
    const contentId = nextObjId++;
    const imageId = nextObjId++;
    const annotIds = (page.links || []).map(() => nextObjId++);
    return { page, pageId, contentId, imageId, annotIds };
  });

  const totalObjects = nextObjId - 1;
  const offsets: number[] = new Array(totalObjects + 1).fill(0);

  pushStr('%PDF-1.4\n%\xFF\xFF\xFF\xFF\n');

  offsets[1] = byteOffset;
  pushStr('1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n');

  const kidsRefs = pageEntries.map((e) => `${e.pageId} 0 R`).join(' ');
  offsets[2] = byteOffset;
  pushStr(`2 0 obj\n<< /Type /Pages /Kids [ ${kidsRefs} ] /Count ${pages.length} >>\nendobj\n`);

  // Emit each shared high-resolution RGB overlay XObject once
  for (const entry of sharedOverlayMap.values()) {
    offsets[entry.objId] = byteOffset;
    pushStr(
      `${entry.objId} 0 obj\n<< /Type /XObject /Subtype /Image /Width ${entry.imgWidth} /Height ${entry.imgHeight} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /${entry.filter} /Interpolate true /Length ${entry.imageBytes.length} >>\nstream\n`
    );
    pushBytes(entry.imageBytes);
    pushStr('\nendstream\nendobj\n');
  }

  for (const entry of pageEntries) {
    const { page, pageId, contentId, imageId, annotIds } = entry;
    const isLandscape = page.widthPx > page.heightPx;
    const hasExactMm =
      typeof page.pageWidthMm === 'number' &&
      page.pageWidthMm > 0 &&
      typeof page.pageHeightMm === 'number' &&
      page.pageHeightMm > 0;
    const ptW = hasExactMm
      ? (page.pageWidthMm as number) * PDF_MM_TO_PT
      : isLandscape
      ? (595.28 * page.widthPx) / page.heightPx
      : 595.28;
    const ptH = hasExactMm
      ? (page.pageHeightMm as number) * PDF_MM_TO_PT
      : isLandscape
      ? 595.28
      : (595.28 * page.heightPx) / page.widthPx;

    // Optional physical placement box (top-left origin in mm -> PDF bottom-left origin in pt)
    const drawW = page.imageRectMm ? page.imageRectMm.w * PDF_MM_TO_PT : ptW;
    const drawH = page.imageRectMm ? page.imageRectMm.h * PDF_MM_TO_PT : ptH;
    const drawX = page.imageRectMm ? page.imageRectMm.x * PDF_MM_TO_PT : 0;
    const drawY = page.imageRectMm
      ? ptH - (page.imageRectMm.y + page.imageRectMm.h) * PDF_MM_TO_PT
      : 0;

    const pageOverlayRefs = new Map<string, number>();
    for (const ov of page.overlays || []) {
      const shared = sharedOverlayMap.get(ov.cacheKey);
      if (shared) pageOverlayRefs.set(shared.xObjName, shared.objId);
    }
    const overlayXObjDict = Array.from(pageOverlayRefs.entries())
      .map(([name, id]) => `/${name} ${id} 0 R`)
      .join(' ');

    const annotsField =
      annotIds.length > 0 ? ` /Annots [ ${annotIds.map((id) => `${id} 0 R`).join(' ')} ]` : '';

    offsets[pageId] = byteOffset;
    pushStr(
      `${pageId} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${ptW.toFixed(2)} ${ptH.toFixed(
        2
      )}] /Resources << /XObject << /Im0 ${imageId} 0 R${
        overlayXObjDict ? ` ${overlayXObjDict}` : ''
      } >> >> /Contents ${contentId} 0 R${annotsField} >>\nendobj\n`
    );

    const streamParts: string[] = [
      `q\n${drawW.toFixed(3)} 0 0 ${drawH.toFixed(3)} ${drawX.toFixed(3)} ${drawY.toFixed(
        3
      )} cm\n/Im0 Do\nQ\n`,
    ];

    for (const ov of page.overlays || []) {
      const shared = sharedOverlayMap.get(ov.cacheKey);
      if (!shared) continue;
      const x1 = drawX + (ov.x / page.widthPx) * drawW;
      const wPt = (ov.w / page.widthPx) * drawW;
      const hPt = (ov.h / page.heightPx) * drawH;
      const y1 = drawY + drawH - ((ov.y + ov.h) / page.heightPx) * drawH;
      const cx = x1 + wPt / 2;
      const cy = y1 + hPt / 2;
      const rx = wPt / 2;
      const ry = hPt / 2;

      if (ov.clipCircle) {
        // Clip cleanly to the exact vector circle and draw a crisp white backing before the high-res image
        streamParts.push(
          `q\n${buildPdfEllipsePath(cx, cy, rx, ry)}\nW n\n1 1 1 rg\n${buildPdfEllipsePath(
            cx,
            cy,
            rx,
            ry
          )}\nf\n${wPt.toFixed(3)} 0 0 ${hPt.toFixed(3)} ${x1.toFixed(3)} ${y1.toFixed(
            3
          )} cm\n/${shared.xObjName} Do\nQ\n`
        );
        if (ov.ringColorHex) {
          const ringW = Math.max(0.35, Math.min(wPt, hPt) * (ov.ringWidthRatio ?? 0.025));
          streamParts.push(
            `q\n${parseHexToPdfRgb(ov.ringColorHex)} RG\n${ringW.toFixed(3)} w\n${buildPdfEllipsePath(
              cx,
              cy,
              Math.max(0.5, rx - ringW * 0.25),
              Math.max(0.5, ry - ringW * 0.25)
            )}\nS\nQ\n`
          );
        }
      } else {
        streamParts.push(
          `q\n${wPt.toFixed(3)} 0 0 ${hPt.toFixed(3)} ${x1.toFixed(3)} ${y1.toFixed(
            3
          )} cm\n/${shared.xObjName} Do\nQ\n`
        );
      }
    }

    const streamBytes = encoder.encode(streamParts.join(''));
    offsets[contentId] = byteOffset;
    pushStr(`${contentId} 0 obj\n<< /Length ${streamBytes.length} >>\nstream\n`);
    pushBytes(streamBytes);
    pushStr('\nendstream\nendobj\n');

    offsets[imageId] = byteOffset;
    pushStr(
      `${imageId} 0 obj\n<< /Type /XObject /Subtype /Image /Width ${page.widthPx} /Height ${page.heightPx} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${page.jpegBytes.length} >>\nstream\n`
    );
    pushBytes(page.jpegBytes);
    pushStr('\nendstream\nendobj\n');

    (page.links || []).forEach((link, idx) => {
      const annotId = annotIds[idx];
      const x1 = drawX + (link.x / page.widthPx) * drawW;
      const x2 = drawX + ((link.x + link.w) / page.widthPx) * drawW;
      const y2 = drawY + drawH - (link.y / page.heightPx) * drawH;
      const y1 = drawY + drawH - ((link.y + link.h) / page.heightPx) * drawH;
      const safeUri = escapePdfString(link.uri);

      offsets[annotId] = byteOffset;
      pushStr(
        `${annotId} 0 obj\n<< /Type /Annot /Subtype /Link /Rect [${x1.toFixed(2)} ${y1.toFixed(
          2
        )} ${x2.toFixed(2)} ${y2.toFixed(
          2
        )}] /Border [0 0 0] /A << /Type /Action /S /URI /URI (${safeUri}) >> >>\nendobj\n`
      );
    });
  }

  const xrefOffset = byteOffset;
  pushStr(`xref\n0 ${totalObjects + 1}\n`);
  pushStr('0000000000 65535 f \n');
  for (let id = 1; id <= totalObjects; id++) {
    pushStr(`${String(offsets[id]).padStart(10, '0')} 00000 n \n`);
  }

  pushStr(
    `trailer\n<< /Size ${totalObjects + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`
  );

  return new Blob(chunks as BlobPart[], { type: 'application/pdf' });
}

export function triggerBlobDownload(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 10000);
}

export function triggerDataUrlDownload(dataUrl: string, fileName: string) {
  const link = document.createElement('a');
  link.href = dataUrl;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

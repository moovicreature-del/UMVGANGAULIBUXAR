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

export interface PdfJpegPageInput {
  jpegBytes: Uint8Array;
  widthPx: number;
  heightPx: number;
  links?: PdfPageLink[];
}

function escapePdfString(str: string): string {
  return str.replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');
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
 * Pure-TypeScript %PDF-1.4 builder supporting proportional page sizing and
 * clickable PDF /Link /URI annotations over canvas coordinates.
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

  for (const entry of pageEntries) {
    const { page, pageId, contentId, imageId, annotIds } = entry;
    const isLandscape = page.widthPx > page.heightPx;
    const ptW = isLandscape ? (595.28 * page.widthPx) / page.heightPx : 595.28;
    const ptH = isLandscape ? 595.28 : (595.28 * page.heightPx) / page.widthPx;

    const annotsField =
      annotIds.length > 0 ? ` /Annots [ ${annotIds.map((id) => `${id} 0 R`).join(' ')} ]` : '';

    offsets[pageId] = byteOffset;
    pushStr(
      `${pageId} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${ptW.toFixed(2)} ${ptH.toFixed(
        2
      )}] /Resources << /XObject << /Im0 ${imageId} 0 R >> >> /Contents ${contentId} 0 R${annotsField} >>\nendobj\n`
    );

    const streamStr = `q\n${ptW.toFixed(2)} 0 0 ${ptH.toFixed(2)} 0 0 cm\n/Im0 Do\nQ\n`;
    const streamBytes = encoder.encode(streamStr);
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
      const x1 = (link.x / page.widthPx) * ptW;
      const x2 = ((link.x + link.w) / page.widthPx) * ptW;
      const y2 = ptH - (link.y / page.heightPx) * ptH;
      const y1 = ptH - ((link.y + link.h) / page.heightPx) * ptH;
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

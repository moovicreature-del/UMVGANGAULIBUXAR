import {
  buildPdfFromJpegPages,
  dataUrlToUint8Array,
  triggerBlobDownload,
  triggerDataUrlDownload,
} from './pdfPosterBuilder';

export type DocumentExportFormat = 'jpg' | 'pdf';

const dataUrlCache = new Map<string, string>();
let cachedCssText: string | null = null;

export function sanitizeFileBaseName(raw: string, fallback = 'umv-gangauli-document'): string {
  const cleaned = raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9\-_]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 72);
  return cleaned || fallback;
}

function readBlobAsDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      if (typeof reader.result === 'string') resolve(reader.result);
      else reject(new Error('Failed to read blob'));
    };
    reader.onerror = () => reject(new Error('FileReader error'));
    reader.readAsDataURL(blob);
  });
}

async function resolveImageToDataUrl(rawSrc: string): Promise<string> {
  const trimmed = rawSrc.trim();
  if (!trimmed || trimmed.startsWith('data:')) {
    return trimmed;
  }

  let absUrl = trimmed;
  try {
    absUrl = new URL(trimmed, window.location.href).href;
  } catch {
    absUrl = trimmed;
  }

  const hit = dataUrlCache.get(absUrl);
  if (hit) return hit;

  try {
    const resp = await fetch(absUrl, { mode: 'cors', credentials: 'same-origin' });
    if (resp.ok) {
      const blob = await resp.blob();
      const dataUrl = await readBlobAsDataUrl(blob);
      dataUrlCache.set(absUrl, dataUrl);
      return dataUrl;
    }
  } catch {
    // Fallback below
  }

  // Fallback: CORS-enabled Image -> Canvas
  const canvasDataUrl = await new Promise<string>((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    const timer = setTimeout(() => resolve(''), 2500);
    img.onload = () => {
      clearTimeout(timer);
      try {
        const w = img.naturalWidth || 200;
        const h = img.naturalHeight || 200;
        const c = document.createElement('canvas');
        c.width = w;
        c.height = h;
        const ctx = c.getContext('2d');
        if (!ctx) {
          resolve('');
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        resolve(c.toDataURL('image/png'));
      } catch {
        resolve('');
      }
    };
    img.onerror = () => {
      clearTimeout(timer);
      resolve('');
    };
    img.src = absUrl;
  });

  if (canvasDataUrl) {
    dataUrlCache.set(absUrl, canvasDataUrl);
  }
  return canvasDataUrl;
}

async function collectDocumentCssText(): Promise<string> {
  if (cachedCssText !== null) return cachedCssText;

  const chunks: string[] = [
    `:root {
      --font-display: 'Fraunces', 'Noto Sans Devanagari', Georgia, serif;
      --font-sans: 'Plus Jakarta Sans', 'Noto Sans Devanagari', system-ui, sans-serif;
      --font-mono: 'IBM Plex Mono', ui-monospace, monospace;
    }`,
    `* { box-sizing: border-box; }`,
    `body { margin: 0; font-family: var(--font-sans); color: #1C1917; }`,
    `h1, h2, h3, .font-display { font-family: var(--font-display); }`,
    `.font-mono-tabular { font-family: var(--font-mono); font-variant-numeric: tabular-nums; }`,
  ];

  const sheets = Array.from(document.styleSheets);
  for (const sheet of sheets) {
    try {
      const rules = sheet.cssRules;
      if (rules) {
        const ruleTexts: string[] = [];
        for (let i = 0; i < rules.length; i++) {
          ruleTexts.push(rules[i].cssText);
        }
        chunks.push(ruleTexts.join('\n'));
      }
    } catch {
      // Cross-origin stylesheet (e.g. Google Fonts) — skip safely
      if (sheet.href && sheet.href.startsWith(window.location.origin)) {
        try {
          const resp = await fetch(sheet.href);
          if (resp.ok) {
            chunks.push(await resp.text());
          }
        } catch {
          // Ignore unreadable stylesheet
        }
      }
    }
  }

  const combined = chunks.join('\n').replace(/]]>/g, '');
  cachedCssText = combined;
  return combined;
}

function getTargetDimensions(el: HTMLElement): { width: number; height: number } {
  const rect = el.getBoundingClientRect();
  const width = Math.max(Math.ceil(el.scrollWidth), Math.ceil(rect.width), 340);
  const height = Math.max(Math.ceil(el.scrollHeight), Math.ceil(rect.height), 240);
  return { width, height };
}

/**
 * Captures a live React/DOM document card cleanly into a crisp white-backed JPEG Data URL
 * using SVG <foreignObject> + inlined data-URI images + full live CSS rules.
 */
export async function captureElementToJpegDataUrl(
  element: HTMLElement
): Promise<{ dataUrl: string; widthPx: number; heightPx: number }> {
  const { width, height } = getTargetDimensions(element);
  const clone = element.cloneNode(true) as HTMLElement;

  // Strip interactive/no-print controls nested inside printable wrappers
  clone.querySelectorAll('.no-print').forEach((node) => node.remove());

  // Freeze target sizing & flatten outer shadows for crisp print/poster surface
  clone.style.width = `${width}px`;
  clone.style.minWidth = `${width}px`;
  clone.style.maxWidth = `${width}px`;
  clone.style.margin = '0';
  clone.style.boxShadow = 'none';

  // Inline every <img> inside the clone so Canvas export is never CORS-tainted
  const clonedImages = Array.from(clone.querySelectorAll('img'));
  await Promise.all(
    clonedImages.map(async (img) => {
      const srcAttr = img.getAttribute('src') || '';
      if (!srcAttr) return;
      const inlined = await resolveImageToDataUrl(srcAttr);
      if (inlined) {
        img.setAttribute('src', inlined);
      } else {
        // Transparent 1x1 pixel fallback prevents SecurityError canvas taint on unreachable third-party hosts
        img.setAttribute(
          'src',
          'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7'
        );
      }
      img.removeAttribute('srcset');
    })
  );

  // Also ensure SVG <image> elements (if any) are inlined
  const svgImages = Array.from(clone.querySelectorAll('image'));
  await Promise.all(
    svgImages.map(async (svgImg) => {
      const hrefAttr = svgImg.getAttribute('href') || svgImg.getAttribute('xlink:href') || '';
      if (!hrefAttr || hrefAttr.startsWith('data:')) return;
      const inlined = await resolveImageToDataUrl(hrefAttr);
      if (inlined) {
        svgImg.setAttribute('href', inlined);
        svgImg.removeAttribute('xlink:href');
      }
    })
  );

  const cssText = await collectDocumentCssText();

  const xhtmlWrapper = document.createElementNS('http://www.w3.org/1999/xhtml', 'div');
  xhtmlWrapper.setAttribute('xmlns', 'http://www.w3.org/1999/xhtml');
  xhtmlWrapper.style.width = `${width}px`;
  xhtmlWrapper.style.height = `${height}px`;
  xhtmlWrapper.style.backgroundColor = '#FFFFFF';
  xhtmlWrapper.style.margin = '0';
  xhtmlWrapper.style.padding = '0';
  xhtmlWrapper.style.overflow = 'hidden';
  xhtmlWrapper.appendChild(clone);

  const serializedBody = new XMLSerializer().serializeToString(xhtmlWrapper);

  const svgMarkup = [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">`,
    `<defs><style type="text/css"><![CDATA[${cssText}]]></style></defs>`,
    `<rect x="0" y="0" width="${width}" height="${height}" fill="#FFFFFF"/>`,
    `<foreignObject x="0" y="0" width="${width}" height="${height}">`,
    serializedBody,
    `</foreignObject>`,
    `</svg>`,
  ].join('');

  const svgDataUri = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svgMarkup)}`;

  const renderedImg = await new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('SVG foreignObject rasterization failed'));
    img.src = svgDataUri;
  });

  // High-resolution scale (around ~1800-2200px wide for sharp text & signatures)
  const scale = Math.min(2.4, Math.max(1.6, 1850 / width));
  const canvasWidth = Math.round(width * scale);
  const canvasHeight = Math.round(height * scale);

  const canvas = document.createElement('canvas');
  canvas.width = canvasWidth;
  canvas.height = canvasHeight;

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('2D Canvas context unavailable');
  }

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, canvasWidth, canvasHeight);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(renderedImg, 0, 0, canvasWidth, canvasHeight);

  const jpegDataUrl = canvas.toDataURL('image/jpeg', 0.94);
  return {
    dataUrl: jpegDataUrl,
    widthPx: canvasWidth,
    heightPx: canvasHeight,
  };
}

export async function downloadElementAsJpg(
  element: HTMLElement | null,
  fileBaseName: string
): Promise<boolean> {
  if (!element) return false;
  try {
    const { dataUrl } = await captureElementToJpegDataUrl(element);
    triggerDataUrlDownload(dataUrl, `${sanitizeFileBaseName(fileBaseName)}.jpg`);
    return true;
  } catch (err) {
    console.error('JPG export error:', err);
    return false;
  }
}

export async function downloadElementAsPdf(
  element: HTMLElement | null,
  fileBaseName: string
): Promise<boolean> {
  if (!element) return false;
  try {
    const { dataUrl, widthPx, heightPx } = await captureElementToJpegDataUrl(element);
    const jpegBytes = dataUrlToUint8Array(dataUrl);
    const pdfBlob = buildPdfFromJpegPages([{ jpegBytes, widthPx, heightPx }]);
    triggerBlobDownload(pdfBlob, `${sanitizeFileBaseName(fileBaseName)}.pdf`);
    return true;
  } catch (err) {
    console.error('PDF export error:', err);
    return false;
  }
}

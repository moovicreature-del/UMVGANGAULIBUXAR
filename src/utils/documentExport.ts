import {
  buildPdfFromJpegPages,
  dataUrlToUint8Array,
  PdfImageOverlay,
  PdfJpegPageInput,
  triggerBlobDownload,
  triggerDataUrlDownload,
} from './pdfPosterBuilder';
import { getDarkenedInkDataUrl, InkDarkenMode } from './inkDarkener';

export type DocumentExportFormat = 'jpg' | 'pdf';

/** ISO/IEC 7810 ID-1 (CR80) vertical PVC card physical dimensions in millimeters */
export const PVC_CARD_WIDTH_MM = 54;
export const PVC_CARD_HEIGHT_MM = 85.6;
export const PVC_CARD_CSS_WIDTH_PX = 360;
export const PVC_CARD_CSS_HEIGHT_PX = 571; // round(360 * 85.6 / 54)
export const PVC_CARD_PX_PER_MM = PVC_CARD_CSS_WIDTH_PX / PVC_CARD_WIDTH_MM;

const dataUrlCache = new Map<string, string>();

interface CachedLogoOverlayAsset {
  imgWidth: number;
  imgHeight: number;
  imageBytes: Uint8Array;
  filter: 'FlateDecode' | 'DCTDecode';
}

const logoOverlayCache = new Map<string, Promise<CachedLogoOverlayAsset | null>>();

async function deflateBytesRfc1950Chunked(raw: Uint8Array): Promise<Uint8Array | null> {
  if (typeof CompressionStream === 'undefined') return null;
  try {
    const cs = new CompressionStream('deflate');
    const writer = cs.writable.getWriter();
    const readPromise = new Response(cs.readable).arrayBuffer();
    const chunkSize = 262144; // 256 KB chunks avoid mobile Chrome/WebView OOM spikes
    for (let offset = 0; offset < raw.length; offset += chunkSize) {
      const slice = raw.subarray(offset, Math.min(offset + chunkSize, raw.length));
      await writer.write(slice as unknown as BufferSource);
    }
    await writer.close();
    const ab = await readPromise;
    const out = new Uint8Array(ab);
    return out.length > 8 ? out : null;
  } catch {
    return null;
  }
}

function loadHtmlImageFromSrc(src: string, timeoutMs = 4500): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const el = new Image();
    if (!src.startsWith('data:')) {
      el.crossOrigin = 'anonymous';
    }
    const timer = setTimeout(() => resolve(null), timeoutMs);
    el.onload = () => {
      clearTimeout(timer);
      resolve(el);
    };
    el.onerror = () => {
      clearTimeout(timer);
      resolve(null);
    };
    el.src = src;
  });
}

function drawContainedLogo(
  ctx: CanvasRenderingContext2D,
  source: HTMLImageElement,
  targetX: number,
  targetY: number,
  targetW: number,
  targetH: number
) {
  const natW = source.naturalWidth || targetW;
  const natH = source.naturalHeight || targetH;
  if (natW <= 0 || natH <= 0) {
    ctx.drawImage(source, targetX, targetY, targetW, targetH);
    return;
  }
  const scale = Math.min(targetW / natW, targetH / natH);
  const drawW = natW * scale;
  const drawH = natH * scale;
  const dx = targetX + (targetW - drawW) / 2;
  const dy = targetY + (targetH - drawH) / 2;
  ctx.drawImage(source, dx, dy, drawW, drawH);
}

function renderLogoSourceToCanvas(
  source: HTMLImageElement,
  maxEdge: number
): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D; outW: number; outH: number } | null {
  const natW = source.naturalWidth || 0;
  const natH = source.naturalHeight || 0;
  const isSvgSrc = (source.currentSrc || source.src || '').startsWith('data:image/svg+xml');
  const maxNat = Math.max(natW, natH, 1);
  const side = isSvgSrc ? maxEdge : Math.min(maxEdge, Math.max(512, maxNat));
  const outW = side;
  const outH = side;

  const canvas = document.createElement('canvas');
  canvas.width = outW;
  canvas.height = outH;
  const ctx = canvas.getContext('2d', { alpha: false });
  if (!ctx) return null;

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, outW, outH);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  drawContainedLogo(ctx, source, 0, 0, outW, outH);
  return { canvas, ctx, outW, outH };
}

async function resolveDecodedLogoImage(
  rawSrc: string,
  liveFallbackImg?: HTMLImageElement
): Promise<HTMLImageElement | null> {
  const trimmed = rawSrc.trim();
  if (!trimmed) return null;

  let absUrl = trimmed;
  if (!trimmed.startsWith('data:')) {
    try {
      absUrl = new URL(trimmed, window.location.href).href;
    } catch {
      absUrl = trimmed;
    }
  }

  let img: HTMLImageElement | null = null;
  const dataUrl = await resolveImageToDataUrl(trimmed);
  if (dataUrl && dataUrl.startsWith('data:')) {
    img = await loadHtmlImageFromSrc(dataUrl);
  }
  if (!img && liveFallbackImg && liveFallbackImg.complete && liveFallbackImg.naturalWidth > 0) {
    img = liveFallbackImg;
  }
  if (!img) {
    img = await loadHtmlImageFromSrc(absUrl);
  }
  return img;
}

async function getHighResLogoOverlayAsset(
  rawSrc: string,
  liveFallbackImg?: HTMLImageElement
): Promise<CachedLogoOverlayAsset | null> {
  const trimmed = rawSrc.trim();
  if (!trimmed) return null;

  let absUrl = trimmed;
  if (!trimmed.startsWith('data:')) {
    try {
      absUrl = new URL(trimmed, window.location.href).href;
    } catch {
      absUrl = trimmed;
    }
  }

  const cached = logoOverlayCache.get(absUrl);
  if (cached) return cached;

  const task = (async (): Promise<CachedLogoOverlayAsset | null> => {
    try {
      const img = await resolveDecodedLogoImage(trimmed, liveFallbackImg);
      if (!img) return null;

      // Primary path: 1200x1200 lossless /FlateDecode RGB (2,400+ DPI on I-Card logo, ~4.3 MB raw peak)
      const flateTarget = renderLogoSourceToCanvas(img, 1200);
      if (flateTarget) {
        try {
          const { ctx, outW, outH } = flateTarget;
          const rgba = ctx.getImageData(0, 0, outW, outH).data;
          const rgb = new Uint8Array(outW * outH * 3);
          for (let i = 0, j = 0; i < rgba.length; i += 4, j += 3) {
            rgb[j] = rgba[i];
            rgb[j + 1] = rgba[i + 1];
            rgb[j + 2] = rgba[i + 2];
          }
          const flateRgbBytes = await deflateBytesRfc1950Chunked(rgb);
          if (flateRgbBytes && flateRgbBytes.length > 0) {
            return {
              imgWidth: outW,
              imgHeight: outH,
              imageBytes: flateRgbBytes,
              filter: 'FlateDecode',
            };
          }
        } catch {
          // Fall through to zero-dependency DCTDecode JPEG fallback below
        }
      }

      // Guaranteed zero-dependency fallback: 1600x1600 ultra-high-quality JPEG (/Filter /DCTDecode)
      const jpegTarget = renderLogoSourceToCanvas(img, 1600);
      if (jpegTarget) {
        const jpegDataUrl = jpegTarget.canvas.toDataURL('image/jpeg', 0.99);
        if (jpegDataUrl && jpegDataUrl.startsWith('data:image/jpeg')) {
          const jpegBytes = dataUrlToUint8Array(jpegDataUrl);
          if (jpegBytes.length > 0) {
            return {
              imgWidth: jpegTarget.outW,
              imgHeight: jpegTarget.outH,
              imageBytes: jpegBytes,
              filter: 'DCTDecode',
            };
          }
        }
      }

      return null;
    } catch {
      return null;
    }
  })();

  logoOverlayCache.set(absUrl, task);
  const result = await task;
  if (!result) {
    // Never permanently cache transient failures
    logoOverlayCache.delete(absUrl);
  }
  return result;
}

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

function serializeCssRule(rule: CSSRule): string {
  // Handle @media rules against the live browser viewport so high-DPI SVG width never shifts responsive layouts
  if (typeof CSSMediaRule !== 'undefined' && rule instanceof CSSMediaRule) {
    const mediaText = rule.media?.mediaText?.trim() || '';
    if (/\bprint\b/i.test(mediaText)) return '';
    try {
      if (mediaText && mediaText !== 'all' && !window.matchMedia(mediaText).matches) {
        return '';
      }
    } catch {
      // Keep if matchMedia cannot parse an exotic query
    }
    const inner: string[] = [];
    for (let i = 0; i < rule.cssRules.length; i++) {
      const part = serializeCssRule(rule.cssRules[i]);
      if (part) inner.push(part);
    }
    return inner.join('\n');
  }

  // Handle CSSStyleRule (including nested @media rules used by Tailwind CSS v4)
  if (typeof CSSStyleRule !== 'undefined' && rule instanceof CSSStyleRule) {
    const nestedRules = (rule as CSSStyleRule & { cssRules?: CSSRuleList }).cssRules;
    if (nestedRules && nestedRules.length > 0) {
      const nested: string[] = [];
      for (let i = 0; i < nestedRules.length; i++) {
        const part = serializeCssRule(nestedRules[i]);
        if (part) nested.push(part);
      }
      return `${rule.selectorText} { ${rule.style.cssText} ${nested.join('\n')} }`;
    }
    return rule.cssText;
  }

  // Handle @layer / @supports grouping rules recursively
  const groupingRule = rule as CSSRule & { cssRules?: CSSRuleList; name?: string; conditionText?: string };
  if (groupingRule.cssRules && groupingRule.cssRules.length > 0) {
    const inner: string[] = [];
    for (let i = 0; i < groupingRule.cssRules.length; i++) {
      const part = serializeCssRule(groupingRule.cssRules[i]);
      if (part) inner.push(part);
    }
    if (inner.length === 0) return '';
    if (typeof CSSSupportsRule !== 'undefined' && rule instanceof CSSSupportsRule) {
      return `@supports ${rule.conditionText} {\n${inner.join('\n')}\n}`;
    }
    if (typeof groupingRule.name === 'string') {
      return groupingRule.name
        ? `@layer ${groupingRule.name} {\n${inner.join('\n')}\n}`
        : `@layer {\n${inner.join('\n')}\n}`;
    }
    return inner.join('\n');
  }

  return rule.cssText;
}

async function collectDocumentCssText(): Promise<string> {
  const chunks: string[] = [
    `:root {
      --font-display: 'Fraunces', 'Noto Sans Devanagari', Georgia, serif;
      --font-sans: 'Plus Jakarta Sans', 'Noto Sans Devanagari', system-ui, sans-serif;
      --font-mono: 'IBM Plex Mono', ui-monospace, monospace;
    }`,
    `* {
      box-sizing: border-box;
      -webkit-font-smoothing: antialiased;
      -moz-osx-font-smoothing: grayscale;
      text-rendering: geometricPrecision;
      print-color-adjust: exact;
      -webkit-print-color-adjust: exact;
    }`,
    `body { margin: 0; font-family: var(--font-sans); color: #1C1917; }`,
    `h1, h2, h3, .font-display { font-family: var(--font-display); }`,
    `.font-mono-tabular { font-family: var(--font-mono); font-variant-numeric: tabular-nums; }`,
    /* Crisp Ultra-HD high-contrast ink & border rendering for zoomed JPG/PDF exports */
    `.export-crisp-surface {
      backdrop-filter: none !important;
      -webkit-backdrop-filter: none !important;
      color: #0F172A;
      text-rendering: geometricPrecision;
    }`,
    `.export-crisp-surface .text-\\[\\#78716C\\] { color: #3F3A36 !important; }`,
    `.export-crisp-surface .text-\\[\\#57534E\\] { color: #1C1917 !important; }`,
    `.export-crisp-surface .text-\\[\\#1C1917\\] { color: #0F172A !important; }`,
    `.export-crisp-surface .border-\\[\\#E5E0D8\\] { border-color: #BDB4A6 !important; }`,
    `.export-crisp-surface .border-\\[\\#D6CEBE\\] { border-color: #9E9382 !important; }`,
    `.export-crisp-surface .overflow-x-auto { overflow: visible !important; }`,
    `.export-crisp-surface img { image-rendering: auto; }`,
    `.export-crisp-surface img[data-qr-crisp="1"] { image-rendering: pixelated !important; image-rendering: crisp-edges !important; }`,
    `.export-crisp-surface img[data-ink-ready="1"] { filter: none !important; mix-blend-mode: normal !important; opacity: 1 !important; }`,
    `.export-crisp-surface svg { shape-rendering: geometricPrecision; }`,
    `.export-crisp-surface svg[data-barcode-crisp="1"] { shape-rendering: crispEdges !important; }`,
  ];

  const sheets = Array.from(document.styleSheets);
  for (const sheet of sheets) {
    try {
      const rules = sheet.cssRules;
      if (rules) {
        const ruleTexts: string[] = [];
        for (let i = 0; i < rules.length; i++) {
          const serialized = serializeCssRule(rules[i]);
          if (serialized) ruleTexts.push(serialized);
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

  return chunks.join('\n').replace(/]]>/g, '');
}

function getTargetDimensions(el: HTMLElement): { width: number; height: number } {
  const rect = el.getBoundingClientRect();
  let width = Math.max(Math.ceil(el.scrollWidth), Math.ceil(rect.width), 340);

  // Prevent horizontal clipping if nested .overflow-x-auto tables exceed mobile container width
  el.querySelectorAll<HTMLElement>('.overflow-x-auto').forEach((scrollBox) => {
    const extraOverflow = scrollBox.scrollWidth - scrollBox.clientWidth;
    if (extraOverflow > 2) {
      width = Math.max(width, Math.ceil(rect.width + extraOverflow + 16));
    }
  });

  const height = Math.max(Math.ceil(el.scrollHeight), Math.ceil(rect.height), 240);
  return { width, height };
}

/**
 * Captures a live React/DOM document card cleanly into a crisp white-backed JPEG Data URL
 * using native high-DPI SVG <foreignObject> + inlined data-URI images + crisp export CSS.
 */
export async function captureElementToJpegDataUrl(
  element: HTMLElement
): Promise<{
  dataUrl: string;
  widthPx: number;
  heightPx: number;
  overlays: PdfImageOverlay[];
}> {
  if (document.fonts?.ready) {
    await document.fonts.ready.catch(() => {});
  }

  const { width, height } = getTargetDimensions(element);

  // Measure live lossless PDF overlay targets before cloning (handles parent CSS transforms)
  const elRect = element.getBoundingClientRect();
  const layoutW = element.offsetWidth || elRect.width || width;
  const layoutH = element.offsetHeight || elRect.height || height;
  const invTransformX = elRect.width > 0 ? layoutW / elRect.width : 1;
  const invTransformY = elRect.height > 0 ? layoutH / elRect.height : 1;

  const liveOverlaySpecs: Array<{
    src: string;
    imgEl: HTMLImageElement;
    ringColorHex?: string;
    localX: number;
    localY: number;
    localW: number;
    localH: number;
  }> = [];

  element.querySelectorAll<HTMLImageElement>('img[data-pdf-logo-overlay="1"]').forEach((imgEl) => {
    if (imgEl.closest('.no-print')) return;
    const rect = imgEl.getBoundingClientRect();
    if (rect.width < 4 || rect.height < 4) return;
    const src = imgEl.currentSrc || imgEl.getAttribute('src') || '';
    if (!src) return;
    liveOverlaySpecs.push({
      src,
      imgEl,
      ringColorHex: imgEl.getAttribute('data-pdf-logo-ring') || undefined,
      localX: (rect.left - elRect.left) * invTransformX,
      localY: (rect.top - elRect.top) * invTransformY,
      localW: rect.width * invTransformX,
      localH: rect.height * invTransformY,
    });
  });

  const clone = element.cloneNode(true) as HTMLElement;

  // Strip interactive/no-print controls nested inside printable wrappers
  clone.querySelectorAll('.no-print').forEach((node) => node.remove());

  // Preserve live <canvas> contents (e.g., Code-128 barcodes) as raster <img> in the clone
  const liveCanvases = Array.from(element.querySelectorAll('canvas'));
  const clonedCanvases = Array.from(clone.querySelectorAll('canvas'));
  liveCanvases.forEach((liveCanvas, idx) => {
    const clonedCanvas = clonedCanvases[idx];
    if (!clonedCanvas) return;
    try {
      const dataUrl = liveCanvas.toDataURL('image/png');
      if (!dataUrl || dataUrl === 'data:,') return;
      const img = document.createElement('img');
      img.setAttribute('src', dataUrl);
      img.setAttribute('alt', liveCanvas.getAttribute('aria-label') || 'Canvas graphic');
      img.className = clonedCanvas.className;
      img.style.cssText = clonedCanvas.style.cssText;
      clonedCanvas.replaceWith(img);
    } catch {
      // Ignore tainted canvases
    }
  });

  // Freeze target sizing, flatten shadows, and apply crisp export contrast rules
  clone.classList.add('export-crisp-surface');
  clone.style.width = `${width}px`;
  clone.style.minWidth = `${width}px`;
  clone.style.maxWidth = `${width}px`;
  clone.style.margin = '0';
  clone.style.boxShadow = 'none';
  clone.style.backdropFilter = 'none';

  // Inline every <img> inside the clone so Canvas export is never CORS-tainted,
  // and bake Ultra-HD dark ink directly into pixels without CSS filter/blend blur.
  const clonedImages = Array.from(clone.querySelectorAll('img'));
  await Promise.all(
    clonedImages.map(async (img) => {
      const inkMode = img.getAttribute('data-ink-darken') as InkDarkenMode | null;
      const rawInkSrc = img.getAttribute('data-ink-raw') || '';
      const srcAttr = img.getAttribute('src') || '';
      if (!srcAttr && !rawInkSrc) return;

      if (inkMode && (rawInkSrc || srcAttr)) {
        const darkened = await getDarkenedInkDataUrl(rawInkSrc || srcAttr, inkMode);
        if (darkened && darkened.startsWith('data:')) {
          img.setAttribute('src', darkened);
          img.setAttribute('data-ink-ready', '1');
          img.style.filter = 'none';
          img.style.mixBlendMode = 'normal';
          img.style.opacity = '1';
          img.classList.remove('mix-blend-multiply');
          img.removeAttribute('srcset');
          return;
        }
      }

      // Avoid Chrome SVG <foreignObject> 1x compositor downscaling on photo contrast filters
      if (img.style.filter && img.style.filter.includes('contrast(1.0')) {
        img.style.filter = 'none';
      }

      const inlined = await resolveImageToDataUrl(srcAttr || rawInkSrc);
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

  // Compute crisp ultra-HD scale safely within mobile/iOS/Android canvas limits (~15.5MP, max 5000px edge)
  const targetMinWidth = width < 520 ? 2800 : 4096;
  const maxDesiredScale = width < 520 ? 6.5 : 5.5;
  const desiredScale = Math.min(maxDesiredScale, Math.max(2.5, targetMinWidth / width));
  const areaLimitScale = Math.sqrt(15_500_000 / Math.max(1, width * height));
  const dimLimitScale = 5000 / Math.max(width, height, 1);
  const scale = Math.max(1.5, Math.min(desiredScale, areaLimitScale, dimLimitScale));
  const canvasWidth = Math.round(width * scale);
  const canvasHeight = Math.round(height * scale);

  // Render <svg> natively at full canvasWidth x canvasHeight so vector text, seals & QR codes never upscale from 1x
  const svgMarkup = [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${canvasWidth}" height="${canvasHeight}" viewBox="0 0 ${width} ${height}">`,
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

  if (typeof renderedImg.decode === 'function') {
    await renderedImg.decode().catch(() => {});
  }

  const canvas = document.createElement('canvas');
  canvas.width = canvasWidth;
  canvas.height = canvasHeight;

  const ctx = canvas.getContext('2d', { alpha: false });
  if (!ctx) {
    throw new Error('2D Canvas context unavailable');
  }

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, canvasWidth, canvasHeight);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(renderedImg, 0, 0, canvasWidth, canvasHeight);

  // Bypass Chrome/Android SVG <foreignObject> 1x logo downscaling on BOTH JPG and PDF base layers
  const overlays: PdfImageOverlay[] = [];
  if (liveOverlaySpecs.length > 0) {
    await Promise.all(
      liveOverlaySpecs.map(async (spec) => {
        const [decodedImg, asset] = await Promise.all([
          resolveDecodedLogoImage(spec.src, spec.imgEl),
          getHighResLogoOverlayAsset(spec.src, spec.imgEl),
        ]);

        if (decodedImg) {
          try {
            const x = spec.localX * scale;
            const y = spec.localY * scale;
            const w = spec.localW * scale;
            const h = spec.localH * scale;
            const cx = x + w / 2;
            const cy = y + h / 2;
            const rx = w / 2;
            const ry = h / 2;

            ctx.save();
            ctx.beginPath();
            ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
            ctx.closePath();
            ctx.clip();
            ctx.fillStyle = '#FFFFFF';
            ctx.fillRect(x, y, w, h);
            ctx.imageSmoothingEnabled = true;
            ctx.imageSmoothingQuality = 'high';
            drawContainedLogo(ctx, decodedImg, x, y, w, h);
            ctx.restore();

            if (spec.ringColorHex) {
              const ringW = Math.max(1.2, Math.min(w, h) * 0.025);
              ctx.save();
              ctx.beginPath();
              ctx.ellipse(
                cx,
                cy,
                Math.max(1, rx - ringW * 0.25),
                Math.max(1, ry - ringW * 0.25),
                0,
                0,
                Math.PI * 2
              );
              ctx.strokeStyle = spec.ringColorHex;
              ctx.lineWidth = ringW;
              ctx.stroke();
              ctx.restore();
            }
          } catch {
            // Keep rasterized base image if direct redraw fails on a tainted element
          }
        }

        if (asset) {
          overlays.push({
            cacheKey: spec.src,
            x: spec.localX * scale,
            y: spec.localY * scale,
            w: spec.localW * scale,
            h: spec.localH * scale,
            imgWidth: asset.imgWidth,
            imgHeight: asset.imgHeight,
            imageBytes: asset.imageBytes,
            filter: asset.filter,
            clipCircle: true,
            ringColorHex: spec.ringColorHex,
            ringWidthRatio: 0.025,
          });
        }
      })
    );
  }

  let jpegDataUrl = canvas.toDataURL('image/jpeg', 0.98);
  if (!jpegDataUrl || jpegDataUrl.length < 100) {
    jpegDataUrl = canvas.toDataURL('image/jpeg', 0.9);
  }

  return {
    dataUrl: jpegDataUrl,
    widthPx: canvasWidth,
    heightPx: canvasHeight,
    overlays,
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

/**
 * Captures every `[data-pvc-card]` face inside a container as an exact CR80
 * vertical PVC PDF page (54 × 85.6 mm) so printers output true card dimensions.
 */
export async function capturePvcCardPdfPages(
  element: HTMLElement
): Promise<PdfJpegPageInput[]> {
  const cardFaces = element.matches('[data-pvc-card]')
    ? [element]
    : Array.from(element.querySelectorAll<HTMLElement>('[data-pvc-card]'));
  const pages: PdfJpegPageInput[] = [];
  for (const face of cardFaces) {
    const captured = await captureElementToJpegDataUrl(face);
    pages.push({
      jpegBytes: dataUrlToUint8Array(captured.dataUrl),
      widthPx: captured.widthPx,
      heightPx: captured.heightPx,
      pageWidthMm: PVC_CARD_WIDTH_MM,
      pageHeightMm: PVC_CARD_HEIGHT_MM,
      overlays: captured.overlays,
    });
  }
  return pages;
}

export async function downloadElementAsPdf(
  element: HTMLElement | null,
  fileBaseName: string
): Promise<boolean> {
  if (!element) return false;
  try {
    const pvcCards = element.matches('[data-pvc-card]')
      ? [element]
      : Array.from(element.querySelectorAll<HTMLElement>('[data-pvc-card]'));
    if (pvcCards.length === 1 || pvcCards.length === 2) {
      const pvcPages = await capturePvcCardPdfPages(element);
      if (pvcPages.length > 0) {
        const pdfBlob = buildPdfFromJpegPages(pvcPages);
        const safeBase = sanitizeFileBaseName(fileBaseName);
        const outName = safeBase.includes('pvc') ? `${safeBase}.pdf` : `${safeBase}-pvc-54x85mm.pdf`;
        triggerBlobDownload(pdfBlob, outName);
        return true;
      }
    }

    const { dataUrl, widthPx, heightPx, overlays } = await captureElementToJpegDataUrl(element);
    const jpegBytes = dataUrlToUint8Array(dataUrl);
    const pdfBlob = buildPdfFromJpegPages([{ jpegBytes, widthPx, heightPx, overlays }]);
    triggerBlobDownload(pdfBlob, `${sanitizeFileBaseName(fileBaseName)}.pdf`);
    return true;
  } catch (err) {
    console.error('PDF export error:', err);
    return false;
  }
}

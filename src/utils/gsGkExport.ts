import { GsGkBookId, GsGkQuestion } from '../data/gsGkData';
import {
  buildPdfFromJpegPages,
  dataUrlToUint8Array,
  drawRoundedRectPath,
  OFFICIAL_SCHOOL_WEBSITE_URL,
  PdfJpegPageInput,
  triggerBlobDownload,
} from './pdfPosterBuilder';

export interface GsGkExportOptions {
  bookId: GsGkBookId;
  bookTitleHi: string;
  bookSubtitleHi: string;
  editionYear: number;
  publisherLabelHi: string;
  sectionLabelHi: string;
  sectionFileSlug: string;
  questions: GsGkQuestion[];
  quizMode: boolean;
  revealedIds: Record<string, boolean>;
  layout?: '2col' | '1col';
}

interface ThemePalette {
  primary: string;
  primaryDark: string;
  softBg: string;
  softBorder: string;
  badgeText: string;
  accentLine: string;
}

export const GSGK_BOOK_THEMES: Record<GsGkBookId, ThemePalette> = {
  'bihar-special': {
    primary: '#B45309',
    primaryDark: '#78350F',
    softBg: '#FFFBEB',
    softBorder: '#FDE68A',
    badgeText: '#FFFFFF',
    accentLine: '#F59E0B',
  },
  'mahesh-barnwal': {
    primary: '#15803D',
    primaryDark: '#14532D',
    softBg: '#F0FDF4',
    softBorder: '#BBF7D0',
    badgeText: '#FFFFFF',
    accentLine: '#22C55E',
  },
  lucent: {
    primary: '#1E3A8A',
    primaryDark: '#172554',
    softBg: '#EFF6FF',
    softBorder: '#BFDBFE',
    badgeText: '#FFFFFF',
    accentLine: '#3B82F6',
  },
  'current-affairs': {
    primary: '#0F766E',
    primaryDark: '#134E4A',
    softBg: '#F0FDFA',
    softBorder: '#99F6E4',
    badgeText: '#FFFFFF',
    accentLine: '#14B8A6',
  },
};

const SCHOOL_NAME_HI = 'उच्च माध्यमिक विद्यालय गंगौली सिमरी बक्सर';
const FONT_FAMILY = "'Noto Sans Devanagari', 'Plus Jakarta Sans', system-ui, -apple-system, sans-serif";

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function buildFileName(opts: GsGkExportOptions): string {
  const safeSlug = opts.sectionFileSlug
    .toLowerCase()
    .replace(/[^a-z0-9\-_]+/g, '-')
    .replace(/^-+|-+$/g, '');
  const modeSuffix = opts.quizMode ? '-quiz' : '';
  return `${opts.bookId}-${opts.editionYear}-${safeSlug || 'all'}-${opts.questions.length}q${modeSuffix}.pdf`;
}

function isAnswerVisible(item: GsGkQuestion, opts: GsGkExportOptions): boolean {
  return !opts.quizMode || Boolean(opts.revealedIds[item.id]);
}

function wrapTextSafe(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const normalized = (text || '').replace(/\s+/g, ' ').trim();
  if (!normalized) return [''];

  const words = normalized.split(' ');
  const lines: string[] = [];
  let current = '';

  const pushLongWord = (word: string) => {
    let chunk = '';
    for (const ch of Array.from(word)) {
      const test = chunk + ch;
      if (ctx.measureText(test).width <= maxWidth) {
        chunk = test;
      } else {
        if (chunk) lines.push(chunk);
        chunk = ch;
      }
    }
    return chunk;
  };

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else if (ctx.measureText(word).width <= maxWidth) {
      if (current) lines.push(current);
      current = word;
    } else {
      if (current) lines.push(current);
      current = pushLongWord(word);
    }
  }
  if (current) lines.push(current);
  return lines.length > 0 ? lines : [''];
}

function measureCard(
  ctx: CanvasRenderingContext2D,
  item: GsGkQuestion,
  cardWidth: number,
  opts: GsGkExportOptions
): {
  height: number;
  qLines: string[];
  aLines: string[];
  showAnswer: boolean;
} {
  const innerPadX = 14;
  const contentWidth = cardWidth - innerPadX * 2;
  const showAnswer = isAnswerVisible(item, opts);

  ctx.font = `700 17px ${FONT_FAMILY}`;
  const qLines = wrapTextSafe(ctx, item.question, contentWidth);

  ctx.font = `600 15.5px ${FONT_FAMILY}`;
  const aLines = showAnswer
    ? wrapTextSafe(ctx, `उत्तर: ${item.answer}`, contentWidth - 16)
    : ['उत्तर: ______________________________'];

  const headerH = 26;
  const qBlockH = qLines.length * 24;
  const aBlockH = aLines.length * 21.5 + 14;
  const totalH = 12 + headerH + 6 + qBlockH + 8 + aBlockH + 12;

  return { height: totalH, qLines, aLines, showAnswer };
}

function drawCard(
  ctx: CanvasRenderingContext2D,
  item: GsGkQuestion,
  num: number,
  x: number,
  y: number,
  w: number,
  h: number,
  measured: { qLines: string[]; aLines: string[]; showAnswer: boolean },
  theme: ThemePalette
) {
  // Card frame
  drawRoundedRectPath(ctx, x, y, w, h, 8);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.lineWidth = 1.25;
  ctx.strokeStyle = '#DDD6C9';
  ctx.stroke();

  const innerPadX = 14;
  let cursorY = y + 12;

  // Number badge pill (e.g. A-1)
  const badgeText = `${item.section}-${num}`;
  ctx.font = `700 13px ${FONT_FAMILY}`;
  const badgeW = Math.max(46, Math.ceil(ctx.measureText(badgeText).width) + 16);
  drawRoundedRectPath(ctx, x + innerPadX, cursorY, badgeW, 22, 5);
  ctx.fillStyle = theme.primary;
  ctx.fill();
  ctx.fillStyle = theme.badgeText;
  ctx.textBaseline = 'middle';
  ctx.fillText(badgeText, x + innerPadX + 8, cursorY + 11.5);

  // Optional tag pill
  if (item.tag) {
    const tagMaxW = Math.max(60, w - innerPadX * 2 - badgeW - 10);
    ctx.font = `600 12px ${FONT_FAMILY}`;
    let tagLabel = item.tag;
    while (tagLabel.length > 4 && ctx.measureText(tagLabel).width + 14 > tagMaxW) {
      tagLabel = `${tagLabel.slice(0, -2)}…`;
    }
    const tagW = Math.min(tagMaxW, Math.ceil(ctx.measureText(tagLabel).width) + 14);
    drawRoundedRectPath(ctx, x + innerPadX + badgeW + 8, cursorY, tagW, 22, 5);
    ctx.fillStyle = theme.softBg;
    ctx.fill();
    ctx.lineWidth = 1;
    ctx.strokeStyle = theme.softBorder;
    ctx.stroke();
    ctx.fillStyle = theme.primaryDark;
    ctx.fillText(tagLabel, x + innerPadX + badgeW + 15, cursorY + 11.5);
  }

  cursorY += 28;

  // Question lines
  ctx.font = `700 17px ${FONT_FAMILY}`;
  ctx.fillStyle = '#1C1917';
  ctx.textBaseline = 'top';
  for (const line of measured.qLines) {
    ctx.fillText(line, x + innerPadX, cursorY);
    cursorY += 24;
  }

  // Answer box pinned cleanly below question with bottom margin balanced
  const aBoxH = measured.aLines.length * 21.5 + 14;
  const aBoxY = y + h - 12 - aBoxH;
  const aBoxX = x + innerPadX;
  const aBoxW = w - innerPadX * 2;

  drawRoundedRectPath(ctx, aBoxX, aBoxY, aBoxW, aBoxH, 6);
  ctx.fillStyle = measured.showAnswer ? theme.softBg : '#FFFBEB';
  ctx.fill();

  if (measured.showAnswer) {
    // Left accent bar
    ctx.fillStyle = theme.primary;
    ctx.fillRect(aBoxX, aBoxY, 4, aBoxH);
  } else {
    ctx.save();
    ctx.setLineDash([4, 3]);
    ctx.lineWidth = 1;
    ctx.strokeStyle = '#F59E0B';
    ctx.stroke();
    ctx.restore();
  }

  ctx.font = `600 15.5px ${FONT_FAMILY}`;
  ctx.fillStyle = measured.showAnswer ? theme.primaryDark : '#92400E';
  ctx.textBaseline = 'top';
  let aY = aBoxY + 7;
  for (const line of measured.aLines) {
    ctx.fillText(line, aBoxX + 11, aY);
    aY += 21.5;
  }
}

function drawPageHeader(
  ctx: CanvasRenderingContext2D,
  pageW: number,
  marginX: number,
  isFirstPage: boolean,
  opts: GsGkExportOptions,
  theme: ThemePalette
): number {
  const usableW = pageW - marginX * 2;
  if (isFirstPage) {
    const headerH = 122;
    drawRoundedRectPath(ctx, marginX, 34, usableW, headerH, 12);
    ctx.fillStyle = theme.primary;
    ctx.fill();

    // Accent bar at bottom of banner
    ctx.fillStyle = '#FEF08A';
    ctx.fillRect(marginX + 16, 34 + headerH - 6, usableW - 32, 4);

    ctx.textBaseline = 'top';
    ctx.fillStyle = '#FEF08A';
    ctx.font = `700 15px ${FONT_FAMILY}`;
    ctx.fillText(SCHOOL_NAME_HI, marginX + 24, 50);

    ctx.fillStyle = '#FFFFFF';
    ctx.font = `700 28px ${FONT_FAMILY}`;
    const fullTitle = `${opts.bookTitleHi} — ${opts.sectionLabelHi}`;
    const titleLines = wrapTextSafe(ctx, fullTitle, usableW - 48);
    ctx.fillText(titleLines[0] || fullTitle, marginX + 24, 78);

    ctx.fillStyle = '#F8FAFC';
    ctx.font = `600 14.5px ${FONT_FAMILY}`;
    const dateStr = new Date().toLocaleDateString('hi-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
    const quizNote = opts.quizMode ? ' • क्विज़ वर्कशीट (उत्तर छिपाए गए)' : '';
    ctx.fillText(
      `कुल प्रश्न: ${opts.questions.length} • संस्करण: ${opts.editionYear}${quizNote} • दिनांक: ${dateStr}`,
      marginX + 24,
      118
    );

    return 34 + headerH + 20;
  }

  // Slim header on continuation pages
  ctx.fillStyle = theme.primary;
  ctx.fillRect(marginX, 32, usableW, 3);

  ctx.textBaseline = 'top';
  ctx.font = `700 14px ${FONT_FAMILY}`;
  ctx.fillStyle = theme.primaryDark;
  ctx.fillText(`${opts.bookTitleHi} • ${opts.sectionLabelHi}`, marginX, 42);

  ctx.font = `600 13px ${FONT_FAMILY}`;
  ctx.fillStyle = '#57534E';
  const rightText = SCHOOL_NAME_HI;
  const rightW = ctx.measureText(rightText).width;
  ctx.fillText(rightText, pageW - marginX - rightW, 42);

  ctx.fillStyle = '#E5E0D8';
  ctx.fillRect(marginX, 68, usableW, 1);

  return 84;
}

function drawPageFooter(
  ctx: CanvasRenderingContext2D,
  pageW: number,
  pageH: number,
  marginX: number,
  pageNumber: number,
  totalPages: number,
  opts: GsGkExportOptions,
  theme: ThemePalette
) {
  const usableW = pageW - marginX * 2;
  const lineY = pageH - 54;
  ctx.fillStyle = '#D6CEBE';
  ctx.fillRect(marginX, lineY, usableW, 1);

  ctx.textBaseline = 'top';
  ctx.font = `600 12.5px ${FONT_FAMILY}`;
  ctx.fillStyle = '#57534E';
  ctx.fillText(
    `${OFFICIAL_SCHOOL_WEBSITE_URL}  •  ${opts.publisherLabelHi}`,
    marginX,
    lineY + 11
  );

  const pageLabel = `पृष्ठ ${pageNumber} / ${totalPages}`;
  ctx.font = `700 13px ${FONT_FAMILY}`;
  ctx.fillStyle = theme.primaryDark;
  const labelW = ctx.measureText(pageLabel).width;
  ctx.fillText(pageLabel, pageW - marginX - labelW, lineY + 10);
}

/**
 * Generates a crisp multi-page ISO A4 PDF directly in the browser using native
 * HarfBuzz/CoreText Devanagari canvas rendering + pure-TS %PDF-1.4 packaging.
 * Works offline, on mobile PWAs, Android Chrome, Safari, and inside iframes.
 */
export async function downloadGsGkQuestionsPdf(
  opts: GsGkExportOptions,
  onProgress?: (currentPage: number, totalPages: number) => void
): Promise<boolean> {
  if (!opts.questions.length) return false;

  if (document.fonts?.ready) {
    await document.fonts.ready.catch(() => {});
  }

  const theme = GSGK_BOOK_THEMES[opts.bookId];
  const cols = opts.layout === '1col' ? 1 : 2;
  const PAGE_W = 1240; // ISO A4 width @ 150 DPI
  const PAGE_H = 1754; // ISO A4 height @ 150 DPI
  const MARGIN_X = 42;
  const COL_GAP = cols === 1 ? 0 : 16;
  const ROW_GAP = 12;
  const FOOTER_RESERVE = 72;
  const CARD_W = cols === 1 ? PAGE_W - MARGIN_X * 2 : (PAGE_W - MARGIN_X * 2 - COL_GAP) / 2;

  const canvas = document.createElement('canvas');
  canvas.width = PAGE_W;
  canvas.height = PAGE_H;
  const ctx = canvas.getContext('2d', { alpha: false });
  if (!ctx) return false;

  // Pass 1: Measure every card row and paginate cleanly
  interface RowPlacement {
    y: number;
    rowHeight: number;
    items: Array<{
      item: GsGkQuestion;
      num: number;
      measured: ReturnType<typeof measureCard>;
    }>;
  }

  const pagePlans: RowPlacement[][] = [];
  let currentPageRows: RowPlacement[] = [];
  let cursorY = 34 + 122 + 20; // First-page start Y
  const maxY = PAGE_H - FOOTER_RESERVE;

  for (let i = 0; i < opts.questions.length; i += cols) {
    const slice = opts.questions.slice(i, i + cols);
    const measuredRow = slice.map((item, offset) => ({
      item,
      num: i + offset + 1,
      measured: measureCard(ctx, item, CARD_W, opts),
    }));
    const rowH = Math.max(...measuredRow.map((p) => p.measured.height));

    if (currentPageRows.length > 0 && cursorY + rowH > maxY) {
      pagePlans.push(currentPageRows);
      currentPageRows = [];
      cursorY = 84; // Continuation page start Y
    }

    currentPageRows.push({
      y: cursorY,
      rowHeight: rowH,
      items: measuredRow,
    });
    cursorY += rowH + ROW_GAP;
  }
  if (currentPageRows.length > 0) {
    pagePlans.push(currentPageRows);
  }

  const totalPages = pagePlans.length;
  const pdfPages: PdfJpegPageInput[] = [];

  // Pass 2: Render each planned page onto the single reused A4 canvas
  for (let pIdx = 0; pIdx < totalPages; pIdx++) {
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, PAGE_W, PAGE_H);

    drawPageHeader(ctx, PAGE_W, MARGIN_X, pIdx === 0, opts, theme);

    for (const row of pagePlans[pIdx]) {
      row.items.forEach((entry, colIdx) => {
        const cardX = MARGIN_X + colIdx * (CARD_W + COL_GAP);
        drawCard(
          ctx,
          entry.item,
          entry.num,
          cardX,
          row.y,
          CARD_W,
          row.rowHeight,
          entry.measured,
          theme
        );
      });
    }

    drawPageFooter(ctx, PAGE_W, PAGE_H, MARGIN_X, pIdx + 1, totalPages, opts, theme);

    const dataUrl = canvas.toDataURL('image/jpeg', 0.84);
    pdfPages.push({
      jpegBytes: dataUrlToUint8Array(dataUrl),
      widthPx: PAGE_W,
      heightPx: PAGE_H,
    });

    onProgress?.(pIdx + 1, totalPages);

    // Yield periodically so progress UI stays responsive on mobile devices
    if (pIdx % 2 === 1) {
      await new Promise((resolve) => window.setTimeout(resolve, 0));
    }
  }

  canvas.width = 0;
  canvas.height = 0;

  const pdfBlob = buildPdfFromJpegPages(pdfPages);
  triggerBlobDownload(pdfBlob, buildFileName(opts));
  return true;
}

function buildPrintableHtml(opts: GsGkExportOptions): string {
  const theme = GSGK_BOOK_THEMES[opts.bookId];
  const cols = opts.layout === '1col' ? 1 : 2;
  const dateStr = new Date().toLocaleDateString('hi-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
  const quizNote = opts.quizMode ? ' • क्विज़ वर्कशीट (उत्तर छिपाए गए)' : '';

  const cardsHtml = opts.questions
    .map((item, idx) => {
      const showAnswer = isAnswerVisible(item, opts);
      const tagHtml = item.tag
        ? `<span class="tag">${escapeHtml(item.tag)}</span>`
        : '';
      const answerHtml = showAnswer
        ? `<div class="ans"><strong>उत्तर:</strong> ${escapeHtml(item.answer)}</div>`
        : `<div class="ans ans-blank">उत्तर: ____________________________</div>`;
      return `
        <article class="card">
          <div class="meta">
            <span class="badge">${escapeHtml(item.section)}-${idx + 1}</span>
            ${tagHtml}
          </div>
          <div class="q">${escapeHtml(item.question)}</div>
          ${answerHtml}
        </article>
      `;
    })
    .join('');

  return `<!DOCTYPE html>
<html lang="hi">
<head>
  <meta charset="UTF-8" />
  <title>${escapeHtml(opts.bookTitleHi)} — ${escapeHtml(opts.sectionLabelHi)}</title>
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Noto+Sans+Devanagari:wght@400;600;700&display=swap" rel="stylesheet" />
  <style>
    @page {
      size: A4 portrait;
      margin: 10mm 9mm 12mm 9mm;
    }
    * {
      box-sizing: border-box;
      -webkit-print-color-adjust: exact !important;
      print-color-adjust: exact !important;
    }
    body {
      margin: 0;
      padding: 0;
      background: #FFFFFF;
      color: #1C1917;
      font-family: 'Noto Sans Devanagari', system-ui, -apple-system, sans-serif;
    }
    .header {
      background: ${theme.primary};
      color: #FFFFFF;
      padding: 12px 16px;
      border-radius: 8px;
      border-bottom: 4px solid #FEF08A;
      margin-bottom: 12px;
    }
    .school {
      font-size: 11px;
      font-weight: 700;
      color: #FEF08A;
      margin-bottom: 2px;
    }
    .title {
      font-size: 18px;
      font-weight: 700;
      line-height: 1.25;
      margin: 0;
    }
    .sub {
      font-size: 11px;
      font-weight: 600;
      color: #F8FAFC;
      margin-top: 4px;
    }
    .grid {
      display: grid;
      grid-template-columns: repeat(${cols}, minmax(0, 1fr));
      gap: 8px;
    }
    .card {
      border: 1px solid #D6CEBE;
      border-radius: 6px;
      padding: 8px 10px;
      background: #FFFFFF;
      break-inside: avoid;
      page-break-inside: avoid;
      display: flex;
      flex-direction: column;
      gap: 5px;
    }
    .meta {
      display: flex;
      align-items: center;
      flex-wrap: wrap;
      gap: 4px;
    }
    .badge {
      display: inline-block;
      padding: 1px 6px;
      border-radius: 4px;
      background: ${theme.primary};
      color: #FFFFFF;
      font-size: 9.5px;
      font-weight: 700;
    }
    .tag {
      display: inline-block;
      padding: 1px 6px;
      border-radius: 4px;
      background: ${theme.softBg};
      border: 1px solid ${theme.softBorder};
      color: ${theme.primaryDark};
      font-size: 9px;
      font-weight: 600;
    }
    .q {
      font-size: 11.5px;
      font-weight: 700;
      line-height: 1.4;
      color: #1C1917;
    }
    .ans {
      font-size: 10.5px;
      font-weight: 600;
      line-height: 1.4;
      color: ${theme.primaryDark};
      background: ${theme.softBg};
      border-left: 3px solid ${theme.primary};
      padding: 4px 7px;
      border-radius: 0 4px 4px 0;
      margin-top: auto;
    }
    .ans-blank {
      color: #92400E;
      background: #FFFBEB;
      border: 1px dashed #F59E0B;
      border-left-width: 1px;
      border-radius: 4px;
    }
    .footer {
      margin-top: 12px;
      padding-top: 6px;
      border-top: 1px solid #D6CEBE;
      font-size: 9.5px;
      color: #57534E;
      display: flex;
      justify-content: space-between;
      gap: 8px;
    }
  </style>
</head>
<body>
  <header class="header">
    <div class="school">${SCHOOL_NAME_HI}</div>
    <h1 class="title">${escapeHtml(opts.bookTitleHi)} — ${escapeHtml(opts.sectionLabelHi)}</h1>
    <div class="sub">कुल प्रश्न: ${opts.questions.length} • संस्करण: ${opts.editionYear}${escapeHtml(quizNote)} • दिनांक: ${escapeHtml(dateStr)}</div>
  </header>
  <main class="grid">
    ${cardsHtml}
  </main>
  <footer class="footer">
    <span>${OFFICIAL_SCHOOL_WEBSITE_URL}</span>
    <span>${escapeHtml(opts.publisherLabelHi)} • प्रतियोगी परीक्षा अध्ययन नोट्स</span>
  </footer>
</body>
</html>`;
}

let activePrintFrame: HTMLIFrameElement | null = null;

/**
 * Prints the filtered GS/GK one-liner questions cleanly via a dedicated hidden
 * same-origin A4 iframe (no window.open popup, no portal chrome clutter).
 * Falls back to window.print() if iframe printing throws.
 */
export async function printGsGkQuestions(opts: GsGkExportOptions): Promise<boolean> {
  if (!opts.questions.length) return false;

  if (activePrintFrame && activePrintFrame.parentNode) {
    activePrintFrame.parentNode.removeChild(activePrintFrame);
    activePrintFrame = null;
  }

  try {
    const iframe = document.createElement('iframe');
    iframe.setAttribute('aria-hidden', 'true');
    iframe.style.position = 'fixed';
    iframe.style.right = '0';
    iframe.style.bottom = '0';
    iframe.style.width = '1px';
    iframe.style.height = '1px';
    iframe.style.opacity = '0';
    iframe.style.pointerEvents = 'none';
    iframe.style.border = '0';

    const html = buildPrintableHtml(opts);

    await new Promise<void>((resolve, reject) => {
      const timeout = window.setTimeout(() => resolve(), 2500);
      iframe.onload = () => {
        window.clearTimeout(timeout);
        resolve();
      };
      iframe.onerror = () => {
        window.clearTimeout(timeout);
        reject(new Error('Print iframe load failed'));
      };
      iframe.srcdoc = html;
      document.body.appendChild(iframe);
      activePrintFrame = iframe;
    });

    const frameWin = iframe.contentWindow;
    if (!frameWin) {
      throw new Error('Print iframe window unavailable');
    }

    if (frameWin.document?.fonts?.ready) {
      await Promise.race([
        frameWin.document.fonts.ready.catch(() => {}),
        new Promise((r) => window.setTimeout(r, 1200)),
      ]);
    }

    frameWin.focus();
    frameWin.print();

    window.setTimeout(() => {
      if (activePrintFrame === iframe && iframe.parentNode) {
        iframe.parentNode.removeChild(iframe);
        activePrintFrame = null;
      }
    }, 60_000);

    return true;
  } catch {
    try {
      window.print();
      return true;
    } catch {
      return false;
    }
  }
}

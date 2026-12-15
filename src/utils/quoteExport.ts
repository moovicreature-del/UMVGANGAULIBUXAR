import { MotivationalQuote, SchoolSettings } from '../types';
import {
  OFFICIAL_SCHOOL_WEBSITE_URL,
  PdfPageLink,
  buildPdfFromJpegPages,
  dataUrlToUint8Array,
  drawRoundedRectPath,
  loadImageSafe,
  triggerBlobDownload,
  triggerDataUrlDownload,
  wrapCanvasLines,
} from './pdfPosterBuilder';

export type StatusPosterThemeId =
  | 'royal-navy'
  | 'saffron-heritage'
  | 'emerald-scholar'
  | 'ivory-parchment'
  | 'midnight-plum';

export type StatusPosterLangMode = 'both' | 'hi' | 'en';

export interface StatusThemeConfig {
  id: StatusPosterThemeId;
  nameEn: string;
  nameHi: string;
  bgTop: string;
  bgMid: string;
  bgBottom: string;
  glowColor: string;
  borderOuter: string;
  borderInner: string;
  kickerColor: string;
  titleColor: string;
  quoteHiColor: string;
  quoteEnColor: string;
  authorColor: string;
  footerBg: string;
  footerText: string;
  badgeBg: string;
  badgeText: string;
  isLight: boolean;
}

export const STATUS_THEMES: Record<StatusPosterThemeId, StatusThemeConfig> = {
  'royal-navy': {
    id: 'royal-navy',
    nameEn: 'Royal Navy & Gold',
    nameHi: 'रॉयल नेवी व गोल्ड',
    bgTop: '#091128',
    bgMid: '#152C6B',
    bgBottom: '#0A1533',
    glowColor: 'rgba(251, 191, 36, 0.16)',
    borderOuter: '#D97706',
    borderInner: 'rgba(253, 230, 138, 0.55)',
    kickerColor: '#FDE68A',
    titleColor: '#FFFFFF',
    quoteHiColor: '#FFFFFF',
    quoteEnColor: '#DBEAFE',
    authorColor: '#FCD34D',
    footerBg: 'rgba(255, 255, 255, 0.08)',
    footerText: '#E2E8F0',
    badgeBg: 'rgba(217, 119, 6, 0.24)',
    badgeText: '#FEF3C7',
    isLight: false,
  },
  'saffron-heritage': {
    id: 'saffron-heritage',
    nameEn: 'Saffron & Maroon',
    nameHi: 'केसरिया व मैरून',
    bgTop: '#450A0A',
    bgMid: '#9A3412',
    bgBottom: '#431407',
    glowColor: 'rgba(254, 240, 138, 0.18)',
    borderOuter: '#F59E0B',
    borderInner: 'rgba(254, 215, 170, 0.6)',
    kickerColor: '#FDE68A',
    titleColor: '#FFFBEB',
    quoteHiColor: '#FFFFFF',
    quoteEnColor: '#FFEDD5',
    authorColor: '#FDE047',
    footerBg: 'rgba(0, 0, 0, 0.24)',
    footerText: '#FEF3C7',
    badgeBg: 'rgba(254, 243, 199, 0.16)',
    badgeText: '#FEF3C7',
    isLight: false,
  },
  'emerald-scholar': {
    id: 'emerald-scholar',
    nameEn: 'Emerald Scholar',
    nameHi: 'हरित विद्या',
    bgTop: '#022C22',
    bgMid: '#065F46',
    bgBottom: '#052E16',
    glowColor: 'rgba(251, 191, 36, 0.14)',
    borderOuter: '#EAB308',
    borderInner: 'rgba(167, 243, 208, 0.5)',
    kickerColor: '#FDE047',
    titleColor: '#FFFFFF',
    quoteHiColor: '#FFFFFF',
    quoteEnColor: '#D1FAE5',
    authorColor: '#FDE68A',
    footerBg: 'rgba(0, 0, 0, 0.22)',
    footerText: '#ECFDF5',
    badgeBg: 'rgba(234, 179, 8, 0.22)',
    badgeText: '#FEF9C3',
    isLight: false,
  },
  'ivory-parchment': {
    id: 'ivory-parchment',
    nameEn: 'Classic Ivory Parchment',
    nameHi: 'क्लासिक आइवरी',
    bgTop: '#FDFBF7',
    bgMid: '#F7F1E3',
    bgBottom: '#EFE6D2',
    glowColor: 'rgba(180, 83, 9, 0.08)',
    borderOuter: '#9A3412',
    borderInner: '#D97706',
    kickerColor: '#9A3412',
    titleColor: '#1E3A8A',
    quoteHiColor: '#1C1917',
    quoteEnColor: '#374151',
    authorColor: '#9A3412',
    footerBg: 'rgba(28, 25, 23, 0.06)',
    footerText: '#44403C',
    badgeBg: '#FFF7ED',
    badgeText: '#9A3412',
    isLight: true,
  },
  'midnight-plum': {
    id: 'midnight-plum',
    nameEn: 'Midnight Indigo',
    nameHi: 'मिडनाइट इंडिगो',
    bgTop: '#0F172A',
    bgMid: '#312E81',
    bgBottom: '#1E1B4B',
    glowColor: 'rgba(196, 181, 253, 0.16)',
    borderOuter: '#F59E0B',
    borderInner: 'rgba(199, 210, 254, 0.5)',
    kickerColor: '#FCD34D',
    titleColor: '#FFFFFF',
    quoteHiColor: '#FFFFFF',
    quoteEnColor: '#E0E7FF',
    authorColor: '#FDE68A',
    footerBg: 'rgba(0, 0, 0, 0.24)',
    footerText: '#E0E7FF',
    badgeBg: 'rgba(255, 255, 255, 0.12)',
    badgeText: '#FEF3C7',
    isLight: false,
  },
};

export interface RenderStatusJpgOptions {
  quote: MotivationalQuote;
  settings: SchoolSettings;
  logoUrl?: string;
  themeId: StatusPosterThemeId;
  langMode: StatusPosterLangMode;
  websiteUrl?: string;
}

const FOOTER_BOX_X = 96;
const FOOTER_BOX_Y = 1580;
const FOOTER_BOX_W = 1080 - 192;
const FOOTER_BOX_H = 210;

/**
 * Generates an exact 1080x1920 (9:16 WhatsApp Status / Story) JPEG data URL.
 * Strictly omits Principal Name, UDISE Code, and BSEB Code, and shows the
 * clickable website hyperlink https://umvgangaulibuxar-psi.vercel.app.
 */
export async function renderWhatsAppStatusJpg(
  options: RenderStatusJpgOptions
): Promise<string> {
  if (typeof document !== 'undefined' && document.fonts?.ready) {
    try {
      await document.fonts.ready;
    } catch {
      // continue
    }
  }

  const {
    quote,
    settings,
    logoUrl,
    themeId,
    langMode,
    websiteUrl = OFFICIAL_SCHOOL_WEBSITE_URL,
  } = options;
  const theme = STATUS_THEMES[themeId];
  const W = 1080;
  const H = 1920;

  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context unavailable');

  // 1. Background gradient
  const grad = ctx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, theme.bgTop);
  grad.addColorStop(0.5, theme.bgMid);
  grad.addColorStop(1, theme.bgBottom);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  // Subtle top radial illumination
  const radial = ctx.createRadialGradient(W / 2, 520, 40, W / 2, 520, 680);
  radial.addColorStop(0, theme.glowColor);
  radial.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = radial;
  ctx.fillRect(0, 0, W, H);

  // Faint geometric sunburst mandala behind center emblem
  ctx.save();
  ctx.translate(W / 2, 930);
  ctx.strokeStyle = theme.isLight ? 'rgba(180,83,9,0.06)' : 'rgba(255,255,255,0.05)';
  ctx.lineWidth = 2;
  for (let r = 220; r <= 440; r += 70) {
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();

  // 2. Ornamental Double Border Frame
  ctx.strokeStyle = theme.borderOuter;
  ctx.lineWidth = 6;
  drawRoundedRectPath(ctx, 36, 36, W - 72, H - 72, 28);
  ctx.stroke();

  ctx.strokeStyle = theme.borderInner;
  ctx.lineWidth = 2;
  drawRoundedRectPath(ctx, 56, 56, W - 112, H - 112, 20);
  ctx.stroke();

  // Corner L-ornaments
  const corners = [
    [76, 76, 1, 1],
    [W - 76, 76, -1, 1],
    [76, H - 76, 1, -1],
    [W - 76, H - 76, -1, -1],
  ];
  ctx.strokeStyle = theme.borderOuter;
  ctx.lineWidth = 4;
  for (const [cx, cy, dx, dy] of corners) {
    ctx.beginPath();
    ctx.moveTo(cx, cy + dy * 42);
    ctx.lineTo(cx, cy);
    ctx.lineTo(cx + dx * 42, cy);
    ctx.stroke();
  }

  // 3. School Header & Circular Logo Crest
  const logoImg = await loadImageSafe(logoUrl);
  const logoCenterY = 188;
  const logoRadius = 68;

  ctx.save();
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.arc(W / 2, logoCenterY, logoRadius + 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = theme.borderOuter;
  ctx.lineWidth = 4;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(W / 2, logoCenterY, logoRadius, 0, Math.PI * 2);
  ctx.clip();
  if (logoImg && logoImg.naturalWidth > 0 && logoImg.naturalHeight > 0) {
    const box = logoRadius * 2 - 4;
    const scale = Math.min(box / logoImg.naturalWidth, box / logoImg.naturalHeight);
    const drawW = logoImg.naturalWidth * scale;
    const drawH = logoImg.naturalHeight * scale;
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(logoImg, W / 2 - drawW / 2, logoCenterY - drawH / 2, drawW, drawH);
  } else {
    ctx.fillStyle = '#1E3A8A';
    ctx.fillRect(W / 2 - logoRadius, logoCenterY - logoRadius, logoRadius * 2, logoRadius * 2);
    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 34px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('UMV', W / 2, logoCenterY);
  }
  ctx.restore();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';

  ctx.fillStyle = theme.kickerColor;
  ctx.font = '700 22px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('GOVERNMENT OF BIHAR · STUDENT INSPIRATION SERIES', W / 2, 305);

  ctx.fillStyle = theme.titleColor;
  ctx.font = '700 32px "Fraunces", Georgia, serif';
  ctx.fillText(settings.schoolNameEn, W / 2, 355);

  ctx.fillStyle = theme.kickerColor;
  ctx.font = '600 28px "Noto Sans Devanagari", sans-serif';
  ctx.fillText(settings.schoolNameHi, W / 2, 400);

  // Horizontal divider under school header
  ctx.strokeStyle = theme.borderInner;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(150, 442);
  ctx.lineTo(W - 150, 442);
  ctx.stroke();

  // 4. Quote Number & Category Label
  const metaText = `QUOTE #${String(quote.index).padStart(3, '0')} / 200  ·  ${quote.category.toUpperCase()}`;
  ctx.font = '700 21px "IBM Plex Mono", monospace';
  const metaWidth = Math.min(760, ctx.measureText(metaText).width + 64);
  ctx.fillStyle = theme.badgeBg;
  drawRoundedRectPath(ctx, (W - metaWidth) / 2, 480, metaWidth, 54, 12);
  ctx.fill();
  ctx.strokeStyle = theme.borderInner;
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.fillStyle = theme.badgeText;
  ctx.fillText(metaText, W / 2, 515);

  // 5. Quote Body Layout (Vertically Balanced inside 580..1460)
  const contentMaxWidth = 860;
  ctx.fillStyle = theme.borderOuter;
  ctx.font = '700 132px Georgia, serif';
  ctx.fillText('“', W / 2, 665);

  let cursorY = 720;

  if (langMode === 'both' || langMode === 'hi') {
    const hiFontSize =
      langMode === 'hi'
        ? quote.quoteHi.length > 90
          ? 52
          : 60
        : quote.quoteHi.length > 90
        ? 44
        : 50;
    const hiLineHeight = Math.round(hiFontSize * 1.48);
    ctx.font = `700 ${hiFontSize}px "Noto Sans Devanagari", sans-serif`;
    const hiLines = wrapCanvasLines(ctx, quote.quoteHi, contentMaxWidth);

    if (langMode === 'hi') {
      cursorY = Math.max(760, 960 - (hiLines.length * hiLineHeight) / 2);
    }

    ctx.fillStyle = theme.quoteHiColor;
    for (const line of hiLines) {
      ctx.fillText(line, W / 2, cursorY);
      cursorY += hiLineHeight;
    }
  }

  if (langMode === 'both') {
    cursorY += 24;
    ctx.strokeStyle = theme.borderOuter;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(W / 2 - 90, cursorY);
    ctx.lineTo(W / 2 + 90, cursorY);
    ctx.stroke();
    cursorY += 68;
  }

  if (langMode === 'both' || langMode === 'en') {
    const enFontSize =
      langMode === 'en'
        ? quote.quoteEn.length > 105
          ? 46
          : 54
        : quote.quoteEn.length > 105
        ? 34
        : 38;
    const enLineHeight = Math.round(enFontSize * 1.44);
    ctx.font = `italic 600 ${enFontSize}px "Fraunces", Georgia, serif`;
    const enLines = wrapCanvasLines(ctx, quote.quoteEn, contentMaxWidth);

    if (langMode === 'en') {
      cursorY = Math.max(760, 960 - (enLines.length * enLineHeight) / 2);
    }

    ctx.fillStyle = theme.quoteEnColor;
    for (const line of enLines) {
      ctx.fillText(line, W / 2, cursorY);
      cursorY += enLineHeight;
    }
  }

  // 6. Author Attribution
  const authorY = Math.max(cursorY + 46, 1340);
  ctx.fillStyle = theme.authorColor;
  ctx.font = '700 30px "Plus Jakarta Sans", "Noto Sans Devanagari", sans-serif';
  const authorLabel =
    langMode === 'hi'
      ? `— ${quote.authorHi}`
      : langMode === 'en'
      ? `— ${quote.authorEn}`
      : `— ${quote.authorEn}  |  ${quote.authorHi}`;
  ctx.fillText(authorLabel, W / 2, Math.min(authorY, 1480));

  // 7. Bottom School Location & Hyperlink Bar (NO Principal Name, NO UDISE, NO BSEB)
  ctx.fillStyle = theme.footerBg;
  drawRoundedRectPath(ctx, FOOTER_BOX_X, FOOTER_BOX_Y, FOOTER_BOX_W, FOOTER_BOX_H, 18);
  ctx.fill();
  ctx.strokeStyle = theme.borderInner;
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.fillStyle = theme.kickerColor;
  ctx.font = '700 22px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(
    'DAILY STUDENT MOTIVATION · EXAM & LIFE EXCELLENCE',
    W / 2,
    FOOTER_BOX_Y + 52
  );

  ctx.fillStyle = theme.footerText;
  ctx.font = '600 23px "Plus Jakarta Sans", "Noto Sans Devanagari", sans-serif';
  ctx.fillText(
    'Gangauli, Anchal - Simri, District - Buxar (Bihar)',
    W / 2,
    FOOTER_BOX_Y + 102
  );

  // Underlined Website Hyperlink inside Suvichar Poster
  ctx.fillStyle = theme.authorColor;
  ctx.font = '700 25px "IBM Plex Mono", monospace';
  ctx.fillText(websiteUrl, W / 2, FOOTER_BOX_Y + 158);
  const urlW = ctx.measureText(websiteUrl).width;
  ctx.strokeStyle = theme.authorColor;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(W / 2 - urlW / 2, FOOTER_BOX_Y + 165);
  ctx.lineTo(W / 2 + urlW / 2, FOOTER_BOX_Y + 165);
  ctx.stroke();

  try {
    return canvas.toDataURL('image/jpeg', 0.94);
  } catch {
    ctx.save();
    ctx.beginPath();
    ctx.arc(W / 2, logoCenterY, logoRadius, 0, Math.PI * 2);
    ctx.clip();
    ctx.fillStyle = '#1E3A8A';
    ctx.fillRect(W / 2 - logoRadius, logoCenterY - logoRadius, logoRadius * 2, logoRadius * 2);
    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 34px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('UMV', W / 2, logoCenterY);
    ctx.restore();
    return canvas.toDataURL('image/jpeg', 0.94);
  }
}

export async function downloadWhatsAppStatusJpg(
  options: RenderStatusJpgOptions
): Promise<string> {
  const dataUrl = await renderWhatsAppStatusJpg(options);
  triggerDataUrlDownload(
    dataUrl,
    `UMV-Gangauli-Quote-${String(options.quote.index).padStart(3, '0')}-WhatsApp-Status.jpg`
  );
  return dataUrl;
}

/**
 * Exports a single Suvichar Poster as a PDF with a clickable hyperlink on the
 * footer URL (https://umvgangaulibuxar-psi.vercel.app) and zero Principal/UDISE/BSEB info.
 */
export async function downloadSingleQuotePosterPdf(
  options: RenderStatusJpgOptions
): Promise<void> {
  const websiteUrl = options.websiteUrl || OFFICIAL_SCHOOL_WEBSITE_URL;
  const dataUrl = await renderWhatsAppStatusJpg({ ...options, websiteUrl });
  const linkArea: PdfPageLink = {
    x: FOOTER_BOX_X,
    y: FOOTER_BOX_Y,
    w: FOOTER_BOX_W,
    h: FOOTER_BOX_H,
    uri: websiteUrl,
  };
  const pdfBlob = buildPdfFromJpegPages([
    {
      jpegBytes: dataUrlToUint8Array(dataUrl),
      widthPx: 1080,
      heightPx: 1920,
      links: [linkArea],
    },
  ]);
  triggerBlobDownload(
    pdfBlob,
    `UMV-Gangauli-Quote-${String(options.quote.index).padStart(3, '0')}-Poster.pdf`
  );
}

export interface DownloadQuotesPdfOptions {
  quotes: MotivationalQuote[];
  settings: SchoolSettings;
  titleLabel?: string;
  fileName?: string;
  websiteUrl?: string;
  onProgress?: (page: number, totalPages: number) => void;
}

/**
 * Renders clean A4 bilingual quote pages (Hindi + English) onto canvas
 * and downloads a genuine multi-page PDF with clickable website hyperlinks
 * and without Principal Name, UDISE code, or BSEB code.
 */
export async function downloadQuotesBookPdf({
  quotes,
  settings,
  titleLabel = '200 Student Motivational Quotes Compendium',
  fileName = 'UMV-Gangauli-200-Motivational-Quotes.pdf',
  websiteUrl = OFFICIAL_SCHOOL_WEBSITE_URL,
  onProgress,
}: DownloadQuotesPdfOptions): Promise<void> {
  if (quotes.length === 0) return;

  if (typeof document !== 'undefined' && document.fonts?.ready) {
    try {
      await document.fonts.ready;
    } catch {
      // continue
    }
  }

  const W = 1120;
  const H = 1584;
  const cardX = 54;
  const cardW = W - 108;
  const maxContentY = H - 88;

  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context unavailable');

  type MeasuredQuote = {
    quote: MotivationalQuote;
    hiLines: string[];
    enLines: string[];
    boxHeight: number;
  };

  const pages: MeasuredQuote[][] = [];
  let currentPage: MeasuredQuote[] = [];
  let currentY = 172;

  for (const q of quotes) {
    ctx.font = '700 20px "Noto Sans Devanagari", sans-serif';
    const hiLines = wrapCanvasLines(ctx, q.quoteHi, cardW - 44);
    ctx.font = 'italic 500 16px Georgia, serif';
    const enLines = wrapCanvasLines(ctx, `"${q.quoteEn}"`, cardW - 44);
    const boxHeight = Math.max(128, 54 + hiLines.length * 27 + enLines.length * 22 + 24);

    if (
      currentPage.length > 0 &&
      (currentY + boxHeight > maxContentY || currentPage.length >= 8)
    ) {
      pages.push(currentPage);
      currentPage = [];
      currentY = 172;
    }

    currentPage.push({ quote: q, hiLines, enLines, boxHeight });
    currentY += boxHeight + 14;
  }
  if (currentPage.length > 0) {
    pages.push(currentPage);
  }

  const totalPages = pages.length;
  const pdfPages: Array<{
    jpegBytes: Uint8Array;
    widthPx: number;
    heightPx: number;
    links: PdfPageLink[];
  }> = [];

  for (let pageIdx = 0; pageIdx < totalPages; pageIdx++) {
    if (onProgress) onProgress(pageIdx + 1, totalPages);
    const slice = pages[pageIdx];

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, W, H);

    ctx.strokeStyle = '#D6CEBE';
    ctx.lineWidth = 2;
    ctx.strokeRect(32, 32, W - 64, H - 64);

    ctx.fillStyle = '#172554';
    ctx.fillRect(32, 32, W - 64, 114);

    ctx.textAlign = 'left';
    ctx.fillStyle = '#FDE68A';
    ctx.font = '700 15px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('GOVERNMENT OF BIHAR · DEPARTMENT OF EDUCATION · BUXAR', 60, 68);

    ctx.fillStyle = '#FFFFFF';
    ctx.font = '700 24px "Fraunces", Georgia, serif';
    ctx.fillText(settings.schoolNameEn, 60, 102);

    ctx.fillStyle = '#DBEAFE';
    ctx.font = '600 18px "Noto Sans Devanagari", sans-serif';
    ctx.fillText(`${settings.schoolNameHi}  ·  ${titleLabel}`, 60, 130);

    ctx.textAlign = 'right';
    ctx.fillStyle = '#FDE68A';
    ctx.font = '700 16px "IBM Plex Mono", monospace';
    ctx.fillText(`Page ${pageIdx + 1} / ${totalPages}`, W - 60, 102);

    let y = 172;

    for (const item of slice) {
      const { quote: q, hiLines, enLines, boxHeight } = item;

      ctx.fillStyle = '#FBF9F5';
      drawRoundedRectPath(ctx, cardX, y, cardW, boxHeight, 10);
      ctx.fill();
      ctx.strokeStyle = '#E5E0D8';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      ctx.textAlign = 'left';
      ctx.fillStyle = '#9A3412';
      ctx.font = '700 13px "IBM Plex Mono", monospace';
      ctx.fillText(
        `#${String(q.index).padStart(3, '0')}  ·  ${q.category.toUpperCase()}`,
        cardX + 20,
        y + 26
      );

      ctx.textAlign = 'right';
      ctx.fillStyle = '#1E3A8A';
      ctx.font = '600 14px "Plus Jakarta Sans", "Noto Sans Devanagari", sans-serif';
      ctx.fillText(`— ${q.authorEn} (${q.authorHi})`, cardX + cardW - 20, y + 26);

      let lineY = y + 54;
      ctx.textAlign = 'left';
      ctx.fillStyle = '#1C1917';
      ctx.font = '700 20px "Noto Sans Devanagari", sans-serif';
      for (const hl of hiLines) {
        ctx.fillText(hl, cardX + 20, lineY);
        lineY += 27;
      }

      lineY += 2;
      ctx.fillStyle = '#44403C';
      ctx.font = 'italic 500 16px Georgia, serif';
      for (const el of enLines) {
        ctx.fillText(el, cardX + 20, lineY);
        lineY += 22;
      }

      y += boxHeight + 14;
    }

    // Footer with clickable website hyperlink (NO Principal Name, NO UDISE, NO BSEB)
    ctx.strokeStyle = '#E5E0D8';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(54, H - 72);
    ctx.lineTo(W - 54, H - 72);
    ctx.stroke();

    ctx.textAlign = 'left';
    ctx.fillStyle = '#1E3A8A';
    ctx.font = '700 15px "IBM Plex Mono", monospace';
    ctx.fillText(websiteUrl, 54, H - 44);
    const linkWidth = ctx.measureText(websiteUrl).width;
    ctx.strokeStyle = '#1E3A8A';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(54, H - 40);
    ctx.lineTo(54 + linkWidth, H - 40);
    ctx.stroke();

    ctx.textAlign = 'right';
    ctx.fillStyle = '#9A3412';
    ctx.font = '600 14px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('Free Student Motivational Resource (No Approval Required)', W - 54, H - 44);

    const jpgDataUrl = canvas.toDataURL('image/jpeg', 0.86);
    pdfPages.push({
      jpegBytes: dataUrlToUint8Array(jpgDataUrl),
      widthPx: W,
      heightPx: H,
      links: [{ x: 54, y: H - 64, w: Math.max(linkWidth + 16, 360), h: 32, uri: websiteUrl }],
    });

    await new Promise((r) => setTimeout(r, 0));
  }

  const pdfBlob = buildPdfFromJpegPages(pdfPages);
  triggerBlobDownload(pdfBlob, fileName);
}

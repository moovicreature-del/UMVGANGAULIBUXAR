import QRCode from 'qrcode';
import { SchoolSettings } from '../types';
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

export interface SchoolPosterRenderResult {
  dataUrl: string;
  widthPx: number;
  heightPx: number;
  links: PdfPageLink[];
}

const POSTER_FEATURES = [
  { en: 'Online Admission Form & Receipt', hi: 'ऑनलाइन नामांकन फॉर्म व रसीद' },
  { en: 'Student & Staff Digital I-Card', hi: 'छात्र व शिक्षक डिजिटल पहचान पत्र' },
  { en: 'School Marksheet & Exam Datesheet', hi: 'स्कूल अंकपत्र व परीक्षा कार्यक्रम' },
  { en: 'Appreciation Certificates & Notices', hi: 'प्रशंसा प्रमाण-पत्र व सूचना पट्ट' },
  { en: '200 Student Motivational Suvichar', hi: '200 प्रेरणादायक सुविचार व स्टेटस' },
  { en: 'Bilingual Portal (English & Hindi)', hi: 'द्विभाषी पोर्टल (अंग्रेजी व हिंदी)' },
];

/**
 * Generates an attractive School Website Share Poster (1080x1480) containing:
 * - Official school name, emblem crest & Bihar Education Dept header
 * - Scannable QR Code for https://umvgangaulibuxar-psi.vercel.app
 * - Prominent clickable hyperlink box for https://umvgangaulibuxar-psi.vercel.app
 * - Strictly excludes Principal Name, UDISE Code, and BSEB Code per user specification
 */
export async function renderSchoolWebsitePoster(options: {
  settings: SchoolSettings;
  logoUrl?: string;
  websiteUrl?: string;
}): Promise<SchoolPosterRenderResult> {
  if (typeof document !== 'undefined' && document.fonts?.ready) {
    try {
      await document.fonts.ready;
    } catch {
      // continue with fallback fonts
    }
  }

  const { settings, logoUrl, websiteUrl = OFFICIAL_SCHOOL_WEBSITE_URL } = options;
  const W = 1080;
  const H = 1480;

  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context unavailable');

  // 1. Warm Archival Paper Canvas with Deep Navy Institutional Header
  ctx.fillStyle = '#FBF8F1';
  ctx.fillRect(0, 0, W, H);

  // Subtle decorative parchment corner glow
  const topGlow = ctx.createLinearGradient(0, 0, 0, 520);
  topGlow.addColorStop(0, '#0B173D');
  topGlow.addColorStop(0.76, '#172E6E');
  topGlow.addColorStop(1, '#1E3A8A');
  ctx.fillStyle = topGlow;
  ctx.fillRect(34, 34, W - 68, 420);

  // Outer institutional heritage border & gold inner hairline
  ctx.strokeStyle = '#1E3A8A';
  ctx.lineWidth = 6;
  drawRoundedRectPath(ctx, 22, 22, W - 44, H - 44, 24);
  ctx.stroke();

  ctx.strokeStyle = '#D97706';
  ctx.lineWidth = 2.5;
  drawRoundedRectPath(ctx, 36, 36, W - 72, H - 72, 18);
  ctx.stroke();

  // 2. School Emblem Crest (circular white medallion straddling header)
  const logoImg = await loadImageSafe(logoUrl);
  const logoCenterY = 122;
  const logoRadius = 60;

  const drawFallbackCrest = () => {
    ctx.save();
    ctx.beginPath();
    ctx.arc(W / 2, logoCenterY, logoRadius, 0, Math.PI * 2);
    ctx.clip();
    ctx.fillStyle = '#1E3A8A';
    ctx.fillRect(W / 2 - logoRadius, logoCenterY - logoRadius, logoRadius * 2, logoRadius * 2);
    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 30px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('UMV', W / 2, logoCenterY);
    ctx.restore();
  };

  ctx.save();
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.arc(W / 2, logoCenterY, logoRadius + 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#F59E0B';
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
    drawFallbackCrest();
  }
  ctx.restore();

  // 3. School Header Typography (No Principal Name, No UDISE, No BSEB)
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';

  ctx.fillStyle = '#FDE68A';
  ctx.font = '700 18px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('GOVERNMENT OF BIHAR  ·  DEPARTMENT OF EDUCATION', W / 2, 224);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '700 32px "Fraunces", Georgia, serif';
  const enLines = wrapCanvasLines(ctx, settings.schoolNameEn.toUpperCase(), W - 140);
  let headerY = 270;
  for (const line of enLines) {
    ctx.fillText(line, W / 2, headerY);
    headerY += 40;
  }

  ctx.fillStyle = '#FEF3C7';
  ctx.font = '700 28px "Noto Sans Devanagari", sans-serif';
  ctx.fillText(settings.schoolNameHi, W / 2, headerY + 6);

  ctx.fillStyle = '#DBEAFE';
  ctx.font = '600 20px "Plus Jakarta Sans", "Noto Sans Devanagari", sans-serif';
  ctx.fillText('Gangauli, Anchal - Simri, District - Buxar (Bihar)', W / 2, headerY + 46);

  // Accent ribbon bar at bottom of navy header
  const ribbonW = 640;
  const ribbonX = (W - ribbonW) / 2;
  const ribbonY = 424;
  ctx.fillStyle = '#B45309';
  drawRoundedRectPath(ctx, ribbonX, ribbonY, ribbonW, 56, 14);
  ctx.fill();
  ctx.strokeStyle = '#FDE68A';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '700 22px "Plus Jakarta Sans", "Noto Sans Devanagari", sans-serif';
  ctx.fillText('OFFICIAL SCHOOL WEBSITE  ·  आधिकारिक विद्यालय पोर्टल', W / 2, ribbonY + 36);

  // 4. Centerpiece QR Code Card
  const qrCardX = 88;
  const qrCardY = 516;
  const qrCardW = W - 176;
  const qrCardH = 446;

  ctx.fillStyle = '#FFFFFF';
  drawRoundedRectPath(ctx, qrCardX, qrCardY, qrCardW, qrCardH, 20);
  ctx.fill();
  ctx.strokeStyle = '#D6CEBE';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Inner QR square
  const qrDataUrl = await QRCode.toDataURL(websiteUrl, {
    width: 340,
    margin: 1,
    color: { dark: '#0F172A', light: '#FFFFFF' },
  });
  const qrImg = await loadImageSafe(qrDataUrl);
  const qrBoxSize = 296;
  const qrX = 132;
  const qrY = qrCardY + (qrCardH - qrBoxSize) / 2;

  ctx.fillStyle = '#FBF9F5';
  drawRoundedRectPath(ctx, qrX - 14, qrY - 14, qrBoxSize + 28, qrBoxSize + 28, 16);
  ctx.fill();
  ctx.strokeStyle = '#1E3A8A';
  ctx.lineWidth = 2.5;
  ctx.stroke();

  if (qrImg) {
    ctx.drawImage(qrImg, qrX, qrY, qrBoxSize, qrBoxSize);
  }

  // Right side of QR card: Scan Instructions & Portal Callout
  const textColX = qrX + qrBoxSize + 44;
  const textColW = qrCardX + qrCardW - textColX - 32;
  ctx.textAlign = 'left';

  ctx.fillStyle = '#9A3412';
  ctx.font = '700 18px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('SCAN & OPEN INSTANTLY', textColX, qrCardY + 86);

  ctx.fillStyle = '#1C1917';
  ctx.font = '700 32px "Fraunces", Georgia, serif';
  ctx.fillText('Scan QR Code', textColX, qrCardY + 132);

  ctx.fillStyle = '#1E3A8A';
  ctx.font = '700 24px "Noto Sans Devanagari", sans-serif';
  ctx.fillText('वेबसाइट खोलने हेतु स्कैन करें', textColX, qrCardY + 170);

  ctx.fillStyle = '#44403C';
  ctx.font = '500 20px "Plus Jakarta Sans", "Noto Sans Devanagari", sans-serif';
  const descLines = wrapCanvasLines(
    ctx,
    'Point your phone camera or any QR scanner to open Admissions, I-Cards, Marksheets, Certificates & 200 Suvichar.',
    textColW
  );
  let descY = qrCardY + 216;
  for (const dl of descLines) {
    ctx.fillText(dl, textColX, descY);
    descY += 30;
  }

  // Clickable indicator pill inside QR card
  ctx.fillStyle = '#EFF6FF';
  drawRoundedRectPath(ctx, textColX, qrCardY + 332, textColW, 56, 12);
  ctx.fill();
  ctx.strokeStyle = '#BFDBFE';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.fillStyle = '#1E3A8A';
  ctx.font = '700 18px "Noto Sans Devanagari", "Plus Jakarta Sans", sans-serif';
  ctx.fillText('लिंक पर क्लिक करें या QR स्कैन करें ↗', textColX + 18, qrCardY + 367);

  // 5. Available Services Grid (2 columns x 3 rows)
  const featTitleY = 1004;
  ctx.textAlign = 'center';
  ctx.fillStyle = '#44403C';
  ctx.font = '700 19px "Plus Jakarta Sans", "Noto Sans Devanagari", sans-serif';
  ctx.fillText(
    'DIGITAL PORTAL SERVICES  ·  ऑनलाइन विद्यालय सेवाएँ',
    W / 2,
    featTitleY
  );

  const gridX = 88;
  const gridY = 1026;
  const colGap = 20;
  const cellW = (W - 176 - colGap) / 2;
  const cellH = 74;
  const rowGap = 14;

  POSTER_FEATURES.forEach((feat, idx) => {
    const col = idx % 2;
    const row = Math.floor(idx / 2);
    const cx = gridX + col * (cellW + colGap);
    const cy = gridY + row * (cellH + rowGap);

    ctx.fillStyle = '#FFFFFF';
    drawRoundedRectPath(ctx, cx, cy, cellW, cellH, 12);
    ctx.fill();
    ctx.strokeStyle = '#E5E0D8';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.textAlign = 'left';
    ctx.fillStyle = '#15803D';
    ctx.font = '700 20px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('✓', cx + 16, cy + 32);

    ctx.fillStyle = '#1C1917';
    ctx.font = '700 18px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(feat.en, cx + 44, cy + 31);

    ctx.fillStyle = '#57534E';
    ctx.font = '600 16px "Noto Sans Devanagari", sans-serif';
    ctx.fillText(feat.hi, cx + 44, cy + 56);
  });

  // 6. Clickable Hyperlink Banner at Bottom
  const linkBoxX = 88;
  const linkBoxY = 1300;
  const linkBoxW = W - 176;
  const linkBoxH = 112;

  ctx.fillStyle = '#172554';
  drawRoundedRectPath(ctx, linkBoxX, linkBoxY, linkBoxW, linkBoxH, 16);
  ctx.fill();
  ctx.strokeStyle = '#F59E0B';
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.fillStyle = '#FDE68A';
  ctx.font = '700 18px "Plus Jakarta Sans", "Noto Sans Devanagari", sans-serif';
  ctx.fillText(
    'CLICK TO OPEN OFFICIAL WEBSITE  ·  वेबसाइट खोलने हेतु लिंक पर क्लिक करें',
    W / 2,
    linkBoxY + 38
  );

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '700 30px "IBM Plex Mono", monospace';
  ctx.fillText(websiteUrl, W / 2, linkBoxY + 82);

  // Underline the hyperlink URL visually
  const urlMetrics = ctx.measureText(websiteUrl);
  const urlW = urlMetrics.width;
  ctx.strokeStyle = '#93C5FD';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(W / 2 - urlW / 2, linkBoxY + 90);
  ctx.lineTo(W / 2 + urlW / 2, linkBoxY + 90);
  ctx.stroke();

  const links: PdfPageLink[] = [
    { x: qrCardX, y: qrCardY, w: qrCardW, h: qrCardH, uri: websiteUrl },
    { x: linkBoxX, y: linkBoxY, w: linkBoxW, h: linkBoxH, uri: websiteUrl },
  ];

  let dataUrl: string;
  try {
    dataUrl = canvas.toDataURL('image/jpeg', 0.94);
  } catch {
    drawFallbackCrest();
    dataUrl = canvas.toDataURL('image/jpeg', 0.94);
  }

  return { dataUrl, widthPx: W, heightPx: H, links };
}

export async function downloadSchoolWebsitePosterJpg(options: {
  settings: SchoolSettings;
  logoUrl?: string;
  websiteUrl?: string;
}): Promise<string> {
  const rendered = await renderSchoolWebsitePoster(options);
  triggerDataUrlDownload(rendered.dataUrl, 'UMV-Gangauli-School-Website-Poster.jpg');
  return rendered.dataUrl;
}

export async function downloadSchoolWebsitePosterPdf(options: {
  settings: SchoolSettings;
  logoUrl?: string;
  websiteUrl?: string;
}): Promise<void> {
  const rendered = await renderSchoolWebsitePoster(options);
  const pdfBlob = buildPdfFromJpegPages([
    {
      jpegBytes: dataUrlToUint8Array(rendered.dataUrl),
      widthPx: rendered.widthPx,
      heightPx: rendered.heightPx,
      links: rendered.links,
    },
  ]);
  triggerBlobDownload(pdfBlob, 'UMV-Gangauli-School-Website-Poster.pdf');
}

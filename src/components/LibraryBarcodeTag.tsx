import React, { useEffect, useRef } from 'react';
import bwipjs from 'bwip-js/browser';

interface LibraryBarcodeTagProps {
  value: string;
  heightMm?: number;
  scale?: number;
  includeText?: boolean;
  className?: string;
}

export const LibraryBarcodeTag: React.FC<LibraryBarcodeTagProps> = ({
  value,
  heightMm = 10,
  scale = 2,
  includeText = true,
  className = '',
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const clean = (value || '').trim();
    if (!canvas || !clean) return;
    try {
      bwipjs.toCanvas(canvas, {
        bcid: 'code128',
        text: clean,
        scale,
        height: heightMm,
        includetext: includeText,
        textxalign: 'center',
        backgroundcolor: 'FFFFFF',
        paddingwidth: 4,
        paddingheight: 2,
      });
    } catch {
      const ctx = canvas.getContext('2d');
      if (ctx) {
        canvas.width = 160;
        canvas.height = 32;
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.fillStyle = '#1C1917';
        ctx.font = 'bold 11px monospace';
        ctx.fillText(clean.slice(0, 22), 6, 20);
      }
    }
  }, [value, heightMm, scale, includeText]);

  return (
    <canvas
      ref={canvasRef}
      aria-label={`Barcode ${value}`}
      className={`max-w-full h-auto block bg-white ${className}`}
    />
  );
};

export function renderBarcodeSvgDataUrl(value: string, heightMm = 10): string {
  const clean = (value || '').trim();
  if (!clean) return '';
  try {
    const svg = bwipjs.toSVG({
      bcid: 'code128',
      text: clean,
      scale: 2,
      height: heightMm,
      includetext: true,
      textxalign: 'center',
      paddingwidth: 4,
      paddingheight: 2,
    });
    return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  } catch {
    return '';
  }
}

export function escapeHtml(raw: string | number | undefined | null): string {
  return String(raw ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function downloadCsvFile(
  filename: string,
  headers: string[],
  rows: Array<Array<string | number>>
) {
  const quote = (val: string | number) => {
    const s = String(val ?? '');
    if (s.includes(',') || s.includes('"') || s.includes('\n')) {
      return `"${s.replace(/"/g, '""')}"`;
    }
    return s;
  };
  const csv = [headers.map(quote).join(','), ...rows.map((r) => r.map(quote).join(','))].join(
    '\r\n'
  );
  const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 5000);
}

/**
 * Prints self-contained HTML inside a hidden iframe (never uses window.open).
 */
export function printLibraryHtml(title: string, bodyHtml: string, extraCss = '') {
  const iframe = document.createElement('iframe');
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  iframe.setAttribute('aria-hidden', 'true');
  document.body.appendChild(iframe);

  const doc = iframe.contentDocument || iframe.contentWindow?.document;
  if (!doc) {
    document.body.removeChild(iframe);
    return;
  }

  doc.open();
  doc.write(`<!DOCTYPE html>
<html lang="hi">
<head>
  <meta charset="UTF-8" />
  <title>${escapeHtml(title)}</title>
  <style>
    * {
      box-sizing: border-box;
      -webkit-print-color-adjust: exact !important;
      print-color-adjust: exact !important;
      color-adjust: exact !important;
    }
    body {
      font-family: "Noto Sans Devanagari", "Segoe UI", Arial, sans-serif;
      color: #111827;
      margin: 14px;
      font-size: 12px;
      line-height: 1.4;
      background: #ffffff;
    }
    h1, h2, h3 { margin: 0 0 6px; }
    table { width: 100%; border-collapse: collapse; margin-top: 10px; font-size: 11px; }
    th, td { border: 1px solid #374151; padding: 5px 6px; text-align: left; vertical-align: top; }
    th { background: #eef2ff; font-weight: 700; }
    .meta { font-size: 11px; color: #374151; }
    .hdr { border-bottom: 2px solid #1e3a8a; padding-bottom: 8px; margin-bottom: 12px; text-align: center; }
    @media print {
      @page { margin: 8mm; }
      body { margin: 0; }
    }
    ${extraCss}
  </style>
</head>
<body>${bodyHtml}</body>
</html>`);
  doc.close();

  window.setTimeout(() => {
    try {
      iframe.contentWindow?.focus();
      iframe.contentWindow?.print();
    } catch {
      // ignore print block
    }
    window.setTimeout(() => {
      if (iframe.parentNode) {
        iframe.parentNode.removeChild(iframe);
      }
    }, 4500);
  }, 550);
}

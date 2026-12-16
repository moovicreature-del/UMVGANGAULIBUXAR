import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { Eye, EyeOff, QrCode, ShieldCheck } from 'lucide-react';

interface DocumentQrBlockProps {
  payload: string;
  sizePx?: number;
  label?: string;
  alt?: string;
  borderColor?: string;
  accentColor?: string;
  className?: string;
}

export const DocumentQrBlock: React.FC<DocumentQrBlockProps> = ({
  payload,
  sizePx = 56,
  label = 'Scan · Verify',
  alt = 'QR Verification Code',
  borderColor = '#D6CEBE',
  accentColor = '#1E3A8A',
  className = '',
}) => {
  const [qrDataUrl, setQrDataUrl] = useState('');

  useEffect(() => {
    let active = true;
    const errorLevel = payload.length > 1050 ? 'L' : 'M';
    QRCode.toDataURL(payload, {
      width: Math.max(640, sizePx * 10),
      margin: 1,
      errorCorrectionLevel: errorLevel,
      color: {
        dark: '#000000',
        light: '#FFFFFF',
      },
    })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {
        if (active) setQrDataUrl('');
      });

    return () => {
      active = false;
    };
  }, [payload, sizePx]);

  return (
    <div className={`flex flex-col items-center shrink-0 select-none ${className}`}>
      <div
        className="p-0.5 bg-white border rounded"
        style={{ borderColor }}
      >
        {qrDataUrl ? (
          <img
            src={qrDataUrl}
            alt={alt}
            style={{ width: sizePx, height: sizePx, imageRendering: 'pixelated' }}
            className="block"
          />
        ) : (
          <div
            style={{ width: sizePx, height: sizePx }}
            className="flex items-center justify-center bg-[#F5F0E6] text-[8px] text-[#78716C]"
          >
            QR...
          </div>
        )}
      </div>
      {label && (
        <p
          className="text-[7px] font-bold uppercase tracking-wide flex items-center gap-0.5 mt-0.5 whitespace-nowrap"
          style={{ color: accentColor }}
        >
          <ShieldCheck className="w-2.5 h-2.5 shrink-0" />
          <span>{label}</span>
        </p>
      )}
    </div>
  );
};

interface DocumentQrInspectorProps {
  payload: string;
  title?: string;
}

export const DocumentQrInspector: React.FC<DocumentQrInspectorProps> = ({
  payload,
  title = 'QR Code Full Verification Data Embedded (Scan to Verify All Details)',
}) => {
  const [open, setOpen] = useState(false);

  return (
    <div className="no-print bg-white border border-[#E5E0D8] rounded-xl p-3 space-y-2 mt-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs font-semibold text-[#1E3A8A]">
          <QrCode className="w-4 h-4 shrink-0" />
          <span>{title}</span>
        </div>
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          className="inline-flex items-center gap-1 text-xs font-semibold text-[#9A3412] hover:underline"
        >
          {open ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
          <span>{open ? 'Hide QR Decoded Data' : 'Inspect QR Verified Data'}</span>
        </button>
      </div>

      {open && (
        <pre className="text-[11px] font-mono-tabular bg-[#FBF9F5] border border-[#E5E0D8] rounded-lg p-3 whitespace-pre-wrap text-[#1C1917] leading-relaxed">
          {payload}
        </pre>
      )}
    </div>
  );
};

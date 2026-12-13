import React, { useState } from 'react';
import { FileDown, Image as ImageIcon, Loader2, Lock, Printer } from 'lucide-react';
import { useLanguage } from '../contexts/LanguageContext';

interface DocumentExportButtonsProps {
  onDownloadJpg: () => void | Promise<unknown>;
  onDownloadPdf: () => void | Promise<unknown>;
  onPrint?: () => void;
  locked?: boolean;
  disabled?: boolean;
  disabledLabel?: string;
  compact?: boolean;
  primaryTone?: 'navy' | 'terracotta';
}

export const DocumentExportButtons: React.FC<DocumentExportButtonsProps> = ({
  onDownloadJpg,
  onDownloadPdf,
  onPrint,
  locked = false,
  disabled = false,
  disabledLabel,
  compact = false,
  primaryTone = 'navy',
}) => {
  const { t } = useLanguage();
  const [busyFormat, setBusyFormat] = useState<'jpg' | 'pdf' | null>(null);

  const runAction = async (fmt: 'jpg' | 'pdf', fn: () => void | Promise<unknown>) => {
    if (disabled || busyFormat) return;
    setBusyFormat(fmt);
    try {
      await Promise.resolve(fn());
    } finally {
      setBusyFormat(null);
    }
  };

  const padClass = compact ? 'px-3 py-1.5 text-xs' : 'px-3.5 py-2 text-xs';
  const pdfBg =
    primaryTone === 'terracotta'
      ? 'bg-[#9A3412] hover:bg-[#7C2D12]'
      : 'bg-[#1E3A8A] hover:bg-[#172554]';

  if (disabled && disabledLabel) {
    return (
      <div className="no-print flex flex-wrap items-center gap-2">
        <span className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#78716C] rounded-lg opacity-80 whitespace-nowrap">
          <Lock className="w-3.5 h-3.5 shrink-0" />
          <span>{disabledLabel}</span>
        </span>
      </div>
    );
  }

  return (
    <div className="no-print flex flex-wrap items-center gap-2">
      <button
        type="button"
        disabled={disabled || busyFormat !== null}
        onClick={() => runAction('jpg', onDownloadJpg)}
        className={`inline-flex items-center gap-1.5 ${padClass} font-semibold text-white bg-[#B45309] hover:bg-[#92400E] rounded-lg transition-colors whitespace-nowrap disabled:opacity-55`}
      >
        {busyFormat === 'jpg' ? (
          <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
        ) : locked ? (
          <Lock className="w-3.5 h-3.5 shrink-0" />
        ) : (
          <ImageIcon className="w-3.5 h-3.5 shrink-0" />
        )}
        <span>{busyFormat === 'jpg' ? t('Creating JPG...', 'JPG बन रहा है...') : t('Download JPG', 'JPG डाउनलोड')}</span>
      </button>

      <button
        type="button"
        disabled={disabled || busyFormat !== null}
        onClick={() => runAction('pdf', onDownloadPdf)}
        className={`inline-flex items-center gap-1.5 ${padClass} font-semibold text-white ${pdfBg} rounded-lg transition-colors whitespace-nowrap disabled:opacity-55`}
      >
        {busyFormat === 'pdf' ? (
          <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
        ) : locked ? (
          <Lock className="w-3.5 h-3.5 shrink-0" />
        ) : (
          <FileDown className="w-3.5 h-3.5 shrink-0" />
        )}
        <span>{busyFormat === 'pdf' ? t('Creating PDF...', 'PDF बन रहा है...') : t('Download PDF', 'PDF डाउनलोड')}</span>
      </button>

      {onPrint && (
        <button
          type="button"
          disabled={disabled || busyFormat !== null}
          onClick={onPrint}
          title={t('Print Document', 'प्रिंट करें')}
          className={`inline-flex items-center gap-1.5 ${padClass} font-semibold text-[#1C1917] bg-white border border-[#D6CEBE] hover:bg-[#F5F0E6] rounded-lg transition-colors whitespace-nowrap disabled:opacity-55`}
        >
          <Printer className="w-3.5 h-3.5 shrink-0" />
          <span>{t('Print', 'प्रिंट')}</span>
        </button>
      )}
    </div>
  );
};

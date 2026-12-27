import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ChevronLeft,
  ChevronRight,
  Columns2,
  Download,
  Eye,
  EyeOff,
  FileText,
  Printer,
  Rows3,
  X,
} from 'lucide-react';
import {
  downloadGsGkQuestionsPdf,
  GSGK_BOOK_THEMES,
  printGsGkQuestions,
  type GsGkExportOptions,
} from '../utils/gsGkExport';
import { OFFICIAL_SCHOOL_WEBSITE_URL } from '../utils/pdfPosterBuilder';

interface GsGkPrintPreviewModalProps {
  open: boolean;
  onClose: () => void;
  exportOptions: GsGkExportOptions | null;
}

const SCHOOL_NAME_HI = 'उच्च माध्यमिक विद्यालय गंगौली सिमरी बक्सर';

export const GsGkPrintPreviewModal: React.FC<GsGkPrintPreviewModalProps> = ({
  open,
  onClose,
  exportOptions,
}) => {
  const [layout, setLayout] = useState<'2col' | '1col'>('2col');
  const [hideAnswers, setHideAnswers] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [showAllPages, setShowAllPages] = useState(false);
  const [isPrinting, setIsPrinting] = useState(false);
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const [pdfProgress, setPdfProgress] = useState<{ current: number; total: number } | null>(null);
  const [statusMsg, setStatusMsg] = useState<{ kind: 'ok' | 'info' | 'err'; text: string } | null>(
    null
  );

  // Sync defaults whenever the preview modal opens for a new selection
  useEffect(() => {
    if (open && exportOptions) {
      setHideAnswers(Boolean(exportOptions.quizMode));
      setCurrentPage(1);
      setShowAllPages(false);
      setStatusMsg(null);
    }
  }, [open, exportOptions]);

  // Lock background scrolling and handle Escape key
  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    document.body.classList.add('gsgk-preview-open');

    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      document.body.classList.remove('gsgk-preview-open');
      window.removeEventListener('keydown', handleKey);
    };
  }, [open, onClose]);

  const itemsPerPage = layout === '1col' ? 10 : 16;

  const pages = useMemo(() => {
    if (!exportOptions) return [];
    const chunks: Array<{ startIndex: number; items: typeof exportOptions.questions }> = [];
    for (let i = 0; i < exportOptions.questions.length; i += itemsPerPage) {
      chunks.push({
        startIndex: i,
        items: exportOptions.questions.slice(i, i + itemsPerPage),
      });
    }
    return chunks;
  }, [exportOptions, itemsPerPage]);

  const totalPages = pages.length;

  useEffect(() => {
    if (currentPage > totalPages && totalPages > 0) {
      setCurrentPage(totalPages);
    }
  }, [currentPage, totalPages]);

  if (!open || !exportOptions) return null;

  const theme = GSGK_BOOK_THEMES[exportOptions.bookId];
  const dateStr = new Date().toLocaleDateString('hi-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });

  const buildCurrentOpts = (): GsGkExportOptions => ({
    ...exportOptions,
    layout,
    quizMode: hideAnswers,
    revealedIds: hideAnswers ? {} : exportOptions.revealedIds,
  });

  const handlePrintNow = async () => {
    setIsPrinting(true);
    setStatusMsg(null);
    try {
      const ok = await printGsGkQuestions(buildCurrentOpts());
      if (ok) {
        setStatusMsg({
          kind: 'info',
          text: 'प्रिंट डायलॉग भेजा गया। यदि आपके ब्राउज़र/मोबाइल ऐप में प्रिंट डायलॉग न खुले तो बगल वाले "PDF डाउनलोड" बटन से पूरी PDF सेव करें।',
        });
      } else {
        setStatusMsg({
          kind: 'err',
          text: 'प्रिंट डायलॉग उपलब्ध नहीं है — कृपया "PDF डाउनलोड" बटन का उपयोग करें।',
        });
      }
    } catch {
      setStatusMsg({
        kind: 'err',
        text: 'प्रिंट शुरू नहीं हो सका — कृपया "PDF डाउनलोड" बटन का उपयोग करें।',
      });
    } finally {
      setIsPrinting(false);
    }
  };

  const handleDownloadPdf = async () => {
    const opts = buildCurrentOpts();
    setIsExportingPdf(true);
    setPdfProgress({ current: 0, total: Math.max(1, totalPages) });
    setStatusMsg(null);
    try {
      const ok = await downloadGsGkQuestionsPdf(opts, (current, total) => {
        setPdfProgress({ current, total });
      });
      if (ok) {
        setStatusMsg({
          kind: 'ok',
          text: `${opts.questions.length} प्रश्नों की PDF सफलतापूर्वक डाउनलोड हो गई।`,
        });
      } else {
        setStatusMsg({ kind: 'err', text: 'PDF बनाने में समस्या आई। कृपया पुनः प्रयास करें।' });
      }
    } catch {
      setStatusMsg({
        kind: 'err',
        text: 'PDF डाउनलोड नहीं हो सकी। कृपया किसी एक सेक्शन को चुनकर प्रयास करें।',
      });
    } finally {
      setIsExportingPdf(false);
      setPdfProgress(null);
    }
  };

  const visiblePages =
    showAllPages || totalPages <= 2
      ? pages.map((page, idx) => ({ page, pageNum: idx + 1 }))
      : [{ page: pages[Math.min(currentPage - 1, totalPages - 1)], pageNum: currentPage }];

  const modalContent = (
    <div
      className="gsgk-print-preview-portal fixed inset-0 z-[100] flex flex-col bg-[#E7E5E4]"
      role="dialog"
      aria-modal="true"
      aria-label="GS/GK प्रिंट प्रीव्यू"
    >
      {/* Top Sticky Toolbar */}
      <header className="no-print shrink-0 bg-[#1C1917] text-white border-b border-white/15 px-3 sm:px-5 py-2.5 shadow-md">
        <div className="max-w-6xl mx-auto flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-[#15803D] flex items-center justify-center shrink-0">
              <FileText className="w-4 h-4 text-[#FEF08A]" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm font-bold leading-tight truncate">
                प्रिंट प्रीव्यू — {exportOptions.bookTitleHi}
              </h2>
              <p className="text-[11px] text-[#D6D3D1] truncate">
                {exportOptions.sectionLabelHi} • कुल {exportOptions.questions.length} प्रश्न •{' '}
                {totalPages} A4 पृष्ठ
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
            {/* Layout toggle */}
            <div className="inline-flex rounded-lg bg-white/10 p-0.5 border border-white/15">
              <button
                type="button"
                onClick={() => {
                  setLayout('2col');
                  setCurrentPage(1);
                }}
                className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-bold transition-colors ${
                  layout === '2col'
                    ? 'bg-white text-[#1C1917]'
                    : 'text-[#E7E5E4] hover:bg-white/10'
                }`}
                title="2 कॉलम (कॉम्पैक्ट)"
              >
                <Columns2 className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">2 कॉलम</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setLayout('1col');
                  setCurrentPage(1);
                }}
                className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-bold transition-colors ${
                  layout === '1col'
                    ? 'bg-white text-[#1C1917]'
                    : 'text-[#E7E5E4] hover:bg-white/10'
                }`}
                title="1 कॉलम (बड़ा फॉन्ट)"
              >
                <Rows3 className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">1 कॉलम</span>
              </button>
            </div>

            {/* Answer toggle */}
            <button
              type="button"
              onClick={() => setHideAnswers((v) => !v)}
              className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-bold border transition-colors ${
                hideAnswers
                  ? 'bg-[#FEF08A] text-[#1C1917] border-[#FACC15]'
                  : 'bg-white/10 text-white border-white/20 hover:bg-white/20'
              }`}
            >
              {hideAnswers ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
              <span>{hideAnswers ? 'क्विज़ वर्कशीट' : 'उत्तर सहित'}</span>
            </button>

            {/* Print action */}
            <button
              type="button"
              onClick={() => void handlePrintNow()}
              disabled={isPrinting || isExportingPdf}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-white text-[#1C1917] hover:bg-[#F5F5F4] disabled:opacity-60 transition-colors cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>{isPrinting ? 'भेजा जा रहा है...' : 'प्रिंट निकालें'}</span>
            </button>

            {/* PDF download action */}
            <button
              type="button"
              onClick={() => void handleDownloadPdf()}
              disabled={isExportingPdf || isPrinting}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-[#16A34A] text-white hover:bg-[#15803D] disabled:opacity-60 transition-colors cursor-pointer"
            >
              <Download className={`w-3.5 h-3.5 ${isExportingPdf ? 'animate-bounce' : ''}`} />
              <span>
                {isExportingPdf
                  ? `PDF ${pdfProgress ? `${pdfProgress.current}/${pdfProgress.total}` : '...'}`
                  : 'PDF डाउनलोड'}
              </span>
            </button>

            {/* Close button */}
            <button
              type="button"
              onClick={onClose}
              aria-label="प्रिंट प्रीव्यू बंद करें"
              className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      {/* Status notice bar */}
      {statusMsg && (
        <div
          className={`no-print shrink-0 px-4 py-2 text-xs font-semibold text-center border-b ${
            statusMsg.kind === 'ok'
              ? 'bg-[#DCFCE7] border-[#86EFAC] text-[#14532D]'
              : statusMsg.kind === 'err'
              ? 'bg-[#FEE2E2] border-[#FCA5A5] text-[#991B1B]'
              : 'bg-[#DBEAFE] border-[#93C5FD] text-[#1E3A8A]'
          }`}
        >
          {statusMsg.text}
        </div>
      )}

      {/* Pagination Bar (for > 2 pages) */}
      {totalPages > 2 && (
        <div className="no-print shrink-0 bg-[#F5F5F4] border-b border-[#D6D3D1] px-3 py-2">
          <div className="max-w-6xl mx-auto flex flex-wrap items-center justify-between gap-2 text-xs font-semibold text-[#1C1917]">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={showAllPages || currentPage <= 1}
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-white border border-[#D6D3D1] hover:bg-[#E7E5E4] disabled:opacity-45 cursor-pointer"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                <span>पिछला</span>
              </button>
              <span className="px-2 font-bold text-[#14532D]">
                {showAllPages ? `सभी ${totalPages} पृष्ठ` : `पृष्ठ ${currentPage} / ${totalPages}`}
              </span>
              <button
                type="button"
                disabled={showAllPages || currentPage >= totalPages}
                onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-white border border-[#D6D3D1] hover:bg-[#E7E5E4] disabled:opacity-45 cursor-pointer"
              >
                <span>अगला</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <button
              type="button"
              onClick={() => setShowAllPages((v) => !v)}
              className="px-3 py-1 rounded-md bg-white border border-[#D6D3D1] hover:bg-[#E7E5E4] font-bold text-[#1E3A8A] cursor-pointer"
            >
              {showAllPages ? 'एक-एक पृष्ठ देखें' : `सभी ${totalPages} पृष्ठ एक साथ देखें`}
            </button>
          </div>
        </div>
      )}

      {/* Scrollable A4 Print Preview Canvas */}
      <main className="flex-1 overflow-y-auto px-3 sm:px-6 py-5 space-y-6 print:overflow-visible print:p-0 print:bg-white">
        {visiblePages.map(({ page, pageNum }) => (
          <article
            key={`${pageNum}-${layout}-${hideAnswers ? 'q' : 'a'}`}
            className="gsgk-a4-sheet mx-auto bg-white shadow-lg border border-[#D6D3D1] rounded-sm w-full max-w-[820px] min-h-[1040px] flex flex-col justify-between p-5 sm:p-7 print:shadow-none print:border-0 print:max-w-none print:min-h-0 print:p-3 print:rounded-none"
          >
            <div className="space-y-4">
              {/* Sheet Header */}
              {pageNum === 1 ? (
                <div
                  className="rounded-lg px-4 py-3 text-white"
                  style={{
                    backgroundColor: theme.primary,
                    borderBottom: '4px solid #FEF08A',
                  }}
                >
                  <div className="text-[11px] font-bold text-[#FEF08A]">{SCHOOL_NAME_HI}</div>
                  <h1 className="text-base sm:text-xl font-bold leading-snug mt-0.5">
                    {exportOptions.bookTitleHi} — {exportOptions.sectionLabelHi}
                  </h1>
                  <p className="text-[11px] font-semibold text-white/90 mt-1">
                    कुल प्रश्न: {exportOptions.questions.length} • संस्करण:{' '}
                    {exportOptions.editionYear}
                    {hideAnswers ? ' • क्विज़ वर्कशीट (उत्तर खाली)' : ''} • दिनांक: {dateStr}
                  </p>
                </div>
              ) : (
                <div
                  className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b"
                  style={{ borderTop: `3px solid ${theme.primary}`, paddingTop: '6px' }}
                >
                  <span
                    className="text-xs font-bold"
                    style={{ color: theme.primaryDark }}
                  >
                    {exportOptions.bookTitleHi} • {exportOptions.sectionLabelHi}
                  </span>
                  <span className="text-[11px] font-semibold text-[#57534E]">
                    {SCHOOL_NAME_HI}
                  </span>
                </div>
              )}

              {/* Questions Grid */}
              <div
                className={
                  layout === '1col'
                    ? 'grid grid-cols-1 gap-3'
                    : 'grid grid-cols-1 sm:grid-cols-2 gap-2.5'
                }
              >
                {page.items.map((item, idx) => {
                  const globalNum = page.startIndex + idx + 1;
                  return (
                    <div
                      key={item.id}
                      className="border border-[#D6CEBE] rounded-md p-2.5 bg-white flex flex-col justify-between gap-1.5 break-inside-avoid"
                    >
                      <div className="space-y-1">
                        <div className="flex items-center flex-wrap gap-1.5">
                          <span
                            className="inline-block px-1.5 py-0.5 rounded text-[10px] font-bold text-white"
                            style={{ backgroundColor: theme.primary }}
                          >
                            {item.section}-{globalNum}
                          </span>
                          {item.tag && (
                            <span
                              className="inline-block px-1.5 py-0.5 rounded text-[9.5px] font-semibold border"
                              style={{
                                backgroundColor: theme.softBg,
                                borderColor: theme.softBorder,
                                color: theme.primaryDark,
                              }}
                            >
                              {item.tag}
                            </span>
                          )}
                        </div>
                        <p
                          className={`${
                            layout === '1col' ? 'text-[13.5px]' : 'text-[12px]'
                          } font-bold text-[#1C1917] leading-snug`}
                        >
                          {item.question}
                        </p>
                      </div>

                      {hideAnswers ? (
                        <div className="text-[11px] font-semibold text-[#92400E] bg-[#FFFBEB] border border-dashed border-[#F59E0B] rounded px-2 py-1">
                          उत्तर: ___________________________
                        </div>
                      ) : (
                        <div
                          className={`${
                            layout === '1col' ? 'text-[12.5px]' : 'text-[11px]'
                          } font-semibold rounded-r px-2 py-1 leading-snug`}
                          style={{
                            color: theme.primaryDark,
                            backgroundColor: theme.softBg,
                            borderLeft: `3px solid ${theme.primary}`,
                          }}
                        >
                          <strong>उत्तर:</strong> {item.answer}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Sheet Footer */}
            <footer className="mt-5 pt-2.5 border-t border-[#D6CEBE] flex flex-wrap items-center justify-between gap-2 text-[10.5px] text-[#57534E]">
              <span>
                {OFFICIAL_SCHOOL_WEBSITE_URL} • {exportOptions.publisherLabelHi}
              </span>
              <span className="font-bold" style={{ color: theme.primaryDark }}>
                पृष्ठ {pageNum} / {totalPages}
              </span>
            </footer>
          </article>
        ))}
      </main>
    </div>
  );

  return createPortal(modalContent, document.body);
};

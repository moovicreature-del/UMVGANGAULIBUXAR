import React, { useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  ExternalLink,
  FileDown,
  Image as ImageIcon,
  Printer,
  Search,
  Share2,
  Shuffle,
  Sparkles,
} from 'lucide-react';
import { MotivationalQuote, QuoteCategory, SchoolSettings } from '../types';
import {
  QUOTE_CATEGORIES,
  STUDENT_MOTIVATIONAL_QUOTES,
} from '../data/motivationalQuotesData';
import {
  STATUS_THEMES,
  StatusPosterLangMode,
  StatusPosterThemeId,
  downloadQuotesBookPdf,
  downloadSingleQuotePosterPdf,
  downloadWhatsAppStatusJpg,
  renderWhatsAppStatusJpg,
} from '../utils/quoteExport';
import { OFFICIAL_SCHOOL_WEBSITE_URL } from '../utils/pdfPosterBuilder';
import { useLanguage } from '../contexts/LanguageContext';

interface MotivationalQuotesPortalProps {
  settings: SchoolSettings;
  logoUrl: string;
}

const PAGE_SIZE = 20;

export const MotivationalQuotesPortal: React.FC<MotivationalQuotesPortalProps> = ({
  settings,
  logoUrl,
}) => {
  const { isHi, t } = useLanguage();
  const [selectedCategory, setSelectedCategory] = useState<'All' | QuoteCategory>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [currentPage, setCurrentPage] = useState(1);

  // WhatsApp Status (1080x1920) Designer State
  const [selectedQuote, setSelectedQuote] = useState<MotivationalQuote>(
    STUDENT_MOTIVATIONAL_QUOTES[0]
  );
  const [themeId, setThemeId] = useState<StatusPosterThemeId>('royal-navy');
  const [posterLangMode, setPosterLangMode] = useState<StatusPosterLangMode>('both');
  const [previewJpgUrl, setPreviewJpgUrl] = useState<string>('');
  const [renderingPreview, setRenderingPreview] = useState(false);

  // Download & Copy feedback
  const [downloadingJpgId, setDownloadingJpgId] = useState<string | null>(null);
  const [pdfProgress, setPdfProgress] = useState<{ current: number; total: number } | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [actionMsg, setActionMsg] = useState('');

  const filteredQuotes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return STUDENT_MOTIVATIONAL_QUOTES.filter((item) => {
      if (selectedCategory !== 'All' && item.category !== selectedCategory) return false;
      if (!q) return true;
      return (
        item.quoteEn.toLowerCase().includes(q) ||
        item.quoteHi.toLowerCase().includes(q) ||
        item.authorEn.toLowerCase().includes(q) ||
        item.authorHi.toLowerCase().includes(q) ||
        item.id.toLowerCase().includes(q) ||
        String(item.index) === q
      );
    });
  }, [selectedCategory, searchQuery]);

  const totalPages = Math.max(1, Math.ceil(filteredQuotes.length / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedQuotes = filteredQuotes.slice(
    (safePage - 1) * PAGE_SIZE,
    safePage * PAGE_SIZE
  );

  // Render exact 1080x1920 WYSIWYG WhatsApp Status JPG preview whenever selected quote/theme changes
  useEffect(() => {
    let active = true;
    setRenderingPreview(true);
    renderWhatsAppStatusJpg({
      quote: selectedQuote,
      settings,
      logoUrl,
      themeId,
      langMode: posterLangMode,
    })
      .then((url) => {
        if (active) setPreviewJpgUrl(url);
      })
      .catch(() => {
        if (active) setPreviewJpgUrl('');
      })
      .finally(() => {
        if (active) setRenderingPreview(false);
      });
    return () => {
      active = false;
    };
  }, [selectedQuote, settings, logoUrl, themeId, posterLangMode]);

  const handleDownloadStatusJpg = async (quote: MotivationalQuote) => {
    setDownloadingJpgId(quote.id);
    setActionMsg('');
    try {
      await downloadWhatsAppStatusJpg({
        quote,
        settings,
        logoUrl,
        themeId,
        langMode: posterLangMode,
      });
      setActionMsg(
        t(
          `Downloaded Quote #${quote.index} in 1080×1920 WhatsApp Status JPG format.`,
          `सुविचार #${quote.index} का 1080×1920 व्हाट्सएप स्टेटस JPG डाउनलोड हो गया है।`
        )
      );
    } catch {
      setActionMsg(
        t(
          'Could not generate Status JPG. Please try again.',
          'स्टेटस JPG डाउनलोड नहीं हो सका। कृपया पुनः प्रयास करें।'
        )
      );
    } finally {
      setDownloadingJpgId(null);
    }
  };

  const handleDownloadBookPdf = async (subset: MotivationalQuote[], label: string, file: string) => {
    if (subset.length === 0 || pdfProgress) return;
    setActionMsg('');
    setPdfProgress({ current: 1, total: Math.max(1, Math.ceil(subset.length / 7)) });
    try {
      await downloadQuotesBookPdf({
        quotes: subset,
        settings,
        titleLabel: label,
        fileName: file,
        onProgress: (current, total) => setPdfProgress({ current, total }),
      });
      setActionMsg(
        t(
          `Downloaded ${subset.length} Motivational Quotes PDF (${file}). No approval needed!`,
          `${subset.length} प्रेरणादायक सुविचारों की PDF (${file}) सफलतापूर्वक डाउनलोड हो गई।`
        )
      );
    } catch {
      setActionMsg(
        t(
          'Could not generate Quotes PDF. Please try again.',
          'सुविचार PDF डाउनलोड नहीं हो सकी। कृपया पुनः प्रयास करें।'
        )
      );
    } finally {
      setPdfProgress(null);
    }
  };

  const handleDownloadSinglePosterPdf = async (quote: MotivationalQuote) => {
    if (pdfProgress) return;
    setActionMsg('');
    setPdfProgress({ current: 1, total: 1 });
    try {
      await downloadSingleQuotePosterPdf({
        quote,
        settings,
        logoUrl,
        themeId,
        langMode: posterLangMode,
        websiteUrl: OFFICIAL_SCHOOL_WEBSITE_URL,
      });
      setActionMsg(
        t(
          `Downloaded Suvichar #${quote.index} Poster PDF with clickable website link (${OFFICIAL_SCHOOL_WEBSITE_URL}).`,
          `सुविचार #${quote.index} का क्लिक करने योग्य वेबसाइट लिंक सहित पोस्टर PDF डाउनलोड हो गया है।`
        )
      );
    } catch {
      setActionMsg(
        t(
          'Could not generate Suvichar Poster PDF. Please try again.',
          'सुविचार पोस्टर PDF डाउनलोड नहीं हो सका। कृपया पुनः प्रयास करें।'
        )
      );
    } finally {
      setPdfProgress(null);
    }
  };

  const handleCopyQuote = async (quote: MotivationalQuote) => {
    const formatted = `${quote.quoteHi}\n"${quote.quoteEn}"\n— ${quote.authorEn}\n\n${settings.schoolNameEn}\n${OFFICIAL_SCHOOL_WEBSITE_URL}`;
    try {
      await navigator.clipboard.writeText(formatted);
      setCopiedId(quote.id);
      setTimeout(() => setCopiedId(null), 2000);
    } catch {
      setActionMsg(
        t('Could not copy automatically.', 'स्वतः कॉपी नहीं हो सका।')
      );
    }
  };

  const handleShareStatus = async () => {
    setActionMsg('');
    const text = `${selectedQuote.quoteHi}\n"${selectedQuote.quoteEn}"\n— ${selectedQuote.authorEn}\n\n${settings.schoolNameEn}`;
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        if (previewJpgUrl && typeof navigator.canShare === 'function') {
          const res = await fetch(previewJpgUrl);
          const blob = await res.blob();
          const file = new File(
            [blob],
            `UMV-Gangauli-Quote-${String(selectedQuote.index).padStart(3, '0')}.jpg`,
            { type: 'image/jpeg' }
          );
          if (navigator.canShare({ files: [file] })) {
            await navigator.share({
              files: [file],
              title: `${settings.schoolNameEn} — Quote #${selectedQuote.index}`,
              text: `${text}\n${OFFICIAL_SCHOOL_WEBSITE_URL}`,
            });
            return;
          }
        }
        await navigator.share({
          title: `${settings.schoolNameEn} — Quote #${selectedQuote.index}`,
          text,
          url: OFFICIAL_SCHOOL_WEBSITE_URL,
        });
        return;
      } catch (err: unknown) {
        if ((err as { name?: string })?.name === 'AbortError') return;
      }
    }
    await handleCopyQuote(selectedQuote);
    setActionMsg(
      t(
        'Quote text & website link copied! Download the 1080×1920 JPG and post directly on WhatsApp Status.',
        'सुविचार व वेबसाइट लिंक कॉपी हो गया! 1080×1920 JPG डाउनलोड करें और सीधे व्हाट्सएप स्टेटस पर लगाएँ।'
      )
    );
  };

  const handlePickRandom = () => {
    const pool = filteredQuotes.length > 0 ? filteredQuotes : STUDENT_MOTIVATIONAL_QUOTES;
    const pick = pool[Math.floor(Math.random() * pool.length)];
    if (pick) setSelectedQuote(pick);
  };

  const handleStepQuote = (delta: number) => {
    const idx = STUDENT_MOTIVATIONAL_QUOTES.findIndex((q) => q.id === selectedQuote.id);
    const nextIdx =
      (idx + delta + STUDENT_MOTIVATIONAL_QUOTES.length) % STUDENT_MOTIVATIONAL_QUOTES.length;
    setSelectedQuote(STUDENT_MOTIVATIONAL_QUOTES[nextIdx]);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 space-y-10">
      {/* Header & Free Instant PDF Download Bar */}
      <div className="no-print flex flex-col lg:flex-row lg:items-end justify-between gap-5 border-b border-[#E5E0D8] pb-6">
        <div className="space-y-1.5">
          <p className="text-xs uppercase tracking-widest text-[#9A3412] font-semibold">
            {t(
              'Open Access Student Inspiration · कोई अनुमोदन आवश्यक नहीं (निःशुल्क डाउनलोड)',
              'निःशुल्क छात्र प्रेरणा संग्रह · बिना किसी स्वीकृति के तुरंत डाउनलोड'
            )}
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#1C1917]">
            {t(
              '200 Student Motivational Quotes & WhatsApp Status JPG Studio',
              'छात्रों हेतु 200 प्रेरणादायक सुविचार व व्हाट्सएप स्टेटस JPG स्टूडियो'
            )}
          </h1>
          <p className="text-sm text-[#57534E] max-w-2xl">
            {t(
              'Browse 200 bilingual Hindi & English motivational quotes for students. Download the complete 200-quote PDF book or export attractive 1080×1920 WhatsApp Status JPG posters freely without any approval.',
              'छात्रों के लिए 200 हिंदी और अंग्रेजी प्रेरणादायक सुविचार पढ़ें। बिना किसी एडमिन स्वीकृति के संपूर्ण 200 सुविचारों की PDF पुस्तक या आकर्षक 1080×1920 व्हाट्सएप स्टेटस JPG पोस्टर तुरंत डाउनलोड करें।'
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            disabled={Boolean(pdfProgress)}
            onClick={() =>
              handleDownloadBookPdf(
                STUDENT_MOTIVATIONAL_QUOTES,
                '200 Student Motivational Quotes Compendium',
                'UMV-Gangauli-200-Motivational-Quotes.pdf'
              )
            }
            className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-bold text-white bg-[#15803D] rounded-lg hover:bg-[#166534] disabled:opacity-60 transition-colors whitespace-nowrap"
          >
            <FileDown className="w-4 h-4" />
            <span>
              {pdfProgress
                ? t(
                    `Preparing PDF (${pdfProgress.current}/${pdfProgress.total})...`,
                    `PDF बन रही है (${pdfProgress.current}/${pdfProgress.total})...`
                  )
                : t('Download All 200 Quotes PDF', 'सभी 200 सुविचार PDF डाउनलोड')}
            </span>
          </button>

          {filteredQuotes.length !== STUDENT_MOTIVATIONAL_QUOTES.length &&
            filteredQuotes.length > 0 && (
              <button
                type="button"
                disabled={Boolean(pdfProgress)}
                onClick={() =>
                  handleDownloadBookPdf(
                    filteredQuotes,
                    `${selectedCategory} Motivational Quotes (${filteredQuotes.length})`,
                    `UMV-Gangauli-${filteredQuotes.length}-Quotes.pdf`
                  )
                }
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-semibold text-white bg-[#1E3A8A] rounded-lg hover:bg-[#172554] disabled:opacity-60 transition-colors whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5" />
                <span>
                  {t(
                    `Download Filtered (${filteredQuotes.length}) PDF`,
                    `फ़िल्टर (${filteredQuotes.length}) PDF डाउनलोड`
                  )}
                </span>
              </button>
            )}

          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-semibold text-[#1C1917] bg-white border border-[#D6CEBE] rounded-lg hover:bg-[#F5F0E6] transition-colors whitespace-nowrap"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>{t('Print List', 'प्रिंट करें')}</span>
          </button>
        </div>
      </div>

      {actionMsg && (
        <div className="no-print px-4 py-3 rounded-lg bg-[#F0FDF4] border border-[#BBF7D0] text-xs font-semibold text-[#15803D]">
          {actionMsg}
        </div>
      )}

      {/* WHATSAPP STATUS (1080x1920) JPG STUDIO */}
      <section className="no-print bg-white border border-[#E5E0D8] rounded-2xl p-5 sm:p-8 shadow-xs">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left: Live 9:16 WhatsApp Status Preview with Clickable Hyperlink */}
          <div className="lg:col-span-5 flex flex-col items-center space-y-3">
            <div className="w-full max-w-[330px] aspect-[9/16] rounded-2xl overflow-hidden border-2 border-[#D6CEBE] bg-[#0B1530] shadow-lg relative flex items-center justify-center">
              {previewJpgUrl ? (
                <img
                  src={previewJpgUrl}
                  alt={`WhatsApp Status Preview — Quote #${selectedQuote.index}`}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="p-6 text-center text-xs text-[#E2E8F0]">
                  {t('Generating WhatsApp Status Preview...', 'व्हाट्सएप स्टेटस प्रीव्यू तैयार हो रहा है...')}
                </div>
              )}
              <a
                href={OFFICIAL_SCHOOL_WEBSITE_URL}
                target="_blank"
                rel="noopener noreferrer"
                title={OFFICIAL_SCHOOL_WEBSITE_URL}
                aria-label={`Open ${OFFICIAL_SCHOOL_WEBSITE_URL}`}
                className="absolute left-[9%] right-[9%] bottom-[6.8%] h-[11%] rounded-xl cursor-pointer focus-visible:outline-2 focus-visible:outline-[#FDE68A]"
              />
              {renderingPreview && previewJpgUrl && (
                <div className="absolute inset-0 bg-black/25 flex items-center justify-center text-xs font-semibold text-white pointer-events-none">
                  {t('Updating design...', 'डिज़ाइन अपडेट हो रहा है...')}
                </div>
              )}
            </div>
            <a
              href={OFFICIAL_SCHOOL_WEBSITE_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-xs font-bold font-mono-tabular text-[#1E3A8A] underline underline-offset-2 hover:text-[#9A3412]"
            >
              <span>{OFFICIAL_SCHOOL_WEBSITE_URL}</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
            <p className="text-[11px] text-[#57534E] font-mono-tabular">
              1080 × 1920 px · 9:16 WhatsApp Status / Story JPG
            </p>
          </div>

          {/* Right: Studio Customization & Instant Export Controls */}
          <div className="lg:col-span-7 space-y-6">
            <div className="space-y-2 border-b border-[#E5E0D8] pb-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold uppercase tracking-wider text-[#9A3412] inline-flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>
                    {t('WhatsApp Status JPG Designer', 'व्हाट्सएप स्टेटस JPG डिज़ाइनर')} · #
                    {String(selectedQuote.index).padStart(3, '0')} / 200
                  </span>
                </span>
                <span className="text-xs font-semibold text-[#57534E]">
                  {selectedQuote.category}
                </span>
              </div>
              <h2 className="font-display text-xl sm:text-2xl font-bold text-[#1C1917] leading-snug">
                {selectedQuote.quoteHi}
              </h2>
              <p className="text-sm sm:text-base italic text-[#44403C]">
                “{selectedQuote.quoteEn}”
              </p>
              <p className="text-xs font-semibold text-[#1E3A8A]">
                — {selectedQuote.authorEn} ({selectedQuote.authorHi})
              </p>
            </div>

            {/* Quote Quick Switcher */}
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => handleStepQuote(-1)}
                className="inline-flex items-center gap-1 px-3 py-2 text-xs font-semibold text-[#1C1917] bg-[#FBF9F5] border border-[#D6CEBE] rounded-lg hover:bg-[#F2EDE4]"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                <span>{t('Previous Quote', 'पिछला सुविचार')}</span>
              </button>
              <button
                type="button"
                onClick={() => handleStepQuote(1)}
                className="inline-flex items-center gap-1 px-3 py-2 text-xs font-semibold text-[#1C1917] bg-[#FBF9F5] border border-[#D6CEBE] rounded-lg hover:bg-[#F2EDE4]"
              >
                <span>{t('Next Quote', 'अगला सुविचार')}</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={handlePickRandom}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-[#9A3412] bg-[#FFF7ED] border border-[#FED7AA] rounded-lg hover:bg-[#FFEDD5]"
              >
                <Shuffle className="w-3.5 h-3.5" />
                <span>{t('Random Inspiration', 'रैंडम सुविचार')}</span>
              </button>
            </div>

            {/* Theme Selector */}
            <div className="space-y-2">
              <p className="text-xs font-bold uppercase tracking-wider text-[#44403C]">
                {t('Status Poster Theme (5 Designs)', 'स्टेटस पोस्टर थीम (5 डिज़ाइन)')}
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {Object.values(STATUS_THEMES).map((theme) => {
                  const active = themeId === theme.id;
                  return (
                    <button
                      key={theme.id}
                      type="button"
                      onClick={() => setThemeId(theme.id)}
                      className={`flex items-center gap-2.5 px-3 py-2 rounded-lg border text-left text-xs font-semibold transition-colors ${
                        active
                          ? 'border-[#1E3A8A] bg-[#EFF6FF] text-[#1E3A8A]'
                          : 'border-[#E5E0D8] bg-[#FBF9F5] text-[#1C1917] hover:bg-[#F2EDE4]'
                      }`}
                    >
                      <span
                        className="w-4 h-4 rounded-sm border border-black/15 shrink-0"
                        style={{
                          background: `linear-gradient(135deg, ${theme.bgTop}, ${theme.bgMid})`,
                        }}
                      />
                      <span className="truncate">{isHi ? theme.nameHi : theme.nameEn}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Poster Language Mode */}
            <div className="space-y-2">
              <p className="text-xs font-bold uppercase tracking-wider text-[#44403C]">
                {t('Poster Language Display', 'पोस्टर पर भाषा चुनें')}
              </p>
              <div className="inline-flex flex-wrap items-center gap-1 p-1 bg-[#F2EDE4] rounded-lg border border-[#E5E0D8]">
                {[
                  { id: 'both' as StatusPosterLangMode, label: t('Hindi + English', 'हिंदी + अंग्रेजी') },
                  { id: 'hi' as StatusPosterLangMode, label: t('Hindi Only', 'केवल हिंदी') },
                  { id: 'en' as StatusPosterLangMode, label: t('English Only', 'केवल अंग्रेजी') },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setPosterLangMode(opt.id)}
                    className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors ${
                      posterLangMode === opt.id
                        ? 'bg-white text-[#1E3A8A] shadow-xs'
                        : 'text-[#57534E] hover:text-[#1C1917]'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Primary Download & Share Buttons */}
            <div className="pt-2 border-t border-[#E5E0D8] flex flex-wrap items-center gap-3">
              <button
                type="button"
                disabled={downloadingJpgId === selectedQuote.id}
                onClick={() => handleDownloadStatusJpg(selectedQuote)}
                className="inline-flex items-center gap-2 px-5 py-3 text-sm font-bold text-white bg-[#1E3A8A] rounded-lg hover:bg-[#172554] disabled:opacity-60 transition-colors"
              >
                <ImageIcon className="w-4 h-4" />
                <span>
                  {downloadingJpgId === selectedQuote.id
                    ? t('Exporting 1080×1920 JPG...', '1080×1920 JPG बन रहा है...')
                    : t(
                        'Download WhatsApp Status JPG (1080×1920)',
                        'व्हाट्सएप स्टेटस JPG डाउनलोड करें (1080×1920)'
                      )}
                </span>
              </button>

              <button
                type="button"
                disabled={Boolean(pdfProgress)}
                onClick={() => handleDownloadSinglePosterPdf(selectedQuote)}
                className="inline-flex items-center gap-1.5 px-4 py-3 text-xs font-semibold text-[#15803D] bg-[#F0FDF4] border border-[#BBF7D0] rounded-lg hover:bg-[#DCFCE7] transition-colors"
              >
                <FileDown className="w-4 h-4" />
                <span>{t('Download Poster PDF (Clickable Link)', 'सुविचार पोस्टर PDF डाउनलोड')}</span>
              </button>

              <button
                type="button"
                onClick={handleShareStatus}
                className="inline-flex items-center gap-1.5 px-4 py-3 text-xs font-semibold text-[#9A3412] bg-[#FFF7ED] border border-[#FED7AA] rounded-lg hover:bg-[#FFEDD5] transition-colors"
              >
                <Share2 className="w-4 h-4" />
                <span>{t('Share Status', 'स्टेटस शेयर करें')}</span>
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* 200 QUOTES BROWSE, SEARCH & FILTER DIRECTORY */}
      <section className="no-print space-y-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-[#E5E0D8] pb-4">
          <div className="flex flex-wrap items-center gap-1 p-1 bg-[#F2EDE4] rounded-lg border border-[#E5E0D8]">
            <button
              type="button"
              onClick={() => {
                setSelectedCategory('All');
                setCurrentPage(1);
              }}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors ${
                selectedCategory === 'All'
                  ? 'bg-white text-[#1E3A8A] shadow-xs'
                  : 'text-[#57534E] hover:text-[#1C1917]'
              }`}
            >
              {t(`All (${STUDENT_MOTIVATIONAL_QUOTES.length})`, `सभी (${STUDENT_MOTIVATIONAL_QUOTES.length})`)}
            </button>
            {QUOTE_CATEGORIES.map((cat) => {
              const count = STUDENT_MOTIVATIONAL_QUOTES.filter((q) => q.category === cat.id).length;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => {
                    setSelectedCategory(cat.id);
                    setCurrentPage(1);
                  }}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors ${
                    selectedCategory === cat.id
                      ? 'bg-white text-[#1E3A8A] shadow-xs'
                      : 'text-[#57534E] hover:text-[#1C1917]'
                  }`}
                >
                  {isHi ? `${cat.labelHi} (${count})` : `${cat.labelEn} (${count})`}
                </button>
              );
            })}
          </div>

          <div className="relative w-full md:w-72 shrink-0">
            <Search className="w-4 h-4 text-[#78716C] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setCurrentPage(1);
              }}
              placeholder={t(
                'Search 200 quotes, author, #...',
                '200 सुविचार, लेखक या # खोजें...'
              )}
              className="w-full pl-9 pr-3 py-2 text-xs sm:text-sm bg-white border border-[#D6CEBE] rounded-lg"
            />
          </div>
        </div>

        <div className="flex items-center justify-between text-xs text-[#57534E]">
          <span>
            {t(
              `Showing ${paginatedQuotes.length} of ${filteredQuotes.length} quotes (Page ${safePage} of ${totalPages})`,
              `${filteredQuotes.length} में से ${paginatedQuotes.length} सुविचार (पृष्ठ ${safePage} / ${totalPages})`
            )}
          </span>
          <span className="font-mono-tabular">
            {t('Free Instant PDF & JPG Access', 'निःशुल्क तत्काल PDF व JPG डाउनलोड')}
          </span>
        </div>

        {/* Quote Cards Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {paginatedQuotes.map((q) => {
            const isActive = selectedQuote.id === q.id;
            return (
              <div
                key={q.id}
                className={`p-5 rounded-xl border bg-white flex flex-col justify-between gap-4 transition-colors ${
                  isActive
                    ? 'border-[#1E3A8A] ring-1 ring-[#1E3A8A]'
                    : 'border-[#E5E0D8] hover:border-[#A8A29E]'
                }`}
              >
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2 text-xs text-[#78716C]">
                    <span className="font-mono-tabular font-bold text-[#9A3412]">
                      #{String(q.index).padStart(3, '0')} · {q.category}
                    </span>
                    <span className="truncate font-medium text-[#1E3A8A]">
                      {isHi ? q.authorHi : q.authorEn}
                    </span>
                  </div>

                  <p className="text-base font-bold text-[#1C1917] leading-relaxed">
                    {q.quoteHi}
                  </p>
                  <p className="text-sm italic text-[#44403C] leading-relaxed">
                    “{q.quoteEn}”
                  </p>
                </div>

                <div className="pt-3 border-t border-[#E5E0D8] flex flex-wrap items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedQuote(q);
                      window.scrollTo({ top: 140, behavior: 'smooth' });
                    }}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors ${
                      isActive
                        ? 'bg-[#1E3A8A] text-white'
                        : 'bg-[#EFF6FF] text-[#1E3A8A] hover:bg-[#DBEAFE]'
                    }`}
                  >
                    <BookOpen className="w-3.5 h-3.5" />
                    <span>
                      {isActive
                        ? t('Selected in Designer', 'डिज़ाइनर में चयनित')
                        : t('Design Status Poster', 'स्टेटस पोस्टर बनाएँ')}
                    </span>
                  </button>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={downloadingJpgId === q.id}
                      onClick={() => handleDownloadStatusJpg(q)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-white bg-[#15803D] rounded-lg hover:bg-[#166534] disabled:opacity-60"
                    >
                      <Download className="w-3 h-3" />
                      <span>JPG</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleCopyQuote(q)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-[#1C1917] bg-[#FBF9F5] border border-[#D6CEBE] rounded-lg hover:bg-[#F2EDE4]"
                    >
                      {copiedId === q.id ? (
                        <>
                          <Check className="w-3 h-3 text-[#15803D]" />
                          <span className="text-[#15803D]">{t('Copied', 'कॉपी')}</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3 h-3" />
                          <span>{t('Copy', 'कॉपी')}</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Pagination Controls */}
        {totalPages > 1 && (
          <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-[#E5E0D8]">
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#1C1917] bg-white border border-[#D6CEBE] rounded-lg hover:bg-[#F5F0E6] disabled:opacity-40"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
              <span>{t('Previous Page', 'पिछला पृष्ठ')}</span>
            </button>

            <div className="flex flex-wrap items-center gap-1">
              {Array.from({ length: totalPages }, (_, i) => i + 1).map((pageNum) => (
                <button
                  key={pageNum}
                  type="button"
                  onClick={() => setCurrentPage(pageNum)}
                  className={`w-8 h-8 text-xs font-bold rounded-lg transition-colors font-mono-tabular ${
                    safePage === pageNum
                      ? 'bg-[#1E3A8A] text-white'
                      : 'bg-white text-[#44403C] border border-[#E5E0D8] hover:bg-[#F2EDE4]'
                  }`}
                >
                  {pageNum}
                </button>
              ))}
            </div>

            <button
              type="button"
              disabled={safePage >= totalPages}
              onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#1C1917] bg-white border border-[#D6CEBE] rounded-lg hover:bg-[#F5F0E6] disabled:opacity-40"
            >
              <span>{t('Next Page', 'अगला पृष्ठ')}</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </section>

      {/* PRINTABLE A4 VIEW (Visible when clicking Print List) */}
      <div className="hidden print:block space-y-6">
        <div className="border-b-2 border-[#1C1917] pb-3 flex items-center justify-between">
          <div>
            <p className="text-xs font-bold text-[#9A3412] uppercase">
              Government of Bihar · Student Motivation Series
            </p>
            <h1 className="font-display text-xl font-bold text-[#1C1917]">
              {settings.schoolNameEn}
            </h1>
            <p className="text-sm font-semibold text-[#1E3A8A]">
              {settings.schoolNameHi} · {filteredQuotes.length} Motivational Quotes
            </p>
          </div>
          <div className="text-right text-xs font-mono-tabular">
            <a
              href={OFFICIAL_SCHOOL_WEBSITE_URL}
              className="text-[#1E3A8A] underline font-semibold"
            >
              {OFFICIAL_SCHOOL_WEBSITE_URL}
            </a>
            <p className="text-[#57534E]">Simri, Buxar (Bihar)</p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3">
          {filteredQuotes.map((q) => (
            <div
              key={q.id}
              className="p-3 border border-[#D6CEBE] rounded-lg break-inside-avoid space-y-1"
            >
              <div className="flex items-center justify-between text-[11px] font-semibold text-[#57534E]">
                <span>
                  #{String(q.index).padStart(3, '0')} · {q.category}
                </span>
                <span>
                  — {q.authorEn} ({q.authorHi})
                </span>
              </div>
              <p className="text-sm font-bold text-[#1C1917]">{q.quoteHi}</p>
              <p className="text-xs italic text-[#44403C]">“{q.quoteEn}”</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

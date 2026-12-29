import React, { useState, useEffect } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  ImagePlus,
  Maximize2,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { OccasionPhoto } from '../types';
import { useLanguage } from '../contexts/LanguageContext';

interface OccasionSliderProps {
  occasions: OccasionPhoto[];
  isAdmin?: boolean;
  onOpenGalleryManager?: () => void;
  onDeleteOccasion?: (id: string) => Promise<unknown>;
}

/**
 * Full-space automatic photo frame:
 * - Landscape & square photos fill 100% of the container width edge-to-edge at
 *   their exact natural height (zero cropping, zero side/top/bottom bars).
 * - Very tall portrait photos scale cleanly to fill the full comfortable
 *   vertical space (up to max-h) without cutting off any part of the photo.
 */
const FullSpacePhoto: React.FC<{
  src: string;
  alt: string;
  maxHeightClass?: string;
  imgClassName?: string;
}> = ({ src, alt, maxHeightClass = 'max-h-[78vh]', imgClassName = '' }) => (
  <div className="relative w-full overflow-hidden bg-[#1C1917] flex items-center justify-center">
    <img
      src={src}
      alt=""
      aria-hidden="true"
      referrerPolicy="no-referrer"
      className="absolute inset-0 w-full h-full object-cover blur-2xl opacity-35 scale-110 pointer-events-none select-none"
    />
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      className={`relative z-10 block w-full h-auto ${maxHeightClass} object-contain ${imgClassName}`}
    />
  </div>
);

export const OccasionSlider: React.FC<OccasionSliderProps> = ({
  occasions,
  isAdmin = false,
  onOpenGalleryManager,
  onDeleteOccasion,
}) => {
  const { isHi, t } = useLanguage();
  const [slideIdx, setSlideIdx] = useState(0);
  const [autoPlay, setAutoPlay] = useState(true);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [lightboxOpen, setLightboxOpen] = useState(false);

  useEffect(() => {
    if (!autoPlay || lightboxOpen || occasions.length <= 1) return;
    const timer = setInterval(() => {
      setSlideIdx((prev) => (prev + 1) % occasions.length);
    }, 5000);
    return () => clearInterval(timer);
  }, [autoPlay, lightboxOpen, occasions.length]);

  useEffect(() => {
    if (!lightboxOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setLightboxOpen(false);
      } else if (e.key === 'ArrowLeft' && occasions.length > 1) {
        setSlideIdx((prev) => (prev - 1 + occasions.length) % occasions.length);
      } else if (e.key === 'ArrowRight' && occasions.length > 1) {
        setSlideIdx((prev) => (prev + 1) % occasions.length);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [lightboxOpen, occasions.length]);

  const safeIdx = occasions.length > 0 ? slideIdx % occasions.length : 0;
  const active = occasions[safeIdx];

  const handleConfirmDelete = async (id: string) => {
    if (!onDeleteOccasion) return;
    setDeletingId(id);
    try {
      await onDeleteOccasion(id);
      setConfirmDeleteId(null);
      setSlideIdx(0);
      setLightboxOpen(false);
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[#E5E0D8] pb-5">
        <div className="space-y-1">
          <p className="text-xs uppercase tracking-widest text-[#9A3412] font-semibold">
            {t(
              'School Occasions & Celebrations · विद्यालय कार्यक्रम',
              'विद्यालय कार्यक्रम व उत्सव झलकियाँ'
            )}
          </p>
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#1C1917]">
            {t('Occasion Photo Gallery Slide', 'कार्यक्रम फोटो गैलरी स्लाइड')}
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {isAdmin && onOpenGalleryManager && (
            <button
              type="button"
              onClick={onOpenGalleryManager}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#1E3A8A] rounded-lg hover:bg-[#172554] transition-colors whitespace-nowrap"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>
                {t('Upload / Delete Gallery Photos', 'गैलरी फोटो अपलोड / डिलीट')}
              </span>
            </button>
          )}
          {occasions.length > 1 && (
            <button
              type="button"
              onClick={() => setAutoPlay(!autoPlay)}
              className="px-3.5 py-2 text-xs font-medium text-[#44403C] bg-white border border-[#D6CEBE] rounded-lg hover:bg-[#F5F0E6] transition-colors whitespace-nowrap"
            >
              {autoPlay
                ? t('Pause Slide', 'स्लाइड रोकें')
                : t('Auto Slide', 'ऑटो स्लाइड')}
            </button>
          )}
        </div>
      </div>

      {occasions.length === 0 ? (
        <div className="bg-white border border-dashed border-[#D6CEBE] rounded-xl p-8 text-center space-y-3">
          <ImagePlus className="w-8 h-8 text-[#78716C] mx-auto" />
          <p className="text-sm font-semibold text-[#44403C]">
            {t(
              'No photos in the school gallery right now.',
              'विद्यालय फोटो गैलरी में अभी कोई फोटो उपलब्ध नहीं है।'
            )}
          </p>
          {isAdmin && onOpenGalleryManager && (
            <button
              type="button"
              onClick={onOpenGalleryManager}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#1E3A8A] rounded-lg hover:bg-[#172554]"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>{t('Upload Gallery Photo', 'गैलरी में फोटो अपलोड करें')}</span>
            </button>
          )}
        </div>
      ) : (
        <>
          {active && (
            <div className="bg-white border border-[#E5E0D8] rounded-xl overflow-hidden">
              <div className="relative group w-full">
                <button
                  type="button"
                  onClick={() => setLightboxOpen(true)}
                  aria-label={t('Open full photo view', 'फोटो पूरा स्क्रीन में देखें')}
                  className="block w-full text-left cursor-zoom-in focus:outline-none"
                >
                  <FullSpacePhoto
                    src={active.photoDataUrl}
                    alt={active.title}
                    maxHeightClass="max-h-[78vh]"
                    imgClassName="transition-transform duration-300 group-hover:scale-[1.01]"
                  />
                </button>
                <button
                  type="button"
                  onClick={() => setLightboxOpen(true)}
                  className="absolute bottom-3 right-3 z-20 inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-black/65 hover:bg-black/80 text-white text-[11px] font-semibold backdrop-blur-sm transition-colors cursor-pointer"
                >
                  <Maximize2 className="w-3.5 h-3.5" />
                  <span>{t('Full View', 'पूरा देखें')}</span>
                </button>
              </div>

              <div className="bg-[#FFFDF9] border-t border-[#E5E0D8] px-5 py-4 sm:px-6 sm:py-5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="space-y-1 max-w-3xl">
                    <div className="text-xs text-[#9A3412] font-semibold flex flex-wrap items-center gap-2">
                      <span>{active.category}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono-tabular text-[#57534E]">{active.eventDate}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono-tabular text-[#57534E]">
                        {t(
                          `Slide ${safeIdx + 1} of ${occasions.length}`,
                          `स्लाइड ${safeIdx + 1} / ${occasions.length}`
                        )}
                      </span>
                    </div>
                    <h3 className="font-display text-lg sm:text-2xl font-bold text-[#1C1917]">
                      {isHi && active.titleHi ? active.titleHi : active.title}
                    </h3>
                    {(isHi ? active.title : active.titleHi) && (
                      <p className="text-sm font-semibold text-[#1E3A8A]">
                        {isHi ? active.title : active.titleHi}
                      </p>
                    )}
                    {active.caption && (
                      <p className="text-xs sm:text-sm text-[#57534E] leading-relaxed pt-0.5">
                        {active.caption}
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {isAdmin && onDeleteOccasion && (
                      <>
                        {confirmDeleteId === active.id ? (
                          <div className="inline-flex items-center gap-1.5 bg-[#FEF2F2] border border-[#FECACA] rounded-lg px-2.5 py-1.5">
                            <span className="text-[11px] font-semibold text-[#B91C1C]">
                              {t('Delete?', 'हटाएँ?')}
                            </span>
                            <button
                              type="button"
                              disabled={deletingId === active.id}
                              onClick={() => handleConfirmDelete(active.id)}
                              className="px-2 py-0.5 text-[11px] font-bold text-white bg-[#B91C1C] rounded hover:bg-[#991B1B]"
                            >
                              {t('Yes', 'हाँ')}
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="px-2 py-0.5 text-[11px] font-semibold text-[#44403C] bg-white border border-[#D6CEBE] rounded hover:bg-[#F5F0E6]"
                            >
                              {t('Cancel', 'रद्द')}
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(active.id)}
                            className="inline-flex items-center gap-1 px-3 py-2 text-xs font-semibold text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] rounded-lg hover:bg-[#FEE2E2] transition-colors"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>{t('Delete Photo', 'फोटो हटाएँ')}</span>
                          </button>
                        )}
                      </>
                    )}
                    <button
                      type="button"
                      onClick={() =>
                        setSlideIdx((prev) => (prev - 1 + occasions.length) % occasions.length)
                      }
                      aria-label={t('Previous Occasion', 'पिछला कार्यक्रम')}
                      className="p-2.5 bg-white hover:bg-[#F5F0E6] text-[#1C1917] border border-[#D6CEBE] rounded-lg transition-colors"
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setSlideIdx((prev) => (prev + 1) % occasions.length)}
                      aria-label={t('Next Occasion', 'अगला कार्यक्रम')}
                      className="p-2.5 bg-white hover:bg-[#F5F0E6] text-[#1C1917] border border-[#D6CEBE] rounded-lg transition-colors"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Masonry full-space thumbnail gallery: every photo fills its full card width naturally */}
          <div className="columns-2 sm:columns-3 lg:columns-4 gap-3">
            {occasions.map((occ, idx) => (
              <div
                key={occ.id}
                className={`break-inside-avoid mb-3 relative p-1.5 rounded-xl border transition-colors bg-white flex flex-col ${
                  idx === safeIdx
                    ? 'border-[#1E3A8A] ring-2 ring-[#1E3A8A]/25'
                    : 'border-[#E5E0D8] hover:border-[#A8A29E]'
                }`}
              >
                <button
                  type="button"
                  onClick={() => setSlideIdx(idx)}
                  className="text-left w-full cursor-pointer"
                >
                  <div className="w-full rounded-lg overflow-hidden bg-[#F5F0E6] mb-1.5">
                    <img
                      src={occ.photoDataUrl}
                      alt={occ.title}
                      referrerPolicy="no-referrer"
                      className="block w-full h-auto"
                    />
                  </div>
                  <div className="px-0.5">
                    <p className="text-xs font-semibold text-[#1C1917] truncate">
                      {isHi && occ.titleHi ? occ.titleHi : occ.title}
                    </p>
                    <p className="text-[10px] text-[#78716C] font-mono-tabular truncate">
                      {occ.eventDate}
                    </p>
                  </div>
                </button>

                {isAdmin && onDeleteOccasion && (
                  <div className="mt-1.5 pt-1.5 px-0.5 border-t border-[#E5E0D8] flex items-center justify-between gap-1">
                    {confirmDeleteId === occ.id ? (
                      <>
                        <button
                          type="button"
                          disabled={deletingId === occ.id}
                          onClick={() => handleConfirmDelete(occ.id)}
                          className="text-[10px] font-bold text-white bg-[#B91C1C] px-2 py-0.5 rounded hover:bg-[#991B1B]"
                        >
                          {t('Confirm', 'हटाएँ')}
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="text-[10px] font-medium text-[#57534E] hover:underline"
                        >
                          {t('Cancel', 'रद्द')}
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(occ.id)}
                        className="inline-flex items-center gap-1 text-[10px] font-semibold text-[#B91C1C] hover:underline"
                      >
                        <Trash2 className="w-3 h-3" />
                        <span>{t('Delete', 'डिलीट')}</span>
                      </button>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>

          {lightboxOpen && active && (
            <div
              role="dialog"
              aria-modal="true"
              aria-label={active.title}
              className="fixed inset-0 z-[100] bg-black/92 flex flex-col items-center justify-center p-2 sm:p-5"
              onClick={() => setLightboxOpen(false)}
            >
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setLightboxOpen(false);
                }}
                aria-label={t('Close full view', 'पूरा दृश्य बंद करें')}
                className="absolute top-3 right-3 z-10 p-2 rounded-full bg-white/15 hover:bg-white/25 text-white transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>

              {occasions.length > 1 && (
                <>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setSlideIdx((prev) => (prev - 1 + occasions.length) % occasions.length);
                    }}
                    aria-label={t('Previous Photo', 'पिछली फोटो')}
                    className="absolute left-2 sm:left-5 top-1/2 -translate-y-1/2 z-10 p-2.5 rounded-full bg-white/15 hover:bg-white/25 text-white transition-colors cursor-pointer"
                  >
                    <ChevronLeft className="w-6 h-6" />
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setSlideIdx((prev) => (prev + 1) % occasions.length);
                    }}
                    aria-label={t('Next Photo', 'अगली फोटो')}
                    className="absolute right-2 sm:right-5 top-1/2 -translate-y-1/2 z-10 p-2.5 rounded-full bg-white/15 hover:bg-white/25 text-white transition-colors cursor-pointer"
                  >
                    <ChevronRight className="w-6 h-6" />
                  </button>
                </>
              )}

              <div
                className="flex flex-col items-center gap-3 w-full max-w-[96vw] max-h-[92vh]"
                onClick={(e) => e.stopPropagation()}
              >
                <img
                  src={active.photoDataUrl}
                  alt={active.title}
                  referrerPolicy="no-referrer"
                  className="max-w-[94vw] max-h-[82vh] w-auto h-auto object-contain rounded-lg shadow-2xl"
                />
                <div className="text-center text-white space-y-0.5 max-w-2xl px-2">
                  <p className="text-sm sm:text-base font-bold">
                    {isHi && active.titleHi ? active.titleHi : active.title}
                  </p>
                  <p className="text-xs text-white/75 font-mono-tabular">
                    {active.category} · {active.eventDate} ({safeIdx + 1} / {occasions.length})
                  </p>
                  {active.caption && (
                    <p className="text-xs text-white/85 pt-0.5">{active.caption}</p>
                  )}
                </div>
              </div>
            </div>
          )}
        </>
      )}
    </section>
  );
};

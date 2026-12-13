import React, { useState, useEffect } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { OccasionPhoto } from '../types';
import { useLanguage } from '../contexts/LanguageContext';

interface OccasionSliderProps {
  occasions: OccasionPhoto[];
}

export const OccasionSlider: React.FC<OccasionSliderProps> = ({ occasions }) => {
  const { isHi, t } = useLanguage();
  const [slideIdx, setSlideIdx] = useState(0);
  const [autoPlay, setAutoPlay] = useState(true);

  useEffect(() => {
    if (!autoPlay || occasions.length <= 1) return;
    const timer = setInterval(() => {
      setSlideIdx((prev) => (prev + 1) % occasions.length);
    }, 5000);
    return () => clearInterval(timer);
  }, [autoPlay, occasions.length]);

  const safeIdx = occasions.length > 0 ? slideIdx % occasions.length : 0;
  const active = occasions[safeIdx];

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

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => setAutoPlay(!autoPlay)}
            className="px-3.5 py-2 text-xs font-medium text-[#44403C] bg-white border border-[#D6CEBE] rounded-lg hover:bg-[#F5F0E6] transition-colors whitespace-nowrap"
          >
            {autoPlay
              ? t('Pause Slide', 'स्लाइड रोकें')
              : t('Auto Slide', 'ऑटो स्लाइड')}
          </button>
        </div>
      </div>

      {active && (
        <div className="bg-white border border-[#E5E0D8] rounded-xl overflow-hidden">
          <div className="relative aspect-[16/9] max-h-[480px] w-full bg-[#1C1917] overflow-hidden">
            <img
              src={active.photoDataUrl}
              alt={active.title}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 via-black/45 to-transparent p-5 sm:p-8 text-white">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="space-y-1 max-w-3xl">
                  <div className="text-xs text-[#FDE68A] font-medium flex flex-wrap items-center gap-2">
                    <span>{active.category}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono-tabular">{active.eventDate}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono-tabular">
                      {t(
                        `Slide ${safeIdx + 1} of ${occasions.length}`,
                        `स्लाइड ${safeIdx + 1} / ${occasions.length}`
                      )}
                    </span>
                  </div>
                  <h3 className="font-display text-xl sm:text-2xl font-bold text-white">
                    {isHi && active.titleHi ? active.titleHi : active.title}
                  </h3>
                  {(isHi ? active.title : active.titleHi) && (
                    <p className="text-sm sm:text-base font-medium text-[#E0E7FF]">
                      {isHi ? active.title : active.titleHi}
                    </p>
                  )}
                  {active.caption && (
                    <p className="text-xs sm:text-sm text-[#E7E5E4] leading-relaxed pt-1">
                      {active.caption}
                    </p>
                  )}
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() =>
                      setSlideIdx((prev) => (prev - 1 + occasions.length) % occasions.length)
                    }
                    aria-label={t('Previous Occasion', 'पिछला कार्यक्रम')}
                    className="p-2.5 bg-white/15 hover:bg-white/25 text-white border border-white/25 rounded-lg backdrop-blur-xs transition-colors"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setSlideIdx((prev) => (prev + 1) % occasions.length)}
                    aria-label={t('Next Occasion', 'अगला कार्यक्रम')}
                    className="p-2.5 bg-white/15 hover:bg-white/25 text-white border border-white/25 rounded-lg backdrop-blur-xs transition-colors"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-3">
        {occasions.map((occ, idx) => (
          <button
            key={occ.id}
            type="button"
            onClick={() => setSlideIdx(idx)}
            className={`text-left p-2 rounded-xl border transition-colors bg-white ${
              idx === safeIdx
                ? 'border-[#1E3A8A] ring-1 ring-[#1E3A8A]'
                : 'border-[#E5E0D8] hover:border-[#A8A29E]'
            }`}
          >
            <div className="aspect-[16/10] rounded-lg overflow-hidden bg-[#F5F0E6] mb-1.5">
              <img
                src={occ.photoDataUrl}
                alt={occ.title}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
            <p className="text-xs font-semibold text-[#1C1917] truncate">
              {isHi && occ.titleHi ? occ.titleHi : occ.title}
            </p>
            <p className="text-[10px] text-[#78716C] font-mono-tabular truncate">{occ.eventDate}</p>
          </button>
        ))}
      </div>
    </section>
  );
};

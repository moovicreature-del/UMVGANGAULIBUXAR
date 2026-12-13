import React from 'react';
import { LeadershipProfile } from '../types';
import { useLanguage } from '../contexts/LanguageContext';

interface LeadershipStripProps {
  leaders: LeadershipProfile[];
  isLoading?: boolean;
}

export const LeadershipStrip: React.FC<LeadershipStripProps> = ({
  leaders,
  isLoading = false,
}) => {
  const { isHi, t } = useLanguage();
  const sortedLeaders = [...leaders].sort((a, b) => a.seniorityRank - b.seniorityRank);

  return (
    <section
      aria-label={t(
        'Education Department & School Leadership',
        'शिक्षा विभाग एवं विद्यालय प्रशासन'
      )}
      className="border-b border-[#E5E0D8] bg-[#FBF9F5]"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-5 space-y-4">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <span className="text-xs uppercase tracking-widest text-[#9A3412] font-semibold">
            {t(
              'Seniority Protocol · शिक्षा विभाग एवं विद्यालय नेतृत्व',
              'प्रमुख मार्गदर्शक एवं प्रशासन · वरिष्ठता क्रम'
            )}
          </span>
          <span aria-hidden="true" className="text-[#A8A29E] hidden sm:inline">
            ·
          </span>
          <span className="text-xs text-[#57534E]">
            {t(
              'Education Minister · DEO Buxar · Principal',
              'शिक्षा मंत्री · जिला शिक्षा पदाधिकारी बक्सर · प्रधानाध्यापक'
            )}
          </span>
        </div>

        {isLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4" aria-busy="true">
            {[1, 2, 3].map((slot) => (
              <div
                key={slot}
                className="bg-white border border-[#E5E0D8] rounded-xl p-3.5 flex items-center gap-4 animate-pulse"
              >
                <div className="w-20 sm:w-22 aspect-[3/4] shrink-0 rounded-md bg-[#EAE4D8]" />
                <div className="min-w-0 flex-1 space-y-2.5">
                  <div className="h-3 w-24 rounded bg-[#EAE4D8]" />
                  <div className="h-4 w-40 rounded bg-[#EAE4D8]" />
                  <div className="h-3 w-32 rounded bg-[#F2EDE4]" />
                  <div className="h-3 w-36 rounded bg-[#F2EDE4]" />
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {sortedLeaders.map((leader) => {
            const primaryName = isHi && leader.nameHi ? leader.nameHi : leader.name;
            const secondaryName = isHi ? leader.name : leader.nameHi;
            const primaryRole =
              isHi && leader.designationHi ? leader.designationHi : leader.designation;
            const secondaryRole = isHi ? leader.designation : leader.designationHi;

            return (
              <div
                key={leader.id}
                className="bg-white border border-[#E5E0D8] rounded-xl p-3.5 flex items-center gap-4"
              >
                <div className="w-20 sm:w-22 aspect-[3/4] shrink-0 rounded-md border border-[#D6CEBE] bg-[#F5F0E6] p-0.5 overflow-hidden flex items-center justify-center">
                  {leader.photoDataUrl ? (
                    <img
                      src={leader.photoDataUrl}
                      alt={`${leader.name} - ${leader.designation}`}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover object-top rounded-[4px]"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-center px-1 text-[11px] font-semibold text-[#78716C]">
                      {t('Passport Photo', 'पासपोर्ट फोटो')}
                    </div>
                  )}
                </div>

                <div className="min-w-0 flex-1 space-y-1">
                  <p className="text-[11px] font-medium text-[#9A3412] truncate">
                    <span className="font-mono-tabular">
                      #{String(leader.seniorityRank).padStart(2, '0')}
                    </span>{' '}
                    · {leader.authorityLevel}
                  </p>
                  <h2 className="font-display text-base font-bold text-[#1C1917] leading-snug truncate">
                    {primaryName}
                  </h2>
                  {secondaryName && secondaryName !== primaryName && (
                    <p className="text-xs font-semibold text-[#1E3A8A] truncate">
                      {secondaryName}
                    </p>
                  )}
                  <p className="text-xs text-[#44403C] leading-snug line-clamp-2">{primaryRole}</p>
                  {secondaryRole && secondaryRole !== primaryRole && (
                    <p className="text-[11px] text-[#78716C] truncate">{secondaryRole}</p>
                  )}
                </div>
              </div>
            );
          })}
          </div>
        )}
      </div>
    </section>
  );
};

import React from 'react';
import { DEFAULT_ICARD_LOGO, DEFAULT_SCHOOL_LOGO } from '../data/logoDefaults';

export type SchoolLogoVariant =
  | 'hero'
  | 'certificate'
  | 'marksheet'
  | 'icard-front'
  | 'icard-back'
  | 'form'
  | 'compact'
  | 'footer'
  | 'share'
  | 'modal';

interface SchoolLogoEmblemProps {
  src?: string;
  alt?: string;
  variant?: SchoolLogoVariant;
  borderColor?: string;
  className?: string;
}

const VARIANT_CLASSES: Record<SchoolLogoVariant, string> = {
  hero: 'w-20 h-20 sm:w-24 sm:h-24 p-[2px] bg-white border border-[#D6CEBE] shadow-xs',
  certificate: 'w-20 h-20 sm:w-24 sm:h-24 p-[3px] bg-white shadow-sm',
  marksheet: 'w-16 h-16 sm:w-20 sm:h-20 p-[2px] bg-white border border-[#D6CEBE] shadow-xs',
  'icard-front': 'w-[52px] h-[52px] p-[2px] bg-white ring-1 ring-white/90 shadow-xs',
  'icard-back': 'w-11 h-11 p-[2px] bg-white ring-1 ring-white/90 shadow-xs',
  form: 'w-14 h-14 sm:w-16 sm:h-16 p-[2px] bg-white border border-[#D6CEBE] shadow-xs',
  compact: 'w-11 h-11 sm:w-12 sm:h-12 p-[2px] bg-white border border-[#D6CEBE] shadow-xs',
  footer: 'w-14 h-14 p-[2px] bg-white border border-[#44403C] shadow-xs',
  share: 'w-14 h-14 p-[2px] bg-white border-2 border-[#F59E0B] shadow-sm',
  modal: 'w-16 h-16 p-[2px] bg-white border border-[#D6CEBE] shadow-xs',
};

export const SchoolLogoEmblem: React.FC<SchoolLogoEmblemProps> = ({
  src,
  alt = 'Uchch Madhyamik Vidyalaya Gangauli Simri Buxar Logo',
  variant = 'compact',
  borderColor,
  className = '',
}) => {
  const isIcardVariant = variant === 'icard-front' || variant === 'icard-back';
  const useCrispOverlay = variant !== 'footer' && variant !== 'hero';
  const variantDefault = isIcardVariant ? DEFAULT_ICARD_LOGO : DEFAULT_SCHOOL_LOGO;
  const isDeletedLegacy =
    !src ||
    src.includes('IMG_65fcd7d3') ||
    src.includes('Meta_AI_gangauli_simri_school_logo_cutout_20261215_125211_e7a9806d');
  const resolvedSrc = !isDeletedLegacy ? src : variantDefault;
  const isShikshaVibhagLogo =
    isIcardVariant &&
    (resolvedSrc === DEFAULT_ICARD_LOGO || resolvedSrc.includes('shiksha_vibhag_logo'));

  return (
    <div
      className={`aspect-square shrink-0 rounded-full overflow-hidden flex items-center justify-center ${VARIANT_CLASSES[variant]} ${className}`}
      style={borderColor ? { border: `2.5px solid ${borderColor}` } : undefined}
    >
      <div
        className={`w-full h-full rounded-full overflow-hidden flex items-center justify-center ${
          isShikshaVibhagLogo ? 'border border-[#0C7D3E] bg-[#FDF285]' : ''
        }`}
      >
        <img
          src={resolvedSrc}
          alt={alt}
          referrerPolicy="no-referrer"
          decoding="sync"
          data-pdf-logo-overlay={useCrispOverlay ? '1' : undefined}
          data-pdf-logo-ring={isShikshaVibhagLogo ? '#0C7D3E' : undefined}
          onError={(e) => {
            const img = e.currentTarget;
            if (img.dataset.logoFallbackApplied) return;
            img.dataset.logoFallbackApplied = '1';
            img.src = variantDefault;
          }}
          className="w-full h-full object-contain rounded-full block select-none"
        />
      </div>
    </div>
  );
};

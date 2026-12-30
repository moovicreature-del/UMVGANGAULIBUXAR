import React from 'react';
import { SchoolSettings } from '../types';
import {
  PrincipalSignatureImg,
  PrincipalStampImg,
  resolveClassTeacherSignatureUrl,
  resolvePrincipalName,
  resolvePrincipalSignatureUrl,
  resolvePrincipalStampUrl,
} from './PrincipalSignStampBlock';

import { useDarkenedInkState } from '../utils/inkDarkener';

/**
 * Top center lanyard / ribbon punch-cut slot guide for printable & laminated I-Cards.
 */
export const IcardRibbonCutSlot: React.FC<{ accentBorderColor?: string }> = ({
  accentBorderColor = '#D6CEBE',
}) => {
  return (
    <div
      className="bg-[#FBF9F5] border-b border-dashed pt-2 pb-1.5 px-3 flex flex-col items-center justify-center select-none"
      style={{ borderColor: accentBorderColor }}
    >
      <div className="flex items-center justify-center gap-2">
        <span className="w-2.5 h-px bg-[#78716C]" aria-hidden="true" />
        <div
          className="w-14 h-2.5 rounded-full border-[1.5px] border-dashed border-[#1C1917] bg-[#EAE4D8] shadow-inner"
          title="Ribbon / Lanyard Cut Space"
        />
        <span className="w-2.5 h-px bg-[#78716C]" aria-hidden="true" />
      </div>
      <span className="text-[6.5px] font-mono-tabular font-semibold tracking-[0.14em] uppercase text-[#44403C] mt-0.5 leading-none">
        ✂ Ribbon / Lanyard Cut Space
      </span>
    </div>
  );
};

/**
 * Compact I-Card Issuing Authority signatory block:
 * Principal Signature is placed directly ABOVE School Stamp,
 * and School Stamp sits directly above Principal Name.
 */
export const IcardSignStampBlock: React.FC<{
  settings: SchoolSettings;
  roleLabel?: string;
  authorityNameOverride?: string;
  combinedStampSigUrlOverride?: string;
}> = ({
  settings,
  roleLabel = 'Issuing Authority · Principal',
  authorityNameOverride,
  combinedStampSigUrlOverride,
}) => {
  const authorityName = authorityNameOverride?.trim() || resolvePrincipalName(settings);
  const sigUrl = resolvePrincipalSignatureUrl(settings);
  const stampUrl = resolvePrincipalStampUrl(settings);
  const { src: darkenedCombinedUrl, isDarkened: isCombinedDarkened } = useDarkenedInkState(
    combinedStampSigUrlOverride || '',
    'combined'
  );

  return (
    <div className="flex flex-col items-end text-right shrink-0">
      <div className="inline-flex flex-col items-center min-w-[138px]">
        <div className="h-[64px] flex flex-col items-center justify-end pb-0.5">
          {combinedStampSigUrlOverride ? (
            <img
              src={darkenedCombinedUrl}
              data-ink-darken="combined"
              data-ink-raw={combinedStampSigUrlOverride}
              data-ink-ready={isCombinedDarkened ? '1' : '0'}
              alt={`${authorityName} Stamp & Signature`}
              referrerPolicy="no-referrer"
              style={
                isCombinedDarkened
                  ? undefined
                  : {
                      filter: 'brightness(0.68) contrast(2.6) saturate(1.25)',
                    }
              }
              className={`max-h-[60px] max-w-[148px] w-auto object-contain select-none opacity-100 ${
                isCombinedDarkened ? '' : 'mix-blend-multiply'
              }`}
            />
          ) : (
            <>
              {sigUrl && (
                <div className="-mb-2 z-10">
                  <PrincipalSignatureImg src={sigUrl} boxClassName="w-[106px] h-[28px]" />
                </div>
              )}
              {stampUrl && (
                <PrincipalStampImg src={stampUrl} className="w-[130px] h-[44px]" />
              )}
            </>
          )}
        </div>
        <div className="w-full pt-0.5 border-t border-dashed border-[#78716C] text-center px-1">
          <p className="text-[8.5px] font-bold text-[#0F172A] leading-tight">{authorityName}</p>
          <p className="text-[7px] font-semibold text-[#292524] leading-tight">{roleLabel}</p>
        </div>
      </div>
    </div>
  );
};

/**
 * Compact Left-side Class Teacher signatory block for Student I-Cards,
 * strictly parallel to IcardSignStampBlock on the Right.
 */
export const IcardClassTeacherSignBlock: React.FC<{
  settings: SchoolSettings;
  nameOverride?: string;
  roleLabel?: string;
}> = ({ settings, nameOverride, roleLabel = 'Class Teacher Sign.' }) => {
  const sigUrl = resolveClassTeacherSignatureUrl(settings);
  const { src: darkenedSigUrl, isDarkened: isSigDarkened } = useDarkenedInkState(
    sigUrl,
    'signature'
  );
  const displayName = nameOverride?.trim() || settings.classTeacherName?.trim() || 'Class Teacher';

  return (
    <div className="flex flex-col items-start text-left shrink-0">
      <div className="inline-flex flex-col items-center min-w-[92px]">
        <div className="h-[64px] flex items-end justify-center pb-0.5">
          {sigUrl && (
            <img
              src={darkenedSigUrl}
              data-ink-darken="signature"
              data-ink-raw={sigUrl}
              data-ink-ready={isSigDarkened ? '1' : '0'}
              alt="Class Teacher Signature"
              referrerPolicy="no-referrer"
              style={
                isSigDarkened
                  ? undefined
                  : {
                      filter: 'brightness(0.68) contrast(2.6) saturate(1.2)',
                    }
              }
              className={`max-h-[38px] max-w-[96px] object-contain select-none opacity-100 ${
                isSigDarkened ? '' : 'mix-blend-multiply'
              }`}
            />
          )}
        </div>
        <div className="w-full pt-0.5 border-t border-dashed border-[#78716C] text-center px-1">
          <p className="text-[8.5px] font-bold text-[#0F172A] leading-tight">{displayName}</p>
          <p className="text-[7px] font-semibold text-[#292524] leading-tight">{roleLabel}</p>
        </div>
      </div>
    </div>
  );
};

/**
 * Shared I-Card masthead school title:
 * Renders "UCHCH MADHYAMIK VIDYALAYA" prominently in larger bold typography
 * with "Vill. Gangauli, Block Simri, Dist. Buxar" directly underneath in smaller crisp font.
 */
export const IcardSchoolMastheadTitle: React.FC<{
  schoolNameEn: string;
  schoolNameHi?: string;
  subtitleColorClass?: string;
  hindiColorClass?: string;
}> = ({
  schoolNameEn,
  schoolNameHi,
  subtitleColorClass = 'text-[#EEF2FF]',
  hindiColorClass = 'text-[#E0E7FF]',
}) => {
  const cleanEn = (schoolNameEn || '').trim();
  const match = cleanEn.match(/^(uchch\s+madhyamik\s+vidyalaya)\b[\s,.-]*(.*)$/i);
  const mainTitle = match ? 'UCHCH MADHYAMIK VIDYALAYA' : cleanEn || 'UCHCH MADHYAMIK VIDYALAYA';
  const rawLoc = match ? match[2].trim() : '';
  const subLocation =
    !rawLoc || /gangauli.*simri.*buxar/i.test(rawLoc)
      ? 'Vill. Gangauli, Block Simri, Dist. Buxar'
      : rawLoc;

  return (
    <div className="w-full flex flex-col items-center text-center space-y-0.5">
      <h3 className="text-[12px] sm:text-[12.5px] font-extrabold leading-[1.15] tracking-tight text-white uppercase">
        {mainTitle}
      </h3>
      <p className={`text-[9.5px] font-semibold leading-tight tracking-normal ${subtitleColorClass}`}>
        {subLocation}
      </p>
      {schoolNameHi && (
        <p className={`text-[9px] font-medium leading-tight opacity-95 ${hindiColorClass}`}>
          {schoolNameHi}
        </p>
      )}
    </div>
  );
};



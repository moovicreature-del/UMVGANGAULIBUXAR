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
        <span className="w-2.5 h-px bg-[#A8A29E]" aria-hidden="true" />
        <div
          className="w-14 h-2.5 rounded-full border-[1.5px] border-dashed border-[#44403C] bg-[#EAE4D8] shadow-inner"
          title="Ribbon / Lanyard Cut Space"
        />
        <span className="w-2.5 h-px bg-[#A8A29E]" aria-hidden="true" />
      </div>
      <span className="text-[6.5px] font-mono-tabular font-semibold tracking-[0.14em] uppercase text-[#78716C] mt-0.5 leading-none">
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

  return (
    <div className="flex flex-col items-end text-right shrink-0">
      <div className="inline-flex flex-col items-center min-w-[130px]">
        <div className="h-[60px] flex flex-col items-center justify-end pb-0.5">
          {combinedStampSigUrlOverride ? (
            <img
              src={combinedStampSigUrlOverride}
              alt={`${authorityName} Stamp & Signature`}
              referrerPolicy="no-referrer"
              style={{ filter: 'contrast(1.22) brightness(0.94)' }}
              className="max-h-[56px] max-w-[138px] w-auto object-contain mix-blend-multiply select-none opacity-100"
            />
          ) : (
            <>
              {sigUrl && (
                <div className="-mb-2 z-10">
                  <PrincipalSignatureImg src={sigUrl} boxClassName="w-[100px] h-[26px]" />
                </div>
              )}
              {stampUrl && (
                <PrincipalStampImg src={stampUrl} className="w-[122px] h-[42px]" />
              )}
            </>
          )}
        </div>
        <div className="w-full pt-0.5 border-t border-dashed border-[#A8A29E] text-center px-1">
          <p className="text-[8.5px] font-bold text-[#1C1917] leading-tight">{authorityName}</p>
          <p className="text-[7px] font-semibold text-[#44403C] leading-tight">{roleLabel}</p>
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
  const displayName = nameOverride?.trim() || settings.classTeacherName?.trim() || 'Class Teacher';

  return (
    <div className="flex flex-col items-start text-left shrink-0">
      <div className="inline-flex flex-col items-center min-w-[90px]">
        <div className="h-[58px] flex items-end justify-center pb-0.5">
          {sigUrl && (
            <img
              src={sigUrl}
              alt="Class Teacher Signature"
              referrerPolicy="no-referrer"
              style={{ filter: 'contrast(1.35) brightness(0.8)' }}
              className="max-h-[34px] max-w-[90px] object-contain mix-blend-multiply select-none opacity-100"
            />
          )}
        </div>
        <div className="w-full pt-0.5 border-t border-dashed border-[#A8A29E] text-center px-1">
          <p className="text-[8.5px] font-bold text-[#1C1917] leading-tight">{displayName}</p>
          <p className="text-[7px] font-semibold text-[#44403C] leading-tight">{roleLabel}</p>
        </div>
      </div>
    </div>
  );
};

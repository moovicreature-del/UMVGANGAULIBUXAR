import React from 'react';
import { SchoolSettings } from '../types';
import {
  PrincipalSignatureImg,
  PrincipalStampImg,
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
 * Compact I-Card signatory block:
 * Principal Signature is placed directly ABOVE the smaller School Stamp,
 * and the School Stamp sits right in the signature/seal baseline slot.
 */
export const IcardSignStampBlock: React.FC<{
  settings: SchoolSettings;
  roleLabel?: string;
}> = ({ settings, roleLabel = 'Pradhanaadhyapak (Principal)' }) => {
  const principalName = resolvePrincipalName(settings);
  const sigUrl = resolvePrincipalSignatureUrl(settings);
  const stampUrl = resolvePrincipalStampUrl(settings);

  return (
    <div className="flex flex-col items-end text-right shrink-0">
      <div className="flex flex-col items-center mb-0.5">
        {sigUrl && (
          <div className="-mb-0.5 z-10">
            <PrincipalSignatureImg src={sigUrl} boxClassName="w-[66px] h-[18px]" />
          </div>
        )}
        {stampUrl && (
          <PrincipalStampImg src={stampUrl} className="w-[70px] h-[25px] opacity-95" />
        )}
      </div>
      <div className="w-full pt-0.5 border-t border-dashed border-[#D6CEBE]">
        <p className="text-[9px] font-bold text-[#1C1917] leading-tight">{principalName}</p>
        <p className="text-[7.5px] text-[#57534E] leading-tight">{roleLabel}</p>
      </div>
    </div>
  );
};

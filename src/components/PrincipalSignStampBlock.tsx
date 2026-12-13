import React from 'react';
import {
  DEFAULT_PRINCIPAL_NAME,
  DEFAULT_PRINCIPAL_SIGNATURE_URL,
  DEFAULT_PRINCIPAL_STAMP_URL,
} from '../data/vidyalayaData2';
import { SchoolSettings } from '../types';

export const REMOVED_ASSET_SENTINEL = '__NONE__';

export function resolvePrincipalName(settings?: Partial<SchoolSettings>): string {
  const raw = settings?.principalName?.trim();
  if (!raw || raw === 'Smt. Sunita Kumari') {
    return DEFAULT_PRINCIPAL_NAME;
  }
  return raw;
}

export function resolvePrincipalSignatureUrl(settings?: Partial<SchoolSettings>): string {
  const raw = settings?.principalSignatureUrl?.trim();
  if (raw === REMOVED_ASSET_SENTINEL) return '';
  return raw || DEFAULT_PRINCIPAL_SIGNATURE_URL;
}

export function resolvePrincipalStampUrl(settings?: Partial<SchoolSettings>): string {
  const raw = settings?.principalStampUrl?.trim();
  if (raw === REMOVED_ASSET_SENTINEL) return '';
  return raw || DEFAULT_PRINCIPAL_STAMP_URL;
}

export type SignStampVariant = 'icard' | 'marksheet' | 'certificate' | 'form';

interface PrincipalSignStampBlockProps {
  settings: SchoolSettings;
  variant: SignStampVariant;
  align?: 'right' | 'center';
  roleLabel?: string;
  subLabel?: string;
  borderColor?: string;
  labelColor?: string;
  hideNameBelow?: boolean;
}

const VARIANT_METRICS: Record<
  SignStampVariant,
  {
    stampClass: string;
    sigBoxClass: string;
    lineClass: string;
    nameClass: string;
    roleClass: string;
    subClass: string;
    gapClass: string;
  }
> = {
  icard: {
    stampClass: 'w-[70px] h-[25px]',
    sigBoxClass: 'w-[66px] h-[18px]',
    lineClass: 'w-full pt-0.5 border-t border-dashed border-[#D6CEBE]',
    nameClass: 'text-[9px] font-bold text-[#1C1917] leading-tight',
    roleClass: 'text-[7.5px] text-[#57534E] leading-tight',
    subClass: 'text-[7px] text-[#78716C] leading-tight',
    gapClass: 'gap-0.5',
  },
  marksheet: {
    stampClass: 'w-[146px] h-[56px]',
    sigBoxClass: 'w-[114px] h-[36px]',
    lineClass: 'pt-1 border-t border-dashed border-[#D6CEBE] pl-4',
    nameClass: 'text-xs font-bold text-[#1C1917] leading-tight',
    roleClass: 'text-[11px] text-[#57534E] leading-tight',
    subClass: 'text-[10px] text-[#78716C] leading-tight',
    gapClass: 'gap-2.5',
  },
  certificate: {
    stampClass: 'w-[154px] h-[60px]',
    sigBoxClass: 'w-[132px] h-[40px]',
    lineClass: 'w-52 border-b border-dashed pb-0.5',
    nameClass: 'text-[10.5px] font-semibold text-[#44403C] leading-tight',
    roleClass: 'text-xs font-bold leading-snug',
    subClass: 'text-[10px] uppercase tracking-wider text-[#78716C]',
    gapClass: 'gap-2',
  },
  form: {
    stampClass: 'w-[138px] h-[54px]',
    sigBoxClass: 'w-[110px] h-[34px]',
    lineClass: 'pt-1 border-t border-dashed border-[#D6CEBE] pl-4',
    nameClass: 'text-xs font-bold text-[#1C1917] leading-tight',
    roleClass: 'text-[10px] text-[#57534E] leading-tight',
    subClass: 'text-[9.5px] text-[#78716C] leading-tight',
    gapClass: 'gap-2',
  },
};

export const PrincipalSignatureImg: React.FC<{
  src: string;
  boxClassName: string;
  alt?: string;
}> = ({ src, boxClassName, alt = 'Principal Signature — Anil Kumar Pandey' }) => {
  if (!src) return null;
  const isDefaultAttached = src === DEFAULT_PRINCIPAL_SIGNATURE_URL;

  return (
    <div className={`overflow-hidden flex items-center justify-center shrink-0 ${boxClassName}`}>
      <img
        src={src}
        alt={alt}
        referrerPolicy="no-referrer"
        className={`w-full h-full object-contain mix-blend-multiply select-none ${
          isDefaultAttached ? 'scale-[2.35] origin-center' : ''
        }`}
      />
    </div>
  );
};

export const PrincipalStampImg: React.FC<{
  src: string;
  className: string;
  alt?: string;
}> = ({ src, className, alt = 'Official Principal Stamp — UMV Gangauli Simri Buxar' }) => {
  if (!src) return null;
  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      className={`object-contain mix-blend-multiply select-none shrink-0 ${className}`}
    />
  );
};

export const PrincipalSignStampBlock: React.FC<PrincipalSignStampBlockProps> = ({
  settings,
  variant,
  align = 'right',
  roleLabel,
  subLabel,
  borderColor,
  labelColor,
  hideNameBelow = false,
}) => {
  const m = VARIANT_METRICS[variant];
  const principalName = resolvePrincipalName(settings);
  const sigUrl = resolvePrincipalSignatureUrl(settings);
  const stampUrl = resolvePrincipalStampUrl(settings);

  if (variant === 'certificate') {
    return (
      <div className="flex flex-col items-center text-center pt-1">
        <div
          className={`flex items-end justify-center ${m.gapClass} ${m.lineClass}`}
          style={{ borderColor: borderColor || '#1E3A8A' }}
        >
          <PrincipalStampImg src={stampUrl} className={`${m.stampClass} opacity-95`} />
          <PrincipalSignatureImg src={sigUrl} boxClassName={m.sigBoxClass} />
        </div>
        <div className="min-h-[34px] flex flex-col items-center justify-center pt-1.5 px-2">
          <p className={m.roleClass} style={{ color: labelColor || '#1E3A8A' }}>
            {roleLabel || 'Pradhanaadhyapak (Principal)'}
          </p>
          {!hideNameBelow && <p className={m.nameClass}>{principalName}</p>}
        </div>
        <p className={`${m.subClass} pt-0.5`}>{subLabel || 'Official Stamp & Signature'}</p>
      </div>
    );
  }

  const isCenter = align === 'center';

  if (variant === 'icard') {
    return (
      <div
        className={`flex flex-col ${
          isCenter ? 'items-center text-center' : 'items-end text-right'
        } shrink-0`}
      >
        <div
          className={`flex flex-col ${
            isCenter ? 'items-center' : 'items-center'
          } mb-0.5`}
        >
          {sigUrl && (
            <div className="-mb-0.5 z-10">
              <PrincipalSignatureImg src={sigUrl} boxClassName={m.sigBoxClass} />
            </div>
          )}
          <PrincipalStampImg src={stampUrl} className={`${m.stampClass} opacity-95`} />
        </div>
        <div className={m.lineClass}>
          <p className={m.nameClass}>{principalName}</p>
          <p className={m.roleClass}>{roleLabel || 'Pradhanaadhyapak (Principal)'}</p>
          {subLabel && <p className={m.subClass}>{subLabel}</p>}
        </div>
      </div>
    );
  }

  return (
    <div
      className={`flex flex-col ${
        isCenter ? 'items-center text-center' : 'items-end text-right'
      } shrink-0`}
    >
      <div
        className={`flex items-end ${
          isCenter ? 'justify-center' : 'justify-end'
        } ${m.gapClass} mb-0.5`}
      >
        <PrincipalStampImg src={stampUrl} className={`${m.stampClass} opacity-95`} />
        <PrincipalSignatureImg src={sigUrl} boxClassName={m.sigBoxClass} />
      </div>
      <div className={m.lineClass}>
        <p className={m.nameClass}>{principalName}</p>
        <p className={m.roleClass}>{roleLabel || 'Pradhanaadhyapak (Principal)'}</p>
        {subLabel && <p className={m.subClass}>{subLabel}</p>}
      </div>
    </div>
  );
};

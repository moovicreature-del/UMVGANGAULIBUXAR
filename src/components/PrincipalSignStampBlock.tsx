import React from 'react';
import {
  DEFAULT_PRINCIPAL_NAME,
  DEFAULT_PRINCIPAL_SIGNATURE_URL,
  DEFAULT_PRINCIPAL_STAMP_URL,
} from '../data/vidyalayaData2';
import { SchoolSettings } from '../types';
import { InkDarkenMode, useDarkenedInkState } from '../utils/inkDarkener';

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

export function resolveClassTeacherSignatureUrl(settings?: Partial<SchoolSettings>): string {
  const raw = settings?.classTeacherSignatureUrl?.trim();
  if (raw === REMOVED_ASSET_SENTINEL) return '';
  return raw || '';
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
    stageHeightClass: string;
    stampClass: string;
    sigBoxClass: string;
    overlapClass: string;
    teacherSigClass: string;
    lineClass: string;
    nameClass: string;
    roleClass: string;
    subClass: string;
  }
> = {
  icard: {
    stageHeightClass: 'h-[62px]',
    stampClass: 'w-[128px] h-[44px]',
    sigBoxClass: 'w-[104px] h-[28px]',
    overlapClass: '-mb-2 z-10',
    teacherSigClass: 'max-h-[36px] max-w-[96px]',
    lineClass: 'w-full pt-0.5 border-t border-dashed border-[#78716C]',
    nameClass: 'text-[8.5px] font-bold text-[#0F172A] leading-tight',
    roleClass: 'text-[7px] font-semibold text-[#292524] leading-tight',
    subClass: 'text-[6.5px] text-[#44403C] leading-tight',
  },
  marksheet: {
    stageHeightClass: 'h-[88px]',
    stampClass: 'w-[168px] h-[58px]',
    sigBoxClass: 'w-[136px] h-[38px]',
    overlapClass: '-mb-2.5 z-10',
    teacherSigClass: 'max-h-[50px] max-w-[160px]',
    lineClass: 'w-full pt-1 border-t border-dashed border-[#A8A29E]',
    nameClass: 'text-xs font-bold text-[#1C1917] leading-tight',
    roleClass: 'text-[10.5px] font-semibold text-[#44403C] leading-tight',
    subClass: 'text-[9.5px] text-[#57534E] leading-tight',
  },
  certificate: {
    stageHeightClass: 'h-[94px]',
    stampClass: 'w-[176px] h-[62px]',
    sigBoxClass: 'w-[144px] h-[42px]',
    overlapClass: '-mb-2.5 z-10',
    teacherSigClass: 'max-h-[54px] max-w-[170px]',
    lineClass: 'w-52 border-t border-dashed pt-1',
    nameClass: 'text-xs font-bold text-[#1C1917] leading-tight',
    roleClass: 'text-[11px] font-bold leading-snug',
    subClass: 'text-[9.5px] uppercase tracking-wider text-[#57534E]',
  },
  form: {
    stageHeightClass: 'h-[84px]',
    stampClass: 'w-[160px] h-[54px]',
    sigBoxClass: 'w-[130px] h-[36px]',
    overlapClass: '-mb-2.5 z-10',
    teacherSigClass: 'max-h-[48px] max-w-[154px]',
    lineClass: 'w-full pt-1 border-t border-dashed border-[#A8A29E]',
    nameClass: 'text-xs font-bold text-[#1C1917] leading-tight',
    roleClass: 'text-[10px] font-semibold text-[#44403C] leading-tight',
    subClass: 'text-[9px] text-[#57534E] leading-tight',
  },
};

export const InkDarkenImg: React.FC<{
  src: string;
  mode: InkDarkenMode;
  className?: string;
  alt: string;
}> = ({ src, mode, className = '', alt }) => {
  const { src: darkenedSrc, isDarkened } = useDarkenedInkState(src, mode);
  if (!src) return null;

  return (
    <img
      src={darkenedSrc}
      data-ink-darken={mode}
      data-ink-raw={src}
      data-ink-ready={isDarkened ? '1' : '0'}
      alt={alt}
      referrerPolicy="no-referrer"
      style={
        isDarkened
          ? undefined
          : {
              filter: 'brightness(0.68) contrast(2.6) saturate(1.2)',
            }
      }
      className={`object-contain select-none opacity-100 ${
        isDarkened ? '' : 'mix-blend-multiply'
      } ${className}`}
    />
  );
};

export const PrincipalSignatureImg: React.FC<{
  src: string;
  boxClassName: string;
  alt?: string;
}> = ({ src, boxClassName, alt = 'Principal Signature — Anil Kumar Pandey' }) => {
  const { src: darkenedSrc, isDarkened } = useDarkenedInkState(src, 'signature');
  if (!src) return null;

  return (
    <div className={`overflow-hidden flex items-center justify-center shrink-0 ${boxClassName}`}>
      <img
        src={darkenedSrc}
        data-ink-darken="signature"
        data-ink-raw={src}
        data-ink-ready={isDarkened ? '1' : '0'}
        alt={alt}
        referrerPolicy="no-referrer"
        style={
          isDarkened
            ? undefined
            : {
                filter: 'brightness(0.68) contrast(2.6) saturate(1.2)',
              }
        }
        className={`w-full h-full object-contain select-none opacity-100 ${
          isDarkened ? '' : 'mix-blend-multiply'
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
  const { src: darkenedSrc, isDarkened } = useDarkenedInkState(src, 'stamp');
  if (!src) return null;

  return (
    <img
      src={darkenedSrc}
      data-ink-darken="stamp"
      data-ink-raw={src}
      data-ink-ready={isDarkened ? '1' : '0'}
      alt={alt}
      referrerPolicy="no-referrer"
      style={
        isDarkened
          ? undefined
          : {
              filter: 'brightness(0.7) contrast(2.5) saturate(1.25)',
            }
      }
      className={`object-contain select-none shrink-0 opacity-100 ${
        isDarkened ? '' : 'mix-blend-multiply'
      } ${className}`}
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
      <div className="flex flex-col items-center text-center">
        <div className={`${m.stageHeightClass} flex flex-col items-center justify-end pb-0.5`}>
          {sigUrl && (
            <div className={m.overlapClass}>
              <PrincipalSignatureImg src={sigUrl} boxClassName={m.sigBoxClass} />
            </div>
          )}
          <PrincipalStampImg src={stampUrl} className={m.stampClass} />
        </div>
        <div
          className={`${m.lineClass} flex flex-col items-center justify-center px-2`}
          style={{ borderColor: borderColor || '#1E3A8A' }}
        >
          {!hideNameBelow && <p className={m.nameClass}>{principalName}</p>}
          <p className={m.roleClass} style={{ color: labelColor || '#1E3A8A' }}>
            {roleLabel || 'Issuing Authority · Pradhanaadhyapak (Principal)'}
          </p>
          <p className={`${m.subClass} pt-0.5`}>{subLabel || 'Official Stamp & Signature'}</p>
        </div>
      </div>
    );
  }

  const isCenter = align === 'center';

  return (
    <div
      className={`flex flex-col ${
        isCenter ? 'items-center text-center' : 'items-end text-right'
      } shrink-0`}
    >
      <div className="inline-flex flex-col items-center">
        <div className={`${m.stageHeightClass} flex flex-col items-center justify-end pb-0.5`}>
          {sigUrl && (
            <div className={m.overlapClass}>
              <PrincipalSignatureImg src={sigUrl} boxClassName={m.sigBoxClass} />
            </div>
          )}
          <PrincipalStampImg src={stampUrl} className={m.stampClass} />
        </div>
        <div className={`${m.lineClass} text-center px-3`}>
          {!hideNameBelow && <p className={m.nameClass}>{principalName}</p>}
          <p className={m.roleClass}>
            {roleLabel || 'Issuing Authority · Pradhanaadhyapak (Principal)'}
          </p>
          {subLabel && <p className={m.subClass}>{subLabel}</p>}
        </div>
      </div>
    </div>
  );
};

interface ClassTeacherSignBlockProps {
  settings: SchoolSettings;
  variant: Exclude<SignStampVariant, 'icard'>;
  nameOverride?: string;
  roleLabel?: string;
  subLabel?: string;
  borderColor?: string;
  labelColor?: string;
  align?: 'left' | 'center';
}

export const ClassTeacherSignBlock: React.FC<ClassTeacherSignBlockProps> = ({
  settings,
  variant,
  nameOverride,
  roleLabel,
  subLabel,
  borderColor,
  labelColor,
  align = variant === 'certificate' ? 'center' : 'left',
}) => {
  const m = VARIANT_METRICS[variant];
  const sigUrl = resolveClassTeacherSignatureUrl(settings);
  const { src: darkenedSigUrl, isDarkened: isCanvasDarkened } = useDarkenedInkState(
    sigUrl,
    'signature'
  );
  const displayName =
    nameOverride?.trim() || settings.classTeacherName?.trim() || 'Class Teacher';

  if (variant === 'certificate') {
    return (
      <div className="flex flex-col items-center text-center">
        <div className={`${m.stageHeightClass} flex items-end justify-center pb-0.5`}>
          {sigUrl && (
            <img
              src={darkenedSigUrl}
              data-ink-darken="signature"
              data-ink-raw={sigUrl}
              data-ink-ready={isCanvasDarkened ? '1' : '0'}
              alt="Class Teacher Signature"
              referrerPolicy="no-referrer"
              style={
                isCanvasDarkened
                  ? undefined
                  : {
                      filter: 'brightness(0.68) contrast(2.6) saturate(1.2)',
                    }
              }
              className={`${m.teacherSigClass} object-contain select-none opacity-100 ${
                isCanvasDarkened ? '' : 'mix-blend-multiply'
              }`}
            />
          )}
        </div>
        <div
          className={`${m.lineClass} flex flex-col items-center justify-center px-2`}
          style={{ borderColor: borderColor || '#1E3A8A' }}
        >
          <p className={m.nameClass}>{displayName}</p>
          <p className={m.roleClass} style={{ color: labelColor || '#1E3A8A' }}>
            {roleLabel || 'Coordinator / Class Teacher'}
          </p>
          <p className={`${m.subClass} pt-0.5`}>{subLabel || 'Signature & Date'}</p>
        </div>
      </div>
    );
  }

  return (
    <div
      className={`flex flex-col ${
        align === 'center' ? 'items-center text-center' : 'items-start text-left'
      } shrink-0`}
    >
      <div className="inline-flex flex-col items-center min-w-[165px]">
        <div className={`${m.stageHeightClass} flex items-end justify-center pb-0.5`}>
          {sigUrl && (
            <img
              src={darkenedSigUrl}
              data-ink-darken="signature"
              data-ink-raw={sigUrl}
              data-ink-ready={isCanvasDarkened ? '1' : '0'}
              alt="Class Teacher Signature"
              referrerPolicy="no-referrer"
              style={
                isCanvasDarkened
                  ? undefined
                  : {
                      filter: 'brightness(0.68) contrast(2.6) saturate(1.2)',
                    }
              }
              className={`${m.teacherSigClass} object-contain select-none opacity-100 ${
                isCanvasDarkened ? '' : 'mix-blend-multiply'
              }`}
            />
          )}
        </div>
        <div className={`${m.lineClass} text-center px-3`}>
          <p className={m.nameClass}>{displayName}</p>
          <p className={m.roleClass}>{roleLabel || 'Class Teacher Signature (कक्षाध्यापक)'}</p>
          {subLabel && <p className={m.subClass}>{subLabel}</p>}
        </div>
      </div>
    </div>
  );
};

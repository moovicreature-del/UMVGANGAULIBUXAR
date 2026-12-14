import React, { useId, useMemo } from 'react';
import { Award } from 'lucide-react';
import {
  AppreciationCertificate,
  CertificateRecipientRole,
  CertificateThemeStyle,
  SchoolSettings,
} from '../types';
import { buildCertificateQrPayload } from '../utils/documentQrPayloads';
import { DocumentQrBlock, DocumentQrInspector } from './DocumentQrBlock';
import { ClassTeacherSignBlock, PrincipalSignStampBlock } from './PrincipalSignStampBlock';

export const CERT_ROLE_OPTIONS: Array<{
  role: CertificateRecipientRole;
  label: string;
  labelHi: string;
}> = [
  { role: 'Student', label: 'Student', labelHi: 'विद्यार्थी' },
  { role: 'Principal', label: 'Principal', labelHi: 'प्रधानाध्यापक' },
  { role: 'Teacher', label: 'Teacher', labelHi: 'शिक्षक' },
  { role: 'Clerk', label: 'Clerk', labelHi: 'लिपिक' },
];

export const CERT_THEME_CONFIG: Record<
  CertificateThemeStyle,
  {
    name: string;
    paperBg: string;
    outerFrame: string;
    innerFrame: string;
    primaryHex: string;
    accentHex: string;
    goldHex: string;
    ribbonBg: string;
    ribbonText: string;
    sealOuter: string;
    sealInner: string;
    badgeText: string;
  }
> = {
  'royal-gold': {
    name: 'Royal Lapis & Gold',
    paperBg: '#FFFDF7',
    outerFrame: '#1E3A8A',
    innerFrame: '#B45309',
    primaryHex: '#1E3A8A',
    accentHex: '#92400E',
    goldHex: '#D97706',
    ribbonBg: '#1E3A8A',
    ribbonText: '#FEF3C7',
    sealOuter: '#D97706',
    sealInner: '#1E3A8A',
    badgeText: '#1E3A8A',
  },
  'bihar-heritage': {
    name: 'Bihar Heritage Saffron',
    paperBg: '#FBF7EE',
    outerFrame: '#9A3412',
    innerFrame: '#D97706',
    primaryHex: '#7C2D12',
    accentHex: '#B45309',
    goldHex: '#D97706',
    ribbonBg: '#9A3412',
    ribbonText: '#FFFBEB',
    sealOuter: '#B45309',
    sealInner: '#7C2D12',
    badgeText: '#9A3412',
  },
  'emerald-crest': {
    name: 'Emerald & Bronze Crest',
    paperBg: '#F8FBF8',
    outerFrame: '#14532D',
    innerFrame: '#A16207',
    primaryHex: '#14532D',
    accentHex: '#854D0E',
    goldHex: '#CA8A04',
    ribbonBg: '#14532D',
    ribbonText: '#FEF9C3',
    sealOuter: '#CA8A04',
    sealInner: '#14532D',
    badgeText: '#14532D',
  },
  'classic-ivory': {
    name: 'Classic Archival Ivory',
    paperBg: '#FFFFFF',
    outerFrame: '#1C1917',
    innerFrame: '#78716C',
    primaryHex: '#1C1917',
    accentHex: '#9A3412',
    goldHex: '#A16207',
    ribbonBg: '#1C1917',
    ribbonText: '#F5F0E6',
    sealOuter: '#A16207',
    sealInner: '#7C2D12',
    badgeText: '#1C1917',
  },
};

function CornerOrnament({
  color,
  gold,
  position,
}: {
  color: string;
  gold: string;
  position: 'tl' | 'tr' | 'bl' | 'br';
}) {
  const transformMap = {
    tl: '',
    tr: 'scale(-1, 1)',
    bl: 'scale(1, -1)',
    br: 'scale(-1, -1)',
  };
  const posClassMap = {
    tl: 'top-2.5 left-2.5',
    tr: 'top-2.5 right-2.5',
    bl: 'bottom-2.5 left-2.5',
    br: 'bottom-2.5 right-2.5',
  };

  return (
    <svg
      viewBox="0 0 96 96"
      className={`w-16 h-16 absolute pointer-events-none ${posClassMap[position]}`}
      style={{ transform: transformMap[position] }}
      aria-hidden="true"
    >
      <path d="M4 72 V14 Q4 4 14 4 H72" fill="none" stroke={color} strokeWidth="2.5" />
      <path d="M12 64 V18 Q12 12 18 12 H64" fill="none" stroke={gold} strokeWidth="1.5" />
      <path
        d="M16 44 C16 24 24 16 44 16 C32 22 22 32 16 44 Z"
        fill={gold}
        fillOpacity="0.22"
        stroke={gold}
        strokeWidth="1.2"
      />
      <circle cx="15" cy="15" r="5" fill={color} />
      <circle cx="15" cy="15" r="2.2" fill="#FFFDF7" />
      <circle cx="32" cy="12" r="2" fill={gold} />
      <circle cx="12" cy="32" r="2" fill={gold} />
    </svg>
  );
}

/**
 * 3D Raised Embossed Official Government Seal SVG
 */
export function EmbossedGovtSeal3D({
  accentHex,
  udiseCode,
}: {
  accentHex: string;
  udiseCode: string;
}) {
  const rawId = useId();
  const uid = rawId.replace(/[^a-zA-Z0-9_-]/g, '');

  const cx = 90;
  const cy = 68;
  const totalTeeth = 64;
  const teethPoints: string[] = [];
  for (let i = 0; i < totalTeeth; i++) {
    const r = i % 2 === 0 ? 62 : 56.5;
    const angle = (i * Math.PI * 2) / totalTeeth - Math.PI / 2;
    const x = (cx + r * Math.cos(angle)).toFixed(2);
    const y = (cy + r * Math.sin(angle)).toFixed(2);
    teethPoints.push(`${x},${y}`);
  }

  return (
    <div className="flex flex-col items-center justify-center select-none" aria-hidden="true">
      <svg viewBox="0 0 180 166" className="w-32 h-[120px] sm:w-36 sm:h-[134px]">
        <defs>
          <filter id={`${uid}-lift`} x="-25%" y="-25%" width="150%" height="150%">
            <feDropShadow dx="1.8" dy="3.8" stdDeviation="2.8" floodColor="#1C1917" floodOpacity="0.34" />
          </filter>

          <filter id={`${uid}-emboss`} x="-20%" y="-20%" width="140%" height="140%">
            <feDropShadow dx="0.8" dy="1.2" stdDeviation="0.6" floodColor="#451A03" floodOpacity="0.45" />
          </filter>

          <linearGradient id={`${uid}-goldBevel`} x1="12%" y1="8%" x2="88%" y2="92%">
            <stop offset="0%" stopColor="#FFFBEB" />
            <stop offset="18%" stopColor="#FDE68A" />
            <stop offset="46%" stopColor="#D97706" />
            <stop offset="76%" stopColor="#92400E" />
            <stop offset="100%" stopColor="#451A03" />
          </linearGradient>

          <linearGradient id={`${uid}-recessBevel`} x1="88%" y1="92%" x2="12%" y2="8%">
            <stop offset="0%" stopColor="#FEF3C7" />
            <stop offset="40%" stopColor="#B45309" />
            <stop offset="100%" stopColor="#451A03" />
          </linearGradient>

          <radialGradient id={`${uid}-trackGold`} cx="35%" cy="28%" r="72%">
            <stop offset="0%" stopColor="#FFFBEB" />
            <stop offset="32%" stopColor="#FDE047" />
            <stop offset="68%" stopColor="#D97706" />
            <stop offset="100%" stopColor="#78350F" />
          </radialGradient>

          <radialGradient id={`${uid}-innerPlate`} cx="36%" cy="30%" r="70%">
            <stop offset="0%" stopColor="#FFFFFF" />
            <stop offset="42%" stopColor="#FFFBEB" />
            <stop offset="78%" stopColor="#FEF3C7" />
            <stop offset="100%" stopColor="#F59E0B" />
          </radialGradient>

          <linearGradient id={`${uid}-ribbonL`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor={accentHex} />
            <stop offset="65%" stopColor={accentHex} />
            <stop offset="100%" stopColor="#0F172A" />
          </linearGradient>
          <linearGradient id={`${uid}-ribbonR`} x1="100%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#B45309" />
            <stop offset="55%" stopColor="#92400E" />
            <stop offset="100%" stopColor="#451A03" />
          </linearGradient>

          <path
            id={`${uid}-topArc`}
            d={`M ${cx},${cy + 42.5} A 42.5,42.5 0 1,1 ${cx - 0.1},${cy + 42.5}`}
          />
          <path
            id={`${uid}-botArc`}
            d={`M ${cx},${cy - 46.5} A 46.5,46.5 0 1,0 ${cx + 0.1},${cy - 46.5}`}
          />
        </defs>

        <g filter={`url(#${uid}-lift)`}>
          <polygon points="58,108 46,160 63,147 76,160 78,108" fill={`url(#${uid}-ribbonL)`} />
          <polygon points="122,108 134,160 117,147 104,160 102,108" fill={`url(#${uid}-ribbonR)`} />
          <polyline points="59,114 49,153" fill="none" stroke="#FDE68A" strokeOpacity="0.55" strokeWidth="1.2" />
          <polyline points="121,114 131,153" fill="none" stroke="#FDE68A" strokeOpacity="0.55" strokeWidth="1.2" />
        </g>

        <g filter={`url(#${uid}-lift)`}>
          <polygon points={teethPoints.join(' ')} transform="translate(1.2, 2)" fill="#451A03" opacity="0.65" />
          <polygon points={teethPoints.join(' ')} fill={`url(#${uid}-goldBevel)`} stroke="#78350F" strokeWidth="1" />
          <circle cx={cx} cy={cy} r="54.5" fill={`url(#${uid}-trackGold)`} stroke={`url(#${uid}-goldBevel)`} strokeWidth="3" />
          <circle cx={cx} cy={cy} r="52.2" fill="none" stroke="#FFFBEB" strokeOpacity="0.7" strokeWidth="1.1" />
          <circle cx={cx} cy={cy} r="50" fill="#FFFDF5" fillOpacity="0.88" stroke={`url(#${uid}-recessBevel)`} strokeWidth="1.8" />

          <text fontSize="6.4" fontWeight="800" letterSpacing="0.8" fill="#1C1917" fontFamily="var(--font-sans)">
            <textPath href={`#${uid}-topArc`} startOffset="50%" textAnchor="middle">
              GOVERNMENT OF BIHAR · EDUCATION DEPT.
            </textPath>
          </text>

          <text fontSize="5.9" fontWeight="800" letterSpacing="0.5" fill="#7C2D12" fontFamily="var(--font-sans)">
            <textPath href={`#${uid}-botArc`} startOffset="50%" textAnchor="middle">
              UMV GANGAULI · SIMRI · BUXAR
            </textPath>
          </text>

          <text x="46" y={cy + 2.5} textAnchor="middle" fontSize="6.5" fill="#92400E" fontWeight="900">
            ★
          </text>
          <text x="134" y={cy + 2.5} textAnchor="middle" fontSize="6.5" fill="#92400E" fontWeight="900">
            ★
          </text>

          <circle cx={cx + 0.8} cy={cy + 1.2} r="35.5" fill="#451A03" opacity="0.32" />
          <circle cx={cx} cy={cy} r="35" fill={`url(#${uid}-innerPlate)`} stroke={`url(#${uid}-goldBevel)`} strokeWidth="2.6" />
          <circle cx={cx} cy={cy} r="31.5" fill="none" stroke="#92400E" strokeWidth="0.9" strokeDasharray="2 1.8" />

          <text x={cx} y={cy - 17} textAnchor="middle" fontSize="6" fontWeight="700" fill="#7C2D12" fontFamily="var(--font-sans)">
            बिहार सरकार · शिक्षा विभाग
          </text>

          <g filter={`url(#${uid}-emboss)`} transform={`translate(${cx - 14}, ${cy - 14})`}>
            <path d="M14 2 L16.2 6 H11.8 Z" fill="#92400E" />
            <rect x="11.2" y="6.5" width="5.6" height="2" rx="0.5" fill="#78350F" />
            <rect x="12.5" y="8.8" width="3" height="6.2" fill="#B45309" />
            <path
              d="M5 17.5 C8.5 15.8 11.8 16.2 14 18 C16.2 16.2 19.5 15.8 23 17.5 V20.5 C19.5 19 16.2 19.3 14 21 C11.8 19.3 8.5 19 5 20.5 Z"
              fill="#D97706"
              stroke="#78350F"
              strokeWidth="0.8"
            />
            <path d="M8.5 15 C5.5 13 4.5 9.5 6.5 6.5" fill="none" stroke="#92400E" strokeWidth="1.2" strokeLinecap="round" />
            <path d="M19.5 15 C22.5 13 23.5 9.5 21.5 6.5" fill="none" stroke="#92400E" strokeWidth="1.2" strokeLinecap="round" />
          </g>

          <text x={cx} y={cy + 14} textAnchor="middle" fontSize="7.2" fontWeight="900" letterSpacing="0.8" fill="#1C1917" fontFamily="var(--font-sans)">
            OFFICIAL SEAL
          </text>

          <text x={cx} y={cy + 22.5} textAnchor="middle" fontSize="5.3" fontWeight="700" letterSpacing="0.4" fill="#44403C" fontFamily="var(--font-mono)">
            UDISE {udiseCode || '10301901805'}
          </text>

          <path
            d={`M ${cx - 46},${cy - 22} A 50,50 0 0,1 ${cx + 26},${cy - 44}`}
            fill="none"
            stroke="#FFFFFF"
            strokeOpacity="0.45"
            strokeWidth="2.5"
            strokeLinecap="round"
          />
        </g>
      </svg>
    </div>
  );
}

interface CertificateLandscapeSheetProps {
  cert: Omit<AppreciationCertificate, 'id'> & { id?: string };
  settings: SchoolSettings;
  logoUrl: string;
  showPhoto?: boolean;
  sheetRef?: React.Ref<HTMLDivElement>;
}

export const CertificateLandscapeSheet: React.FC<CertificateLandscapeSheetProps> = ({
  cert,
  settings,
  logoUrl,
  showPhoto = true,
  sheetRef,
}) => {
  const theme = CERT_THEME_CONFIG[cert.themeStyle] || CERT_THEME_CONFIG['royal-gold'];
  const roleHindiLabel =
    CERT_ROLE_OPTIONS.find((r) => r.role === cert.recipientRole)?.labelHi || cert.recipientRole;
  const qrPayload = useMemo(() => buildCertificateQrPayload(cert, settings), [cert, settings]);

  return (
    <div className="space-y-3">
      <div className="overflow-x-auto pb-2">
      <div
        ref={sheetRef}
        className="print-only-area print-landscape-area relative w-full min-w-[880px] max-w-[1060px] mx-auto aspect-[297/210] rounded-xl shadow-lg overflow-hidden flex flex-col"
        style={{
          backgroundColor: theme.paperBg,
          border: `7px double ${theme.outerFrame}`,
        }}
      >
        {/* Inner Ornamental Frame */}
        <div
          className="m-2.5 sm:m-3.5 flex-1 relative px-10 sm:px-14 py-4 sm:py-5 flex flex-col justify-between"
          style={{
            border: `2px solid ${theme.innerFrame}`,
            backgroundImage: `radial-gradient(circle at 50% 48%, ${theme.goldHex}14 0%, transparent 66%)`,
          }}
        >
          <div
            className="absolute inset-1.5 pointer-events-none"
            style={{ border: `1px solid ${theme.goldHex}55` }}
          />

          <CornerOrnament color={theme.outerFrame} gold={theme.goldHex} position="tl" />
          <CornerOrnament color={theme.outerFrame} gold={theme.goldHex} position="tr" />
          <CornerOrnament color={theme.outerFrame} gold={theme.goldHex} position="bl" />
          <CornerOrnament color={theme.outerFrame} gold={theme.goldHex} position="br" />

          <svg
            viewBox="0 0 200 200"
            className="w-72 h-72 absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 pointer-events-none opacity-[0.04]"
            aria-hidden="true"
          >
            <circle cx="100" cy="100" r="92" fill="none" stroke={theme.outerFrame} strokeWidth="2" />
            <circle
              cx="100"
              cy="100"
              r="76"
              fill="none"
              stroke={theme.goldHex}
              strokeWidth="1.5"
              strokeDasharray="4 4"
            />
            <polygon
              points="100,14 122,74 186,74 134,112 154,174 100,136 46,174 66,112 14,74 78,74"
              fill="none"
              stroke={theme.outerFrame}
              strokeWidth="2"
            />
          </svg>

          {/* 1. TOP RECORD STRIP & HORIZONTAL MASTHEAD */}
          <div className="relative z-10 space-y-2.5">
            <div
              className="flex items-center justify-between text-[11px] font-mono-tabular text-[#57534E] border-b border-dashed pb-1.5"
              style={{ borderColor: `${theme.goldHex}66` }}
            >
              <span>CERT. NO: {cert.certificateNo}</span>
              <span
                className="font-sans uppercase tracking-[0.2em] font-bold text-[10px]"
                style={{ color: theme.accentHex }}
              >
                Department of Education · Government of Bihar
              </span>
              <span>
                SESSION: {cert.session || '2026-27'} · DATE: {cert.issueDate}
              </span>
            </div>

            <div className="grid grid-cols-[84px_1fr_140px] items-center gap-4 px-2">
              <div className="flex justify-center">
                <div
                  className="w-20 h-20 rounded-full bg-white p-1 shadow-xs"
                  style={{ border: `2.5px solid ${theme.goldHex}` }}
                >
                  <img
                    src={logoUrl}
                    alt={`${settings.schoolNameEn} Official Emblem`}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-contain rounded-full"
                  />
                </div>
              </div>

              <div className="text-center space-y-0.5">
                <h2
                  className="font-display text-xl sm:text-2xl font-bold tracking-tight leading-tight"
                  style={{ color: theme.primaryHex }}
                >
                  {settings.schoolNameEn}
                </h2>
                <p
                  className="text-sm sm:text-base font-bold leading-snug"
                  style={{ color: theme.accentHex }}
                >
                  {settings.schoolNameHi}
                </p>
                <p className="text-[11px] text-[#57534E]">
                  {settings.address} · UDISE:{' '}
                  <span className="font-mono-tabular">{settings.udiseCode}</span> · BSEB Code:{' '}
                  <span className="font-mono-tabular">{settings.bsebCode}</span>
                </p>
              </div>

              <div
                className="border px-2.5 py-2 text-center rounded-sm bg-white/75"
                style={{ borderColor: `${theme.goldHex}99` }}
              >
                <p className="text-[9px] uppercase tracking-widest font-bold text-[#57534E]">
                  Honour Category
                </p>
                <p className="text-xs font-bold uppercase mt-0.5" style={{ color: theme.primaryHex }}>
                  {cert.recipientRole}
                </p>
                <p className="text-[11px] font-semibold" style={{ color: theme.accentHex }}>
                  {roleHindiLabel} सम्मान
                </p>
              </div>
            </div>
          </div>

          {/* 2. CEREMONIAL CERTIFICATE BANNER */}
          <div className="relative z-10 flex flex-col items-center space-y-1.5 my-1">
            <div className="w-full max-w-2xl flex items-center gap-3">
              <div className="h-[1px] flex-1" style={{ backgroundColor: `${theme.goldHex}90` }} />
              <div
                className="px-8 py-1.5 rounded-sm shadow-xs text-center"
                style={{
                  backgroundColor: theme.ribbonBg,
                  color: theme.ribbonText,
                  border: `1.5px solid ${theme.goldHex}`,
                }}
              >
                <p className="font-display text-xl sm:text-2xl font-bold tracking-wider uppercase leading-tight">
                  Certificate of Appreciation
                </p>
                <p className="text-[11px] font-semibold tracking-wider opacity-95">
                  प्रशंसा एवं सम्मान प्रमाण-पत्र
                </p>
              </div>
              <div className="h-[1px] flex-1" style={{ backgroundColor: `${theme.goldHex}90` }} />
            </div>
          </div>

          {/* 3. WIDE HORIZONTAL RECIPIENT & CITATION STAGE */}
          <div className="relative z-10 flex items-center justify-center gap-7 px-4 py-1">
            {showPhoto && cert.photoDataUrl && (
              <div className="shrink-0 flex flex-col items-center gap-1">
                <div
                  className="w-24 h-28 rounded-md overflow-hidden bg-white p-0.5 shadow-sm"
                  style={{ border: `2.5px solid ${theme.goldHex}` }}
                >
                  <img
                    src={cert.photoDataUrl}
                    alt={cert.recipientName}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover rounded-[3px]"
                  />
                </div>
                <span className="text-[9px] font-mono-tabular uppercase tracking-wider text-[#57534E]">
                  {cert.recipientRole} ID
                </span>
              </div>
            )}

            <div className="flex-1 max-w-3xl text-center space-y-2">
              <p className="text-xs italic text-[#57534E] font-display">
                This prestigious certificate of honour is proudly conferred upon
              </p>

              <div className="space-y-0.5">
                <div className="flex flex-wrap items-baseline justify-center gap-x-3 gap-y-0.5">
                  <h3
                    className="font-display text-2xl sm:text-3xl font-bold tracking-tight"
                    style={{ color: theme.primaryHex }}
                  >
                    {cert.recipientName || '____________________'}
                  </h3>
                  {cert.recipientNameHi && (
                    <span
                      className="text-lg sm:text-xl font-bold"
                      style={{ color: theme.accentHex }}
                    >
                      ({cert.recipientNameHi})
                    </span>
                  )}
                </div>
                <div className="h-[1.5px] w-64 mx-auto" style={{ backgroundColor: theme.goldHex }} />
                <p className="text-xs font-semibold text-[#44403C] pt-0.5">
                  {cert.designationOrClass}
                </p>
              </div>

              <div className="pt-0.5 space-y-1">
                <div className="inline-flex items-center gap-2">
                  <Award className="w-4 h-4 shrink-0" style={{ color: theme.goldHex }} />
                  <p
                    className="font-display text-sm sm:text-base font-bold"
                    style={{ color: theme.accentHex }}
                  >
                    {cert.awardTitle}
                    {cert.awardTitleHi ? ` · ${cert.awardTitleHi}` : ''}
                  </p>
                </div>
                <p className="text-xs sm:text-[13px] text-[#292524] leading-relaxed max-w-2xl mx-auto">
                  {cert.citation}
                </p>
                {cert.occasion && (
                  <p className="text-[11px] font-semibold text-[#57534E]">
                    Occasion: <span style={{ color: theme.primaryHex }}>{cert.occasion}</span>
                  </p>
                )}
              </div>
            </div>

            {/* Right Verification QR Code (Balances Recipient Photo on Left) */}
            <div className="shrink-0 flex flex-col items-center gap-1 bg-white/85 border rounded-md p-1.5 shadow-xs" style={{ borderColor: `${theme.goldHex}AA` }}>
              <DocumentQrBlock
                payload={qrPayload}
                sizePx={74}
                label="Scan · Verify"
                alt={`QR Verification Code for Certificate ${cert.certificateNo}`}
                borderColor={theme.goldHex}
                accentColor={theme.primaryHex}
              />
            </div>
          </div>

          {/* 4. SYMMETRIC SIGNATURE, OFFICIAL STAMP & 3D EMBOSSED GOVERNMENT SEAL */}
          <div className="relative z-10 grid grid-cols-3 items-start gap-6 px-6 sm:px-8 pt-2 pb-1">
            {/* Left Signatory (Class Teacher / Coordinator) — Matched vertical baseline parallel to Principal */}
            <ClassTeacherSignBlock
              settings={settings}
              variant="certificate"
              roleLabel={cert.signatoryLeftLabel || 'Coordinator / Class Teacher'}
              subLabel="Signature & Date"
              borderColor={theme.primaryHex}
              labelColor={theme.primaryHex}
            />

            {/* Center 3D Seal */}
            <div className="flex items-center justify-center self-center">
              <EmbossedGovtSeal3D accentHex={theme.sealInner} udiseCode={settings.udiseCode} />
            </div>

            {/* Right Signatory (Principal Signature above Official Stamp above Name) */}
            <PrincipalSignStampBlock
              settings={settings}
              variant="certificate"
              roleLabel={cert.signatoryRightLabel || 'Issuing Authority · Pradhanaadhyapak (Principal)'}
              subLabel="Official Stamp & Signature"
              borderColor={theme.primaryHex}
              labelColor={theme.primaryHex}
              hideNameBelow={
                cert.recipientRole === 'Principal' &&
                Boolean(cert.signatoryRightLabel?.includes('DEO'))
              }
            />
          </div>
        </div>
        </div>
      </div>
      <DocumentQrInspector
        payload={qrPayload}
        title="Certificate Verification QR Embedded (Scan for All Recipient & Award Details)"
      />
    </div>
  );
};

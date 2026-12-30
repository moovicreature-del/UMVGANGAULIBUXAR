import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import {
  BookOpen,
  CreditCard,
  Printer,
  RotateCcw,
  Sparkles,
  Upload,
  X,
} from 'lucide-react';
import { SchoolSettings } from '../types';
import { LibraryMember } from '../types/library';
import { DEFAULT_ICARD_LOGO } from '../data/logoDefaults';
import { useStaffIcardLogo } from '../context/StaffIcardLogoContext';
import {
  LibraryBarcodeTag,
  escapeHtml,
  printLibraryHtml,
  renderBarcodeSvgDataUrl,
} from './LibraryBarcodeTag';

export type PvcCardThemeKey =
  | 'auto'
  | 'sapphire'
  | 'crimson'
  | 'emerald'
  | 'saffron'
  | 'indigo';

export interface PvcThemePreset {
  key: Exclude<PvcCardThemeKey, 'auto'>;
  labelEn: string;
  labelHi: string;
  headerGradient: string;
  ribbonGradient: string;
  ribbonText: string;
  bodyGradient: string;
  accentColor: string;
  accentDeep: string;
  accentSoft: string;
  borderColor: string;
  footerGradient: string;
  avatarGradient: string;
  ringColor: string;
  magStripeGradient: string;
  backOrbColor: string;
  swatchColor: string;
}

export const PVC_THEME_PRESETS: Record<Exclude<PvcCardThemeKey, 'auto'>, PvcThemePreset> = {
  sapphire: {
    key: 'sapphire',
    labelEn: 'Royal Sapphire (Student)',
    labelHi: 'रॉयल नीला (छात्र)',
    headerGradient: 'linear-gradient(125deg, #0b2559 0%, #1d4ed8 58%, #0891b2 100%)',
    ribbonGradient: 'linear-gradient(90deg, #d97706 0%, #fde047 50%, #f59e0b 100%)',
    ribbonText: '#1e1b4b',
    bodyGradient: 'linear-gradient(155deg, #ffffff 0%, #eff6ff 55%, #e0f2fe 100%)',
    accentColor: '#1d4ed8',
    accentDeep: '#0f2961',
    accentSoft: '#dbeafe',
    borderColor: '#1d4ed8',
    footerGradient: 'linear-gradient(90deg, #0b2559 0%, #1e40af 60%, #0e7490 100%)',
    avatarGradient: 'linear-gradient(135deg, #1d4ed8 0%, #0891b2 100%)',
    ringColor: '#facc15',
    magStripeGradient: 'linear-gradient(90deg, #0f172a 0%, #1e3a8a 55%, #0e7490 100%)',
    backOrbColor: 'rgba(29, 78, 216, 0.12)',
    swatchColor: 'linear-gradient(135deg, #0b2559, #1d4ed8, #0891b2)',
  },
  crimson: {
    key: 'crimson',
    labelEn: 'Crimson Gold (Staff)',
    labelHi: 'क्रिमसन गोल्ड (स्टाफ)',
    headerGradient: 'linear-gradient(125deg, #4c1122 0%, #9f1239 55%, #c2410c 100%)',
    ribbonGradient: 'linear-gradient(90deg, #b45309 0%, #fde68a 50%, #d97706 100%)',
    ribbonText: '#450a0a',
    bodyGradient: 'linear-gradient(155deg, #ffffff 0%, #fffbeb 55%, #fff1f2 100%)',
    accentColor: '#9f1239',
    accentDeep: '#4c1122',
    accentSoft: '#ffe4e6',
    borderColor: '#9f1239',
    footerGradient: 'linear-gradient(90deg, #4c1122 0%, #881337 60%, #b45309 100%)',
    avatarGradient: 'linear-gradient(135deg, #9f1239 0%, #c2410c 100%)',
    ringColor: '#fcd34d',
    magStripeGradient: 'linear-gradient(90deg, #1f1215 0%, #881337 55%, #b45309 100%)',
    backOrbColor: 'rgba(159, 18, 57, 0.11)',
    swatchColor: 'linear-gradient(135deg, #4c1122, #9f1239, #c2410c)',
  },
  emerald: {
    key: 'emerald',
    labelEn: 'Emerald Peacock',
    labelHi: 'एमरल्ड मोरपंख',
    headerGradient: 'linear-gradient(125deg, #064e3b 0%, #047857 56%, #0d9488 100%)',
    ribbonGradient: 'linear-gradient(90deg, #d97706 0%, #fef08a 50%, #f59e0b 100%)',
    ribbonText: '#052e16',
    bodyGradient: 'linear-gradient(155deg, #ffffff 0%, #ecfdf5 55%, #ccfbf1 100%)',
    accentColor: '#047857',
    accentDeep: '#064e3b',
    accentSoft: '#d1fae5',
    borderColor: '#047857',
    footerGradient: 'linear-gradient(90deg, #064e3b 0%, #047857 60%, #0f766e 100%)',
    avatarGradient: 'linear-gradient(135deg, #047857 0%, #0d9488 100%)',
    ringColor: '#fde047',
    magStripeGradient: 'linear-gradient(90deg, #052e16 0%, #047857 55%, #0d9488 100%)',
    backOrbColor: 'rgba(4, 120, 87, 0.12)',
    swatchColor: 'linear-gradient(135deg, #064e3b, #047857, #0d9488)',
  },
  saffron: {
    key: 'saffron',
    labelEn: 'Saffron Tricolor',
    labelHi: 'केसरिया शाही',
    headerGradient: 'linear-gradient(125deg, #7c2d12 0%, #ea580c 58%, #f59e0b 100%)',
    ribbonGradient: 'linear-gradient(90deg, #1e3a8a 0%, #2563eb 50%, #1d4ed8 100%)',
    ribbonText: '#ffffff',
    bodyGradient: 'linear-gradient(155deg, #ffffff 0%, #fff7ed 55%, #ffedd5 100%)',
    accentColor: '#c2410c',
    accentDeep: '#7c2d12',
    accentSoft: '#ffedd5',
    borderColor: '#ea580c',
    footerGradient: 'linear-gradient(90deg, #1e3a8a 0%, #7c2d12 60%, #15803d 100%)',
    avatarGradient: 'linear-gradient(135deg, #ea580c 0%, #1e3a8a 100%)',
    ringColor: '#fde68a',
    magStripeGradient: 'linear-gradient(90deg, #431407 0%, #c2410c 55%, #1e3a8a 100%)',
    backOrbColor: 'rgba(234, 88, 12, 0.12)',
    swatchColor: 'linear-gradient(135deg, #7c2d12, #ea580c, #1e3a8a)',
  },
  indigo: {
    key: 'indigo',
    labelEn: 'Indigo Orchid',
    labelHi: 'इंडिगो वायलेट',
    headerGradient: 'linear-gradient(125deg, #1e1b4b 0%, #4338ca 55%, #7e22ce 100%)',
    ribbonGradient: 'linear-gradient(90deg, #f472b6 0%, #fde047 50%, #38bdf8 100%)',
    ribbonText: '#1e1b4b',
    bodyGradient: 'linear-gradient(155deg, #ffffff 0%, #eef2ff 55%, #f5f3ff 100%)',
    accentColor: '#4338ca',
    accentDeep: '#1e1b4b',
    accentSoft: '#e0e7ff',
    borderColor: '#4338ca',
    footerGradient: 'linear-gradient(90deg, #1e1b4b 0%, #4338ca 60%, #6b21a8 100%)',
    avatarGradient: 'linear-gradient(135deg, #4338ca 0%, #7e22ce 100%)',
    ringColor: '#fde047',
    magStripeGradient: 'linear-gradient(90deg, #0f172a 0%, #4338ca 55%, #7e22ce 100%)',
    backOrbColor: 'rgba(67, 56, 202, 0.12)',
    swatchColor: 'linear-gradient(135deg, #1e1b4b, #4338ca, #7e22ce)',
  },
};

export const PVC_THEME_OPTIONS: Array<{ key: PvcCardThemeKey; labelEn: string; labelHi: string }> = [
  { key: 'auto', labelEn: 'Auto (Blue Student / Maroon Staff)', labelHi: 'ऑटो (नीला छात्र / मेहरून स्टाफ)' },
  { key: 'sapphire', labelEn: 'Royal Sapphire', labelHi: 'रॉयल नीला' },
  { key: 'crimson', labelEn: 'Crimson Gold', labelHi: 'क्रिमसन गोल्ड' },
  { key: 'emerald', labelEn: 'Emerald Peacock', labelHi: 'एमरल्ड मोरपंख' },
  { key: 'saffron', labelEn: 'Saffron Royal', labelHi: 'केसरिया शाही' },
  { key: 'indigo', labelEn: 'Indigo Orchid', labelHi: 'इंडिगो वायलेट' },
];

export function resolveMemberPvcTheme(
  member: LibraryMember,
  themeKey: PvcCardThemeKey = 'emerald'
): PvcThemePreset {
  if (themeKey === 'auto') {
    return member.memberType === 'Staff'
      ? PVC_THEME_PRESETS.crimson
      : PVC_THEME_PRESETS.sapphire;
  }
  return PVC_THEME_PRESETS[themeKey] || PVC_THEME_PRESETS.sapphire;
}

function getInitials(name: string): string {
  const parts = (name || '')
    .replace(/^(sri|shri|smt\.?|mr\.?|mrs\.?|ms\.?|dr\.?)\s+/i, '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return 'LM';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function buildMemberQrPayload(member: LibraryMember, settings: SchoolSettings): string {
  const roleLine =
    member.memberType === 'Student'
      ? `Class: ${member.className}${member.rollNo ? ` | Roll: ${member.rollNo}` : ''}`
      : `Post: ${member.className}`;
  return [
    settings.schoolNameEn || 'UMV Gangauli Simri Buxar',
    `Library Member ID: ${member.memberCode}`,
    `Name: ${member.name}`,
    `Type: ${member.memberType}`,
    roleLine,
    `Session: ${member.session}`,
    member.phone ? `Phone: ${member.phone}` : '',
  ]
    .filter(Boolean)
    .join('\n');
}

async function generateMemberQrDataUrl(member: LibraryMember, settings: SchoolSettings): Promise<string> {
  try {
    return await QRCode.toDataURL(buildMemberQrPayload(member, settings), {
      width: 180,
      margin: 1,
      errorCorrectionLevel: 'M',
      color: { dark: '#0f172a', light: '#ffffff' },
    });
  } catch {
    return '';
  }
}

const SMART_CHIP_SVG = `<svg width="24" height="18" viewBox="0 0 28 20" xmlns="http://www.w3.org/2000/svg" style="display:block;border-radius:3px;box-shadow:inset 0 0 0 0.8px rgba(120,53,15,0.45);">
  <defs>
    <linearGradient id="umvgChipGrad" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#fde68a"/>
      <stop offset="45%" stop-color="#f59e0b"/>
      <stop offset="100%" stop-color="#b45309"/>
    </linearGradient>
  </defs>
  <rect width="28" height="20" rx="3" fill="url(#umvgChipGrad)"/>
  <path d="M9 0v20M19 0v20M0 7h9M19 7h9M0 13h9M19 13h9M9 10h10" stroke="#78350f" stroke-opacity="0.55" stroke-width="0.9" fill="none"/>
  <rect x="9.5" y="6.5" width="9" height="7" rx="1.2" stroke="#78350f" stroke-opacity="0.55" stroke-width="0.8" fill="none"/>
</svg>`;

const SmartChipIcon: React.FC = () => (
  <svg
    width="26"
    height="19"
    viewBox="0 0 28 20"
    aria-hidden="true"
    className="rounded-[3px] shrink-0 shadow-inner"
  >
    <defs>
      <linearGradient id="umvgChipLive" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#fef08a" />
        <stop offset="48%" stopColor="#f59e0b" />
        <stop offset="100%" stopColor="#b45309" />
      </linearGradient>
    </defs>
    <rect width="28" height="20" rx="3" fill="url(#umvgChipLive)" stroke="#92400e" strokeWidth="0.6" />
    <path
      d="M9 0v20M19 0v20M0 7h9M19 7h9M0 13h9M19 13h9M9 10h10"
      stroke="#78350f"
      strokeOpacity="0.55"
      strokeWidth="0.9"
      fill="none"
    />
    <rect
      x="9.5"
      y="6.5"
      width="9"
      height="7"
      rx="1.2"
      stroke="#78350f"
      strokeOpacity="0.55"
      strokeWidth="0.8"
      fill="none"
    />
  </svg>
);

interface LibraryPvcCardPreviewProps {
  member: LibraryMember;
  settings: SchoolSettings;
  logoUrl?: string;
  photoUrl?: string;
  themeKey: PvcCardThemeKey;
  side: 'front' | 'back';
  className?: string;
}

export const LibraryPvcCardPreview: React.FC<LibraryPvcCardPreviewProps> = ({
  member,
  settings,
  logoUrl,
  photoUrl,
  themeKey,
  side,
  className = '',
}) => {
  const theme = resolveMemberPvcTheme(member, themeKey);
  const [qrUrl, setQrUrl] = useState('');
  const [logoFailed, setLogoFailed] = useState(false);
  const [photoFailed, setPhotoFailed] = useState(false);

  useEffect(() => {
    setPhotoFailed(false);
  }, [photoUrl]);

  useEffect(() => {
    let active = true;
    if (side === 'back') {
      generateMemberQrDataUrl(member, settings).then((url) => {
        if (active) setQrUrl(url);
      });
    }
    return () => {
      active = false;
    };
  }, [member, settings, side]);

  const staffIcardLogoUrl = useStaffIcardLogo();
  const isStaff = member.memberType === 'Staff';
  const effectiveLogoUrl = isStaff
    ? (staffIcardLogoUrl || DEFAULT_ICARD_LOGO)
    : (logoUrl || DEFAULT_ICARD_LOGO);
  const isShikshaVibhagLogo =
    effectiveLogoUrl === DEFAULT_ICARD_LOGO || effectiveLogoUrl.includes('shiksha_vibhag_logo');
  const showLogo = Boolean(effectiveLogoUrl && !logoFailed);
  const showPhoto = Boolean(photoUrl && !photoFailed);
  const initials = getInitials(member.name);

  useEffect(() => {
    setLogoFailed(false);
  }, [effectiveLogoUrl]);

  if (side === 'back') {
    return (
      <div
        className={`relative w-full min-h-[232px] rounded-[14px] overflow-hidden select-none shadow-[0_14px_30px_-10px_rgba(15,23,42,0.45)] flex flex-col ${className}`}
        style={{
          background: theme.bodyGradient,
          border: `1.5px solid ${theme.borderColor}`,
        }}
      >
        {/* PVC glossy light sheen */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-10"
          style={{
            background:
              'linear-gradient(125deg, rgba(255,255,255,0.42) 0%, rgba(255,255,255,0.06) 34%, transparent 55%, rgba(255,255,255,0.18) 100%)',
          }}
        />
        {/* Decorative geometric orb */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-10 -bottom-12 w-36 h-36 rounded-full"
          style={{ background: theme.backOrbColor }}
        />

        {/* Magnetic/Smart stripe band */}
        <div
          className="relative px-3 py-2 flex items-center justify-between gap-2 text-white shrink-0"
          style={{ background: theme.magStripeGradient }}
        >
          <span className="flex items-center gap-1.5 text-[9px] sm:text-[9.5px] font-bold tracking-wide min-w-0 truncate">
            {isStaff && (
              <span
                className={`w-4 h-4 rounded-full bg-white p-[1px] inline-flex items-center justify-center shrink-0 overflow-hidden ${
                  isShikshaVibhagLogo ? 'border border-[#0C7D3E]' : ''
                }`}
              >
                <img
                  src={effectiveLogoUrl}
                  alt="Shiksha Vibhag Bihar Logo"
                  decoding="sync"
                  data-pdf-logo-overlay="1"
                  data-pdf-logo-ring={isShikshaVibhagLogo ? '#0C7D3E' : undefined}
                  className="w-full h-full object-contain rounded-full"
                />
              </span>
            )}
            <span className="truncate">पुस्तकालय नियम एवं शर्तें · Library Rules</span>
          </span>
          <span className="text-[8.5px] sm:text-[9px] font-mono tabular-nums text-amber-200 font-semibold shrink-0">
            {member.memberCode}
          </span>
        </div>

        <div className="h-[3px] shrink-0" style={{ background: theme.ribbonGradient }} />

        {/* Body */}
        <div className="relative flex-1 px-3 py-2.5 flex items-start gap-2.5">
          <div className="flex-1 flex flex-col justify-between gap-2 min-w-0 text-[8.2px] sm:text-[8.8px] text-slate-800 leading-[1.3]">
            <ol className="list-decimal pl-3.5 space-y-0.5 font-medium">
              <li>यह कार्ड अहस्तांतरणीय (Non-Transferable) है।</li>
              <li>पुस्तकें निर्धारित तिथि तक लौटाएँ, अन्यथा विलंब शुल्क देय होगा।</li>
              <li>कार्ड गुम होने पर तुरंत पुस्तकालय अध्यक्ष को सूचित करें।</li>
              <li>TC / बोर्ड परीक्षा से पूर्व No-Dues हेतु कार्ड अनिवार्य है।</li>
            </ol>

            <div className="grid grid-cols-2 gap-1.5 pt-1.5 border-t border-slate-300/70 text-[8px]">
              <div>
                <div className="text-slate-500">Session · सत्र</div>
                <div className="font-bold text-slate-900 tabular-nums">{member.session || '2026-27'}</div>
              </div>
              <div>
                <div className="text-slate-500">Max Books · सीमा</div>
                <div className="font-bold text-slate-900 tabular-nums">{member.maxBooksAllowed} पुस्तकें</div>
              </div>
            </div>

            <div className="flex items-end justify-between gap-2 pt-0.5">
              <div className="text-[7.2px] text-slate-600 text-center flex-1 min-w-0">
                <div className="h-5 border-b border-dashed border-slate-400" />
                <span className="font-semibold block truncate">धारक का हस्ताक्षर</span>
              </div>
              <div className="text-[7.2px] text-center flex-1 min-w-0" style={{ color: theme.accentDeep }}>
                <div className="h-5 border-b border-dashed border-slate-400 flex items-end justify-center gap-1 overflow-hidden">
                  {settings.principalSignatureUrl && (
                    <img
                      src={settings.principalSignatureUrl}
                      alt="Principal Signature"
                      className="max-h-5 max-w-[66px] object-contain"
                    />
                  )}
                </div>
                <span className="font-bold block truncate">Librarian / Principal</span>
              </div>
            </div>
          </div>

          {/* QR Code & Stamp */}
          <div className="w-[74px] sm:w-[78px] shrink-0 flex flex-col items-center gap-1">
            <div
              className="w-[70px] h-[70px] sm:w-[74px] sm:h-[74px] rounded-lg bg-white p-1 flex items-center justify-center shadow-sm"
              style={{ border: `1.5px solid ${theme.accentColor}` }}
            >
              {qrUrl ? (
                <img
                  src={qrUrl}
                  alt={`QR ${member.memberCode}`}
                  className="w-full h-full object-contain"
                />
              ) : (
                <span className="text-[7px] font-mono text-slate-400 text-center">QR</span>
              )}
            </div>
            <div className="text-[7px] text-center text-slate-600 font-semibold leading-tight">
              Scan for Verify
            </div>
            {settings.principalStampUrl && (
              <img
                src={settings.principalStampUrl}
                alt="School Seal"
                className="w-10 h-10 object-contain opacity-90"
              />
            )}
          </div>
        </div>

        {/* Footer Address */}
        <div
          className="relative px-3 py-1.5 text-center text-white shrink-0"
          style={{ background: theme.footerGradient }}
        >
          <div className="text-[7.6px] font-semibold truncate">
            {settings.address || 'Gangauli, Simri, Buxar, Bihar'}
            {settings.phone ? ` · Ph: ${settings.phone}` : ''}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      className={`relative w-full min-h-[232px] rounded-[14px] overflow-hidden select-none shadow-[0_14px_30px_-10px_rgba(15,23,42,0.45)] flex flex-col ${className}`}
      style={{
        background: theme.bodyGradient,
        border: `1.5px solid ${theme.borderColor}`,
      }}
    >
      {/* PVC glossy light sheen */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-10"
        style={{
          background:
            'linear-gradient(120deg, rgba(255,255,255,0.44) 0%, rgba(255,255,255,0.08) 32%, transparent 52%, rgba(255,255,255,0.16) 100%)',
        }}
      />
      {/* Subtle color orb inside card */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -left-8 bottom-4 w-28 h-28 rounded-full"
        style={{ background: theme.backOrbColor }}
      />

      {/* Colorful Top Header */}
      <div
        className="relative px-3 py-2 flex items-center gap-2 text-white shrink-0"
        style={{ background: theme.headerGradient }}
      >
        <div
          className="w-9 h-9 rounded-full bg-white p-0.5 flex items-center justify-center shrink-0 shadow-sm overflow-hidden"
          style={{ boxShadow: `0 0 0 2px ${theme.ringColor}` }}
        >
          {showLogo ? (
            <img
              src={effectiveLogoUrl}
              alt={isStaff ? 'Shiksha Vibhag Bihar Official Logo' : 'School Logo'}
              decoding="sync"
              data-pdf-logo-overlay="1"
              data-pdf-logo-ring={isShikshaVibhagLogo ? '#0C7D3E' : undefined}
              onError={() => setLogoFailed(true)}
              className="w-full h-full object-contain rounded-full"
            />
          ) : (
            <BookOpen className="w-5 h-5" style={{ color: theme.accentColor }} />
          )}
        </div>
        <div className="min-w-0 flex-1 text-center leading-tight">
          <div className="text-[11px] sm:text-[11.5px] font-extrabold tracking-tight truncate drop-shadow-sm">
            {settings.schoolNameHi || 'उच्च माध्यमिक विद्यालय गंगौली, सिमरी'}
          </div>
          <div className="text-[7.2px] sm:text-[7.6px] font-semibold tracking-wide text-white/95 truncate">
            {settings.schoolNameEn || 'UCHCH MADHYAMIK VIDYALAYA GANGAULI SIMRI BUXAR'}
          </div>
          <div className="text-[6.6px] sm:text-[6.8px] text-amber-200 font-medium truncate">
            {settings.udiseCode ? `UDISE: ${settings.udiseCode} · ` : ''}Bihar School Library · पुस्तकालय विभाग
          </div>
        </div>
        <SmartChipIcon />
      </div>

      {/* Metallic Foil Ribbon */}
      <div
        className="relative z-[1] px-3 py-1 flex items-center justify-between gap-2 text-[7px] sm:text-[7.8px] font-extrabold tracking-wide shrink-0"
        style={{ background: theme.ribbonGradient, color: theme.ribbonText }}
      >
        <span className="truncate">
          {isStaff
            ? 'FACULTY / STAFF LIBRARY CARD · शिक्षक पुस्तकालय कार्ड'
            : 'STUDENT LIBRARY CARD · छात्र पुस्तकालय पहचान-पत्र'}
        </span>
        <span className="font-mono tabular-nums shrink-0">{member.session || '2026-27'}</span>
      </div>

      {/* Main Content */}
      <div className="relative z-[1] flex-1 px-3 py-3 flex items-center gap-3">
        {/* Member Photo / Initials Frame */}
        <div className="flex flex-col items-center gap-1 shrink-0">
          {showPhoto ? (
            <div className="h-[74px] sm:h-[80px] flex items-center justify-center">
              <div
                className="inline-flex rounded-lg overflow-hidden shadow-md bg-white"
                style={{
                  border: `2px solid ${theme.accentColor}`,
                  boxShadow: `0 0 0 1.5px ${theme.ringColor}`,
                }}
              >
                <img
                  src={photoUrl}
                  alt={member.name}
                  onError={() => setPhotoFailed(true)}
                  className="block w-auto h-auto max-w-[70px] sm:max-w-[74px] max-h-[70px] sm:max-h-[76px]"
                />
              </div>
            </div>
          ) : (
            <div
              className="w-[62px] h-[74px] sm:w-[66px] sm:h-[80px] rounded-lg overflow-hidden shadow-md flex items-center justify-center text-white font-extrabold text-xl"
              style={{
                background: theme.avatarGradient,
                border: `2px solid ${theme.accentColor}`,
                boxShadow: `0 0 0 1.5px ${theme.ringColor}`,
              }}
            >
              <span className="tracking-wider drop-shadow-sm">{initials}</span>
            </div>
          )}
          <div
            className="text-[7px] font-extrabold tracking-wider uppercase"
            style={{ color: theme.accentDeep }}
          >
            {isStaff ? 'STAFF' : 'STUDENT'}
          </div>
        </div>

        {/* Details */}
        <div className="flex-1 min-w-0 space-y-[2.5px] text-[8.8px] leading-[1.28] text-slate-900">
          <div
            className="text-[12px] font-extrabold leading-tight truncate"
            style={{ color: theme.accentDeep }}
          >
            {member.name}
          </div>
          <div className="font-mono text-[8.8px] font-bold tabular-nums" style={{ color: theme.accentColor }}>
            ID: {member.memberCode}
          </div>

          {!isStaff && member.fatherName && (
            <div className="truncate">
              <span className="text-slate-500 font-semibold">Father: </span>
              <span className="font-semibold">{member.fatherName}</span>
            </div>
          )}

          <div className="truncate">
            <span className="text-slate-500 font-semibold">
              {isStaff ? 'Post: ' : 'Class: '}
            </span>
            <span className="font-bold">
              {member.className}
              {!isStaff && member.stream ? ` (${member.stream})` : ''}
              {!isStaff && member.rollNo ? ` · Roll ${member.rollNo}` : ''}
            </span>
          </div>

          {isStaff && member.stream && (
            <div className="truncate">
              <span className="text-slate-500 font-semibold">Subject: </span>
              <span className="font-semibold">{member.stream}</span>
            </div>
          )}

          <div className="flex items-center gap-2 truncate text-[8.2px]">
            <span>
              <span className="text-slate-500 font-semibold">Limit: </span>
              <span className="font-bold tabular-nums">{member.maxBooksAllowed} Books</span>
            </span>
            {member.phone && (
              <span className="truncate">
                <span className="text-slate-500">· </span>
                <span className="font-semibold tabular-nums">{member.phone}</span>
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Bottom Barcode Strip */}
      <div
        className="relative px-3 py-1 flex items-center justify-between gap-2 shrink-0"
        style={{ background: theme.footerGradient }}
      >
        <div className="flex-1 bg-white rounded-[5px] px-1.5 py-[2px] flex items-center justify-center overflow-hidden shadow-inner">
          {(() => {
            const svgBarcodeUrl = renderBarcodeSvgDataUrl(member.memberCode, 7);
            return svgBarcodeUrl ? (
              <img
                src={svgBarcodeUrl}
                alt={`Barcode ${member.memberCode}`}
                className="max-h-[30px] max-w-full w-auto object-contain block"
              />
            ) : (
              <LibraryBarcodeTag
                value={member.memberCode}
                heightMm={7}
                scale={1.5}
                includeText={true}
                className="max-h-[30px] w-auto"
              />
            );
          })()}
        </div>
        <div className="shrink-0 text-right leading-tight text-white">
          <div className="text-[7px] text-amber-200 font-semibold">Status</div>
          <div className="text-[8.5px] font-extrabold">{member.status}</div>
        </div>
      </div>
    </div>
  );
};

interface LibraryPvcCardModalProps {
  member: LibraryMember;
  settings: SchoolSettings;
  logoUrl?: string;
  photoUrl?: string;
  initialThemeKey: PvcCardThemeKey;
  onClose: () => void;
  onUpdateMemberPhoto: (memberId: string, photoDataUrl: string) => void;
  onThemeChange: (next: PvcCardThemeKey) => void;
}

function compressImageToDataUrl(file: File, maxSize = 220): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read file.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image file.'));
      img.onload = () => {
        const scale = Math.min(1, maxSize / Math.max(img.width, img.height));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas unavailable.'));
          return;
        }
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, w, h);
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL('image/jpeg', 0.82));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export const LibraryPvcCardModal: React.FC<LibraryPvcCardModalProps> = ({
  member,
  settings,
  logoUrl,
  photoUrl,
  initialThemeKey,
  onClose,
  onUpdateMemberPhoto,
  onThemeChange,
}) => {
  const [themeKey, setThemeKey] = useState<PvcCardThemeKey>(initialThemeKey);
  const [viewMode, setViewMode] = useState<'both' | 'flip'>('both');
  const [flipSide, setFlipSide] = useState<'front' | 'back'>('front');
  const [includeBackPrint, setIncludeBackPrint] = useState(true);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [printBusy, setPrintBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setPhotoBusy(true);
    setMsg(null);
    try {
      const dataUrl = await compressImageToDataUrl(file, 220);
      onUpdateMemberPhoto(member.id, dataUrl);
      setMsg('Photo updated on PVC card.');
    } catch {
      setMsg('Could not process this image file.');
    } finally {
      setPhotoBusy(false);
      e.target.value = '';
    }
  };

  const handlePrintNow = async () => {
    setPrintBusy(true);
    await printLibraryPvcCards([member], settings, {
      logoUrl,
      themeKey,
      includeBack: includeBackPrint,
      resolvePhotoUrl: () => photoUrl || member.photoDataUrl || '',
    });
    setPrintBusy(false);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-sm p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={`PVC Library Card Preview — ${member.name}`}
    >
      <div
        className="w-full max-w-4xl bg-white rounded-2xl shadow-2xl border border-[#E5E0D8] overflow-hidden max-h-[92vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-[#E5E0D8] bg-[#FBF9F5] flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h3 className="text-base font-bold text-[#1E3A8A] flex items-center gap-2 truncate">
              <CreditCard className="w-5 h-5 shrink-0" />
              <span className="truncate">
                PVC Library Card Studio · {member.name}
              </span>
            </h3>
            <p className="text-xs text-[#57534E] truncate">
              {member.memberType} · {member.memberCode} · CR80 Standard PVC Size (85.6mm × 54mm)
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-2 rounded-lg text-[#57534E] hover:bg-[#EFEAE0] hover:text-[#1C1917]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Controls */}
        <div className="px-5 py-3 border-b border-[#E5E0D8] bg-white flex flex-wrap items-center justify-between gap-3">
          {/* Theme swatches */}
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold text-[#44403C] flex items-center gap-1">
              <Sparkles className="w-3.5 h-3.5 text-[#D97706]" />
              Color Theme:
            </span>
            {PVC_THEME_OPTIONS.map((opt) => {
              const active = themeKey === opt.key;
              const swatch =
                opt.key === 'auto'
                  ? 'linear-gradient(135deg, #1d4ed8 0%, #1d4ed8 49%, #9f1239 51%, #9f1239 100%)'
                  : PVC_THEME_PRESETS[opt.key].swatchColor;
              return (
                <button
                  key={opt.key}
                  type="button"
                  onClick={() => {
                    setThemeKey(opt.key);
                    onThemeChange(opt.key);
                  }}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold border transition-colors whitespace-nowrap ${
                    active
                      ? 'border-[#1E3A8A] bg-[#EFF6FF] text-[#1E3A8A]'
                      : 'border-[#D6CEBE] bg-white text-[#44403C] hover:bg-[#F5F0E6]'
                  }`}
                >
                  <span
                    className="w-3 h-3 rounded-full shrink-0 border border-black/15"
                    style={{ background: swatch }}
                  />
                  <span>{opt.key === 'auto' ? 'Auto' : opt.labelEn.split(' ')[0]}</span>
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setViewMode((m) => (m === 'both' ? 'flip' : 'both'))}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold border border-[#D6CEBE] bg-[#FBF9F5] text-[#44403C] hover:bg-[#EFEAE0] whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>{viewMode === 'both' ? 'Single Flip View' : 'Front + Back View'}</span>
            </button>

            <label className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold border border-[#BFDBFE] bg-[#EFF6FF] text-[#1E3A8A] hover:bg-[#DBEAFE] cursor-pointer whitespace-nowrap">
              <Upload className="w-3.5 h-3.5" />
              <span>{photoBusy ? 'Uploading...' : photoUrl ? 'Change Photo' : 'Add Photo'}</span>
              <input
                type="file"
                accept="image/*"
                onChange={handlePhotoUpload}
                className="hidden"
              />
            </label>
          </div>
        </div>

        {/* Live PVC Preview Stage */}
        <div className="flex-1 overflow-y-auto p-5 sm:p-7 bg-[radial-gradient(circle_at_top,#e2e8f0_0%,#f8fafc_60%,#f1f5f9_100%)]">
          {msg && (
            <div className="mb-4 text-center text-xs font-semibold text-[#15803D] bg-[#F0FDF4] border border-[#BBF7D0] rounded-lg px-3 py-1.5">
              {msg}
            </div>
          )}

          {viewMode === 'both' ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-start">
              <div className="space-y-2">
                <div className="text-center text-[11px] font-bold text-slate-600">
                  FRONT SIDE · अगला भाग
                </div>
                <div className="max-w-[400px] mx-auto">
                  <LibraryPvcCardPreview
                    member={member}
                    settings={settings}
                    logoUrl={logoUrl}
                    photoUrl={photoUrl}
                    themeKey={themeKey}
                    side="front"
                  />
                </div>
              </div>
              <div className="space-y-2">
                <div className="text-center text-[11px] font-bold text-slate-600">
                  BACK SIDE · पिछला भाग (QR + नियम)
                </div>
                <div className="max-w-[400px] mx-auto">
                  <LibraryPvcCardPreview
                    member={member}
                    settings={settings}
                    logoUrl={logoUrl}
                    photoUrl={photoUrl}
                    themeKey={themeKey}
                    side="back"
                  />
                </div>
              </div>
            </div>
          ) : (
            <div className="flex flex-col items-center gap-4">
              <div className="w-full max-w-[430px]">
                <LibraryPvcCardPreview
                  member={member}
                  settings={settings}
                  logoUrl={logoUrl}
                  photoUrl={photoUrl}
                  themeKey={themeKey}
                  side={flipSide}
                />
              </div>
              <button
                type="button"
                onClick={() => setFlipSide((s) => (s === 'front' ? 'back' : 'front'))}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold text-white bg-[#1E3A8A] hover:bg-[#172554]"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>
                  {flipSide === 'front' ? 'Flip to Back Side · पिछला भाग देखें' : 'Flip to Front Side · अगला भाग देखें'}
                </span>
              </button>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="px-5 py-3.5 border-t border-[#E5E0D8] bg-[#FBF9F5] flex flex-wrap items-center justify-between gap-3">
          <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#44403C] cursor-pointer">
            <input
              type="checkbox"
              checked={includeBackPrint}
              onChange={(e) => setIncludeBackPrint(e.target.checked)}
              className="rounded"
            />
            <span>Include Back Side (QR + Library Rules) when printing</span>
          </label>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-2 text-xs font-semibold text-[#44403C] border border-[#D6CEBE] rounded-lg bg-white hover:bg-[#F5F0E6]"
            >
              Close
            </button>
            <button
              type="button"
              disabled={printBusy}
              onClick={handlePrintNow}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#1E3A8A] rounded-lg hover:bg-[#172554] disabled:opacity-60"
            >
              <Printer className="w-4 h-4" />
              <span>{printBusy ? 'Preparing PVC Print...' : 'Print PVC Card (Color Exact)'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export interface PrintPvcCardsOptions {
  logoUrl?: string;
  themeKey?: PvcCardThemeKey;
  includeBack?: boolean;
  resolvePhotoUrl?: (member: LibraryMember) => string;
}

/**
 * Prints vivid CR80 (85.6mm x 54mm) colorful PVC Library Member Cards with
 * scannable Code-128 Barcode (front) & QR Code (back), cut guides, and
 * print-color-adjust: exact so gradients print crisply.
 */
export async function printLibraryPvcCards(
  targetMembers: LibraryMember[],
  settings: SchoolSettings,
  options: PrintPvcCardsOptions = {}
): Promise<void> {
  if (targetMembers.length === 0) return;

  const {
    logoUrl = '',
    themeKey = 'emerald',
    includeBack = true,
    resolvePhotoUrl,
  } = options;

  const safeSchoolHi = escapeHtml(settings.schoolNameHi || 'उच्च माध्यमिक विद्यालय गंगौली, सिमरी');
  const safeSchoolEn = escapeHtml(
    settings.schoolNameEn || 'UCHCH MADHYAMIK VIDYALAYA GANGAULI SIMRI BUXAR'
  );
  const safeAddress = escapeHtml(settings.address || 'Gangauli, Simri, Buxar, Bihar');
  const safePhone = escapeHtml(settings.phone || '');
  const safeUdise = escapeHtml(settings.udiseCode || '');

  const qrUrls = includeBack
    ? await Promise.all(targetMembers.map((m) => generateMemberQrDataUrl(m, settings)))
    : [];

  const cardsHtml = targetMembers
    .map((m, idx) => {
      const theme = resolveMemberPvcTheme(m, themeKey);
      const isStaff = m.memberType === 'Staff';
      const barcodeUrl = renderBarcodeSvgDataUrl(m.memberCode, 7);
      const qrUrl = qrUrls[idx] || '';
      const photoUrl = resolvePhotoUrl ? resolvePhotoUrl(m) : m.photoDataUrl || '';
      const initials = escapeHtml(getInitials(m.name));

      const resolveAbsoluteUrl = (u: string) =>
        u && u.startsWith('/') && typeof window !== 'undefined'
          ? `${window.location.origin}${u}`
          : u;

      const effectiveLogoUrl = resolveAbsoluteUrl(
        isStaff ? DEFAULT_ICARD_LOGO : (logoUrl || DEFAULT_ICARD_LOGO)
      );
      const staffYellowLogoAbs = resolveAbsoluteUrl(DEFAULT_ICARD_LOGO);

      const logoBlock = effectiveLogoUrl
        ? `<img src="${escapeHtml(effectiveLogoUrl)}" class="logo-img" alt="${isStaff ? 'Shiksha Vibhag Bihar Logo' : 'Logo'}" />`
        : `<span class="logo-fallback" style="color:${theme.accentColor};">★</span>`;

      const photoBlock = photoUrl
        ? `<img src="${escapeHtml(photoUrl)}" class="photo-img" alt="Photo" />`
        : `<div class="photo-fallback" style="background:${theme.avatarGradient};">${initials}</div>`;

      const sigBlock = settings.principalSignatureUrl
        ? `<img src="${escapeHtml(settings.principalSignatureUrl)}" class="sig-img" alt="Sign" />`
        : '';

      const stampBlock = settings.principalStampUrl
        ? `<img src="${escapeHtml(settings.principalStampUrl)}" class="stamp-img" alt="Seal" />`
        : '';

      const frontCard = `<div class="pvc-wrap">
        <div class="pvc-card" style="background:${theme.bodyGradient};border-color:${theme.borderColor};">
          <div class="sheen"></div>
          <div class="orb" style="background:${theme.backOrbColor};left:-8mm;bottom:4mm;"></div>
          <div class="pvc-hdr" style="background:${theme.headerGradient};">
            <div class="logo-ring" style="box-shadow:0 0 0 1.4pt ${theme.ringColor};">${logoBlock}</div>
            <div class="hdr-txt">
              <div class="sch-hi">${safeSchoolHi}</div>
              <div class="sch-en">${safeSchoolEn}</div>
              <div class="sch-sub">${safeUdise ? `UDISE: ${safeUdise} · ` : ''}Bihar School Library · पुस्तकालय विभाग</div>
            </div>
            <div class="chip-box">${SMART_CHIP_SVG}</div>
          </div>
          <div class="pvc-ribbon" style="background:${theme.ribbonGradient};color:${theme.ribbonText};">
            <span>${isStaff ? 'FACULTY / STAFF LIBRARY CARD · शिक्षक पुस्तकालय कार्ड' : 'STUDENT LIBRARY CARD · छात्र पुस्तकालय पहचान-पत्र'}</span>
            <span class="mono">${escapeHtml(m.session || '2026-27')}</span>
          </div>
          <div class="pvc-body">
            <div class="photo-col">
              <div class="photo-frame" style="border-color:${theme.accentColor};box-shadow:0 0 0 1pt ${theme.ringColor};">${photoBlock}</div>
              <div class="role-tag" style="color:${theme.accentDeep};">${isStaff ? 'STAFF' : 'STUDENT'}</div>
            </div>
            <div class="info-col">
              <div class="mem-name" style="color:${theme.accentDeep};">${escapeHtml(m.name)}</div>
              <div class="mem-id mono" style="color:${theme.accentColor};">ID: ${escapeHtml(m.memberCode)}</div>
              ${!isStaff && m.fatherName ? `<div class="row"><span class="lbl">Father:</span> ${escapeHtml(m.fatherName)}</div>` : ''}
              <div class="row"><span class="lbl">${isStaff ? 'Post:' : 'Class:'}</span> <strong>${escapeHtml(m.className)}${!isStaff && m.stream ? ` (${escapeHtml(m.stream)})` : ''}${!isStaff && m.rollNo ? ` · Roll ${escapeHtml(m.rollNo)}` : ''}</strong></div>
              ${isStaff && m.stream ? `<div class="row"><span class="lbl">Subject:</span> ${escapeHtml(m.stream)}</div>` : ''}
              <div class="row"><span class="lbl">Limit:</span> <strong>${m.maxBooksAllowed} Books</strong>${m.phone ? ` · ${escapeHtml(m.phone)}` : ''}</div>
            </div>
          </div>
          <div class="pvc-ftr" style="background:${theme.footerGradient};">
            <div class="bc-box">
              ${barcodeUrl ? `<img src="${barcodeUrl}" class="bc-img" alt="Barcode" />` : `<span class="mono">${escapeHtml(m.memberCode)}</span>`}
            </div>
            <div class="status-box">
              <div class="st-lbl">Status</div>
              <div class="st-val">${escapeHtml(m.status)}</div>
            </div>
          </div>
        </div>
      </div>`;

      if (!includeBack) return frontCard;

      const backCard = `<div class="pvc-wrap">
        <div class="pvc-card" style="background:${theme.bodyGradient};border-color:${theme.borderColor};">
          <div class="sheen"></div>
          <div class="orb" style="background:${theme.backOrbColor};right:-8mm;bottom:-10mm;"></div>
          <div class="mag-hdr" style="background:${theme.magStripeGradient};">
            <span style="display:inline-flex;align-items:center;gap:1.5mm;">
              ${isStaff ? `<span style="width:4.2mm;height:4.2mm;border-radius:999px;background:#fff;border:0.25mm solid #0C7D3E;padding:0.2mm;display:inline-flex;align-items:center;justify-content:center;overflow:hidden;flex-shrink:0;"><img src="${escapeHtml(staffYellowLogoAbs)}" style="width:100%;height:100%;object-fit:contain;border-radius:999px;" alt="Shiksha Vibhag" /></span>` : ''}
              <span>पुस्तकालय नियम एवं शर्तें · Library Rules</span>
            </span>
            <span class="mono" style="color:#fde68a;">${escapeHtml(m.memberCode)}</span>
          </div>
          <div class="thin-ribbon" style="background:${theme.ribbonGradient};"></div>
          <div class="back-body">
            <div class="back-left">
              <ol class="rules">
                <li>यह कार्ड अहस्तांतरणीय (Non-Transferable) है।</li>
                <li>पुस्तकें निर्धारित तिथि तक लौटाएँ, अन्यथा विलंब शुल्क देय होगा।</li>
                <li>कार्ड गुम होने पर तुरंत पुस्तकालय अध्यक्ष को सूचित करें।</li>
                <li>TC / बोर्ड परीक्षा से पूर्व No-Dues हेतु कार्ड अनिवार्य है।</li>
              </ol>
              <div class="meta-grid">
                <div><span class="m-lbl">Session</span><br/><strong>${escapeHtml(m.session || '2026-27')}</strong></div>
                <div><span class="m-lbl">Max Books</span><br/><strong>${m.maxBooksAllowed} पुस्तकें</strong></div>
              </div>
              <div class="sig-row">
                <div class="sig-slot"><div class="sig-line"></div><span>धारक का हस्ताक्षर</span></div>
                <div class="sig-slot" style="color:${theme.accentDeep};"><div class="sig-line">${sigBlock}</div><span><strong>Librarian / Principal</strong></span></div>
              </div>
            </div>
            <div class="back-right">
              <div class="qr-box" style="border-color:${theme.accentColor};">
                ${qrUrl ? `<img src="${qrUrl}" class="qr-img" alt="QR" />` : `<span class="mono">QR</span>`}
              </div>
              <div class="qr-cap">Scan to Verify</div>
              ${stampBlock}
            </div>
          </div>
          <div class="back-ftr" style="background:${theme.footerGradient};">
            ${safeAddress}${safePhone ? ` · Ph: ${safePhone}` : ''}
          </div>
        </div>
      </div>`;

      return `<div class="pair-row">${frontCard}${backCard}</div>`;
    })
    .join('');

  const bodyHtml = `<div class="sheet-note">
    CR80 PVC Library Member Cards (${targetMembers.length}) — Cut along dashed border (85.6mm × 54mm). Enable "Background Graphics" in print dialog for full color.
  </div>
  <div class="${includeBack ? 'pairs' : 'grid'}">${cardsHtml}</div>`;

  const extraCss = `
    .sheet-note {
      font-size: 9px;
      color: #475569;
      text-align: center;
      margin-bottom: 6mm;
      border-bottom: 1px dashed #cbd5e1;
      padding-bottom: 3mm;
    }
    .grid {
      display: grid;
      grid-template-columns: repeat(2, 85.6mm);
      gap: 6mm;
      justify-content: center;
    }
    .pairs {
      display: flex;
      flex-direction: column;
      gap: 5.5mm;
      align-items: center;
    }
    .pair-row {
      display: flex;
      flex-direction: row;
      gap: 5mm;
      page-break-inside: avoid;
      break-inside: avoid;
    }
    .pvc-wrap {
      padding: 1.5mm;
      border: 0.4pt dashed #94a3b8;
      border-radius: 4mm;
      page-break-inside: avoid;
      break-inside: avoid;
      background: #ffffff;
    }
    .pvc-card {
      position: relative;
      width: 85.6mm;
      height: 54mm;
      border: 1.2pt solid #1d4ed8;
      border-radius: 3.18mm;
      overflow: hidden;
      display: flex;
      flex-direction: column;
      font-family: "Noto Sans Devanagari", "Segoe UI", Arial, sans-serif;
    }
    .sheen {
      position: absolute;
      inset: 0;
      pointer-events: none;
      background: linear-gradient(125deg, rgba(255,255,255,0.34) 0%, rgba(255,255,255,0.04) 34%, transparent 55%, rgba(255,255,255,0.14) 100%);
      z-index: 2;
    }
    .orb {
      position: absolute;
      width: 24mm;
      height: 24mm;
      border-radius: 999px;
      pointer-events: none;
    }
    .pvc-hdr {
      position: relative;
      display: flex;
      align-items: center;
      gap: 2mm;
      padding: 2mm 2.5mm;
      color: #ffffff;
    }
    .logo-ring {
      width: 8.5mm;
      height: 8.5mm;
      border-radius: 999px;
      background: #ffffff;
      display: flex;
      align-items: center;
      justify-content: center;
      overflow: hidden;
      flex-shrink: 0;
      padding: 0.5mm;
    }
    .logo-img { width: 100%; height: 100%; object-fit: contain; border-radius: 999px; }
    .logo-fallback { font-size: 10pt; font-weight: 900; }
    .hdr-txt { flex: 1; min-width: 0; text-align: center; line-height: 1.15; }
    .sch-hi { font-size: 7.4pt; font-weight: 800; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .sch-en { font-size: 5.1pt; font-weight: 700; opacity: 0.95; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .sch-sub { font-size: 4.6pt; color: #fde68a; font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .chip-box { flex-shrink: 0; }
    .pvc-ribbon {
      position: relative;
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 0.8mm 2.5mm;
      font-size: 5pt;
      font-weight: 800;
      letter-spacing: 0.15px;
    }
    .pvc-body {
      position: relative;
      flex: 1;
      display: flex;
      align-items: center;
      gap: 2.5mm;
      padding: 1.5mm 2.5mm;
      min-height: 0;
      overflow: hidden;
    }
    .photo-col { display: flex; flex-direction: column; align-items: center; gap: 0.6mm; flex-shrink: 0; }
    .photo-frame {
      width: 14.5mm;
      height: 17.5mm;
      border-radius: 1.8mm;
      border: 1.1pt solid #1d4ed8;
      overflow: hidden;
      background: #ffffff;
      display: flex;
      align-items: center;
      justify-content: center;
    }
    .photo-img { width: 100%; height: 100%; object-fit: contain; object-position: center; background: #ffffff; padding: 0.4mm; box-sizing: border-box; }
    .photo-fallback {
      width: 100%;
      height: 100%;
      display: flex;
      align-items: center;
      justify-content: center;
      color: #ffffff;
      font-weight: 800;
      font-size: 11pt;
      letter-spacing: 0.5px;
    }
    .role-tag { font-size: 4.8pt; font-weight: 800; letter-spacing: 0.4px; }
    .info-col { flex: 1; min-width: 0; line-height: 1.28; font-size: 6.1pt; color: #0f172a; }
    .mem-name { font-size: 8.1pt; font-weight: 800; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .mem-id { font-size: 6.1pt; font-weight: 800; margin-bottom: 0.5mm; }
    .row { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .lbl { color: #475569; font-weight: 600; }
    .mono { font-family: "Courier New", monospace; font-variant-numeric: tabular-nums; }
    .pvc-ftr {
      position: relative;
      display: flex;
      align-items: center;
      gap: 2mm;
      padding: 1.2mm 2.5mm;
    }
    .bc-box {
      flex: 1;
      background: #ffffff;
      border-radius: 1.2mm;
      padding: 0.6mm 1.5mm;
      display: flex;
      align-items: center;
      justify-content: center;
      overflow: hidden;
    }
    .bc-img { max-width: 100%; height: 7.4mm; object-fit: contain; display: block; }
    .status-box { color: #ffffff; text-align: right; line-height: 1.1; flex-shrink: 0; }
    .st-lbl { font-size: 4.4pt; color: #fde68a; font-weight: 600; }
    .st-val { font-size: 5.8pt; font-weight: 800; }
    .mag-hdr {
      position: relative;
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 1.9mm 2.6mm;
      color: #ffffff;
      font-size: 6.1pt;
      font-weight: 800;
    }
    .thin-ribbon { height: 0.9mm; flex-shrink: 0; }
    .back-body {
      position: relative;
      flex: 1;
      display: flex;
      gap: 2mm;
      padding: 1.5mm 2.5mm 1mm;
      min-height: 0;
      overflow: hidden;
    }
    .back-left { flex: 1; display: flex; flex-direction: column; justify-content: space-between; min-width: 0; }
    .rules { margin: 0; padding-left: 3.1mm; font-size: 4.85pt; line-height: 1.24; color: #1e293b; font-weight: 600; }
    .rules li { margin-bottom: 0.25mm; }
    .meta-grid { display: flex; gap: 4mm; border-top: 0.4pt solid #cbd5e1; padding-top: 0.8mm; font-size: 5.1pt; color: #0f172a; }
    .m-lbl { font-size: 4.3pt; color: #64748b; }
    .sig-row { display: flex; justify-content: space-between; gap: 2mm; margin-top: 0.6mm; }
    .sig-slot { flex: 1; text-align: center; font-size: 4.5pt; color: #475569; }
    .sig-line { height: 4.2mm; border-bottom: 0.5pt dashed #64748b; display: flex; align-items: flex-end; justify-content: center; overflow: hidden; }
    .sig-img { max-height: 4mm; max-width: 17mm; object-fit: contain; }
    .back-right { width: 18.5mm; display: flex; flex-direction: column; align-items: center; justify-content: space-between; flex-shrink: 0; }
    .qr-box { width: 17.5mm; height: 17.5mm; background: #ffffff; border: 1.1pt solid #1d4ed8; border-radius: 1.6mm; padding: 0.6mm; display: flex; align-items: center; justify-content: center; }
    .qr-img { width: 100%; height: 100%; object-fit: contain; }
    .qr-cap { font-size: 4.3pt; font-weight: 700; color: #475569; text-align: center; }
    .stamp-img { width: 8.8mm; height: 8.8mm; object-fit: contain; opacity: 0.9; }
    .back-ftr {
      position: relative;
      padding: 1.2mm 2.5mm;
      color: #ffffff;
      text-align: center;
      font-size: 5pt;
      font-weight: 600;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    @media print {
      .sheet-note { display: none; }
      @page { size: A4 portrait; margin: 8mm; }
    }
  `;

  printLibraryHtml('Colorful PVC Library Member Cards', bodyHtml, extraCss);
}

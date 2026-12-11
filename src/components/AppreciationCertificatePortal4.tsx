import React, { useId, useState } from 'react';
import {
  Award,
  CheckCircle2,
  Lock,
  RotateCcw,
  Save,
  ShieldAlert,
  Trash2,
  Upload,
  UserCheck,
} from 'lucide-react';
import {
  AdmissionRecord,
  AppreciationCertificate,
  CertificateRecipientRole,
  CertificateThemeStyle,
  SchoolSettings,
  StaffMember,
} from '../types';
import { CERTIFICATE_ROLE_PRESETS } from '../data/certificateDefaults';
import { compressImageFile } from '../utils/imageCompress';

interface AppreciationCertificatePortalProps {
  settings: SchoolSettings;
  logoUrl: string;
  admissions: AdmissionRecord[];
  staffList: StaffMember[];
  certificates: AppreciationCertificate[];
  isAdmin: boolean;
  onSaveCertificate: (
    cert: Omit<AppreciationCertificate, 'id'> & { id?: string }
  ) => Promise<unknown>;
  onToggleCertificateApproval: (id: string, approved: boolean) => Promise<unknown>;
  onDeleteCertificate: (id: string) => Promise<unknown>;
  onRequestDownload: (
    documentTitle: string,
    isApprovedByAdmin: boolean,
    onApproved: () => void
  ) => void;
}

const ROLE_OPTIONS: Array<{
  role: CertificateRecipientRole;
  label: string;
  labelHi: string;
}> = [
  { role: 'Student', label: 'Student', labelHi: 'विद्यार्थी' },
  { role: 'Principal', label: 'Principal', labelHi: 'प्रधानाध्यापक' },
  { role: 'Teacher', label: 'Teacher', labelHi: 'शिक्षक' },
  { role: 'Clerk', label: 'Clerk', labelHi: 'लिपिक' },
];

const THEME_CONFIG: Record<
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
 * Renders layered die-struck metallic bevels, drop-shadow lift (उभार),
 * crisp circular Bihar Government legend, and inner embossed school emblem.
 */
function EmbossedGovtSeal3D({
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
          {/* Physical paper lift shadow (उभार) */}
          <filter id={`${uid}-lift`} x="-25%" y="-25%" width="150%" height="150%">
            <feDropShadow dx="1.8" dy="3.8" stdDeviation="2.8" floodColor="#1C1917" floodOpacity="0.34" />
          </filter>

          {/* Subtle inner embossing bevel for central crest */}
          <filter id={`${uid}-emboss`} x="-20%" y="-20%" width="140%" height="140%">
            <feDropShadow dx="0.8" dy="1.2" stdDeviation="0.6" floodColor="#451A03" floodOpacity="0.45" />
          </filter>

          {/* Bullion Gold 3D Bevel Gradient (top-left light to bottom-right shadow) */}
          <linearGradient id={`${uid}-goldBevel`} x1="12%" y1="8%" x2="88%" y2="92%">
            <stop offset="0%" stopColor="#FFFBEB" />
            <stop offset="18%" stopColor="#FDE68A" />
            <stop offset="46%" stopColor="#D97706" />
            <stop offset="76%" stopColor="#92400E" />
            <stop offset="100%" stopColor="#451A03" />
          </linearGradient>

          {/* Reverse Bevel for Inner Recessed Ring */}
          <linearGradient id={`${uid}-recessBevel`} x1="88%" y1="92%" x2="12%" y2="8%">
            <stop offset="0%" stopColor="#FEF3C7" />
            <stop offset="40%" stopColor="#B45309" />
            <stop offset="100%" stopColor="#451A03" />
          </linearGradient>

          {/* Raised Metallic Track Surface */}
          <radialGradient id={`${uid}-trackGold`} cx="35%" cy="28%" r="72%">
            <stop offset="0%" stopColor="#FFFBEB" />
            <stop offset="32%" stopColor="#FDE047" />
            <stop offset="68%" stopColor="#D97706" />
            <stop offset="100%" stopColor="#78350F" />
          </radialGradient>

          {/* High-Clarity Raised Inner Coin Plate */}
          <radialGradient id={`${uid}-innerPlate`} cx="36%" cy="30%" r="70%">
            <stop offset="0%" stopColor="#FFFFFF" />
            <stop offset="42%" stopColor="#FFFBEB" />
            <stop offset="78%" stopColor="#FEF3C7" />
            <stop offset="100%" stopColor="#F59E0B" />
          </radialGradient>

          {/* Dimensional Folded Ribbon Gradients */}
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

          {/* Circular Paths for Clear Government Typography */}
          <path
            id={`${uid}-topArc`}
            d={`M ${cx},${cy + 42.5} A 42.5,42.5 0 1,1 ${cx - 0.1},${cy + 42.5}`}
          />
          <path
            id={`${uid}-botArc`}
            d={`M ${cx},${cy - 46.5} A 46.5,46.5 0 1,0 ${cx + 0.1},${cy - 46.5}`}
          />
        </defs>

        {/* 3D Layered Satin Ribbons */}
        <g filter={`url(#${uid}-lift)`}>
          {/* Shadow folds tucked behind medallion */}
          <polygon points="58,108 46,160 63,147 76,160 78,108" fill={`url(#${uid}-ribbonL)`} />
          <polygon points="122,108 134,160 117,147 104,160 102,108" fill={`url(#${uid}-ribbonR)`} />
          {/* Gold Trim Edges on Ribbons */}
          <polyline
            points="59,114 49,153"
            fill="none"
            stroke="#FDE68A"
            strokeOpacity="0.55"
            strokeWidth="1.2"
          />
          <polyline
            points="121,114 131,153"
            fill="none"
            stroke="#FDE68A"
            strokeOpacity="0.55"
            strokeWidth="1.2"
          />
        </g>

        {/* Main 3D Raised Foil & Brass Seal Assembly */}
        <g filter={`url(#${uid}-lift)`}>
          {/* Base Depth Rim */}
          <polygon
            points={teethPoints.join(' ')}
            transform="translate(1.2, 2)"
            fill="#451A03"
            opacity="0.65"
          />

          {/* Die-Struck 64-Tooth Metallic Gold Burst */}
          <polygon
            points={teethPoints.join(' ')}
            fill={`url(#${uid}-goldBevel)`}
            stroke="#78350F"
            strokeWidth="1"
          />

          {/* Top-left metallic highlight edge */}
          <circle
            cx={cx}
            cy={cy}
            r="54.5"
            fill={`url(#${uid}-trackGold)`}
            stroke={`url(#${uid}-goldBevel)`}
            strokeWidth="3"
          />

          {/* Raised Specular Highlight Ring */}
          <circle
            cx={cx}
            cy={cy}
            r="52.2"
            fill="none"
            stroke="#FFFBEB"
            strokeOpacity="0.7"
            strokeWidth="1.1"
          />

          {/* Circular Government Text Track (Recessed Beveled Band) */}
          <circle
            cx={cx}
            cy={cy}
            r="50"
            fill="#FFFDF5"
            fillOpacity="0.88"
            stroke={`url(#${uid}-recessBevel)`}
            strokeWidth="1.8"
          />

          {/* Crisp Circular Government Legend — Top & Bottom */}
          <text
            fontSize="6.4"
            fontWeight="800"
            letterSpacing="0.8"
            fill="#1C1917"
            fontFamily="var(--font-sans)"
          >
            <textPath href={`#${uid}-topArc`} startOffset="50%" textAnchor="middle">
              GOVERNMENT OF BIHAR · EDUCATION DEPT.
            </textPath>
          </text>

          <text
            fontSize="5.9"
            fontWeight="800"
            letterSpacing="0.5"
            fill="#7C2D12"
            fontFamily="var(--font-sans)"
          >
            <textPath href={`#${uid}-botArc`} startOffset="50%" textAnchor="middle">
              UMV GANGAULI · SIMRI · BUXAR
            </textPath>
          </text>

          {/* 9 o'clock & 3 o'clock Embossed Stars */}
          <text x="46" y={cy + 2.5} textAnchor="middle" fontSize="6.5" fill="#92400E" fontWeight="900">
            ★
          </text>
          <text x="134" y={cy + 2.5} textAnchor="middle" fontSize="6.5" fill="#92400E" fontWeight="900">
            ★
          </text>

          {/* Raised Inner 3D Coin Medallion */}
          <circle
            cx={cx + 0.8}
            cy={cy + 1.2}
            r="35.5"
            fill="#451A03"
            opacity="0.32"
          />
          <circle
            cx={cx}
            cy={cy}
            r="35"
            fill={`url(#${uid}-innerPlate)`}
            stroke={`url(#${uid}-goldBevel)`}
            strokeWidth="2.6"
          />
          <circle
            cx={cx}
            cy={cy}
            r="31.5"
            fill="none"
            stroke="#92400E"
            strokeWidth="0.9"
            strokeDasharray="2 1.8"
          />

          {/* Embossed Hindi Government Header */}
          <text
            x={cx}
            y={cy - 17}
            textAnchor="middle"
            fontSize="6"
            fontWeight="700"
            fill="#7C2D12"
            fontFamily="var(--font-sans)"
          >
            बिहार सरकार · शिक्षा विभाग
          </text>

          {/* Central 3D Embossed Govt Emblem Crest (Pillar / Open Book / Laurel) */}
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
            <path
              d="M8.5 15 C5.5 13 4.5 9.5 6.5 6.5"
              fill="none"
              stroke="#92400E"
              strokeWidth="1.2"
              strokeLinecap="round"
            />
            <path
              d="M19.5 15 C22.5 13 23.5 9.5 21.5 6.5"
              fill="none"
              stroke="#92400E"
              strokeWidth="1.2"
              strokeLinecap="round"
            />
          </g>

          {/* Bold Clear Seal Stamp */}
          <text
            x={cx}
            y={cy + 14}
            textAnchor="middle"
            fontSize="7.2"
            fontWeight="900"
            letterSpacing="0.8"
            fill="#1C1917"
            fontFamily="var(--font-sans)"
          >
            OFFICIAL SEAL
          </text>

          {/* UDISE Code */}
          <text
            x={cx}
            y={cy + 22.5}
            textAnchor="middle"
            fontSize="5.3"
            fontWeight="700"
            letterSpacing="0.4"
            fill="#44403C"
            fontFamily="var(--font-mono)"
          >
            UDISE {udiseCode || '10300904202'}
          </text>

          {/* Glossy Top-Left Specular Arc Overlay for Metallic 3D Depth */}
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

export const AppreciationCertificatePortal: React.FC<AppreciationCertificatePortalProps> = ({
  settings,
  logoUrl,
  admissions,
  staffList,
  certificates,
  isAdmin,
  onSaveCertificate,
  onToggleCertificateApproval,
  onDeleteCertificate,
  onRequestDownload,
}) => {
  const initialPreset = CERTIFICATE_ROLE_PRESETS.Student;

  const [draft, setDraft] = useState<Omit<AppreciationCertificate, 'id'> & { id?: string }>({
    certificateNo: `UMVG/CERT/2026/${String(certificates.length + 1).padStart(3, '0')}`,
    recipientRole: 'Student',
    recipientName: admissions[0]?.studentName || 'Aarav Kumar Singh',
    recipientNameHi: 'आरव कुमार सिंह',
    designationOrClass: admissions[0]
      ? `${admissions[0].className} · Roll No. ${admissions[0].rollNo || '260101'}`
      : initialPreset.defaultDesignationOrClass,
    awardTitle: initialPreset.awardTitle,
    awardTitleHi: initialPreset.awardTitleHi,
    citation: initialPreset.citation,
    occasion: initialPreset.occasion,
    issueDate: new Date().toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    }),
    session: '2026-27',
    themeStyle: 'royal-gold',
    photoDataUrl: admissions[0]?.photoDataUrl || '',
    signatoryLeftLabel: initialPreset.signatoryLeftLabel,
    signatoryRightLabel: initialPreset.signatoryRightLabel,
    downloadApproved: true,
  });

  const [showPhotoOnCert, setShowPhotoOnCert] = useState(true);
  const [roleFilter, setRoleFilter] = useState<'All' | CertificateRecipientRole>('All');
  const [saving, setSaving] = useState(false);
  const [savedMessage, setSavedMessage] = useState('');

  const theme = THEME_CONFIG[draft.themeStyle];

  const liveSavedCert = draft.id ? certificates.find((c) => c.id === draft.id) : undefined;
  const isDraftApproved = liveSavedCert
    ? liveSavedCert.downloadApproved ?? true
    : draft.downloadApproved ?? isAdmin;

  const handleRoleSwitch = (nextRole: CertificateRecipientRole) => {
    const preset = CERTIFICATE_ROLE_PRESETS[nextRole];
    let suggestedName = draft.recipientName;
    let suggestedNameHi = draft.recipientNameHi || '';
    let suggestedDesig = preset.defaultDesignationOrClass;
    let suggestedPhoto = '';

    if (nextRole === 'Student' && admissions[0]) {
      suggestedName = admissions[0].studentName;
      suggestedNameHi = '';
      suggestedDesig = `${admissions[0].className} · Roll No. ${admissions[0].rollNo || '260101'}`;
      suggestedPhoto = admissions[0].photoDataUrl || '';
    } else if (nextRole === 'Principal') {
      const principal =
        staffList.find((s) => s.teacherType === 'Principal') || staffList[0];
      if (principal) {
        suggestedName = principal.name;
        suggestedNameHi = principal.nameHi || '';
        suggestedDesig = `${principal.designation} · ${settings.schoolNameEn}`;
        suggestedPhoto = principal.photoDataUrl || '';
      }
    } else if (nextRole === 'Teacher') {
      const teacher =
        staffList.find((s) => s.teacherType === 'BPSC TRE' || s.teacherType === 'Niyojit') ||
        staffList[1] ||
        staffList[0];
      if (teacher) {
        suggestedName = teacher.name;
        suggestedNameHi = teacher.nameHi || '';
        suggestedDesig = `${teacher.designation} · ${teacher.subject}`;
        suggestedPhoto = teacher.photoDataUrl || '';
      }
    } else if (nextRole === 'Clerk') {
      const clerk = staffList.find((s) => s.teacherType === 'Non-Teaching');
      if (clerk) {
        suggestedName = clerk.name;
        suggestedNameHi = clerk.nameHi || '';
        suggestedDesig = `${clerk.designation} · ${clerk.subject}`;
        suggestedPhoto = clerk.photoDataUrl || '';
      } else {
        suggestedName = 'Sri Manoj Kumar Mishra';
        suggestedNameHi = 'श्री मनोज कुमार मिश्र';
      }
    }

    setDraft((prev) => ({
      ...prev,
      id: undefined,
      recipientRole: nextRole,
      recipientName: suggestedName,
      recipientNameHi: suggestedNameHi,
      designationOrClass: suggestedDesig,
      awardTitle: preset.awardTitle,
      awardTitleHi: preset.awardTitleHi,
      citation: preset.citation,
      occasion: preset.occasion,
      themeStyle: preset.recommendedTheme,
      photoDataUrl: suggestedPhoto,
      signatoryLeftLabel: preset.signatoryLeftLabel,
      signatoryRightLabel: preset.signatoryRightLabel,
      downloadApproved: isAdmin,
    }));
    setSavedMessage('');
  };

  const handleQuickPickStudent = (admId: string) => {
    const found = admissions.find((a) => a.id === admId);
    if (!found) return;
    setDraft((prev) => ({
      ...prev,
      recipientName: found.studentName,
      recipientNameHi: '',
      designationOrClass: `${found.className}${found.stream && found.stream !== 'General' ? ` (${found.stream})` : ''} · Roll No. ${found.rollNo || found.admissionNo}`,
      photoDataUrl: found.photoDataUrl || prev.photoDataUrl,
    }));
  };

  const handleQuickPickStaff = (staffId: string) => {
    const found = staffList.find((s) => s.id === staffId);
    if (!found) return;
    setDraft((prev) => ({
      ...prev,
      recipientName: found.name,
      recipientNameHi: found.nameHi || '',
      designationOrClass: `${found.designation} · ${found.subject}`,
      photoDataUrl: found.photoDataUrl || prev.photoDataUrl,
    }));
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const compressed = await compressImageFile(file, 360, 360, 0.8);
    setDraft((prev) => ({ ...prev, photoDataUrl: compressed }));
    setShowPhotoOnCert(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft.recipientName.trim() || !draft.citation.trim()) return;
    setSaving(true);
    setSavedMessage('');
    try {
      const res = (await onSaveCertificate(draft)) as
        | { certificate?: AppreciationCertificate }
        | undefined;
      if (res?.certificate) {
        setDraft(res.certificate);
      }
      setSavedMessage(
        isAdmin
          ? 'Certificate saved & approved for download.'
          : 'Certificate saved as draft. Admin approval & registered mobile required before download.'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleLoadFromArchive = (cert: AppreciationCertificate) => {
    setDraft({ ...cert });
    setShowPhotoOnCert(Boolean(cert.photoDataUrl));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const filteredArchive = certificates.filter(
    (c) => roleFilter === 'All' || c.recipientRole === roleFilter
  );

  const roleHindiLabel =
    ROLE_OPTIONS.find((r) => r.role === draft.recipientRole)?.labelHi || draft.recipientRole;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-8">
      {/* Page Title & Action Header */}
      <div className="no-print flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-[#E5E0D8] pb-5">
        <div className="space-y-1">
          <p className="text-xs uppercase tracking-widest text-[#9A3412] font-semibold">
            A4 Landscape Honours Studio · 3D राजकीय मुहर प्रशंसा प्रमाण-पत्र
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#1C1917]">
            Appreciation Certificate (Landscape A4 Format)
          </h1>
          <p className="text-sm text-[#57534E]">
            Horizontal ceremonial certificate with raised 3D Government Official Seal for Student,
            Principal, Teacher &amp; Clerk.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <span
            className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1 border whitespace-nowrap ${
              isDraftApproved
                ? 'bg-[#F0FDF4] text-[#15803D] border-[#BBF7D0]'
                : 'bg-[#FEF2F2] text-[#B91C1C] border-[#FECACA]'
            }`}
          >
            {isDraftApproved ? (
              <>
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>Approved</span>
              </>
            ) : (
              <>
                <ShieldAlert className="w-3.5 h-3.5" />
                <span>Approval Pending</span>
              </>
            )}
          </span>
          <button
            type="button"
            onClick={() => handleRoleSwitch(draft.recipientRole)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#44403C] bg-white border border-[#D6CEBE] rounded-lg hover:bg-[#F5F0E6] whitespace-nowrap"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset Template</span>
          </button>
          <button
            type="button"
            onClick={() =>
              onRequestDownload(
                `Appreciation Certificate — ${draft.recipientName}`,
                isDraftApproved,
                () => window.print()
              )
            }
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#1E3A8A] rounded-lg hover:bg-[#172554] whitespace-nowrap"
          >
            <Lock className="w-3.5 h-3.5" />
            <span>Download / Print A4 Landscape PDF</span>
          </button>
        </div>
      </div>

      {/* Quick Role & Theme Bar Above Landscape Sheet */}
      <div className="no-print bg-white border border-[#E5E0D8] rounded-xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-bold uppercase tracking-wider text-[#9A3412] mr-1">
            Category:
          </span>
          <div className="inline-flex flex-wrap gap-1 p-1 bg-[#F2EDE4] rounded-lg border border-[#E5E0D8]">
            {ROLE_OPTIONS.map((opt) => {
              const active = draft.recipientRole === opt.role;
              return (
                <button
                  key={opt.role}
                  type="button"
                  onClick={() => handleRoleSwitch(opt.role)}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-white text-[#1E3A8A] shadow-xs'
                      : 'text-[#57534E] hover:text-[#1C1917]'
                  }`}
                >
                  {opt.label} ({opt.labelHi})
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-bold uppercase tracking-wider text-[#9A3412] mr-1">
            Theme:
          </span>
          {(Object.keys(THEME_CONFIG) as CertificateThemeStyle[]).map((key) => {
            const t = THEME_CONFIG[key];
            const active = draft.themeStyle === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => setDraft({ ...draft, themeStyle: key })}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-semibold transition-colors whitespace-nowrap ${
                  active
                    ? 'border-[#1E3A8A] bg-[#EFF6FF]/70 text-[#1E3A8A]'
                    : 'border-[#E5E0D8] bg-[#FBF9F5] text-[#44403C] hover:border-[#A8A29E]'
                }`}
              >
                <span
                  className="w-3 h-3 rounded-full shrink-0 border border-black/15"
                  style={{ backgroundColor: t.outerFrame }}
                />
                <span>{t.name}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* FULL-STAGE A4 LANDSCAPE CERTIFICATE PREVIEW (PRINTABLE) */}
      <div className="space-y-3">
        <div className="overflow-x-auto pb-2">
          <div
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
              {/* Delicate Inner Hairline */}
              <div
                className="absolute inset-1.5 pointer-events-none"
                style={{ border: `1px solid ${theme.goldHex}55` }}
              />

              <CornerOrnament color={theme.outerFrame} gold={theme.goldHex} position="tl" />
              <CornerOrnament color={theme.outerFrame} gold={theme.goldHex} position="tr" />
              <CornerOrnament color={theme.outerFrame} gold={theme.goldHex} position="bl" />
              <CornerOrnament color={theme.outerFrame} gold={theme.goldHex} position="br" />

              {/* Subtle Institutional Seal Watermark */}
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
                <div className="flex items-center justify-between text-[11px] font-mono-tabular text-[#57534E] border-b border-dashed pb-1.5"
                  style={{ borderColor: `${theme.goldHex}66` }}
                >
                  <span>CERT. NO: {draft.certificateNo}</span>
                  <span className="font-sans uppercase tracking-[0.2em] font-bold text-[10px]" style={{ color: theme.accentHex }}>
                    Department of Education · Government of Bihar
                  </span>
                  <span>
                    SESSION: {draft.session || '2026-27'} · DATE: {draft.issueDate}
                  </span>
                </div>

                {/* Horizontal 3-Zone Landscape Header */}
                <div className="grid grid-cols-[84px_1fr_140px] items-center gap-4 px-2">
                  {/* Left: Active School Emblem */}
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

                  {/* Center: Bilingual Vidyalaya Masthead */}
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

                  {/* Right: Official Category Verification Plate */}
                  <div
                    className="border px-2.5 py-2 text-center rounded-sm bg-white/75"
                    style={{ borderColor: `${theme.goldHex}99` }}
                  >
                    <p className="text-[9px] uppercase tracking-widest font-bold text-[#57534E]">
                      Honour Category
                    </p>
                    <p
                      className="text-xs font-bold uppercase mt-0.5"
                      style={{ color: theme.primaryHex }}
                    >
                      {draft.recipientRole}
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
                {showPhotoOnCert && draft.photoDataUrl && (
                  <div className="shrink-0 flex flex-col items-center gap-1">
                    <div
                      className="w-24 h-28 rounded-md overflow-hidden bg-white p-0.5 shadow-sm"
                      style={{ border: `2.5px solid ${theme.goldHex}` }}
                    >
                      <img
                        src={draft.photoDataUrl}
                        alt={draft.recipientName}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover rounded-[3px]"
                      />
                    </div>
                    <span className="text-[9px] font-mono-tabular uppercase tracking-wider text-[#57534E]">
                      {draft.recipientRole} ID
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
                        {draft.recipientName}
                      </h3>
                      {draft.recipientNameHi && (
                        <span
                          className="text-lg sm:text-xl font-bold"
                          style={{ color: theme.accentHex }}
                        >
                          ({draft.recipientNameHi})
                        </span>
                      )}
                    </div>
                    <div
                      className="h-[1.5px] w-64 mx-auto"
                      style={{ backgroundColor: theme.goldHex }}
                    />
                    <p className="text-xs font-semibold text-[#44403C] pt-0.5">
                      {draft.designationOrClass}
                    </p>
                  </div>

                  <div className="pt-0.5 space-y-1">
                    <div className="inline-flex items-center gap-2">
                      <Award className="w-4 h-4 shrink-0" style={{ color: theme.goldHex }} />
                      <p
                        className="font-display text-sm sm:text-base font-bold"
                        style={{ color: theme.accentHex }}
                      >
                        {draft.awardTitle}
                        {draft.awardTitleHi ? ` · ${draft.awardTitleHi}` : ''}
                      </p>
                    </div>
                    <p className="text-xs sm:text-[13px] text-[#292524] leading-relaxed max-w-2xl mx-auto">
                      {draft.citation}
                    </p>
                    {draft.occasion && (
                      <p className="text-[11px] font-semibold text-[#57534E]">
                        Occasion: <span style={{ color: theme.primaryHex }}>{draft.occasion}</span>
                      </p>
                    )}
                  </div>
                </div>
              </div>

              {/* 4. WIDE SIGNATURE & 3D EMBOSSED OFFICIAL GOVERNMENT SEAL */}
              <div className="relative z-10 grid grid-cols-3 items-center gap-6 px-6 sm:px-8 pt-2 pb-1">
                <div className="flex flex-col items-center text-center pt-5">
                  <div
                    className="w-44 h-6 border-b border-dashed"
                    style={{ borderColor: theme.primaryHex }}
                  />
                  <div className="min-h-[32px] flex items-center justify-center pt-1.5 px-2">
                    <p
                      className="text-xs font-bold leading-snug"
                      style={{ color: theme.primaryHex }}
                    >
                      {draft.signatoryLeftLabel || 'Coordinator / Class Teacher'}
                    </p>
                  </div>
                  <p className="text-[10px] uppercase tracking-wider text-[#78716C] pt-0.5">
                    Signature &amp; Date
                  </p>
                </div>

                <div className="flex items-center justify-center">
                  <EmbossedGovtSeal3D
                    accentHex={theme.sealInner}
                    udiseCode={settings.udiseCode}
                  />
                </div>

                <div className="flex flex-col items-center text-center pt-5">
                  <div
                    className="w-44 h-6 border-b border-dashed"
                    style={{ borderColor: theme.primaryHex }}
                  />
                  <div className="min-h-[32px] flex items-center justify-center pt-1.5 px-2">
                    <p
                      className="text-xs font-bold leading-snug"
                      style={{ color: theme.primaryHex }}
                    >
                      {draft.signatoryRightLabel || 'Pradhanaadhyapak (Principal)'}
                    </p>
                  </div>
                  <p className="text-[10px] uppercase tracking-wider text-[#78716C] pt-0.5">
                    Official Seal &amp; Signature
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>

        <p className="no-print text-xs text-[#57534E] text-center">
          Formatted in true A4 Landscape (297mm × 210mm) with 3D raised Bihar Govt. Official Seal.
          Admin approval and registered mobile verification are required before printing/saving PDF.
        </p>
      </div>

      {/* CERTIFICATE EDITOR CONSOLE (3-COLUMN HORIZONTAL LAYOUT) */}
      <form
        onSubmit={handleSave}
        className="no-print bg-white border border-[#E5E0D8] rounded-xl p-5 sm:p-6 space-y-5"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[#E5E0D8]">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-[#9A3412]">
              Customize Certificate Details (प्रमाण-पत्र विवरण संपादन)
            </p>
            <h2 className="font-display text-lg font-bold text-[#1C1917]">
              Recipient &amp; Citation Fields
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2">
              <UserCheck className="w-4 h-4 text-[#1E3A8A]" />
              {draft.recipientRole === 'Student' ? (
                <select
                  defaultValue=""
                  onChange={(e) => handleQuickPickStudent(e.target.value)}
                  className="px-3 py-2 text-xs border border-[#D6CEBE] rounded-lg bg-white"
                >
                  <option value="" disabled>
                    Auto-Fill from Admission Registry...
                  </option>
                  {admissions.map((adm) => (
                    <option key={adm.id} value={adm.id}>
                      {adm.studentName} ({adm.className} · {adm.admissionNo})
                    </option>
                  ))}
                </select>
              ) : (
                <select
                  defaultValue=""
                  onChange={(e) => handleQuickPickStaff(e.target.value)}
                  className="px-3 py-2 text-xs border border-[#D6CEBE] rounded-lg bg-white"
                >
                  <option value="" disabled>
                    Auto-Fill from School Staff...
                  </option>
                  {staffList.map((st) => (
                    <option key={st.id} value={st.id}>
                      {st.name} — {st.designation}
                    </option>
                  ))}
                </select>
              )}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-semibold text-[#44403C] mb-1">
              Certificate No. *
            </label>
            <input
              type="text"
              required
              value={draft.certificateNo}
              onChange={(e) => setDraft({ ...draft, certificateNo: e.target.value })}
              className="w-full px-3 py-2 text-xs border border-[#D6CEBE] rounded-lg font-mono-tabular"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#44403C] mb-1">
              Issue Date *
            </label>
            <input
              type="text"
              required
              value={draft.issueDate}
              onChange={(e) => setDraft({ ...draft, issueDate: e.target.value })}
              className="w-full px-3 py-2 text-xs border border-[#D6CEBE] rounded-lg"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#44403C] mb-1">
              Session (सत्र)
            </label>
            <input
              type="text"
              value={draft.session || ''}
              onChange={(e) => setDraft({ ...draft, session: e.target.value })}
              className="w-full px-3 py-2 text-xs border border-[#D6CEBE] rounded-lg font-mono-tabular"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#44403C] mb-1">
              Recipient Name (English) *
            </label>
            <input
              type="text"
              required
              value={draft.recipientName}
              onChange={(e) => setDraft({ ...draft, recipientName: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-[#D6CEBE] rounded-lg"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#44403C] mb-1">
              Name in Hindi (हिंदी में नाम)
            </label>
            <input
              type="text"
              value={draft.recipientNameHi || ''}
              onChange={(e) => setDraft({ ...draft, recipientNameHi: e.target.value })}
              placeholder="जैसे: श्रीमती सुनीता कुमारी"
              className="w-full px-3 py-2 text-sm border border-[#D6CEBE] rounded-lg"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#44403C] mb-1">
              Class / Roll No. or Designation (पद / कक्षा) *
            </label>
            <input
              type="text"
              required
              value={draft.designationOrClass}
              onChange={(e) => setDraft({ ...draft, designationOrClass: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-[#D6CEBE] rounded-lg"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#44403C] mb-1">
              Award Title (English) *
            </label>
            <input
              type="text"
              required
              value={draft.awardTitle}
              onChange={(e) => setDraft({ ...draft, awardTitle: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-[#D6CEBE] rounded-lg"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#44403C] mb-1">
              Award Title (Hindi / हिंदी शीर्षक)
            </label>
            <input
              type="text"
              value={draft.awardTitleHi || ''}
              onChange={(e) => setDraft({ ...draft, awardTitleHi: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-[#D6CEBE] rounded-lg"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#44403C] mb-1">
              Occasion / Event
            </label>
            <input
              type="text"
              value={draft.occasion || ''}
              onChange={(e) => setDraft({ ...draft, occasion: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-[#D6CEBE] rounded-lg"
            />
          </div>

          <div className="md:col-span-2 lg:col-span-3">
            <label className="block text-xs font-semibold text-[#44403C] mb-1">
              Appreciation Citation (प्रशस्ति-पत्र विवरण) *
            </label>
            <textarea
              rows={2}
              required
              value={draft.citation}
              onChange={(e) => setDraft({ ...draft, citation: e.target.value })}
              className="w-full px-3 py-2 text-xs leading-relaxed border border-[#D6CEBE] rounded-lg"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#44403C] mb-1">
              Left Signatory Label
            </label>
            <input
              type="text"
              value={draft.signatoryLeftLabel || ''}
              onChange={(e) => setDraft({ ...draft, signatoryLeftLabel: e.target.value })}
              className="w-full px-3 py-2 text-xs border border-[#D6CEBE] rounded-lg"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#44403C] mb-1">
              Right Signatory Label
            </label>
            <input
              type="text"
              value={draft.signatoryRightLabel || ''}
              onChange={(e) => setDraft({ ...draft, signatoryRightLabel: e.target.value })}
              className="w-full px-3 py-2 text-xs border border-[#D6CEBE] rounded-lg"
            />
          </div>

          {/* Portrait Photo Controls */}
          <div className="flex flex-col justify-end space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[#44403C]">Recipient Photo</span>
              <label className="inline-flex items-center gap-1.5 text-xs text-[#57534E] cursor-pointer">
                <input
                  type="checkbox"
                  checked={showPhotoOnCert}
                  onChange={(e) => setShowPhotoOnCert(e.target.checked)}
                />
                <span>Show on Certificate</span>
              </label>
            </div>
            <div className="flex items-center gap-3">
              <label className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-[#1C1917] bg-[#FBF9F5] border border-[#D6CEBE] rounded-lg cursor-pointer hover:bg-[#F2EDE4]">
                <Upload className="w-3.5 h-3.5" />
                <span>Upload Portrait</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handlePhotoUpload}
                  className="hidden"
                />
              </label>
              {draft.photoDataUrl && (
                <button
                  type="button"
                  onClick={() => setDraft({ ...draft, photoDataUrl: '' })}
                  className="text-xs text-[#B91C1C] hover:underline"
                >
                  Remove Photo
                </button>
              )}
            </div>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-3 border-t border-[#E5E0D8]">
          <div>
            {savedMessage && (
              <div className="px-3 py-2 rounded-lg bg-[#F0FDF4] border border-[#BBF7D0] text-xs text-[#166534] inline-flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{savedMessage}</span>
              </div>
            )}
          </div>

          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center justify-center gap-2 px-6 py-2.5 text-xs font-semibold text-white bg-[#9A3412] rounded-lg hover:bg-[#7C2D12] disabled:opacity-60"
          >
            <Save className="w-4 h-4" />
            <span>{saving ? 'Saving Certificate...' : 'Save Certificate to Registry'}</span>
          </button>
        </div>
      </form>

      {/* SAVED & SAMPLE CERTIFICATES GALLERY */}
      <section className="no-print space-y-5 pt-4 border-t border-[#E5E0D8]">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <p className="text-xs uppercase tracking-widest text-[#9A3412] font-semibold">
              Certificate Archive · जारी प्रशंसा प्रमाण-पत्र
            </p>
            <h2 className="font-display text-xl sm:text-2xl font-bold text-[#1C1917]">
              Ready-to-Use Templates &amp; Issued Certificates
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-1 p-1 bg-[#F2EDE4] rounded-lg border border-[#E5E0D8]">
            {(['All', 'Student', 'Principal', 'Teacher', 'Clerk'] as const).map((role) => (
              <button
                key={role}
                type="button"
                onClick={() => setRoleFilter(role)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors ${
                  roleFilter === role
                    ? 'bg-white text-[#1E3A8A] shadow-xs'
                    : 'text-[#57534E] hover:text-[#1C1917]'
                }`}
              >
                {role}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
          {filteredArchive.map((cert) => {
            const t = THEME_CONFIG[cert.themeStyle] || THEME_CONFIG['royal-gold'];
            const approved = cert.downloadApproved ?? true;
            return (
              <div
                key={cert.id}
                className="bg-white border border-[#E5E0D8] rounded-xl p-5 flex flex-col justify-between gap-4 hover:border-[#1E3A8A] transition-colors"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2 text-xs text-[#78716C]">
                    <span className="font-semibold" style={{ color: t.primaryHex }}>
                      {cert.recipientRole}
                    </span>
                    <span className="font-mono-tabular">{cert.issueDate}</span>
                  </div>

                  <h3 className="font-display text-base font-bold text-[#1C1917] leading-snug">
                    {cert.recipientName}
                  </h3>
                  <p className="text-xs font-medium text-[#9A3412]">{cert.designationOrClass}</p>
                  <p className="text-xs text-[#57534E] line-clamp-2">{cert.awardTitle}</p>
                </div>

                <div className="flex items-center justify-between gap-2 pt-3 border-t border-[#E5E0D8]">
                  <button
                    type="button"
                    onClick={() => handleLoadFromArchive(cert)}
                    className="text-xs font-semibold text-[#1E3A8A] hover:underline"
                  >
                    Load &amp; Customize →
                  </button>
                  {isAdmin && (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onToggleCertificateApproval(cert.id, !approved)}
                        className={`text-[11px] font-semibold ${
                          approved ? 'text-[#15803D]' : 'text-[#B91C1C]'
                        }`}
                      >
                        {approved ? 'Approved' : 'Approve'}
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteCertificate(cert.id)}
                        aria-label="Delete certificate"
                        className="p-1 text-[#B91C1C] hover:bg-[#FEF2F2] rounded"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
};

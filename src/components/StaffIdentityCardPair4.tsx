import React, { useEffect, useMemo, useState } from 'react';
import { Eye, EyeOff, Mail, MapPin, QrCode, ShieldCheck, UserCheck } from 'lucide-react';
import { SchoolSettings } from '../types';
import { encodeCode128B } from '../utils/code128Barcode';
import { generatePdf417SvgDataUrl } from '../utils/pdf417Barcode';
import { generateVerifiedQrDataUrl } from '../utils/reliableQr';
import { resolvePrincipalName } from './PrincipalSignStampBlock';
import {
  IcardRibbonCutSlot,
  IcardSchoolMastheadTitle,
  IcardSignStampBlock,
} from './IcardDesignElements';
import { SchoolLogoEmblem } from './SchoolLogoEmblem';
import { DEFAULT_ICARD_LOGO } from '../data/logoDefaults';
import {
  DEFAULT_BEO_ISSUING_AUTHORITY_NAME,
  DEFAULT_BEO_ISSUING_AUTHORITY_ROLE,
  DEFAULT_BEO_STAMP_SIGNATURE_URL,
} from '../data/vidyalayaData2';

export const EMPLOYER_DEO_ADDRESS =
  'Office of the District Education Officer (DEO), Civil Lines, Buxar, Bihar - 802101';

export interface StaffIdCardData {
  staffCode: string;
  name: string;
  nameHi: string;
  designation: string;
  subject: string;
  teacherType: string;
  joiningYear: string;
  dateOfJoining: string;
  dob?: string;
  pranNumber: string;
  bloodGroup: string;
  mobile: string;
  alternateMobile?: string;
  email: string;
  correspondenceAddress: string;
  photoDataUrl: string;
}

interface StaffIdentityCardPairProps {
  card: StaffIdCardData;
  settings: SchoolSettings;
  logoUrl: string;
  isApproved: boolean;
  cardPairRef?: React.Ref<HTMLDivElement>;
  forceTwoColumn?: boolean;
  isPrincipalCard?: boolean;
}

export const StaffIdentityCardPair: React.FC<StaffIdentityCardPairProps> = ({
  card,
  settings,
  logoUrl: _logoUrl,
  isApproved,
  cardPairRef,
  forceTwoColumn = false,
  isPrincipalCard = false,
}) => {
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [showQrInspector, setShowQrInspector] = useState(false);

  const isPrincipalIdentity =
    Boolean(isPrincipalCard) ||
    card.teacherType?.trim().toLowerCase() === 'principal' ||
    card.designation?.trim().toLowerCase().includes('principal') ||
    card.designation?.trim().toLowerCase().includes('pradhanaadhyapak');

  const staffCodeClean = card.staffCode.trim() || 'UMVG-STF-01';
  const emailClean = card.email.trim() || settings.email || '—';
  const correspondenceClean = card.correspondenceAddress.trim() || settings.address;
  const dojClean =
    card.dateOfJoining?.trim() || (card.joiningYear ? `01/07/${card.joiningYear}` : '—');
  const dobClean = card.dob?.trim() || '—';
  const pranClean = card.pranNumber?.trim() || '—';
  const altMobileClean = card.alternateMobile?.trim() || '';
  const principalName = resolvePrincipalName(settings);

  const rawDesignation = (card.designation || '').trim();
  const displayDesignation = isPrincipalIdentity
    ? !rawDesignation ||
      rawDesignation.toLowerCase() === 'principal' ||
      rawDesignation.toLowerCase() === 'pradhanaadhyapak (principal)'
      ? 'Principal (BPSC)'
      : /bpsc/i.test(rawDesignation)
      ? rawDesignation
      : `${rawDesignation} (BPSC)`
    : rawDesignation || 'Staff Designation';

  const rawCadre = (card.teacherType || '').trim();
  const displayCadre = isPrincipalIdentity
    ? !rawCadre || rawCadre.toLowerCase() === 'principal'
      ? 'District'
      : rawCadre
    : rawCadre || 'District';

  const qrVerificationPayload = useMemo(() => {
    const schoolShort = /uchch\s+madhyamik\s+vidyalaya.*gangauli/i.test(settings.schoolNameEn || '')
      ? 'UMV Gangauli, Simri, Buxar'
      : settings.schoolNameEn;
    const bsebShort = settings.bsebCode
      .replace(/Secondary:\s*/i, '')
      .replace(/Sr\.\s*Secondary:\s*/i, '')
      .replace(/\s*\|\s*/g, '/');

    const lines = [
      isPrincipalIdentity
        ? 'VERIFIED BIHAR GOVT PRINCIPAL I-CARD'
        : 'VERIFIED BIHAR GOVT STAFF I-CARD',
      `Status: ${isApproved ? 'ADMIN APPROVED & VERIFIED' : 'PENDING ADMIN APPROVAL'}`,
      `Name: ${card.name || 'Not Entered'}${card.nameHi ? ` (${card.nameHi})` : ''}`,
      `Emp ID: ${staffCodeClean} | PRAN: ${pranClean}`,
      `DOB: ${dobClean} | DOJ: ${dojClean}`,
      `Post: ${displayDesignation}`,
      `Cadre: ${displayCadre} | Subject: ${card.subject || 'General'}`,
      `Blood: ${card.bloodGroup?.trim() || 'NA'} | Mob: ${card.mobile || settings.phone}${
        altMobileClean ? ` / ${altMobileClean}` : ''
      }`,
      `Email: ${emailClean}`,
      `Address: ${correspondenceClean}`,
      `School: ${schoolShort}`,
      `UDISE: ${settings.udiseCode} | BSEB: ${bsebShort}`,
      `Employer: DEO Office, Civil Lines, Buxar 802101`,
      `Issued By: ${
        isPrincipalIdentity
          ? `${DEFAULT_BEO_ISSUING_AUTHORITY_NAME} (BEO, Simri)`
          : `${principalName} (Principal)`
      }`,
    ];
    return lines.join('\n');
  }, [
    isPrincipalIdentity,
    isApproved,
    card.name,
    card.nameHi,
    staffCodeClean,
    pranClean,
    dobClean,
    dojClean,
    displayDesignation,
    displayCadre,
    card.subject,
    card.bloodGroup,
    card.mobile,
    altMobileClean,
    settings.phone,
    settings.schoolNameEn,
    settings.udiseCode,
    settings.bsebCode,
    principalName,
    correspondenceClean,
    emailClean,
  ]);

  useEffect(() => {
    let active = true;
    generateVerifiedQrDataUrl(qrVerificationPayload, {
      scale: 6,
      margin: 4,
      darkColor: '#000000',
    })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {
        if (active) setQrDataUrl('');
      });
    return () => {
      active = false;
    };
  }, [qrVerificationPayload]);

  const barcode = useMemo(() => encodeCode128B(staffCodeClean), [staffCodeClean]);
  const pdf417BarcodeUrl = useMemo(
    () => generatePdf417SvgDataUrl(qrVerificationPayload),
    [qrVerificationPayload]
  );

  return (
    <div className="w-full space-y-4">
      {/* Printable Front + Back Pair Container */}
      <div ref={cardPairRef} className="print-only-area bg-white p-2 rounded-xl">
        <div
          className={`grid ${
            forceTwoColumn
              ? 'grid-cols-2'
              : 'grid-cols-1 md:grid-cols-2 print:grid-cols-2'
          } gap-5 items-stretch justify-items-center`}
        >
          {/* =============================================================== */}
          {/* FRONT SIDE OF STAFF I-CARD                                      */}
          {/* =============================================================== */}
          <div className="w-full max-w-[360px] bg-white border-2 border-[#9A3412] rounded-xl overflow-hidden shadow-md antialiased flex flex-col justify-between">
            <div>
              {/* Ribbon / Lanyard Cut Slot Space */}
              <IcardRibbonCutSlot accentBorderColor="#9A3412" />

              {/* School Masthead */}
              <div className="bg-[#9A3412] text-white px-2.5 py-2.5 min-h-[86px] flex items-center gap-2">
                <SchoolLogoEmblem
                  src={DEFAULT_ICARD_LOGO}
                  alt="Shiksha Vibhag Bihar Official I-Card Logo"
                  variant="icard-front"
                />
                <div className="min-w-0 flex-1 flex flex-col items-center justify-center text-center space-y-0.5">
                  <p className="text-[8px] font-semibold uppercase tracking-[0.12em] text-[#FDE68A]">
                    Department of Education · Govt. of Bihar
                  </p>
                  <IcardSchoolMastheadTitle
                    schoolNameEn={settings.schoolNameEn}
                    schoolNameHi={settings.schoolNameHi}
                    subtitleColorClass="text-[#FFEDD5]"
                    hindiColorClass="text-[#FED7AA]"
                  />
                </div>
              </div>

              <div className="bg-[#1C1917] text-white text-center px-2 py-1 min-h-[28px] text-[10.5px] font-bold tracking-wider uppercase flex items-center justify-center gap-1.5">
                <UserCheck className="w-3.5 h-3.5 text-[#FDE68A] shrink-0" />
                <span>
                  {isPrincipalIdentity
                    ? 'Official Principal Identity Card'
                    : 'Official Staff Identity Card'}
                </span>
              </div>

              <div className="p-4 flex flex-col items-center space-y-2.5">
                <div className="w-[104px] h-[126px] rounded-lg overflow-hidden border-2 border-[#9A3412] bg-white p-0.5 shadow-xs flex items-center justify-center shrink-0">
                  <img
                    src={card.photoDataUrl}
                    alt={card.name || 'Staff Photo'}
                    style={{ filter: 'contrast(1.04) saturate(1.06)' }}
                    className="w-full h-full object-contain object-top rounded-[5px]"
                  />
                </div>

                <div className="text-center">
                  <h4 className="font-display text-base font-bold text-[#0F172A] leading-snug">
                    {card.name || '____________________'}
                  </h4>
                  {card.nameHi && (
                    <p className="text-xs font-semibold text-[#1E3A8A]">{card.nameHi}</p>
                  )}
                  <p className="text-xs font-bold text-[#9A3412] mt-0.5">
                    {displayDesignation}
                  </p>
                </div>

                <dl className="w-full text-[11px] space-y-1.5 border-t border-[#D6CEBE] pt-2.5">
                  <div className="flex justify-between items-baseline gap-2">
                    <dt className="font-medium text-[#44403C] shrink-0">Employee ID:</dt>
                    <dd className="font-bold font-mono-tabular text-[#0F172A] text-right">
                      {staffCodeClean}
                    </dd>
                  </div>
                  <div className="flex justify-between items-baseline gap-2">
                    <dt className="font-medium text-[#44403C] shrink-0">Date of Birth:</dt>
                    <dd className="font-semibold font-mono-tabular text-[#0F172A] text-right">
                      {dobClean}
                    </dd>
                  </div>
                  <div className="flex justify-between items-baseline gap-2">
                    <dt className="font-medium text-[#44403C] shrink-0">Date of Joining:</dt>
                    <dd className="font-bold font-mono-tabular text-[#0F172A] text-right">
                      {dojClean}
                    </dd>
                  </div>
                  <div className="flex justify-between items-baseline gap-2">
                    <dt className="font-medium text-[#44403C] shrink-0">Cadre:</dt>
                    <dd className="font-semibold text-[#0F172A] text-right">{displayCadre}</dd>
                  </div>
                  <div className="flex justify-between items-baseline gap-2">
                    <dt className="font-medium text-[#44403C] shrink-0">Subject:</dt>
                    <dd className="font-semibold text-[#0F172A] text-right">
                      {card.subject || '—'}
                    </dd>
                  </div>
                  <div className="flex justify-between items-baseline gap-2">
                    <dt className="font-medium text-[#44403C] shrink-0">Blood Group:</dt>
                    <dd className="font-bold text-[#9A3412] text-right">
                      {card.bloodGroup?.trim() || '—'}
                    </dd>
                  </div>
                  <div className="flex justify-between items-baseline gap-2">
                    <dt className="font-medium text-[#44403C] shrink-0">Mobile No.:</dt>
                    <dd className="font-semibold font-mono-tabular text-[#0F172A] text-right">
                      {card.mobile}
                    </dd>
                  </div>
                </dl>
              </div>
            </div>

            {/* Front Footer: Smaller Verification QR Code + Principal Signature Above Smaller School Stamp */}
            <div className="px-3.5 py-2.5 min-h-[80px] border-t border-[#D6CEBE] bg-[#FBF9F5] flex items-end justify-between gap-2">
              <div className="flex flex-col items-center shrink-0">
                <div className="p-0.5 bg-white border border-[#9E9382] rounded">
                  {qrDataUrl ? (
                    <img
                      src={qrDataUrl}
                      alt={`QR Verification Code for ${card.name || staffCodeClean}`}
                      className="w-[80px] h-[80px] block"
                    />
                  ) : (
                    <div className="w-[80px] h-[80px] flex items-center justify-center bg-[#F5F0E6] text-[8px] text-[#44403C]">
                      QR...
                    </div>
                  )}
                </div>
                <p className="text-[7px] font-bold text-[#1E3A8A] uppercase tracking-wide flex items-center gap-0.5 mt-0.5">
                  <ShieldCheck className="w-2.5 h-2.5 shrink-0" />
                  <span>Scan · Verify</span>
                </p>
              </div>

              {isPrincipalIdentity ? (
                <IcardSignStampBlock
                  settings={settings}
                  authorityNameOverride={DEFAULT_BEO_ISSUING_AUTHORITY_NAME}
                  combinedStampSigUrlOverride={DEFAULT_BEO_STAMP_SIGNATURE_URL}
                  roleLabel={DEFAULT_BEO_ISSUING_AUTHORITY_ROLE}
                />
              ) : (
                <IcardSignStampBlock settings={settings} roleLabel="Issuing Authority · Principal" />
              )}
            </div>
          </div>

          {/* =============================================================== */}
          {/* BACK SIDE OF STAFF I-CARD                                       */}
          {/* =============================================================== */}
          <div className="w-full max-w-[360px] bg-white border-2 border-[#1E3A8A] rounded-xl overflow-hidden shadow-md antialiased flex flex-col justify-between">
            <div>
              {/* Ribbon / Lanyard Cut Slot Space (Aligned with Front Side) */}
              <IcardRibbonCutSlot accentBorderColor="#1E3A8A" />

              {/* Back Header */}
              <div className="bg-[#1E3A8A] text-white px-2.5 py-2.5 min-h-[86px] flex items-center gap-2">
                <SchoolLogoEmblem
                  src={DEFAULT_ICARD_LOGO}
                  alt="Shiksha Vibhag Bihar Official I-Card Logo"
                  variant="icard-front"
                />
                <div className="min-w-0 flex-1 flex flex-col items-center justify-center text-center space-y-0.5">
                  <p className="text-[8px] font-semibold uppercase tracking-[0.12em] text-[#FDE68A]">
                    Verification &amp; Address Record
                  </p>
                  <h3 className="text-[12px] sm:text-[12.5px] font-extrabold leading-[1.15] tracking-tight text-white uppercase">
                    {isPrincipalIdentity
                      ? 'OFFICIAL PRINCIPAL IDENTITY CARD'
                      : 'OFFICIAL STAFF IDENTITY CARD'}
                  </h3>
                  <p className="text-[9.5px] font-semibold leading-tight text-[#EEF2FF]">
                    कार्यालय, पत्राचार एवं नियोक्ता विवरण
                  </p>
                </div>
              </div>

              <div className="bg-[#9A3412] text-white text-center px-2 py-1 min-h-[28px] text-[10px] font-bold tracking-wider uppercase flex items-center justify-center">
                UDISE Code: {settings.udiseCode} · BSEB Code: {settings.bsebCode}
              </div>

              {/* Correspondence, Email & Employer Address */}
              <div className="p-4 space-y-3 text-[11.5px]">
                <div className="p-2.5 rounded-lg bg-[#FBF9F5] border border-[#D6CEBE] space-y-1">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-[#9A3412] flex items-center gap-1">
                    <MapPin className="w-3 h-3 shrink-0" />
                    <span>Staff Correspondence Address (पत्राचार का पता)</span>
                  </p>
                  <p className="text-[#0F172A] font-semibold leading-snug">
                    {correspondenceClean}
                  </p>
                </div>

                <div className="p-2.5 rounded-lg bg-[#FBF9F5] border border-[#D6CEBE] space-y-1">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-[#1E3A8A] flex items-center gap-1">
                    <Mail className="w-3 h-3 shrink-0" />
                    <span>Staff Email ID (ईमेल आईडी)</span>
                  </p>
                  <p className="text-[#0F172A] font-mono-tabular font-bold break-all">
                    {emailClean}
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-2 text-[11px]">
                  <div className="p-2 rounded-lg border border-[#D6CEBE] bg-white">
                    <p className="text-[9.5px] font-semibold text-[#44403C] uppercase">
                      Emergency Contact
                    </p>
                    <p className="font-mono-tabular font-bold text-[#0F172A] mt-0.5">
                      {card.mobile || settings.phone}
                    </p>
                    {altMobileClean && (
                      <p className="font-mono-tabular text-[10px] text-[#292524]">
                        Alt: {altMobileClean}
                      </p>
                    )}
                  </div>
                  <div className="p-2 rounded-lg border border-[#D6CEBE] bg-white">
                    <p className="text-[9.5px] font-semibold text-[#44403C] uppercase">
                      PRAN Number
                    </p>
                    <p className="font-mono-tabular font-bold text-[#1E3A8A] mt-0.5">
                      {pranClean}
                    </p>
                    <p className="font-mono-tabular text-[10px] text-[#292524] mt-0.5">
                      DOJ: <span className="font-bold text-[#0F172A]">{dojClean}</span>
                    </p>
                  </div>
                </div>

                {/* Employer Address Box */}
                <div className="p-3 rounded-lg bg-[#EFF6FF] border border-[#93C5FD] space-y-1">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-[#1E3A8A]">
                    Employer Address (नियोक्ता का पता)
                  </p>
                  <p className="text-[11.5px] font-bold text-[#0F172A] leading-snug">
                    {EMPLOYER_DEO_ADDRESS}
                  </p>
                </div>

                <p className="text-[10px] font-medium text-[#292524] leading-snug border-t border-dashed border-[#9E9382] pt-2">
                  Scan QR or Barcode to verify all official card details including PRAN No. and Date
                  of Joining. If found, return to {settings.schoolNameEn} or DEO Office, Buxar.
                </p>
              </div>
            </div>

            {/* Professional Full-Data PDF417 Digital Verification Barcode Panel */}
            <div className="px-3 py-2.5 border-t border-[#D6CEBE] bg-[#FBF9F5]">
              <div className="w-full rounded-lg border border-[#1E3A8A]/35 bg-white overflow-hidden shadow-xs">
                <div className="bg-[#0F172A] text-white px-2.5 py-1 flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1 text-[8px] font-bold tracking-[0.12em] uppercase text-[#E2E8F0]">
                    <ShieldCheck className="w-3 h-3 text-[#FDE68A] shrink-0" />
                    <span>Digital Verification Barcode</span>
                  </span>
                  <span className="text-[8.5px] font-mono-tabular font-bold tracking-wider text-[#FDE68A] shrink-0">
                    ID: {barcode.text}
                  </span>
                </div>

                <div className="relative bg-white px-3 py-2 flex items-center justify-center">
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute top-1 left-1.5 w-2.5 h-2.5 border-t-[1.5px] border-l-[1.5px] border-[#1E3A8A]/55"
                  />
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute top-1 right-1.5 w-2.5 h-2.5 border-t-[1.5px] border-r-[1.5px] border-[#1E3A8A]/55"
                  />
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute bottom-1 left-1.5 w-2.5 h-2.5 border-b-[1.5px] border-l-[1.5px] border-[#1E3A8A]/55"
                  />
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute bottom-1 right-1.5 w-2.5 h-2.5 border-b-[1.5px] border-r-[1.5px] border-[#1E3A8A]/55"
                  />

                  {pdf417BarcodeUrl ? (
                    <img
                      src={pdf417BarcodeUrl}
                      alt={`PDF417 Verification Barcode for ${card.name || barcode.text}`}
                      className="w-full max-w-[295px] h-auto block"
                    />
                  ) : (
                    <svg
                      viewBox={`0 0 ${barcode.totalModules} 44`}
                      preserveAspectRatio="none"
                      shapeRendering="crispEdges"
                      role="img"
                      aria-label={`Code 128 Barcode for ${barcode.text}`}
                      className="w-full max-w-[260px] h-10"
                    >
                      <rect x="0" y="0" width={barcode.totalModules} height="44" fill="#FFFFFF" />
                      {barcode.bars.map((bar, idx) => (
                        <rect
                          key={idx}
                          x={bar.x}
                          y="2"
                          width={bar.width}
                          height="40"
                          fill="#000000"
                        />
                      ))}
                    </svg>
                  )}
                </div>

                <div className="bg-[#F8FAFC] border-t border-[#E2E8F0] px-2.5 py-1 flex items-center justify-between gap-2 text-[8px] font-mono-tabular text-[#0F172A]">
                  <span className="font-bold uppercase truncate">
                    {card.name || 'STAFF MEMBER'} · {displayDesignation}
                  </span>
                  <span className="font-semibold text-[#1E3A8A] shrink-0">
                    DOJ: {dojClean} · {card.bloodGroup?.trim() || '—'}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* No-Print QR Payload Verification Preview Helper */}
      <div className="no-print bg-white border border-[#E5E0D8] rounded-xl p-3.5 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#1E3A8A]">
            <QrCode className="w-4 h-4 shrink-0" />
            <span>Front QR &amp; Back PDF417 Barcode Live Verification Ready</span>
          </div>
          <button
            type="button"
            onClick={() => setShowQrInspector((v) => !v)}
            className="inline-flex items-center gap-1 text-xs font-semibold text-[#9A3412] hover:underline"
          >
            {showQrInspector ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
            <span>
              {showQrInspector ? 'Hide QR Decoded Data' : 'Inspect QR Verified Data'}
            </span>
          </button>
        </div>

        {showQrInspector && (
          <pre className="text-[11px] font-mono-tabular bg-[#FBF9F5] border border-[#E5E0D8] rounded-lg p-3 whitespace-pre-wrap text-[#1C1917] leading-relaxed">
            {qrVerificationPayload}
          </pre>
        )}
      </div>
    </div>
  );
};

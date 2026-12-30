import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  CreditCard,
  Download,
  Eye,
  EyeOff,
  FileDown,
  Loader2,
  Mail,
  MapPin,
  QrCode,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import { SchoolSettings } from '../types';
import { encodeCode128B } from '../utils/code128Barcode';
import { generatePdf417SvgDataUrl, toPdf417AsciiPayload } from '../utils/pdf417Barcode';
import { generateVerifiedQrDataUrl } from '../utils/reliableQr';
import {
  downloadElementAsJpg,
  downloadElementAsPdf,
  sanitizeFileBaseName,
} from '../utils/documentExport';
import { resolvePrincipalName } from './PrincipalSignStampBlock';
import {
  IcardRibbonCutSlot,
  IcardSchoolMastheadTitle,
  IcardSignStampBlock,
} from './IcardDesignElements';
import { SchoolLogoEmblem } from './SchoolLogoEmblem';
import { useStaffIcardLogo } from '../context/StaffIcardLogoContext';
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
  const [exportBusy, setExportBusy] = useState<'front' | 'back' | 'pdf' | null>(null);
  const frontCardRef = useRef<HTMLDivElement>(null);
  const backCardRef = useRef<HTMLDivElement>(null);
  const localPairRef = useRef<HTMLDivElement>(null);
  const staffIcardLogoUrl = useStaffIcardLogo();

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

  // Single shared pure-ASCII full-details payload used by BOTH Front QR and Back PDF417 barcode
  // so scanning either side returns identical, complete official details with zero decode errors.
  const fullVerificationPayload = useMemo(() => {
    const mobPart = altMobileClean
      ? `Mob:${card.mobile || settings.phone}|Alt:${altMobileClean}`
      : `Mob:${card.mobile || settings.phone}`;
    const tailLine = `DEO Buxar|UDISE:${settings.udiseCode}`;
    const baseLines = [
      `${isPrincipalIdentity ? 'UMV GANGAULI PRINCIPAL ID' : 'UMV GANGAULI STAFF ID'}|${
        isApproved ? 'APPROVED' : 'PENDING'
      }`,
      `ID:${staffCodeClean}|PRAN:${pranClean}`,
      `Name:${(card.name || 'Staff Member').trim()}`,
      `Post:${displayDesignation}|${card.subject || 'General'}`,
      `Cadre:${displayCadre}|Blood:${card.bloodGroup?.trim() || 'NA'}`,
      `DOB:${dobClean}|DOJ:${dojClean}`,
      mobPart,
      ...(emailClean && emailClean !== '—' ? [`Email:${emailClean}`] : []),
      tailLine,
    ];
    const baseAscii = toPdf417AsciiPayload(baseLines.join('\n'));
    const maxTotalChars = 316;
    const addrBudget = maxTotalChars - baseAscii.length - 7; // "\nAddr:" + margin

    const normalizedAddr = correspondenceClean
      .replace(/\s+/g, ' ')
      .replace(/^Village\s+/i, 'Vill ')
      .replace(/\bBlock\s+/gi, '')
      .replace(/\bDistrict\s+/gi, '')
      .trim();

    const cleanAddr = addrBudget >= 10 && normalizedAddr ? normalizedAddr.slice(0, addrBudget).trim() : '';

    const finalLines = [
      ...baseLines.slice(0, -1),
      ...(cleanAddr ? [`Addr:${cleanAddr}`] : []),
      tailLine,
    ];
    return toPdf417AsciiPayload(finalLines.join('\n'));
  }, [
    isPrincipalIdentity,
    isApproved,
    staffCodeClean,
    pranClean,
    card.name,
    displayDesignation,
    card.subject,
    displayCadre,
    card.bloodGroup,
    dobClean,
    dojClean,
    card.mobile,
    altMobileClean,
    settings.phone,
    emailClean,
    correspondenceClean,
    settings.udiseCode,
  ]);

  useEffect(() => {
    let active = true;
    generateVerifiedQrDataUrl(fullVerificationPayload, {
      scale: 8,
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
  }, [fullVerificationPayload]);

  const barcode = useMemo(() => encodeCode128B(staffCodeClean), [staffCodeClean]);
  const pdf417BarcodeUrl = useMemo(
    () => generatePdf417SvgDataUrl(fullVerificationPayload),
    [fullVerificationPayload]
  );

  const exportBaseName = useMemo(
    () =>
      sanitizeFileBaseName(
        `umvg-${isPrincipalIdentity ? 'principal' : 'staff'}-icard-${staffCodeClean}-${card.name || 'card'}`
      ),
    [isPrincipalIdentity, staffCodeClean, card.name]
  );

  const handleAssignPairRef = (node: HTMLDivElement | null) => {
    localPairRef.current = node;
    if (!cardPairRef) return;
    if (typeof cardPairRef === 'function') {
      cardPairRef(node);
    } else {
      (cardPairRef as React.MutableRefObject<HTMLDivElement | null>).current = node;
    }
  };

  const handlePvcExport = async (mode: 'front' | 'back' | 'pdf') => {
    setExportBusy(mode);
    try {
      if (mode === 'front') {
        await downloadElementAsJpg(frontCardRef.current, `${exportBaseName}-front-pvc-54x85mm`);
      } else if (mode === 'back') {
        await downloadElementAsJpg(backCardRef.current, `${exportBaseName}-back-pvc-54x85mm`);
      } else {
        await downloadElementAsPdf(localPairRef.current, `${exportBaseName}-pvc-54x85mm`);
      }
    } finally {
      setExportBusy(null);
    }
  };

  return (
    <div className="w-full space-y-3">
      {/* Printable Front + Back Pair Container — Exact CR80 PVC (54 × 85.6 mm = 360 × 571 px) */}
      <div className="w-full overflow-x-auto pb-1">
        <div
          ref={handleAssignPairRef}
          className="print-only-area bg-white p-2 rounded-xl min-w-fit"
        >
          <div
            className={`grid ${
              forceTwoColumn
                ? 'grid-cols-2'
                : 'grid-cols-1 md:grid-cols-2 print:grid-cols-2'
            } gap-5 items-start justify-items-center`}
          >
            {/* =============================================================== */}
            {/* FRONT SIDE OF STAFF I-CARD — CR80 PVC 54 × 85.6 mm (360×571px)  */}
            {/* =============================================================== */}
            <div
              ref={frontCardRef}
              data-pvc-card="front"
              className="w-[360px] h-[571px] bg-white border-2 border-[#9A3412] rounded-xl overflow-hidden shadow-md antialiased flex flex-col shrink-0"
            >
              {/* Ribbon / Lanyard Cut Slot Space */}
              <IcardRibbonCutSlot accentBorderColor="#9A3412" compact />

              {/* School Masthead */}
              <div className="bg-[#9A3412] text-white px-3 py-1.5 h-[68px] shrink-0 flex items-center gap-2.5">
                {staffIcardLogoUrl && (
                  <div className="shrink-0 flex items-center justify-center">
                    <SchoolLogoEmblem
                      src={staffIcardLogoUrl}
                      alt="Staff I-Card Official Logo"
                      variant="icard-front"
                    />
                  </div>
                )}
                <div className="min-w-0 flex-1 flex flex-col items-center justify-center text-center space-y-0.5">
                  <p className="text-[7.5px] font-semibold uppercase tracking-[0.11em] text-[#FDE68A] leading-none">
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

              {/* Aligned Title Sub-Bar */}
              <div className="bg-[#1C1917] text-white text-center px-2.5 h-[24px] shrink-0 text-[9.5px] font-bold tracking-[0.08em] uppercase flex items-center justify-center gap-1.5 border-b border-[#9A3412]/30">
                <UserCheck className="w-3 h-3 text-[#FDE68A] shrink-0" />
                <span>
                  {isPrincipalIdentity
                    ? 'Official Principal Identity Card'
                    : 'Official Staff Identity Card'}
                </span>
              </div>

              {/* Front Body: Balanced CR80 Vertical Rhythm (Zero Crop, Zero Clip) */}
              <div className="flex-1 min-h-0 flex flex-col items-center justify-center px-3.5 py-2 gap-2 bg-white overflow-hidden">
                {/* Zero-Crop Auto-Hug Portrait Frame */}
                <div className="h-[108px] w-full flex items-center justify-center shrink-0">
                  <div className="inline-flex rounded-lg overflow-hidden border-2 border-[#9A3412] bg-white shadow-sm ring-1 ring-[#9A3412]/15">
                    <img
                      src={card.photoDataUrl}
                      alt={card.name || 'Staff Photo'}
                      style={{ filter: 'contrast(1.04) saturate(1.06)' }}
                      className="block w-auto h-auto max-w-[116px] max-h-[102px]"
                    />
                  </div>
                </div>

                {/* Staff Identity Header */}
                <div className="w-full text-center flex flex-col items-center shrink-0">
                  <h4 className="font-display text-[15px] font-extrabold text-[#0F172A] leading-tight tracking-[0.02em] uppercase">
                    {card.name || '____________________'}
                  </h4>
                  {card.nameHi && (
                    <p className="text-[11px] font-semibold text-[#1E3A8A] leading-tight mt-[1px]">
                      {card.nameHi}
                    </p>
                  )}
                  <div className="mt-1 inline-flex items-center justify-center px-2.5 py-[2px] rounded bg-[#FFF7ED] border border-[#E6C2A5]">
                    <p className="text-[9.5px] font-bold tracking-[0.04em] text-[#9A3412] uppercase leading-tight">
                      {displayDesignation}
                    </p>
                  </div>
                </div>

                {/* Structured Government ID Details Table */}
                <dl className="w-full rounded-lg border border-[#D8CFC0] overflow-hidden divide-y divide-[#EAE2D3] text-[10.5px] leading-[1.3] bg-white shrink-0">
                  <div className="grid grid-cols-[96px_10px_1fr] items-center px-2.5 py-[3.5px] bg-[#FBF9F5]">
                    <dt className="font-semibold text-[#44403C]">Employee ID</dt>
                    <span aria-hidden="true" className="text-center font-semibold text-[#78716C]">:</span>
                    <dd className="font-extrabold font-mono-tabular text-[#0F172A] pl-1 tracking-[0.02em]">
                      {staffCodeClean}
                    </dd>
                  </div>
                  <div className="grid grid-cols-[96px_10px_1fr] items-center px-2.5 py-[3.5px] bg-white">
                    <dt className="font-semibold text-[#44403C]">Date of Birth</dt>
                    <span aria-hidden="true" className="text-center font-semibold text-[#78716C]">:</span>
                    <dd className="font-semibold font-mono-tabular text-[#0F172A] pl-1">
                      {dobClean}
                    </dd>
                  </div>
                  <div className="grid grid-cols-[96px_10px_1fr] items-center px-2.5 py-[3.5px] bg-[#FBF9F5]">
                    <dt className="font-semibold text-[#44403C]">Date of Joining</dt>
                    <span aria-hidden="true" className="text-center font-semibold text-[#78716C]">:</span>
                    <dd className="font-bold font-mono-tabular text-[#0F172A] pl-1">
                      {dojClean}
                    </dd>
                  </div>
                  <div className="grid grid-cols-[96px_10px_1fr] items-center px-2.5 py-[3.5px] bg-white">
                    <dt className="font-semibold text-[#44403C]">Cadre</dt>
                    <span aria-hidden="true" className="text-center font-semibold text-[#78716C]">:</span>
                    <dd className="font-semibold text-[#0F172A] pl-1">{displayCadre}</dd>
                  </div>
                  <div className="grid grid-cols-[96px_10px_1fr] items-center px-2.5 py-[3.5px] bg-[#FBF9F5]">
                    <dt className="font-semibold text-[#44403C]">Subject</dt>
                    <span aria-hidden="true" className="text-center font-semibold text-[#78716C]">:</span>
                    <dd className="font-semibold text-[#0F172A] pl-1 truncate">
                      {card.subject || '—'}
                    </dd>
                  </div>
                  <div className="grid grid-cols-[96px_10px_1fr] items-center px-2.5 py-[3.5px] bg-white">
                    <dt className="font-semibold text-[#44403C]">Blood Group</dt>
                    <span aria-hidden="true" className="text-center font-semibold text-[#78716C]">:</span>
                    <dd className="font-extrabold text-[#9A3412] pl-1">
                      {card.bloodGroup?.trim() || '—'}
                    </dd>
                  </div>
                  <div className="grid grid-cols-[96px_10px_1fr] items-center px-2.5 py-[3.5px] bg-[#FBF9F5]">
                    <dt className="font-semibold text-[#44403C]">Mobile No.</dt>
                    <span aria-hidden="true" className="text-center font-semibold text-[#78716C]">:</span>
                    <dd className="font-bold font-mono-tabular text-[#0F172A] pl-1">
                      {card.mobile}
                    </dd>
                  </div>
                </dl>
              </div>

              {/* Front Footer: Full-Details QR Code + Divider + Compact Issuing Authority */}
              <div className="px-3 py-1.5 h-[112px] shrink-0 border-t border-[#D6CEBE] bg-[#FBF9F5] flex items-center justify-between gap-2.5">
                <div className="flex flex-col items-center justify-center shrink-0">
                  <div className="p-0.5 bg-white border border-[#9E9382] rounded-md shadow-xs">
                    {qrDataUrl ? (
                      <img
                        src={qrDataUrl}
                        alt={`QR Verification Code for ${card.name || staffCodeClean}`}
                        data-qr-crisp="1"
                        style={{ imageRendering: 'pixelated' }}
                        className="w-[84px] h-[84px] block"
                      />
                    ) : (
                      <div className="w-[84px] h-[84px] flex items-center justify-center bg-[#F5F0E6] text-[8px] text-[#44403C]">
                        QR...
                      </div>
                    )}
                  </div>
                  <p className="text-[6.5px] font-bold text-[#1E3A8A] uppercase tracking-[0.08em] flex items-center gap-0.5 mt-[3px] leading-none">
                    <ShieldCheck className="w-2.5 h-2.5 shrink-0" />
                    <span>Scan · Verify</span>
                  </p>
                </div>

                <div aria-hidden="true" className="w-px self-stretch my-1 bg-[#DED6C8] shrink-0" />

                <div className="flex-1 flex items-center justify-center min-w-0">
                  {isPrincipalIdentity ? (
                    <IcardSignStampBlock
                      settings={settings}
                      authorityNameOverride={DEFAULT_BEO_ISSUING_AUTHORITY_NAME}
                      combinedStampSigUrlOverride={DEFAULT_BEO_STAMP_SIGNATURE_URL}
                      roleLabel={DEFAULT_BEO_ISSUING_AUTHORITY_ROLE}
                      compact
                    />
                  ) : (
                    <IcardSignStampBlock
                      settings={settings}
                      roleLabel="Issuing Authority · Principal"
                      compact
                    />
                  )}
                </div>
              </div>
            </div>

            {/* =============================================================== */}
            {/* BACK SIDE OF STAFF I-CARD — CR80 PVC 54 × 85.6 mm (360×571px)   */}
            {/* =============================================================== */}
            <div
              ref={backCardRef}
              data-pvc-card="back"
              className="w-[360px] h-[571px] bg-white border-2 border-[#1E3A8A] rounded-xl overflow-hidden shadow-md antialiased flex flex-col shrink-0"
            >
              {/* Ribbon / Lanyard Cut Slot Space (Aligned with Front Side) */}
              <IcardRibbonCutSlot accentBorderColor="#1E3A8A" compact />

              {/* Back Header (Exact Datum Match with Front) */}
              <div className="bg-[#1E3A8A] text-white px-3 py-1.5 h-[68px] shrink-0 flex items-center gap-2.5">
                {staffIcardLogoUrl && (
                  <div className="shrink-0 flex items-center justify-center">
                    <SchoolLogoEmblem
                      src={staffIcardLogoUrl}
                      alt="Staff I-Card Official Logo"
                      variant="icard-front"
                    />
                  </div>
                )}
                <div className="min-w-0 flex-1 flex flex-col items-center justify-center text-center space-y-0.5">
                  <p className="text-[7.5px] font-semibold uppercase tracking-[0.11em] text-[#FDE68A] leading-none">
                    Verification &amp; Address Record
                  </p>
                  <h3 className="text-[11.5px] font-extrabold leading-[1.15] tracking-tight text-white uppercase">
                    {isPrincipalIdentity
                      ? 'OFFICIAL PRINCIPAL IDENTITY CARD'
                      : 'OFFICIAL STAFF IDENTITY CARD'}
                  </h3>
                  <p className="text-[9px] font-semibold leading-tight text-[#EEF2FF]">
                    कार्यालय, पत्राचार एवं नियोक्ता विवरण
                  </p>
                </div>
              </div>

              {/* Aligned School Code Sub-Bar (Matches Front h-[24px]) */}
              <div className="bg-[#9A3412] text-white text-center px-2 h-[24px] shrink-0 text-[8px] font-bold tracking-[0.04em] leading-none uppercase flex items-center justify-center border-b border-[#1E3A8A]/25">
                <span>
                  UDISE: {settings.udiseCode} · BSEB: {settings.bsebCode}
                </span>
              </div>

              {/* Back Body: Compact CR80 Layout Leaving Full Height for Scannable PDF417 */}
              <div className="flex-1 min-h-0 flex flex-col justify-between px-3 py-2 gap-1.5 text-[9.5px] bg-white overflow-hidden">
                <div className="space-y-1.5">
                  <div className="px-2.5 py-1.5 rounded-lg bg-[#FBF9F5] border border-[#D8CFC0] border-l-[3px] border-l-[#9A3412] space-y-0.5">
                    <p className="text-[8px] font-bold uppercase tracking-[0.05em] text-[#9A3412] flex items-center gap-1 leading-none">
                      <MapPin className="w-2.5 h-2.5 shrink-0" />
                      <span>Staff Correspondence Address (पत्राचार का पता)</span>
                    </p>
                    <p className="text-[#0F172A] font-semibold leading-[1.28]">
                      {correspondenceClean}
                    </p>
                  </div>

                  <div className="px-2.5 py-1.5 rounded-lg bg-[#FBF9F5] border border-[#D8CFC0] border-l-[3px] border-l-[#1E3A8A] space-y-0.5">
                    <p className="text-[8px] font-bold uppercase tracking-[0.05em] text-[#1E3A8A] flex items-center gap-1 leading-none">
                      <Mail className="w-2.5 h-2.5 shrink-0" />
                      <span>Staff Email ID (ईमेल आईडी)</span>
                    </p>
                    <p className="text-[#0F172A] font-mono-tabular font-bold break-all leading-[1.25]">
                      {emailClean}
                    </p>
                  </div>

                  <div className="grid grid-cols-2 gap-1.5 text-[9.5px]">
                    <div className="px-2 py-1.5 rounded-lg border border-[#D8CFC0] bg-white">
                      <p className="text-[7.5px] font-bold text-[#44403C] uppercase tracking-[0.04em] leading-none">
                        Emergency Contact
                      </p>
                      <p className="font-mono-tabular font-bold text-[#0F172A] mt-0.5 leading-tight">
                        {card.mobile || settings.phone}
                      </p>
                      {altMobileClean && (
                        <p className="font-mono-tabular text-[8.5px] text-[#292524] leading-tight">
                          Alt: {altMobileClean}
                        </p>
                      )}
                    </div>
                    <div className="px-2 py-1.5 rounded-lg border border-[#D8CFC0] bg-white">
                      <p className="text-[7.5px] font-bold text-[#44403C] uppercase tracking-[0.04em] leading-none">
                        PRAN Number
                      </p>
                      <p className="font-mono-tabular font-bold text-[#1E3A8A] mt-0.5 leading-tight">
                        {pranClean}
                      </p>
                      <p className="font-mono-tabular text-[8.5px] text-[#292524] leading-tight">
                        DOJ: <span className="font-bold text-[#0F172A]">{dojClean}</span>
                      </p>
                    </div>
                  </div>

                  {/* Employer Address Box */}
                  <div className="px-2.5 py-1.5 rounded-lg bg-[#EFF6FF] border border-[#93C5FD] border-l-[3px] border-l-[#1E3A8A] space-y-0.5">
                    <p className="text-[8px] font-bold uppercase tracking-[0.05em] text-[#1E3A8A] leading-none">
                      Employer Address (नियोक्ता का पता)
                    </p>
                    <p className="text-[9.5px] font-bold text-[#0F172A] leading-[1.28]">
                      {EMPLOYER_DEO_ADDRESS}
                    </p>
                  </div>
                </div>

                <p className="text-[8px] font-medium text-[#292524] leading-[1.25] border-t border-dashed border-[#B8AD9B] pt-1 text-center shrink-0">
                  Scan QR or Barcode to verify all official card details including PRAN No. and Date
                  of Joining. If found, return to {settings.schoolNameEn} or DEO Office, Buxar.
                </p>
              </div>

              {/* Full-Data PDF417 Digital Verification Barcode Panel (Dedicated CR80 Height — Zero Clipping) */}
              <div className="px-2.5 py-1.5 h-[182px] shrink-0 border-t border-[#D6CEBE] bg-[#FBF9F5] flex items-center">
                <div className="w-full rounded-lg border border-[#1E3A8A]/35 bg-white overflow-hidden shadow-xs flex flex-col">
                  <div className="bg-[#0F172A] text-white px-2.5 py-[3px] flex items-center justify-between gap-2 shrink-0">
                    <span className="inline-flex items-center gap-1 text-[7.5px] font-bold tracking-[0.11em] uppercase text-[#E2E8F0]">
                      <ShieldCheck className="w-2.5 h-2.5 text-[#FDE68A] shrink-0" />
                      <span>Digital Verification Barcode</span>
                    </span>
                    <span className="text-[7.5px] font-mono-tabular font-bold tracking-wider text-[#FDE68A] shrink-0">
                      ID: {barcode.text}
                    </span>
                  </div>

                  <div className="bg-white px-1.5 py-[3px] flex flex-col items-center justify-center">
                    {pdf417BarcodeUrl ? (
                      <img
                        src={pdf417BarcodeUrl}
                        alt={`PDF417 All-Details Barcode for ${card.name || barcode.text}`}
                        data-qr-crisp="1"
                        style={{ imageRendering: 'pixelated' }}
                        className="w-full max-w-[312px] h-auto max-h-[136px] object-contain block bg-white"
                      />
                    ) : (
                      <>
                        <svg
                          viewBox={`0 0 ${barcode.totalModules} 60`}
                          preserveAspectRatio="xMidYMid meet"
                          shapeRendering="crispEdges"
                          data-barcode-crisp="1"
                          role="img"
                          aria-label={`Code 128 Barcode for ${barcode.text}`}
                          className="w-full max-w-[288px] h-[54px] block bg-white"
                        >
                          <rect x="0" y="0" width={barcode.totalModules} height="60" fill="#FFFFFF" />
                          {barcode.bars.map((bar, idx) => (
                            <rect
                              key={idx}
                              x={bar.x}
                              y="2"
                              width={bar.width}
                              height="56"
                              fill="#000000"
                            />
                          ))}
                        </svg>
                        <p className="text-[9px] font-mono-tabular font-bold tracking-[0.24em] text-[#0F172A] mt-0.5 leading-none">
                          {barcode.text}
                        </p>
                      </>
                    )}
                  </div>

                  <div className="bg-[#F8FAFC] border-t border-[#E2E8F0] px-2.5 py-[3px] flex items-center justify-between gap-2 text-[7.5px] font-mono-tabular text-[#0F172A] shrink-0">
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
      </div>

      {/* No-Print Exact CR80 PVC Download Bar */}
      <div className="no-print bg-[#FBF9F5] border border-[#D6CEBE] rounded-xl px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs font-semibold text-[#1C1917]">
          <CreditCard className="w-4 h-4 text-[#9A3412] shrink-0" />
          <span className="font-mono-tabular">CR80 PVC: 54 × 85.6 mm</span>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={exportBusy !== null}
            onClick={() => void handlePvcExport('front')}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-[11px] font-semibold text-[#9A3412] bg-white border border-[#E6C2A5] rounded-lg hover:bg-[#FFF7ED] disabled:opacity-50"
          >
            {exportBusy === 'front' ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Download className="w-3.5 h-3.5" />
            )}
            <span>Front PVC JPG</span>
          </button>
          <button
            type="button"
            disabled={exportBusy !== null}
            onClick={() => void handlePvcExport('back')}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-[11px] font-semibold text-[#1E3A8A] bg-white border border-[#BFDBFE] rounded-lg hover:bg-[#EFF6FF] disabled:opacity-50"
          >
            {exportBusy === 'back' ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Download className="w-3.5 h-3.5" />
            )}
            <span>Back PVC JPG</span>
          </button>
          <button
            type="button"
            disabled={exportBusy !== null}
            onClick={() => void handlePvcExport('pdf')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-bold text-white bg-[#1E3A8A] rounded-lg hover:bg-[#172554] disabled:opacity-50"
          >
            {exportBusy === 'pdf' ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <FileDown className="w-3.5 h-3.5" />
            )}
            <span>2-Page PVC PDF (54×85.6mm)</span>
          </button>
        </div>
      </div>

      {/* No-Print QR / Barcode Payload Verification Preview Helper */}
      <div className="no-print bg-white border border-[#E5E0D8] rounded-xl p-3.5 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#1E3A8A]">
            <QrCode className="w-4 h-4 shrink-0" />
            <span>
              Front QR &amp; Back PDF417 Full-Details Synced ({fullVerificationPayload.length} chars)
            </span>
          </div>
          <button
            type="button"
            onClick={() => setShowQrInspector((v) => !v)}
            className="inline-flex items-center gap-1 text-xs font-semibold text-[#9A3412] hover:underline"
          >
            {showQrInspector ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
            <span>
              {showQrInspector ? 'Hide QR / Barcode Data' : 'Inspect QR / Barcode Data'}
            </span>
          </button>
        </div>

        {showQrInspector && (
          <pre className="text-[11px] font-mono-tabular bg-[#FBF9F5] border border-[#E5E0D8] rounded-lg p-3 whitespace-pre-wrap text-[#1C1917] leading-relaxed">
            {fullVerificationPayload}
          </pre>
        )}
      </div>
    </div>
  );
};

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

  const qrVerificationPayload = useMemo(() => {
    const schoolShort = /uchch\s+madhyamik\s+vidyalaya.*gangauli/i.test(settings.schoolNameEn || '')
      ? 'UMV Gangauli, Buxar'
      : settings.schoolNameEn;

    const lines = [
      isPrincipalIdentity ? 'UMV GANGAULI PRINCIPAL ID' : 'UMV GANGAULI STAFF ID',
      `Status: ${isApproved ? 'APPROVED' : 'PENDING'}`,
      `ID: ${staffCodeClean} | PRAN: ${pranClean}`,
      `Name: ${card.name || 'Staff Member'}`,
      `Post: ${displayDesignation}`,
      `Sub: ${card.subject || 'General'} | Cadre: ${displayCadre}`,
      `DOB: ${dobClean} | DOJ: ${dojClean}`,
      `Blood: ${card.bloodGroup?.trim() || 'NA'} | Mob: ${card.mobile || settings.phone}`,
      `School: ${schoolShort}`,
      `UDISE: ${settings.udiseCode}`,
      `Issued: ${
        isPrincipalIdentity
          ? `${DEFAULT_BEO_ISSUING_AUTHORITY_NAME} (BEO)`
          : `${principalName} (Principal)`
      }`,
    ];
    return lines.join('\n');
  }, [
    isPrincipalIdentity,
    isApproved,
    card.name,
    staffCodeClean,
    pranClean,
    dobClean,
    dojClean,
    displayDesignation,
    displayCadre,
    card.subject,
    card.bloodGroup,
    card.mobile,
    settings.phone,
    settings.schoolNameEn,
    settings.udiseCode,
    principalName,
  ]);

  useEffect(() => {
    let active = true;
    generateVerifiedQrDataUrl(qrVerificationPayload, {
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
  }, [qrVerificationPayload]);

  const barcodePayload = useMemo(() => {
    const cleanAddr = correspondenceClean
      .replace(/\s+/g, ' ')
      .replace(/^Village\s+/i, 'Vill ')
      .replace(/\bBlock\s+/gi, '')
      .replace(/\bDistrict\s+/gi, '')
      .trim()
      .slice(0, 42);
    const mobPart = altMobileClean
      ? `Mob:${card.mobile || settings.phone}|Alt:${altMobileClean}`
      : `Mob:${card.mobile || settings.phone}`;
    const lines = [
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
      ...(cleanAddr ? [`Addr:${cleanAddr}`] : []),
      `DEO Buxar|UDISE:${settings.udiseCode}`,
    ];
    return lines.join('\n');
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

  const barcode = useMemo(() => encodeCode128B(staffCodeClean), [staffCodeClean]);
  const pdf417BarcodeUrl = useMemo(
    () => generatePdf417SvgDataUrl(barcodePayload),
    [barcodePayload]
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
          <div className="w-full max-w-[360px] bg-white border-2 border-[#9A3412] rounded-xl overflow-hidden shadow-md antialiased flex flex-col">
            {/* Ribbon / Lanyard Cut Slot Space */}
            <IcardRibbonCutSlot accentBorderColor="#9A3412" />

            {/* School Masthead */}
            <div className="bg-[#9A3412] text-white px-3 py-2.5 min-h-[86px] flex items-center gap-2.5">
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
                <p className="text-[8px] font-semibold uppercase tracking-[0.12em] text-[#FDE68A] leading-none">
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
            <div className="bg-[#1C1917] text-white text-center px-2.5 h-[34px] text-[10.5px] font-bold tracking-[0.08em] uppercase flex items-center justify-center gap-1.5 border-b border-[#9A3412]/30">
              <UserCheck className="w-3.5 h-3.5 text-[#FDE68A] shrink-0" />
              <span>
                {isPrincipalIdentity
                  ? 'Official Principal Identity Card'
                  : 'Official Staff Identity Card'}
              </span>
            </div>

            {/* Front Body: Balanced Vertical Rhythm (Zero Dead Void) */}
            <div className="flex-1 flex flex-col items-center justify-center px-4 py-3.5 gap-3 bg-white">
              {/* Zero-Crop Auto-Hug Portrait Frame */}
              <div className="h-[146px] w-full flex items-center justify-center shrink-0">
                <div className="inline-flex rounded-lg overflow-hidden border-2 border-[#9A3412] bg-white shadow-sm ring-1 ring-[#9A3412]/15">
                  <img
                    src={card.photoDataUrl}
                    alt={card.name || 'Staff Photo'}
                    style={{ filter: 'contrast(1.04) saturate(1.06)' }}
                    className="block w-auto h-auto max-w-[150px] max-h-[140px]"
                  />
                </div>
              </div>

              {/* Staff Identity Header */}
              <div className="w-full text-center flex flex-col items-center">
                <h4 className="font-display text-[17px] font-extrabold text-[#0F172A] leading-tight tracking-[0.025em] uppercase">
                  {card.name || '____________________'}
                </h4>
                {card.nameHi && (
                  <p className="text-[12.5px] font-semibold text-[#1E3A8A] leading-snug mt-0.5">
                    {card.nameHi}
                  </p>
                )}
                <div className="mt-1.5 inline-flex items-center justify-center px-3 py-0.5 rounded bg-[#FFF7ED] border border-[#E6C2A5]">
                  <p className="text-[10.5px] font-bold tracking-[0.04em] text-[#9A3412] uppercase leading-tight">
                    {displayDesignation}
                  </p>
                </div>
              </div>

              {/* Structured Government ID Details Table */}
              <dl className="w-full rounded-lg border border-[#D8CFC0] overflow-hidden divide-y divide-[#EAE2D3] text-[11px] bg-white">
                <div className="grid grid-cols-[106px_12px_1fr] items-center px-3 py-[6px] bg-[#FBF9F5]">
                  <dt className="font-semibold text-[#44403C]">Employee ID</dt>
                  <span aria-hidden="true" className="text-center font-semibold text-[#78716C]">:</span>
                  <dd className="font-extrabold font-mono-tabular text-[#0F172A] pl-1 tracking-[0.02em]">
                    {staffCodeClean}
                  </dd>
                </div>
                <div className="grid grid-cols-[106px_12px_1fr] items-center px-3 py-[6px] bg-white">
                  <dt className="font-semibold text-[#44403C]">Date of Birth</dt>
                  <span aria-hidden="true" className="text-center font-semibold text-[#78716C]">:</span>
                  <dd className="font-semibold font-mono-tabular text-[#0F172A] pl-1">
                    {dobClean}
                  </dd>
                </div>
                <div className="grid grid-cols-[106px_12px_1fr] items-center px-3 py-[6px] bg-[#FBF9F5]">
                  <dt className="font-semibold text-[#44403C]">Date of Joining</dt>
                  <span aria-hidden="true" className="text-center font-semibold text-[#78716C]">:</span>
                  <dd className="font-bold font-mono-tabular text-[#0F172A] pl-1">
                    {dojClean}
                  </dd>
                </div>
                <div className="grid grid-cols-[106px_12px_1fr] items-center px-3 py-[6px] bg-white">
                  <dt className="font-semibold text-[#44403C]">Cadre</dt>
                  <span aria-hidden="true" className="text-center font-semibold text-[#78716C]">:</span>
                  <dd className="font-semibold text-[#0F172A] pl-1">{displayCadre}</dd>
                </div>
                <div className="grid grid-cols-[106px_12px_1fr] items-center px-3 py-[6px] bg-[#FBF9F5]">
                  <dt className="font-semibold text-[#44403C]">Subject</dt>
                  <span aria-hidden="true" className="text-center font-semibold text-[#78716C]">:</span>
                  <dd className="font-semibold text-[#0F172A] pl-1 truncate">
                    {card.subject || '—'}
                  </dd>
                </div>
                <div className="grid grid-cols-[106px_12px_1fr] items-center px-3 py-[6px] bg-white">
                  <dt className="font-semibold text-[#44403C]">Blood Group</dt>
                  <span aria-hidden="true" className="text-center font-semibold text-[#78716C]">:</span>
                  <dd className="font-extrabold text-[#9A3412] pl-1">
                    {card.bloodGroup?.trim() || '—'}
                  </dd>
                </div>
                <div className="grid grid-cols-[106px_12px_1fr] items-center px-3 py-[6px] bg-[#FBF9F5]">
                  <dt className="font-semibold text-[#44403C]">Mobile No.</dt>
                  <span aria-hidden="true" className="text-center font-semibold text-[#78716C]">:</span>
                  <dd className="font-bold font-mono-tabular text-[#0F172A] pl-1">
                    {card.mobile}
                  </dd>
                </div>
              </dl>
            </div>

            {/* Front Footer: Balanced Verification QR Code + Divider + Centered Authority Signature */}
            <div className="px-3.5 py-2.5 min-h-[120px] border-t border-[#D6CEBE] bg-[#FBF9F5] flex items-center justify-between gap-3">
              <div className="flex flex-col items-center justify-center shrink-0">
                <div className="p-0.5 bg-white border border-[#9E9382] rounded-md shadow-xs">
                  {qrDataUrl ? (
                    <img
                      src={qrDataUrl}
                      alt={`QR Verification Code for ${card.name || staffCodeClean}`}
                      data-qr-crisp="1"
                      style={{ imageRendering: 'pixelated' }}
                      className="w-[86px] h-[86px] block"
                    />
                  ) : (
                    <div className="w-[86px] h-[86px] flex items-center justify-center bg-[#F5F0E6] text-[8px] text-[#44403C]">
                      QR...
                    </div>
                  )}
                </div>
                <p className="text-[7px] font-bold text-[#1E3A8A] uppercase tracking-[0.08em] flex items-center gap-0.5 mt-1 leading-none">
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
                  />
                ) : (
                  <IcardSignStampBlock
                    settings={settings}
                    roleLabel="Issuing Authority · Principal"
                  />
                )}
              </div>
            </div>
          </div>

          {/* =============================================================== */}
          {/* BACK SIDE OF STAFF I-CARD                                       */}
          {/* =============================================================== */}
          <div className="w-full max-w-[360px] bg-white border-2 border-[#1E3A8A] rounded-xl overflow-hidden shadow-md antialiased flex flex-col">
            {/* Ribbon / Lanyard Cut Slot Space (Aligned with Front Side) */}
            <IcardRibbonCutSlot accentBorderColor="#1E3A8A" />

            {/* Back Header (Exact Datum Match with Front) */}
            <div className="bg-[#1E3A8A] text-white px-3 py-2.5 min-h-[86px] flex items-center gap-2.5">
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
                <p className="text-[8px] font-semibold uppercase tracking-[0.12em] text-[#FDE68A] leading-none">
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

            {/* Aligned School Code Sub-Bar (Matches Front h-[34px]) */}
            <div className="bg-[#9A3412] text-white text-center px-2 h-[34px] text-[8.5px] font-bold tracking-[0.04em] leading-[1.2] uppercase flex items-center justify-center border-b border-[#1E3A8A]/25">
              <span>
                UDISE: {settings.udiseCode} · BSEB: {settings.bsebCode}
              </span>
            </div>

            {/* Back Body: Even Vertical Distribution Matching Front */}
            <div className="flex-1 flex flex-col justify-between px-4 py-3.5 gap-2.5 text-[11px] bg-white">
              <div className="space-y-2.5">
                <div className="px-3 py-2 rounded-lg bg-[#FBF9F5] border border-[#D8CFC0] border-l-[3px] border-l-[#9A3412] space-y-0.5">
                  <p className="text-[9.5px] font-bold uppercase tracking-[0.06em] text-[#9A3412] flex items-center gap-1">
                    <MapPin className="w-3 h-3 shrink-0" />
                    <span>Staff Correspondence Address (पत्राचार का पता)</span>
                  </p>
                  <p className="text-[#0F172A] font-semibold leading-snug">
                    {correspondenceClean}
                  </p>
                </div>

                <div className="px-3 py-2 rounded-lg bg-[#FBF9F5] border border-[#D8CFC0] border-l-[3px] border-l-[#1E3A8A] space-y-0.5">
                  <p className="text-[9.5px] font-bold uppercase tracking-[0.06em] text-[#1E3A8A] flex items-center gap-1">
                    <Mail className="w-3 h-3 shrink-0" />
                    <span>Staff Email ID (ईमेल आईडी)</span>
                  </p>
                  <p className="text-[#0F172A] font-mono-tabular font-bold break-all leading-snug">
                    {emailClean}
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-2.5 text-[11px]">
                  <div className="px-2.5 py-2 rounded-lg border border-[#D8CFC0] bg-white">
                    <p className="text-[9px] font-bold text-[#44403C] uppercase tracking-[0.04em]">
                      Emergency Contact
                    </p>
                    <p className="font-mono-tabular font-bold text-[#0F172A] mt-0.5 leading-snug">
                      {card.mobile || settings.phone}
                    </p>
                    {altMobileClean && (
                      <p className="font-mono-tabular text-[10px] text-[#292524] leading-snug">
                        Alt: {altMobileClean}
                      </p>
                    )}
                  </div>
                  <div className="px-2.5 py-2 rounded-lg border border-[#D8CFC0] bg-white">
                    <p className="text-[9px] font-bold text-[#44403C] uppercase tracking-[0.04em]">
                      PRAN Number
                    </p>
                    <p className="font-mono-tabular font-bold text-[#1E3A8A] mt-0.5 leading-snug">
                      {pranClean}
                    </p>
                    <p className="font-mono-tabular text-[10px] text-[#292524] leading-snug">
                      DOJ: <span className="font-bold text-[#0F172A]">{dojClean}</span>
                    </p>
                  </div>
                </div>

                {/* Employer Address Box */}
                <div className="px-3 py-2.5 rounded-lg bg-[#EFF6FF] border border-[#93C5FD] border-l-[3px] border-l-[#1E3A8A] space-y-0.5">
                  <p className="text-[9.5px] font-bold uppercase tracking-[0.06em] text-[#1E3A8A]">
                    Employer Address (नियोक्ता का पता)
                  </p>
                  <p className="text-[11px] font-bold text-[#0F172A] leading-snug">
                    {EMPLOYER_DEO_ADDRESS}
                  </p>
                </div>
              </div>

              <p className="text-[9.5px] font-medium text-[#292524] leading-snug border-t border-dashed border-[#B8AD9B] pt-2 text-center">
                Scan QR or Barcode to verify all official card details including PRAN No. and Date
                of Joining. If found, return to {settings.schoolNameEn} or DEO Office, Buxar.
              </p>
            </div>

            {/* Professional Full-Data PDF417 Digital Verification Barcode Panel (Aligned with Front Footer) */}
            <div className="px-3 py-2.5 min-h-[120px] border-t border-[#D6CEBE] bg-[#FBF9F5] flex items-center">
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

                <div className="bg-white px-2 py-2 flex flex-col items-center justify-center">
                  {pdf417BarcodeUrl ? (
                    <img
                      src={pdf417BarcodeUrl}
                      alt={`PDF417 All-Details Barcode for ${card.name || barcode.text}`}
                      data-qr-crisp="1"
                      style={{ imageRendering: 'pixelated' }}
                      className="w-full max-w-[310px] h-auto block bg-white"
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
                        className="w-full max-w-[296px] h-[54px] block bg-white"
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
            <span>Front QR &amp; Back PDF417 All-Details Barcode Live Verification Ready</span>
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
            {barcodePayload}
          </pre>
        )}
      </div>
    </div>
  );
};

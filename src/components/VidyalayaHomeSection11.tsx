import React, { useState, useEffect } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  FileText,
  CreditCard,
  Award,
  Calendar,
  Clock,
  BookOpen,
  ScrollText,
  LogIn,
  UserCheck,
  Sparkles,
  Facebook,
  MessageCircle,
  Phone,
  ExternalLink,
  Library,
} from 'lucide-react';
import { SchoolLogoEmblem } from './SchoolLogoEmblem';
import {
  AdmissionRecord,
  AppreciationCertificate,
  HolidayEntry,
  LeadershipProfile,
  MarksheetRecord,
  OccasionPhoto,
  PortalSection,
  SchoolNotice,
  SchoolSettings,
  StaffMember,
} from '../types';
import { LibraryMember } from '../types/library';
import { SCHOOL_IMAGES } from '../data/vidyalayaData2';
import { OccasionSlider } from './OccasionSlider4';
import { LeadershipStrip } from './LeadershipStrip4';
import { HomeMobileDownloadTab } from './HomeMobileDownloadTab';
import { SchoolRoadMapSection } from './SchoolRoadMapSection';
import { resolvePrincipalName } from './PrincipalSignStampBlock';
import { formatAnyDateToDdMmYyyy } from '../utils/formValidation';
import { useLanguage } from '../contexts/LanguageContext';
import { getCurrentFinancialYearInfo } from '../types/tdsForm';
import {
  OFFICIAL_FACEBOOK_URL,
  OFFICIAL_WHATSAPP_CHAT_URL,
  OFFICIAL_WHATSAPP_DISPLAY,
} from '../utils/pdfPosterBuilder';

const UDISE_PLUS_LOGIN_URL = 'https://udiseplus.gov.in/#/en/page/statelogin';
const HRMS_BIHAR_URL = 'https://hrms.bihar.gov.in';

interface HomeSectionProps {
  settings: SchoolSettings;
  logoUrl: string;
  staffList: StaffMember[];
  admissions: AdmissionRecord[];
  certificates: AppreciationCertificate[];
  marksheets: MarksheetRecord[];
  libraryMembers?: LibraryMember[];
  occasions: OccasionPhoto[];
  leadershipList: LeadershipProfile[];
  notices: SchoolNotice[];
  holidays: HolidayEntry[];
  loggedInStaff: StaffMember | null;
  leadershipReady?: boolean;
  isAdmin?: boolean;
  onNavigate: (section: PortalSection) => void;
  onVerifyMobile?: (mobile: string) => Promise<unknown>;
  onOpenGalleryManager?: () => void;
  onDeleteOccasion?: (id: string) => Promise<unknown>;
}

export const HomeSection: React.FC<HomeSectionProps> = ({
  settings,
  logoUrl,
  staffList,
  admissions,
  certificates,
  marksheets,
  libraryMembers = [],
  occasions,
  leadershipList,
  notices,
  holidays,
  loggedInStaff,
  leadershipReady = true,
  isAdmin = false,
  onNavigate,
  onVerifyMobile,
  onOpenGalleryManager,
  onDeleteOccasion,
}) => {
  const { isHi, t } = useLanguage();
  const activeStaff = staffList.filter((s) => s.isActive);
  const [slideIndex, setSlideIndex] = useState(0);
  const [isAutoSlide, setIsAutoSlide] = useState(true);
  const currentMonthCode = String(new Date().getMonth() + 1).padStart(2, '0');
  const [holidayMonthFilter, setHolidayMonthFilter] = useState<string>(currentMonthCode);

  const principalDisplayName = resolvePrincipalName(settings);

  const monthNamesHi: Record<string, string> = {
    '01': 'जनवरी',
    '02': 'फरवरी',
    '03': 'मार्च',
    '04': 'अप्रैल',
    '05': 'मई',
    '06': 'जून',
    '07': 'जुलाई',
    '08': 'अगस्त',
    '09': 'सितंबर',
    '10': 'अक्टूबर',
    '11': 'नवंबर',
    '12': 'दिसंबर',
  };

  const monthNamesEn: Record<string, string> = {
    '01': 'Jan',
    '02': 'Feb',
    '03': 'Mar',
    '04': 'Apr',
    '05': 'May',
    '06': 'Jun',
    '07': 'Jul',
    '08': 'Aug',
    '09': 'Sep',
    '10': 'Oct',
    '11': 'Nov',
    '12': 'Dec',
  };

  const formatHolidayRangeLabel = (h: HolidayEntry) => {
    const startParts = h.startDate.split('-');
    const endParts = (h.endDate || h.startDate).split('-');
    if (startParts.length !== 3) return h.startDate;
    const startMonthCode = startParts[1];
    const startMonthLabel = isHi
      ? monthNamesHi[startMonthCode] || startMonthCode
      : monthNamesEn[startMonthCode] || startMonthCode;
    const startDay = startParts[2];
    if (!h.endDate || h.endDate === h.startDate) {
      return `${startDay} ${startMonthLabel}`;
    }
    const endMonthCode = endParts[1] || startMonthCode;
    const endDay = endParts[2] || startDay;
    if (endMonthCode !== startMonthCode) {
      const endMonthLabel = isHi
        ? monthNamesHi[endMonthCode] || endMonthCode
        : monthNamesEn[endMonthCode] || endMonthCode;
      return `${startDay} ${startMonthLabel}–${endDay} ${endMonthLabel}`;
    }
    return `${startDay}–${endDay} ${startMonthLabel}`;
  };

  const currentYearHolidays = holidays.filter((h) => h.startDate.startsWith('2027'));
  const homeHolidayPool = currentYearHolidays.length > 0 ? currentYearHolidays : holidays;
  const visibleHomeHolidays =
    holidayMonthFilter === 'ALL'
      ? homeHolidayPool
      : homeHolidayPool.filter((h) => h.startDate.slice(5, 7) === holidayMonthFilter);

  useEffect(() => {
    if (!isAutoSlide || activeStaff.length <= 1) return;
    const timer = setInterval(() => {
      setSlideIndex((prev) => (prev + 1) % activeStaff.length);
    }, 4500);
    return () => clearInterval(timer);
  }, [isAutoSlide, activeStaff.length]);

  const safeIndex = activeStaff.length > 0 ? slideIndex % activeStaff.length : 0;
  const currentStaff = activeStaff[safeIndex];

  const shiftLabel =
    settings.currentShift === 'Morning'
      ? t('Morning Shift · 06:30 AM - 11:30 AM', 'प्रातःकालीन पाली · 06:30 AM - 11:30 AM')
      : t('Day Shift · 09:30 AM to 04:00 PM', 'दिवा पाली · 09:30 AM to 04:00 PM');

  return (
    <main className="space-y-16 pb-8">
      {/* Top-of-Home-Page Seniority Leadership Strip (Public Read-Only) */}
      <LeadershipStrip leaders={leadershipList} isLoading={!leadershipReady} />

      {/* Institutional Hero Split */}
      <section className="border-b border-[#E5E0D8] bg-white !mt-0">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 lg:py-14">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-stretch">
            {/* Left Column: Bilingual School Masthead with Official Logo & Primary Actions */}
            <div className="lg:col-span-6 flex flex-col justify-between space-y-6">
              <div className="space-y-4">
                <div className="flex items-start gap-4">
                  <div className="shrink-0">
                    <SchoolLogoEmblem
                      src={logoUrl}
                      alt={`${settings.schoolNameEn} Official Emblem`}
                      variant="hero"
                    />
                  </div>

                  <div className="space-y-1.5 min-w-0">
                    <p className="text-xs uppercase tracking-widest text-[#9A3412] font-semibold">
                      {t(
                        'Government of Bihar · Department of Education · Buxar',
                        'बिहार सरकार · शिक्षा विभाग · जिला बक्सर'
                      )}
                    </p>

                    <h1 className="font-display text-2xl sm:text-3xl lg:text-[2.25rem] font-bold text-[#1C1917] leading-[1.15] text-balance">
                      {isHi ? settings.schoolNameHi : settings.schoolNameEn}
                    </h1>

                    <p className="text-lg sm:text-xl font-semibold text-[#1E3A8A]">
                      {isHi ? settings.schoolNameEn : settings.schoolNameHi}
                    </p>
                  </div>
                </div>

                <p className="text-base text-[#44403C] leading-relaxed max-w-xl">
                  {t(
                    'Official academic portal for students, parents, and faculty of Simri Block, Buxar. Access online Bihar Government school admissions, student and staff ID cards, appreciation certificates, school marksheets, syllabus, and circulars.',
                    'सिमरी प्रखंड, बक्सर के छात्र-छात्राओं, अभिभावकों एवं शिक्षकों का आधिकारिक शैक्षणिक पोर्टल। ऑनलाइन बिहार सरकार विद्यालय नामांकन, छात्र एवं शिक्षक पहचान-पत्र, प्रशंसा प्रमाण-पत्र, स्कूल अंकपत्र, पाठ्यक्रम व सूचनाएँ प्राप्त करें।'
                  )}
                </p>
              </div>

              <div className="space-y-4 pt-2">
                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={() => onNavigate('staff-portal')}
                    className="inline-flex items-center gap-2 px-5 py-3 text-sm font-semibold text-white bg-[#15803D] rounded-lg hover:bg-[#166534] transition-colors whitespace-nowrap shrink-0"
                  >
                    {loggedInStaff ? <UserCheck className="w-4 h-4" /> : <LogIn className="w-4 h-4" />}
                    <span>
                      {loggedInStaff
                        ? loggedInStaff.isClassTeacher && loggedInStaff.assignedClass
                          ? t(
                              `Class Teacher Portal (${loggedInStaff.assignedClass})`,
                              `कक्षाध्यापक (Class Teacher) पोर्टल (${loggedInStaff.assignedClass})`
                            )
                          : t(
                              `Staff Portal (${loggedInStaff.name.split(' ')[0]})`,
                              `शिक्षक पोर्टल (${loggedInStaff.name.split(' ')[0]})`
                            )
                        : t(
                            'Staff Login (I-Card & Class Teacher)',
                            'शिक्षक लॉगिन (पहचान-पत्र व कक्षाध्यापक)'
                          )}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigate('admission-id')}
                    className="px-5 py-3 text-sm font-semibold text-white bg-[#1E3A8A] rounded-lg hover:bg-[#172554] transition-colors whitespace-nowrap shrink-0"
                  >
                    {t('Online Admission Form', 'ऑनलाइन नामांकन फॉर्म')}
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigate('motivational-quotes')}
                    className="inline-flex items-center gap-1.5 px-5 py-3 text-sm font-semibold text-white bg-[#9A3412] rounded-lg hover:bg-[#7C2D12] transition-colors whitespace-nowrap shrink-0"
                  >
                    <Sparkles className="w-4 h-4" />
                    <span>{t('200 Motivational Quotes', '200 प्रेरणादायक सुविचार')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const el = document.getElementById('mobile-document-download-tab');
                      el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                    }}
                    className="inline-flex items-center gap-1.5 px-5 py-3 text-sm font-semibold text-white bg-[#B45309] rounded-lg hover:bg-[#92400E] transition-colors whitespace-nowrap shrink-0"
                  >
                    <Phone className="w-4 h-4" />
                    <span>
                      {t('Download by Mobile No.', 'मोबाइल नंबर से डाउनलोड')}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigate('tds-form')}
                    className="inline-flex items-center gap-1.5 px-5 py-3 text-sm font-semibold text-white bg-[#0F766E] rounded-lg hover:bg-[#115E59] transition-colors whitespace-nowrap shrink-0"
                  >
                    <FileText className="w-4 h-4" />
                    <span>
                      {(() => {
                        const fy = getCurrentFinancialYearInfo();
                        return t(`TDS Form (AY ${fy.ayShort})`, `TDS फॉर्म (${fy.ayShort})`);
                      })()}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigate('assets-declaration')}
                    className="inline-flex items-center gap-1.5 px-5 py-3 text-sm font-semibold text-white bg-[#4338CA] rounded-lg hover:bg-[#3730A3] transition-colors whitespace-nowrap shrink-0"
                  >
                    <ScrollText className="w-4 h-4" />
                    <span>
                      {t('Current Assets Declaration', 'Current Assets Declaration')}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigate('e-shikshakosh')}
                    className="inline-flex items-center gap-1.5 px-5 py-3 text-sm font-semibold text-white bg-[#1D4ED8] rounded-lg hover:bg-[#1E40AF] transition-colors whitespace-nowrap shrink-0"
                  >
                    <ExternalLink className="w-4 h-4" />
                    <span>{t('e-Shikshakosh Bihar', 'ई-शिक्षाकोष (e-Shikshakosh)')}</span>
                  </button>
                  <a
                    href={HRMS_BIHAR_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-5 py-3 text-sm font-semibold text-white bg-[#0F766E] rounded-lg hover:bg-[#115E59] transition-colors whitespace-nowrap shrink-0"
                  >
                    <ExternalLink className="w-4 h-4" />
                    <span>HRMS BIHAR</span>
                  </a>
                  <a
                    href={UDISE_PLUS_LOGIN_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-5 py-3 text-sm font-semibold text-white bg-[#0E7490] rounded-lg hover:bg-[#155E75] transition-colors whitespace-nowrap shrink-0"
                  >
                    <ExternalLink className="w-4 h-4" />
                    <span>{t('UDISE+ Login', 'UDISE+ लॉगिन')}</span>
                  </a>
                  <button
                    type="button"
                    onClick={() => onNavigate('school-library')}
                    className="inline-flex items-center gap-1.5 px-5 py-3 text-sm font-semibold text-white bg-[#6D28D9] rounded-lg hover:bg-[#5B21B6] transition-colors whitespace-nowrap shrink-0"
                  >
                    <Library className="w-4 h-4" />
                    <span>{t('School Library', 'स्कूल लाइब्रेरी (Library)')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigate('gs-gk')}
                    className="inline-flex items-center gap-1.5 px-5 py-3 text-sm font-bold text-white bg-[#15803D] rounded-lg hover:bg-[#166534] transition-colors whitespace-nowrap shrink-0 shadow-xs"
                  >
                    <BookOpen className="w-4 h-4" />
                    <span>GS/GK</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigate('exam-marksheet')}
                    className="px-5 py-3 text-sm font-semibold text-[#1C1917] bg-[#FBF9F5] border border-[#D6CEBE] rounded-lg hover:bg-[#F2EDE4] transition-colors whitespace-nowrap shrink-0"
                  >
                    {t('Check Marksheet', 'अंकपत्र देखें')}
                  </button>
                </div>

                <div className="text-xs text-[#57534E] flex flex-wrap items-center gap-x-3 gap-y-1">
                  <span>
                    {t('Principal', 'प्रधानाध्यापक')}: {principalDisplayName}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono-tabular">UDISE {settings.udiseCode}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono-tabular">
                    {t('BSEB Code', 'बीएसईबी कोड')} {settings.bsebCode}
                  </span>
                </div>
              </div>
            </div>

            {/* Right Column: Full-height School Campus Visual */}
            <div className="lg:col-span-6">
              <div className="h-full min-h-[280px] lg:min-h-[380px] rounded-xl overflow-hidden border border-[#E5E0D8] bg-[#F2EDE4] relative">
                <img
                  src={SCHOOL_IMAGES.campusHero}
                  alt="Uchch Madhyamik Vidyalaya Gangauli Simri Buxar Campus"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/35 to-transparent p-5 text-white">
                  <p className="text-xs font-medium text-[#FDE68A]">
                    {t(
                      'Village Gangauli, Post Gangauli, Block Simri, District Buxar, Bihar',
                      'ग्राम गंगौली, पोस्ट गंगौली, प्रखंड सिमरी, जिला बक्सर, बिहार'
                    )}
                  </p>
                  <p className="text-sm font-semibold mt-0.5">
                    {t(
                      'Classes IX to XII (Arts & Science) · Smart Class & Library Enabled',
                      'कक्षा 9 से 12 (कला व विज्ञान) · स्मार्ट क्लास एवं पुस्तकालय सुविधा'
                    )}
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Operational Utility Strip */}
          <div className="mt-10 pt-6 border-t border-[#E5E0D8] grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            <div>
              <p className="text-xs uppercase tracking-wider text-[#78716C]">
                {t('Active School Timings', 'सक्रिय विद्यालय समय')}
              </p>
              <p className="text-sm font-semibold text-[#1C1917] mt-1 font-mono-tabular">
                {shiftLabel}
              </p>
            </div>
            <div>
              <p className="text-xs uppercase tracking-wider text-[#78716C]">
                {t('Office Helpline & Social', 'कार्यालय हेल्पलाइन व सोशल मीडिया')}
              </p>
              <p className="text-sm font-semibold text-[#1C1917] mt-1 font-mono-tabular">
                {settings.phone}
                {settings.alternatePhone ? ` / ${settings.alternatePhone}` : ''}
              </p>
              <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-semibold">
                <a
                  href={OFFICIAL_WHATSAPP_CHAT_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-[#15803D] hover:underline font-mono-tabular"
                >
                  <MessageCircle className="w-3.5 h-3.5" />
                  <span>WhatsApp {OFFICIAL_WHATSAPP_DISPLAY}</span>
                </a>
                <a
                  href={OFFICIAL_FACEBOOK_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-[#1877F2] hover:underline"
                >
                  <Facebook className="w-3.5 h-3.5" />
                  <span>Facebook</span>
                </a>
              </div>
            </div>
            <div>
              <p className="text-xs uppercase tracking-wider text-[#78716C]">
                {t('Official Email', 'आधिकारिक ईमेल')}
              </p>
              <p className="text-sm font-semibold text-[#1C1917] mt-1 truncate">
                {settings.email || '—'}
              </p>
            </div>
            <div>
              <p className="text-xs uppercase tracking-wider text-[#78716C]">
                {t('Faculty Strength', 'कुल शिक्षक व कर्मी')}
              </p>
              <p className="text-sm font-semibold text-[#1C1917] mt-1 font-mono-tabular">
                {activeStaff.length} {t('Registered Staff Members', 'पंजीकृत शिक्षक व कर्मी')}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Dedicated Home Page Mobile-Verified Approved Document Download Tab */}
      <HomeMobileDownloadTab
        settings={settings}
        logoUrl={logoUrl}
        admissions={admissions}
        staffList={staffList}
        certificates={certificates}
        marksheets={marksheets}
        libraryMembers={libraryMembers}
        isAdmin={isAdmin}
        onVerifyMobile={onVerifyMobile}
      />

      {/* Dedicated Home Page Staff Login Tab / Banner */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 !mt-8">
        <div className="bg-[#FFFDF7] border border-[#D6CEBE] rounded-xl p-5 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1">
            <p className="text-xs uppercase tracking-widest text-[#15803D] font-bold">
              {t(
                'Registered Staff & Class Teacher Tab · शिक्षक एवं कक्षाध्यापक लॉगिन',
                'पंजीकृत शिक्षक एवं कक्षाध्यापक (Class Teacher) टैब'
              )}
            </p>
            <h2 className="font-display text-lg sm:text-xl font-bold text-[#1C1917]">
              {loggedInStaff
                ? t(
                    `Welcome, ${loggedInStaff.name}${
                      loggedInStaff.isClassTeacher && loggedInStaff.assignedClass
                        ? ` — Class Teacher (${loggedInStaff.assignedClass})`
                        : ''
                    }`,
                    `स्वागत है, ${loggedInStaff.nameHi || loggedInStaff.name}${
                      loggedInStaff.isClassTeacher && loggedInStaff.assignedClass
                        ? ` — कक्षाध्यापक (Class Teacher) (${loggedInStaff.assignedClass})`
                        : ''
                    }`
                  )
                : t(
                    'Staff Login — Download Self Staff I-Card & Manage Assigned Class',
                    'शिक्षक लॉगिन — अपना स्टाफ पहचान-पत्र डाउनलोड करें और आवंटित कक्षा संभालें'
                  )}
            </h2>
            <p className="text-xs sm:text-sm text-[#57534E]">
              {t(
                'Registered staff can log in to download their official Staff I-Card. Assigned Class Teachers can download their class admission forms, student I-cards, and enter, publish, or download class marksheets.',
                'पंजीकृत शिक्षक लॉगिन कर अपना आधिकारिक स्टाफ आई-कार्ड डाउनलोड कर सकते हैं। नामित कक्षाध्यापक (Class Teacher) अपनी कक्षा के छात्रों के नामांकन फॉर्म, छात्र आई-कार्ड डाउनलोड तथा अंकपत्र मार्क एंट्री, डाउनलोड व प्रकाशित कर सकते हैं।'
              )}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('staff-portal')}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#1E3A8A] rounded-lg hover:bg-[#172554] transition-colors whitespace-nowrap shrink-0"
          >
            {loggedInStaff ? <UserCheck className="w-4 h-4" /> : <LogIn className="w-4 h-4" />}
            <span>
              {loggedInStaff
                ? t('Open Staff Workspace →', 'स्टाफ डैशबोर्ड खोलें →')
                : t('Open Staff Login →', 'शिक्षक लॉगिन खोलें →')}
            </span>
          </button>
        </div>
      </section>

      {/* Home Page Occasion Photo Gallery */}
      <OccasionSlider
        occasions={occasions}
        isAdmin={isAdmin}
        onOpenGalleryManager={onOpenGalleryManager}
        onDeleteOccasion={onDeleteOccasion}
      />

      {/* Home Page Staff Slider (Read-Only Showcase + Staff Login CTA) */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 space-y-8">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[#E5E0D8] pb-5">
          <div className="space-y-1">
            <p className="text-xs uppercase tracking-widest text-[#9A3412] font-semibold">
              {t(
                'Faculty & School Administration · शिक्षक परिचय',
                'शिक्षक एवं विद्यालय प्रशासन परिचय'
              )}
            </p>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#1C1917]">
              {t('Our Teaching & Staff Directory', 'हमारे शिक्षक एवं कर्मी निर्देशिका')}
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => setIsAutoSlide(!isAutoSlide)}
              className="px-3.5 py-2 text-xs font-medium text-[#44403C] bg-white border border-[#D6CEBE] rounded-lg hover:bg-[#F5F0E6] transition-colors whitespace-nowrap"
            >
              {isAutoSlide
                ? t('Pause Slide', 'स्लाइड रोकें')
                : t('Auto Slide', 'ऑटो स्लाइड')}
            </button>
            <button
              type="button"
              onClick={() => onNavigate('staff-portal')}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#15803D] rounded-lg hover:bg-[#166534] transition-colors whitespace-nowrap"
            >
              <LogIn className="w-4 h-4" />
              <span>
                {loggedInStaff
                  ? t('My Staff Dashboard', 'मेरा स्टाफ डैशबोर्ड')
                  : t('Staff Login', 'शिक्षक लॉगिन')}
              </span>
            </button>
          </div>
        </div>

        {/* Featured Active Staff Slide */}
        {currentStaff && (
          <div className="bg-white border border-[#E5E0D8] rounded-xl overflow-hidden">
            <div className="grid grid-cols-1 md:grid-cols-12 items-stretch">
              <div className="md:col-span-4 bg-[#F5F0E6] border-b md:border-b-0 md:border-r border-[#E5E0D8] p-5 sm:p-6 flex items-center justify-center">
                <div className="w-full max-w-[270px] aspect-[4/5] rounded-xl overflow-hidden border border-[#D6CEBE] bg-white p-1.5 shadow-sm flex items-center justify-center">
                  {currentStaff.photoDataUrl ? (
                    <img
                      src={currentStaff.photoDataUrl}
                      alt={currentStaff.name}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-contain object-top rounded-lg"
                    />
                  ) : (
                    <div className="p-6 text-center text-[#78716C] text-sm font-medium">
                      {currentStaff.name}
                    </div>
                  )}
                </div>
              </div>

              <div className="md:col-span-8 p-6 sm:p-8 flex flex-col justify-between space-y-6">
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#57534E]">
                    <span>
                      {currentStaff.teacherType} · ID:{' '}
                      <span className="font-mono-tabular">{currentStaff.staffCode}</span>
                      {currentStaff.pranNumber && (
                        <>
                          {' '}· PRAN:{' '}
                          <span className="font-mono-tabular font-semibold text-[#1E3A8A]">
                            {currentStaff.pranNumber}
                          </span>
                        </>
                      )}
                      {currentStaff.isClassTeacher && currentStaff.assignedClass && (
                        <>
                          {' '}·{' '}
                          <span className="font-semibold text-[#15803D]">
                            {t('Class Teacher (कक्षाध्यापक)', 'कक्षाध्यापक (Class Teacher)')} ({currentStaff.assignedClass})
                          </span>
                        </>
                      )}
                    </span>
                    <span className="font-mono-tabular">
                      {t(
                        `Slide ${safeIndex + 1} of ${activeStaff.length}`,
                        `स्लाइड ${safeIndex + 1} / ${activeStaff.length}`
                      )}
                    </span>
                  </div>

                  <div>
                    <h3 className="font-display text-2xl sm:text-3xl font-bold text-[#1C1917]">
                      {isHi && currentStaff.nameHi ? currentStaff.nameHi : currentStaff.name}
                    </h3>
                    {(isHi ? currentStaff.name : currentStaff.nameHi) && (
                      <p className="text-lg font-medium text-[#1E3A8A] mt-0.5">
                        {isHi ? currentStaff.name : currentStaff.nameHi}
                      </p>
                    )}
                  </div>

                  <p className="text-base font-semibold text-[#9A3412]">
                    {currentStaff.designation}
                  </p>

                  <dl className="grid grid-cols-1 sm:grid-cols-4 gap-4 pt-4 border-t border-[#E5E0D8]">
                    <div>
                      <dt className="text-xs text-[#78716C]">
                        {t('Subject / Department', 'विषय / विभाग')}
                      </dt>
                      <dd className="text-sm font-semibold text-[#1C1917] mt-0.5">
                        {currentStaff.subject}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs text-[#78716C]">{t('Qualification', 'योग्यता')}</dt>
                      <dd className="text-sm font-semibold text-[#1C1917] mt-0.5">
                        {currentStaff.qualification || 'B.Ed. / STET Qualified'}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs text-[#78716C]">
                        {t('Date of Joining', 'योगदान तिथि')}
                      </dt>
                      <dd className="text-sm font-semibold text-[#1C1917] mt-0.5 font-mono-tabular">
                        {formatAnyDateToDdMmYyyy(currentStaff.dateOfJoining, currentStaff.joiningYear)}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs text-[#78716C]">{t('PRAN Number', 'प्राण संख्या')}</dt>
                      <dd className="text-sm font-semibold text-[#1E3A8A] mt-0.5 font-mono-tabular">
                        {currentStaff.pranNumber || '—'}
                      </dd>
                    </div>
                  </dl>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-4 pt-4 border-t border-[#E5E0D8]">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        setSlideIndex((prev) => (prev - 1 + activeStaff.length) % activeStaff.length)
                      }
                      aria-label={t('Previous Staff', 'पिछले शिक्षक')}
                      className="p-2.5 border border-[#D6CEBE] rounded-lg hover:bg-[#F5F0E6] text-[#1C1917] transition-colors"
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setSlideIndex((prev) => (prev + 1) % activeStaff.length)}
                      aria-label={t('Next Staff', 'अगले शिक्षक')}
                      className="p-2.5 border border-[#D6CEBE] rounded-lg hover:bg-[#F5F0E6] text-[#1C1917] transition-colors"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onNavigate('staff-portal')}
                      className="ml-2 px-3.5 py-2 text-xs font-semibold text-[#15803D] border border-[#15803D]/30 rounded-lg hover:bg-[#F0FDF4] transition-colors"
                    >
                      {t('Staff Login & My I-Card', 'शिक्षक लॉगिन व मेरा आई-कार्ड')}
                    </button>
                    <button
                      type="button"
                      onClick={() => onNavigate('certificates')}
                      className="px-3.5 py-2 text-xs font-semibold text-[#9A3412] border border-[#9A3412]/30 rounded-lg hover:bg-[#FFF7ED] transition-colors"
                    >
                      {t('Appreciation Certificate', 'प्रशंसा प्रमाण-पत्र')}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Horizontal Staff Thumbnail Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
          {activeStaff.map((staff, idx) => (
            <button
              key={staff.id}
              type="button"
              onClick={() => setSlideIndex(idx)}
              className={`text-left p-3 rounded-xl border transition-colors bg-white flex flex-col h-full ${
                idx === safeIndex
                  ? 'border-[#1E3A8A] ring-1 ring-[#1E3A8A]'
                  : 'border-[#E5E0D8] hover:border-[#A8A29E]'
              }`}
            >
              <div className="w-full aspect-[4/5] rounded-lg overflow-hidden bg-[#FBF9F5] border border-[#E5E0D8] p-1 mb-2.5 flex items-center justify-center">
                {staff.photoDataUrl ? (
                  <img
                    src={staff.photoDataUrl}
                    alt={staff.name}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-contain object-top rounded-md"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-xs text-[#78716C]">
                    {t('Photo', 'फोटो')}
                  </div>
                )}
              </div>
              <div className="flex-1 flex flex-col justify-start">
                <p className="text-sm font-semibold text-[#1C1917] truncate">
                  {isHi && staff.nameHi ? staff.nameHi : staff.name}
                </p>
                <p className="text-xs text-[#57534E] truncate">{staff.designation}</p>
                <p className="text-xs text-[#9A3412] leading-snug mt-0.5">
                  {staff.isClassTeacher && staff.assignedClass
                    ? `${t('Class Teacher (कक्षाध्यापक)', 'कक्षाध्यापक (Class Teacher)')} · ${staff.assignedClass}`
                    : staff.subject}
                </p>
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* Quick Portal Directory */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 space-y-6">
        <div className="space-y-1">
          <p className="text-xs uppercase tracking-widest text-[#9A3412] font-semibold">
            {t('Digital School Services · विद्यालय सेवाएँ', 'डिजिटल विद्यालय सेवाएँ')}
          </p>
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#1C1917]">
            {t('Student & Administration Portals', 'छात्र एवं प्रशासन पोर्टल')}
          </h2>
        </div>

        {/* Highlighted Ceremonial Appreciation Certificate Banner */}
        <button
          type="button"
          onClick={() => onNavigate('certificates')}
          className="w-full text-left p-6 sm:p-7 bg-[#FFFDF7] border-2 border-[#D97706] rounded-xl hover:border-[#9A3412] transition-colors flex flex-col md:flex-row md:items-center justify-between gap-4"
        >
          <div className="flex items-start gap-4">
            <div className="w-12 h-12 rounded-xl bg-[#9A3412] text-[#FEF3C7] flex items-center justify-center shrink-0">
              <ScrollText className="w-6 h-6" />
            </div>
            <div className="space-y-1">
              <p className="text-xs uppercase tracking-widest text-[#9A3412] font-bold">
                {t('Ceremonial Certificate Studio · प्रशंसा प्रमाण-पत्र', 'प्रशंसा प्रमाण-पत्र स्टूडियो')}
              </p>
              <h3 className="font-display text-xl font-bold text-[#1C1917]">
                {t(
                  'Appreciation Certificates for Student, Principal, Teacher & Clerk',
                  'छात्र, प्रधानाध्यापक, शिक्षक एवं लिपिक हेतु प्रशंसा प्रमाण-पत्र'
                )}
              </h3>
              <p className="text-sm text-[#57534E]">
                {t(
                  'Design ornate, gold-sealed appreciation certificates with bilingual Hindi/English citations, luxury borders, recipient portraits, and protected PDF downloading.',
                  'हिंदी/अंग्रेजी प्रशस्ति-पत्र, स्वर्ण मुहर, आकर्षक बॉर्डर, फोटो और सुरक्षित पीडीएफ डाउनलोड के साथ प्रशंसा प्रमाण-पत्र बनाएँ।'
                )}
              </p>
            </div>
          </div>
          <span className="text-sm font-semibold text-[#9A3412] whitespace-nowrap shrink-0">
            {t('Open Certificate Studio →', 'प्रमाण-पत्र स्टूडियो खोलें →')}
          </span>
        </button>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {[
            {
              icon: Sparkles,
              title: t(
                '200 Student Motivational Quotes (Free PDF & JPG)',
                '200 छात्र प्रेरणा सुविचार (निःशुल्क PDF व स्टेटस JPG)'
              ),
              desc: t(
                'Read 200 inspiring quotes, download the full 200-quote PDF without approval, and design 1080×1920 WhatsApp Status JPGs.',
                '200 प्रेरणादायक सुविचार पढ़ें, बिना अनुमोदन संपूर्ण PDF डाउनलोड करें और 1080×1920 व्हाट्सएप स्टेटस JPG बनाएँ।'
              ),
              target: 'motivational-quotes' as PortalSection,
            },
            {
              icon: LogIn,
              title: t(
                'Staff Login & Class Teacher Portal',
                'शिक्षक लॉगिन व कक्षाध्यापक (Class Teacher) पोर्टल'
              ),
              desc: t(
                'Registered staff log in to download self I-cards; Class Teachers manage class admission forms, student I-cards, marks entry & result publishing.',
                'पंजीकृत शिक्षक लॉगिन कर अपना आई-कार्ड डाउनलोड करें; कक्षाध्यापक (Class Teacher) अपनी कक्षा के नामांकन, छात्र आई-कार्ड, अंक एंट्री व रिजल्ट संभालें।'
              ),
              target: 'staff-portal' as PortalSection,
            },
            {
              icon: FileText,
              title: t('Admission Form (नामांकन प्रपत्र)', 'ऑनलाइन नामांकन प्रपत्र'),
              desc: t(
                'Bihar Govt school online admission registration with APAAR ID, category, and printable receipt.',
                'अपार आईडी, कोटि व प्रिंट रसीद के साथ बिहार सरकार विद्यालय ऑनलाइन नामांकन पंजीकरण।'
              ),
              target: 'admission-id' as PortalSection,
            },
            {
              icon: CreditCard,
              title: t('Student & Staff I-Cards (पहचान पत्र)', 'छात्र एवं शिक्षक पहचान-पत्र'),
              desc: t(
                'Instant printable Student ID cards and Staff ID cards with PRAN No., Date of Joining, QR & Barcode.',
                'प्राण नंबर, योगदान तिथि, QR कोड व बारकोड के साथ छात्र व शिक्षक पहचान-पत्र तुरंत प्रिंट करें।'
              ),
              target: 'admission-id' as PortalSection,
            },
            {
              icon: Award,
              title: t('Marksheet Maker & Publishing', 'अंकपत्र निर्माण एवं प्रकाशन'),
              desc: t(
                'Create official school marksheets, calculate division & grade, publish online, and print results.',
                'स्कूल अंकपत्र बनाएँ, डिवीज़न व ग्रेड गणना करें, ऑनलाइन प्रकाशित व प्रिंट करें।'
              ),
              target: 'exam-marksheet' as PortalSection,
            },
            {
              icon: Calendar,
              title: t('Exam Schedule (परीक्षा कार्यक्रम)', 'परीक्षा कार्यक्रम व समय-सारणी'),
              desc: t(
                'View and print Sent-Up, Half-Yearly, and Annual exam timetables or circulars for all classes.',
                'सभी कक्षाओं के सेंट-अप, अर्धवार्षिक और वार्षिक परीक्षा समय-सारणी देखें व प्रिंट करें।'
              ),
              target: 'exam-marksheet' as PortalSection,
            },
            {
              icon: BookOpen,
              title: t(
                'Bihar Board Syllabus & Notice Board',
                'बिहार बोर्ड पाठ्यक्रम व सूचना पट्ट'
              ),
              desc: t(
                'Class 9 to 12 SCERT/NCERT subject syllabus and latest official school circulars.',
                'कक्षा 9 से 12 का एससीईआरटी/एनसीईआरटी पाठ्यक्रम और विद्यालय की नवीनतम सूचनाएँ।'
              ),
              target: 'syllabus-notice' as PortalSection,
            },
            {
              icon: Clock,
              title: t('School Timings & Bihar Holidays', 'विद्यालय समय व बिहार अवकाश'),
              desc: t(
                'Live Day/Morning shift bell timings and official Bihar Education Department 2026 holiday list.',
                'दिवा/प्रातः पाली घंटी समय-सारणी और बिहार शिक्षा विभाग 2026 की आधिकारिक अवकाश सूची।'
              ),
              target: 'timings-holiday' as PortalSection,
            },
            {
              icon: FileText,
              title: (() => {
                const fy = getCurrentFinancialYearInfo();
                return t(
                  `TDS Form (AY ${fy.assessmentYear} · 5-Page PDF)`,
                  `TDS फॉर्म (${fy.assessmentYear} · 5-पेज PDF)`
                );
              })(),
              desc: t(
                'Exact blank Income-Tax Schedule, Form 16 Part-A & Part-B (Portrait) and Monthly Salary Statement (Landscape) with auto-calculation & PDF export.',
                'हूबहू रिक्त आयकर अनुसूची, फॉर्म 16 भाग-A व B (पोर्ट्रेट) और मासिक वेतन विवरणी (लैंडस्केप) ऑटो-गणना व PDF डाउनलोड सहित।'
              ),
              target: 'tds-form' as PortalSection,
            },
            {
              icon: ScrollText,
              title: (() => {
                const fy = getCurrentFinancialYearInfo();
                return t(
                  `Current Assets Declaration (${fy.fyShort} · 4-Page PDF)`,
                  `Current Assets Declaration (${fy.fyShort} · 4-पेज PDF)`
                );
              })(),
              desc: t(
                'Blank annual Assets & Liabilities Declaration form with auto-alignment, Print Preview, and exact 4-page PDF download (Page 1 Landscape, Pages 2–4 Portrait).',
                'ऑटो-अलाइनमेंट, प्रिंट प्रीव्यू और हूबहू 4-पेज PDF डाउनलोड (पेज 1 लैंडस्केप, पेज 2–4 पोर्ट्रेट) के साथ वार्षिक चल-अचल संपत्ति घोषणा पत्र।'
              ),
              target: 'assets-declaration' as PortalSection,
            },
            {
              icon: ExternalLink,
              title: t(
                'e-Shikshakosh Bihar (Login & Class-Wise Sync)',
                'ई-शिक्षाकोष बिहार (लॉगिन व कक्षा-वार छात्र कॉपी)'
              ),
              desc: t(
                'Direct official link to eshikshakosh.bihar.gov.in/login plus 1-click class-wise student CSV/Excel copy into this school portal.',
                'eshikshakosh.bihar.gov.in/login का सीधा आधिकारिक लिंक और ई-शिक्षाकोष CSV/Excel से छात्रों को एक क्लिक में कक्षा-वार कॉपी करने की सुविधा।'
              ),
              target: 'e-shikshakosh' as PortalSection,
            },
            {
              icon: ExternalLink,
              title: 'HRMS BIHAR',
              desc: t(
                'Direct official link to hrms.bihar.gov.in for Bihar Government employee HRMS login, pay slip, service book, and HR services.',
                'बिहार सरकार कर्मचारी HRMS लॉगिन, वेतन पर्ची, सेवा पुस्तिका एवं HR सेवाओं के लिए hrms.bihar.gov.in का सीधा आधिकारिक लिंक।'
              ),
              externalUrl: HRMS_BIHAR_URL,
            },
            {
              icon: Library,
              title: t(
                'School Library (Login & New Librarian Registration)',
                'स्कूल लाइब्रेरी (लॉगिन व नया लाइब्रेरियन पंजीकरण)'
              ),
              desc: t(
                'Complete 9-module Library system: Accession, Barcode Labels, Student/Staff Cards, Issue-Return, Book Bank, Periodicals, Audit, No-Dues & Reports. Admin approval required for new IDs.',
                '9 मॉड्यूल वाला पूर्ण पुस्तकालय सॉफ्टवेयर: अधिग्रहण, बारकोड लेबल, आई-कार्ड, इश्यू-रिटर्न, बुक बैंक, पत्रिकाएँ, स्टॉक वेरिफिकेशन, नो-ड्यूज व रिपोर्ट्स।'
              ),
              target: 'school-library' as PortalSection,
            },
            {
              icon: BookOpen,
              title: 'GS/GK — बिहार विशेष, करेंट अफेयर्स (700), महेश वर्णवाल & LUCENT',
              desc: t(
                'Bihar Special (400), rolling 18-month Current Affairs (700) with daily auto-update & auto-cleanup, plus Mahesh Barnwal (A–G) and LUCENT.',
                'बिहार विशेष (400), रोलिंग 18 माह करेंट अफेयर्स (700 — दैनिक ऑटो-अपडेट व पुराना डेटा स्वतः हटने सहित), महेश वर्णवाल (A–G) व लुसेंट।'
              ),
              target: 'gs-gk' as PortalSection,
            },
            {
              icon: ExternalLink,
              title: t(
                'UDISE+ Login (Official State Login)',
                'UDISE+ लॉगिन (आधिकारिक राज्य लॉगिन)'
              ),
              desc: t(
                'Direct official link to udiseplus.gov.in/#/en/page/statelogin for school UDISE+ state login, student profile, teacher profile, and school report updates.',
                'स्कूल UDISE+ स्टेट लॉगिन, छात्र प्रोफाइल, शिक्षक प्रोफाइल और स्कूल रिपोर्ट अपडेट करने के लिए udiseplus.gov.in/#/en/page/statelogin का सीधा आधिकारिक लिंक।'
              ),
              externalUrl: UDISE_PLUS_LOGIN_URL,
            },
          ].map((item) => {
            const Icon = item.icon;
            if ('externalUrl' in item && item.externalUrl) {
              return (
                <a
                  key={item.title}
                  href={item.externalUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-left p-6 bg-white border border-[#E5E0D8] rounded-xl hover:border-[#0E7490] transition-colors flex flex-col justify-between gap-4"
                >
                  <div className="space-y-2.5">
                    <Icon className="w-5 h-5 text-[#0E7490]" />
                    <h3 className="text-base font-bold text-[#1C1917]">{item.title}</h3>
                    <p className="text-sm text-[#57534E] leading-relaxed">{item.desc}</p>
                  </div>
                  <span className="text-xs font-semibold text-[#0E7490]">
                    {t('Open UDISE+ Login →', 'UDISE+ लॉगिन खोलें →')}
                  </span>
                </a>
              );
            }
            return (
              <button
                key={item.target + item.title}
                type="button"
                onClick={() => onNavigate(item.target)}
                className="text-left p-6 bg-white border border-[#E5E0D8] rounded-xl hover:border-[#1E3A8A] transition-colors flex flex-col justify-between gap-4"
              >
                <div className="space-y-2.5">
                  <Icon className="w-5 h-5 text-[#1E3A8A]" />
                  <h3 className="text-base font-bold text-[#1C1917]">{item.title}</h3>
                  <p className="text-sm text-[#57534E] leading-relaxed">{item.desc}</p>
                </div>
                <span className="text-xs font-semibold text-[#1E3A8A]">
                  {t('Open Module →', 'मॉड्यूल खोलें →')}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Campus Spotlight + Latest Notices & Upcoming Holidays */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-5 bg-white border border-[#E5E0D8] rounded-xl overflow-hidden flex flex-col">
          <div className="aspect-[4/3] overflow-hidden bg-[#F5F0E6]">
            <img
              src={SCHOOL_IMAGES.classroom}
              alt="Classroom Learning at Uchch Madhyamik Vidyalaya Gangauli"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          </div>
          <div className="p-6 space-y-2">
            <p className="text-xs uppercase tracking-wider text-[#9A3412] font-semibold">
              {t('Academic Discipline & Mission Daksh', 'शैक्षणिक अनुशासन एवं मिशन दक्ष')}
            </p>
            <h3 className="font-display text-xl font-bold text-[#1C1917]">
              {t('75% Attendance & Daily Smart Classes', '75% उपस्थिति एवं नियमित स्मार्ट क्लास')}
            </h3>
            <p className="text-sm text-[#57534E] leading-relaxed">
              {t(
                'Regular classroom attendance, practical science labs, and special Mission Daksh guidance prepare students of Gangauli and Simri for Bihar Board Matric & Intermediate merit lists.',
                'नियमित कक्षा उपस्थिति, प्रायोगिक विज्ञान प्रयोगशाला एवं मिशन दक्ष मार्गदर्शन गंगौली और सिमरी के छात्रों को बिहार बोर्ड मैट्रिक व इंटरमीडिएट मेधा सूची के लिए तैयार करते हैं।'
              )}
            </p>
          </div>
        </div>

        <div className="lg:col-span-7 space-y-6">
          <div className="bg-white border border-[#E5E0D8] rounded-xl p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-[#E5E0D8] pb-3">
              <h3 className="font-display text-xl font-bold text-[#1C1917]">
                {t('Latest Notice Board · सूचना पट्ट', 'नवीनतम सूचना पट्ट')}
              </h3>
              <button
                type="button"
                onClick={() => onNavigate('syllabus-notice')}
                className="text-xs font-semibold text-[#1E3A8A] hover:underline"
              >
                {t('View All Notices', 'सभी सूचनाएँ देखें')}
              </button>
            </div>
            <div className="divide-y divide-[#E5E0D8]">
              {notices.slice(0, 3).map((n) => (
                <div key={n.id} className="py-3 first:pt-0 last:pb-0 space-y-1">
                  <div className="text-xs text-[#78716C] flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-[#9A3412]">
                      {n.isUrgent ? t('URGENT', 'अति आवश्यक') : n.category}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono-tabular">{n.publishDate}</span>
                    {n.noticeNumber && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono-tabular">{n.noticeNumber}</span>
                      </>
                    )}
                  </div>
                  <p className="text-sm font-semibold text-[#1C1917]">
                    {isHi && n.titleHi ? n.titleHi : n.title}
                  </p>
                  {(isHi ? n.title : n.titleHi) && (
                    <p className="text-xs text-[#44403C]">{isHi ? n.title : n.titleHi}</p>
                  )}
                </div>
              ))}
            </div>
          </div>

          <div className="bg-white border border-[#E5E0D8] rounded-xl p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5E0D8] pb-3">
              <div>
                <h3 className="font-display text-xl font-bold text-[#1C1917]">
                  {t('Bihar School Holiday Highlights (2027)', 'बिहार विद्यालय अवकाश झलकियाँ (2027)')}
                </h3>
                <p className="text-[11px] font-semibold text-[#9A3412] mt-0.5">
                  {t(
                    'Bihar Education Dept. Calendar 2027 · Total 69 Days (9 Sundays, 60 Working Days)',
                    'शिक्षा विभाग, बिहार अवकाश तालिका 2027 · कुल 69 दिन (रविवार: 9, कार्यदिवस: 60)'
                  )}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('timings-holiday')}
                className="text-xs font-semibold text-[#1E3A8A] hover:underline"
              >
                {t('Full Holiday Calendar', 'संपूर्ण अवकाश तालिका')}
              </button>
            </div>

            <div className="bg-[#FFFBEB] border border-[#FDE68A] rounded-lg px-3 py-2 text-[11px] text-[#92400E] flex flex-wrap items-center gap-x-4 gap-y-1 font-medium">
              <span>
                {t(
                  'Summer Vacation: 02–21 June (20 Days)',
                  'ग्रीष्मकालीन अवकाश: 02–21 जून (20 दिन)'
                )}
              </span>
              <span aria-hidden="true">·</span>
              <span>
                {t(
                  'Diwali / Chhath: 29 Oct–05 Nov (8 Days)',
                  'दीपावली / छठ पूजा: 29 अक्टू–05 नव (8 दिन)'
                )}
              </span>
              <span aria-hidden="true">·</span>
              <span>
                {t(
                  'Winter Vacation: 25–31 Dec (7 Days)',
                  'शीतकालीन अवकाश: 25–31 दिसम्बर (7 दिन)'
                )}
              </span>
            </div>

            <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
              {[
                { code: 'ALL', label: t('All Months', 'सभी माह') },
                ...Object.keys(monthNamesHi).map((code) => ({
                  code,
                  label: isHi ? monthNamesHi[code] : monthNamesEn[code],
                })),
              ].map((m) => (
                <button
                  key={m.code}
                  type="button"
                  onClick={() => setHolidayMonthFilter(m.code)}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-semibold whitespace-nowrap shrink-0 transition-colors border ${
                    holidayMonthFilter === m.code
                      ? 'bg-[#1E3A8A] text-white border-[#1E3A8A]'
                      : 'bg-[#FBF9F5] text-[#44403C] border-[#E5E0D8] hover:border-[#1E3A8A]'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>

            <div className="max-h-[340px] overflow-y-auto pr-1 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {visibleHomeHolidays.length === 0 ? (
                <div className="col-span-full py-8 px-4 text-center rounded-lg bg-[#FBF9F5] border border-dashed border-[#E5E0D8]">
                  <p className="text-sm font-semibold text-[#44403C]">
                    {t('No holidays listed for this month.', 'इस माह में कोई अवकाश दर्ज नहीं है।')}
                  </p>
                </div>
              ) : (
                visibleHomeHolidays.map((h) => (
                  <div key={h.id} className="p-3 rounded-lg bg-[#FBF9F5] border border-[#E5E0D8]">
                    <div className="flex items-center justify-between gap-2 text-xs text-[#9A3412] font-mono-tabular font-semibold">
                      <span>{formatHolidayRangeLabel(h)}</span>
                      <span className="text-[#1E3A8A]">
                        {h.daysCount} {h.daysCount > 1 ? t('Days', 'दिन') : t('Day', 'दिन')}
                      </span>
                    </div>
                    <p className="text-sm font-semibold text-[#1C1917] mt-0.5">
                      {isHi && h.titleHi ? h.titleHi : h.title}
                    </p>
                    {(isHi ? h.title : h.titleHi) && (
                      <p className="text-[11px] text-[#57534E]">{isHi ? h.title : h.titleHi}</p>
                    )}
                  </div>
                ))
              )}
            </div>

            <p className="text-[11px] text-[#57534E] border-t border-[#E5E0D8] pt-2.5 leading-relaxed">
              {t(
                'Note: Muslim festival dates may vary based on moon sighting. Republic Day, Independence Day & Gandhi Jayanti celebrations will be held in school.',
                'नोट: मुस्लिम त्योहारों की तिथियाँ चाँद दिखने के अनुसार बदल सकती हैं। गणतंत्र दिवस, स्वतंत्रता दिवस और गांधी जयंती पर विद्यालय में समारोह आयोजित होंगे।'
              )}
            </p>
          </div>
        </div>
      </section>

      {/* Interactive School Road Map & Live Google Map Section */}
      <SchoolRoadMapSection settings={settings} />
    </main>
  );
};

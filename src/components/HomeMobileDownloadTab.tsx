import React, { useMemo, useRef, useState } from 'react';
import {
  Award,
  Ban,
  CheckCircle2,
  Clock,
  CreditCard,
  Eye,
  FileText,
  Lock,
  Phone,
  RotateCcw,
  Search,
  UserCheck,
} from 'lucide-react';
import {
  AdmissionRecord,
  AppreciationCertificate,
  ApprovalStatus,
  MarksheetRecord,
  SchoolSettings,
  StaffMember,
} from '../types';
import { SCHOOL_IMAGES } from '../data/vidyalayaData2';
import { resolveApprovalStatus } from '../hooks/useVidyalayaDataStore9';
import { formatAnyDateToDdMmYyyy, normalizeMobileDigits } from '../utils/formValidation';
import { CertificateLandscapeSheet } from './CertificateLandscapeSheet3';
import { StaffIdCardData, StaffIdentityCardPair } from './StaffIdentityCardPair4';
import { ClassTeacherSignBlock, PrincipalSignStampBlock } from './PrincipalSignStampBlock';
import {
  IcardClassTeacherSignBlock,
  IcardRibbonCutSlot,
  IcardSignStampBlock,
} from './IcardDesignElements';
import { DocumentExportButtons } from './DocumentExportButtons';
import { downloadElementAsJpg, downloadElementAsPdf } from '../utils/documentExport';
import { useLanguage } from '../contexts/LanguageContext';

interface HomeMobileDownloadTabProps {
  settings: SchoolSettings;
  logoUrl: string;
  admissions: AdmissionRecord[];
  staffList: StaffMember[];
  certificates: AppreciationCertificate[];
  marksheets: MarksheetRecord[];
  onVerifyMobile?: (mobile: string) => Promise<unknown>;
}

type DocCategory = 'form' | 'student-id' | 'staff-id' | 'certificate' | 'marksheet';
type FilterMode = 'all' | 'forms' | 'icards' | 'certificates' | 'marksheets';

type MatchedDocumentItem =
  | {
      key: string;
      category: 'form';
      typeLabel: string;
      title: string;
      subtitle: string;
      referenceNo: string;
      approvalStatus: ApprovalStatus;
      isApproved: boolean;
      record: AdmissionRecord;
    }
  | {
      key: string;
      category: 'student-id';
      typeLabel: string;
      title: string;
      subtitle: string;
      referenceNo: string;
      approvalStatus: ApprovalStatus;
      isApproved: boolean;
      record: AdmissionRecord;
    }
  | {
      key: string;
      category: 'staff-id';
      typeLabel: string;
      title: string;
      subtitle: string;
      referenceNo: string;
      approvalStatus: ApprovalStatus;
      isApproved: boolean;
      record: StaffMember;
    }
  | {
      key: string;
      category: 'certificate';
      typeLabel: string;
      title: string;
      subtitle: string;
      referenceNo: string;
      approvalStatus: ApprovalStatus;
      isApproved: boolean;
      record: AppreciationCertificate;
    }
  | {
      key: string;
      category: 'marksheet';
      typeLabel: string;
      title: string;
      subtitle: string;
      referenceNo: string;
      approvalStatus: ApprovalStatus;
      isApproved: boolean;
      record: MarksheetRecord;
    };

export const HomeMobileDownloadTab: React.FC<HomeMobileDownloadTabProps> = ({
  settings,
  logoUrl,
  admissions,
  staffList,
  certificates,
  marksheets,
  onVerifyMobile,
}) => {
  const { t } = useLanguage();
  const [mobileInput, setMobileInput] = useState('');
  const [searchedMobile, setSearchedMobile] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [filterMode, setFilterMode] = useState<FilterMode>('all');
  const [selectedDocKey, setSelectedDocKey] = useState<string | null>(null);
  const [exportNotice, setExportNotice] = useState('');
  const previewRef = useRef<HTMLDivElement>(null);

  const matchedItems = useMemo<MatchedDocumentItem[]>(() => {
    if (searchedMobile.length !== 10) return [];
    const items: MatchedDocumentItem[] = [];

    // 1. Admission Forms & Student I-Cards
    admissions.forEach((a) => {
      const p1 = normalizeMobileDigits(a.phone);
      const p2 = normalizeMobileDigits(a.alternatePhone);
      if (p1 !== searchedMobile && p2 !== searchedMobile) return;

      const status = resolveApprovalStatus(
        a.approvalStatus || a.status,
        a.downloadApproved ?? a.status === 'Approved'
      );
      const isApproved = status === 'Approved';

      items.push({
        key: `form-${a.id}`,
        category: 'form',
        typeLabel: t('Admission Form', 'नामांकन प्रपत्र'),
        title: a.studentName,
        subtitle: `${a.className} (${a.stream || 'General'}) · ${a.academicYear}`,
        referenceNo: a.admissionNo,
        approvalStatus: status,
        isApproved,
        record: a,
      });

      items.push({
        key: `stuid-${a.id}`,
        category: 'student-id',
        typeLabel: t('Student I-Card', 'छात्र पहचान-पत्र'),
        title: a.studentName,
        subtitle: `${a.className} · Roll: ${a.rollNo || 'TBD'}`,
        referenceNo: a.admissionNo,
        approvalStatus: status,
        isApproved,
        record: a,
      });
    });

    // 2. Staff I-Cards
    staffList.forEach((s) => {
      const p1 = normalizeMobileDigits(s.mobileForIdCard);
      const p2 = normalizeMobileDigits(s.alternateMobile);
      if (p1 !== searchedMobile && p2 !== searchedMobile) return;

      const status = resolveApprovalStatus(s.approvalStatus, s.downloadApproved ?? false);
      const isApproved = status === 'Approved';

      items.push({
        key: `stfid-${s.id}`,
        category: 'staff-id',
        typeLabel: t('Staff I-Card (Front & Back)', 'स्टाफ पहचान-पत्र'),
        title: s.name,
        subtitle: `${s.designation} · ${s.subject}`,
        referenceNo: s.pranNumber ? `${s.staffCode} · PRAN ${s.pranNumber}` : s.staffCode,
        approvalStatus: status,
        isApproved,
        record: s,
      });
    });

    // 3. Appreciation Certificates
    certificates.forEach((c) => {
      const p1 = normalizeMobileDigits(c.mobile);
      const p2 = normalizeMobileDigits(c.alternateMobile);
      if (p1 !== searchedMobile && p2 !== searchedMobile) return;

      const status = resolveApprovalStatus(c.approvalStatus, c.downloadApproved ?? false);
      const isApproved = status === 'Approved';

      items.push({
        key: `cert-${c.id}`,
        category: 'certificate',
        typeLabel: t('Appreciation Certificate', 'प्रशंसा प्रमाण-पत्र'),
        title: c.recipientName,
        subtitle: `${c.awardTitle} · ${c.designationOrClass}`,
        referenceNo: c.certificateNo,
        approvalStatus: status,
        isApproved,
        record: c,
      });
    });

    // 4. Marksheets
    marksheets.forEach((m) => {
      const p1 = normalizeMobileDigits(m.mobile);
      const p2 = normalizeMobileDigits(m.alternateMobile);
      if (p1 !== searchedMobile && p2 !== searchedMobile) return;

      const status = resolveApprovalStatus(m.approvalStatus, m.downloadApproved ?? m.isPublished);
      const isApproved = status === 'Approved';

      items.push({
        key: `ms-${m.id}`,
        category: 'marksheet',
        typeLabel: t('Official Marksheet', 'आधिकारिक अंकपत्र'),
        title: m.studentName,
        subtitle: `${m.className} · ${m.examName} (${m.resultStatus})`,
        referenceNo: `${m.rollCode} / ${m.rollNo}`,
        approvalStatus: status,
        isApproved,
        record: m,
      });
    });

    return items;
  }, [searchedMobile, admissions, staffList, certificates, marksheets, t]);

  const filteredItems = useMemo(() => {
    if (filterMode === 'all') return matchedItems;
    if (filterMode === 'forms') return matchedItems.filter((i) => i.category === 'form');
    if (filterMode === 'icards')
      return matchedItems.filter((i) => i.category === 'student-id' || i.category === 'staff-id');
    if (filterMode === 'certificates')
      return matchedItems.filter((i) => i.category === 'certificate');
    return matchedItems.filter((i) => i.category === 'marksheet');
  }, [matchedItems, filterMode]);

  const activePreviewItem = useMemo(() => {
    if (!selectedDocKey) return null;
    const found = matchedItems.find((i) => i.key === selectedDocKey);
    return found && found.isApproved ? found : null;
  }, [matchedItems, selectedDocKey]);

  const handleSearchSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setExportNotice('');

    const digits = normalizeMobileDigits(mobileInput);
    if (digits.length !== 10) {
      setSearchedMobile('');
      setSelectedDocKey(null);
      setErrorMsg(
        t(
          'Please enter the valid 10-digit mandatory mobile number provided in your form.',
          'कृपया फॉर्म में दिया गया सही 10-अंकीय अनिवार्य मोबाइल नंबर दर्ज करें।'
        )
      );
      return;
    }

    setSearchedMobile(digits);
    setFilterMode('all');

    // Sync download session if approved records exist
    if (onVerifyMobile) {
      onVerifyMobile(digits).catch(() => {});
    }

    // Auto-select the first approved document after state updates
    const hasAdmApproved = admissions.find(
      (a) =>
        (normalizeMobileDigits(a.phone) === digits ||
          normalizeMobileDigits(a.alternatePhone) === digits) &&
        resolveApprovalStatus(
          a.approvalStatus || a.status,
          a.downloadApproved ?? a.status === 'Approved'
        ) === 'Approved'
    );
    if (hasAdmApproved) {
      setSelectedDocKey(`form-${hasAdmApproved.id}`);
      return;
    }
    const hasStaffApproved = staffList.find(
      (s) =>
        (normalizeMobileDigits(s.mobileForIdCard) === digits ||
          normalizeMobileDigits(s.alternateMobile) === digits) &&
        resolveApprovalStatus(s.approvalStatus, s.downloadApproved ?? false) === 'Approved'
    );
    if (hasStaffApproved) {
      setSelectedDocKey(`stfid-${hasStaffApproved.id}`);
      return;
    }
    const hasCertApproved = certificates.find(
      (c) =>
        (normalizeMobileDigits(c.mobile) === digits ||
          normalizeMobileDigits(c.alternateMobile) === digits) &&
        resolveApprovalStatus(c.approvalStatus, c.downloadApproved ?? false) === 'Approved'
    );
    if (hasCertApproved) {
      setSelectedDocKey(`cert-${hasCertApproved.id}`);
      return;
    }
    const hasMsApproved = marksheets.find(
      (m) =>
        (normalizeMobileDigits(m.mobile) === digits ||
          normalizeMobileDigits(m.alternateMobile) === digits) &&
        resolveApprovalStatus(m.approvalStatus, m.downloadApproved ?? m.isPublished) === 'Approved'
    );
    if (hasMsApproved) {
      setSelectedDocKey(`ms-${hasMsApproved.id}`);
      return;
    }
    setSelectedDocKey(null);
  };

  const handleResetSearch = () => {
    setMobileInput('');
    setSearchedMobile('');
    setSelectedDocKey(null);
    setErrorMsg('');
    setExportNotice('');
    setFilterMode('all');
  };

  const getFileBaseName = (item: MatchedDocumentItem) => {
    const cleanRef = item.referenceNo.replace(/[^a-zA-Z0-9\-]/g, '-');
    return `${item.category}-${cleanRef}-${item.title}`;
  };

  const handleDirectExport = async (item: MatchedDocumentItem, format: 'jpg' | 'pdf' | 'print') => {
    if (!item.isApproved) return;
    const needsSwitch = selectedDocKey !== item.key;
    if (needsSwitch) {
      setSelectedDocKey(item.key);
      await new Promise((resolve) => setTimeout(resolve, 180));
    }
    const base = getFileBaseName(item);
    if (format === 'jpg') {
      const ok = await downloadElementAsJpg(previewRef.current, base);
      setExportNotice(
        ok
          ? t('JPG downloaded successfully.', 'JPG सफलतापूर्वक डाउनलोड हो गया।')
          : t('Preview opened below — click Download JPG.', 'नीचे प्रीव्यू खुला है — JPG डाउनलोड पर क्लिक करें।')
      );
    } else if (format === 'pdf') {
      const ok = await downloadElementAsPdf(previewRef.current, base);
      setExportNotice(
        ok
          ? t('PDF downloaded successfully.', 'PDF सफलतापूर्वक डाउनलोड हो गया।')
          : t('Preview opened below — click Download PDF.', 'नीचे प्रीव्यू खुला है — PDF डाउनलोड पर क्लिक करें।')
      );
    } else {
      window.print();
    }
  };

  const renderCategoryIcon = (cat: DocCategory) => {
    if (cat === 'form') return <FileText className="w-4 h-4 text-[#1E3A8A] shrink-0" />;
    if (cat === 'student-id' || cat === 'staff-id')
      return <CreditCard className="w-4 h-4 text-[#9A3412] shrink-0" />;
    if (cat === 'certificate') return <Award className="w-4 h-4 text-[#B45309] shrink-0" />;
    return <UserCheck className="w-4 h-4 text-[#15803D] shrink-0" />;
  };

  const renderStatusText = (status: ApprovalStatus) => {
    if (status === 'Approved') {
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#15803D]">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{t('Approved by Admin · Ready to Download', 'एडमिन द्वारा स्वीकृत · डाउनलोड के लिए तैयार')}</span>
        </span>
      );
    }
    if (status === 'Rejected') {
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#B91C1C]">
          <Ban className="w-4 h-4 shrink-0" />
          <span>{t('Rejected by Admin', 'एडमिन द्वारा अस्वीकृत')}</span>
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#B45309]">
        <Clock className="w-4 h-4 shrink-0" />
        <span>{t('Pending for Admin Approval', 'एडमिन स्वीकृति लंबित')}</span>
      </span>
    );
  };

  const staffCardFromMember = (s: StaffMember): StaffIdCardData => ({
    staffCode: s.staffCode,
    name: s.name,
    nameHi: s.nameHi || '',
    designation: s.designation,
    subject: s.subject,
    teacherType: s.teacherType,
    joiningYear: s.joiningYear || '2024',
    dateOfJoining: formatAnyDateToDdMmYyyy(s.dateOfJoining, s.joiningYear || '2024'),
    pranNumber: s.pranNumber || '',
    bloodGroup: s.bloodGroup || 'O+',
    mobile: s.mobileForIdCard || settings.phone,
    alternateMobile: s.alternateMobile || '',
    email: s.email || '',
    correspondenceAddress: s.correspondenceAddress || settings.address,
    photoDataUrl: s.photoDataUrl || SCHOOL_IMAGES.teacherMale,
  });

  const approvedCount = matchedItems.filter((i) => i.isApproved).length;
  const pendingCount = matchedItems.filter((i) => i.approvalStatus === 'Pending').length;

  return (
    <section
      id="mobile-document-download-tab"
      className="max-w-7xl mx-auto px-4 sm:px-6 !mt-8"
      aria-labelledby="mobile-doc-tab-heading"
    >
      <div className="bg-white border border-[#D6CEBE] rounded-xl p-5 sm:p-7 space-y-6">
        {/* Header + Search Bar */}
        <div className="no-print flex flex-col lg:flex-row lg:items-end justify-between gap-5 border-b border-[#E5E0D8] pb-5">
          <div className="space-y-1.5 max-w-2xl">
            <p className="text-xs uppercase tracking-widest text-[#1E3A8A] font-bold">
              {t(
                'Mobile Number Document Portal · एडमिन स्वीकृति के बाद डाउनलोड',
                'मोबाइल नंबर द्वारा फॉर्म, प्रमाण-पत्र व आई-कार्ड डाउनलोड टैब'
              )}
            </p>
            <h2
              id="mobile-doc-tab-heading"
              className="font-display text-xl sm:text-2xl font-bold text-[#1C1917] text-balance"
            >
              {t(
                'Download Approved Form, Certificate & I-Card',
                'फॉर्म में दिए गए मोबाइल नंबर से अपना फॉर्म, प्रमाण-पत्र व आई-कार्ड डाउनलोड करें'
              )}
            </h2>
            <p className="text-xs sm:text-sm text-[#57534E] leading-relaxed">
              {t(
                'Enter the mandatory 10-digit mobile number submitted in your Admission Form, Student/Staff I-Card, Certificate, or Marksheet. Approved records unlock instantly in JPG & PDF formats.',
                'नामांकन फॉर्म, छात्र/स्टाफ आई-कार्ड, प्रमाण-पत्र या अंकपत्र में दर्ज अपना अनिवार्य 10-अंकीय मोबाइल नंबर डालें। एडमिन अप्रूवल के बाद JPG और PDF तुरंत डाउनलोड करें।'
              )}
            </p>
          </div>

          <form
            autoComplete="off"
            onSubmit={handleSearchSubmit}
            className="w-full lg:w-auto lg:min-w-[440px] flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5"
          >
            <div className="relative flex-1">
              <Phone className="w-4 h-4 text-[#78716C] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="tel"
                inputMode="numeric"
                maxLength={15}
                value={mobileInput}
                onChange={(e) => {
                  setMobileInput(e.target.value);
                  if (errorMsg) setErrorMsg('');
                }}
                placeholder={t('Enter 10-digit mobile number', '10-अंकीय मोबाइल नंबर दर्ज करें')}
                aria-label={t('Mandatory 10-digit Mobile Number', 'अनिवार्य 10-अंकीय मोबाइल नंबर')}
                className="w-full pl-10 pr-3.5 py-2.5 text-sm border border-[#D6CEBE] rounded-lg font-mono-tabular bg-[#FBF9F5] focus:bg-white focus:outline-none focus:border-[#1E3A8A]"
              />
            </div>

            <button
              type="submit"
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#1E3A8A] hover:bg-[#172554] rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <Search className="w-4 h-4 shrink-0" />
              <span>{t('Find Documents', 'दस्तावेज़ खोजें')}</span>
            </button>

            {(searchedMobile || mobileInput) && (
              <button
                type="button"
                onClick={handleResetSearch}
                title={t('Clear & Reset', 'साफ़ / रीसेट करें')}
                className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 text-xs font-semibold text-[#44403C] bg-[#FBF9F5] border border-[#D6CEBE] hover:bg-[#F2EDE4] rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                <RotateCcw className="w-3.5 h-3.5 shrink-0" />
                <span>{t('Reset', 'रीसेट')}</span>
              </button>
            )}
          </form>
        </div>

        {/* Inline Validation Error */}
        {errorMsg && (
          <div className="no-print px-4 py-3 rounded-lg bg-[#FEF2F2] border border-[#FECACA] text-xs font-semibold text-[#B91C1C]">
            {errorMsg}
          </div>
        )}

        {/* Export feedback */}
        {exportNotice && (
          <div className="no-print px-4 py-2.5 rounded-lg bg-[#F0FDF4] border border-[#BBF7D0] text-xs font-semibold text-[#15803D] flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{exportNotice}</span>
          </div>
        )}

        {/* Search Results */}
        {searchedMobile.length === 10 && (
          <div className="space-y-5">
            {matchedItems.length === 0 ? (
              <div className="no-print p-5 rounded-xl bg-[#FBF9F5] border border-[#E5E0D8] text-center space-y-1.5">
                <p className="text-sm font-bold text-[#1C1917]">
                  {t(
                    `No form, certificate, or I-card found for +91 ${searchedMobile}`,
                    `मोबाइल नंबर +91 ${searchedMobile} से जुड़ा कोई फॉर्म, प्रमाण-पत्र या आई-कार्ड नहीं मिला`
                  )}
                </p>
                <p className="text-xs text-[#57534E]">
                  {t(
                    'Please verify the 10-digit mandatory mobile number entered while submitting your form, or submit a new application first.',
                    'कृपया फॉर्म भरते समय दर्ज किए गए 10-अंकीय अनिवार्य मोबाइल नंबर की जाँच करें या पहले नया आवेदन सबमिट करें।'
                  )}
                </p>
              </div>
            ) : (
              <>
                {/* Summary + Segmented Filter Controls */}
                <div className="no-print flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-[#57534E]">
                    <span className="font-semibold text-[#1C1917] font-mono-tabular">
                      +91 {searchedMobile}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>
                      {matchedItems.length} {t('Document(s) Found', 'दस्तावेज़ मिले')}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-semibold text-[#15803D]">
                      {approvedCount} {t('Approved', 'स्वीकृत')}
                    </span>
                    {pendingCount > 0 && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="font-semibold text-[#B45309]">
                          {pendingCount} {t('Pending', 'लंबित')}
                        </span>
                      </>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-1 p-1 bg-[#F2EDE4] rounded-lg">
                    {[
                      { id: 'all' as FilterMode, label: t('All', 'सभी') },
                      { id: 'forms' as FilterMode, label: t('Forms', 'फॉर्म') },
                      { id: 'icards' as FilterMode, label: t('I-Cards', 'आई-कार्ड') },
                      { id: 'certificates' as FilterMode, label: t('Certificates', 'प्रमाण-पत्र') },
                      { id: 'marksheets' as FilterMode, label: t('Marksheets', 'अंकपत्र') },
                    ].map((tab) => (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setFilterMode(tab.id)}
                        className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
                          filterMode === tab.id
                            ? 'bg-white text-[#1E3A8A] shadow-xs'
                            : 'text-[#57534E] hover:text-[#1C1917]'
                        }`}
                      >
                        {tab.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Matching Records List */}
                <div className="no-print divide-y divide-[#E5E0D8] border border-[#E5E0D8] rounded-xl overflow-hidden bg-[#FBF9F5]">
                  {filteredItems.map((item) => {
                    const isSelected = activePreviewItem?.key === item.key;
                    return (
                      <div
                        key={item.key}
                        className={`p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 transition-colors ${
                          isSelected ? 'bg-[#EFF6FF]' : 'bg-white'
                        }`}
                      >
                        <div className="space-y-1.5 min-w-0">
                          <div className="flex flex-wrap items-center gap-2 text-xs text-[#57534E]">
                            {renderCategoryIcon(item.category)}
                            <span className="font-bold text-[#1C1917]">{item.typeLabel}</span>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono-tabular">{item.referenceNo}</span>
                            <span aria-hidden="true">·</span>
                            {renderStatusText(item.approvalStatus)}
                          </div>

                          <h3 className="text-base font-bold text-[#1C1917] truncate">
                            {item.title}
                          </h3>
                          <p className="text-xs text-[#57534E]">{item.subtitle}</p>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                          {item.isApproved ? (
                            <>
                              <button
                                type="button"
                                onClick={() => setSelectedDocKey(item.key)}
                                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap ${
                                  isSelected
                                    ? 'bg-[#1E3A8A] text-white border-[#1E3A8A]'
                                    : 'bg-white text-[#1E3A8A] border-[#BFDBFE] hover:bg-[#EFF6FF]'
                                }`}
                              >
                                <Eye className="w-3.5 h-3.5 shrink-0" />
                                <span>
                                  {isSelected
                                    ? t('Previewing', 'प्रीव्यू सक्रिय')
                                    : t('Preview', 'प्रीव्यू देखें')}
                                </span>
                              </button>
                              <DocumentExportButtons
                                compact
                                onDownloadJpg={() => handleDirectExport(item, 'jpg')}
                                onDownloadPdf={() => handleDirectExport(item, 'pdf')}
                                onPrint={() => handleDirectExport(item, 'print')}
                              />
                            </>
                          ) : (
                            <span className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#57534E] bg-[#F2EDE4] border border-[#D6CEBE] rounded-lg whitespace-nowrap">
                              <Lock className="w-3.5 h-3.5 shrink-0" />
                              <span>
                                {item.approvalStatus === 'Rejected'
                                  ? t('Locked · Rejected by Admin', 'लॉक · एडमिन द्वारा अस्वीकृत')
                                  : t(
                                      'Unlocks After Admin Approval',
                                      'एडमिन अप्रूवल के बाद डाउनलोड खुलेगा'
                                    )}
                              </span>
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Live Approved Document Preview + Direct Export Area */}
                {activePreviewItem && (
                  <div className="pt-4 border-t border-[#E5E0D8] space-y-4">
                    <div className="no-print flex flex-wrap items-center justify-between gap-3">
                      <div className="space-y-0.5">
                        <p className="text-xs uppercase tracking-wider text-[#15803D] font-bold">
                          {t(
                            'Verified Official Document Preview · सत्यापित दस्तावेज़',
                            'सत्यापित आधिकारिक दस्तावेज़ प्रीव्यू'
                          )}
                        </p>
                        <p className="text-sm font-bold text-[#1C1917]">
                          {activePreviewItem.typeLabel} — {activePreviewItem.title}
                        </p>
                      </div>

                      <DocumentExportButtons
                        onDownloadJpg={() => handleDirectExport(activePreviewItem, 'jpg')}
                        onDownloadPdf={() => handleDirectExport(activePreviewItem, 'pdf')}
                        onPrint={() => handleDirectExport(activePreviewItem, 'print')}
                      />
                    </div>

                    {/* 1. Admission Form Preview */}
                    {activePreviewItem.category === 'form' && (
                      <div
                        ref={previewRef}
                        className="print-only-area bg-white border-2 border-[#1C1917] rounded-xl p-6 sm:p-8 max-w-3xl mx-auto space-y-6"
                      >
                        <div className="flex items-center gap-4 border-b-2 border-[#1C1917] pb-4">
                          <img
                            src={logoUrl}
                            alt={`${settings.schoolNameEn} Logo`}
                            referrerPolicy="no-referrer"
                            className="w-16 h-16 rounded-full object-contain bg-white border border-[#D6CEBE] p-0.5 shrink-0"
                          />
                          <div className="flex-1 text-center space-y-1">
                            <p className="text-xs uppercase tracking-widest text-[#9A3412] font-semibold">
                              Government of Bihar · Department of Education
                            </p>
                            <h3 className="font-display text-xl sm:text-2xl font-bold text-[#1C1917]">
                              {settings.schoolNameEn}
                            </h3>
                            <p className="text-base font-semibold text-[#1E3A8A]">
                              {settings.schoolNameHi}
                            </p>
                            <p className="text-xs text-[#57534E]">
                              Official Admission Form / Acknowledgement · Session{' '}
                              {activePreviewItem.record.academicYear}
                            </p>
                          </div>
                          {activePreviewItem.record.photoDataUrl && (
                            <div className="w-16 h-20 rounded-lg overflow-hidden border border-[#1C1917] bg-[#F5F0E6] shrink-0">
                              <img
                                src={activePreviewItem.record.photoDataUrl}
                                alt={activePreviewItem.record.studentName}
                                className="w-full h-full object-cover"
                              />
                            </div>
                          )}
                        </div>

                        <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3 text-sm">
                          <div className="border-b border-dashed border-[#E5E0D8] pb-1.5">
                            <dt className="text-xs text-[#78716C]">Admission / Application No</dt>
                            <dd className="font-bold font-mono-tabular text-[#1C1917]">
                              {activePreviewItem.record.admissionNo}
                            </dd>
                          </div>
                          <div className="border-b border-dashed border-[#E5E0D8] pb-1.5">
                            <dt className="text-xs text-[#78716C]">Class &amp; Stream</dt>
                            <dd className="font-semibold text-[#1C1917]">
                              {activePreviewItem.record.className} (
                              {activePreviewItem.record.stream || 'General'})
                            </dd>
                          </div>
                          <div className="border-b border-dashed border-[#E5E0D8] pb-1.5">
                            <dt className="text-xs text-[#78716C]">Student Name</dt>
                            <dd className="font-semibold text-[#1C1917]">
                              {activePreviewItem.record.studentName}
                            </dd>
                          </div>
                          <div className="border-b border-dashed border-[#E5E0D8] pb-1.5">
                            <dt className="text-xs text-[#78716C]">Father&apos;s Name</dt>
                            <dd className="text-[#1C1917]">
                              {activePreviewItem.record.fatherName}
                            </dd>
                          </div>
                          <div className="border-b border-dashed border-[#E5E0D8] pb-1.5">
                            <dt className="text-xs text-[#78716C]">Mother&apos;s Name</dt>
                            <dd className="text-[#1C1917]">
                              {activePreviewItem.record.motherName}
                            </dd>
                          </div>
                          <div className="border-b border-dashed border-[#E5E0D8] pb-1.5">
                            <dt className="text-xs text-[#78716C]">Mobile Number</dt>
                            <dd className="font-mono-tabular text-[#1C1917]">
                              {activePreviewItem.record.phone}
                              {activePreviewItem.record.alternatePhone
                                ? ` · Alt: ${activePreviewItem.record.alternatePhone}`
                                : ''}
                            </dd>
                          </div>
                          <div className="border-b border-dashed border-[#E5E0D8] pb-1.5">
                            <dt className="text-xs text-[#78716C]">Date of Birth &amp; Gender</dt>
                            <dd className="font-mono-tabular text-[#1C1917]">
                              {activePreviewItem.record.dob} · {activePreviewItem.record.gender}
                            </dd>
                          </div>
                          <div className="border-b border-dashed border-[#E5E0D8] pb-1.5">
                            <dt className="text-xs text-[#78716C]">Category / Blood Group</dt>
                            <dd className="text-[#1C1917]">
                              {activePreviewItem.record.category} /{' '}
                              {activePreviewItem.record.bloodGroup || 'O+'}
                            </dd>
                          </div>
                          <div className="sm:col-span-2 border-b border-dashed border-[#E5E0D8] pb-1.5">
                            <dt className="text-xs text-[#78716C]">Permanent Address</dt>
                            <dd className="text-[#1C1917]">{activePreviewItem.record.address}</dd>
                          </div>
                        </dl>

                        <div className="flex flex-wrap items-start justify-between gap-6 pt-4 border-t border-[#E5E0D8] text-xs text-[#57534E]">
                          <ClassTeacherSignBlock
                            settings={settings}
                            variant="form"
                            roleLabel="Class Teacher / Admission Incharge"
                          />
                          <PrincipalSignStampBlock
                            settings={settings}
                            variant="form"
                            roleLabel="Issuing Authority · Pradhanaadhyapak (Principal)"
                            subLabel="Official Stamp & Signature"
                          />
                        </div>
                      </div>
                    )}

                    {/* 2. Student I-Card Preview */}
                    {activePreviewItem.category === 'student-id' && (
                      <div className="flex justify-center">
                        <div
                          ref={previewRef}
                          className="print-only-area w-full max-w-[360px] bg-white border-2 border-[#1E3A8A] rounded-xl overflow-hidden shadow-sm"
                        >
                          <IcardRibbonCutSlot accentBorderColor="#1E3A8A" />
                          <div className="bg-[#1E3A8A] text-white px-3.5 py-3 flex items-center gap-3">
                            <img
                              src={logoUrl}
                              alt={`${settings.schoolNameEn} Logo`}
                              referrerPolicy="no-referrer"
                              className="w-12 h-12 rounded-full object-contain bg-white p-0.5 shrink-0"
                            />
                            <div className="min-w-0 flex-1 text-left space-y-0.5">
                              <p className="text-[9px] uppercase tracking-widest text-[#FDE68A]">
                                Govt. of Bihar · Education Department
                              </p>
                              <h3 className="text-[11px] font-bold leading-tight">
                                {settings.schoolNameEn}
                              </h3>
                              <p className="text-[10px] font-medium text-[#E0E7FF]">
                                {settings.schoolNameHi}
                              </p>
                            </div>
                          </div>
                          <div className="bg-[#9A3412] text-white text-center py-1 text-[10.5px] font-semibold tracking-wider uppercase">
                            Student Identity Card · {activePreviewItem.record.academicYear} · UDISE{' '}
                            {settings.udiseCode}
                          </div>
                          <div className="p-4 flex flex-col items-center space-y-3.5">
                            <div className="w-28 h-32 rounded-lg overflow-hidden border-2 border-[#1E3A8A] bg-[#F5F0E6]">
                              <img
                                src={
                                  activePreviewItem.record.photoDataUrl || SCHOOL_IMAGES.classroom
                                }
                                alt={activePreviewItem.record.studentName}
                                className="w-full h-full object-cover"
                              />
                            </div>
                            <div className="text-center">
                              <h4 className="font-display text-lg font-bold text-[#1C1917]">
                                {activePreviewItem.record.studentName}
                              </h4>
                              <p className="text-xs font-semibold text-[#1E3A8A]">
                                {activePreviewItem.record.className} (
                                {activePreviewItem.record.stream || 'General'}) · Roll No:{' '}
                                <span className="font-mono-tabular">
                                  {activePreviewItem.record.rollNo || 'TBD'}
                                </span>
                              </p>
                            </div>
                            <dl className="w-full text-xs space-y-1.5 border-t border-[#E5E0D8] pt-3">
                              <div className="flex justify-between gap-2">
                                <dt className="text-[#78716C]">Admission No:</dt>
                                <dd className="font-semibold font-mono-tabular text-[#1C1917]">
                                  {activePreviewItem.record.admissionNo}
                                </dd>
                              </div>
                              <div className="flex justify-between gap-2">
                                <dt className="text-[#78716C]">Father&apos;s Name:</dt>
                                <dd className="font-medium text-[#1C1917] text-right">
                                  {activePreviewItem.record.fatherName}
                                </dd>
                              </div>
                              <div className="flex justify-between gap-2">
                                <dt className="text-[#78716C]">Date of Birth:</dt>
                                <dd className="font-mono-tabular text-[#1C1917]">
                                  {activePreviewItem.record.dob}
                                </dd>
                              </div>
                              <div className="flex justify-between gap-2">
                                <dt className="text-[#78716C]">Blood Group:</dt>
                                <dd className="font-semibold text-[#9A3412]">
                                  {activePreviewItem.record.bloodGroup || 'O+'}
                                </dd>
                              </div>
                              <div className="flex justify-between gap-2">
                                <dt className="text-[#78716C]">Contact:</dt>
                                <dd className="font-mono-tabular text-[#1C1917] text-right">
                                  {activePreviewItem.record.phone}
                                </dd>
                              </div>
                              <div className="flex justify-between gap-2">
                                <dt className="text-[#78716C] shrink-0">Address:</dt>
                                <dd className="text-[#1C1917] text-right">
                                  {activePreviewItem.record.address}
                                </dd>
                              </div>
                            </dl>
                            <div className="w-full flex items-start justify-between gap-2 pt-2.5 border-t border-[#E5E0D8]">
                              <IcardClassTeacherSignBlock settings={settings} />
                              <IcardSignStampBlock
                                settings={settings}
                                roleLabel="Issuing Authority · Principal"
                              />
                            </div>
                          </div>
                        </div>
                      </div>
                    )}

                    {/* 3. Staff I-Card Front + Back Preview */}
                    {activePreviewItem.category === 'staff-id' && (
                      <StaffIdentityCardPair
                        card={staffCardFromMember(activePreviewItem.record)}
                        settings={settings}
                        logoUrl={logoUrl}
                        isApproved={activePreviewItem.isApproved}
                        cardPairRef={previewRef}
                      />
                    )}

                    {/* 4. Appreciation Certificate Preview */}
                    {activePreviewItem.category === 'certificate' && (
                      <CertificateLandscapeSheet
                        cert={activePreviewItem.record}
                        settings={settings}
                        logoUrl={logoUrl}
                        showPhoto={Boolean(activePreviewItem.record.photoDataUrl)}
                        sheetRef={previewRef}
                      />
                    )}

                    {/* 5. Official Marksheet Preview */}
                    {activePreviewItem.category === 'marksheet' && (
                      <div
                        ref={previewRef}
                        className="print-only-area bg-white border-2 border-[#1C1917] rounded-xl p-6 sm:p-8 space-y-6"
                      >
                        <div className="flex flex-col sm:flex-row items-center gap-4 border-b-2 border-[#1C1917] pb-4">
                          <img
                            src={logoUrl}
                            alt={`${settings.schoolNameEn} Logo`}
                            referrerPolicy="no-referrer"
                            className="w-16 h-16 sm:w-20 sm:h-20 rounded-full object-contain bg-white border border-[#D6CEBE] p-0.5 shrink-0"
                          />
                          <div className="flex-1 text-center space-y-1">
                            <p className="text-xs uppercase tracking-widest text-[#9A3412] font-semibold">
                              Department of Education · Government of Bihar · BSEB Code{' '}
                              {activePreviewItem.record.rollCode}
                            </p>
                            <h3 className="font-display text-xl sm:text-2xl font-bold text-[#1C1917]">
                              {settings.schoolNameEn}
                            </h3>
                            <p className="text-base font-semibold text-[#1E3A8A]">
                              {settings.schoolNameHi}
                            </p>
                            <p className="text-sm font-bold uppercase tracking-wider text-[#1C1917] pt-1">
                              Statement of Marks · {activePreviewItem.record.examName} (
                              {activePreviewItem.record.session})
                            </p>
                          </div>
                          <div className="hidden sm:block w-20 shrink-0 text-right font-mono-tabular text-[11px] text-[#57534E]">
                            <p>UDISE</p>
                            <p className="font-semibold text-[#1C1917]">{settings.udiseCode}</p>
                          </div>
                        </div>

                        <dl className="grid grid-cols-1 sm:grid-cols-3 gap-x-6 gap-y-3 text-sm border-b border-[#E5E0D8] pb-4">
                          <div>
                            <dt className="text-xs text-[#78716C]">Student Name</dt>
                            <dd className="font-bold text-[#1C1917]">
                              {activePreviewItem.record.studentName}
                            </dd>
                          </div>
                          <div>
                            <dt className="text-xs text-[#78716C]">Roll Code / Roll No</dt>
                            <dd className="font-bold font-mono-tabular text-[#1E3A8A]">
                              {activePreviewItem.record.rollCode} /{' '}
                              {activePreviewItem.record.rollNo}
                            </dd>
                          </div>
                          <div>
                            <dt className="text-xs text-[#78716C]">Class &amp; Stream</dt>
                            <dd className="font-semibold text-[#1C1917]">
                              {activePreviewItem.record.className} (
                              {activePreviewItem.record.stream || 'General'})
                            </dd>
                          </div>
                          <div>
                            <dt className="text-xs text-[#78716C]">Father&apos;s Name</dt>
                            <dd className="text-[#1C1917]">
                              {activePreviewItem.record.fatherName}
                            </dd>
                          </div>
                          <div>
                            <dt className="text-xs text-[#78716C]">Mother&apos;s Name</dt>
                            <dd className="text-[#1C1917]">
                              {activePreviewItem.record.motherName || '—'}
                            </dd>
                          </div>
                          <div>
                            <dt className="text-xs text-[#78716C]">Registration No</dt>
                            <dd className="font-mono-tabular text-[#1C1917]">
                              {activePreviewItem.record.registrationNo || '—'}
                            </dd>
                          </div>
                        </dl>

                        <div className="overflow-x-auto">
                          <table className="w-full text-left border-collapse text-sm">
                            <thead>
                              <tr className="border-b-2 border-[#1C1917] text-xs uppercase text-[#44403C]">
                                <th className="py-2 pr-3">Code</th>
                                <th className="py-2 pr-3">Subject</th>
                                <th className="py-2 pr-3 text-right">Full Marks</th>
                                <th className="py-2 pr-3 text-right">Pass</th>
                                <th className="py-2 pr-3 text-right">Theory</th>
                                <th className="py-2 pr-3 text-right">Practical</th>
                                <th className="py-2 pr-3 text-right">Total</th>
                                <th className="py-2 text-right">Grade</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-[#E5E0D8] font-mono-tabular">
                              {activePreviewItem.record.subjects.map((sub, i) => (
                                <tr key={i}>
                                  <td className="py-2.5 pr-3 text-xs text-[#57534E]">{sub.code}</td>
                                  <td className="py-2.5 pr-3 font-sans font-medium text-[#1C1917]">
                                    {sub.name}
                                  </td>
                                  <td className="py-2.5 pr-3 text-right">{sub.maxMarks}</td>
                                  <td className="py-2.5 pr-3 text-right">{sub.passMarks}</td>
                                  <td className="py-2.5 pr-3 text-right">{sub.theoryMarks}</td>
                                  <td className="py-2.5 pr-3 text-right">{sub.practicalMarks}</td>
                                  <td className="py-2.5 pr-3 text-right font-bold text-[#1C1917]">
                                    {sub.totalMarks}
                                  </td>
                                  <td className="py-2.5 text-right font-semibold">{sub.grade}</td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>

                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 p-4 rounded-lg bg-[#FBF9F5] border border-[#E5E0D8]">
                          <div>
                            <p className="text-xs text-[#78716C]">Aggregate Marks</p>
                            <p className="text-lg font-bold font-mono-tabular text-[#1C1917]">
                              {activePreviewItem.record.totalObtained} /{' '}
                              {activePreviewItem.record.totalMax}
                            </p>
                          </div>
                          <div>
                            <p className="text-xs text-[#78716C]">Percentage</p>
                            <p className="text-lg font-bold font-mono-tabular text-[#1E3A8A]">
                              {activePreviewItem.record.percentage}%
                            </p>
                          </div>
                          <div>
                            <p className="text-xs text-[#78716C]">Division</p>
                            <p className="text-base font-bold text-[#1C1917]">
                              {activePreviewItem.record.division}
                            </p>
                          </div>
                          <div>
                            <p className="text-xs text-[#78716C]">Final Result</p>
                            <p
                              className={`text-base font-bold ${
                                activePreviewItem.record.resultStatus === 'PASS'
                                  ? 'text-[#15803D]'
                                  : 'text-[#B91C1C]'
                              }`}
                            >
                              {activePreviewItem.record.resultStatus}
                            </p>
                          </div>
                        </div>

                        <div className="pt-4 border-t border-[#E5E0D8] space-y-4 text-xs text-[#57534E]">
                          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono-tabular">
                            <p>Date of Issue: {new Date().toLocaleDateString('en-IN')}</p>
                            <p>UDISE Code: {settings.udiseCode}</p>
                          </div>
                          <div className="flex flex-wrap items-start justify-between gap-6">
                            <ClassTeacherSignBlock
                              settings={settings}
                              variant="marksheet"
                              roleLabel="Class Teacher Signature (वर्ग शिक्षक)"
                            />
                            <PrincipalSignStampBlock
                              settings={settings}
                              variant="marksheet"
                              roleLabel="Issuing Authority · Pradhanaadhyapak (Principal)"
                              subLabel={settings.schoolNameEn}
                            />
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </>
            )}
          </div>
        )}
      </div>
    </section>
  );
};

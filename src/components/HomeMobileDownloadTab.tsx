import React, { useMemo, useRef, useState } from 'react';
import {
  Award,
  Ban,
  BookOpen,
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
import { DocumentExportButtons } from './DocumentExportButtons';
import { SchoolLogoEmblem } from './SchoolLogoEmblem';
import { downloadElementAsJpg, downloadElementAsPdf } from '../utils/documentExport';
import { DocumentQrBlock, DocumentQrInspector } from './DocumentQrBlock';
import { StudentIdentityCard } from './StudentIdentityCard';
import { MarksheetA4Sheet } from './MarksheetA4Sheet';
import { buildAdmissionFormQrPayload } from '../utils/documentQrPayloads';
import { useLanguage } from '../contexts/LanguageContext';
import { ProtectedDocumentFrame } from './ProtectedDocumentFrame';
import { SubmitFingerTap } from './SubmitFingerTap';
import { LibraryMember } from '../types/library';
import { LibraryPvcCardPreview, printLibraryPvcCards } from './LibraryPvcMemberCard';

interface HomeMobileDownloadTabProps {
  settings: SchoolSettings;
  logoUrl: string;
  admissions: AdmissionRecord[];
  staffList: StaffMember[];
  certificates: AppreciationCertificate[];
  marksheets: MarksheetRecord[];
  libraryMembers?: LibraryMember[];
  isAdmin?: boolean;
  onVerifyMobile?: (mobile: string) => Promise<unknown>;
}

type DocCategory = 'form' | 'student-id' | 'staff-id' | 'library-id' | 'certificate' | 'marksheet';
type FilterMode = 'all' | 'forms' | 'icards' | 'library-icards' | 'certificates' | 'marksheets';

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
    }
  | {
      key: string;
      category: 'library-id';
      typeLabel: string;
      title: string;
      subtitle: string;
      referenceNo: string;
      approvalStatus: ApprovalStatus;
      isApproved: boolean;
      record: LibraryMember;
      photoUrl: string;
    };

export const HomeMobileDownloadTab: React.FC<HomeMobileDownloadTabProps> = ({
  settings,
  logoUrl,
  admissions,
  staffList,
  certificates,
  marksheets,
  libraryMembers = [],
  isAdmin = false,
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

    // 5. Library PVC I-Cards (Explicit libraryMembers first, then portal students/staff)
    const coveredLibraryCodes = new Set<string>();
    const coveredLibraryNames = new Set<string>();
    const currentYearNum = new Date().getFullYear();
    const defaultSession = `${currentYearNum}-${String((currentYearNum + 1) % 100).padStart(2, '0')}`;

    const makeStuCode = (a: AdmissionRecord) =>
      `STU-${(a.admissionNo || a.id).replace(/[^a-zA-Z0-9-]/g, '').toUpperCase()}`;
    const makeStfCode = (s: StaffMember) =>
      `STF-${(s.staffCode || s.id).replace(/[^a-zA-Z0-9-]/g, '').toUpperCase()}`;

    libraryMembers.forEach((lm) => {
      const upperCode = (lm.memberCode || '').toUpperCase();
      const isStaffMember = lm.memberType === 'Staff';

      const linkedAdmission = !isStaffMember
        ? admissions.find(
            (a) =>
              makeStuCode(a) === upperCode ||
              (a.studentName.trim().toLowerCase() === lm.name.trim().toLowerCase() &&
                (!lm.className || a.className === lm.className))
          )
        : undefined;
      const linkedStaff = isStaffMember
        ? staffList.find(
            (s) =>
              makeStfCode(s) === upperCode ||
              s.name.trim().toLowerCase() === lm.name.trim().toLowerCase()
          )
        : undefined;

      const phoneMatchesMember = normalizeMobileDigits(lm.phone) === searchedMobile;
      const phoneMatchesLinked = linkedAdmission
        ? normalizeMobileDigits(linkedAdmission.phone) === searchedMobile ||
          normalizeMobileDigits(linkedAdmission.alternatePhone) === searchedMobile
        : linkedStaff
          ? normalizeMobileDigits(linkedStaff.mobileForIdCard) === searchedMobile ||
            normalizeMobileDigits(linkedStaff.alternateMobile) === searchedMobile
          : false;

      if (!phoneMatchesMember && !phoneMatchesLinked) return;

      let status: ApprovalStatus = 'Approved';
      if (lm.status === 'Inactive') {
        status = 'Rejected';
      } else if (linkedAdmission) {
        status = resolveApprovalStatus(
          linkedAdmission.approvalStatus || linkedAdmission.status,
          linkedAdmission.downloadApproved ?? linkedAdmission.status === 'Approved'
        );
      } else if (linkedStaff) {
        status = resolveApprovalStatus(
          linkedStaff.approvalStatus,
          linkedStaff.downloadApproved ?? false
        );
      } else {
        status = lm.status === 'Active' || lm.status === 'Promoted' ? 'Approved' : 'Pending';
      }

      if (upperCode) coveredLibraryCodes.add(upperCode);
      coveredLibraryNames.add(`${lm.memberType}::${lm.name.trim().toLowerCase()}`);

      items.push({
        key: `libid-${lm.id}`,
        category: 'library-id',
        typeLabel: isStaffMember
          ? t('Staff Library PVC I-Card', 'स्टाफ पुस्तकालय PVC आई-कार्ड')
          : t('Student Library PVC I-Card', 'छात्र पुस्तकालय PVC आई-कार्ड'),
        title: lm.name,
        subtitle: isStaffMember
          ? `${lm.className || 'Teacher'}${lm.stream ? ` · ${lm.stream}` : ''} · ${lm.session || defaultSession}`
          : `${lm.className}${lm.rollNo ? ` · Roll: ${lm.rollNo}` : ''} · ${lm.session || defaultSession}`,
        referenceNo: lm.memberCode,
        approvalStatus: status,
        isApproved: status === 'Approved',
        record: lm,
        photoUrl: lm.photoDataUrl || linkedAdmission?.photoDataUrl || linkedStaff?.photoDataUrl || '',
      });
    });

    // Synthesize Student Library I-Card if student matches mobile and is not yet imported in libraryMembers
    admissions.forEach((a) => {
      const p1 = normalizeMobileDigits(a.phone);
      const p2 = normalizeMobileDigits(a.alternatePhone);
      if (p1 !== searchedMobile && p2 !== searchedMobile) return;

      const code = makeStuCode(a);
      const nameKey = `Student::${a.studentName.trim().toLowerCase()}`;
      if (coveredLibraryCodes.has(code) || coveredLibraryNames.has(nameKey)) return;
      coveredLibraryCodes.add(code);
      coveredLibraryNames.add(nameKey);

      const status = resolveApprovalStatus(
        a.approvalStatus || a.status,
        a.downloadApproved ?? a.status === 'Approved'
      );
      const synthesized: LibraryMember = {
        id: `stu_portal_${a.id}`,
        memberCode: code,
        memberType: 'Student',
        name: a.studentName,
        fatherName: a.fatherName || '',
        className: a.className || 'Class 9',
        stream: a.stream || '',
        rollNo: a.rollNo || '',
        phone: a.phone || '',
        session: a.academicYear || defaultSession,
        status: 'Active',
        maxBooksAllowed: 3,
        photoDataUrl: a.photoDataUrl || '',
        createdAtMs: Date.now(),
      };

      items.push({
        key: `libid-stu-${a.id}`,
        category: 'library-id',
        typeLabel: t('Student Library PVC I-Card', 'छात्र पुस्तकालय PVC आई-कार्ड'),
        title: a.studentName,
        subtitle: `${a.className}${a.rollNo ? ` · Roll: ${a.rollNo}` : ''} · ${synthesized.session}`,
        referenceNo: code,
        approvalStatus: status,
        isApproved: status === 'Approved',
        record: synthesized,
        photoUrl: a.photoDataUrl || '',
      });
    });

    // Synthesize Staff Library I-Card if staff matches mobile and is not yet imported in libraryMembers
    staffList.forEach((s) => {
      const p1 = normalizeMobileDigits(s.mobileForIdCard);
      const p2 = normalizeMobileDigits(s.alternateMobile);
      if (p1 !== searchedMobile && p2 !== searchedMobile) return;

      const code = makeStfCode(s);
      const nameKey = `Staff::${s.name.trim().toLowerCase()}`;
      if (coveredLibraryCodes.has(code) || coveredLibraryNames.has(nameKey)) return;
      coveredLibraryCodes.add(code);
      coveredLibraryNames.add(nameKey);

      const status = resolveApprovalStatus(s.approvalStatus, s.downloadApproved ?? false);
      const synthesized: LibraryMember = {
        id: `stf_portal_${s.id}`,
        memberCode: code,
        memberType: 'Staff',
        name: s.name,
        fatherName: '',
        className: s.designation || 'Teacher',
        stream: s.subject || '',
        rollNo: '',
        phone: s.mobileForIdCard || '',
        session: defaultSession,
        status: 'Active',
        maxBooksAllowed: 6,
        photoDataUrl: s.photoDataUrl || '',
        createdAtMs: Date.now(),
      };

      items.push({
        key: `libid-stf-${s.id}`,
        category: 'library-id',
        typeLabel: t('Staff Library PVC I-Card', 'स्टाफ पुस्तकालय PVC आई-कार्ड'),
        title: s.name,
        subtitle: `${s.designation || 'Teacher'}${s.subject ? ` · ${s.subject}` : ''} · ${defaultSession}`,
        referenceNo: code,
        approvalStatus: status,
        isApproved: status === 'Approved',
        record: synthesized,
        photoUrl: s.photoDataUrl || '',
      });
    });

    return items;
  }, [searchedMobile, admissions, staffList, certificates, marksheets, libraryMembers, t]);

  const filteredItems = useMemo(() => {
    if (filterMode === 'all') return matchedItems;
    if (filterMode === 'forms') return matchedItems.filter((i) => i.category === 'form');
    if (filterMode === 'icards')
      return matchedItems.filter(
        (i) =>
          i.category === 'student-id' ||
          i.category === 'staff-id' ||
          i.category === 'library-id'
      );
    if (filterMode === 'library-icards')
      return matchedItems.filter((i) => i.category === 'library-id');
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
    const hasLibApproved = libraryMembers.find(
      (lm) =>
        normalizeMobileDigits(lm.phone) === digits &&
        (lm.status === 'Active' || lm.status === 'Promoted')
    );
    if (hasLibApproved) {
      setSelectedDocKey(`libid-${hasLibApproved.id}`);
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
    if (format === 'print' && item.category === 'library-id') {
      await printLibraryPvcCards([item.record], settings, {
        logoUrl,
        themeKey: 'emerald',
        includeBack: true,
        resolvePhotoUrl: () => item.photoUrl || item.record.photoDataUrl || '',
      });
      setExportNotice(
        t(
          'Colorful PVC Library I-Card print sheet opened.',
          'रंगीन PVC पुस्तकालय आई-कार्ड प्रिंट शीट खुल गई है।'
        )
      );
      return;
    }
    const needsSwitch = selectedDocKey !== item.key;
    if (needsSwitch) {
      setSelectedDocKey(item.key);
      await new Promise((resolve) => setTimeout(resolve, item.category === 'library-id' ? 420 : 260));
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
    if (cat === 'library-id') return <BookOpen className="w-4 h-4 text-[#6D28D9] shrink-0" />;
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
    dob: s.dob || '',
    pranNumber: s.pranNumber || '',
    bloodGroup: s.bloodGroup || '',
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
                'Enter the mandatory 10-digit mobile number submitted in your Admission Form, Student/Staff I-Card, Library I-Card, Certificate, or Marksheet. Approved records unlock instantly in JPG & PDF formats.',
                'नामांकन फॉर्म, छात्र/स्टाफ आई-कार्ड, पुस्तकालय आई-कार्ड, प्रमाण-पत्र या अंकपत्र में दर्ज अपना अनिवार्य 10-अंकीय मोबाइल नंबर डालें। एडमिन अप्रूवल के बाद JPG और PDF तुरंत डाउनलोड करें।'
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
              className="submit-finger-btn inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#1E3A8A] hover:bg-[#172554] rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <Search className="w-4 h-4 shrink-0" />
              <span>{t('Find Documents', 'दस्तावेज़ खोजें')}</span>
              <SubmitFingerTap />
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
                      { id: 'library-icards' as FilterMode, label: t('Library I-Cards', 'पुस्तकालय कार्ड') },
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

                    <ProtectedDocumentFrame
                      isApproved={activePreviewItem.isApproved}
                      isAdmin={isAdmin}
                      approvalStatus={activePreviewItem.approvalStatus}
                      documentLabel={activePreviewItem.typeLabel}
                      referenceText={`${activePreviewItem.referenceNo} · ${activePreviewItem.title}`}
                    >
                    {/* 1. Admission Form Preview */}
                    {activePreviewItem.category === 'form' && (
                      <div
                        ref={previewRef}
                        className="print-only-area bg-white border-2 border-[#1C1917] rounded-xl p-6 sm:p-8 max-w-3xl mx-auto space-y-6"
                      >
                        <div className="flex items-center gap-4 border-b-2 border-[#1C1917] pb-4">
                          <SchoolLogoEmblem
                            src={logoUrl}
                            alt={`${settings.schoolNameEn} Logo`}
                            variant="form"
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
                              {activePreviewItem.record.bloodGroup || '—'}
                            </dd>
                          </div>
                          <div className="sm:col-span-2 border-b border-dashed border-[#E5E0D8] pb-1.5">
                            <dt className="text-xs text-[#78716C]">Permanent Address</dt>
                            <dd className="text-[#1C1917]">{activePreviewItem.record.address}</dd>
                          </div>
                        </dl>

                        <div className="flex flex-wrap items-start justify-between gap-4 pt-4 border-t border-[#E5E0D8] text-xs text-[#57534E]">
                          <ClassTeacherSignBlock
                            settings={settings}
                            variant="form"
                            roleLabel="Class Teacher / Admission Incharge"
                          />
                          <DocumentQrBlock
                            payload={buildAdmissionFormQrPayload(activePreviewItem.record, settings, {
                              approvalStatus: activePreviewItem.approvalStatus,
                            })}
                            sizePx={68}
                            label="Scan · Verify"
                            alt={`QR Verification Code for Admission Form ${activePreviewItem.record.admissionNo}`}
                            borderColor="#1C1917"
                            accentColor="#1E3A8A"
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

                    {activePreviewItem.category === 'form' && (
                      <div className="max-w-3xl mx-auto">
                        <DocumentQrInspector
                          payload={buildAdmissionFormQrPayload(activePreviewItem.record, settings, {
                            approvalStatus: activePreviewItem.approvalStatus,
                          })}
                          title="Admission Form Verification QR Embedded (All Details)"
                        />
                      </div>
                    )}

                    {/* 2. Student I-Card Preview */}
                    {activePreviewItem.category === 'student-id' && (
                      <div className="flex justify-center">
                        <StudentIdentityCard
                          student={activePreviewItem.record}
                          settings={settings}
                          logoUrl={logoUrl}
                          cardRef={previewRef}
                          approvalStatus={activePreviewItem.approvalStatus}
                          showQrInspector
                        />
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

                    {/* 5. Official Marksheet Preview (ISO A4 Portrait) */}
                    {activePreviewItem.category === 'marksheet' && (
                      <MarksheetA4Sheet
                        marksheet={activePreviewItem.record}
                        settings={settings}
                        logoUrl={logoUrl}
                        sheetRef={previewRef}
                      />
                    )}

                    {/* 6. Library PVC Member I-Card Preview (Front & Back CR80) */}
                    {activePreviewItem.category === 'library-id' && (
                      <div
                        ref={previewRef}
                        className="print-only-area bg-white border border-[#D6CEBE] rounded-2xl p-4 sm:p-6 max-w-4xl mx-auto space-y-3"
                      >
                        <div className="text-center space-y-0.5">
                          <p className="text-[11px] font-bold uppercase tracking-wider text-[#6D28D9]">
                            {activePreviewItem.record.memberType === 'Staff'
                              ? t(
                                  'Staff Library PVC Member Card (Front & Back)',
                                  'स्टाफ पुस्तकालय PVC पहचान-पत्र (अगला व पिछला भाग)'
                                )
                              : t(
                                  'Student Library PVC Member Card (Front & Back)',
                                  'छात्र पुस्तकालय PVC पहचान-पत्र (अगला व पिछला भाग)'
                                )}
                          </p>
                          <p className="text-xs text-[#57534E]">
                            {activePreviewItem.record.memberCode} · CR80 Standard PVC Size (85.6mm × 54mm)
                          </p>
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-5 items-start">
                          <div className="space-y-1.5">
                            <p className="text-center text-[11px] font-bold text-[#475569]">
                              {t('FRONT SIDE · अगला भाग', 'अगला भाग (Front)')}
                            </p>
                            <div className="max-w-[390px] mx-auto">
                              <LibraryPvcCardPreview
                                member={activePreviewItem.record}
                                settings={settings}
                                logoUrl={logoUrl}
                                photoUrl={activePreviewItem.photoUrl}
                                themeKey="emerald"
                                side="front"
                              />
                            </div>
                          </div>
                          <div className="space-y-1.5">
                            <p className="text-center text-[11px] font-bold text-[#475569]">
                              {t('BACK SIDE · पिछला भाग (QR + नियम)', 'पिछला भाग (QR + नियम)')}
                            </p>
                            <div className="max-w-[390px] mx-auto">
                              <LibraryPvcCardPreview
                                member={activePreviewItem.record}
                                settings={settings}
                                logoUrl={logoUrl}
                                photoUrl={activePreviewItem.photoUrl}
                                themeKey="emerald"
                                side="back"
                              />
                            </div>
                          </div>
                        </div>
                      </div>
                    )}
                    </ProtectedDocumentFrame>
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

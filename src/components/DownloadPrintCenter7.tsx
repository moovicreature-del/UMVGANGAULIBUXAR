import React, { useEffect, useRef, useState } from 'react';
import {
  Award,
  Ban,
  CheckCircle2,
  Clock,
  CreditCard,
  Edit3,
  FileText,
  Printer,
  RotateCcw,
  Save,
  Upload,
  UserCheck,
} from 'lucide-react';
import {
  AdmissionRecord,
  AppreciationCertificate,
  ApprovalStatus,
  CertificateRecipientRole,
  CertificateThemeStyle,
  ExamSchedule,
  MarksheetRecord,
  PortalSection,
  SchoolSettings,
  StaffMember,
  SubjectMark,
} from '../types';
import { CERTIFICATE_ROLE_PRESETS } from '../data/certificateDefaults2';
import {
  DEFAULT_BEO_ISSUING_AUTHORITY_NAME,
  DEFAULT_BEO_ISSUING_AUTHORITY_ROLE,
  DEFAULT_BEO_STAMP_SIGNATURE_URL,
  SCHOOL_IMAGES,
} from '../data/vidyalayaData2';
import { SchoolLogoEmblem } from './SchoolLogoEmblem';
import { compressImageFile } from '../utils/imageCompress';
import { SubmitFingerTap } from './SubmitFingerTap';
import {
  extractYearFromDdMmYyyy,
  formatAnyDateToDdMmYyyy,
  formatDateInputDdMmYyyy,
  formatIsoToDdMmYyyyIfPresent,
  isValidDateDdMmYyyy,
  isValidMobile10,
  isValidOptionalEmail,
  isValidOptionalMobile,
  normalizeMobileDigits,
} from '../utils/formValidation';
import {
  SaveApprovalOptions,
  StaffCardRequestInput,
  StudentCardRequestInput,
  resolveApprovalStatus,
} from '../hooks/useVidyalayaDataStore9';
import {
  CERT_ROLE_OPTIONS,
  CERT_THEME_CONFIG,
  CertificateLandscapeSheet,
} from './CertificateLandscapeSheet3';
import { EMPLOYER_DEO_ADDRESS, StaffIdentityCardPair } from './StaffIdentityCardPair4';
import {
  ClassTeacherSignBlock,
  InkDarkenImg,
  PrincipalSignStampBlock,
} from './PrincipalSignStampBlock';
import { PendingApprovalPayload } from './PendingApprovalModal';
import { DocumentExportButtons } from './DocumentExportButtons';
import { downloadElementAsJpg, downloadElementAsPdf } from '../utils/documentExport';
import {
  BloodGroupField,
  CadreTypeField,
  StaffDesignationField,
} from './BloodGroupAndCadreFields';
import { DocumentQrBlock, DocumentQrInspector } from './DocumentQrBlock';
import { StudentIdentityCard } from './StudentIdentityCard';
import { MarksheetA4Sheet } from './MarksheetA4Sheet';
import { ProtectedDocumentFrame } from './ProtectedDocumentFrame';
import {
  buildAdmissionFormQrPayload,
  buildExamScheduleQrPayload,
} from '../utils/documentQrPayloads';
import { useLanguage } from '../contexts/LanguageContext';

const CLASS_TEACHER_CLASS_OPTIONS = [
  'Class 6',
  'Class 7',
  'Class 8',
  'Class 9',
  'Class 10',
  'Class 11',
  'Class 12',
];

interface DownloadPrintCenterProps {
  settings: SchoolSettings;
  logoUrl: string;
  admissions: AdmissionRecord[];
  staffList: StaffMember[];
  marksheets: MarksheetRecord[];
  certificates: AppreciationCertificate[];
  examSchedules: ExamSchedule[];
  isAdmin: boolean;
  verifiedMobile?: string;
  onNavigate: (section: PortalSection) => void;
  onOpenSignaturesManager?: () => void;
  onSaveCertificate: (
    cert: Omit<AppreciationCertificate, 'id'> & { id?: string },
    options?: SaveApprovalOptions
  ) => Promise<{ savedToCloud: boolean; certificate: AppreciationCertificate } | unknown>;
  onSaveMarksheet: (
    record: Omit<MarksheetRecord, 'id'> & { id?: string },
    options?: SaveApprovalOptions
  ) => Promise<{ savedToCloud: boolean; marksheet: MarksheetRecord } | undefined>;
  onSubmitAdmission: (
    record: Omit<AdmissionRecord, 'id' | 'status'>,
    options?: SaveApprovalOptions
  ) => Promise<{ savedToCloud: boolean; record: AdmissionRecord } | undefined>;
  onSubmitStudentCardRequest: (
    card: StudentCardRequestInput
  ) => Promise<{ savedToCloud: boolean; record: AdmissionRecord } | undefined>;
  onSubmitStaffCardRequest: (
    card: StaffCardRequestInput
  ) => Promise<{ savedToCloud: boolean; member: StaffMember } | undefined>;
  onUpdateAdmission?: (updated: AdmissionRecord) => Promise<void>;
  onUpdateStaff?: (updated: StaffMember) => Promise<void>;
  onTriggerPendingPopup: (payload: PendingApprovalPayload) => void;
  onRequestDownload: (
    documentTitle: string,
    isApprovedByAdmin: boolean,
    onApproved: () => void,
    approvalStatus?: ApprovalStatus
  ) => void;
}

type PrintDocTab =
  | 'certificates'
  | 'marksheets'
  | 'student-id'
  | 'staff-id'
  | 'principal-id'
  | 'forms';

function computeGrade(marks: number, max: number): string {
  const pct = max > 0 ? (marks / max) * 100 : 0;
  if (pct >= 80) return 'A+';
  if (pct >= 70) return 'A';
  if (pct >= 60) return 'B+';
  if (pct >= 45) return 'B';
  if (pct >= 30) return 'C';
  return 'F';
}

export const DownloadPrintCenter: React.FC<DownloadPrintCenterProps> = ({
  settings,
  logoUrl,
  admissions,
  staffList,
  marksheets,
  certificates,
  examSchedules,
  isAdmin,
  verifiedMobile = '',
  onNavigate,
  onOpenSignaturesManager,
  onSaveCertificate,
  onSaveMarksheet,
  onSubmitAdmission,
  onSubmitStudentCardRequest,
  onSubmitStaffCardRequest,
  onUpdateAdmission,
  onUpdateStaff,
  onTriggerPendingPopup,
  onRequestDownload,
}) => {
  const { t } = useLanguage();
  const [activeTab, setActiveTab] = useState<PrintDocTab>('certificates');
  const [docError, setDocError] = useState('');
  const [docSuccess, setDocSuccess] = useState('');
  const [savingDoc, setSavingDoc] = useState(false);

  const notifyDocSuccess = (msg: string) => {
    setDocError('');
    setDocSuccess(msg);
    setTimeout(() => setDocSuccess(''), 6000);
  };

  const cleanVerifiedMobile = normalizeMobileDigits(verifiedMobile);

  const selectableCertificates = isAdmin
    ? certificates
    : certificates.filter((c) => {
        const st = resolveApprovalStatus(c.approvalStatus, c.downloadApproved ?? true);
        if (st !== 'Approved') return false;
        if (c.id.startsWith('cert-')) return true;
        return (
          Boolean(cleanVerifiedMobile) &&
          (normalizeMobileDigits(c.mobile) === cleanVerifiedMobile ||
            normalizeMobileDigits(c.alternateMobile) === cleanVerifiedMobile)
        );
      });

  const selectableMarksheets = isAdmin
    ? marksheets
    : cleanVerifiedMobile
    ? marksheets.filter((m) => {
        const st = resolveApprovalStatus(m.approvalStatus, m.downloadApproved ?? m.isPublished);
        return (
          st === 'Approved' &&
          (normalizeMobileDigits(m.mobile) === cleanVerifiedMobile ||
            normalizeMobileDigits(m.alternateMobile) === cleanVerifiedMobile)
        );
      })
    : [];

  const selectableAdmissions = isAdmin
    ? admissions
    : cleanVerifiedMobile
    ? admissions.filter((a) => {
        const st = resolveApprovalStatus(
          a.approvalStatus || a.status,
          a.downloadApproved ?? a.status === 'Approved'
        );
        return (
          st === 'Approved' &&
          (normalizeMobileDigits(a.phone) === cleanVerifiedMobile ||
            normalizeMobileDigits(a.alternatePhone) === cleanVerifiedMobile)
        );
      })
    : [];

  const selectableStaff = isAdmin
    ? staffList
    : cleanVerifiedMobile
    ? staffList.filter((s) => {
        const st = resolveApprovalStatus(s.approvalStatus, s.downloadApproved ?? true);
        return (
          st === 'Approved' &&
          (normalizeMobileDigits(s.mobileForIdCard) === cleanVerifiedMobile ||
            normalizeMobileDigits(s.alternateMobile) === cleanVerifiedMobile)
        );
      })
    : [];

  const isPrincipalMember = (s: StaffMember) =>
    s.id === 'staff-1' ||
    s.id === 'staff-1797426061360-9qe79' ||
    s.teacherType?.trim().toLowerCase() === 'principal' ||
    s.designation?.trim().toLowerCase().includes('principal') ||
    s.designation?.trim().toLowerCase().includes('pradhanaadhyapak');

  const normalizePrincipalDesignationInput = (raw?: string): string => {
    const trimmed = (raw || '').trim();
    if (
      !trimmed ||
      /^pradhanaadhyapak\s*\(\s*principal\s*\)$/i.test(trimmed) ||
      /^principal$/i.test(trimmed)
    ) {
      return 'Principal (BPSC)';
    }
    return /\(\s*bpsc\s*\)/i.test(trimmed) ? trimmed : `${trimmed} (BPSC)`;
  };

  const normalizePrincipalCadreInput = (raw?: string): StaffMember['teacherType'] => {
    const trimmed = (raw || '').trim();
    if (!trimmed || trimmed.toLowerCase() === 'principal') return 'District';
    return trimmed;
  };

  const selectableNonPrincipalStaff = selectableStaff.filter((s) => !isPrincipalMember(s));
  const selectablePrincipals = selectableStaff.filter(isPrincipalMember);

  const selectableExamSchedules = isAdmin
    ? examSchedules
    : examSchedules.filter(
        (e) => resolveApprovalStatus(e.approvalStatus, e.downloadApproved ?? true) === 'Approved'
      );

  const certRef = useRef<HTMLDivElement>(null);
  const msRef = useRef<HTMLDivElement>(null);
  const stuCardRef = useRef<HTMLDivElement>(null);
  const stfCardPairRef = useRef<HTMLDivElement>(null);
  const prinCardPairRef = useRef<HTMLDivElement>(null);
  const admFormRef = useRef<HTMLDivElement>(null);
  const examRef = useRef<HTMLDivElement>(null);

  // ---------------------------------------------------------------------------
  // 1. CERTIFICATE PRINT STATE (starts blank; approved record selectable for print)
  // ---------------------------------------------------------------------------
  const createBlankCertDraft = (
    role: CertificateRecipientRole = 'Student',
    count = certificates.length
  ): Omit<AppreciationCertificate, 'id'> & { id?: string } => {
    const preset = CERTIFICATE_ROLE_PRESETS[role];
    return {
      certificateNo: `UMVG/CERT/2026/${String(count + 1).padStart(3, '0')}`,
      recipientRole: role,
      recipientName: '',
      recipientNameHi: '',
      designationOrClass: preset.defaultDesignationOrClass,
      awardTitle: preset.awardTitle,
      awardTitleHi: preset.awardTitleHi,
      citation: preset.citation,
      occasion: preset.occasion,
      issueDate: new Date().toLocaleDateString('en-IN', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      }),
      session: '2026-27',
      themeStyle: preset.recommendedTheme,
      photoDataUrl: '',
      signatoryLeftLabel: preset.signatoryLeftLabel,
      signatoryRightLabel: preset.signatoryRightLabel,
      downloadApproved: false,
      approvalStatus: 'Pending',
      mobile: '',
      alternateMobile: '',
      email: '',
    };
  };

  const [selectedCertId, setSelectedCertId] = useState<string>('manual');
  const [certDraft, setCertDraft] = useState<
    Omit<AppreciationCertificate, 'id'> & { id?: string }
  >(() => createBlankCertDraft('Student'));
  const [showCertPhoto, setShowCertPhoto] = useState<boolean>(false);

  const selectedCertRecord = certificates.find((c) => c.id === selectedCertId);
  const certStatus: ApprovalStatus = selectedCertRecord
    ? resolveApprovalStatus(
        selectedCertRecord.approvalStatus,
        selectedCertRecord.downloadApproved ?? true
      )
    : isAdmin
    ? 'Approved'
    : 'Pending';
  const isCertApproved = certStatus === 'Approved';

  const handleSelectCertSource = (id: string) => {
    setSelectedCertId(id);
    setDocError('');
    if (id === 'manual') {
      setCertDraft(createBlankCertDraft(certDraft.recipientRole));
      setShowCertPhoto(false);
      return;
    }
    const found = certificates.find((c) => c.id === id);
    if (found) {
      setCertDraft({
        ...found,
        mobile: found.mobile || '',
        alternateMobile: found.alternateMobile || '',
        email: found.email || '',
      });
      setShowCertPhoto(Boolean(found.photoDataUrl));
    }
  };

  useEffect(() => {
    if (selectedCertId === 'manual') return;
    if (selectedCertRecord) {
      setCertDraft({
        ...selectedCertRecord,
        mobile: selectedCertRecord.mobile || '',
        alternateMobile: selectedCertRecord.alternateMobile || '',
        email: selectedCertRecord.email || '',
      });
      setShowCertPhoto(Boolean(selectedCertRecord.photoDataUrl));
    }
  }, [selectedCertId, selectedCertRecord]);

  const handleCertRoleSwitch = (role: CertificateRecipientRole) => {
    const preset = CERTIFICATE_ROLE_PRESETS[role];
    setCertDraft((prev) => ({
      ...prev,
      recipientRole: role,
      designationOrClass: preset.defaultDesignationOrClass,
      awardTitle: preset.awardTitle,
      awardTitleHi: preset.awardTitleHi,
      citation: preset.citation,
      occasion: preset.occasion,
      themeStyle: preset.recommendedTheme,
      signatoryLeftLabel: preset.signatoryLeftLabel,
      signatoryRightLabel: preset.signatoryRightLabel,
    }));
  };

  // ---------------------------------------------------------------------------
  // 2. MARKSHEET PRINT STATE (starts blank; approved record selectable for print)
  // ---------------------------------------------------------------------------
  const createBlankMsDraft = () => ({
    rollCode: '75389',
    rollNo: '',
    registrationNo: '',
    studentName: '',
    fatherName: '',
    motherName: '',
    className: 'Class 10',
    stream: 'General',
    examName: 'Annual Examination 2026',
    session: '2026-27',
    mobile: '',
    alternateMobile: '',
    email: '',
    subjects: [
      { name: 'Hindi', code: '101', maxMarks: 100, passMarks: 30, theoryMarks: 0, practicalMarks: 0, totalMarks: 0, grade: 'F' },
      { name: 'Sanskrit', code: '105', maxMarks: 100, passMarks: 30, theoryMarks: 0, practicalMarks: 0, totalMarks: 0, grade: 'F' },
      { name: 'Mathematics', code: '110', maxMarks: 100, passMarks: 30, theoryMarks: 0, practicalMarks: 0, totalMarks: 0, grade: 'F' },
      { name: 'Science', code: '112', maxMarks: 100, passMarks: 30, theoryMarks: 0, practicalMarks: 0, totalMarks: 0, grade: 'F' },
      { name: 'Social Science', code: '111', maxMarks: 100, passMarks: 30, theoryMarks: 0, practicalMarks: 0, totalMarks: 0, grade: 'F' },
    ] as SubjectMark[],
  });

  const [selectedMsId, setSelectedMsId] = useState<string>('manual');
  const [msDraft, setMsDraft] = useState<{
    rollCode: string;
    rollNo: string;
    registrationNo: string;
    studentName: string;
    fatherName: string;
    motherName: string;
    className: string;
    stream: string;
    examName: string;
    session: string;
    mobile: string;
    alternateMobile: string;
    email: string;
    subjects: SubjectMark[];
  }>(createBlankMsDraft);

  const selectedMsRecord = marksheets.find((m) => m.id === selectedMsId);
  const msStatus: ApprovalStatus = selectedMsRecord
    ? resolveApprovalStatus(
        selectedMsRecord.approvalStatus,
        selectedMsRecord.downloadApproved ?? selectedMsRecord.isPublished
      )
    : isAdmin
    ? 'Approved'
    : 'Pending';
  const isMsApproved = msStatus === 'Approved';

  const msTotals = (() => {
    const totalObtained = msDraft.subjects.reduce((acc, s) => acc + s.totalMarks, 0);
    const totalMax = msDraft.subjects.reduce((acc, s) => acc + s.maxMarks, 0);
    const percentage = totalMax > 0 ? Number(((totalObtained / totalMax) * 100).toFixed(2)) : 0;
    const failed = msDraft.subjects.filter((s) => s.totalMarks < s.passMarks).length;
    const resultStatus: 'PASS' | 'COMPARTMENT' | 'FAIL' =
      failed === 0 ? 'PASS' : failed <= 2 ? 'COMPARTMENT' : 'FAIL';
    const division =
      resultStatus !== 'PASS'
        ? 'Needs Improvement'
        : percentage >= 60
        ? '1st Division'
        : percentage >= 45
        ? '2nd Division'
        : '3rd Division';
    return { totalObtained, totalMax, percentage, division, resultStatus };
  })();

  const handleSelectMsSource = (id: string) => {
    setSelectedMsId(id);
    setDocError('');
    if (id === 'manual') {
      setMsDraft(createBlankMsDraft());
      return;
    }
    const found = marksheets.find((m) => m.id === id);
    if (found) {
      setMsDraft({
        rollCode: found.rollCode,
        rollNo: found.rollNo,
        registrationNo: found.registrationNo || '',
        studentName: found.studentName,
        fatherName: found.fatherName,
        motherName: found.motherName || '',
        className: found.className,
        stream: found.stream || 'General',
        examName: found.examName,
        session: found.session,
        mobile: found.mobile || '',
        alternateMobile: found.alternateMobile || '',
        email: found.email || '',
        subjects: found.subjects,
      });
    }
  };

  useEffect(() => {
    if (selectedMsId === 'manual') return;
    if (selectedMsRecord) {
      setMsDraft({
        rollCode: selectedMsRecord.rollCode,
        rollNo: selectedMsRecord.rollNo,
        registrationNo: selectedMsRecord.registrationNo || '',
        studentName: selectedMsRecord.studentName,
        fatherName: selectedMsRecord.fatherName,
        motherName: selectedMsRecord.motherName || '',
        className: selectedMsRecord.className,
        stream: selectedMsRecord.stream || 'General',
        examName: selectedMsRecord.examName,
        session: selectedMsRecord.session,
        mobile: selectedMsRecord.mobile || '',
        alternateMobile: selectedMsRecord.alternateMobile || '',
        email: selectedMsRecord.email || '',
        subjects: selectedMsRecord.subjects,
      });
    }
  }, [selectedMsId, selectedMsRecord]);

  // ---------------------------------------------------------------------------
  // 3. STUDENT I-CARD PRINT STATE (starts blank; approved record selectable for print)
  // ---------------------------------------------------------------------------
  const createBlankStuCard = (count = admissions.length) => ({
    admissionNo: `UMVG-2026-${String(count + 101).padStart(3, '0')}`,
    studentName: '',
    fatherName: '',
    className: 'Class 9',
    stream: 'General',
    rollNo: '',
    dob: '',
    bloodGroup: '',
    phone: '',
    alternatePhone: '',
    email: '',
    address: '',
    academicYear: '2026-27',
    photoDataUrl: '',
  });

  const [selectedStuId, setSelectedStuId] = useState<string>('manual');
  const [stuCard, setStuCard] = useState(() => createBlankStuCard());

  const selectedStuRecord = admissions.find((a) => a.id === selectedStuId);
  const stuCardStatus: ApprovalStatus = selectedStuRecord
    ? resolveApprovalStatus(
        selectedStuRecord.approvalStatus || selectedStuRecord.status,
        selectedStuRecord.downloadApproved ?? selectedStuRecord.status === 'Approved'
      )
    : isAdmin
    ? 'Approved'
    : 'Pending';
  const isStuCardApproved = stuCardStatus === 'Approved';

  const handleSelectStuSource = (id: string) => {
    setSelectedStuId(id);
    setDocError('');
    if (id === 'manual') {
      setStuCard(createBlankStuCard());
      return;
    }
    const found = admissions.find((a) => a.id === id);
    if (found) {
      setStuCard({
        admissionNo: found.admissionNo,
        studentName: found.studentName,
        fatherName: found.fatherName,
        className: found.className,
        stream: found.stream || 'General',
        rollNo: found.rollNo || 'TBD',
        dob: formatIsoToDdMmYyyyIfPresent(found.dob),
        bloodGroup: found.bloodGroup || '',
        phone: found.phone,
        alternatePhone: found.alternatePhone || '',
        email: found.email || '',
        address: found.address,
        academicYear: found.academicYear,
        photoDataUrl: found.photoDataUrl || SCHOOL_IMAGES.classroom,
      });
    }
  };

  useEffect(() => {
    if (selectedStuId === 'manual') return;
    if (!selectableAdmissions.some((a) => a.id === selectedStuId)) {
      setSelectedStuId('manual');
      setStuCard(createBlankStuCard());
      return;
    }
    if (selectedStuRecord) {
      setStuCard({
        admissionNo: selectedStuRecord.admissionNo,
        studentName: selectedStuRecord.studentName,
        fatherName: selectedStuRecord.fatherName,
        className: selectedStuRecord.className,
        stream: selectedStuRecord.stream || 'General',
        rollNo: selectedStuRecord.rollNo || 'TBD',
        dob: formatIsoToDdMmYyyyIfPresent(selectedStuRecord.dob),
        bloodGroup: selectedStuRecord.bloodGroup || '',
        phone: selectedStuRecord.phone,
        alternatePhone: selectedStuRecord.alternatePhone || '',
        email: selectedStuRecord.email || '',
        address: selectedStuRecord.address,
        academicYear: selectedStuRecord.academicYear,
        photoDataUrl: selectedStuRecord.photoDataUrl || SCHOOL_IMAGES.classroom,
      });
    }
  }, [selectedStuId, selectedStuRecord, selectableAdmissions]);

  // ---------------------------------------------------------------------------
  // 4. STAFF I-CARD PRINT STATE (starts blank; approved record selectable for print)
  // ---------------------------------------------------------------------------
  const createBlankStfCard = (count = staffList.length) => ({
    staffCode: `UMVG-STF-${String(count + 1).padStart(2, '0')}`,
    name: '',
    nameHi: '',
    designation: 'TGT (BPSC TRE 1)',
    subject: '',
    teacherType: 'District' as StaffMember['teacherType'],
    joiningYear: '2026',
    dateOfJoining: '',
    dob: '',
    pranNumber: '',
    bloodGroup: '',
    mobile: '',
    alternateMobile: '',
    email: '',
    correspondenceAddress: '',
    photoDataUrl: '',
    assignedClass: '',
  });

  const [selectedStfId, setSelectedStfId] = useState<string>('manual');
  const [stfCard, setStfCard] = useState(() => createBlankStfCard());

  const selectedStfRecord = staffList.find((s) => s.id === selectedStfId);
  const stfCardStatus: ApprovalStatus = selectedStfRecord
    ? resolveApprovalStatus(
        selectedStfRecord.approvalStatus,
        selectedStfRecord.downloadApproved ?? true
      )
    : isAdmin
    ? 'Approved'
    : 'Pending';
  const isStfCardApproved = stfCardStatus === 'Approved';

  const handleSelectStfSource = (id: string) => {
    setSelectedStfId(id);
    setDocError('');
    if (id === 'manual') {
      setStfCard(createBlankStfCard());
      return;
    }
    const found = staffList.find((s) => s.id === id);
    if (found) {
      setStfCard({
        staffCode: found.staffCode,
        name: found.name,
        nameHi: found.nameHi || '',
        designation: found.designation,
        subject: found.subject,
        teacherType: found.teacherType || 'District',
        joiningYear: found.joiningYear || '2024',
        dateOfJoining: formatAnyDateToDdMmYyyy(found.dateOfJoining, found.joiningYear || '2024'),
        dob: formatIsoToDdMmYyyyIfPresent(found.dob),
        pranNumber: found.pranNumber || '',
        bloodGroup: found.bloodGroup || '',
        mobile: found.mobileForIdCard || '',
        alternateMobile: found.alternateMobile || '',
        email: found.email || '',
        correspondenceAddress: found.correspondenceAddress || settings.address,
        photoDataUrl: found.photoDataUrl || SCHOOL_IMAGES.teacherMale,
        assignedClass: found.isClassTeacher && found.assignedClass ? found.assignedClass : '',
      });
    }
  };

  useEffect(() => {
    if (selectedStfId === 'manual') return;
    if (!selectableStaff.some((s) => s.id === selectedStfId)) {
      setSelectedStfId('manual');
      setStfCard(createBlankStfCard());
      return;
    }
    if (selectedStfRecord) {
      setStfCard({
        staffCode: selectedStfRecord.staffCode,
        name: selectedStfRecord.name,
        nameHi: selectedStfRecord.nameHi || '',
        designation: selectedStfRecord.designation,
        subject: selectedStfRecord.subject,
        teacherType: selectedStfRecord.teacherType || 'District',
        joiningYear: selectedStfRecord.joiningYear || '2024',
        dateOfJoining: formatAnyDateToDdMmYyyy(
          selectedStfRecord.dateOfJoining,
          selectedStfRecord.joiningYear || '2024'
        ),
        dob: formatIsoToDdMmYyyyIfPresent(selectedStfRecord.dob),
        pranNumber: selectedStfRecord.pranNumber || '',
        bloodGroup: selectedStfRecord.bloodGroup || '',
        mobile: selectedStfRecord.mobileForIdCard || '',
        alternateMobile: selectedStfRecord.alternateMobile || '',
        email: selectedStfRecord.email || '',
        correspondenceAddress: selectedStfRecord.correspondenceAddress || settings.address,
        photoDataUrl: selectedStfRecord.photoDataUrl || SCHOOL_IMAGES.teacherMale,
        assignedClass:
          selectedStfRecord.isClassTeacher && selectedStfRecord.assignedClass
            ? selectedStfRecord.assignedClass
            : '',
      });
    }
  }, [selectedStfId, selectedStfRecord, selectableStaff, settings.address]);

  // ---------------------------------------------------------------------------
  // 4B. PRINCIPAL REGISTRATION & I-CARD PRINT STATE
  // ---------------------------------------------------------------------------
  const createBlankPrinCard = (count = staffList.filter(isPrincipalMember).length) => ({
    staffCode: `UMVG-PRIN-${String(count + 1).padStart(2, '0')}`,
    name: '',
    nameHi: '',
    designation: 'Principal (BPSC)',
    subject: 'Administration & Academics',
    teacherType: 'District' as StaffMember['teacherType'],
    joiningYear: '2026',
    dateOfJoining: '',
    dob: '',
    pranNumber: '',
    bloodGroup: '',
    mobile: '',
    alternateMobile: '',
    email: '',
    correspondenceAddress: '',
    photoDataUrl: '',
  });

  const [selectedPrinId, setSelectedPrinId] = useState<string>('manual');
  const [prinCard, setPrinCard] = useState(() => createBlankPrinCard());

  const selectedPrinRecord = staffList.find((s) => s.id === selectedPrinId);
  const prinCardStatus: ApprovalStatus = selectedPrinRecord
    ? resolveApprovalStatus(
        selectedPrinRecord.approvalStatus,
        selectedPrinRecord.downloadApproved ?? true
      )
    : isAdmin
    ? 'Approved'
    : 'Pending';
  const isPrinCardApproved = prinCardStatus === 'Approved';

  const handleSelectPrinSource = (id: string) => {
    setSelectedPrinId(id);
    setDocError('');
    if (id === 'manual') {
      setPrinCard(createBlankPrinCard());
      return;
    }
    const found = staffList.find((s) => s.id === id);
    if (found) {
      setPrinCard({
        staffCode: found.staffCode,
        name: found.name,
        nameHi: found.nameHi || '',
        designation: normalizePrincipalDesignationInput(found.designation),
        subject: found.subject || 'Administration & Academics',
        teacherType: normalizePrincipalCadreInput(found.teacherType),
        joiningYear: found.joiningYear || '2016',
        dateOfJoining: formatAnyDateToDdMmYyyy(found.dateOfJoining, found.joiningYear || '2016'),
        dob: formatIsoToDdMmYyyyIfPresent(found.dob),
        pranNumber: found.pranNumber || '',
        bloodGroup: found.bloodGroup || '',
        mobile: found.mobileForIdCard || '',
        alternateMobile: found.alternateMobile || '',
        email: found.email || '',
        correspondenceAddress: found.correspondenceAddress || settings.address,
        photoDataUrl: found.photoDataUrl || SCHOOL_IMAGES.principal,
      });
    }
  };

  useEffect(() => {
    if (selectedPrinId === 'manual') return;
    if (!selectablePrincipals.some((s) => s.id === selectedPrinId)) {
      setSelectedPrinId('manual');
      setPrinCard(createBlankPrinCard());
      return;
    }
    if (selectedPrinRecord) {
      setPrinCard({
        staffCode: selectedPrinRecord.staffCode,
        name: selectedPrinRecord.name,
        nameHi: selectedPrinRecord.nameHi || '',
        designation: normalizePrincipalDesignationInput(selectedPrinRecord.designation),
        subject: selectedPrinRecord.subject || 'Administration & Academics',
        teacherType: normalizePrincipalCadreInput(selectedPrinRecord.teacherType),
        joiningYear: selectedPrinRecord.joiningYear || '2016',
        dateOfJoining: formatAnyDateToDdMmYyyy(
          selectedPrinRecord.dateOfJoining,
          selectedPrinRecord.joiningYear || '2016'
        ),
        dob: formatIsoToDdMmYyyyIfPresent(selectedPrinRecord.dob),
        pranNumber: selectedPrinRecord.pranNumber || '',
        bloodGroup: selectedPrinRecord.bloodGroup || '',
        mobile: selectedPrinRecord.mobileForIdCard || '',
        alternateMobile: selectedPrinRecord.alternateMobile || '',
        email: selectedPrinRecord.email || '',
        correspondenceAddress: selectedPrinRecord.correspondenceAddress || settings.address,
        photoDataUrl: selectedPrinRecord.photoDataUrl || SCHOOL_IMAGES.principal,
      });
    }
  }, [selectedPrinId, selectedPrinRecord, selectablePrincipals, settings.address]);

  // ---------------------------------------------------------------------------
  // 5. FORMS & EXAM SCHEDULES PRINT STATE (starts blank)
  // ---------------------------------------------------------------------------
  const createBlankAdmPrintDraft = (count = admissions.length) => ({
    admissionNo: `UMVG-2026-${String(count + 101).padStart(3, '0')}`,
    studentName: '',
    fatherName: '',
    motherName: '',
    dob: '',
    gender: 'Male' as AdmissionRecord['gender'],
    className: 'Class 9',
    stream: 'General',
    category: 'OBC' as AdmissionRecord['category'],
    apaarId: '',
    aadharLast4: '',
    phone: '',
    alternatePhone: '',
    email: '',
    bloodGroup: '',
    previousSchool: '',
    address: '',
    academicYear: '2026-27',
    photoDataUrl: '',
  });

  const [formSubType, setFormSubType] = useState<'admission-form' | 'exam-schedule'>(
    'admission-form'
  );
  const [selectedFormAdmId, setSelectedFormAdmId] = useState<string>('manual');
  const [admPrintDraft, setAdmPrintDraft] = useState(() => createBlankAdmPrintDraft());
  const [selectedExamId, setSelectedExamId] = useState<string>(examSchedules[0]?.id || '');

  const selectedFormAdmRecord = admissions.find((a) => a.id === selectedFormAdmId);
  const formAdmStatus: ApprovalStatus = selectedFormAdmRecord
    ? resolveApprovalStatus(
        selectedFormAdmRecord.approvalStatus || selectedFormAdmRecord.status,
        selectedFormAdmRecord.downloadApproved ?? selectedFormAdmRecord.status === 'Approved'
      )
    : isAdmin
    ? 'Approved'
    : 'Pending';
  const isFormAdmApproved = formAdmStatus === 'Approved';

  const activeExamSchedule =
    selectableExamSchedules.find((e) => e.id === selectedExamId) || selectableExamSchedules[0];
  const examStatus: ApprovalStatus = activeExamSchedule
    ? resolveApprovalStatus(
        activeExamSchedule.approvalStatus,
        activeExamSchedule.downloadApproved ?? true
      )
    : isAdmin
    ? 'Approved'
    : 'Pending';
  const isExamApproved = examStatus === 'Approved';

  const handleSelectFormAdmSource = (id: string) => {
    setSelectedFormAdmId(id);
    setDocError('');
    if (id === 'manual') {
      setAdmPrintDraft(createBlankAdmPrintDraft());
      return;
    }
    const found = admissions.find((a) => a.id === id);
    if (found) {
      setAdmPrintDraft({
        admissionNo: found.admissionNo,
        studentName: found.studentName,
        fatherName: found.fatherName,
        motherName: found.motherName,
        dob: formatIsoToDdMmYyyyIfPresent(found.dob),
        gender: found.gender,
        className: found.className,
        stream: found.stream || 'General',
        category: found.category,
        apaarId: found.apaarId || '',
        aadharLast4: found.aadharLast4 || '',
        phone: found.phone,
        alternatePhone: found.alternatePhone || '',
        email: found.email || '',
        bloodGroup: found.bloodGroup || '',
        previousSchool: found.previousSchool || '',
        address: found.address,
        academicYear: found.academicYear,
        photoDataUrl: found.photoDataUrl || '',
      });
    }
  };

  useEffect(() => {
    if (selectedFormAdmId === 'manual') return;
    if (!selectableAdmissions.some((a) => a.id === selectedFormAdmId)) {
      setSelectedFormAdmId('manual');
      setAdmPrintDraft(createBlankAdmPrintDraft());
      return;
    }
    if (selectedFormAdmRecord) {
      setAdmPrintDraft({
        admissionNo: selectedFormAdmRecord.admissionNo,
        studentName: selectedFormAdmRecord.studentName,
        fatherName: selectedFormAdmRecord.fatherName,
        motherName: selectedFormAdmRecord.motherName,
        dob: formatIsoToDdMmYyyyIfPresent(selectedFormAdmRecord.dob),
        gender: selectedFormAdmRecord.gender,
        className: selectedFormAdmRecord.className,
        stream: selectedFormAdmRecord.stream || 'General',
        category: selectedFormAdmRecord.category,
        apaarId: selectedFormAdmRecord.apaarId || '',
        aadharLast4: selectedFormAdmRecord.aadharLast4 || '',
        phone: selectedFormAdmRecord.phone,
        alternatePhone: selectedFormAdmRecord.alternatePhone || '',
        email: selectedFormAdmRecord.email || '',
        bloodGroup: selectedFormAdmRecord.bloodGroup || '',
        previousSchool: selectedFormAdmRecord.previousSchool || '',
        address: selectedFormAdmRecord.address,
        academicYear: selectedFormAdmRecord.academicYear,
        photoDataUrl: selectedFormAdmRecord.photoDataUrl || '',
      });
    }
  }, [selectedFormAdmId, selectedFormAdmRecord, selectableAdmissions]);

  // =========================================================================
  // SUBMIT & SAVE + DOWNLOAD/PRINT HANDLERS FOR ALL 5 TABS
  // =========================================================================
  const validateCertFields = (): boolean => {
    setDocError('');
    if (!certDraft.recipientName.trim()) {
      setDocError('Please enter Recipient Name first.');
      return false;
    }
    if (!isValidMobile10(certDraft.mobile)) {
      setDocError('Please enter a valid 10-digit mandatory Mobile Number.');
      return false;
    }
    if (!isValidOptionalMobile(certDraft.alternateMobile)) {
      setDocError('Alternate Mobile Number must be 10 digits (or leave blank).');
      return false;
    }
    if (!isValidOptionalEmail(certDraft.email)) {
      setDocError('Please enter a valid Email ID (or leave blank).');
      return false;
    }
    return true;
  };

  const handleSubmitAndSaveCert = async () => {
    if (!validateCertFields()) return;
    setSavingDoc(true);
    try {
      const submittedRole = certDraft.recipientRole;
      const submittedName = certDraft.recipientName.trim();
      const submittedNo = certDraft.certificateNo;
      const submittedMob = certDraft.mobile.trim();

      await onSaveCertificate(
        {
          ...certDraft,
          id: selectedCertId === 'manual' ? undefined : certDraft.id,
          photoDataUrl: showCertPhoto ? certDraft.photoDataUrl : '',
        },
        { forcePending: true }
      );
      onTriggerPendingPopup({
        docType: 'Appreciation Certificate (प्रशंसा प्रमाण पत्र)',
        applicantName: submittedName,
        referenceNo: submittedNo,
        mobile: submittedMob,
      });
      setSelectedCertId('manual');
      setShowCertPhoto(false);
      setCertDraft(createBlankCertDraft(submittedRole, certificates.length + 1));
      notifyDocSuccess('Certificate submitted for Admin approval and form reset.');
    } catch {
      setDocError('Could not save Appreciation Certificate. Please try again.');
    } finally {
      setSavingDoc(false);
    }
  };

  const validateAndPrintCert = (format: 'jpg' | 'pdf' | 'print') => {
    if (!validateCertFields()) return;
    onRequestDownload(
      `Appreciation Certificate (${format.toUpperCase()}) — ${certDraft.recipientName}`,
      isCertApproved,
      () => {
        const base = `certificate-${certDraft.certificateNo}-${certDraft.recipientName}`;
        if (format === 'jpg') return downloadElementAsJpg(certRef.current, base);
        if (format === 'pdf') return downloadElementAsPdf(certRef.current, base);
        window.print();
      },
      certStatus
    );
  };

  const validateMarksheetFields = (): boolean => {
    setDocError('');
    if (!msDraft.studentName.trim()) {
      setDocError('Please enter Student Name first.');
      return false;
    }
    if (!isValidMobile10(msDraft.mobile)) {
      setDocError('Please enter a valid 10-digit mandatory Mobile Number.');
      return false;
    }
    if (!isValidOptionalMobile(msDraft.alternateMobile)) {
      setDocError('Alternate Mobile Number must be 10 digits (or leave blank).');
      return false;
    }
    if (!isValidOptionalEmail(msDraft.email)) {
      setDocError('Please enter a valid Email ID (or leave blank).');
      return false;
    }
    return true;
  };

  const handleSubmitAndSaveMarksheet = async () => {
    if (!validateMarksheetFields()) return;
    setSavingDoc(true);
    try {
      const submittedName = msDraft.studentName.trim();
      const submittedRollCode = msDraft.rollCode;
      const submittedRollNo = msDraft.rollNo.trim() || 'New';
      const submittedMob = msDraft.mobile.trim();

      await onSaveMarksheet(
        {
          id: selectedMsId === 'manual' ? undefined : selectedMsId,
          rollCode: msDraft.rollCode.trim() || '75389',
          rollNo: msDraft.rollNo.trim() || `TMP-${Math.floor(1000 + Math.random() * 9000)}`,
          registrationNo: msDraft.registrationNo.trim(),
          studentName: submittedName,
          fatherName: msDraft.fatherName.trim() || 'Guardian',
          motherName: msDraft.motherName.trim(),
          className: msDraft.className.trim() || 'Class 10',
          stream: msDraft.stream.trim() || 'General',
          examName: msDraft.examName.trim() || 'Annual Examination 2026',
          session: msDraft.session.trim() || '2026-27',
          mobile: submittedMob,
          alternateMobile: msDraft.alternateMobile.trim(),
          email: msDraft.email.trim(),
          subjects: msDraft.subjects,
          ...msTotals,
          isPublished: false,
          downloadApproved: false,
          approvalStatus: 'Pending',
        },
        { forcePending: true }
      );
      onTriggerPendingPopup({
        docType: 'Official Marksheet (अंकपत्र)',
        applicantName: submittedName,
        referenceNo: `${submittedRollCode} / ${submittedRollNo}`,
        mobile: submittedMob,
      });
      setSelectedMsId('manual');
      setMsDraft(createBlankMsDraft());
      notifyDocSuccess('Marksheet submitted for Admin approval and form reset.');
    } catch {
      setDocError('Could not save Marksheet. Please try again.');
    } finally {
      setSavingDoc(false);
    }
  };

  const validateAndPrintMarksheet = (format: 'jpg' | 'pdf' | 'print') => {
    if (!validateMarksheetFields()) return;
    onRequestDownload(
      `Official Marksheet (${format.toUpperCase()}) — ${msDraft.studentName}`,
      isMsApproved,
      () => {
        const base = `marksheet-${msDraft.rollNo || 'roll'}-${msDraft.studentName}`;
        if (format === 'jpg') return downloadElementAsJpg(msRef.current, base);
        if (format === 'pdf') return downloadElementAsPdf(msRef.current, base);
        window.print();
      },
      msStatus
    );
  };

  const validateStudentCardFields = (): boolean => {
    setDocError('');
    if (!stuCard.studentName.trim()) {
      setDocError('Please enter Student Name.');
      return false;
    }
    if (!isValidMobile10(stuCard.phone)) {
      setDocError('Please enter a valid 10-digit mandatory Mobile Number.');
      return false;
    }
    if (!isValidOptionalMobile(stuCard.alternatePhone)) {
      setDocError('Alternate Mobile Number must be 10 digits (or leave blank).');
      return false;
    }
    if (!isValidOptionalEmail(stuCard.email)) {
      setDocError('Please enter a valid Email ID (or leave blank).');
      return false;
    }
    return true;
  };

  const handleSubmitAndSaveStudentCard = async () => {
    if (!validateStudentCardFields()) return;
    setSavingDoc(true);
    try {
      if (isAdmin && selectedStuRecord && onUpdateAdmission) {
        await onUpdateAdmission({
          ...selectedStuRecord,
          admissionNo: stuCard.admissionNo.trim() || selectedStuRecord.admissionNo,
          studentName: stuCard.studentName.trim(),
          fatherName: stuCard.fatherName.trim() || selectedStuRecord.fatherName,
          dob: stuCard.dob.trim() || selectedStuRecord.dob,
          className: stuCard.className.trim() || selectedStuRecord.className,
          stream: stuCard.stream.trim() || 'General',
          rollNo: stuCard.rollNo.trim(),
          phone: stuCard.phone.trim(),
          alternatePhone: stuCard.alternatePhone.trim(),
          email: stuCard.email.trim(),
          bloodGroup: stuCard.bloodGroup.trim(),
          address: stuCard.address.trim() || selectedStuRecord.address,
          academicYear: stuCard.academicYear.trim() || selectedStuRecord.academicYear,
          photoDataUrl: stuCard.photoDataUrl || selectedStuRecord.photoDataUrl,
        });
        notifyDocSuccess(`Updated Student I-Card for ${stuCard.studentName.trim()}.`);
        return;
      }

      const submittedName = stuCard.studentName.trim();
      const submittedPhone = stuCard.phone.trim();
      const res = await onSubmitStudentCardRequest({
        admissionNo: stuCard.admissionNo,
        studentName: stuCard.studentName,
        fatherName: stuCard.fatherName || 'Guardian',
        dob: stuCard.dob,
        className: stuCard.className,
        stream: stuCard.stream,
        rollNo: stuCard.rollNo,
        phone: stuCard.phone,
        alternatePhone: stuCard.alternatePhone,
        email: stuCard.email,
        bloodGroup: stuCard.bloodGroup.trim(),
        address: stuCard.address,
        academicYear: stuCard.academicYear,
        photoDataUrl: stuCard.photoDataUrl,
      });
      onTriggerPendingPopup({
        docType: 'Student I-Card (छात्र पहचान पत्र)',
        applicantName: submittedName,
        referenceNo: res?.record.admissionNo || stuCard.admissionNo,
        mobile: submittedPhone,
      });
      setSelectedStuId('manual');
      setStuCard(createBlankStuCard(admissions.length + 1));
      notifyDocSuccess('Student I-Card submitted for Admin approval and form reset.');
    } catch {
      setDocError('Could not save Student I-Card. Please try again.');
    } finally {
      setSavingDoc(false);
    }
  };

  const validateAndPrintStudentCard = (format: 'jpg' | 'pdf' | 'print') => {
    if (!validateStudentCardFields()) return;
    onRequestDownload(
      `Student I-Card (${format.toUpperCase()}) — ${stuCard.studentName}`,
      isStuCardApproved,
      () => {
        const base = `student-icard-${stuCard.admissionNo || 'card'}-${stuCard.studentName}`;
        if (format === 'jpg') return downloadElementAsJpg(stuCardRef.current, base);
        if (format === 'pdf') return downloadElementAsPdf(stuCardRef.current, base);
        window.print();
      },
      stuCardStatus
    );
  };

  const validateStaffCardFields = (): boolean => {
    setDocError('');
    if (!stfCard.name.trim()) {
      setDocError('Please enter Staff Full Name.');
      return false;
    }
    if (!stfCard.pranNumber.trim() || stfCard.pranNumber.trim().length < 4) {
      setDocError('Mandatory PRAN Number is required for Staff I-Card.');
      return false;
    }
    if (!isValidDateDdMmYyyy(stfCard.dateOfJoining)) {
      setDocError('Date of Joining must be in mandatory DD/MM/YYYY format (e.g. 15/08/2023).');
      return false;
    }
    if (!isValidMobile10(stfCard.mobile)) {
      setDocError('Please enter a valid 10-digit mandatory Mobile Number.');
      return false;
    }
    if (!isValidOptionalMobile(stfCard.alternateMobile)) {
      setDocError('Alternate Mobile Number must be 10 digits (or leave blank).');
      return false;
    }
    if (!isValidOptionalEmail(stfCard.email)) {
      setDocError('Please enter a valid Email ID (or leave blank).');
      return false;
    }
    return true;
  };

  const handleSubmitAndSaveStaffCard = async () => {
    if (!validateStaffCardFields()) return;
    setSavingDoc(true);
    try {
      const cleanCadre = (stfCard.teacherType || 'District').trim() || 'District';
      const cleanBlood = (stfCard.bloodGroup || '').trim();

      if (isAdmin && selectedStfRecord && onUpdateStaff) {
        await onUpdateStaff({
          ...selectedStfRecord,
          staffCode: stfCard.staffCode.trim() || selectedStfRecord.staffCode,
          name: stfCard.name.trim(),
          nameHi: stfCard.nameHi.trim(),
          designation: stfCard.designation.trim() || selectedStfRecord.designation,
          subject: stfCard.subject.trim() || 'General',
          teacherType: cleanCadre,
          dateOfJoining: stfCard.dateOfJoining.trim(),
          joiningYear: extractYearFromDdMmYyyy(
            stfCard.dateOfJoining,
            stfCard.joiningYear || selectedStfRecord.joiningYear || '2026'
          ),
          dob: stfCard.dob.trim(),
          pranNumber: stfCard.pranNumber.trim(),
          mobileForIdCard: stfCard.mobile.trim(),
          alternateMobile: stfCard.alternateMobile.trim(),
          bloodGroup: cleanBlood,
          email: stfCard.email.trim(),
          correspondenceAddress:
            stfCard.correspondenceAddress.trim() || selectedStfRecord.correspondenceAddress,
          photoDataUrl: stfCard.photoDataUrl || selectedStfRecord.photoDataUrl,
          isClassTeacher: Boolean(stfCard.assignedClass.trim()),
          assignedClass: stfCard.assignedClass.trim(),
        });
        notifyDocSuccess(`Updated Staff I-Card for ${stfCard.name.trim()} (${cleanCadre}).`);
        return;
      }

      const submittedName = stfCard.name.trim();
      const submittedCode = stfCard.staffCode;
      const submittedPran = stfCard.pranNumber;
      const submittedMob = stfCard.mobile.trim();

      await onSubmitStaffCardRequest({
        staffCode: stfCard.staffCode,
        name: stfCard.name,
        nameHi: stfCard.nameHi,
        designation: stfCard.designation,
        subject: stfCard.subject || 'General',
        teacherType: cleanCadre,
        dateOfJoining: stfCard.dateOfJoining,
        joiningYear: stfCard.joiningYear,
        dob: stfCard.dob.trim(),
        pranNumber: stfCard.pranNumber,
        mobile: stfCard.mobile,
        alternateMobile: stfCard.alternateMobile,
        bloodGroup: cleanBlood,
        email: stfCard.email,
        correspondenceAddress: stfCard.correspondenceAddress,
        photoDataUrl: stfCard.photoDataUrl,
        assignedClass: stfCard.assignedClass.trim(),
      });
      onTriggerPendingPopup({
        docType: 'Staff I-Card (स्टाफ पहचान पत्र)',
        applicantName: submittedName,
        referenceNo: `${submittedCode} · PRAN: ${submittedPran}`,
        mobile: submittedMob,
      });
      setSelectedStfId('manual');
      setStfCard(createBlankStfCard(staffList.length + 1));
      notifyDocSuccess('Staff I-Card submitted for Admin approval and form reset.');
    } catch {
      setDocError('Could not save Staff I-Card. Please try again.');
    } finally {
      setSavingDoc(false);
    }
  };

  const validateAndPrintStaffCard = (format: 'jpg' | 'pdf' | 'print') => {
    if (!validateStaffCardFields()) return;
    onRequestDownload(
      `Staff I-Card (${format.toUpperCase()}) — ${stfCard.name}`,
      isStfCardApproved,
      () => {
        const base = `staff-icard-${stfCard.staffCode || 'card'}-${stfCard.name}`;
        if (format === 'jpg') return downloadElementAsJpg(stfCardPairRef.current, base);
        if (format === 'pdf') return downloadElementAsPdf(stfCardPairRef.current, base);
        window.print();
      },
      stfCardStatus
    );
  };

  const validatePrinCardFields = (): boolean => {
    setDocError('');
    if (!prinCard.name.trim()) {
      setDocError('Please enter Principal Full Name.');
      return false;
    }
    if (!prinCard.pranNumber.trim() || prinCard.pranNumber.trim().length < 4) {
      setDocError('Mandatory PRAN Number is required for Principal I-Card.');
      return false;
    }
    if (!isValidDateDdMmYyyy(prinCard.dateOfJoining)) {
      setDocError('Date of Joining must be in mandatory DD/MM/YYYY format (e.g. 12/07/2016).');
      return false;
    }
    if (!isValidMobile10(prinCard.mobile)) {
      setDocError('Please enter a valid 10-digit mandatory Mobile Number.');
      return false;
    }
    if (!isValidOptionalMobile(prinCard.alternateMobile)) {
      setDocError('Alternate Mobile Number must be 10 digits (or leave blank).');
      return false;
    }
    if (!isValidOptionalEmail(prinCard.email)) {
      setDocError('Please enter a valid Email ID (or leave blank).');
      return false;
    }
    return true;
  };

  const handleSubmitAndSavePrinCard = async () => {
    if (!validatePrinCardFields()) return;
    setSavingDoc(true);
    try {
      const cleanBlood = (prinCard.bloodGroup || '').trim();
      const cleanDesignation = normalizePrincipalDesignationInput(prinCard.designation);
      const cleanCadre = normalizePrincipalCadreInput(prinCard.teacherType);

      if (isAdmin && selectedPrinRecord && onUpdateStaff) {
        await onUpdateStaff({
          ...selectedPrinRecord,
          staffCode: prinCard.staffCode.trim() || selectedPrinRecord.staffCode,
          name: prinCard.name.trim(),
          nameHi: prinCard.nameHi.trim(),
          designation: cleanDesignation,
          subject: prinCard.subject.trim() || 'Administration & Academics',
          teacherType: cleanCadre,
          dateOfJoining: prinCard.dateOfJoining.trim(),
          joiningYear: extractYearFromDdMmYyyy(
            prinCard.dateOfJoining,
            prinCard.joiningYear || selectedPrinRecord.joiningYear || '2016'
          ),
          dob: prinCard.dob.trim(),
          pranNumber: prinCard.pranNumber.trim(),
          mobileForIdCard: prinCard.mobile.trim(),
          alternateMobile: prinCard.alternateMobile.trim(),
          bloodGroup: cleanBlood,
          email: prinCard.email.trim(),
          correspondenceAddress:
            prinCard.correspondenceAddress.trim() || selectedPrinRecord.correspondenceAddress,
          photoDataUrl: prinCard.photoDataUrl || selectedPrinRecord.photoDataUrl,
        });
        notifyDocSuccess(`Updated Principal Registration & I-Card for ${prinCard.name.trim()}.`);
        return;
      }

      const submittedName = prinCard.name.trim();
      const submittedCode = prinCard.staffCode;
      const submittedPran = prinCard.pranNumber;
      const submittedMob = prinCard.mobile.trim();

      await onSubmitStaffCardRequest({
        staffCode: prinCard.staffCode,
        name: prinCard.name,
        nameHi: prinCard.nameHi,
        designation: cleanDesignation,
        subject: prinCard.subject || 'Administration & Academics',
        teacherType: cleanCadre,
        dateOfJoining: prinCard.dateOfJoining,
        joiningYear: prinCard.joiningYear,
        dob: prinCard.dob.trim(),
        pranNumber: prinCard.pranNumber,
        mobile: prinCard.mobile,
        alternateMobile: prinCard.alternateMobile,
        bloodGroup: cleanBlood,
        email: prinCard.email,
        correspondenceAddress: prinCard.correspondenceAddress,
        photoDataUrl: prinCard.photoDataUrl || SCHOOL_IMAGES.principal,
      });
      onTriggerPendingPopup({
        docType: 'Principal Registration & I-Card (प्रधानाध्यापक पंजीकरण व पहचान पत्र)',
        applicantName: submittedName,
        referenceNo: `${submittedCode} · PRAN: ${submittedPran}`,
        mobile: submittedMob,
      });
      setSelectedPrinId('manual');
      setPrinCard(createBlankPrinCard(staffList.filter(isPrincipalMember).length + 1));
      notifyDocSuccess('Principal Registration & I-Card submitted for Admin approval and form reset.');
    } catch {
      setDocError('Could not save Principal I-Card. Please try again.');
    } finally {
      setSavingDoc(false);
    }
  };

  const validateAndPrintPrinCard = (format: 'jpg' | 'pdf' | 'print') => {
    if (!validatePrinCardFields()) return;
    onRequestDownload(
      `Principal I-Card (${format.toUpperCase()}) — ${prinCard.name}`,
      isPrinCardApproved,
      () => {
        const base = `principal-icard-${prinCard.staffCode || 'card'}-${prinCard.name}`;
        if (format === 'jpg') return downloadElementAsJpg(prinCardPairRef.current, base);
        if (format === 'pdf') return downloadElementAsPdf(prinCardPairRef.current, base);
        window.print();
      },
      prinCardStatus
    );
  };

  const validateAdmFormFields = (requireNamesForSave: boolean): boolean => {
    setDocError('');
    if (requireNamesForSave && (!admPrintDraft.studentName.trim() || !admPrintDraft.fatherName.trim())) {
      setDocError('Please enter Student Name and Father Name before submitting.');
      return false;
    }
    if (!isValidMobile10(admPrintDraft.phone)) {
      setDocError('Please enter a valid 10-digit mandatory Mobile Number.');
      return false;
    }
    if (!isValidOptionalMobile(admPrintDraft.alternatePhone)) {
      setDocError('Alternate Mobile Number must be 10 digits (or leave blank).');
      return false;
    }
    if (!isValidOptionalEmail(admPrintDraft.email)) {
      setDocError('Please enter a valid Email ID (or leave blank).');
      return false;
    }
    return true;
  };

  const handleSubmitAndSaveAdmForm = async () => {
    if (!validateAdmFormFields(true)) return;
    setSavingDoc(true);
    try {
      const admNo =
        admPrintDraft.admissionNo.trim() ||
        `UMVG-2026-${String(admissions.length + 101).padStart(3, '0')}`;
      const submittedName = admPrintDraft.studentName.trim();
      const submittedPhone = admPrintDraft.phone.trim();

      await onSubmitAdmission(
        {
          admissionNo: admNo,
          studentName: submittedName,
          fatherName: admPrintDraft.fatherName.trim(),
          motherName: admPrintDraft.motherName.trim() || 'Guardian',
          dob: admPrintDraft.dob.trim() || '01/01/2010',
          gender: admPrintDraft.gender,
          className: admPrintDraft.className || 'Class 9',
          stream: admPrintDraft.stream || 'General',
          category: admPrintDraft.category,
          apaarId: admPrintDraft.apaarId,
          aadharLast4: admPrintDraft.aadharLast4,
          phone: submittedPhone,
          alternatePhone: admPrintDraft.alternatePhone.trim(),
          email: admPrintDraft.email.trim(),
          bloodGroup: admPrintDraft.bloodGroup,
          previousSchool: admPrintDraft.previousSchool,
          address: admPrintDraft.address.trim() || settings.address,
          academicYear: admPrintDraft.academicYear,
          photoDataUrl: admPrintDraft.photoDataUrl || SCHOOL_IMAGES.classroom,
        },
        { forcePending: true }
      );
      onTriggerPendingPopup({
        docType: 'Admission Form (नामांकन प्रपत्र)',
        applicantName: submittedName,
        referenceNo: admNo,
        mobile: submittedPhone,
      });
      setSelectedFormAdmId('manual');
      setAdmPrintDraft(createBlankAdmPrintDraft(admissions.length + 1));
      notifyDocSuccess('Admission form submitted for Admin approval and form reset.');
    } catch {
      setDocError('Could not save Admission Form. Please try again.');
    } finally {
      setSavingDoc(false);
    }
  };

  const validateAndPrintAdmForm = (format: 'jpg' | 'pdf' | 'print') => {
    if (!validateAdmFormFields(false)) return;
    onRequestDownload(
      `Admission Form (${format.toUpperCase()}) — ${admPrintDraft.studentName || 'Manual Form'}`,
      isFormAdmApproved,
      () => {
        const base = `admission-form-${admPrintDraft.admissionNo || 'form'}-${admPrintDraft.studentName || 'manual'}`;
        if (format === 'jpg') return downloadElementAsJpg(admFormRef.current, base);
        if (format === 'pdf') return downloadElementAsPdf(admFormRef.current, base);
        window.print();
      },
      formAdmStatus
    );
  };

  const renderApprovalBadge = (status: ApprovalStatus) => {
    if (status === 'Approved') {
      return (
        <span className="px-2.5 py-1 rounded-lg text-xs font-semibold inline-flex items-center gap-1 border whitespace-nowrap bg-[#F0FDF4] text-[#15803D] border-[#BBF7D0]">
          <CheckCircle2 className="w-3.5 h-3.5" />
          <span>Admin Approved</span>
        </span>
      );
    }
    if (status === 'Rejected') {
      return (
        <span className="px-2.5 py-1 rounded-lg text-xs font-semibold inline-flex items-center gap-1 border whitespace-nowrap bg-[#FEF2F2] text-[#B91C1C] border-[#FECACA]">
          <Ban className="w-3.5 h-3.5" />
          <span>Rejected by Admin</span>
        </span>
      );
    }
    return (
      <span className="px-2.5 py-1 rounded-lg text-xs font-semibold inline-flex items-center gap-1 border whitespace-nowrap bg-[#FFFBEB] text-[#B45309] border-[#FDE68A]">
        <Clock className="w-3.5 h-3.5" />
        <span>Pending for Admin Approval</span>
      </span>
    );
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-8">
      {/* Page Header */}
      <div className="no-print flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-[#E5E0D8] pb-5">
        <div className="space-y-1">
          <p className="text-xs uppercase tracking-widest text-[#9A3412] font-semibold">
            {t(
              'Unified Document Studio · डाउनलोड एवं प्रिंट केंद्र',
              'एकीकृत दस्तावेज़ स्टूडियो · डाउनलोड एवं प्रिंट केंद्र'
            )}
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#1C1917]">
            {t(
              'All Certificates, Marksheets, I-Cards & Forms — Submit, Download & Print',
              'सभी प्रमाण-पत्र, अंकपत्र, पहचान-पत्र व फॉर्म — सबमिट, डाउनलोड व प्रिंट करें'
            )}
          </h1>
          <p className="text-sm text-[#57534E]">
            {t(
              'Submit & save any form for Admin Approval, or select an Admin-approved record to download / print with official signatures and school stamp.',
              'किसी भी फॉर्म को एडमिन स्वीकृति हेतु सबमिट व सेव करें, या स्वीकृत दस्तावेज़ को आधिकारिक हस्ताक्षर व विद्यालय मुहर के साथ डाउनलोड/प्रिंट करें।'
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {isAdmin && onOpenSignaturesManager && (
            <button
              type="button"
              onClick={onOpenSignaturesManager}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#1E3A8A] bg-[#EFF6FF] border border-[#BFDBFE] rounded-lg hover:bg-[#DBEAFE] whitespace-nowrap"
            >
              <Edit3 className="w-3.5 h-3.5" />
              <span>{t('Manage Signatures & Stamp', 'हस्ताक्षर व मुहर प्रबंधन')}</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => onNavigate('certificates')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#44403C] bg-white border border-[#D6CEBE] rounded-lg hover:bg-[#F5F0E6] whitespace-nowrap"
          >
            <Award className="w-3.5 h-3.5 text-[#9A3412]" />
            <span>{t('Certificate Archive', 'प्रमाण-पत्र संग्रह')}</span>
          </button>
        </div>
      </div>

      {/* Sub-Tab Selector */}
      <div className="no-print flex flex-wrap items-center gap-1.5 p-1.5 bg-[#F2EDE4] rounded-xl border border-[#E5E0D8]">
        {[
          {
            id: 'certificates' as PrintDocTab,
            label: t('Appreciation Certificates (सर्टिफिकेट)', 'प्रशंसा प्रमाण-पत्र'),
            icon: Award,
          },
          {
            id: 'marksheets' as PrintDocTab,
            label: t('Marksheets (मार्कशीट)', 'अंकपत्र (मार्कशीट)'),
            icon: FileText,
          },
          {
            id: 'student-id' as PrintDocTab,
            label: t('Student I-Card (छात्र I-Card)', 'छात्र पहचान-पत्र'),
            icon: CreditCard,
          },
          {
            id: 'staff-id' as PrintDocTab,
            label: t('Staff I-Card (स्टाफ I-Card)', 'शिक्षक/स्टाफ पहचान-पत्र'),
            icon: UserCheck,
          },
          {
            id: 'principal-id' as PrintDocTab,
            label: t('Principal Registration & I-Card', 'प्रधानाध्यापक पंजीकरण व I-Card'),
            icon: UserCheck,
          },
          {
            id: 'forms' as PrintDocTab,
            label: t('Admission Form & Exam Schedule', 'नामांकन फॉर्म व परीक्षा कार्यक्रम'),
            icon: Printer,
          },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                setActiveTab(tab.id);
                setDocError('');
                setDocSuccess('');
                if (!isAdmin) {
                  setSelectedCertId('manual');
                  setCertDraft(createBlankCertDraft('Student'));
                  setShowCertPhoto(false);
                  setSelectedMsId('manual');
                  setMsDraft(createBlankMsDraft());
                  setSelectedStuId('manual');
                  setStuCard(createBlankStuCard());
                  setSelectedStfId('manual');
                  setStfCard(createBlankStfCard());
                  setSelectedPrinId('manual');
                  setPrinCard(createBlankPrinCard());
                  setSelectedFormAdmId('manual');
                  setAdmPrintDraft(createBlankAdmPrintDraft());
                }
              }}
              className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                active
                  ? 'bg-white text-[#1E3A8A] shadow-xs'
                  : 'text-[#57534E] hover:text-[#1C1917]'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {docSuccess && (
        <div className="no-print px-4 py-2.5 rounded-lg bg-[#F0FDF4] border border-[#BBF7D0] text-xs font-semibold text-[#15803D] flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{docSuccess}</span>
        </div>
      )}

      {docError && (
        <div className="no-print px-4 py-2.5 rounded-lg bg-[#FEF2F2] border border-[#FECACA] text-xs font-semibold text-[#B91C1C]">
          {docError}
        </div>
      )}

      {/* ===================================================================== */}
      {/* TAB 1: CERTIFICATES DOWNLOAD & PRINT                                  */}
      {/* ===================================================================== */}
      {activeTab === 'certificates' && (
        <div className="space-y-6">
          <form
            autoComplete="off"
            onSubmit={(e) => {
              e.preventDefault();
              handleSubmitAndSaveCert();
            }}
            className="no-print bg-white border border-[#E5E0D8] rounded-xl p-5 space-y-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E5E0D8] pb-3">
              <div className="flex flex-wrap items-center gap-3">
                <select
                  value={selectedCertId}
                  onChange={(e) => handleSelectCertSource(e.target.value)}
                  className="px-3 py-2 text-xs font-medium border border-[#D6CEBE] rounded-lg bg-white"
                >
                  <option value="manual">-- Manual Entry (स्वयं नाम और विवरण भरें) --</option>
                  {selectableCertificates.map((c) => (
                    <option key={c.id} value={c.id}>
                      [{c.recipientRole}] {c.recipientName} — {c.certificateNo}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => handleSelectCertSource('manual')}
                  className="inline-flex items-center gap-1 px-3 py-2 text-xs font-semibold text-[#9A3412] bg-[#FFF7ED] border border-[#FED7AA] rounded-lg hover:bg-[#FFEDD5]"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Manual Name Entry</span>
                </button>
                {renderApprovalBadge(certStatus)}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={savingDoc}
                  onClick={handleSubmitAndSaveCert}
                  className="submit-finger-btn inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#15803D] rounded-lg hover:bg-[#166534] disabled:opacity-60"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>Submit &amp; Save Certificate</span>
                  <SubmitFingerTap disabled={savingDoc} />
                </button>
                <DocumentExportButtons
                  compact
                  locked={!isCertApproved}
                  onDownloadJpg={() => validateAndPrintCert('jpg')}
                  onDownloadPdf={() => validateAndPrintCert('pdf')}
                  onPrint={() => validateAndPrintCert('print')}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
              <div>
                <label className="block font-semibold text-[#44403C] mb-1">Category</label>
                <select
                  value={certDraft.recipientRole}
                  onChange={(e) =>
                    handleCertRoleSwitch(e.target.value as CertificateRecipientRole)
                  }
                  className="w-full px-3 py-2 border border-[#D6CEBE] rounded-lg bg-white"
                >
                  {CERT_ROLE_OPTIONS.map((o) => (
                    <option key={o.role} value={o.role}>
                      {o.label} ({o.labelHi})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-semibold text-[#44403C] mb-1">
                  Recipient Name (Manual) *
                </label>
                <input
                  type="text"
                  required
                  value={certDraft.recipientName}
                  onChange={(e) => setCertDraft({ ...certDraft, recipientName: e.target.value })}
                  placeholder="Type name manually"
                  className="w-full px-3 py-2 border border-[#D6CEBE] rounded-lg"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#44403C] mb-1">
                  Hindi Name (Optional)
                </label>
                <input
                  type="text"
                  value={certDraft.recipientNameHi || ''}
                  onChange={(e) =>
                    setCertDraft({ ...certDraft, recipientNameHi: e.target.value })
                  }
                  placeholder="हिंदी नाम"
                  className="w-full px-3 py-2 border border-[#D6CEBE] rounded-lg"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#44403C] mb-1">
                  Class / Roll / Designation
                </label>
                <input
                  type="text"
                  value={certDraft.designationOrClass}
                  onChange={(e) =>
                    setCertDraft({ ...certDraft, designationOrClass: e.target.value })
                  }
                  className="w-full px-3 py-2 border border-[#D6CEBE] rounded-lg"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#44403C] mb-1">
                  Mobile Number *
                </label>
                <input
                  type="tel"
                  required
                  value={certDraft.mobile || ''}
                  onChange={(e) => setCertDraft({ ...certDraft, mobile: e.target.value })}
                  placeholder="10-digit mandatory mobile"
                  className="w-full px-3 py-2 border border-[#D6CEBE] rounded-lg font-mono-tabular"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#44403C] mb-1">
                  Alternate Mobile (Optional)
                </label>
                <input
                  type="tel"
                  value={certDraft.alternateMobile || ''}
                  onChange={(e) =>
                    setCertDraft({ ...certDraft, alternateMobile: e.target.value })
                  }
                  placeholder="Optional 10-digit mobile"
                  className="w-full px-3 py-2 border border-[#D6CEBE] rounded-lg font-mono-tabular"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#44403C] mb-1">
                  Email ID (Optional)
                </label>
                <input
                  type="email"
                  value={certDraft.email || ''}
                  onChange={(e) => setCertDraft({ ...certDraft, email: e.target.value })}
                  placeholder="Optional email ID"
                  className="w-full px-3 py-2 border border-[#D6CEBE] rounded-lg"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#44403C] mb-1">Award Title</label>
                <input
                  type="text"
                  value={certDraft.awardTitle}
                  onChange={(e) => setCertDraft({ ...certDraft, awardTitle: e.target.value })}
                  className="w-full px-3 py-2 border border-[#D6CEBE] rounded-lg"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#44403C] mb-1">Occasion</label>
                <input
                  type="text"
                  value={certDraft.occasion || ''}
                  onChange={(e) => setCertDraft({ ...certDraft, occasion: e.target.value })}
                  className="w-full px-3 py-2 border border-[#D6CEBE] rounded-lg"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#44403C] mb-1">Certificate No.</label>
                <input
                  type="text"
                  value={certDraft.certificateNo}
                  onChange={(e) => setCertDraft({ ...certDraft, certificateNo: e.target.value })}
                  className="w-full px-3 py-2 border border-[#D6CEBE] rounded-lg font-mono-tabular"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#44403C] mb-1">Theme Style</label>
                <select
                  value={certDraft.themeStyle}
                  onChange={(e) =>
                    setCertDraft({
                      ...certDraft,
                      themeStyle: e.target.value as CertificateThemeStyle,
                    })
                  }
                  className="w-full px-3 py-2 border border-[#D6CEBE] rounded-lg bg-white"
                >
                  {(Object.keys(CERT_THEME_CONFIG) as CertificateThemeStyle[]).map((k) => (
                    <option key={k} value={k}>
                      {CERT_THEME_CONFIG[k].name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="sm:col-span-2 lg:col-span-3">
                <label className="block font-semibold text-[#44403C] mb-1">Citation</label>
                <input
                  type="text"
                  value={certDraft.citation}
                  onChange={(e) => setCertDraft({ ...certDraft, citation: e.target.value })}
                  className="w-full px-3 py-2 border border-[#D6CEBE] rounded-lg"
                />
              </div>
              <div className="flex items-end gap-2">
                <label className="inline-flex items-center gap-1.5 px-3 py-2 font-semibold bg-[#FBF9F5] border border-[#D6CEBE] rounded-lg cursor-pointer hover:bg-[#F2EDE4]">
                  <Upload className="w-3.5 h-3.5" />
                  <span>Photo</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={async (e) => {
                      const input = e.currentTarget;
                      const f = input.files?.[0];
                      input.value = '';
                      if (!f) return;
                      try {
                        const url = await compressImageFile(f, 360, 360, 0.8);
                        setCertDraft({ ...certDraft, photoDataUrl: url });
                        setShowCertPhoto(true);
                      } catch {
                        setDocError('Unable to read selected image.');
                      }
                    }}
                    className="hidden"
                  />
                </label>
                <label className="inline-flex items-center gap-1.5 text-xs pb-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={showCertPhoto}
                    onChange={(e) => setShowCertPhoto(e.target.checked)}
                  />
                  <span>Show Photo</span>
                </label>
              </div>
            </div>
          </form>

          <ProtectedDocumentFrame
            isApproved={isCertApproved}
            isAdmin={isAdmin}
            approvalStatus={certStatus}
            documentLabel="Appreciation Certificate (प्रशंसा प्रमाण-पत्र)"
            referenceText={
              certDraft.recipientName
                ? `${certDraft.certificateNo} · ${certDraft.recipientName}`
                : certDraft.certificateNo
            }
          >
            <CertificateLandscapeSheet
              cert={certDraft}
              settings={settings}
              logoUrl={logoUrl}
              showPhoto={showCertPhoto}
              sheetRef={certRef}
            />
          </ProtectedDocumentFrame>
        </div>
      )}

      {/* ===================================================================== */}
      {/* TAB 2: MARKSHEETS DOWNLOAD & PRINT                                    */}
      {/* ===================================================================== */}
      {activeTab === 'marksheets' && (
        <div className="space-y-6">
          <form
            autoComplete="off"
            onSubmit={(e) => {
              e.preventDefault();
              handleSubmitAndSaveMarksheet();
            }}
            className="no-print bg-white border border-[#E5E0D8] rounded-xl p-5 space-y-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E5E0D8] pb-3">
              <div className="flex flex-wrap items-center gap-3">
                <select
                  value={selectedMsId}
                  onChange={(e) => handleSelectMsSource(e.target.value)}
                  className="px-3 py-2 text-xs font-medium border border-[#D6CEBE] rounded-lg bg-white"
                >
                  <option value="manual">-- Manual Entry (स्वयं छात्र नाम और अंक लिखें) --</option>
                  {selectableMarksheets.map((m) => (
                    <option key={m.id} value={m.id}>
                      Roll {m.rollNo} — {m.studentName} ({m.className})
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => handleSelectMsSource('manual')}
                  className="inline-flex items-center gap-1 px-3 py-2 text-xs font-semibold text-[#9A3412] bg-[#FFF7ED] border border-[#FED7AA] rounded-lg hover:bg-[#FFEDD5]"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Manual Name Entry</span>
                </button>
                {renderApprovalBadge(msStatus)}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={savingDoc}
                  onClick={handleSubmitAndSaveMarksheet}
                  className="submit-finger-btn inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#15803D] rounded-lg hover:bg-[#166534] disabled:opacity-60"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>Submit &amp; Save Marksheet</span>
                  <SubmitFingerTap disabled={savingDoc} />
                </button>
                <DocumentExportButtons
                  compact
                  locked={!isMsApproved}
                  onDownloadJpg={() => validateAndPrintMarksheet('jpg')}
                  onDownloadPdf={() => validateAndPrintMarksheet('pdf')}
                  onPrint={() => validateAndPrintMarksheet('print')}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
              <div>
                <label className="block font-semibold text-[#44403C] mb-1">
                  Student Name (Manual) *
                </label>
                <input
                  type="text"
                  required
                  value={msDraft.studentName}
                  onChange={(e) => setMsDraft({ ...msDraft, studentName: e.target.value })}
                  placeholder="Enter Student Name"
                  className="w-full px-3 py-2 border border-[#D6CEBE] rounded-lg"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#44403C] mb-1">Father&apos;s Name</label>
                <input
                  type="text"
                  value={msDraft.fatherName}
                  onChange={(e) => setMsDraft({ ...msDraft, fatherName: e.target.value })}
                  placeholder="Father's Name"
                  className="w-full px-3 py-2 border border-[#D6CEBE] rounded-lg"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#44403C] mb-1">Mother&apos;s Name</label>
                <input
                  type="text"
                  value={msDraft.motherName}
                  onChange={(e) => setMsDraft({ ...msDraft, motherName: e.target.value })}
                  placeholder="Mother's Name"
                  className="w-full px-3 py-2 border border-[#D6CEBE] rounded-lg"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#44403C] mb-1">Roll No</label>
                <input
                  type="text"
                  value={msDraft.rollNo}
                  onChange={(e) => setMsDraft({ ...msDraft, rollNo: e.target.value })}
                  placeholder="e.g. 260105"
                  className="w-full px-3 py-2 border border-[#D6CEBE] rounded-lg font-mono-tabular"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#44403C] mb-1">Roll Code</label>
                <input
                  type="text"
                  value={msDraft.rollCode}
                  onChange={(e) => setMsDraft({ ...msDraft, rollCode: e.target.value })}
                  className="w-full px-3 py-2 border border-[#D6CEBE] rounded-lg font-mono-tabular"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#44403C] mb-1">Registration No</label>
                <input
                  type="text"
                  value={msDraft.registrationNo}
                  onChange={(e) => setMsDraft({ ...msDraft, registrationNo: e.target.value })}
                  className="w-full px-3 py-2 border border-[#D6CEBE] rounded-lg font-mono-tabular"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#44403C] mb-1">Class</label>
                <input
                  type="text"
                  value={msDraft.className}
                  onChange={(e) => setMsDraft({ ...msDraft, className: e.target.value })}
                  className="w-full px-3 py-2 border border-[#D6CEBE] rounded-lg"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#44403C] mb-1">Exam Name</label>
                <input
                  type="text"
                  value={msDraft.examName}
                  onChange={(e) => setMsDraft({ ...msDraft, examName: e.target.value })}
                  className="w-full px-3 py-2 border border-[#D6CEBE] rounded-lg"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#44403C] mb-1">
                  Mobile Number *
                </label>
                <input
                  type="tel"
                  required
                  value={msDraft.mobile}
                  onChange={(e) => setMsDraft({ ...msDraft, mobile: e.target.value })}
                  placeholder="10-digit mandatory mobile"
                  className="w-full px-3 py-2 border border-[#D6CEBE] rounded-lg font-mono-tabular"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#44403C] mb-1">
                  Alternate Mobile (Optional)
                </label>
                <input
                  type="tel"
                  value={msDraft.alternateMobile}
                  onChange={(e) => setMsDraft({ ...msDraft, alternateMobile: e.target.value })}
                  placeholder="Optional 10-digit mobile"
                  className="w-full px-3 py-2 border border-[#D6CEBE] rounded-lg font-mono-tabular"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block font-semibold text-[#44403C] mb-1">
                  Email ID (Optional)
                </label>
                <input
                  type="email"
                  value={msDraft.email}
                  onChange={(e) => setMsDraft({ ...msDraft, email: e.target.value })}
                  placeholder="Optional email ID"
                  className="w-full px-3 py-2 border border-[#D6CEBE] rounded-lg"
                />
              </div>
            </div>

            <div className="overflow-x-auto pt-2">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-[#E5E0D8] uppercase text-[#78716C]">
                    <th className="py-1.5 pr-2">Subject</th>
                    <th className="py-1.5 pr-2">Theory</th>
                    <th className="py-1.5 pr-2">Practical</th>
                    <th className="py-1.5">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5E0D8]">
                  {msDraft.subjects.map((s, idx) => (
                    <tr key={idx}>
                      <td className="py-1.5 pr-2 font-medium">{s.name}</td>
                      <td className="py-1.5 pr-2 w-24">
                        <input
                          type="number"
                          value={s.theoryMarks}
                          onChange={(e) => {
                            const theory = Math.max(0, Number(e.target.value) || 0);
                            setMsDraft((prev) => ({
                              ...prev,
                              subjects: prev.subjects.map((item, i) => {
                                if (i !== idx) return item;
                                const total = theory + item.practicalMarks;
                                return {
                                  ...item,
                                  theoryMarks: theory,
                                  totalMarks: total,
                                  grade: computeGrade(total, item.maxMarks),
                                };
                              }),
                            }));
                          }}
                          className="w-full px-2 py-1 border border-[#D6CEBE] rounded font-mono-tabular"
                        />
                      </td>
                      <td className="py-1.5 pr-2 w-24">
                        <input
                          type="number"
                          value={s.practicalMarks}
                          onChange={(e) => {
                            const prac = Math.max(0, Number(e.target.value) || 0);
                            setMsDraft((prev) => ({
                              ...prev,
                              subjects: prev.subjects.map((item, i) => {
                                if (i !== idx) return item;
                                const total = item.theoryMarks + prac;
                                return {
                                  ...item,
                                  practicalMarks: prac,
                                  totalMarks: total,
                                  grade: computeGrade(total, item.maxMarks),
                                };
                              }),
                            }));
                          }}
                          className="w-full px-2 py-1 border border-[#D6CEBE] rounded font-mono-tabular"
                        />
                      </td>
                      <td className="py-1.5 font-mono-tabular font-bold">
                        {s.totalMarks} ({s.grade})
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </form>

          {/* Printable Marksheet Preview (ISO A4 Portrait) */}
          <ProtectedDocumentFrame
            isApproved={isMsApproved}
            isAdmin={isAdmin}
            approvalStatus={msStatus}
            documentLabel="Marksheet (अंकपत्र)"
            referenceText={
              msDraft.studentName ? `${msDraft.rollNo || 'Roll'} · ${msDraft.studentName}` : undefined
            }
          >
            <MarksheetA4Sheet
              marksheet={{
                ...msDraft,
                ...msTotals,
                isPublished: true,
              }}
              settings={settings}
              logoUrl={logoUrl}
              sheetRef={msRef}
            />
          </ProtectedDocumentFrame>
        </div>
      )}

      {/* ===================================================================== */}
      {/* TAB 3: STUDENT I-CARD DOWNLOAD & PRINT                                */}
      {/* ===================================================================== */}
      {activeTab === 'student-id' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <form
            autoComplete="off"
            onSubmit={(e) => {
              e.preventDefault();
              handleSubmitAndSaveStudentCard();
            }}
            className="no-print lg:col-span-6 bg-white border border-[#E5E0D8] rounded-xl p-6 space-y-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-xl font-bold text-[#1C1917]">
                Student I-Card Submit, Download &amp; Print
              </h2>
              {renderApprovalBadge(stuCardStatus)}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                value={selectedStuId}
                onChange={(e) => handleSelectStuSource(e.target.value)}
                className="flex-1 min-w-[220px] px-3 py-2 text-xs border border-[#D6CEBE] rounded-lg bg-white"
              >
                <option value="manual">-- Manual Entry (नया छात्र नाम स्वयं लिखें) --</option>
                {selectableAdmissions.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.studentName} ({a.className} · {a.admissionNo})
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => handleSelectStuSource('manual')}
                className="px-3 py-2 text-xs font-semibold text-[#9A3412] bg-[#FFF7ED] border border-[#FED7AA] rounded-lg hover:bg-[#FFEDD5]"
              >
                Clear for Manual Name
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-[#E5E0D8] text-xs">
              <div>
                <label className="block font-semibold text-[#44403C] mb-1">
                  Student Name (Manual) *
                </label>
                <input
                  type="text"
                  required
                  value={stuCard.studentName}
                  onChange={(e) => setStuCard({ ...stuCard, studentName: e.target.value })}
                  placeholder="Enter Student Name"
                  className="w-full px-3 py-2 border border-[#D6CEBE] rounded-lg"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#44403C] mb-1">Father&apos;s Name</label>
                <input
                  type="text"
                  value={stuCard.fatherName}
                  onChange={(e) => setStuCard({ ...stuCard, fatherName: e.target.value })}
                  className="w-full px-3 py-2 border border-[#D6CEBE] rounded-lg"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#44403C] mb-1">Class</label>
                <input
                  type="text"
                  value={stuCard.className}
                  onChange={(e) => setStuCard({ ...stuCard, className: e.target.value })}
                  className="w-full px-3 py-2 border border-[#D6CEBE] rounded-lg"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#44403C] mb-1">Roll No</label>
                <input
                  type="text"
                  value={stuCard.rollNo}
                  onChange={(e) => setStuCard({ ...stuCard, rollNo: e.target.value })}
                  className="w-full px-3 py-2 border border-[#D6CEBE] rounded-lg font-mono-tabular"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#44403C] mb-1">Admission No</label>
                <input
                  type="text"
                  value={stuCard.admissionNo}
                  onChange={(e) => setStuCard({ ...stuCard, admissionNo: e.target.value })}
                  className="w-full px-3 py-2 border border-[#D6CEBE] rounded-lg font-mono-tabular"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#44403C] mb-1">
                  Date of Birth
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={10}
                  value={stuCard.dob}
                  onChange={(e) =>
                    setStuCard({
                      ...stuCard,
                      dob: formatDateInputDdMmYyyy(e.target.value, stuCard.dob),
                    })
                  }
                  placeholder="DD/MM/YYYY"
                  className="w-full px-3 py-2 border border-[#D6CEBE] rounded-lg font-mono-tabular"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#44403C] mb-1">Blood Group</label>
                <BloodGroupField
                  value={stuCard.bloodGroup}
                  onChange={(next) => setStuCard({ ...stuCard, bloodGroup: next })}
                  className="w-full px-3 py-2 border border-[#D6CEBE] rounded-lg bg-white"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#44403C] mb-1">
                  Mobile Number *
                </label>
                <input
                  type="tel"
                  required
                  value={stuCard.phone}
                  onChange={(e) => setStuCard({ ...stuCard, phone: e.target.value })}
                  placeholder="10-digit mandatory mobile"
                  className="w-full px-3 py-2 border border-[#D6CEBE] rounded-lg font-mono-tabular"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#44403C] mb-1">
                  Alternate Mobile (Optional)
                </label>
                <input
                  type="tel"
                  value={stuCard.alternatePhone}
                  onChange={(e) => setStuCard({ ...stuCard, alternatePhone: e.target.value })}
                  placeholder="Optional 10-digit mobile"
                  className="w-full px-3 py-2 border border-[#D6CEBE] rounded-lg font-mono-tabular"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#44403C] mb-1">
                  Email ID (Optional)
                </label>
                <input
                  type="email"
                  value={stuCard.email}
                  onChange={(e) => setStuCard({ ...stuCard, email: e.target.value })}
                  placeholder="Optional email ID"
                  className="w-full px-3 py-2 border border-[#D6CEBE] rounded-lg"
                />
              </div>
              <div className="sm:col-span-2 flex flex-wrap items-center justify-between gap-2 pt-2">
                <label className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-[#1C1917] bg-[#FBF9F5] border border-[#D6CEBE] rounded-lg cursor-pointer hover:bg-[#F2EDE4]">
                  <Upload className="w-3.5 h-3.5" />
                  <span>Upload Student Photo</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={async (e) => {
                      const input = e.currentTarget;
                      const f = input.files?.[0];
                      input.value = '';
                      if (!f) return;
                      try {
                        const url = await compressImageFile(f, 360, 360, 0.78);
                        setStuCard({ ...stuCard, photoDataUrl: url });
                      } catch {
                        setDocError('Unable to read selected image.');
                      }
                    }}
                    className="hidden"
                  />
                </label>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={savingDoc}
                    onClick={handleSubmitAndSaveStudentCard}
                    className="submit-finger-btn inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#15803D] rounded-lg hover:bg-[#166534] disabled:opacity-60"
                  >
                    <Save className="w-3.5 h-3.5" />
                    <span>
                      {isAdmin && selectedStuRecord ? 'Update Student I-Card' : 'Submit & Save I-Card'}
                    </span>
                    <SubmitFingerTap disabled={savingDoc} />
                  </button>
                  <DocumentExportButtons
                    compact
                    locked={!isStuCardApproved}
                    onDownloadJpg={() => validateAndPrintStudentCard('jpg')}
                    onDownloadPdf={() => validateAndPrintStudentCard('pdf')}
                    onPrint={() => validateAndPrintStudentCard('print')}
                  />
                </div>
              </div>
            </div>
          </form>

          <div className="lg:col-span-6 flex justify-center">
            <ProtectedDocumentFrame
              isApproved={isStuCardApproved}
              isAdmin={isAdmin}
              approvalStatus={stuCardStatus}
              documentLabel="Student I-Card (छात्र पहचान-पत्र)"
              referenceText={
                stuCard.studentName ? `${stuCard.admissionNo} · ${stuCard.studentName}` : undefined
              }
              className="w-full max-w-[440px]"
            >
              <StudentIdentityCard
                student={stuCard}
                settings={settings}
                logoUrl={logoUrl}
                cardRef={stuCardRef}
                approvalStatus={stuCardStatus}
                showQrInspector
              />
            </ProtectedDocumentFrame>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* TAB 4: STAFF I-CARD DOWNLOAD & PRINT (FRONT QR + BACK BARCODE)        */}
      {/* ===================================================================== */}
      {activeTab === 'staff-id' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-8 items-start">
          <form
            autoComplete="off"
            onSubmit={(e) => {
              e.preventDefault();
              handleSubmitAndSaveStaffCard();
            }}
            className="no-print xl:col-span-5 bg-white border border-[#E5E0D8] rounded-xl p-6 space-y-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-xl font-bold text-[#1C1917]">
                Staff I-Card Submit, Download &amp; Print
              </h2>
              {renderApprovalBadge(stfCardStatus)}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                value={selectedStfId}
                onChange={(e) => handleSelectStfSource(e.target.value)}
                className="flex-1 min-w-[220px] px-3 py-2 text-xs border border-[#D6CEBE] rounded-lg bg-white"
              >
                <option value="manual">-- Manual Entry (नया स्टाफ नाम स्वयं लिखें) --</option>
                {selectableNonPrincipalStaff.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.designation})
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => handleSelectStfSource('manual')}
                className="px-3 py-2 text-xs font-semibold text-[#9A3412] bg-[#FFF7ED] border border-[#FED7AA] rounded-lg hover:bg-[#FFEDD5]"
              >
                Clear for Manual Name
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-[#E5E0D8] text-xs">
              <div>
                <label className="block font-semibold text-[#44403C] mb-1">
                  Staff Full Name (Manual) *
                </label>
                <input
                  type="text"
                  required
                  value={stfCard.name}
                  onChange={(e) => setStfCard({ ...stfCard, name: e.target.value })}
                  placeholder="Enter Staff Name"
                  className="w-full px-3 py-2 border border-[#D6CEBE] rounded-lg"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#44403C] mb-1">Hindi Name</label>
                <input
                  type="text"
                  value={stfCard.nameHi}
                  onChange={(e) => setStfCard({ ...stfCard, nameHi: e.target.value })}
                  className="w-full px-3 py-2 border border-[#D6CEBE] rounded-lg"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#44403C] mb-1">
                  Designation &amp; Category
                </label>
                <StaffDesignationField
                  value={stfCard.designation}
                  onChange={(next) => setStfCard({ ...stfCard, designation: next })}
                  className="w-full px-3 py-2 border border-[#D6CEBE] rounded-lg bg-white"
                  selectClassName="px-2 py-2 text-xs border border-[#D6CEBE] rounded-lg bg-[#FBF9F5] shrink-0"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#44403C] mb-1">Subject</label>
                <input
                  type="text"
                  value={stfCard.subject}
                  onChange={(e) => setStfCard({ ...stfCard, subject: e.target.value })}
                  className="w-full px-3 py-2 border border-[#D6CEBE] rounded-lg"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#44403C] mb-1">
                  Employee ID (Also in Barcode)
                </label>
                <input
                  type="text"
                  value={stfCard.staffCode}
                  onChange={(e) => setStfCard({ ...stfCard, staffCode: e.target.value })}
                  className="w-full px-3 py-2 border border-[#D6CEBE] rounded-lg font-mono-tabular"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#44403C] mb-1">
                  PRAN Number *
                </label>
                <input
                  type="text"
                  required
                  value={stfCard.pranNumber}
                  onChange={(e) => setStfCard({ ...stfCard, pranNumber: e.target.value })}
                  placeholder="e.g. 110098451201"
                  className="w-full px-3 py-2 border border-[#D6CEBE] rounded-lg font-mono-tabular"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#44403C] mb-1">
                  Date of Joining (DD/MM/YYYY) *
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={10}
                  required
                  value={stfCard.dateOfJoining}
                  onChange={(e) => {
                    const val = formatDateInputDdMmYyyy(e.target.value, stfCard.dateOfJoining);
                    setStfCard({
                      ...stfCard,
                      dateOfJoining: val,
                      joiningYear: extractYearFromDdMmYyyy(val, stfCard.joiningYear),
                    });
                  }}
                  placeholder="DD/MM/YYYY"
                  className="w-full px-3 py-2 border border-[#D6CEBE] rounded-lg font-mono-tabular"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#44403C] mb-1">
                  Date of Birth (DD/MM/YYYY)
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={10}
                  value={stfCard.dob}
                  onChange={(e) =>
                    setStfCard({
                      ...stfCard,
                      dob: formatDateInputDdMmYyyy(e.target.value, stfCard.dob),
                    })
                  }
                  placeholder="DD/MM/YYYY (Optional)"
                  className="w-full px-3 py-2 border border-[#D6CEBE] rounded-lg font-mono-tabular"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#44403C] mb-1">
                  Cadre Type (Manual / Select)
                </label>
                <CadreTypeField
                  value={stfCard.teacherType}
                  onChange={(next) => setStfCard({ ...stfCard, teacherType: next })}
                  className="w-full px-3 py-2 border border-[#D6CEBE] rounded-lg bg-white"
                  selectClassName="px-2 py-2 text-xs border border-[#D6CEBE] rounded-lg bg-[#FBF9F5] shrink-0"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#44403C] mb-1">Blood Group</label>
                <BloodGroupField
                  value={stfCard.bloodGroup}
                  onChange={(next) => setStfCard({ ...stfCard, bloodGroup: next })}
                  className="w-full px-3 py-2 border border-[#D6CEBE] rounded-lg bg-white"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#44403C] mb-1">
                  कक्षाध्यापक (Class Teacher · Optional)
                </label>
                <select
                  aria-label="कक्षाध्यापक (Class Teacher)"
                  value={stfCard.assignedClass}
                  onChange={(e) => setStfCard({ ...stfCard, assignedClass: e.target.value })}
                  className="w-full px-3 py-2 border border-[#15803D] rounded-lg bg-[#F0FDF4] font-semibold text-[#166534]"
                >
                  <option value="">Not Assigned (कक्षाध्यापक नहीं)</option>
                  {CLASS_TEACHER_CLASS_OPTIONS.map((cls) => (
                    <option key={cls} value={cls}>
                      कक्षाध्यापक (Class Teacher): {cls}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-semibold text-[#44403C] mb-1">
                  Mobile Number *
                </label>
                <input
                  type="tel"
                  required
                  value={stfCard.mobile}
                  onChange={(e) => setStfCard({ ...stfCard, mobile: e.target.value })}
                  placeholder="10-digit mandatory mobile"
                  className="w-full px-3 py-2 border border-[#D6CEBE] rounded-lg font-mono-tabular"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#44403C] mb-1">
                  Alternate Mobile (Optional)
                </label>
                <input
                  type="tel"
                  value={stfCard.alternateMobile}
                  onChange={(e) => setStfCard({ ...stfCard, alternateMobile: e.target.value })}
                  placeholder="Optional 10-digit mobile"
                  className="w-full px-3 py-2 border border-[#D6CEBE] rounded-lg font-mono-tabular"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#44403C] mb-1">
                  Staff Email ID (Optional · Back Side)
                </label>
                <input
                  type="email"
                  value={stfCard.email}
                  onChange={(e) => setStfCard({ ...stfCard, email: e.target.value })}
                  placeholder="Optional email ID"
                  className="w-full px-3 py-2 border border-[#D6CEBE] rounded-lg font-mono-tabular"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block font-semibold text-[#44403C] mb-1">
                  Correspondence Address (Back Side)
                </label>
                <input
                  type="text"
                  value={stfCard.correspondenceAddress}
                  onChange={(e) =>
                    setStfCard({ ...stfCard, correspondenceAddress: e.target.value })
                  }
                  placeholder="At & PO - Gangauli, Block - Simri, Buxar, Bihar"
                  className="w-full px-3 py-2 border border-[#D6CEBE] rounded-lg"
                />
              </div>
              <div className="sm:col-span-2 p-2.5 rounded-lg bg-[#EFF6FF] border border-[#BFDBFE] text-[11px] text-[#1E3A8A]">
                <span className="font-bold">Employer Address (Back Side): </span>
                <span className="text-[#1C1917]">{EMPLOYER_DEO_ADDRESS}</span>
              </div>
              <div className="sm:col-span-2 flex flex-wrap items-center justify-between gap-2 pt-2">
                <label className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-[#1C1917] bg-[#FBF9F5] border border-[#D6CEBE] rounded-lg cursor-pointer hover:bg-[#F2EDE4]">
                  <Upload className="w-3.5 h-3.5" />
                  <span>Upload Staff Photo</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={async (e) => {
                      const input = e.currentTarget;
                      const f = input.files?.[0];
                      input.value = '';
                      if (!f) return;
                      try {
                        const url = await compressImageFile(f, 360, 360, 0.78);
                        setStfCard({ ...stfCard, photoDataUrl: url });
                      } catch {
                        setDocError('Unable to read selected image.');
                      }
                    }}
                    className="hidden"
                  />
                </label>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={savingDoc}
                    onClick={handleSubmitAndSaveStaffCard}
                    className="submit-finger-btn inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#15803D] rounded-lg hover:bg-[#166534] disabled:opacity-60"
                  >
                    <Save className="w-3.5 h-3.5" />
                    <span>
                      {isAdmin && selectedStfRecord ? 'Update Staff I-Card' : 'Submit & Save I-Card'}
                    </span>
                    <SubmitFingerTap disabled={savingDoc} />
                  </button>
                  <DocumentExportButtons
                    compact
                    primaryTone="terracotta"
                    locked={!isStfCardApproved}
                    onDownloadJpg={() => validateAndPrintStaffCard('jpg')}
                    onDownloadPdf={() => validateAndPrintStaffCard('pdf')}
                    onPrint={() => validateAndPrintStaffCard('print')}
                  />
                </div>
              </div>
            </div>
          </form>

          <div className="xl:col-span-7">
            <ProtectedDocumentFrame
              isApproved={isStfCardApproved}
              isAdmin={isAdmin}
              approvalStatus={stfCardStatus}
              documentLabel="Staff I-Card (स्टाफ पहचान-पत्र)"
              referenceText={stfCard.name ? `${stfCard.staffCode} · ${stfCard.name}` : undefined}
            >
              <StaffIdentityCardPair
                card={stfCard}
                settings={settings}
                logoUrl={logoUrl}
                isApproved={isStfCardApproved}
                cardPairRef={stfCardPairRef}
              />
            </ProtectedDocumentFrame>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* TAB 4B: PRINCIPAL REGISTRATION & I-CARD (BEO TRILOKI NATH PANDEY)     */}
      {/* ===================================================================== */}
      {activeTab === 'principal-id' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-8 items-start">
          <form
            autoComplete="off"
            onSubmit={(e) => {
              e.preventDefault();
              handleSubmitAndSavePrinCard();
            }}
            className="no-print xl:col-span-5 bg-white border border-[#E5E0D8] rounded-xl p-6 space-y-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-xl font-bold text-[#1C1917]">
                Principal Registration &amp; I-Card
              </h2>
              {renderApprovalBadge(prinCardStatus)}
            </div>

            <div className="p-3 rounded-lg bg-[#FBF9F5] border border-[#D6CEBE] flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[10px] font-bold uppercase tracking-wider text-[#9A3412]">
                  {DEFAULT_BEO_ISSUING_AUTHORITY_ROLE}
                </p>
                <p className="text-sm font-bold text-[#1C1917] mt-0.5">
                  {DEFAULT_BEO_ISSUING_AUTHORITY_NAME}
                </p>
                <p className="text-[11px] text-[#57534E]">
                  प्रखण्ड शिक्षा पदाधिकारी, सिमरी (बक्सर)
                </p>
              </div>
              <div className="shrink-0 bg-white border border-[#E5E0D8] rounded-md px-2 py-1">
                <InkDarkenImg
                  src={DEFAULT_BEO_STAMP_SIGNATURE_URL}
                  mode="combined"
                  alt="BEO Simri Buxar Official Stamp & Signature"
                  className="h-12 w-auto"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                value={selectedPrinId}
                onChange={(e) => handleSelectPrinSource(e.target.value)}
                className="flex-1 min-w-[220px] px-3 py-2 text-xs border border-[#D6CEBE] rounded-lg bg-white"
              >
                <option value="manual">
                  -- New Principal Registration (नया प्रधानाध्यापक पंजीकरण) --
                </option>
                {selectablePrincipals.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.designation})
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => handleSelectPrinSource('manual')}
                className="px-3 py-2 text-xs font-semibold text-[#9A3412] bg-[#FFF7ED] border border-[#FED7AA] rounded-lg hover:bg-[#FFEDD5]"
              >
                New Principal Registration
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-[#E5E0D8] text-xs">
              <div>
                <label className="block font-semibold text-[#44403C] mb-1">
                  Principal Full Name *
                </label>
                <input
                  type="text"
                  required
                  value={prinCard.name}
                  onChange={(e) => setPrinCard({ ...prinCard, name: e.target.value })}
                  placeholder="Enter Principal Name"
                  className="w-full px-3 py-2 border border-[#D6CEBE] rounded-lg"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#44403C] mb-1">Hindi Name</label>
                <input
                  type="text"
                  value={prinCard.nameHi}
                  onChange={(e) => setPrinCard({ ...prinCard, nameHi: e.target.value })}
                  className="w-full px-3 py-2 border border-[#D6CEBE] rounded-lg"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#44403C] mb-1">
                  Designation (with BPSC)
                </label>
                <input
                  type="text"
                  value={prinCard.designation}
                  onChange={(e) => setPrinCard({ ...prinCard, designation: e.target.value })}
                  placeholder="Principal (BPSC)"
                  className="w-full px-3 py-2 border border-[#D6CEBE] rounded-lg"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#44403C] mb-1">
                  Subject / Department
                </label>
                <input
                  type="text"
                  value={prinCard.subject}
                  onChange={(e) => setPrinCard({ ...prinCard, subject: e.target.value })}
                  className="w-full px-3 py-2 border border-[#D6CEBE] rounded-lg"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#44403C] mb-1">
                  Employee / Principal ID
                </label>
                <input
                  type="text"
                  value={prinCard.staffCode}
                  onChange={(e) => setPrinCard({ ...prinCard, staffCode: e.target.value })}
                  className="w-full px-3 py-2 border border-[#D6CEBE] rounded-lg font-mono-tabular"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#44403C] mb-1">
                  PRAN Number *
                </label>
                <input
                  type="text"
                  required
                  value={prinCard.pranNumber}
                  onChange={(e) => setPrinCard({ ...prinCard, pranNumber: e.target.value })}
                  placeholder="e.g. 110045829301"
                  className="w-full px-3 py-2 border border-[#D6CEBE] rounded-lg font-mono-tabular"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#44403C] mb-1">
                  Date of Joining (DD/MM/YYYY) *
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={10}
                  required
                  value={prinCard.dateOfJoining}
                  onChange={(e) => {
                    const val = formatDateInputDdMmYyyy(e.target.value, prinCard.dateOfJoining);
                    setPrinCard({
                      ...prinCard,
                      dateOfJoining: val,
                      joiningYear: extractYearFromDdMmYyyy(val, prinCard.joiningYear),
                    });
                  }}
                  placeholder="DD/MM/YYYY"
                  className="w-full px-3 py-2 border border-[#D6CEBE] rounded-lg font-mono-tabular"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#44403C] mb-1">
                  Date of Birth (DD/MM/YYYY)
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={10}
                  value={prinCard.dob}
                  onChange={(e) =>
                    setPrinCard({
                      ...prinCard,
                      dob: formatDateInputDdMmYyyy(e.target.value, prinCard.dob),
                    })
                  }
                  placeholder="DD/MM/YYYY (Optional)"
                  className="w-full px-3 py-2 border border-[#D6CEBE] rounded-lg font-mono-tabular"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#44403C] mb-1">Cadre Type</label>
                <CadreTypeField
                  value={prinCard.teacherType || 'District'}
                  onChange={(next) => setPrinCard({ ...prinCard, teacherType: next })}
                  className="w-full px-3 py-2 border border-[#D6CEBE] rounded-lg bg-white"
                  selectClassName="px-2 py-2 text-xs border border-[#D6CEBE] rounded-lg bg-[#FBF9F5] shrink-0"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#44403C] mb-1">Blood Group</label>
                <BloodGroupField
                  value={prinCard.bloodGroup}
                  onChange={(next) => setPrinCard({ ...prinCard, bloodGroup: next })}
                  className="w-full px-3 py-2 border border-[#D6CEBE] rounded-lg bg-white"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#44403C] mb-1">
                  Mobile Number *
                </label>
                <input
                  type="tel"
                  required
                  value={prinCard.mobile}
                  onChange={(e) => setPrinCard({ ...prinCard, mobile: e.target.value })}
                  placeholder="10-digit mandatory mobile"
                  className="w-full px-3 py-2 border border-[#D6CEBE] rounded-lg font-mono-tabular"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#44403C] mb-1">
                  Alternate Mobile (Optional)
                </label>
                <input
                  type="tel"
                  value={prinCard.alternateMobile}
                  onChange={(e) => setPrinCard({ ...prinCard, alternateMobile: e.target.value })}
                  placeholder="Optional 10-digit mobile"
                  className="w-full px-3 py-2 border border-[#D6CEBE] rounded-lg font-mono-tabular"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block font-semibold text-[#44403C] mb-1">
                  Principal Email ID (Optional · Back Side)
                </label>
                <input
                  type="email"
                  value={prinCard.email}
                  onChange={(e) => setPrinCard({ ...prinCard, email: e.target.value })}
                  placeholder="Optional email ID"
                  className="w-full px-3 py-2 border border-[#D6CEBE] rounded-lg font-mono-tabular"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block font-semibold text-[#44403C] mb-1">
                  Correspondence Address (Back Side)
                </label>
                <input
                  type="text"
                  value={prinCard.correspondenceAddress}
                  onChange={(e) =>
                    setPrinCard({ ...prinCard, correspondenceAddress: e.target.value })
                  }
                  placeholder="At & PO - Gangauli, Block - Simri, Buxar, Bihar"
                  className="w-full px-3 py-2 border border-[#D6CEBE] rounded-lg"
                />
              </div>
              <div className="sm:col-span-2 p-2.5 rounded-lg bg-[#EFF6FF] border border-[#BFDBFE] text-[11px] text-[#1E3A8A]">
                <span className="font-bold">Employer Address (Back Side): </span>
                <span className="text-[#1C1917]">{EMPLOYER_DEO_ADDRESS}</span>
              </div>
              <div className="sm:col-span-2 flex flex-wrap items-center justify-between gap-2 pt-2">
                <label className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-[#1C1917] bg-[#FBF9F5] border border-[#D6CEBE] rounded-lg cursor-pointer hover:bg-[#F2EDE4]">
                  <Upload className="w-3.5 h-3.5" />
                  <span>Upload Principal Photo</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={async (e) => {
                      const input = e.currentTarget;
                      const f = input.files?.[0];
                      input.value = '';
                      if (!f) return;
                      try {
                        const url = await compressImageFile(f, 360, 360, 0.78);
                        setPrinCard({ ...prinCard, photoDataUrl: url });
                      } catch {
                        setDocError('Unable to read selected image.');
                      }
                    }}
                    className="hidden"
                  />
                </label>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={savingDoc}
                    onClick={handleSubmitAndSavePrinCard}
                    className="submit-finger-btn inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#15803D] rounded-lg hover:bg-[#166534] disabled:opacity-60"
                  >
                    <Save className="w-3.5 h-3.5" />
                    <span>
                      {isAdmin && selectedPrinRecord
                        ? 'Update Principal I-Card'
                        : 'Register Principal & Save I-Card'}
                    </span>
                    <SubmitFingerTap disabled={savingDoc} />
                  </button>
                  <DocumentExportButtons
                    compact
                    primaryTone="terracotta"
                    locked={!isPrinCardApproved}
                    onDownloadJpg={() => validateAndPrintPrinCard('jpg')}
                    onDownloadPdf={() => validateAndPrintPrinCard('pdf')}
                    onPrint={() => validateAndPrintPrinCard('print')}
                  />
                </div>
              </div>
            </div>
          </form>

          <div className="xl:col-span-7">
            <ProtectedDocumentFrame
              isApproved={isPrinCardApproved}
              isAdmin={isAdmin}
              approvalStatus={prinCardStatus}
              documentLabel="Principal I-Card (प्राचार्य पहचान-पत्र)"
              referenceText={prinCard.name ? `${prinCard.staffCode} · ${prinCard.name}` : undefined}
            >
              <StaffIdentityCardPair
                card={prinCard}
                settings={settings}
                logoUrl={logoUrl}
                isApproved={isPrinCardApproved}
                isPrincipalCard
                cardPairRef={prinCardPairRef}
              />
            </ProtectedDocumentFrame>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* TAB 5: ADMISSION FORMS & EXAM SCHEDULES                               */}
      {/* ===================================================================== */}
      {activeTab === 'forms' && (
        <div className="space-y-6">
          <div className="no-print flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setFormSubType('admission-form');
                setDocError('');
              }}
              className={`px-4 py-2 text-xs font-semibold rounded-lg border ${
                formSubType === 'admission-form'
                  ? 'bg-[#1E3A8A] text-white border-[#1E3A8A]'
                  : 'bg-white text-[#44403C] border-[#D6CEBE]'
              }`}
            >
              Admission Form &amp; Acknowledgement Slip (नामांकन प्रपत्र)
            </button>
            <button
              type="button"
              onClick={() => {
                setFormSubType('exam-schedule');
                setDocError('');
              }}
              className={`px-4 py-2 text-xs font-semibold rounded-lg border ${
                formSubType === 'exam-schedule'
                  ? 'bg-[#1E3A8A] text-white border-[#1E3A8A]'
                  : 'bg-white text-[#44403C] border-[#D6CEBE]'
              }`}
            >
              Exam Timetables &amp; Circulars (परीक्षा कार्यक्रम)
            </button>
          </div>

          {formSubType === 'admission-form' && (
            <div className="space-y-6">
              <form
                autoComplete="off"
                onSubmit={(e) => {
                  e.preventDefault();
                  handleSubmitAndSaveAdmForm();
                }}
                className="no-print bg-white border border-[#E5E0D8] rounded-xl p-5 space-y-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E5E0D8] pb-3">
                  <div className="flex flex-wrap items-center gap-3">
                    <select
                      value={selectedFormAdmId}
                      onChange={(e) => handleSelectFormAdmSource(e.target.value)}
                      className="px-3 py-2 text-xs font-medium border border-[#D6CEBE] rounded-lg bg-white"
                    >
                      <option value="manual">
                        -- Manual Entry / Blank Printable Form (स्वयं नाम लिखें) --
                      </option>
                      {selectableAdmissions.map((a) => (
                        <option key={a.id} value={a.id}>
                          {a.studentName} ({a.className} · {a.admissionNo})
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={() => handleSelectFormAdmSource('manual')}
                      className="px-3 py-2 text-xs font-semibold text-[#9A3412] bg-[#FFF7ED] border border-[#FED7AA] rounded-lg hover:bg-[#FFEDD5]"
                    >
                      Blank / Manual Name Entry
                    </button>
                    {renderApprovalBadge(formAdmStatus)}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={savingDoc}
                      onClick={handleSubmitAndSaveAdmForm}
                      className="submit-finger-btn inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#15803D] rounded-lg hover:bg-[#166534] disabled:opacity-60"
                    >
                      <Save className="w-3.5 h-3.5" />
                      <span>Submit &amp; Save Admission Form</span>
                      <SubmitFingerTap disabled={savingDoc} />
                    </button>
                    <DocumentExportButtons
                      compact
                      locked={!isFormAdmApproved}
                      onDownloadJpg={() => validateAndPrintAdmForm('jpg')}
                      onDownloadPdf={() => validateAndPrintAdmForm('pdf')}
                      onPrint={() => validateAndPrintAdmForm('print')}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
                  <div>
                    <label className="block font-semibold text-[#44403C] mb-1">
                      Student Name (Manual) *
                    </label>
                    <input
                      type="text"
                      value={admPrintDraft.studentName}
                      onChange={(e) =>
                        setAdmPrintDraft({ ...admPrintDraft, studentName: e.target.value })
                      }
                      placeholder="Student Full Name"
                      className="w-full px-3 py-2 border border-[#D6CEBE] rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-[#44403C] mb-1">
                      Father&apos;s Name *
                    </label>
                    <input
                      type="text"
                      value={admPrintDraft.fatherName}
                      onChange={(e) =>
                        setAdmPrintDraft({ ...admPrintDraft, fatherName: e.target.value })
                      }
                      className="w-full px-3 py-2 border border-[#D6CEBE] rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-[#44403C] mb-1">
                      Mother&apos;s Name
                    </label>
                    <input
                      type="text"
                      value={admPrintDraft.motherName}
                      onChange={(e) =>
                        setAdmPrintDraft({ ...admPrintDraft, motherName: e.target.value })
                      }
                      className="w-full px-3 py-2 border border-[#D6CEBE] rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-[#44403C] mb-1">Class</label>
                    <input
                      type="text"
                      value={admPrintDraft.className}
                      onChange={(e) =>
                        setAdmPrintDraft({ ...admPrintDraft, className: e.target.value })
                      }
                      className="w-full px-3 py-2 border border-[#D6CEBE] rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-[#44403C] mb-1">
                      Mobile Number *
                    </label>
                    <input
                      type="tel"
                      required
                      value={admPrintDraft.phone}
                      onChange={(e) =>
                        setAdmPrintDraft({ ...admPrintDraft, phone: e.target.value })
                      }
                      placeholder="10-digit mandatory mobile"
                      className="w-full px-3 py-2 border border-[#D6CEBE] rounded-lg font-mono-tabular"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-[#44403C] mb-1">
                      Alternate Mobile (Optional)
                    </label>
                    <input
                      type="tel"
                      value={admPrintDraft.alternatePhone}
                      onChange={(e) =>
                        setAdmPrintDraft({ ...admPrintDraft, alternatePhone: e.target.value })
                      }
                      placeholder="Optional 10-digit mobile"
                      className="w-full px-3 py-2 border border-[#D6CEBE] rounded-lg font-mono-tabular"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-[#44403C] mb-1">
                      Email ID (Optional)
                    </label>
                    <input
                      type="email"
                      value={admPrintDraft.email}
                      onChange={(e) =>
                        setAdmPrintDraft({ ...admPrintDraft, email: e.target.value })
                      }
                      placeholder="Optional email ID"
                      className="w-full px-3 py-2 border border-[#D6CEBE] rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-[#44403C] mb-1">
                      Date of Birth (DD/MM/YYYY)
                    </label>
                    <input
                      type="text"
                      inputMode="numeric"
                      maxLength={10}
                      value={admPrintDraft.dob}
                      onChange={(e) =>
                        setAdmPrintDraft({
                          ...admPrintDraft,
                          dob: formatDateInputDdMmYyyy(e.target.value, admPrintDraft.dob),
                        })
                      }
                      placeholder="DD/MM/YYYY"
                      className="w-full px-3 py-2 border border-[#D6CEBE] rounded-lg font-mono-tabular"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-[#44403C] mb-1">Blood Group</label>
                    <BloodGroupField
                      value={admPrintDraft.bloodGroup}
                      onChange={(next) =>
                        setAdmPrintDraft({ ...admPrintDraft, bloodGroup: next })
                      }
                      className="w-full px-3 py-2 border border-[#D6CEBE] rounded-lg bg-white"
                    />
                  </div>
                  <div className="sm:col-span-2 lg:col-span-4">
                    <label className="block font-semibold text-[#44403C] mb-1">Address</label>
                    <input
                      type="text"
                      value={admPrintDraft.address}
                      onChange={(e) =>
                        setAdmPrintDraft({ ...admPrintDraft, address: e.target.value })
                      }
                      className="w-full px-3 py-2 border border-[#D6CEBE] rounded-lg"
                    />
                  </div>
                </div>
              </form>

              <ProtectedDocumentFrame
                isApproved={isFormAdmApproved}
                isAdmin={isAdmin}
                approvalStatus={formAdmStatus}
                documentLabel="Admission Form (नामांकन प्रपत्र)"
                referenceText={
                  admPrintDraft.studentName
                    ? `${admPrintDraft.admissionNo} · ${admPrintDraft.studentName}`
                    : admPrintDraft.admissionNo
                }
                className="max-w-3xl mx-auto"
              >
                <div
                  ref={admFormRef}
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
                    <h2 className="font-display text-xl sm:text-2xl font-bold text-[#1C1917]">
                      {settings.schoolNameEn}
                    </h2>
                    <p className="text-base font-semibold text-[#1E3A8A]">{settings.schoolNameHi}</p>
                    <p className="text-xs text-[#57534E]">
                      Official Admission Form / Acknowledgement · Session {admPrintDraft.academicYear}
                    </p>
                  </div>
                </div>

                <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3 text-sm">
                  <div className="border-b border-dashed border-[#E5E0D8] pb-1.5">
                    <dt className="text-xs text-[#78716C]">Admission / Application No</dt>
                    <dd className="font-bold font-mono-tabular text-[#1C1917]">
                      {admPrintDraft.admissionNo || '____________________'}
                    </dd>
                  </div>
                  <div className="border-b border-dashed border-[#E5E0D8] pb-1.5">
                    <dt className="text-xs text-[#78716C]">Class &amp; Stream</dt>
                    <dd className="font-semibold text-[#1C1917]">
                      {admPrintDraft.className} ({admPrintDraft.stream})
                    </dd>
                  </div>
                  <div className="border-b border-dashed border-[#E5E0D8] pb-1.5">
                    <dt className="text-xs text-[#78716C]">Student Name</dt>
                    <dd className="font-semibold text-[#1C1917]">
                      {admPrintDraft.studentName || '____________________________'}
                    </dd>
                  </div>
                  <div className="border-b border-dashed border-[#E5E0D8] pb-1.5">
                    <dt className="text-xs text-[#78716C]">Father&apos;s Name</dt>
                    <dd className="text-[#1C1917]">
                      {admPrintDraft.fatherName || '____________________________'}
                    </dd>
                  </div>
                  <div className="border-b border-dashed border-[#E5E0D8] pb-1.5">
                    <dt className="text-xs text-[#78716C]">Mother&apos;s Name</dt>
                    <dd className="text-[#1C1917]">
                      {admPrintDraft.motherName || '____________________________'}
                    </dd>
                  </div>
                  <div className="border-b border-dashed border-[#E5E0D8] pb-1.5">
                    <dt className="text-xs text-[#78716C]">Mobile Number</dt>
                    <dd className="font-mono-tabular text-[#1C1917]">
                      {admPrintDraft.phone || '____________________'}
                      {admPrintDraft.alternatePhone
                        ? ` · Alt: ${admPrintDraft.alternatePhone}`
                        : ''}
                    </dd>
                  </div>
                  <div className="border-b border-dashed border-[#E5E0D8] pb-1.5">
                    <dt className="text-xs text-[#78716C]">Email ID (Optional)</dt>
                    <dd className="font-mono-tabular text-[#1C1917]">
                      {admPrintDraft.email || '—'}
                    </dd>
                  </div>
                  <div className="border-b border-dashed border-[#E5E0D8] pb-1.5">
                    <dt className="text-xs text-[#78716C]">Date of Birth &amp; Gender</dt>
                    <dd className="font-mono-tabular text-[#1C1917]">
                      {admPrintDraft.dob || 'DD/MM/YYYY'} · {admPrintDraft.gender}
                    </dd>
                  </div>
                  <div className="border-b border-dashed border-[#E5E0D8] pb-1.5">
                    <dt className="text-xs text-[#78716C]">Category / Blood Group</dt>
                    <dd className="text-[#1C1917]">
                      {admPrintDraft.category} / {admPrintDraft.bloodGroup?.trim() || '—'}
                    </dd>
                  </div>
                  <div className="sm:col-span-2 border-b border-dashed border-[#E5E0D8] pb-1.5">
                    <dt className="text-xs text-[#78716C]">Permanent Address</dt>
                    <dd className="text-[#1C1917]">{admPrintDraft.address}</dd>
                  </div>
                </dl>

                <div className="flex flex-wrap items-start justify-between gap-4 pt-4 border-t border-[#E5E0D8] text-xs text-[#57534E]">
                  <ClassTeacherSignBlock
                    settings={settings}
                    variant="form"
                    roleLabel="Class Teacher / Admission Incharge"
                  />
                  <DocumentQrBlock
                    payload={buildAdmissionFormQrPayload(admPrintDraft, settings, {
                      approvalStatus: formAdmStatus,
                    })}
                    sizePx={68}
                    label="Scan · Verify"
                    alt={`QR Verification Code for Admission Form ${admPrintDraft.admissionNo}`}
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
              <div className="max-w-3xl mx-auto">
                <DocumentQrInspector
                  payload={buildAdmissionFormQrPayload(admPrintDraft, settings, {
                    approvalStatus: formAdmStatus,
                  })}
                  title="Admission Form Verification QR Embedded (All Student & Form Details)"
                />
              </div>
              </ProtectedDocumentFrame>
            </div>
          )}

          {formSubType === 'exam-schedule' && activeExamSchedule && (
            <div className="space-y-6">
              <div className="no-print bg-white border border-[#E5E0D8] rounded-xl p-5 flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-3">
                  <select
                    value={activeExamSchedule.id}
                    onChange={(e) => setSelectedExamId(e.target.value)}
                    className="px-3 py-2 text-xs font-medium border border-[#D6CEBE] rounded-lg bg-white"
                  >
                    {selectableExamSchedules.map((sch) => (
                      <option key={sch.id} value={sch.id}>
                        {sch.title} ({sch.className})
                      </option>
                    ))}
                  </select>
                  {renderApprovalBadge(examStatus)}
                </div>

                <DocumentExportButtons
                  compact
                  locked={!isExamApproved}
                  onDownloadJpg={() =>
                    onRequestDownload(
                      `Exam Timetable (JPG) — ${activeExamSchedule.title}`,
                      isExamApproved,
                      () =>
                        downloadElementAsJpg(
                          examRef.current,
                          `exam-timetable-${activeExamSchedule.title}`
                        ),
                      examStatus
                    )
                  }
                  onDownloadPdf={() =>
                    onRequestDownload(
                      `Exam Timetable (PDF) — ${activeExamSchedule.title}`,
                      isExamApproved,
                      () =>
                        downloadElementAsPdf(
                          examRef.current,
                          `exam-timetable-${activeExamSchedule.title}`
                        ),
                      examStatus
                    )
                  }
                  onPrint={() =>
                    onRequestDownload(
                      `Exam Timetable — ${activeExamSchedule.title}`,
                      isExamApproved,
                      () => window.print(),
                      examStatus
                    )
                  }
                />
              </div>

              <ProtectedDocumentFrame
                isApproved={isExamApproved}
                isAdmin={isAdmin}
                approvalStatus={examStatus}
                documentLabel="Exam Schedule (परीक्षा कार्यक्रम)"
                referenceText={`${activeExamSchedule.title} · ${activeExamSchedule.className}`}
              >
                <div
                  ref={examRef}
                  className="print-only-area bg-white border-2 border-[#1C1917] rounded-xl p-6 sm:p-8 space-y-6"
                >
                <div className="flex items-center gap-4 border-b-2 border-[#1C1917] pb-4">
                  <SchoolLogoEmblem
                    src={logoUrl}
                    alt={`${settings.schoolNameEn} Logo`}
                    variant="form"
                  />
                  <div className="flex-1 text-center space-y-1">
                    <p className="text-xs uppercase tracking-widest text-[#9A3412] font-semibold">
                      {settings.schoolNameEn} · {settings.schoolNameHi}
                    </p>
                    <h2 className="font-display text-xl font-bold text-[#1C1917]">
                      {activeExamSchedule.title}
                    </h2>
                    <p className="text-xs text-[#57534E]">
                      {activeExamSchedule.examType} · {activeExamSchedule.className} · Session{' '}
                      {activeExamSchedule.session}
                    </p>
                  </div>
                </div>

                {activeExamSchedule.entries.length > 0 && (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-sm">
                      <thead>
                        <tr className="border-b border-[#E5E0D8] text-xs uppercase text-[#78716C]">
                          <th className="py-2 pr-4">Date</th>
                          <th className="py-2 pr-4">Day</th>
                          <th className="py-2 pr-4">Sitting &amp; Time</th>
                          <th className="py-2 pr-4">Subject</th>
                          <th className="py-2 text-right">Code</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E5E0D8]">
                        {activeExamSchedule.entries.map((row, idx) => (
                          <tr key={idx}>
                            <td className="py-2.5 pr-4 font-mono-tabular font-semibold">
                              {row.date}
                            </td>
                            <td className="py-2.5 pr-4 text-[#57534E]">{row.day}</td>
                            <td className="py-2.5 pr-4 text-xs font-mono-tabular text-[#1E3A8A]">
                              {row.shift}
                            </td>
                            <td className="py-2.5 pr-4 font-semibold text-[#1C1917]">
                              {row.subject}
                            </td>
                            <td className="py-2.5 text-right font-mono-tabular text-[#57534E]">
                              {row.subjectCode}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}

                <div className="flex flex-wrap items-start justify-between gap-4 pt-4 border-t border-[#E5E0D8] text-xs text-[#57534E]">
                  <ClassTeacherSignBlock
                    settings={settings}
                    variant="form"
                    roleLabel="Exam Coordinator / Class Teacher"
                  />
                  <DocumentQrBlock
                    payload={buildExamScheduleQrPayload(activeExamSchedule, settings)}
                    sizePx={68}
                    label="Scan · Verify"
                    alt={`QR Verification Code for Exam Schedule ${activeExamSchedule.title}`}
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
              <DocumentQrInspector
                payload={buildExamScheduleQrPayload(activeExamSchedule, settings)}
                title="Exam Schedule Verification QR Embedded (Full Timetable Details)"
              />
              </ProtectedDocumentFrame>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

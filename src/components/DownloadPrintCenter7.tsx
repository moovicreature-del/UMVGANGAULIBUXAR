import React, { useState } from 'react';
import {
  Award,
  Ban,
  CheckCircle2,
  Clock,
  CreditCard,
  Edit3,
  FileText,
  Lock,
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
  DEFAULT_PRINCIPAL_NAME,
  DEFAULT_PRINCIPAL_NAME_HI,
  SCHOOL_IMAGES,
} from '../data/vidyalayaData2';
import { compressImageFile } from '../utils/imageCompress';
import {
  extractYearFromDdMmYyyy,
  formatAnyDateToDdMmYyyy,
  isValidDateDdMmYyyy,
  isValidMobile10,
  isValidOptionalEmail,
  isValidOptionalMobile,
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
import { PrincipalSignStampBlock, REMOVED_ASSET_SENTINEL } from './PrincipalSignStampBlock';
import { IcardRibbonCutSlot, IcardSignStampBlock } from './IcardDesignElements';
import { PendingApprovalPayload } from './PendingApprovalModal';
import { useLanguage } from '../contexts/LanguageContext';

interface DownloadPrintCenterProps {
  settings: SchoolSettings;
  logoUrl: string;
  admissions: AdmissionRecord[];
  staffList: StaffMember[];
  marksheets: MarksheetRecord[];
  certificates: AppreciationCertificate[];
  examSchedules: ExamSchedule[];
  isAdmin: boolean;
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
  onTriggerPendingPopup: (payload: PendingApprovalPayload) => void;
  onRequestDownload: (
    documentTitle: string,
    isApprovedByAdmin: boolean,
    onApproved: () => void,
    approvalStatus?: ApprovalStatus
  ) => void;
}

type PrintDocTab = 'certificates' | 'marksheets' | 'student-id' | 'staff-id' | 'forms';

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
  onNavigate,
  onOpenSignaturesManager,
  onSaveCertificate,
  onSaveMarksheet,
  onSubmitAdmission,
  onSubmitStudentCardRequest,
  onSubmitStaffCardRequest,
  onTriggerPendingPopup,
  onRequestDownload,
}) => {
  const { t } = useLanguage();
  const [activeTab, setActiveTab] = useState<PrintDocTab>('certificates');
  const [docError, setDocError] = useState('');
  const [savingDoc, setSavingDoc] = useState(false);

  const classTeacherSig =
    settings.classTeacherSignatureUrl &&
    settings.classTeacherSignatureUrl !== REMOVED_ASSET_SENTINEL
      ? settings.classTeacherSignatureUrl
      : '';

  // ---------------------------------------------------------------------------
  // 1. CERTIFICATE PRINT STATE
  // ---------------------------------------------------------------------------
  const [selectedCertId, setSelectedCertId] = useState<string>(
    certificates[0]?.id || 'manual'
  );
  const initialCert = certificates[0];
  const [certDraft, setCertDraft] = useState<
    Omit<AppreciationCertificate, 'id'> & { id?: string }
  >(
    initialCert
      ? {
          ...initialCert,
          mobile: initialCert.mobile || '9876543210',
          alternateMobile: initialCert.alternateMobile || '',
          email: initialCert.email || '',
        }
      : {
          certificateNo: 'UMVG/CERT/2026/001',
          recipientRole: 'Student',
          recipientName: '',
          recipientNameHi: '',
          designationOrClass: CERTIFICATE_ROLE_PRESETS.Student.defaultDesignationOrClass,
          awardTitle: CERTIFICATE_ROLE_PRESETS.Student.awardTitle,
          awardTitleHi: CERTIFICATE_ROLE_PRESETS.Student.awardTitleHi,
          citation: CERTIFICATE_ROLE_PRESETS.Student.citation,
          occasion: CERTIFICATE_ROLE_PRESETS.Student.occasion,
          issueDate: new Date().toLocaleDateString('en-IN', {
            day: '2-digit',
            month: 'short',
            year: 'numeric',
          }),
          session: '2026-27',
          themeStyle: 'royal-gold',
          photoDataUrl: '',
          signatoryLeftLabel: CERTIFICATE_ROLE_PRESETS.Student.signatoryLeftLabel,
          signatoryRightLabel: CERTIFICATE_ROLE_PRESETS.Student.signatoryRightLabel,
          downloadApproved: false,
          approvalStatus: 'Pending',
          mobile: '',
          alternateMobile: '',
          email: '',
        }
  );
  const [showCertPhoto, setShowCertPhoto] = useState<boolean>(
    Boolean(initialCert?.photoDataUrl)
  );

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
      const preset = CERTIFICATE_ROLE_PRESETS[certDraft.recipientRole];
      setCertDraft((prev) => ({
        ...prev,
        id: undefined,
        recipientName: '',
        recipientNameHi: '',
        designationOrClass: preset.defaultDesignationOrClass,
        photoDataUrl: '',
        mobile: '',
        alternateMobile: '',
        email: '',
      }));
      setShowCertPhoto(false);
      return;
    }
    const found = certificates.find((c) => c.id === id);
    if (found) {
      setCertDraft({
        ...found,
        mobile: found.mobile || '9876543210',
        alternateMobile: found.alternateMobile || '',
        email: found.email || '',
      });
      setShowCertPhoto(Boolean(found.photoDataUrl));
    }
  };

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
  // 2. MARKSHEET PRINT STATE
  // ---------------------------------------------------------------------------
  const [selectedMsId, setSelectedMsId] = useState<string>(marksheets[0]?.id || 'manual');
  const firstMs = marksheets[0];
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
  }>({
    rollCode: firstMs?.rollCode || '75389',
    rollNo: firstMs?.rollNo || '260101',
    registrationNo: firstMs?.registrationNo || '75389-00142-25',
    studentName: firstMs?.studentName || 'Aarav Kumar Singh',
    fatherName: firstMs?.fatherName || 'Manoj Kumar Singh',
    motherName: firstMs?.motherName || 'Rekha Devi',
    className: firstMs?.className || 'Class 10',
    stream: firstMs?.stream || 'General',
    examName: firstMs?.examName || 'Annual Examination 2026',
    session: firstMs?.session || '2026-27',
    mobile: firstMs?.mobile || '9876543210',
    alternateMobile: firstMs?.alternateMobile || '',
    email: firstMs?.email || '',
    subjects: firstMs?.subjects || [
      { name: 'Hindi', code: '101', maxMarks: 100, passMarks: 30, theoryMarks: 75, practicalMarks: 0, totalMarks: 75, grade: 'A' },
      { name: 'Sanskrit', code: '105', maxMarks: 100, passMarks: 30, theoryMarks: 72, practicalMarks: 0, totalMarks: 72, grade: 'A' },
      { name: 'Mathematics', code: '110', maxMarks: 100, passMarks: 30, theoryMarks: 82, practicalMarks: 0, totalMarks: 82, grade: 'A+' },
      { name: 'Science', code: '112', maxMarks: 100, passMarks: 30, theoryMarks: 60, practicalMarks: 18, totalMarks: 78, grade: 'A' },
      { name: 'Social Science', code: '111', maxMarks: 100, passMarks: 30, theoryMarks: 62, practicalMarks: 18, totalMarks: 80, grade: 'A+' },
    ],
  });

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
      setMsDraft((prev) => ({
        ...prev,
        rollNo: '',
        registrationNo: '',
        studentName: '',
        fatherName: '',
        motherName: '',
        mobile: '',
        alternateMobile: '',
        email: '',
      }));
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
        mobile: found.mobile || '9876543210',
        alternateMobile: found.alternateMobile || '',
        email: found.email || '',
        subjects: found.subjects,
      });
    }
  };

  // ---------------------------------------------------------------------------
  // 3. STUDENT I-CARD PRINT STATE
  // ---------------------------------------------------------------------------
  const [selectedStuId, setSelectedStuId] = useState<string>(admissions[0]?.id || 'manual');
  const firstAdm = admissions[0];
  const [stuCard, setStuCard] = useState({
    admissionNo: firstAdm?.admissionNo || 'UMVG-2026-001',
    studentName: firstAdm?.studentName || 'Aarav Kumar Singh',
    fatherName: firstAdm?.fatherName || 'Manoj Kumar Singh',
    className: firstAdm?.className || 'Class 10',
    stream: firstAdm?.stream || 'General',
    rollNo: firstAdm?.rollNo || '260101',
    dob: firstAdm?.dob || '2010-04-12',
    bloodGroup: firstAdm?.bloodGroup || 'B+',
    phone: firstAdm?.phone || '9876543210',
    alternatePhone: firstAdm?.alternatePhone || '',
    email: firstAdm?.email || '',
    address: firstAdm?.address || settings.address,
    academicYear: firstAdm?.academicYear || '2026-27',
    photoDataUrl: firstAdm?.photoDataUrl || SCHOOL_IMAGES.classroom,
  });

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
      setStuCard({
        admissionNo: `UMVG-2026-${String(admissions.length + 101).padStart(3, '0')}`,
        studentName: '',
        fatherName: '',
        className: 'Class 9',
        stream: 'General',
        rollNo: '',
        dob: '',
        bloodGroup: 'B+',
        phone: '',
        alternatePhone: '',
        email: '',
        address: settings.address,
        academicYear: '2026-27',
        photoDataUrl: SCHOOL_IMAGES.classroom,
      });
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
        dob: found.dob,
        bloodGroup: found.bloodGroup || 'B+',
        phone: found.phone,
        alternatePhone: found.alternatePhone || '',
        email: found.email || '',
        address: found.address,
        academicYear: found.academicYear,
        photoDataUrl: found.photoDataUrl || SCHOOL_IMAGES.classroom,
      });
    }
  };

  // ---------------------------------------------------------------------------
  // 4. STAFF I-CARD PRINT STATE
  // ---------------------------------------------------------------------------
  const [selectedStfId, setSelectedStfId] = useState<string>(staffList[0]?.id || 'manual');
  const firstStf = staffList[0];
  const [stfCard, setStfCard] = useState({
    staffCode: firstStf?.staffCode || 'UMVG-STF-01',
    name: firstStf?.name || DEFAULT_PRINCIPAL_NAME,
    nameHi: firstStf?.nameHi || DEFAULT_PRINCIPAL_NAME_HI,
    designation: firstStf?.designation || 'Pradhanaadhyapak (Principal)',
    subject: firstStf?.subject || 'Administration & Hindi',
    teacherType: firstStf?.teacherType || 'Principal',
    joiningYear: firstStf?.joiningYear || '2016',
    dateOfJoining: formatAnyDateToDdMmYyyy(
      firstStf?.dateOfJoining,
      firstStf?.joiningYear || '2016'
    ),
    pranNumber: firstStf?.pranNumber || '110098451201',
    bloodGroup: firstStf?.bloodGroup || 'O+',
    mobile: firstStf?.mobileForIdCard || settings.phone,
    alternateMobile: firstStf?.alternateMobile || '',
    email: firstStf?.email || '',
    correspondenceAddress: firstStf?.correspondenceAddress || settings.address,
    photoDataUrl: firstStf?.photoDataUrl || SCHOOL_IMAGES.principal,
  });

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
      setStfCard({
        staffCode: `UMVG-STF-${String(staffList.length + 1).padStart(2, '0')}`,
        name: '',
        nameHi: '',
        designation: 'Secondary Teacher (TGT)',
        subject: '',
        teacherType: 'BPSC TRE',
        joiningYear: '2026',
        dateOfJoining: '',
        pranNumber: '',
        bloodGroup: 'O+',
        mobile: '',
        alternateMobile: '',
        email: '',
        correspondenceAddress: settings.address,
        photoDataUrl: SCHOOL_IMAGES.teacherMale,
      });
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
        teacherType: found.teacherType,
        joiningYear: found.joiningYear || '2024',
        dateOfJoining: formatAnyDateToDdMmYyyy(found.dateOfJoining, found.joiningYear || '2024'),
        pranNumber: found.pranNumber || '',
        bloodGroup: found.bloodGroup || 'O+',
        mobile: found.mobileForIdCard || settings.phone,
        alternateMobile: found.alternateMobile || '',
        email: found.email || '',
        correspondenceAddress: found.correspondenceAddress || settings.address,
        photoDataUrl: found.photoDataUrl || SCHOOL_IMAGES.teacherMale,
      });
    }
  };

  // ---------------------------------------------------------------------------
  // 5. FORMS & EXAM SCHEDULES PRINT STATE
  // ---------------------------------------------------------------------------
  const [formSubType, setFormSubType] = useState<'admission-form' | 'exam-schedule'>(
    'admission-form'
  );
  const [selectedFormAdmId, setSelectedFormAdmId] = useState<string>(
    admissions[0]?.id || 'manual'
  );
  const [admPrintDraft, setAdmPrintDraft] = useState({
    admissionNo: firstAdm?.admissionNo || 'UMVG-2026-001',
    studentName: firstAdm?.studentName || 'Aarav Kumar Singh',
    fatherName: firstAdm?.fatherName || 'Manoj Kumar Singh',
    motherName: firstAdm?.motherName || 'Rekha Devi',
    dob: firstAdm?.dob || '2010-04-12',
    gender: firstAdm?.gender || 'Male',
    className: firstAdm?.className || 'Class 10',
    stream: firstAdm?.stream || 'General',
    category: firstAdm?.category || 'General',
    apaarId: firstAdm?.apaarId || '',
    aadharLast4: firstAdm?.aadharLast4 || '',
    phone: firstAdm?.phone || '9876543210',
    alternatePhone: firstAdm?.alternatePhone || '',
    email: firstAdm?.email || '',
    bloodGroup: firstAdm?.bloodGroup || 'B+',
    previousSchool: firstAdm?.previousSchool || '',
    address: firstAdm?.address || settings.address,
    academicYear: firstAdm?.academicYear || '2026-27',
    photoDataUrl: firstAdm?.photoDataUrl || '',
  });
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
    examSchedules.find((e) => e.id === selectedExamId) || examSchedules[0];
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
      setAdmPrintDraft({
        admissionNo: `UMVG-2026-${String(admissions.length + 101).padStart(3, '0')}`,
        studentName: '',
        fatherName: '',
        motherName: '',
        dob: '',
        gender: 'Male',
        className: 'Class 9',
        stream: 'General',
        category: 'OBC',
        apaarId: '',
        aadharLast4: '',
        phone: '',
        alternatePhone: '',
        email: '',
        bloodGroup: 'B+',
        previousSchool: '',
        address: settings.address,
        academicYear: '2026-27',
        photoDataUrl: '',
      });
      return;
    }
    const found = admissions.find((a) => a.id === id);
    if (found) {
      setAdmPrintDraft({
        admissionNo: found.admissionNo,
        studentName: found.studentName,
        fatherName: found.fatherName,
        motherName: found.motherName,
        dob: found.dob,
        gender: found.gender,
        className: found.className,
        stream: found.stream || 'General',
        category: found.category,
        apaarId: found.apaarId || '',
        aadharLast4: found.aadharLast4 || '',
        phone: found.phone,
        alternatePhone: found.alternatePhone || '',
        email: found.email || '',
        bloodGroup: found.bloodGroup || 'B+',
        previousSchool: found.previousSchool || '',
        address: found.address,
        academicYear: found.academicYear,
        photoDataUrl: found.photoDataUrl || '',
      });
    }
  };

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
      const res = (await onSaveCertificate(
        {
          ...certDraft,
          id: selectedCertId === 'manual' ? undefined : certDraft.id,
          photoDataUrl: showCertPhoto ? certDraft.photoDataUrl : '',
        },
        { forcePending: true }
      )) as { savedToCloud: boolean; certificate: AppreciationCertificate } | undefined;
      if (res?.certificate) {
        setSelectedCertId(res.certificate.id);
        setCertDraft(res.certificate);
      }
      onTriggerPendingPopup({
        docType: 'Appreciation Certificate (प्रशंसा प्रमाण पत्र)',
        applicantName: certDraft.recipientName.trim(),
        referenceNo: certDraft.certificateNo,
        mobile: certDraft.mobile,
      });
    } finally {
      setSavingDoc(false);
    }
  };

  const validateAndPrintCert = () => {
    if (!validateCertFields()) return;
    onRequestDownload(
      `Appreciation Certificate — ${certDraft.recipientName}`,
      isCertApproved,
      () => window.print(),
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
      const res = await onSaveMarksheet(
        {
          id: selectedMsId === 'manual' ? undefined : selectedMsId,
          rollCode: msDraft.rollCode.trim() || '75389',
          rollNo: msDraft.rollNo.trim() || `TMP-${Math.floor(1000 + Math.random() * 9000)}`,
          registrationNo: msDraft.registrationNo.trim(),
          studentName: msDraft.studentName.trim(),
          fatherName: msDraft.fatherName.trim() || 'Guardian',
          motherName: msDraft.motherName.trim(),
          className: msDraft.className.trim() || 'Class 10',
          stream: msDraft.stream.trim() || 'General',
          examName: msDraft.examName.trim() || 'Annual Examination 2026',
          session: msDraft.session.trim() || '2026-27',
          mobile: msDraft.mobile.trim(),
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
      if (res?.marksheet) {
        setSelectedMsId(res.marksheet.id);
      }
      onTriggerPendingPopup({
        docType: 'Official Marksheet (अंकपत्र)',
        applicantName: msDraft.studentName.trim(),
        referenceNo: `${msDraft.rollCode} / ${msDraft.rollNo || 'New'}`,
        mobile: msDraft.mobile,
      });
    } finally {
      setSavingDoc(false);
    }
  };

  const validateAndPrintMarksheet = () => {
    if (!validateMarksheetFields()) return;
    onRequestDownload(
      `Official Marksheet — ${msDraft.studentName}`,
      isMsApproved,
      () => window.print(),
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
        bloodGroup: stuCard.bloodGroup,
        address: stuCard.address,
        academicYear: stuCard.academicYear,
        photoDataUrl: stuCard.photoDataUrl,
      });
      if (res?.record) {
        setSelectedStuId(res.record.id);
      }
      onTriggerPendingPopup({
        docType: 'Student I-Card (छात्र पहचान पत्र)',
        applicantName: stuCard.studentName.trim(),
        referenceNo: res?.record.admissionNo || stuCard.admissionNo,
        mobile: stuCard.phone,
      });
    } finally {
      setSavingDoc(false);
    }
  };

  const validateAndPrintStudentCard = () => {
    if (!validateStudentCardFields()) return;
    onRequestDownload(
      `Student I-Card — ${stuCard.studentName}`,
      isStuCardApproved,
      () => window.print(),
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
      const res = await onSubmitStaffCardRequest({
        staffCode: stfCard.staffCode,
        name: stfCard.name,
        nameHi: stfCard.nameHi,
        designation: stfCard.designation,
        subject: stfCard.subject || 'General',
        teacherType: stfCard.teacherType,
        dateOfJoining: stfCard.dateOfJoining,
        joiningYear: stfCard.joiningYear,
        pranNumber: stfCard.pranNumber,
        mobile: stfCard.mobile,
        alternateMobile: stfCard.alternateMobile,
        bloodGroup: stfCard.bloodGroup,
        email: stfCard.email,
        correspondenceAddress: stfCard.correspondenceAddress,
        photoDataUrl: stfCard.photoDataUrl,
      });
      if (res?.member) {
        setSelectedStfId(res.member.id);
      }
      onTriggerPendingPopup({
        docType: 'Staff I-Card (स्टाफ पहचान पत्र)',
        applicantName: stfCard.name.trim(),
        referenceNo: `${stfCard.staffCode} · PRAN: ${stfCard.pranNumber}`,
        mobile: stfCard.mobile,
      });
    } finally {
      setSavingDoc(false);
    }
  };

  const validateAndPrintStaffCard = () => {
    if (!validateStaffCardFields()) return;
    onRequestDownload(
      `Staff I-Card — ${stfCard.name}`,
      isStfCardApproved,
      () => window.print(),
      stfCardStatus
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
      const res = await onSubmitAdmission(
        {
          admissionNo: admNo,
          studentName: admPrintDraft.studentName.trim(),
          fatherName: admPrintDraft.fatherName.trim(),
          motherName: admPrintDraft.motherName.trim() || 'Guardian',
          dob: admPrintDraft.dob.trim() || '2010-01-01',
          gender: admPrintDraft.gender,
          className: admPrintDraft.className || 'Class 9',
          stream: admPrintDraft.stream || 'General',
          category: admPrintDraft.category,
          apaarId: admPrintDraft.apaarId,
          aadharLast4: admPrintDraft.aadharLast4,
          phone: admPrintDraft.phone.trim(),
          alternatePhone: admPrintDraft.alternatePhone.trim(),
          email: admPrintDraft.email.trim(),
          bloodGroup: admPrintDraft.bloodGroup,
          previousSchool: admPrintDraft.previousSchool,
          address: admPrintDraft.address,
          academicYear: admPrintDraft.academicYear,
          photoDataUrl: admPrintDraft.photoDataUrl || SCHOOL_IMAGES.classroom,
        },
        { forcePending: true }
      );
      if (res?.record) {
        setSelectedFormAdmId(res.record.id);
      }
      onTriggerPendingPopup({
        docType: 'Admission Form (नामांकन प्रपत्र)',
        applicantName: admPrintDraft.studentName.trim(),
        referenceNo: admNo,
        mobile: admPrintDraft.phone,
      });
    } finally {
      setSavingDoc(false);
    }
  };

  const validateAndPrintAdmForm = () => {
    if (!validateAdmFormFields(false)) return;
    onRequestDownload(
      `Admission Form — ${admPrintDraft.studentName || 'Manual Form'}`,
      isFormAdmApproved,
      () => window.print(),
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
          <div className="no-print bg-white border border-[#E5E0D8] rounded-xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E5E0D8] pb-3">
              <div className="flex flex-wrap items-center gap-3">
                <select
                  value={selectedCertId}
                  onChange={(e) => handleSelectCertSource(e.target.value)}
                  className="px-3 py-2 text-xs font-medium border border-[#D6CEBE] rounded-lg bg-white"
                >
                  <option value="manual">-- Manual Entry (स्वयं नाम और विवरण भरें) --</option>
                  {certificates.map((c) => (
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
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#15803D] rounded-lg hover:bg-[#166534] disabled:opacity-60"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>Submit &amp; Save Certificate</span>
                </button>
                <button
                  type="button"
                  onClick={validateAndPrintCert}
                  className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#1E3A8A] rounded-lg hover:bg-[#172554]"
                >
                  <Lock className="w-3.5 h-3.5" />
                  <span>Download / Print A4 Landscape</span>
                </button>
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
                      const f = e.target.files?.[0];
                      if (!f) return;
                      const url = await compressImageFile(f, 360, 360, 0.8);
                      setCertDraft({ ...certDraft, photoDataUrl: url });
                      setShowCertPhoto(true);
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
          </div>

          <CertificateLandscapeSheet
            cert={certDraft}
            settings={settings}
            logoUrl={logoUrl}
            showPhoto={showCertPhoto}
          />
        </div>
      )}

      {/* ===================================================================== */}
      {/* TAB 2: MARKSHEETS DOWNLOAD & PRINT                                    */}
      {/* ===================================================================== */}
      {activeTab === 'marksheets' && (
        <div className="space-y-6">
          <div className="no-print bg-white border border-[#E5E0D8] rounded-xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E5E0D8] pb-3">
              <div className="flex flex-wrap items-center gap-3">
                <select
                  value={selectedMsId}
                  onChange={(e) => handleSelectMsSource(e.target.value)}
                  className="px-3 py-2 text-xs font-medium border border-[#D6CEBE] rounded-lg bg-white"
                >
                  <option value="manual">-- Manual Entry (स्वयं छात्र नाम और अंक लिखें) --</option>
                  {marksheets.map((m) => (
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
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#15803D] rounded-lg hover:bg-[#166534] disabled:opacity-60"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>Submit &amp; Save Marksheet</span>
                </button>
                <button
                  type="button"
                  onClick={validateAndPrintMarksheet}
                  className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#1E3A8A] rounded-lg hover:bg-[#172554]"
                >
                  <Lock className="w-3.5 h-3.5" />
                  <span>Download / Print Official Marksheet</span>
                </button>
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
          </div>

          {/* Printable Marksheet Preview */}
          <div className="print-only-area bg-white border-2 border-[#1C1917] rounded-xl p-6 sm:p-8 space-y-6">
            <div className="flex flex-col sm:flex-row items-center gap-4 border-b-2 border-[#1C1917] pb-4">
              <img
                src={logoUrl}
                alt={`${settings.schoolNameEn} Logo`}
                referrerPolicy="no-referrer"
                className="w-16 h-16 sm:w-20 sm:h-20 rounded-full object-contain bg-white border border-[#D6CEBE] p-0.5 shrink-0"
              />
              <div className="flex-1 text-center space-y-1">
                <p className="text-xs uppercase tracking-widest text-[#9A3412] font-semibold">
                  Department of Education · Government of Bihar · BSEB Code {msDraft.rollCode}
                </p>
                <h3 className="font-display text-xl sm:text-2xl font-bold text-[#1C1917]">
                  {settings.schoolNameEn}
                </h3>
                <p className="text-base font-semibold text-[#1E3A8A]">{settings.schoolNameHi}</p>
                <p className="text-sm font-bold uppercase tracking-wider text-[#1C1917] pt-1">
                  Statement of Marks · {msDraft.examName} ({msDraft.session})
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
                  {msDraft.studentName || '____________________'}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-[#78716C]">Roll Code / Roll No</dt>
                <dd className="font-bold font-mono-tabular text-[#1E3A8A]">
                  {msDraft.rollCode} / {msDraft.rollNo || '______'}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-[#78716C]">Class &amp; Stream</dt>
                <dd className="font-semibold text-[#1C1917]">
                  {msDraft.className} ({msDraft.stream})
                </dd>
              </div>
              <div>
                <dt className="text-xs text-[#78716C]">Father&apos;s Name</dt>
                <dd className="text-[#1C1917]">{msDraft.fatherName || '____________________'}</dd>
              </div>
              <div>
                <dt className="text-xs text-[#78716C]">Mother&apos;s Name</dt>
                <dd className="text-[#1C1917]">{msDraft.motherName || '—'}</dd>
              </div>
              <div>
                <dt className="text-xs text-[#78716C]">Registration No</dt>
                <dd className="font-mono-tabular text-[#1C1917]">
                  {msDraft.registrationNo || '—'}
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
                  {msDraft.subjects.map((sub, i) => (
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
                  {msTotals.totalObtained} / {msTotals.totalMax}
                </p>
              </div>
              <div>
                <p className="text-xs text-[#78716C]">Percentage</p>
                <p className="text-lg font-bold font-mono-tabular text-[#1E3A8A]">
                  {msTotals.percentage}%
                </p>
              </div>
              <div>
                <p className="text-xs text-[#78716C]">Division</p>
                <p className="text-base font-bold text-[#1C1917]">{msTotals.division}</p>
              </div>
              <div>
                <p className="text-xs text-[#78716C]">Final Result</p>
                <p
                  className={`text-base font-bold ${
                    msTotals.resultStatus === 'PASS' ? 'text-[#15803D]' : 'text-[#B91C1C]'
                  }`}
                >
                  {msTotals.resultStatus}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 items-end gap-4 pt-5 border-t border-[#E5E0D8] text-xs text-[#57534E]">
              <div>
                <p>Date of Issue: {new Date().toLocaleDateString('en-IN')}</p>
                <p className="text-[11px] font-mono-tabular">UDISE: {settings.udiseCode}</p>
              </div>
              <div className="flex flex-col items-center text-center">
                <div className="h-12 flex items-end justify-center">
                  {classTeacherSig && (
                    <img
                      src={classTeacherSig}
                      alt="Class Teacher Signature"
                      className="max-h-10 object-contain mix-blend-multiply"
                    />
                  )}
                </div>
                <p className="font-semibold text-[#1C1917] border-t border-dashed border-[#D6CEBE] pt-1 px-4">
                  {settings.classTeacherName || 'Class Teacher'}
                </p>
                <p className="text-[11px]">Class Teacher Signature (वर्ग शिक्षक)</p>
              </div>
              <PrincipalSignStampBlock
                settings={settings}
                variant="marksheet"
                roleLabel="Pradhanaadhyapak (Principal)"
                subLabel={settings.schoolNameEn}
              />
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* TAB 3: STUDENT I-CARD DOWNLOAD & PRINT                                */}
      {/* ===================================================================== */}
      {activeTab === 'student-id' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="no-print lg:col-span-6 bg-white border border-[#E5E0D8] rounded-xl p-6 space-y-4">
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
                {admissions.map((a) => (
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
                      const f = e.target.files?.[0];
                      if (!f) return;
                      const url = await compressImageFile(f, 360, 360, 0.78);
                      setStuCard({ ...stuCard, photoDataUrl: url });
                    }}
                    className="hidden"
                  />
                </label>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={savingDoc}
                    onClick={handleSubmitAndSaveStudentCard}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#15803D] rounded-lg hover:bg-[#166534] disabled:opacity-60"
                  >
                    <Save className="w-3.5 h-3.5" />
                    <span>Submit &amp; Save I-Card</span>
                  </button>
                  <button
                    type="button"
                    onClick={validateAndPrintStudentCard}
                    className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#1E3A8A] rounded-lg hover:bg-[#172554]"
                  >
                    <Lock className="w-3.5 h-3.5" />
                    <span>Download / Print</span>
                  </button>
                </div>
              </div>
            </div>
          </div>

          <div className="lg:col-span-6 flex justify-center">
            <div className="print-only-area w-full max-w-[360px] bg-white border-2 border-[#1E3A8A] rounded-xl overflow-hidden shadow-sm">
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
                  <h3 className="text-[11px] font-bold leading-tight">{settings.schoolNameEn}</h3>
                  <p className="text-[10px] font-medium text-[#E0E7FF]">{settings.schoolNameHi}</p>
                </div>
              </div>
              <div className="bg-[#9A3412] text-white text-center py-1 text-[11px] font-semibold tracking-wider uppercase">
                Student Identity Card · {stuCard.academicYear}
              </div>
              <div className="p-4 flex flex-col items-center space-y-3.5">
                <div className="w-28 h-32 rounded-lg overflow-hidden border-2 border-[#1E3A8A] bg-[#F5F0E6]">
                  <img
                    src={stuCard.photoDataUrl}
                    alt={stuCard.studentName}
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="text-center">
                  <h4 className="font-display text-lg font-bold text-[#1C1917]">
                    {stuCard.studentName || '____________________'}
                  </h4>
                  <p className="text-xs font-semibold text-[#1E3A8A]">
                    {stuCard.className} ({stuCard.stream}) · Roll No:{' '}
                    <span className="font-mono-tabular">{stuCard.rollNo || '—'}</span>
                  </p>
                </div>
                <dl className="w-full text-xs space-y-1.5 border-t border-[#E5E0D8] pt-3">
                  <div className="flex justify-between gap-2">
                    <dt className="text-[#78716C]">Admission No:</dt>
                    <dd className="font-semibold font-mono-tabular text-[#1C1917]">
                      {stuCard.admissionNo}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-[#78716C]">Father&apos;s Name:</dt>
                    <dd className="font-medium text-[#1C1917] text-right">
                      {stuCard.fatherName || '—'}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-[#78716C]">Date of Birth:</dt>
                    <dd className="font-mono-tabular text-[#1C1917]">{stuCard.dob || '—'}</dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-[#78716C]">Blood Group:</dt>
                    <dd className="font-semibold text-[#9A3412]">{stuCard.bloodGroup}</dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-[#78716C]">Contact:</dt>
                    <dd className="font-mono-tabular text-[#1C1917] text-right">
                      <span>{stuCard.phone || '—'}</span>
                      {stuCard.alternatePhone && (
                        <span className="block text-[10px] text-[#57534E]">
                          Alt: {stuCard.alternatePhone}
                        </span>
                      )}
                    </dd>
                  </div>
                  {stuCard.email && (
                    <div className="flex justify-between gap-2">
                      <dt className="text-[#78716C] shrink-0">Email:</dt>
                      <dd className="font-mono-tabular text-[#1C1917] text-right break-all">
                        {stuCard.email}
                      </dd>
                    </div>
                  )}
                  <div className="flex justify-between gap-2">
                    <dt className="text-[#78716C] shrink-0">Address:</dt>
                    <dd className="text-[#1C1917] text-right">{stuCard.address}</dd>
                  </div>
                </dl>
                <div className="w-full flex items-end justify-between gap-2 pt-3 border-t border-[#E5E0D8] text-[9.5px] text-[#57534E]">
                  <span className="font-mono-tabular shrink-0">UDISE: {settings.udiseCode}</span>
                  <IcardSignStampBlock settings={settings} roleLabel="Principal Signature & Seal" />
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* TAB 4: STAFF I-CARD DOWNLOAD & PRINT (FRONT QR + BACK BARCODE)        */}
      {/* ===================================================================== */}
      {activeTab === 'staff-id' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-8 items-start">
          <div className="no-print xl:col-span-5 bg-white border border-[#E5E0D8] rounded-xl p-6 space-y-4">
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
                {staffList.map((s) => (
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
                <label className="block font-semibold text-[#44403C] mb-1">Designation</label>
                <input
                  type="text"
                  value={stfCard.designation}
                  onChange={(e) => setStfCard({ ...stfCard, designation: e.target.value })}
                  className="w-full px-3 py-2 border border-[#D6CEBE] rounded-lg"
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
                  required
                  value={stfCard.dateOfJoining}
                  onChange={(e) => {
                    const val = e.target.value;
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
                      const f = e.target.files?.[0];
                      if (!f) return;
                      const url = await compressImageFile(f, 360, 360, 0.78);
                      setStfCard({ ...stfCard, photoDataUrl: url });
                    }}
                    className="hidden"
                  />
                </label>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={savingDoc}
                    onClick={handleSubmitAndSaveStaffCard}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#15803D] rounded-lg hover:bg-[#166534] disabled:opacity-60"
                  >
                    <Save className="w-3.5 h-3.5" />
                    <span>Submit &amp; Save I-Card</span>
                  </button>
                  <button
                    type="button"
                    onClick={validateAndPrintStaffCard}
                    className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#9A3412] rounded-lg hover:bg-[#7C2D12]"
                  >
                    <Lock className="w-3.5 h-3.5" />
                    <span>Download / Print</span>
                  </button>
                </div>
              </div>
            </div>
          </div>

          <div className="xl:col-span-7">
            <StaffIdentityCardPair
              card={stfCard}
              settings={settings}
              logoUrl={logoUrl}
              isApproved={isStfCardApproved}
            />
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
              <div className="no-print bg-white border border-[#E5E0D8] rounded-xl p-5 space-y-4">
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
                      {admissions.map((a) => (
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
                      className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#15803D] rounded-lg hover:bg-[#166534] disabled:opacity-60"
                    >
                      <Save className="w-3.5 h-3.5" />
                      <span>Submit &amp; Save Admission Form</span>
                    </button>
                    <button
                      type="button"
                      onClick={validateAndPrintAdmForm}
                      className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#1E3A8A] rounded-lg hover:bg-[#172554]"
                    >
                      <Lock className="w-3.5 h-3.5" />
                      <span>Download / Print Admission Form</span>
                    </button>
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
                      Date of Birth
                    </label>
                    <input
                      type="text"
                      value={admPrintDraft.dob}
                      onChange={(e) => setAdmPrintDraft({ ...admPrintDraft, dob: e.target.value })}
                      placeholder="YYYY-MM-DD"
                      className="w-full px-3 py-2 border border-[#D6CEBE] rounded-lg font-mono-tabular"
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
              </div>

              <div className="print-only-area bg-white border-2 border-[#1C1917] rounded-xl p-6 sm:p-8 max-w-3xl mx-auto space-y-6">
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
                      {admPrintDraft.dob || '____-__-__'} · {admPrintDraft.gender}
                    </dd>
                  </div>
                  <div className="border-b border-dashed border-[#E5E0D8] pb-1.5">
                    <dt className="text-xs text-[#78716C]">Category / Blood Group</dt>
                    <dd className="text-[#1C1917]">
                      {admPrintDraft.category} / {admPrintDraft.bloodGroup}
                    </dd>
                  </div>
                  <div className="sm:col-span-2 border-b border-dashed border-[#E5E0D8] pb-1.5">
                    <dt className="text-xs text-[#78716C]">Permanent Address</dt>
                    <dd className="text-[#1C1917]">{admPrintDraft.address}</dd>
                  </div>
                </dl>

                <div className="grid grid-cols-2 items-end gap-6 pt-4 border-t border-[#E5E0D8] text-xs text-[#57534E]">
                  <div>
                    <div className="h-12 flex items-end">
                      {classTeacherSig && (
                        <img
                          src={classTeacherSig}
                          alt="Class Teacher Signature"
                          className="max-h-10 object-contain mix-blend-multiply"
                        />
                      )}
                    </div>
                    <p className="font-semibold text-[#1C1917] pt-1 border-t border-dashed border-[#D6CEBE] inline-block pr-6">
                      {settings.classTeacherName || 'Class Teacher / Admission Incharge'}
                    </p>
                    <p className="text-[10px]">Class Teacher Signature</p>
                  </div>
                  <PrincipalSignStampBlock
                    settings={settings}
                    variant="form"
                    roleLabel="Pradhanaadhyapak (Principal)"
                    subLabel="Official Stamp & Seal"
                  />
                </div>
              </div>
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
                    {examSchedules.map((sch) => (
                      <option key={sch.id} value={sch.id}>
                        {sch.title} ({sch.className})
                      </option>
                    ))}
                  </select>
                  {renderApprovalBadge(examStatus)}
                </div>

                <button
                  type="button"
                  onClick={() =>
                    onRequestDownload(
                      `Exam Timetable — ${activeExamSchedule.title}`,
                      isExamApproved,
                      () => window.print(),
                      examStatus
                    )
                  }
                  className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#1E3A8A] rounded-lg hover:bg-[#172554]"
                >
                  <Lock className="w-3.5 h-3.5" />
                  <span>Download / Print Exam Timetable</span>
                </button>
              </div>

              <div className="print-only-area bg-white border-2 border-[#1C1917] rounded-xl p-6 sm:p-8 space-y-6">
                <div className="flex items-center gap-4 border-b-2 border-[#1C1917] pb-4">
                  <img
                    src={logoUrl}
                    alt={`${settings.schoolNameEn} Logo`}
                    referrerPolicy="no-referrer"
                    className="w-16 h-16 rounded-full object-contain bg-white border border-[#D6CEBE] p-0.5 shrink-0"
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

                <div className="grid grid-cols-2 items-end gap-6 pt-4 border-t border-[#E5E0D8] text-xs text-[#57534E]">
                  <div>
                    <div className="h-12 flex items-end">
                      {classTeacherSig && (
                        <img
                          src={classTeacherSig}
                          alt="Exam Controller / Class Teacher Signature"
                          className="max-h-10 object-contain mix-blend-multiply"
                        />
                      )}
                    </div>
                    <p className="font-semibold text-[#1C1917] pt-1 border-t border-dashed border-[#D6CEBE] inline-block pr-6">
                      {settings.classTeacherName || 'Exam Coordinator / Class Teacher'}
                    </p>
                  </div>
                  <PrincipalSignStampBlock
                    settings={settings}
                    variant="form"
                    roleLabel="Pradhanaadhyapak (Principal)"
                    subLabel="Official Stamp & Seal"
                  />
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Ban,
  BookOpenCheck,
  CheckCircle2,
  Clock,
  CreditCard,
  FileText,
  Globe,
  IdCard,
  KeyRound,
  LogIn,
  LogOut,
  Plus,
  Save,
  ShieldCheck,
  Trash2,
  Upload,
  Users,
} from 'lucide-react';
import {
  AdmissionRecord,
  ApprovalStatus,
  MarksheetRecord,
  SchoolSettings,
  StaffMember,
  SubjectMark,
} from '../types';
import { SCHOOL_IMAGES } from '../data/vidyalayaData2';
import { compressImageFile } from '../utils/imageCompress';
import { SchoolLogoEmblem } from './SchoolLogoEmblem';
import {
  formatAnyDateToDdMmYyyy,
  isValidMobile10,
  isValidOptionalEmail,
  isValidOptionalMobile,
} from '../utils/formValidation';
import { checkStaffAccountStatus } from '../utils/staffAuthClient';
import {
  SaveApprovalOptions,
  StudentCardRequestInput,
  resolveApprovalStatus,
} from '../hooks/useVidyalayaDataStore9';
import { StaffIdCardData, StaffIdentityCardPair } from './StaffIdentityCardPair4';
import { ClassTeacherSignBlock, PrincipalSignStampBlock } from './PrincipalSignStampBlock';
import { PendingApprovalPayload } from './PendingApprovalModal';
import { DocumentExportButtons } from './DocumentExportButtons';
import { downloadElementAsJpg, downloadElementAsPdf } from '../utils/documentExport';
import { BloodGroupField } from './BloodGroupAndCadreFields';
import { DocumentQrBlock, DocumentQrInspector } from './DocumentQrBlock';
import { StudentIdentityCard } from './StudentIdentityCard';
import {
  buildAdmissionFormQrPayload,
  buildMarksheetQrPayload,
} from '../utils/documentQrPayloads';
import { useLanguage } from '../contexts/LanguageContext';

interface StaffPortalSectionProps {
  settings: SchoolSettings;
  logoUrl: string;
  staffList: StaffMember[];
  admissions: AdmissionRecord[];
  marksheets: MarksheetRecord[];
  loggedInStaff: StaffMember | null;
  onLoginStaff: (
    identifier: string,
    password: string
  ) => Promise<{
    success: boolean;
    needsPasswordSetup?: boolean;
    error?: string;
  }>;
  onClaimStaffPassword: (
    staffCode: string,
    mobile: string,
    password: string
  ) => Promise<{
    success: boolean;
    error?: string;
  }>;
  onLogoutStaff: () => void;
  onSubmitAdmission: (
    record: Omit<AdmissionRecord, 'id' | 'status'>,
    options?: SaveApprovalOptions
  ) => Promise<{ savedToCloud: boolean; record: AdmissionRecord } | undefined>;
  onSubmitStudentCardRequest: (
    card: StudentCardRequestInput
  ) => Promise<{ savedToCloud: boolean; record: AdmissionRecord } | undefined>;
  onSaveMarksheet: (
    record: Omit<MarksheetRecord, 'id'> & { id?: string },
    options?: SaveApprovalOptions
  ) => Promise<{ savedToCloud: boolean; marksheet: MarksheetRecord } | undefined>;
  onTogglePublishMarksheet: (id: string, nextPublished: boolean) => Promise<void>;
  onTriggerPendingPopup: (payload: PendingApprovalPayload) => void;
}

type StaffWorkspaceTab =
  | 'my-icard'
  | 'class-admissions'
  | 'class-icards'
  | 'class-marksheet';

type AuthModeTab = 'login' | 'first-time';

function computeGrade(marks: number, max: number): string {
  const pct = max > 0 ? (marks / max) * 100 : 0;
  if (pct >= 80) return 'A+';
  if (pct >= 70) return 'A';
  if (pct >= 60) return 'B+';
  if (pct >= 45) return 'B';
  if (pct >= 30) return 'C';
  return 'F';
}

function getDefaultSubjectsForClass(className: string): SubjectMark[] {
  if (className === 'Class 11' || className === 'Class 12') {
    return [
      { name: 'Hindi', code: '106', maxMarks: 100, passMarks: 30, theoryMarks: 78, practicalMarks: 0, totalMarks: 78, grade: 'A' },
      { name: 'English', code: '105', maxMarks: 100, passMarks: 30, theoryMarks: 74, practicalMarks: 0, totalMarks: 74, grade: 'A' },
      { name: 'Physics', code: '117', maxMarks: 100, passMarks: 33, theoryMarks: 52, practicalMarks: 26, totalMarks: 78, grade: 'A' },
      { name: 'Chemistry', code: '118', maxMarks: 100, passMarks: 33, theoryMarks: 50, practicalMarks: 27, totalMarks: 77, grade: 'A' },
      { name: 'Mathematics', code: '121', maxMarks: 100, passMarks: 30, theoryMarks: 84, practicalMarks: 0, totalMarks: 84, grade: 'A+' },
    ];
  }
  return [
    { name: 'Hindi', code: '101', maxMarks: 100, passMarks: 30, theoryMarks: 76, practicalMarks: 0, totalMarks: 76, grade: 'A' },
    { name: 'Sanskrit', code: '105', maxMarks: 100, passMarks: 30, theoryMarks: 72, practicalMarks: 0, totalMarks: 72, grade: 'A' },
    { name: 'Mathematics', code: '110', maxMarks: 100, passMarks: 30, theoryMarks: 82, practicalMarks: 0, totalMarks: 82, grade: 'A+' },
    { name: 'Science', code: '112', maxMarks: 100, passMarks: 30, theoryMarks: 60, practicalMarks: 18, totalMarks: 78, grade: 'A' },
    { name: 'Social Science', code: '111', maxMarks: 100, passMarks: 30, theoryMarks: 62, practicalMarks: 18, totalMarks: 80, grade: 'A+' },
  ];
}

function renderStaffApprovalBadge(status: ApprovalStatus) {
  if (status === 'Approved') {
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold bg-[#F0FDF4] text-[#15803D] border border-[#BBF7D0]">
        <CheckCircle2 className="w-3.5 h-3.5" />
        <span>Admin Approved</span>
      </span>
    );
  }
  if (status === 'Rejected') {
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold bg-[#FEF2F2] text-[#B91C1C] border border-[#FECACA]">
        <Ban className="w-3.5 h-3.5" />
        <span>Rejected by Admin</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold bg-[#FFFBEB] text-[#B45309] border border-[#FDE68A]">
      <Clock className="w-3.5 h-3.5" />
      <span>Pending for Admin Approval</span>
    </span>
  );
}

export const StaffPortalSection: React.FC<StaffPortalSectionProps> = ({
  settings,
  logoUrl,
  staffList,
  admissions,
  marksheets,
  loggedInStaff,
  onLoginStaff,
  onClaimStaffPassword,
  onLogoutStaff,
  onSubmitAdmission,
  onSubmitStudentCardRequest,
  onSaveMarksheet,
  onTogglePublishMarksheet,
  onTriggerPendingPopup,
}) => {
  const { t } = useLanguage();
  // Login & First-time setup state
  const [authMode, setAuthMode] = useState<AuthModeTab>('login');
  const [loginIdentifier, setLoginIdentifier] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [claimStaffCode, setClaimStaffCode] = useState('');
  const [claimMobile, setClaimMobile] = useState('');
  const [claimPassword, setClaimPassword] = useState('');
  const [authError, setAuthError] = useState('');
  const [authStatusNote, setAuthStatusNote] = useState('');
  const [authLoading, setAuthLoading] = useState(false);

  // Active workspace tab
  const [activeTab, setActiveTab] = useState<StaffWorkspaceTab>('my-icard');
  const [actionBanner, setActionBanner] = useState('');
  const [formError, setFormError] = useState('');
  const [savingForm, setSavingForm] = useState(false);

  const assignedClass =
    loggedInStaff?.isClassTeacher && loggedInStaff.assignedClass
      ? loggedInStaff.assignedClass
      : '';
  const isClassTeacher = Boolean(assignedClass);

  // Class-scoped records (strictly filtered to assignedClass)
  const classStudents = useMemo(
    () => (assignedClass ? admissions.filter((a) => a.className === assignedClass) : []),
    [admissions, assignedClass]
  );
  const classMarksheets = useMemo(
    () => (assignedClass ? marksheets.filter((m) => m.className === assignedClass) : []),
    [marksheets, assignedClass]
  );

  const createBlankAdmDraft = (count = admissions.length) => ({
    admissionNo: `UMVG-2026-${String(count + 101).padStart(3, '0')}`,
    studentName: '',
    fatherName: '',
    motherName: '',
    dob: '',
    gender: 'Male' as AdmissionRecord['gender'],
    rollNo: '',
    stream: 'General',
    category: 'OBC' as AdmissionRecord['category'],
    apaarId: '',
    aadharLast4: '',
    phone: '',
    alternatePhone: '',
    email: '',
    bloodGroup: '',
    address: '',
    academicYear: '2026-27',
    photoDataUrl: '',
  });

  const createBlankStuCardDraft = (count = admissions.length) => ({
    admissionNo: `UMVG-2026-${String(count + 101).padStart(3, '0')}`,
    studentName: '',
    fatherName: '',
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

  const createBlankMsMeta = (cls?: string) => ({
    rollCode: cls === 'Class 11' || cls === 'Class 12' ? '14182' : '75389',
    rollNo: '',
    registrationNo: '',
    studentName: '',
    fatherName: '',
    motherName: '',
    dob: '',
    stream: 'General',
    examName: 'Annual Examination 2026',
    session: '2026-27',
    mobile: '',
    alternateMobile: '',
    email: '',
  });

  // Admission Form Preview State (starts blank; class student selectable for printing)
  const [selectedAdmId, setSelectedAdmId] = useState<string>('manual');
  const [admDraft, setAdmDraft] = useState(() => createBlankAdmDraft());

  // Student I-Card State (starts blank; class student selectable for printing)
  const [selectedStuCardId, setSelectedStuCardId] = useState<string>('manual');
  const [stuCardDraft, setStuCardDraft] = useState(() => createBlankStuCardDraft());

  // Marksheet Entry State (scoped to assignedClass)
  const [editingMarksheetId, setEditingMarksheetId] = useState<string | undefined>(undefined);
  const [msMeta, setMsMeta] = useState(() => createBlankMsMeta(assignedClass));
  const [msSubjects, setMsSubjects] = useState<SubjectMark[]>(() =>
    getDefaultSubjectsForClass(assignedClass || 'Class 10')
  );
  const [msError, setMsError] = useState('');
  const [msSaving, setMsSaving] = useState(false);

  // Sync blank defaults whenever loggedInStaff / assignedClass changes
  useEffect(() => {
    if (!loggedInStaff) {
      setActiveTab('my-icard');
      return;
    }
    if (!loggedInStaff.isClassTeacher || !loggedInStaff.assignedClass) {
      setActiveTab('my-icard');
      return;
    }
    setSelectedAdmId('manual');
    setAdmDraft(createBlankAdmDraft());
    setSelectedStuCardId('manual');
    setStuCardDraft(createBlankStuCardDraft());
    setEditingMarksheetId(undefined);
    setMsSubjects(getDefaultSubjectsForClass(loggedInStaff.assignedClass));
    setMsMeta(createBlankMsMeta(loggedInStaff.assignedClass));
  }, [loggedInStaff?.id, loggedInStaff?.assignedClass, loggedInStaff?.isClassTeacher]);

  useEffect(() => {
    if (selectedAdmId === 'manual') return;
    const found = classStudents.find((a) => a.id === selectedAdmId);
    if (found) {
      setAdmDraft({
        admissionNo: found.admissionNo,
        studentName: found.studentName,
        fatherName: found.fatherName,
        motherName: found.motherName,
        dob: found.dob,
        gender: found.gender,
        rollNo: found.rollNo || '',
        stream: found.stream || 'General',
        category: found.category,
        apaarId: found.apaarId || '',
        aadharLast4: found.aadharLast4 || '',
        phone: found.phone,
        alternatePhone: found.alternatePhone || '',
        email: found.email || '',
        bloodGroup: found.bloodGroup || '',
        address: found.address,
        academicYear: found.academicYear,
        photoDataUrl: found.photoDataUrl || SCHOOL_IMAGES.classroom,
      });
    }
  }, [selectedAdmId, classStudents]);

  useEffect(() => {
    if (selectedStuCardId === 'manual') return;
    const found = classStudents.find((a) => a.id === selectedStuCardId);
    if (found) {
      setStuCardDraft({
        admissionNo: found.admissionNo,
        studentName: found.studentName,
        fatherName: found.fatherName,
        stream: found.stream || 'General',
        rollNo: found.rollNo || 'TBD',
        dob: found.dob,
        bloodGroup: found.bloodGroup || '',
        phone: found.phone,
        alternatePhone: found.alternatePhone || '',
        email: found.email || '',
        address: found.address,
        academicYear: found.academicYear,
        photoDataUrl: found.photoDataUrl || SCHOOL_IMAGES.classroom,
      });
    }
  }, [selectedStuCardId, classStudents]);

  const myStaffCardPairRef = useRef<HTMLDivElement>(null);
  const classAdmFormRef = useRef<HTMLDivElement>(null);
  const classStuCardRef = useRef<HTMLDivElement>(null);
  const classMarksheetRef = useRef<HTMLDivElement>(null);

  const computedTotals = useMemo(() => {
    const totalObtained = msSubjects.reduce((acc, s) => acc + s.totalMarks, 0);
    const totalMax = msSubjects.reduce((acc, s) => acc + s.maxMarks, 0);
    const percentage = totalMax > 0 ? Number(((totalObtained / totalMax) * 100).toFixed(2)) : 0;
    const failedCount = msSubjects.filter((s) => s.totalMarks < s.passMarks).length;
    const resultStatus: 'PASS' | 'COMPARTMENT' | 'FAIL' =
      failedCount === 0 ? 'PASS' : failedCount <= 2 ? 'COMPARTMENT' : 'FAIL';
    const division =
      resultStatus !== 'PASS'
        ? 'Needs Improvement'
        : percentage >= 60
        ? '1st Division'
        : percentage >= 45
        ? '2nd Division'
        : '3rd Division';
    return { totalObtained, totalMax, percentage, division, resultStatus };
  }, [msSubjects]);

  const notifyAction = (msg: string) => {
    setFormError('');
    setActionBanner(msg);
    setTimeout(() => setActionBanner(''), 4000);
  };

  // =========================================================================
  // LOGGED-OUT VIEW: STAFF LOGIN & FIRST-TIME PASSWORD SETUP
  // =========================================================================
  if (!loggedInStaff) {
    const handleStaffLoginSubmit = async (e: React.FormEvent) => {
      e.preventDefault();
      setAuthError('');
      setAuthStatusNote('');
      setAuthLoading(true);
      try {
        const res = await onLoginStaff(loginIdentifier, loginPassword);
        if (!res.success) {
          setAuthError(res.error || 'Login failed. Check Staff Code / Mobile & Password.');
          if (res.needsPasswordSetup) {
            setAuthStatusNote(
              'Tip: Switch to "First-Time Password Setup" to create your password using your Staff Code and registered 10-digit mobile number.'
            );
          }
        } else {
          setLoginIdentifier('');
          setLoginPassword('');
        }
      } finally {
        setAuthLoading(false);
      }
    };

    const handleClaimSubmit = async (e: React.FormEvent) => {
      e.preventDefault();
      setAuthError('');
      setAuthStatusNote('');
      setAuthLoading(true);
      try {
        const res = await onClaimStaffPassword(claimStaffCode, claimMobile, claimPassword);
        if (!res.success) {
          setAuthError(res.error || 'Could not set Staff Password.');
        } else {
          setClaimStaffCode('');
          setClaimMobile('');
          setClaimPassword('');
        }
      } finally {
        setAuthLoading(false);
      }
    };

    const handleLookupStatus = async () => {
      setAuthError('');
      setAuthStatusNote('');
      const st = await checkStaffAccountStatus(claimStaffCode, staffList);
      if (!st.found) {
        setAuthError(st.error || 'No registered staff record found for this Staff Code.');
        return;
      }
      setAuthStatusNote(
        st.hasPassword
          ? `Found: ${st.name} (${st.staffCode}) — Password is already set. Please use the "Staff Login" tab.`
          : `Verified: ${st.name} (${st.staffCode})${
              st.isClassTeacher && st.assignedClass
                ? ` · Class Teacher (${st.assignedClass})`
                : ''
            }. Enter your 10-digit registered mobile number & new password below.`
      );
    };

    return (
      <div className="max-w-4xl mx-auto px-4 sm:px-6 py-12 space-y-8">
        <div className="border-b border-[#E5E0D8] pb-5 space-y-2">
          <p className="text-xs uppercase tracking-widest text-[#15803D] font-bold">
            {t(
              'Registered Faculty & Class Teacher Portal · शिक्षक एवं वर्ग शिक्षक लॉगिन',
              'पंजीकृत शिक्षक एवं वर्ग शिक्षक पोर्टल'
            )}
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#1C1917]">
            {t('Staff Login & Class Teacher Portal', 'शिक्षक लॉगिन व वर्ग शिक्षक पोर्टल')}
          </h1>
          <p className="text-sm text-[#57534E]">
            {t(
              'Registered school staff can sign in to download their official Staff I-Card. Assigned Class Teachers also unlock Admission Form submit & download, Student I-Card submit & download, and Marksheet Mark Entry, Publishing & Download for their assigned class.',
              'पंजीकृत शिक्षक लॉगिन कर अपना आधिकारिक स्टाफ आई-कार्ड डाउनलोड कर सकते हैं। नामित वर्ग शिक्षक अपनी कक्षा के नामांकन फॉर्म, छात्र आई-कार्ड तथा अंकपत्र मार्क एंट्री, प्रकाशन व डाउनलोड कर सकते हैं।'
            )}
          </p>
        </div>

        <div className="bg-white border border-[#E5E0D8] rounded-2xl shadow-xs overflow-hidden">
          <div className="bg-[#F2EDE4] border-b border-[#E5E0D8] p-2 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => {
                setAuthMode('login');
                setAuthError('');
                setAuthStatusNote('');
              }}
              className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg transition-colors ${
                authMode === 'login'
                  ? 'bg-white text-[#1E3A8A] shadow-xs'
                  : 'text-[#57534E] hover:text-[#1C1917]'
              }`}
            >
              <LogIn className="w-3.5 h-3.5" />
              <span>{t('Staff Login (स्टाफ लॉगिन)', 'शिक्षक लॉगिन (Staff Login)')}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setAuthMode('first-time');
                setAuthError('');
                setAuthStatusNote('');
              }}
              className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg transition-colors ${
                authMode === 'first-time'
                  ? 'bg-white text-[#15803D] shadow-xs'
                  : 'text-[#57534E] hover:text-[#1C1917]'
              }`}
            >
              <KeyRound className="w-3.5 h-3.5" />
              <span>
                {t(
                  'First-Time Password Setup (पहली बार पासवर्ड बनाएं)',
                  'पहली बार पासवर्ड सेट करें'
                )}
              </span>
            </button>
          </div>

          <div className="p-6 sm:p-8 space-y-5">
            {authMode === 'login' ? (
              <form onSubmit={handleStaffLoginSubmit} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-[#44403C] mb-1">
                      Staff Code OR Registered 10-Digit Mobile *
                    </label>
                    <input
                      type="text"
                      required
                      value={loginIdentifier}
                      onChange={(e) => setLoginIdentifier(e.target.value)}
                      placeholder="e.g. UMVG-STF-02 or 9431852104"
                      className="w-full px-3.5 py-2.5 text-sm border border-[#D6CEBE] rounded-lg font-mono-tabular"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#44403C] mb-1">
                      Staff Password *
                    </label>
                    <input
                      type="password"
                      required
                      autoComplete="current-password"
                      value={loginPassword}
                      onChange={(e) => setLoginPassword(e.target.value)}
                      placeholder="Enter your password"
                      className="w-full px-3.5 py-2.5 text-sm border border-[#D6CEBE] rounded-lg"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setAuthMode('first-time')}
                    className="text-xs font-semibold text-[#15803D] hover:underline"
                  >
                    New / Password not set yet? Set First-Time Password →
                  </button>
                  <button
                    type="submit"
                    disabled={authLoading}
                    className="inline-flex items-center gap-2 px-6 py-2.5 text-sm font-semibold text-white bg-[#1E3A8A] rounded-lg hover:bg-[#172554] disabled:opacity-60"
                  >
                    <LogIn className="w-4 h-4" />
                    <span>{authLoading ? 'Signing In...' : 'Sign In to Staff Portal'}</span>
                  </button>
                </div>
              </form>
            ) : (
              <form onSubmit={handleClaimSubmit} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-[#44403C] mb-1">
                      Registered Staff Code *
                    </label>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        required
                        value={claimStaffCode}
                        onChange={(e) => setClaimStaffCode(e.target.value)}
                        placeholder="e.g. UMVG-STF-02"
                        className="w-full px-3 py-2.5 text-sm border border-[#D6CEBE] rounded-lg font-mono-tabular"
                      />
                      <button
                        type="button"
                        onClick={handleLookupStatus}
                        className="px-3 py-2 text-xs font-semibold text-[#1E3A8A] bg-[#EFF6FF] border border-[#BFDBFE] rounded-lg shrink-0 hover:bg-[#DBEAFE]"
                      >
                        Check
                      </button>
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#44403C] mb-1">
                      Registered 10-Digit Mobile *
                    </label>
                    <input
                      type="tel"
                      required
                      value={claimMobile}
                      onChange={(e) => setClaimMobile(e.target.value)}
                      placeholder="Registered 10-digit mobile"
                      className="w-full px-3.5 py-2.5 text-sm border border-[#D6CEBE] rounded-lg font-mono-tabular"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#44403C] mb-1">
                      Create Login Password *
                    </label>
                    <input
                      type="password"
                      required
                      minLength={4}
                      autoComplete="new-password"
                      value={claimPassword}
                      onChange={(e) => setClaimPassword(e.target.value)}
                      placeholder="Minimum 4 characters"
                      className="w-full px-3.5 py-2.5 text-sm border border-[#D6CEBE] rounded-lg"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setAuthMode('login')}
                    className="text-xs font-semibold text-[#1E3A8A] hover:underline"
                  >
                    ← Back to Staff Login
                  </button>
                  <button
                    type="submit"
                    disabled={authLoading}
                    className="inline-flex items-center gap-2 px-6 py-2.5 text-sm font-semibold text-white bg-[#15803D] rounded-lg hover:bg-[#166534] disabled:opacity-60"
                  >
                    <ShieldCheck className="w-4 h-4" />
                    <span>{authLoading ? 'Activating...' : 'Activate Password & Sign In'}</span>
                  </button>
                </div>
              </form>
            )}

            {authError && (
              <div className="px-4 py-3 rounded-lg bg-[#FEF2F2] border border-[#FECACA] text-xs font-semibold text-[#B91C1C]">
                {authError}
              </div>
            )}

            {authStatusNote && (
              <div className="px-4 py-3 rounded-lg bg-[#EFF6FF] border border-[#BFDBFE] text-xs font-medium text-[#1E3A8A]">
                {authStatusNote}
              </div>
            )}
          </div>
        </div>

        {/* Registered Staff Quick Code Guide (Public directory codes only, no credentials) */}
        <div className="bg-[#FBF9F5] border border-[#E5E0D8] rounded-xl p-5 space-y-3">
          <h2 className="text-xs font-bold uppercase tracking-wider text-[#9A3412]">
            Registered School Staff Directory Reference ({staffList.length})
          </h2>
          <p className="text-xs text-[#57534E]">
            Only staff registered by Admin in the school directory can activate an account and log in.
            Assigned Class Teachers automatically receive class-level Admission, I-Card &amp; Marksheet
            privileges upon login.
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 text-xs">
            {staffList.map((st) => (
              <div
                key={st.id}
                className="bg-white border border-[#E5E0D8] rounded-lg px-3 py-2 flex items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <p className="font-semibold text-[#1C1917] truncate">{st.name}</p>
                  <p className="font-mono-tabular text-[11px] text-[#57534E]">{st.staffCode}</p>
                </div>
                {st.isClassTeacher && st.assignedClass && (
                  <span className="px-2 py-0.5 text-[10px] font-bold bg-[#F0FDF4] text-[#15803D] border border-[#BBF7D0] rounded shrink-0">
                    {st.assignedClass}
                  </span>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  // =========================================================================
  // LOGGED-IN STAFF & CLASS TEACHER WORKSPACE
  // =========================================================================
  const myStaffApprovalStatus = resolveApprovalStatus(
    loggedInStaff.approvalStatus,
    loggedInStaff.downloadApproved ?? true
  );

  const myCardData: StaffIdCardData = {
    staffCode: loggedInStaff.staffCode,
    name: loggedInStaff.name,
    nameHi: loggedInStaff.nameHi || '',
    designation: loggedInStaff.designation,
    subject: loggedInStaff.subject,
    teacherType: loggedInStaff.teacherType,
    joiningYear: loggedInStaff.joiningYear || '2024',
    dateOfJoining: formatAnyDateToDdMmYyyy(
      loggedInStaff.dateOfJoining,
      loggedInStaff.joiningYear || '2024'
    ),
    dob: loggedInStaff.dob || '',
    pranNumber: loggedInStaff.pranNumber || '—',
    bloodGroup: loggedInStaff.bloodGroup || '',
    mobile: loggedInStaff.mobileForIdCard || settings.phone,
    alternateMobile: loggedInStaff.alternateMobile || '',
    email: loggedInStaff.email || '',
    correspondenceAddress: loggedInStaff.correspondenceAddress || settings.address,
    photoDataUrl: loggedInStaff.photoDataUrl || SCHOOL_IMAGES.teacherMale,
  };

  const handleLoadStudentIntoAdmission = (id: string) => {
    setSelectedAdmId(id);
    setFormError('');
    if (id === 'manual') {
      setAdmDraft(createBlankAdmDraft());
      return;
    }
    const found = classStudents.find((a) => a.id === id);
    if (found) {
      setAdmDraft({
        admissionNo: found.admissionNo,
        studentName: found.studentName,
        fatherName: found.fatherName,
        motherName: found.motherName,
        dob: found.dob,
        gender: found.gender,
        rollNo: found.rollNo || '',
        stream: found.stream || 'General',
        category: found.category,
        apaarId: found.apaarId || '',
        aadharLast4: found.aadharLast4 || '',
        phone: found.phone,
        alternatePhone: found.alternatePhone || '',
        email: found.email || '',
        bloodGroup: found.bloodGroup || '',
        address: found.address,
        academicYear: found.academicYear,
        photoDataUrl: found.photoDataUrl || SCHOOL_IMAGES.classroom,
      });
    }
  };

  const handleSubmitAndSaveClassAdmission = async () => {
    if (!assignedClass) return;
    setFormError('');
    if (!admDraft.studentName.trim() || !admDraft.fatherName.trim()) {
      setFormError('Student Name and Father Name are required before submitting.');
      return;
    }
    if (!isValidMobile10(admDraft.phone)) {
      setFormError('Please enter a valid 10-digit mandatory Mobile Number.');
      return;
    }
    if (!isValidOptionalMobile(admDraft.alternatePhone)) {
      setFormError('Alternate Mobile Number must be 10 digits (or leave blank).');
      return;
    }
    if (!isValidOptionalEmail(admDraft.email)) {
      setFormError('Please enter a valid Email ID (or leave blank).');
      return;
    }

    setSavingForm(true);
    try {
      const admNo =
        admDraft.admissionNo.trim() ||
        `UMVG-2026-${String(admissions.length + 101).padStart(3, '0')}`;
      const submittedName = admDraft.studentName.trim();
      const submittedPhone = admDraft.phone.trim();

      await onSubmitAdmission(
        {
          admissionNo: admNo,
          studentName: submittedName,
          fatherName: admDraft.fatherName.trim(),
          motherName: admDraft.motherName.trim() || 'Guardian',
          dob: admDraft.dob.trim() || '2010-01-01',
          gender: admDraft.gender,
          className: assignedClass,
          stream: admDraft.stream,
          rollNo: admDraft.rollNo.trim(),
          category: admDraft.category,
          apaarId: admDraft.apaarId,
          aadharLast4: admDraft.aadharLast4,
          phone: submittedPhone,
          alternatePhone: admDraft.alternatePhone.trim(),
          email: admDraft.email.trim(),
          bloodGroup: admDraft.bloodGroup,
          address: admDraft.address.trim() || settings.address,
          academicYear: admDraft.academicYear,
          photoDataUrl: admDraft.photoDataUrl || SCHOOL_IMAGES.classroom,
        },
        { forcePending: true }
      );
      onTriggerPendingPopup({
        docType: `${assignedClass} Admission Form (नामांकन प्रपत्र)`,
        applicantName: submittedName,
        referenceNo: admNo,
        mobile: submittedPhone,
        extraNote: `Submitted by Class Teacher: ${loggedInStaff.name}`,
      });
      setSelectedAdmId('manual');
      setAdmDraft(createBlankAdmDraft(admissions.length + 1));
      notifyAction(
        `${assignedClass} admission form submitted for Admin approval and form reset.`
      );
    } catch {
      setFormError('Could not submit Admission Form. Please try again.');
    } finally {
      setSavingForm(false);
    }
  };

  const handleLoadStudentIntoCard = (id: string) => {
    setSelectedStuCardId(id);
    setFormError('');
    if (id === 'manual') {
      setStuCardDraft(createBlankStuCardDraft());
      return;
    }
    const found = classStudents.find((a) => a.id === id);
    if (found) {
      setStuCardDraft({
        admissionNo: found.admissionNo,
        studentName: found.studentName,
        fatherName: found.fatherName,
        stream: found.stream || 'General',
        rollNo: found.rollNo || 'TBD',
        dob: found.dob,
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

  const handleSubmitAndSaveClassStudentCard = async () => {
    if (!assignedClass) return;
    setFormError('');
    if (!stuCardDraft.studentName.trim()) {
      setFormError('Student Name is required before submitting.');
      return;
    }
    if (!isValidMobile10(stuCardDraft.phone)) {
      setFormError('Please enter a valid 10-digit mandatory Mobile Number.');
      return;
    }
    if (!isValidOptionalMobile(stuCardDraft.alternatePhone)) {
      setFormError('Alternate Mobile Number must be 10 digits (or leave blank).');
      return;
    }
    if (!isValidOptionalEmail(stuCardDraft.email)) {
      setFormError('Please enter a valid Email ID (or leave blank).');
      return;
    }

    setSavingForm(true);
    try {
      const submittedName = stuCardDraft.studentName.trim();
      const submittedPhone = stuCardDraft.phone.trim();
      const res = await onSubmitStudentCardRequest({
        admissionNo: stuCardDraft.admissionNo,
        studentName: stuCardDraft.studentName,
        fatherName: stuCardDraft.fatherName || 'Guardian',
        dob: stuCardDraft.dob,
        className: assignedClass,
        stream: stuCardDraft.stream,
        rollNo: stuCardDraft.rollNo,
        phone: stuCardDraft.phone,
        alternatePhone: stuCardDraft.alternatePhone,
        email: stuCardDraft.email,
        bloodGroup: stuCardDraft.bloodGroup,
        address: stuCardDraft.address,
        academicYear: stuCardDraft.academicYear,
        photoDataUrl: stuCardDraft.photoDataUrl,
      });
      onTriggerPendingPopup({
        docType: `${assignedClass} Student I-Card (छात्र पहचान पत्र)`,
        applicantName: submittedName,
        referenceNo: res?.record.admissionNo || stuCardDraft.admissionNo,
        mobile: submittedPhone,
        extraNote: `Submitted by Class Teacher: ${loggedInStaff.name}`,
      });
      setSelectedStuCardId('manual');
      setStuCardDraft(createBlankStuCardDraft(admissions.length + 1));
      notifyAction(
        `${assignedClass} student I-Card submitted for Admin approval and form reset.`
      );
    } catch {
      setFormError('Could not submit Student I-Card. Please try again.');
    } finally {
      setSavingForm(false);
    }
  };

  const handleLoadStudentIntoMarksheet = (stu: AdmissionRecord) => {
    setEditingMarksheetId(undefined);
    setMsError('');
    setMsMeta((prev) => ({
      ...prev,
      rollNo: stu.rollNo || '',
      registrationNo: stu.admissionNo,
      studentName: stu.studentName,
      fatherName: stu.fatherName,
      motherName: stu.motherName || '',
      dob: stu.dob || '',
      stream: stu.stream || 'General',
      mobile: stu.phone || '',
      alternateMobile: stu.alternatePhone || '',
      email: stu.email || '',
    }));
    notifyAction(`Loaded ${stu.studentName} (${assignedClass}) into Marksheet Entry.`);
  };

  const handleLoadExistingMarksheet = (ms: MarksheetRecord) => {
    setEditingMarksheetId(ms.id);
    setMsError('');
    setMsMeta({
      rollCode: ms.rollCode,
      rollNo: ms.rollNo,
      registrationNo: ms.registrationNo || '',
      studentName: ms.studentName,
      fatherName: ms.fatherName,
      motherName: ms.motherName || '',
      dob: ms.dob || '',
      stream: ms.stream || 'General',
      examName: ms.examName,
      session: ms.session,
      mobile: ms.mobile || '',
      alternateMobile: ms.alternateMobile || '',
      email: ms.email || '',
    });
    setMsSubjects(ms.subjects);
    notifyAction(`Loaded marksheet of ${ms.studentName} for editing / printing.`);
  };

  const handleSubjectMarkChange = (
    idx: number,
    field: 'name' | 'code' | 'theoryMarks' | 'practicalMarks' | 'maxMarks' | 'passMarks',
    value: string
  ) => {
    setMsSubjects((prev) =>
      prev.map((sub, i) => {
        if (i !== idx) return sub;
        const next = { ...sub };
        if (field === 'name' || field === 'code') {
          next[field] = value;
        } else {
          const num = Math.max(0, Number(value) || 0);
          next[field] = num;
          next.totalMarks = next.theoryMarks + next.practicalMarks;
          next.grade = computeGrade(next.totalMarks, next.maxMarks);
        }
        return next;
      })
    );
  };

  const handleSaveClassMarksheet = async (
    publishNow: boolean,
    submitForAdminApproval = false
  ) => {
    if (!assignedClass) return;
    setMsError('');
    if (!msMeta.rollNo.trim() || !msMeta.studentName.trim() || !msMeta.fatherName.trim()) {
      setMsError('Roll No, Student Name, and Father Name are required.');
      return;
    }
    if (!isValidMobile10(msMeta.mobile)) {
      setMsError('Please enter a valid 10-digit mandatory Mobile Number.');
      return;
    }
    if (!isValidOptionalMobile(msMeta.alternateMobile)) {
      setMsError('Alternate Mobile Number must be 10 digits (or leave blank).');
      return;
    }
    if (!isValidOptionalEmail(msMeta.email)) {
      setMsError('Please enter a valid Email ID (or leave blank).');
      return;
    }

    setMsSaving(true);
    try {
      const submittedMobile = msMeta.mobile.trim();
      const res = await onSaveMarksheet(
        {
          id: editingMarksheetId,
          ...msMeta,
          className: assignedClass,
          subjects: msSubjects,
          ...computedTotals,
          isPublished: submitForAdminApproval ? false : publishNow,
          downloadApproved: submitForAdminApproval ? false : publishNow,
          approvalStatus: submitForAdminApproval
            ? 'Pending'
            : publishNow
            ? 'Approved'
            : 'Pending',
        },
        submitForAdminApproval ? { forcePending: true } : undefined
      );
      if (submitForAdminApproval) {
        onTriggerPendingPopup({
          docType: `${assignedClass} Marksheet (अंकपत्र)`,
          applicantName: res?.marksheet?.studentName || msMeta.studentName.trim(),
          referenceNo: res?.marksheet
            ? `${res.marksheet.rollCode} / ${res.marksheet.rollNo}`
            : `${msMeta.rollCode} / ${msMeta.rollNo}`,
          mobile: submittedMobile,
          extraNote: `Submitted by Class Teacher: ${loggedInStaff.name}`,
        });
        notifyAction(
          `${assignedClass} marksheet submitted for Admin approval and form reset.`
        );
      } else {
        const displayName = res?.marksheet?.studentName || msMeta.studentName.trim();
        notifyAction(
          publishNow
            ? `Published marksheet for ${displayName} (${assignedClass}).`
            : `Saved marksheet draft for ${displayName} (${assignedClass}).`
        );
      }
      setEditingMarksheetId(undefined);
      setMsMeta(createBlankMsMeta(assignedClass));
      setMsSubjects(getDefaultSubjectsForClass(assignedClass));
    } catch {
      setMsError('Could not save marksheet. Please check inputs and try again.');
    } finally {
      setMsSaving(false);
    }
  };

  const handleUploadPhoto = async (
    e: React.ChangeEvent<HTMLInputElement>,
    target: 'adm' | 'card'
  ) => {
    const input = e.currentTarget;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    try {
      const url = await compressImageFile(file, 360, 360, 0.78);
      if (target === 'adm') {
        setAdmDraft((p) => ({ ...p, photoDataUrl: url }));
      } else {
        setStuCardDraft((p) => ({ ...p, photoDataUrl: url }));
      }
    } catch {
      setFormError('Unable to read selected image.');
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      {/* Staff Profile Top Header (no-print) */}
      <div className="no-print bg-white border border-[#E5E0D8] rounded-2xl p-5 sm:p-6 shadow-xs space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <img
              src={loggedInStaff.photoDataUrl || SCHOOL_IMAGES.teacherMale}
              alt={loggedInStaff.name}
              className="w-16 h-16 rounded-xl object-cover border-2 border-[#1E3A8A] bg-[#F5F0E6] shrink-0"
            />
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider rounded bg-[#EFF6FF] text-[#1E3A8A] border border-[#BFDBFE]">
                  Verified Staff Login
                </span>
                {isClassTeacher ? (
                  <span className="px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider rounded bg-[#F0FDF4] text-[#15803D] border border-[#86EFAC]">
                    Class Teacher · {assignedClass}
                  </span>
                ) : (
                  <span className="px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider rounded bg-[#F5F0E6] text-[#57534E] border border-[#D6CEBE]">
                    Faculty Member
                  </span>
                )}
              </div>
              <h1 className="font-display text-xl sm:text-2xl font-bold text-[#1C1917]">
                {loggedInStaff.name}
                {loggedInStaff.nameHi ? ` (${loggedInStaff.nameHi})` : ''}
              </h1>
              <p className="text-xs text-[#57534E] font-mono-tabular">
                Code: {loggedInStaff.staffCode} · PRAN: {loggedInStaff.pranNumber || '—'} · DOJ:{' '}
                {formatAnyDateToDdMmYyyy(loggedInStaff.dateOfJoining, loggedInStaff.joiningYear)} ·{' '}
                {loggedInStaff.designation}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onLogoutStaff}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] rounded-lg hover:bg-[#FEE2E2] self-start md:self-center shrink-0"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Staff Logout</span>
          </button>
        </div>

        {/* Sub-navigation Tabs */}
        <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-[#E5E0D8]">
          <button
            type="button"
            onClick={() => {
              setActiveTab('my-icard');
              setFormError('');
              setMsError('');
            }}
            className={`inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg border transition-colors ${
              activeTab === 'my-icard'
                ? 'bg-[#1E3A8A] text-white border-[#1E3A8A]'
                : 'bg-[#FBF9F5] text-[#1C1917] border-[#D6CEBE] hover:bg-[#F2EDE4]'
            }`}
          >
            <IdCard className="w-3.5 h-3.5" />
            <span>{t('My Staff I-Card (Front & Back)', 'मेरा स्टाफ आई-कार्ड (आगे व पीछे)')}</span>
          </button>

          {isClassTeacher && (
            <>
              <button
                type="button"
                onClick={() => {
                  setActiveTab('class-admissions');
                  setFormError('');
                  setMsError('');
                  setSelectedAdmId('manual');
                  setAdmDraft(createBlankAdmDraft());
                }}
                className={`inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg border transition-colors ${
                  activeTab === 'class-admissions'
                    ? 'bg-[#15803D] text-white border-[#15803D]'
                    : 'bg-[#F0FDF4] text-[#166534] border-[#BBF7D0] hover:bg-[#DCFCE7]'
                }`}
              >
                <FileText className="w-3.5 h-3.5" />
                <span>
                  {assignedClass} {t('Admission Forms', 'नामांकन फॉर्म')} ({classStudents.length})
                </span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setActiveTab('class-icards');
                  setFormError('');
                  setMsError('');
                  setSelectedStuCardId('manual');
                  setStuCardDraft(createBlankStuCardDraft());
                }}
                className={`inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg border transition-colors ${
                  activeTab === 'class-icards'
                    ? 'bg-[#15803D] text-white border-[#15803D]'
                    : 'bg-[#F0FDF4] text-[#166534] border-[#BBF7D0] hover:bg-[#DCFCE7]'
                }`}
              >
                <CreditCard className="w-3.5 h-3.5" />
                <span>
                  {assignedClass} {t('Students I-Cards', 'छात्र पहचान-पत्र')}
                </span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setActiveTab('class-marksheet');
                  setFormError('');
                  setMsError('');
                }}
                className={`inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg border transition-colors ${
                  activeTab === 'class-marksheet'
                    ? 'bg-[#15803D] text-white border-[#15803D]'
                    : 'bg-[#F0FDF4] text-[#166534] border-[#BBF7D0] hover:bg-[#DCFCE7]'
                }`}
              >
                <BookOpenCheck className="w-3.5 h-3.5" />
                <span>
                  {assignedClass} {t('Marksheet Entry & Publish', 'अंकपत्र एंट्री व प्रकाशन')} (
                  {classMarksheets.length})
                </span>
              </button>
            </>
          )}
        </div>

        {!isClassTeacher && (
          <p className="text-xs text-[#57534E] bg-[#FBF9F5] border border-[#E5E0D8] rounded-lg px-3 py-2">
            You can view and download your official Staff I-Card below. Class-level Student
            Admission Forms, Student I-Cards, and Marksheet Entry tools appear automatically when
            Admin assigns a class to your profile.
          </p>
        )}

        {actionBanner && (
          <div className="bg-[#F0FDF4] border border-[#BBF7D0] rounded-lg px-4 py-2 text-xs font-semibold text-[#166534] flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{actionBanner}</span>
          </div>
        )}

        {formError && (
          <div className="bg-[#FEF2F2] border border-[#FECACA] rounded-lg px-4 py-2 text-xs font-semibold text-[#B91C1C]">
            {formError}
          </div>
        )}
      </div>

      {/* ===================================================================== */}
      {/* TAB 1: SELF STAFF I-CARD DOWNLOAD                                     */}
      {/* ===================================================================== */}
      {activeTab === 'my-icard' && (
        <div className="space-y-4">
          <div className="no-print bg-white border border-[#E5E0D8] rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-lg font-bold text-[#1C1917]">
                Official Self Staff Identity Card (स्वयं का स्टाफ पहचान पत्र)
              </h2>
              <p className="text-xs text-[#57534E]">
                Includes Front QR Verification, Principal Signature &amp; Official Stamp, Lanyard
                Ribbon Cut Mark, PRAN, DOJ, Correspondence Address, DEO Buxar Address &amp; Code-128 Barcode.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {renderStaffApprovalBadge(myStaffApprovalStatus)}
              <DocumentExportButtons
                primaryTone="terracotta"
                disabled={myStaffApprovalStatus !== 'Approved'}
                disabledLabel={
                  myStaffApprovalStatus === 'Rejected'
                    ? 'Rejected by Admin'
                    : 'Pending for Admin Approval'
                }
                onDownloadJpg={() =>
                  downloadElementAsJpg(
                    myStaffCardPairRef.current,
                    `staff-icard-${myCardData.staffCode}-${myCardData.name}`
                  )
                }
                onDownloadPdf={() =>
                  downloadElementAsPdf(
                    myStaffCardPairRef.current,
                    `staff-icard-${myCardData.staffCode}-${myCardData.name}`
                  )
                }
                onPrint={() => window.print()}
              />
            </div>
          </div>

          <StaffIdentityCardPair
            card={myCardData}
            settings={settings}
            logoUrl={logoUrl}
            isApproved={myStaffApprovalStatus === 'Approved'}
            cardPairRef={myStaffCardPairRef}
          />
        </div>
      )}

      {/* ===================================================================== */}
      {/* TAB 2: CLASS TEACHER — STUDENTS ADMISSION FORMS                       */}
      {/* ===================================================================== */}
      {activeTab === 'class-admissions' && isClassTeacher && (
        <div className="space-y-6">
          <form
            autoComplete="off"
            onSubmit={(e) => {
              e.preventDefault();
              handleSubmitAndSaveClassAdmission();
            }}
            className="no-print bg-white border border-[#E5E0D8] rounded-xl p-5 space-y-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E5E0D8] pb-3">
              <div>
                <h2 className="font-display text-lg font-bold text-[#1C1917]">
                  {assignedClass} Students — Admission Form Submit &amp; Download
                </h2>
                <p className="text-xs text-[#57534E]">
                  Scoped strictly to {assignedClass}. Submit &amp; save new forms for Admin
                  Approval, or print an existing approved form.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleLoadStudentIntoAdmission('manual')}
                  className="px-3 py-1.5 text-xs font-semibold text-[#9A3412] bg-[#FFF7ED] border border-[#FED7AA] rounded-lg hover:bg-[#FFEDD5]"
                >
                  Clear for Manual / Blank Form
                </button>
                <button
                  type="button"
                  disabled={savingForm}
                  onClick={handleSubmitAndSaveClassAdmission}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#15803D] rounded-lg hover:bg-[#166534] disabled:opacity-60"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>Submit &amp; Save Admission Form</span>
                </button>
                <DocumentExportButtons
                  compact
                  onDownloadJpg={() =>
                    downloadElementAsJpg(
                      classAdmFormRef.current,
                      `admission-form-${admDraft.admissionNo}-${admDraft.studentName || assignedClass}`
                    )
                  }
                  onDownloadPdf={() =>
                    downloadElementAsPdf(
                      classAdmFormRef.current,
                      `admission-form-${admDraft.admissionNo}-${admDraft.studentName || assignedClass}`
                    )
                  }
                  onPrint={() => window.print()}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
              <div className="sm:col-span-2">
                <label className="block font-semibold text-[#44403C] mb-1">
                  Select Student in {assignedClass}
                </label>
                <select
                  value={selectedAdmId}
                  onChange={(e) => handleLoadStudentIntoAdmission(e.target.value)}
                  className="w-full px-3 py-2 border border-[#D6CEBE] rounded-lg bg-white"
                >
                  <option value="manual">
                    -- Manual / Blank Admission Form ({assignedClass}) --
                  </option>
                  {classStudents.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.studentName} · Roll {s.rollNo || 'TBD'} ({s.admissionNo})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-semibold text-[#44403C] mb-1">Class (Assigned)</label>
                <input
                  type="text"
                  readOnly
                  value={assignedClass}
                  className="w-full px-3 py-2 border border-[#D6CEBE] rounded-lg bg-[#F5F0E6] font-semibold text-[#15803D]"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#44403C] mb-1">Admission No</label>
                <input
                  type="text"
                  value={admDraft.admissionNo}
                  onChange={(e) => setAdmDraft({ ...admDraft, admissionNo: e.target.value })}
                  className="w-full px-3 py-2 border border-[#D6CEBE] rounded-lg font-mono-tabular"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#44403C] mb-1">Student Name *</label>
                <input
                  type="text"
                  value={admDraft.studentName}
                  onChange={(e) => setAdmDraft({ ...admDraft, studentName: e.target.value })}
                  placeholder="Enter Student Name"
                  className="w-full px-3 py-2 border border-[#D6CEBE] rounded-lg"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#44403C] mb-1">Father&apos;s Name *</label>
                <input
                  type="text"
                  value={admDraft.fatherName}
                  onChange={(e) => setAdmDraft({ ...admDraft, fatherName: e.target.value })}
                  className="w-full px-3 py-2 border border-[#D6CEBE] rounded-lg"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#44403C] mb-1">Mother&apos;s Name</label>
                <input
                  type="text"
                  value={admDraft.motherName}
                  onChange={(e) => setAdmDraft({ ...admDraft, motherName: e.target.value })}
                  className="w-full px-3 py-2 border border-[#D6CEBE] rounded-lg"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#44403C] mb-1">
                  Mobile Number *
                </label>
                <input
                  type="tel"
                  value={admDraft.phone}
                  onChange={(e) => setAdmDraft({ ...admDraft, phone: e.target.value })}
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
                  value={admDraft.alternatePhone}
                  onChange={(e) => setAdmDraft({ ...admDraft, alternatePhone: e.target.value })}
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
                  value={admDraft.email}
                  onChange={(e) => setAdmDraft({ ...admDraft, email: e.target.value })}
                  placeholder="Optional email ID"
                  className="w-full px-3 py-2 border border-[#D6CEBE] rounded-lg"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#44403C] mb-1">Blood Group</label>
                <BloodGroupField
                  value={admDraft.bloodGroup}
                  onChange={(next) => setAdmDraft({ ...admDraft, bloodGroup: next })}
                  className="w-full px-3 py-2 border border-[#D6CEBE] rounded-lg bg-white"
                />
              </div>
            </div>
          </form>

          {/* Printable Official Admission Form */}
          <div
            ref={classAdmFormRef}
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
                  Government of Bihar · Department of Education · UDISE {settings.udiseCode}
                </p>
                <h2 className="font-display text-xl font-bold text-[#1C1917]">
                  {settings.schoolNameEn}
                </h2>
                <p className="text-sm font-semibold text-[#1E3A8A]">{settings.schoolNameHi}</p>
                <p className="text-xs font-bold uppercase tracking-wider text-[#1C1917]">
                  Official Student Admission Form · {assignedClass} · Session {admDraft.academicYear}
                </p>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-6 items-start">
              <div className="w-28 h-32 border border-[#D6CEBE] rounded-lg overflow-hidden bg-[#F5F0E6] shrink-0">
                {admDraft.photoDataUrl && (
                  <img
                    src={admDraft.photoDataUrl}
                    alt={admDraft.studentName || 'Student Photo'}
                    className="w-full h-full object-cover"
                  />
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3 flex-1 text-xs">
                <div className="border-b border-dashed border-[#D6CEBE] pb-1.5">
                  <span className="text-[#78716C]">Admission No: </span>
                  <span className="font-bold font-mono-tabular text-[#1C1917]">
                    {admDraft.admissionNo}
                  </span>
                </div>
                <div className="border-b border-dashed border-[#D6CEBE] pb-1.5">
                  <span className="text-[#78716C]">Class &amp; Roll No: </span>
                  <span className="font-bold text-[#1C1917]">
                    {assignedClass} ({admDraft.stream}) · Roll {admDraft.rollNo || '____'}
                  </span>
                </div>
                <div className="border-b border-dashed border-[#D6CEBE] pb-1.5">
                  <span className="text-[#78716C]">Student Name: </span>
                  <span className="font-semibold text-[#1C1917]">
                    {admDraft.studentName || '_______________________'}
                  </span>
                </div>
                <div className="border-b border-dashed border-[#D6CEBE] pb-1.5">
                  <span className="text-[#78716C]">Date of Birth &amp; Gender: </span>
                  <span className="font-mono-tabular text-[#1C1917]">
                    {admDraft.dob || '____-__-__'} · {admDraft.gender}
                  </span>
                </div>
                <div className="border-b border-dashed border-[#D6CEBE] pb-1.5">
                  <span className="text-[#78716C]">Father&apos;s Name: </span>
                  <span className="text-[#1C1917]">
                    {admDraft.fatherName || '_______________________'}
                  </span>
                </div>
                <div className="border-b border-dashed border-[#D6CEBE] pb-1.5">
                  <span className="text-[#78716C]">Mother&apos;s Name: </span>
                  <span className="text-[#1C1917]">
                    {admDraft.motherName || '_______________________'}
                  </span>
                </div>
                <div className="border-b border-dashed border-[#D6CEBE] pb-1.5">
                  <span className="text-[#78716C]">Mobile Number: </span>
                  <span className="font-mono-tabular text-[#1C1917]">
                    {admDraft.phone || '________________'}
                  </span>
                </div>
                <div className="border-b border-dashed border-[#D6CEBE] pb-1.5">
                  <span className="text-[#78716C]">Category / Blood Group: </span>
                  <span className="text-[#1C1917]">
                    {admDraft.category} / {admDraft.bloodGroup?.trim() || '—'}
                  </span>
                </div>
                <div className="sm:col-span-2 border-b border-dashed border-[#D6CEBE] pb-1.5">
                  <span className="text-[#78716C]">Permanent Address: </span>
                  <span className="text-[#1C1917]">{admDraft.address}</span>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-start justify-between gap-4 pt-5 border-t border-[#E5E0D8] text-xs text-[#57534E]">
              <ClassTeacherSignBlock
                settings={settings}
                variant="form"
                nameOverride={loggedInStaff.name}
                roleLabel={`Class Teacher (${assignedClass}) Signature`}
              />
              <DocumentQrBlock
                payload={buildAdmissionFormQrPayload(
                  { ...admDraft, className: assignedClass },
                  settings,
                  {
                    docTitle: 'VERIFIED BIHAR GOVT SCHOOL ADMISSION FORM',
                    approvalStatus: 'Approved',
                    classTeacherNameOverride: loggedInStaff.name,
                  }
                )}
                sizePx={68}
                label="Scan · Verify"
                alt={`QR Verification Code for Admission Form ${admDraft.admissionNo}`}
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
              payload={buildAdmissionFormQrPayload(
                { ...admDraft, className: assignedClass },
                settings,
                {
                  docTitle: 'VERIFIED BIHAR GOVT SCHOOL ADMISSION FORM',
                  approvalStatus: 'Approved',
                  classTeacherNameOverride: loggedInStaff.name,
                }
              )}
              title="Class Teacher Admission Form Verification QR Embedded"
            />
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* TAB 3: CLASS TEACHER — STUDENTS I-CARDS DOWNLOAD                      */}
      {/* ===================================================================== */}
      {activeTab === 'class-icards' && isClassTeacher && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <form
            autoComplete="off"
            onSubmit={(e) => {
              e.preventDefault();
              handleSubmitAndSaveClassStudentCard();
            }}
            className="no-print lg:col-span-6 bg-white border border-[#E5E0D8] rounded-xl p-6 space-y-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5E0D8] pb-3">
              <div>
                <h2 className="font-display text-xl font-bold text-[#1C1917]">
                  {assignedClass} Students I-Card Submit &amp; Download
                </h2>
                <p className="text-xs text-[#57534E]">
                  Generate, submit for Admin Approval, and download I-Cards for {assignedClass}.
                </p>
              </div>
              <button
                type="button"
                onClick={() => handleLoadStudentIntoCard('manual')}
                className="text-xs font-semibold text-[#9A3412] hover:underline"
              >
                Clear for Manual Name
              </button>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#44403C] mb-1">
                Select Student from {assignedClass}
              </label>
              <select
                value={selectedStuCardId}
                onChange={(e) => handleLoadStudentIntoCard(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-[#D6CEBE] rounded-lg bg-white"
              >
                <option value="manual">-- Manual Entry ({assignedClass}) --</option>
                {classStudents.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.studentName} · Roll {a.rollNo || 'TBD'} ({a.admissionNo})
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-[#E5E0D8]">
              <div>
                <label className="block text-xs font-semibold text-[#44403C] mb-1">
                  Student Name *
                </label>
                <input
                  type="text"
                  value={stuCardDraft.studentName}
                  onChange={(e) =>
                    setStuCardDraft({ ...stuCardDraft, studentName: e.target.value })
                  }
                  className="w-full px-3 py-2 text-sm border border-[#D6CEBE] rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#44403C] mb-1">
                  Father&apos;s Name
                </label>
                <input
                  type="text"
                  value={stuCardDraft.fatherName}
                  onChange={(e) =>
                    setStuCardDraft({ ...stuCardDraft, fatherName: e.target.value })
                  }
                  className="w-full px-3 py-2 text-sm border border-[#D6CEBE] rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#44403C] mb-1">
                  Assigned Class (Locked)
                </label>
                <input
                  type="text"
                  readOnly
                  value={assignedClass}
                  className="w-full px-3 py-2 text-sm border border-[#D6CEBE] rounded-lg bg-[#F5F0E6] font-semibold text-[#15803D]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#44403C] mb-1">Roll No</label>
                <input
                  type="text"
                  value={stuCardDraft.rollNo}
                  onChange={(e) => setStuCardDraft({ ...stuCardDraft, rollNo: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-[#D6CEBE] rounded-lg font-mono-tabular"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#44403C] mb-1">
                  Admission No
                </label>
                <input
                  type="text"
                  value={stuCardDraft.admissionNo}
                  onChange={(e) =>
                    setStuCardDraft({ ...stuCardDraft, admissionNo: e.target.value })
                  }
                  className="w-full px-3 py-2 text-sm border border-[#D6CEBE] rounded-lg font-mono-tabular"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#44403C] mb-1">
                  Date of Birth
                </label>
                <input
                  type="text"
                  value={stuCardDraft.dob}
                  onChange={(e) => setStuCardDraft({ ...stuCardDraft, dob: e.target.value })}
                  placeholder="DD/MM/YYYY"
                  className="w-full px-3 py-2 text-sm border border-[#D6CEBE] rounded-lg font-mono-tabular"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#44403C] mb-1">
                  Blood Group
                </label>
                <BloodGroupField
                  value={stuCardDraft.bloodGroup}
                  onChange={(next) => setStuCardDraft({ ...stuCardDraft, bloodGroup: next })}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#44403C] mb-1">
                  Mobile Number *
                </label>
                <input
                  type="tel"
                  value={stuCardDraft.phone}
                  onChange={(e) => setStuCardDraft({ ...stuCardDraft, phone: e.target.value })}
                  placeholder="10-digit mandatory mobile"
                  className="w-full px-3 py-2 text-sm border border-[#D6CEBE] rounded-lg font-mono-tabular"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#44403C] mb-1">
                  Alternate Mobile (Optional)
                </label>
                <input
                  type="tel"
                  value={stuCardDraft.alternatePhone}
                  onChange={(e) =>
                    setStuCardDraft({ ...stuCardDraft, alternatePhone: e.target.value })
                  }
                  placeholder="Optional 10-digit mobile"
                  className="w-full px-3 py-2 text-sm border border-[#D6CEBE] rounded-lg font-mono-tabular"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#44403C] mb-1">
                  Email ID (Optional)
                </label>
                <input
                  type="email"
                  value={stuCardDraft.email}
                  onChange={(e) => setStuCardDraft({ ...stuCardDraft, email: e.target.value })}
                  placeholder="Optional email ID"
                  className="w-full px-3 py-2 text-sm border border-[#D6CEBE] rounded-lg"
                />
              </div>
              <div className="sm:col-span-2 flex flex-wrap items-center justify-between gap-2 pt-2">
                <label className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-[#1C1917] bg-[#FBF9F5] border border-[#D6CEBE] rounded-lg cursor-pointer hover:bg-[#F2EDE4]">
                  <Upload className="w-4 h-4" />
                  <span>Change Photo</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => handleUploadPhoto(e, 'card')}
                    className="hidden"
                  />
                </label>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={savingForm}
                    onClick={handleSubmitAndSaveClassStudentCard}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#15803D] rounded-lg hover:bg-[#166534] disabled:opacity-60"
                  >
                    <Save className="w-4 h-4" />
                    <span>Submit &amp; Save I-Card</span>
                  </button>
                  <DocumentExportButtons
                    compact
                    onDownloadJpg={() =>
                      downloadElementAsJpg(
                        classStuCardRef.current,
                        `student-icard-${stuCardDraft.admissionNo}-${stuCardDraft.studentName || assignedClass}`
                      )
                    }
                    onDownloadPdf={() =>
                      downloadElementAsPdf(
                        classStuCardRef.current,
                        `student-icard-${stuCardDraft.admissionNo}-${stuCardDraft.studentName || assignedClass}`
                      )
                    }
                    onPrint={() => window.print()}
                  />
                </div>
              </div>
            </div>
          </form>

          {/* Printable Student I-Card Preview */}
          <div className="lg:col-span-6 flex justify-center">
            <StudentIdentityCard
              student={{ ...stuCardDraft, className: assignedClass }}
              settings={settings}
              logoUrl={logoUrl}
              cardRef={classStuCardRef}
              approvalStatus="Approved"
              classTeacherNameOverride={loggedInStaff.name}
              classTeacherRoleLabel={`Class Teacher (${assignedClass})`}
              showQrInspector
            />
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* TAB 4: CLASS TEACHER — MARKSHEET MARK ENTRY, PUBLISH & DOWNLOAD       */}
      {/* ===================================================================== */}
      {activeTab === 'class-marksheet' && isClassTeacher && (
        <div className="space-y-8">
          <form
            autoComplete="off"
            onSubmit={(e) => {
              e.preventDefault();
              handleSaveClassMarksheet(false, true);
            }}
            className="no-print bg-white border border-[#E5E0D8] rounded-xl p-6 space-y-5"
          >
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E5E0D8] pb-4">
              <div>
                <h2 className="font-display text-xl font-bold text-[#1C1917]">
                  {assignedClass} Marksheet Entry, Publish &amp; Download (अंक प्रविष्टि एवं प्रकाशन)
                </h2>
                <p className="text-xs text-[#57534E]">
                  Enter or update subject marks for {assignedClass} students, submit for Admin
                  Approval or publish results online, and download official statement of marks.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {classStudents.map((stu) => (
                  <button
                    key={stu.id}
                    type="button"
                    onClick={() => handleLoadStudentIntoMarksheet(stu)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-[#15803D] bg-[#F0FDF4] border border-[#BBF7D0] rounded-lg hover:bg-[#DCFCE7]"
                  >
                    <Users className="w-3 h-3" />
                    <span>Load {stu.studentName}</span>
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => {
                    setEditingMarksheetId(undefined);
                    setMsError('');
                    setMsMeta((prev) => ({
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
                  }}
                  className="px-3 py-1.5 text-xs font-semibold text-[#9A3412] bg-[#FFF7ED] border border-[#FED7AA] rounded-lg hover:bg-[#FFEDD5]"
                >
                  Clear for Manual Student
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div>
                <label className="block text-xs font-semibold text-[#44403C] mb-1">
                  Class (Assigned)
                </label>
                <input
                  type="text"
                  readOnly
                  value={assignedClass}
                  className="w-full px-3 py-2 text-sm border border-[#D6CEBE] rounded-lg bg-[#F5F0E6] font-semibold text-[#15803D]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#44403C] mb-1">Roll Code</label>
                <input
                  type="text"
                  value={msMeta.rollCode}
                  onChange={(e) => setMsMeta({ ...msMeta, rollCode: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-[#D6CEBE] rounded-lg font-mono-tabular"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#44403C] mb-1">Roll No *</label>
                <input
                  type="text"
                  value={msMeta.rollNo}
                  onChange={(e) => setMsMeta({ ...msMeta, rollNo: e.target.value })}
                  placeholder="e.g. 260091"
                  className="w-full px-3 py-2 text-sm border border-[#D6CEBE] rounded-lg font-mono-tabular"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#44403C] mb-1">Exam Name *</label>
                <input
                  type="text"
                  value={msMeta.examName}
                  onChange={(e) => setMsMeta({ ...msMeta, examName: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-[#D6CEBE] rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#44403C] mb-1">
                  Student Name *
                </label>
                <input
                  type="text"
                  value={msMeta.studentName}
                  onChange={(e) => setMsMeta({ ...msMeta, studentName: e.target.value })}
                  placeholder="Full Student Name"
                  className="w-full px-3 py-2 text-sm border border-[#D6CEBE] rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#44403C] mb-1">
                  Father&apos;s Name *
                </label>
                <input
                  type="text"
                  value={msMeta.fatherName}
                  onChange={(e) => setMsMeta({ ...msMeta, fatherName: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-[#D6CEBE] rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#44403C] mb-1">
                  Mother&apos;s Name
                </label>
                <input
                  type="text"
                  value={msMeta.motherName}
                  onChange={(e) => setMsMeta({ ...msMeta, motherName: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-[#D6CEBE] rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#44403C] mb-1">
                  Mobile Number *
                </label>
                <input
                  type="tel"
                  required
                  value={msMeta.mobile}
                  onChange={(e) => setMsMeta({ ...msMeta, mobile: e.target.value })}
                  placeholder="10-digit mandatory mobile"
                  className="w-full px-3 py-2 text-sm border border-[#D6CEBE] rounded-lg font-mono-tabular"
                />
              </div>
            </div>

            {/* Subject Marks Entry Table */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-[#1C1917]">
                  Subject-Wise Mark Entry ({assignedClass})
                </h3>
                <button
                  type="button"
                  onClick={() =>
                    setMsSubjects((prev) => [
                      ...prev,
                      {
                        name: 'Additional Subject',
                        code: '199',
                        maxMarks: 100,
                        passMarks: 30,
                        theoryMarks: 70,
                        practicalMarks: 0,
                        totalMarks: 70,
                        grade: 'A',
                      },
                    ])
                  }
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#1E3A8A] hover:underline"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Subject</span>
                </button>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="border-b border-[#E5E0D8] text-xs uppercase text-[#78716C]">
                      <th className="py-2 pr-2">Code</th>
                      <th className="py-2 pr-2">Subject</th>
                      <th className="py-2 pr-2">Max</th>
                      <th className="py-2 pr-2">Pass</th>
                      <th className="py-2 pr-2">Theory</th>
                      <th className="py-2 pr-2">Practical</th>
                      <th className="py-2 pr-2">Total</th>
                      <th className="py-2"></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E5E0D8]">
                    {msSubjects.map((sub, idx) => (
                      <tr key={idx}>
                        <td className="py-2 pr-2 w-20">
                          <input
                            type="text"
                            value={sub.code}
                            onChange={(e) => handleSubjectMarkChange(idx, 'code', e.target.value)}
                            className="w-full px-2 py-1 text-xs border border-[#D6CEBE] rounded font-mono-tabular"
                          />
                        </td>
                        <td className="py-2 pr-2">
                          <input
                            type="text"
                            value={sub.name}
                            onChange={(e) => handleSubjectMarkChange(idx, 'name', e.target.value)}
                            className="w-full px-2 py-1 text-xs border border-[#D6CEBE] rounded"
                          />
                        </td>
                        <td className="py-2 pr-2 w-16">
                          <input
                            type="number"
                            value={sub.maxMarks}
                            onChange={(e) =>
                              handleSubjectMarkChange(idx, 'maxMarks', e.target.value)
                            }
                            className="w-full px-2 py-1 text-xs border border-[#D6CEBE] rounded font-mono-tabular"
                          />
                        </td>
                        <td className="py-2 pr-2 w-16">
                          <input
                            type="number"
                            value={sub.passMarks}
                            onChange={(e) =>
                              handleSubjectMarkChange(idx, 'passMarks', e.target.value)
                            }
                            className="w-full px-2 py-1 text-xs border border-[#D6CEBE] rounded font-mono-tabular"
                          />
                        </td>
                        <td className="py-2 pr-2 w-20">
                          <input
                            type="number"
                            value={sub.theoryMarks}
                            onChange={(e) =>
                              handleSubjectMarkChange(idx, 'theoryMarks', e.target.value)
                            }
                            className="w-full px-2 py-1 text-xs border border-[#D6CEBE] rounded font-mono-tabular"
                          />
                        </td>
                        <td className="py-2 pr-2 w-20">
                          <input
                            type="number"
                            value={sub.practicalMarks}
                            onChange={(e) =>
                              handleSubjectMarkChange(idx, 'practicalMarks', e.target.value)
                            }
                            className="w-full px-2 py-1 text-xs border border-[#D6CEBE] rounded font-mono-tabular"
                          />
                        </td>
                        <td className="py-2 pr-2 font-mono-tabular font-bold text-[#1C1917]">
                          {sub.totalMarks} ({sub.grade})
                        </td>
                        <td className="py-2 text-right">
                          {msSubjects.length > 1 && (
                            <button
                              type="button"
                              onClick={() =>
                                setMsSubjects((prev) => prev.filter((_, i) => i !== idx))
                              }
                              className="p-1 text-[#B91C1C] hover:bg-[#FEF2F2] rounded"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {msError && (
              <div className="px-4 py-2.5 rounded-lg bg-[#FEF2F2] border border-[#FECACA] text-xs font-semibold text-[#B91C1C]">
                {msError}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[#E5E0D8]">
              <div className="text-sm font-mono-tabular text-[#1C1917]">
                Total:{' '}
                <strong>
                  {computedTotals.totalObtained}/{computedTotals.totalMax}
                </strong>{' '}
                · <strong>{computedTotals.percentage}%</strong> ·{' '}
                <strong>{computedTotals.division}</strong> ({computedTotals.resultStatus})
              </div>
              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  disabled={msSaving}
                  onClick={() => handleSaveClassMarksheet(false, true)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#B45309] rounded-lg hover:bg-[#92400E] disabled:opacity-60"
                >
                  <Save className="w-4 h-4" />
                  <span>Submit &amp; Save for Admin Approval</span>
                </button>
                <button
                  type="button"
                  disabled={msSaving}
                  onClick={() => handleSaveClassMarksheet(false, false)}
                  className="px-4 py-2 text-xs font-semibold text-[#1C1917] border border-[#D6CEBE] rounded-lg hover:bg-[#F5F0E6]"
                >
                  Save Draft
                </button>
                <button
                  type="button"
                  disabled={msSaving}
                  onClick={() => handleSaveClassMarksheet(true, false)}
                  className="inline-flex items-center gap-1.5 px-5 py-2 text-xs font-semibold text-white bg-[#15803D] rounded-lg hover:bg-[#166534]"
                >
                  <Globe className="w-4 h-4" />
                  <span>Save &amp; Publish Marksheet</span>
                </button>
                <DocumentExportButtons
                  compact
                  onDownloadJpg={() =>
                    downloadElementAsJpg(
                      classMarksheetRef.current,
                      `marksheet-${msMeta.rollNo || 'roll'}-${msMeta.studentName || assignedClass}`
                    )
                  }
                  onDownloadPdf={() =>
                    downloadElementAsPdf(
                      classMarksheetRef.current,
                      `marksheet-${msMeta.rollNo || 'roll'}-${msMeta.studentName || assignedClass}`
                    )
                  }
                  onPrint={() => window.print()}
                />
              </div>
            </div>
          </form>

          {/* Class Marksheets Registry */}
          <div className="no-print bg-white border border-[#E5E0D8] rounded-xl p-6 space-y-4">
            <h3 className="font-display text-lg font-bold text-[#1C1917]">
              {assignedClass} Marksheets Registry ({classMarksheets.length})
            </h3>
            {classMarksheets.length === 0 ? (
              <p className="text-xs text-[#57534E]">
                No marksheets created yet for {assignedClass}. Enter marks above to save and publish.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="border-b border-[#E5E0D8] text-xs uppercase text-[#78716C]">
                      <th className="py-2 pr-3">Roll No</th>
                      <th className="py-2 pr-3">Student</th>
                      <th className="py-2 pr-3">Marks</th>
                      <th className="py-2 pr-3">Approval &amp; Status</th>
                      <th className="py-2 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E5E0D8]">
                    {classMarksheets.map((m) => {
                      const status = resolveApprovalStatus(
                        m.approvalStatus,
                        m.downloadApproved ?? m.isPublished
                      );
                      return (
                        <tr key={m.id}>
                          <td className="py-2.5 pr-3 font-mono-tabular font-semibold">{m.rollNo}</td>
                          <td className="py-2.5 pr-3 font-medium">{m.studentName}</td>
                          <td className="py-2.5 pr-3 font-mono-tabular">
                            {m.totalObtained}/{m.totalMax} ({m.percentage}% · {m.resultStatus})
                          </td>
                          <td className="py-2.5 pr-3 text-xs font-semibold">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className={m.isPublished ? 'text-[#15803D]' : 'text-[#B45309]'}>
                                {m.isPublished ? 'Published Online ✓' : 'Draft'}
                              </span>
                              {renderStaffApprovalBadge(status)}
                            </div>
                          </td>
                          <td className="py-2.5 text-right space-x-3 whitespace-nowrap text-xs">
                            <button
                              type="button"
                              onClick={() => handleLoadExistingMarksheet(m)}
                              className="font-semibold text-[#1E3A8A] hover:underline"
                            >
                              Edit Marks / Preview
                            </button>
                            <button
                              type="button"
                              onClick={() => onTogglePublishMarksheet(m.id, !m.isPublished)}
                              className="font-semibold text-[#15803D] hover:underline"
                            >
                              {m.isPublished ? 'Unpublish' : 'Publish'}
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                handleLoadExistingMarksheet(m);
                                setTimeout(() => {
                                  downloadElementAsJpg(
                                    classMarksheetRef.current,
                                    `marksheet-${m.rollNo}-${m.studentName}`
                                  );
                                }, 120);
                              }}
                              className="font-semibold text-[#B45309] hover:underline"
                            >
                              JPG
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                handleLoadExistingMarksheet(m);
                                setTimeout(() => {
                                  downloadElementAsPdf(
                                    classMarksheetRef.current,
                                    `marksheet-${m.rollNo}-${m.studentName}`
                                  );
                                }, 120);
                              }}
                              className="font-semibold text-[#9A3412] hover:underline"
                            >
                              PDF
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Printable Live Statement of Marks */}
          <div
            ref={classMarksheetRef}
            className="print-only-area bg-white border-2 border-[#1C1917] rounded-xl p-6 sm:p-8 space-y-6"
          >
            <div className="flex flex-col sm:flex-row items-center gap-4 border-b-2 border-[#1C1917] pb-4">
              <SchoolLogoEmblem
                src={logoUrl}
                alt={`${settings.schoolNameEn} Logo`}
                variant="marksheet"
              />
              <div className="flex-1 text-center space-y-1">
                <p className="text-xs uppercase tracking-widest text-[#9A3412] font-semibold">
                  Department of Education · Government of Bihar · BSEB Code {msMeta.rollCode}
                </p>
                <h3 className="font-display text-xl sm:text-2xl font-bold text-[#1C1917]">
                  {settings.schoolNameEn}
                </h3>
                <p className="text-base font-semibold text-[#1E3A8A]">{settings.schoolNameHi}</p>
                <p className="text-sm font-bold uppercase tracking-wider text-[#1C1917] pt-1">
                  Statement of Marks · {msMeta.examName} ({msMeta.session})
                </p>
              </div>
              <div className="shrink-0 flex flex-col items-center gap-1 font-mono-tabular text-[10px] text-[#57534E]">
                <DocumentQrBlock
                  payload={buildMarksheetQrPayload(
                    {
                      ...msMeta,
                      className: assignedClass,
                      subjects: msSubjects,
                      ...computedTotals,
                      isPublished: true,
                    },
                    settings,
                    loggedInStaff.name
                  )}
                  sizePx={68}
                  label="Scan · Verify"
                  alt={`QR Verification Code for Marksheet ${msMeta.rollNo}`}
                  borderColor="#1C1917"
                  accentColor="#1E3A8A"
                />
                <p className="font-semibold text-[#1C1917]">UDISE: {settings.udiseCode}</p>
              </div>
            </div>

            <dl className="grid grid-cols-1 sm:grid-cols-3 gap-x-6 gap-y-3 text-sm border-b border-[#E5E0D8] pb-4">
              <div>
                <dt className="text-xs text-[#78716C]">Student Name</dt>
                <dd className="font-bold text-[#1C1917]">
                  {msMeta.studentName || '____________________'}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-[#78716C]">Roll Code / Roll No</dt>
                <dd className="font-bold font-mono-tabular text-[#1E3A8A]">
                  {msMeta.rollCode} / {msMeta.rollNo || '____'}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-[#78716C]">Class &amp; Stream</dt>
                <dd className="font-semibold text-[#1C1917]">
                  {assignedClass} ({msMeta.stream})
                </dd>
              </div>
              <div>
                <dt className="text-xs text-[#78716C]">Father&apos;s Name</dt>
                <dd className="text-[#1C1917]">{msMeta.fatherName || '—'}</dd>
              </div>
              <div>
                <dt className="text-xs text-[#78716C]">Mother&apos;s Name</dt>
                <dd className="text-[#1C1917]">{msMeta.motherName || '—'}</dd>
              </div>
              <div>
                <dt className="text-xs text-[#78716C]">Registration No</dt>
                <dd className="font-mono-tabular text-[#1C1917]">
                  {msMeta.registrationNo || '—'}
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
                  {msSubjects.map((sub, i) => (
                    <tr key={i}>
                      <td className="py-2.5 pr-3 text-xs text-[#57534E]">{sub.code}</td>
                      <td className="py-2.5 pr-3 font-sans font-medium text-[#1C1917]">{sub.name}</td>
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
                  {computedTotals.totalObtained} / {computedTotals.totalMax}
                </p>
              </div>
              <div>
                <p className="text-xs text-[#78716C]">Percentage</p>
                <p className="text-lg font-bold font-mono-tabular text-[#1E3A8A]">
                  {computedTotals.percentage}%
                </p>
              </div>
              <div>
                <p className="text-xs text-[#78716C]">Division</p>
                <p className="text-base font-bold text-[#1C1917]">{computedTotals.division}</p>
              </div>
              <div>
                <p className="text-xs text-[#78716C]">Final Result</p>
                <p
                  className={`text-base font-bold ${
                    computedTotals.resultStatus === 'PASS' ? 'text-[#15803D]' : 'text-[#B91C1C]'
                  }`}
                >
                  {computedTotals.resultStatus}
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
                  nameOverride={loggedInStaff.name}
                  roleLabel={`Class Teacher (${assignedClass}) Signature`}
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
          <DocumentQrInspector
            payload={buildMarksheetQrPayload(
              {
                ...msMeta,
                className: assignedClass,
                subjects: msSubjects,
                ...computedTotals,
                isPublished: true,
              },
              settings,
              loggedInStaff.name
            )}
            title="Class Marksheet Verification QR Embedded (All Subjects, Marks & Student Details)"
          />
        </div>
      )}
    </div>
  );
};

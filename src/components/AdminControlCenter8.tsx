import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Award,
  Ban,
  Calendar,
  CheckCircle2,
  Clock,
  Cloud,
  CreditCard,
  Download,
  Edit3,
  FileText,
  GraduationCap,
  Image as ImageIcon,
  ImagePlus,
  KeyRound,
  Library,
  Newspaper,
  Phone,
  Plus,
  RefreshCw,
  RotateCcw,
  Save,
  ShieldCheck,
  Stamp,
  Trash2,
  Upload,
  Users,
  X,
} from 'lucide-react';
import {
  AdmissionRecord,
  AppreciationCertificate,
  ApprovalStatus,
  AuthorityLevel,
  ExamSchedule,
  HolidayEntry,
  LeadershipProfile,
  MarksheetRecord,
  NoticeCategory,
  OccasionCategory,
  OccasionPhoto,
  PortalSection,
  RegisteredMobileUser,
  SchoolNotice,
  SchoolSettings,
  StaffMember,
  SyllabusEntry,
  TeacherType,
} from '../types';
import {
  BloodGroupField,
  CadreTypeField,
  StaffDesignationField,
} from './BloodGroupAndCadreFields';
import {
  AdminIcardQuickEditModal,
  AdminIcardQuickEditTarget,
} from './AdminIcardQuickEditModal';
import { BulkIcardDownloadPanel } from './BulkIcardDownloadPanel';
import { compressImageFile, compressSignatureFile } from '../utils/imageCompress';
import {
  extractYearFromDdMmYyyy,
  formatAnyDateToDdMmYyyy,
  formatDateInputDdMmYyyy,
  formatDdMmYyyyToIsoIfValid,
  formatFlexibleDateInputDdMmYyyy,
  formatIsoToDdMmYyyyIfPresent,
  isValidDateDdMmYyyy,
  isValidMobile10,
  isValidOptionalEmail,
  isValidOptionalMobile,
} from '../utils/formValidation';
import {
  DEFAULT_PRINCIPAL_NAME,
  DEFAULT_PRINCIPAL_SIGNATURE_URL,
  DEFAULT_PRINCIPAL_STAMP_URL,
  SCHOOL_IMAGES,
} from '../data/vidyalayaData2';
import { resolveApprovalStatus } from '../hooks/useVidyalayaDataStore9';
import {
  InkDarkenImg,
  PrincipalSignatureImg,
  PrincipalStampImg,
  REMOVED_ASSET_SENTINEL,
  resolvePrincipalName,
  resolvePrincipalSignatureUrl,
  resolvePrincipalStampUrl,
} from './PrincipalSignStampBlock';
import { SubmitFingerTap } from './SubmitFingerTap';
import { LibrarianAccount, LibrarianAccountStatus } from '../types/library';
import { AdminLibrariansTab } from './AdminLibrariansTab';
import { AdminClassActivationTab } from './AdminClassActivationTab';
import { AdminCredentialsResetTab } from './AdminCredentialsResetTab';

export type AdminCmsTab =
  | 'approvals-mobiles'
  | 'cloud-sync'
  | 'bulk-icards'
  | 'signatures'
  | 'staff'
  | 'leadership'
  | 'students'
  | 'occasions'
  | 'notices'
  | 'calendar-settings'
  | 'certs-exams'
  | 'librarians'
  | 'class-activation'
  | 'credentials-reset';

export type ApprovalCategoryFilter =
  | 'all'
  | 'admission-student-id'
  | 'staff-id'
  | 'certificate'
  | 'marksheet'
  | 'exam-schedule';

export type ApprovalStatusFilter = 'all' | ApprovalStatus;

const CLASS_OPTIONS = [
  'Class 6',
  'Class 7',
  'Class 8',
  'Class 9',
  'Class 10',
  'Class 11',
  'Class 12',
];

interface AdminControlCenterProps {
  isOpen: boolean;
  onClose: () => void;
  initialTab?: AdminCmsTab;
  initialApprovalCategoryFilter?: ApprovalCategoryFilter;
  initialApprovalStatusFilter?: ApprovalStatusFilter;
  adminSessionId: string | null;
  hasFirestoreAdmin: boolean;
  adminGoogleEmail: string | null;
  pendingCloudCount: number;
  lastCloudSyncAt: number | null;
  authErrorInfo: { code: string; domain?: string; message: string } | null;
  onGoogleLogin: () => Promise<{
    success: boolean;
    error?: string;
    errorCode?: string;
    unauthorizedDomain?: string;
  }>;
  onSyncAllToCloud: (options?: {
    includeVisibleRecords?: boolean;
  }) => Promise<{ success: boolean; syncedCount: number; error?: string }>;
  onRefreshFromCloud: () => Promise<{ success: boolean; error?: string }>;
  onExportSnapshot: () => string;
  onImportSnapshot: (rawJson: string) => Promise<{
    success: boolean;
    syncedToCloud?: boolean;
    count?: number;
    error?: string;
  }>;
  settings: SchoolSettings;
  logoUrl: string;
  staffList: StaffMember[];
  leadershipList: LeadershipProfile[];
  admissions: AdmissionRecord[];
  occasions: OccasionPhoto[];
  notices: SchoolNotice[];
  holidays: HolidayEntry[];
  syllabusList: SyllabusEntry[];
  examSchedules: ExamSchedule[];
  marksheets: MarksheetRecord[];
  certificates: AppreciationCertificate[];
  registeredMobiles: RegisteredMobileUser[];
  onOpenLogoManager: (tab?: 'school' | 'staff-icard') => void;
  onNavigate: (section: PortalSection) => void;
  // Mobiles
  onSaveRegisteredMobile: (
    entry: Omit<RegisteredMobileUser, 'id'> & { id?: string }
  ) => Promise<unknown>;
  onDeleteRegisteredMobile: (id: string, mobile?: string) => Promise<unknown>;
  // Staff & Class Teacher
  onRegisterStaff: (
    member: Omit<StaffMember, 'id' | 'isActive'>
  ) => Promise<{ savedToCloud: boolean; member: StaffMember } | undefined>;
  onUpdateStaff: (member: StaffMember) => Promise<unknown>;
  onAssignClassTeacher: (staffId: string, assignedClass: string) => Promise<unknown>;
  onSetStaffPassword: (
    staffId: string,
    password: string,
    reset?: boolean
  ) => Promise<{ success: boolean; error?: string }>;
  onSetStaffApproval: (id: string, nextStatus: ApprovalStatus) => Promise<unknown>;
  onDeleteStaff: (id: string) => Promise<unknown>;
  // Leadership
  onSaveLeader: (
    leader: Omit<LeadershipProfile, 'id'> & { id?: string }
  ) => Promise<unknown>;
  onDeleteLeader: (id: string) => Promise<unknown>;
  // Students
  onSubmitAdmission: (record: Omit<AdmissionRecord, 'id' | 'status'>) => Promise<unknown>;
  onUpdateAdmission: (record: AdmissionRecord) => Promise<unknown>;
  onSetAdmissionApproval: (id: string, nextStatus: ApprovalStatus) => Promise<unknown>;
  onDeleteAdmission: (id: string) => Promise<unknown>;
  // Occasions
  onAddOccasion: (occ: Omit<OccasionPhoto, 'id'>) => Promise<unknown>;
  onUpdateOccasion: (occ: OccasionPhoto) => Promise<unknown>;
  onDeleteOccasion: (id: string) => Promise<unknown>;
  // Notices
  onAddNotice: (notice: Omit<SchoolNotice, 'id'>) => Promise<unknown>;
  onUpdateNotice: (notice: SchoolNotice) => Promise<unknown>;
  onDeleteNotice: (id: string) => Promise<unknown>;
  // Calendar & Settings
  onAddHoliday: (holiday: Omit<HolidayEntry, 'id'>) => Promise<unknown>;
  onUpdateHoliday: (holiday: HolidayEntry) => Promise<unknown>;
  onDeleteHoliday: (id: string) => Promise<unknown>;
  onUpdateSettings: (next: SchoolSettings) => Promise<unknown>;
  onDeleteSyllabus: (id: string) => Promise<unknown>;
  // Exams, Marksheets, Certificates
  onSetExamApproval: (id: string, nextStatus: ApprovalStatus) => Promise<unknown>;
  onDeleteExamSchedule: (id: string) => Promise<unknown>;
  onTogglePublishMarksheet: (id: string, nextPublished: boolean) => Promise<unknown>;
  onSetMarksheetApproval: (id: string, nextStatus: ApprovalStatus) => Promise<unknown>;
  onDeleteMarksheet: (id: string) => Promise<unknown>;
  onSetCertificateApproval: (id: string, nextStatus: ApprovalStatus) => Promise<unknown>;
  onDeleteCertificate: (id: string) => Promise<unknown>;
  // Librarians
  librarianAccounts?: LibrarianAccount[];
  onUpdateLibrarianStatus?: (
    id: string,
    status: LibrarianAccountStatus,
    note?: string
  ) => Promise<{ ok: boolean; messageEn: string; messageHi: string }>;
  onDeleteLibrarianAccount?: (
    id: string
  ) => Promise<{ ok: boolean; messageEn: string; messageHi: string }>;
  // Class-Wise Students Live Activation
  activeClasses?: string[];
  isClassActive?: (className: string) => boolean;
  onSetClassActive?: (className: string, active: boolean) => Promise<void>;
  onSetManyClassesActive?: (classNames: string[], active: boolean) => Promise<void>;
  // All-Users ID & Password Reset
  onResetAdminCredentials?: (
    newUserId: string,
    newPassword: string
  ) => Promise<{ success: boolean; userId?: string; error?: string }>;
  onResetLibrarianCredentials?: (
    oldId: string,
    newUserId: string,
    newPassword: string
  ) => Promise<{ ok: boolean; messageEn: string; messageHi: string }>;
}

const TAB_ITEMS: Array<{
  id: AdminCmsTab;
  label: string;
  icon: React.FC<{ className?: string }>;
}> = [
  { id: 'approvals-mobiles', label: 'Approve / Reject / Delete & Mobiles', icon: ShieldCheck },
  { id: 'cloud-sync', label: 'Cloud Sync & All-Link Backup · सभी लिंक सिंक', icon: Cloud },
  { id: 'bulk-icards', label: 'Bulk I-Card Download · थोक आई-कार्ड', icon: CreditCard },
  { id: 'signatures', label: 'Signatures & Official Stamp', icon: Edit3 },
  { id: 'staff', label: 'Staff, कक्षाध्यापक (Class Teacher) & Login', icon: Users },
  { id: 'leadership', label: 'Leadership Profiles', icon: GraduationCap },
  { id: 'students', label: 'Students & IDs', icon: FileText },
  { id: 'occasions', label: 'Photo Gallery · फोटो गैलरी', icon: ImageIcon },
  { id: 'notices', label: 'News & Notices', icon: Newspaper },
  { id: 'calendar-settings', label: 'Calendar & School Info', icon: Calendar },
  { id: 'certs-exams', label: 'Certificates, Marks & Exams', icon: Award },
  { id: 'librarians', label: 'Librarian IDs · लाइब्रेरियन आईडी सत्यापन', icon: Library },
  { id: 'class-activation', label: 'Class Data Live/Off · कक्षा-वार छात्र सक्रिय/निष्क्रिय', icon: GraduationCap },
  { id: 'credentials-reset', label: 'Reset IDs & Passwords · सभी के ID/Password रीसेट', icon: KeyRound },
];

function renderAdminStatusBadge(status: ApprovalStatus) {
  if (status === 'Approved') {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-semibold bg-[#F0FDF4] text-[#15803D] border border-[#BBF7D0]">
        <CheckCircle2 className="w-3 h-3" />
        <span>Approved</span>
      </span>
    );
  }
  if (status === 'Rejected') {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-semibold bg-[#FEF2F2] text-[#B91C1C] border border-[#FECACA]">
        <Ban className="w-3 h-3" />
        <span>Rejected</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-semibold bg-[#FFFBEB] text-[#B45309] border border-[#FDE68A]">
      <Clock className="w-3 h-3" />
      <span>Pending</span>
    </span>
  );
}

export const AdminControlCenter: React.FC<AdminControlCenterProps> = ({
  isOpen,
  onClose,
  initialTab,
  initialApprovalCategoryFilter,
  initialApprovalStatusFilter,
  adminSessionId,
  hasFirestoreAdmin,
  adminGoogleEmail,
  pendingCloudCount,
  lastCloudSyncAt,
  authErrorInfo,
  onGoogleLogin,
  onSyncAllToCloud,
  onRefreshFromCloud,
  onExportSnapshot,
  onImportSnapshot,
  settings,
  logoUrl,
  staffList,
  leadershipList,
  admissions,
  occasions,
  notices,
  holidays,
  syllabusList,
  examSchedules,
  marksheets,
  certificates,
  registeredMobiles,
  onOpenLogoManager,
  onNavigate,
  onSaveRegisteredMobile,
  onDeleteRegisteredMobile,
  onRegisterStaff,
  onUpdateStaff,
  onAssignClassTeacher,
  onSetStaffPassword,
  onSetStaffApproval,
  onDeleteStaff,
  onSaveLeader,
  onDeleteLeader,
  onSubmitAdmission,
  onUpdateAdmission,
  onSetAdmissionApproval,
  onDeleteAdmission,
  onAddOccasion,
  onUpdateOccasion,
  onDeleteOccasion,
  onAddNotice,
  onUpdateNotice,
  onDeleteNotice,
  onAddHoliday,
  onUpdateHoliday,
  onDeleteHoliday,
  onUpdateSettings,
  onDeleteSyllabus,
  onSetExamApproval,
  onDeleteExamSchedule,
  onTogglePublishMarksheet,
  onSetMarksheetApproval,
  onDeleteMarksheet,
  onSetCertificateApproval,
  onDeleteCertificate,
  librarianAccounts = [],
  onUpdateLibrarianStatus,
  onDeleteLibrarianAccount,
  activeClasses = [],
  isClassActive,
  onSetClassActive,
  onSetManyClassesActive,
  onResetAdminCredentials,
  onResetLibrarianCredentials,
}) => {
  const [activeTab, setActiveTab] = useState<AdminCmsTab>(initialTab || 'approvals-mobiles');
  const [syncBusy, setSyncBusy] = useState(false);
  const [snapshotPasteText, setSnapshotPasteText] = useState('');
  const [showSnapshotPaste, setShowSnapshotPaste] = useState(false);
  const [bulkInitialTarget, setBulkInitialTarget] = useState<'staff' | 'students'>('staff');
  const [approvalCategoryFilter, setApprovalCategoryFilter] =
    useState<ApprovalCategoryFilter>('all');
  const [approvalStatusFilter, setApprovalStatusFilter] =
    useState<ApprovalStatusFilter>('all');
  const [icardQuickEditTarget, setIcardQuickEditTarget] =
    useState<AdminIcardQuickEditTarget | null>(null);

  // Registered Mobile Form State
  const [mobEditId, setMobEditId] = useState<string | undefined>(undefined);
  const [mobForm, setMobForm] = useState({
    fullName: '',
    mobile: '',
    alternateMobile: '',
    email: '',
    role: 'Student' as RegisteredMobileUser['role'],
    referenceCode: '',
    isActive: true,
  });

  // Staff Form State
  const [staffEditId, setStaffEditId] = useState<string | undefined>(undefined);
  const [staffLoginPasswordDraft, setStaffLoginPasswordDraft] = useState('');
  const [passwordEditStaffId, setPasswordEditStaffId] = useState<string | null>(null);
  const [inlinePasswordValue, setInlinePasswordValue] = useState('');
  const [staffForm, setStaffForm] = useState({
    staffCode: '',
    name: '',
    nameHi: '',
    designation: 'TGT (BPSC TRE 1)',
    subject: '',
    qualification: '',
    teacherType: 'District' as TeacherType,
    joiningYear: '2026',
    dateOfJoining: '',
    dob: '',
    pranNumber: '',
    mobileForIdCard: '',
    alternateMobile: '',
    bloodGroup: '',
    email: '',
    correspondenceAddress: '',
    photoDataUrl: '',
    isActive: true,
    downloadApproved: true,
    assignedClass: '',
  });

  // Leadership Form State
  const [leaderEditId, setLeaderEditId] = useState<string | undefined>(undefined);
  const [leaderForm, setLeaderForm] = useState({
    seniorityRank: 4,
    authorityLevel: 'Other Official' as AuthorityLevel,
    name: '',
    nameHi: '',
    designation: '',
    designationHi: '',
    photoDataUrl: '',
    mobile: '',
    alternateMobile: '',
    email: '',
  });

  // Student Form State
  const [stuEditId, setStuEditId] = useState<string | undefined>(undefined);
  const [stuForm, setStuForm] = useState({
    admissionNo: '',
    studentName: '',
    fatherName: '',
    motherName: '',
    dob: '',
    gender: 'Male' as AdmissionRecord['gender'],
    className: 'Class 10',
    stream: 'General',
    rollNo: '',
    category: 'OBC' as AdmissionRecord['category'],
    phone: '',
    alternatePhone: '',
    email: '',
    bloodGroup: '',
    address: '',
    academicYear: '2026-27',
    photoDataUrl: '',
    status: 'Approved' as AdmissionRecord['status'],
    downloadApproved: true,
  });

  // Occasion Form State
  const [occEditId, setOccEditId] = useState<string | undefined>(undefined);
  const [occForm, setOccForm] = useState({
    title: '',
    titleHi: '',
    category: 'School Event' as OccasionCategory,
    eventDate: formatIsoToDdMmYyyyIfPresent(new Date().toISOString().slice(0, 10)),
    caption: '',
    photoDataUrl: '',
  });

  // Notice Form State
  const [notEditId, setNotEditId] = useState<string | undefined>(undefined);
  const [notForm, setNotForm] = useState({
    title: '',
    titleHi: '',
    category: 'General' as NoticeCategory,
    noticeNumber: '',
    publishDate: new Date().toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    }),
    summary: '',
    isUrgent: false,
  });

  // Holiday Form State
  const [holEditId, setHolEditId] = useState<string | undefined>(undefined);
  const [holForm, setHolForm] = useState({
    title: '',
    titleHi: '',
    startDate: '',
    endDate: '',
    daysCount: 1,
    category: 'Festival' as HolidayEntry['category'],
    orderSource: 'Bihar Education Dept. Calendar',
  });

  // Settings Draft
  const [settingsDraft, setSettingsDraft] = useState<SchoolSettings>(settings);
  const [statusBanner, setStatusBanner] = useState('');
  const [errorBanner, setErrorBanner] = useState('');

  useEffect(() => {
    if (isOpen) {
      if (initialTab) {
        setActiveTab(initialTab);
      }
      if (initialApprovalCategoryFilter) {
        setApprovalCategoryFilter(initialApprovalCategoryFilter);
      }
      if (initialApprovalStatusFilter) {
        setApprovalStatusFilter(initialApprovalStatusFilter);
      }
      setSettingsDraft(settings);
      setErrorBanner('');
      setIcardQuickEditTarget(null);
    }
  }, [
    isOpen,
    initialTab,
    initialApprovalCategoryFilter,
    initialApprovalStatusFilter,
    settings,
  ]);

  // Build unified approval queue across ALL document types
  const unifiedApprovalItems = useMemo(() => {
    type UnifiedItem = {
      key: string;
      id: string;
      category: Exclude<ApprovalCategoryFilter, 'all'>;
      categoryLabel: string;
      title: string;
      subtitle: string;
      mobile?: string;
      status: ApprovalStatus;
      onApprove: () => void;
      onReject: () => void;
      onDelete: () => void;
      onEdit?: () => void;
    };

    const items: UnifiedItem[] = [
      ...admissions.map((a) => ({
        key: `adm-${a.id}`,
        id: a.id,
        category: 'admission-student-id' as const,
        categoryLabel: 'Admission / Student I-Card',
        title: a.studentName,
        subtitle: `${a.admissionNo} · ${a.className}${a.rollNo ? ` · Roll ${a.rollNo}` : ''} · S/o ${a.fatherName}`,
        mobile: a.phone,
        status: resolveApprovalStatus(
          a.approvalStatus || a.status,
          a.downloadApproved ?? a.status === 'Approved'
        ),
        onApprove: () => onSetAdmissionApproval(a.id, 'Approved'),
        onReject: () => onSetAdmissionApproval(a.id, 'Rejected'),
        onDelete: () => onDeleteAdmission(a.id),
        onEdit: () => setIcardQuickEditTarget({ kind: 'student', record: a }),
      })),
      ...staffList.map((s) => ({
        key: `stf-${s.id}`,
        id: s.id,
        category: 'staff-id' as const,
        categoryLabel: 'Staff I-Card',
        title: s.name,
        subtitle: `${s.staffCode} · PRAN: ${s.pranNumber || '—'} · ${s.designation}`,
        mobile: s.mobileForIdCard,
        status: resolveApprovalStatus(s.approvalStatus, s.downloadApproved ?? true),
        onApprove: () => onSetStaffApproval(s.id, 'Approved'),
        onReject: () => onSetStaffApproval(s.id, 'Rejected'),
        onDelete: () => onDeleteStaff(s.id),
        onEdit: () => setIcardQuickEditTarget({ kind: 'staff', record: s }),
      })),
      ...certificates.map((c) => ({
        key: `cert-${c.id}`,
        id: c.id,
        category: 'certificate' as const,
        categoryLabel: 'Appreciation Certificate',
        title: c.recipientName,
        subtitle: `${c.recipientRole} · ${c.certificateNo} · ${c.awardTitle}`,
        mobile: c.mobile,
        status: resolveApprovalStatus(c.approvalStatus, c.downloadApproved ?? true),
        onApprove: () => onSetCertificateApproval(c.id, 'Approved'),
        onReject: () => onSetCertificateApproval(c.id, 'Rejected'),
        onDelete: () => onDeleteCertificate(c.id),
      })),
      ...marksheets.map((m) => ({
        key: `ms-${m.id}`,
        id: m.id,
        category: 'marksheet' as const,
        categoryLabel: 'Marksheet',
        title: `${m.studentName} (Roll ${m.rollNo})`,
        subtitle: `${m.className} · ${m.examName} · ${m.percentage}% (${m.resultStatus})`,
        mobile: m.mobile,
        status: resolveApprovalStatus(m.approvalStatus, m.downloadApproved ?? m.isPublished),
        onApprove: () => onSetMarksheetApproval(m.id, 'Approved'),
        onReject: () => onSetMarksheetApproval(m.id, 'Rejected'),
        onDelete: () => onDeleteMarksheet(m.id),
      })),
      ...examSchedules.map((e) => ({
        key: `exam-${e.id}`,
        id: e.id,
        category: 'exam-schedule' as const,
        categoryLabel: 'Exam Schedule',
        title: e.title,
        subtitle: `${e.examType} · ${e.className} · Session ${e.session}`,
        mobile: undefined,
        status: resolveApprovalStatus(e.approvalStatus, e.downloadApproved ?? true),
        onApprove: () => onSetExamApproval(e.id, 'Approved'),
        onReject: () => onSetExamApproval(e.id, 'Rejected'),
        onDelete: () => onDeleteExamSchedule(e.id),
      })),
    ];

    return items.sort((a, b) => {
      const rank = (s: ApprovalStatus) => (s === 'Pending' ? 0 : s === 'Rejected' ? 1 : 2);
      return rank(a.status) - rank(b.status);
    });
  }, [
    admissions,
    staffList,
    certificates,
    marksheets,
    examSchedules,
    onSetAdmissionApproval,
    onDeleteAdmission,
    onSetStaffApproval,
    onDeleteStaff,
    onSetCertificateApproval,
    onDeleteCertificate,
    onSetMarksheetApproval,
    onDeleteMarksheet,
    onSetExamApproval,
    onDeleteExamSchedule,
  ]);

  const pendingCounts = useMemo(() => {
    return {
      total: unifiedApprovalItems.filter((i) => i.status === 'Pending').length,
      adm: unifiedApprovalItems.filter(
        (i) => i.category === 'admission-student-id' && i.status === 'Pending'
      ).length,
      staff: unifiedApprovalItems.filter(
        (i) => i.category === 'staff-id' && i.status === 'Pending'
      ).length,
      cert: unifiedApprovalItems.filter(
        (i) => i.category === 'certificate' && i.status === 'Pending'
      ).length,
      ms: unifiedApprovalItems.filter(
        (i) => i.category === 'marksheet' && i.status === 'Pending'
      ).length,
      exam: unifiedApprovalItems.filter(
        (i) => i.category === 'exam-schedule' && i.status === 'Pending'
      ).length,
    };
  }, [unifiedApprovalItems]);

  const filteredApprovalItems = useMemo(() => {
    return unifiedApprovalItems.filter((item) => {
      if (approvalCategoryFilter !== 'all' && item.category !== approvalCategoryFilter) {
        return false;
      }
      if (approvalStatusFilter !== 'all' && item.status !== approvalStatusFilter) {
        return false;
      }
      return true;
    });
  }, [unifiedApprovalItems, approvalCategoryFilter, approvalStatusFilter]);

  if (!isOpen) return null;

  const notify = (msg: string) => {
    setErrorBanner('');
    setStatusBanner(msg);
    setTimeout(() => setStatusBanner(''), 3500);
  };

  const flagError = (msg: string) => {
    setStatusBanner('');
    setErrorBanner(msg);
  };

  const handleImageSelect = async (
    e: React.ChangeEvent<HTMLInputElement>,
    cb: (dataUrl: string) => void,
    w = 480,
    h = 480,
    maxDataUrlChars?: number
  ) => {
    const input = e.currentTarget;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    try {
      const compressed = await compressImageFile(file, w, h, 0.78, maxDataUrlChars);
      cb(compressed);
    } catch {
      flagError('Unable to process selected image.');
    }
  };

  const activePrincipalSigUrl = resolvePrincipalSignatureUrl(settings);
  const activePrincipalStampUrl = resolvePrincipalStampUrl(settings);
  const activeClassTeacherSigUrl =
    settings.classTeacherSignatureUrl &&
    settings.classTeacherSignatureUrl !== REMOVED_ASSET_SENTINEL
      ? settings.classTeacherSignatureUrl
      : '';

  const buildMergedSettings = (overrides: Partial<SchoolSettings>): SchoolSettings => ({
    ...settings,
    principalName: resolvePrincipalName({ principalName: settingsDraft.principalName }),
    classTeacherName: settingsDraft.classTeacherName ?? settings.classTeacherName,
    principalSignatureUrl:
      settingsDraft.principalSignatureUrl ?? settings.principalSignatureUrl,
    principalStampUrl: settingsDraft.principalStampUrl ?? settings.principalStampUrl,
    classTeacherSignatureUrl:
      settingsDraft.classTeacherSignatureUrl ?? settings.classTeacherSignatureUrl,
    ...overrides,
  });

  const renderApproveRejectDeleteButtons = (
    status: ApprovalStatus,
    onApprove: () => void,
    onReject: () => void,
    onDelete: () => void,
    label: string,
    onEdit?: () => void
  ) => (
    <div className="inline-flex flex-wrap items-center gap-1.5">
      {onEdit && (
        <button
          type="button"
          onClick={onEdit}
          className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold rounded border border-[#BFDBFE] bg-[#EFF6FF] text-[#1E3A8A] hover:bg-[#DBEAFE]"
        >
          <Edit3 className="w-3 h-3" />
          <span>Edit</span>
        </button>
      )}
      <button
        type="button"
        disabled={status === 'Approved'}
        onClick={() => {
          onApprove();
          notify(`Approved: ${label}`);
        }}
        className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold rounded border border-[#BBF7D0] bg-[#F0FDF4] text-[#15803D] hover:bg-[#DCFCE7] disabled:opacity-45 disabled:cursor-not-allowed"
      >
        <CheckCircle2 className="w-3 h-3" />
        <span>Approve</span>
      </button>
      <button
        type="button"
        disabled={status === 'Rejected'}
        onClick={() => {
          onReject();
          notify(`Rejected: ${label}`);
        }}
        className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold rounded border border-[#FED7AA] bg-[#FFF7ED] text-[#9A3412] hover:bg-[#FFEDD5] disabled:opacity-45 disabled:cursor-not-allowed"
      >
        <Ban className="w-3 h-3" />
        <span>Reject</span>
      </button>
      <button
        type="button"
        onClick={() => {
          onDelete();
          notify(`Deleted: ${label}`);
        }}
        className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold rounded border border-[#FECACA] bg-[#FEF2F2] text-[#B91C1C] hover:bg-[#FEE2E2]"
      >
        <Trash2 className="w-3 h-3" />
        <span>Delete</span>
      </button>
    </div>
  );

  return (
    <div className="no-print fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-2 sm:p-5">
      <div className="bg-[#FBF9F5] border border-[#D6CEBE] rounded-2xl max-w-6xl w-full h-[92vh] flex flex-col overflow-hidden shadow-2xl">
        {/* Top Modal Header */}
        <div className="bg-white border-b border-[#E5E0D8] px-5 py-4 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div>
            <p className="text-[11px] uppercase tracking-widest text-[#9A3412] font-bold">
              Master Website Control · एडमिन नियंत्रण केंद्र{' '}
              {adminSessionId ? `(ID: ${adminSessionId})` : ''}
            </p>
            <h2 className="font-display text-xl sm:text-2xl font-bold text-[#1C1917]">
              Admin Control Center — Approve, Reject, Delete &amp; Signatures
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenLogoManager('staff-icard');
              }}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-[#9A3412] bg-[#FFF7ED] border border-[#FED7AA] rounded-lg hover:bg-[#FFEDD5]"
            >
              <CreditCard className="w-3.5 h-3.5" />
              <span>Staff I-Card Logo</span>
            </button>
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenLogoManager('school');
              }}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-[#1E3A8A] bg-[#EFF6FF] border border-[#BFDBFE] rounded-lg hover:bg-[#DBEAFE]"
            >
              <ImagePlus className="w-3.5 h-3.5" />
              <span>School Logo Manager</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Admin Control Center"
              className="p-2 rounded-lg hover:bg-[#F2EDE4] text-[#1C1917]"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="bg-[#F2EDE4] border-b border-[#E5E0D8] px-4 py-2 flex items-center gap-1.5 overflow-x-auto shrink-0">
          {TAB_ITEMS.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setActiveTab(tab.id);
                  setErrorBanner('');
                  if (tab.id === 'calendar-settings' || tab.id === 'signatures') {
                    setSettingsDraft(settings);
                  }
                }}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg whitespace-nowrap transition-colors ${
                  active
                    ? 'bg-white text-[#1E3A8A] shadow-xs border border-[#D6CEBE]'
                    : 'text-[#57534E] hover:text-[#1C1917] hover:bg-white/60'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{tab.label}</span>
                {tab.id === 'approvals-mobiles' && pendingCounts.total > 0 && (
                  <span className="ml-1 px-1.5 py-0.5 text-[10px] font-bold rounded bg-[#B45309] text-white">
                    {pendingCounts.total}
                  </span>
                )}
                {tab.id === 'cloud-sync' && pendingCloudCount > 0 && (
                  <span className="ml-1 px-1.5 py-0.5 text-[10px] font-bold rounded bg-[#DC2626] text-white">
                    {pendingCloudCount}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {statusBanner && (
          <div className="bg-[#F0FDF4] border-b border-[#BBF7D0] px-5 py-2 text-xs font-semibold text-[#166534] flex items-center gap-2 shrink-0">
            <CheckCircle2 className="w-4 h-4" />
            <span>{statusBanner}</span>
          </div>
        )}

        {errorBanner && (
          <div className="bg-[#FEF2F2] border-b border-[#FECACA] px-5 py-2 text-xs font-semibold text-[#B91C1C] flex items-center justify-between gap-2 shrink-0">
            <span>{errorBanner}</span>
            <button
              type="button"
              onClick={() => setErrorBanner('')}
              className="text-[11px] underline shrink-0"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* Scrollable Content Area */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-8">
          {/* ================================================================= */}
          {/* TAB 1: UNIFIED APPROVE / REJECT / DELETE HUB & REGISTERED MOBILES */}
          {/* ================================================================= */}
          {activeTab === 'approvals-mobiles' && (
            <div className="space-y-8">
              <div className="bg-white border border-[#E5E0D8] rounded-xl p-5 space-y-5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#E5E0D8] pb-3">
                  <div>
                    <h3 className="font-display text-lg font-bold text-[#1C1917]">
                      All Forms &amp; Documents Approval Queue (स्वीकृति, अस्वीकृति एवं डिलीट नियंत्रण)
                    </h3>
                    <p className="text-xs text-[#57534E]">
                      Review every submitted Certificate, Marksheet, Student I-Card, Staff I-Card,
                      Admission Form, and Exam Schedule. Click Approve, Reject, or Delete on any item.
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0 text-xs font-semibold">
                    <span className="px-3 py-1 rounded-lg bg-[#FFFBEB] border border-[#FDE68A] text-[#B45309]">
                      Total Pending: {pendingCounts.total}
                    </span>
                  </div>
                </div>

                {/* Category & Status Filter Toolbar */}
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 bg-[#FBF9F5] border border-[#E5E0D8] rounded-xl p-3">
                  <div className="flex flex-wrap items-center gap-1.5 text-xs">
                    {[
                      { id: 'all' as ApprovalCategoryFilter, label: `All (${unifiedApprovalItems.length})` },
                      {
                        id: 'admission-student-id' as ApprovalCategoryFilter,
                        label: `Admission & Student I-Card${pendingCounts.adm ? ` · ${pendingCounts.adm} Pending` : ''}`,
                      },
                      {
                        id: 'staff-id' as ApprovalCategoryFilter,
                        label: `Staff I-Card${pendingCounts.staff ? ` · ${pendingCounts.staff} Pending` : ''}`,
                      },
                      {
                        id: 'certificate' as ApprovalCategoryFilter,
                        label: `Certificates${pendingCounts.cert ? ` · ${pendingCounts.cert} Pending` : ''}`,
                      },
                      {
                        id: 'marksheet' as ApprovalCategoryFilter,
                        label: `Marksheets${pendingCounts.ms ? ` · ${pendingCounts.ms} Pending` : ''}`,
                      },
                      {
                        id: 'exam-schedule' as ApprovalCategoryFilter,
                        label: `Exam Schedules${pendingCounts.exam ? ` · ${pendingCounts.exam} Pending` : ''}`,
                      },
                    ].map((cat) => (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => setApprovalCategoryFilter(cat.id)}
                        className={`px-3 py-1.5 rounded-lg font-semibold border transition-colors ${
                          approvalCategoryFilter === cat.id
                            ? 'bg-[#1E3A8A] text-white border-[#1E3A8A]'
                            : 'bg-white text-[#44403C] border-[#D6CEBE] hover:bg-[#F2EDE4]'
                        }`}
                      >
                        {cat.label}
                      </button>
                    ))}
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 text-xs shrink-0">
                    {(['all', 'Pending', 'Approved', 'Rejected'] as ApprovalStatusFilter[]).map(
                      (st) => (
                        <button
                          key={st}
                          type="button"
                          onClick={() => setApprovalStatusFilter(st)}
                          className={`px-2.5 py-1 rounded-lg font-semibold border transition-colors ${
                            approvalStatusFilter === st
                              ? 'bg-[#9A3412] text-white border-[#9A3412]'
                              : 'bg-white text-[#57534E] border-[#D6CEBE] hover:bg-[#F2EDE4]'
                          }`}
                        >
                          {st === 'all' ? 'All Status' : st}
                        </button>
                      )
                    )}
                  </div>
                </div>

                {/* Unified Records List */}
                <div className="overflow-x-auto border border-[#E5E0D8] rounded-xl">
                  {filteredApprovalItems.length === 0 ? (
                    <p className="p-6 text-center text-xs text-[#57534E]">
                      No documents match this filter.
                    </p>
                  ) : (
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="bg-[#FBF9F5] border-b border-[#E5E0D8] uppercase text-[#78716C]">
                          <th className="py-2.5 px-3">Document Type</th>
                          <th className="py-2.5 px-3">Applicant &amp; Details</th>
                          <th className="py-2.5 px-3">Mobile</th>
                          <th className="py-2.5 px-3">Status</th>
                          <th className="py-2.5 px-3 text-right">Admin Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E5E0D8]">
                        {filteredApprovalItems.map((item) => (
                          <tr key={item.key} className="hover:bg-[#FBF9F5]">
                            <td className="py-2.5 px-3 whitespace-nowrap">
                              <span className="px-2 py-0.5 rounded bg-[#EFF6FF] text-[#1E3A8A] border border-[#BFDBFE] text-[11px] font-semibold">
                                {item.categoryLabel}
                              </span>
                            </td>
                            <td className="py-2.5 px-3">
                              <p className="font-semibold text-[#1C1917]">{item.title}</p>
                              <p className="text-[11px] text-[#78716C]">{item.subtitle}</p>
                            </td>
                            <td className="py-2.5 px-3 font-mono-tabular text-[#44403C]">
                              {item.mobile || '—'}
                            </td>
                            <td className="py-2.5 px-3 whitespace-nowrap">
                              {renderAdminStatusBadge(item.status)}
                            </td>
                            <td className="py-2.5 px-3 text-right whitespace-nowrap">
                              {renderApproveRejectDeleteButtons(
                                item.status,
                                item.onApprove,
                                item.onReject,
                                item.onDelete,
                                `${item.categoryLabel} — ${item.title}`,
                                item.onEdit
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </div>
              </div>

              {/* Registered Mobile Numbers */}
              <div className="bg-white border border-[#E5E0D8] rounded-xl p-5 space-y-5">
                <div className="border-b border-[#E5E0D8] pb-3">
                  <h3 className="font-display text-lg font-bold text-[#1C1917]">
                    Registered Mobile Numbers (डाउनलोड हेतु रजिस्टर्ड मोबाइल नंबर)
                  </h3>
                  <p className="text-xs text-[#57534E]">
                    Users must enter an active registered 10-digit mobile number before downloading
                    Admin-approved I-Cards, Certificates, Marksheets, or Exam Schedules.
                  </p>
                </div>

                <form
                  autoComplete="off"
                  onSubmit={async (e) => {
                    e.preventDefault();
                    if (!mobForm.fullName.trim()) {
                      flagError('Full Name is required.');
                      return;
                    }
                    if (!isValidMobile10(mobForm.mobile)) {
                      flagError('Please enter a valid 10-digit mandatory Mobile Number.');
                      return;
                    }
                    if (!isValidOptionalMobile(mobForm.alternateMobile)) {
                      flagError('Alternate Mobile Number must be 10 digits (or leave blank).');
                      return;
                    }
                    if (!isValidOptionalEmail(mobForm.email)) {
                      flagError('Please enter a valid Email ID (or leave blank).');
                      return;
                    }
                    await onSaveRegisteredMobile({
                      id: mobEditId,
                      fullName: mobForm.fullName.trim(),
                      mobile: mobForm.mobile.trim(),
                      alternateMobile: mobForm.alternateMobile.trim(),
                      email: mobForm.email.trim(),
                      role: mobForm.role,
                      referenceCode: mobForm.referenceCode.trim(),
                      isActive: mobForm.isActive,
                    });
                    setMobEditId(undefined);
                    setMobForm({
                      fullName: '',
                      mobile: '',
                      alternateMobile: '',
                      email: '',
                      role: 'Student',
                      referenceCode: '',
                      isActive: true,
                    });
                    notify('Registered mobile saved.');
                  }}
                  className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 items-end"
                >
                  <div>
                    <label className="block text-xs font-semibold text-[#44403C] mb-1">
                      Full Name *
                    </label>
                    <input
                      type="text"
                      required
                      value={mobForm.fullName}
                      onChange={(e) => setMobForm({ ...mobForm, fullName: e.target.value })}
                      placeholder="Student / Staff Name"
                      className="w-full px-3 py-2 text-xs border border-[#D6CEBE] rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#44403C] mb-1">
                      10-Digit Mobile *
                    </label>
                    <input
                      type="tel"
                      required
                      value={mobForm.mobile}
                      onChange={(e) => setMobForm({ ...mobForm, mobile: e.target.value })}
                      placeholder="Mandatory 10-digit mobile"
                      className="w-full px-3 py-2 text-xs border border-[#D6CEBE] rounded-lg font-mono-tabular"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#44403C] mb-1">
                      Alternate Mobile (Optional)
                    </label>
                    <input
                      type="tel"
                      value={mobForm.alternateMobile}
                      onChange={(e) =>
                        setMobForm({ ...mobForm, alternateMobile: e.target.value })
                      }
                      placeholder="Optional 10-digit mobile"
                      className="w-full px-3 py-2 text-xs border border-[#D6CEBE] rounded-lg font-mono-tabular"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#44403C] mb-1">
                      Email ID (Optional)
                    </label>
                    <input
                      type="email"
                      value={mobForm.email}
                      onChange={(e) => setMobForm({ ...mobForm, email: e.target.value })}
                      placeholder="Optional email ID"
                      className="w-full px-3 py-2 text-xs border border-[#D6CEBE] rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#44403C] mb-1">Role</label>
                    <select
                      value={mobForm.role}
                      onChange={(e) =>
                        setMobForm({
                          ...mobForm,
                          role: e.target.value as RegisteredMobileUser['role'],
                        })
                      }
                      className="w-full px-3 py-2 text-xs border border-[#D6CEBE] rounded-lg bg-white"
                    >
                      <option value="Student">Student</option>
                      <option value="Parent">Parent</option>
                      <option value="Teacher">Teacher</option>
                      <option value="Clerk">Clerk</option>
                      <option value="Principal">Principal</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#44403C] mb-1">
                      Ref / Adm / Staff Code
                    </label>
                    <input
                      type="text"
                      value={mobForm.referenceCode}
                      onChange={(e) => setMobForm({ ...mobForm, referenceCode: e.target.value })}
                      placeholder="e.g. UMVG-2026-001"
                      className="w-full px-3 py-2 text-xs border border-[#D6CEBE] rounded-lg font-mono-tabular"
                    />
                  </div>
                  <div className="sm:col-span-2 flex items-center gap-2">
                    <button
                      type="submit"
                      className="submit-finger-btn flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold text-white bg-[#1E3A8A] rounded-lg hover:bg-[#172554]"
                    >
                      <Phone className="w-3.5 h-3.5" />
                      <span>{mobEditId ? 'Update Mobile' : 'Add Registered Mobile'}</span>
                      <SubmitFingerTap />
                    </button>
                    {mobEditId && (
                      <button
                        type="button"
                        onClick={() => {
                          setMobEditId(undefined);
                          setMobForm({
                            fullName: '',
                            mobile: '',
                            alternateMobile: '',
                            email: '',
                            role: 'Student',
                            referenceCode: '',
                            isActive: true,
                          });
                        }}
                        className="px-2.5 py-2 text-xs border border-[#D6CEBE] rounded-lg"
                      >
                        Cancel
                      </button>
                    )}
                  </div>
                </form>

                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-[#E5E0D8] uppercase text-[#78716C]">
                        <th className="py-2 pr-3">Name</th>
                        <th className="py-2 pr-3">Mobile / Alt</th>
                        <th className="py-2 pr-3">Role</th>
                        <th className="py-2 pr-3">Ref Code</th>
                        <th className="py-2 pr-3">Status</th>
                        <th className="py-2 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E5E0D8]">
                      {registeredMobiles.map((m) => (
                        <tr key={m.id}>
                          <td className="py-2.5 pr-3">
                            <p className="font-semibold text-[#1C1917]">{m.fullName}</p>
                            {m.email && <p className="text-[11px] text-[#78716C]">{m.email}</p>}
                          </td>
                          <td className="py-2.5 pr-3 font-mono-tabular">
                            <span className="font-semibold text-[#1E3A8A]">{m.mobile}</span>
                            {m.alternateMobile && (
                              <span className="block text-[11px] text-[#57534E]">
                                Alt: {m.alternateMobile}
                              </span>
                            )}
                          </td>
                          <td className="py-2.5 pr-3">{m.role}</td>
                          <td className="py-2.5 pr-3 font-mono-tabular">{m.referenceCode || '—'}</td>
                          <td className="py-2.5 pr-3">
                            <button
                              type="button"
                              onClick={() =>
                                onSaveRegisteredMobile({ ...m, isActive: !m.isActive })
                              }
                              className={`font-semibold ${
                                m.isActive ? 'text-[#15803D]' : 'text-[#B91C1C]'
                              }`}
                            >
                              {m.isActive ? 'Active (Click to Pause)' : 'Paused (Click to Enable)'}
                            </button>
                          </td>
                          <td className="py-2.5 text-right space-x-2">
                            <button
                              type="button"
                              onClick={() => {
                                setMobEditId(m.id);
                                setMobForm({
                                  fullName: m.fullName,
                                  mobile: m.mobile,
                                  alternateMobile: m.alternateMobile || '',
                                  email: m.email || '',
                                  role: m.role,
                                  referenceCode: m.referenceCode || '',
                                  isActive: m.isActive,
                                });
                              }}
                              className="text-[#1E3A8A] font-semibold hover:underline"
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => onDeleteRegisteredMobile(m.id, m.mobile)}
                              className="text-[#B91C1C] font-semibold hover:underline"
                            >
                              Delete
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: SIGNATURES & OFFICIAL STAMP */}
          {activeTab === 'signatures' && (
            <div className="space-y-6">
              <div className="bg-white border border-[#E5E0D8] rounded-xl p-5 space-y-2">
                <p className="text-xs uppercase tracking-widest text-[#9A3412] font-bold">
                  Authorized Digital Signatures &amp; Official Seal · प्रधानाध्यापक हस्ताक्षर, मुहर एवं कक्षाध्यापक हस्ताक्षर
                </p>
                <h3 className="font-display text-xl font-bold text-[#1C1917]">
                  Manage Principal Signature, Official Stamp &amp; Class Teacher (कक्षाध्यापक) Signature
                </h3>
                <p className="text-xs text-[#57534E] leading-relaxed">
                  Attached Principal Signature (<span className="font-semibold">Anil Kumar Pandey</span>)
                  and Official Stamp (<span className="font-semibold">प्रधानाध्यापक · उच्च माध्यमिक विद्यालय गंगौली</span>)
                  are pre-fitted and proportionally resized across Student/Staff I-Cards, Marksheets,
                  A4 Appreciation Certificates, Admission Forms, and the Download &amp; Print Center.
                  You can replace, delete, or restore them at any time.
                </p>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                {/* 1. Principal Signature */}
                <div className="bg-white border border-[#E5E0D8] rounded-xl p-5 space-y-4 flex flex-col justify-between">
                  <div className="space-y-4">
                    <div className="flex items-start justify-between gap-2 border-b border-[#E5E0D8] pb-3">
                      <div>
                        <p className="text-[11px] uppercase tracking-wider font-bold text-[#1E3A8A]">
                          Right / Primary Signatory
                        </p>
                        <h4 className="font-display text-lg font-bold text-[#1C1917]">
                          Principal Signature
                        </h4>
                        <p className="text-[11px] text-[#78716C]">प्रधानाध्यापक हस्ताक्षर</p>
                      </div>
                      {activePrincipalSigUrl && (
                        <button
                          type="button"
                          onClick={async () => {
                            const next = buildMergedSettings({
                              principalSignatureUrl: REMOVED_ASSET_SENTINEL,
                            });
                            setSettingsDraft(next);
                            await onUpdateSettings(next);
                            notify('Principal signature deleted.');
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] rounded-lg hover:bg-[#FEE2E2] shrink-0"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Delete</span>
                        </button>
                      )}
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-[#44403C] mb-1">
                        Principal Display Name
                      </label>
                      <input
                        type="text"
                        value={settingsDraft.principalName}
                        onChange={(e) =>
                          setSettingsDraft({ ...settingsDraft, principalName: e.target.value })
                        }
                        placeholder={`e.g. ${DEFAULT_PRINCIPAL_NAME}`}
                        className="w-full px-3 py-2 text-xs border border-[#D6CEBE] rounded-lg"
                      />
                    </div>

                    <div className="h-28 rounded-lg border border-dashed border-[#D6CEBE] bg-[#FBF9F5] flex flex-col items-center justify-center p-3">
                      {activePrincipalSigUrl ? (
                        <PrincipalSignatureImg src={activePrincipalSigUrl} boxClassName="w-48 h-16" />
                      ) : (
                        <p className="text-xs text-[#78716C] text-center">
                          Principal signature removed. Upload a new one or restore attached signature.
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <label className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-white bg-[#1E3A8A] rounded-lg cursor-pointer hover:bg-[#172554]">
                      <Upload className="w-3.5 h-3.5" />
                      <span>{activePrincipalSigUrl ? 'Replace' : 'Upload Signature'}</span>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={async (e) => {
                          const file = e.target.files?.[0];
                          if (!file) return;
                          const sigUrl = await compressSignatureFile(file, 1200, 460);
                          const next = buildMergedSettings({ principalSignatureUrl: sigUrl });
                          setSettingsDraft(next);
                          await onUpdateSettings(next);
                          notify('Principal signature uploaded & activated.');
                          e.target.value = '';
                        }}
                        className="hidden"
                      />
                    </label>
                    {activePrincipalSigUrl !== DEFAULT_PRINCIPAL_SIGNATURE_URL && (
                      <button
                        type="button"
                        onClick={async () => {
                          const next = buildMergedSettings({
                            principalSignatureUrl: DEFAULT_PRINCIPAL_SIGNATURE_URL,
                          });
                          setSettingsDraft(next);
                          await onUpdateSettings(next);
                          notify('Restored attached Principal signature (Anil Kr Pandey).');
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-2 text-xs font-semibold text-[#1E3A8A] bg-[#EFF6FF] border border-[#BFDBFE] rounded-lg hover:bg-[#DBEAFE]"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>Restore Attached</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={async () => {
                        const next = buildMergedSettings({});
                        setSettingsDraft(next);
                        await onUpdateSettings(next);
                        notify('Principal name saved.');
                      }}
                      className="ml-auto px-3 py-2 text-xs font-semibold text-[#1C1917] border border-[#D6CEBE] rounded-lg hover:bg-[#F5F0E6]"
                    >
                      Save Name
                    </button>
                  </div>
                </div>

                {/* 2. Principal Official Stamp */}
                <div className="bg-white border border-[#E5E0D8] rounded-xl p-5 space-y-4 flex flex-col justify-between">
                  <div className="space-y-4">
                    <div className="flex items-start justify-between gap-2 border-b border-[#E5E0D8] pb-3">
                      <div>
                        <p className="text-[11px] uppercase tracking-wider font-bold text-[#6B21A8] flex items-center gap-1">
                          <Stamp className="w-3 h-3" />
                          <span>Official Rubber Seal</span>
                        </p>
                        <h4 className="font-display text-lg font-bold text-[#1C1917]">
                          Principal Official Stamp
                        </h4>
                        <p className="text-[11px] text-[#78716C]">प्रधानाध्यापक आधिकारिक मुहर</p>
                      </div>
                      {activePrincipalStampUrl && (
                        <button
                          type="button"
                          onClick={async () => {
                            const next = buildMergedSettings({
                              principalStampUrl: REMOVED_ASSET_SENTINEL,
                            });
                            setSettingsDraft(next);
                            await onUpdateSettings(next);
                            notify('Principal official stamp deleted.');
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] rounded-lg hover:bg-[#FEE2E2] shrink-0"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Delete</span>
                        </button>
                      )}
                    </div>

                    <p className="text-[11px] text-[#57534E] bg-[#F5F0E6] border border-[#E5E0D8] rounded-lg px-3 py-2">
                      प्रधानाध्यापक · उच्च माध्यमिक विद्यालय गंगौली · अंचल-सिमरी, जिला-बक्सर
                    </p>

                    <div className="h-28 rounded-lg border border-dashed border-[#D6CEBE] bg-[#FBF9F5] flex flex-col items-center justify-center p-3">
                      {activePrincipalStampUrl ? (
                        <PrincipalStampImg src={activePrincipalStampUrl} className="w-52 h-20" />
                      ) : (
                        <p className="text-xs text-[#78716C] text-center">
                          Official stamp removed. Upload a stamp PNG/JPG or restore attached stamp.
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <label className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-white bg-[#6B21A8] rounded-lg cursor-pointer hover:bg-[#581C87]">
                      <Upload className="w-3.5 h-3.5" />
                      <span>{activePrincipalStampUrl ? 'Replace Stamp' : 'Upload Stamp'}</span>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={async (e) => {
                          const file = e.target.files?.[0];
                          if (!file) return;
                          const stampUrl = await compressSignatureFile(file, 1200, 460);
                          const next = buildMergedSettings({ principalStampUrl: stampUrl });
                          setSettingsDraft(next);
                          await onUpdateSettings(next);
                          notify('Official Principal stamp uploaded & activated.');
                          e.target.value = '';
                        }}
                        className="hidden"
                      />
                    </label>
                    {activePrincipalStampUrl !== DEFAULT_PRINCIPAL_STAMP_URL && (
                      <button
                        type="button"
                        onClick={async () => {
                          const next = buildMergedSettings({
                            principalStampUrl: DEFAULT_PRINCIPAL_STAMP_URL,
                          });
                          setSettingsDraft(next);
                          await onUpdateSettings(next);
                          notify('Restored attached Principal official stamp.');
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-2 text-xs font-semibold text-[#6B21A8] bg-[#FAF5FF] border border-[#E9D5FF] rounded-lg hover:bg-[#F3E8FF]"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>Restore Attached</span>
                      </button>
                    )}
                  </div>
                </div>

                {/* 3. Class Teacher Signature */}
                <div className="bg-white border border-[#E5E0D8] rounded-xl p-5 space-y-4 flex flex-col justify-between">
                  <div className="space-y-4">
                    <div className="flex items-start justify-between gap-2 border-b border-[#E5E0D8] pb-3">
                      <div>
                        <p className="text-[11px] uppercase tracking-wider font-bold text-[#9A3412]">
                          Left / Class Signatory
                        </p>
                        <h4 className="font-display text-lg font-bold text-[#1C1917]">
                          Class Teacher Signature
                        </h4>
                        <p className="text-[11px] text-[#78716C]">कक्षाध्यापक (Class Teacher) हस्ताक्षर</p>
                      </div>
                      {activeClassTeacherSigUrl && (
                        <button
                          type="button"
                          onClick={async () => {
                            const next = buildMergedSettings({
                              classTeacherSignatureUrl: REMOVED_ASSET_SENTINEL,
                            });
                            setSettingsDraft(next);
                            await onUpdateSettings(next);
                            notify('Class Teacher signature deleted.');
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] rounded-lg hover:bg-[#FEE2E2] shrink-0"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Delete</span>
                        </button>
                      )}
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-[#44403C] mb-1">
                        Class Teacher / Exam Coordinator Name
                      </label>
                      <input
                        type="text"
                        value={settingsDraft.classTeacherName || ''}
                        onChange={(e) =>
                          setSettingsDraft({ ...settingsDraft, classTeacherName: e.target.value })
                        }
                        placeholder="e.g. Sri Rajeshwar Prasad Verma"
                        className="w-full px-3 py-2 text-xs border border-[#D6CEBE] rounded-lg"
                      />
                    </div>

                    <div className="h-28 rounded-lg border border-dashed border-[#D6CEBE] bg-[#FBF9F5] flex flex-col items-center justify-center p-3">
                      {activeClassTeacherSigUrl ? (
                        <InkDarkenImg
                          src={activeClassTeacherSigUrl}
                          mode="signature"
                          alt="Class Teacher Signature"
                          className="max-h-20 max-w-full"
                        />
                      ) : (
                        <p className="text-xs text-[#78716C] text-center">
                          No Class Teacher signature uploaded yet. Upload PNG/JPG below.
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <label className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-white bg-[#9A3412] rounded-lg cursor-pointer hover:bg-[#7C2D12]">
                      <Upload className="w-3.5 h-3.5" />
                      <span>
                        {activeClassTeacherSigUrl ? 'Replace Signature' : 'Upload Signature'}
                      </span>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={async (e) => {
                          const file = e.target.files?.[0];
                          if (!file) return;
                          const sigUrl = await compressSignatureFile(file, 1200, 460);
                          const next = buildMergedSettings({ classTeacherSignatureUrl: sigUrl });
                          setSettingsDraft(next);
                          await onUpdateSettings(next);
                          notify('Class Teacher signature uploaded & activated.');
                          e.target.value = '';
                        }}
                        className="hidden"
                      />
                    </label>
                    <button
                      type="button"
                      onClick={async () => {
                        const next = buildMergedSettings({});
                        setSettingsDraft(next);
                        await onUpdateSettings(next);
                        notify('Class Teacher name saved.');
                      }}
                      className="px-3 py-2 text-xs font-semibold text-[#1C1917] border border-[#D6CEBE] rounded-lg hover:bg-[#F5F0E6]"
                    >
                      Save Name
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: STAFF, CLASS TEACHER ASSIGNMENT & PORTAL LOGIN PASSWORDS */}
          {activeTab === 'staff' && (
            <div className="space-y-6">
              <form
                autoComplete="off"
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (!staffForm.name.trim()) {
                    flagError('Staff Full Name is required.');
                    return;
                  }
                  if (!staffForm.pranNumber.trim() || staffForm.pranNumber.trim().length < 4) {
                    flagError('Mandatory PRAN Number is required for Staff registration.');
                    return;
                  }
                  if (!isValidDateDdMmYyyy(staffForm.dateOfJoining)) {
                    flagError(
                      'Date of Joining must be in mandatory DD/MM/YYYY format (e.g. 15/08/2023).'
                    );
                    return;
                  }
                  if (!isValidMobile10(staffForm.mobileForIdCard)) {
                    flagError('Please enter a valid 10-digit mandatory Mobile Number.');
                    return;
                  }
                  if (!isValidOptionalMobile(staffForm.alternateMobile)) {
                    flagError('Alternate Mobile Number must be 10 digits (or leave blank).');
                    return;
                  }
                  if (!isValidOptionalEmail(staffForm.email)) {
                    flagError('Please enter a valid Email ID (or leave blank).');
                    return;
                  }
                  if (
                    staffLoginPasswordDraft.trim() &&
                    staffLoginPasswordDraft.trim().length < 4
                  ) {
                    flagError('Staff login password must be at least 4 characters (or leave blank).');
                    return;
                  }

                  const cleanYear = extractYearFromDdMmYyyy(
                    staffForm.dateOfJoining,
                    staffForm.joiningYear || '2026'
                  );
                  const cleanAssignedCls = staffForm.assignedClass.trim();
                  const isCt = Boolean(cleanAssignedCls);

                  if (staffEditId) {
                    const existingStaff = staffList.find((s) => s.id === staffEditId);
                    const preservedApproval: ApprovalStatus = staffForm.downloadApproved
                      ? 'Approved'
                      : existingStaff?.approvalStatus === 'Rejected'
                      ? 'Rejected'
                      : 'Pending';
                    await onUpdateStaff({
                      ...existingStaff,
                      ...staffForm,
                      teacherType: staffForm.teacherType || 'District',
                      joiningYear: cleanYear,
                      isClassTeacher: isCt,
                      assignedClass: cleanAssignedCls,
                      approvalStatus: preservedApproval,
                      downloadApproved: preservedApproval === 'Approved',
                      id: staffEditId,
                    });
                    if (staffLoginPasswordDraft.trim()) {
                      await onSetStaffPassword(staffEditId, staffLoginPasswordDraft.trim(), false);
                    }
                    notify(`Staff updated: ${staffForm.name}`);
                  } else {
                    const res = await onRegisterStaff({
                      staffCode: staffForm.staffCode || `UMVG-STF-${staffList.length + 1}`,
                      name: staffForm.name,
                      nameHi: staffForm.nameHi,
                      designation: staffForm.designation,
                      subject: staffForm.subject || 'General',
                      qualification: staffForm.qualification,
                      teacherType: staffForm.teacherType || 'District',
                      joiningYear: cleanYear,
                      dateOfJoining: staffForm.dateOfJoining.trim(),
                      dob: staffForm.dob.trim(),
                      pranNumber: staffForm.pranNumber.trim(),
                      mobileForIdCard: staffForm.mobileForIdCard.trim(),
                      alternateMobile: staffForm.alternateMobile.trim(),
                      bloodGroup: staffForm.bloodGroup,
                      email: staffForm.email.trim(),
                      correspondenceAddress: staffForm.correspondenceAddress,
                      photoDataUrl: staffForm.photoDataUrl || SCHOOL_IMAGES.teacherMale,
                      downloadApproved: staffForm.downloadApproved,
                      approvalStatus: 'Approved',
                      isClassTeacher: isCt,
                      assignedClass: cleanAssignedCls,
                    });
                    if (res?.member && staffLoginPasswordDraft.trim()) {
                      await onSetStaffPassword(res.member.id, staffLoginPasswordDraft.trim(), false);
                    }
                    notify('New staff member added.');
                  }
                  setStaffEditId(undefined);
                  setStaffLoginPasswordDraft('');
                  setStaffForm({
                    staffCode: '',
                    name: '',
                    nameHi: '',
                    designation: 'TGT (BPSC TRE 1)',
                    subject: '',
                    qualification: '',
                    teacherType: 'District',
                    joiningYear: '2026',
                    dateOfJoining: '',
                    dob: '',
                    pranNumber: '',
                    mobileForIdCard: '',
                    alternateMobile: '',
                    bloodGroup: '',
                    email: '',
                    correspondenceAddress: '',
                    photoDataUrl: '',
                    isActive: true,
                    downloadApproved: true,
                    assignedClass: '',
                  });
                }}
                className="bg-white border border-[#E5E0D8] rounded-xl p-5 space-y-4"
              >
                <div className="flex items-center justify-between border-b border-[#E5E0D8] pb-2">
                  <div>
                    <h3 className="font-display text-lg font-bold text-[#1C1917]">
                      {staffEditId
                        ? 'Edit Staff, कक्षाध्यापक (Class Teacher) & Login Access'
                        : 'Add New Staff & Assign कक्षाध्यापक (Class Teacher) (PRAN & DOJ Mandatory)'}
                    </h3>
                    <p className="text-[11px] text-[#57534E]">
                      Assign any registered teacher as कक्षाध्यापक (Class Teacher) for Class 6–12 so they can manage
                      admissions, student I-cards, and marksheet entry/publishing for their class.
                    </p>
                  </div>
                  {staffEditId && (
                    <button
                      type="button"
                      onClick={() => {
                        setStaffEditId(undefined);
                        setStaffLoginPasswordDraft('');
                        setStaffForm({
                          staffCode: '',
                          name: '',
                          nameHi: '',
                          designation: 'TGT (BPSC TRE 1)',
                          subject: '',
                          qualification: '',
                          teacherType: 'District',
                          joiningYear: '2026',
                          dateOfJoining: '',
                          dob: '',
                          pranNumber: '',
                          mobileForIdCard: '',
                          alternateMobile: '',
                          bloodGroup: '',
                          email: '',
                          correspondenceAddress: '',
                          photoDataUrl: '',
                          isActive: true,
                          downloadApproved: true,
                          assignedClass: '',
                        });
                      }}
                      className="text-xs text-[#9A3412] underline shrink-0"
                    >
                      Clear Edit
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <input
                    type="text"
                    required
                    placeholder="Full Name (English) *"
                    value={staffForm.name}
                    onChange={(e) => setStaffForm({ ...staffForm, name: e.target.value })}
                    className="px-3 py-2 text-xs border border-[#D6CEBE] rounded-lg"
                  />
                  <input
                    type="text"
                    placeholder="Name in Hindi"
                    value={staffForm.nameHi}
                    onChange={(e) => setStaffForm({ ...staffForm, nameHi: e.target.value })}
                    className="px-3 py-2 text-xs border border-[#D6CEBE] rounded-lg"
                  />
                  <input
                    type="text"
                    placeholder="Staff Code (e.g. UMVG-STF-06)"
                    value={staffForm.staffCode}
                    onChange={(e) => setStaffForm({ ...staffForm, staffCode: e.target.value })}
                    className="px-3 py-2 text-xs border border-[#D6CEBE] rounded-lg font-mono-tabular"
                  />
                  <StaffDesignationField
                    required
                    placeholder="Designation *"
                    value={staffForm.designation}
                    onChange={(next) => setStaffForm({ ...staffForm, designation: next })}
                    className="px-3 py-2 text-xs border border-[#D6CEBE] rounded-lg bg-white"
                    selectClassName="px-2 py-2 text-xs border border-[#D6CEBE] rounded-lg bg-[#FBF9F5] shrink-0"
                  />
                  <input
                    type="text"
                    placeholder="Subject *"
                    value={staffForm.subject}
                    onChange={(e) => setStaffForm({ ...staffForm, subject: e.target.value })}
                    className="px-3 py-2 text-xs border border-[#D6CEBE] rounded-lg"
                  />
                  <CadreTypeField
                    value={staffForm.teacherType}
                    onChange={(next) => setStaffForm({ ...staffForm, teacherType: next })}
                    className="px-3 py-2 text-xs border border-[#D6CEBE] rounded-lg bg-white"
                    selectClassName="px-2 py-2 text-xs border border-[#D6CEBE] rounded-lg bg-[#FBF9F5] shrink-0"
                  />
                  <input
                    type="text"
                    required
                    placeholder="PRAN Number * (e.g. 110098451201)"
                    value={staffForm.pranNumber}
                    onChange={(e) => setStaffForm({ ...staffForm, pranNumber: e.target.value })}
                    className="px-3 py-2 text-xs border border-[#D6CEBE] rounded-lg font-mono-tabular"
                  />
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={10}
                    required
                    placeholder="Date of Joining (DD/MM/YYYY) *"
                    value={staffForm.dateOfJoining}
                    onChange={(e) => {
                      const val = formatDateInputDdMmYyyy(e.target.value, staffForm.dateOfJoining);
                      setStaffForm({
                        ...staffForm,
                        dateOfJoining: val,
                        joiningYear: extractYearFromDdMmYyyy(val, staffForm.joiningYear),
                      });
                    }}
                    className="px-3 py-2 text-xs border border-[#D6CEBE] rounded-lg font-mono-tabular"
                  />
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={10}
                    placeholder="Date of Birth (DD/MM/YYYY)"
                    value={staffForm.dob}
                    onChange={(e) =>
                      setStaffForm({
                        ...staffForm,
                        dob: formatDateInputDdMmYyyy(e.target.value, staffForm.dob),
                      })
                    }
                    className="px-3 py-2 text-xs border border-[#D6CEBE] rounded-lg font-mono-tabular"
                  />
                  <input
                    type="tel"
                    required
                    placeholder="Mobile Number (Mandatory) *"
                    value={staffForm.mobileForIdCard}
                    onChange={(e) =>
                      setStaffForm({ ...staffForm, mobileForIdCard: e.target.value })
                    }
                    className="px-3 py-2 text-xs border border-[#D6CEBE] rounded-lg font-mono-tabular"
                  />
                  <input
                    type="tel"
                    placeholder="Alternate Mobile (Optional)"
                    value={staffForm.alternateMobile}
                    onChange={(e) =>
                      setStaffForm({ ...staffForm, alternateMobile: e.target.value })
                    }
                    className="px-3 py-2 text-xs border border-[#D6CEBE] rounded-lg font-mono-tabular"
                  />
                  <input
                    type="email"
                    placeholder="Staff Email ID (Optional · Back of I-Card)"
                    value={staffForm.email}
                    onChange={(e) => setStaffForm({ ...staffForm, email: e.target.value })}
                    className="px-3 py-2 text-xs border border-[#D6CEBE] rounded-lg"
                  />
                  <input
                    type="text"
                    placeholder="Qualification (e.g. M.Sc., B.Ed.)"
                    value={staffForm.qualification}
                    onChange={(e) => setStaffForm({ ...staffForm, qualification: e.target.value })}
                    className="px-3 py-2 text-xs border border-[#D6CEBE] rounded-lg"
                  />
                  <BloodGroupField
                    value={staffForm.bloodGroup}
                    onChange={(next) => setStaffForm({ ...staffForm, bloodGroup: next })}
                    className="px-3 py-2 text-xs border border-[#D6CEBE] rounded-lg bg-white"
                  />
                  <select
                    value={staffForm.assignedClass}
                    onChange={(e) =>
                      setStaffForm({ ...staffForm, assignedClass: e.target.value })
                    }
                    aria-label="Assign कक्षाध्यापक (Class Teacher)"
                    className="px-3 py-2 text-xs border border-[#15803D] rounded-lg bg-[#F0FDF4] font-semibold text-[#166534]"
                  >
                    <option value="">कक्षाध्यापक (Class Teacher): Not Assigned</option>
                    {CLASS_OPTIONS.map((cls) => (
                      <option key={cls} value={cls}>
                        Assign कक्षाध्यापक (Class Teacher): {cls}
                      </option>
                    ))}
                  </select>
                  <input
                    type="password"
                    autoComplete="new-password"
                    placeholder="Staff Login Password (Optional · or staff sets on 1st login)"
                    value={staffLoginPasswordDraft}
                    onChange={(e) => setStaffLoginPasswordDraft(e.target.value)}
                    className="px-3 py-2 text-xs border border-[#D6CEBE] rounded-lg"
                  />
                  <input
                    type="text"
                    placeholder="Correspondence Address (for Back of I-Card)"
                    value={staffForm.correspondenceAddress}
                    onChange={(e) =>
                      setStaffForm({ ...staffForm, correspondenceAddress: e.target.value })
                    }
                    className="px-3 py-2 text-xs border border-[#D6CEBE] rounded-lg"
                  />
                  <div className="sm:col-span-3 flex items-center gap-2 pt-1">
                    <label className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold bg-[#FBF9F5] border border-[#D6CEBE] rounded-lg cursor-pointer hover:bg-[#F2EDE4]">
                      <Upload className="w-3.5 h-3.5" />
                      <span>Upload Staff Photo</span>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={(e) =>
                          handleImageSelect(
                            e,
                            (url) => setStaffForm((p) => ({ ...p, photoDataUrl: url })),
                            380,
                            380
                          )
                        }
                        className="hidden"
                      />
                    </label>
                    {staffForm.photoDataUrl && (
                      <img
                        src={staffForm.photoDataUrl}
                        alt="Staff preview"
                        className="w-9 h-9 rounded object-cover border"
                      />
                    )}
                    <button
                      type="submit"
                      className="submit-finger-btn ml-auto inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#1E3A8A] rounded-lg hover:bg-[#172554]"
                    >
                      <Save className="w-3.5 h-3.5" />
                      <span>{staffEditId ? 'Save Staff Changes' : 'Add Staff Member'}</span>
                      <SubmitFingerTap />
                    </button>
                  </div>
                </div>
              </form>

              {passwordEditStaffId && (
                <div className="bg-[#FFFBEB] border border-[#FDE68A] rounded-xl p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
                  <div>
                    <p className="font-bold text-[#92400E]">
                      Set / Reset Staff Login Password:{' '}
                      {staffList.find((s) => s.id === passwordEditStaffId)?.name}
                    </p>
                    <p className="text-[11px] text-[#78716C]">
                      Staff can log in at Staff Login tab using their Staff Code / Mobile + this password.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      type="password"
                      autoComplete="new-password"
                      value={inlinePasswordValue}
                      onChange={(e) => setInlinePasswordValue(e.target.value)}
                      placeholder="New Password (min 4 chars)"
                      className="px-3 py-1.5 text-xs border border-[#D6CEBE] rounded-lg bg-white"
                    />
                    <button
                      type="button"
                      onClick={async () => {
                        const res = await onSetStaffPassword(
                          passwordEditStaffId,
                          inlinePasswordValue,
                          false
                        );
                        if (!res.success) {
                          flagError(res.error || 'Could not update password.');
                          return;
                        }
                        notify('Staff login password saved.');
                        setInlinePasswordValue('');
                        setPasswordEditStaffId(null);
                      }}
                      className="px-3 py-1.5 font-semibold text-white bg-[#1E3A8A] rounded-lg hover:bg-[#172554]"
                    >
                      Save Password
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        const res = await onSetStaffPassword(passwordEditStaffId, '', true);
                        if (!res.success) {
                          flagError(res.error || 'Could not clear staff password.');
                          return;
                        }
                        notify('Password reset. Staff can use First-Time Password Setup.');
                        setInlinePasswordValue('');
                        setPasswordEditStaffId(null);
                      }}
                      className="px-3 py-1.5 font-semibold text-[#9A3412] bg-white border border-[#FED7AA] rounded-lg hover:bg-[#FFF7ED]"
                    >
                      Clear / Allow Self Setup
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setInlinePasswordValue('');
                        setPasswordEditStaffId(null);
                      }}
                      className="px-2.5 py-1.5 text-[#57534E] hover:text-[#1C1917]"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              )}

              <div className="bg-white border border-[#E5E0D8] rounded-xl p-5 space-y-3 overflow-x-auto">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h4 className="font-display text-base font-bold text-[#1C1917]">
                    Staff Roster ({staffList.length})
                  </h4>
                  <button
                    type="button"
                    onClick={() => {
                      setBulkInitialTarget('staff');
                      setActiveTab('bulk-icards');
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#9A3412] rounded-lg hover:bg-[#7C2D12]"
                  >
                    <CreditCard className="w-3.5 h-3.5" />
                    <span>Bulk Download Staff I-Cards (JPG / PDF)</span>
                  </button>
                </div>
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-[#E5E0D8] uppercase text-[#78716C]">
                      <th className="py-2 pr-3">Photo &amp; Name</th>
                      <th className="py-2 pr-3">Code / PRAN / DOJ</th>
                      <th className="py-2 pr-3">कक्षाध्यापक (Class Teacher)</th>
                      <th className="py-2 pr-3">I-Card Approval</th>
                      <th className="py-2 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E5E0D8]">
                    {staffList.map((st) => {
                      const status = resolveApprovalStatus(
                        st.approvalStatus,
                        st.downloadApproved ?? true
                      );
                      return (
                        <tr key={st.id}>
                          <td className="py-2.5 pr-3">
                            <div className="flex items-center gap-2.5">
                              {st.photoDataUrl && (
                                <img
                                  src={st.photoDataUrl}
                                  alt={st.name}
                                  className="w-9 h-9 rounded object-cover border shrink-0"
                                />
                              )}
                              <div>
                                <p className="font-semibold text-[#1C1917]">{st.name}</p>
                                <p className="text-[11px] text-[#57534E]">
                                  {st.designation} · {st.teacherType}
                                  {st.bloodGroup ? ` · ${st.bloodGroup}` : ''}
                                </p>
                              </div>
                            </div>
                          </td>
                          <td className="py-2.5 pr-3 font-mono-tabular">
                            <p className="font-semibold text-[#1C1917]">{st.staffCode}</p>
                            <p className="text-[11px] text-[#1E3A8A]">
                              PRAN: {st.pranNumber || '—'}
                            </p>
                            <p className="text-[11px] text-[#57534E]">
                              DOJ: {formatAnyDateToDdMmYyyy(st.dateOfJoining, st.joiningYear)}
                              {st.dob ? ` · DOB: ${st.dob}` : ''}
                            </p>
                          </td>
                          <td className="py-2.5 pr-3">
                            <select
                              aria-label={`Assign कक्षाध्यापक (Class Teacher) for ${st.name}`}
                              value={st.isClassTeacher && st.assignedClass ? st.assignedClass : ''}
                              onChange={async (e) => {
                                await onAssignClassTeacher(st.id, e.target.value);
                                notify(
                                  e.target.value
                                    ? `${st.name} assigned as कक्षाध्यापक (Class Teacher) (${e.target.value}).`
                                    : `Removed कक्षाध्यापक (Class Teacher) role from ${st.name}.`
                                );
                              }}
                              className={`px-2.5 py-1.5 text-xs border rounded-lg font-semibold ${
                                st.isClassTeacher && st.assignedClass
                                  ? 'bg-[#F0FDF4] text-[#15803D] border-[#86EFAC]'
                                  : 'bg-white text-[#57534E] border-[#D6CEBE]'
                              }`}
                            >
                              <option value="">Not Assigned (कक्षाध्यापक नहीं)</option>
                              {CLASS_OPTIONS.map((cls) => (
                                <option key={cls} value={cls}>
                                  कक्षाध्यापक (Class Teacher): {cls}
                                </option>
                              ))}
                            </select>
                          </td>
                          <td className="py-2.5 pr-3 whitespace-nowrap">
                            {renderAdminStatusBadge(status)}
                          </td>
                          <td className="py-2.5 text-right space-x-2 whitespace-nowrap">
                            <button
                              type="button"
                              disabled={status === 'Approved'}
                              onClick={() => {
                                onSetStaffApproval(st.id, 'Approved');
                                notify(`Approved Staff I-Card: ${st.name}`);
                              }}
                              className="text-[#15803D] font-semibold hover:underline disabled:opacity-40"
                            >
                              Approve
                            </button>
                            <button
                              type="button"
                              disabled={status === 'Rejected'}
                              onClick={() => {
                                onSetStaffApproval(st.id, 'Rejected');
                                notify(`Rejected Staff I-Card: ${st.name}`);
                              }}
                              className="text-[#9A3412] font-semibold hover:underline disabled:opacity-40"
                            >
                              Reject
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setPasswordEditStaffId(st.id);
                                setInlinePasswordValue('');
                              }}
                              className="inline-flex items-center gap-1 text-[#9A3412] font-semibold hover:underline"
                            >
                              <KeyRound className="w-3.5 h-3.5" />
                              <span>Pass</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setStaffEditId(st.id);
                                setStaffLoginPasswordDraft('');
                                setStaffForm({
                                  staffCode: st.staffCode,
                                  name: st.name,
                                  nameHi: st.nameHi || '',
                                  designation: st.designation,
                                  subject: st.subject,
                                  qualification: st.qualification || '',
                                  teacherType: st.teacherType || 'District',
                                  joiningYear: st.joiningYear || '2024',
                                  dateOfJoining: formatAnyDateToDdMmYyyy(
                                    st.dateOfJoining,
                                    st.joiningYear || '2024'
                                  ),
                                  dob: formatIsoToDdMmYyyyIfPresent(st.dob),
                                  pranNumber: st.pranNumber || '',
                                  mobileForIdCard: st.mobileForIdCard || '',
                                  alternateMobile: st.alternateMobile || '',
                                  bloodGroup: st.bloodGroup || '',
                                  email: st.email || '',
                                  correspondenceAddress: st.correspondenceAddress || '',
                                  photoDataUrl: st.photoDataUrl || '',
                                  isActive: st.isActive,
                                  downloadApproved: status === 'Approved',
                                  assignedClass:
                                    st.isClassTeacher && st.assignedClass ? st.assignedClass : '',
                                });
                              }}
                              className="inline-flex items-center gap-1 text-[#1E3A8A] font-semibold hover:underline"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                              <span>Edit</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                onDeleteStaff(st.id);
                                notify(`Deleted staff: ${st.name}`);
                              }}
                              className="inline-flex items-center gap-1 text-[#B91C1C] font-semibold hover:underline"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              <span>Delete</span>
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* TAB 4: LEADERSHIP PROFILES */}
          {activeTab === 'leadership' && (
            <div className="space-y-6">
              <form
                autoComplete="off"
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (!leaderForm.name.trim() || !leaderForm.designation.trim()) {
                    flagError('Official Name and Designation are required.');
                    return;
                  }
                  if (!isValidOptionalMobile(leaderForm.mobile)) {
                    flagError('Mobile Number must be 10 digits (or leave blank).');
                    return;
                  }
                  if (!isValidOptionalMobile(leaderForm.alternateMobile)) {
                    flagError('Alternate Mobile must be 10 digits (or leave blank).');
                    return;
                  }
                  if (!isValidOptionalEmail(leaderForm.email)) {
                    flagError('Please enter a valid Email ID (or leave blank).');
                    return;
                  }
                  await onSaveLeader({
                    id: leaderEditId,
                    ...leaderForm,
                    name: leaderForm.name.trim(),
                    designation: leaderForm.designation.trim(),
                    photoDataUrl: leaderForm.photoDataUrl || SCHOOL_IMAGES.principal,
                  });
                  notify(leaderEditId ? 'Leadership profile updated.' : 'Leadership profile added.');
                  setLeaderEditId(undefined);
                  setLeaderForm({
                    seniorityRank: leadershipList.length + 1,
                    authorityLevel: 'Other Official',
                    name: '',
                    nameHi: '',
                    designation: '',
                    designationHi: '',
                    photoDataUrl: '',
                    mobile: '',
                    alternateMobile: '',
                    email: '',
                  });
                }}
                className="bg-white border border-[#E5E0D8] rounded-xl p-5 space-y-4"
              >
                <div className="flex items-center justify-between border-b border-[#E5E0D8] pb-2">
                  <div>
                    <h3 className="font-display text-lg font-bold text-[#1C1917]">
                      {leaderEditId
                        ? 'Edit Education Leadership Profile'
                        : 'Add / Update Leadership & Dignitary Profiles'}
                    </h3>
                    <p className="text-[11px] text-[#57534E]">
                      Shown publicly on the Home Page in seniority order (Education Minister, DEO Buxar,
                      Principal).
                    </p>
                  </div>
                  {leaderEditId && (
                    <button
                      type="button"
                      onClick={() => {
                        setLeaderEditId(undefined);
                        setLeaderForm({
                          seniorityRank: leadershipList.length + 1,
                          authorityLevel: 'Other Official',
                          name: '',
                          nameHi: '',
                          designation: '',
                          designationHi: '',
                          photoDataUrl: '',
                          mobile: '',
                          alternateMobile: '',
                          email: '',
                        });
                      }}
                      className="text-xs text-[#9A3412] underline"
                    >
                      Clear Edit
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <select
                    value={leaderForm.authorityLevel}
                    onChange={(e) =>
                      setLeaderForm({
                        ...leaderForm,
                        authorityLevel: e.target.value as AuthorityLevel,
                      })
                    }
                    className="px-3 py-2 text-xs border border-[#D6CEBE] rounded-lg bg-white"
                  >
                    <option value="Education Minister of Bihar">Education Minister of Bihar</option>
                    <option value="District Education Officer (DEO)">
                      District Education Officer (DEO)
                    </option>
                    <option value="Principal">Principal</option>
                    <option value="Other Official">Other Official</option>
                  </select>
                  <input
                    type="number"
                    min={1}
                    max={20}
                    value={leaderForm.seniorityRank}
                    onChange={(e) =>
                      setLeaderForm({ ...leaderForm, seniorityRank: Number(e.target.value) })
                    }
                    placeholder="Seniority Rank (1 = Top)"
                    className="px-3 py-2 text-xs border border-[#D6CEBE] rounded-lg font-mono-tabular"
                  />
                  <input
                    type="text"
                    required
                    placeholder="Official Name (English) *"
                    value={leaderForm.name}
                    onChange={(e) => setLeaderForm({ ...leaderForm, name: e.target.value })}
                    className="px-3 py-2 text-xs border border-[#D6CEBE] rounded-lg"
                  />
                  <input
                    type="text"
                    placeholder="Official Name (Hindi)"
                    value={leaderForm.nameHi}
                    onChange={(e) => setLeaderForm({ ...leaderForm, nameHi: e.target.value })}
                    className="px-3 py-2 text-xs border border-[#D6CEBE] rounded-lg"
                  />
                  <input
                    type="text"
                    required
                    placeholder="Designation (English) *"
                    value={leaderForm.designation}
                    onChange={(e) => setLeaderForm({ ...leaderForm, designation: e.target.value })}
                    className="px-3 py-2 text-xs border border-[#D6CEBE] rounded-lg"
                  />
                  <input
                    type="text"
                    placeholder="Designation (Hindi)"
                    value={leaderForm.designationHi}
                    onChange={(e) =>
                      setLeaderForm({ ...leaderForm, designationHi: e.target.value })
                    }
                    className="px-3 py-2 text-xs border border-[#D6CEBE] rounded-lg"
                  />
                  <div className="sm:col-span-3 flex items-center gap-3">
                    <label className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold bg-[#FBF9F5] border border-[#D6CEBE] rounded-lg cursor-pointer hover:bg-[#F2EDE4]">
                      <Upload className="w-3.5 h-3.5" />
                      <span>Upload Official Photo</span>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={(e) =>
                          handleImageSelect(
                            e,
                            (url) => setLeaderForm((p) => ({ ...p, photoDataUrl: url })),
                            380,
                            380
                          )
                        }
                        className="hidden"
                      />
                    </label>
                    {leaderForm.photoDataUrl && (
                      <img
                        src={leaderForm.photoDataUrl}
                        alt="Leader preview"
                        className="w-10 h-10 rounded object-cover border"
                      />
                    )}
                    <button
                      type="submit"
                      className="submit-finger-btn ml-auto inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#1E3A8A] rounded-lg hover:bg-[#172554]"
                    >
                      <Save className="w-3.5 h-3.5" />
                      <span>{leaderEditId ? 'Update Leadership' : 'Save Leadership Profile'}</span>
                      <SubmitFingerTap />
                    </button>
                  </div>
                </div>
              </form>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {leadershipList.map((leader) => (
                  <div
                    key={leader.id}
                    className="bg-white border border-[#E5E0D8] rounded-xl p-4 flex flex-col justify-between gap-3"
                  >
                    <div className="flex items-start gap-3">
                      <img
                        src={leader.photoDataUrl || SCHOOL_IMAGES.principal}
                        alt={leader.name}
                        className="w-14 h-16 rounded-lg object-cover border border-[#D6CEBE] shrink-0"
                      />
                      <div className="min-w-0">
                        <p className="text-[10px] font-bold uppercase text-[#9A3412]">
                          Rank #{leader.seniorityRank} · {leader.authorityLevel}
                        </p>
                        <h4 className="font-bold text-sm text-[#1C1917]">{leader.name}</h4>
                        {leader.nameHi && (
                          <p className="text-xs text-[#1E3A8A]">{leader.nameHi}</p>
                        )}
                        <p className="text-xs text-[#57534E]">{leader.designation}</p>
                      </div>
                    </div>
                    <div className="flex items-center justify-end gap-3 pt-2 border-t border-[#E5E0D8] text-xs">
                      <button
                        type="button"
                        onClick={() => {
                          setLeaderEditId(leader.id);
                          setLeaderForm({
                            seniorityRank: leader.seniorityRank,
                            authorityLevel: leader.authorityLevel,
                            name: leader.name,
                            nameHi: leader.nameHi || '',
                            designation: leader.designation,
                            designationHi: leader.designationHi || '',
                            photoDataUrl: leader.photoDataUrl || '',
                            mobile: leader.mobile || '',
                            alternateMobile: leader.alternateMobile || '',
                            email: leader.email || '',
                          });
                        }}
                        className="font-semibold text-[#1E3A8A] hover:underline"
                      >
                        Edit Profile
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteLeader(leader.id)}
                        className="font-semibold text-[#B91C1C] hover:underline"
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* TAB 5: STUDENTS & ID CARDS */}
          {activeTab === 'students' && (
            <div className="space-y-6">
              <form
                autoComplete="off"
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (!stuForm.studentName.trim()) {
                    flagError('Student Name is required.');
                    return;
                  }
                  if (!isValidMobile10(stuForm.phone)) {
                    flagError('Please enter a valid 10-digit mandatory Mobile Number.');
                    return;
                  }
                  if (!isValidOptionalMobile(stuForm.alternatePhone)) {
                    flagError('Alternate Mobile Number must be 10 digits (or leave blank).');
                    return;
                  }
                  if (!isValidOptionalEmail(stuForm.email)) {
                    flagError('Please enter a valid Email ID (or leave blank).');
                    return;
                  }

                  if (stuEditId) {
                    const existingStudent = admissions.find((a) => a.id === stuEditId);
                    const preservedStatus: ApprovalStatus = stuForm.downloadApproved
                      ? 'Approved'
                      : existingStudent?.approvalStatus === 'Rejected' || existingStudent?.status === 'Rejected'
                      ? 'Rejected'
                      : 'Pending';
                    await onUpdateAdmission({
                      ...existingStudent,
                      ...stuForm,
                      motherName: stuForm.motherName.trim() || existingStudent?.motherName || 'Guardian',
                      dob: stuForm.dob.trim() || existingStudent?.dob || '2010-01-01',
                      address: stuForm.address.trim() || existingStudent?.address || settings.address,
                      status: preservedStatus,
                      approvalStatus: preservedStatus,
                      downloadApproved: preservedStatus === 'Approved',
                      id: stuEditId,
                    });
                    notify(`Student record updated: ${stuForm.studentName}`);
                  } else {
                    await onSubmitAdmission({
                      ...stuForm,
                      motherName: stuForm.motherName.trim() || 'Guardian',
                      dob: stuForm.dob.trim() || '2010-01-01',
                      address: stuForm.address.trim() || settings.address,
                      admissionNo:
                        stuForm.admissionNo ||
                        `UMVG-2026-${String(admissions.length + 101).padStart(3, '0')}`,
                      photoDataUrl: stuForm.photoDataUrl || SCHOOL_IMAGES.classroom,
                    });
                    notify('New student added & approved.');
                  }
                  setStuEditId(undefined);
                  setStuForm({
                    admissionNo: '',
                    studentName: '',
                    fatherName: '',
                    motherName: '',
                    dob: '',
                    gender: 'Male',
                    className: 'Class 10',
                    stream: 'General',
                    rollNo: '',
                    category: 'OBC',
                    phone: '',
                    alternatePhone: '',
                    email: '',
                    bloodGroup: '',
                    address: '',
                    academicYear: '2026-27',
                    photoDataUrl: '',
                    status: 'Approved',
                    downloadApproved: true,
                  });
                }}
                className="bg-white border border-[#E5E0D8] rounded-xl p-5 space-y-4"
              >
                <div className="flex items-center justify-between border-b border-[#E5E0D8] pb-2">
                  <h3 className="font-display text-lg font-bold text-[#1C1917]">
                    {stuEditId ? 'Edit Student Details & I-Card' : 'Add Student Record'}
                  </h3>
                  {stuEditId && (
                    <button
                      type="button"
                      onClick={() => {
                        setStuEditId(undefined);
                        setStuForm({
                          admissionNo: '',
                          studentName: '',
                          fatherName: '',
                          motherName: '',
                          dob: '',
                          gender: 'Male',
                          className: 'Class 10',
                          stream: 'General',
                          rollNo: '',
                          category: 'OBC',
                          phone: '',
                          alternatePhone: '',
                          email: '',
                          bloodGroup: '',
                          address: '',
                          academicYear: '2026-27',
                          photoDataUrl: '',
                          status: 'Approved',
                          downloadApproved: true,
                        });
                      }}
                      className="text-xs text-[#9A3412] underline"
                    >
                      Clear Edit
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <input
                    type="text"
                    required
                    placeholder="Student Name *"
                    value={stuForm.studentName}
                    onChange={(e) => setStuForm({ ...stuForm, studentName: e.target.value })}
                    className="px-3 py-2 text-xs border border-[#D6CEBE] rounded-lg"
                  />
                  <input
                    type="text"
                    required
                    placeholder="Father's Name *"
                    value={stuForm.fatherName}
                    onChange={(e) => setStuForm({ ...stuForm, fatherName: e.target.value })}
                    className="px-3 py-2 text-xs border border-[#D6CEBE] rounded-lg"
                  />
                  <input
                    type="text"
                    placeholder="Mother's Name"
                    value={stuForm.motherName}
                    onChange={(e) => setStuForm({ ...stuForm, motherName: e.target.value })}
                    className="px-3 py-2 text-xs border border-[#D6CEBE] rounded-lg"
                  />
                  <input
                    type="text"
                    placeholder="Admission No"
                    value={stuForm.admissionNo}
                    onChange={(e) => setStuForm({ ...stuForm, admissionNo: e.target.value })}
                    className="px-3 py-2 text-xs border border-[#D6CEBE] rounded-lg font-mono-tabular"
                  />
                  <input
                    type="text"
                    placeholder="Roll No"
                    value={stuForm.rollNo}
                    onChange={(e) => setStuForm({ ...stuForm, rollNo: e.target.value })}
                    className="px-3 py-2 text-xs border border-[#D6CEBE] rounded-lg font-mono-tabular"
                  />
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={10}
                    placeholder="Date of Birth (DD/MM/YYYY)"
                    value={stuForm.dob}
                    onChange={(e) =>
                      setStuForm({
                        ...stuForm,
                        dob: formatDateInputDdMmYyyy(e.target.value, stuForm.dob),
                      })
                    }
                    className="px-3 py-2 text-xs border border-[#D6CEBE] rounded-lg font-mono-tabular"
                  />
                  <input
                    type="tel"
                    required
                    placeholder="Registered Mobile (Mandatory) *"
                    value={stuForm.phone}
                    onChange={(e) => setStuForm({ ...stuForm, phone: e.target.value })}
                    className="px-3 py-2 text-xs border border-[#D6CEBE] rounded-lg font-mono-tabular"
                  />
                  <input
                    type="tel"
                    placeholder="Alternate Mobile (Optional)"
                    value={stuForm.alternatePhone}
                    onChange={(e) => setStuForm({ ...stuForm, alternatePhone: e.target.value })}
                    className="px-3 py-2 text-xs border border-[#D6CEBE] rounded-lg font-mono-tabular"
                  />
                  <input
                    type="email"
                    placeholder="Email ID (Optional)"
                    value={stuForm.email}
                    onChange={(e) => setStuForm({ ...stuForm, email: e.target.value })}
                    className="px-3 py-2 text-xs border border-[#D6CEBE] rounded-lg"
                  />
                  <select
                    value={stuForm.className}
                    onChange={(e) => setStuForm({ ...stuForm, className: e.target.value })}
                    className="px-3 py-2 text-xs border border-[#D6CEBE] rounded-lg bg-white"
                  >
                    {CLASS_OPTIONS.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                  <BloodGroupField
                    value={stuForm.bloodGroup}
                    onChange={(next) => setStuForm({ ...stuForm, bloodGroup: next })}
                    className="px-3 py-2 text-xs border border-[#D6CEBE] rounded-lg bg-white"
                  />
                  <input
                    type="text"
                    placeholder="Address"
                    value={stuForm.address}
                    onChange={(e) => setStuForm({ ...stuForm, address: e.target.value })}
                    className="px-3 py-2 text-xs border border-[#D6CEBE] rounded-lg"
                  />
                  <div className="flex items-center gap-2">
                    <label className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold bg-[#FBF9F5] border border-[#D6CEBE] rounded-lg cursor-pointer hover:bg-[#F2EDE4]">
                      <Upload className="w-3.5 h-3.5" />
                      <span>Photo</span>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={(e) =>
                          handleImageSelect(
                            e,
                            (url) => setStuForm((p) => ({ ...p, photoDataUrl: url })),
                            360,
                            360
                          )
                        }
                        className="hidden"
                      />
                    </label>
                    <button
                      type="submit"
                      className="submit-finger-btn ml-auto inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#1E3A8A] rounded-lg hover:bg-[#172554]"
                    >
                      <Save className="w-3.5 h-3.5" />
                      <span>{stuEditId ? 'Save Student' : 'Add Student'}</span>
                      <SubmitFingerTap />
                    </button>
                  </div>
                </div>
              </form>

              <div className="bg-white border border-[#E5E0D8] rounded-xl p-5 space-y-3 overflow-x-auto">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h4 className="font-display text-base font-bold text-[#1C1917]">
                    Student Directory ({admissions.length})
                  </h4>
                  <button
                    type="button"
                    onClick={() => {
                      setBulkInitialTarget('students');
                      setActiveTab('bulk-icards');
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#1E3A8A] rounded-lg hover:bg-[#172554]"
                  >
                    <CreditCard className="w-3.5 h-3.5" />
                    <span>Bulk Download Student I-Cards (JPG / PDF)</span>
                  </button>
                </div>
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-[#E5E0D8] uppercase text-[#78716C]">
                      <th className="py-2 pr-3">Student</th>
                      <th className="py-2 pr-3">Class &amp; Roll</th>
                      <th className="py-2 pr-3">Mobile / Email</th>
                      <th className="py-2 pr-3">Approval</th>
                      <th className="py-2 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E5E0D8]">
                    {admissions.map((adm) => {
                      const status = resolveApprovalStatus(
                        adm.approvalStatus || adm.status,
                        adm.downloadApproved ?? adm.status === 'Approved'
                      );
                      return (
                        <tr key={adm.id}>
                          <td className="py-2.5 pr-3">
                            <p className="font-semibold text-[#1C1917]">{adm.studentName}</p>
                            <p className="text-[11px] text-[#78716C]">
                              {adm.admissionNo} · S/o {adm.fatherName}
                            </p>
                          </td>
                          <td className="py-2.5 pr-3">
                            {adm.className} {adm.rollNo ? `· Roll ${adm.rollNo}` : ''}
                          </td>
                          <td className="py-2.5 pr-3 font-mono-tabular">
                            <span>{adm.phone}</span>
                            {adm.alternatePhone && (
                              <span className="block text-[11px] text-[#57534E]">
                                Alt: {adm.alternatePhone}
                              </span>
                            )}
                            {adm.email && (
                              <span className="block text-[11px] text-[#78716C] font-sans">
                                {adm.email}
                              </span>
                            )}
                          </td>
                          <td className="py-2.5 pr-3 whitespace-nowrap">
                            {renderAdminStatusBadge(status)}
                          </td>
                          <td className="py-2.5 text-right space-x-2 whitespace-nowrap">
                            <button
                              type="button"
                              disabled={status === 'Approved'}
                              onClick={() => {
                                onSetAdmissionApproval(adm.id, 'Approved');
                                notify(`Approved student record: ${adm.studentName}`);
                              }}
                              className="text-[#15803D] font-semibold hover:underline disabled:opacity-40"
                            >
                              Approve
                            </button>
                            <button
                              type="button"
                              disabled={status === 'Rejected'}
                              onClick={() => {
                                onSetAdmissionApproval(adm.id, 'Rejected');
                                notify(`Rejected student record: ${adm.studentName}`);
                              }}
                              className="text-[#9A3412] font-semibold hover:underline disabled:opacity-40"
                            >
                              Reject
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setStuEditId(adm.id);
                                setStuForm({
                                  admissionNo: adm.admissionNo,
                                  studentName: adm.studentName,
                                  fatherName: adm.fatherName,
                                  motherName: adm.motherName,
                                  dob: formatIsoToDdMmYyyyIfPresent(adm.dob),
                                  gender: adm.gender,
                                  className: adm.className,
                                  stream: adm.stream || 'General',
                                  rollNo: adm.rollNo || '',
                                  category: adm.category,
                                  phone: adm.phone,
                                  alternatePhone: adm.alternatePhone || '',
                                  email: adm.email || '',
                                  bloodGroup: adm.bloodGroup || '',
                                  address: adm.address,
                                  academicYear: adm.academicYear,
                                  photoDataUrl: adm.photoDataUrl || '',
                                  status: adm.status,
                                  downloadApproved: status === 'Approved',
                                });
                              }}
                              className="inline-flex items-center gap-1 text-[#1E3A8A] font-semibold hover:underline"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                              <span>Edit</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                onDeleteAdmission(adm.id);
                                notify(`Deleted student: ${adm.studentName}`);
                              }}
                              className="inline-flex items-center gap-1 text-[#B91C1C] font-semibold hover:underline"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              <span>Delete</span>
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* TAB 6: PHOTO GALLERY & OCCASIONS */}
          {activeTab === 'occasions' && (
            <div className="space-y-6">
              <form
                autoComplete="off"
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (!occForm.photoDataUrl) {
                    flagError(
                      'Please upload/select a photo first. / कृपया पहले गैलरी के लिए एक फोटो अपलोड करें।'
                    );
                    return;
                  }
                  const normalizedPayload = {
                    ...occForm,
                    eventDate:
                      formatDdMmYyyyToIsoIfValid(occForm.eventDate) ||
                      new Date().toISOString().slice(0, 10),
                    title: occForm.title.trim() || 'School Gallery Photo',
                    titleHi:
                      occForm.titleHi.trim() ||
                      (!occForm.title.trim() ? 'विद्यालय गैलरी फोटो' : ''),
                  };
                  if (occEditId) {
                    await onUpdateOccasion({
                      id: occEditId,
                      ...normalizedPayload,
                    });
                    notify('Gallery photo updated. / गैलरी फोटो अपडेट हो गई।');
                  } else {
                    await onAddOccasion(normalizedPayload);
                    notify(
                      'Gallery photo uploaded to Home page! / नई गैलरी फोटो होम पेज पर जुड़ गई है।'
                    );
                  }
                  setOccEditId(undefined);
                  setOccForm({
                    title: '',
                    titleHi: '',
                    category: 'School Event',
                    eventDate: formatIsoToDdMmYyyyIfPresent(new Date().toISOString().slice(0, 10)),
                    caption: '',
                    photoDataUrl: '',
                  });
                }}
                className="bg-white border border-[#E5E0D8] rounded-xl p-5 space-y-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5E0D8] pb-3">
                  <div>
                    <p className="text-[11px] uppercase tracking-wider text-[#9A3412] font-bold">
                      School Photo Gallery · विद्यालय फोटो गैलरी
                    </p>
                    <h3 className="font-display text-lg font-bold text-[#1C1917]">
                      {occEditId
                        ? 'Edit Gallery Photo & Title (फोटो व नाम संपादित करें)'
                        : 'Upload New Gallery Photo (नई गैलरी फोटो अपलोड करें)'}
                    </h3>
                  </div>
                  {occEditId && (
                    <button
                      type="button"
                      onClick={() => {
                        setOccEditId(undefined);
                        setOccForm({
                          title: '',
                          titleHi: '',
                          category: 'School Event',
                          eventDate: formatIsoToDdMmYyyyIfPresent(
                            new Date().toISOString().slice(0, 10)
                          ),
                          caption: '',
                          photoDataUrl: '',
                        });
                      }}
                      className="text-xs font-semibold text-[#9A3412] underline"
                    >
                      Cancel Edit / संपादन रद्द करें
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  <input
                    type="text"
                    placeholder="Photo Title (English, optional)"
                    value={occForm.title}
                    onChange={(e) => setOccForm({ ...occForm, title: e.target.value })}
                    className="px-3 py-2 text-xs border border-[#D6CEBE] rounded-lg"
                  />
                  <input
                    type="text"
                    placeholder="फोटो शीर्षक (Hindi, वैकल्पिक)"
                    value={occForm.titleHi}
                    onChange={(e) => setOccForm({ ...occForm, titleHi: e.target.value })}
                    className="px-3 py-2 text-xs border border-[#D6CEBE] rounded-lg"
                  />
                  <select
                    value={occForm.category}
                    onChange={(e) =>
                      setOccForm({ ...occForm, category: e.target.value as OccasionCategory })
                    }
                    className="px-3 py-2 text-xs border border-[#D6CEBE] rounded-lg bg-white"
                  >
                    <option value="School Event">School Event</option>
                    <option value="National Day">National Day</option>
                    <option value="Cultural & Puja">Cultural &amp; Puja</option>
                    <option value="Sports & Science">Sports &amp; Science</option>
                    <option value="Academic Award">Academic Award</option>
                  </select>
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={10}
                    placeholder="Event Date (DD/MM/YYYY)"
                    value={occForm.eventDate}
                    onChange={(e) =>
                      setOccForm({
                        ...occForm,
                        eventDate: formatDateInputDdMmYyyy(e.target.value, occForm.eventDate),
                      })
                    }
                    className="px-3 py-2 text-xs border border-[#D6CEBE] rounded-lg font-mono-tabular"
                  />
                  <input
                    type="text"
                    placeholder="Caption / विवरण (optional)"
                    value={occForm.caption}
                    onChange={(e) => setOccForm({ ...occForm, caption: e.target.value })}
                    className="sm:col-span-2 px-3 py-2 text-xs border border-[#D6CEBE] rounded-lg"
                  />
                  <div className="sm:col-span-2 flex flex-wrap items-center gap-3">
                    <label className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-[#EFF6FF] text-[#1E3A8A] border border-[#BFDBFE] rounded-lg cursor-pointer hover:bg-[#DBEAFE]">
                      <Upload className="w-3.5 h-3.5" />
                      <span>
                        {occForm.photoDataUrl
                          ? 'Change Photo · फोटो बदलें *'
                          : 'Choose Photo to Upload · फोटो चुनें *'}
                      </span>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={(e) =>
                          handleImageSelect(
                            e,
                            (url) => {
                              setErrorBanner('');
                              setOccForm((p) => ({ ...p, photoDataUrl: url }));
                            },
                            1080,
                            1080,
                            285000
                          )
                        }
                        className="hidden"
                      />
                    </label>
                    {occForm.photoDataUrl && (
                      <div className="inline-flex items-center gap-2">
                        <img
                          src={occForm.photoDataUrl}
                          alt="Preview"
                          className="h-14 w-auto max-w-[120px] rounded object-contain border border-[#D6CEBE] bg-white"
                        />
                        <span className="text-[11px] font-semibold text-[#15803D]">
                          Photo Ready · पूरा फोटो सुरक्षित
                        </span>
                      </div>
                    )}
                    <button
                      type="submit"
                      className="submit-finger-btn ml-auto inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#1E3A8A] rounded-lg hover:bg-[#172554]"
                    >
                      <Save className="w-3.5 h-3.5" />
                      <span>
                        {occEditId
                          ? 'Update Photo · अपडेट करें'
                          : 'Upload Photo · गैलरी में जोड़ें'}
                      </span>
                      <SubmitFingerTap />
                    </button>
                  </div>
                </div>
              </form>

              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="font-display text-base font-bold text-[#1C1917]">
                    Uploaded Gallery Photos ({occasions.length}) · अपलोड की गई गैलरी फोटो
                  </h4>
                  <span className="text-xs text-[#57534E]">
                    Admin can edit or delete any photo below.
                  </span>
                </div>

                {occasions.length === 0 ? (
                  <div className="bg-white border border-dashed border-[#D6CEBE] rounded-xl p-8 text-center text-xs text-[#78716C]">
                    No gallery photos uploaded right now. Use the upload form above to add photos.
                  </div>
                ) : (
                  <div className="columns-1 sm:columns-2 lg:columns-3 gap-4">
                    {occasions.map((occ) => (
                      <div
                        key={occ.id}
                        className="break-inside-avoid mb-4 bg-white border border-[#E5E0D8] rounded-xl overflow-hidden flex flex-col"
                      >
                        <div className="w-full bg-[#F5F0E6] overflow-hidden">
                          <img
                            src={occ.photoDataUrl}
                            alt={occ.title}
                            className="block w-full h-auto"
                          />
                        </div>
                        <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                          <div>
                            <p className="text-[11px] font-mono-tabular text-[#9A3412] font-semibold">
                              {occ.category} · {occ.eventDate}
                            </p>
                            <h4 className="font-bold text-sm text-[#1C1917]">{occ.title}</h4>
                            {occ.titleHi && <p className="text-xs text-[#1E3A8A]">{occ.titleHi}</p>}
                          </div>
                          <div className="flex items-center justify-between pt-2 border-t border-[#E5E0D8] text-xs">
                            <button
                              type="button"
                              onClick={() => {
                                setOccEditId(occ.id);
                                setOccForm({
                                  title: occ.title,
                                  titleHi: occ.titleHi || '',
                                  category: occ.category,
                                  eventDate: formatIsoToDdMmYyyyIfPresent(occ.eventDate),
                                  caption: occ.caption || '',
                                  photoDataUrl: occ.photoDataUrl,
                                });
                              }}
                              className="inline-flex items-center gap-1 font-semibold text-[#1E3A8A] hover:underline"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                              <span>Edit · बदलें</span>
                            </button>
                            <button
                              type="button"
                              onClick={async () => {
                                await onDeleteOccasion(occ.id);
                                if (occEditId === occ.id) {
                                  setOccEditId(undefined);
                                }
                                notify('Gallery photo deleted. / गैलरी फोटो हटा दी गई।');
                              }}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-[#FECACA] bg-[#FEF2F2] font-semibold text-[#B91C1C] hover:bg-[#FEE2E2]"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              <span>Delete · डिलीट</span>
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 7: NEWS & NOTICES */}
          {activeTab === 'notices' && (
            <div className="space-y-6">
              <form
                autoComplete="off"
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (!notForm.title.trim() || !notForm.summary.trim()) return;
                  if (notEditId) {
                    await onUpdateNotice({ id: notEditId, ...notForm });
                    notify('Notice updated.');
                  } else {
                    await onAddNotice(notForm);
                    notify('Notice published.');
                  }
                  setNotEditId(undefined);
                  setNotForm({
                    title: '',
                    titleHi: '',
                    category: 'General',
                    noticeNumber: '',
                    publishDate: new Date().toLocaleDateString('en-IN', {
                      day: '2-digit',
                      month: 'short',
                      year: 'numeric',
                    }),
                    summary: '',
                    isUrgent: false,
                  });
                }}
                className="bg-white border border-[#E5E0D8] rounded-xl p-5 space-y-4"
              >
                <div className="flex items-center justify-between border-b border-[#E5E0D8] pb-2">
                  <h3 className="font-display text-lg font-bold text-[#1C1917]">
                    {notEditId ? 'Edit News / Notice' : 'Publish News / Circular'}
                  </h3>
                  {notEditId && (
                    <button
                      type="button"
                      onClick={() => {
                        setNotEditId(undefined);
                        setNotForm({
                          title: '',
                          titleHi: '',
                          category: 'General',
                          noticeNumber: '',
                          publishDate: new Date().toLocaleDateString('en-IN', {
                            day: '2-digit',
                            month: 'short',
                            year: 'numeric',
                          }),
                          summary: '',
                          isUrgent: false,
                        });
                      }}
                      className="text-xs text-[#9A3412] underline"
                    >
                      Clear Edit
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  <input
                    type="text"
                    required
                    placeholder="Title (English) *"
                    value={notForm.title}
                    onChange={(e) => setNotForm({ ...notForm, title: e.target.value })}
                    className="sm:col-span-2 px-3 py-2 text-xs border border-[#D6CEBE] rounded-lg"
                  />
                  <input
                    type="text"
                    placeholder="Title (Hindi)"
                    value={notForm.titleHi}
                    onChange={(e) => setNotForm({ ...notForm, titleHi: e.target.value })}
                    className="sm:col-span-2 px-3 py-2 text-xs border border-[#D6CEBE] rounded-lg"
                  />
                  <select
                    value={notForm.category}
                    onChange={(e) =>
                      setNotForm({ ...notForm, category: e.target.value as NoticeCategory })
                    }
                    className="px-3 py-2 text-xs border border-[#D6CEBE] rounded-lg bg-white"
                  >
                    <option value="General">General</option>
                    <option value="Exam">Exam</option>
                    <option value="Admission">Admission</option>
                    <option value="Scholarship">Scholarship</option>
                    <option value="Holiday">Holiday</option>
                    <option value="Bihar Govt Order">Bihar Govt Order</option>
                  </select>
                  <input
                    type="text"
                    placeholder="Memo No"
                    value={notForm.noticeNumber}
                    onChange={(e) => setNotForm({ ...notForm, noticeNumber: e.target.value })}
                    className="px-3 py-2 text-xs border border-[#D6CEBE] rounded-lg font-mono-tabular"
                  />
                  <input
                    type="text"
                    placeholder="Publish Date (DD/MM/YYYY)"
                    value={notForm.publishDate}
                    onChange={(e) =>
                      setNotForm({
                        ...notForm,
                        publishDate: formatFlexibleDateInputDdMmYyyy(
                          e.target.value,
                          notForm.publishDate
                        ),
                      })
                    }
                    className="px-3 py-2 text-xs border border-[#D6CEBE] rounded-lg font-mono-tabular"
                  />
                  <label className="inline-flex items-center gap-2 text-xs font-semibold px-2">
                    <input
                      type="checkbox"
                      checked={notForm.isUrgent}
                      onChange={(e) => setNotForm({ ...notForm, isUrgent: e.target.checked })}
                    />
                    <span>Urgent Notice</span>
                  </label>
                  <textarea
                    rows={2}
                    required
                    placeholder="Notice summary / body *"
                    value={notForm.summary}
                    onChange={(e) => setNotForm({ ...notForm, summary: e.target.value })}
                    className="sm:col-span-3 px-3 py-2 text-xs border border-[#D6CEBE] rounded-lg"
                  />
                  <button
                    type="submit"
                    className="submit-finger-btn inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#9A3412] rounded-lg hover:bg-[#7C2D12]"
                  >
                    <Save className="w-3.5 h-3.5" />
                    <span>{notEditId ? 'Save Notice' : 'Publish Notice'}</span>
                    <SubmitFingerTap />
                  </button>
                </div>
              </form>

              <div className="space-y-3">
                {notices.map((n) => (
                  <div
                    key={n.id}
                    className="bg-white border border-[#E5E0D8] rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="space-y-1">
                      <p className="text-[11px] font-semibold text-[#9A3412]">
                        {n.isUrgent ? 'URGENT · ' : ''}
                        {n.category} · {n.publishDate}
                      </p>
                      <h4 className="font-bold text-sm text-[#1C1917]">{n.title}</h4>
                      <p className="text-xs text-[#57534E] line-clamp-2">{n.summary}</p>
                    </div>
                    <div className="flex items-center gap-3 text-xs shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          setNotEditId(n.id);
                          setNotForm({
                            title: n.title,
                            titleHi: n.titleHi || '',
                            category: n.category,
                            noticeNumber: n.noticeNumber || '',
                            publishDate: n.publishDate,
                            summary: n.summary,
                            isUrgent: n.isUrgent,
                          });
                        }}
                        className="font-semibold text-[#1E3A8A] hover:underline"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteNotice(n.id)}
                        className="font-semibold text-[#B91C1C] hover:underline"
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* TAB 8: CALENDAR, HOLIDAYS & SCHOOL SETTINGS */}
          {activeTab === 'calendar-settings' && (
            <div className="space-y-8">
              <form
                autoComplete="off"
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (!isValidMobile10(settingsDraft.phone)) {
                    flagError('Please enter a valid 10-digit mandatory Helpline Mobile Number.');
                    return;
                  }
                  if (!isValidOptionalMobile(settingsDraft.alternatePhone)) {
                    flagError('Alternate Mobile Number must be 10 digits (or leave blank).');
                    return;
                  }
                  if (!isValidOptionalEmail(settingsDraft.email)) {
                    flagError('Please enter a valid Email ID (or leave blank).');
                    return;
                  }
                  await onUpdateSettings(buildMergedSettings(settingsDraft));
                  notify('School info & contact details updated.');
                }}
                className="bg-white border border-[#E5E0D8] rounded-xl p-5 space-y-4"
              >
                <h3 className="font-display text-lg font-bold text-[#1C1917]">
                  School Identity &amp; Contact Control (विद्यालय विवरण)
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
                  <input
                    type="text"
                    value={settingsDraft.schoolNameEn}
                    onChange={(e) =>
                      setSettingsDraft({ ...settingsDraft, schoolNameEn: e.target.value })
                    }
                    placeholder="School Name (English)"
                    className="px-3 py-2 border border-[#D6CEBE] rounded-lg"
                  />
                  <input
                    type="text"
                    value={settingsDraft.schoolNameHi}
                    onChange={(e) =>
                      setSettingsDraft({ ...settingsDraft, schoolNameHi: e.target.value })
                    }
                    placeholder="School Name (Hindi)"
                    className="px-3 py-2 border border-[#D6CEBE] rounded-lg"
                  />
                  <input
                    type="text"
                    value={settingsDraft.principalName}
                    onChange={(e) =>
                      setSettingsDraft({ ...settingsDraft, principalName: e.target.value })
                    }
                    placeholder="Principal Name"
                    className="px-3 py-2 border border-[#D6CEBE] rounded-lg"
                  />
                  <input
                    type="text"
                    value={settingsDraft.udiseCode}
                    onChange={(e) =>
                      setSettingsDraft({ ...settingsDraft, udiseCode: e.target.value })
                    }
                    placeholder="UDISE Code (e.g. 10301901805)"
                    className="px-3 py-2 border border-[#D6CEBE] rounded-lg font-mono-tabular"
                  />
                  <input
                    type="text"
                    value={settingsDraft.bsebCode}
                    onChange={(e) =>
                      setSettingsDraft({ ...settingsDraft, bsebCode: e.target.value })
                    }
                    placeholder="BSEB Code (Secondary & Sr. Secondary)"
                    className="sm:col-span-2 px-3 py-2 border border-[#D6CEBE] rounded-lg font-mono-tabular"
                  />
                  <input
                    type="tel"
                    required
                    value={settingsDraft.phone}
                    onChange={(e) => setSettingsDraft({ ...settingsDraft, phone: e.target.value })}
                    placeholder="Helpline Mobile (Mandatory) *"
                    className="px-3 py-2 border border-[#D6CEBE] rounded-lg font-mono-tabular"
                  />
                  <input
                    type="tel"
                    value={settingsDraft.alternatePhone || ''}
                    onChange={(e) =>
                      setSettingsDraft({ ...settingsDraft, alternatePhone: e.target.value })
                    }
                    placeholder="Alternate Helpline Mobile (Optional)"
                    className="px-3 py-2 border border-[#D6CEBE] rounded-lg font-mono-tabular"
                  />
                  <input
                    type="email"
                    value={settingsDraft.email}
                    onChange={(e) => setSettingsDraft({ ...settingsDraft, email: e.target.value })}
                    placeholder="Official Email (Optional)"
                    className="px-3 py-2 border border-[#D6CEBE] rounded-lg"
                  />
                  <input
                    type="text"
                    value={settingsDraft.address}
                    onChange={(e) =>
                      setSettingsDraft({ ...settingsDraft, address: e.target.value })
                    }
                    placeholder="Address"
                    className="sm:col-span-2 lg:col-span-3 px-3 py-2 border border-[#D6CEBE] rounded-lg"
                  />
                </div>
                <div className="flex justify-end">
                  <button
                    type="submit"
                    className="submit-finger-btn inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#15803D] rounded-lg hover:bg-[#166534]"
                  >
                    <span>Save School Details</span>
                    <SubmitFingerTap />
                  </button>
                </div>
              </form>

              <div className="bg-white border border-[#E5E0D8] rounded-xl p-5 space-y-4">
                <h3 className="font-display text-lg font-bold text-[#1C1917]">
                  {holEditId ? 'Edit Calendar Holiday' : 'Add / Edit Bihar School Calendar Holidays'}
                </h3>
                <form
                  autoComplete="off"
                  onSubmit={async (e) => {
                    e.preventDefault();
                    if (!holForm.title.trim() || !holForm.startDate) return;
                    const normalizedStart = formatDdMmYyyyToIsoIfValid(holForm.startDate);
                    const normalizedEnd =
                      formatDdMmYyyyToIsoIfValid(holForm.endDate) || normalizedStart;
                    if (holEditId) {
                      await onUpdateHoliday({
                        id: holEditId,
                        ...holForm,
                        startDate: normalizedStart,
                        endDate: normalizedEnd,
                      });
                      notify('Holiday updated.');
                    } else {
                      await onAddHoliday({
                        ...holForm,
                        startDate: normalizedStart,
                        endDate: normalizedEnd,
                      });
                      notify('Holiday added to calendar.');
                    }
                    setHolEditId(undefined);
                    setHolForm({
                      title: '',
                      titleHi: '',
                      startDate: '',
                      endDate: '',
                      daysCount: 1,
                      category: 'Festival',
                      orderSource: 'Bihar Education Dept. Calendar',
                    });
                  }}
                  className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-6 gap-3 text-xs"
                >
                  <input
                    type="text"
                    required
                    placeholder="Holiday Title *"
                    value={holForm.title}
                    onChange={(e) => setHolForm({ ...holForm, title: e.target.value })}
                    className="px-3 py-2 border border-[#D6CEBE] rounded-lg"
                  />
                  <input
                    type="text"
                    placeholder="Hindi Name"
                    value={holForm.titleHi}
                    onChange={(e) => setHolForm({ ...holForm, titleHi: e.target.value })}
                    className="px-3 py-2 border border-[#D6CEBE] rounded-lg"
                  />
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={10}
                    required
                    placeholder="Start Date (DD/MM/YYYY) *"
                    value={holForm.startDate}
                    onChange={(e) =>
                      setHolForm({
                        ...holForm,
                        startDate: formatDateInputDdMmYyyy(e.target.value, holForm.startDate),
                      })
                    }
                    className="px-3 py-2 border border-[#D6CEBE] rounded-lg font-mono-tabular"
                  />
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={10}
                    placeholder="End Date (DD/MM/YYYY)"
                    value={holForm.endDate}
                    onChange={(e) =>
                      setHolForm({
                        ...holForm,
                        endDate: formatDateInputDdMmYyyy(e.target.value, holForm.endDate),
                      })
                    }
                    className="px-3 py-2 border border-[#D6CEBE] rounded-lg font-mono-tabular"
                  />
                  <input
                    type="number"
                    min={1}
                    max={60}
                    value={holForm.daysCount}
                    onChange={(e) => setHolForm({ ...holForm, daysCount: Number(e.target.value) })}
                    className="px-3 py-2 border border-[#D6CEBE] rounded-lg font-mono-tabular"
                  />
                  <button
                    type="submit"
                    className="submit-finger-btn inline-flex items-center justify-center gap-1.5 px-3 py-2 font-semibold text-white bg-[#1E3A8A] rounded-lg hover:bg-[#172554]"
                  >
                    <span>{holEditId ? 'Update' : 'Add Holiday'}</span>
                    <SubmitFingerTap />
                  </button>
                </form>

                <div className="divide-y divide-[#E5E0D8] text-xs">
                  {holidays.map((h) => (
                    <div key={h.id} className="py-2.5 flex items-center justify-between gap-2">
                      <div>
                        <span className="font-mono-tabular font-semibold text-[#1E3A8A] mr-2">
                          {h.startDate}
                        </span>
                        <span className="font-semibold text-[#1C1917]">{h.title}</span>
                        {h.titleHi && <span className="text-[#57534E] ml-2">({h.titleHi})</span>}
                      </div>
                      <div className="flex items-center gap-3 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            setHolEditId(h.id);
                            setHolForm({
                              title: h.title,
                              titleHi: h.titleHi || '',
                              startDate: formatIsoToDdMmYyyyIfPresent(h.startDate),
                              endDate: formatIsoToDdMmYyyyIfPresent(h.endDate),
                              daysCount: h.daysCount,
                              category: h.category,
                              orderSource: h.orderSource || 'Bihar Education Dept. Calendar',
                            });
                          }}
                          className="font-semibold text-[#1E3A8A] hover:underline"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteHoliday(h.id)}
                          className="font-semibold text-[#B91C1C] hover:underline"
                        >
                          Delete
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* TAB 9: CERTIFICATES, MARKSHEETS & EXAMS */}
          {activeTab === 'certs-exams' && (
            <div className="space-y-6">
              <div className="bg-white border border-[#E5E0D8] rounded-xl p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="font-display text-lg font-bold text-[#1C1917]">
                    Appreciation Certificates ({certificates.length})
                  </h3>
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onNavigate('certificates');
                    }}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#9A3412] hover:underline"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Open Certificate Designer</span>
                  </button>
                </div>
                <div className="divide-y divide-[#E5E0D8] text-xs">
                  {certificates.map((c) => {
                    const status = resolveApprovalStatus(
                      c.approvalStatus,
                      c.downloadApproved ?? true
                    );
                    return (
                      <div
                        key={c.id}
                        className="py-2.5 flex flex-wrap items-center justify-between gap-3"
                      >
                        <div>
                          <p className="font-semibold text-[#1C1917]">
                            {c.recipientName}{' '}
                            <span className="text-[#9A3412]">({c.recipientRole})</span>
                          </p>
                          <p className="text-[11px] text-[#78716C]">
                            {c.certificateNo} · {c.awardTitle}
                          </p>
                        </div>
                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                          {renderAdminStatusBadge(status)}
                          {renderApproveRejectDeleteButtons(
                            status,
                            () => onSetCertificateApproval(c.id, 'Approved'),
                            () => onSetCertificateApproval(c.id, 'Rejected'),
                            () => onDeleteCertificate(c.id),
                            `Certificate — ${c.recipientName}`
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="bg-white border border-[#E5E0D8] rounded-xl p-5 space-y-3">
                  <h3 className="font-display text-base font-bold text-[#1C1917]">
                    Marksheets ({marksheets.length})
                  </h3>
                  <div className="divide-y divide-[#E5E0D8] text-xs">
                    {marksheets.map((m) => {
                      const status = resolveApprovalStatus(
                        m.approvalStatus,
                        m.downloadApproved ?? m.isPublished
                      );
                      return (
                        <div
                          key={m.id}
                          className="py-2.5 flex flex-wrap items-center justify-between gap-2"
                        >
                          <div>
                            <p className="font-semibold text-[#1C1917]">
                              {m.studentName} (Roll {m.rollNo})
                            </p>
                            <p className="text-[11px] text-[#78716C]">
                              {m.className} · {m.percentage}% · {m.division}
                            </p>
                          </div>
                          <div className="flex flex-wrap items-center gap-2 shrink-0">
                            <button
                              type="button"
                              onClick={() => onTogglePublishMarksheet(m.id, !m.isPublished)}
                              className="text-[#1E3A8A] font-semibold hover:underline"
                            >
                              {m.isPublished ? 'Published' : 'Draft'}
                            </button>
                            {renderAdminStatusBadge(status)}
                            {renderApproveRejectDeleteButtons(
                              status,
                              () => onSetMarksheetApproval(m.id, 'Approved'),
                              () => onSetMarksheetApproval(m.id, 'Rejected'),
                              () => onDeleteMarksheet(m.id),
                              `Marksheet — ${m.studentName}`
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="bg-white border border-[#E5E0D8] rounded-xl p-5 space-y-3">
                  <h3 className="font-display text-base font-bold text-[#1C1917]">
                    Exam Schedules &amp; Syllabus
                  </h3>
                  <div className="divide-y divide-[#E5E0D8] text-xs">
                    {examSchedules.map((sch) => {
                      const status = resolveApprovalStatus(
                        sch.approvalStatus,
                        sch.downloadApproved ?? true
                      );
                      return (
                        <div
                          key={sch.id}
                          className="py-2.5 flex flex-wrap items-center justify-between gap-2"
                        >
                          <div>
                            <p className="font-semibold text-[#1C1917]">{sch.title}</p>
                            <p className="text-[11px] text-[#78716C]">
                              {sch.examType} · {sch.className}
                            </p>
                          </div>
                          <div className="flex flex-wrap items-center gap-2 shrink-0">
                            {renderAdminStatusBadge(status)}
                            {renderApproveRejectDeleteButtons(
                              status,
                              () => onSetExamApproval(sch.id, 'Approved'),
                              () => onSetExamApproval(sch.id, 'Rejected'),
                              () => onDeleteExamSchedule(sch.id),
                              `Exam Schedule — ${sch.title}`
                            )}
                          </div>
                        </div>
                      );
                    })}
                    {syllabusList.map((syl) => (
                      <div key={syl.id} className="py-2 flex items-center justify-between gap-2">
                        <div>
                          <p className="font-semibold text-[#1C1917]">{syl.subject}</p>
                          <p className="text-[11px] text-[#78716C]">
                            Syllabus · {syl.className}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => onDeleteSyllabus(syl.id)}
                          className="text-[#B91C1C] font-semibold shrink-0"
                        >
                          Delete
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB: BULK I-CARD DOWNLOAD (STAFF & STUDENTS) */}
          {activeTab === 'bulk-icards' && (
            <BulkIcardDownloadPanel
              settings={settings}
              logoUrl={logoUrl}
              staffList={staffList}
              admissions={admissions}
              initialTarget={bulkInitialTarget}
            />
          )}

          {/* TAB: CLOUD SYNC & ALL-LINK BACKUP */}
          {activeTab === 'cloud-sync' && (
            <div className="space-y-6">
              <div className="bg-white border border-[#E5E0D8] rounded-xl p-5 space-y-5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#E5E0D8] pb-3">
                  <div>
                    <h3 className="font-display text-lg font-bold text-[#1C1917]">
                      All-URL &amp; App Live Cloud Sync (AI Studio · Vercel · GitHub · App)
                    </h3>
                    <p className="text-xs text-[#57534E]">
                      एक जगह अपडेट किया गया डेटा अपने-आप Google AI Studio, Vercel Link, GitHub App और
                      सभी मोबाइल App में तुरंत अपडेट रखने के लिए यहाँ से सिंक और बैकअप प्रबंधित करें।
                    </p>
                  </div>
                  <div className="shrink-0">
                    {hasFirestoreAdmin ? (
                      <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#DCFCE7] border border-[#86EFAC] text-[#166534] text-xs font-bold">
                        <CheckCircle2 className="w-4 h-4" />
                        <span>Google Cloud Sync Connected ({adminGoogleEmail})</span>
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#FFFBEB] border border-[#FDE68A] text-[#B45309] text-xs font-bold">
                        <AlertTriangle className="w-4 h-4" />
                        <span>Local Browser Mode (Google Sign-In बाकी है)</span>
                      </span>
                    )}
                  </div>
                </div>

                {/* Connection & Origin Diagnostics */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
                  <div className="p-3.5 rounded-xl bg-[#FBF9F5] border border-[#E5E0D8] space-y-1">
                    <p className="text-[10px] uppercase tracking-wider font-bold text-[#78716C]">
                      Current URL / App Origin
                    </p>
                    <p className="font-mono-tabular font-bold text-[#1C1917] break-all">
                      {typeof window !== 'undefined' ? window.location.origin : 'https://umvgangaulibuxar-psi.vercel.app'}
                    </p>
                    <p className="text-[11px] text-[#57534E]">
                      Firebase Project: <span className="font-mono-tabular font-semibold">gen-lang-client-0584352717</span>
                    </p>
                  </div>

                  <div className="p-3.5 rounded-xl bg-[#FBF9F5] border border-[#E5E0D8] space-y-1">
                    <p className="text-[10px] uppercase tracking-wider font-bold text-[#78716C]">
                      Pending Local Changes
                    </p>
                    <p className="font-mono-tabular text-lg font-bold text-[#1E3A8A]">
                      {pendingCloudCount} record(s)
                    </p>
                    <p className="text-[11px] text-[#57534E]">
                      {pendingCloudCount > 0
                        ? 'Google Sign-In या Push बटन से ये बदलाव सभी जगह सिंक हो जाएँगे।'
                        : 'सभी बदलाव Cloud Firestore के साथ सिंक हैं।'}
                    </p>
                  </div>

                  <div className="p-3.5 rounded-xl bg-[#FBF9F5] border border-[#E5E0D8] space-y-1">
                    <p className="text-[10px] uppercase tracking-wider font-bold text-[#78716C]">
                      Last Manual / Auto Sync
                    </p>
                    <p className="font-mono-tabular font-bold text-[#1C1917]">
                      {lastCloudSyncAt
                        ? new Date(lastCloudSyncAt).toLocaleString('en-IN')
                        : 'Real-time Live Listener Active'}
                    </p>
                    <p className="text-[11px] text-[#57534E]">
                      Staff: {staffList.length} · Students: {admissions.length} · Notices: {notices.length}
                    </p>
                  </div>
                </div>

                {/* Auth Domain Warning if encountered on Vercel/Custom URL */}
                {(authErrorInfo?.code === 'auth/unauthorized-domain' || !hasFirestoreAdmin) && (
                  <div className="p-4 rounded-xl bg-[#FFFBEB] border border-[#F59E0B] text-xs text-[#92400E] space-y-2">
                    <p className="font-bold flex items-center gap-1.5 text-[#B45309]">
                      <AlertTriangle className="w-4 h-4 shrink-0" />
                      <span>
                        Important: Live Cloud Auto-Sync on Vercel / Custom URL (एक बार की सेटिंग)
                      </span>
                    </p>
                    <p className="leading-relaxed">
                      अगर <strong>umvgangaulibuxar-psi.vercel.app</strong> या किसी नए लिंक पर Google Sign-In करते समय{' '}
                      <code className="px-1 py-0.5 bg-white rounded border border-[#FDE68A]">
                        auth/unauthorized-domain
                      </code>{' '}
                      दिखे, तो Firebase Console (<strong>gen-lang-client-0584352717</strong>) →{' '}
                      <strong>Authentication</strong> → <strong>Settings</strong> →{' '}
                      <strong>Authorized domains</strong> → <strong>Add domain</strong> में अपना डोमेन{' '}
                      <span className="font-mono-tabular font-bold">
                        {authErrorInfo?.domain ||
                          (typeof window !== 'undefined'
                            ? window.location.hostname
                            : 'umvgangaulibuxar-psi.vercel.app')}
                      </span>{' '}
                      जोड़ें।
                    </p>
                    {!hasFirestoreAdmin && (
                      <button
                        type="button"
                        disabled={syncBusy}
                        onClick={async () => {
                          setSyncBusy(true);
                          const res = await onGoogleLogin();
                          setSyncBusy(false);
                          if (res.success) {
                            notify('Google Admin connected! Cloud Auto-Sync active.');
                          } else if (res.error) {
                            flagError(res.error);
                          }
                        }}
                        className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#1E3A8A] text-white font-semibold hover:bg-[#172554] disabled:opacity-60"
                      >
                        <ShieldCheck className="w-4 h-4 text-[#FDE68A]" />
                        <span>Connect Google Cloud Admin (moovicreature@gmail.com)</span>
                      </button>
                    )}
                  </div>
                )}

                {/* 1-Click Sync Actions */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="p-4 rounded-xl border border-[#BFDBFE] bg-[#EFF6FF] space-y-3">
                    <div className="space-y-1">
                      <h4 className="font-display text-sm font-bold text-[#1E3A8A]">
                        1. Push All Local &amp; Visible Data to Cloud
                      </h4>
                      <p className="text-xs text-[#1E40AF] leading-relaxed">
                        इस लिंक/ब्राउज़र पर दिख रहा पूरा डेटा (Staff, Students, Class Teacher, Notices,
                        Signatures, Gallery) सीधे Cloud Firestore में सेव करें ताकि हर URL और App पर वही दिखे।
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={syncBusy}
                      onClick={async () => {
                        setSyncBusy(true);
                        const res = await onSyncAllToCloud({ includeVisibleRecords: true });
                        setSyncBusy(false);
                        if (res.success) {
                          notify(
                            `Synced ${res.syncedCount} record(s) to Cloud! अब सभी जगह एक ही डेटा दिखेगा।`
                          );
                        } else {
                          flagError(res.error || 'Sync requires Google Admin login.');
                        }
                      }}
                      className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#1E3A8A] text-white text-xs font-semibold hover:bg-[#172554] disabled:opacity-60"
                    >
                      <Upload className="w-4 h-4" />
                      <span>
                        {syncBusy ? 'Syncing to Cloud...' : 'Push All Data to Cloud Now · अभी सिंक करें'}
                      </span>
                    </button>
                  </div>

                  <div className="p-4 rounded-xl border border-[#BBF7D0] bg-[#F0FDF4] space-y-3">
                    <div className="space-y-1">
                      <h4 className="font-display text-sm font-bold text-[#166534]">
                        2. Force Pull Latest Live Data from Cloud
                      </h4>
                      <p className="text-xs text-[#15803D] leading-relaxed">
                        इस ब्राउज़र/ऐप का पुराना लोकल कैश साफ़ करके सीधे Cloud Firestore से ताज़ा लाइव डेटा
                        डाउनलोड करें (यदि इस लिंक पर पुराना डेटा अटका हो)।
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={syncBusy}
                      onClick={async () => {
                        setSyncBusy(true);
                        const res = await onRefreshFromCloud();
                        setSyncBusy(false);
                        if (res.success) {
                          notify('Pulled latest live data from Cloud Firestore!');
                        } else {
                          flagError(res.error || 'Failed to pull from Cloud.');
                        }
                      }}
                      className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#15803D] text-white text-xs font-semibold hover:bg-[#166534] disabled:opacity-60"
                    >
                      <RefreshCw className="w-4 h-4" />
                      <span>
                        {syncBusy
                          ? 'Refreshing from Cloud...'
                          : 'Pull Latest Cloud Data (Clear Stale Cache)'}
                      </span>
                    </button>
                  </div>
                </div>

                {/* Export / Import Full Portal JSON Snapshot */}
                <div className="p-4 rounded-xl border border-[#E5E0D8] bg-[#FBF9F5] space-y-3">
                  <div className="space-y-1">
                    <h4 className="font-display text-sm font-bold text-[#1C1917]">
                      3. Full Portal JSON Snapshot Transfer (Vercel ↔ AI Studio ↔ App Backup)
                    </h4>
                    <p className="text-xs text-[#57534E] leading-relaxed">
                      अगर आपका डेटा किसी पुराने ब्राउज़र या अलग लिंक (जैसे{' '}
                      <span className="font-mono-tabular">umvgangaulibuxar-psi.vercel.app</span>) में
                      अटका है और वहाँ Google Sign-In नहीं खुला था, तो वहाँ से <strong>Export Backup JSON</strong>{' '}
                      डाउनलोड करें और यहाँ <strong>Import &amp; Sync</strong> कर दें।
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => {
                        const json = onExportSnapshot();
                        const blob = new Blob([json], { type: 'application/json' });
                        const url = URL.createObjectURL(blob);
                        const a = document.createElement('a');
                        a.href = url;
                        a.download = `umv-gangauli-portal-backup-${new Date()
                          .toISOString()
                          .slice(0, 10)}.json`;
                        a.click();
                        URL.revokeObjectURL(url);
                        notify('Portal backup JSON downloaded.');
                      }}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#1C1917] text-white text-xs font-semibold hover:bg-[#292524]"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Export Backup JSON · बैकअप डाउनलोड करें</span>
                    </button>

                    <label className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white border border-[#D6CEBE] text-[#1C1917] text-xs font-semibold hover:bg-[#F2EDE4] cursor-pointer">
                      <Upload className="w-3.5 h-3.5 text-[#1E3A8A]" />
                      <span>Import Backup JSON File &amp; Sync</span>
                      <input
                        type="file"
                        accept=".json,application/json"
                        className="sr-only"
                        onChange={async (e) => {
                          const input = e.currentTarget;
                          const file = input.files?.[0];
                          input.value = '';
                          if (!file) return;
                          setSyncBusy(true);
                          try {
                            const text = await file.text();
                            const res = await onImportSnapshot(text);
                            if (res.success) {
                              notify(
                                res.syncedToCloud
                                  ? `Imported ${res.count} records & synced directly to Cloud!`
                                  : `Imported ${res.count} records locally. Connect Google Admin to push to all URLs.`
                              );
                            } else {
                              flagError(res.error || 'Invalid JSON file.');
                            }
                          } catch {
                            flagError('Failed to read backup JSON file.');
                          } finally {
                            setSyncBusy(false);
                          }
                        }}
                      />
                    </label>

                    <button
                      type="button"
                      onClick={() => setShowSnapshotPaste((v) => !v)}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white border border-[#D6CEBE] text-[#57534E] text-xs font-semibold hover:bg-[#F2EDE4]"
                    >
                      <span>{showSnapshotPaste ? 'Hide Paste Box' : 'Or Paste JSON Text'}</span>
                    </button>
                  </div>

                  {showSnapshotPaste && (
                    <div className="space-y-2 pt-2">
                      <textarea
                        rows={4}
                        value={snapshotPasteText}
                        onChange={(e) => setSnapshotPasteText(e.target.value)}
                        placeholder='Paste exported JSON backup content here...'
                        className="w-full px-3 py-2 text-xs font-mono-tabular border border-[#D6CEBE] rounded-lg bg-white focus:outline-none focus:border-[#1E3A8A]"
                      />
                      <button
                        type="button"
                        disabled={syncBusy || !snapshotPasteText.trim()}
                        onClick={async () => {
                          setSyncBusy(true);
                          const res = await onImportSnapshot(snapshotPasteText);
                          setSyncBusy(false);
                          if (res.success) {
                            setSnapshotPasteText('');
                            setShowSnapshotPaste(false);
                            notify(
                              res.syncedToCloud
                                ? `Imported ${res.count} records & synced to Cloud!`
                                : `Imported ${res.count} records locally.`
                            );
                          } else {
                            flagError(res.error || 'Invalid JSON content.');
                          }
                        }}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#1E3A8A] text-white text-xs font-semibold hover:bg-[#172554] disabled:opacity-50"
                      >
                        <Save className="w-3.5 h-3.5" />
                        <span>Restore &amp; Sync Pasted JSON</span>
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {activeTab === 'librarians' && onUpdateLibrarianStatus && onDeleteLibrarianAccount && (
            <AdminLibrariansTab
              accounts={librarianAccounts}
              onUpdateStatus={onUpdateLibrarianStatus}
              onDelete={onDeleteLibrarianAccount}
              onNotify={notify}
            />
          )}

          {activeTab === 'class-activation' &&
            isClassActive &&
            onSetClassActive &&
            onSetManyClassesActive && (
              <AdminClassActivationTab
                admissions={admissions}
                activeClasses={activeClasses}
                isClassActive={isClassActive}
                onSetClassActive={onSetClassActive}
                onSetManyClassesActive={onSetManyClassesActive}
                onSetAdmissionApproval={onSetAdmissionApproval}
                onNotify={notify}
              />
            )}

          {activeTab === 'credentials-reset' &&
            onResetAdminCredentials &&
            onResetLibrarianCredentials && (
              <AdminCredentialsResetTab
                adminSessionId={adminSessionId}
                adminGoogleEmail={adminGoogleEmail}
                staffList={staffList}
                librarianAccounts={librarianAccounts}
                onResetAdminCredentials={onResetAdminCredentials}
                onUpdateStaff={onUpdateStaff}
                onSetStaffPassword={onSetStaffPassword}
                onResetLibrarianCredentials={onResetLibrarianCredentials}
                onNotify={notify}
              />
            )}
        </div>
      </div>

      {icardQuickEditTarget && (
        <AdminIcardQuickEditModal
          target={icardQuickEditTarget}
          schoolAddress={settings.address}
          onClose={() => setIcardQuickEditTarget(null)}
          onSaveStudent={onUpdateAdmission}
          onSaveStaff={onUpdateStaff}
          onNotifySuccess={notify}
        />
      )}
    </div>
  );
};

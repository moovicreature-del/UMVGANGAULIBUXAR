import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowUpCircle,
  Barcode,
  BookOpen,
  BookPlus,
  CheckCircle2,
  ClipboardCheck,
  CreditCard,
  FileCheck2,
  FileSpreadsheet,
  GraduationCap,
  KeyRound,
  Library,
  LogIn,
  LogOut,
  Newspaper,
  Plus,
  Printer,
  RefreshCw,
  Repeat,
  ScanBarcode,
  Search,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  UserPlus,
  Users,
} from 'lucide-react';
import { AdmissionRecord, SchoolSettings, StaffMember } from '../types';
import {
  BookSection,
  BookSource,
  LibrarianAccount,
  LibraryAuditRecord,
  LibraryBook,
  LibraryCirculation,
  LibraryMember,
  LibraryPeriodical,
  MemberStatus,
  MemberType,
  addDaysToIso,
  calcOverdueDays,
  getTodayIsoDate,
  makeLibraryId,
} from '../types/library';
import { RegisterLibrarianInput } from '../hooks/useLibraryStore';
import { useLanguage } from '../contexts/LanguageContext';
import {
  LibraryBarcodeTag,
  escapeHtml,
  printLibraryHtml,
  renderBarcodeSvgDataUrl,
} from './LibraryBarcodeTag';
import {
  BookBankReferencePanel,
  NoDuesCertificatePanel,
  PeriodicalsPanel,
  ReportsRegistersPanel,
  StockAuditPanel,
} from './LibraryModulesPanels';
import {
  LibraryPvcCardModal,
  LibraryPvcCardPreview,
  PVC_THEME_OPTIONS,
  PvcCardThemeKey,
  printLibraryPvcCards,
} from './LibraryPvcMemberCard';

type LibraryModuleTab =
  | 'accession'
  | 'catalog'
  | 'members'
  | 'circulation'
  | 'bookbank'
  | 'periodicals'
  | 'audit'
  | 'nodues'
  | 'reports';

interface SchoolLibraryPortalProps {
  settings: SchoolSettings;
  logoUrl?: string;
  admissions: AdmissionRecord[];
  staffList: StaffMember[];
  isAdmin: boolean;
  adminLabel?: string;
  loggedInLibrarian: LibrarianAccount | null;
  onLoginLibrarian: (
    userId: string,
    password: string
  ) => Promise<{ ok: boolean; messageEn: string; messageHi: string }>;
  onRegisterLibrarian: (
    input: RegisterLibrarianInput
  ) => Promise<{ ok: boolean; messageEn: string; messageHi: string }>;
  onLoginAsAdminOverride: (adminName: string) => void;
  onLogoutLibrarian: () => void;
  books: LibraryBook[];
  setBooks: React.Dispatch<React.SetStateAction<LibraryBook[]>>;
  members: LibraryMember[];
  setMembers: React.Dispatch<React.SetStateAction<LibraryMember[]>>;
  circulations: LibraryCirculation[];
  setCirculations: React.Dispatch<React.SetStateAction<LibraryCirculation[]>>;
  periodicals: LibraryPeriodical[];
  setPeriodicals: React.Dispatch<React.SetStateAction<LibraryPeriodical[]>>;
  audits: LibraryAuditRecord[];
  setAudits: React.Dispatch<React.SetStateAction<LibraryAuditRecord[]>>;
  onBackToHome: () => void;
  onOpenGsGk?: () => void;
}

const inputCls =
  'w-full px-3 py-2 text-sm bg-white border border-[#D6CEBE] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]/30 focus:border-[#1E3A8A]';
const labelCls = 'block text-xs font-semibold text-[#44403C] mb-1';

const NEXT_CLASS_MAP: Record<string, string> = {
  'Class 6': 'Class 7',
  'Class 7': 'Class 8',
  'Class 8': 'Class 9',
  'Class 9': 'Class 10',
  'Class 10': 'Class 11',
  'Class 11': 'Class 12',
  'Class 12': 'Pass-Out',
};

function getNextAccessionNumber(existing: LibraryBook[]): string {
  const year = getTodayIsoDate().slice(0, 4);
  const prefix = `ACC-${year}-`;
  let maxNum = 0;
  existing.forEach((b) => {
    if (b.accessionNo.startsWith(prefix)) {
      const n = parseInt(b.accessionNo.slice(prefix.length), 10);
      if (!Number.isNaN(n) && n > maxNum) maxNum = n;
    }
  });
  return `${prefix}${String(maxNum + 1).padStart(4, '0')}`;
}

export const SchoolLibraryPortal: React.FC<SchoolLibraryPortalProps> = ({
  settings,
  logoUrl,
  admissions,
  staffList,
  isAdmin,
  adminLabel,
  loggedInLibrarian,
  onLoginLibrarian,
  onRegisterLibrarian,
  onLoginAsAdminOverride,
  onLogoutLibrarian,
  books,
  setBooks,
  members,
  setMembers,
  circulations,
  setCirculations,
  periodicals,
  setPeriodicals,
  audits,
  setAudits,
  onBackToHome,
  onOpenGsGk,
}) => {
  const { isHi, t } = useLanguage();
  const today = getTodayIsoDate();

  // Entry screen mode: 2 explicit options requested by user
  const [entryMode, setEntryMode] = useState<'login' | 'register'>('login');
  const [loginUserId, setLoginUserId] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [authBusy, setAuthBusy] = useState(false);
  const [authMessage, setAuthMessage] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  const [regForm, setRegForm] = useState({
    fullName: '',
    staffCode: '',
    mobile: '',
    email: '',
    qualification: '',
    designation: 'Librarian',
    userId: '',
    password: '',
    confirmPassword: '',
  });

  // Active workspace module
  const [activeTab, setActiveTab] = useState<LibraryModuleTab>('accession');
  const [toast, setToast] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  const notify = (text: string, kind: 'ok' | 'err' = 'ok') => {
    setToast({ kind, text });
    window.setTimeout(() => {
      setToast((curr) => (curr?.text === text ? null : curr));
    }, 4500);
  };

  // Module 1: Accession / Stock Entry state
  const [accForm, setAccForm] = useState({
    source: 'Purchase' as BookSource,
    billNo: '',
    billDate: today.split('-').reverse().join('/'),
    vendor: '',
    price: '',
    copies: '1',
    title: '',
    author: '',
    publisher: '',
    subject: '',
    section: 'General' as BookSection,
    language: 'Hindi',
    ddcCallNo: '',
    shelfNo: '',
    isbn: '',
    note: '',
  });
  const [accSearch, setAccSearch] = useState('');

  // Module 2: Cataloging & Barcode state
  const [catEditId, setCatEditId] = useState<string | null>(null);
  const [catSearch, setCatSearch] = useState('');
  const [labelSelectedIds, setLabelSelectedIds] = useState<string[]>([]);
  const [catDraft, setCatDraft] = useState<Partial<LibraryBook>>({});

  // Module 3: Student & Staff Master state
  const [memberSearch, setMemberSearch] = useState('');
  const [memberClassFilter, setMemberClassFilter] = useState('ALL');
  const [selectedMemberIds, setSelectedMemberIds] = useState<string[]>([]);
  const [pvcThemeKey, setPvcThemeKey] = useState<PvcCardThemeKey>('emerald');
  const [pvcPreviewMemberId, setPvcPreviewMemberId] = useState<string | null>(null);
  const [showPvcGallery, setShowPvcGallery] = useState(true);
  const [manualMember, setManualMember] = useState({
    memberType: 'Student' as MemberType,
    name: '',
    fatherName: '',
    className: 'Class 9',
    stream: '',
    rollNo: '',
    phone: '',
    session: `${today.slice(0, 4)}-${Number(today.slice(2, 4)) + 1}`,
    maxBooksAllowed: '3',
  });

  // Module 4: Circulation / Issue-Return state
  const [issueBarcode, setIssueBarcode] = useState('');
  const [issueMemberCode, setIssueMemberCode] = useState('');
  const [issueDays, setIssueDays] = useState('14');
  const [finePerDay, setFinePerDay] = useState('2');
  const [returnScan, setReturnScan] = useState('');

  // Filtered lists
  const filteredBooks = useMemo(() => {
    const q = accSearch.trim().toLowerCase();
    if (!q) return books;
    return books.filter(
      (b) =>
        b.accessionNo.toLowerCase().includes(q) ||
        b.title.toLowerCase().includes(q) ||
        b.author.toLowerCase().includes(q) ||
        b.subject.toLowerCase().includes(q) ||
        b.billNo.toLowerCase().includes(q)
    );
  }, [books, accSearch]);

  const catalogBooks = useMemo(() => {
    const q = catSearch.trim().toLowerCase();
    if (!q) return books;
    return books.filter(
      (b) =>
        b.accessionNo.toLowerCase().includes(q) ||
        b.title.toLowerCase().includes(q) ||
        b.ddcCallNo.toLowerCase().includes(q) ||
        b.isbn.toLowerCase().includes(q) ||
        b.subject.toLowerCase().includes(q)
    );
  }, [books, catSearch]);

  const filteredMembers = useMemo(() => {
    const q = memberSearch.trim().toLowerCase();
    return members.filter((m) => {
      if (memberClassFilter !== 'ALL' && m.className !== memberClassFilter) return false;
      if (!q) return true;
      return (
        m.name.toLowerCase().includes(q) ||
        m.memberCode.toLowerCase().includes(q) ||
        m.className.toLowerCase().includes(q) ||
        m.phone.toLowerCase().includes(q)
      );
    });
  }, [members, memberSearch, memberClassFilter]);

  const activeIssues = useMemo(
    () => circulations.filter((c) => c.status === 'Issued'),
    [circulations]
  );

  const overdueCount = useMemo(
    () => activeIssues.filter((c) => calcOverdueDays(c.dueDate) > 0).length,
    [activeIssues]
  );

  // =========================================================================
  // AUTH HANDLERS
  // =========================================================================
  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthBusy(true);
    setAuthMessage(null);
    const res = await onLoginLibrarian(loginUserId, loginPassword);
    setAuthBusy(false);
    if (!res.ok) {
      setAuthMessage({ kind: 'err', text: isHi ? res.messageHi : res.messageEn });
      return;
    }
    setLoginPassword('');
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthMessage(null);
    if (regForm.password !== regForm.confirmPassword) {
      setAuthMessage({
        kind: 'err',
        text: t('Password and Confirm Password do not match.', 'Password और Confirm Password मेल नहीं खा रहे हैं।'),
      });
      return;
    }
    setAuthBusy(true);
    const res = await onRegisterLibrarian({
      fullName: regForm.fullName,
      staffCode: regForm.staffCode,
      mobile: regForm.mobile,
      email: regForm.email,
      qualification: regForm.qualification,
      designation: regForm.designation,
      userId: regForm.userId,
      password: regForm.password,
    });
    setAuthBusy(false);
    setAuthMessage({ kind: res.ok ? 'ok' : 'err', text: isHi ? res.messageHi : res.messageEn });
    if (res.ok) {
      setRegForm({
        fullName: '',
        staffCode: '',
        mobile: '',
        email: '',
        qualification: '',
        designation: 'Librarian',
        userId: '',
        password: '',
        confirmPassword: '',
      });
    }
  };

  // =========================================================================
  // UN-AUTHENTICATED VIEW: 2 OPTIONS (LOGIN & NEW REGISTRATION)
  // =========================================================================
  if (!loggedInLibrarian) {
    return (
      <section className="max-w-5xl mx-auto px-4 sm:px-6 py-8 sm:py-12 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={onBackToHome}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#1C1917] bg-white border border-[#D6CEBE] rounded-lg hover:bg-[#F5F0E6]"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>{t('Back to Home', 'होम पेज पर लौटें')}</span>
          </button>
          <div className="flex flex-wrap items-center gap-2">
            {onOpenGsGk && (
              <button
                type="button"
                onClick={onOpenGsGk}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-[#15803D] hover:bg-[#166534] rounded-lg shadow-xs transition-colors"
              >
                <BookOpen className="w-4 h-4" />
                <span>GS/GK</span>
              </button>
            )}
            {isAdmin && (
              <button
                type="button"
                onClick={() => onLoginAsAdminOverride(adminLabel || 'Principal / Admin')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#0F766E] rounded-lg hover:bg-[#115E59]"
              >
                <ShieldCheck className="w-4 h-4" />
                <span>{t('Open Library as Admin', 'एडमिन के रूप में लाइब्रेरी खोलें')}</span>
              </button>
            )}
          </div>
        </div>

        <div className="bg-white border border-[#E5E0D8] rounded-2xl overflow-hidden shadow-sm">
          <div className="bg-[#1E3A8A] text-white px-6 py-6 sm:px-8">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
                <Library className="w-6 h-6 text-[#FDE68A]" />
              </div>
              <div>
                <h1 className="font-display text-xl sm:text-2xl font-bold">
                  {t('School Library Portal', 'विद्यालय पुस्तकालय (School Library)')}
                </h1>
                <p className="text-xs sm:text-sm text-[#DBEAFE]">
                  {isHi ? settings.schoolNameHi : settings.schoolNameEn}
                </p>
              </div>
            </div>
          </div>

          {/* 2 Primary Option Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 p-5 sm:p-6 bg-[#FBF9F5] border-b border-[#E5E0D8]">
            <button
              type="button"
              onClick={() => {
                setEntryMode('login');
                setAuthMessage(null);
              }}
              className={`text-left p-5 rounded-xl border-2 transition-all ${
                entryMode === 'login'
                  ? 'border-[#1E3A8A] bg-white shadow-sm'
                  : 'border-[#E5E0D8] bg-white/70 hover:border-[#1E3A8A]/50'
              }`}
            >
              <div className="flex items-center gap-3 mb-2">
                <div className="w-9 h-9 rounded-lg bg-[#EFF6FF] text-[#1E3A8A] flex items-center justify-center">
                  <LogIn className="w-5 h-5" />
                </div>
                <div>
                  <div className="text-sm font-bold text-[#1C1917]">
                    {t('1. Librarian Login', '1. लाइब्रेरियन लॉगिन')}
                  </div>
                  <div className="text-xs text-[#57534E]">
                    {t('Approved User ID & Password', 'अनुमोदित User ID और Password से प्रवेश')}
                  </div>
                </div>
              </div>
              <p className="text-xs text-[#57534E] leading-relaxed">
                {t(
                  'Access Accession Entry, Cataloging & Barcode, Student/Staff Cards, Issue-Return, Book Bank, Periodicals, Stock Audit, No-Dues Slips & Reports.',
                  'अधिग्रहण, कैटलॉगिंग/बारकोड, सदस्य आई-कार्ड, इश्यू-रिटर्न, बुक बैंक, पत्रिकाएँ, स्टॉक वेरिफिकेशन, नो-ड्यूज व रिपोर्ट्स का उपयोग करें।'
                )}
              </p>
            </button>

            <button
              type="button"
              onClick={() => {
                setEntryMode('register');
                setAuthMessage(null);
              }}
              className={`text-left p-5 rounded-xl border-2 transition-all ${
                entryMode === 'register'
                  ? 'border-[#15803D] bg-white shadow-sm'
                  : 'border-[#E5E0D8] bg-white/70 hover:border-[#15803D]/50'
              }`}
            >
              <div className="flex items-center gap-3 mb-2">
                <div className="w-9 h-9 rounded-lg bg-[#F0FDF4] text-[#15803D] flex items-center justify-center">
                  <UserPlus className="w-5 h-5" />
                </div>
                <div>
                  <div className="text-sm font-bold text-[#1C1917]">
                    {t('2. New Librarian Registration', '2. नया लाइब्रेरियन पंजीकरण')}
                  </div>
                  <div className="text-xs text-[#57534E]">
                    {t('Self-create User ID & Password', 'स्वयं User ID व Password बनाएँ')}
                  </div>
                </div>
              </div>
              <p className="text-xs text-[#57534E] leading-relaxed">
                {t(
                  'Enter your details and create a User ID & Password. Your account activates only after verification & approval in Admin Login.',
                  'अपना विवरण भरकर User ID व Password बनाएँ। एडमिन लॉगिन में सत्यापन व अनुमोदन (Approval) के बाद ही आपकी आईडी सक्रिय होगी।'
                )}
              </p>
            </button>
          </div>

          <div className="p-6 sm:p-8">
            {authMessage && (
              <div
                className={`mb-5 p-3.5 rounded-lg border text-xs sm:text-sm flex items-start gap-2.5 ${
                  authMessage.kind === 'ok'
                    ? 'bg-[#F0FDF4] border-[#BBF7D0] text-[#166534]'
                    : 'bg-[#FEF2F2] border-[#FECACA] text-[#991B1B]'
                }`}
              >
                {authMessage.kind === 'ok' ? (
                  <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                ) : (
                  <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
                )}
                <span>{authMessage.text}</span>
              </div>
            )}

            {entryMode === 'login' ? (
              <form onSubmit={handleLoginSubmit} className="max-w-md mx-auto space-y-4">
                <h2 className="text-lg font-bold text-[#1C1917] flex items-center gap-2">
                  <KeyRound className="w-5 h-5 text-[#1E3A8A]" />
                  <span>{t('Librarian Login', 'लाइब्रेरियन लॉगिन')}</span>
                </h2>
                <div>
                  <label className={labelCls}>{t('Librarian User ID', 'लाइब्रेरियन User ID')}</label>
                  <input
                    value={loginUserId}
                    onChange={(e) => setLoginUserId(e.target.value)}
                    placeholder={t('Enter your User ID', 'अपना User ID दर्ज करें')}
                    className={inputCls}
                    autoComplete="username"
                    required
                  />
                </div>
                <div>
                  <label className={labelCls}>{t('Password', 'पासवर्ड')}</label>
                  <input
                    type="password"
                    value={loginPassword}
                    onChange={(e) => setLoginPassword(e.target.value)}
                    placeholder={t('Enter your Password', 'अपना पासवर्ड दर्ज करें')}
                    className={inputCls}
                    autoComplete="current-password"
                    required
                  />
                </div>
                <button
                  type="submit"
                  disabled={authBusy}
                  className="w-full py-2.5 px-4 text-sm font-semibold text-white bg-[#1E3A8A] rounded-lg hover:bg-[#172554] disabled:opacity-60 inline-flex items-center justify-center gap-2"
                >
                  <LogIn className="w-4 h-4" />
                  <span>
                    {authBusy
                      ? t('Verifying...', 'सत्यापन हो रहा है...')
                      : t('Login to School Library', 'स्कूल लाइब्रेरी में लॉगिन करें')}
                  </span>
                </button>
                <p className="text-[11px] text-[#57534E] text-center">
                  {t(
                    'Note: Newly registered IDs stay inactive until approved by the Principal/Admin in Admin Login.',
                    'नोट: नया पंजीकृत User ID तब तक निष्क्रिय रहता है जब तक एडमिन लॉगिन से अनुमोदित (Approve) न कर दिया जाए।'
                  )}
                </p>
              </form>
            ) : (
              <form onSubmit={handleRegisterSubmit} className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-lg font-bold text-[#1C1917] flex items-center gap-2">
                    <UserPlus className="w-5 h-5 text-[#15803D]" />
                    <span>{t('New Librarian Registration', 'नया लाइब्रेरियन पंजीकरण')}</span>
                  </h2>
                  <span className="text-[11px] font-semibold px-2.5 py-1 rounded bg-[#FFFBEB] text-[#92400E] border border-[#FDE68A]">
                    {t('Requires Admin Approval', 'एडमिन अनुमोदन आवश्यक')}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  <div>
                    <label className={labelCls}>{t('Full Name *', 'पूरा नाम *')}</label>
                    <input
                      value={regForm.fullName}
                      onChange={(e) => setRegForm({ ...regForm, fullName: e.target.value })}
                      className={inputCls}
                      required
                    />
                  </div>
                  <div>
                    <label className={labelCls}>{t('Staff / Employee Code', 'कर्मचारी कोड (वैकल्पिक)')}</label>
                    <input
                      value={regForm.staffCode}
                      onChange={(e) => setRegForm({ ...regForm, staffCode: e.target.value })}
                      className={inputCls}
                    />
                  </div>
                  <div>
                    <label className={labelCls}>{t('Mobile Number (10 digits) *', 'मोबाइल नंबर (10 अंक) *')}</label>
                    <input
                      value={regForm.mobile}
                      onChange={(e) =>
                        setRegForm({ ...regForm, mobile: e.target.value.replace(/\D+/g, '').slice(0, 10) })
                      }
                      inputMode="numeric"
                      className={inputCls}
                      required
                    />
                  </div>
                  <div>
                    <label className={labelCls}>{t('Email (Optional)', 'ईमेल (वैकल्पिक)')}</label>
                    <input
                      type="email"
                      value={regForm.email}
                      onChange={(e) => setRegForm({ ...regForm, email: e.target.value })}
                      className={inputCls}
                    />
                  </div>
                  <div>
                    <label className={labelCls}>{t('Qualification (e.g. BLIS / MLIS)', 'शैक्षणिक योग्यता')}</label>
                    <input
                      value={regForm.qualification}
                      onChange={(e) => setRegForm({ ...regForm, qualification: e.target.value })}
                      className={inputCls}
                    />
                  </div>
                  <div>
                    <label className={labelCls}>{t('Designation', 'पदनाम')}</label>
                    <input
                      value={regForm.designation}
                      onChange={(e) => setRegForm({ ...regForm, designation: e.target.value })}
                      className={inputCls}
                    />
                  </div>
                  <div>
                    <label className={labelCls}>{t('Create User ID * (min 4 chars)', 'नया User ID बनाएँ * (कम से कम 4 अक्षर)')}</label>
                    <input
                      value={regForm.userId}
                      onChange={(e) => setRegForm({ ...regForm, userId: e.target.value })}
                      placeholder="e.g. librarian_ramesh"
                      className={inputCls}
                      required
                    />
                  </div>
                  <div>
                    <label className={labelCls}>{t('Create Password * (min 6 chars)', 'नया Password बनाएँ * (कम से कम 6 अक्षर)')}</label>
                    <input
                      type="password"
                      value={regForm.password}
                      onChange={(e) => setRegForm({ ...regForm, password: e.target.value })}
                      className={inputCls}
                      required
                    />
                  </div>
                  <div>
                    <label className={labelCls}>{t('Confirm Password *', 'Password की पुष्टि करें *')}</label>
                    <input
                      type="password"
                      value={regForm.confirmPassword}
                      onChange={(e) => setRegForm({ ...regForm, confirmPassword: e.target.value })}
                      className={inputCls}
                      required
                    />
                  </div>
                </div>

                <div className="pt-2 flex flex-wrap items-center gap-3">
                  <button
                    type="submit"
                    disabled={authBusy}
                    className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#15803D] rounded-lg hover:bg-[#166534] disabled:opacity-60"
                  >
                    <UserPlus className="w-4 h-4" />
                    <span>
                      {authBusy
                        ? t('Submitting...', 'सहेजा जा रहा है...')
                        : t('Submit Registration for Admin Approval', 'पंजीकरण सहेजें (एडमिन अनुमोदन हेतु)')}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setEntryMode('login');
                      setAuthMessage(null);
                    }}
                    className="px-4 py-2.5 text-xs font-semibold text-[#44403C] border border-[#D6CEBE] rounded-lg hover:bg-[#F5F0E6]"
                  >
                    {t('Already approved? Login →', 'पहले से अनुमोदित? लॉगिन करें →')}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      </section>
    );
  }

  // =========================================================================
  // AUTHENTICATED LIBRARY MODULE HANDLERS (MODULES 1 - 4)
  // =========================================================================
  const handleAccessionSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!accForm.title.trim()) {
      notify(t('Book title is required.', 'पुस्तक का नाम आवश्यक है।'), 'err');
      return;
    }
    const copies = Math.min(100, Math.max(1, parseInt(accForm.copies, 10) || 1));
    const unitPrice = Math.max(0, Number(accForm.price) || 0);
    const created: LibraryBook[] = [];
    let working = [...books];

    for (let i = 0; i < copies; i++) {
      const accessionNo = getNextAccessionNumber(working);
      const book: LibraryBook = {
        id: makeLibraryId('book'),
        accessionNo,
        source: accForm.source,
        billNo: accForm.billNo.trim(),
        billDate: accForm.billDate.trim(),
        vendor: accForm.vendor.trim(),
        price: unitPrice,
        title: accForm.title.trim(),
        author: accForm.author.trim(),
        publisher: accForm.publisher.trim(),
        edition: '',
        pubYear: '',
        subject: accForm.subject.trim() || 'General',
        ddcCallNo: accForm.ddcCallNo.trim(),
        isbn: accForm.isbn.trim(),
        shelfNo: accForm.shelfNo.trim(),
        language: accForm.language,
        section: accForm.section,
        status: 'Available',
        condition: 'Good',
        barcodeValue: accessionNo,
        createdAtMs: Date.now(),
        note: accForm.note.trim(),
      };
      created.push(book);
      working = [book, ...working];
    }

    setBooks((prev) => [...created, ...prev]);
    setAccForm((prev) => ({
      ...prev,
      title: '',
      author: '',
      copies: '1',
      isbn: '',
      note: '',
    }));
    notify(
      copies === 1
        ? t(`Added book with Accession No. ${created[0].accessionNo}.`, `पुस्तक दर्ज हुई: ${created[0].accessionNo}`)
        : t(
            `Added ${copies} copies (${created[0].accessionNo} to ${created[copies - 1].accessionNo}).`,
            `${copies} प्रतियाँ दर्ज हुईं (${created[0].accessionNo} से ${created[copies - 1].accessionNo})।`
          )
    );
  };

  const handleSaveCatalogEdit = () => {
    if (!catEditId) return;
    setBooks((prev) =>
      prev.map((b) => (b.id === catEditId ? { ...b, ...catDraft } : b))
    );
    setCatEditId(null);
    setCatDraft({});
    notify(t('Catalog details updated.', 'कैटलॉग विवरण अपडेट हो गया।'));
  };

  const handlePrintSpineAndBarcodes = () => {
    const picked = books.filter((b) => labelSelectedIds.includes(b.id));
    if (picked.length === 0) {
      notify(t('Select at least one book to print barcode labels.', 'बारकोड प्रिंट करने के लिए कम से कम एक पुस्तक चुनें।'), 'err');
      return;
    }
    const labelHtml = picked
      .map((b) => {
        const svgUrl = renderBarcodeSvgDataUrl(b.barcodeValue || b.accessionNo, 10);
        return `<div class="lbl">
          <div class="sch">${escapeHtml(settings.schoolNameHi.slice(0, 34))}</div>
          <div class="ttl">${escapeHtml(b.title.slice(0, 36))}</div>
          <div class="call">DDC: ${escapeHtml(b.ddcCallNo || '—')} | Shelf: ${escapeHtml(b.shelfNo || '—')} | ${escapeHtml(b.section)}</div>
          ${svgUrl ? `<img src="${svgUrl}" alt="${escapeHtml(b.accessionNo)}" style="width:100%;max-height:46px;object-fit:contain;" />` : `<div style="font-family:monospace;font-weight:700;">${escapeHtml(b.accessionNo)}</div>`}
        </div>`;
      })
      .join('');
    printLibraryHtml(
      'Library Barcode & Spine Labels',
      `<div class="grid">${labelHtml}</div>`,
      `.grid{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;}
       .lbl{border:1px dashed #374151;padding:6px;text-align:center;page-break-inside:avoid;}
       .sch{font-size:9px;font-weight:700;color:#1e3a8a;}
       .ttl{font-size:10px;font-weight:700;margin:2px 0;}
       .call{font-size:9px;color:#4b5563;margin-bottom:4px;}`
    );
  };

  const handleImportPortalStudents = () => {
    let added = 0;
    const existingCodes = new Set(members.map((m) => m.memberCode.toUpperCase()));
    const imported: LibraryMember[] = [];
    admissions.forEach((a) => {
      const code = `STU-${(a.admissionNo || a.id).replace(/[^a-zA-Z0-9-]/g, '').toUpperCase()}`;
      if (existingCodes.has(code)) return;
      existingCodes.add(code);
      imported.push({
        id: makeLibraryId('mem'),
        memberCode: code,
        memberType: 'Student',
        name: a.studentName,
        fatherName: a.fatherName || '',
        className: a.className || 'Class 9',
        stream: a.stream || '',
        rollNo: a.rollNo || '',
        phone: a.phone || '',
        session: a.academicYear || `${today.slice(0, 4)}-${Number(today.slice(2, 4)) + 1}`,
        status: 'Active',
        maxBooksAllowed: 3,
        photoDataUrl: a.photoDataUrl || '',
        createdAtMs: Date.now(),
      });
      added++;
    });
    if (added === 0) {
      notify(t('All portal students are already imported (or no admissions found).', 'सभी छात्र पहले से आयात हो चुके हैं।'), 'err');
      return;
    }
    setMembers((prev) => [...imported, ...prev]);
    notify(t(`Imported ${added} student(s) from portal admissions.`, `${added} छात्र पोर्टल नामांकन से आयात हो गए।`));
  };

  const handleImportPortalStaff = () => {
    let added = 0;
    const existingCodes = new Set(members.map((m) => m.memberCode.toUpperCase()));
    const imported: LibraryMember[] = [];
    staffList.forEach((s) => {
      const code = `STF-${(s.staffCode || s.id).replace(/[^a-zA-Z0-9-]/g, '').toUpperCase()}`;
      if (existingCodes.has(code)) return;
      existingCodes.add(code);
      imported.push({
        id: makeLibraryId('mem'),
        memberCode: code,
        memberType: 'Staff',
        name: s.name,
        fatherName: '',
        className: s.designation || 'Teacher',
        stream: s.subject || '',
        rollNo: '',
        phone: s.mobileForIdCard || '',
        session: `${today.slice(0, 4)}-${Number(today.slice(2, 4)) + 1}`,
        status: 'Active',
        maxBooksAllowed: 6,
        photoDataUrl: s.photoDataUrl || '',
        createdAtMs: Date.now(),
      });
      added++;
    });
    if (added === 0) {
      notify(t('All portal staff are already imported.', 'सभी शिक्षक/कर्मचारी पहले से आयात हो चुके हैं।'), 'err');
      return;
    }
    setMembers((prev) => [...imported, ...prev]);
    notify(t(`Imported ${added} staff member(s) from portal.`, `${added} शिक्षक/स्टाफ सदस्य आयात हो गए।`));
  };

  const handleAddManualMember = (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualMember.name.trim()) return;
    const prefix = manualMember.memberType === 'Staff' ? 'STF' : 'STU';
    const memberCode = `${prefix}-${String(members.length + 1).padStart(4, '0')}-${Math.floor(10 + Math.random() * 89)}`;
    const m: LibraryMember = {
      id: makeLibraryId('mem'),
      memberCode,
      memberType: manualMember.memberType,
      name: manualMember.name.trim(),
      fatherName: manualMember.fatherName.trim(),
      className: manualMember.className.trim(),
      stream: manualMember.stream.trim(),
      rollNo: manualMember.rollNo.trim(),
      phone: manualMember.phone.trim(),
      session: manualMember.session.trim(),
      status: 'Active',
      maxBooksAllowed: Math.max(1, parseInt(manualMember.maxBooksAllowed, 10) || 3),
      createdAtMs: Date.now(),
    };
    setMembers((prev) => [m, ...prev]);
    setManualMember((prev) => ({ ...prev, name: '', fatherName: '', rollNo: '', phone: '' }));
    notify(t(`Added library member: ${m.name} (${m.memberCode})`, `सदस्य जोड़ा गया: ${m.name} (${m.memberCode})`));
  };

  const handleBulkPromoteOrPassOut = (action: 'promote' | 'passout') => {
    if (selectedMemberIds.length === 0) {
      notify(t('Check students first to promote or mark Pass-Out.', 'प्रमोट या पास-आउट करने के लिए छात्रों को चुनें।'), 'err');
      return;
    }
    setMembers((prev) =>
      prev.map((m) => {
        if (!selectedMemberIds.includes(m.id) || m.memberType !== 'Student') return m;
        if (action === 'passout') {
          return { ...m, status: 'Pass-Out' as MemberStatus };
        }
        const nextClass = NEXT_CLASS_MAP[m.className];
        if (nextClass === 'Pass-Out') {
          return { ...m, status: 'Pass-Out' as MemberStatus };
        }
        return nextClass
          ? { ...m, className: nextClass, status: 'Promoted' as MemberStatus }
          : m;
      })
    );
    setSelectedMemberIds([]);
    notify(
      action === 'promote'
        ? t('Selected students promoted to next class.', 'चयनित छात्रों को अगली कक्षा में प्रमोट किया गया।')
        : t('Selected students marked Pass-Out.', 'चयनित छात्रों को पास-आउट चिह्नित किया गया।')
    );
  };

  const resolveMemberPhoto = (m: LibraryMember): string => {
    if (m.photoDataUrl) return m.photoDataUrl;
    const upperCode = (m.memberCode || '').toUpperCase();
    if (m.memberType === 'Staff') {
      const matched = staffList.find((s) => {
        const expected = `STF-${(s.staffCode || s.id).replace(/[^a-zA-Z0-9-]/g, '').toUpperCase()}`;
        return expected === upperCode || s.name.trim().toLowerCase() === m.name.trim().toLowerCase();
      });
      return matched?.photoDataUrl || '';
    }
    const matched = admissions.find((a) => {
      const expected = `STU-${(a.admissionNo || a.id).replace(/[^a-zA-Z0-9-]/g, '').toUpperCase()}`;
      return (
        expected === upperCode ||
        (a.studentName.trim().toLowerCase() === m.name.trim().toLowerCase() &&
          (!m.className || a.className === m.className))
      );
    });
    return matched?.photoDataUrl || '';
  };

  const handleUpdateMemberPhoto = (memberId: string, photoDataUrl: string) => {
    setMembers((prev) =>
      prev.map((m) => (m.id === memberId ? { ...m, photoDataUrl } : m))
    );
  };

  const handlePrintMemberCards = async (targetMembers: LibraryMember[]) => {
    if (targetMembers.length === 0) {
      notify(
        t('Select at least one member to print PVC ID cards.', 'PVC आई-कार्ड प्रिंट करने के लिए कम से कम एक सदस्य चुनें।'),
        'err'
      );
      return;
    }
    await printLibraryPvcCards(targetMembers, settings, {
      logoUrl,
      themeKey: pvcThemeKey,
      includeBack: true,
      resolvePhotoUrl: resolveMemberPhoto,
    });
    notify(
      t(
        `Opened colorful PVC print sheet for ${targetMembers.length} member(s).`,
        `${targetMembers.length} सदस्यों का रंगीन PVC कार्ड प्रिंट तैयार है।`
      )
    );
  };

  const handleIssueBook = (e: React.FormEvent) => {
    e.preventDefault();
    const bCode = issueBarcode.trim().toUpperCase();
    const mCode = issueMemberCode.trim().toUpperCase();
    if (!bCode || !mCode) {
      notify(t('Enter both Book Barcode/Acc No. and Member ID.', 'पुस्तक बारकोड और सदस्य आईडी दोनों दर्ज करें।'), 'err');
      return;
    }
    const book = books.find(
      (b) => b.accessionNo.toUpperCase() === bCode || b.barcodeValue.toUpperCase() === bCode
    );
    if (!book) {
      notify(t(`Book "${bCode}" not found.`, `पुस्तक "${bCode}" नहीं मिली।`), 'err');
      return;
    }
    if (book.section === 'Reference') {
      notify(
        t('RESTRICTED: Reference books cannot be issued outside the library!', 'प्रतिबंधित: संदर्भ (Reference) पुस्तक बाहर जारी नहीं की जा सकती!'),
        'err'
      );
      return;
    }
    if (book.status !== 'Available') {
      notify(
        t(`Book "${book.accessionNo}" is currently ${book.status}.`, `पुस्तक "${book.accessionNo}" अभी ${book.status} है।`),
        'err'
      );
      return;
    }
    const member = members.find((m) => m.memberCode.toUpperCase() === mCode);
    if (!member) {
      notify(t(`Member "${mCode}" not found.`, `सदस्य "${mCode}" नहीं मिला।`), 'err');
      return;
    }
    if (member.status === 'Pass-Out' || member.status === 'Inactive') {
      notify(t(`Member "${member.name}" is ${member.status}.`, `सदस्य "${member.name}" अभी ${member.status} है।`), 'err');
      return;
    }
    const currentHeld = circulations.filter(
      (c) => c.memberId === member.id && c.status === 'Issued'
    ).length;
    if (currentHeld >= member.maxBooksAllowed) {
      notify(
        t(
          `${member.name} already holds ${currentHeld}/${member.maxBooksAllowed} books (Limit reached).`,
          `${member.name} के पास पहले से अधिकतम ${member.maxBooksAllowed} पुस्तकें हैं।`
        ),
        'err'
      );
      return;
    }

    const days = Math.max(1, parseInt(issueDays, 10) || 14);
    const fineRate = Math.max(0, Number(finePerDay) || 2);
    const newCirc: LibraryCirculation = {
      id: makeLibraryId('circ'),
      bookId: book.id,
      accessionNo: book.accessionNo,
      bookTitle: book.title,
      memberId: member.id,
      memberCode: member.memberCode,
      memberName: member.name,
      memberType: member.memberType,
      className: member.className,
      issueType: book.section === 'Book Bank' ? 'Book Bank' : 'Regular',
      issueDate: today,
      dueDate: addDaysToIso(today, days),
      returnDate: '',
      renewCount: 0,
      finePerDay: fineRate,
      fineAmount: 0,
      lostCharge: 0,
      finePaid: false,
      status: 'Issued',
      issuedBy: loggedInLibrarian.fullName,
      note: '',
    };

    setCirculations((prev) => [newCirc, ...prev]);
    setBooks((prev) => prev.map((b) => (b.id === book.id ? { ...b, status: 'Issued' } : b)));
    setIssueBarcode('');
    notify(
      t(
        `Issued "${book.title}" to ${member.name}. Due: ${newCirc.dueDate}`,
        `"${book.title}" ${member.name} को जारी हुई। देय तिथि: ${newCirc.dueDate}`
      )
    );
  };

  const handleReturnBook = (circ: LibraryCirculation) => {
    const overdueDays = calcOverdueDays(circ.dueDate, today);
    const fine = overdueDays * (circ.finePerDay || 2);
    setCirculations((prev) =>
      prev.map((c) =>
        c.id === circ.id
          ? {
              ...c,
              status: 'Returned',
              returnDate: today,
              fineAmount: fine,
              finePaid: fine === 0,
            }
          : c
      )
    );
    setBooks((prev) =>
      prev.map((b) => (b.id === circ.bookId ? { ...b, status: 'Available' } : b))
    );
    notify(
      fine > 0
        ? t(`Returned with ₹${fine.toFixed(2)} overdue fine (${overdueDays} days).`, `पुस्तक जमा हुई। विलंब शुल्क: ₹${fine.toFixed(2)} (${overdueDays} दिन)।`)
        : t(`Book "${circ.accessionNo}" returned cleanly (No fine).`, `पुस्तक "${circ.accessionNo}" बिना जुर्माने के जमा हुई।`)
    );
  };

  const handleRenewBook = (circ: LibraryCirculation) => {
    const nextDue = addDaysToIso(circ.dueDate > today ? circ.dueDate : today, 14);
    setCirculations((prev) =>
      prev.map((c) =>
        c.id === circ.id
          ? { ...c, dueDate: nextDue, renewCount: c.renewCount + 1 }
          : c
      )
    );
    notify(t(`Renewed "${circ.accessionNo}" until ${nextDue}.`, `"${circ.accessionNo}" को ${nextDue} तक नवीनीकृत किया गया।`));
  };

  const handleMarkLost = (circ: LibraryCirculation) => {
    const book = books.find((b) => b.id === circ.bookId);
    const charge = book?.price && book.price > 0 ? book.price : 100;
    setCirculations((prev) =>
      prev.map((c) =>
        c.id === circ.id
          ? {
              ...c,
              status: 'Lost',
              returnDate: today,
              lostCharge: charge,
              finePaid: false,
            }
          : c
      )
    );
    setBooks((prev) =>
      prev.map((b) => (b.id === circ.bookId ? { ...b, status: 'Lost' } : b))
    );
    notify(
      t(`Marked "${circ.accessionNo}" Lost. Charge recorded: ₹${charge.toFixed(2)}.`, `"${circ.accessionNo}" गुम दर्ज। देय शुल्क: ₹${charge.toFixed(2)}।`),
      'err'
    );
  };

  const handleReturnByScan = (e: React.FormEvent) => {
    e.preventDefault();
    const code = returnScan.trim().toUpperCase();
    if (!code) return;
    const found = circulations.find(
      (c) => c.status === 'Issued' && c.accessionNo.toUpperCase() === code
    );
    if (!found) {
      notify(t(`No active issue found for "${code}".`, `"${code}" के लिए कोई सक्रिय इश्यू नहीं मिला।`), 'err');
      setReturnScan('');
      return;
    }
    handleReturnBook(found);
    setReturnScan('');
  };

  const moduleTabs: Array<{
    id: LibraryModuleTab;
    label: string;
    icon: React.FC<{ className?: string }>;
  }> = [
    { id: 'accession', label: t('Accession / Stock', 'अधिग्रहण व स्टॉक'), icon: BookPlus },
    { id: 'catalog', label: t('Catalog & Barcode', 'कैटलॉगिंग व बारकोड'), icon: Barcode },
    { id: 'members', label: t('Members & IDs', 'सदस्य व आई-कार्ड'), icon: Users },
    { id: 'circulation', label: t('Issue-Return', 'लेन-देन'), icon: Repeat },
    { id: 'bookbank', label: t('Book Bank & Ref.', 'बुक बैंक व संदर्भ'), icon: BookOpen },
    { id: 'periodicals', label: t('Periodicals', 'पत्रिकाएँ'), icon: Newspaper },
    { id: 'audit', label: t('Stock Audit', 'स्टॉक वेरिफिकेशन'), icon: ClipboardCheck },
    { id: 'nodues', label: t('No-Dues Slip', 'नो-ड्यूज प्रमाण-पत्र'), icon: FileCheck2 },
    { id: 'reports', label: t('Reports', 'रिपोर्ट्स व रजिस्टर'), icon: FileSpreadsheet },
  ];

  // =========================================================================
  // AUTHENTICATED DASHBOARD
  // =========================================================================
  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-5">
      {/* Top Bar */}
      <div className="bg-white border border-[#E5E0D8] rounded-xl p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-xl bg-[#1E3A8A] text-[#FDE68A] flex items-center justify-center shrink-0">
            <Library className="w-6 h-6" />
          </div>
          <div>
            <h1 className="font-display text-lg sm:text-xl font-bold text-[#1C1917]">
              {t('School Library Management System', 'विद्यालय पुस्तकालय प्रबंधन प्रणाली')}
            </h1>
            <p className="text-xs text-[#57534E]">
              {t('Librarian', 'लाइब्रेरियन')}: <strong>{loggedInLibrarian.fullName}</strong> (
              {loggedInLibrarian.userId}) · {isHi ? settings.schoolNameHi : settings.schoolNameEn}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onBackToHome}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#1C1917] bg-[#FBF9F5] border border-[#D6CEBE] rounded-lg hover:bg-[#F2EDE4]"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>{t('Home', 'होम')}</span>
          </button>
          {onOpenGsGk && (
            <button
              type="button"
              onClick={onOpenGsGk}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-bold text-white bg-[#15803D] rounded-lg hover:bg-[#166534] shadow-xs"
            >
              <BookOpen className="w-3.5 h-3.5" />
              <span>GS/GK</span>
            </button>
          )}
          <button
            type="button"
            onClick={onLogoutLibrarian}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#B91C1C] rounded-lg hover:bg-[#991B1B]"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>{t('Logout', 'लॉग आउट')}</span>
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        {[
          { label: t('Total Books', 'कुल पुस्तकें'), val: books.length, cls: 'bg-[#EFF6FF] border-[#BFDBFE] text-[#1E3A8A]' },
          { label: t('Available', 'उपलब्ध'), val: books.filter((b) => b.status === 'Available').length, cls: 'bg-[#F0FDF4] border-[#BBF7D0] text-[#15803D]' },
          { label: t('Issued Now', 'जारी पुस्तकें'), val: activeIssues.length, cls: 'bg-[#FFFBEB] border-[#FDE68A] text-[#92400E]' },
          { label: t('Overdue', 'विलंबित'), val: overdueCount, cls: 'bg-[#FEF2F2] border-[#FECACA] text-[#B91C1C]' },
          { label: t('Members', 'सदस्य'), val: members.filter((m) => m.status === 'Active').length, cls: 'bg-white border-[#E5E0D8] text-[#1C1917]' },
          { label: t('Periodicals', 'पत्रिकाएँ'), val: periodicals.length, cls: 'bg-white border-[#E5E0D8] text-[#4338CA]' },
        ].map((k) => (
          <div key={k.label} className={`p-3 rounded-xl border ${k.cls}`}>
            <div className="text-[11px] font-semibold opacity-85">{k.label}</div>
            <div className="text-xl font-bold font-mono-tabular">{k.val}</div>
          </div>
        ))}
      </div>

      {toast && (
        <div
          className={`p-3 rounded-lg border text-xs font-semibold flex items-center gap-2 ${
            toast.kind === 'ok'
              ? 'bg-[#F0FDF4] border-[#BBF7D0] text-[#166534]'
              : 'bg-[#FEF2F2] border-[#FECACA] text-[#991B1B]'
          }`}
        >
          {toast.kind === 'ok' ? <CheckCircle2 className="w-4 h-4" /> : <ShieldAlert className="w-4 h-4" />}
          <span>{toast.text}</span>
        </div>
      )}

      {/* 9 Module Tabs */}
      <div className="flex flex-wrap gap-1.5 bg-white border border-[#E5E0D8] rounded-xl p-2">
        {moduleTabs.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                active
                  ? 'bg-[#1E3A8A] text-white'
                  : 'text-[#44403C] hover:bg-[#F5F0E6]'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{tab.label}</span>
            </button>
          );
        })}
        {onOpenGsGk && (
          <button
            type="button"
            onClick={onOpenGsGk}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold rounded-lg bg-[#15803D] hover:bg-[#166534] text-white transition-colors whitespace-nowrap shadow-xs"
          >
            <BookOpen className="w-3.5 h-3.5" />
            <span>GS/GK</span>
          </button>
        )}
      </div>

      {/* MODULE 1: ACCESSION / STOCK ENTRY */}
      {activeTab === 'accession' && (
        <div className="space-y-6">
          <form
            onSubmit={handleAccessionSubmit}
            className="bg-white border border-[#E5E0D8] rounded-xl p-5 space-y-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-bold text-[#1E3A8A] flex items-center gap-2">
                <BookPlus className="w-4 h-4" />
                <span>
                  {t('Accession / Stock Entry (अधिग्रहण और स्टॉक)', 'अधिग्रहण एवं स्टॉक एंट्री (Accession / Bill Entry)')}
                </span>
              </h2>
              <span className="text-xs font-mono font-bold px-2.5 py-1 rounded bg-[#EFF6FF] text-[#1E3A8A] border border-[#BFDBFE]">
                Next: {getNextAccessionNumber(books)}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div>
                <label className={labelCls}>{t('Source / प्राप्ति स्रोत', 'प्राप्ति स्रोत')}</label>
                <select
                  value={accForm.source}
                  onChange={(e) => setAccForm({ ...accForm, source: e.target.value as BookSource })}
                  className={inputCls}
                >
                  <option value="Purchase">Purchase (क्रय / बिल)</option>
                  <option value="Donation">Donation (दान)</option>
                  <option value="Specimen">Specimen (नमूना प्रति)</option>
                </select>
              </div>
              <div>
                <label className={labelCls}>{t('Bill / Voucher No.', 'बिल / वाउचर संख्या')}</label>
                <input
                  value={accForm.billNo}
                  onChange={(e) => setAccForm({ ...accForm, billNo: e.target.value })}
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>{t('Bill Date (DD/MM/YYYY)', 'बिल तिथि')}</label>
                <input
                  value={accForm.billDate}
                  onChange={(e) => setAccForm({ ...accForm, billDate: e.target.value })}
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>{t('Vendor / Donor Name', 'विक्रेता / दाता')}</label>
                <input
                  value={accForm.vendor}
                  onChange={(e) => setAccForm({ ...accForm, vendor: e.target.value })}
                  className={inputCls}
                />
              </div>
              <div className="lg:col-span-2">
                <label className={labelCls}>{t('Book Title *', 'पुस्तक का नाम *')}</label>
                <input
                  value={accForm.title}
                  onChange={(e) => setAccForm({ ...accForm, title: e.target.value })}
                  className={inputCls}
                  required
                />
              </div>
              <div>
                <label className={labelCls}>{t('Author', 'लेखक')}</label>
                <input
                  value={accForm.author}
                  onChange={(e) => setAccForm({ ...accForm, author: e.target.value })}
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>{t('Publisher', 'प्रकाशक')}</label>
                <input
                  value={accForm.publisher}
                  onChange={(e) => setAccForm({ ...accForm, publisher: e.target.value })}
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>{t('Subject', 'विषय')}</label>
                <input
                  value={accForm.subject}
                  onChange={(e) => setAccForm({ ...accForm, subject: e.target.value })}
                  placeholder={t('e.g. Science, Hindi, Math', 'उदा. विज्ञान, हिंदी, गणित')}
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>{t('Section', 'अनुभाग')}</label>
                <select
                  value={accForm.section}
                  onChange={(e) => setAccForm({ ...accForm, section: e.target.value as BookSection })}
                  className={inputCls}
                >
                  <option value="General">General (सामान्य)</option>
                  <option value="Book Bank">Book Bank (बुक बैंक)</option>
                  <option value="Reference">Reference (संदर्भ - वर्जित)</option>
                </select>
              </div>
              <div>
                <label className={labelCls}>{t('Unit Price (₹)', 'प्रति पुस्तक मूल्य (₹)')}</label>
                <input
                  type="number"
                  min={0}
                  step="0.5"
                  value={accForm.price}
                  onChange={(e) => setAccForm({ ...accForm, price: e.target.value })}
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>{t('Copies (Bulk Generate)', 'प्रतियाँ (संख्या)')}</label>
                <input
                  type="number"
                  min={1}
                  max={100}
                  value={accForm.copies}
                  onChange={(e) => setAccForm({ ...accForm, copies: e.target.value })}
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>{t('DDC / Call No.', 'डीडीसी / कॉल नं.')}</label>
                <input
                  value={accForm.ddcCallNo}
                  onChange={(e) => setAccForm({ ...accForm, ddcCallNo: e.target.value })}
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>{t('Shelf / Almirah No.', 'अलमारी / शेल्फ नं.')}</label>
                <input
                  value={accForm.shelfNo}
                  onChange={(e) => setAccForm({ ...accForm, shelfNo: e.target.value })}
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>{t('Language', 'भाषा')}</label>
                <select
                  value={accForm.language}
                  onChange={(e) => setAccForm({ ...accForm, language: e.target.value })}
                  className={inputCls}
                >
                  <option value="Hindi">Hindi</option>
                  <option value="English">English</option>
                  <option value="Sanskrit">Sanskrit</option>
                  <option value="Urdu">Urdu</option>
                  <option value="Other">Other</option>
                </select>
              </div>
              <div>
                <label className={labelCls}>ISBN</label>
                <input
                  value={accForm.isbn}
                  onChange={(e) => setAccForm({ ...accForm, isbn: e.target.value })}
                  className={inputCls}
                />
              </div>
            </div>

            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#15803D] rounded-lg hover:bg-[#166534]"
            >
              <Plus className="w-4 h-4" />
              <span>{t('Generate Accession No. & Save Book(s)', 'परिग्रहण संख्या बनाएँ और पुस्तक सहेजें')}</span>
            </button>
          </form>

          <div className="bg-white border border-[#E5E0D8] rounded-xl p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-[#1C1917]">
                {t('Accession Stock List', 'स्टॉक सूची')} ({filteredBooks.length})
              </h3>
              <div className="relative w-full sm:w-64">
                <Search className="w-3.5 h-3.5 text-[#78716C] absolute left-2.5 top-2.5" />
                <input
                  value={accSearch}
                  onChange={(e) => setAccSearch(e.target.value)}
                  placeholder={t('Search title / acc no / bill...', 'नाम / परिग्रहण / बिल खोजें...')}
                  className="w-full pl-8 pr-3 py-1.5 text-xs border border-[#D6CEBE] rounded-lg"
                />
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs border-collapse">
                <thead className="bg-[#F5F0E6]">
                  <tr>
                    <th className="p-2 border border-[#E5E0D8] text-left">Acc No.</th>
                    <th className="p-2 border border-[#E5E0D8] text-left">{t('Book Title', 'पुस्तक')}</th>
                    <th className="p-2 border border-[#E5E0D8] text-left">{t('Author / Subject', 'लेखक / विषय')}</th>
                    <th className="p-2 border border-[#E5E0D8] text-left">{t('Source / Bill', 'स्रोत / बिल')}</th>
                    <th className="p-2 border border-[#E5E0D8] text-left">{t('Section', 'अनुभाग')}</th>
                    <th className="p-2 border border-[#E5E0D8] text-right">{t('Price', 'मूल्य')}</th>
                    <th className="p-2 border border-[#E5E0D8] text-left">{t('Status', 'स्थिति')}</th>
                    <th className="p-2 border border-[#E5E0D8] text-center">{t('Del', 'हटाएँ')}</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredBooks.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="p-5 text-center text-[#78716C]">
                        {t('No books entered yet. Add your first book above.', 'अभी कोई पुस्तक दर्ज नहीं है। ऊपर फॉर्म से पहली पुस्तक जोड़ें।')}
                      </td>
                    </tr>
                  ) : (
                    filteredBooks.map((b) => (
                      <tr key={b.id} className="hover:bg-[#FBF9F5]">
                        <td className="p-2 border border-[#E5E0D8] font-mono font-bold text-[#1E3A8A]">
                          {b.accessionNo}
                        </td>
                        <td className="p-2 border border-[#E5E0D8] font-semibold">{b.title}</td>
                        <td className="p-2 border border-[#E5E0D8]">
                          {b.author || '-'} · {b.subject}
                        </td>
                        <td className="p-2 border border-[#E5E0D8]">
                          {b.source}
                          {b.billNo ? ` (${b.billNo})` : ''}
                        </td>
                        <td className="p-2 border border-[#E5E0D8]">{b.section}</td>
                        <td className="p-2 border border-[#E5E0D8] text-right">₹{b.price.toFixed(2)}</td>
                        <td className="p-2 border border-[#E5E0D8]">{b.status}</td>
                        <td className="p-2 border border-[#E5E0D8] text-center">
                          <button
                            type="button"
                            onClick={() => setBooks((prev) => prev.filter((x) => x.id !== b.id))}
                            className="text-[#B91C1C] hover:underline"
                          >
                            <Trash2 className="w-3.5 h-3.5 inline" />
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* MODULE 2: CATALOGING & BARCODE */}
      {activeTab === 'catalog' && (
        <div className="bg-white border border-[#E5E0D8] rounded-xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-base font-bold text-[#1E3A8A] flex items-center gap-2">
              <Barcode className="w-4 h-4" />
              <span>{t('Cataloging, DDC/Call No. & Barcode Labels', 'कैटलॉगिंग एवं बारकोड / स्पाइन लेबल')}</span>
            </h2>
            <div className="flex flex-wrap items-center gap-2">
              <input
                value={catSearch}
                onChange={(e) => setCatSearch(e.target.value)}
                placeholder={t('Search title / DDC / ISBN...', 'खोजें...')}
                className="px-3 py-1.5 text-xs border border-[#D6CEBE] rounded-lg"
              />
              <button
                type="button"
                onClick={() => setLabelSelectedIds(catalogBooks.map((b) => b.id))}
                className="px-2.5 py-1.5 text-xs font-semibold border border-[#D6CEBE] rounded-lg bg-[#FBF9F5]"
              >
                {t('Select All', 'सभी चुनें')}
              </button>
              <button
                type="button"
                onClick={handlePrintSpineAndBarcodes}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-[#1E3A8A] rounded-lg hover:bg-[#172554]"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>
                  {t(
                    `Print Labels (${labelSelectedIds.length})`,
                    `बारकोड लेबल प्रिंट (${labelSelectedIds.length})`
                  )}
                </span>
              </button>
            </div>
          </div>

          {catEditId && (
            <div className="p-4 rounded-xl bg-[#EFF6FF] border border-[#BFDBFE] space-y-3">
              <div className="text-xs font-bold text-[#1E3A8A]">
                {t('Edit Cataloging Details', 'कैटलॉग विवरण संपादित करें')}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <input
                  value={catDraft.title || ''}
                  onChange={(e) => setCatDraft({ ...catDraft, title: e.target.value })}
                  placeholder="Title"
                  className={inputCls}
                />
                <input
                  value={catDraft.author || ''}
                  onChange={(e) => setCatDraft({ ...catDraft, author: e.target.value })}
                  placeholder="Author"
                  className={inputCls}
                />
                <input
                  value={catDraft.publisher || ''}
                  onChange={(e) => setCatDraft({ ...catDraft, publisher: e.target.value })}
                  placeholder="Publisher"
                  className={inputCls}
                />
                <input
                  value={catDraft.subject || ''}
                  onChange={(e) => setCatDraft({ ...catDraft, subject: e.target.value })}
                  placeholder="Subject"
                  className={inputCls}
                />
                <input
                  value={catDraft.ddcCallNo || ''}
                  onChange={(e) => setCatDraft({ ...catDraft, ddcCallNo: e.target.value })}
                  placeholder="DDC / Call Number"
                  className={inputCls}
                />
                <input
                  value={catDraft.shelfNo || ''}
                  onChange={(e) => setCatDraft({ ...catDraft, shelfNo: e.target.value })}
                  placeholder="Shelf No."
                  className={inputCls}
                />
                <input
                  value={catDraft.isbn || ''}
                  onChange={(e) => setCatDraft({ ...catDraft, isbn: e.target.value })}
                  placeholder="ISBN"
                  className={inputCls}
                />
                <select
                  value={catDraft.section || 'General'}
                  onChange={(e) => setCatDraft({ ...catDraft, section: e.target.value as BookSection })}
                  className={inputCls}
                >
                  <option value="General">General</option>
                  <option value="Book Bank">Book Bank</option>
                  <option value="Reference">Reference</option>
                </select>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={handleSaveCatalogEdit}
                  className="px-3.5 py-1.5 text-xs font-semibold text-white bg-[#15803D] rounded-lg"
                >
                  {t('Save Changes', 'बदलाव सहेजें')}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setCatEditId(null);
                    setCatDraft({});
                  }}
                  className="px-3.5 py-1.5 text-xs font-semibold border border-[#D6CEBE] bg-white rounded-lg"
                >
                  {t('Cancel', 'रद्द करें')}
                </button>
              </div>
            </div>
          )}

          {catalogBooks.length === 0 ? (
            <p className="text-xs text-[#78716C] py-6 text-center">
              {t('No books available to catalog. Add books in Accession / Stock Entry first.', 'कैटलॉग करने के लिए कोई पुस्तक नहीं है। पहले अधिग्रहण व स्टॉक में पुस्तक जोड़ें।')}
            </p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {catalogBooks.map((b) => {
                const checked = labelSelectedIds.includes(b.id);
                return (
                  <div
                    key={b.id}
                    className={`border rounded-xl p-3.5 space-y-2.5 ${
                      checked ? 'border-[#1E3A8A] bg-[#EFF6FF]/40' : 'border-[#E5E0D8] bg-[#FBF9F5]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <label className="flex items-start gap-2 cursor-pointer min-w-0">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() =>
                            setLabelSelectedIds((prev) =>
                              prev.includes(b.id) ? prev.filter((x) => x !== b.id) : [...prev, b.id]
                            )
                          }
                          className="mt-1"
                        />
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-[#1C1917] truncate">{b.title}</div>
                          <div className="text-[11px] text-[#57534E]">
                            {b.author || '-'} · {b.subject} · {b.section}
                          </div>
                          <div className="text-[11px] text-[#1E3A8A] font-mono">
                            DDC: {b.ddcCallNo || '—'} · Shelf: {b.shelfNo || '—'}
                          </div>
                        </div>
                      </label>
                      <button
                        type="button"
                        onClick={() => {
                          setCatEditId(b.id);
                          setCatDraft(b);
                        }}
                        className="text-[11px] font-semibold text-[#1E3A8A] hover:underline shrink-0"
                      >
                        {t('Edit', 'संपादित')}
                      </button>
                    </div>
                    <div className="bg-white border border-[#E5E0D8] rounded-lg p-2 flex justify-center">
                      <LibraryBarcodeTag value={b.barcodeValue || b.accessionNo} heightMm={9} />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* MODULE 3: STUDENT & STAFF MASTER */}
      {activeTab === 'members' && (
        <div className="space-y-6">
          <div className="bg-white border border-[#E5E0D8] rounded-xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-bold text-[#1E3A8A] flex items-center gap-2">
                <Users className="w-4 h-4" />
                <span>{t('Student & Staff Master (सदस्य प्रबंधन)', 'छात्र एवं शिक्षक सदस्य प्रबंधन')}</span>
              </h2>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={handleImportPortalStudents}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#1E3A8A] rounded-lg hover:bg-[#172554]"
                >
                  <GraduationCap className="w-3.5 h-3.5" />
                  <span>{t(`Import Students (${admissions.length})`, `पोर्टल छात्र आयात (${admissions.length})`)}</span>
                </button>
                <button
                  type="button"
                  onClick={handleImportPortalStaff}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#0F766E] rounded-lg hover:bg-[#115E59]"
                >
                  <Users className="w-3.5 h-3.5" />
                  <span>{t(`Import Staff (${staffList.length})`, `पोर्टल स्टाफ आयात (${staffList.length})`)}</span>
                </button>
              </div>
            </div>

            <form onSubmit={handleAddManualMember} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-2 border-t border-[#EFECE6]">
              <select
                value={manualMember.memberType}
                onChange={(e) => setManualMember({ ...manualMember, memberType: e.target.value as MemberType })}
                className={inputCls}
              >
                <option value="Student">Student (छात्र)</option>
                <option value="Staff">Staff (शिक्षक/कर्मचारी)</option>
              </select>
              <input
                value={manualMember.name}
                onChange={(e) => setManualMember({ ...manualMember, name: e.target.value })}
                placeholder={t('Full Name *', 'पूरा नाम *')}
                className={inputCls}
                required
              />
              <input
                value={manualMember.fatherName}
                onChange={(e) => setManualMember({ ...manualMember, fatherName: e.target.value })}
                placeholder={t('Father Name', 'पिता का नाम')}
                className={inputCls}
              />
              <input
                value={manualMember.className}
                onChange={(e) => setManualMember({ ...manualMember, className: e.target.value })}
                placeholder={t('Class / Designation', 'कक्षा / पद')}
                className={inputCls}
              />
              <input
                value={manualMember.rollNo}
                onChange={(e) => setManualMember({ ...manualMember, rollNo: e.target.value })}
                placeholder={t('Roll No.', 'रोल नंबर')}
                className={inputCls}
              />
              <input
                value={manualMember.phone}
                onChange={(e) => setManualMember({ ...manualMember, phone: e.target.value })}
                placeholder={t('Mobile', 'मोबाइल')}
                className={inputCls}
              />
              <input
                type="number"
                min={1}
                max={20}
                value={manualMember.maxBooksAllowed}
                onChange={(e) => setManualMember({ ...manualMember, maxBooksAllowed: e.target.value })}
                placeholder="Max Books"
                className={inputCls}
              />
              <button
                type="submit"
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#15803D] rounded-lg hover:bg-[#166534]"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{t('Add Member', 'सदस्य जोड़ें')}</span>
              </button>
            </form>
          </div>

          <div className="bg-white border border-[#E5E0D8] rounded-xl p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <input
                  value={memberSearch}
                  onChange={(e) => setMemberSearch(e.target.value)}
                  placeholder={t('Search member...', 'सदस्य खोजें...')}
                  className="px-3 py-1.5 text-xs border border-[#D6CEBE] rounded-lg"
                />
                <select
                  value={memberClassFilter}
                  onChange={(e) => setMemberClassFilter(e.target.value)}
                  className="px-2.5 py-1.5 text-xs border border-[#D6CEBE] rounded-lg"
                >
                  <option value="ALL">All Classes / Staff</option>
                  {['Class 6', 'Class 7', 'Class 8', 'Class 9', 'Class 10', 'Class 11', 'Class 12'].map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={pvcThemeKey}
                  onChange={(e) => setPvcThemeKey(e.target.value as PvcCardThemeKey)}
                  aria-label="PVC Card Color Theme"
                  className="px-2.5 py-1.5 text-xs font-semibold border border-[#BFDBFE] bg-[#EFF6FF] text-[#1E3A8A] rounded-lg"
                >
                  {PVC_THEME_OPTIONS.map((opt) => (
                    <option key={opt.key} value={opt.key}>
                      {isHi ? opt.labelHi : opt.labelEn}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => setShowPvcGallery((v) => !v)}
                  className="px-2.5 py-1.5 text-xs font-semibold text-[#1E3A8A] bg-white border border-[#BFDBFE] rounded-lg hover:bg-[#EFF6FF]"
                >
                  {showPvcGallery ? t('Hide PVC Preview', 'PVC प्रीव्यू छुपाएं') : t('Show PVC Preview', 'PVC प्रीव्यू देखें')}
                </button>
                <button
                  type="button"
                  onClick={() => handleBulkPromoteOrPassOut('promote')}
                  className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-white bg-[#4338CA] rounded-lg"
                >
                  <ArrowUpCircle className="w-3.5 h-3.5" />
                  <span>{t('Promote Selected', 'प्रमोट करें')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleBulkPromoteOrPassOut('passout')}
                  className="px-3 py-1.5 text-xs font-semibold text-[#92400E] bg-[#FFFBEB] border border-[#FDE68A] rounded-lg"
                >
                  {t('Mark Pass-Out', 'पास-आउट चिह्नित करें')}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    handlePrintMemberCards(members.filter((m) => selectedMemberIds.includes(m.id)))
                  }
                  className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-white bg-[#1E3A8A] rounded-lg hover:bg-[#172554]"
                >
                  <CreditCard className="w-3.5 h-3.5" />
                  <span>{t(`Print PVC Cards (${selectedMemberIds.length})`, `PVC कार्ड प्रिंट (${selectedMemberIds.length})`)}</span>
                </button>
              </div>
            </div>

            {showPvcGallery && filteredMembers.length > 0 && (() => {
              const firstStudent = filteredMembers.find((m) => m.memberType === 'Student');
              const firstStaff = filteredMembers.find((m) => m.memberType === 'Staff');
              const showcase: LibraryMember[] = [];
              if (firstStudent) showcase.push(firstStudent);
              if (firstStaff) showcase.push(firstStaff);
              if (showcase.length === 0) showcase.push(filteredMembers[0]);
              return (
                <div className="rounded-xl border border-[#E5E0D8] bg-gradient-to-br from-slate-50 via-blue-50/40 to-amber-50/40 p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="text-xs font-bold text-[#1E3A8A] flex items-center gap-1.5">
                      <CreditCard className="w-4 h-4" />
                      <span>{t('Live Colorful PVC Card Preview (CR80 · 85.6mm × 54mm)', 'रंगीन PVC लाइब्रेरी कार्ड प्रीव्यू (CR80)')}</span>
                    </div>
                    <span className="text-[11px] text-[#57534E]">
                      {t('Click any card or "PVC Card" button for Front + Back, Theme & Photo', 'आगे-पीछे, कलर थीम व फोटो के लिए किसी भी कार्ड पर क्लिक करें')}
                    </span>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {showcase.map((sample) => (
                      <div
                        key={sample.id}
                        role="button"
                        tabIndex={0}
                        onClick={() => setPvcPreviewMemberId(sample.id)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            setPvcPreviewMemberId(sample.id);
                          }
                        }}
                        className="max-w-[390px] w-full mx-auto cursor-pointer transition-transform duration-200 hover:-translate-y-0.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A8A] rounded-[14px]"
                      >
                        <LibraryPvcCardPreview
                          member={sample}
                          settings={settings}
                          logoUrl={logoUrl}
                          photoUrl={resolveMemberPhoto(sample)}
                          themeKey={pvcThemeKey}
                          side="front"
                        />
                      </div>
                    ))}
                  </div>
                </div>
              );
            })()}

            <div className="overflow-x-auto">
              <table className="w-full text-xs border-collapse">
                <thead className="bg-[#F5F0E6]">
                  <tr>
                    <th className="p-2 border border-[#E5E0D8] w-8">
                      <input
                        type="checkbox"
                        checked={filteredMembers.length > 0 && selectedMemberIds.length === filteredMembers.length}
                        onChange={(e) =>
                          setSelectedMemberIds(e.target.checked ? filteredMembers.map((m) => m.id) : [])
                        }
                      />
                    </th>
                    <th className="p-2 border border-[#E5E0D8] text-left">Member ID</th>
                    <th className="p-2 border border-[#E5E0D8] text-left">{t('Name', 'नाम')}</th>
                    <th className="p-2 border border-[#E5E0D8] text-left">{t('Type', 'प्रकार')}</th>
                    <th className="p-2 border border-[#E5E0D8] text-left">{t('Class / Post', 'कक्षा / पद')}</th>
                    <th className="p-2 border border-[#E5E0D8] text-left">{t('Status', 'स्थिति')}</th>
                    <th className="p-2 border border-[#E5E0D8] text-center">{t('Card', 'कार्ड')}</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredMembers.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="p-5 text-center text-[#78716C]">
                        {t('No members yet. Click "Import Students" or add manually above.', 'अभी कोई सदस्य नहीं है। ऊपर से पोर्टल छात्र आयात करें या मैनुअल जोड़ें।')}
                      </td>
                    </tr>
                  ) : (
                    filteredMembers.map((m) => (
                      <tr key={m.id} className="hover:bg-[#FBF9F5]">
                        <td className="p-2 border border-[#E5E0D8] text-center">
                          <input
                            type="checkbox"
                            checked={selectedMemberIds.includes(m.id)}
                            onChange={() =>
                              setSelectedMemberIds((prev) =>
                                prev.includes(m.id) ? prev.filter((x) => x !== m.id) : [...prev, m.id]
                              )
                            }
                          />
                        </td>
                        <td className="p-2 border border-[#E5E0D8] font-mono font-bold text-[#1E3A8A]">{m.memberCode}</td>
                        <td className="p-2 border border-[#E5E0D8] font-semibold">
                          {m.name}
                          {m.fatherName ? <span className="text-[#57534E] font-normal"> · {m.fatherName}</span> : null}
                        </td>
                        <td className="p-2 border border-[#E5E0D8]">{m.memberType}</td>
                        <td className="p-2 border border-[#E5E0D8]">
                          {m.className}
                          {m.rollNo ? ` (Roll ${m.rollNo})` : ''}
                        </td>
                        <td className="p-2 border border-[#E5E0D8]">
                          <span
                            className={`px-2 py-0.5 rounded text-[11px] font-semibold ${
                              m.status === 'Pass-Out'
                                ? 'bg-[#FEF2F2] text-[#B91C1C]'
                                : m.status === 'Promoted'
                                ? 'bg-[#EFF6FF] text-[#1E3A8A]'
                                : 'bg-[#F0FDF4] text-[#15803D]'
                            }`}
                          >
                            {m.status}
                          </span>
                        </td>
                        <td className="p-2 border border-[#E5E0D8] text-center whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => setPvcPreviewMemberId(m.id)}
                              className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-semibold bg-[#EFF6FF] text-[#1E3A8A] border border-[#BFDBFE] hover:bg-[#DBEAFE]"
                            >
                              <CreditCard className="w-3 h-3" />
                              <span>PVC Card</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handlePrintMemberCards([m])}
                              title="Quick Print Front+Back PVC"
                              className="p-1 rounded-md text-[#44403C] border border-[#D6CEBE] bg-white hover:bg-[#F5F0E6]"
                            >
                              <Printer className="w-3 h-3" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {pvcPreviewMemberId && (() => {
            const target = members.find((m) => m.id === pvcPreviewMemberId);
            if (!target) return null;
            return (
              <LibraryPvcCardModal
                member={target}
                settings={settings}
                logoUrl={logoUrl}
                photoUrl={resolveMemberPhoto(target)}
                initialThemeKey={pvcThemeKey}
                onClose={() => setPvcPreviewMemberId(null)}
                onUpdateMemberPhoto={handleUpdateMemberPhoto}
                onThemeChange={setPvcThemeKey}
              />
            );
          })()}
        </div>
      )}

      {/* MODULE 4: CIRCULATION / ISSUE-RETURN */}
      {activeTab === 'circulation' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <form onSubmit={handleIssueBook} className="bg-white border border-[#E5E0D8] rounded-xl p-5 space-y-3">
              <h2 className="text-base font-bold text-[#1E3A8A] flex items-center gap-2">
                <ScanBarcode className="w-4 h-4" />
                <span>{t('Issue Book (Barcode / Accession)', 'पुस्तक जारी करें (Issue Book)')}</span>
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className={labelCls}>{t('Book Barcode / Acc No. *', 'पुस्तक बारकोड / परिग्रहण सं. *')}</label>
                  <input
                    value={issueBarcode}
                    onChange={(e) => setIssueBarcode(e.target.value)}
                    placeholder="ACC-2026-0001"
                    list="lib-available-books"
                    className={inputCls}
                    required
                  />
                  <datalist id="lib-available-books">
                    {books
                      .filter((b) => b.status === 'Available')
                      .map((b) => (
                        <option key={b.id} value={b.accessionNo}>
                          {b.title} ({b.section})
                        </option>
                      ))}
                  </datalist>
                </div>
                <div>
                  <label className={labelCls}>{t('Member Card ID *', 'सदस्य आईडी *')}</label>
                  <input
                    value={issueMemberCode}
                    onChange={(e) => setIssueMemberCode(e.target.value)}
                    placeholder="STU-..."
                    list="lib-active-members"
                    className={inputCls}
                    required
                  />
                  <datalist id="lib-active-members">
                    {members
                      .filter((m) => m.status === 'Active' || m.status === 'Promoted')
                      .map((m) => (
                        <option key={m.id} value={m.memberCode}>
                          {m.name} ({m.className})
                        </option>
                      ))}
                  </datalist>
                </div>
                <div>
                  <label className={labelCls}>{t('Loan Period (Days)', 'वापसी अवधि (दिन)')}</label>
                  <input
                    type="number"
                    min={1}
                    max={365}
                    value={issueDays}
                    onChange={(e) => setIssueDays(e.target.value)}
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className={labelCls}>{t('Overdue Fine / Day (₹)', 'प्रतिदिन विलंब शुल्क (₹)')}</label>
                  <input
                    type="number"
                    min={0}
                    step="0.5"
                    value={finePerDay}
                    onChange={(e) => setFinePerDay(e.target.value)}
                    className={inputCls}
                  />
                </div>
              </div>
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#1E3A8A] rounded-lg hover:bg-[#172554]"
              >
                <Repeat className="w-3.5 h-3.5" />
                <span>{t('Issue Book Now', 'पुस्तक जारी करें')}</span>
              </button>
            </form>

            <form onSubmit={handleReturnByScan} className="bg-white border border-[#E5E0D8] rounded-xl p-5 space-y-3 flex flex-col justify-between">
              <div className="space-y-2">
                <h2 className="text-base font-bold text-[#15803D] flex items-center gap-2">
                  <ScanBarcode className="w-4 h-4" />
                  <span>{t('Quick Return via Barcode Scan', 'बारकोड स्कैन से तुरंत वापसी (Return)')}</span>
                </h2>
                <p className="text-xs text-[#57534E]">
                  {t(
                    'Scan or enter the Accession Number and press Enter to instantly return the book and auto-calculate overdue fine.',
                    'परिग्रहण संख्या स्कैन या टाइप करके Enter दबाएँ — विलंब शुल्क स्वतः कैलकुलेट होगा।'
                  )}
                </p>
                <input
                  value={returnScan}
                  onChange={(e) => setReturnScan(e.target.value)}
                  placeholder="ACC-2026-0001"
                  className={inputCls}
                />
              </div>
              <button
                type="submit"
                className="self-start inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#15803D] rounded-lg hover:bg-[#166534]"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>{t('Scan & Return Book', 'स्कैन करें व वापस जमा करें')}</span>
              </button>
            </form>
          </div>

          <div className="bg-white border border-[#E5E0D8] rounded-xl p-5 space-y-3">
            <h3 className="text-sm font-bold text-[#1C1917]">
              {t('Currently Issued Books', 'वर्तमान में जारी पुस्तकें')} ({activeIssues.length})
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full text-xs border-collapse">
                <thead className="bg-[#F5F0E6]">
                  <tr>
                    <th className="p-2 border border-[#E5E0D8] text-left">Acc No.</th>
                    <th className="p-2 border border-[#E5E0D8] text-left">{t('Book', 'पुस्तक')}</th>
                    <th className="p-2 border border-[#E5E0D8] text-left">{t('Member', 'सदस्य')}</th>
                    <th className="p-2 border border-[#E5E0D8] text-left">{t('Issue / Due', 'जारी / देय')}</th>
                    <th className="p-2 border border-[#E5E0D8] text-left">{t('Overdue Fine', 'विलंब शुल्क')}</th>
                    <th className="p-2 border border-[#E5E0D8] text-center">{t('Actions', 'कार्य')}</th>
                  </tr>
                </thead>
                <tbody>
                  {activeIssues.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="p-5 text-center text-[#78716C]">
                        {t('No books currently issued.', 'अभी कोई पुस्तक जारी नहीं है।')}
                      </td>
                    </tr>
                  ) : (
                    activeIssues.map((c) => {
                      const over = calcOverdueDays(c.dueDate);
                      const estFine = over * (c.finePerDay || 2);
                      return (
                        <tr key={c.id} className="hover:bg-[#FBF9F5]">
                          <td className="p-2 border border-[#E5E0D8] font-mono font-bold">{c.accessionNo}</td>
                          <td className="p-2 border border-[#E5E0D8] font-semibold">{c.bookTitle}</td>
                          <td className="p-2 border border-[#E5E0D8]">
                            {c.memberName} ({c.className})
                          </td>
                          <td className="p-2 border border-[#E5E0D8]">
                            {c.issueDate} → <strong>{c.dueDate}</strong>
                          </td>
                          <td className="p-2 border border-[#E5E0D8]">
                            {over > 0 ? (
                              <span className="text-[#B91C1C] font-bold">
                                {over}d · ₹{estFine.toFixed(2)}
                              </span>
                            ) : (
                              <span className="text-[#15803D]">On time</span>
                            )}
                          </td>
                          <td className="p-2 border border-[#E5E0D8] text-center">
                            <div className="inline-flex flex-wrap justify-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => handleReturnBook(c)}
                                className="px-2 py-1 rounded bg-[#15803D] text-white text-[11px] font-semibold"
                              >
                                Return
                              </button>
                              <button
                                type="button"
                                onClick={() => handleRenewBook(c)}
                                className="inline-flex items-center gap-0.5 px-2 py-1 rounded bg-[#1E3A8A] text-white text-[11px] font-semibold"
                              >
                                <RefreshCw className="w-3 h-3" />
                                <span>Renew</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => handleMarkLost(c)}
                                className="px-2 py-1 rounded bg-[#B91C1C] text-white text-[11px] font-semibold"
                              >
                                Lost
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* MODULE 5: BOOK BANK & REFERENCE */}
      {activeTab === 'bookbank' && (
        <BookBankReferencePanel
          books={books}
          setBooks={setBooks}
          members={members}
          circulations={circulations}
          setCirculations={setCirculations}
          issuedByName={loggedInLibrarian.fullName}
          onNotify={notify}
        />
      )}

      {/* MODULE 6: PERIODICALS / MAGAZINES */}
      {activeTab === 'periodicals' && (
        <PeriodicalsPanel
          periodicals={periodicals}
          setPeriodicals={setPeriodicals}
          onNotify={notify}
        />
      )}

      {/* MODULE 7: STOCK VERIFICATION / AUDIT */}
      {activeTab === 'audit' && (
        <StockAuditPanel
          books={books}
          setBooks={setBooks}
          audits={audits}
          setAudits={setAudits}
          auditorName={loggedInLibrarian.fullName}
          onNotify={notify}
        />
      )}

      {/* MODULE 8: NO-DUES / CLEARANCE CERTIFICATE */}
      {activeTab === 'nodues' && (
        <NoDuesCertificatePanel
          settings={settings}
          members={members}
          circulations={circulations}
          setCirculations={setCirculations}
          librarianName={loggedInLibrarian.fullName}
          onNotify={notify}
        />
      )}

      {/* MODULE 9: REPORTS & REGISTERS */}
      {activeTab === 'reports' && (
        <ReportsRegistersPanel
          settings={settings}
          books={books}
          circulations={circulations}
        />
      )}
    </section>
  );
};

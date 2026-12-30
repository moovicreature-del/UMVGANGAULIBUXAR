import React, { useState, useCallback, useEffect, useMemo } from 'react';
import {
  AlertTriangle,
  Award,
  Camera,
  CheckCircle2,
  Cloud,
  CreditCard,
  Edit3,
  GraduationCap,
  ImagePlus,
  KeyRound,
  Library,
  Printer,
  RefreshCw,
  SlidersHorizontal,
  UserCheck,
  WifiOff,
  X,
} from 'lucide-react';
import { ApprovalStatus, PortalSection } from './types';
import { resolveApprovalStatus, useSchoolData } from './hooks/useVidyalayaDataStore9';
import { LanguageProvider, useLanguage } from './contexts/LanguageContext';
import { useOnlineStatus } from './hooks/usePWAInstall';
import { ErrorBoundary } from './components/ErrorBoundary';
import { SchoolHeader } from './components/SchoolHeader6';
import { HomeSection } from './components/VidyalayaHomeSection11';
import { StaffPortalSection } from './components/StaffPortalSection2';
import { AdmissionAndIdSection } from './components/SchoolAdmissionIdPortal8';
import { ExamAndMarksheetSection } from './components/ExamMarksheetPortal7';
import { SyllabusAndNoticeSection } from './components/SyllabusAndNoticeSection2';
import { TimingsAndHolidaySection } from './components/TimingsHolidayPortal2';
import { AppreciationCertificatePortal } from './components/AppreciationCertificatePortal9';
import { DownloadPrintCenter } from './components/DownloadPrintCenter7';
import { MotivationalQuotesPortal } from './components/MotivationalQuotesPortal';
import { TdsFormPortal } from './components/TdsFormPortal';
import { AssetsDeclarationPortal } from './components/AssetsDeclarationPortal';
import { EShikshakoshPortal } from './components/EShikshakoshPortal';
import { SchoolLibraryPortal } from './components/SchoolLibraryPortal';
import { GsGkPortal } from './components/GsGkPortal';
import { useLibraryStore } from './hooks/useLibraryStore';
import { useClassActivation } from './hooks/useClassActivation';
import { SchoolFooter } from './components/SchoolFooter8';
import { LogoManagerModal, LogoManagerTab } from './components/LogoManagerModal';
import { StaffIcardLogoContext } from './context/StaffIcardLogoContext';
import { AdminAuthModal } from './components/AdminAuthModal';
import {
  AdminCmsTab,
  AdminControlCenter,
  ApprovalCategoryFilter,
  ApprovalStatusFilter,
} from './components/AdminControlCenter8';
import {
  PendingApprovalCategory,
  PendingApprovalNotificationItem,
} from './components/PendingApprovalBell';
import { MobileDownloadGateModal } from './components/MobileDownloadGateModal';
import {
  PendingApprovalModal,
  PendingApprovalPayload,
} from './components/PendingApprovalModal';
import { WebsiteDownloadModal } from './components/WebsiteDownloadModal';
import { WebsiteShareModal } from './components/WebsiteShareModal';
import { ShareLandingPage } from './components/ShareLandingPage';
import {
  DEFAULT_BEO_STAMP_SIGNATURE_URL,
  DEFAULT_PRINCIPAL_SIGNATURE_URL,
  DEFAULT_PRINCIPAL_STAMP_URL,
} from './data/vidyalayaData2';
import {
  resolveClassTeacherSignatureUrl,
  resolvePrincipalSignatureUrl,
  resolvePrincipalStampUrl,
} from './components/PrincipalSignStampBlock';
import { preloadDarkenedInks } from './utils/inkDarkener';

interface PendingDownloadRequest {
  title: string;
  isApprovedByAdmin: boolean;
  approvalStatus?: ApprovalStatus;
  onApproved: () => void;
}

function SchoolPortalContent() {
  const { t } = useLanguage();
  const isOnline = useOnlineStatus();
  const [activeSection, setActiveSection] = useState<PortalSection>('home');
  const [showLogoModal, setShowLogoModal] = useState(false);
  const [logoModalTab, setLogoModalTab] = useState<LogoManagerTab>('school');
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [showControlCenter, setShowControlCenter] = useState(false);
  const [controlCenterTab, setControlCenterTab] = useState<AdminCmsTab>('approvals-mobiles');
  const [approvalCategoryPreset, setApprovalCategoryPreset] =
    useState<ApprovalCategoryFilter>('all');
  const [approvalStatusPreset, setApprovalStatusPreset] =
    useState<ApprovalStatusFilter>('all');
  const [downloadGate, setDownloadGate] = useState<PendingDownloadRequest | null>(null);
  const [pendingPopup, setPendingPopup] = useState<PendingApprovalPayload | null>(null);
  const [showDownloadWebsite, setShowDownloadWebsite] = useState(false);
  const [showShareWebsite, setShowShareWebsite] = useState(false);
  const [gmpQuotaExceeded, setGmpQuotaExceeded] = useState(false);
  const [isShareRoute, setIsShareRoute] = useState(() => {
    if (typeof window === 'undefined') return false;
    return window.location.pathname.replace(/\/+$/, '') === '/share';
  });

  useEffect(() => {
    const syncRoute = () => {
      setIsShareRoute(window.location.pathname.replace(/\/+$/, '') === '/share');
    };
    window.addEventListener('popstate', syncRoute);
    return () => window.removeEventListener('popstate', syncRoute);
  }, []);

  const openHomeFromShare = useCallback(() => {
    if (typeof window !== 'undefined' && window.location.pathname !== '/') {
      window.history.pushState({}, '', '/');
    }
    setIsShareRoute(false);
    setActiveSection('home');
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  useEffect(() => {
    const onQuotaExceeded = () => setGmpQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', onQuotaExceeded);
    return () => window.removeEventListener('gmp-quota-exceeded', onQuotaExceeded);
  }, []);

  const {
    user,
    adminSessionId,
    isAdmin,
    hasFirestoreAdmin,
    pendingCloudCount,
    lastCloudSyncAt,
    authErrorInfo,
    clearAuthErrorInfo,
    loginWithGoogle,
    syncAllToCloud,
    refreshFromCloud,
    exportPortalSnapshot,
    importAndSyncPortalSnapshot,
    claimAdminCredentials,
    loginWithAdminCredentials,
    resetAdminCredentials,
    logout,
    loggedInStaff,
    loginStaff,
    claimStaffFirstTimePassword,
    logoutStaff,
    cloudNotice,
    setCloudNotice,
    settings,
    staffList,
    admissions,
    examSchedules,
    marksheets,
    notices,
    holidays,
    syllabusList,
    occasions,
    leadershipList,
    leadershipReady,
    schoolLogos,
    staffIcardLogos,
    activeLogoUrl,
    activeStaffIcardLogoUrl,
    defaultStaffIcardLogoDeleted,
    certificates,
    registeredMobiles,
    verifiedDownloadUser,
    verifyMobileForDownload,
    clearVerifiedDownloadUser,
    saveRegisteredMobile,
    deleteRegisteredMobile,
    registerStaffMember,
    submitStaffCardRequest,
    updateStaffMember,
    assignClassTeacher,
    setStaffLoginPassword,
    setStaffApprovalStatus,
    deleteStaffMember,
    submitAdmission,
    submitStudentCardRequest,
    updateAdmission,
    approveAdmission,
    setAdmissionApprovalStatus,
    deleteAdmission,
    addOccasionPhoto,
    updateOccasionPhoto,
    deleteOccasionPhoto,
    addNotice,
    updateNotice,
    deleteNotice,
    addHoliday,
    updateHoliday,
    deleteHoliday,
    updateSchoolTimings,
    addSyllabus,
    deleteSyllabus,
    addExamSchedule,
    setExamApprovalStatus,
    deleteExamSchedule,
    saveMarksheet,
    togglePublishMarksheet,
    setMarksheetApprovalStatus,
    deleteMarksheet,
    saveCertificate,
    setCertificateApprovalStatus,
    deleteCertificate,
    saveLeadershipProfile,
    deleteLeadershipProfile,
    uploadSchoolLogo,
    activateSchoolLogo,
    deleteSchoolLogo,
    deleteDefaultStaffIcardLogo,
  } = useSchoolData();

  const libraryStore = useLibraryStore(isAdmin);
  const classActivation = useClassActivation(isAdmin);

  const pendingLibrarianCount = useMemo(
    () => libraryStore.accounts.filter((a) => a.status === 'Pending').length,
    [libraryStore.accounts]
  );

  // Only approved students belonging to Admin-activated classes are LIVE on the portal
  const liveAdmissions = useMemo(
    () =>
      admissions.filter((a) => {
        const st = resolveApprovalStatus(
          a.approvalStatus || a.status,
          a.downloadApproved ?? a.status === 'Approved'
        );
        return st === 'Approved' && classActivation.isClassActive(a.className);
      }),
    [admissions, classActivation.isClassActive]
  );

  const pendingClassStudentsCount = useMemo(
    () =>
      admissions.filter(
        (a) =>
          resolveApprovalStatus(
            a.approvalStatus || a.status,
            a.downloadApproved ?? a.status === 'Approved'
          ) === 'Pending'
      ).length,
    [admissions]
  );

  useEffect(() => {
    preloadDarkenedInks([
      { src: DEFAULT_PRINCIPAL_SIGNATURE_URL, mode: 'signature' },
      { src: DEFAULT_PRINCIPAL_STAMP_URL, mode: 'stamp' },
      { src: DEFAULT_BEO_STAMP_SIGNATURE_URL, mode: 'combined' },
      { src: resolvePrincipalSignatureUrl(settings), mode: 'signature' },
      { src: resolvePrincipalStampUrl(settings), mode: 'stamp' },
      { src: resolveClassTeacherSignatureUrl(settings), mode: 'signature' },
    ]);
  }, [
    settings.principalSignatureUrl,
    settings.principalStampUrl,
    settings.classTeacherSignatureUrl,
  ]);

  const requestGuardedDownload = useCallback(
    (
      documentTitle: string,
      isApprovedByAdmin: boolean,
      onApproved: () => void,
      approvalStatus?: ApprovalStatus
    ) => {
      if (isAdmin) {
        onApproved();
        return;
      }

      if (!isApprovedByAdmin) {
        setDownloadGate({
          title: documentTitle,
          isApprovedByAdmin: false,
          approvalStatus,
          onApproved,
        });
        return;
      }

      if (verifiedDownloadUser) {
        onApproved();
        return;
      }

      setDownloadGate({
        title: documentTitle,
        isApprovedByAdmin: true,
        approvalStatus: approvalStatus || 'Approved',
        onApproved,
      });
    },
    [isAdmin, verifiedDownloadUser]
  );

  const openControlCenterAt = (tab: AdminCmsTab) => {
    setControlCenterTab(tab);
    setApprovalCategoryPreset('all');
    setApprovalStatusPreset('all');
    setShowControlCenter(true);
  };

  const openApprovalsFromBell = useCallback(
    (category?: PendingApprovalCategory | 'all') => {
      setControlCenterTab('approvals-mobiles');
      setApprovalCategoryPreset(category || 'all');
      setApprovalStatusPreset('Pending');
      setShowControlCenter(true);
    },
    []
  );

  const pendingApprovalItems = useMemo<PendingApprovalNotificationItem[]>(() => {
    const staffPending: PendingApprovalNotificationItem[] = staffList
      .filter((s) => resolveApprovalStatus(s.approvalStatus, s.downloadApproved ?? true) === 'Pending')
      .map((s) => ({
        key: `stf-${s.id}`,
        id: s.id,
        category: 'staff-id',
        categoryLabelEn: 'Staff / Principal I-Card',
        categoryLabelHi: 'स्टाफ / प्राचार्य आई-कार्ड',
        title: s.nameHi ? `${s.name} (${s.nameHi})` : s.name,
        subtitle: `${s.staffCode} · ${s.designation}${s.teacherType ? ` · ${s.teacherType}` : ''}`,
        mobile: s.mobileForIdCard,
        sectionTarget: 'admission-id',
        onQuickApprove: isAdmin ? () => setStaffApprovalStatus(s.id, 'Approved') : undefined,
      }));

    const admissionPending: PendingApprovalNotificationItem[] = admissions
      .filter(
        (a) =>
          resolveApprovalStatus(
            a.approvalStatus || a.status,
            a.downloadApproved ?? a.status === 'Approved'
          ) === 'Pending'
      )
      .map((a) => ({
        key: `adm-${a.id}`,
        id: a.id,
        category: 'admission-student-id',
        categoryLabelEn: 'Admission / Student I-Card',
        categoryLabelHi: 'नामांकन / छात्र आई-कार्ड',
        title: a.studentName,
        subtitle: `${a.admissionNo} · ${a.className}${a.rollNo ? ` · Roll ${a.rollNo}` : ''} · S/o ${a.fatherName}`,
        mobile: a.phone,
        sectionTarget: 'admission-id',
        onQuickApprove: isAdmin ? () => setAdmissionApprovalStatus(a.id, 'Approved') : undefined,
      }));

    const certPending: PendingApprovalNotificationItem[] = certificates
      .filter((c) => resolveApprovalStatus(c.approvalStatus, c.downloadApproved ?? true) === 'Pending')
      .map((c) => ({
        key: `cert-${c.id}`,
        id: c.id,
        category: 'certificate',
        categoryLabelEn: 'Appreciation Certificate',
        categoryLabelHi: 'प्रशंसा प्रमाण-पत्र',
        title: c.recipientName,
        subtitle: `${c.certificateNo} · ${c.recipientRole} · ${c.awardTitle}`,
        mobile: c.mobile,
        sectionTarget: 'certificates',
        onQuickApprove: isAdmin ? () => setCertificateApprovalStatus(c.id, 'Approved') : undefined,
      }));

    const marksheetPending: PendingApprovalNotificationItem[] = marksheets
      .filter(
        (m) =>
          resolveApprovalStatus(m.approvalStatus, m.downloadApproved ?? m.isPublished) === 'Pending'
      )
      .map((m) => ({
        key: `ms-${m.id}`,
        id: m.id,
        category: 'marksheet',
        categoryLabelEn: 'Marksheet',
        categoryLabelHi: 'अंकपत्र (Marksheet)',
        title: `${m.studentName} (Roll ${m.rollNo})`,
        subtitle: `${m.className} · ${m.examName} · ${m.percentage}%`,
        mobile: m.mobile,
        sectionTarget: 'exam-marksheet',
        onQuickApprove: isAdmin ? () => setMarksheetApprovalStatus(m.id, 'Approved') : undefined,
      }));

    const examPending: PendingApprovalNotificationItem[] = examSchedules
      .filter((e) => resolveApprovalStatus(e.approvalStatus, e.downloadApproved ?? true) === 'Pending')
      .map((e) => ({
        key: `exam-${e.id}`,
        id: e.id,
        category: 'exam-schedule',
        categoryLabelEn: 'Exam Schedule',
        categoryLabelHi: 'परीक्षा कार्यक्रम',
        title: e.title,
        subtitle: `${e.examType} · ${e.className} · ${e.session}`,
        sectionTarget: 'exam-marksheet',
        onQuickApprove: isAdmin ? () => setExamApprovalStatus(e.id, 'Approved') : undefined,
      }));

    return [
      ...staffPending,
      ...admissionPending,
      ...certPending,
      ...marksheetPending,
      ...examPending,
    ];
  }, [
    staffList,
    admissions,
    certificates,
    marksheets,
    examSchedules,
    isAdmin,
    setStaffApprovalStatus,
    setAdmissionApprovalStatus,
    setCertificateApprovalStatus,
    setMarksheetApprovalStatus,
    setExamApprovalStatus,
  ]);

  if (isShareRoute) {
    return (
      <ShareLandingPage
        settings={settings}
        logoUrl={activeLogoUrl}
        onOpenWebsite={openHomeFromShare}
      />
    );
  }

  return (
    <StaffIcardLogoContext.Provider value={activeStaffIcardLogoUrl}>
      <div className="min-h-screen flex flex-col bg-[#FBF9F5] text-[#1C1917]">
      {gmpQuotaExceeded && (
        <div className="no-print bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm">
          <span>
            Google Maps Platform quota reached. If you are the app owner, visit{' '}
            <a
              href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
              target="_blank"
              rel="noopener noreferrer"
              className="underline font-semibold text-amber-950 hover:text-amber-800"
            >
              maps developer site
            </a>{' '}
            for instructions to update your account.
          </span>
        </div>
      )}
      <SchoolHeader
        activeSection={activeSection}
        onNavigate={setActiveSection}
        user={user}
        adminSessionId={adminSessionId}
        isAdmin={isAdmin}
        loggedInStaff={loggedInStaff}
        pendingApprovalItems={pendingApprovalItems}
        onOpenApprovalsFromBell={openApprovalsFromBell}
        onLogin={() => setShowAuthModal(true)}
        onLogout={logout}
        onOpenDownloadWebsite={() => setShowDownloadWebsite(true)}
        onOpenShareWebsite={() => setShowShareWebsite(true)}
      />

      {!isOnline && (
        <div className="no-print bg-[#FEF3C7] border-b border-[#FDE68A] text-[#92400E] text-xs px-4 py-1.5">
          <div className="max-w-7xl mx-auto flex items-center gap-2 font-medium">
            <WifiOff className="w-3.5 h-3.5 shrink-0" />
            <span>
              {t(
                'Offline Mode — Cached school portal data is currently displayed.',
                'ऑफ़लाइन मोड — अभी कैश्ड विद्यालय पोर्टल डेटा दिखाया जा रहा है।'
              )}
            </span>
          </div>
        </div>
      )}

      {isAdmin && (
        <div className="no-print bg-[#FFFBEB] border-b border-[#FDE68A] text-[#92400E] text-xs px-4 py-2">
          <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="font-semibold">
                {t(
                  `Admin Full Control (${adminSessionId || user?.email}) · विद्यालय पूर्ण प्रशासन नियंत्रण`,
                  `एडमिन पूर्ण प्रशासन नियंत्रण (${adminSessionId || user?.email})`
                )}
              </span>
              {hasFirestoreAdmin ? (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#DCFCE7] border border-[#86EFAC] text-[#166534] text-[11px] font-semibold">
                  <Cloud className="w-3 h-3" />
                  <span>{t('Cloud Auto-Sync Active (AI Studio · Vercel · App)', 'क्लाउड ऑटो-सिंक सक्रिय')}</span>
                </span>
              ) : (
                <button
                  type="button"
                  onClick={() => loginWithGoogle()}
                  className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded bg-[#1E3A8A] text-white text-[11px] font-semibold hover:bg-[#172554] transition-colors"
                >
                  <Cloud className="w-3 h-3" />
                  <span>
                    {t(
                      'Connect Google Cloud Sync (सभी जगह सिंक करें)',
                      'Google Cloud Sync चालू करें (सभी जगह सिंक)'
                    )}
                  </span>
                </button>
              )}
              {pendingCloudCount > 0 && (
                <button
                  type="button"
                  onClick={() => openControlCenterAt('cloud-sync')}
                  className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded bg-[#DC2626] text-white text-[11px] font-bold hover:bg-[#B91C1C] transition-colors"
                >
                  <span>{`${pendingCloudCount} Unsynced · सिंक बाकी`}</span>
                </button>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => openControlCenterAt('cloud-sync')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#0369A1] rounded-lg hover:bg-[#075985] transition-colors"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>{t('All-Link Cloud Sync', 'सभी लिंक क्लाउड सिंक')}</span>
              </button>
              <button
                type="button"
                onClick={() => openControlCenterAt('approvals-mobiles')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#15803D] rounded-lg hover:bg-[#166534] transition-colors"
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
                <span>{t('Admin Control Center', 'एडमिन कंट्रोल सेंटर')}</span>
              </button>
              <button
                type="button"
                onClick={() => openControlCenterAt('bulk-icards')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#1E3A8A] rounded-lg hover:bg-[#172554] transition-colors"
              >
                <CreditCard className="w-3.5 h-3.5" />
                <span>{t('Bulk I-Cards Download', 'थोक आई-कार्ड डाउनलोड')}</span>
              </button>
              <button
                type="button"
                onClick={() => openControlCenterAt('staff')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#0F766E] rounded-lg hover:bg-[#115E59] transition-colors"
              >
                <UserCheck className="w-3.5 h-3.5" />
                <span>{t('Assign Class Teacher (कक्षाध्यापक)', 'कक्षाध्यापक (Class Teacher) नियुक्ति')}</span>
              </button>
              <button
                type="button"
                onClick={() => openControlCenterAt('librarians')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#6D28D9] rounded-lg hover:bg-[#5B21B6] transition-colors"
              >
                <Library className="w-3.5 h-3.5" />
                <span>
                  {t(
                    pendingLibrarianCount > 0
                      ? `Librarian IDs (${pendingLibrarianCount} Pending)`
                      : 'Librarian IDs',
                    pendingLibrarianCount > 0
                      ? `लाइब्रेरियन आईडी (${pendingLibrarianCount} लंबित)`
                      : 'लाइब्रेरियन आईडी'
                  )}
                </span>
              </button>
              <button
                type="button"
                onClick={() => openControlCenterAt('class-activation')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#0E7490] rounded-lg hover:bg-[#155E75] transition-colors"
              >
                <GraduationCap className="w-3.5 h-3.5" />
                <span>
                  {t(
                    pendingClassStudentsCount > 0
                      ? `Class Data Live/Off (${pendingClassStudentsCount} Pending)`
                      : 'Class Data Live/Off',
                    pendingClassStudentsCount > 0
                      ? `कक्षा-वार छात्र लाइव/बंद (${pendingClassStudentsCount} लंबित)`
                      : 'कक्षा-वार छात्र लाइव/बंद'
                  )}
                </span>
              </button>
              <button
                type="button"
                onClick={() => openControlCenterAt('credentials-reset')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#9F1239] rounded-lg hover:bg-[#881337] transition-colors"
              >
                <KeyRound className="w-3.5 h-3.5" />
                <span>{t('Reset IDs & Passwords', 'ID/Password रीसेट')}</span>
              </button>
              <button
                type="button"
                onClick={() => openControlCenterAt('signatures')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#B45309] rounded-lg hover:bg-[#92400E] transition-colors"
              >
                <Edit3 className="w-3.5 h-3.5" />
                <span>{t('Signatures & Stamp', 'हस्ताक्षर व मुहर')}</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveSection('download-print')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#1C1917] rounded-lg hover:bg-[#292524] transition-colors"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>{t('Download & Print', 'डाउनलोड व प्रिंट')}</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveSection('certificates')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#9A3412] rounded-lg hover:bg-[#7C2D12] transition-colors"
              >
                <Award className="w-3.5 h-3.5" />
                <span>{t('Issue Certificate', 'प्रमाण-पत्र जारी करें')}</span>
              </button>
              <button
                type="button"
                onClick={() => openControlCenterAt('occasions')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#7C3AED] rounded-lg hover:bg-[#6D28D9] transition-colors"
              >
                <Camera className="w-3.5 h-3.5" />
                <span>{t('Gallery (Upload / Delete)', 'फोटो गैलरी (अपलोड व डिलीट)')}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setLogoModalTab('staff-icard');
                  setShowLogoModal(true);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#9A3412] rounded-lg hover:bg-[#7C2D12] transition-colors"
              >
                <CreditCard className="w-3.5 h-3.5" />
                <span>{t('Staff I-Card Logo', 'स्टाफ I-Card लोगो (डिलीट/अपलोड)')}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setLogoModalTab('school');
                  setShowLogoModal(true);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#1E3A8A] rounded-lg hover:bg-[#172554] transition-colors"
              >
                <ImagePlus className="w-3.5 h-3.5" />
                <span>{t('Manage School Logo', 'विद्यालय लोगो प्रबंधन')}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {loggedInStaff && (
        <div className="no-print bg-[#F0FDF4] border-b border-[#BBF7D0] text-[#166534] text-xs px-4 py-2">
          <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-3">
            <span className="inline-flex items-center gap-1.5 font-semibold">
              <UserCheck className="w-3.5 h-3.5" />
              <span>
                {t('Staff Logged In', 'स्टाफ लॉगिन')}: {loggedInStaff.name} ({loggedInStaff.staffCode})
                {loggedInStaff.isClassTeacher && loggedInStaff.assignedClass
                  ? ` · ${t('Class Teacher (कक्षाध्यापक)', 'कक्षाध्यापक (Class Teacher)')} (${loggedInStaff.assignedClass})`
                  : ''}
              </span>
            </span>
            <div className="flex items-center gap-3">
              {activeSection !== 'staff-portal' && (
                <button
                  type="button"
                  onClick={() => setActiveSection('staff-portal')}
                  className="font-semibold underline hover:text-[#14532D]"
                >
                  {t('Open Staff / Class Teacher Portal', 'स्टाफ / कक्षाध्यापक (Class Teacher) पोर्टल खोलें')}
                </button>
              )}
              <button
                type="button"
                onClick={logoutStaff}
                className="font-semibold text-[#B91C1C] hover:underline"
              >
                {t('Staff Logout', 'स्टाफ लॉग आउट')}
              </button>
            </div>
          </div>
        </div>
      )}

      {!isAdmin && verifiedDownloadUser && (
        <div className="no-print bg-[#EFF6FF] border-b border-[#BFDBFE] text-[#1E3A8A] text-xs px-4 py-2">
          <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-3">
            <span className="inline-flex items-center gap-1.5 font-medium">
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>
                {t('Registered Download Session', 'पंजीकृत डाउनलोड सत्र')}:{' '}
                {verifiedDownloadUser.fullName} (
                <span className="font-mono-tabular">{verifiedDownloadUser.mobile}</span>)
              </span>
            </span>
            <button
              type="button"
              onClick={clearVerifiedDownloadUser}
              className="font-semibold underline hover:text-[#172554]"
            >
              {t('Switch Registered Mobile', 'पंजीकृत मोबाइल बदलें')}
            </button>
          </div>
        </div>
      )}

      {authErrorInfo && (
        <div className="no-print bg-[#FEF2F2] border-b border-[#FECACA] text-[#991B1B] text-xs px-4 py-2.5">
          <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-start gap-2 font-medium">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-[#DC2626]" />
              <span>{authErrorInfo.message}</span>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {isAdmin && (
                <button
                  type="button"
                  onClick={() => openControlCenterAt('cloud-sync')}
                  className="px-2.5 py-1 rounded bg-[#991B1B] text-white font-semibold hover:bg-[#7F1D1D]"
                >
                  Open Cloud Sync Help
                </button>
              )}
              <button
                type="button"
                onClick={clearAuthErrorInfo}
                aria-label="Dismiss auth warning"
                className="p-0.5 hover:bg-[#FEE2E2] rounded"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      )}

      {cloudNotice && (
        <div className="no-print bg-[#EFF6FF] border-b border-[#BFDBFE] text-[#1E3A8A] text-xs px-4 py-2.5">
          <div className="max-w-7xl mx-auto flex items-center justify-between gap-4">
            <span className="font-medium">{cloudNotice}</span>
            <div className="flex items-center gap-3 shrink-0">
              {!isAdmin && (
                <button
                  onClick={() => setShowAuthModal(true)}
                  className="font-semibold underline hover:text-[#172554]"
                >
                  {t('Admin Login', 'एडमिन लॉगिन')}
                </button>
              )}
              <button
                onClick={() => setCloudNotice('')}
                aria-label="Dismiss notice"
                className="p-0.5 hover:bg-[#DBEAFE] rounded"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="flex-1">
        {activeSection === 'home' && (
          <HomeSection
            settings={settings}
            logoUrl={activeLogoUrl}
            staffList={staffList}
            admissions={isAdmin ? admissions : liveAdmissions}
            certificates={certificates}
            marksheets={marksheets}
            libraryMembers={libraryStore.members}
            occasions={occasions}
            leadershipList={leadershipList}
            leadershipReady={leadershipReady}
            notices={notices}
            holidays={holidays}
            loggedInStaff={loggedInStaff}
            isAdmin={isAdmin}
            onNavigate={setActiveSection}
            onVerifyMobile={verifyMobileForDownload}
            onOpenGalleryManager={() => openControlCenterAt('occasions')}
            onDeleteOccasion={deleteOccasionPhoto}
          />
        )}

        {activeSection === 'staff-portal' && (
          <StaffPortalSection
            settings={settings}
            logoUrl={activeLogoUrl}
            staffList={staffList}
            admissions={isAdmin ? admissions : liveAdmissions}
            marksheets={marksheets}
            loggedInStaff={loggedInStaff}
            onLoginStaff={loginStaff}
            onClaimStaffPassword={claimStaffFirstTimePassword}
            onLogoutStaff={logoutStaff}
            onSubmitAdmission={submitAdmission}
            onSubmitStudentCardRequest={submitStudentCardRequest}
            onSaveMarksheet={saveMarksheet}
            onTogglePublishMarksheet={togglePublishMarksheet}
            onTriggerPendingPopup={setPendingPopup}
          />
        )}

        {activeSection === 'admission-id' && (
          <AdmissionAndIdSection
            settings={settings}
            logoUrl={activeLogoUrl}
            admissions={isAdmin ? admissions : liveAdmissions}
            staffList={staffList}
            isAdmin={isAdmin}
            verifiedMobile={verifiedDownloadUser?.mobile || ''}
            onSubmitAdmission={submitAdmission}
            onSubmitStudentCardRequest={submitStudentCardRequest}
            onSubmitStaffCardRequest={submitStaffCardRequest}
            onUpdateAdmission={updateAdmission}
            onUpdateStaff={updateStaffMember}
            onApproveAdmission={approveAdmission}
            onSetAdmissionApproval={setAdmissionApprovalStatus}
            onDeleteAdmission={deleteAdmission}
            onSetStaffApproval={setStaffApprovalStatus}
            onDeleteStaff={deleteStaffMember}
            onTriggerPendingPopup={setPendingPopup}
            onRequestDownload={requestGuardedDownload}
          />
        )}

        {activeSection === 'exam-marksheet' && (
          <ExamAndMarksheetSection
            settings={settings}
            logoUrl={activeLogoUrl}
            examSchedules={examSchedules}
            marksheets={marksheets}
            isAdmin={isAdmin}
            verifiedMobile={verifiedDownloadUser?.mobile || ''}
            onSaveMarksheet={saveMarksheet}
            onTogglePublishMarksheet={togglePublishMarksheet}
            onSetMarksheetApproval={setMarksheetApprovalStatus}
            onDeleteMarksheet={deleteMarksheet}
            onAddExamSchedule={addExamSchedule}
            onSetExamApproval={setExamApprovalStatus}
            onDeleteExamSchedule={deleteExamSchedule}
            onTriggerPendingPopup={setPendingPopup}
            onRequestDownload={requestGuardedDownload}
          />
        )}

        {activeSection === 'motivational-quotes' && (
          <MotivationalQuotesPortal settings={settings} logoUrl={activeLogoUrl} />
        )}

        {activeSection === 'download-print' && (
          <DownloadPrintCenter
            settings={settings}
            logoUrl={activeLogoUrl}
            admissions={isAdmin ? admissions : liveAdmissions}
            staffList={staffList}
            marksheets={marksheets}
            certificates={certificates}
            examSchedules={examSchedules}
            isAdmin={isAdmin}
            verifiedMobile={verifiedDownloadUser?.mobile || ''}
            onNavigate={setActiveSection}
            onOpenSignaturesManager={() => openControlCenterAt('signatures')}
            onSaveCertificate={saveCertificate}
            onSaveMarksheet={saveMarksheet}
            onSubmitAdmission={submitAdmission}
            onSubmitStudentCardRequest={submitStudentCardRequest}
            onSubmitStaffCardRequest={submitStaffCardRequest}
            onUpdateAdmission={updateAdmission}
            onUpdateStaff={updateStaffMember}
            onTriggerPendingPopup={setPendingPopup}
            onRequestDownload={requestGuardedDownload}
          />
        )}

        {activeSection === 'syllabus-notice' && (
          <SyllabusAndNoticeSection
            syllabusList={syllabusList}
            notices={notices}
            isAdmin={isAdmin}
            onAddSyllabus={addSyllabus}
            onDeleteSyllabus={deleteSyllabus}
            onAddNotice={addNotice}
            onUpdateNotice={updateNotice}
            onDeleteNotice={deleteNotice}
          />
        )}

        {activeSection === 'timings-holiday' && (
          <TimingsAndHolidaySection
            settings={settings}
            logoUrl={activeLogoUrl}
            holidays={holidays}
            isAdmin={isAdmin}
            onUpdateTimings={updateSchoolTimings}
            onAddHoliday={addHoliday}
            onUpdateHoliday={updateHoliday}
            onDeleteHoliday={deleteHoliday}
          />
        )}

        {activeSection === 'certificates' && (
          <AppreciationCertificatePortal
            settings={settings}
            logoUrl={activeLogoUrl}
            admissions={isAdmin ? admissions : liveAdmissions}
            staffList={staffList}
            certificates={certificates}
            isAdmin={isAdmin}
            verifiedMobile={verifiedDownloadUser?.mobile || ''}
            onSaveCertificate={saveCertificate}
            onSetCertificateApproval={setCertificateApprovalStatus}
            onDeleteCertificate={deleteCertificate}
            onTriggerPendingPopup={setPendingPopup}
            onRequestDownload={requestGuardedDownload}
          />
        )}

        {activeSection === 'tds-form' && (
          <TdsFormPortal
            onBackToHome={() => {
              setActiveSection('home');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
          />
        )}

        {activeSection === 'assets-declaration' && (
          <AssetsDeclarationPortal
            onBackToHome={() => {
              setActiveSection('home');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
          />
        )}

        {activeSection === 'e-shikshakosh' && (
          <EShikshakoshPortal
            settings={settings}
            admissions={admissions}
            liveAdmissions={liveAdmissions}
            activeClasses={classActivation.activeClasses}
            isClassActive={classActivation.isClassActive}
            isAdmin={isAdmin}
            onSubmitAdmission={submitAdmission}
            onNavigate={setActiveSection}
            onBackToHome={() => {
              setActiveSection('home');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
          />
        )}

        {activeSection === 'school-library' && (
          <SchoolLibraryPortal
            settings={settings}
            logoUrl={activeLogoUrl}
            admissions={liveAdmissions}
            staffList={staffList}
            isAdmin={isAdmin}
            adminLabel={adminSessionId || user?.email || 'Principal / Admin'}
            loggedInLibrarian={libraryStore.loggedInLibrarian}
            onLoginLibrarian={libraryStore.loginLibrarian}
            onRegisterLibrarian={libraryStore.registerLibrarian}
            onLoginAsAdminOverride={libraryStore.loginAsAdminOverride}
            onLogoutLibrarian={libraryStore.logoutLibrarian}
            books={libraryStore.books}
            setBooks={libraryStore.setBooks}
            members={libraryStore.members}
            setMembers={libraryStore.setMembers}
            circulations={libraryStore.circulations}
            setCirculations={libraryStore.setCirculations}
            periodicals={libraryStore.periodicals}
            setPeriodicals={libraryStore.setPeriodicals}
            audits={libraryStore.audits}
            setAudits={libraryStore.setAudits}
            onBackToHome={() => {
              setActiveSection('home');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            onOpenGsGk={() => {
              setActiveSection('gs-gk');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
          />
        )}

        {activeSection === 'gs-gk' && (
          <GsGkPortal
            isAdmin={isAdmin}
            onBackToHome={() => {
              setActiveSection('home');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            onOpenLibrary={() => {
              setActiveSection('school-library');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
          />
        )}
      </div>

      <SchoolFooter
        settings={settings}
        logoUrl={activeLogoUrl}
        onNavigate={setActiveSection}
        onOpenDownloadWebsite={() => setShowDownloadWebsite(true)}
        onOpenShareWebsite={() => setShowShareWebsite(true)}
      />

      <LogoManagerModal
        isOpen={showLogoModal}
        onClose={() => setShowLogoModal(false)}
        initialTab={logoModalTab}
        activeLogoUrl={activeLogoUrl}
        schoolLogos={schoolLogos}
        activeStaffIcardLogoUrl={activeStaffIcardLogoUrl}
        staffIcardLogos={staffIcardLogos}
        defaultStaffIcardLogoDeleted={defaultStaffIcardLogoDeleted}
        isAdmin={isAdmin}
        onUploadLogo={uploadSchoolLogo}
        onActivateLogo={activateSchoolLogo}
        onDeleteLogo={deleteSchoolLogo}
        onDeleteDefaultStaffIcardLogo={deleteDefaultStaffIcardLogo}
      />

      <AdminAuthModal
        isOpen={showAuthModal}
        onClose={() => setShowAuthModal(false)}
        onClaimAdmin={claimAdminCredentials}
        onLoginAdmin={loginWithAdminCredentials}
        onGoogleLogin={loginWithGoogle}
      />

      <AdminControlCenter
        isOpen={showControlCenter}
        onClose={() => setShowControlCenter(false)}
        initialTab={controlCenterTab}
        initialApprovalCategoryFilter={approvalCategoryPreset}
        initialApprovalStatusFilter={approvalStatusPreset}
        adminSessionId={adminSessionId}
        hasFirestoreAdmin={hasFirestoreAdmin}
        adminGoogleEmail={user?.email || null}
        pendingCloudCount={pendingCloudCount}
        lastCloudSyncAt={lastCloudSyncAt}
        authErrorInfo={authErrorInfo}
        onGoogleLogin={loginWithGoogle}
        onSyncAllToCloud={syncAllToCloud}
        onRefreshFromCloud={refreshFromCloud}
        onExportSnapshot={exportPortalSnapshot}
        onImportSnapshot={importAndSyncPortalSnapshot}
        settings={settings}
        logoUrl={activeLogoUrl}
        staffList={staffList}
        leadershipList={leadershipList}
        admissions={admissions}
        occasions={occasions}
        notices={notices}
        holidays={holidays}
        syllabusList={syllabusList}
        examSchedules={examSchedules}
        marksheets={marksheets}
        certificates={certificates}
        registeredMobiles={registeredMobiles}
        onOpenLogoManager={(tab = 'school') => {
          setLogoModalTab(tab);
          setShowLogoModal(true);
        }}
        onNavigate={setActiveSection}
        onSaveRegisteredMobile={saveRegisteredMobile}
        onDeleteRegisteredMobile={deleteRegisteredMobile}
        onRegisterStaff={registerStaffMember}
        onUpdateStaff={updateStaffMember}
        onAssignClassTeacher={assignClassTeacher}
        onSetStaffPassword={setStaffLoginPassword}
        onSetStaffApproval={setStaffApprovalStatus}
        onDeleteStaff={deleteStaffMember}
        onSaveLeader={saveLeadershipProfile}
        onDeleteLeader={deleteLeadershipProfile}
        onSubmitAdmission={submitAdmission}
        onUpdateAdmission={updateAdmission}
        onSetAdmissionApproval={setAdmissionApprovalStatus}
        onDeleteAdmission={deleteAdmission}
        onAddOccasion={addOccasionPhoto}
        onUpdateOccasion={updateOccasionPhoto}
        onDeleteOccasion={deleteOccasionPhoto}
        onAddNotice={addNotice}
        onUpdateNotice={updateNotice}
        onDeleteNotice={deleteNotice}
        onAddHoliday={addHoliday}
        onUpdateHoliday={updateHoliday}
        onDeleteHoliday={deleteHoliday}
        onUpdateSettings={updateSchoolTimings}
        onDeleteSyllabus={deleteSyllabus}
        onSetExamApproval={setExamApprovalStatus}
        onDeleteExamSchedule={deleteExamSchedule}
        onTogglePublishMarksheet={togglePublishMarksheet}
        onSetMarksheetApproval={setMarksheetApprovalStatus}
        onDeleteMarksheet={deleteMarksheet}
        onSetCertificateApproval={setCertificateApprovalStatus}
        onDeleteCertificate={deleteCertificate}
        librarianAccounts={libraryStore.accounts}
        onUpdateLibrarianStatus={libraryStore.updateLibrarianStatus}
        onDeleteLibrarianAccount={libraryStore.deleteLibrarianAccount}
        activeClasses={classActivation.activeClasses}
        isClassActive={classActivation.isClassActive}
        onSetClassActive={classActivation.setClassActive}
        onSetManyClassesActive={classActivation.setManyClassesActive}
        onResetAdminCredentials={resetAdminCredentials}
        onResetLibrarianCredentials={libraryStore.resetLibrarianCredentials}
      />

      <MobileDownloadGateModal
        isOpen={Boolean(downloadGate)}
        documentTitle={downloadGate?.title || ''}
        isApprovedByAdmin={Boolean(downloadGate?.isApprovedByAdmin)}
        approvalStatus={downloadGate?.approvalStatus}
        onClose={() => setDownloadGate(null)}
        onVerifyMobile={verifyMobileForDownload}
        onApprovedDownload={() => downloadGate?.onApproved()}
      />

      <PendingApprovalModal
        payload={pendingPopup}
        onClose={() => setPendingPopup(null)}
      />

      <WebsiteDownloadModal
        isOpen={showDownloadWebsite}
        onClose={() => setShowDownloadWebsite(false)}
        settings={settings}
      />

      <WebsiteShareModal
        isOpen={showShareWebsite}
        onClose={() => setShowShareWebsite(false)}
        settings={settings}
        logoUrl={activeLogoUrl}
      />
      </div>
    </StaffIcardLogoContext.Provider>
  );
}

export default function SchoolPortalRoot() {
  return (
    <ErrorBoundary>
      <LanguageProvider>
        <SchoolPortalContent />
      </LanguageProvider>
    </ErrorBoundary>
  );
}

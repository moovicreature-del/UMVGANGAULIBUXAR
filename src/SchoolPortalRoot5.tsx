import React, { useState, useCallback } from 'react';
import { Award, CheckCircle2, ImagePlus, SlidersHorizontal, X } from 'lucide-react';
import { PortalSection } from './types';
import { useSchoolData } from './hooks/useVidyalayaDataStore2';
import { ErrorBoundary } from './components/ErrorBoundary';
import { SchoolHeader } from './components/SchoolHeader2';
import { HomeSection } from './components/VidyalayaHomeSection4';
import { AdmissionAndIdSection } from './components/SchoolAdmissionIdPortal2';
import { ExamAndMarksheetSection } from './components/ExamMarksheetPortal2';
import { SyllabusAndNoticeSection } from './components/SyllabusAndNoticeSection2';
import { TimingsAndHolidaySection } from './components/TimingsHolidayPortal2';
import { AppreciationCertificatePortal } from './components/AppreciationCertificatePortal4';
import { SchoolFooter } from './components/SchoolFooter3';
import { LogoManagerModal } from './components/LogoManagerModal';
import { AdminAuthModal } from './components/AdminAuthModal';
import { AdminControlCenter } from './components/AdminControlCenter';
import { MobileDownloadGateModal } from './components/MobileDownloadGateModal';

interface PendingDownloadRequest {
  title: string;
  isApprovedByAdmin: boolean;
  onApproved: () => void;
}

function SchoolPortalContent() {
  const [activeSection, setActiveSection] = useState<PortalSection>('home');
  const [showLogoModal, setShowLogoModal] = useState(false);
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [showControlCenter, setShowControlCenter] = useState(false);
  const [downloadGate, setDownloadGate] = useState<PendingDownloadRequest | null>(null);

  const {
    user,
    adminSessionId,
    isAdmin,
    loginWithGoogle,
    claimAdminCredentials,
    loginWithAdminCredentials,
    logout,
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
    schoolLogos,
    activeLogoUrl,
    certificates,
    registeredMobiles,
    verifiedDownloadUser,
    verifyMobileForDownload,
    clearVerifiedDownloadUser,
    saveRegisteredMobile,
    deleteRegisteredMobile,
    registerStaffMember,
    updateStaffMember,
    toggleStaffDownloadApproval,
    deleteStaffMember,
    submitAdmission,
    updateAdmission,
    approveAdmission,
    toggleAdmissionDownloadApproval,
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
    toggleExamDownloadApproval,
    deleteExamSchedule,
    saveMarksheet,
    togglePublishMarksheet,
    toggleMarksheetDownloadApproval,
    deleteMarksheet,
    saveCertificate,
    toggleCertificateDownloadApproval,
    deleteCertificate,
    saveLeadershipProfile,
    deleteLeadershipProfile,
    uploadSchoolLogo,
    activateSchoolLogo,
    deleteSchoolLogo,
  } = useSchoolData();

  const requestGuardedDownload = useCallback(
    (documentTitle: string, isApprovedByAdmin: boolean, onApproved: () => void) => {
      if (isAdmin) {
        onApproved();
        return;
      }

      if (!isApprovedByAdmin) {
        setDownloadGate({
          title: documentTitle,
          isApprovedByAdmin: false,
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
        onApproved,
      });
    },
    [isAdmin, verifiedDownloadUser]
  );

  return (
    <div className="min-h-screen flex flex-col bg-[#FBF9F5] text-[#1C1917]">
      <SchoolHeader
        activeSection={activeSection}
        onNavigate={setActiveSection}
        user={user}
        adminSessionId={adminSessionId}
        isAdmin={isAdmin}
        onLogin={() => setShowAuthModal(true)}
        onLogout={logout}
      />

      {isAdmin && (
        <div className="no-print bg-[#FFFBEB] border-b border-[#FDE68A] text-[#92400E] text-xs px-4 py-2">
          <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-3">
            <span className="font-semibold">
              Admin Full Control ({adminSessionId || user?.email}) · विद्यालय पूर्ण प्रशासन नियंत्रण
            </span>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setShowControlCenter(true)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#15803D] rounded-lg hover:bg-[#166534] transition-colors"
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
                <span>Admin Control Center (Edit / Delete / Approve)</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveSection('certificates')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#9A3412] rounded-lg hover:bg-[#7C2D12] transition-colors"
              >
                <Award className="w-3.5 h-3.5" />
                <span>Issue Certificate</span>
              </button>
              <button
                type="button"
                onClick={() => setShowLogoModal(true)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#1E3A8A] rounded-lg hover:bg-[#172554] transition-colors"
              >
                <ImagePlus className="w-3.5 h-3.5" />
                <span>Manage School Logo</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {!isAdmin && verifiedDownloadUser && (
        <div className="no-print bg-[#F0FDF4] border-b border-[#BBF7D0] text-[#166534] text-xs px-4 py-2">
          <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-3">
            <span className="inline-flex items-center gap-1.5 font-medium">
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>
                Registered Download Session: {verifiedDownloadUser.fullName} (
                <span className="font-mono-tabular">{verifiedDownloadUser.mobile}</span>)
              </span>
            </span>
            <button
              type="button"
              onClick={clearVerifiedDownloadUser}
              className="font-semibold underline hover:text-[#14532D]"
            >
              Switch Registered Mobile
            </button>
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
                  Admin Login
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
            occasions={occasions}
            leadershipList={leadershipList}
            notices={notices}
            holidays={holidays}
            isAdmin={isAdmin}
            onNavigate={setActiveSection}
            onOpenLogoManager={() => setShowLogoModal(true)}
            onRegisterStaff={registerStaffMember}
            onUpdateStaff={updateStaffMember}
            onDeleteStaff={deleteStaffMember}
            onAddOccasion={addOccasionPhoto}
            onUpdateOccasion={updateOccasionPhoto}
            onDeleteOccasion={deleteOccasionPhoto}
            onSaveLeader={saveLeadershipProfile}
            onDeleteLeader={deleteLeadershipProfile}
          />
        )}

        {activeSection === 'admission-id' && (
          <AdmissionAndIdSection
            settings={settings}
            logoUrl={activeLogoUrl}
            admissions={admissions}
            staffList={staffList}
            isAdmin={isAdmin}
            onSubmitAdmission={submitAdmission}
            onApproveAdmission={approveAdmission}
            onToggleAdmissionApproval={toggleAdmissionDownloadApproval}
            onDeleteAdmission={deleteAdmission}
            onToggleStaffApproval={toggleStaffDownloadApproval}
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
            onSaveMarksheet={saveMarksheet}
            onTogglePublishMarksheet={togglePublishMarksheet}
            onToggleMarksheetApproval={toggleMarksheetDownloadApproval}
            onDeleteMarksheet={deleteMarksheet}
            onAddExamSchedule={addExamSchedule}
            onToggleExamApproval={toggleExamDownloadApproval}
            onDeleteExamSchedule={deleteExamSchedule}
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
            admissions={admissions}
            staffList={staffList}
            certificates={certificates}
            isAdmin={isAdmin}
            onSaveCertificate={saveCertificate}
            onToggleCertificateApproval={toggleCertificateDownloadApproval}
            onDeleteCertificate={deleteCertificate}
            onRequestDownload={requestGuardedDownload}
          />
        )}
      </div>

      <SchoolFooter
        settings={settings}
        logoUrl={activeLogoUrl}
        onNavigate={setActiveSection}
      />

      <LogoManagerModal
        isOpen={showLogoModal}
        onClose={() => setShowLogoModal(false)}
        activeLogoUrl={activeLogoUrl}
        schoolLogos={schoolLogos}
        isAdmin={isAdmin}
        onUploadLogo={uploadSchoolLogo}
        onActivateLogo={activateSchoolLogo}
        onDeleteLogo={deleteSchoolLogo}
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
        adminSessionId={adminSessionId}
        settings={settings}
        staffList={staffList}
        admissions={admissions}
        occasions={occasions}
        notices={notices}
        holidays={holidays}
        syllabusList={syllabusList}
        examSchedules={examSchedules}
        marksheets={marksheets}
        certificates={certificates}
        registeredMobiles={registeredMobiles}
        onOpenLogoManager={() => setShowLogoModal(true)}
        onNavigate={setActiveSection}
        onSaveRegisteredMobile={saveRegisteredMobile}
        onDeleteRegisteredMobile={deleteRegisteredMobile}
        onRegisterStaff={registerStaffMember}
        onUpdateStaff={updateStaffMember}
        onToggleStaffApproval={toggleStaffDownloadApproval}
        onDeleteStaff={deleteStaffMember}
        onSubmitAdmission={submitAdmission}
        onUpdateAdmission={updateAdmission}
        onToggleAdmissionApproval={toggleAdmissionDownloadApproval}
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
        onToggleExamApproval={toggleExamDownloadApproval}
        onDeleteExamSchedule={deleteExamSchedule}
        onTogglePublishMarksheet={togglePublishMarksheet}
        onToggleMarksheetApproval={toggleMarksheetDownloadApproval}
        onDeleteMarksheet={deleteMarksheet}
        onToggleCertificateApproval={toggleCertificateDownloadApproval}
        onDeleteCertificate={deleteCertificate}
      />

      <MobileDownloadGateModal
        isOpen={Boolean(downloadGate)}
        documentTitle={downloadGate?.title || ''}
        isApprovedByAdmin={Boolean(downloadGate?.isApprovedByAdmin)}
        onClose={() => setDownloadGate(null)}
        onVerifyMobile={verifyMobileForDownload}
        onApprovedDownload={() => downloadGate?.onApproved()}
      />
    </div>
  );
}

export default function SchoolPortalRoot() {
  return (
    <ErrorBoundary>
      <SchoolPortalContent />
    </ErrorBoundary>
  );
}

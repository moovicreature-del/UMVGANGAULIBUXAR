import React, { useRef, useState } from 'react';
import {
  Ban,
  CheckCircle2,
  Clock,
  RotateCcw,
  Save,
  Trash2,
  Upload,
  UserCheck,
} from 'lucide-react';
import {
  AdmissionRecord,
  AppreciationCertificate,
  ApprovalStatus,
  CertificateRecipientRole,
  CertificateThemeStyle,
  SchoolSettings,
  StaffMember,
} from '../types';
import { CERTIFICATE_ROLE_PRESETS } from '../data/certificateDefaults2';
import { compressImageFile } from '../utils/imageCompress';
import {
  formatFlexibleDateInputDdMmYyyy,
  isValidMobile10,
  isValidOptionalEmail,
  isValidOptionalMobile,
  normalizeMobileDigits,
} from '../utils/formValidation';
import {
  SaveApprovalOptions,
  resolveApprovalStatus,
} from '../hooks/useVidyalayaDataStore9';
import {
  CERT_ROLE_OPTIONS,
  CERT_THEME_CONFIG,
  CertificateLandscapeSheet,
} from './CertificateLandscapeSheet3';
import { PendingApprovalPayload } from './PendingApprovalModal';
import { DocumentExportButtons } from './DocumentExportButtons';
import { downloadElementAsJpg, downloadElementAsPdf } from '../utils/documentExport';
import { SubmitFingerTap } from './SubmitFingerTap';
import { useLanguage } from '../contexts/LanguageContext';
import { ProtectedDocumentFrame } from './ProtectedDocumentFrame';

interface AppreciationCertificatePortalProps {
  settings: SchoolSettings;
  logoUrl: string;
  admissions: AdmissionRecord[];
  staffList: StaffMember[];
  certificates: AppreciationCertificate[];
  isAdmin: boolean;
  verifiedMobile?: string;
  onSaveCertificate: (
    cert: Omit<AppreciationCertificate, 'id'> & { id?: string },
    options?: SaveApprovalOptions
  ) => Promise<{ savedToCloud: boolean; certificate: AppreciationCertificate } | unknown>;
  onSetCertificateApproval: (id: string, nextStatus: ApprovalStatus) => Promise<unknown>;
  onDeleteCertificate: (id: string) => Promise<unknown>;
  onTriggerPendingPopup: (payload: PendingApprovalPayload) => void;
  onRequestDownload: (
    documentTitle: string,
    isApprovedByAdmin: boolean,
    onApproved: () => void,
    approvalStatus?: ApprovalStatus
  ) => void;
}

function renderCertStatusPill(status: ApprovalStatus) {
  if (status === 'Approved') {
    return (
      <span className="px-2.5 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1 border whitespace-nowrap bg-[#F0FDF4] text-[#15803D] border-[#BBF7D0]">
        <CheckCircle2 className="w-3.5 h-3.5" />
        <span>Admin Approved</span>
      </span>
    );
  }
  if (status === 'Rejected') {
    return (
      <span className="px-2.5 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1 border whitespace-nowrap bg-[#FEF2F2] text-[#B91C1C] border-[#FECACA]">
        <Ban className="w-3.5 h-3.5" />
        <span>Rejected by Admin</span>
      </span>
    );
  }
  return (
    <span className="px-2.5 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1 border whitespace-nowrap bg-[#FFFBEB] text-[#B45309] border-[#FDE68A]">
      <Clock className="w-3.5 h-3.5" />
      <span>Pending for Admin Approval</span>
    </span>
  );
}

export const AppreciationCertificatePortal: React.FC<AppreciationCertificatePortalProps> = ({
  settings,
  logoUrl,
  admissions,
  staffList,
  certificates,
  isAdmin,
  verifiedMobile = '',
  onSaveCertificate,
  onSetCertificateApproval,
  onDeleteCertificate,
  onTriggerPendingPopup,
  onRequestDownload,
}) => {
  const { t } = useLanguage();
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

  const [draft, setDraft] = useState<Omit<AppreciationCertificate, 'id'> & { id?: string }>(() =>
    createBlankCertDraft('Student')
  );

  const [quickPickVal, setQuickPickVal] = useState<string>('manual');
  const [showPhotoOnCert, setShowPhotoOnCert] = useState(false);
  const [roleFilter, setRoleFilter] = useState<'All' | CertificateRecipientRole>('All');
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');
  const [saveSuccess, setSaveSuccess] = useState('');
  const certSheetRef = useRef<HTMLDivElement>(null);

  const cleanVerifiedMobile = normalizeMobileDigits(verifiedMobile);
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

  const liveSavedCert = draft.id ? certificates.find((c) => c.id === draft.id) : undefined;
  const draftApprovalStatus: ApprovalStatus = liveSavedCert
    ? resolveApprovalStatus(liveSavedCert.approvalStatus, liveSavedCert.downloadApproved ?? true)
    : resolveApprovalStatus(draft.approvalStatus, draft.downloadApproved ?? false);
  const isDraftApproved = draftApprovalStatus === 'Approved';

  const handleRoleSwitch = (nextRole: CertificateRecipientRole) => {
    const preset = CERTIFICATE_ROLE_PRESETS[nextRole];
    setQuickPickVal('manual');
    setFormError('');
    setShowPhotoOnCert(false);
    setDraft((prev) => ({
      ...prev,
      id: undefined,
      recipientRole: nextRole,
      recipientName: '',
      recipientNameHi: '',
      designationOrClass: preset.defaultDesignationOrClass,
      awardTitle: preset.awardTitle,
      awardTitleHi: preset.awardTitleHi,
      citation: preset.citation,
      occasion: preset.occasion,
      themeStyle: preset.recommendedTheme,
      photoDataUrl: '',
      signatoryLeftLabel: preset.signatoryLeftLabel,
      signatoryRightLabel: preset.signatoryRightLabel,
      downloadApproved: false,
      approvalStatus: 'Pending',
      mobile: '',
      alternateMobile: '',
      email: '',
    }));
  };

  const handleEnableManualEntry = () => {
    setQuickPickVal('manual');
    setFormError('');
    const preset = CERTIFICATE_ROLE_PRESETS[draft.recipientRole];
    setDraft((prev) => ({
      ...prev,
      id: undefined,
      recipientName: '',
      recipientNameHi: '',
      designationOrClass: preset.defaultDesignationOrClass,
      photoDataUrl: '',
      downloadApproved: false,
      approvalStatus: 'Pending',
      mobile: '',
      alternateMobile: '',
      email: '',
    }));
    setShowPhotoOnCert(false);
  };

  const handleQuickPickStudent = (admId: string) => {
    setQuickPickVal(admId);
    setFormError('');
    if (admId === 'manual') {
      handleEnableManualEntry();
      return;
    }
    const found = admissions.find((a) => a.id === admId);
    if (!found) return;
    setDraft((prev) => ({
      ...prev,
      recipientName: found.studentName,
      recipientNameHi: '',
      designationOrClass: `${found.className}${
        found.stream && found.stream !== 'General' ? ` (${found.stream})` : ''
      } · Roll No. ${found.rollNo || found.admissionNo}`,
      photoDataUrl: found.photoDataUrl || prev.photoDataUrl,
      mobile: found.phone || '',
      alternateMobile: found.alternatePhone || '',
      email: found.email || '',
    }));
    if (found.photoDataUrl) setShowPhotoOnCert(true);
  };

  const handleQuickPickStaff = (staffId: string) => {
    setQuickPickVal(staffId);
    setFormError('');
    if (staffId === 'manual') {
      handleEnableManualEntry();
      return;
    }
    const found = staffList.find((s) => s.id === staffId);
    if (!found) return;
    setDraft((prev) => ({
      ...prev,
      recipientName: found.name,
      recipientNameHi: found.nameHi || '',
      designationOrClass: `${found.designation} · ${found.subject}`,
      photoDataUrl: found.photoDataUrl || prev.photoDataUrl,
      mobile: found.mobileForIdCard || '',
      alternateMobile: found.alternateMobile || '',
      email: found.email || '',
    }));
    if (found.photoDataUrl) setShowPhotoOnCert(true);
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const input = e.currentTarget;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    try {
      const compressed = await compressImageFile(file, 360, 360, 0.8);
      setDraft((prev) => ({ ...prev, photoDataUrl: compressed }));
      setShowPhotoOnCert(true);
    } catch {
      setFormError('Unable to process selected photo.');
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    if (!draft.recipientName.trim() || !draft.citation.trim()) {
      setFormError('Recipient Name and Citation are required.');
      return;
    }
    if (!isValidMobile10(draft.mobile)) {
      setFormError('Please enter a valid 10-digit mandatory Mobile Number.');
      return;
    }
    if (!isValidOptionalMobile(draft.alternateMobile)) {
      setFormError('Alternate Mobile Number must be 10 digits (or leave blank).');
      return;
    }
    if (!isValidOptionalEmail(draft.email)) {
      setFormError('Please enter a valid Email ID (or leave blank).');
      return;
    }
    setSaving(true);
    setSaveSuccess('');
    try {
      const submittedRole = draft.recipientRole;
      const submittedName = draft.recipientName.trim();
      const submittedRef = draft.certificateNo;
      const submittedMob = draft.mobile.trim();
      const submittedAward = draft.awardTitle;

      const res = (await onSaveCertificate(draft, { forcePending: true })) as
        | { certificate?: AppreciationCertificate }
        | undefined;
      const savedCert = res?.certificate;
      onTriggerPendingPopup({
        docType: 'Appreciation Certificate (प्रशंसा प्रमाण-पत्र)',
        applicantName: savedCert?.recipientName || submittedName,
        referenceNo: savedCert?.certificateNo || submittedRef,
        mobile: savedCert?.mobile || submittedMob,
        extraNote: `Category: ${submittedRole} · ${submittedAward}`,
      });
      setQuickPickVal('manual');
      setShowPhotoOnCert(false);
      setDraft(createBlankCertDraft(submittedRole, certificates.length + 1));
      setSaveSuccess(
        'Certificate submitted for Admin approval. Form has been reset for privacy.'
      );
      setTimeout(() => setSaveSuccess(''), 6000);
    } catch {
      setFormError('Could not save Appreciation Certificate. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const handleLoadFromArchive = (cert: AppreciationCertificate) => {
    setFormError('');
    setDraft({
      ...cert,
      mobile: cert.mobile || '',
      alternateMobile: cert.alternateMobile || '',
      email: cert.email || '',
    });
    setShowPhotoOnCert(Boolean(cert.photoDataUrl));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const filteredArchive = certificates.filter((c) => {
    if (roleFilter !== 'All' && c.recipientRole !== roleFilter) return false;
    if (isAdmin) return true;
    const st = resolveApprovalStatus(c.approvalStatus, c.downloadApproved ?? true);
    if (st !== 'Approved') return false;
    if (c.id.startsWith('cert-')) return true;
    return (
      Boolean(cleanVerifiedMobile) &&
      (normalizeMobileDigits(c.mobile) === cleanVerifiedMobile ||
        normalizeMobileDigits(c.alternateMobile) === cleanVerifiedMobile)
    );
  });

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-8">
      {/* Page Title & Action Header */}
      <div className="no-print flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-[#E5E0D8] pb-5">
        <div className="space-y-1">
          <p className="text-xs uppercase tracking-widest text-[#9A3412] font-semibold">
            {t(
              'A4 Landscape Honours Studio · 3D राजकीय मुहर प्रशंसा प्रमाण-पत्र',
              'A4 लैंडस्केप सम्मान स्टूडियो · 3D राजकीय मुहर प्रशंसा प्रमाण-पत्र'
            )}
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#1C1917]">
            {t(
              'Appreciation Certificate (Landscape A4 Format)',
              'प्रशंसा प्रमाण-पत्र (A4 लैंडस्केप प्रारूप)'
            )}
          </h1>
          <p className="text-sm text-[#57534E]">
            {t(
              'Horizontal ceremonial certificate with raised 3D Government Official Seal & Class Teacher / Principal signatures & stamp for Student, Principal, Teacher & Clerk.',
              'छात्र, प्रधानाध्यापक, शिक्षक व लिपिक हेतु 3D राजकीय मुहर, कक्षाध्यापक (Class Teacher)/प्रधानाध्यापक हस्ताक्षर व विद्यालय मुहर युक्त प्रशंसा प्रमाण-पत्र।'
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {renderCertStatusPill(draftApprovalStatus)}
          <button
            type="button"
            onClick={() => handleRoleSwitch(draft.recipientRole)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#44403C] bg-white border border-[#D6CEBE] rounded-lg hover:bg-[#F5F0E6] whitespace-nowrap"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>{t('Reset Template', 'टेम्पलेट रीसेट करें')}</span>
          </button>
          <DocumentExportButtons
            locked={!isDraftApproved}
            onDownloadJpg={() =>
              onRequestDownload(
                `Appreciation Certificate (JPG) — ${draft.recipientName || 'Certificate'}`,
                isDraftApproved,
                () =>
                  downloadElementAsJpg(
                    certSheetRef.current,
                    `certificate-${draft.certificateNo || 'umvg'}-${draft.recipientName || 'honour'}`
                  ),
                draftApprovalStatus
              )
            }
            onDownloadPdf={() =>
              onRequestDownload(
                `Appreciation Certificate (PDF) — ${draft.recipientName || 'Certificate'}`,
                isDraftApproved,
                () =>
                  downloadElementAsPdf(
                    certSheetRef.current,
                    `certificate-${draft.certificateNo || 'umvg'}-${draft.recipientName || 'honour'}`
                  ),
                draftApprovalStatus
              )
            }
            onPrint={() =>
              onRequestDownload(
                `Appreciation Certificate — ${draft.recipientName || 'Certificate'}`,
                isDraftApproved,
                () => window.print(),
                draftApprovalStatus
              )
            }
          />
        </div>
      </div>

      {/* Quick Role & Theme Bar Above Landscape Sheet */}
      <div className="no-print bg-white border border-[#E5E0D8] rounded-xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-bold uppercase tracking-wider text-[#9A3412] mr-1">
            Category:
          </span>
          <div className="inline-flex flex-wrap gap-1 p-1 bg-[#F2EDE4] rounded-lg border border-[#E5E0D8]">
            {CERT_ROLE_OPTIONS.map((opt) => {
              const active = draft.recipientRole === opt.role;
              return (
                <button
                  key={opt.role}
                  type="button"
                  onClick={() => handleRoleSwitch(opt.role)}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-white text-[#1E3A8A] shadow-xs'
                      : 'text-[#57534E] hover:text-[#1C1917]'
                  }`}
                >
                  {opt.label} ({opt.labelHi})
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-bold uppercase tracking-wider text-[#9A3412] mr-1">
            Theme:
          </span>
          {(Object.keys(CERT_THEME_CONFIG) as CertificateThemeStyle[]).map((key) => {
            const t = CERT_THEME_CONFIG[key];
            const active = draft.themeStyle === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => setDraft({ ...draft, themeStyle: key })}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-semibold transition-colors whitespace-nowrap ${
                  active
                    ? 'border-[#1E3A8A] bg-[#EFF6FF]/70 text-[#1E3A8A]'
                    : 'border-[#E5E0D8] bg-[#FBF9F5] text-[#44403C] hover:border-[#A8A29E]'
                }`}
              >
                <span
                  className="w-3 h-3 rounded-full shrink-0 border border-black/15"
                  style={{ backgroundColor: t.outerFrame }}
                />
                <span>{t.name}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* FULL-STAGE A4 LANDSCAPE CERTIFICATE PREVIEW */}
      <div className="space-y-3">
        <ProtectedDocumentFrame
          isApproved={isDraftApproved}
          isAdmin={isAdmin}
          approvalStatus={draftApprovalStatus}
          documentLabel="Appreciation Certificate (प्रशंसा प्रमाण-पत्र)"
          referenceText={
            draft.recipientName ? `${draft.certificateNo} · ${draft.recipientName}` : draft.certificateNo
          }
        >
          <CertificateLandscapeSheet
            cert={draft}
            settings={settings}
            logoUrl={logoUrl}
            showPhoto={showPhotoOnCert}
            sheetRef={certSheetRef}
          />
        </ProtectedDocumentFrame>

        <p className="no-print text-xs text-[#57534E] text-center">
          Formatted in true A4 Landscape (297mm × 210mm) with 3D raised Bihar Govt. Official Seal,
          Class Teacher Signature (Left) &amp; Principal Signature over School Stamp (Right). Admin
          approval and registered mobile verification are required before downloading JPG/PDF.
        </p>
      </div>

      {/* CERTIFICATE EDITOR CONSOLE */}
      <form
        autoComplete="off"
        onSubmit={handleSave}
        className="no-print bg-white border border-[#E5E0D8] rounded-xl p-5 sm:p-6 space-y-5"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[#E5E0D8]">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-[#9A3412]">
              Customize Certificate Details (प्रमाण-पत्र विवरण संपादन)
            </p>
            <h2 className="font-display text-lg font-bold text-[#1C1917]">
              Recipient &amp; Citation Fields (Manual Entry Allowed)
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="flex items-center gap-2">
              <UserCheck className="w-4 h-4 text-[#1E3A8A]" />
              {draft.recipientRole === 'Student' ? (
                <select
                  value={quickPickVal}
                  onChange={(e) => handleQuickPickStudent(e.target.value)}
                  className="px-3 py-2 text-xs border border-[#D6CEBE] rounded-lg bg-white"
                >
                  <option value="">Auto-Fill from Admission Registry...</option>
                  <option value="manual">-- Manual Name Entry (स्वयं नाम लिखें) --</option>
                  {selectableAdmissions.map((adm) => (
                    <option key={adm.id} value={adm.id}>
                      {adm.studentName} ({adm.className} · {adm.admissionNo})
                    </option>
                  ))}
                </select>
              ) : (
                <select
                  value={quickPickVal}
                  onChange={(e) => handleQuickPickStaff(e.target.value)}
                  className="px-3 py-2 text-xs border border-[#D6CEBE] rounded-lg bg-white"
                >
                  <option value="">Auto-Fill from School Staff...</option>
                  <option value="manual">-- Manual Name Entry (स्वयं नाम लिखें) --</option>
                  {selectableStaff.map((st) => (
                    <option key={st.id} value={st.id}>
                      {st.name} — {st.designation}
                    </option>
                  ))}
                </select>
              )}
            </div>
            <button
              type="button"
              onClick={handleEnableManualEntry}
              className="px-3 py-2 text-xs font-semibold text-[#9A3412] bg-[#FFF7ED] border border-[#FED7AA] rounded-lg hover:bg-[#FFEDD5] whitespace-nowrap"
            >
              Manual Name Entry
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-semibold text-[#44403C] mb-1">
              Certificate No. *
            </label>
            <input
              type="text"
              required
              value={draft.certificateNo}
              onChange={(e) => setDraft({ ...draft, certificateNo: e.target.value })}
              className="w-full px-3 py-2 text-xs border border-[#D6CEBE] rounded-lg font-mono-tabular"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#44403C] mb-1">
              Issue Date (DD/MM/YYYY) *
            </label>
            <input
              type="text"
              required
              placeholder="DD/MM/YYYY"
              value={draft.issueDate}
              onChange={(e) =>
                setDraft({
                  ...draft,
                  issueDate: formatFlexibleDateInputDdMmYyyy(e.target.value, draft.issueDate),
                })
              }
              className="w-full px-3 py-2 text-xs border border-[#D6CEBE] rounded-lg font-mono-tabular"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#44403C] mb-1">Session (सत्र)</label>
            <input
              type="text"
              value={draft.session || ''}
              onChange={(e) => setDraft({ ...draft, session: e.target.value })}
              className="w-full px-3 py-2 text-xs border border-[#D6CEBE] rounded-lg font-mono-tabular"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#44403C] mb-1">
              Recipient Name (Manual Entry) *
            </label>
            <input
              type="text"
              required
              value={draft.recipientName}
              onChange={(e) => setDraft({ ...draft, recipientName: e.target.value })}
              placeholder="Enter Recipient Name manually"
              className="w-full px-3 py-2 text-sm border border-[#D6CEBE] rounded-lg"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#44403C] mb-1">
              Name in Hindi (हिंदी में नाम)
            </label>
            <input
              type="text"
              value={draft.recipientNameHi || ''}
              onChange={(e) => setDraft({ ...draft, recipientNameHi: e.target.value })}
              placeholder="जैसे: अनिल कुमार पाण्डेय"
              className="w-full px-3 py-2 text-sm border border-[#D6CEBE] rounded-lg"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#44403C] mb-1">
              Class / Roll No. or Designation (पद / कक्षा) *
            </label>
            <input
              type="text"
              required
              value={draft.designationOrClass}
              onChange={(e) => setDraft({ ...draft, designationOrClass: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-[#D6CEBE] rounded-lg"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#44403C] mb-1">
              Mobile Number (अनिवार्य) *
            </label>
            <input
              type="tel"
              required
              value={draft.mobile || ''}
              onChange={(e) => setDraft({ ...draft, mobile: e.target.value })}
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
              value={draft.alternateMobile || ''}
              onChange={(e) => setDraft({ ...draft, alternateMobile: e.target.value })}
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
              value={draft.email || ''}
              onChange={(e) => setDraft({ ...draft, email: e.target.value })}
              placeholder="Optional email ID"
              className="w-full px-3 py-2 text-sm border border-[#D6CEBE] rounded-lg"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#44403C] mb-1">
              Award Title (English) *
            </label>
            <input
              type="text"
              required
              value={draft.awardTitle}
              onChange={(e) => setDraft({ ...draft, awardTitle: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-[#D6CEBE] rounded-lg"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#44403C] mb-1">
              Award Title (Hindi / हिंदी शीर्षक)
            </label>
            <input
              type="text"
              value={draft.awardTitleHi || ''}
              onChange={(e) => setDraft({ ...draft, awardTitleHi: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-[#D6CEBE] rounded-lg"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#44403C] mb-1">
              Occasion / Event
            </label>
            <input
              type="text"
              value={draft.occasion || ''}
              onChange={(e) => setDraft({ ...draft, occasion: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-[#D6CEBE] rounded-lg"
            />
          </div>

          <div className="md:col-span-2 lg:col-span-3">
            <label className="block text-xs font-semibold text-[#44403C] mb-1">
              Appreciation Citation (प्रशस्ति-पत्र विवरण) *
            </label>
            <textarea
              rows={2}
              required
              value={draft.citation}
              onChange={(e) => setDraft({ ...draft, citation: e.target.value })}
              className="w-full px-3 py-2 text-xs leading-relaxed border border-[#D6CEBE] rounded-lg"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#44403C] mb-1">
              Left Signatory Label
            </label>
            <input
              type="text"
              value={draft.signatoryLeftLabel || ''}
              onChange={(e) => setDraft({ ...draft, signatoryLeftLabel: e.target.value })}
              className="w-full px-3 py-2 text-xs border border-[#D6CEBE] rounded-lg"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#44403C] mb-1">
              Right Signatory Label
            </label>
            <input
              type="text"
              value={draft.signatoryRightLabel || ''}
              onChange={(e) => setDraft({ ...draft, signatoryRightLabel: e.target.value })}
              className="w-full px-3 py-2 text-xs border border-[#D6CEBE] rounded-lg"
            />
          </div>

          <div className="flex flex-col justify-end space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[#44403C]">Recipient Photo</span>
              <label className="inline-flex items-center gap-1.5 text-xs text-[#57534E] cursor-pointer">
                <input
                  type="checkbox"
                  checked={showPhotoOnCert}
                  onChange={(e) => setShowPhotoOnCert(e.target.checked)}
                />
                <span>Show on Certificate</span>
              </label>
            </div>
            <div className="flex items-center gap-3">
              <label className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-[#1C1917] bg-[#FBF9F5] border border-[#D6CEBE] rounded-lg cursor-pointer hover:bg-[#F2EDE4]">
                <Upload className="w-3.5 h-3.5" />
                <span>Upload Portrait</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handlePhotoUpload}
                  className="hidden"
                />
              </label>
              {draft.photoDataUrl && (
                <button
                  type="button"
                  onClick={() => setDraft({ ...draft, photoDataUrl: '' })}
                  className="text-xs text-[#B91C1C] hover:underline"
                >
                  Remove Photo
                </button>
              )}
            </div>
          </div>
        </div>

        {saveSuccess && (
          <div className="px-4 py-2.5 rounded-lg bg-[#F0FDF4] border border-[#BBF7D0] text-xs font-semibold text-[#15803D] flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{saveSuccess}</span>
          </div>
        )}

        {formError && (
          <div className="px-4 py-2.5 rounded-lg bg-[#FEF2F2] border border-[#FECACA] text-xs font-semibold text-[#B91C1C]">
            {formError}
          </div>
        )}

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-3 border-t border-[#E5E0D8]">
          <p className="text-xs text-[#57534E]">
            Saving submits the certificate for Admin approval before PDF download/print.
          </p>

          <button
            type="submit"
            disabled={saving}
            className="submit-finger-btn inline-flex items-center justify-center gap-2 px-6 py-2.5 text-xs font-semibold text-white bg-[#15803D] rounded-lg hover:bg-[#166534] disabled:opacity-60"
          >
            <Save className="w-4 h-4" />
            <span>
              {saving
                ? 'Submitting & Saving...'
                : 'Submit & Save Certificate (सबमिट एवं सेव)'}
            </span>
            <SubmitFingerTap disabled={saving} />
          </button>
        </div>
      </form>

      {/* SAVED & SAMPLE CERTIFICATES GALLERY */}
      <section className="no-print space-y-5 pt-4 border-t border-[#E5E0D8]">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <p className="text-xs uppercase tracking-widest text-[#9A3412] font-semibold">
              Certificate Archive · जारी प्रशंसा प्रमाण-पत्र
            </p>
            <h2 className="font-display text-xl sm:text-2xl font-bold text-[#1C1917]">
              Ready-to-Use Templates &amp; Issued Certificates
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-1 p-1 bg-[#F2EDE4] rounded-lg border border-[#E5E0D8]">
            {(['All', 'Student', 'Principal', 'Teacher', 'Clerk'] as const).map((role) => (
              <button
                key={role}
                type="button"
                onClick={() => setRoleFilter(role)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors ${
                  roleFilter === role
                    ? 'bg-white text-[#1E3A8A] shadow-xs'
                    : 'text-[#57534E] hover:text-[#1C1917]'
                }`}
              >
                {role}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
          {filteredArchive.map((cert) => {
            const t = CERT_THEME_CONFIG[cert.themeStyle] || CERT_THEME_CONFIG['royal-gold'];
            const st = resolveApprovalStatus(cert.approvalStatus, cert.downloadApproved ?? true);
            return (
              <div
                key={cert.id}
                className="bg-white border border-[#E5E0D8] rounded-xl p-5 flex flex-col justify-between gap-4 hover:border-[#1E3A8A] transition-colors"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2 text-xs text-[#78716C]">
                    <span className="font-semibold" style={{ color: t.primaryHex }}>
                      {cert.recipientRole}
                    </span>
                    <span className="font-mono-tabular">{cert.issueDate}</span>
                  </div>

                  <h3 className="font-display text-base font-bold text-[#1C1917] leading-snug">
                    {cert.recipientName}
                  </h3>
                  <p className="text-xs font-medium text-[#9A3412]">{cert.designationOrClass}</p>
                  <p className="text-xs text-[#57534E] line-clamp-2">{cert.awardTitle}</p>
                  <div className="pt-1">{renderCertStatusPill(st)}</div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-[#E5E0D8]">
                  <button
                    type="button"
                    onClick={() => handleLoadFromArchive(cert)}
                    className="text-xs font-semibold text-[#1E3A8A] hover:underline"
                  >
                    Load &amp; Customize →
                  </button>
                  {isAdmin && (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onSetCertificateApproval(cert.id, 'Approved')}
                        className="text-[11px] font-semibold text-[#15803D] hover:underline"
                      >
                        Approve
                      </button>
                      <button
                        type="button"
                        onClick={() => onSetCertificateApproval(cert.id, 'Rejected')}
                        className="text-[11px] font-semibold text-[#B45309] hover:underline"
                      >
                        Reject
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteCertificate(cert.id)}
                        aria-label="Delete certificate"
                        className="p-1 text-[#B91C1C] hover:bg-[#FEF2F2] rounded"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
};

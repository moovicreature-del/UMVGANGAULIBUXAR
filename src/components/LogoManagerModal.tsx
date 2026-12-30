import React, { useEffect, useState } from 'react';
import { Upload, Trash2, Check, X, RotateCcw, CreditCard, Building2 } from 'lucide-react';
import { SchoolLogoEntry } from '../types';
import { DEFAULT_ICARD_LOGO, DEFAULT_SCHOOL_LOGO } from '../data/logoDefaults';
import { compressLogoFile } from '../utils/imageCompress';
import { SchoolLogoEmblem } from './SchoolLogoEmblem';
import { SubmitFingerTap } from './SubmitFingerTap';

export type LogoManagerTab = 'school' | 'staff-icard';

interface LogoManagerModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialTab?: LogoManagerTab;
  activeLogoUrl: string;
  schoolLogos: SchoolLogoEntry[];
  activeStaffIcardLogoUrl: string;
  staffIcardLogos: SchoolLogoEntry[];
  defaultStaffIcardLogoDeleted: boolean;
  isAdmin: boolean;
  onUploadLogo: (
    label: string,
    logoDataUrl: string,
    target?: LogoManagerTab
  ) => Promise<unknown>;
  onActivateLogo: (
    id: string | 'default',
    target?: LogoManagerTab
  ) => Promise<unknown>;
  onDeleteLogo: (id: string) => Promise<unknown>;
  onDeleteDefaultStaffIcardLogo: () => Promise<unknown>;
}

export const LogoManagerModal: React.FC<LogoManagerModalProps> = ({
  isOpen,
  onClose,
  initialTab = 'school',
  activeLogoUrl,
  schoolLogos,
  activeStaffIcardLogoUrl,
  staffIcardLogos,
  defaultStaffIcardLogoDeleted,
  isAdmin,
  onUploadLogo,
  onActivateLogo,
  onDeleteLogo,
  onDeleteDefaultStaffIcardLogo,
}) => {
  const [activeTab, setActiveTab] = useState<LogoManagerTab>(initialTab);
  const [label, setLabel] = useState('');
  const [previewUrl, setPreviewUrl] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setActiveTab(initialTab);
      setLabel('');
      setPreviewUrl('');
      setError('');
    }
  }, [isOpen, initialTab]);

  if (!isOpen) return null;

  const isStaffTab = activeTab === 'staff-icard';
  const currentList = isStaffTab ? staffIcardLogos : schoolLogos;
  const activeUploaded = currentList.find((l) => l.isActive);
  const isUsingDefault = isStaffTab
    ? !activeUploaded && !defaultStaffIcardLogoDeleted && Boolean(activeStaffIcardLogoUrl)
    : activeLogoUrl === DEFAULT_SCHOOL_LOGO || !activeUploaded;

  const handleClose = () => {
    setLabel('');
    setPreviewUrl('');
    setError('');
    onClose();
  };

  const handleSwitchTab = (tab: LogoManagerTab) => {
    setActiveTab(tab);
    setLabel('');
    setPreviewUrl('');
    setError('');
  };

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const input = e.currentTarget;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    setError('');
    try {
      const processed = await compressLogoFile(file, 246_000);
      setPreviewUrl(processed);
      if (!label.trim()) {
        const cleanName = file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim();
        setLabel(
          cleanName.slice(0, 60) ||
            (isStaffTab ? 'Staff I-Card Logo' : 'School Logo')
        );
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Unable to process logo image.';
      setError(msg);
    }
  };

  const handleUploadSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!previewUrl) {
      setError('कृपया पहले एक नया लोगो इमेज चुनें (PNG, JPG, WebP या SVG)।');
      return;
    }
    setSaving(true);
    setError('');
    try {
      await onUploadLogo(
        label.trim() || (isStaffTab ? 'Staff I-Card Logo' : 'School Logo'),
        previewUrl,
        activeTab
      );
      setPreviewUrl('');
      setLabel('');
    } catch {
      setError('Logo upload failed. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="no-print fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white border border-[#E5E0D8] rounded-xl max-w-2xl w-full max-h-[90vh] overflow-y-auto p-5 sm:p-6 space-y-5">
        <div className="flex items-start justify-between gap-3 border-b border-[#E5E0D8] pb-3">
          <div>
            <h2 className="font-display text-xl font-bold text-[#1C1917]">
              Logo Manager · लोगो प्रबंधन (Upload &amp; Delete)
            </h2>
            <p className="text-xs text-[#57534E] mt-0.5">
              विद्यालय लोगो और स्टाफ I-Card लोगो को अलग-अलग अपलोड, एक्टिवेट या डिलीट करें।
            </p>
          </div>
          <button
            onClick={handleClose}
            aria-label="Close"
            className="p-1.5 rounded-lg hover:bg-[#F5F0E6]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Target Switch Tabs */}
        <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-[#F2EDE4] border border-[#E5E0D8]">
          <button
            type="button"
            onClick={() => handleSwitchTab('staff-icard')}
            className={`inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-bold transition-colors ${
              isStaffTab
                ? 'bg-[#9A3412] text-white shadow-xs'
                : 'text-[#44403C] hover:bg-white/70'
            }`}
          >
            <CreditCard className="w-3.5 h-3.5 shrink-0" />
            <span>Staff I-Card Logo</span>
          </button>
          <button
            type="button"
            onClick={() => handleSwitchTab('school')}
            className={`inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-bold transition-colors ${
              !isStaffTab
                ? 'bg-[#1E3A8A] text-white shadow-xs'
                : 'text-[#44403C] hover:bg-white/70'
            }`}
          >
            <Building2 className="w-3.5 h-3.5 shrink-0" />
            <span>School Portal Logo</span>
          </button>
        </div>

        {/* Active Logo Preview */}
        {isStaffTab ? (
          <div className="p-4 rounded-xl bg-[#FBF9F5] border border-[#E5E0D8] space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-[11px] uppercase tracking-wider text-[#9A3412] font-bold">
                  Currently Active on Staff &amp; Principal I-Cards
                </p>
                <p className="text-sm font-bold text-[#1C1917] mt-0.5">
                  {activeUploaded
                    ? activeUploaded.label
                    : defaultStaffIcardLogoDeleted
                    ? 'कोई लोगो सेट नहीं (पुराना लोगो डिलीट किया गया)'
                    : 'Bihar Shiksha Vibhag Official Emblem (Default)'}
                </p>
                <p className="text-xs text-[#57534E]">
                  Front (Maroon) व Back (Navy) दोनों I-Card हेडर पर यही लोगो दिखेगा।
                </p>
              </div>

              {isAdmin && activeStaffIcardLogoUrl && (
                <button
                  type="button"
                  onClick={() =>
                    activeUploaded
                      ? onDeleteLogo(activeUploaded.id)
                      : onDeleteDefaultStaffIcardLogo()
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#B91C1C] border border-[#FECACA] bg-[#FEF2F2] rounded-lg hover:bg-[#FEE2E2]"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Delete Current Logo</span>
                </button>
              )}
            </div>

            {/* Live Front & Back Header Preview */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div className="rounded-lg bg-[#9A3412] text-white px-3 py-2 flex items-center gap-2.5">
                {activeStaffIcardLogoUrl ? (
                  <SchoolLogoEmblem
                    src={activeStaffIcardLogoUrl}
                    alt="Staff I-Card Front Logo Preview"
                    variant="icard-front"
                  />
                ) : (
                  <div className="w-[52px] h-[52px] rounded-full border border-dashed border-white/60 flex items-center justify-center text-[9px] text-white/80 shrink-0">
                    No Logo
                  </div>
                )}
                <div className="min-w-0">
                  <p className="text-[9px] uppercase tracking-wider text-[#FDE68A] font-semibold">
                    Front Header Preview
                  </p>
                  <p className="text-xs font-bold leading-tight truncate">
                    Official Staff I-Card
                  </p>
                </div>
              </div>
              <div className="rounded-lg bg-[#1E3A8A] text-white px-3 py-2 flex items-center gap-2.5">
                {activeStaffIcardLogoUrl ? (
                  <SchoolLogoEmblem
                    src={activeStaffIcardLogoUrl}
                    alt="Staff I-Card Back Logo Preview"
                    variant="icard-front"
                  />
                ) : (
                  <div className="w-[52px] h-[52px] rounded-full border border-dashed border-white/60 flex items-center justify-center text-[9px] text-white/80 shrink-0">
                    No Logo
                  </div>
                )}
                <div className="min-w-0">
                  <p className="text-[9px] uppercase tracking-wider text-[#FDE68A] font-semibold">
                    Back Header Preview
                  </p>
                  <p className="text-xs font-bold leading-tight truncate">
                    Verification &amp; Address
                  </p>
                </div>
              </div>
            </div>
          </div>
        ) : (
          <div className="flex items-center gap-4 p-4 rounded-xl bg-[#FBF9F5] border border-[#E5E0D8]">
            <SchoolLogoEmblem
              src={activeLogoUrl}
              alt="Active School Logo"
              variant="modal"
            />
            <div className="min-w-0 flex-1">
              <p className="text-xs uppercase tracking-wider text-[#9A3412] font-semibold">
                Currently Active Across Portal
              </p>
              <p className="text-sm font-bold text-[#1C1917] mt-0.5">
                {isUsingDefault
                  ? 'UMV Gangauli Simri Buxar (Official School Crest)'
                  : activeUploaded?.label || 'Custom School Logo'}
              </p>
              <p className="text-xs text-[#57534E]">
                Shown on Home Page, Marksheets, Certificates, Admission Forms &amp; Footers.
              </p>
            </div>
          </div>
        )}

        {/* Upload New Logo Form (Admin Only) */}
        {isAdmin ? (
          <form
            onSubmit={handleUploadSubmit}
            className="space-y-4 border border-[#E5E0D8] rounded-xl p-4"
          >
            <h3 className="text-sm font-bold text-[#1C1917]">
              {isStaffTab
                ? 'Upload New Staff I-Card Logo · नया स्टाफ I-Card लोगो अपलोड करें'
                : 'Upload New School Logo · नया विद्यालय लोगो अपलोड करें'}
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-end">
              <div>
                <label className="block text-xs font-semibold text-[#44403C] mb-1">
                  Logo Title / Label
                </label>
                <input
                  type="text"
                  required
                  value={label}
                  onChange={(e) => setLabel(e.target.value)}
                  placeholder={
                    isStaffTab
                      ? 'e.g. Shiksha Vibhag HD Logo'
                      : 'e.g. UMV Gangauli Logo 2026'
                  }
                  className="w-full px-3 py-2 text-sm border border-[#D6CEBE] rounded-lg"
                />
              </div>
              <div>
                <label className="inline-flex items-center justify-center gap-2 w-full px-4 py-2 text-xs font-semibold text-[#1C1917] bg-[#FBF9F5] border border-[#D6CEBE] rounded-lg cursor-pointer hover:bg-[#F2EDE4]">
                  <Upload className="w-4 h-4" />
                  <span>Choose Logo (PNG / JPG / SVG)</span>
                  <input
                    type="file"
                    accept="image/*,.svg"
                    onChange={handleFileSelect}
                    className="hidden"
                  />
                </label>
              </div>
            </div>

            {previewUrl && (
              <div className="flex flex-wrap items-center justify-between gap-4 p-3 rounded-lg bg-[#F5F0E6]">
                <div className="flex items-center gap-3">
                  <img
                    src={previewUrl}
                    alt="New logo preview"
                    className="w-12 h-12 rounded-full object-contain bg-white border border-[#D6CEBE]"
                  />
                  <span className="text-xs font-medium text-[#1C1917]">
                    Ready to upload &amp; activate
                  </span>
                </div>
                <button
                  type="submit"
                  disabled={saving}
                  className="submit-finger-btn inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#1E3A8A] rounded-lg hover:bg-[#172554] disabled:opacity-60"
                >
                  <span>
                    {saving ? 'Uploading...' : 'Upload & Activate Logo'}
                  </span>
                  <SubmitFingerTap disabled={saving} />
                </button>
              </div>
            )}
            {error && <p className="text-xs text-[#B91C1C]">{error}</p>}
          </form>
        ) : (
          <div className="p-4 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-xs text-[#991B1B]">
            Please sign in with the Principal Admin account to upload or delete logos.
          </div>
        )}

        {/* Saved / Old Updated Logos History (with Delete & Restore options) */}
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-[#1C1917]">
              {isStaffTab
                ? `Saved & Old Staff I-Card Logos (${
                    staffIcardLogos.length + (defaultStaffIcardLogoDeleted ? 0 : 1)
                  })`
                : `Saved & Old Updated Logos (${schoolLogos.length + 1})`}
            </h3>
            {isAdmin &&
              (isStaffTab ? !isUsingDefault : !isUsingDefault) && (
                <button
                  type="button"
                  onClick={() => onActivateLogo('default', activeTab)}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#1E3A8A] hover:underline"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>
                    {isStaffTab
                      ? 'Restore Bihar Shiksha Vibhag Default'
                      : 'Restore School Crest Default'}
                  </span>
                </button>
              )}
          </div>

          <div className="divide-y divide-[#E5E0D8] border border-[#E5E0D8] rounded-xl overflow-hidden">
            {currentList.map((logo) => (
              <div
                key={logo.id}
                className="p-3 flex items-center justify-between gap-3 bg-white"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <img
                    src={logo.logoDataUrl}
                    alt={logo.label}
                    referrerPolicy="no-referrer"
                    className="w-11 h-11 rounded-full object-contain border border-[#D6CEBE] bg-[#FBF9F5] shrink-0"
                  />
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-[#1C1917] truncate">
                      {logo.label}
                    </p>
                    <p className="text-xs text-[#57534E]">
                      {logo.isActive
                        ? 'Currently Active'
                        : 'Previously Uploaded Logo'}
                    </p>
                  </div>
                </div>

                {isAdmin && (
                  <div className="flex items-center gap-2 shrink-0">
                    {!logo.isActive ? (
                      <button
                        type="button"
                        onClick={() => onActivateLogo(logo.id, activeTab)}
                        className="px-3 py-1.5 text-xs font-semibold text-[#1E3A8A] border border-[#1E3A8A]/30 rounded-lg hover:bg-[#EFF6FF]"
                      >
                        Use Logo
                      </button>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#15803D] px-2">
                        <Check className="w-3.5 h-3.5" />
                        <span>Active</span>
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => onDeleteLogo(logo.id)}
                      title="Delete this logo"
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-[#B91C1C] border border-[#FECACA] bg-[#FEF2F2] rounded-lg hover:bg-[#FEE2E2]"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Delete</span>
                    </button>
                  </div>
                )}
              </div>
            ))}

            {/* Built-in Default Row */}
            {isStaffTab ? (
              !defaultStaffIcardLogoDeleted ? (
                <div className="p-3 flex items-center justify-between gap-3 bg-[#FBF9F5]">
                  <div className="flex items-center gap-3 min-w-0">
                    <SchoolLogoEmblem
                      src={DEFAULT_ICARD_LOGO}
                      alt="Shiksha Vibhag Bihar Default I-Card Logo"
                      variant="icard-back"
                    />
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[#1C1917] truncate">
                        Bihar Shiksha Vibhag Emblem
                      </p>
                      <p className="text-xs text-[#57534E]">
                        Built-in Default Staff I-Card Logo
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {isUsingDefault ? (
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#15803D] px-2">
                        <Check className="w-3.5 h-3.5" />
                        <span>Active</span>
                      </span>
                    ) : (
                      isAdmin && (
                        <button
                          type="button"
                          onClick={() => onActivateLogo('default', 'staff-icard')}
                          className="px-3 py-1.5 text-xs font-semibold text-[#1E3A8A] border border-[#1E3A8A]/30 rounded-lg hover:bg-[#EFF6FF]"
                        >
                          Use Default
                        </button>
                      )
                    )}
                    {isAdmin && (
                      <button
                        type="button"
                        onClick={() => onDeleteDefaultStaffIcardLogo()}
                        title="Delete default Staff I-Card logo"
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-[#B91C1C] border border-[#FECACA] bg-[#FEF2F2] rounded-lg hover:bg-[#FEE2E2]"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Delete</span>
                      </button>
                    )}
                  </div>
                </div>
              ) : (
                staffIcardLogos.length === 0 && (
                  <div className="p-4 text-center text-xs text-[#57534E] bg-[#FBF9F5]">
                    सभी पुराने लोगो डिलीट कर दिए गए हैं। ऊपर से नया लोगो अपलोड करें या{' '}
                    {isAdmin && (
                      <button
                        type="button"
                        onClick={() => onActivateLogo('default', 'staff-icard')}
                        className="font-semibold text-[#1E3A8A] underline"
                      >
                        डिफ़ॉल्ट लोगो वापस लाएँ
                      </button>
                    )}
                    ।
                  </div>
                )
              )
            ) : (
              <div className="p-3 flex items-center justify-between gap-3 bg-[#FBF9F5]">
                <div className="flex items-center gap-3 min-w-0">
                  <SchoolLogoEmblem
                    src={DEFAULT_SCHOOL_LOGO}
                    alt="Uchch Madhyamik Vidyalaya Gangauli Simri Buxar Logo"
                    variant="compact"
                  />
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-[#1C1917] truncate">
                      UMV Gangauli Simri Buxar Crest
                    </p>
                    <p className="text-xs text-[#57534E]">
                      Built-in Official School Crest
                    </p>
                  </div>
                </div>

                <div className="shrink-0">
                  {isUsingDefault ? (
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#15803D] px-2">
                      <Check className="w-3.5 h-3.5" />
                      <span>Active</span>
                    </span>
                  ) : (
                    isAdmin && (
                      <button
                        type="button"
                        onClick={() => onActivateLogo('default', 'school')}
                        className="px-3 py-1.5 text-xs font-semibold text-[#1E3A8A] border border-[#1E3A8A]/30 rounded-lg hover:bg-[#EFF6FF]"
                      >
                        Use Default
                      </button>
                    )
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

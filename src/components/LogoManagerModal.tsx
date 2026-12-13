import React, { useState } from 'react';
import { Upload, Trash2, Check, X, RotateCcw } from 'lucide-react';
import { SchoolLogoEntry } from '../types';
import { DEFAULT_SCHOOL_LOGO } from '../data/logoDefaults';
import { compressImageFile } from '../utils/imageCompress';

interface LogoManagerModalProps {
  isOpen: boolean;
  onClose: () => void;
  activeLogoUrl: string;
  schoolLogos: SchoolLogoEntry[];
  isAdmin: boolean;
  onUploadLogo: (label: string, logoDataUrl: string) => Promise<unknown>;
  onActivateLogo: (id: string | 'default') => Promise<unknown>;
  onDeleteLogo: (id: string) => Promise<unknown>;
}

export const LogoManagerModal: React.FC<LogoManagerModalProps> = ({
  isOpen,
  onClose,
  activeLogoUrl,
  schoolLogos,
  isAdmin,
  onUploadLogo,
  onActivateLogo,
  onDeleteLogo,
}) => {
  const [label, setLabel] = useState('');
  const [previewUrl, setPreviewUrl] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  if (!isOpen) return null;

  const isUsingDefault =
    activeLogoUrl === DEFAULT_SCHOOL_LOGO || !schoolLogos.some((l) => l.isActive);

  const handleClose = () => {
    setLabel('');
    setPreviewUrl('');
    setError('');
    onClose();
  };

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const input = e.currentTarget;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    setError('');
    try {
      const compressed = await compressImageFile(file, 360, 360, 0.85);
      setPreviewUrl(compressed);
    } catch (err: any) {
      setError(err?.message || 'Unable to process logo image.');
    }
  };

  const handleUploadSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!previewUrl) {
      setError('Kripya pehle ek logo image select karein.');
      return;
    }
    setSaving(true);
    setError('');
    try {
      await onUploadLogo(label.trim() || 'School Logo', previewUrl);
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
      <div className="bg-white border border-[#E5E0D8] rounded-xl max-w-xl w-full max-h-[90vh] overflow-y-auto p-6 space-y-6">
        <div className="flex items-center justify-between border-b border-[#E5E0D8] pb-3">
          <div>
            <h2 className="font-display text-xl font-bold text-[#1C1917]">
              School Logo Manager · विद्यालय लोगो प्रबंधन
            </h2>
            <p className="text-xs text-[#57534E]">
              Upload new logo for Home, Admission Form, Student/Staff I-Card & Marksheet, or
              delete old updated logos.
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

        {/* Active Logo Preview */}
        <div className="flex items-center gap-4 p-4 rounded-xl bg-[#FBF9F5] border border-[#E5E0D8]">
          <div className="w-16 h-16 rounded-full border border-[#D6CEBE] bg-white overflow-hidden p-0.5 shrink-0">
            <img
              src={activeLogoUrl}
              alt="Active School Logo"
              referrerPolicy="no-referrer"
              className="w-full h-full object-contain rounded-full"
            />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-xs uppercase tracking-wider text-[#9A3412] font-semibold">
              Currently Active Across Portal
            </p>
            <p className="text-sm font-bold text-[#1C1917] mt-0.5">
              {isUsingDefault
                ? 'Shiksha Vibhag, Bihar Sarkar (Official Default Emblem)'
                : schoolLogos.find((l) => l.isActive)?.label || 'Custom School Logo'}
            </p>
            <p className="text-xs text-[#57534E]">
              Shown on Home Page, I-Cards, Marksheets, Admission Receipts & Footers.
            </p>
          </div>
        </div>

        {/* Upload New Logo Form (Admin Only) */}
        {isAdmin ? (
          <form
            onSubmit={handleUploadSubmit}
            className="space-y-4 border border-[#E5E0D8] rounded-xl p-4"
          >
            <h3 className="text-sm font-bold text-[#1C1917]">Upload New Logo</h3>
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
                  placeholder="e.g. UMV Gangauli Logo 2026"
                  className="w-full px-3 py-2 text-sm border border-[#D6CEBE] rounded-lg"
                />
              </div>
              <div>
                <label className="inline-flex items-center justify-center gap-2 w-full px-4 py-2 text-xs font-semibold text-[#1C1917] bg-[#FBF9F5] border border-[#D6CEBE] rounded-lg cursor-pointer hover:bg-[#F2EDE4]">
                  <Upload className="w-4 h-4" />
                  <span>Choose Logo (PNG / JPG)</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleFileSelect}
                    className="hidden"
                  />
                </label>
              </div>
            </div>

            {previewUrl && (
              <div className="flex items-center justify-between gap-4 p-3 rounded-lg bg-[#F5F0E6]">
                <div className="flex items-center gap-3">
                  <img
                    src={previewUrl}
                    alt="New logo preview"
                    className="w-12 h-12 rounded-full object-contain bg-white border border-[#D6CEBE]"
                  />
                  <span className="text-xs font-medium text-[#1C1917]">Ready to upload & set active</span>
                </div>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 text-xs font-semibold text-white bg-[#1E3A8A] rounded-lg hover:bg-[#172554] disabled:opacity-60"
                >
                  {saving ? 'Uploading...' : 'Upload & Activate Logo'}
                </button>
              </div>
            )}
            {error && <p className="text-xs text-[#B91C1C]">{error}</p>}
          </form>
        ) : (
          <div className="p-4 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-xs text-[#991B1B]">
            Please sign in with the Principal Admin account to upload or delete school logos.
          </div>
        )}

        {/* Saved / Old Updated Logos History (with Delete & Reset options) */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-[#1C1917]">
              Saved & Old Updated Logos ({schoolLogos.length + 1})
            </h3>
            {isAdmin && !isUsingDefault && (
              <button
                type="button"
                onClick={() => onActivateLogo('default')}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#1E3A8A] hover:underline"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Restore Bihar Govt Default Logo</span>
              </button>
            )}
          </div>

          <div className="divide-y divide-[#E5E0D8] border border-[#E5E0D8] rounded-xl overflow-hidden">
            {/* Uploaded Logos */}
            {schoolLogos.map((logo) => (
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
                    <p className="text-sm font-semibold text-[#1C1917] truncate">{logo.label}</p>
                    <p className="text-xs text-[#57534E]">
                      {logo.isActive ? 'Currently Active' : 'Previously Uploaded Logo'}
                    </p>
                  </div>
                </div>

                {isAdmin && (
                  <div className="flex items-center gap-2 shrink-0">
                    {!logo.isActive ? (
                      <button
                        type="button"
                        onClick={() => onActivateLogo(logo.id)}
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

            {/* Default Official Bihar Govt Logo Row */}
            <div className="p-3 flex items-center justify-between gap-3 bg-[#FBF9F5]">
              <div className="flex items-center gap-3 min-w-0">
                <img
                  src={DEFAULT_SCHOOL_LOGO}
                  alt="Shiksha Vibhag Bihar Sarkar Logo"
                  referrerPolicy="no-referrer"
                  className="w-11 h-11 rounded-full object-contain border border-[#D6CEBE] bg-white shrink-0"
                />
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-[#1C1917] truncate">
                    Shiksha Vibhag, Bihar Sarkar
                  </p>
                  <p className="text-xs text-[#57534E]">Built-in Official Department Emblem</p>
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
                      onClick={() => onActivateLogo('default')}
                      className="px-3 py-1.5 text-xs font-semibold text-[#1E3A8A] border border-[#1E3A8A]/30 rounded-lg hover:bg-[#EFF6FF]"
                    >
                      Use Default
                    </button>
                  )
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

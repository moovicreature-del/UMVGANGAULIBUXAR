import React, { useState } from 'react';
import { SlidersHorizontal, Upload, X, Trash2, Plus } from 'lucide-react';
import { AuthorityLevel, LeadershipProfile } from '../types';
import { compressImageFile } from '../utils/imageCompress';

interface LeadershipStripProps {
  leaders: LeadershipProfile[];
  isAdmin: boolean;
  onSaveLeader: (leader: Omit<LeadershipProfile, 'id'> & { id?: string }) => Promise<unknown>;
  onDeleteLeader: (id: string) => Promise<unknown>;
}

const AUTHORITY_LEVELS: AuthorityLevel[] = [
  'Education Minister of Bihar',
  'District Education Officer (DEO)',
  'Principal',
  'Other Official',
];

export const LeadershipStrip: React.FC<LeadershipStripProps> = ({
  leaders,
  isAdmin,
  onSaveLeader,
  onDeleteLeader,
}) => {
  const sortedLeaders = [...leaders].sort((a, b) => a.seniorityRank - b.seniorityRank);
  const [showManageModal, setShowManageModal] = useState(false);

  const [editingId, setEditingId] = useState<string | undefined>(undefined);
  const [form, setForm] = useState({
    seniorityRank: 1,
    authorityLevel: 'Education Minister of Bihar' as AuthorityLevel,
    name: '',
    nameHi: '',
    designation: '',
    designationHi: '',
    photoDataUrl: '',
  });
  const [photoError, setPhotoError] = useState('');
  const [saving, setSaving] = useState(false);

  const openEditorFor = (leader?: LeadershipProfile) => {
    setPhotoError('');
    if (leader) {
      setEditingId(leader.id);
      setForm({
        seniorityRank: leader.seniorityRank,
        authorityLevel: leader.authorityLevel,
        name: leader.name,
        nameHi: leader.nameHi || '',
        designation: leader.designation,
        designationHi: leader.designationHi || '',
        photoDataUrl: leader.photoDataUrl || '',
      });
    } else {
      setEditingId(undefined);
      setForm({
        seniorityRank: sortedLeaders.length + 1,
        authorityLevel: 'Other Official',
        name: '',
        nameHi: '',
        designation: '',
        designationHi: '',
        photoDataUrl: '',
      });
    }
    setShowManageModal(true);
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setPhotoError('');
    try {
      const compressed = await compressImageFile(file, 360, 480, 0.82);
      setForm((prev) => ({ ...prev, photoDataUrl: compressed }));
    } catch (err: any) {
      setPhotoError(err?.message || 'Unable to process passport photo.');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim() || !form.designation.trim()) return;
    setSaving(true);
    try {
      await onSaveLeader({
        id: editingId,
        seniorityRank: Number(form.seniorityRank) || 1,
        authorityLevel: form.authorityLevel,
        name: form.name.trim(),
        nameHi: form.nameHi.trim(),
        designation: form.designation.trim(),
        designationHi: form.designationHi.trim(),
        photoDataUrl: form.photoDataUrl,
      });
      setShowManageModal(false);
    } finally {
      setSaving(false);
    }
  };

  return (
    <section
      aria-label="Education Department & School Leadership"
      className="border-b border-[#E5E0D8] bg-[#FBF9F5]"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-5 space-y-4">
        {/* Strip Header */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="text-xs uppercase tracking-widest text-[#9A3412] font-semibold">
              प्रमुख मार्गदर्शक एवं प्रशासन · Seniority Protocol
            </span>
            <span aria-hidden="true" className="text-[#A8A29E] hidden sm:inline">
              ·
            </span>
            <span className="text-xs text-[#57534E]">
              Education Minister · DEO Buxar · Principal
            </span>
          </div>

          <button
            onClick={() => openEditorFor(sortedLeaders[0])}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#1E3A8A] bg-white border border-[#D6CEBE] rounded-lg hover:bg-[#F5F0E6] transition-colors whitespace-nowrap shrink-0"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span>Update Leadership & Photos</span>
          </button>
        </div>

        {/* Seniority-Ordered Passport Portrait Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {sortedLeaders.map((leader) => (
            <div
              key={leader.id}
              className="bg-white border border-[#E5E0D8] rounded-xl p-3.5 flex items-center gap-4 hover:border-[#D6CEBE] transition-colors"
            >
              {/* Standard 3:4 Passport Size Photo Frame */}
              <div className="w-20 sm:w-22 aspect-[3/4] shrink-0 rounded-md border border-[#D6CEBE] bg-[#F5F0E6] p-0.5 overflow-hidden flex items-center justify-center">
                {leader.photoDataUrl ? (
                  <img
                    src={leader.photoDataUrl}
                    alt={`${leader.name} - ${leader.designation}`}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover object-top rounded-[4px]"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-center px-1 text-[11px] font-semibold text-[#78716C]">
                    Passport Photo
                  </div>
                )}
              </div>

              {/* Name, Designation & Seniority Metadata */}
              <div className="min-w-0 flex-1 space-y-1">
                <p className="text-[11px] font-medium text-[#9A3412] truncate">
                  <span className="font-mono-tabular">
                    #{String(leader.seniorityRank).padStart(2, '0')}
                  </span>{' '}
                  · {leader.authorityLevel}
                </p>
                <h2 className="font-display text-base font-bold text-[#1C1917] leading-snug truncate">
                  {leader.name}
                </h2>
                {leader.nameHi && (
                  <p className="text-xs font-semibold text-[#1E3A8A] truncate">{leader.nameHi}</p>
                )}
                <p className="text-xs text-[#44403C] leading-snug line-clamp-2">
                  {leader.designation}
                </p>
                {leader.designationHi && (
                  <p className="text-[11px] text-[#78716C] truncate">{leader.designationHi}</p>
                )}

                <div className="pt-1">
                  <button
                    onClick={() => openEditorFor(leader)}
                    className="text-[11px] font-semibold text-[#1E3A8A] hover:underline"
                  >
                    Edit Photo / Name
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Manage / Edit Leadership & Passport Photo Modal */}
      {showManageModal && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-[#E5E0D8] rounded-xl max-w-2xl w-full max-h-[92vh] overflow-y-auto p-6 space-y-5">
            <div className="flex items-center justify-between border-b border-[#E5E0D8] pb-3">
              <div>
                <h3 className="font-display text-xl font-bold text-[#1C1917]">
                  Leadership Seniority & Passport Photo Settings
                </h3>
                <p className="text-xs text-[#57534E]">
                  Set Seniority Rank (1 = Education Minister, 2 = DEO, 3 = Principal), name,
                  designation, and passport-size photo.
                </p>
              </div>
              <button
                onClick={() => setShowManageModal(false)}
                aria-label="Close"
                className="p-1.5 rounded-lg hover:bg-[#F5F0E6]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Quick Selector Tabs for existing profiles + Add New */}
            <div className="flex flex-wrap items-center gap-2 border-b border-[#E5E0D8] pb-3">
              {sortedLeaders.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => openEditorFor(item)}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors ${
                    editingId === item.id
                      ? 'bg-[#1E3A8A] text-white border-[#1E3A8A]'
                      : 'bg-[#FBF9F5] text-[#44403C] border-[#D6CEBE] hover:bg-[#F2EDE4]'
                  }`}
                >
                  #{item.seniorityRank} · {item.authorityLevel}
                </button>
              ))}
              <button
                type="button"
                onClick={() => openEditorFor(undefined)}
                className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold rounded-lg border border-dashed border-[#9A3412] text-[#9A3412] hover:bg-[#FFF7ED]"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Authority</span>
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#44403C] mb-1">
                    Authority Level *
                  </label>
                  <select
                    value={form.authorityLevel}
                    onChange={(e) =>
                      setForm({ ...form, authorityLevel: e.target.value as AuthorityLevel })
                    }
                    className="w-full px-3 py-2 text-sm border border-[#D6CEBE] rounded-lg bg-white focus:outline-none focus:border-[#1E3A8A]"
                  >
                    {AUTHORITY_LEVELS.map((lvl) => (
                      <option key={lvl} value={lvl}>
                        {lvl}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#44403C] mb-1">
                    Seniority Rank (1 = Highest) *
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={20}
                    required
                    value={form.seniorityRank}
                    onChange={(e) =>
                      setForm({ ...form, seniorityRank: Number(e.target.value) || 1 })
                    }
                    className="w-full px-3 py-2 text-sm border border-[#D6CEBE] rounded-lg font-mono-tabular focus:outline-none focus:border-[#1E3A8A]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#44403C] mb-1">
                    Full Name (English) *
                  </label>
                  <input
                    type="text"
                    required
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    placeholder="e.g. Shri Sunil Kumar"
                    className="w-full px-3 py-2 text-sm border border-[#D6CEBE] rounded-lg focus:outline-none focus:border-[#1E3A8A]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#44403C] mb-1">
                    Name in Hindi (हिंदी में नाम)
                  </label>
                  <input
                    type="text"
                    value={form.nameHi}
                    onChange={(e) => setForm({ ...form, nameHi: e.target.value })}
                    placeholder="उदा. श्री सुनील कुमार"
                    className="w-full px-3 py-2 text-sm border border-[#D6CEBE] rounded-lg focus:outline-none focus:border-[#1E3A8A]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#44403C] mb-1">
                    Designation (English) *
                  </label>
                  <input
                    type="text"
                    required
                    value={form.designation}
                    onChange={(e) => setForm({ ...form, designation: e.target.value })}
                    placeholder="Hon'ble Education Minister of Bihar"
                    className="w-full px-3 py-2 text-sm border border-[#D6CEBE] rounded-lg focus:outline-none focus:border-[#1E3A8A]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#44403C] mb-1">
                    Designation in Hindi (पदनाम हिंदी में)
                  </label>
                  <input
                    type="text"
                    value={form.designationHi}
                    onChange={(e) => setForm({ ...form, designationHi: e.target.value })}
                    placeholder="माननीय शिक्षा मंत्री, बिहार सरकार"
                    className="w-full px-3 py-2 text-sm border border-[#D6CEBE] rounded-lg focus:outline-none focus:border-[#1E3A8A]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#44403C] mb-1.5">
                  Passport Size Photo (3:4 Vertical Portrait)
                </label>
                <div className="flex items-center gap-4">
                  <div className="w-20 aspect-[3/4] rounded-md border border-[#D6CEBE] bg-[#F5F0E6] overflow-hidden shrink-0 flex items-center justify-center">
                    {form.photoDataUrl ? (
                      <img
                        src={form.photoDataUrl}
                        alt="Passport preview"
                        className="w-full h-full object-cover object-top"
                      />
                    ) : (
                      <span className="text-[11px] text-[#78716C] text-center px-1">No Photo</span>
                    )}
                  </div>
                  <div className="space-y-1.5">
                    <label className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-[#1C1917] bg-[#FBF9F5] border border-[#D6CEBE] rounded-lg cursor-pointer hover:bg-[#F2EDE4]">
                      <Upload className="w-4 h-4" />
                      <span>Upload Passport Photo</span>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handlePhotoUpload}
                        className="hidden"
                      />
                    </label>
                    <p className="text-[11px] text-[#78716C]">
                      Automatically formatted to 3:4 passport frame.
                    </p>
                  </div>
                </div>
                {photoError && <p className="text-xs text-[#B91C1C] mt-1">{photoError}</p>}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[#E5E0D8]">
                <div>
                  {isAdmin && editingId && sortedLeaders.length > 1 && (
                    <button
                      type="button"
                      onClick={async () => {
                        await onDeleteLeader(editingId);
                        setShowManageModal(false);
                      }}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#B91C1C] hover:underline"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Remove Entry</span>
                    </button>
                  )}
                </div>

                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setShowManageModal(false)}
                    className="px-4 py-2 text-xs font-semibold text-[#44403C] border border-[#D6CEBE] rounded-lg hover:bg-[#F5F0E6]"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="px-5 py-2 text-xs font-semibold text-white bg-[#1E3A8A] rounded-lg hover:bg-[#172554] disabled:opacity-60"
                  >
                    {saving ? 'Saving...' : 'Save & Apply Order'}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
    </section>
  );
};

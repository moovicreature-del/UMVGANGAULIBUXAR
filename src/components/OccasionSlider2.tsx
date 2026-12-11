import React, { useState, useEffect } from 'react';
import { ChevronLeft, ChevronRight, Camera, Upload, X, Trash2, Edit3 } from 'lucide-react';
import { OccasionCategory, OccasionPhoto } from '../types';
import { compressImageFile } from '../utils/imageCompress';

interface OccasionSliderProps {
  occasions: OccasionPhoto[];
  isAdmin: boolean;
  onAddOccasion: (occasion: Omit<OccasionPhoto, 'id'>) => Promise<unknown>;
  onUpdateOccasion: (occasion: OccasionPhoto) => Promise<unknown>;
  onDeleteOccasion: (id: string) => Promise<unknown>;
}

const CATEGORIES: OccasionCategory[] = [
  'National Day',
  'Cultural & Puja',
  'Sports & Science',
  'Academic Award',
  'School Event',
];

export const OccasionSlider: React.FC<OccasionSliderProps> = ({
  occasions,
  isAdmin,
  onAddOccasion,
  onUpdateOccasion,
  onDeleteOccasion,
}) => {
  const [slideIdx, setSlideIdx] = useState(0);
  const [autoPlay, setAutoPlay] = useState(true);
  const [showUploadModal, setShowUploadModal] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  const [form, setForm] = useState({
    title: '',
    titleHi: '',
    category: 'School Event' as OccasionCategory,
    eventDate: new Date().toISOString().slice(0, 10),
    caption: '',
    photoDataUrl: '',
  });
  const [photoError, setPhotoError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!autoPlay || occasions.length <= 1) return;
    const timer = setInterval(() => {
      setSlideIdx((prev) => (prev + 1) % occasions.length);
    }, 5000);
    return () => clearInterval(timer);
  }, [autoPlay, occasions.length]);

  const safeIdx = occasions.length > 0 ? slideIdx % occasions.length : 0;
  const active = occasions[safeIdx];

  const openCreateModal = () => {
    setEditingId(null);
    setForm({
      title: '',
      titleHi: '',
      category: 'School Event',
      eventDate: new Date().toISOString().slice(0, 10),
      caption: '',
      photoDataUrl: '',
    });
    setPhotoError('');
    setShowUploadModal(true);
  };

  const openEditModal = (occ: OccasionPhoto) => {
    setEditingId(occ.id);
    setForm({
      title: occ.title,
      titleHi: occ.titleHi || '',
      category: occ.category,
      eventDate: occ.eventDate,
      caption: occ.caption || '',
      photoDataUrl: occ.photoDataUrl,
    });
    setPhotoError('');
    setShowUploadModal(true);
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setPhotoError('');
    try {
      const compressed = await compressImageFile(file, 960, 540, 0.78);
      setForm((prev) => ({ ...prev, photoDataUrl: compressed }));
    } catch (err: any) {
      setPhotoError(err?.message || 'Unable to process image.');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title.trim()) return;
    if (!form.photoDataUrl) {
      setPhotoError('Kripya occasion ki photo upload karein.');
      return;
    }
    setSubmitting(true);
    try {
      if (editingId) {
        await onUpdateOccasion({
          id: editingId,
          title: form.title.trim(),
          titleHi: form.titleHi.trim(),
          category: form.category,
          eventDate: form.eventDate,
          caption: form.caption.trim(),
          photoDataUrl: form.photoDataUrl,
        });
      } else {
        await onAddOccasion({
          title: form.title.trim(),
          titleHi: form.titleHi.trim(),
          category: form.category,
          eventDate: form.eventDate,
          caption: form.caption.trim(),
          photoDataUrl: form.photoDataUrl,
        });
        setSlideIdx(0);
      }
      setShowUploadModal(false);
      setEditingId(null);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[#E5E0D8] pb-5">
        <div className="space-y-1">
          <p className="text-xs uppercase tracking-widest text-[#9A3412] font-semibold">
            School Occasions & Celebrations · विद्यालय कार्यक्रम व उत्सव झलकियाँ
          </p>
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#1C1917]">
            Occasion Photo Gallery Slide
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            onClick={() => setAutoPlay(!autoPlay)}
            className="px-3.5 py-2 text-xs font-medium text-[#44403C] bg-white border border-[#D6CEBE] rounded-lg hover:bg-[#F5F0E6] transition-colors whitespace-nowrap"
          >
            {autoPlay ? 'Pause Slide' : 'Auto Slide'}
          </button>
          <button
            onClick={openCreateModal}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#1E3A8A] rounded-lg hover:bg-[#172554] transition-colors whitespace-nowrap"
          >
            <Camera className="w-4 h-4" />
            <span>Upload Occasion Photo</span>
          </button>
        </div>
      </div>

      {/* Main 16:9 Occasion Slide */}
      {active && (
        <div className="bg-white border border-[#E5E0D8] rounded-xl overflow-hidden">
          <div className="relative aspect-[16/9] max-h-[480px] w-full bg-[#1C1917] overflow-hidden">
            <img
              src={active.photoDataUrl}
              alt={active.title}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 via-black/45 to-transparent p-5 sm:p-8 text-white">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="space-y-1 max-w-3xl">
                  <div className="text-xs text-[#FDE68A] font-medium flex flex-wrap items-center gap-2">
                    <span>{active.category}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono-tabular">{active.eventDate}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono-tabular">
                      Slide {safeIdx + 1} of {occasions.length}
                    </span>
                  </div>
                  <h3 className="font-display text-xl sm:text-2xl font-bold text-white">
                    {active.title}
                  </h3>
                  {active.titleHi && (
                    <p className="text-sm sm:text-base font-medium text-[#E0E7FF]">
                      {active.titleHi}
                    </p>
                  )}
                  {active.caption && (
                    <p className="text-xs sm:text-sm text-[#E7E5E4] leading-relaxed pt-1">
                      {active.caption}
                    </p>
                  )}
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    onClick={() =>
                      setSlideIdx((prev) => (prev - 1 + occasions.length) % occasions.length)
                    }
                    aria-label="Previous Occasion"
                    className="p-2.5 bg-white/15 hover:bg-white/25 text-white border border-white/25 rounded-lg backdrop-blur-xs transition-colors"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => setSlideIdx((prev) => (prev + 1) % occasions.length)}
                    aria-label="Next Occasion"
                    className="p-2.5 bg-white/15 hover:bg-white/25 text-white border border-white/25 rounded-lg backdrop-blur-xs transition-colors"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                  {isAdmin && (
                    <button
                      onClick={() => openEditModal(active)}
                      aria-label="Edit Occasion"
                      className="p-2.5 bg-[#1E3A8A]/85 hover:bg-[#1E3A8A] text-white rounded-lg transition-colors"
                    >
                      <Edit3 className="w-4 h-4" />
                    </button>
                  )}
                  {isAdmin && occasions.length > 1 && (
                    <button
                      onClick={() => onDeleteOccasion(active.id)}
                      aria-label="Remove Occasion Photo"
                      className="p-2.5 bg-[#991B1B]/80 hover:bg-[#991B1B] text-white rounded-lg transition-colors"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Clickable Occasion Thumbnails Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-3">
        {occasions.map((occ, idx) => (
          <button
            key={occ.id}
            onClick={() => setSlideIdx(idx)}
            className={`text-left p-2 rounded-xl border transition-colors bg-white ${
              idx === safeIdx
                ? 'border-[#1E3A8A] ring-1 ring-[#1E3A8A]'
                : 'border-[#E5E0D8] hover:border-[#A8A29E]'
            }`}
          >
            <div className="aspect-[16/10] rounded-lg overflow-hidden bg-[#F5F0E6] mb-1.5">
              <img
                src={occ.photoDataUrl}
                alt={occ.title}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
            <p className="text-xs font-semibold text-[#1C1917] truncate">{occ.title}</p>
            <p className="text-[11px] text-[#78716C] font-mono-tabular truncate">{occ.eventDate}</p>
          </button>
        ))}
      </div>

      {/* Upload / Edit Occasion Photo Modal */}
      {showUploadModal && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-[#E5E0D8] rounded-xl max-w-lg w-full max-h-[90vh] overflow-y-auto p-6 space-y-5">
            <div className="flex items-center justify-between border-b border-[#E5E0D8] pb-3">
              <div>
                <h3 className="font-display text-xl font-bold text-[#1C1917]">
                  {editingId
                    ? 'Edit Occasion Name & Photo · कार्यक्रम संपादित करें'
                    : 'Upload Occasion Photo · कार्यक्रम फोटो अपलोड'}
                </h3>
                <p className="text-xs text-[#57534E]">
                  Changes appear immediately in the Home Page occasion slide.
                </p>
              </div>
              <button
                onClick={() => setShowUploadModal(false)}
                aria-label="Close"
                className="p-1.5 rounded-lg hover:bg-[#F5F0E6]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-[#44403C] mb-1">
                  Occasion Title (English) *
                </label>
                <input
                  type="text"
                  required
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  placeholder="e.g. Republic Day Celebration 2026"
                  className="w-full px-3 py-2 text-sm border border-[#D6CEBE] rounded-lg focus:outline-none focus:border-[#1E3A8A]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#44403C] mb-1">
                  Title in Hindi (हिंदी शीर्षक)
                </label>
                <input
                  type="text"
                  value={form.titleHi}
                  onChange={(e) => setForm({ ...form, titleHi: e.target.value })}
                  placeholder="उदा. गणतंत्र दिवस समारोह 2026"
                  className="w-full px-3 py-2 text-sm border border-[#D6CEBE] rounded-lg focus:outline-none focus:border-[#1E3A8A]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#44403C] mb-1">
                    Occasion Category *
                  </label>
                  <select
                    value={form.category}
                    onChange={(e) =>
                      setForm({ ...form, category: e.target.value as OccasionCategory })
                    }
                    className="w-full px-3 py-2 text-sm border border-[#D6CEBE] rounded-lg bg-white"
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#44403C] mb-1">
                    Event Date *
                  </label>
                  <input
                    type="date"
                    required
                    value={form.eventDate}
                    onChange={(e) => setForm({ ...form, eventDate: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-[#D6CEBE] rounded-lg font-mono-tabular"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#44403C] mb-1">
                  Short Description / Caption
                </label>
                <textarea
                  rows={2}
                  value={form.caption}
                  onChange={(e) => setForm({ ...form, caption: e.target.value })}
                  placeholder="Brief description of the school event..."
                  className="w-full px-3 py-2 text-sm border border-[#D6CEBE] rounded-lg"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#44403C] mb-1">
                  Select Occasion Photo (JPG / PNG) *
                </label>
                <div className="space-y-3">
                  <label className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-[#1C1917] bg-[#FBF9F5] border border-[#D6CEBE] rounded-lg cursor-pointer hover:bg-[#F2EDE4]">
                    <Upload className="w-4 h-4" />
                    <span>{editingId ? 'Change Occasion Photo' : 'Choose Photo From Device'}</span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleFileChange}
                      className="hidden"
                    />
                  </label>

                  {form.photoDataUrl && (
                    <div className="aspect-[16/9] rounded-lg overflow-hidden border border-[#D6CEBE] bg-[#F5F0E6]">
                      <img
                        src={form.photoDataUrl}
                        alt="Occasion preview"
                        className="w-full h-full object-cover"
                      />
                    </div>
                  )}
                </div>
                {photoError && <p className="text-xs text-[#B91C1C] mt-1">{photoError}</p>}
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-[#E5E0D8]">
                <button
                  type="button"
                  onClick={() => setShowUploadModal(false)}
                  className="px-4 py-2 text-xs font-semibold text-[#44403C] border border-[#D6CEBE] rounded-lg hover:bg-[#F5F0E6]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 text-xs font-semibold text-white bg-[#1E3A8A] rounded-lg hover:bg-[#172554] disabled:opacity-60"
                >
                  {submitting
                    ? 'Saving...'
                    : editingId
                      ? 'Save Occasion Changes'
                      : 'Upload & Show in Slide'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </section>
  );
};

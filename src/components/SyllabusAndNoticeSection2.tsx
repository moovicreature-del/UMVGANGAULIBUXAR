import React, { useState } from 'react';
import { Edit3, Plus, Printer, Trash2 } from 'lucide-react';
import { NoticeCategory, SchoolNotice, SyllabusEntry } from '../types';
import { useLanguage } from '../contexts/LanguageContext';
import { SubmitFingerTap } from './SubmitFingerTap';

interface SyllabusAndNoticeSectionProps {
  syllabusList: SyllabusEntry[];
  notices: SchoolNotice[];
  isAdmin: boolean;
  onAddSyllabus: (entry: Omit<SyllabusEntry, 'id'>) => Promise<unknown>;
  onDeleteSyllabus: (id: string) => Promise<unknown>;
  onAddNotice: (notice: Omit<SchoolNotice, 'id'>) => Promise<unknown>;
  onUpdateNotice: (notice: SchoolNotice) => Promise<unknown>;
  onDeleteNotice: (id: string) => Promise<unknown>;
}

type SubTab = 'syllabus' | 'notice-board';

export const SyllabusAndNoticeSection: React.FC<SyllabusAndNoticeSectionProps> = ({
  syllabusList,
  notices,
  isAdmin,
  onAddSyllabus,
  onDeleteSyllabus,
  onAddNotice,
  onUpdateNotice,
  onDeleteNotice,
}) => {
  const { isHi, t } = useLanguage();
  const [activeTab, setActiveTab] = useState<SubTab>('syllabus');

  // Syllabus filters & form
  const [classFilter, setClassFilter] = useState('All');
  const [showAddSyllabus, setShowAddSyllabus] = useState(false);
  const [sylForm, setSylForm] = useState({
    className: 'Class 10',
    stream: 'General',
    subject: '',
    subjectCode: '',
    medium: 'Hindi / English',
    bookName: '',
    chaptersSummary: '',
    academicYear: '2026-27',
  });

  // Notice filters & form
  const [noticeFilter, setNoticeFilter] = useState('All');
  const [showAddNotice, setShowAddNotice] = useState(false);
  const [editingNoticeId, setEditingNoticeId] = useState<string | null>(null);
  const [noticeForm, setNoticeForm] = useState({
    title: '',
    titleHi: '',
    category: 'General' as NoticeCategory,
    noticeNumber: `UMVG/2026/${115 + notices.length}`,
    publishDate: new Date().toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    }),
    summary: '',
    isUrgent: false,
  });

  const filteredSyllabus = syllabusList.filter(
    (s) => classFilter === 'All' || s.className === classFilter
  );

  const filteredNotices = notices.filter(
    (n) => noticeFilter === 'All' || n.category === noticeFilter
  );

  const handleSaveSyllabus = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sylForm.subject.trim() || !sylForm.chaptersSummary.trim()) return;
    try {
      await onAddSyllabus(sylForm);
    } finally {
      setShowAddSyllabus(false);
      setSylForm({
        className: 'Class 10',
        stream: 'General',
        subject: '',
        subjectCode: '',
        medium: 'Hindi / English',
        bookName: '',
        chaptersSummary: '',
        academicYear: '2026-27',
      });
    }
  };

  const handleSaveNotice = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!noticeForm.title.trim() || !noticeForm.summary.trim()) return;
    try {
      if (editingNoticeId) {
        await onUpdateNotice({ id: editingNoticeId, ...noticeForm });
      } else {
        await onAddNotice(noticeForm);
      }
    } finally {
      setEditingNoticeId(null);
      setShowAddNotice(false);
      setNoticeForm({
        title: '',
        titleHi: '',
        category: 'General',
        noticeNumber: `UMVG/2026/${116 + notices.length}`,
        publishDate: new Date().toLocaleDateString('en-IN', {
          day: '2-digit',
          month: 'short',
          year: 'numeric',
        }),
        summary: '',
        isUrgent: false,
      });
    }
  };

  const handleEditNoticeClick = (n: SchoolNotice) => {
    setEditingNoticeId(n.id);
    setNoticeForm({
      title: n.title,
      titleHi: n.titleHi || '',
      category: n.category,
      noticeNumber: n.noticeNumber || '',
      publishDate: n.publishDate,
      summary: n.summary,
      isUrgent: n.isUrgent,
    });
    setShowAddNotice(true);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 space-y-8">
      <div className="no-print flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-[#E5E0D8] pb-5">
        <div className="space-y-1">
          <p className="text-xs uppercase tracking-widest text-[#9A3412] font-semibold">
            {t(
              'SCERT / BSEB Curriculum & Circulars · पाठ्यक्रम व सूचना पट्ट',
              'एससीईआरटी / बिहार बोर्ड पाठ्यक्रम एवं सूचना पट्ट'
            )}
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#1C1917]">
            {t('Syllabus & Official Notice Board', 'पाठ्यक्रम एवं आधिकारिक सूचना पट्ट')}
          </h1>
        </div>

        <div className="flex items-center gap-1 p-1 bg-[#F2EDE4] rounded-lg border border-[#E5E0D8]">
          <button
            onClick={() => setActiveTab('syllabus')}
            className={`px-4 py-2 text-xs font-semibold rounded-md transition-colors ${
              activeTab === 'syllabus'
                ? 'bg-white text-[#1E3A8A] shadow-xs'
                : 'text-[#57534E] hover:text-[#1C1917]'
            }`}
          >
            {t('Syllabus (पाठ्यक्रम)', 'पाठ्यक्रम (Syllabus)')}
          </button>
          <button
            onClick={() => setActiveTab('notice-board')}
            className={`px-4 py-2 text-xs font-semibold rounded-md transition-colors ${
              activeTab === 'notice-board'
                ? 'bg-white text-[#1E3A8A] shadow-xs'
                : 'text-[#57534E] hover:text-[#1C1917]'
            }`}
          >
            {t('Notice Board (सूचना पट्ट)', 'सूचना पट्ट (Notice Board)')}
          </button>
        </div>
      </div>

      {/* TAB 1: SYLLABUS */}
      {activeTab === 'syllabus' && (
        <div className="space-y-6">
          <div className="no-print flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-1 p-1 bg-[#F2EDE4] rounded-lg border border-[#E5E0D8]">
              {['All', 'Class 9', 'Class 10', 'Class 11', 'Class 12'].map((cls) => (
                <button
                  key={cls}
                  onClick={() => setClassFilter(cls)}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors ${
                    classFilter === cls
                      ? 'bg-white text-[#1C1917] shadow-xs'
                      : 'text-[#57534E] hover:text-[#1C1917]'
                  }`}
                >
                  {cls}
                </button>
              ))}
            </div>

            <button
              onClick={() => setShowAddSyllabus(!showAddSyllabus)}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#1E3A8A] rounded-lg hover:bg-[#172554]"
            >
              <Plus className="w-4 h-4" />
              <span>
                {showAddSyllabus
                  ? t('Cancel', 'रद्द करें')
                  : t('Add Subject Syllabus', 'विषय पाठ्यक्रम जोड़ें')}
              </span>
            </button>
          </div>

          {showAddSyllabus && (
            <form
              autoComplete="off"
              onSubmit={handleSaveSyllabus}
              className="bg-white border border-[#E5E0D8] rounded-xl p-6 space-y-4"
            >
              <h2 className="font-display text-lg font-bold text-[#1C1917]">
                Add Bihar Board Syllabus Entry
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#44403C] mb-1">Class *</label>
                  <select
                    value={sylForm.className}
                    onChange={(e) => setSylForm({ ...sylForm, className: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-[#D6CEBE] rounded-lg bg-white"
                  >
                    {['Class 9', 'Class 10', 'Class 11', 'Class 12'].map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#44403C] mb-1">Stream</label>
                  <select
                    value={sylForm.stream}
                    onChange={(e) => setSylForm({ ...sylForm, stream: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-[#D6CEBE] rounded-lg bg-white"
                  >
                    <option value="General">General</option>
                    <option value="Science">Science</option>
                    <option value="Arts">Arts</option>
                    <option value="Commerce">Commerce</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#44403C] mb-1">
                    Subject Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={sylForm.subject}
                    onChange={(e) => setSylForm({ ...sylForm, subject: e.target.value })}
                    placeholder="e.g. Biology (जीव विज्ञान)"
                    className="w-full px-3 py-2 text-sm border border-[#D6CEBE] rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#44403C] mb-1">
                    Subject Code
                  </label>
                  <input
                    type="text"
                    value={sylForm.subjectCode}
                    onChange={(e) => setSylForm({ ...sylForm, subjectCode: e.target.value })}
                    placeholder="e.g. 119"
                    className="w-full px-3 py-2 text-sm border border-[#D6CEBE] rounded-lg font-mono-tabular"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-[#44403C] mb-1">
                    Prescribed Textbook (SCERT / NCERT)
                  </label>
                  <input
                    type="text"
                    value={sylForm.bookName}
                    onChange={(e) => setSylForm({ ...sylForm, bookName: e.target.value })}
                    placeholder="NCERT Class 12 Biology"
                    className="w-full px-3 py-2 text-sm border border-[#D6CEBE] rounded-lg"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-[#44403C] mb-1">
                    Chapters & Units Summary *
                  </label>
                  <textarea
                    rows={3}
                    required
                    value={sylForm.chaptersSummary}
                    onChange={(e) => setSylForm({ ...sylForm, chaptersSummary: e.target.value })}
                    placeholder="List chapters and practical topics..."
                    className="w-full px-3 py-2 text-sm border border-[#D6CEBE] rounded-lg"
                  />
                </div>
              </div>
              <div className="flex justify-end">
                <button
                  type="submit"
                  className="submit-finger-btn inline-flex items-center gap-2 px-5 py-2 text-xs font-semibold text-white bg-[#1E3A8A] rounded-lg hover:bg-[#172554]"
                >
                  <span>Save Syllabus</span>
                  <SubmitFingerTap />
                </button>
              </div>
            </form>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {filteredSyllabus.map((item) => (
              <div
                key={item.id}
                className="bg-white border border-[#E5E0D8] rounded-xl p-6 space-y-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="text-xs text-[#78716C] flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-[#9A3412]">{item.className}</span>
                    {item.stream && item.stream !== 'General' && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>{item.stream}</span>
                      </>
                    )}
                    {item.subjectCode && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono-tabular">Code {item.subjectCode}</span>
                      </>
                    )}
                    <span aria-hidden="true">·</span>
                    <span className="font-mono-tabular">{item.academicYear}</span>
                  </div>
                  {isAdmin && (
                    <button
                      type="button"
                      onClick={() => onDeleteSyllabus(item.id)}
                      aria-label="Delete syllabus"
                      className="no-print text-xs text-[#B91C1C] hover:underline inline-flex items-center gap-1"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Delete</span>
                    </button>
                  )}
                </div>

                <h3 className="font-display text-lg font-bold text-[#1C1917]">{item.subject}</h3>

                {item.bookName && (
                  <p className="text-xs font-medium text-[#1E3A8A]">Book: {item.bookName}</p>
                )}

                <p className="text-sm text-[#44403C] leading-relaxed">{item.chaptersSummary}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 2: NOTICE BOARD */}
      {activeTab === 'notice-board' && (
        <div className="space-y-6">
          <div className="no-print flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-1 p-1 bg-[#F2EDE4] rounded-lg border border-[#E5E0D8]">
              {['All', 'Exam', 'Admission', 'Scholarship', 'Bihar Govt Order', 'General'].map(
                (cat) => (
                  <button
                    key={cat}
                    onClick={() => setNoticeFilter(cat)}
                    className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors ${
                      noticeFilter === cat
                        ? 'bg-white text-[#1C1917] shadow-xs'
                        : 'text-[#57534E] hover:text-[#1C1917]'
                    }`}
                  >
                    {cat}
                  </button>
                )
              )}
            </div>

            <button
              onClick={() => {
                setEditingNoticeId(null);
                setShowAddNotice(!showAddNotice);
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#9A3412] rounded-lg hover:bg-[#7C2D12]"
            >
              <Plus className="w-4 h-4" />
              <span>{showAddNotice ? 'Cancel' : 'Publish New Notice'}</span>
            </button>
          </div>

          {showAddNotice && (
            <form
              autoComplete="off"
              onSubmit={handleSaveNotice}
              className="bg-white border border-[#E5E0D8] rounded-xl p-6 space-y-4"
            >
              <h2 className="font-display text-lg font-bold text-[#1C1917]">
                {editingNoticeId
                  ? 'Edit School Notice (सूचना संपादित करें)'
                  : 'Publish School Notice (सूचना जारी करें)'}
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#44403C] mb-1">
                    Notice Title (English) *
                  </label>
                  <input
                    type="text"
                    required
                    value={noticeForm.title}
                    onChange={(e) => setNoticeForm({ ...noticeForm, title: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-[#D6CEBE] rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#44403C] mb-1">
                    Title in Hindi (हिंदी शीर्षक)
                  </label>
                  <input
                    type="text"
                    value={noticeForm.titleHi}
                    onChange={(e) => setNoticeForm({ ...noticeForm, titleHi: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-[#D6CEBE] rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#44403C] mb-1">
                    Category
                  </label>
                  <select
                    value={noticeForm.category}
                    onChange={(e) =>
                      setNoticeForm({ ...noticeForm, category: e.target.value as NoticeCategory })
                    }
                    className="w-full px-3 py-2 text-sm border border-[#D6CEBE] rounded-lg bg-white"
                  >
                    <option value="General">General</option>
                    <option value="Exam">Exam</option>
                    <option value="Admission">Admission</option>
                    <option value="Scholarship">Scholarship / DBT</option>
                    <option value="Holiday">Holiday</option>
                    <option value="Bihar Govt Order">Bihar Govt Order</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#44403C] mb-1">
                    Circular / Memo Number
                  </label>
                  <input
                    type="text"
                    value={noticeForm.noticeNumber}
                    onChange={(e) => setNoticeForm({ ...noticeForm, noticeNumber: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-[#D6CEBE] rounded-lg font-mono-tabular"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-[#44403C] mb-1">
                    Notice Details / Circular Body *
                  </label>
                  <textarea
                    rows={3}
                    required
                    value={noticeForm.summary}
                    onChange={(e) => setNoticeForm({ ...noticeForm, summary: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-[#D6CEBE] rounded-lg"
                  />
                </div>
                <div className="sm:col-span-2 flex items-center gap-2">
                  <input
                    id="urgentCheck"
                    type="checkbox"
                    checked={noticeForm.isUrgent}
                    onChange={(e) => setNoticeForm({ ...noticeForm, isUrgent: e.target.checked })}
                  />
                  <label htmlFor="urgentCheck" className="text-xs font-semibold text-[#44403C]">
                    Mark as Urgent / Priority Notice
                  </label>
                </div>
              </div>
              <div className="flex justify-end">
                <button
                  type="submit"
                  className="submit-finger-btn inline-flex items-center gap-2 px-5 py-2 text-xs font-semibold text-white bg-[#9A3412] rounded-lg hover:bg-[#7C2D12]"
                >
                  <span>{editingNoticeId ? 'Update Notice' : 'Publish Notice'}</span>
                  <SubmitFingerTap />
                </button>
              </div>
            </form>
          )}

          <div className="space-y-4">
            {filteredNotices.map((n) => (
              <article
                key={n.id}
                className="bg-white border border-[#E5E0D8] rounded-xl p-6 space-y-2.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-xs text-[#78716C] flex flex-wrap items-center gap-2">
                    {n.isUrgent && <span className="font-bold text-[#B91C1C]">URGENT</span>}
                    {n.isUrgent && <span aria-hidden="true">·</span>}
                    <span className="font-semibold text-[#1E3A8A]">{n.category}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono-tabular">{n.publishDate}</span>
                    {n.noticeNumber && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono-tabular">Memo: {n.noticeNumber}</span>
                      </>
                    )}
                  </div>
                  <div className="no-print flex items-center gap-3">
                    {isAdmin && (
                      <>
                        <button
                          type="button"
                          onClick={() => handleEditNoticeClick(n)}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-[#1E3A8A] hover:underline"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                          <span>Edit</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteNotice(n.id)}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-[#B91C1C] hover:underline"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Delete</span>
                        </button>
                      </>
                    )}
                    <button
                      onClick={() => window.print()}
                      className="inline-flex items-center gap-1 text-xs font-medium text-[#57534E] hover:text-[#1C1917]"
                    >
                      <Printer className="w-3.5 h-3.5" />
                      <span>Print</span>
                    </button>
                  </div>
                </div>

                <h3 className="font-display text-lg font-bold text-[#1C1917]">{n.title}</h3>
                {n.titleHi && <p className="text-sm font-medium text-[#1E3A8A]">{n.titleHi}</p>}
                <p className="text-sm text-[#44403C] leading-relaxed">{n.summary}</p>
              </article>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

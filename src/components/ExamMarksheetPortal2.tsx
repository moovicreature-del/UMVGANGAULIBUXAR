import React, { useState } from 'react';
import { Printer, Plus, Trash2, Upload, Search, CheckCircle2, Globe, Lock } from 'lucide-react';
import {
  ExamSchedule,
  ExamScheduleEntry,
  MarksheetRecord,
  SchoolSettings,
  SubjectMark,
} from '../types';
import { readSmallAttachment } from '../utils/imageCompress';

interface ExamAndMarksheetSectionProps {
  settings: SchoolSettings;
  logoUrl: string;
  examSchedules: ExamSchedule[];
  marksheets: MarksheetRecord[];
  isAdmin: boolean;
  onSaveMarksheet: (
    record: Omit<MarksheetRecord, 'id'> & { id?: string }
  ) => Promise<unknown>;
  onTogglePublishMarksheet: (id: string, nextPublished: boolean) => Promise<void>;
  onToggleMarksheetApproval: (id: string, approved: boolean) => Promise<unknown>;
  onDeleteMarksheet: (id: string) => Promise<unknown>;
  onAddExamSchedule: (schedule: Omit<ExamSchedule, 'id'>) => Promise<unknown>;
  onToggleExamApproval: (id: string, approved: boolean) => Promise<unknown>;
  onDeleteExamSchedule: (id: string) => Promise<unknown>;
  onRequestDownload: (
    documentTitle: string,
    isApprovedByAdmin: boolean,
    onApproved: () => void
  ) => void;
}

type SubTab = 'result-portal' | 'marksheet-maker' | 'exam-schedule';

function computeGrade(marks: number, max: number): string {
  const pct = max > 0 ? (marks / max) * 100 : 0;
  if (pct >= 80) return 'A+';
  if (pct >= 70) return 'A';
  if (pct >= 60) return 'B+';
  if (pct >= 45) return 'B';
  if (pct >= 30) return 'C';
  return 'F';
}

const PRESET_SUBJECTS: Record<string, SubjectMark[]> = {
  'Class 10': [
    { name: 'Hindi', code: '101', maxMarks: 100, passMarks: 30, theoryMarks: 75, practicalMarks: 0, totalMarks: 75, grade: 'A' },
    { name: 'Sanskrit', code: '105', maxMarks: 100, passMarks: 30, theoryMarks: 72, practicalMarks: 0, totalMarks: 72, grade: 'A' },
    { name: 'Mathematics', code: '110', maxMarks: 100, passMarks: 30, theoryMarks: 82, practicalMarks: 0, totalMarks: 82, grade: 'A+' },
    { name: 'Science', code: '112', maxMarks: 100, passMarks: 30, theoryMarks: 60, practicalMarks: 18, totalMarks: 78, grade: 'A' },
    { name: 'Social Science', code: '111', maxMarks: 100, passMarks: 30, theoryMarks: 62, practicalMarks: 18, totalMarks: 80, grade: 'A+' },
  ],
  'Class 12 Science': [
    { name: 'Hindi', code: '106', maxMarks: 100, passMarks: 30, theoryMarks: 78, practicalMarks: 0, totalMarks: 78, grade: 'A' },
    { name: 'English', code: '105', maxMarks: 100, passMarks: 30, theoryMarks: 74, practicalMarks: 0, totalMarks: 74, grade: 'A' },
    { name: 'Physics', code: '117', maxMarks: 100, passMarks: 33, theoryMarks: 52, practicalMarks: 26, totalMarks: 78, grade: 'A' },
    { name: 'Chemistry', code: '118', maxMarks: 100, passMarks: 33, theoryMarks: 50, practicalMarks: 27, totalMarks: 77, grade: 'A' },
    { name: 'Mathematics', code: '121', maxMarks: 100, passMarks: 30, theoryMarks: 84, practicalMarks: 0, totalMarks: 84, grade: 'A+' },
  ],
  'Class 12 Arts': [
    { name: 'Hindi', code: '306', maxMarks: 100, passMarks: 30, theoryMarks: 76, practicalMarks: 0, totalMarks: 76, grade: 'A' },
    { name: 'English', code: '305', maxMarks: 100, passMarks: 30, theoryMarks: 70, practicalMarks: 0, totalMarks: 70, grade: 'A' },
    { name: 'History', code: '321', maxMarks: 100, passMarks: 30, theoryMarks: 78, practicalMarks: 0, totalMarks: 78, grade: 'A' },
    { name: 'Political Science', code: '322', maxMarks: 100, passMarks: 30, theoryMarks: 74, practicalMarks: 0, totalMarks: 74, grade: 'A' },
    { name: 'Geography', code: '323', maxMarks: 100, passMarks: 33, theoryMarks: 52, practicalMarks: 26, totalMarks: 78, grade: 'A' },
  ],
};

export const ExamAndMarksheetSection: React.FC<ExamAndMarksheetSectionProps> = ({
  settings,
  logoUrl,
  examSchedules,
  marksheets,
  isAdmin,
  onSaveMarksheet,
  onTogglePublishMarksheet,
  onToggleMarksheetApproval,
  onDeleteMarksheet,
  onAddExamSchedule,
  onToggleExamApproval,
  onDeleteExamSchedule,
  onRequestDownload,
}) => {
  const [activeTab, setActiveTab] = useState<SubTab>('result-portal');

  // Result Search State
  const publishedMarksheets = marksheets.filter((m) => m.isPublished);
  const [searchRoll, setSearchRoll] = useState(publishedMarksheets[0]?.rollNo || '260101');
  const [searchClass, setSearchClass] = useState('All');
  const [activeResult, setActiveResult] = useState<MarksheetRecord | null>(
    publishedMarksheets[0] || null
  );

  // Marksheet Maker State
  const [makerMeta, setMakerMeta] = useState({
    rollCode: settings.bsebCode || '74042',
    rollNo: '260105',
    registrationNo: '74042-00188-26',
    studentName: 'Rohit Kumar Pandey',
    fatherName: 'Dinesh Kumar Pandey',
    motherName: 'Sunita Devi',
    dob: '2010-06-15',
    className: 'Class 10',
    stream: 'General',
    examName: 'Annual Examination 2026',
    session: '2026-27',
    isPublished: true,
  });
  const [makerSubjects, setMakerSubjects] = useState<SubjectMark[]>(PRESET_SUBJECTS['Class 10']);
  const [savingMs, setSavingMs] = useState(false);

  // Exam Schedule Upload State
  const [showUploadSchedule, setShowUploadSchedule] = useState(false);
  const [scheduleForm, setScheduleForm] = useState({
    title: '',
    examType: 'Annual' as ExamSchedule['examType'],
    className: 'Class 10',
    session: '2026-27',
    startDate: '',
    endDate: '',
    attachmentName: '',
    attachmentDataUrl: '',
  });
  const [scheduleEntries, setScheduleEntries] = useState<ExamScheduleEntry[]>([
    {
      date: '15 Feb 2027',
      day: 'Monday',
      shift: '1st Sitting (09:30 AM - 12:45 PM)',
      subject: 'Hindi',
      subjectCode: '101',
    },
  ]);
  const [uploadError, setUploadError] = useState('');

  // Computed totals for Marksheet Maker
  const computedTotals = (() => {
    const totalObtained = makerSubjects.reduce((acc, s) => acc + s.totalMarks, 0);
    const totalMax = makerSubjects.reduce((acc, s) => acc + s.maxMarks, 0);
    const percentage = totalMax > 0 ? Number(((totalObtained / totalMax) * 100).toFixed(2)) : 0;
    const failedCount = makerSubjects.filter((s) => s.totalMarks < s.passMarks).length;
    const resultStatus: 'PASS' | 'COMPARTMENT' | 'FAIL' =
      failedCount === 0 ? 'PASS' : failedCount <= 2 ? 'COMPARTMENT' : 'FAIL';
    const division =
      resultStatus !== 'PASS'
        ? 'Needs Improvement'
        : percentage >= 60
        ? '1st Division'
        : percentage >= 45
        ? '2nd Division'
        : '3rd Division';
    return { totalObtained, totalMax, percentage, division, resultStatus };
  })();

  const handleSearchResult = (e: React.FormEvent) => {
    e.preventDefault();
    const found = publishedMarksheets.find(
      (m) =>
        m.rollNo.trim().toLowerCase() === searchRoll.trim().toLowerCase() &&
        (searchClass === 'All' || m.className === searchClass)
    );
    setActiveResult(found || null);
  };

  const handleSubjectMarkChange = (
    idx: number,
    field: 'name' | 'code' | 'theoryMarks' | 'practicalMarks' | 'maxMarks' | 'passMarks',
    value: string
  ) => {
    setMakerSubjects((prev) =>
      prev.map((sub, i) => {
        if (i !== idx) return sub;
        const next = { ...sub };
        if (field === 'name' || field === 'code') {
          next[field] = value;
        } else {
          const num = Math.max(0, Number(value) || 0);
          next[field] = num;
          next.totalMarks = next.theoryMarks + next.practicalMarks;
          next.grade = computeGrade(next.totalMarks, next.maxMarks);
        }
        return next;
      })
    );
  };

  const handleSaveMarksheet = async (publishNow: boolean) => {
    setSavingMs(true);
    try {
      await onSaveMarksheet({
        ...makerMeta,
        subjects: makerSubjects,
        ...computedTotals,
        isPublished: publishNow,
      });
    } finally {
      setSavingMs(false);
    }
  };

  const handleAttachmentUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadError('');
    try {
      const dataUrl = await readSmallAttachment(file);
      setScheduleForm((prev) => ({
        ...prev,
        attachmentName: file.name,
        attachmentDataUrl: dataUrl,
      }));
    } catch (err: any) {
      setUploadError(err?.message || 'File too large.');
    }
  };

  const handleSaveSchedule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!scheduleForm.title.trim()) return;
    await onAddExamSchedule({
      ...scheduleForm,
      entries: scheduleEntries.filter((r) => r.subject.trim() && r.date.trim()),
    });
    setShowUploadSchedule(false);
    setScheduleForm({
      title: '',
      examType: 'Annual',
      className: 'Class 10',
      session: '2026-27',
      startDate: '',
      endDate: '',
      attachmentName: '',
      attachmentDataUrl: '',
    });
  };

  const renderMarksheetCard = (ms: MarksheetRecord) => (
    <div className="print-only-area bg-white border-2 border-[#1C1917] rounded-xl p-6 sm:p-8 space-y-6">
      <div className="flex flex-col sm:flex-row items-center gap-4 border-b-2 border-[#1C1917] pb-4">
        <img
          src={logoUrl}
          alt={`${settings.schoolNameEn} Logo`}
          referrerPolicy="no-referrer"
          className="w-16 h-16 sm:w-20 sm:h-20 rounded-full object-contain bg-white border border-[#D6CEBE] p-0.5 shrink-0"
        />
        <div className="flex-1 text-center space-y-1">
          <p className="text-xs uppercase tracking-widest text-[#9A3412] font-semibold">
            Department of Education · Government of Bihar · BSEB Code {ms.rollCode}
          </p>
          <h3 className="font-display text-xl sm:text-2xl font-bold text-[#1C1917]">
            {settings.schoolNameEn}
          </h3>
          <p className="text-base font-semibold text-[#1E3A8A]">{settings.schoolNameHi}</p>
          <p className="text-sm font-bold uppercase tracking-wider text-[#1C1917] pt-1">
            Statement of Marks · {ms.examName} ({ms.session})
          </p>
        </div>
        <div className="hidden sm:block w-20 shrink-0 text-right font-mono-tabular text-[11px] text-[#57534E]">
          <p>UDISE</p>
          <p className="font-semibold text-[#1C1917]">{settings.udiseCode}</p>
        </div>
      </div>

      <dl className="grid grid-cols-1 sm:grid-cols-3 gap-x-6 gap-y-3 text-sm border-b border-[#E5E0D8] pb-4">
        <div>
          <dt className="text-xs text-[#78716C]">Student Name</dt>
          <dd className="font-bold text-[#1C1917]">{ms.studentName}</dd>
        </div>
        <div>
          <dt className="text-xs text-[#78716C]">Roll Code / Roll No</dt>
          <dd className="font-bold font-mono-tabular text-[#1E3A8A]">
            {ms.rollCode} / {ms.rollNo}
          </dd>
        </div>
        <div>
          <dt className="text-xs text-[#78716C]">Class & Stream</dt>
          <dd className="font-semibold text-[#1C1917]">
            {ms.className} ({ms.stream || 'General'})
          </dd>
        </div>
        <div>
          <dt className="text-xs text-[#78716C]">Father's Name</dt>
          <dd className="text-[#1C1917]">{ms.fatherName}</dd>
        </div>
        <div>
          <dt className="text-xs text-[#78716C]">Mother's Name</dt>
          <dd className="text-[#1C1917]">{ms.motherName || '—'}</dd>
        </div>
        <div>
          <dt className="text-xs text-[#78716C]">Registration No</dt>
          <dd className="font-mono-tabular text-[#1C1917]">{ms.registrationNo || '—'}</dd>
        </div>
      </dl>

      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse text-sm">
          <thead>
            <tr className="border-b-2 border-[#1C1917] text-xs uppercase text-[#44403C]">
              <th className="py-2 pr-3">Code</th>
              <th className="py-2 pr-3">Subject</th>
              <th className="py-2 pr-3 text-right">Full Marks</th>
              <th className="py-2 pr-3 text-right">Pass</th>
              <th className="py-2 pr-3 text-right">Theory</th>
              <th className="py-2 pr-3 text-right">Practical</th>
              <th className="py-2 pr-3 text-right">Total</th>
              <th className="py-2 text-right">Grade</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E5E0D8] font-mono-tabular">
            {ms.subjects.map((sub, i) => (
              <tr key={i}>
                <td className="py-2.5 pr-3 text-xs text-[#57534E]">{sub.code}</td>
                <td className="py-2.5 pr-3 font-sans font-medium text-[#1C1917]">{sub.name}</td>
                <td className="py-2.5 pr-3 text-right">{sub.maxMarks}</td>
                <td className="py-2.5 pr-3 text-right">{sub.passMarks}</td>
                <td className="py-2.5 pr-3 text-right">{sub.theoryMarks}</td>
                <td className="py-2.5 pr-3 text-right">{sub.practicalMarks}</td>
                <td className="py-2.5 pr-3 text-right font-bold text-[#1C1917]">
                  {sub.totalMarks}
                </td>
                <td className="py-2.5 text-right font-semibold">{sub.grade}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 p-4 rounded-lg bg-[#FBF9F5] border border-[#E5E0D8]">
        <div>
          <p className="text-xs text-[#78716C]">Aggregate Marks</p>
          <p className="text-lg font-bold font-mono-tabular text-[#1C1917]">
            {ms.totalObtained} / {ms.totalMax}
          </p>
        </div>
        <div>
          <p className="text-xs text-[#78716C]">Percentage</p>
          <p className="text-lg font-bold font-mono-tabular text-[#1E3A8A]">{ms.percentage}%</p>
        </div>
        <div>
          <p className="text-xs text-[#78716C]">Division</p>
          <p className="text-base font-bold text-[#1C1917]">{ms.division}</p>
        </div>
        <div>
          <p className="text-xs text-[#78716C]">Final Result</p>
          <p
            className={`text-base font-bold ${
              ms.resultStatus === 'PASS' ? 'text-[#15803D]' : 'text-[#B91C1C]'
            }`}
          >
            {ms.resultStatus}
          </p>
        </div>
      </div>

      <div className="flex items-end justify-between pt-4 text-xs text-[#57534E]">
        <span>Date of Issue: {new Date().toLocaleDateString('en-IN')}</span>
        <div className="flex items-center gap-3 text-right">
          <img
            src={logoUrl}
            alt="Official School Seal"
            referrerPolicy="no-referrer"
            className="w-10 h-10 rounded-full object-contain opacity-85"
          />
          <div>
            <p className="font-semibold text-[#1C1917]">{settings.principalName}</p>
            <p>Pradhanaadhyapak · {settings.schoolNameEn}</p>
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 space-y-8">
      <div className="no-print flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-[#E5E0D8] pb-5">
        <div className="space-y-1">
          <p className="text-xs uppercase tracking-widest text-[#9A3412] font-semibold">
            Examination & Evaluation · परीक्षा एवं अंकपत्र विभाग
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#1C1917]">
            Exam Schedule & Marksheet Portal
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-1 p-1 bg-[#F2EDE4] rounded-lg border border-[#E5E0D8]">
          {[
            { id: 'result-portal' as SubTab, label: 'Marksheet Result' },
            { id: 'marksheet-maker' as SubTab, label: 'Marksheet Maker & Publish' },
            { id: 'exam-schedule' as SubTab, label: 'Exam Schedule Upload' },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`px-3.5 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                activeTab === tab.id
                  ? 'bg-white text-[#1E3A8A] shadow-xs'
                  : 'text-[#57534E] hover:text-[#1C1917]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* TAB 1: RESULT SEARCH */}
      {activeTab === 'result-portal' && (
        <div className="space-y-8">
          <div className="no-print bg-white border border-[#E5E0D8] rounded-xl p-6 space-y-4">
            <form
              onSubmit={handleSearchResult}
              className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-end"
            >
              <div className="sm:col-span-4">
                <label className="block text-xs font-semibold text-[#44403C] mb-1">
                  Select Class
                </label>
                <select
                  value={searchClass}
                  onChange={(e) => setSearchClass(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-[#D6CEBE] rounded-lg bg-white"
                >
                  <option value="All">All Classes</option>
                  <option value="Class 9">Class 9</option>
                  <option value="Class 10">Class 10</option>
                  <option value="Class 11">Class 11</option>
                  <option value="Class 12">Class 12</option>
                </select>
              </div>
              <div className="sm:col-span-5">
                <label className="block text-xs font-semibold text-[#44403C] mb-1">
                  Enter Roll Number (रोल नंबर)
                </label>
                <input
                  type="text"
                  value={searchRoll}
                  onChange={(e) => setSearchRoll(e.target.value)}
                  placeholder="e.g. 260101 or 260201"
                  className="w-full px-3 py-2 text-sm border border-[#D6CEBE] rounded-lg font-mono-tabular"
                />
              </div>
              <div className="sm:col-span-3">
                <button
                  type="submit"
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-[#1E3A8A] rounded-lg hover:bg-[#172554]"
                >
                  <Search className="w-4 h-4" />
                  <span>View Marksheet</span>
                </button>
              </div>
            </form>

            <div className="flex flex-wrap items-center gap-2 text-xs text-[#57534E]">
              <span>Published Roll Numbers:</span>
              {publishedMarksheets.map((m) => (
                <button
                  key={m.id}
                  onClick={() => {
                    setSearchRoll(m.rollNo);
                    setActiveResult(m);
                  }}
                  className="px-2.5 py-1 bg-[#FBF9F5] border border-[#D6CEBE] rounded hover:border-[#1E3A8A] font-mono-tabular text-[#1C1917]"
                >
                  {m.rollNo} ({m.className})
                </button>
              ))}
            </div>
          </div>

          {activeResult ? (
            <div className="space-y-4">
              <div className="no-print flex justify-end">
                <button
                  onClick={() =>
                    onRequestDownload(
                      `Official Marksheet — ${activeResult.studentName} (${activeResult.rollNo})`,
                      activeResult.downloadApproved ?? activeResult.isPublished,
                      () => window.print()
                    )
                  }
                  className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#1E3A8A] rounded-lg hover:bg-[#172554]"
                >
                  <Lock className="w-3.5 h-3.5" />
                  <span>Download / Print Official Marksheet</span>
                </button>
              </div>
              {renderMarksheetCard(activeResult)}
            </div>
          ) : (
            <div className="bg-white border border-[#E5E0D8] rounded-xl p-10 text-center text-sm text-[#57534E]">
              No published marksheet found for Roll Number{' '}
              <span className="font-mono-tabular font-semibold">{searchRoll}</span>.
            </div>
          )}
        </div>
      )}

      {/* TAB 2: MARKSHEET MAKER & PUBLISHING */}
      {activeTab === 'marksheet-maker' && (
        <div className="space-y-8">
          <div className="no-print bg-white border border-[#E5E0D8] rounded-xl p-6 space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E5E0D8] pb-4">
              <div>
                <h2 className="font-display text-xl font-bold text-[#1C1917]">
                  Marksheet Maker & Publisher (अंकपत्र निर्माण)
                </h2>
                <p className="text-xs text-[#57534E]">
                  Enter marks to auto-calculate total, division & grade, then publish to student
                  portal.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {Object.keys(PRESET_SUBJECTS).map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => {
                      setMakerSubjects(PRESET_SUBJECTS[preset]);
                      setMakerMeta((prev) => ({
                        ...prev,
                        className: preset.startsWith('Class 12') ? 'Class 12' : 'Class 10',
                        stream: preset.includes('Science')
                          ? 'Science'
                          : preset.includes('Arts')
                          ? 'Arts'
                          : 'General',
                      }));
                    }}
                    className="px-3 py-1.5 text-xs font-medium bg-[#FBF9F5] border border-[#D6CEBE] rounded-lg hover:bg-[#F2EDE4]"
                  >
                    Load {preset}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div>
                <label className="block text-xs font-semibold text-[#44403C] mb-1">
                  Roll Code
                </label>
                <input
                  type="text"
                  value={makerMeta.rollCode}
                  onChange={(e) => setMakerMeta({ ...makerMeta, rollCode: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-[#D6CEBE] rounded-lg font-mono-tabular"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#44403C] mb-1">Roll No *</label>
                <input
                  type="text"
                  value={makerMeta.rollNo}
                  onChange={(e) => setMakerMeta({ ...makerMeta, rollNo: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-[#D6CEBE] rounded-lg font-mono-tabular"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#44403C] mb-1">
                  Registration No
                </label>
                <input
                  type="text"
                  value={makerMeta.registrationNo}
                  onChange={(e) => setMakerMeta({ ...makerMeta, registrationNo: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-[#D6CEBE] rounded-lg font-mono-tabular"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#44403C] mb-1">
                  Exam Name *
                </label>
                <input
                  type="text"
                  value={makerMeta.examName}
                  onChange={(e) => setMakerMeta({ ...makerMeta, examName: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-[#D6CEBE] rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#44403C] mb-1">
                  Student Name *
                </label>
                <input
                  type="text"
                  value={makerMeta.studentName}
                  onChange={(e) => setMakerMeta({ ...makerMeta, studentName: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-[#D6CEBE] rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#44403C] mb-1">
                  Father's Name *
                </label>
                <input
                  type="text"
                  value={makerMeta.fatherName}
                  onChange={(e) => setMakerMeta({ ...makerMeta, fatherName: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-[#D6CEBE] rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#44403C] mb-1">
                  Mother's Name
                </label>
                <input
                  type="text"
                  value={makerMeta.motherName}
                  onChange={(e) => setMakerMeta({ ...makerMeta, motherName: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-[#D6CEBE] rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#44403C] mb-1">Class</label>
                <select
                  value={makerMeta.className}
                  onChange={(e) => setMakerMeta({ ...makerMeta, className: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-[#D6CEBE] rounded-lg bg-white"
                >
                  {['Class 9', 'Class 10', 'Class 11', 'Class 12'].map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Subject Marks Editor */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-[#1C1917]">Subject-Wise Marks</h3>
                <button
                  type="button"
                  onClick={() =>
                    setMakerSubjects((prev) => [
                      ...prev,
                      {
                        name: 'Additional Subject',
                        code: '199',
                        maxMarks: 100,
                        passMarks: 30,
                        theoryMarks: 70,
                        practicalMarks: 0,
                        totalMarks: 70,
                        grade: 'A',
                      },
                    ])
                  }
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#1E3A8A] hover:underline"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Subject</span>
                </button>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="border-b border-[#E5E0D8] text-xs uppercase text-[#78716C]">
                      <th className="py-2 pr-2">Code</th>
                      <th className="py-2 pr-2">Subject</th>
                      <th className="py-2 pr-2">Max</th>
                      <th className="py-2 pr-2">Pass</th>
                      <th className="py-2 pr-2">Theory</th>
                      <th className="py-2 pr-2">Practical</th>
                      <th className="py-2 pr-2">Total</th>
                      <th className="py-2"></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E5E0D8]">
                    {makerSubjects.map((sub, idx) => (
                      <tr key={idx}>
                        <td className="py-2 pr-2 w-20">
                          <input
                            type="text"
                            value={sub.code}
                            onChange={(e) => handleSubjectMarkChange(idx, 'code', e.target.value)}
                            className="w-full px-2 py-1 text-xs border border-[#D6CEBE] rounded font-mono-tabular"
                          />
                        </td>
                        <td className="py-2 pr-2">
                          <input
                            type="text"
                            value={sub.name}
                            onChange={(e) => handleSubjectMarkChange(idx, 'name', e.target.value)}
                            className="w-full px-2 py-1 text-xs border border-[#D6CEBE] rounded"
                          />
                        </td>
                        <td className="py-2 pr-2 w-16">
                          <input
                            type="number"
                            value={sub.maxMarks}
                            onChange={(e) =>
                              handleSubjectMarkChange(idx, 'maxMarks', e.target.value)
                            }
                            className="w-full px-2 py-1 text-xs border border-[#D6CEBE] rounded font-mono-tabular"
                          />
                        </td>
                        <td className="py-2 pr-2 w-16">
                          <input
                            type="number"
                            value={sub.passMarks}
                            onChange={(e) =>
                              handleSubjectMarkChange(idx, 'passMarks', e.target.value)
                            }
                            className="w-full px-2 py-1 text-xs border border-[#D6CEBE] rounded font-mono-tabular"
                          />
                        </td>
                        <td className="py-2 pr-2 w-20">
                          <input
                            type="number"
                            value={sub.theoryMarks}
                            onChange={(e) =>
                              handleSubjectMarkChange(idx, 'theoryMarks', e.target.value)
                            }
                            className="w-full px-2 py-1 text-xs border border-[#D6CEBE] rounded font-mono-tabular"
                          />
                        </td>
                        <td className="py-2 pr-2 w-20">
                          <input
                            type="number"
                            value={sub.practicalMarks}
                            onChange={(e) =>
                              handleSubjectMarkChange(idx, 'practicalMarks', e.target.value)
                            }
                            className="w-full px-2 py-1 text-xs border border-[#D6CEBE] rounded font-mono-tabular"
                          />
                        </td>
                        <td className="py-2 pr-2 font-mono-tabular font-bold text-[#1C1917]">
                          {sub.totalMarks} ({sub.grade})
                        </td>
                        <td className="py-2 text-right">
                          {makerSubjects.length > 1 && (
                            <button
                              type="button"
                              onClick={() =>
                                setMakerSubjects((prev) => prev.filter((_, i) => i !== idx))
                              }
                              className="p-1 text-[#B91C1C] hover:bg-[#FEF2F2] rounded"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-[#E5E0D8]">
              <div className="text-sm font-mono-tabular text-[#1C1917]">
                Total:{' '}
                <strong>
                  {computedTotals.totalObtained}/{computedTotals.totalMax}
                </strong>{' '}
                · <strong>{computedTotals.percentage}%</strong> ·{' '}
                <strong>{computedTotals.division}</strong> ({computedTotals.resultStatus})
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  disabled={savingMs}
                  onClick={() => handleSaveMarksheet(false)}
                  className="px-4 py-2 text-xs font-semibold text-[#1C1917] border border-[#D6CEBE] rounded-lg hover:bg-[#F5F0E6]"
                >
                  Save as Draft
                </button>
                <button
                  type="button"
                  disabled={savingMs}
                  onClick={() => handleSaveMarksheet(true)}
                  className="inline-flex items-center gap-2 px-5 py-2 text-xs font-semibold text-white bg-[#15803D] rounded-lg hover:bg-[#166534]"
                >
                  <Globe className="w-4 h-4" />
                  <span>Publish Marksheet Online</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onRequestDownload(
                      `Marksheet Preview — ${makerMeta.studentName}`,
                      isAdmin,
                      () => window.print()
                    )
                  }
                  className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#1E3A8A] rounded-lg hover:bg-[#172554]"
                >
                  <Printer className="w-4 h-4" />
                  <span>Print Preview</span>
                </button>
              </div>
            </div>
          </div>

          {/* Live Printable Preview */}
          {renderMarksheetCard({
            id: 'preview',
            ...makerMeta,
            subjects: makerSubjects,
            ...computedTotals,
          })}

          {/* Manage All Created Marksheets */}
          <div className="no-print bg-white border border-[#E5E0D8] rounded-xl p-6 space-y-4">
            <h3 className="font-display text-lg font-bold text-[#1C1917]">
              Marksheet Publishing Registry ({marksheets.length})
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-[#E5E0D8] text-xs uppercase text-[#78716C]">
                    <th className="py-2 pr-3">Roll No</th>
                    <th className="py-2 pr-3">Student</th>
                    <th className="py-2 pr-3">Class</th>
                    <th className="py-2 pr-3">Marks</th>
                    <th className="py-2 pr-3">Download</th>
                    <th className="py-2 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5E0D8]">
                  {marksheets.map((ms) => {
                    const approved = ms.downloadApproved ?? ms.isPublished;
                    return (
                      <tr key={ms.id}>
                        <td className="py-2.5 pr-3 font-mono-tabular font-semibold">
                          {ms.rollNo}
                        </td>
                        <td className="py-2.5 pr-3 font-medium">{ms.studentName}</td>
                        <td className="py-2.5 pr-3">{ms.className}</td>
                        <td className="py-2.5 pr-3 font-mono-tabular">
                          {ms.totalObtained}/{ms.totalMax} ({ms.percentage}%)
                        </td>
                        <td className="py-2.5 pr-3 font-semibold text-xs">
                          <span className={approved ? 'text-[#15803D]' : 'text-[#B45309]'}>
                            {approved ? 'Approved' : 'Held / Draft'}
                          </span>
                        </td>
                        <td className="py-2.5 text-right space-x-3 whitespace-nowrap">
                          <button
                            onClick={() => onTogglePublishMarksheet(ms.id, !ms.isPublished)}
                            className="inline-flex items-center gap-1 text-xs font-semibold text-[#1E3A8A] hover:underline"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>{ms.isPublished ? 'Unpublish' : 'Publish'}</span>
                          </button>
                          {isAdmin && (
                            <>
                              <button
                                onClick={() => onToggleMarksheetApproval(ms.id, !approved)}
                                className="text-xs font-semibold text-[#15803D] hover:underline"
                              >
                                {approved ? 'Hold' : 'Approve'}
                              </button>
                              <button
                                onClick={() => onDeleteMarksheet(ms.id)}
                                className="text-xs font-semibold text-[#B91C1C] hover:underline"
                              >
                                Delete
                              </button>
                            </>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: EXAM SCHEDULE UPLOAD */}
      {activeTab === 'exam-schedule' && (
        <div className="space-y-8">
          <div className="no-print flex flex-wrap items-center justify-between gap-4">
            <p className="text-sm text-[#44403C]">
              Official Bihar Board Sent-Up, Half-Yearly, and Annual Examination timetables.
            </p>
            <button
              onClick={() => setShowUploadSchedule(!showUploadSchedule)}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#1E3A8A] rounded-lg hover:bg-[#172554]"
            >
              <Upload className="w-4 h-4" />
              <span>{showUploadSchedule ? 'Close Upload Form' : 'Upload Exam Schedule'}</span>
            </button>
          </div>

          {showUploadSchedule && (
            <form
              onSubmit={handleSaveSchedule}
              className="no-print bg-white border border-[#E5E0D8] rounded-xl p-6 space-y-5"
            >
              <h2 className="font-display text-xl font-bold text-[#1C1917]">
                Upload Exam Timetable / Circular (परीक्षा कार्यक्रम अपलोड)
              </h2>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-[#44403C] mb-1">
                    Schedule Title *
                  </label>
                  <input
                    type="text"
                    required
                    value={scheduleForm.title}
                    onChange={(e) => setScheduleForm({ ...scheduleForm, title: e.target.value })}
                    placeholder="e.g. Class 9 & 11 Annual Examination 2027"
                    className="w-full px-3 py-2 text-sm border border-[#D6CEBE] rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#44403C] mb-1">
                    Exam Type
                  </label>
                  <select
                    value={scheduleForm.examType}
                    onChange={(e) =>
                      setScheduleForm({
                        ...scheduleForm,
                        examType: e.target.value as ExamSchedule['examType'],
                      })
                    }
                    className="w-full px-3 py-2 text-sm border border-[#D6CEBE] rounded-lg bg-white"
                  >
                    <option value="Annual">Annual Exam</option>
                    <option value="Sent-Up">Sent-Up Exam</option>
                    <option value="Half-Yearly">Half-Yearly</option>
                    <option value="Pre-Board">Pre-Board</option>
                    <option value="Monthly">Monthly Assessment</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#44403C] mb-1">Class</label>
                  <input
                    type="text"
                    value={scheduleForm.className}
                    onChange={(e) =>
                      setScheduleForm({ ...scheduleForm, className: e.target.value })
                    }
                    className="w-full px-3 py-2 text-sm border border-[#D6CEBE] rounded-lg"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#44403C] mb-1">
                  Attach Official Datesheet Image / Circular (Optional)
                </label>
                <div className="flex flex-wrap items-center gap-3">
                  <label className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-[#1C1917] bg-[#FBF9F5] border border-[#D6CEBE] rounded-lg cursor-pointer hover:bg-[#F2EDE4]">
                    <Upload className="w-4 h-4" />
                    <span>Select Image / Circular File</span>
                    <input
                      type="file"
                      accept="image/*,.pdf"
                      onChange={handleAttachmentUpload}
                      className="hidden"
                    />
                  </label>
                  {scheduleForm.attachmentName && (
                    <span className="text-xs text-[#15803D] font-medium">
                      Attached: {scheduleForm.attachmentName}
                    </span>
                  )}
                </div>
                {uploadError && <p className="text-xs text-[#B91C1C] mt-1">{uploadError}</p>}
              </div>

              {/* Dynamic Timetable Entries */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-bold uppercase text-[#44403C]">
                    Timetable Subject Rows
                  </h3>
                  <button
                    type="button"
                    onClick={() =>
                      setScheduleEntries((prev) => [
                        ...prev,
                        {
                          date: '',
                          day: '',
                          shift: '1st Sitting (09:30 AM - 12:45 PM)',
                          subject: '',
                          subjectCode: '',
                        },
                      ])
                    }
                    className="text-xs font-semibold text-[#1E3A8A] hover:underline"
                  >
                    + Add Exam Day
                  </button>
                </div>

                {scheduleEntries.map((row, idx) => (
                  <div key={idx} className="grid grid-cols-1 sm:grid-cols-5 gap-2">
                    <input
                      type="text"
                      placeholder="Date (16 Feb 2027)"
                      value={row.date}
                      onChange={(e) =>
                        setScheduleEntries((prev) =>
                          prev.map((r, i) => (i === idx ? { ...r, date: e.target.value } : r))
                        )
                      }
                      className="px-2.5 py-1.5 text-xs border border-[#D6CEBE] rounded"
                    />
                    <input
                      type="text"
                      placeholder="Day (Tuesday)"
                      value={row.day}
                      onChange={(e) =>
                        setScheduleEntries((prev) =>
                          prev.map((r, i) => (i === idx ? { ...r, day: e.target.value } : r))
                        )
                      }
                      className="px-2.5 py-1.5 text-xs border border-[#D6CEBE] rounded"
                    />
                    <select
                      value={row.shift}
                      onChange={(e) =>
                        setScheduleEntries((prev) =>
                          prev.map((r, i) =>
                            i === idx
                              ? { ...r, shift: e.target.value as ExamScheduleEntry['shift'] }
                              : r
                          )
                        )
                      }
                      className="px-2.5 py-1.5 text-xs border border-[#D6CEBE] rounded bg-white"
                    >
                      <option value="1st Sitting (09:30 AM - 12:45 PM)">
                        1st Sitting (09:30 AM)
                      </option>
                      <option value="2nd Sitting (02:00 PM - 05:15 PM)">
                        2nd Sitting (02:00 PM)
                      </option>
                    </select>
                    <input
                      type="text"
                      placeholder="Subject Name"
                      value={row.subject}
                      onChange={(e) =>
                        setScheduleEntries((prev) =>
                          prev.map((r, i) => (i === idx ? { ...r, subject: e.target.value } : r))
                        )
                      }
                      className="px-2.5 py-1.5 text-xs border border-[#D6CEBE] rounded"
                    />
                    <input
                      type="text"
                      placeholder="Code (e.g. 101)"
                      value={row.subjectCode}
                      onChange={(e) =>
                        setScheduleEntries((prev) =>
                          prev.map((r, i) =>
                            i === idx ? { ...r, subjectCode: e.target.value } : r
                          )
                        )
                      }
                      className="px-2.5 py-1.5 text-xs border border-[#D6CEBE] rounded font-mono-tabular"
                    />
                  </div>
                ))}
              </div>

              <div className="flex justify-end pt-3 border-t border-[#E5E0D8]">
                <button
                  type="submit"
                  className="px-5 py-2 text-xs font-semibold text-white bg-[#1E3A8A] rounded-lg hover:bg-[#172554]"
                >
                  Publish Exam Schedule
                </button>
              </div>
            </form>
          )}

          {/* Published Schedules List */}
          <div className="space-y-6">
            {examSchedules.map((sch) => {
              const approved = sch.downloadApproved ?? true;
              return (
                <div
                  key={sch.id}
                  className="bg-white border border-[#E5E0D8] rounded-xl p-6 space-y-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E5E0D8] pb-3">
                    <div className="flex items-center gap-3">
                      <img
                        src={logoUrl}
                        alt={`${settings.schoolNameEn} Logo`}
                        referrerPolicy="no-referrer"
                        className="w-11 h-11 rounded-full object-contain bg-white border border-[#D6CEBE] p-0.5 shrink-0"
                      />
                      <div>
                        <p className="text-xs text-[#9A3412] font-semibold">
                          {settings.schoolNameEn} · {sch.examType} · {sch.className} · Session{' '}
                          {sch.session}
                        </p>
                        <h3 className="font-display text-xl font-bold text-[#1C1917] mt-0.5">
                          {sch.title}
                        </h3>
                      </div>
                    </div>
                    <div className="no-print flex flex-wrap items-center gap-2">
                      {isAdmin && (
                        <>
                          <button
                            type="button"
                            onClick={() => onToggleExamApproval(sch.id, !approved)}
                            className={`px-2.5 py-1.5 text-xs font-semibold rounded-lg border ${
                              approved
                                ? 'bg-[#F0FDF4] text-[#15803D] border-[#BBF7D0]'
                                : 'bg-[#FEF2F2] text-[#B91C1C] border-[#FECACA]'
                            }`}
                          >
                            {approved ? 'Approved ✓' : 'Held (Approve)'}
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteExamSchedule(sch.id)}
                            className="p-1.5 text-[#B91C1C] hover:bg-[#FEF2F2] rounded-lg"
                            aria-label="Delete schedule"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </>
                      )}
                      <button
                        onClick={() =>
                          onRequestDownload(`Exam Timetable — ${sch.title}`, approved, () =>
                            window.print()
                          )
                        }
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#1C1917] border border-[#D6CEBE] rounded-lg hover:bg-[#F5F0E6]"
                      >
                        <Lock className="w-3.5 h-3.5 text-[#1E3A8A]" />
                        <span>Download / Print Timetable</span>
                      </button>
                    </div>
                  </div>

                  {sch.entries.length > 0 && (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse text-sm">
                        <thead>
                          <tr className="border-b border-[#E5E0D8] text-xs uppercase text-[#78716C]">
                            <th className="py-2 pr-4">Date</th>
                            <th className="py-2 pr-4">Day</th>
                            <th className="py-2 pr-4">Sitting & Time</th>
                            <th className="py-2 pr-4">Subject</th>
                            <th className="py-2 text-right">Code</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#E5E0D8]">
                          {sch.entries.map((e, idx) => (
                            <tr key={idx}>
                              <td className="py-2.5 pr-4 font-mono-tabular font-semibold">
                                {e.date}
                              </td>
                              <td className="py-2.5 pr-4 text-[#57534E]">{e.day}</td>
                              <td className="py-2.5 pr-4 text-xs font-mono-tabular text-[#1E3A8A]">
                                {e.shift}
                              </td>
                              <td className="py-2.5 pr-4 font-semibold text-[#1C1917]">
                                {e.subject}
                              </td>
                              <td className="py-2.5 text-right font-mono-tabular text-[#57534E]">
                                {e.subjectCode}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}

                  {sch.attachmentDataUrl && (
                    <div className="pt-2">
                      <p className="text-xs font-semibold text-[#57534E] mb-2">
                        Uploaded Circular ({sch.attachmentName}):
                      </p>
                      {sch.attachmentDataUrl.startsWith('data:image/') ? (
                        <img
                          src={sch.attachmentDataUrl}
                          alt={sch.title}
                          className="max-h-96 rounded-lg border border-[#E5E0D8]"
                        />
                      ) : (
                        <button
                          type="button"
                          onClick={() =>
                            onRequestDownload(`Exam Datesheet — ${sch.title}`, approved, () => {
                              const link = document.createElement('a');
                              link.href = sch.attachmentDataUrl || '';
                              link.download = sch.attachmentName || 'exam-schedule.pdf';
                              link.click();
                            })
                          }
                          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-[#1E3A8A] border border-[#1E3A8A] rounded-lg hover:bg-[#EFF6FF]"
                        >
                          <Lock className="w-3.5 h-3.5" />
                          <span>Download Attached Datesheet ({sch.attachmentName})</span>
                        </button>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};

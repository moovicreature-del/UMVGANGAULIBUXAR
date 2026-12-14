import React, { useRef, useState } from 'react';
import {
  Ban,
  CheckCircle2,
  Clock,
  Globe,
  Lock,
  Plus,
  Save,
  Search,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  ApprovalStatus,
  ExamSchedule,
  ExamScheduleEntry,
  MarksheetRecord,
  SchoolSettings,
  SubjectMark,
} from '../types';
import { readSmallAttachment } from '../utils/imageCompress';
import {
  isValidMobile10,
  isValidOptionalEmail,
  isValidOptionalMobile,
  normalizeMobileDigits,
} from '../utils/formValidation';
import { SaveApprovalOptions, resolveApprovalStatus } from '../hooks/useVidyalayaDataStore9';
import { ClassTeacherSignBlock, PrincipalSignStampBlock } from './PrincipalSignStampBlock';
import { PendingApprovalPayload } from './PendingApprovalModal';
import { DocumentExportButtons } from './DocumentExportButtons';
import { downloadElementAsJpg, downloadElementAsPdf } from '../utils/documentExport';
import { DocumentQrBlock, DocumentQrInspector } from './DocumentQrBlock';
import { buildMarksheetQrPayload } from '../utils/documentQrPayloads';
import { useLanguage } from '../contexts/LanguageContext';

interface ExamAndMarksheetSectionProps {
  settings: SchoolSettings;
  logoUrl: string;
  examSchedules: ExamSchedule[];
  marksheets: MarksheetRecord[];
  isAdmin: boolean;
  verifiedMobile?: string;
  onSaveMarksheet: (
    record: Omit<MarksheetRecord, 'id'> & { id?: string },
    options?: SaveApprovalOptions
  ) => Promise<{ savedToCloud: boolean; marksheet: MarksheetRecord } | undefined>;
  onTogglePublishMarksheet: (id: string, nextPublished: boolean) => Promise<void>;
  onSetMarksheetApproval: (id: string, nextStatus: ApprovalStatus) => Promise<unknown>;
  onDeleteMarksheet: (id: string) => Promise<unknown>;
  onAddExamSchedule: (
    schedule: Omit<ExamSchedule, 'id'>,
    options?: SaveApprovalOptions
  ) => Promise<{ savedToCloud: boolean; schedule: ExamSchedule } | undefined>;
  onSetExamApproval: (id: string, nextStatus: ApprovalStatus) => Promise<unknown>;
  onDeleteExamSchedule: (id: string) => Promise<unknown>;
  onTriggerPendingPopup: (payload: PendingApprovalPayload) => void;
  onRequestDownload: (
    documentTitle: string,
    isApprovedByAdmin: boolean,
    onApproved: () => void,
    approvalStatus?: ApprovalStatus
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

function renderStatusBadge(status: ApprovalStatus) {
  if (status === 'Approved') {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-semibold bg-[#F0FDF4] text-[#15803D] border border-[#BBF7D0]">
        <CheckCircle2 className="w-3 h-3" />
        <span>Approved</span>
      </span>
    );
  }
  if (status === 'Rejected') {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-semibold bg-[#FEF2F2] text-[#B91C1C] border border-[#FECACA]">
        <Ban className="w-3 h-3" />
        <span>Rejected</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-semibold bg-[#FFFBEB] text-[#B45309] border border-[#FDE68A]">
      <Clock className="w-3 h-3" />
      <span>Pending Approval</span>
    </span>
  );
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
  verifiedMobile = '',
  onSaveMarksheet,
  onTogglePublishMarksheet,
  onSetMarksheetApproval,
  onDeleteMarksheet,
  onAddExamSchedule,
  onSetExamApproval,
  onDeleteExamSchedule,
  onTriggerPendingPopup,
  onRequestDownload,
}) => {
  const { t } = useLanguage();
  const [activeTab, setActiveTab] = useState<SubTab>('result-portal');

  const cleanVerifiedMobile = normalizeMobileDigits(verifiedMobile);

  // Result Search State (Approved & published only; do not preload another student's data for public visitors)
  const publishedMarksheets = marksheets.filter(
    (m) =>
      m.isPublished &&
      resolveApprovalStatus(m.approvalStatus, m.downloadApproved ?? m.isPublished) === 'Approved'
  );
  const myVerifiedMarksheets = isAdmin
    ? publishedMarksheets
    : cleanVerifiedMobile
    ? publishedMarksheets.filter(
        (m) =>
          normalizeMobileDigits(m.mobile) === cleanVerifiedMobile ||
          normalizeMobileDigits(m.alternateMobile) === cleanVerifiedMobile
      )
    : [];
  const [searchRoll, setSearchRoll] = useState(isAdmin ? publishedMarksheets[0]?.rollNo || '' : '');
  const [searchClass, setSearchClass] = useState('All');
  const [activeResult, setActiveResult] = useState<MarksheetRecord | null>(
    isAdmin ? publishedMarksheets[0] || null : null
  );

  const createBlankMakerMeta = () => ({
    rollCode: '75389',
    rollNo: '',
    registrationNo: '',
    studentName: '',
    fatherName: '',
    motherName: '',
    dob: '',
    className: 'Class 10',
    stream: 'General',
    examName: 'Annual Examination 2026',
    session: '2026-27',
    mobile: '',
    alternateMobile: '',
    email: '',
    isPublished: false,
  });

  const createZeroSubjects = (presetKey = 'Class 10'): SubjectMark[] =>
    (PRESET_SUBJECTS[presetKey] || PRESET_SUBJECTS['Class 10']).map((s) => ({
      ...s,
      theoryMarks: 0,
      practicalMarks: 0,
      totalMarks: 0,
      grade: 'F',
    }));

  const createBlankScheduleEntries = (): ExamScheduleEntry[] => [
    {
      date: '',
      day: '',
      shift: '1st Sitting (09:30 AM - 12:45 PM)',
      subject: '',
      subjectCode: '',
    },
  ];

  // Marksheet Maker State (always starts blank)
  const [makerMeta, setMakerMeta] = useState(createBlankMakerMeta);
  const [makerSubjects, setMakerSubjects] = useState<SubjectMark[]>(() => createZeroSubjects('Class 10'));
  const [savingMs, setSavingMs] = useState(false);
  const [makerError, setMakerError] = useState('');
  const [makerSuccess, setMakerSuccess] = useState('');

  // Exam Schedule Upload State (always starts blank)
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
  const [scheduleEntries, setScheduleEntries] = useState<ExamScheduleEntry[]>(createBlankScheduleEntries);
  const [uploadError, setUploadError] = useState('');
  const [scheduleSuccess, setScheduleSuccess] = useState('');

  const resultCardRef = useRef<HTMLDivElement>(null);
  const makerCardRef = useRef<HTMLDivElement>(null);
  const scheduleRefs = useRef<Record<string, HTMLDivElement | null>>({});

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
    const q = searchRoll.trim().toLowerCase();
    const found = publishedMarksheets.find(
      (m) =>
        (m.rollNo.trim().toLowerCase() === q || m.studentName.toLowerCase().includes(q)) &&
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

  const handleSaveMarksheet = async (mode: 'submit-pending' | 'draft' | 'publish') => {
    setMakerError('');
    if (!makerMeta.rollNo.trim() || !makerMeta.studentName.trim() || !makerMeta.fatherName.trim()) {
      setMakerError('Roll No, Student Name, and Father Name are required.');
      return;
    }
    if (!isValidMobile10(makerMeta.mobile)) {
      setMakerError('Please enter a valid 10-digit mandatory Mobile Number.');
      return;
    }
    if (!isValidOptionalMobile(makerMeta.alternateMobile)) {
      setMakerError('Alternate Mobile Number must be 10 digits (or leave blank).');
      return;
    }
    if (!isValidOptionalEmail(makerMeta.email)) {
      setMakerError('Please enter a valid Email ID (or leave blank).');
      return;
    }

    const forcePending = mode === 'submit-pending';
    const publishNow = mode === 'publish';

    setSavingMs(true);
    setMakerSuccess('');
    try {
      const submittedName = makerMeta.studentName.trim();
      const submittedRoll = makerMeta.rollNo.trim();
      const submittedClass = makerMeta.className;
      const submittedMobile = makerMeta.mobile.trim();

      const res = await onSaveMarksheet(
        {
          ...makerMeta,
          subjects: makerSubjects,
          ...computedTotals,
          isPublished: publishNow,
        },
        forcePending ? { forcePending: true } : undefined
      );
      if (forcePending) {
        onTriggerPendingPopup({
          docType: 'Marksheet (अंकपत्र)',
          applicantName: res?.marksheet.studentName || submittedName,
          referenceNo: `Roll ${submittedRoll} · ${submittedClass}`,
          mobile: submittedMobile,
          extraNote: `Result: ${computedTotals.totalObtained}/${computedTotals.totalMax} (${computedTotals.percentage}%)`,
        });
      }
      setMakerMeta(createBlankMakerMeta());
      setMakerSubjects(createZeroSubjects('Class 10'));
      setMakerSuccess(
        forcePending
          ? 'Marksheet submitted for Admin approval. Form has been reset for privacy.'
          : 'Marksheet saved and form reset.'
      );
      setTimeout(() => setMakerSuccess(''), 6000);
    } catch {
      setMakerError('Could not save marksheet. Please check inputs and try again.');
    } finally {
      setSavingMs(false);
    }
  };

  const handleAttachmentUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const input = e.currentTarget;
    const file = input.files?.[0];
    input.value = '';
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
    setUploadError('');
    setScheduleSuccess('');
    try {
      const submittedTitle = scheduleForm.title.trim();
      const submittedExamType = scheduleForm.examType;
      const submittedClass = scheduleForm.className;

      const res = await onAddExamSchedule(
        {
          ...scheduleForm,
          entries: scheduleEntries.filter((r) => r.subject.trim() && r.date.trim()),
        },
        { forcePending: true }
      );
      setShowUploadSchedule(false);
      onTriggerPendingPopup({
        docType: 'Exam Schedule (परीक्षा कार्यक्रम)',
        applicantName: res?.schedule.title || submittedTitle,
        referenceNo: `${submittedExamType} · ${submittedClass}`,
      });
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
      setScheduleEntries(createBlankScheduleEntries());
      setScheduleSuccess(
        'Exam schedule submitted for Admin approval. Form has been reset.'
      );
      setTimeout(() => setScheduleSuccess(''), 6000);
    } catch {
      setUploadError('Could not save Exam Schedule. Please try again.');
    }
  };

  const renderMarksheetCard = (
    ms: MarksheetRecord,
    cardRef?: React.Ref<HTMLDivElement>
  ) => {
    const qrPayload = buildMarksheetQrPayload(ms, settings);
    return (
      <div className="space-y-3">
        <div
          ref={cardRef}
          className="print-only-area bg-white border-2 border-[#1C1917] rounded-xl p-6 sm:p-8 space-y-6"
        >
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
            <div className="shrink-0 flex flex-col items-center gap-1 font-mono-tabular text-[10px] text-[#57534E]">
              <DocumentQrBlock
                payload={qrPayload}
                sizePx={68}
                label="Scan · Verify"
                alt={`QR Verification Code for Marksheet ${ms.rollNo}`}
                borderColor="#1C1917"
                accentColor="#1E3A8A"
              />
              <p className="font-semibold text-[#1C1917]">UDISE: {settings.udiseCode}</p>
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
          <dt className="text-xs text-[#78716C]">Class &amp; Stream</dt>
          <dd className="font-semibold text-[#1C1917]">
            {ms.className} ({ms.stream || 'General'})
          </dd>
        </div>
        <div>
          <dt className="text-xs text-[#78716C]">Father&apos;s Name</dt>
          <dd className="text-[#1C1917]">{ms.fatherName}</dd>
        </div>
        <div>
          <dt className="text-xs text-[#78716C]">Mother&apos;s Name</dt>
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

      <div className="pt-4 border-t border-[#E5E0D8] space-y-4 text-xs text-[#57534E]">
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono-tabular">
          <p>Date of Issue: {new Date().toLocaleDateString('en-IN')}</p>
          <p>UDISE Code: {settings.udiseCode}</p>
        </div>

        <div className="flex flex-wrap items-start justify-between gap-6">
          <ClassTeacherSignBlock
            settings={settings}
            variant="marksheet"
            roleLabel="Class Teacher Signature (वर्ग शिक्षक)"
          />
          <PrincipalSignStampBlock
            settings={settings}
            variant="marksheet"
            roleLabel="Issuing Authority · Pradhanaadhyapak (Principal)"
            subLabel={settings.schoolNameEn}
          />
        </div>
      </div>
    </div>
        <DocumentQrInspector
          payload={qrPayload}
          title="Marksheet Verification QR Embedded (All Subjects, Marks & Student Details)"
        />
      </div>
    );
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 space-y-8">
      <div className="no-print flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-[#E5E0D8] pb-5">
        <div className="space-y-1">
          <p className="text-xs uppercase tracking-widest text-[#9A3412] font-semibold">
            {t(
              'Examination & Evaluation · परीक्षा एवं अंकपत्र विभाग',
              'परीक्षा एवं मूल्यांकन · परीक्षा व अंकपत्र विभाग'
            )}
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#1C1917]">
            {t('Exam Schedule & Marksheet Portal', 'परीक्षा कार्यक्रम एवं अंकपत्र पोर्टल')}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-1 p-1 bg-[#F2EDE4] rounded-lg border border-[#E5E0D8]">
          {[
            { id: 'result-portal' as SubTab, label: t('Marksheet Result', 'अंकपत्र परिणाम') },
            {
              id: 'marksheet-maker' as SubTab,
              label: t('Marksheet Maker & Publish', 'अंकपत्र बनाएँ व प्रकाशित करें'),
            },
            {
              id: 'exam-schedule' as SubTab,
              label: t('Exam Schedule Upload', 'परीक्षा कार्यक्रम अपलोड'),
            },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => {
                setActiveTab(tab.id);
                setMakerError('');
                setUploadError('');
                if (!isAdmin) {
                  setMakerMeta(createBlankMakerMeta());
                  setMakerSubjects(createZeroSubjects('Class 10'));
                  setShowUploadSchedule(false);
                }
              }}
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
              autoComplete="off"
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
                  Enter Roll Number or Student Name (रोल नंबर या नाम लिखें)
                </label>
                <input
                  type="text"
                  value={searchRoll}
                  onChange={(e) => setSearchRoll(e.target.value)}
                  placeholder="e.g. 260101 or Aarav Kumar Singh"
                  className="w-full px-3 py-2 text-sm border border-[#D6CEBE] rounded-lg"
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

            {myVerifiedMarksheets.length > 0 && (
              <div className="flex flex-wrap items-center gap-2 text-xs text-[#57534E]">
                <span>{isAdmin ? 'Published Roll Numbers:' : 'Your Verified Roll Numbers:'}</span>
                {myVerifiedMarksheets.map((m) => (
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
            )}
          </div>

          {activeResult ? (
            <div className="space-y-4">
              {(() => {
                const st = resolveApprovalStatus(
                  activeResult.approvalStatus,
                  activeResult.downloadApproved ?? activeResult.isPublished
                );
                return (
                  <div className="no-print flex flex-wrap items-center justify-between gap-3">
                    {renderStatusBadge(st)}
                    <DocumentExportButtons
                      locked={st !== 'Approved'}
                      onDownloadJpg={() =>
                        onRequestDownload(
                          `Official Marksheet (JPG) — ${activeResult.studentName} (${activeResult.rollNo})`,
                          st === 'Approved',
                          () =>
                            downloadElementAsJpg(
                              resultCardRef.current,
                              `marksheet-${activeResult.rollNo}-${activeResult.studentName}`
                            ),
                          st
                        )
                      }
                      onDownloadPdf={() =>
                        onRequestDownload(
                          `Official Marksheet (PDF) — ${activeResult.studentName} (${activeResult.rollNo})`,
                          st === 'Approved',
                          () =>
                            downloadElementAsPdf(
                              resultCardRef.current,
                              `marksheet-${activeResult.rollNo}-${activeResult.studentName}`
                            ),
                          st
                        )
                      }
                      onPrint={() =>
                        onRequestDownload(
                          `Official Marksheet — ${activeResult.studentName} (${activeResult.rollNo})`,
                          st === 'Approved',
                          () => window.print(),
                          st
                        )
                      }
                    />
                  </div>
                );
              })()}
              {renderMarksheetCard(activeResult, resultCardRef)}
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
          <form
            autoComplete="off"
            onSubmit={(e) => {
              e.preventDefault();
              handleSaveMarksheet('submit-pending');
            }}
            className="no-print bg-white border border-[#E5E0D8] rounded-xl p-6 space-y-6"
          >
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E5E0D8] pb-4">
              <div>
                <h2 className="font-display text-xl font-bold text-[#1C1917]">
                  Marksheet Maker &amp; Publisher (अंकपत्र निर्माण)
                </h2>
                <p className="text-xs text-[#57534E]">
                  Enter marks to auto-calculate total, division &amp; grade, then Submit &amp; Save
                  for Admin approval.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setMakerError('');
                    setMakerMeta((prev) => ({
                      ...prev,
                      rollNo: '',
                      registrationNo: '',
                      studentName: '',
                      fatherName: '',
                      motherName: '',
                      mobile: '',
                      alternateMobile: '',
                      email: '',
                    }));
                  }}
                  className="px-3 py-1.5 text-xs font-semibold text-[#9A3412] bg-[#FFF7ED] border border-[#FED7AA] rounded-lg hover:bg-[#FFEDD5]"
                >
                  Clear for Manual Name
                </button>
                {Object.keys(PRESET_SUBJECTS).map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => {
                      setMakerSubjects(createZeroSubjects(preset));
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
                  Father&apos;s Name *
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
                  Mother&apos;s Name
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
                  {['Class 6', 'Class 7', 'Class 8', 'Class 9', 'Class 10', 'Class 11', 'Class 12'].map(
                    (c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    )
                  )}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#44403C] mb-1">
                  Mobile Number (अनिवार्य) *
                </label>
                <input
                  type="tel"
                  required
                  value={makerMeta.mobile}
                  onChange={(e) => setMakerMeta({ ...makerMeta, mobile: e.target.value })}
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
                  value={makerMeta.alternateMobile}
                  onChange={(e) =>
                    setMakerMeta({ ...makerMeta, alternateMobile: e.target.value })
                  }
                  placeholder="Optional 10-digit mobile"
                  className="w-full px-3 py-2 text-sm border border-[#D6CEBE] rounded-lg font-mono-tabular"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-[#44403C] mb-1">
                  Email ID (Optional)
                </label>
                <input
                  type="email"
                  value={makerMeta.email}
                  onChange={(e) => setMakerMeta({ ...makerMeta, email: e.target.value })}
                  placeholder="Optional email ID"
                  className="w-full px-3 py-2 text-sm border border-[#D6CEBE] rounded-lg"
                />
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

            {makerSuccess && (
              <div className="px-4 py-2.5 rounded-lg bg-[#F0FDF4] border border-[#BBF7D0] text-xs font-semibold text-[#15803D] flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{makerSuccess}</span>
              </div>
            )}

            {makerError && (
              <div className="px-4 py-2.5 rounded-lg bg-[#FEF2F2] border border-[#FECACA] text-xs font-semibold text-[#B91C1C]">
                {makerError}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-[#E5E0D8]">
              <div className="text-sm font-mono-tabular text-[#1C1917]">
                Total:{' '}
                <strong>
                  {computedTotals.totalObtained}/{computedTotals.totalMax}
                </strong>{' '}
                · <strong>{computedTotals.percentage}%</strong> ·{' '}
                <strong>{computedTotals.division}</strong> ({computedTotals.resultStatus})
              </div>
              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  disabled={savingMs}
                  onClick={() => handleSaveMarksheet('submit-pending')}
                  className="inline-flex items-center gap-2 px-5 py-2 text-xs font-semibold text-white bg-[#15803D] rounded-lg hover:bg-[#166534] disabled:opacity-60"
                >
                  <Save className="w-4 h-4" />
                  <span>{savingMs ? 'Submitting...' : 'Submit & Save Marksheet'}</span>
                </button>
                {isAdmin && (
                  <>
                    <button
                      type="button"
                      disabled={savingMs}
                      onClick={() => handleSaveMarksheet('draft')}
                      className="px-4 py-2 text-xs font-semibold text-[#1C1917] border border-[#D6CEBE] rounded-lg hover:bg-[#F5F0E6]"
                    >
                      Save Draft
                    </button>
                    <button
                      type="button"
                      disabled={savingMs}
                      onClick={() => handleSaveMarksheet('publish')}
                      className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#0F766E] rounded-lg hover:bg-[#115E59]"
                    >
                      <Globe className="w-4 h-4" />
                      <span>Publish Online (Admin)</span>
                    </button>
                  </>
                )}
                <DocumentExportButtons
                  compact
                  locked={!isAdmin}
                  onDownloadJpg={() =>
                    onRequestDownload(
                      `Marksheet Preview (JPG) — ${makerMeta.studentName || 'Student'}`,
                      isAdmin,
                      () =>
                        downloadElementAsJpg(
                          makerCardRef.current,
                          `marksheet-${makerMeta.rollNo || 'preview'}-${makerMeta.studentName || 'student'}`
                        ),
                      isAdmin ? 'Approved' : 'Pending'
                    )
                  }
                  onDownloadPdf={() =>
                    onRequestDownload(
                      `Marksheet Preview (PDF) — ${makerMeta.studentName || 'Student'}`,
                      isAdmin,
                      () =>
                        downloadElementAsPdf(
                          makerCardRef.current,
                          `marksheet-${makerMeta.rollNo || 'preview'}-${makerMeta.studentName || 'student'}`
                        ),
                      isAdmin ? 'Approved' : 'Pending'
                    )
                  }
                  onPrint={() =>
                    onRequestDownload(
                      `Marksheet Preview — ${makerMeta.studentName || 'Student'}`,
                      isAdmin,
                      () => window.print(),
                      isAdmin ? 'Approved' : 'Pending'
                    )
                  }
                />
              </div>
            </div>
          </form>

          {/* Live Printable Preview */}
          {renderMarksheetCard(
            {
              id: 'preview',
              ...makerMeta,
              subjects: makerSubjects,
              ...computedTotals,
            },
            makerCardRef
          )}

          {/* Manage All Created Marksheets (Admin Only for student data privacy) */}
          {isAdmin && (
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
                    <th className="py-2 pr-3">Status</th>
                    <th className="py-2 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5E0D8]">
                  {marksheets.map((ms) => {
                    const st = resolveApprovalStatus(
                      ms.approvalStatus,
                      ms.downloadApproved ?? ms.isPublished
                    );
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
                        <td className="py-2.5 pr-3">{renderStatusBadge(st)}</td>
                        <td className="py-2.5 text-right space-x-2.5 whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => onTogglePublishMarksheet(ms.id, !ms.isPublished)}
                            className="inline-flex items-center gap-1 text-xs font-semibold text-[#1E3A8A] hover:underline"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>{ms.isPublished ? 'Unpublish' : 'Publish'}</span>
                          </button>
                          {isAdmin && (
                            <>
                              <button
                                type="button"
                                onClick={() => onSetMarksheetApproval(ms.id, 'Approved')}
                                className="text-xs font-semibold text-[#15803D] hover:underline"
                              >
                                Approve
                              </button>
                              <button
                                type="button"
                                onClick={() => onSetMarksheetApproval(ms.id, 'Rejected')}
                                className="text-xs font-semibold text-[#B45309] hover:underline"
                              >
                                Reject
                              </button>
                              <button
                                type="button"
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
          )}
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

          {scheduleSuccess && (
            <div className="no-print px-4 py-2.5 rounded-lg bg-[#F0FDF4] border border-[#BBF7D0] text-xs font-semibold text-[#15803D] flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{scheduleSuccess}</span>
            </div>
          )}

          {showUploadSchedule && (
            <form
              autoComplete="off"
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
                  className="inline-flex items-center gap-2 px-5 py-2 text-xs font-semibold text-white bg-[#15803D] rounded-lg hover:bg-[#166534]"
                >
                  <Save className="w-4 h-4" />
                  <span>Submit &amp; Save Exam Schedule</span>
                </button>
              </div>
            </form>
          )}

          {/* Published Schedules List */}
          <div className="space-y-6">
            {(isAdmin
              ? examSchedules
              : examSchedules.filter(
                  (sch) =>
                    resolveApprovalStatus(sch.approvalStatus, sch.downloadApproved ?? true) ===
                    'Approved'
                )
            ).map((sch) => {
              const st = resolveApprovalStatus(
                sch.approvalStatus,
                sch.downloadApproved ?? true
              );
              const approved = st === 'Approved';
              return (
                <div
                  key={sch.id}
                  ref={(el) => {
                    scheduleRefs.current[sch.id] = el;
                  }}
                  className="print-only-area bg-white border border-[#E5E0D8] rounded-xl p-6 space-y-5"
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
                      {renderStatusBadge(st)}
                      {isAdmin && (
                        <>
                          <button
                            type="button"
                            onClick={() => onSetExamApproval(sch.id, 'Approved')}
                            className="px-2.5 py-1 text-xs font-semibold rounded bg-[#F0FDF4] text-[#15803D] border border-[#BBF7D0]"
                          >
                            Approve
                          </button>
                          <button
                            type="button"
                            onClick={() => onSetExamApproval(sch.id, 'Rejected')}
                            className="px-2.5 py-1 text-xs font-semibold rounded bg-[#FFFBEB] text-[#B45309] border border-[#FDE68A]"
                          >
                            Reject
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
                      <DocumentExportButtons
                        compact
                        locked={!approved}
                        onDownloadJpg={() =>
                          onRequestDownload(
                            `Exam Timetable (JPG) — ${sch.title}`,
                            approved,
                            () =>
                              downloadElementAsJpg(
                                scheduleRefs.current[sch.id] || null,
                                `exam-timetable-${sch.title}`
                              ),
                            st
                          )
                        }
                        onDownloadPdf={() =>
                          onRequestDownload(
                            `Exam Timetable (PDF) — ${sch.title}`,
                            approved,
                            () =>
                              downloadElementAsPdf(
                                scheduleRefs.current[sch.id] || null,
                                `exam-timetable-${sch.title}`
                              ),
                            st
                          )
                        }
                        onPrint={() =>
                          onRequestDownload(
                            `Exam Timetable — ${sch.title}`,
                            approved,
                            () => window.print(),
                            st
                          )
                        }
                      />
                    </div>
                  </div>

                  {sch.entries.length > 0 && (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse text-sm">
                        <thead>
                          <tr className="border-b border-[#E5E0D8] text-xs uppercase text-[#78716C]">
                            <th className="py-2 pr-4">Date</th>
                            <th className="py-2 pr-4">Day</th>
                            <th className="py-2 pr-4">Sitting &amp; Time</th>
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
                            onRequestDownload(
                              `Exam Datesheet — ${sch.title}`,
                              approved,
                              () => {
                                const link = document.createElement('a');
                                link.href = sch.attachmentDataUrl || '';
                                link.download = sch.attachmentName || 'exam-schedule.pdf';
                                link.click();
                              },
                              st
                            )
                          }
                          className="no-print inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-[#1E3A8A] border border-[#1E3A8A] rounded-lg hover:bg-[#EFF6FF]"
                        >
                          <Lock className="w-3.5 h-3.5" />
                          <span>Download Attached Datesheet ({sch.attachmentName})</span>
                        </button>
                      )}
                    </div>
                  )}

                  <div className="flex flex-wrap items-start justify-between gap-6 pt-4 border-t border-[#E5E0D8] text-xs text-[#57534E]">
                    <ClassTeacherSignBlock
                      settings={settings}
                      variant="form"
                      roleLabel="Exam Coordinator / Class Teacher"
                    />
                    <PrincipalSignStampBlock
                      settings={settings}
                      variant="form"
                      roleLabel="Issuing Authority · Pradhanaadhyapak (Principal)"
                      subLabel="Official Stamp & Signature"
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};

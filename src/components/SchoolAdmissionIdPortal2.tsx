import React, { useState } from 'react';
import {
  Printer,
  Upload,
  CheckCircle2,
  CreditCard,
  UserCheck,
  Trash2,
  ShieldAlert,
  Lock,
} from 'lucide-react';
import { AdmissionRecord, SchoolSettings, StaffMember } from '../types';
import { SCHOOL_IMAGES } from '../data/vidyalayaData';
import { compressImageFile } from '../utils/imageCompress';

interface AdmissionAndIdSectionProps {
  settings: SchoolSettings;
  logoUrl: string;
  admissions: AdmissionRecord[];
  staffList: StaffMember[];
  isAdmin: boolean;
  onSubmitAdmission: (record: Omit<AdmissionRecord, 'id' | 'status'>) => Promise<{
    savedToCloud: boolean;
    record: AdmissionRecord;
  } | undefined>;
  onApproveAdmission: (id: string, rollNo: string) => Promise<void>;
  onToggleAdmissionApproval: (id: string, approved: boolean) => Promise<unknown>;
  onDeleteAdmission: (id: string) => Promise<unknown>;
  onToggleStaffApproval: (id: string, approved: boolean) => Promise<unknown>;
  onRequestDownload: (
    documentTitle: string,
    isApprovedByAdmin: boolean,
    onApproved: () => void
  ) => void;
}

type SubTab = 'admission' | 'student-id' | 'staff-id';

export const AdmissionAndIdSection: React.FC<AdmissionAndIdSectionProps> = ({
  settings,
  logoUrl,
  admissions,
  staffList,
  isAdmin,
  onSubmitAdmission,
  onApproveAdmission,
  onToggleAdmissionApproval,
  onDeleteAdmission,
  onToggleStaffApproval,
  onRequestDownload,
}) => {
  const [activeTab, setActiveTab] = useState<SubTab>('admission');

  // Admission Form State
  const [admForm, setAdmForm] = useState({
    admissionNo: `UMVG-2026-${String(admissions.length + 101).padStart(3, '0')}`,
    studentName: '',
    fatherName: '',
    motherName: '',
    dob: '',
    gender: 'Male' as 'Male' | 'Female' | 'Other',
    className: 'Class 9',
    stream: 'General',
    rollNo: '',
    category: 'OBC' as 'General' | 'OBC' | 'EBC' | 'SC' | 'ST',
    aadharLast4: '',
    apaarId: '',
    phone: '',
    address: '',
    bloodGroup: 'O+',
    previousSchool: '',
    academicYear: '2026-27',
    photoDataUrl: '',
  });
  const [submittedReceipt, setSubmittedReceipt] = useState<AdmissionRecord | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Student ID Card State
  const [selectedStudentId, setSelectedStudentId] = useState<string>(admissions[0]?.id || 'custom');
  const [studentCard, setStudentCard] = useState({
    admissionNo: admissions[0]?.admissionNo || 'UMVG-2026-001',
    studentName: admissions[0]?.studentName || 'Aarav Kumar Singh',
    fatherName: admissions[0]?.fatherName || 'Manoj Kumar Singh',
    className: admissions[0]?.className || 'Class 10',
    stream: admissions[0]?.stream || 'General',
    rollNo: admissions[0]?.rollNo || '260101',
    dob: admissions[0]?.dob || '2010-04-12',
    bloodGroup: admissions[0]?.bloodGroup || 'B+',
    phone: admissions[0]?.phone || '9876543210',
    address:
      admissions[0]?.address ||
      'Village Gangauli, Post Gangauli, Block Simri, District Buxar, Bihar',
    academicYear: admissions[0]?.academicYear || '2026-27',
    photoDataUrl: admissions[0]?.photoDataUrl || SCHOOL_IMAGES.classroom,
  });

  // Staff ID Card State
  const [selectedStaffId, setSelectedStaffId] = useState<string>(staffList[0]?.id || 'custom');
  const [staffCard, setStaffCard] = useState({
    staffCode: staffList[0]?.staffCode || 'UMVG-STF-01',
    name: staffList[0]?.name || 'Smt. Sunita Kumari',
    nameHi: staffList[0]?.nameHi || 'श्रीमती सुनीता कुमारी',
    designation: staffList[0]?.designation || 'Pradhanaadhyapak (Principal)',
    subject: staffList[0]?.subject || 'Administration & Hindi',
    teacherType: staffList[0]?.teacherType || 'Principal',
    joiningYear: staffList[0]?.joiningYear || '2016',
    bloodGroup: staffList[0]?.bloodGroup || 'O+',
    mobile: staffList[0]?.mobileForIdCard || settings.phone,
    photoDataUrl: staffList[0]?.photoDataUrl || SCHOOL_IMAGES.principal,
  });

  const activeAdmissionRecord = admissions.find((a) => a.id === selectedStudentId);
  const isStudentCardApproved = activeAdmissionRecord
    ? activeAdmissionRecord.downloadApproved ?? activeAdmissionRecord.status === 'Approved'
    : isAdmin;

  const activeStaffRecord = staffList.find((s) => s.id === selectedStaffId);
  const isStaffCardApproved = activeStaffRecord
    ? activeStaffRecord.downloadApproved ?? true
    : isAdmin;

  const activeReceiptRecord = submittedReceipt
    ? admissions.find((a) => a.id === submittedReceipt.id) || submittedReceipt
    : null;
  const isReceiptApproved = activeReceiptRecord
    ? activeReceiptRecord.downloadApproved ?? activeReceiptRecord.status === 'Approved'
    : false;

  const handlePhotoUpload = async (
    e: React.ChangeEvent<HTMLInputElement>,
    target: 'admission' | 'student-id' | 'staff-id'
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const compressed = await compressImageFile(file, 360, 360, 0.78);
    if (target === 'admission') {
      setAdmForm((prev) => ({ ...prev, photoDataUrl: compressed }));
    } else if (target === 'student-id') {
      setStudentCard((prev) => ({ ...prev, photoDataUrl: compressed }));
    } else {
      setStaffCard((prev) => ({ ...prev, photoDataUrl: compressed }));
    }
  };

  const handleSelectAdmittedStudent = (id: string) => {
    setSelectedStudentId(id);
    const found = admissions.find((a) => a.id === id);
    if (found) {
      setStudentCard({
        admissionNo: found.admissionNo,
        studentName: found.studentName,
        fatherName: found.fatherName,
        className: found.className,
        stream: found.stream || 'General',
        rollNo: found.rollNo || 'TBD',
        dob: found.dob,
        bloodGroup: found.bloodGroup || 'O+',
        phone: found.phone,
        address: found.address,
        academicYear: found.academicYear,
        photoDataUrl: found.photoDataUrl || SCHOOL_IMAGES.classroom,
      });
    }
  };

  const handleSelectStaffForCard = (id: string) => {
    setSelectedStaffId(id);
    const found = staffList.find((s) => s.id === id);
    if (found) {
      setStaffCard({
        staffCode: found.staffCode,
        name: found.name,
        nameHi: found.nameHi || '',
        designation: found.designation,
        subject: found.subject,
        teacherType: found.teacherType,
        joiningYear: found.joiningYear || '2024',
        bloodGroup: found.bloodGroup || 'O+',
        mobile: found.mobileForIdCard || settings.phone,
        photoDataUrl: found.photoDataUrl || SCHOOL_IMAGES.teacherMale,
      });
    }
  };

  const handleSubmitAdmission = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await onSubmitAdmission({
        ...admForm,
        photoDataUrl: admForm.photoDataUrl || SCHOOL_IMAGES.classroom,
      });
      if (res?.record) {
        setSubmittedReceipt(res.record);
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 space-y-8">
      {/* Header & Sub-Tabs */}
      <div className="no-print flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-[#E5E0D8] pb-5">
        <div className="space-y-1">
          <p className="text-xs uppercase tracking-widest text-[#9A3412] font-semibold">
            Bihar Government School Registry · नामांकन एवं पहचान पत्र
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#1C1917]">
            Admission Form & ID Card Portal
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-1 p-1 bg-[#F2EDE4] rounded-lg border border-[#E5E0D8]">
          {[
            { id: 'admission' as SubTab, label: 'Admission Form (नामांकन)' },
            { id: 'student-id' as SubTab, label: 'Students I-Card' },
            { id: 'staff-id' as SubTab, label: 'Staff I-Card' },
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

      {/* TAB 1: ADMISSION FORM */}
      {activeTab === 'admission' && (
        <div className="space-y-10">
          {activeReceiptRecord ? (
            <div className="print-only-area bg-white border-2 border-[#1C1917] rounded-xl p-6 sm:p-8 max-w-3xl mx-auto space-y-6">
              <div className="flex items-center gap-4 border-b border-[#E5E0D8] pb-4">
                <img
                  src={logoUrl}
                  alt={`${settings.schoolNameEn} Logo`}
                  referrerPolicy="no-referrer"
                  className="w-16 h-16 rounded-full object-contain bg-white border border-[#D6CEBE] p-0.5 shrink-0"
                />
                <div className="flex-1 text-center space-y-1">
                  <p className="text-xs uppercase tracking-widest text-[#9A3412] font-semibold">
                    Government of Bihar · Department of Education
                  </p>
                  <h2 className="font-display text-xl sm:text-2xl font-bold text-[#1C1917]">
                    {settings.schoolNameEn}
                  </h2>
                  <p className="text-base font-semibold text-[#1E3A8A]">{settings.schoolNameHi}</p>
                  <p className="text-xs text-[#57534E]">
                    Admission Acknowledgement Slip · Session {activeReceiptRecord.academicYear}
                  </p>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row gap-6 items-start">
                <div className="w-28 h-32 border border-[#D6CEBE] rounded-lg overflow-hidden bg-[#F5F0E6] shrink-0">
                  {activeReceiptRecord.photoDataUrl && (
                    <img
                      src={activeReceiptRecord.photoDataUrl}
                      alt={activeReceiptRecord.studentName}
                      className="w-full h-full object-cover"
                    />
                  )}
                </div>

                <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3 flex-1 text-sm">
                  <div>
                    <dt className="text-xs text-[#78716C]">Admission / Application No</dt>
                    <dd className="font-bold font-mono-tabular text-[#1C1917]">
                      {activeReceiptRecord.admissionNo}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-[#78716C]">Approval Status</dt>
                    <dd
                      className={`font-semibold ${
                        isReceiptApproved ? 'text-[#15803D]' : 'text-[#B45309]'
                      }`}
                    >
                      {isReceiptApproved ? 'Approved for Download' : 'Pending Admin Approval'}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-[#78716C]">Student Name</dt>
                    <dd className="font-semibold text-[#1C1917]">
                      {activeReceiptRecord.studentName}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-[#78716C]">Class & Stream</dt>
                    <dd className="font-semibold text-[#1C1917]">
                      {activeReceiptRecord.className} ({activeReceiptRecord.stream})
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-[#78716C]">Father's Name</dt>
                    <dd className="text-[#1C1917]">{activeReceiptRecord.fatherName}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-[#78716C]">Mother's Name</dt>
                    <dd className="text-[#1C1917]">{activeReceiptRecord.motherName}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-[#78716C]">Date of Birth & Gender</dt>
                    <dd className="font-mono-tabular text-[#1C1917]">
                      {activeReceiptRecord.dob} · {activeReceiptRecord.gender}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-[#78716C]">Mobile Number</dt>
                    <dd className="font-mono-tabular text-[#1C1917]">
                      {activeReceiptRecord.phone}
                    </dd>
                  </div>
                  <div className="sm:col-span-2">
                    <dt className="text-xs text-[#78716C]">Address</dt>
                    <dd className="text-[#1C1917]">{activeReceiptRecord.address}</dd>
                  </div>
                </dl>
              </div>

              <div className="no-print flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-[#E5E0D8]">
                <button
                  onClick={() => setSubmittedReceipt(null)}
                  className="px-4 py-2 text-xs font-semibold text-[#44403C] border border-[#D6CEBE] rounded-lg hover:bg-[#F5F0E6]"
                >
                  Submit Another Admission
                </button>
                <div className="flex items-center gap-3">
                  <button
                    onClick={() => {
                      handleSelectAdmittedStudent(activeReceiptRecord.id);
                      setActiveTab('student-id');
                    }}
                    className="px-4 py-2 text-xs font-semibold text-[#1E3A8A] border border-[#1E3A8A] rounded-lg hover:bg-[#EFF6FF]"
                  >
                    View Student I-Card
                  </button>
                  <button
                    onClick={() =>
                      onRequestDownload(
                        `Admission Slip — ${activeReceiptRecord.studentName}`,
                        isReceiptApproved,
                        () => window.print()
                      )
                    }
                    className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#1E3A8A] rounded-lg hover:bg-[#172554]"
                  >
                    <Lock className="w-3.5 h-3.5" />
                    <span>Print / Download Admission Slip</span>
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <form
              onSubmit={handleSubmitAdmission}
              className="no-print bg-white border border-[#E5E0D8] rounded-xl p-6 sm:p-8 space-y-6"
            >
              <div className="flex items-center gap-4 border-b border-[#E5E0D8] pb-4">
                <img
                  src={logoUrl}
                  alt={`${settings.schoolNameEn} Logo`}
                  referrerPolicy="no-referrer"
                  className="w-14 h-14 rounded-full object-contain bg-white border border-[#D6CEBE] p-0.5 shrink-0"
                />
                <div>
                  <p className="text-xs font-semibold text-[#9A3412] uppercase tracking-wider">
                    {settings.schoolNameEn} · {settings.schoolNameHi}
                  </p>
                  <h2 className="font-display text-xl font-bold text-[#1C1917]">
                    Bihar Govt. School Admission Form (बिहार विद्यालय नामांकन प्रपत्र)
                  </h2>
                  <p className="text-xs text-[#57534E] mt-0.5">
                    Fill student details as per Birth Certificate / Previous SLC (TC) & e-Shikshakosh.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#44403C] mb-1">
                    Academic Session *
                  </label>
                  <select
                    value={admForm.academicYear}
                    onChange={(e) => setAdmForm({ ...admForm, academicYear: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-[#D6CEBE] rounded-lg bg-white"
                  >
                    <option value="2026-27">2026-27</option>
                    <option value="2025-26">2025-26</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#44403C] mb-1">
                    Admission Class *
                  </label>
                  <select
                    value={admForm.className}
                    onChange={(e) => setAdmForm({ ...admForm, className: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-[#D6CEBE] rounded-lg bg-white"
                  >
                    {[
                      'Class 6',
                      'Class 7',
                      'Class 8',
                      'Class 9',
                      'Class 10',
                      'Class 11',
                      'Class 12',
                    ].map((cls) => (
                      <option key={cls} value={cls}>
                        {cls}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#44403C] mb-1">
                    Stream (For +2 / Class 11-12)
                  </label>
                  <select
                    value={admForm.stream}
                    onChange={(e) => setAdmForm({ ...admForm, stream: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-[#D6CEBE] rounded-lg bg-white"
                  >
                    <option value="General">General (Class 6-10)</option>
                    <option value="Science">Science (+2 I.Sc.)</option>
                    <option value="Arts">Arts (+2 I.A.)</option>
                    <option value="Commerce">Commerce (+2 I.Com.)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#44403C] mb-1">
                    Student Name (छात्र/छात्रा का नाम) *
                  </label>
                  <input
                    type="text"
                    required
                    value={admForm.studentName}
                    onChange={(e) => setAdmForm({ ...admForm, studentName: e.target.value })}
                    placeholder="Full Name"
                    className="w-full px-3 py-2 text-sm border border-[#D6CEBE] rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#44403C] mb-1">
                    Father's Name (पिता का नाम) *
                  </label>
                  <input
                    type="text"
                    required
                    value={admForm.fatherName}
                    onChange={(e) => setAdmForm({ ...admForm, fatherName: e.target.value })}
                    placeholder="Father's Full Name"
                    className="w-full px-3 py-2 text-sm border border-[#D6CEBE] rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#44403C] mb-1">
                    Mother's Name (माता का नाम) *
                  </label>
                  <input
                    type="text"
                    required
                    value={admForm.motherName}
                    onChange={(e) => setAdmForm({ ...admForm, motherName: e.target.value })}
                    placeholder="Mother's Full Name"
                    className="w-full px-3 py-2 text-sm border border-[#D6CEBE] rounded-lg"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#44403C] mb-1">
                    Date of Birth *
                  </label>
                  <input
                    type="date"
                    required
                    value={admForm.dob}
                    onChange={(e) => setAdmForm({ ...admForm, dob: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-[#D6CEBE] rounded-lg font-mono-tabular"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#44403C] mb-1">
                    Gender *
                  </label>
                  <select
                    value={admForm.gender}
                    onChange={(e) =>
                      setAdmForm({ ...admForm, gender: e.target.value as 'Male' | 'Female' | 'Other' })
                    }
                    className="w-full px-3 py-2 text-sm border border-[#D6CEBE] rounded-lg bg-white"
                  >
                    <option value="Male">Male (छात्र)</option>
                    <option value="Female">Female (छात्रा)</option>
                    <option value="Other">Other</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#44403C] mb-1">
                    Category (कोटि) *
                  </label>
                  <select
                    value={admForm.category}
                    onChange={(e) =>
                      setAdmForm({
                        ...admForm,
                        category: e.target.value as 'General' | 'OBC' | 'EBC' | 'SC' | 'ST',
                      })
                    }
                    className="w-full px-3 py-2 text-sm border border-[#D6CEBE] rounded-lg bg-white"
                  >
                    <option value="General">General</option>
                    <option value="OBC">OBC / BC</option>
                    <option value="EBC">EBC (अत्यंत पिछड़ा)</option>
                    <option value="SC">SC (अनुसूचित जाति)</option>
                    <option value="ST">ST (अनुसूचित जनजाति)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#44403C] mb-1">
                    APAAR / PEN ID (e-Shikshakosh)
                  </label>
                  <input
                    type="text"
                    value={admForm.apaarId}
                    onChange={(e) => setAdmForm({ ...admForm, apaarId: e.target.value })}
                    placeholder="12-digit APAAR ID"
                    className="w-full px-3 py-2 text-sm border border-[#D6CEBE] rounded-lg font-mono-tabular"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#44403C] mb-1">
                    Aadhaar Last 4 Digits
                  </label>
                  <input
                    type="text"
                    maxLength={4}
                    value={admForm.aadharLast4}
                    onChange={(e) => setAdmForm({ ...admForm, aadharLast4: e.target.value })}
                    placeholder="e.g. 4821"
                    className="w-full px-3 py-2 text-sm border border-[#D6CEBE] rounded-lg font-mono-tabular"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#44403C] mb-1">
                    Mobile Number *
                  </label>
                  <input
                    type="tel"
                    required
                    value={admForm.phone}
                    onChange={(e) => setAdmForm({ ...admForm, phone: e.target.value })}
                    placeholder="10-digit mobile"
                    className="w-full px-3 py-2 text-sm border border-[#D6CEBE] rounded-lg font-mono-tabular"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#44403C] mb-1">
                    Blood Group
                  </label>
                  <select
                    value={admForm.bloodGroup}
                    onChange={(e) => setAdmForm({ ...admForm, bloodGroup: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-[#D6CEBE] rounded-lg bg-white"
                  >
                    {['O+', 'O-', 'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-'].map((bg) => (
                      <option key={bg} value={bg}>
                        {bg}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#44403C] mb-1">
                    Previous School & TC No
                  </label>
                  <input
                    type="text"
                    value={admForm.previousSchool}
                    onChange={(e) => setAdmForm({ ...admForm, previousSchool: e.target.value })}
                    placeholder="e.g. Middle School Gangauli"
                    className="w-full px-3 py-2 text-sm border border-[#D6CEBE] rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#44403C] mb-1">
                    Student Passport Photo
                  </label>
                  <div className="flex items-center gap-3">
                    <label className="inline-flex items-center gap-2 px-3 py-2 text-xs font-semibold text-[#1C1917] bg-[#FBF9F5] border border-[#D6CEBE] rounded-lg cursor-pointer hover:bg-[#F2EDE4]">
                      <Upload className="w-4 h-4" />
                      <span>Upload Photo</span>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={(e) => handlePhotoUpload(e, 'admission')}
                        className="hidden"
                      />
                    </label>
                    {admForm.photoDataUrl && (
                      <img
                        src={admForm.photoDataUrl}
                        alt="Preview"
                        className="w-10 h-10 rounded object-cover border border-[#D6CEBE]"
                      />
                    )}
                  </div>
                </div>

                <div className="sm:col-span-2 lg:col-span-3">
                  <label className="block text-xs font-semibold text-[#44403C] mb-1">
                    Permanent Village / Block / District Address *
                  </label>
                  <input
                    type="text"
                    required
                    value={admForm.address}
                    onChange={(e) => setAdmForm({ ...admForm, address: e.target.value })}
                    placeholder="Village Gangauli, Post Gangauli, Block Simri, District Buxar, Bihar"
                    className="w-full px-3 py-2 text-sm border border-[#D6CEBE] rounded-lg"
                  />
                </div>
              </div>

              <div className="flex justify-end pt-3 border-t border-[#E5E0D8]">
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-6 py-2.5 text-sm font-semibold text-white bg-[#1E3A8A] rounded-lg hover:bg-[#172554] disabled:opacity-60"
                >
                  {submitting ? 'Submitting...' : 'Submit Admission Form'}
                </button>
              </div>
            </form>
          )}

          {/* Admissions Registry Table */}
          <div className="no-print bg-white border border-[#E5E0D8] rounded-xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-[#1C1917]">
                Student Admission Register ({admissions.length})
              </h3>
              <span className="text-xs text-[#78716C]">
                Admin approval & registered mobile verification required for I-Card downloads
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-[#E5E0D8] text-xs uppercase text-[#78716C]">
                    <th className="py-2.5 pr-4">Adm No</th>
                    <th className="py-2.5 pr-4">Student Name</th>
                    <th className="py-2.5 pr-4">Father's Name</th>
                    <th className="py-2.5 pr-4">Class</th>
                    <th className="py-2.5 pr-4">Download Approval</th>
                    <th className="py-2.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5E0D8]">
                  {admissions.map((adm) => {
                    const approved = adm.downloadApproved ?? adm.status === 'Approved';
                    return (
                      <tr key={adm.id}>
                        <td className="py-3 pr-4 font-mono-tabular text-xs font-semibold">
                          {adm.admissionNo}
                        </td>
                        <td className="py-3 pr-4 font-semibold text-[#1C1917]">
                          {adm.studentName}
                        </td>
                        <td className="py-3 pr-4 text-[#57534E]">{adm.fatherName}</td>
                        <td className="py-3 pr-4 text-[#1C1917]">
                          {adm.className} {adm.rollNo ? `· Roll ${adm.rollNo}` : ''}
                        </td>
                        <td className="py-3 pr-4">
                          <span
                            className={`text-xs font-semibold ${
                              approved ? 'text-[#15803D]' : 'text-[#B45309]'
                            }`}
                          >
                            {approved ? 'Approved for Download' : 'Pending Admin Approval'}
                          </span>
                        </td>
                        <td className="py-3 text-right space-x-3 whitespace-nowrap">
                          {isAdmin && (
                            <button
                              onClick={() =>
                                adm.status === 'Pending'
                                  ? onApproveAdmission(
                                      adm.id,
                                      adm.rollNo || String(260000 + Math.floor(Math.random() * 900))
                                    )
                                  : onToggleAdmissionApproval(adm.id, !approved)
                              }
                              className="inline-flex items-center gap-1 text-xs font-semibold text-[#15803D] hover:underline"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>{approved ? 'Hold' : 'Approve'}</span>
                            </button>
                          )}
                          <button
                            onClick={() => {
                              handleSelectAdmittedStudent(adm.id);
                              setActiveTab('student-id');
                            }}
                            className="inline-flex items-center gap-1 text-xs font-semibold text-[#1E3A8A] hover:underline"
                          >
                            <CreditCard className="w-3.5 h-3.5" />
                            <span>I-Card</span>
                          </button>
                          {isAdmin && (
                            <button
                              onClick={() => onDeleteAdmission(adm.id)}
                              className="inline-flex items-center gap-1 text-xs font-semibold text-[#B91C1C] hover:underline"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              <span>Delete</span>
                            </button>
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

      {/* TAB 2: STUDENTS I-CARD */}
      {activeTab === 'student-id' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Controls */}
          <div className="no-print lg:col-span-6 bg-white border border-[#E5E0D8] rounded-xl p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-xl font-bold text-[#1C1917]">
                Student I-Card Generator (छात्र पहचान पत्र)
              </h2>
              <span
                className={`text-xs font-semibold inline-flex items-center gap-1 ${
                  isStudentCardApproved ? 'text-[#15803D]' : 'text-[#B45309]'
                }`}
              >
                {isStudentCardApproved ? (
                  <>
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Admin Approved</span>
                  </>
                ) : (
                  <>
                    <ShieldAlert className="w-3.5 h-3.5" />
                    <span>Approval Pending</span>
                  </>
                )}
              </span>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#44403C] mb-1">
                Load From Admitted Students
              </label>
              <select
                value={selectedStudentId}
                onChange={(e) => handleSelectAdmittedStudent(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-[#D6CEBE] rounded-lg bg-white"
              >
                {admissions.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.studentName} ({a.className} · {a.admissionNo})
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-[#E5E0D8]">
              <div>
                <label className="block text-xs font-semibold text-[#44403C] mb-1">
                  Student Name
                </label>
                <input
                  type="text"
                  value={studentCard.studentName}
                  onChange={(e) => setStudentCard({ ...studentCard, studentName: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-[#D6CEBE] rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#44403C] mb-1">
                  Father's Name
                </label>
                <input
                  type="text"
                  value={studentCard.fatherName}
                  onChange={(e) => setStudentCard({ ...studentCard, fatherName: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-[#D6CEBE] rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#44403C] mb-1">Class</label>
                <input
                  type="text"
                  value={studentCard.className}
                  onChange={(e) => setStudentCard({ ...studentCard, className: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-[#D6CEBE] rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#44403C] mb-1">Roll No</label>
                <input
                  type="text"
                  value={studentCard.rollNo}
                  onChange={(e) => setStudentCard({ ...studentCard, rollNo: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-[#D6CEBE] rounded-lg font-mono-tabular"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#44403C] mb-1">
                  Admission No
                </label>
                <input
                  type="text"
                  value={studentCard.admissionNo}
                  onChange={(e) => setStudentCard({ ...studentCard, admissionNo: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-[#D6CEBE] rounded-lg font-mono-tabular"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#44403C] mb-1">
                  Date of Birth
                </label>
                <input
                  type="text"
                  value={studentCard.dob}
                  onChange={(e) => setStudentCard({ ...studentCard, dob: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-[#D6CEBE] rounded-lg font-mono-tabular"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#44403C] mb-1">
                  Blood Group
                </label>
                <input
                  type="text"
                  value={studentCard.bloodGroup}
                  onChange={(e) => setStudentCard({ ...studentCard, bloodGroup: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-[#D6CEBE] rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#44403C] mb-1">Mobile</label>
                <input
                  type="text"
                  value={studentCard.phone}
                  onChange={(e) => setStudentCard({ ...studentCard, phone: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-[#D6CEBE] rounded-lg font-mono-tabular"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-[#44403C] mb-1">Address</label>
                <input
                  type="text"
                  value={studentCard.address}
                  onChange={(e) => setStudentCard({ ...studentCard, address: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-[#D6CEBE] rounded-lg"
                />
              </div>
              <div className="sm:col-span-2 flex flex-wrap items-center justify-between gap-2 pt-2">
                <label className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-[#1C1917] bg-[#FBF9F5] border border-[#D6CEBE] rounded-lg cursor-pointer hover:bg-[#F2EDE4]">
                  <Upload className="w-4 h-4" />
                  <span>Change Student Photo</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => handlePhotoUpload(e, 'student-id')}
                    className="hidden"
                  />
                </label>
                <button
                  type="button"
                  onClick={() =>
                    onRequestDownload(
                      `Student I-Card — ${studentCard.studentName}`,
                      isStudentCardApproved,
                      () => window.print()
                    )
                  }
                  className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#1E3A8A] rounded-lg hover:bg-[#172554]"
                >
                  <Printer className="w-4 h-4" />
                  <span>Download / Print Student I-Card</span>
                </button>
              </div>
            </div>
          </div>

          {/* Printable Student ID Card Preview */}
          <div className="lg:col-span-6 flex justify-center">
            <div className="print-only-area w-full max-w-[360px] bg-white border-2 border-[#1E3A8A] rounded-xl overflow-hidden shadow-sm">
              {/* Top School Header with Logo */}
              <div className="bg-[#1E3A8A] text-white px-3.5 py-3 flex items-center gap-3">
                <img
                  src={logoUrl}
                  alt={`${settings.schoolNameEn} Logo`}
                  referrerPolicy="no-referrer"
                  className="w-12 h-12 rounded-full object-contain bg-white p-0.5 shrink-0"
                />
                <div className="min-w-0 flex-1 text-left space-y-0.5">
                  <p className="text-[9px] uppercase tracking-widest text-[#FDE68A]">
                    Govt. of Bihar · Education Department
                  </p>
                  <h3 className="text-[11px] font-bold leading-tight">{settings.schoolNameEn}</h3>
                  <p className="text-[10px] font-medium text-[#E0E7FF]">{settings.schoolNameHi}</p>
                </div>
              </div>

              <div className="bg-[#9A3412] text-white text-center py-1 text-[11px] font-semibold tracking-wider uppercase">
                Student Identity Card · {studentCard.academicYear}
              </div>

              {/* Photo & Details */}
              <div className="p-5 flex flex-col items-center space-y-4">
                <div className="w-28 h-32 rounded-lg overflow-hidden border-2 border-[#1E3A8A] bg-[#F5F0E6]">
                  <img
                    src={studentCard.photoDataUrl}
                    alt={studentCard.studentName}
                    className="w-full h-full object-cover"
                  />
                </div>

                <div className="text-center">
                  <h4 className="font-display text-lg font-bold text-[#1C1917]">
                    {studentCard.studentName}
                  </h4>
                  <p className="text-xs font-semibold text-[#1E3A8A]">
                    {studentCard.className} ({studentCard.stream}) · Roll No:{' '}
                    <span className="font-mono-tabular">{studentCard.rollNo}</span>
                  </p>
                </div>

                <dl className="w-full text-xs space-y-1.5 border-t border-[#E5E0D8] pt-3">
                  <div className="flex justify-between gap-2">
                    <dt className="text-[#78716C]">Admission No:</dt>
                    <dd className="font-semibold font-mono-tabular text-[#1C1917]">
                      {studentCard.admissionNo}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-[#78716C]">Father's Name:</dt>
                    <dd className="font-medium text-[#1C1917] text-right">
                      {studentCard.fatherName}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-[#78716C]">Date of Birth:</dt>
                    <dd className="font-mono-tabular text-[#1C1917]">{studentCard.dob}</dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-[#78716C]">Blood Group:</dt>
                    <dd className="font-semibold text-[#9A3412]">{studentCard.bloodGroup}</dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-[#78716C]">Contact:</dt>
                    <dd className="font-mono-tabular text-[#1C1917]">{studentCard.phone}</dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-[#78716C] shrink-0">Address:</dt>
                    <dd className="text-[#1C1917] text-right">{studentCard.address}</dd>
                  </div>
                </dl>

                <div className="w-full flex items-end justify-between pt-3 border-t border-[#E5E0D8] text-[10px] text-[#57534E]">
                  <span>UDISE: {settings.udiseCode}</span>
                  <div className="flex items-center gap-2 text-right">
                    <img
                      src={logoUrl}
                      alt="School Seal"
                      referrerPolicy="no-referrer"
                      className="w-7 h-7 rounded-full object-contain opacity-85"
                    />
                    <div>
                      <p className="font-semibold text-[#1C1917]">{settings.principalName}</p>
                      <p>Principal Signature & Seal</p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: STAFF I-CARD */}
      {activeTab === 'staff-id' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="no-print lg:col-span-6 bg-white border border-[#E5E0D8] rounded-xl p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-xl font-bold text-[#1C1917]">
                Staff I-Card Generator (शिक्षक / कर्मी पहचान पत्र)
              </h2>
              {activeStaffRecord && isAdmin && (
                <button
                  type="button"
                  onClick={() =>
                    onToggleStaffApproval(activeStaffRecord.id, !isStaffCardApproved)
                  }
                  className={`text-xs font-semibold px-2.5 py-1 rounded border ${
                    isStaffCardApproved
                      ? 'bg-[#F0FDF4] text-[#15803D] border-[#BBF7D0]'
                      : 'bg-[#FEF2F2] text-[#B91C1C] border-[#FECACA]'
                  }`}
                >
                  {isStaffCardApproved ? 'Approved ✓' : 'Pending (Approve)'}
                </button>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#44403C] mb-1">
                Load From Registered School Staff
              </label>
              <select
                value={selectedStaffId}
                onChange={(e) => handleSelectStaffForCard(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-[#D6CEBE] rounded-lg bg-white"
              >
                {staffList.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.designation})
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-[#E5E0D8]">
              <div>
                <label className="block text-xs font-semibold text-[#44403C] mb-1">
                  Staff Full Name
                </label>
                <input
                  type="text"
                  value={staffCard.name}
                  onChange={(e) => setStaffCard({ ...staffCard, name: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-[#D6CEBE] rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#44403C] mb-1">
                  Hindi Name
                </label>
                <input
                  type="text"
                  value={staffCard.nameHi}
                  onChange={(e) => setStaffCard({ ...staffCard, nameHi: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-[#D6CEBE] rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#44403C] mb-1">
                  Designation
                </label>
                <input
                  type="text"
                  value={staffCard.designation}
                  onChange={(e) => setStaffCard({ ...staffCard, designation: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-[#D6CEBE] rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#44403C] mb-1">Subject</label>
                <input
                  type="text"
                  value={staffCard.subject}
                  onChange={(e) => setStaffCard({ ...staffCard, subject: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-[#D6CEBE] rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#44403C] mb-1">
                  Employee / e-Shikshakosh ID
                </label>
                <input
                  type="text"
                  value={staffCard.staffCode}
                  onChange={(e) => setStaffCard({ ...staffCard, staffCode: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-[#D6CEBE] rounded-lg font-mono-tabular"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#44403C] mb-1">
                  Cadre Type
                </label>
                <input
                  type="text"
                  value={staffCard.teacherType}
                  onChange={(e) => setStaffCard({ ...staffCard, teacherType: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-[#D6CEBE] rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#44403C] mb-1">
                  Blood Group
                </label>
                <input
                  type="text"
                  value={staffCard.bloodGroup}
                  onChange={(e) => setStaffCard({ ...staffCard, bloodGroup: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-[#D6CEBE] rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#44403C] mb-1">
                  Contact Number
                </label>
                <input
                  type="text"
                  value={staffCard.mobile}
                  onChange={(e) => setStaffCard({ ...staffCard, mobile: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-[#D6CEBE] rounded-lg font-mono-tabular"
                />
              </div>

              <div className="sm:col-span-2 flex flex-wrap items-center justify-between gap-2 pt-2">
                <label className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-[#1C1917] bg-[#FBF9F5] border border-[#D6CEBE] rounded-lg cursor-pointer hover:bg-[#F2EDE4]">
                  <Upload className="w-4 h-4" />
                  <span>Change Staff Photo</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => handlePhotoUpload(e, 'staff-id')}
                    className="hidden"
                  />
                </label>
                <button
                  type="button"
                  onClick={() =>
                    onRequestDownload(
                      `Staff I-Card — ${staffCard.name}`,
                      isStaffCardApproved,
                      () => window.print()
                    )
                  }
                  className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#9A3412] rounded-lg hover:bg-[#7C2D12]"
                >
                  <Printer className="w-4 h-4" />
                  <span>Download / Print Staff I-Card</span>
                </button>
              </div>
            </div>
          </div>

          {/* Printable Staff ID Card Preview */}
          <div className="lg:col-span-6 flex justify-center">
            <div className="print-only-area w-full max-w-[360px] bg-white border-2 border-[#9A3412] rounded-xl overflow-hidden shadow-sm">
              <div className="bg-[#9A3412] text-white px-3.5 py-3 flex items-center gap-3">
                <img
                  src={logoUrl}
                  alt={`${settings.schoolNameEn} Logo`}
                  referrerPolicy="no-referrer"
                  className="w-12 h-12 rounded-full object-contain bg-white p-0.5 shrink-0"
                />
                <div className="min-w-0 flex-1 text-left space-y-0.5">
                  <p className="text-[9px] uppercase tracking-widest text-[#FDE68A]">
                    Department of Education · Govt. of Bihar
                  </p>
                  <h3 className="text-[11px] font-bold leading-tight">{settings.schoolNameEn}</h3>
                  <p className="text-[10px] font-medium text-[#FED7AA]">{settings.schoolNameHi}</p>
                </div>
              </div>

              <div className="bg-[#1C1917] text-white text-center py-1 text-[11px] font-semibold tracking-wider uppercase flex items-center justify-center gap-1.5">
                <UserCheck className="w-3.5 h-3.5 text-[#FDE68A]" />
                <span>Official Staff Identity Card</span>
              </div>

              <div className="p-5 flex flex-col items-center space-y-4">
                <div className="w-28 h-32 rounded-lg overflow-hidden border-2 border-[#9A3412] bg-[#F5F0E6]">
                  <img
                    src={staffCard.photoDataUrl}
                    alt={staffCard.name}
                    className="w-full h-full object-cover"
                  />
                </div>

                <div className="text-center">
                  <h4 className="font-display text-lg font-bold text-[#1C1917]">{staffCard.name}</h4>
                  {staffCard.nameHi && (
                    <p className="text-xs font-medium text-[#1E3A8A]">{staffCard.nameHi}</p>
                  )}
                  <p className="text-xs font-semibold text-[#9A3412] mt-0.5">
                    {staffCard.designation}
                  </p>
                </div>

                <dl className="w-full text-xs space-y-1.5 border-t border-[#E5E0D8] pt-3">
                  <div className="flex justify-between gap-2">
                    <dt className="text-[#78716C]">Employee ID:</dt>
                    <dd className="font-semibold font-mono-tabular text-[#1C1917]">
                      {staffCard.staffCode}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-[#78716C]">Cadre:</dt>
                    <dd className="font-medium text-[#1C1917]">{staffCard.teacherType}</dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-[#78716C]">Subject:</dt>
                    <dd className="font-medium text-[#1C1917] text-right">{staffCard.subject}</dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-[#78716C]">Joining Year:</dt>
                    <dd className="font-mono-tabular text-[#1C1917]">{staffCard.joiningYear}</dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-[#78716C]">Blood Group:</dt>
                    <dd className="font-semibold text-[#9A3412]">{staffCard.bloodGroup}</dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-[#78716C]">School Phone:</dt>
                    <dd className="font-mono-tabular text-[#1C1917]">{staffCard.mobile}</dd>
                  </div>
                </dl>

                <div className="w-full flex items-end justify-between gap-2 pt-3 border-t border-[#E5E0D8] text-[10px] text-[#57534E]">
                  <span>Village Gangauli, Post Gangauli, Block Simri, District Buxar, Bihar</span>
                  <div className="flex items-center gap-1.5 text-right shrink-0">
                    <img
                      src={logoUrl}
                      alt="School Seal"
                      referrerPolicy="no-referrer"
                      className="w-7 h-7 rounded-full object-contain opacity-85"
                    />
                    <div>
                      <p className="font-semibold text-[#1C1917]">{settings.principalName}</p>
                      <p>Issuing Authority</p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

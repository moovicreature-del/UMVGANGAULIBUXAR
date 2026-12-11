import React, { useState } from 'react';
import {
  Award,
  Calendar,
  CheckCircle2,
  Edit3,
  FileText,
  Image as ImageIcon,
  ImagePlus,
  Newspaper,
  Phone,
  Plus,
  Save,
  ShieldCheck,
  Trash2,
  Upload,
  Users,
  X,
  XCircle,
} from 'lucide-react';
import {
  AdmissionRecord,
  AppreciationCertificate,
  ExamSchedule,
  HolidayEntry,
  MarksheetRecord,
  NoticeCategory,
  OccasionCategory,
  OccasionPhoto,
  PortalSection,
  RegisteredMobileUser,
  SchoolNotice,
  SchoolSettings,
  StaffMember,
  SyllabusEntry,
  TeacherType,
} from '../types';
import { compressImageFile } from '../utils/imageCompress';
import { SCHOOL_IMAGES } from '../data/vidyalayaData';

interface AdminControlCenterProps {
  isOpen: boolean;
  onClose: () => void;
  adminSessionId: string | null;
  settings: SchoolSettings;
  staffList: StaffMember[];
  admissions: AdmissionRecord[];
  occasions: OccasionPhoto[];
  notices: SchoolNotice[];
  holidays: HolidayEntry[];
  syllabusList: SyllabusEntry[];
  examSchedules: ExamSchedule[];
  marksheets: MarksheetRecord[];
  certificates: AppreciationCertificate[];
  registeredMobiles: RegisteredMobileUser[];
  onOpenLogoManager: () => void;
  onNavigate: (section: PortalSection) => void;
  // Mobiles
  onSaveRegisteredMobile: (
    entry: Omit<RegisteredMobileUser, 'id'> & { id?: string }
  ) => Promise<unknown>;
  onDeleteRegisteredMobile: (id: string, mobile?: string) => Promise<unknown>;
  // Staff
  onRegisterStaff: (member: Omit<StaffMember, 'id' | 'isActive'>) => Promise<unknown>;
  onUpdateStaff: (member: StaffMember) => Promise<unknown>;
  onToggleStaffApproval: (id: string, approved: boolean) => Promise<unknown>;
  onDeleteStaff: (id: string) => Promise<unknown>;
  // Students
  onSubmitAdmission: (record: Omit<AdmissionRecord, 'id' | 'status'>) => Promise<unknown>;
  onUpdateAdmission: (record: AdmissionRecord) => Promise<unknown>;
  onToggleAdmissionApproval: (id: string, approved: boolean) => Promise<unknown>;
  onDeleteAdmission: (id: string) => Promise<unknown>;
  // Occasions
  onAddOccasion: (occ: Omit<OccasionPhoto, 'id'>) => Promise<unknown>;
  onUpdateOccasion: (occ: OccasionPhoto) => Promise<unknown>;
  onDeleteOccasion: (id: string) => Promise<unknown>;
  // Notices
  onAddNotice: (notice: Omit<SchoolNotice, 'id'>) => Promise<unknown>;
  onUpdateNotice: (notice: SchoolNotice) => Promise<unknown>;
  onDeleteNotice: (id: string) => Promise<unknown>;
  // Calendar & Settings
  onAddHoliday: (holiday: Omit<HolidayEntry, 'id'>) => Promise<unknown>;
  onUpdateHoliday: (holiday: HolidayEntry) => Promise<unknown>;
  onDeleteHoliday: (id: string) => Promise<unknown>;
  onUpdateSettings: (next: SchoolSettings) => Promise<unknown>;
  onDeleteSyllabus: (id: string) => Promise<unknown>;
  // Exams, Marksheets, Certificates
  onToggleExamApproval: (id: string, approved: boolean) => Promise<unknown>;
  onDeleteExamSchedule: (id: string) => Promise<unknown>;
  onTogglePublishMarksheet: (id: string, nextPublished: boolean) => Promise<unknown>;
  onToggleMarksheetApproval: (id: string, approved: boolean) => Promise<unknown>;
  onDeleteMarksheet: (id: string) => Promise<unknown>;
  onToggleCertificateApproval: (id: string, approved: boolean) => Promise<unknown>;
  onDeleteCertificate: (id: string) => Promise<unknown>;
}

type CmsTab =
  | 'approvals-mobiles'
  | 'staff'
  | 'students'
  | 'occasions'
  | 'notices'
  | 'calendar-settings'
  | 'certs-exams';

const TAB_ITEMS: Array<{ id: CmsTab; label: string; icon: React.FC<{ className?: string }> }> = [
  { id: 'approvals-mobiles', label: 'Approvals & Registered Mobiles', icon: ShieldCheck },
  { id: 'staff', label: 'Staff & Photos', icon: Users },
  { id: 'students', label: 'Students & IDs', icon: FileText },
  { id: 'occasions', label: 'Occasions', icon: ImageIcon },
  { id: 'notices', label: 'News & Notices', icon: Newspaper },
  { id: 'calendar-settings', label: 'Calendar & School Info', icon: Calendar },
  { id: 'certs-exams', label: 'Certificates, Marks & Exams', icon: Award },
];

export const AdminControlCenter: React.FC<AdminControlCenterProps> = ({
  isOpen,
  onClose,
  adminSessionId,
  settings,
  staffList,
  admissions,
  occasions,
  notices,
  holidays,
  syllabusList,
  examSchedules,
  marksheets,
  certificates,
  registeredMobiles,
  onOpenLogoManager,
  onNavigate,
  onSaveRegisteredMobile,
  onDeleteRegisteredMobile,
  onRegisterStaff,
  onUpdateStaff,
  onToggleStaffApproval,
  onDeleteStaff,
  onSubmitAdmission,
  onUpdateAdmission,
  onToggleAdmissionApproval,
  onDeleteAdmission,
  onAddOccasion,
  onUpdateOccasion,
  onDeleteOccasion,
  onAddNotice,
  onUpdateNotice,
  onDeleteNotice,
  onAddHoliday,
  onUpdateHoliday,
  onDeleteHoliday,
  onUpdateSettings,
  onDeleteSyllabus,
  onToggleExamApproval,
  onDeleteExamSchedule,
  onTogglePublishMarksheet,
  onToggleMarksheetApproval,
  onDeleteMarksheet,
  onToggleCertificateApproval,
  onDeleteCertificate,
}) => {
  const [activeTab, setActiveTab] = useState<CmsTab>('approvals-mobiles');

  // Registered Mobile Form State
  const [mobEditId, setMobEditId] = useState<string | undefined>(undefined);
  const [mobForm, setMobForm] = useState({
    fullName: '',
    mobile: '',
    role: 'Student' as RegisteredMobileUser['role'],
    referenceCode: '',
    isActive: true,
  });

  // Staff Form State
  const [staffEditId, setStaffEditId] = useState<string | undefined>(undefined);
  const [staffForm, setStaffForm] = useState({
    staffCode: '',
    name: '',
    nameHi: '',
    designation: 'Secondary Teacher (TGT)',
    subject: '',
    qualification: '',
    teacherType: 'BPSC TRE' as TeacherType,
    joiningYear: '2026',
    mobileForIdCard: '',
    bloodGroup: 'O+',
    photoDataUrl: '',
    isActive: true,
    downloadApproved: true,
  });

  // Student Form State
  const [stuEditId, setStuEditId] = useState<string | undefined>(undefined);
  const [stuForm, setStuForm] = useState({
    admissionNo: '',
    studentName: '',
    fatherName: '',
    motherName: '',
    dob: '',
    gender: 'Male' as AdmissionRecord['gender'],
    className: 'Class 10',
    stream: 'General',
    rollNo: '',
    category: 'OBC' as AdmissionRecord['category'],
    phone: '',
    bloodGroup: 'B+',
    address: settings.address,
    academicYear: '2026-27',
    photoDataUrl: '',
    status: 'Approved' as AdmissionRecord['status'],
    downloadApproved: true,
  });

  // Occasion Form State
  const [occEditId, setOccEditId] = useState<string | undefined>(undefined);
  const [occForm, setOccForm] = useState({
    title: '',
    titleHi: '',
    category: 'School Event' as OccasionCategory,
    eventDate: new Date().toISOString().slice(0, 10),
    caption: '',
    photoDataUrl: '',
  });

  // Notice Form State
  const [notEditId, setNotEditId] = useState<string | undefined>(undefined);
  const [notForm, setNotForm] = useState({
    title: '',
    titleHi: '',
    category: 'General' as NoticeCategory,
    noticeNumber: '',
    publishDate: new Date().toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    }),
    summary: '',
    isUrgent: false,
  });

  // Holiday Form State
  const [holEditId, setHolEditId] = useState<string | undefined>(undefined);
  const [holForm, setHolForm] = useState({
    title: '',
    titleHi: '',
    startDate: '',
    endDate: '',
    daysCount: 1,
    category: 'Festival' as HolidayEntry['category'],
    orderSource: 'Bihar Education Dept. Calendar',
  });

  // Settings Draft
  const [settingsDraft, setSettingsDraft] = useState<SchoolSettings>(settings);
  const [statusBanner, setStatusBanner] = useState('');

  if (!isOpen) return null;

  const notify = (msg: string) => {
    setStatusBanner(msg);
    setTimeout(() => setStatusBanner(''), 3500);
  };

  // Image Helper
  const handleImageSelect = async (
    e: React.ChangeEvent<HTMLInputElement>,
    cb: (dataUrl: string) => void,
    w = 480,
    h = 480
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const compressed = await compressImageFile(file, w, h, 0.78);
    cb(compressed);
  };

  return (
    <div className="no-print fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-2 sm:p-5">
      <div className="bg-[#FBF9F5] border border-[#D6CEBE] rounded-2xl max-w-6xl w-full h-[92vh] flex flex-col overflow-hidden shadow-2xl">
        {/* Top Modal Header */}
        <div className="bg-white border-b border-[#E5E0D8] px-5 py-4 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div>
            <p className="text-[11px] uppercase tracking-widest text-[#9A3412] font-bold">
              Master Website Control · एडमिन नियंत्रण केंद्र{' '}
              {adminSessionId ? `(ID: ${adminSessionId})` : ''}
            </p>
            <h2 className="font-display text-xl sm:text-2xl font-bold text-[#1C1917]">
              Admin Control Center — Edit, Delete & Download Approvals
            </h2>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenLogoManager();
              }}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-[#1E3A8A] bg-[#EFF6FF] border border-[#BFDBFE] rounded-lg hover:bg-[#DBEAFE]"
            >
              <ImagePlus className="w-3.5 h-3.5" />
              <span>School Logo Manager</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Admin Control Center"
              className="p-2 rounded-lg hover:bg-[#F2EDE4] text-[#1C1917]"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="bg-[#F2EDE4] border-b border-[#E5E0D8] px-4 py-2 flex items-center gap-1.5 overflow-x-auto shrink-0">
          {TAB_ITEMS.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setActiveTab(tab.id);
                  if (tab.id === 'calendar-settings') {
                    setSettingsDraft(settings);
                  }
                }}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg whitespace-nowrap transition-colors ${
                  active
                    ? 'bg-white text-[#1E3A8A] shadow-xs border border-[#D6CEBE]'
                    : 'text-[#57534E] hover:text-[#1C1917] hover:bg-white/60'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {statusBanner && (
          <div className="bg-[#F0FDF4] border-b border-[#BBF7D0] px-5 py-2 text-xs font-semibold text-[#166534] flex items-center gap-2 shrink-0">
            <CheckCircle2 className="w-4 h-4" />
            <span>{statusBanner}</span>
          </div>
        )}

        {/* Scrollable Content Area */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-8">
          {/* TAB 1: APPROVALS & REGISTERED MOBILES */}
          {activeTab === 'approvals-mobiles' && (
            <div className="space-y-8">
              {/* Registered Mobiles Form & Directory */}
              <div className="bg-white border border-[#E5E0D8] rounded-xl p-5 space-y-5">
                <div className="border-b border-[#E5E0D8] pb-3">
                  <h3 className="font-display text-lg font-bold text-[#1C1917]">
                    Registered Mobile Numbers (डाउनलोड हेतु रजिस्टर्ड मोबाइल नंबर)
                  </h3>
                  <p className="text-xs text-[#57534E]">
                    Users must enter an active registered 10-digit mobile number before downloading
                    Admin-approved I-Cards, Certificates, Marksheets, or Exam Schedules.
                  </p>
                </div>

                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    if (!mobForm.fullName.trim() || !mobForm.mobile.trim()) return;
                    await onSaveRegisteredMobile({
                      id: mobEditId,
                      fullName: mobForm.fullName.trim(),
                      mobile: mobForm.mobile.trim(),
                      role: mobForm.role,
                      referenceCode: mobForm.referenceCode.trim(),
                      isActive: mobForm.isActive,
                    });
                    setMobEditId(undefined);
                    setMobForm({
                      fullName: '',
                      mobile: '',
                      role: 'Student',
                      referenceCode: '',
                      isActive: true,
                    });
                    notify('Registered mobile saved.');
                  }}
                  className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end"
                >
                  <div>
                    <label className="block text-xs font-semibold text-[#44403C] mb-1">
                      Full Name *
                    </label>
                    <input
                      type="text"
                      required
                      value={mobForm.fullName}
                      onChange={(e) => setMobForm({ ...mobForm, fullName: e.target.value })}
                      placeholder="Student / Staff Name"
                      className="w-full px-3 py-2 text-xs border border-[#D6CEBE] rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#44403C] mb-1">
                      10-Digit Mobile *
                    </label>
                    <input
                      type="tel"
                      required
                      value={mobForm.mobile}
                      onChange={(e) => setMobForm({ ...mobForm, mobile: e.target.value })}
                      placeholder="9876543210"
                      className="w-full px-3 py-2 text-xs border border-[#D6CEBE] rounded-lg font-mono-tabular"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#44403C] mb-1">Role</label>
                    <select
                      value={mobForm.role}
                      onChange={(e) =>
                        setMobForm({
                          ...mobForm,
                          role: e.target.value as RegisteredMobileUser['role'],
                        })
                      }
                      className="w-full px-3 py-2 text-xs border border-[#D6CEBE] rounded-lg bg-white"
                    >
                      <option value="Student">Student</option>
                      <option value="Parent">Parent</option>
                      <option value="Teacher">Teacher</option>
                      <option value="Clerk">Clerk</option>
                      <option value="Principal">Principal</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#44403C] mb-1">
                      Ref / Adm / Staff Code
                    </label>
                    <input
                      type="text"
                      value={mobForm.referenceCode}
                      onChange={(e) => setMobForm({ ...mobForm, referenceCode: e.target.value })}
                      placeholder="e.g. UMVG-2026-001"
                      className="w-full px-3 py-2 text-xs border border-[#D6CEBE] rounded-lg font-mono-tabular"
                    />
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="submit"
                      className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold text-white bg-[#1E3A8A] rounded-lg hover:bg-[#172554]"
                    >
                      <Phone className="w-3.5 h-3.5" />
                      <span>{mobEditId ? 'Update' : 'Add Mobile'}</span>
                    </button>
                    {mobEditId && (
                      <button
                        type="button"
                        onClick={() => {
                          setMobEditId(undefined);
                          setMobForm({
                            fullName: '',
                            mobile: '',
                            role: 'Student',
                            referenceCode: '',
                            isActive: true,
                          });
                        }}
                        className="px-2.5 py-2 text-xs border border-[#D6CEBE] rounded-lg"
                      >
                        Cancel
                      </button>
                    )}
                  </div>
                </form>

                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-[#E5E0D8] uppercase text-[#78716C]">
                        <th className="py-2 pr-3">Name</th>
                        <th className="py-2 pr-3">Mobile</th>
                        <th className="py-2 pr-3">Role</th>
                        <th className="py-2 pr-3">Ref Code</th>
                        <th className="py-2 pr-3">Status</th>
                        <th className="py-2 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E5E0D8]">
                      {registeredMobiles.map((m) => (
                        <tr key={m.id}>
                          <td className="py-2.5 pr-3 font-semibold text-[#1C1917]">{m.fullName}</td>
                          <td className="py-2.5 pr-3 font-mono-tabular font-semibold text-[#1E3A8A]">
                            {m.mobile}
                          </td>
                          <td className="py-2.5 pr-3">{m.role}</td>
                          <td className="py-2.5 pr-3 font-mono-tabular">{m.referenceCode || '—'}</td>
                          <td className="py-2.5 pr-3">
                            <button
                              type="button"
                              onClick={() =>
                                onSaveRegisteredMobile({ ...m, isActive: !m.isActive })
                              }
                              className={`font-semibold ${
                                m.isActive ? 'text-[#15803D]' : 'text-[#B91C1C]'
                              }`}
                            >
                              {m.isActive ? 'Active (Click to Pause)' : 'Paused (Click to Enable)'}
                            </button>
                          </td>
                          <td className="py-2.5 text-right space-x-2">
                            <button
                              type="button"
                              onClick={() => {
                                setMobEditId(m.id);
                                setMobForm({
                                  fullName: m.fullName,
                                  mobile: m.mobile,
                                  role: m.role,
                                  referenceCode: m.referenceCode || '',
                                  isActive: m.isActive,
                                });
                              }}
                              className="text-[#1E3A8A] font-semibold hover:underline"
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => onDeleteRegisteredMobile(m.id, m.mobile)}
                              className="text-[#B91C1C] font-semibold hover:underline"
                            >
                              Delete
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Unified Download Approvals Overview */}
              <div className="bg-white border border-[#E5E0D8] rounded-xl p-5 space-y-4">
                <h3 className="font-display text-lg font-bold text-[#1C1917]">
                  Quick Download Approval Control (सभी दस्तावेज़ डाउनलोड स्वीकृति)
                </h3>
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 text-xs">
                  {/* Student I-Cards & Receipts */}
                  <div className="space-y-2">
                    <p className="font-bold uppercase tracking-wider text-[#9A3412]">
                      Student Admissions & I-Cards ({admissions.length})
                    </p>
                    <div className="divide-y divide-[#E5E0D8] border border-[#E5E0D8] rounded-lg px-3">
                      {admissions.map((a) => (
                        <div key={a.id} className="py-2 flex items-center justify-between gap-2">
                          <div>
                            <p className="font-semibold text-[#1C1917]">{a.studentName}</p>
                            <p className="text-[11px] text-[#78716C] font-mono-tabular">
                              {a.admissionNo} · {a.className} · Mob: {a.phone}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              onToggleAdmissionApproval(a.id, !(a.downloadApproved ?? a.status === 'Approved'))
                            }
                            className={`px-2.5 py-1 rounded font-semibold ${
                              a.downloadApproved ?? a.status === 'Approved'
                                ? 'bg-[#F0FDF4] text-[#15803D] border border-[#BBF7D0]'
                                : 'bg-[#FEF2F2] text-[#B91C1C] border border-[#FECACA]'
                            }`}
                          >
                            {a.downloadApproved ?? a.status === 'Approved'
                              ? 'Approved ✓'
                              : 'Pending (Approve)'}
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Appreciation Certificates */}
                  <div className="space-y-2">
                    <p className="font-bold uppercase tracking-wider text-[#9A3412]">
                      Appreciation Certificates ({certificates.length})
                    </p>
                    <div className="divide-y divide-[#E5E0D8] border border-[#E5E0D8] rounded-lg px-3">
                      {certificates.map((c) => (
                        <div key={c.id} className="py-2 flex items-center justify-between gap-2">
                          <div>
                            <p className="font-semibold text-[#1C1917]">{c.recipientName}</p>
                            <p className="text-[11px] text-[#78716C]">
                              {c.recipientRole} · {c.certificateNo}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              onToggleCertificateApproval(c.id, !(c.downloadApproved ?? true))
                            }
                            className={`px-2.5 py-1 rounded font-semibold ${
                              c.downloadApproved ?? true
                                ? 'bg-[#F0FDF4] text-[#15803D] border border-[#BBF7D0]'
                                : 'bg-[#FEF2F2] text-[#B91C1C] border border-[#FECACA]'
                            }`}
                          >
                            {c.downloadApproved ?? true ? 'Approved ✓' : 'Held (Approve)'}
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: STAFF & PHOTOS */}
          {activeTab === 'staff' && (
            <div className="space-y-6">
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (!staffForm.name.trim()) return;
                  if (staffEditId) {
                    await onUpdateStaff({
                      ...staffForm,
                      id: staffEditId,
                    });
                    notify(`Staff updated: ${staffForm.name}`);
                  } else {
                    await onRegisterStaff({
                      staffCode: staffForm.staffCode || `UMVG-STF-${staffList.length + 1}`,
                      name: staffForm.name,
                      nameHi: staffForm.nameHi,
                      designation: staffForm.designation,
                      subject: staffForm.subject || 'General',
                      qualification: staffForm.qualification,
                      teacherType: staffForm.teacherType,
                      joiningYear: staffForm.joiningYear,
                      mobileForIdCard: staffForm.mobileForIdCard,
                      bloodGroup: staffForm.bloodGroup,
                      photoDataUrl: staffForm.photoDataUrl || SCHOOL_IMAGES.teacherMale,
                      downloadApproved: staffForm.downloadApproved,
                    });
                    notify('New staff member added.');
                  }
                  setStaffEditId(undefined);
                  setStaffForm({
                    staffCode: '',
                    name: '',
                    nameHi: '',
                    designation: 'Secondary Teacher (TGT)',
                    subject: '',
                    qualification: '',
                    teacherType: 'BPSC TRE',
                    joiningYear: '2026',
                    mobileForIdCard: '',
                    bloodGroup: 'O+',
                    photoDataUrl: '',
                    isActive: true,
                    downloadApproved: true,
                  });
                }}
                className="bg-white border border-[#E5E0D8] rounded-xl p-5 space-y-4"
              >
                <div className="flex items-center justify-between border-b border-[#E5E0D8] pb-2">
                  <h3 className="font-display text-lg font-bold text-[#1C1917]">
                    {staffEditId ? 'Edit Staff Member' : 'Add New Staff & Photo'}
                  </h3>
                  {staffEditId && (
                    <button
                      type="button"
                      onClick={() => setStaffEditId(undefined)}
                      className="text-xs text-[#9A3412] underline"
                    >
                      Clear Edit
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <input
                    type="text"
                    required
                    placeholder="Full Name (English) *"
                    value={staffForm.name}
                    onChange={(e) => setStaffForm({ ...staffForm, name: e.target.value })}
                    className="px-3 py-2 text-xs border border-[#D6CEBE] rounded-lg"
                  />
                  <input
                    type="text"
                    placeholder="Name in Hindi"
                    value={staffForm.nameHi}
                    onChange={(e) => setStaffForm({ ...staffForm, nameHi: e.target.value })}
                    className="px-3 py-2 text-xs border border-[#D6CEBE] rounded-lg"
                  />
                  <input
                    type="text"
                    placeholder="Staff Code (e.g. UMVG-STF-06)"
                    value={staffForm.staffCode}
                    onChange={(e) => setStaffForm({ ...staffForm, staffCode: e.target.value })}
                    className="px-3 py-2 text-xs border border-[#D6CEBE] rounded-lg font-mono-tabular"
                  />
                  <input
                    type="text"
                    required
                    placeholder="Designation *"
                    value={staffForm.designation}
                    onChange={(e) => setStaffForm({ ...staffForm, designation: e.target.value })}
                    className="px-3 py-2 text-xs border border-[#D6CEBE] rounded-lg"
                  />
                  <input
                    type="text"
                    placeholder="Subject *"
                    value={staffForm.subject}
                    onChange={(e) => setStaffForm({ ...staffForm, subject: e.target.value })}
                    className="px-3 py-2 text-xs border border-[#D6CEBE] rounded-lg"
                  />
                  <select
                    value={staffForm.teacherType}
                    onChange={(e) =>
                      setStaffForm({ ...staffForm, teacherType: e.target.value as TeacherType })
                    }
                    className="px-3 py-2 text-xs border border-[#D6CEBE] rounded-lg bg-white"
                  >
                    <option value="Principal">Principal</option>
                    <option value="BPSC TRE">BPSC TRE</option>
                    <option value="Niyojit">Niyojit</option>
                    <option value="Guest">Guest</option>
                    <option value="Non-Teaching">Non-Teaching / Clerk</option>
                  </select>
                  <input
                    type="text"
                    placeholder="Mobile for I-Card"
                    value={staffForm.mobileForIdCard}
                    onChange={(e) =>
                      setStaffForm({ ...staffForm, mobileForIdCard: e.target.value })
                    }
                    className="px-3 py-2 text-xs border border-[#D6CEBE] rounded-lg font-mono-tabular"
                  />
                  <input
                    type="text"
                    placeholder="Qualification (e.g. M.Sc., B.Ed.)"
                    value={staffForm.qualification}
                    onChange={(e) => setStaffForm({ ...staffForm, qualification: e.target.value })}
                    className="px-3 py-2 text-xs border border-[#D6CEBE] rounded-lg"
                  />
                  <div className="flex items-center gap-2">
                    <label className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold bg-[#FBF9F5] border border-[#D6CEBE] rounded-lg cursor-pointer hover:bg-[#F2EDE4]">
                      <Upload className="w-3.5 h-3.5" />
                      <span>Photo</span>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={(e) =>
                          handleImageSelect(
                            e,
                            (url) => setStaffForm((p) => ({ ...p, photoDataUrl: url })),
                            380,
                            380
                          )
                        }
                        className="hidden"
                      />
                    </label>
                    {staffForm.photoDataUrl && (
                      <img
                        src={staffForm.photoDataUrl}
                        alt="Staff preview"
                        className="w-9 h-9 rounded object-cover border"
                      />
                    )}
                    <button
                      type="submit"
                      className="ml-auto inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#1E3A8A] rounded-lg hover:bg-[#172554]"
                    >
                      <Save className="w-3.5 h-3.5" />
                      <span>{staffEditId ? 'Save Changes' : 'Add Staff'}</span>
                    </button>
                  </div>
                </div>
              </form>

              <div className="bg-white border border-[#E5E0D8] rounded-xl p-5 overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-[#E5E0D8] uppercase text-[#78716C]">
                      <th className="py-2 pr-3">Photo & Name</th>
                      <th className="py-2 pr-3">Code</th>
                      <th className="py-2 pr-3">Designation & Subject</th>
                      <th className="py-2 pr-3">I-Card Download</th>
                      <th className="py-2 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E5E0D8]">
                    {staffList.map((st) => (
                      <tr key={st.id}>
                        <td className="py-2.5 pr-3">
                          <div className="flex items-center gap-2.5">
                            {st.photoDataUrl && (
                              <img
                                src={st.photoDataUrl}
                                alt={st.name}
                                className="w-9 h-9 rounded object-cover border shrink-0"
                              />
                            )}
                            <div>
                              <p className="font-semibold text-[#1C1917]">{st.name}</p>
                              {st.nameHi && <p className="text-[11px] text-[#57534E]">{st.nameHi}</p>}
                            </div>
                          </div>
                        </td>
                        <td className="py-2.5 pr-3 font-mono-tabular">{st.staffCode}</td>
                        <td className="py-2.5 pr-3">
                          <p className="font-medium">{st.designation}</p>
                          <p className="text-[11px] text-[#78716C]">{st.subject}</p>
                        </td>
                        <td className="py-2.5 pr-3">
                          <button
                            type="button"
                            onClick={() =>
                              onToggleStaffApproval(st.id, !(st.downloadApproved ?? true))
                            }
                            className={`font-semibold ${
                              st.downloadApproved ?? true ? 'text-[#15803D]' : 'text-[#B91C1C]'
                            }`}
                          >
                            {st.downloadApproved ?? true ? 'Approved ✓' : 'Held (Approve)'}
                          </button>
                        </td>
                        <td className="py-2.5 text-right space-x-3 whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => {
                              setStaffEditId(st.id);
                              setStaffForm({
                                staffCode: st.staffCode,
                                name: st.name,
                                nameHi: st.nameHi || '',
                                designation: st.designation,
                                subject: st.subject,
                                qualification: st.qualification || '',
                                teacherType: st.teacherType,
                                joiningYear: st.joiningYear || '2024',
                                mobileForIdCard: st.mobileForIdCard || '',
                                bloodGroup: st.bloodGroup || 'O+',
                                photoDataUrl: st.photoDataUrl || '',
                                isActive: st.isActive,
                                downloadApproved: st.downloadApproved ?? true,
                              });
                            }}
                            className="inline-flex items-center gap-1 text-[#1E3A8A] font-semibold hover:underline"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                            <span>Edit</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              onDeleteStaff(st.id);
                              notify(`Deleted staff: ${st.name}`);
                            }}
                            className="inline-flex items-center gap-1 text-[#B91C1C] font-semibold hover:underline"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Delete</span>
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* TAB 3: STUDENTS & ID CARDS */}
          {activeTab === 'students' && (
            <div className="space-y-6">
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (!stuForm.studentName.trim()) return;
                  if (stuEditId) {
                    await onUpdateAdmission({
                      ...stuForm,
                      id: stuEditId,
                    });
                    notify(`Student record updated: ${stuForm.studentName}`);
                  } else {
                    await onSubmitAdmission({
                      ...stuForm,
                      admissionNo:
                        stuForm.admissionNo ||
                        `UMVG-2026-${String(admissions.length + 101).padStart(3, '0')}`,
                      photoDataUrl: stuForm.photoDataUrl || SCHOOL_IMAGES.classroom,
                    });
                    notify('New student added & approved.');
                  }
                  setStuEditId(undefined);
                  setStuForm({
                    admissionNo: '',
                    studentName: '',
                    fatherName: '',
                    motherName: '',
                    dob: '',
                    gender: 'Male',
                    className: 'Class 10',
                    stream: 'General',
                    rollNo: '',
                    category: 'OBC',
                    phone: '',
                    bloodGroup: 'B+',
                    address: settings.address,
                    academicYear: '2026-27',
                    photoDataUrl: '',
                    status: 'Approved',
                    downloadApproved: true,
                  });
                }}
                className="bg-white border border-[#E5E0D8] rounded-xl p-5 space-y-4"
              >
                <div className="flex items-center justify-between border-b border-[#E5E0D8] pb-2">
                  <h3 className="font-display text-lg font-bold text-[#1C1917]">
                    {stuEditId ? 'Edit Student Details & I-Card' : 'Add Student Record'}
                  </h3>
                  {stuEditId && (
                    <button
                      type="button"
                      onClick={() => setStuEditId(undefined)}
                      className="text-xs text-[#9A3412] underline"
                    >
                      Clear Edit
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <input
                    type="text"
                    required
                    placeholder="Student Name *"
                    value={stuForm.studentName}
                    onChange={(e) => setStuForm({ ...stuForm, studentName: e.target.value })}
                    className="px-3 py-2 text-xs border border-[#D6CEBE] rounded-lg"
                  />
                  <input
                    type="text"
                    required
                    placeholder="Father's Name *"
                    value={stuForm.fatherName}
                    onChange={(e) => setStuForm({ ...stuForm, fatherName: e.target.value })}
                    className="px-3 py-2 text-xs border border-[#D6CEBE] rounded-lg"
                  />
                  <input
                    type="text"
                    placeholder="Mother's Name"
                    value={stuForm.motherName}
                    onChange={(e) => setStuForm({ ...stuForm, motherName: e.target.value })}
                    className="px-3 py-2 text-xs border border-[#D6CEBE] rounded-lg"
                  />
                  <input
                    type="text"
                    placeholder="Admission No"
                    value={stuForm.admissionNo}
                    onChange={(e) => setStuForm({ ...stuForm, admissionNo: e.target.value })}
                    className="px-3 py-2 text-xs border border-[#D6CEBE] rounded-lg font-mono-tabular"
                  />
                  <input
                    type="text"
                    placeholder="Roll No"
                    value={stuForm.rollNo}
                    onChange={(e) => setStuForm({ ...stuForm, rollNo: e.target.value })}
                    className="px-3 py-2 text-xs border border-[#D6CEBE] rounded-lg font-mono-tabular"
                  />
                  <input
                    type="tel"
                    required
                    placeholder="Registered Mobile *"
                    value={stuForm.phone}
                    onChange={(e) => setStuForm({ ...stuForm, phone: e.target.value })}
                    className="px-3 py-2 text-xs border border-[#D6CEBE] rounded-lg font-mono-tabular"
                  />
                  <select
                    value={stuForm.className}
                    onChange={(e) => setStuForm({ ...stuForm, className: e.target.value })}
                    className="px-3 py-2 text-xs border border-[#D6CEBE] rounded-lg bg-white"
                  >
                    {['Class 6', 'Class 7', 'Class 8', 'Class 9', 'Class 10', 'Class 11', 'Class 12'].map(
                      (c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      )
                    )}
                  </select>
                  <input
                    type="text"
                    placeholder="Address"
                    value={stuForm.address}
                    onChange={(e) => setStuForm({ ...stuForm, address: e.target.value })}
                    className="px-3 py-2 text-xs border border-[#D6CEBE] rounded-lg"
                  />
                  <div className="flex items-center gap-2">
                    <label className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold bg-[#FBF9F5] border border-[#D6CEBE] rounded-lg cursor-pointer hover:bg-[#F2EDE4]">
                      <Upload className="w-3.5 h-3.5" />
                      <span>Photo</span>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={(e) =>
                          handleImageSelect(
                            e,
                            (url) => setStuForm((p) => ({ ...p, photoDataUrl: url })),
                            360,
                            360
                          )
                        }
                        className="hidden"
                      />
                    </label>
                    <button
                      type="submit"
                      className="ml-auto inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#1E3A8A] rounded-lg hover:bg-[#172554]"
                    >
                      <Save className="w-3.5 h-3.5" />
                      <span>{stuEditId ? 'Save Student' : 'Add Student'}</span>
                    </button>
                  </div>
                </div>
              </form>

              <div className="bg-white border border-[#E5E0D8] rounded-xl p-5 overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-[#E5E0D8] uppercase text-[#78716C]">
                      <th className="py-2 pr-3">Student</th>
                      <th className="py-2 pr-3">Class & Roll</th>
                      <th className="py-2 pr-3">Mobile</th>
                      <th className="py-2 pr-3">Download Approval</th>
                      <th className="py-2 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E5E0D8]">
                    {admissions.map((adm) => {
                      const approved = adm.downloadApproved ?? adm.status === 'Approved';
                      return (
                        <tr key={adm.id}>
                          <td className="py-2.5 pr-3">
                            <p className="font-semibold text-[#1C1917]">{adm.studentName}</p>
                            <p className="text-[11px] text-[#78716C]">
                              {adm.admissionNo} · S/o {adm.fatherName}
                            </p>
                          </td>
                          <td className="py-2.5 pr-3">
                            {adm.className} {adm.rollNo ? `· Roll ${adm.rollNo}` : ''}
                          </td>
                          <td className="py-2.5 pr-3 font-mono-tabular">{adm.phone}</td>
                          <td className="py-2.5 pr-3">
                            <button
                              type="button"
                              onClick={() => onToggleAdmissionApproval(adm.id, !approved)}
                              className={`font-semibold ${
                                approved ? 'text-[#15803D]' : 'text-[#B91C1C]'
                              }`}
                            >
                              {approved ? 'Approved ✓' : 'Pending (Approve)'}
                            </button>
                          </td>
                          <td className="py-2.5 text-right space-x-3 whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => {
                                setStuEditId(adm.id);
                                setStuForm({
                                  admissionNo: adm.admissionNo,
                                  studentName: adm.studentName,
                                  fatherName: adm.fatherName,
                                  motherName: adm.motherName,
                                  dob: adm.dob,
                                  gender: adm.gender,
                                  className: adm.className,
                                  stream: adm.stream || 'General',
                                  rollNo: adm.rollNo || '',
                                  category: adm.category,
                                  phone: adm.phone,
                                  bloodGroup: adm.bloodGroup || 'B+',
                                  address: adm.address,
                                  academicYear: adm.academicYear,
                                  photoDataUrl: adm.photoDataUrl || '',
                                  status: adm.status,
                                  downloadApproved: approved,
                                });
                              }}
                              className="inline-flex items-center gap-1 text-[#1E3A8A] font-semibold hover:underline"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                              <span>Edit</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                onDeleteAdmission(adm.id);
                                notify(`Deleted student: ${adm.studentName}`);
                              }}
                              className="inline-flex items-center gap-1 text-[#B91C1C] font-semibold hover:underline"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              <span>Delete</span>
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* TAB 4: OCCASIONS (IMAGE & NAME) */}
          {activeTab === 'occasions' && (
            <div className="space-y-6">
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (!occForm.title.trim() || !occForm.photoDataUrl) return;
                  if (occEditId) {
                    await onUpdateOccasion({
                      id: occEditId,
                      ...occForm,
                    });
                    notify('Occasion slide updated.');
                  } else {
                    await onAddOccasion(occForm);
                    notify('Occasion photo & name published.');
                  }
                  setOccEditId(undefined);
                  setOccForm({
                    title: '',
                    titleHi: '',
                    category: 'School Event',
                    eventDate: new Date().toISOString().slice(0, 10),
                    caption: '',
                    photoDataUrl: '',
                  });
                }}
                className="bg-white border border-[#E5E0D8] rounded-xl p-5 space-y-4"
              >
                <div className="flex items-center justify-between border-b border-[#E5E0D8] pb-2">
                  <h3 className="font-display text-lg font-bold text-[#1C1917]">
                    {occEditId ? 'Edit Occasion Name & Image' : 'Add Occasion Slide'}
                  </h3>
                  {occEditId && (
                    <button
                      type="button"
                      onClick={() => setOccEditId(undefined)}
                      className="text-xs text-[#9A3412] underline"
                    >
                      Clear Edit
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  <input
                    type="text"
                    required
                    placeholder="Occasion Name (English) *"
                    value={occForm.title}
                    onChange={(e) => setOccForm({ ...occForm, title: e.target.value })}
                    className="px-3 py-2 text-xs border border-[#D6CEBE] rounded-lg"
                  />
                  <input
                    type="text"
                    placeholder="Occasion Name (Hindi)"
                    value={occForm.titleHi}
                    onChange={(e) => setOccForm({ ...occForm, titleHi: e.target.value })}
                    className="px-3 py-2 text-xs border border-[#D6CEBE] rounded-lg"
                  />
                  <select
                    value={occForm.category}
                    onChange={(e) =>
                      setOccForm({ ...occForm, category: e.target.value as OccasionCategory })
                    }
                    className="px-3 py-2 text-xs border border-[#D6CEBE] rounded-lg bg-white"
                  >
                    <option value="School Event">School Event</option>
                    <option value="National Day">National Day</option>
                    <option value="Cultural & Puja">Cultural & Puja</option>
                    <option value="Sports & Science">Sports & Science</option>
                    <option value="Academic Award">Academic Award</option>
                  </select>
                  <input
                    type="date"
                    value={occForm.eventDate}
                    onChange={(e) => setOccForm({ ...occForm, eventDate: e.target.value })}
                    className="px-3 py-2 text-xs border border-[#D6CEBE] rounded-lg font-mono-tabular"
                  />
                  <input
                    type="text"
                    placeholder="Caption / Description"
                    value={occForm.caption}
                    onChange={(e) => setOccForm({ ...occForm, caption: e.target.value })}
                    className="sm:col-span-2 px-3 py-2 text-xs border border-[#D6CEBE] rounded-lg"
                  />
                  <div className="sm:col-span-2 flex items-center gap-3">
                    <label className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold bg-[#FBF9F5] border border-[#D6CEBE] rounded-lg cursor-pointer hover:bg-[#F2EDE4]">
                      <Upload className="w-3.5 h-3.5" />
                      <span>Upload Occasion Image *</span>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={(e) =>
                          handleImageSelect(
                            e,
                            (url) => setOccForm((p) => ({ ...p, photoDataUrl: url })),
                            960,
                            540
                          )
                        }
                        className="hidden"
                      />
                    </label>
                    {occForm.photoDataUrl && (
                      <img
                        src={occForm.photoDataUrl}
                        alt="Preview"
                        className="w-16 h-10 rounded object-cover border"
                      />
                    )}
                    <button
                      type="submit"
                      className="ml-auto inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#1E3A8A] rounded-lg hover:bg-[#172554]"
                    >
                      <Save className="w-3.5 h-3.5" />
                      <span>{occEditId ? 'Update Occasion' : 'Add Occasion'}</span>
                    </button>
                  </div>
                </div>
              </form>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {occasions.map((occ) => (
                  <div
                    key={occ.id}
                    className="bg-white border border-[#E5E0D8] rounded-xl overflow-hidden flex flex-col"
                  >
                    <img
                      src={occ.photoDataUrl}
                      alt={occ.title}
                      className="w-full h-40 object-cover bg-[#F5F0E6]"
                    />
                    <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                      <div>
                        <p className="text-[11px] font-mono-tabular text-[#9A3412] font-semibold">
                          {occ.category} · {occ.eventDate}
                        </p>
                        <h4 className="font-bold text-sm text-[#1C1917]">{occ.title}</h4>
                        {occ.titleHi && <p className="text-xs text-[#1E3A8A]">{occ.titleHi}</p>}
                      </div>
                      <div className="flex items-center justify-between pt-2 border-t border-[#E5E0D8] text-xs">
                        <button
                          type="button"
                          onClick={() => {
                            setOccEditId(occ.id);
                            setOccForm({
                              title: occ.title,
                              titleHi: occ.titleHi || '',
                              category: occ.category,
                              eventDate: occ.eventDate,
                              caption: occ.caption || '',
                              photoDataUrl: occ.photoDataUrl,
                            });
                          }}
                          className="font-semibold text-[#1E3A8A] hover:underline"
                        >
                          Edit Image & Name
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteOccasion(occ.id)}
                          className="font-semibold text-[#B91C1C] hover:underline"
                        >
                          Delete
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* TAB 5: NEWS & NOTICES */}
          {activeTab === 'notices' && (
            <div className="space-y-6">
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (!notForm.title.trim() || !notForm.summary.trim()) return;
                  if (notEditId) {
                    await onUpdateNotice({ id: notEditId, ...notForm });
                    notify('Notice updated.');
                  } else {
                    await onAddNotice(notForm);
                    notify('Notice published.');
                  }
                  setNotEditId(undefined);
                  setNotForm({
                    title: '',
                    titleHi: '',
                    category: 'General',
                    noticeNumber: '',
                    publishDate: new Date().toLocaleDateString('en-IN', {
                      day: '2-digit',
                      month: 'short',
                      year: 'numeric',
                    }),
                    summary: '',
                    isUrgent: false,
                  });
                }}
                className="bg-white border border-[#E5E0D8] rounded-xl p-5 space-y-4"
              >
                <div className="flex items-center justify-between border-b border-[#E5E0D8] pb-2">
                  <h3 className="font-display text-lg font-bold text-[#1C1917]">
                    {notEditId ? 'Edit News / Notice' : 'Publish News / Circular'}
                  </h3>
                  {notEditId && (
                    <button
                      type="button"
                      onClick={() => setNotEditId(undefined)}
                      className="text-xs text-[#9A3412] underline"
                    >
                      Clear Edit
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  <input
                    type="text"
                    required
                    placeholder="Title (English) *"
                    value={notForm.title}
                    onChange={(e) => setNotForm({ ...notForm, title: e.target.value })}
                    className="sm:col-span-2 px-3 py-2 text-xs border border-[#D6CEBE] rounded-lg"
                  />
                  <input
                    type="text"
                    placeholder="Title (Hindi)"
                    value={notForm.titleHi}
                    onChange={(e) => setNotForm({ ...notForm, titleHi: e.target.value })}
                    className="sm:col-span-2 px-3 py-2 text-xs border border-[#D6CEBE] rounded-lg"
                  />
                  <select
                    value={notForm.category}
                    onChange={(e) =>
                      setNotForm({ ...notForm, category: e.target.value as NoticeCategory })
                    }
                    className="px-3 py-2 text-xs border border-[#D6CEBE] rounded-lg bg-white"
                  >
                    <option value="General">General</option>
                    <option value="Exam">Exam</option>
                    <option value="Admission">Admission</option>
                    <option value="Scholarship">Scholarship</option>
                    <option value="Holiday">Holiday</option>
                    <option value="Bihar Govt Order">Bihar Govt Order</option>
                  </select>
                  <input
                    type="text"
                    placeholder="Memo No"
                    value={notForm.noticeNumber}
                    onChange={(e) => setNotForm({ ...notForm, noticeNumber: e.target.value })}
                    className="px-3 py-2 text-xs border border-[#D6CEBE] rounded-lg font-mono-tabular"
                  />
                  <input
                    type="text"
                    placeholder="Publish Date"
                    value={notForm.publishDate}
                    onChange={(e) => setNotForm({ ...notForm, publishDate: e.target.value })}
                    className="px-3 py-2 text-xs border border-[#D6CEBE] rounded-lg"
                  />
                  <label className="inline-flex items-center gap-2 text-xs font-semibold px-2">
                    <input
                      type="checkbox"
                      checked={notForm.isUrgent}
                      onChange={(e) => setNotForm({ ...notForm, isUrgent: e.target.checked })}
                    />
                    <span>Urgent Notice</span>
                  </label>
                  <textarea
                    rows={2}
                    required
                    placeholder="Notice summary / body *"
                    value={notForm.summary}
                    onChange={(e) => setNotForm({ ...notForm, summary: e.target.value })}
                    className="sm:col-span-3 px-3 py-2 text-xs border border-[#D6CEBE] rounded-lg"
                  />
                  <button
                    type="submit"
                    className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#9A3412] rounded-lg hover:bg-[#7C2D12]"
                  >
                    <Save className="w-3.5 h-3.5" />
                    <span>{notEditId ? 'Save Notice' : 'Publish Notice'}</span>
                  </button>
                </div>
              </form>

              <div className="space-y-3">
                {notices.map((n) => (
                  <div
                    key={n.id}
                    className="bg-white border border-[#E5E0D8] rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="space-y-1">
                      <p className="text-[11px] font-semibold text-[#9A3412]">
                        {n.isUrgent ? 'URGENT · ' : ''}
                        {n.category} · {n.publishDate}
                      </p>
                      <h4 className="font-bold text-sm text-[#1C1917]">{n.title}</h4>
                      <p className="text-xs text-[#57534E] line-clamp-2">{n.summary}</p>
                    </div>
                    <div className="flex items-center gap-3 text-xs shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          setNotEditId(n.id);
                          setNotForm({
                            title: n.title,
                            titleHi: n.titleHi || '',
                            category: n.category,
                            noticeNumber: n.noticeNumber || '',
                            publishDate: n.publishDate,
                            summary: n.summary,
                            isUrgent: n.isUrgent,
                          });
                        }}
                        className="font-semibold text-[#1E3A8A] hover:underline"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteNotice(n.id)}
                        className="font-semibold text-[#B91C1C] hover:underline"
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* TAB 6: CALENDAR, HOLIDAYS & SCHOOL SETTINGS */}
          {activeTab === 'calendar-settings' && (
            <div className="space-y-8">
              {/* School General Info Editor */}
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  await onUpdateSettings(settingsDraft);
                  notify('School info & contact details updated.');
                }}
                className="bg-white border border-[#E5E0D8] rounded-xl p-5 space-y-4"
              >
                <h3 className="font-display text-lg font-bold text-[#1C1917]">
                  School Identity & Contact Control (विद्यालय विवरण)
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
                  <input
                    type="text"
                    value={settingsDraft.schoolNameEn}
                    onChange={(e) =>
                      setSettingsDraft({ ...settingsDraft, schoolNameEn: e.target.value })
                    }
                    placeholder="School Name (English)"
                    className="px-3 py-2 border border-[#D6CEBE] rounded-lg"
                  />
                  <input
                    type="text"
                    value={settingsDraft.schoolNameHi}
                    onChange={(e) =>
                      setSettingsDraft({ ...settingsDraft, schoolNameHi: e.target.value })
                    }
                    placeholder="School Name (Hindi)"
                    className="px-3 py-2 border border-[#D6CEBE] rounded-lg"
                  />
                  <input
                    type="text"
                    value={settingsDraft.principalName}
                    onChange={(e) =>
                      setSettingsDraft({ ...settingsDraft, principalName: e.target.value })
                    }
                    placeholder="Principal Name"
                    className="px-3 py-2 border border-[#D6CEBE] rounded-lg"
                  />
                  <input
                    type="text"
                    value={settingsDraft.phone}
                    onChange={(e) => setSettingsDraft({ ...settingsDraft, phone: e.target.value })}
                    placeholder="Helpline Phone"
                    className="px-3 py-2 border border-[#D6CEBE] rounded-lg font-mono-tabular"
                  />
                  <input
                    type="email"
                    value={settingsDraft.email}
                    onChange={(e) => setSettingsDraft({ ...settingsDraft, email: e.target.value })}
                    placeholder="Official Email"
                    className="px-3 py-2 border border-[#D6CEBE] rounded-lg"
                  />
                  <input
                    type="text"
                    value={settingsDraft.address}
                    onChange={(e) =>
                      setSettingsDraft({ ...settingsDraft, address: e.target.value })
                    }
                    placeholder="Address"
                    className="px-3 py-2 border border-[#D6CEBE] rounded-lg"
                  />
                </div>
                <div className="flex justify-end">
                  <button
                    type="submit"
                    className="px-4 py-2 text-xs font-semibold text-white bg-[#15803D] rounded-lg hover:bg-[#166534]"
                  >
                    Save School Details
                  </button>
                </div>
              </form>

              {/* Holiday Calendar Editor */}
              <div className="bg-white border border-[#E5E0D8] rounded-xl p-5 space-y-4">
                <h3 className="font-display text-lg font-bold text-[#1C1917]">
                  {holEditId ? 'Edit Calendar Holiday' : 'Add / Edit Bihar School Calendar Holidays'}
                </h3>
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    if (!holForm.title.trim() || !holForm.startDate) return;
                    if (holEditId) {
                      await onUpdateHoliday({
                        id: holEditId,
                        ...holForm,
                        endDate: holForm.endDate || holForm.startDate,
                      });
                      notify('Holiday updated.');
                    } else {
                      await onAddHoliday({
                        ...holForm,
                        endDate: holForm.endDate || holForm.startDate,
                      });
                      notify('Holiday added to calendar.');
                    }
                    setHolEditId(undefined);
                    setHolForm({
                      title: '',
                      titleHi: '',
                      startDate: '',
                      endDate: '',
                      daysCount: 1,
                      category: 'Festival',
                      orderSource: 'Bihar Education Dept. Calendar',
                    });
                  }}
                  className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-6 gap-3 text-xs"
                >
                  <input
                    type="text"
                    required
                    placeholder="Holiday Title *"
                    value={holForm.title}
                    onChange={(e) => setHolForm({ ...holForm, title: e.target.value })}
                    className="px-3 py-2 border border-[#D6CEBE] rounded-lg"
                  />
                  <input
                    type="text"
                    placeholder="Hindi Name"
                    value={holForm.titleHi}
                    onChange={(e) => setHolForm({ ...holForm, titleHi: e.target.value })}
                    className="px-3 py-2 border border-[#D6CEBE] rounded-lg"
                  />
                  <input
                    type="date"
                    required
                    value={holForm.startDate}
                    onChange={(e) => setHolForm({ ...holForm, startDate: e.target.value })}
                    className="px-3 py-2 border border-[#D6CEBE] rounded-lg font-mono-tabular"
                  />
                  <input
                    type="date"
                    value={holForm.endDate}
                    onChange={(e) => setHolForm({ ...holForm, endDate: e.target.value })}
                    className="px-3 py-2 border border-[#D6CEBE] rounded-lg font-mono-tabular"
                  />
                  <input
                    type="number"
                    min={1}
                    max={60}
                    value={holForm.daysCount}
                    onChange={(e) => setHolForm({ ...holForm, daysCount: Number(e.target.value) })}
                    className="px-3 py-2 border border-[#D6CEBE] rounded-lg font-mono-tabular"
                  />
                  <button
                    type="submit"
                    className="px-3 py-2 font-semibold text-white bg-[#1E3A8A] rounded-lg hover:bg-[#172554]"
                  >
                    {holEditId ? 'Update' : 'Add Holiday'}
                  </button>
                </form>

                <div className="divide-y divide-[#E5E0D8] text-xs">
                  {holidays.map((h) => (
                    <div key={h.id} className="py-2.5 flex items-center justify-between gap-2">
                      <div>
                        <span className="font-mono-tabular font-semibold text-[#1E3A8A] mr-2">
                          {h.startDate}
                        </span>
                        <span className="font-semibold text-[#1C1917]">{h.title}</span>
                        {h.titleHi && <span className="text-[#57534E] ml-2">({h.titleHi})</span>}
                      </div>
                      <div className="flex items-center gap-3 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            setHolEditId(h.id);
                            setHolForm({
                              title: h.title,
                              titleHi: h.titleHi || '',
                              startDate: h.startDate,
                              endDate: h.endDate,
                              daysCount: h.daysCount,
                              category: h.category,
                              orderSource: h.orderSource || 'Bihar Education Dept. Calendar',
                            });
                          }}
                          className="font-semibold text-[#1E3A8A] hover:underline"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteHoliday(h.id)}
                          className="font-semibold text-[#B91C1C] hover:underline"
                        >
                          Delete
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* TAB 7: CERTIFICATES, MARKSHEETS, EXAMS & SYLLABUS */}
          {activeTab === 'certs-exams' && (
            <div className="space-y-6">
              {/* Appreciation Certificates */}
              <div className="bg-white border border-[#E5E0D8] rounded-xl p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="font-display text-lg font-bold text-[#1C1917]">
                    Appreciation Certificates ({certificates.length})
                  </h3>
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onNavigate('certificates');
                    }}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#9A3412] hover:underline"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Open Certificate Designer</span>
                  </button>
                </div>
                <div className="divide-y divide-[#E5E0D8] text-xs">
                  {certificates.map((c) => {
                    const approved = c.downloadApproved ?? true;
                    return (
                      <div key={c.id} className="py-2.5 flex items-center justify-between gap-3">
                        <div>
                          <p className="font-semibold text-[#1C1917]">
                            {c.recipientName}{' '}
                            <span className="text-[#9A3412]">({c.recipientRole})</span>
                          </p>
                          <p className="text-[11px] text-[#78716C]">
                            {c.certificateNo} · {c.awardTitle}
                          </p>
                        </div>
                        <div className="flex items-center gap-3 shrink-0">
                          <button
                            type="button"
                            onClick={() => onToggleCertificateApproval(c.id, !approved)}
                            className={`font-semibold ${
                              approved ? 'text-[#15803D]' : 'text-[#B91C1C]'
                            }`}
                          >
                            {approved ? 'Approved ✓' : 'Held (Approve)'}
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteCertificate(c.id)}
                            className="font-semibold text-[#B91C1C] hover:underline"
                          >
                            Delete
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Marksheets & Exam Schedules */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="bg-white border border-[#E5E0D8] rounded-xl p-5 space-y-3">
                  <h3 className="font-display text-base font-bold text-[#1C1917]">
                    Marksheets ({marksheets.length})
                  </h3>
                  <div className="divide-y divide-[#E5E0D8] text-xs">
                    {marksheets.map((m) => (
                      <div key={m.id} className="py-2 flex items-center justify-between gap-2">
                        <div>
                          <p className="font-semibold text-[#1C1917]">
                            {m.studentName} (Roll {m.rollNo})
                          </p>
                          <p className="text-[11px] text-[#78716C]">
                            {m.className} · {m.percentage}% · {m.division}
                          </p>
                        </div>
                        <div className="flex items-center gap-2.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => onTogglePublishMarksheet(m.id, !m.isPublished)}
                            className="text-[#1E3A8A] font-semibold"
                          >
                            {m.isPublished ? 'Published' : 'Draft'}
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              onToggleMarksheetApproval(
                                m.id,
                                !(m.downloadApproved ?? m.isPublished)
                              )
                            }
                            className={`font-semibold ${
                              m.downloadApproved ?? m.isPublished
                                ? 'text-[#15803D]'
                                : 'text-[#B91C1C]'
                            }`}
                          >
                            {m.downloadApproved ?? m.isPublished ? 'Approved ✓' : 'Held'}
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteMarksheet(m.id)}
                            className="text-[#B91C1C] font-semibold"
                          >
                            Delete
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="bg-white border border-[#E5E0D8] rounded-xl p-5 space-y-3">
                  <h3 className="font-display text-base font-bold text-[#1C1917]">
                    Exam Schedules & Syllabus
                  </h3>
                  <div className="divide-y divide-[#E5E0D8] text-xs">
                    {examSchedules.map((sch) => (
                      <div key={sch.id} className="py-2 flex items-center justify-between gap-2">
                        <div>
                          <p className="font-semibold text-[#1C1917]">{sch.title}</p>
                          <p className="text-[11px] text-[#78716C]">
                            {sch.examType} · {sch.className}
                          </p>
                        </div>
                        <div className="flex items-center gap-2.5 shrink-0">
                          <button
                            type="button"
                            onClick={() =>
                              onToggleExamApproval(sch.id, !(sch.downloadApproved ?? true))
                            }
                            className={`font-semibold ${
                              sch.downloadApproved ?? true ? 'text-[#15803D]' : 'text-[#B91C1C]'
                            }`}
                          >
                            {sch.downloadApproved ?? true ? 'Approved ✓' : 'Held'}
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteExamSchedule(sch.id)}
                            className="text-[#B91C1C] font-semibold"
                          >
                            Delete
                          </button>
                        </div>
                      </div>
                    ))}
                    {syllabusList.map((syl) => (
                      <div key={syl.id} className="py-2 flex items-center justify-between gap-2">
                        <div>
                          <p className="font-semibold text-[#1C1917]">{syl.subject}</p>
                          <p className="text-[11px] text-[#78716C]">
                            Syllabus · {syl.className}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => onDeleteSyllabus(syl.id)}
                          className="text-[#B91C1C] font-semibold shrink-0"
                        >
                          Delete
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

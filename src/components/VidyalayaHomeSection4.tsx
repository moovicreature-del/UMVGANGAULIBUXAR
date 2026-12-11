import React, { useState, useEffect } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  UserPlus,
  Upload,
  FileText,
  CreditCard,
  Award,
  Calendar,
  Clock,
  BookOpen,
  X,
  Trash2,
  ImagePlus,
  ScrollText,
  Edit3,
} from 'lucide-react';
import {
  HolidayEntry,
  LeadershipProfile,
  OccasionPhoto,
  PortalSection,
  SchoolNotice,
  SchoolSettings,
  StaffMember,
  TeacherType,
} from '../types';
import { SCHOOL_IMAGES } from '../data/vidyalayaData';
import { compressImageFile } from '../utils/imageCompress';
import { OccasionSlider } from './OccasionSlider2';
import { LeadershipStrip } from './LeadershipStrip';

interface HomeSectionProps {
  settings: SchoolSettings;
  logoUrl: string;
  staffList: StaffMember[];
  occasions: OccasionPhoto[];
  leadershipList: LeadershipProfile[];
  notices: SchoolNotice[];
  holidays: HolidayEntry[];
  isAdmin: boolean;
  onNavigate: (section: PortalSection) => void;
  onOpenLogoManager: () => void;
  onRegisterStaff: (member: Omit<StaffMember, 'id' | 'isActive'>) => Promise<unknown>;
  onUpdateStaff: (member: StaffMember) => Promise<unknown>;
  onDeleteStaff: (id: string) => Promise<unknown>;
  onAddOccasion: (occasion: Omit<OccasionPhoto, 'id'>) => Promise<unknown>;
  onUpdateOccasion: (occasion: OccasionPhoto) => Promise<unknown>;
  onDeleteOccasion: (id: string) => Promise<unknown>;
  onSaveLeader: (leader: Omit<LeadershipProfile, 'id'> & { id?: string }) => Promise<unknown>;
  onDeleteLeader: (id: string) => Promise<unknown>;
}

export const HomeSection: React.FC<HomeSectionProps> = ({
  settings,
  logoUrl,
  staffList,
  occasions,
  leadershipList,
  notices,
  holidays,
  isAdmin,
  onNavigate,
  onOpenLogoManager,
  onRegisterStaff,
  onUpdateStaff,
  onDeleteStaff,
  onAddOccasion,
  onUpdateOccasion,
  onDeleteOccasion,
  onSaveLeader,
  onDeleteLeader,
}) => {
  const activeStaff = staffList.filter((s) => s.isActive);
  const [slideIndex, setSlideIndex] = useState(0);
  const [isAutoSlide, setIsAutoSlide] = useState(true);
  const [showStaffModal, setShowStaffModal] = useState(false);
  const [editingStaffId, setEditingStaffId] = useState<string | null>(null);

  const [staffForm, setStaffForm] = useState({
    staffCode: `UMVG-STF-${String(staffList.length + 1).padStart(2, '0')}`,
    name: '',
    nameHi: '',
    designation: 'Secondary Teacher (TGT)',
    subject: '',
    qualification: '',
    teacherType: 'BPSC TRE' as TeacherType,
    joiningYear: '2026',
    photoDataUrl: '',
  });
  const [photoError, setPhotoError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!isAutoSlide || activeStaff.length <= 1) return;
    const timer = setInterval(() => {
      setSlideIndex((prev) => (prev + 1) % activeStaff.length);
    }, 4500);
    return () => clearInterval(timer);
  }, [isAutoSlide, activeStaff.length]);

  const safeIndex = activeStaff.length > 0 ? slideIndex % activeStaff.length : 0;
  const currentStaff = activeStaff[safeIndex];

  const openCreateStaffModal = () => {
    setEditingStaffId(null);
    setStaffForm({
      staffCode: `UMVG-STF-${String(staffList.length + 1).padStart(2, '0')}`,
      name: '',
      nameHi: '',
      designation: 'Secondary Teacher (TGT)',
      subject: '',
      qualification: '',
      teacherType: 'BPSC TRE',
      joiningYear: '2026',
      photoDataUrl: '',
    });
    setPhotoError('');
    setShowStaffModal(true);
  };

  const openEditStaffModal = (staff: StaffMember) => {
    setEditingStaffId(staff.id);
    setStaffForm({
      staffCode: staff.staffCode,
      name: staff.name,
      nameHi: staff.nameHi || '',
      designation: staff.designation,
      subject: staff.subject,
      qualification: staff.qualification || '',
      teacherType: staff.teacherType,
      joiningYear: staff.joiningYear || '2024',
      photoDataUrl: staff.photoDataUrl || '',
    });
    setPhotoError('');
    setShowStaffModal(true);
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setPhotoError('');
    try {
      const compressed = await compressImageFile(file, 380, 380, 0.78);
      setStaffForm((prev) => ({ ...prev, photoDataUrl: compressed }));
    } catch (err: any) {
      setPhotoError(err?.message || 'Unable to process photo.');
    }
  };

  const handleStaffSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!staffForm.name.trim() || !staffForm.subject.trim()) return;
    setSubmitting(true);
    try {
      if (editingStaffId) {
        const original = staffList.find((s) => s.id === editingStaffId);
        await onUpdateStaff({
          id: editingStaffId,
          staffCode: staffForm.staffCode.trim() || 'UMVG-STF-01',
          name: staffForm.name.trim(),
          nameHi: staffForm.nameHi.trim(),
          designation: staffForm.designation.trim(),
          subject: staffForm.subject.trim(),
          qualification: staffForm.qualification.trim(),
          teacherType: staffForm.teacherType,
          joiningYear: staffForm.joiningYear.trim(),
          photoDataUrl: staffForm.photoDataUrl || SCHOOL_IMAGES.teacherMale,
          isActive: original?.isActive ?? true,
          downloadApproved: original?.downloadApproved ?? true,
          mobileForIdCard: original?.mobileForIdCard,
          bloodGroup: original?.bloodGroup,
        });
      } else {
        await onRegisterStaff({
          staffCode: staffForm.staffCode.trim() || `UMVG-STF-${staffList.length + 1}`,
          name: staffForm.name.trim(),
          nameHi: staffForm.nameHi.trim(),
          designation: staffForm.designation.trim(),
          subject: staffForm.subject.trim(),
          qualification: staffForm.qualification.trim(),
          teacherType: staffForm.teacherType,
          joiningYear: staffForm.joiningYear.trim(),
          photoDataUrl: staffForm.photoDataUrl || SCHOOL_IMAGES.teacherMale,
        });
        setSlideIndex(activeStaff.length);
      }
      setShowStaffModal(false);
      setEditingStaffId(null);
    } finally {
      setSubmitting(false);
    }
  };

  const shiftLabel =
    settings.currentShift === 'Morning'
      ? 'Morning Shift · 06:30 AM - 11:30 AM'
      : 'Day Shift · 09:00 AM - 04:00 PM';

  return (
    <main className="space-y-16 pb-8">
      {/* Top-of-Home-Page Seniority Leadership Strip */}
      <LeadershipStrip
        leaders={leadershipList}
        isAdmin={isAdmin}
        onSaveLeader={onSaveLeader}
        onDeleteLeader={onDeleteLeader}
      />

      {/* Institutional Hero Split */}
      <section className="border-b border-[#E5E0D8] bg-white !mt-0">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 lg:py-14">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-stretch">
            {/* Left Column: Bilingual School Masthead with Official Logo & Primary Actions */}
            <div className="lg:col-span-6 flex flex-col justify-between space-y-6">
              <div className="space-y-4">
                <div className="flex items-start gap-4">
                  <div className="shrink-0 space-y-1.5 text-center">
                    <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-full border border-[#D6CEBE] bg-white p-1 overflow-hidden">
                      <img
                        src={logoUrl}
                        alt={`${settings.schoolNameEn} Official Emblem`}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-contain rounded-full"
                      />
                    </div>
                    {isAdmin && (
                      <button
                        type="button"
                        onClick={onOpenLogoManager}
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#1E3A8A] hover:underline"
                      >
                        <ImagePlus className="w-3 h-3" />
                        <span>Manage Logo</span>
                      </button>
                    )}
                  </div>

                  <div className="space-y-1.5 min-w-0">
                    <p className="text-xs uppercase tracking-widest text-[#9A3412] font-semibold">
                      Government of Bihar · Department of Education · Buxar
                    </p>

                    <h1 className="font-display text-2xl sm:text-3xl lg:text-[2.25rem] font-bold text-[#1C1917] leading-[1.15] text-balance">
                      {settings.schoolNameEn}
                    </h1>

                    <p className="text-lg sm:text-xl font-semibold text-[#1E3A8A]">
                      {settings.schoolNameHi}
                    </p>
                  </div>
                </div>

                <p className="text-base text-[#44403C] leading-relaxed max-w-xl">
                  Official academic portal for students, parents, and faculty of Simri Block, Buxar.
                  Access online Bihar Government school admissions, student and staff ID cards,
                  appreciation certificates, BSEB-pattern marksheets, syllabus, and circulars.
                </p>
              </div>

              <div className="space-y-4 pt-2">
                <div className="flex flex-wrap items-center gap-3">
                  <button
                    onClick={() => onNavigate('admission-id')}
                    className="px-5 py-3 text-sm font-semibold text-white bg-[#1E3A8A] rounded-lg hover:bg-[#172554] transition-colors whitespace-nowrap shrink-0"
                  >
                    Online Admission Form
                  </button>
                  <button
                    onClick={() => onNavigate('certificates')}
                    className="px-5 py-3 text-sm font-semibold text-white bg-[#9A3412] rounded-lg hover:bg-[#7C2D12] transition-colors whitespace-nowrap shrink-0"
                  >
                    Appreciation Certificates
                  </button>
                  <button
                    onClick={() => onNavigate('exam-marksheet')}
                    className="px-5 py-3 text-sm font-semibold text-[#1C1917] bg-[#FBF9F5] border border-[#D6CEBE] rounded-lg hover:bg-[#F2EDE4] transition-colors whitespace-nowrap shrink-0"
                  >
                    Check Marksheet
                  </button>
                </div>

                <div className="text-xs text-[#57534E] flex flex-wrap items-center gap-x-3 gap-y-1">
                  <span>Principal: {settings.principalName}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono-tabular">UDISE {settings.udiseCode}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono-tabular">BSEB Code {settings.bsebCode}</span>
                </div>
              </div>
            </div>

            {/* Right Column: Full-height School Campus Visual */}
            <div className="lg:col-span-6">
              <div className="h-full min-h-[280px] lg:min-h-[380px] rounded-xl overflow-hidden border border-[#E5E0D8] bg-[#F2EDE4] relative">
                <img
                  src={SCHOOL_IMAGES.campusHero}
                  alt="Uchh Madhyamik Vidyalaya Gangauli Simri Buxar Campus"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/35 to-transparent p-5 text-white">
                  <p className="text-xs font-medium text-[#FDE68A]">
                    Village Gangauli, Post Gangauli, Block Simri, District Buxar, Bihar
                  </p>
                  <p className="text-sm font-semibold mt-0.5">
                    Classes IX to XII (Arts & Science) · Smart Class & Library Enabled
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Operational Utility Strip */}
          <div className="mt-10 pt-6 border-t border-[#E5E0D8] grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            <div>
              <p className="text-xs uppercase tracking-wider text-[#78716C]">Active School Timings</p>
              <p className="text-sm font-semibold text-[#1C1917] mt-1 font-mono-tabular">
                {shiftLabel}
              </p>
            </div>
            <div>
              <p className="text-xs uppercase tracking-wider text-[#78716C]">Office Helpline</p>
              <p className="text-sm font-semibold text-[#1C1917] mt-1 font-mono-tabular">
                {settings.phone}
              </p>
            </div>
            <div>
              <p className="text-xs uppercase tracking-wider text-[#78716C]">Official Email</p>
              <p className="text-sm font-semibold text-[#1C1917] mt-1 truncate">
                {settings.email}
              </p>
            </div>
            <div>
              <p className="text-xs uppercase tracking-wider text-[#78716C]">Faculty Strength</p>
              <p className="text-sm font-semibold text-[#1C1917] mt-1 font-mono-tabular">
                {activeStaff.length} Registered Staff Members
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Home Page Occasion Photo Gallery & Upload/Edit Slide */}
      <OccasionSlider
        occasions={occasions}
        isAdmin={isAdmin}
        onAddOccasion={onAddOccasion}
        onUpdateOccasion={onUpdateOccasion}
        onDeleteOccasion={onDeleteOccasion}
      />

      {/* Home Page Staff Slider (With Name, Photo, Registration, Edit & Delete) */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 space-y-8">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[#E5E0D8] pb-5">
          <div className="space-y-1">
            <p className="text-xs uppercase tracking-widest text-[#9A3412] font-semibold">
              Faculty & School Administration · शिक्षक एवं कर्मी परिचय
            </p>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#1C1917]">
              Our Teaching & Staff Directory
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              onClick={() => setIsAutoSlide(!isAutoSlide)}
              className="px-3.5 py-2 text-xs font-medium text-[#44403C] bg-white border border-[#D6CEBE] rounded-lg hover:bg-[#F5F0E6] transition-colors whitespace-nowrap"
            >
              {isAutoSlide ? 'Pause Slide' : 'Auto Slide'}
            </button>
            <button
              onClick={openCreateStaffModal}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#9A3412] rounded-lg hover:bg-[#7C2D12] transition-colors whitespace-nowrap"
            >
              <UserPlus className="w-4 h-4" />
              <span>Staff Registration</span>
            </button>
          </div>
        </div>

        {/* Featured Active Staff Slide */}
        {currentStaff && (
          <div className="bg-white border border-[#E5E0D8] rounded-xl overflow-hidden">
            <div className="grid grid-cols-1 md:grid-cols-12 items-stretch">
              <div className="md:col-span-4 bg-[#F5F0E6] relative min-h-[280px] flex items-center justify-center overflow-hidden">
                {currentStaff.photoDataUrl ? (
                  <img
                    src={currentStaff.photoDataUrl}
                    alt={currentStaff.name}
                    referrerPolicy="no-referrer"
                    className="w-full h-full max-h-[360px] object-cover"
                  />
                ) : (
                  <div className="p-8 text-center text-[#78716C] text-sm font-medium">
                    {currentStaff.name}
                  </div>
                )}
              </div>

              <div className="md:col-span-8 p-6 sm:p-8 flex flex-col justify-between space-y-6">
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#57534E]">
                    <span>
                      {currentStaff.teacherType} · ID:{' '}
                      <span className="font-mono-tabular">{currentStaff.staffCode}</span>
                    </span>
                    <span className="font-mono-tabular">
                      Slide {safeIndex + 1} of {activeStaff.length}
                    </span>
                  </div>

                  <div>
                    <h3 className="font-display text-2xl sm:text-3xl font-bold text-[#1C1917]">
                      {currentStaff.name}
                    </h3>
                    {currentStaff.nameHi && (
                      <p className="text-lg font-medium text-[#1E3A8A] mt-0.5">
                        {currentStaff.nameHi}
                      </p>
                    )}
                  </div>

                  <p className="text-base font-semibold text-[#9A3412]">
                    {currentStaff.designation}
                  </p>

                  <dl className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-4 border-t border-[#E5E0D8]">
                    <div>
                      <dt className="text-xs text-[#78716C]">Subject / Department</dt>
                      <dd className="text-sm font-semibold text-[#1C1917] mt-0.5">
                        {currentStaff.subject}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs text-[#78716C]">Qualification</dt>
                      <dd className="text-sm font-semibold text-[#1C1917] mt-0.5">
                        {currentStaff.qualification || 'B.Ed. / STET Qualified'}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs text-[#78716C]">Joining Year</dt>
                      <dd className="text-sm font-semibold text-[#1C1917] mt-0.5 font-mono-tabular">
                        {currentStaff.joiningYear || '2024'}
                      </dd>
                    </div>
                  </dl>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-4 pt-4 border-t border-[#E5E0D8]">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      onClick={() =>
                        setSlideIndex((prev) => (prev - 1 + activeStaff.length) % activeStaff.length)
                      }
                      aria-label="Previous Staff"
                      className="p-2.5 border border-[#D6CEBE] rounded-lg hover:bg-[#F5F0E6] text-[#1C1917] transition-colors"
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => setSlideIndex((prev) => (prev + 1) % activeStaff.length)}
                      aria-label="Next Staff"
                      className="p-2.5 border border-[#D6CEBE] rounded-lg hover:bg-[#F5F0E6] text-[#1C1917] transition-colors"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => onNavigate('admission-id')}
                      className="ml-2 px-3.5 py-2 text-xs font-semibold text-[#1E3A8A] border border-[#1E3A8A]/30 rounded-lg hover:bg-[#EFF6FF] transition-colors"
                    >
                      Generate Staff I-Card
                    </button>
                    <button
                      onClick={() => onNavigate('certificates')}
                      className="px-3.5 py-2 text-xs font-semibold text-[#9A3412] border border-[#9A3412]/30 rounded-lg hover:bg-[#FFF7ED] transition-colors"
                    >
                      Appreciation Certificate
                    </button>
                  </div>

                  {isAdmin && (
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() => openEditStaffModal(currentStaff)}
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1E3A8A] hover:underline"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        <span>Edit Staff</span>
                      </button>
                      {activeStaff.length > 1 && (
                        <button
                          type="button"
                          onClick={() => onDeleteStaff(currentStaff.id)}
                          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#B91C1C] hover:underline"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Remove Staff</span>
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Horizontal Staff Thumbnail Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
          {activeStaff.map((staff, idx) => (
            <button
              key={staff.id}
              onClick={() => setSlideIndex(idx)}
              className={`text-left p-3 rounded-xl border transition-colors bg-white ${
                idx === safeIndex
                  ? 'border-[#1E3A8A] ring-1 ring-[#1E3A8A]'
                  : 'border-[#E5E0D8] hover:border-[#A8A29E]'
              }`}
            >
              <div className="aspect-square rounded-lg overflow-hidden bg-[#F5F0E6] mb-2.5">
                {staff.photoDataUrl ? (
                  <img
                    src={staff.photoDataUrl}
                    alt={staff.name}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-xs text-[#78716C]">
                    Photo
                  </div>
                )}
              </div>
              <p className="text-sm font-semibold text-[#1C1917] truncate">{staff.name}</p>
              <p className="text-xs text-[#57534E] truncate">{staff.designation}</p>
              <p className="text-xs text-[#9A3412] truncate mt-0.5">{staff.subject}</p>
            </button>
          ))}
        </div>
      </section>

      {/* Quick Portal Directory */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 space-y-6">
        <div className="space-y-1">
          <p className="text-xs uppercase tracking-widest text-[#9A3412] font-semibold">
            Digital School Services · विद्यालय सेवाएँ
          </p>
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#1C1917]">
            Student & Administration Portals
          </h2>
        </div>

        {/* Highlighted Ceremonial Appreciation Certificate Banner */}
        <button
          onClick={() => onNavigate('certificates')}
          className="w-full text-left p-6 sm:p-7 bg-[#FFFDF7] border-2 border-[#D97706] rounded-xl hover:border-[#9A3412] transition-colors flex flex-col md:flex-row md:items-center justify-between gap-4"
        >
          <div className="flex items-start gap-4">
            <div className="w-12 h-12 rounded-xl bg-[#9A3412] text-[#FEF3C7] flex items-center justify-center shrink-0">
              <ScrollText className="w-6 h-6" />
            </div>
            <div className="space-y-1">
              <p className="text-xs uppercase tracking-widest text-[#9A3412] font-bold">
                Ceremonial Certificate Studio · प्रशंसा प्रमाण-पत्र
              </p>
              <h3 className="font-display text-xl font-bold text-[#1C1917]">
                Appreciation Certificates for Student, Principal, Teacher & Clerk
              </h3>
              <p className="text-sm text-[#57534E]">
                Design ornate, gold-sealed appreciation certificates with bilingual Hindi/English
                citations, luxury borders, recipient portraits, and protected PDF downloading.
              </p>
            </div>
          </div>
          <span className="text-sm font-semibold text-[#9A3412] whitespace-nowrap shrink-0">
            Open Certificate Studio →
          </span>
        </button>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {[
            {
              icon: FileText,
              title: 'Admission Form (नामांकन प्रपत्र)',
              desc: 'Bihar Govt school online admission registration with APAAR ID, category, and printable receipt.',
              target: 'admission-id' as PortalSection,
            },
            {
              icon: CreditCard,
              title: 'Student & Staff I-Cards (पहचान पत्र)',
              desc: 'Instant printable Student ID cards and Staff ID cards with photo upload and school seal.',
              target: 'admission-id' as PortalSection,
            },
            {
              icon: Award,
              title: 'Marksheet Maker & Publishing',
              desc: 'Create BSEB-pattern marksheets, calculate division & grade, publish online, and print results.',
              target: 'exam-marksheet' as PortalSection,
            },
            {
              icon: Calendar,
              title: 'Exam Schedule Upload (परीक्षा कार्यक्रम)',
              desc: 'Upload Sent-Up, Half-Yearly, and Annual exam timetables or circulars for all classes.',
              target: 'exam-marksheet' as PortalSection,
            },
            {
              icon: BookOpen,
              title: 'Bihar Board Syllabus & Notice Board',
              desc: 'Class 9 to 12 SCERT/NCERT subject syllabus and latest official school circulars.',
              target: 'syllabus-notice' as PortalSection,
            },
            {
              icon: Clock,
              title: 'School Timings & Bihar Holidays',
              desc: 'Live Day/Morning shift bell timings and official Bihar Education Department 2026 holiday list.',
              target: 'timings-holiday' as PortalSection,
            },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.title}
                onClick={() => onNavigate(item.target)}
                className="text-left p-6 bg-white border border-[#E5E0D8] rounded-xl hover:border-[#1E3A8A] transition-colors flex flex-col justify-between gap-4"
              >
                <div className="space-y-2.5">
                  <Icon className="w-5 h-5 text-[#1E3A8A]" />
                  <h3 className="text-base font-bold text-[#1C1917]">{item.title}</h3>
                  <p className="text-sm text-[#57534E] leading-relaxed">{item.desc}</p>
                </div>
                <span className="text-xs font-semibold text-[#1E3A8A]">Open Module →</span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Campus Spotlight + Latest Notices & Upcoming Holidays */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-5 bg-white border border-[#E5E0D8] rounded-xl overflow-hidden flex flex-col">
          <div className="aspect-[4/3] overflow-hidden bg-[#F5F0E6]">
            <img
              src={SCHOOL_IMAGES.classroom}
              alt="Classroom Learning at Uchh Madhyamik Vidyalaya Gangauli"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          </div>
          <div className="p-6 space-y-2">
            <p className="text-xs uppercase tracking-wider text-[#9A3412] font-semibold">
              Academic Discipline & Mission Daksh
            </p>
            <h3 className="font-display text-xl font-bold text-[#1C1917]">
              75% Attendance & Daily Smart Classes
            </h3>
            <p className="text-sm text-[#57534E] leading-relaxed">
              Regular classroom attendance, practical science labs, and special Mission Daksh
              guidance prepare students of Gangauli and Simri for Bihar Board Matric & Intermediate
              merit lists.
            </p>
          </div>
        </div>

        <div className="lg:col-span-7 space-y-6">
          <div className="bg-white border border-[#E5E0D8] rounded-xl p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-[#E5E0D8] pb-3">
              <h3 className="font-display text-xl font-bold text-[#1C1917]">
                Latest Notice Board · सूचना पट्ट
              </h3>
              <button
                onClick={() => onNavigate('syllabus-notice')}
                className="text-xs font-semibold text-[#1E3A8A] hover:underline"
              >
                View All Notices
              </button>
            </div>
            <div className="divide-y divide-[#E5E0D8]">
              {notices.slice(0, 3).map((n) => (
                <div key={n.id} className="py-3 first:pt-0 last:pb-0 space-y-1">
                  <div className="text-xs text-[#78716C] flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-[#9A3412]">
                      {n.isUrgent ? 'URGENT' : n.category}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono-tabular">{n.publishDate}</span>
                    {n.noticeNumber && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono-tabular">{n.noticeNumber}</span>
                      </>
                    )}
                  </div>
                  <p className="text-sm font-semibold text-[#1C1917]">{n.title}</p>
                  {n.titleHi && <p className="text-xs text-[#44403C]">{n.titleHi}</p>}
                </div>
              ))}
            </div>
          </div>

          <div className="bg-white border border-[#E5E0D8] rounded-xl p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-[#E5E0D8] pb-3">
              <h3 className="font-display text-xl font-bold text-[#1C1917]">
                Bihar School Holiday Highlights
              </h3>
              <button
                onClick={() => onNavigate('timings-holiday')}
                className="text-xs font-semibold text-[#1E3A8A] hover:underline"
              >
                Full Holiday Calendar
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {holidays.slice(0, 4).map((h) => (
                <div key={h.id} className="p-3 rounded-lg bg-[#FBF9F5] border border-[#E5E0D8]">
                  <p className="text-xs text-[#78716C] font-mono-tabular">
                    {h.startDate} · {h.daysCount} {h.daysCount > 1 ? 'Days' : 'Day'}
                  </p>
                  <p className="text-sm font-semibold text-[#1C1917] mt-0.5">{h.title}</p>
                  {h.titleHi && <p className="text-xs text-[#57534E]">{h.titleHi}</p>}
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Staff Registration / Edit Modal */}
      {showStaffModal && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-[#E5E0D8] rounded-xl max-w-xl w-full max-h-[90vh] overflow-y-auto p-6 space-y-5">
            <div className="flex items-center justify-between border-b border-[#E5E0D8] pb-3">
              <div>
                <h3 className="font-display text-xl font-bold text-[#1C1917]">
                  {editingStaffId
                    ? 'Edit Staff Details & Photo · शिक्षक विवरण संपादन'
                    : 'Staff Registration · शिक्षक पंजीयन'}
                </h3>
                <p className="text-xs text-[#57534E]">
                  Staff details appear in the Home Page slide with name & photo.
                </p>
              </div>
              <button
                onClick={() => setShowStaffModal(false)}
                aria-label="Close"
                className="p-1.5 rounded-lg hover:bg-[#F5F0E6]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleStaffSubmit} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#44403C] mb-1">
                    Full Name (English) *
                  </label>
                  <input
                    type="text"
                    required
                    value={staffForm.name}
                    onChange={(e) => setStaffForm({ ...staffForm, name: e.target.value })}
                    placeholder="e.g. Sri Rameshwar Tiwari"
                    className="w-full px-3 py-2 text-sm border border-[#D6CEBE] rounded-lg focus:outline-none focus:border-[#1E3A8A]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#44403C] mb-1">
                    Name in Hindi (हिंदी में नाम)
                  </label>
                  <input
                    type="text"
                    value={staffForm.nameHi}
                    onChange={(e) => setStaffForm({ ...staffForm, nameHi: e.target.value })}
                    placeholder="उदा. श्री रामेश्वर तिवारी"
                    className="w-full px-3 py-2 text-sm border border-[#D6CEBE] rounded-lg focus:outline-none focus:border-[#1E3A8A]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#44403C] mb-1">
                    Designation *
                  </label>
                  <input
                    type="text"
                    required
                    value={staffForm.designation}
                    onChange={(e) => setStaffForm({ ...staffForm, designation: e.target.value })}
                    placeholder="Senior Secondary Teacher (+2)"
                    className="w-full px-3 py-2 text-sm border border-[#D6CEBE] rounded-lg focus:outline-none focus:border-[#1E3A8A]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#44403C] mb-1">
                    Cadre / Type *
                  </label>
                  <select
                    value={staffForm.teacherType}
                    onChange={(e) =>
                      setStaffForm({ ...staffForm, teacherType: e.target.value as TeacherType })
                    }
                    className="w-full px-3 py-2 text-sm border border-[#D6CEBE] rounded-lg bg-white focus:outline-none focus:border-[#1E3A8A]"
                  >
                    <option value="BPSC TRE">BPSC TRE</option>
                    <option value="Niyojit">Niyojit</option>
                    <option value="Principal">Principal</option>
                    <option value="Guest">Guest</option>
                    <option value="Non-Teaching">Non-Teaching</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#44403C] mb-1">
                    Subject *
                  </label>
                  <input
                    type="text"
                    required
                    value={staffForm.subject}
                    onChange={(e) => setStaffForm({ ...staffForm, subject: e.target.value })}
                    placeholder="e.g. Mathematics & Physics"
                    className="w-full px-3 py-2 text-sm border border-[#D6CEBE] rounded-lg focus:outline-none focus:border-[#1E3A8A]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#44403C] mb-1">
                    Qualification
                  </label>
                  <input
                    type="text"
                    value={staffForm.qualification}
                    onChange={(e) => setStaffForm({ ...staffForm, qualification: e.target.value })}
                    placeholder="M.Sc., B.Ed., STET"
                    className="w-full px-3 py-2 text-sm border border-[#D6CEBE] rounded-lg focus:outline-none focus:border-[#1E3A8A]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#44403C] mb-1">
                    Staff Code
                  </label>
                  <input
                    type="text"
                    value={staffForm.staffCode}
                    onChange={(e) => setStaffForm({ ...staffForm, staffCode: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-[#D6CEBE] rounded-lg font-mono-tabular focus:outline-none focus:border-[#1E3A8A]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#44403C] mb-1">
                    Joining Year
                  </label>
                  <input
                    type="text"
                    value={staffForm.joiningYear}
                    onChange={(e) => setStaffForm({ ...staffForm, joiningYear: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-[#D6CEBE] rounded-lg font-mono-tabular focus:outline-none focus:border-[#1E3A8A]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#44403C] mb-1">
                  Staff Photo Upload
                </label>
                <div className="flex items-center gap-4">
                  <label className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-[#1C1917] bg-[#FBF9F5] border border-[#D6CEBE] rounded-lg cursor-pointer hover:bg-[#F2EDE4]">
                    <Upload className="w-4 h-4" />
                    <span>Upload Photo (JPG/PNG)</span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handlePhotoUpload}
                      className="hidden"
                    />
                  </label>
                  {staffForm.photoDataUrl && (
                    <img
                      src={staffForm.photoDataUrl}
                      alt="Staff preview"
                      className="w-12 h-12 rounded-lg object-cover border border-[#D6CEBE]"
                    />
                  )}
                </div>
                {photoError && <p className="text-xs text-[#B91C1C] mt-1">{photoError}</p>}
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-[#E5E0D8]">
                <button
                  type="button"
                  onClick={() => setShowStaffModal(false)}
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
                    : editingStaffId
                      ? 'Save Staff Changes'
                      : 'Save & Add to Home Slide'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </main>
  );
};

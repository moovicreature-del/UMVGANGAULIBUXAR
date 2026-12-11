export type PortalSection =
  | 'home'
  | 'admission-id'
  | 'exam-marksheet'
  | 'syllabus-notice'
  | 'timings-holiday'
  | 'certificates';

export interface TimingPeriod {
  label: string;
  labelHi: string;
  time: string;
  activity: string;
}

export interface SchoolSettings {
  id?: string;
  schoolNameEn: string;
  schoolNameHi: string;
  udiseCode: string;
  bsebCode: string;
  email: string;
  phone: string;
  address: string;
  principalName: string;
  currentShift: 'Day' | 'Morning';
  effectiveDate: string;
  timingsNote: string;
  periods: TimingPeriod[];
}

export type TeacherType = 'Principal' | 'BPSC TRE' | 'Niyojit' | 'Guest' | 'Non-Teaching';

export interface StaffMember {
  id: string;
  staffCode: string;
  name: string;
  nameHi?: string;
  designation: string;
  subject: string;
  qualification?: string;
  teacherType: TeacherType;
  joiningYear?: string;
  photoDataUrl?: string;
  isActive: boolean;
  downloadApproved?: boolean;
  order?: number;
  mobileForIdCard?: string;
  bloodGroup?: string;
}

export interface AdmissionRecord {
  id: string;
  admissionNo: string;
  studentName: string;
  fatherName: string;
  motherName: string;
  dob: string;
  gender: 'Male' | 'Female' | 'Other';
  className: string;
  stream: string;
  rollNo?: string;
  category: 'General' | 'OBC' | 'EBC' | 'SC' | 'ST';
  aadharLast4?: string;
  apaarId?: string;
  phone: string;
  address: string;
  bloodGroup?: string;
  previousSchool?: string;
  academicYear: string;
  photoDataUrl?: string;
  status: 'Pending' | 'Approved';
  downloadApproved?: boolean;
  createdBy?: string;
}

export interface ExamScheduleEntry {
  date: string;
  day: string;
  shift: '1st Sitting (09:30 AM - 12:45 PM)' | '2nd Sitting (02:00 PM - 05:15 PM)';
  subject: string;
  subjectCode: string;
}

export interface ExamSchedule {
  id: string;
  title: string;
  examType: 'Sent-Up' | 'Half-Yearly' | 'Annual' | 'Monthly' | 'Pre-Board';
  className: string;
  session: string;
  startDate?: string;
  endDate?: string;
  attachmentName?: string;
  attachmentDataUrl?: string;
  entries: ExamScheduleEntry[];
  downloadApproved?: boolean;
}

export interface SubjectMark {
  name: string;
  code: string;
  maxMarks: number;
  passMarks: number;
  theoryMarks: number;
  practicalMarks: number;
  totalMarks: number;
  grade: string;
}

export interface MarksheetRecord {
  id: string;
  rollCode: string;
  rollNo: string;
  registrationNo?: string;
  studentName: string;
  fatherName: string;
  motherName?: string;
  dob?: string;
  className: string;
  stream?: string;
  examName: string;
  session: string;
  subjects: SubjectMark[];
  totalObtained: number;
  totalMax: number;
  percentage: number;
  division: string;
  resultStatus: 'PASS' | 'COMPARTMENT' | 'FAIL';
  isPublished: boolean;
  downloadApproved?: boolean;
}

export type NoticeCategory =
  | 'Exam'
  | 'Admission'
  | 'Scholarship'
  | 'Holiday'
  | 'General'
  | 'Bihar Govt Order';

export interface SchoolNotice {
  id: string;
  title: string;
  titleHi?: string;
  category: NoticeCategory;
  noticeNumber?: string;
  publishDate: string;
  summary: string;
  isUrgent: boolean;
}

export interface HolidayEntry {
  id: string;
  title: string;
  titleHi?: string;
  startDate: string;
  endDate: string;
  daysCount: number;
  category: 'Gazetted' | 'Festival' | 'Vacation' | 'National';
  orderSource?: string;
}

export interface SyllabusEntry {
  id: string;
  className: string;
  stream?: string;
  subject: string;
  subjectCode?: string;
  medium?: string;
  bookName?: string;
  chaptersSummary: string;
  academicYear: string;
}

export type OccasionCategory =
  | 'National Day'
  | 'Cultural & Puja'
  | 'Sports & Science'
  | 'Academic Award'
  | 'School Event';

export interface OccasionPhoto {
  id: string;
  title: string;
  titleHi?: string;
  category: OccasionCategory;
  eventDate: string;
  caption?: string;
  photoDataUrl: string;
}

export type AuthorityLevel =
  | 'Education Minister of Bihar'
  | 'District Education Officer (DEO)'
  | 'Principal'
  | 'Other Official';

export interface LeadershipProfile {
  id: string;
  seniorityRank: number;
  authorityLevel: AuthorityLevel;
  name: string;
  nameHi?: string;
  designation: string;
  designationHi?: string;
  photoDataUrl?: string;
}

export interface SchoolLogoEntry {
  id: string;
  label: string;
  logoDataUrl: string;
  isActive: boolean;
}

export type CertificateRecipientRole = 'Student' | 'Principal' | 'Teacher' | 'Clerk';

export type CertificateThemeStyle =
  | 'royal-gold'
  | 'bihar-heritage'
  | 'emerald-crest'
  | 'classic-ivory';

export interface AppreciationCertificate {
  id: string;
  certificateNo: string;
  recipientRole: CertificateRecipientRole;
  recipientName: string;
  recipientNameHi?: string;
  designationOrClass: string;
  awardTitle: string;
  awardTitleHi?: string;
  citation: string;
  occasion?: string;
  issueDate: string;
  session?: string;
  themeStyle: CertificateThemeStyle;
  photoDataUrl?: string;
  signatoryLeftLabel?: string;
  signatoryRightLabel?: string;
  downloadApproved?: boolean;
}

export interface RegisteredMobileUser {
  id: string;
  fullName: string;
  mobile: string;
  role: 'Student' | 'Parent' | 'Teacher' | 'Clerk' | 'Principal';
  referenceCode?: string;
  isActive: boolean;
}



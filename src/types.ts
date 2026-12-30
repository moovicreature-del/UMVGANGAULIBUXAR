export type PortalSection =
  | 'home'
  | 'staff-portal'
  | 'admission-id'
  | 'exam-marksheet'
  | 'syllabus-notice'
  | 'timings-holiday'
  | 'certificates'
  | 'download-print'
  | 'motivational-quotes'
  | 'tds-form'
  | 'assets-declaration'
  | 'e-shikshakosh'
  | 'school-library'
  | 'gs-gk';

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
  alternatePhone?: string;
  address: string;
  principalName: string;
  classTeacherName?: string;
  principalSignatureUrl?: string;
  principalStampUrl?: string;
  classTeacherSignatureUrl?: string;
  currentShift: 'Day' | 'Morning';
  effectiveDate: string;
  timingsNote: string;
  periods: TimingPeriod[];
}

export type ApprovalStatus = 'Pending' | 'Approved' | 'Rejected';

export type TeacherType =
  | 'District'
  | 'Principal'
  | 'BPSC TRE'
  | 'BPSC TRE 1'
  | 'BPSC TRE 2'
  | 'BPSC TRE 3'
  | 'BPSC TRE 4'
  | 'NIYOJIT'
  | 'EXCLUSIVE'
  | 'REGULAR'
  | 'Niyojit'
  | 'Guest'
  | 'Non-Teaching'
  | (string & {});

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
  dateOfJoining?: string;
  dob?: string;
  pranNumber?: string;
  photoDataUrl?: string;
  isActive: boolean;
  downloadApproved?: boolean;
  approvalStatus?: ApprovalStatus;
  isClassTeacher?: boolean;
  assignedClass?: string;
  order?: number;
  mobileForIdCard?: string;
  alternateMobile?: string;
  bloodGroup?: string;
  correspondenceAddress?: string;
  email?: string;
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
  alternatePhone?: string;
  email?: string;
  address: string;
  bloodGroup?: string;
  previousSchool?: string;
  academicYear: string;
  photoDataUrl?: string;
  status: ApprovalStatus;
  downloadApproved?: boolean;
  approvalStatus?: ApprovalStatus;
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
  approvalStatus?: ApprovalStatus;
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
  approvalStatus?: ApprovalStatus;
  mobile?: string;
  alternateMobile?: string;
  email?: string;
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
  mobile?: string;
  alternateMobile?: string;
  email?: string;
}

export interface SchoolLogoEntry {
  id: string;
  label: string;
  logoDataUrl: string;
  isActive: boolean;
  target?: 'school' | 'staff-icard';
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
  approvalStatus?: ApprovalStatus;
  mobile?: string;
  alternateMobile?: string;
  email?: string;
}

export interface RegisteredMobileUser {
  id: string;
  fullName: string;
  mobile: string;
  alternateMobile?: string;
  email?: string;
  role: 'Student' | 'Parent' | 'Teacher' | 'Clerk' | 'Principal';
  referenceCode?: string;
  isActive: boolean;
}

export type QuoteCategory =
  | 'Study & Focus'
  | 'Hard Work & Discipline'
  | 'Self-Confidence'
  | 'Exam & Success'
  | 'Character & Knowledge'
  | 'Dreams & Perseverance';

export interface MotivationalQuote {
  id: string;
  index: number;
  category: QuoteCategory;
  quoteHi: string;
  quoteEn: string;
  authorEn: string;
  authorHi: string;
}




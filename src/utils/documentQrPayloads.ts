import {
  AdmissionRecord,
  AppreciationCertificate,
  ApprovalStatus,
  ExamSchedule,
  MarksheetRecord,
  SchoolSettings,
} from '../types';
import { resolvePrincipalName } from '../components/PrincipalSignStampBlock';

export interface StudentIcardQrInput {
  admissionNo: string;
  studentName: string;
  fatherName: string;
  motherName?: string;
  dob: string;
  gender?: string;
  className: string;
  stream?: string;
  rollNo?: string;
  category?: string;
  bloodGroup?: string;
  phone: string;
  alternatePhone?: string;
  email?: string;
  address?: string;
  academicYear?: string;
}

export function buildStudentIcardQrPayload(
  student: StudentIcardQrInput,
  settings: SchoolSettings,
  approvalStatus?: ApprovalStatus | string,
  classTeacherNameOverride?: string
): string {
  const principalName = resolvePrincipalName(settings);
  const classTeacherName =
    classTeacherNameOverride?.trim() || settings.classTeacherName?.trim() || 'Class Teacher';
  const statusText =
    approvalStatus === 'Approved'
      ? 'ADMIN APPROVED & VERIFIED'
      : approvalStatus === 'Rejected'
      ? 'REJECTED BY ADMIN'
      : 'PENDING ADMIN APPROVAL';

  const lines = [
    'VERIFIED BIHAR GOVT SCHOOL STUDENT I-CARD',
    `Status: ${statusText}`,
    `School: ${settings.schoolNameEn} (${settings.schoolNameHi})`,
    `UDISE: ${settings.udiseCode} | BSEB Code: ${settings.bsebCode}`,
    `Session: ${student.academicYear || '2026-27'}`,
    '--- STUDENT DETAILS ---',
    `Student Name: ${student.studentName?.trim() || 'Not Entered'}`,
    `Class & Stream: ${student.className || '—'} (${student.stream?.trim() || 'General'})`,
    `Roll No: ${student.rollNo?.trim() || '—'}`,
    `Admission No: ${student.admissionNo?.trim() || '—'}`,
    `Father's Name: ${student.fatherName?.trim() || '—'}`,
    ...(student.motherName?.trim() ? [`Mother's Name: ${student.motherName.trim()}`] : []),
    `Date of Birth: ${student.dob?.trim() || '—'}`,
    ...(student.gender?.trim() ? [`Gender: ${student.gender.trim()}`] : []),
    ...(student.category?.trim() ? [`Category: ${student.category.trim()}`] : []),
    `Blood Group: ${student.bloodGroup?.trim() || 'Not Specified'}`,
    `Mobile No: ${student.phone?.trim() || '—'}`,
    ...(student.alternatePhone?.trim() ? [`Alternate Mobile: ${student.alternatePhone.trim()}`] : []),
    ...(student.email?.trim() ? [`Email ID: ${student.email.trim()}`] : []),
    `Address: ${student.address?.trim() || settings.address}`,
    '--- SIGNATORIES ---',
    `Class Teacher: ${classTeacherName}`,
    `Issuing Authority: ${principalName} (Principal)`,
  ];
  return lines.join('\n');
}

export function buildAdmissionFormQrPayload(
  form: {
    admissionNo?: string;
    academicYear?: string;
    className: string;
    stream?: string;
    rollNo?: string;
    studentName: string;
    fatherName: string;
    motherName: string;
    dob: string;
    gender: string;
    category: string;
    bloodGroup?: string;
    phone: string;
    alternatePhone?: string;
    email?: string;
    address: string;
    apaarId?: string;
    aadharLast4?: string;
  },
  settings: SchoolSettings,
  options?: {
    docTitle?: string;
    approvalStatus?: ApprovalStatus | string;
    classTeacherNameOverride?: string;
  }
): string {
  const principalName = resolvePrincipalName(settings);
  const classTeacherName =
    options?.classTeacherNameOverride?.trim() ||
    settings.classTeacherName?.trim() ||
    'Class Teacher / Admission Incharge';
  const statusText = options?.approvalStatus
    ? options.approvalStatus === 'Approved'
      ? 'ADMIN APPROVED & VERIFIED'
      : options.approvalStatus === 'Rejected'
      ? 'REJECTED BY ADMIN'
      : 'PENDING ADMIN APPROVAL'
    : 'OFFICIAL SCHOOL ADMISSION RECORD';

  const lines = [
    options?.docTitle || 'VERIFIED BIHAR GOVT SCHOOL ADMISSION FORM',
    `Status: ${statusText}`,
    `School: ${settings.schoolNameEn} (${settings.schoolNameHi})`,
    `UDISE: ${settings.udiseCode} | BSEB Code: ${settings.bsebCode}`,
    `Session: ${form.academicYear || '2026-27'}`,
    '--- APPLICANT DETAILS ---',
    `Application / Adm No: ${form.admissionNo?.trim() || 'New Application'}`,
    `Student Name: ${form.studentName?.trim() || 'Not Entered'}`,
    `Class & Stream: ${form.className} (${form.stream?.trim() || 'General'})`,
    ...(form.rollNo?.trim() ? [`Roll No: ${form.rollNo.trim()}`] : []),
    `Father's Name: ${form.fatherName?.trim() || '—'}`,
    `Mother's Name: ${form.motherName?.trim() || '—'}`,
    `Date of Birth: ${form.dob?.trim() || '—'}`,
    `Gender: ${form.gender || '—'}`,
    `Category: ${form.category || '—'}`,
    `Blood Group: ${form.bloodGroup?.trim() || 'Not Specified'}`,
    `Mobile Number: ${form.phone?.trim() || '—'}`,
    ...(form.alternatePhone?.trim() ? [`Alternate Mobile: ${form.alternatePhone.trim()}`] : []),
    ...(form.email?.trim() ? [`Email ID: ${form.email.trim()}`] : []),
    ...(form.apaarId?.trim() ? [`APAAR ID: ${form.apaarId.trim()}`] : []),
    ...(form.aadharLast4?.trim() ? [`Aadhaar Last 4: ${form.aadharLast4.trim()}`] : []),
    `Address: ${form.address?.trim() || settings.address}`,
    '--- SIGNATORIES ---',
    `Class Teacher / Incharge: ${classTeacherName}`,
    `Issuing Authority: ${principalName} (Principal)`,
  ];
  return lines.join('\n');
}

export function buildCertificateQrPayload(
  cert: Omit<AppreciationCertificate, 'id'> & { id?: string },
  settings: SchoolSettings
): string {
  const principalName = resolvePrincipalName(settings);
  const classTeacherName = settings.classTeacherName?.trim() || 'Coordinator / Class Teacher';
  const statusText =
    cert.approvalStatus === 'Approved'
      ? 'ADMIN APPROVED & VERIFIED'
      : cert.approvalStatus === 'Rejected'
      ? 'REJECTED BY ADMIN'
      : cert.downloadApproved === false
      ? 'PENDING ADMIN APPROVAL'
      : 'OFFICIAL SCHOOL CERTIFICATE';

  const lines = [
    'VERIFIED BIHAR GOVT SCHOOL APPRECIATION CERTIFICATE',
    `Status: ${statusText}`,
    `School: ${settings.schoolNameEn} (${settings.schoolNameHi})`,
    `Address: ${settings.address}`,
    `UDISE: ${settings.udiseCode} | BSEB Code: ${settings.bsebCode}`,
    '--- CERTIFICATE DETAILS ---',
    `Certificate No: ${cert.certificateNo || '—'}`,
    `Session: ${cert.session || '2026-27'} | Issue Date: ${cert.issueDate || '—'}`,
    `Honour Category: ${cert.recipientRole}`,
    `Recipient Name: ${cert.recipientName?.trim() || 'Not Entered'}${
      cert.recipientNameHi?.trim() ? ` (${cert.recipientNameHi.trim()})` : ''
    }`,
    `Class / Designation: ${cert.designationOrClass?.trim() || '—'}`,
    ...(cert.mobile?.trim() ? [`Mobile: ${cert.mobile.trim()}`] : []),
    ...(cert.alternateMobile?.trim() ? [`Alternate Mobile: ${cert.alternateMobile.trim()}`] : []),
    ...(cert.email?.trim() ? [`Email: ${cert.email.trim()}`] : []),
    `Award Title: ${cert.awardTitle?.trim() || '—'}${
      cert.awardTitleHi?.trim() ? ` (${cert.awardTitleHi.trim()})` : ''
    }`,
    `Occasion: ${cert.occasion?.trim() || '—'}`,
    `Citation: ${cert.citation?.trim() || '—'}`,
    '--- SIGNATORIES ---',
    `${cert.signatoryLeftLabel || 'Coordinator / Class Teacher'}: ${classTeacherName}`,
    `${cert.signatoryRightLabel || 'Issuing Authority · Principal'}: ${principalName}`,
  ];
  return lines.join('\n');
}

export function buildMarksheetQrPayload(
  ms: Pick<
    MarksheetRecord,
    | 'rollCode'
    | 'rollNo'
    | 'registrationNo'
    | 'studentName'
    | 'fatherName'
    | 'motherName'
    | 'className'
    | 'stream'
    | 'examName'
    | 'session'
    | 'subjects'
    | 'totalObtained'
    | 'totalMax'
    | 'percentage'
    | 'division'
    | 'resultStatus'
    | 'mobile'
    | 'alternateMobile'
    | 'email'
    | 'approvalStatus'
    | 'downloadApproved'
    | 'isPublished'
  >,
  settings: SchoolSettings,
  classTeacherNameOverride?: string
): string {
  const principalName = resolvePrincipalName(settings);
  const classTeacherName =
    classTeacherNameOverride?.trim() || settings.classTeacherName?.trim() || 'Class Teacher';
  const statusText =
    ms.approvalStatus === 'Approved'
      ? 'ADMIN APPROVED & VERIFIED'
      : ms.approvalStatus === 'Rejected'
      ? 'REJECTED BY ADMIN'
      : ms.downloadApproved || ms.isPublished
      ? 'PUBLISHED OFFICIAL MARKSHEET'
      : 'PENDING ADMIN APPROVAL';

  const subjectLines = ms.subjects.map(
    (s) =>
      `${s.code ? `[${s.code}] ` : ''}${s.name}: Max ${s.maxMarks}, Pass ${s.passMarks}, Th ${
        s.theoryMarks
      }, Pr ${s.practicalMarks}, Total ${s.totalMarks} (${s.grade})`
  );

  const lines = [
    'VERIFIED BIHAR GOVT SCHOOL STATEMENT OF MARKS',
    `Status: ${statusText}`,
    `School: ${settings.schoolNameEn} (${settings.schoolNameHi})`,
    `UDISE: ${settings.udiseCode} | BSEB Roll Code: ${ms.rollCode}`,
    `Exam: ${ms.examName} | Session: ${ms.session}`,
    '--- STUDENT DETAILS ---',
    `Student Name: ${ms.studentName?.trim() || 'Not Entered'}`,
    `Roll Code / Roll No: ${ms.rollCode} / ${ms.rollNo || '—'}`,
    `Registration No: ${ms.registrationNo?.trim() || '—'}`,
    `Class & Stream: ${ms.className} (${ms.stream || 'General'})`,
    `Father's Name: ${ms.fatherName?.trim() || '—'}`,
    `Mother's Name: ${ms.motherName?.trim() || '—'}`,
    ...(ms.mobile?.trim() ? [`Mobile: ${ms.mobile.trim()}`] : []),
    ...(ms.alternateMobile?.trim() ? [`Alternate Mobile: ${ms.alternateMobile.trim()}`] : []),
    ...(ms.email?.trim() ? [`Email: ${ms.email.trim()}`] : []),
    '--- SUBJECT MARKS ---',
    ...subjectLines,
    '--- RESULT SUMMARY ---',
    `Aggregate Marks: ${ms.totalObtained} / ${ms.totalMax}`,
    `Percentage: ${ms.percentage}% | Division: ${ms.division} | Result: ${ms.resultStatus}`,
    `Date of Issue: ${new Date().toLocaleDateString('en-IN')}`,
    `Class Teacher: ${classTeacherName}`,
    `Issuing Authority: ${principalName} (Principal)`,
  ];
  return lines.join('\n');
}

export function buildExamScheduleQrPayload(
  schedule: ExamSchedule,
  settings: SchoolSettings
): string {
  const principalName = resolvePrincipalName(settings);
  const entryLines = schedule.entries.map(
    (e) => `${e.date} (${e.day}) | ${e.shift} | ${e.subject} [${e.subjectCode}]`
  );
  const lines = [
    'VERIFIED BIHAR GOVT SCHOOL EXAM SCHEDULE',
    `School: ${settings.schoolNameEn} (${settings.schoolNameHi})`,
    `UDISE: ${settings.udiseCode} | BSEB Code: ${settings.bsebCode}`,
    `Title: ${schedule.title}`,
    `Exam Type: ${schedule.examType} | Class: ${schedule.className} | Session: ${schedule.session}`,
    '--- TIMETABLE ---',
    ...entryLines,
    `Issuing Authority: ${principalName} (Principal)`,
  ];
  return lines.join('\n');
}

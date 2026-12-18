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
    'VERIFIED BIHAR GOVT STUDENT I-CARD',
    `Status: ${statusText}`,
    `School: ${settings.schoolNameEn}`,
    `UDISE: ${settings.udiseCode} | BSEB: ${settings.bsebCode}`,
    `Session: ${student.academicYear || '2026-27'}`,
    `Name: ${student.studentName?.trim() || 'Not Entered'}`,
    `Class: ${student.className || '-'} (${student.stream?.trim() || 'General'}) | Roll: ${
      student.rollNo?.trim() || '-'
    }`,
    `Adm No: ${student.admissionNo?.trim() || '-'}`,
    `Father: ${student.fatherName?.trim() || '-'}`,
    ...(student.motherName?.trim() ? [`Mother: ${student.motherName.trim()}`] : []),
    `DOB: ${student.dob?.trim() || '-'} | Blood: ${student.bloodGroup?.trim() || 'NA'}`,
    ...(student.gender?.trim() ? [`Gender: ${student.gender.trim()}`] : []),
    ...(student.category?.trim() ? [`Category: ${student.category.trim()}`] : []),
    `Mob: ${student.phone?.trim() || '-'}${
      student.alternatePhone?.trim() ? ` / ${student.alternatePhone.trim()}` : ''
    }`,
    ...(student.email?.trim() ? [`Email: ${student.email.trim()}`] : []),
    `Addr: ${student.address?.trim() || settings.address}`,
    `Class Teacher: ${classTeacherName}`,
    `Issued By: ${principalName} (Principal)`,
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
    options?.docTitle || 'VERIFIED BIHAR GOVT ADMISSION FORM',
    `Status: ${statusText}`,
    `School: ${settings.schoolNameEn}`,
    `UDISE: ${settings.udiseCode} | BSEB: ${settings.bsebCode}`,
    `Session: ${form.academicYear || '2026-27'}`,
    `Adm No: ${form.admissionNo?.trim() || 'New Application'}`,
    `Name: ${form.studentName?.trim() || 'Not Entered'}`,
    `Class: ${form.className} (${form.stream?.trim() || 'General'})${
      form.rollNo?.trim() ? ` | Roll: ${form.rollNo.trim()}` : ''
    }`,
    `Father: ${form.fatherName?.trim() || '-'} | Mother: ${form.motherName?.trim() || '-'}`,
    `DOB: ${form.dob?.trim() || '-'} | ${form.gender || '-'} | ${form.category || '-'}`,
    `Blood: ${form.bloodGroup?.trim() || 'NA'} | Mob: ${form.phone?.trim() || '-'}${
      form.alternatePhone?.trim() ? ` / ${form.alternatePhone.trim()}` : ''
    }`,
    ...(form.email?.trim() ? [`Email: ${form.email.trim()}`] : []),
    ...(form.apaarId?.trim() ? [`APAAR: ${form.apaarId.trim()}`] : []),
    ...(form.aadharLast4?.trim() ? [`Aadhaar Last 4: ${form.aadharLast4.trim()}`] : []),
    `Addr: ${form.address?.trim() || settings.address}`,
    `Incharge: ${classTeacherName} | Principal: ${principalName}`,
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
    'VERIFIED BIHAR GOVT APPRECIATION CERTIFICATE',
    `Status: ${statusText}`,
    `School: ${settings.schoolNameEn}`,
    `UDISE: ${settings.udiseCode} | BSEB: ${settings.bsebCode}`,
    `Cert No: ${cert.certificateNo || '-'} | Session: ${cert.session || '2026-27'} | Date: ${
      cert.issueDate || '-'
    }`,
    `Category: ${cert.recipientRole}`,
    `Recipient: ${cert.recipientName?.trim() || 'Not Entered'}${
      cert.recipientNameHi?.trim() ? ` (${cert.recipientNameHi.trim()})` : ''
    }`,
    `Class/Post: ${cert.designationOrClass?.trim() || '-'}`,
    ...(cert.mobile?.trim()
      ? [`Mob: ${cert.mobile.trim()}${cert.alternateMobile?.trim() ? ` / ${cert.alternateMobile.trim()}` : ''}`]
      : []),
    ...(cert.email?.trim() ? [`Email: ${cert.email.trim()}`] : []),
    `Award: ${cert.awardTitle?.trim() || '-'}`,
    `Occasion: ${cert.occasion?.trim() || '-'}`,
    `Citation: ${cert.citation?.trim() || '-'}`,
    `${cert.signatoryLeftLabel || 'Coordinator'}: ${classTeacherName} | ${
      cert.signatoryRightLabel || 'Principal'
    }: ${principalName}`,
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
    'VERIFIED BIHAR GOVT STATEMENT OF MARKS',
    `Status: ${statusText}`,
    `School: ${settings.schoolNameEn}`,
    `UDISE: ${settings.udiseCode} | Roll Code: ${ms.rollCode}`,
    `Exam: ${ms.examName} | Session: ${ms.session}`,
    `Student: ${ms.studentName?.trim() || 'Not Entered'} | Roll No: ${ms.rollNo || '-'}`,
    `Reg No: ${ms.registrationNo?.trim() || '-'} | Class: ${ms.className} (${
      ms.stream || 'General'
    })`,
    `Father: ${ms.fatherName?.trim() || '-'} | Mother: ${ms.motherName?.trim() || '-'}`,
    ...(ms.mobile?.trim()
      ? [`Mob: ${ms.mobile.trim()}${ms.alternateMobile?.trim() ? ` / ${ms.alternateMobile.trim()}` : ''}`]
      : []),
    ...(ms.email?.trim() ? [`Email: ${ms.email.trim()}`] : []),
    ...subjectLines,
    `Total: ${ms.totalObtained}/${ms.totalMax} (${ms.percentage}%) | Div: ${ms.division} | ${ms.resultStatus}`,
    `Issued: ${new Date().toLocaleDateString('en-IN')} | Teacher: ${classTeacherName} | Principal: ${principalName}`,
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

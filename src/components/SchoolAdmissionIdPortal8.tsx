import React, { useEffect, useRef, useState } from 'react';
import {
  Ban,
  CheckCircle2,
  Clock,
  CreditCard,
  Printer,
  Save,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  AdmissionRecord,
  ApprovalStatus,
  SchoolSettings,
  StaffMember,
} from '../types';
import {
  DEFAULT_BEO_ISSUING_AUTHORITY_NAME,
  DEFAULT_BEO_ISSUING_AUTHORITY_ROLE,
  DEFAULT_BEO_STAMP_SIGNATURE_URL,
  DEFAULT_PRINCIPAL_NAME,
  DEFAULT_PRINCIPAL_NAME_HI,
  SCHOOL_IMAGES,
} from '../data/vidyalayaData2';
import { compressImageFile } from '../utils/imageCompress';
import { SchoolLogoEmblem } from './SchoolLogoEmblem';
import {
  extractYearFromDdMmYyyy,
  formatAnyDateToDdMmYyyy,
  formatDateInputDdMmYyyy,
  formatIsoToDdMmYyyyIfPresent,
  isValidDateDdMmYyyy,
  isValidMobile10,
  isValidOptionalEmail,
  isValidOptionalMobile,
  normalizeMobileDigits,
} from '../utils/formValidation';
import {
  SaveApprovalOptions,
  StaffCardRequestInput,
  StudentCardRequestInput,
  resolveApprovalStatus,
} from '../hooks/useVidyalayaDataStore9';
import { EMPLOYER_DEO_ADDRESS, StaffIdentityCardPair } from './StaffIdentityCardPair4';
import { ProtectedDocumentFrame } from './ProtectedDocumentFrame';
import { SubmitFingerTap } from './SubmitFingerTap';
import {
  ClassTeacherSignBlock,
  InkDarkenImg,
  PrincipalSignStampBlock,
} from './PrincipalSignStampBlock';
import { PendingApprovalPayload } from './PendingApprovalModal';
import { DocumentExportButtons } from './DocumentExportButtons';
import { downloadElementAsJpg, downloadElementAsPdf } from '../utils/documentExport';
import {
  BloodGroupField,
  CadreTypeField,
  StaffDesignationField,
} from './BloodGroupAndCadreFields';
import { DocumentQrBlock, DocumentQrInspector } from './DocumentQrBlock';
import { StudentIdentityCard } from './StudentIdentityCard';
import { buildAdmissionFormQrPayload } from '../utils/documentQrPayloads';
import { useLanguage } from '../contexts/LanguageContext';

interface AdmissionAndIdSectionProps {
  settings: SchoolSettings;
  logoUrl: string;
  admissions: AdmissionRecord[];
  staffList: StaffMember[];
  isAdmin: boolean;
  verifiedMobile?: string;
  onSubmitAdmission: (
    record: Omit<AdmissionRecord, 'id' | 'status'>,
    options?: SaveApprovalOptions
  ) => Promise<{
    savedToCloud: boolean;
    record: AdmissionRecord;
  } | undefined>;
  onSubmitStudentCardRequest: (
    card: StudentCardRequestInput
  ) => Promise<{ savedToCloud: boolean; record: AdmissionRecord } | undefined>;
  onSubmitStaffCardRequest: (
    card: StaffCardRequestInput
  ) => Promise<{ savedToCloud: boolean; member: StaffMember } | undefined>;
  onUpdateAdmission?: (updated: AdmissionRecord) => Promise<void>;
  onUpdateStaff?: (updated: StaffMember) => Promise<void>;
  onApproveAdmission: (id: string, rollNo: string) => Promise<void>;
  onSetAdmissionApproval: (id: string, nextStatus: ApprovalStatus) => Promise<unknown>;
  onDeleteAdmission: (id: string) => Promise<unknown>;
  onSetStaffApproval: (id: string, nextStatus: ApprovalStatus) => Promise<unknown>;
  onDeleteStaff: (id: string) => Promise<unknown>;
  onTriggerPendingPopup: (payload: PendingApprovalPayload) => void;
  onRequestDownload: (
    documentTitle: string,
    isApprovedByAdmin: boolean,
    onApproved: () => void,
    approvalStatus?: ApprovalStatus
  ) => void;
}

type SubTab = 'admission' | 'student-id' | 'staff-id' | 'principal-id';

const CLASS_TEACHER_CLASS_OPTIONS = [
  'Class 6',
  'Class 7',
  'Class 8',
  'Class 9',
  'Class 10',
  'Class 11',
  'Class 12',
];

function renderStatusPill(status: ApprovalStatus) {
  if (status === 'Approved') {
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold bg-[#F0FDF4] text-[#15803D] border border-[#BBF7D0]">
        <CheckCircle2 className="w-3.5 h-3.5" />
        <span>Admin Approved</span>
      </span>
    );
  }
  if (status === 'Rejected') {
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold bg-[#FEF2F2] text-[#B91C1C] border border-[#FECACA]">
        <Ban className="w-3.5 h-3.5" />
        <span>Rejected by Admin</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold bg-[#FFFBEB] text-[#B45309] border border-[#FDE68A]">
      <Clock className="w-3.5 h-3.5" />
      <span>Pending for Admin Approval</span>
    </span>
  );
}

export const AdmissionAndIdSection: React.FC<AdmissionAndIdSectionProps> = ({
  settings,
  logoUrl,
  admissions,
  staffList,
  isAdmin,
  verifiedMobile = '',
  onSubmitAdmission,
  onSubmitStudentCardRequest,
  onSubmitStaffCardRequest,
  onUpdateAdmission,
  onUpdateStaff,
  onSetAdmissionApproval,
  onDeleteAdmission,
  onSetStaffApproval,
  onDeleteStaff,
  onTriggerPendingPopup,
  onRequestDownload,
}) => {
  const { t } = useLanguage();
  const [activeTab, setActiveTab] = useState<SubTab>('admission');

  const receiptRef = useRef<HTMLDivElement>(null);
  const manualAdmFormRef = useRef<HTMLDivElement>(null);
  const studentCardRef = useRef<HTMLDivElement>(null);
  const staffCardPairRef = useRef<HTMLDivElement>(null);
  const principalCardPairRef = useRef<HTMLDivElement>(null);

  const createBlankAdmissionForm = (count = admissions.length) => ({
    admissionNo: `UMVG-2026-${String(count + 101).padStart(3, '0')}`,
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
    alternatePhone: '',
    email: '',
    address: '',
    bloodGroup: '',
    previousSchool: '',
    academicYear: '2026-27',
    photoDataUrl: '',
  });

  const createBlankStudentCard = (count = admissions.length) => ({
    admissionNo: `UMVG-2026-${String(count + 101).padStart(3, '0')}`,
    studentName: '',
    fatherName: '',
    className: 'Class 9',
    stream: 'General',
    rollNo: '',
    dob: '',
    bloodGroup: '',
    phone: '',
    alternatePhone: '',
    email: '',
    address: '',
    academicYear: '2026-27',
    photoDataUrl: '',
  });

  const createBlankStaffCard = (count = staffList.length) => ({
    staffCode: `UMVG-STF-${String(count + 1).padStart(2, '0')}`,
    name: '',
    nameHi: '',
    designation: 'TGT (BPSC TRE 1)',
    subject: '',
    teacherType: 'District' as StaffMember['teacherType'],
    joiningYear: '2026',
    dateOfJoining: '',
    dob: '',
    pranNumber: '',
    bloodGroup: '',
    mobile: '',
    alternateMobile: '',
    email: '',
    correspondenceAddress: '',
    photoDataUrl: '',
    assignedClass: '',
  });

  const isPrincipalStaffMember = (s: StaffMember) =>
    s.id === 'staff-1' ||
    s.id === 'staff-1797426061360-9qe79' ||
    s.teacherType?.trim().toLowerCase() === 'principal' ||
    s.designation?.trim().toLowerCase().includes('principal') ||
    s.designation?.trim().toLowerCase().includes('pradhanaadhyapak');

  const normalizePrincipalDesignationInput = (raw?: string): string => {
    const trimmed = (raw || '').trim();
    if (
      !trimmed ||
      /^pradhanaadhyapak\s*\(\s*principal\s*\)$/i.test(trimmed) ||
      /^principal$/i.test(trimmed)
    ) {
      return 'Principal (BPSC)';
    }
    return /\(\s*bpsc\s*\)/i.test(trimmed) ? trimmed : `${trimmed} (BPSC)`;
  };

  const normalizePrincipalCadreInput = (raw?: string): StaffMember['teacherType'] => {
    const trimmed = (raw || '').trim();
    if (!trimmed || trimmed.toLowerCase() === 'principal') return 'District';
    return trimmed;
  };

  const createBlankPrincipalCard = (
    count = staffList.filter(isPrincipalStaffMember).length
  ) => ({
    staffCode: `UMVG-PRIN-${String(count + 1).padStart(2, '0')}`,
    name: '',
    nameHi: '',
    designation: 'Principal (BPSC)',
    subject: 'Administration & Academics',
    teacherType: 'District' as StaffMember['teacherType'],
    joiningYear: '2026',
    dateOfJoining: '',
    dob: '',
    pranNumber: '',
    bloodGroup: '',
    mobile: '',
    alternateMobile: '',
    email: '',
    correspondenceAddress: '',
    photoDataUrl: '',
  });

  // Admission Form State (always starts blank)
  const [admForm, setAdmForm] = useState(() => createBlankAdmissionForm());
  const [admError, setAdmError] = useState('');
  const [admSuccess, setAdmSuccess] = useState('');
  const [submittedReceipt, setSubmittedReceipt] = useState<AdmissionRecord | null>(null);
  const [showPrintableAdmissionForm, setShowPrintableAdmissionForm] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // Student ID Card State (starts blank; only Admin or verified owner can load approved records)
  const [selectedStudentId, setSelectedStudentId] = useState<string>('manual');
  const [studentCard, setStudentCard] = useState(() => createBlankStudentCard());
  const [stuCardError, setStuCardError] = useState('');
  const [stuCardSuccess, setStuCardSuccess] = useState('');
  const [savingStuCard, setSavingStuCard] = useState(false);

  // Staff ID Card State (starts blank; only Admin or verified owner can load approved records)
  const [selectedStaffId, setSelectedStaffId] = useState<string>('manual');
  const [staffCard, setStaffCard] = useState(() => createBlankStaffCard());
  const [staffCardError, setStaffCardError] = useState('');
  const [staffCardSuccess, setStaffCardSuccess] = useState('');
  const [savingStaffCard, setSavingStaffCard] = useState(false);

  // Principal Registration & I-Card State
  const [selectedPrincipalId, setSelectedPrincipalId] = useState<string>('manual');
  const [principalCard, setPrincipalCard] = useState(() => createBlankPrincipalCard());
  const [principalCardError, setPrincipalCardError] = useState('');
  const [principalCardSuccess, setPrincipalCardSuccess] = useState('');
  const [savingPrincipalCard, setSavingPrincipalCard] = useState(false);

  const cleanVerifiedMobile = normalizeMobileDigits(verifiedMobile);
  const selectableAdmissions = isAdmin
    ? admissions
    : cleanVerifiedMobile
    ? admissions.filter((a) => {
        const st = resolveApprovalStatus(
          a.approvalStatus || a.status,
          a.downloadApproved ?? a.status === 'Approved'
        );
        return (
          st === 'Approved' &&
          (normalizeMobileDigits(a.phone) === cleanVerifiedMobile ||
            normalizeMobileDigits(a.alternatePhone) === cleanVerifiedMobile)
        );
      })
    : [];

  const selectableStaff = isAdmin
    ? staffList
    : cleanVerifiedMobile
    ? staffList.filter((s) => {
        const st = resolveApprovalStatus(s.approvalStatus, s.downloadApproved ?? true);
        return (
          st === 'Approved' &&
          (normalizeMobileDigits(s.mobileForIdCard) === cleanVerifiedMobile ||
            normalizeMobileDigits(s.alternateMobile) === cleanVerifiedMobile)
        );
      })
    : [];

  const selectableNonPrincipalStaff = selectableStaff.filter((s) => !isPrincipalStaffMember(s));
  const selectablePrincipals = selectableStaff.filter(isPrincipalStaffMember);

  const activeAdmissionRecord = admissions.find((a) => a.id === selectedStudentId);
  const studentCardApprovalStatus: ApprovalStatus = activeAdmissionRecord
    ? resolveApprovalStatus(
        activeAdmissionRecord.approvalStatus || activeAdmissionRecord.status,
        activeAdmissionRecord.downloadApproved ?? activeAdmissionRecord.status === 'Approved'
      )
    : 'Pending';
  const isStudentCardApproved = studentCardApprovalStatus === 'Approved';

  const activeStaffRecord = staffList.find((s) => s.id === selectedStaffId);
  const staffCardApprovalStatus: ApprovalStatus = activeStaffRecord
    ? resolveApprovalStatus(
        activeStaffRecord.approvalStatus,
        activeStaffRecord.downloadApproved ?? true
      )
    : 'Pending';
  const isStaffCardApproved = staffCardApprovalStatus === 'Approved';

  const activePrincipalRecord = staffList.find((s) => s.id === selectedPrincipalId);
  const principalCardApprovalStatus: ApprovalStatus = activePrincipalRecord
    ? resolveApprovalStatus(
        activePrincipalRecord.approvalStatus,
        activePrincipalRecord.downloadApproved ?? true
      )
    : 'Pending';
  const isPrincipalCardApproved = principalCardApprovalStatus === 'Approved';

  const activeReceiptRecord = submittedReceipt
    ? admissions.find((a) => a.id === submittedReceipt.id) || submittedReceipt
    : null;
  const receiptApprovalStatus: ApprovalStatus = activeReceiptRecord
    ? resolveApprovalStatus(
        activeReceiptRecord.approvalStatus || activeReceiptRecord.status,
        activeReceiptRecord.downloadApproved ?? activeReceiptRecord.status === 'Approved'
      )
    : 'Pending';
  const isReceiptApproved = receiptApprovalStatus === 'Approved';

  const handlePhotoUpload = async (
    e: React.ChangeEvent<HTMLInputElement>,
    target: 'admission' | 'student-id' | 'staff-id' | 'principal-id'
  ) => {
    const input = e.currentTarget;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    try {
      const compressed = await compressImageFile(file, 360, 360, 0.78);
      if (target === 'admission') {
        setAdmForm((prev) => ({ ...prev, photoDataUrl: compressed }));
      } else if (target === 'student-id') {
        setStudentCard((prev) => ({ ...prev, photoDataUrl: compressed }));
      } else if (target === 'principal-id') {
        setPrincipalCard((prev) => ({ ...prev, photoDataUrl: compressed }));
      } else {
        setStaffCard((prev) => ({ ...prev, photoDataUrl: compressed }));
      }
    } catch {
      if (target === 'admission') setAdmError('Unable to read selected image.');
      else if (target === 'student-id') setStuCardError('Unable to read selected image.');
      else if (target === 'principal-id') setPrincipalCardError('Unable to read selected image.');
      else setStaffCardError('Unable to read selected image.');
    }
  };

  const handleSelectAdmittedStudent = (id: string) => {
    setSelectedStudentId(id);
    setStuCardError('');
    if (id === 'manual') {
      setStudentCard(createBlankStudentCard());
      return;
    }
    const found = admissions.find((a) => a.id === id);
    if (found) {
      setStudentCard({
        admissionNo: found.admissionNo,
        studentName: found.studentName,
        fatherName: found.fatherName,
        className: found.className,
        stream: found.stream || 'General',
        rollNo: found.rollNo || 'TBD',
        dob: formatIsoToDdMmYyyyIfPresent(found.dob),
        bloodGroup: found.bloodGroup || '',
        phone: found.phone,
        alternatePhone: found.alternatePhone || '',
        email: found.email || '',
        address: found.address,
        academicYear: found.academicYear,
        photoDataUrl: found.photoDataUrl || SCHOOL_IMAGES.classroom,
      });
    }
  };

  const handleSelectStaffForCard = (id: string) => {
    setSelectedStaffId(id);
    setStaffCardError('');
    if (id === 'manual') {
      setStaffCard(createBlankStaffCard());
      return;
    }
    const found = staffList.find((s) => s.id === id);
    if (found) {
      setStaffCard({
        staffCode: found.staffCode,
        name: found.name,
        nameHi: found.nameHi || '',
        designation: found.designation,
        subject: found.subject,
        teacherType: found.teacherType || 'District',
        joiningYear: found.joiningYear || '2024',
        dateOfJoining: formatAnyDateToDdMmYyyy(found.dateOfJoining, found.joiningYear || '2024'),
        dob: formatIsoToDdMmYyyyIfPresent(found.dob),
        pranNumber: found.pranNumber || '',
        bloodGroup: found.bloodGroup || '',
        mobile: found.mobileForIdCard || '',
        alternateMobile: found.alternateMobile || '',
        email: found.email || '',
        correspondenceAddress: found.correspondenceAddress || settings.address,
        photoDataUrl: found.photoDataUrl || SCHOOL_IMAGES.teacherMale,
        assignedClass: found.isClassTeacher && found.assignedClass ? found.assignedClass : '',
      });
    }
  };

  useEffect(() => {
    if (selectedStudentId === 'manual') return;
    if (!selectableAdmissions.some((a) => a.id === selectedStudentId)) {
      setSelectedStudentId('manual');
      setStudentCard(createBlankStudentCard());
      return;
    }
    if (activeAdmissionRecord) {
      setStudentCard({
        admissionNo: activeAdmissionRecord.admissionNo,
        studentName: activeAdmissionRecord.studentName,
        fatherName: activeAdmissionRecord.fatherName,
        className: activeAdmissionRecord.className,
        stream: activeAdmissionRecord.stream || 'General',
        rollNo: activeAdmissionRecord.rollNo || 'TBD',
        dob: formatIsoToDdMmYyyyIfPresent(activeAdmissionRecord.dob),
        bloodGroup: activeAdmissionRecord.bloodGroup || '',
        phone: activeAdmissionRecord.phone,
        alternatePhone: activeAdmissionRecord.alternatePhone || '',
        email: activeAdmissionRecord.email || '',
        address: activeAdmissionRecord.address,
        academicYear: activeAdmissionRecord.academicYear,
        photoDataUrl: activeAdmissionRecord.photoDataUrl || SCHOOL_IMAGES.classroom,
      });
    }
  }, [selectedStudentId, activeAdmissionRecord, selectableAdmissions]);

  const handleSelectPrincipalForCard = (id: string) => {
    setSelectedPrincipalId(id);
    setPrincipalCardError('');
    if (id === 'manual') {
      setPrincipalCard(createBlankPrincipalCard());
      return;
    }
    const found = staffList.find((s) => s.id === id);
    if (found) {
      setPrincipalCard({
        staffCode: found.staffCode,
        name: found.name,
        nameHi: found.nameHi || '',
        designation: found.designation || 'Principal (BPSC)',
        subject: found.subject || 'Administration & Academics',
        teacherType: normalizePrincipalCadreInput(found.teacherType),
        joiningYear: found.joiningYear || '2016',
        dateOfJoining: formatAnyDateToDdMmYyyy(found.dateOfJoining, found.joiningYear || '2016'),
        dob: formatIsoToDdMmYyyyIfPresent(found.dob),
        pranNumber: found.pranNumber || '',
        bloodGroup: found.bloodGroup || '',
        mobile: found.mobileForIdCard || '',
        alternateMobile: found.alternateMobile || '',
        email: found.email || '',
        correspondenceAddress: found.correspondenceAddress || settings.address,
        photoDataUrl: found.photoDataUrl || SCHOOL_IMAGES.principal,
      });
      setPrincipalCard((prev) => ({
        ...prev,
        designation: normalizePrincipalDesignationInput(found.designation),
      }));
    }
  };

  useEffect(() => {
    if (selectedStaffId === 'manual') return;
    if (!selectableStaff.some((s) => s.id === selectedStaffId)) {
      setSelectedStaffId('manual');
      setStaffCard(createBlankStaffCard());
      return;
    }
    if (activeStaffRecord) {
      setStaffCard({
        staffCode: activeStaffRecord.staffCode,
        name: activeStaffRecord.name,
        nameHi: activeStaffRecord.nameHi || '',
        designation: activeStaffRecord.designation,
        subject: activeStaffRecord.subject,
        teacherType: activeStaffRecord.teacherType || 'District',
        joiningYear: activeStaffRecord.joiningYear || '2024',
        dateOfJoining: formatAnyDateToDdMmYyyy(
          activeStaffRecord.dateOfJoining,
          activeStaffRecord.joiningYear || '2024'
        ),
        dob: formatIsoToDdMmYyyyIfPresent(activeStaffRecord.dob),
        pranNumber: activeStaffRecord.pranNumber || '',
        bloodGroup: activeStaffRecord.bloodGroup || '',
        mobile: activeStaffRecord.mobileForIdCard || '',
        alternateMobile: activeStaffRecord.alternateMobile || '',
        email: activeStaffRecord.email || '',
        correspondenceAddress: activeStaffRecord.correspondenceAddress || settings.address,
        photoDataUrl: activeStaffRecord.photoDataUrl || SCHOOL_IMAGES.teacherMale,
        assignedClass:
          activeStaffRecord.isClassTeacher && activeStaffRecord.assignedClass
            ? activeStaffRecord.assignedClass
            : '',
      });
    }
  }, [selectedStaffId, activeStaffRecord, selectableStaff, settings.address]);

  useEffect(() => {
    if (selectedPrincipalId === 'manual') return;
    if (!selectablePrincipals.some((s) => s.id === selectedPrincipalId)) {
      setSelectedPrincipalId('manual');
      setPrincipalCard(createBlankPrincipalCard());
      return;
    }
    if (activePrincipalRecord) {
      setPrincipalCard({
        staffCode: activePrincipalRecord.staffCode,
        name: activePrincipalRecord.name,
        nameHi: activePrincipalRecord.nameHi || '',
        designation: normalizePrincipalDesignationInput(activePrincipalRecord.designation),
        subject: activePrincipalRecord.subject || 'Administration & Academics',
        teacherType: normalizePrincipalCadreInput(activePrincipalRecord.teacherType),
        joiningYear: activePrincipalRecord.joiningYear || '2016',
        dateOfJoining: formatAnyDateToDdMmYyyy(
          activePrincipalRecord.dateOfJoining,
          activePrincipalRecord.joiningYear || '2016'
        ),
        dob: formatIsoToDdMmYyyyIfPresent(activePrincipalRecord.dob),
        pranNumber: activePrincipalRecord.pranNumber || '',
        bloodGroup: activePrincipalRecord.bloodGroup || '',
        mobile: activePrincipalRecord.mobileForIdCard || '',
        alternateMobile: activePrincipalRecord.alternateMobile || '',
        email: activePrincipalRecord.email || '',
        correspondenceAddress: activePrincipalRecord.correspondenceAddress || settings.address,
        photoDataUrl: activePrincipalRecord.photoDataUrl || SCHOOL_IMAGES.principal,
      });
    }
  }, [selectedPrincipalId, activePrincipalRecord, selectablePrincipals, settings.address]);

  const handleSubmitAdmission = async (e: React.FormEvent) => {
    e.preventDefault();
    setAdmError('');
    if (!admForm.studentName.trim() || !admForm.fatherName.trim()) {
      setAdmError('Student Name and Father Name are required.');
      return;
    }
    if (!isValidMobile10(admForm.phone)) {
      setAdmError('Please enter a valid 10-digit mandatory Mobile Number.');
      return;
    }
    if (!isValidOptionalMobile(admForm.alternatePhone)) {
      setAdmError('Alternate Mobile Number must be a valid 10-digit number (or leave blank).');
      return;
    }
    if (!isValidOptionalEmail(admForm.email)) {
      setAdmError('Please enter a valid Email ID (or leave blank).');
      return;
    }

    setSubmitting(true);
    setAdmSuccess('');
    try {
      const submittedName = admForm.studentName.trim();
      const submittedNo = admForm.admissionNo;
      const submittedPhone = admForm.phone.trim();
      const submittedClass = `${admForm.className} (${admForm.stream})`;
      const res = await onSubmitAdmission(
        {
          ...admForm,
          motherName: admForm.motherName.trim() || 'Guardian',
          dob: admForm.dob.trim() || '01/01/2010',
          address: admForm.address.trim() || settings.address,
          photoDataUrl: admForm.photoDataUrl || SCHOOL_IMAGES.classroom,
        },
        { forcePending: true }
      );
      onTriggerPendingPopup({
        docType: 'Admission Form (नामांकन प्रपत्र)',
        applicantName: res?.record?.studentName || submittedName,
        referenceNo: res?.record?.admissionNo || submittedNo,
        mobile: res?.record?.phone || submittedPhone,
        extraNote: `Class: ${res?.record ? `${res.record.className} (${res.record.stream})` : submittedClass}`,
      });
      setSubmittedReceipt(null);
      setShowPrintableAdmissionForm(false);
      setAdmForm(createBlankAdmissionForm(admissions.length + 1));
      setAdmSuccess(
        'Admission form submitted for Admin approval. Form has been reset for privacy.'
      );
      setTimeout(() => setAdmSuccess(''), 6000);
    } catch {
      setAdmError('Could not submit admission form. Please check inputs and try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const validateStudentCard = (): boolean => {
    setStuCardError('');
    if (!studentCard.studentName.trim()) {
      setStuCardError('Please enter Student Name.');
      return false;
    }
    if (!isValidMobile10(studentCard.phone)) {
      setStuCardError('Please enter a valid 10-digit mandatory Mobile Number.');
      return false;
    }
    if (!isValidOptionalMobile(studentCard.alternatePhone)) {
      setStuCardError('Alternate Mobile Number must be 10 digits (or leave blank).');
      return false;
    }
    if (!isValidOptionalEmail(studentCard.email)) {
      setStuCardError('Please enter a valid Email ID (or leave blank).');
      return false;
    }
    return true;
  };

  const handleSaveStudentCardRequest = async () => {
    if (!validateStudentCard()) return;
    setSavingStuCard(true);
    setStuCardSuccess('');
    try {
      if (isAdmin && activeAdmissionRecord && onUpdateAdmission) {
        await onUpdateAdmission({
          ...activeAdmissionRecord,
          admissionNo: studentCard.admissionNo.trim() || activeAdmissionRecord.admissionNo,
          studentName: studentCard.studentName.trim(),
          fatherName: studentCard.fatherName.trim() || activeAdmissionRecord.fatherName,
          className: studentCard.className.trim() || activeAdmissionRecord.className,
          stream: studentCard.stream.trim() || 'General',
          rollNo: studentCard.rollNo.trim(),
          dob: studentCard.dob.trim() || activeAdmissionRecord.dob,
          bloodGroup: studentCard.bloodGroup.trim(),
          phone: studentCard.phone.trim(),
          alternatePhone: studentCard.alternatePhone.trim(),
          email: studentCard.email.trim(),
          address: studentCard.address.trim() || activeAdmissionRecord.address,
          academicYear: studentCard.academicYear.trim() || activeAdmissionRecord.academicYear,
          photoDataUrl: studentCard.photoDataUrl || activeAdmissionRecord.photoDataUrl,
        });
        setStuCardSuccess(`Updated Student I-Card for ${studentCard.studentName.trim()}.`);
        setTimeout(() => setStuCardSuccess(''), 6000);
        return;
      }

      const submittedName = studentCard.studentName.trim();
      const submittedNo = studentCard.admissionNo;
      const submittedPhone = studentCard.phone.trim();
      const submittedClass = studentCard.className;
      const res = await onSubmitStudentCardRequest({
        admissionNo: studentCard.admissionNo,
        studentName: studentCard.studentName,
        fatherName: studentCard.fatherName || 'Guardian',
        className: studentCard.className,
        stream: studentCard.stream,
        rollNo: studentCard.rollNo,
        dob: studentCard.dob,
        bloodGroup: studentCard.bloodGroup.trim(),
        phone: studentCard.phone,
        alternatePhone: studentCard.alternatePhone,
        email: studentCard.email,
        address: studentCard.address,
        academicYear: studentCard.academicYear,
        photoDataUrl: studentCard.photoDataUrl,
      });
      onTriggerPendingPopup({
        docType: 'Student I-Card (छात्र पहचान पत्र)',
        applicantName: res?.record?.studentName || submittedName,
        referenceNo: res?.record?.admissionNo || submittedNo,
        mobile: res?.record?.phone || submittedPhone,
        extraNote: `Class: ${res?.record?.className || submittedClass}`,
      });
      setSelectedStudentId('manual');
      setStudentCard(createBlankStudentCard(admissions.length + 1));
      setStuCardSuccess(
        'Student I-Card submitted for Admin approval. Form has been reset for privacy.'
      );
      setTimeout(() => setStuCardSuccess(''), 6000);
    } catch {
      setStuCardError('Could not submit Student I-Card request. Please try again.');
    } finally {
      setSavingStuCard(false);
    }
  };

  const handleDownloadStudentCard = (format: 'jpg' | 'pdf' | 'print') => {
    if (!validateStudentCard()) return;
    onRequestDownload(
      `Student I-Card (${format.toUpperCase()}) — ${studentCard.studentName}`,
      isStudentCardApproved,
      () => {
        const base = `student-icard-${studentCard.admissionNo || 'card'}-${studentCard.studentName}`;
        if (format === 'jpg') return downloadElementAsJpg(studentCardRef.current, base);
        if (format === 'pdf') return downloadElementAsPdf(studentCardRef.current, base);
        window.print();
      },
      studentCardApprovalStatus
    );
  };

  const validateStaffCard = (): boolean => {
    setStaffCardError('');
    if (!staffCard.name.trim()) {
      setStaffCardError('Please enter Staff Full Name.');
      return false;
    }
    if (!staffCard.pranNumber.trim() || staffCard.pranNumber.trim().length < 4) {
      setStaffCardError('Mandatory PRAN Number is required for Staff I-Card.');
      return false;
    }
    if (!isValidDateDdMmYyyy(staffCard.dateOfJoining)) {
      setStaffCardError(
        'Date of Joining must be in mandatory DD/MM/YYYY format (e.g. 15/08/2023).'
      );
      return false;
    }
    if (!isValidMobile10(staffCard.mobile)) {
      setStaffCardError('Please enter a valid 10-digit mandatory Mobile Number.');
      return false;
    }
    if (!isValidOptionalMobile(staffCard.alternateMobile)) {
      setStaffCardError('Alternate Mobile Number must be 10 digits (or leave blank).');
      return false;
    }
    if (!isValidOptionalEmail(staffCard.email)) {
      setStaffCardError('Please enter a valid Email ID (or leave blank).');
      return false;
    }
    return true;
  };

  const handleSaveStaffCardRequest = async () => {
    if (!validateStaffCard()) return;
    setSavingStaffCard(true);
    setStaffCardSuccess('');
    try {
      const cleanCadre = (staffCard.teacherType || 'District').trim() || 'District';
      const cleanBlood = (staffCard.bloodGroup || '').trim();

      if (isAdmin && activeStaffRecord && onUpdateStaff) {
        await onUpdateStaff({
          ...activeStaffRecord,
          staffCode: staffCard.staffCode.trim() || activeStaffRecord.staffCode,
          name: staffCard.name.trim(),
          nameHi: staffCard.nameHi.trim(),
          designation: staffCard.designation.trim() || activeStaffRecord.designation,
          subject: staffCard.subject.trim() || 'General',
          teacherType: cleanCadre,
          dateOfJoining: staffCard.dateOfJoining.trim(),
          joiningYear: extractYearFromDdMmYyyy(
            staffCard.dateOfJoining,
            staffCard.joiningYear || activeStaffRecord.joiningYear || '2026'
          ),
          dob: staffCard.dob.trim(),
          pranNumber: staffCard.pranNumber.trim(),
          mobileForIdCard: staffCard.mobile.trim(),
          alternateMobile: staffCard.alternateMobile.trim(),
          bloodGroup: cleanBlood,
          email: staffCard.email.trim(),
          correspondenceAddress:
            staffCard.correspondenceAddress.trim() || activeStaffRecord.correspondenceAddress,
          photoDataUrl: staffCard.photoDataUrl || activeStaffRecord.photoDataUrl,
          isClassTeacher: Boolean(staffCard.assignedClass.trim()),
          assignedClass: staffCard.assignedClass.trim(),
        });
        setStaffCardSuccess(`Updated Staff I-Card for ${staffCard.name.trim()} (${cleanCadre}).`);
        setTimeout(() => setStaffCardSuccess(''), 6000);
        return;
      }

      const submittedName = staffCard.name.trim();
      const submittedRef = `${staffCard.staffCode} · PRAN ${staffCard.pranNumber}`;
      const submittedMobile = staffCard.mobile.trim();
      const res = await onSubmitStaffCardRequest({
        staffCode: staffCard.staffCode,
        name: staffCard.name,
        nameHi: staffCard.nameHi,
        designation: staffCard.designation,
        subject: staffCard.subject,
        teacherType: cleanCadre,
        dateOfJoining: staffCard.dateOfJoining,
        joiningYear: staffCard.joiningYear,
        dob: staffCard.dob.trim(),
        pranNumber: staffCard.pranNumber,
        mobile: staffCard.mobile,
        alternateMobile: staffCard.alternateMobile,
        bloodGroup: cleanBlood,
        email: staffCard.email,
        correspondenceAddress: staffCard.correspondenceAddress,
        photoDataUrl: staffCard.photoDataUrl,
        assignedClass: staffCard.assignedClass.trim(),
      });
      onTriggerPendingPopup({
        docType: 'Staff I-Card (स्टाफ पहचान पत्र)',
        applicantName: res?.member?.name || submittedName,
        referenceNo: res?.member
          ? `${res.member.staffCode} · PRAN ${res.member.pranNumber}`
          : submittedRef,
        mobile: res?.member?.mobileForIdCard || submittedMobile,
      });
      setSelectedStaffId('manual');
      setStaffCard(createBlankStaffCard(staffList.length + 1));
      setStaffCardSuccess(
        'Staff I-Card submitted for Admin approval. Form has been reset for privacy.'
      );
      setTimeout(() => setStaffCardSuccess(''), 6000);
    } catch {
      setStaffCardError('Could not submit Staff I-Card request. Please try again.');
    } finally {
      setSavingStaffCard(false);
    }
  };

  const handleDownloadStaffCard = (format: 'jpg' | 'pdf' | 'print') => {
    if (!validateStaffCard()) return;
    onRequestDownload(
      `Staff I-Card (${format.toUpperCase()}) — ${staffCard.name}`,
      isStaffCardApproved,
      () => {
        const base = `staff-icard-${staffCard.staffCode || 'card'}-${staffCard.name}`;
        if (format === 'jpg') return downloadElementAsJpg(staffCardPairRef.current, base);
        if (format === 'pdf') return downloadElementAsPdf(staffCardPairRef.current, base);
        window.print();
      },
      staffCardApprovalStatus
    );
  };

  const validatePrincipalCard = (): boolean => {
    setPrincipalCardError('');
    if (!principalCard.name.trim()) {
      setPrincipalCardError('Please enter Principal Full Name.');
      return false;
    }
    if (!principalCard.pranNumber.trim() || principalCard.pranNumber.trim().length < 4) {
      setPrincipalCardError('Mandatory PRAN Number is required for Principal I-Card.');
      return false;
    }
    if (!isValidDateDdMmYyyy(principalCard.dateOfJoining)) {
      setPrincipalCardError(
        'Date of Joining must be in mandatory DD/MM/YYYY format (e.g. 12/07/2016).'
      );
      return false;
    }
    if (!isValidMobile10(principalCard.mobile)) {
      setPrincipalCardError('Please enter a valid 10-digit mandatory Mobile Number.');
      return false;
    }
    if (!isValidOptionalMobile(principalCard.alternateMobile)) {
      setPrincipalCardError('Alternate Mobile Number must be 10 digits (or leave blank).');
      return false;
    }
    if (!isValidOptionalEmail(principalCard.email)) {
      setPrincipalCardError('Please enter a valid Email ID (or leave blank).');
      return false;
    }
    return true;
  };

  const handleSavePrincipalCardRequest = async () => {
    if (!validatePrincipalCard()) return;
    setSavingPrincipalCard(true);
    setPrincipalCardSuccess('');
    try {
      const cleanBlood = (principalCard.bloodGroup || '').trim();
      const cleanDesignation = normalizePrincipalDesignationInput(principalCard.designation);
      const cleanCadre = normalizePrincipalCadreInput(principalCard.teacherType);

      if (isAdmin && activePrincipalRecord && onUpdateStaff) {
        await onUpdateStaff({
          ...activePrincipalRecord,
          staffCode: principalCard.staffCode.trim() || activePrincipalRecord.staffCode,
          name: principalCard.name.trim(),
          nameHi: principalCard.nameHi.trim(),
          designation: cleanDesignation,
          subject: principalCard.subject.trim() || 'Administration & Academics',
          teacherType: cleanCadre,
          dateOfJoining: principalCard.dateOfJoining.trim(),
          joiningYear: extractYearFromDdMmYyyy(
            principalCard.dateOfJoining,
            principalCard.joiningYear || activePrincipalRecord.joiningYear || '2016'
          ),
          dob: principalCard.dob.trim(),
          pranNumber: principalCard.pranNumber.trim(),
          mobileForIdCard: principalCard.mobile.trim(),
          alternateMobile: principalCard.alternateMobile.trim(),
          bloodGroup: cleanBlood,
          email: principalCard.email.trim(),
          correspondenceAddress:
            principalCard.correspondenceAddress.trim() ||
            activePrincipalRecord.correspondenceAddress,
          photoDataUrl: principalCard.photoDataUrl || activePrincipalRecord.photoDataUrl,
        });
        setPrincipalCardSuccess(
          `Updated Principal Registration & I-Card for ${principalCard.name.trim()}.`
        );
        setTimeout(() => setPrincipalCardSuccess(''), 6000);
        return;
      }

      const submittedName = principalCard.name.trim();
      const submittedRef = `${principalCard.staffCode} · PRAN ${principalCard.pranNumber}`;
      const submittedMobile = principalCard.mobile.trim();
      const res = await onSubmitStaffCardRequest({
        staffCode: principalCard.staffCode,
        name: principalCard.name,
        nameHi: principalCard.nameHi,
        designation: cleanDesignation,
        subject: principalCard.subject || 'Administration & Academics',
        teacherType: cleanCadre,
        dateOfJoining: principalCard.dateOfJoining,
        joiningYear: principalCard.joiningYear,
        dob: principalCard.dob.trim(),
        pranNumber: principalCard.pranNumber,
        mobile: principalCard.mobile,
        alternateMobile: principalCard.alternateMobile,
        bloodGroup: cleanBlood,
        email: principalCard.email,
        correspondenceAddress: principalCard.correspondenceAddress,
        photoDataUrl: principalCard.photoDataUrl || SCHOOL_IMAGES.principal,
      });
      onTriggerPendingPopup({
        docType: 'Principal Registration & I-Card (प्रधानाध्यापक पंजीकरण व पहचान पत्र)',
        applicantName: res?.member?.name || submittedName,
        referenceNo: res?.member
          ? `${res.member.staffCode} · PRAN ${res.member.pranNumber}`
          : submittedRef,
        mobile: res?.member?.mobileForIdCard || submittedMobile,
      });
      setSelectedPrincipalId('manual');
      setPrincipalCard(
        createBlankPrincipalCard(staffList.filter(isPrincipalStaffMember).length + 1)
      );
      setPrincipalCardSuccess(
        'Principal registration submitted for Admin approval. Form has been reset for privacy.'
      );
      setTimeout(() => setPrincipalCardSuccess(''), 6000);
    } catch {
      setPrincipalCardError('Could not submit Principal Registration & I-Card. Please try again.');
    } finally {
      setSavingPrincipalCard(false);
    }
  };

  const handleDownloadPrincipalCard = (format: 'jpg' | 'pdf' | 'print') => {
    if (!validatePrincipalCard()) return;
    onRequestDownload(
      `Principal I-Card (${format.toUpperCase()}) — ${principalCard.name}`,
      isPrincipalCardApproved,
      () => {
        const base = `principal-icard-${principalCard.staffCode || 'card'}-${principalCard.name}`;
        if (format === 'jpg') return downloadElementAsJpg(principalCardPairRef.current, base);
        if (format === 'pdf') return downloadElementAsPdf(principalCardPairRef.current, base);
        window.print();
      },
      principalCardApprovalStatus
    );
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 space-y-8">
      {/* Header & Sub-Tabs */}
      <div className="no-print flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-[#E5E0D8] pb-5">
        <div className="space-y-1">
          <p className="text-xs uppercase tracking-widest text-[#9A3412] font-semibold">
            {t(
              'Bihar Government School Registry · नामांकन एवं पहचान पत्र',
              'बिहार सरकार विद्यालय पंजीकरण · नामांकन एवं पहचान पत्र'
            )}
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#1C1917]">
            {t('Admission Form & ID Card Portal', 'ऑनलाइन नामांकन फॉर्म एवं पहचान-पत्र पोर्टल')}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-1 p-1 bg-[#F2EDE4] rounded-lg border border-[#E5E0D8]">
          {[
            { id: 'admission' as SubTab, label: t('Admission Form (नामांकन)', 'नामांकन प्रपत्र') },
            { id: 'student-id' as SubTab, label: t('Students I-Card', 'छात्र पहचान-पत्र') },
            { id: 'staff-id' as SubTab, label: t('Staff I-Card', 'शिक्षक/स्टाफ पहचान-पत्र') },
            {
              id: 'principal-id' as SubTab,
              label: t(
                'Principal Registration & I-Card',
                'प्रधानाध्यापक पंजीकरण व I-Card'
              ),
            },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => {
                setActiveTab(tab.id);
                setAdmError('');
                setStuCardError('');
                setStaffCardError('');
                setPrincipalCardError('');
                if (!isAdmin) {
                  setSelectedStudentId('manual');
                  setStudentCard(createBlankStudentCard());
                  setSelectedStaffId('manual');
                  setStaffCard(createBlankStaffCard());
                  setSelectedPrincipalId('manual');
                  setPrincipalCard(createBlankPrincipalCard());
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

      {/* TAB 1: ADMISSION FORM */}
      {activeTab === 'admission' && (
        <div className="space-y-10">
          {activeReceiptRecord ? (
            <div className="space-y-4 max-w-3xl mx-auto">
              <ProtectedDocumentFrame
                isApproved={isReceiptApproved}
                isAdmin={isAdmin}
                approvalStatus={receiptApprovalStatus}
                documentLabel="Admission Form / Acknowledgement Slip (नामांकन प्रपत्र)"
                referenceText={`${activeReceiptRecord.admissionNo} · ${activeReceiptRecord.studentName}`}
              >
                <div
                  ref={receiptRef}
                  className="print-only-area bg-white border-2 border-[#1C1917] rounded-xl p-6 sm:p-8 max-w-3xl mx-auto space-y-6"
                >
              <div className="flex items-center gap-4 border-b border-[#E5E0D8] pb-4">
                <SchoolLogoEmblem
                  src={logoUrl}
                  alt={`${settings.schoolNameEn} Logo`}
                  variant="form"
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
                    <dt className="text-xs text-[#78716C] mb-1">Approval Status</dt>
                    <dd>{renderStatusPill(receiptApprovalStatus)}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-[#78716C]">Student Name</dt>
                    <dd className="font-semibold text-[#1C1917]">
                      {activeReceiptRecord.studentName}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-[#78716C]">Class &amp; Stream</dt>
                    <dd className="font-semibold text-[#1C1917]">
                      {activeReceiptRecord.className} ({activeReceiptRecord.stream})
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-[#78716C]">Father&apos;s Name</dt>
                    <dd className="text-[#1C1917]">{activeReceiptRecord.fatherName}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-[#78716C]">Mother&apos;s Name</dt>
                    <dd className="text-[#1C1917]">{activeReceiptRecord.motherName}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-[#78716C]">Date of Birth &amp; Gender</dt>
                    <dd className="font-mono-tabular text-[#1C1917]">
                      {activeReceiptRecord.dob} · {activeReceiptRecord.gender}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-[#78716C]">Mobile Number</dt>
                    <dd className="font-mono-tabular text-[#1C1917]">
                      {activeReceiptRecord.phone}
                      {activeReceiptRecord.alternatePhone
                        ? ` · Alt: ${activeReceiptRecord.alternatePhone}`
                        : ''}
                    </dd>
                  </div>
                  {activeReceiptRecord.email && (
                    <div className="sm:col-span-2">
                      <dt className="text-xs text-[#78716C]">Email ID</dt>
                      <dd className="font-mono-tabular text-[#1C1917]">
                        {activeReceiptRecord.email}
                      </dd>
                    </div>
                  )}
                  <div className="sm:col-span-2">
                    <dt className="text-xs text-[#78716C]">Address</dt>
                    <dd className="text-[#1C1917]">{activeReceiptRecord.address}</dd>
                  </div>
                </dl>
              </div>

              <div className="flex flex-wrap items-start justify-between gap-4 pt-4 border-t border-[#E5E0D8] text-xs text-[#57534E]">
                <ClassTeacherSignBlock
                  settings={settings}
                  variant="form"
                  roleLabel="Class Teacher / Admission Incharge"
                />
                <DocumentQrBlock
                  payload={buildAdmissionFormQrPayload(activeReceiptRecord, settings, {
                    docTitle: 'VERIFIED BIHAR GOVT SCHOOL ADMISSION ACKNOWLEDGEMENT',
                    approvalStatus: receiptApprovalStatus,
                  })}
                  sizePx={68}
                  label="Scan · Verify"
                  alt={`QR Verification Code for Admission ${activeReceiptRecord.admissionNo}`}
                  borderColor="#1C1917"
                  accentColor="#1E3A8A"
                />
                <PrincipalSignStampBlock
                  settings={settings}
                  variant="form"
                  roleLabel="Issuing Authority · Pradhanaadhyapak (Principal)"
                  subLabel="Official Stamp & Signature"
                />
              </div>

              <DocumentQrInspector
                payload={buildAdmissionFormQrPayload(activeReceiptRecord, settings, {
                  docTitle: 'VERIFIED BIHAR GOVT SCHOOL ADMISSION ACKNOWLEDGEMENT',
                  approvalStatus: receiptApprovalStatus,
                })}
                title="Admission Slip Verification QR Embedded (All Student & Application Details)"
              />
            </div>
              </ProtectedDocumentFrame>

              <div className="no-print flex flex-wrap items-center justify-between gap-3 pt-2 bg-white border border-[#E5E0D8] rounded-xl p-4">
                <button
                  onClick={() => setSubmittedReceipt(null)}
                  className="px-4 py-2 text-xs font-semibold text-[#44403C] border border-[#D6CEBE] rounded-lg hover:bg-[#F5F0E6]"
                >
                  Submit Another Admission
                </button>
                <div className="flex flex-wrap items-center gap-3">
                  <button
                    onClick={() => {
                      handleSelectAdmittedStudent(activeReceiptRecord.id);
                      setActiveTab('student-id');
                    }}
                    className="px-4 py-2 text-xs font-semibold text-[#1E3A8A] border border-[#1E3A8A] rounded-lg hover:bg-[#EFF6FF]"
                  >
                    View Student I-Card
                  </button>
                  <DocumentExportButtons
                    compact
                    locked={!isReceiptApproved}
                    onDownloadJpg={() =>
                      onRequestDownload(
                        `Admission Slip (JPG) — ${activeReceiptRecord.studentName}`,
                        isReceiptApproved,
                        () =>
                          downloadElementAsJpg(
                            receiptRef.current,
                            `admission-slip-${activeReceiptRecord.admissionNo}-${activeReceiptRecord.studentName}`
                          ),
                        receiptApprovalStatus
                      )
                    }
                    onDownloadPdf={() =>
                      onRequestDownload(
                        `Admission Slip (PDF) — ${activeReceiptRecord.studentName}`,
                        isReceiptApproved,
                        () =>
                          downloadElementAsPdf(
                            receiptRef.current,
                            `admission-slip-${activeReceiptRecord.admissionNo}-${activeReceiptRecord.studentName}`
                          ),
                        receiptApprovalStatus
                      )
                    }
                    onPrint={() =>
                      onRequestDownload(
                        `Admission Slip — ${activeReceiptRecord.studentName}`,
                        isReceiptApproved,
                        () => window.print(),
                        receiptApprovalStatus
                      )
                    }
                  />
                </div>
              </div>
            </div>
          ) : (
            <form
              autoComplete="off"
              onSubmit={handleSubmitAdmission}
              className="no-print bg-white border border-[#E5E0D8] rounded-xl p-6 sm:p-8 space-y-6"
            >
              <div className="flex items-center gap-4 border-b border-[#E5E0D8] pb-4">
                <SchoolLogoEmblem
                  src={logoUrl}
                  alt={`${settings.schoolNameEn} Logo`}
                  variant="form"
                />
                <div>
                  <p className="text-xs font-semibold text-[#9A3412] uppercase tracking-wider">
                    {settings.schoolNameEn} · {settings.schoolNameHi}
                  </p>
                  <h2 className="font-display text-xl font-bold text-[#1C1917]">
                    Bihar Govt. School Admission Form (बिहार विद्यालय नामांकन प्रपत्र)
                  </h2>
                  <p className="text-xs text-[#57534E] mt-0.5">
                    Fill student details and click &ldquo;Submit &amp; Save Admission Form&rdquo; to
                    register for Admin Approval.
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
                    Father&apos;s Name (पिता का नाम) *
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
                    Mother&apos;s Name (माता का नाम) *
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
                    Date of Birth (DD/MM/YYYY) *
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={10}
                    required
                    value={admForm.dob}
                    onChange={(e) =>
                      setAdmForm({
                        ...admForm,
                        dob: formatDateInputDdMmYyyy(e.target.value, admForm.dob),
                      })
                    }
                    placeholder="DD/MM/YYYY"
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
                      setAdmForm({
                        ...admForm,
                        gender: e.target.value as 'Male' | 'Female' | 'Other',
                      })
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
                    Mobile Number (अनिवार्य) *
                  </label>
                  <input
                    type="tel"
                    required
                    value={admForm.phone}
                    onChange={(e) => setAdmForm({ ...admForm, phone: e.target.value })}
                    placeholder="10-digit mandatory mobile"
                    className="w-full px-3 py-2 text-sm border border-[#D6CEBE] rounded-lg font-mono-tabular"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#44403C] mb-1">
                    Alternate Mobile Number (Optional)
                  </label>
                  <input
                    type="tel"
                    value={admForm.alternatePhone}
                    onChange={(e) => setAdmForm({ ...admForm, alternatePhone: e.target.value })}
                    placeholder="Optional 10-digit mobile"
                    className="w-full px-3 py-2 text-sm border border-[#D6CEBE] rounded-lg font-mono-tabular"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#44403C] mb-1">
                    Email ID (Optional)
                  </label>
                  <input
                    type="email"
                    value={admForm.email}
                    onChange={(e) => setAdmForm({ ...admForm, email: e.target.value })}
                    placeholder="student@email.com (optional)"
                    className="w-full px-3 py-2 text-sm border border-[#D6CEBE] rounded-lg"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#44403C] mb-1">
                    Blood Group
                  </label>
                  <BloodGroupField
                    value={admForm.bloodGroup}
                    onChange={(next) => setAdmForm({ ...admForm, bloodGroup: next })}
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#44403C] mb-1">
                    Previous School &amp; TC No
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

              {admSuccess && (
                <div className="px-4 py-2.5 rounded-lg bg-[#F0FDF4] border border-[#BBF7D0] text-xs font-semibold text-[#15803D] flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>{admSuccess}</span>
                </div>
              )}

              {admError && (
                <div className="px-4 py-2.5 rounded-lg bg-[#FEF2F2] border border-[#FECACA] text-xs font-semibold text-[#B91C1C]">
                  {admError}
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[#E5E0D8]">
                <button
                  type="button"
                  onClick={() => setShowPrintableAdmissionForm(!showPrintableAdmissionForm)}
                  className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-[#1E3A8A] border border-[#1E3A8A] rounded-lg hover:bg-[#EFF6FF]"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>
                    {showPrintableAdmissionForm
                      ? 'Hide Printable Admission Form'
                      : 'Preview / Print Manual Admission Form'}
                  </span>
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="submit-finger-btn inline-flex items-center gap-2 px-6 py-2.5 text-sm font-semibold text-white bg-[#15803D] rounded-lg hover:bg-[#166534] disabled:opacity-60"
                >
                  <Save className="w-4 h-4" />
                  <span>{submitting ? 'Submitting & Saving...' : 'Submit & Save Admission Form'}</span>
                  <SubmitFingerTap disabled={submitting} />
                </button>
              </div>
            </form>
          )}

          {!activeReceiptRecord && showPrintableAdmissionForm && (
            <div className="space-y-4 max-w-3xl mx-auto">
              <ProtectedDocumentFrame
                isApproved={false}
                isAdmin={isAdmin}
                approvalStatus="Pending"
                documentLabel="Admission Form (नामांकन प्रपत्र)"
                referenceText={admForm.studentName ? `${admForm.admissionNo} · ${admForm.studentName}` : admForm.admissionNo}
              >
                <div
                  ref={manualAdmFormRef}
                  className="print-only-area bg-white border-2 border-[#1C1917] rounded-xl p-6 sm:p-8 max-w-3xl mx-auto space-y-5"
                >
              <div className="flex items-center gap-4 border-b-2 border-[#1C1917] pb-4">
                <SchoolLogoEmblem
                  src={logoUrl}
                  alt={`${settings.schoolNameEn} Logo`}
                  variant="form"
                />
                <div className="flex-1 text-center space-y-1">
                  <p className="text-xs uppercase tracking-widest text-[#9A3412] font-semibold">
                    Government of Bihar · Department of Education
                  </p>
                  <h2 className="font-display text-xl font-bold text-[#1C1917]">
                    {settings.schoolNameEn}
                  </h2>
                  <p className="text-sm font-semibold text-[#1E3A8A]">{settings.schoolNameHi}</p>
                  <p className="text-xs font-bold uppercase tracking-wider text-[#1C1917]">
                    Official Admission Form (नामांकन आवेदन प्रपत्र) · Session {admForm.academicYear}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3 text-xs">
                <div className="border-b border-dashed border-[#D6CEBE] pb-1.5">
                  <span className="text-[#78716C]">Student Name: </span>
                  <span className="font-semibold text-[#1C1917]">
                    {admForm.studentName || '____________________________'}
                  </span>
                </div>
                <div className="border-b border-dashed border-[#D6CEBE] pb-1.5">
                  <span className="text-[#78716C]">Class &amp; Stream: </span>
                  <span className="font-semibold text-[#1C1917]">
                    {admForm.className} ({admForm.stream})
                  </span>
                </div>
                <div className="border-b border-dashed border-[#D6CEBE] pb-1.5">
                  <span className="text-[#78716C]">Father&apos;s Name: </span>
                  <span className="font-semibold text-[#1C1917]">
                    {admForm.fatherName || '____________________________'}
                  </span>
                </div>
                <div className="border-b border-dashed border-[#D6CEBE] pb-1.5">
                  <span className="text-[#78716C]">Mother&apos;s Name: </span>
                  <span className="font-semibold text-[#1C1917]">
                    {admForm.motherName || '____________________________'}
                  </span>
                </div>
                <div className="border-b border-dashed border-[#D6CEBE] pb-1.5">
                  <span className="text-[#78716C]">Date of Birth &amp; Gender: </span>
                  <span className="font-mono-tabular text-[#1C1917]">
                    {admForm.dob || 'DD/MM/YYYY'} · {admForm.gender}
                  </span>
                </div>
                <div className="border-b border-dashed border-[#D6CEBE] pb-1.5">
                  <span className="text-[#78716C]">Category / Blood Group: </span>
                  <span className="text-[#1C1917]">
                    {admForm.category} / {admForm.bloodGroup?.trim() || '—'}
                  </span>
                </div>
                <div className="border-b border-dashed border-[#D6CEBE] pb-1.5">
                  <span className="text-[#78716C]">Mobile Number: </span>
                  <span className="font-mono-tabular text-[#1C1917]">
                    {admForm.phone || '____________________'}
                  </span>
                </div>
                <div className="border-b border-dashed border-[#D6CEBE] pb-1.5">
                  <span className="text-[#78716C]">Alternate Mobile / Email: </span>
                  <span className="font-mono-tabular text-[#1C1917]">
                    {admForm.alternatePhone || '—'} {admForm.email ? `· ${admForm.email}` : ''}
                  </span>
                </div>
                <div className="border-b border-dashed border-[#D6CEBE] pb-1.5">
                  <span className="text-[#78716C]">APAAR / Aadhaar (Last 4): </span>
                  <span className="font-mono-tabular text-[#1C1917]">
                    {admForm.apaarId || '________'} / {admForm.aadharLast4 || '____'}
                  </span>
                </div>
                <div className="sm:col-span-2 border-b border-dashed border-[#D6CEBE] pb-1.5">
                  <span className="text-[#78716C]">Address: </span>
                  <span className="text-[#1C1917]">{admForm.address || settings.address}</span>
                </div>
              </div>

              <div className="flex flex-wrap items-start justify-between gap-4 pt-5 border-t border-[#E5E0D8] text-xs text-[#57534E]">
                <ClassTeacherSignBlock
                  settings={settings}
                  variant="form"
                  roleLabel="Class Teacher / Admission Incharge"
                />
                <DocumentQrBlock
                  payload={buildAdmissionFormQrPayload(admForm, settings, {
                    docTitle: 'VERIFIED BIHAR GOVT SCHOOL ADMISSION FORM',
                    approvalStatus: isAdmin ? 'Approved' : 'Pending',
                  })}
                  sizePx={68}
                  label="Scan · Verify"
                  alt={`QR Verification Code for Admission Form ${admForm.admissionNo}`}
                  borderColor="#1C1917"
                  accentColor="#1E3A8A"
                />
                <PrincipalSignStampBlock
                  settings={settings}
                  variant="form"
                  roleLabel="Issuing Authority · Pradhanaadhyapak (Principal)"
                  subLabel="Official Stamp & Signature"
                />
              </div>

              <DocumentQrInspector
                payload={buildAdmissionFormQrPayload(admForm, settings, {
                  docTitle: 'VERIFIED BIHAR GOVT SCHOOL ADMISSION FORM',
                  approvalStatus: isAdmin ? 'Approved' : 'Pending',
                })}
                title="Admission Form Verification QR Embedded (All Filled Form Details)"
              />
                </div>
              </ProtectedDocumentFrame>

              <div className="no-print flex justify-end pt-1">
                <DocumentExportButtons
                  locked={!isAdmin}
                  onDownloadJpg={() =>
                    onRequestDownload(
                      `Official Admission Form (JPG) — ${admForm.studentName || 'Manual'}`,
                      isAdmin,
                      () =>
                        downloadElementAsJpg(
                          manualAdmFormRef.current,
                          `admission-form-${admForm.admissionNo}-${admForm.studentName || 'manual'}`
                        ),
                      isAdmin ? 'Approved' : 'Pending'
                    )
                  }
                  onDownloadPdf={() =>
                    onRequestDownload(
                      `Official Admission Form (PDF) — ${admForm.studentName || 'Manual'}`,
                      isAdmin,
                      () =>
                        downloadElementAsPdf(
                          manualAdmFormRef.current,
                          `admission-form-${admForm.admissionNo}-${admForm.studentName || 'manual'}`
                        ),
                      isAdmin ? 'Approved' : 'Pending'
                    )
                  }
                  onPrint={() =>
                    onRequestDownload(
                      `Official Admission Form — ${admForm.studentName || 'Manual'}`,
                      isAdmin,
                      () => window.print(),
                      isAdmin ? 'Approved' : 'Pending'
                    )
                  }
                />
              </div>
            </div>
          )}

          {/* Admissions Registry Table (Admin Only for student data privacy) */}
          {isAdmin && (
          <div className="no-print bg-white border border-[#E5E0D8] rounded-xl p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-display text-lg font-bold text-[#1C1917]">
                Student Admission Register ({admissions.length})
              </h3>
              <span className="text-xs text-[#78716C]">
                Admin can Approve, Reject, or Delete Admission Forms &amp; Student I-Cards
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-[#E5E0D8] text-xs uppercase text-[#78716C]">
                    <th className="py-2.5 pr-4">Adm No</th>
                    <th className="py-2.5 pr-4">Student Name</th>
                    <th className="py-2.5 pr-4">Father&apos;s Name</th>
                    <th className="py-2.5 pr-4">Class</th>
                    <th className="py-2.5 pr-4">Status</th>
                    <th className="py-2.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5E0D8]">
                  {admissions.map((adm) => {
                    const st = resolveApprovalStatus(
                      adm.approvalStatus || adm.status,
                      adm.downloadApproved ?? adm.status === 'Approved'
                    );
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
                        <td className="py-3 pr-4">{renderStatusPill(st)}</td>
                        <td className="py-3 text-right space-x-2.5 whitespace-nowrap">
                          {isAdmin && (
                            <>
                              <button
                                type="button"
                                onClick={() => onSetAdmissionApproval(adm.id, 'Approved')}
                                className="inline-flex items-center gap-1 text-xs font-semibold text-[#15803D] hover:underline"
                              >
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                <span>Approve</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => onSetAdmissionApproval(adm.id, 'Rejected')}
                                className="inline-flex items-center gap-1 text-xs font-semibold text-[#B45309] hover:underline"
                              >
                                <Ban className="w-3.5 h-3.5" />
                                <span>Reject</span>
                              </button>
                            </>
                          )}
                          <button
                            type="button"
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
                              type="button"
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
          )}
        </div>
      )}

      {/* TAB 2: STUDENTS I-CARD */}
      {activeTab === 'student-id' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Controls */}
          <form
            autoComplete="off"
            onSubmit={(e) => {
              e.preventDefault();
              handleSaveStudentCardRequest();
            }}
            className="no-print lg:col-span-6 bg-white border border-[#E5E0D8] rounded-xl p-6 space-y-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-xl font-bold text-[#1C1917]">
                Student I-Card Generator (छात्र पहचान पत्र)
              </h2>
              {renderStatusPill(studentCardApprovalStatus)}
            </div>

            {activeAdmissionRecord && isAdmin && (
              <div className="flex flex-wrap items-center gap-2 p-2.5 rounded-lg bg-[#FBF9F5] border border-[#E5E0D8] text-xs">
                <span className="font-semibold text-[#57534E] mr-auto">Admin Decision:</span>
                <button
                  type="button"
                  onClick={() => onSetAdmissionApproval(activeAdmissionRecord.id, 'Approved')}
                  className="px-2.5 py-1 rounded font-semibold bg-[#F0FDF4] text-[#15803D] border border-[#BBF7D0] hover:bg-[#DCFCE7]"
                >
                  Approve
                </button>
                <button
                  type="button"
                  onClick={() => onSetAdmissionApproval(activeAdmissionRecord.id, 'Rejected')}
                  className="px-2.5 py-1 rounded font-semibold bg-[#FFFBEB] text-[#B45309] border border-[#FDE68A] hover:bg-[#FEF3C7]"
                >
                  Reject
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onDeleteAdmission(activeAdmissionRecord.id);
                    handleSelectAdmittedStudent('manual');
                  }}
                  className="px-2.5 py-1 rounded font-semibold bg-[#FEF2F2] text-[#B91C1C] border border-[#FECACA] hover:bg-[#FEE2E2]"
                >
                  Delete
                </button>
              </div>
            )}

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-xs font-semibold text-[#44403C]">
                  Load From Admitted Students OR Manual Entry
                </label>
                <button
                  type="button"
                  onClick={() => handleSelectAdmittedStudent('manual')}
                  className="text-xs font-semibold text-[#9A3412] hover:underline"
                >
                  Clear for Manual Name
                </button>
              </div>
              <select
                value={selectedStudentId}
                onChange={(e) => handleSelectAdmittedStudent(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-[#D6CEBE] rounded-lg bg-white"
              >
                <option value="manual">-- Manual Entry (नया छात्र नाम स्वयं लिखें) --</option>
                {selectableAdmissions.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.studentName} ({a.className} · {a.admissionNo})
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-[#E5E0D8]">
              <div>
                <label className="block text-xs font-semibold text-[#44403C] mb-1">
                  Student Name *
                </label>
                <input
                  type="text"
                  required
                  value={studentCard.studentName}
                  onChange={(e) => setStudentCard({ ...studentCard, studentName: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-[#D6CEBE] rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#44403C] mb-1">
                  Father&apos;s Name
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
                  inputMode="numeric"
                  maxLength={10}
                  value={studentCard.dob}
                  onChange={(e) =>
                    setStudentCard({
                      ...studentCard,
                      dob: formatDateInputDdMmYyyy(e.target.value, studentCard.dob),
                    })
                  }
                  placeholder="DD/MM/YYYY"
                  className="w-full px-3 py-2 text-sm border border-[#D6CEBE] rounded-lg font-mono-tabular"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#44403C] mb-1">
                  Blood Group
                </label>
                <BloodGroupField
                  value={studentCard.bloodGroup}
                  onChange={(next) => setStudentCard({ ...studentCard, bloodGroup: next })}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#44403C] mb-1">
                  Mobile Number *
                </label>
                <input
                  type="tel"
                  required
                  value={studentCard.phone}
                  onChange={(e) => setStudentCard({ ...studentCard, phone: e.target.value })}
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
                  value={studentCard.alternatePhone}
                  onChange={(e) =>
                    setStudentCard({ ...studentCard, alternatePhone: e.target.value })
                  }
                  placeholder="Optional 10-digit mobile"
                  className="w-full px-3 py-2 text-sm border border-[#D6CEBE] rounded-lg font-mono-tabular"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#44403C] mb-1">
                  Email ID (Optional)
                </label>
                <input
                  type="email"
                  value={studentCard.email}
                  onChange={(e) => setStudentCard({ ...studentCard, email: e.target.value })}
                  placeholder="Optional email ID"
                  className="w-full px-3 py-2 text-sm border border-[#D6CEBE] rounded-lg"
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
              {stuCardSuccess && (
                <div className="sm:col-span-2 px-3 py-2 rounded-lg bg-[#F0FDF4] border border-[#BBF7D0] text-xs font-semibold text-[#15803D] flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>{stuCardSuccess}</span>
                </div>
              )}
              {stuCardError && (
                <div className="sm:col-span-2 px-3 py-2 rounded-lg bg-[#FEF2F2] border border-[#FECACA] text-xs font-semibold text-[#B91C1C]">
                  {stuCardError}
                </div>
              )}
              <div className="sm:col-span-2 flex flex-wrap items-center justify-between gap-2 pt-2">
                <label className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-[#1C1917] bg-[#FBF9F5] border border-[#D6CEBE] rounded-lg cursor-pointer hover:bg-[#F2EDE4]">
                  <Upload className="w-4 h-4" />
                  <span>Change Photo</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => handlePhotoUpload(e, 'student-id')}
                    className="hidden"
                  />
                </label>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={savingStuCard}
                    onClick={handleSaveStudentCardRequest}
                    className="submit-finger-btn inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#15803D] rounded-lg hover:bg-[#166534] disabled:opacity-60"
                  >
                    <Save className="w-4 h-4" />
                    <span>
                      {savingStuCard
                        ? 'Saving...'
                        : isAdmin && activeAdmissionRecord
                        ? 'Update Student I-Card'
                        : 'Submit & Save Student I-Card'}
                    </span>
                    <SubmitFingerTap disabled={savingStuCard} />
                  </button>
                  <DocumentExportButtons
                    compact
                    locked={!isStudentCardApproved}
                    onDownloadJpg={() => handleDownloadStudentCard('jpg')}
                    onDownloadPdf={() => handleDownloadStudentCard('pdf')}
                    onPrint={() => handleDownloadStudentCard('print')}
                  />
                </div>
              </div>
            </div>
          </form>

          {/* Printable Student ID Card Preview */}
          <div className="lg:col-span-6 flex justify-center">
            <ProtectedDocumentFrame
              isApproved={isStudentCardApproved}
              isAdmin={isAdmin}
              approvalStatus={studentCardApprovalStatus}
              documentLabel="Student I-Card (छात्र पहचान-पत्र)"
              referenceText={
                studentCard.studentName
                  ? `${studentCard.admissionNo} · ${studentCard.studentName}`
                  : undefined
              }
              className="w-full max-w-[440px]"
            >
              <StudentIdentityCard
                student={studentCard}
                settings={settings}
                logoUrl={logoUrl}
                cardRef={studentCardRef}
                approvalStatus={studentCardApprovalStatus}
                showQrInspector
              />
            </ProtectedDocumentFrame>
          </div>
        </div>
      )}

      {/* TAB 3: STAFF I-CARD (FRONT WITH QR + BACK WITH DETAILS & BARCODE) */}
      {activeTab === 'staff-id' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-8 items-start">
          <form
            autoComplete="off"
            onSubmit={(e) => {
              e.preventDefault();
              handleSaveStaffCardRequest();
            }}
            className="no-print xl:col-span-5 bg-white border border-[#E5E0D8] rounded-xl p-6 space-y-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-xl font-bold text-[#1C1917]">
                Staff I-Card Generator (शिक्षक / कर्मी पहचान पत्र)
              </h2>
              {renderStatusPill(staffCardApprovalStatus)}
            </div>

            {activeStaffRecord && isAdmin && (
              <div className="flex flex-wrap items-center gap-2 p-2.5 rounded-lg bg-[#FBF9F5] border border-[#E5E0D8] text-xs">
                <span className="font-semibold text-[#57534E] mr-auto">Admin Decision:</span>
                <button
                  type="button"
                  onClick={() => onSetStaffApproval(activeStaffRecord.id, 'Approved')}
                  className="px-2.5 py-1 rounded font-semibold bg-[#F0FDF4] text-[#15803D] border border-[#BBF7D0] hover:bg-[#DCFCE7]"
                >
                  Approve
                </button>
                <button
                  type="button"
                  onClick={() => onSetStaffApproval(activeStaffRecord.id, 'Rejected')}
                  className="px-2.5 py-1 rounded font-semibold bg-[#FFFBEB] text-[#B45309] border border-[#FDE68A] hover:bg-[#FEF3C7]"
                >
                  Reject
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onDeleteStaff(activeStaffRecord.id);
                    handleSelectStaffForCard('manual');
                  }}
                  className="px-2.5 py-1 rounded font-semibold bg-[#FEF2F2] text-[#B91C1C] border border-[#FECACA] hover:bg-[#FEE2E2]"
                >
                  Delete
                </button>
              </div>
            )}

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-xs font-semibold text-[#44403C]">
                  Load From Registered School Staff OR Manual Entry
                </label>
                <button
                  type="button"
                  onClick={() => handleSelectStaffForCard('manual')}
                  className="text-xs font-semibold text-[#9A3412] hover:underline"
                >
                  Clear for Manual Name
                </button>
              </div>
              <select
                value={selectedStaffId}
                onChange={(e) => handleSelectStaffForCard(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-[#D6CEBE] rounded-lg bg-white"
              >
                <option value="manual">-- Manual Entry (नया स्टाफ नाम स्वयं लिखें) --</option>
                {selectableNonPrincipalStaff.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.designation})
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-[#E5E0D8]">
              <div>
                <label className="block text-xs font-semibold text-[#44403C] mb-1">
                  Staff Full Name *
                </label>
                <input
                  type="text"
                  required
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
                  Designation &amp; Category (BPSC TRE / NIYOJIT / EXCLUSIVE / REGULAR)
                </label>
                <StaffDesignationField
                  value={staffCard.designation}
                  onChange={(next) => setStaffCard({ ...staffCard, designation: next })}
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
                  Employee ID (Also in Barcode)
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
                  PRAN Number *
                </label>
                <input
                  type="text"
                  required
                  value={staffCard.pranNumber}
                  onChange={(e) => setStaffCard({ ...staffCard, pranNumber: e.target.value })}
                  placeholder="e.g. 110098451201"
                  className="w-full px-3 py-2 text-sm border border-[#D6CEBE] rounded-lg font-mono-tabular"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#44403C] mb-1">
                  Date of Joining (DD/MM/YYYY) *
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={10}
                  required
                  value={staffCard.dateOfJoining}
                  onChange={(e) => {
                    const val = formatDateInputDdMmYyyy(e.target.value, staffCard.dateOfJoining);
                    setStaffCard({
                      ...staffCard,
                      dateOfJoining: val,
                      joiningYear: extractYearFromDdMmYyyy(val, staffCard.joiningYear),
                    });
                  }}
                  placeholder="DD/MM/YYYY"
                  className="w-full px-3 py-2 text-sm border border-[#D6CEBE] rounded-lg font-mono-tabular"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#44403C] mb-1">
                  Date of Birth (DD/MM/YYYY)
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={10}
                  value={staffCard.dob}
                  onChange={(e) =>
                    setStaffCard({
                      ...staffCard,
                      dob: formatDateInputDdMmYyyy(e.target.value, staffCard.dob),
                    })
                  }
                  placeholder="DD/MM/YYYY (Optional)"
                  className="w-full px-3 py-2 text-sm border border-[#D6CEBE] rounded-lg font-mono-tabular"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#44403C] mb-1">
                  Cadre Type (Manual / Select)
                </label>
                <CadreTypeField
                  value={staffCard.teacherType}
                  onChange={(next) => setStaffCard({ ...staffCard, teacherType: next })}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#44403C] mb-1">
                  Blood Group
                </label>
                <BloodGroupField
                  value={staffCard.bloodGroup}
                  onChange={(next) => setStaffCard({ ...staffCard, bloodGroup: next })}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#44403C] mb-1">
                  कक्षाध्यापक (Class Teacher · Optional)
                </label>
                <select
                  aria-label="कक्षाध्यापक (Class Teacher)"
                  value={staffCard.assignedClass}
                  onChange={(e) => setStaffCard({ ...staffCard, assignedClass: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-[#15803D] rounded-lg bg-[#F0FDF4] font-semibold text-[#166534]"
                >
                  <option value="">Not Assigned (कक्षाध्यापक नहीं)</option>
                  {CLASS_TEACHER_CLASS_OPTIONS.map((cls) => (
                    <option key={cls} value={cls}>
                      कक्षाध्यापक (Class Teacher): {cls}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#44403C] mb-1">
                  Mobile Number *
                </label>
                <input
                  type="tel"
                  required
                  value={staffCard.mobile}
                  onChange={(e) => setStaffCard({ ...staffCard, mobile: e.target.value })}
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
                  value={staffCard.alternateMobile}
                  onChange={(e) =>
                    setStaffCard({ ...staffCard, alternateMobile: e.target.value })
                  }
                  placeholder="Optional 10-digit mobile"
                  className="w-full px-3 py-2 text-sm border border-[#D6CEBE] rounded-lg font-mono-tabular"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#44403C] mb-1">
                  Staff Email ID (Optional · Back Side)
                </label>
                <input
                  type="email"
                  value={staffCard.email}
                  onChange={(e) => setStaffCard({ ...staffCard, email: e.target.value })}
                  placeholder="Optional email ID"
                  className="w-full px-3 py-2 text-sm border border-[#D6CEBE] rounded-lg font-mono-tabular"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-[#44403C] mb-1">
                  Correspondence Address (Back Side)
                </label>
                <input
                  type="text"
                  value={staffCard.correspondenceAddress}
                  onChange={(e) =>
                    setStaffCard({ ...staffCard, correspondenceAddress: e.target.value })
                  }
                  placeholder="At & PO - Gangauli, Block - Simri, Buxar, Bihar"
                  className="w-full px-3 py-2 text-sm border border-[#D6CEBE] rounded-lg"
                />
              </div>
              <div className="sm:col-span-2 p-2.5 rounded-lg bg-[#EFF6FF] border border-[#BFDBFE] text-[11px] text-[#1E3A8A]">
                <span className="font-bold">Employer Address (Fixed on Back Side): </span>
                <span className="text-[#1C1917]">{EMPLOYER_DEO_ADDRESS}</span>
              </div>

              {staffCardSuccess && (
                <div className="sm:col-span-2 px-3 py-2 rounded-lg bg-[#F0FDF4] border border-[#BBF7D0] text-xs font-semibold text-[#15803D] flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>{staffCardSuccess}</span>
                </div>
              )}

              {staffCardError && (
                <div className="sm:col-span-2 px-3 py-2 rounded-lg bg-[#FEF2F2] border border-[#FECACA] text-xs font-semibold text-[#B91C1C]">
                  {staffCardError}
                </div>
              )}

              <div className="sm:col-span-2 flex flex-wrap items-center justify-between gap-2 pt-2">
                <label className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-[#1C1917] bg-[#FBF9F5] border border-[#D6CEBE] rounded-lg cursor-pointer hover:bg-[#F2EDE4]">
                  <Upload className="w-4 h-4" />
                  <span>Change Photo</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => handlePhotoUpload(e, 'staff-id')}
                    className="hidden"
                  />
                </label>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={savingStaffCard}
                    onClick={handleSaveStaffCardRequest}
                    className="submit-finger-btn inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#15803D] rounded-lg hover:bg-[#166534] disabled:opacity-60"
                  >
                    <Save className="w-4 h-4" />
                    <span>
                      {savingStaffCard
                        ? 'Saving...'
                        : isAdmin && activeStaffRecord
                        ? 'Update Staff I-Card'
                        : 'Submit & Save Staff I-Card'}
                    </span>
                    <SubmitFingerTap disabled={savingStaffCard} />
                  </button>
                  <DocumentExportButtons
                    compact
                    primaryTone="terracotta"
                    locked={!isStaffCardApproved}
                    onDownloadJpg={() => handleDownloadStaffCard('jpg')}
                    onDownloadPdf={() => handleDownloadStaffCard('pdf')}
                    onPrint={() => handleDownloadStaffCard('print')}
                  />
                </div>
              </div>
            </div>
          </form>

          {/* Printable Staff Front + Back ID Card Preview */}
          <div className="xl:col-span-7">
            <ProtectedDocumentFrame
              isApproved={isStaffCardApproved}
              isAdmin={isAdmin}
              approvalStatus={staffCardApprovalStatus}
              documentLabel="Staff I-Card (स्टाफ पहचान-पत्र)"
              referenceText={staffCard.name ? `${staffCard.staffCode} · ${staffCard.name}` : undefined}
            >
              <StaffIdentityCardPair
                card={staffCard}
                settings={settings}
                logoUrl={logoUrl}
                isApproved={isStaffCardApproved}
                cardPairRef={staffCardPairRef}
              />
            </ProtectedDocumentFrame>
          </div>
        </div>
      )}

      {/* TAB 4: PRINCIPAL REGISTRATION & I-CARD (ISSUING AUTHORITY: TRILOKI NATH PANDEY) */}
      {activeTab === 'principal-id' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-8 items-start">
          <form
            autoComplete="off"
            onSubmit={(e) => {
              e.preventDefault();
              handleSavePrincipalCardRequest();
            }}
            className="no-print xl:col-span-5 bg-white border border-[#E5E0D8] rounded-xl p-6 space-y-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-xl font-bold text-[#1C1917]">
                  Principal Registration &amp; I-Card (प्रधानाध्यापक पंजीकरण व I-Card)
                </h2>
                <p className="text-xs text-[#57534E] mt-0.5">
                  Dedicated Principal Registration &amp; Official Identity Card issued by Block
                  Education Officer (BEO), Simri (Buxar)
                </p>
              </div>
              {renderStatusPill(principalCardApprovalStatus)}
            </div>

            {activePrincipalRecord && isAdmin && (
              <div className="flex flex-wrap items-center gap-2 p-2.5 rounded-lg bg-[#FBF9F5] border border-[#E5E0D8] text-xs">
                <span className="font-semibold text-[#57534E] mr-auto">Admin Decision:</span>
                <button
                  type="button"
                  onClick={() => onSetStaffApproval(activePrincipalRecord.id, 'Approved')}
                  className="px-2.5 py-1 rounded font-semibold bg-[#F0FDF4] text-[#15803D] border border-[#BBF7D0] hover:bg-[#DCFCE7]"
                >
                  Approve
                </button>
                <button
                  type="button"
                  onClick={() => onSetStaffApproval(activePrincipalRecord.id, 'Rejected')}
                  className="px-2.5 py-1 rounded font-semibold bg-[#FFFBEB] text-[#B45309] border border-[#FDE68A] hover:bg-[#FEF3C7]"
                >
                  Reject
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onDeleteStaff(activePrincipalRecord.id);
                    handleSelectPrincipalForCard('manual');
                  }}
                  className="px-2.5 py-1 rounded font-semibold bg-[#FEF2F2] text-[#B91C1C] border border-[#FECACA] hover:bg-[#FEE2E2]"
                >
                  Delete
                </button>
              </div>
            )}

            {/* Issuing Authority Verification Banner */}
            <div className="p-3 rounded-lg bg-[#FBF9F5] border border-[#D6CEBE] flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[10px] font-bold uppercase tracking-wider text-[#9A3412]">
                  {DEFAULT_BEO_ISSUING_AUTHORITY_ROLE}
                </p>
                <p className="text-sm font-bold text-[#1C1917] mt-0.5">
                  {DEFAULT_BEO_ISSUING_AUTHORITY_NAME}
                </p>
                <p className="text-[11px] text-[#57534E]">
                  प्रखण्ड शिक्षा पदाधिकारी, सिमरी (बक्सर) — Official Issuing Stamp &amp; Signature
                </p>
              </div>
              <div className="shrink-0 bg-white border border-[#E5E0D8] rounded-md px-2 py-1">
                <InkDarkenImg
                  src={DEFAULT_BEO_STAMP_SIGNATURE_URL}
                  mode="combined"
                  alt="BEO Simri Buxar Official Stamp & Signature"
                  className="h-12 w-auto"
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-xs font-semibold text-[#44403C]">
                  Load Registered Principal OR New Registration
                </label>
                <button
                  type="button"
                  onClick={() => handleSelectPrincipalForCard('manual')}
                  className="text-xs font-semibold text-[#9A3412] hover:underline"
                >
                  New Principal Registration
                </button>
              </div>
              <select
                value={selectedPrincipalId}
                onChange={(e) => handleSelectPrincipalForCard(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-[#D6CEBE] rounded-lg bg-white"
              >
                <option value="manual">
                  -- New Principal Registration (नया प्रधानाध्यापक पंजीकरण) --
                </option>
                {selectablePrincipals.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.designation})
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-[#E5E0D8]">
              <div>
                <label className="block text-xs font-semibold text-[#44403C] mb-1">
                  Principal Full Name *
                </label>
                <input
                  type="text"
                  required
                  value={principalCard.name}
                  onChange={(e) => setPrincipalCard({ ...principalCard, name: e.target.value })}
                  placeholder="Enter Principal Full Name"
                  className="w-full px-3 py-2 text-sm border border-[#D6CEBE] rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#44403C] mb-1">
                  Hindi Name (हिन्दी नाम)
                </label>
                <input
                  type="text"
                  value={principalCard.nameHi}
                  onChange={(e) => setPrincipalCard({ ...principalCard, nameHi: e.target.value })}
                  placeholder="प्रधानाध्यापक का हिन्दी नाम"
                  className="w-full px-3 py-2 text-sm border border-[#D6CEBE] rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#44403C] mb-1">
                  Designation (with BPSC)
                </label>
                <input
                  type="text"
                  value={principalCard.designation}
                  onChange={(e) =>
                    setPrincipalCard({ ...principalCard, designation: e.target.value })
                  }
                  placeholder="Principal (BPSC)"
                  className="w-full px-3 py-2 text-sm border border-[#D6CEBE] rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#44403C] mb-1">
                  Subject / Department
                </label>
                <input
                  type="text"
                  value={principalCard.subject}
                  onChange={(e) =>
                    setPrincipalCard({ ...principalCard, subject: e.target.value })
                  }
                  className="w-full px-3 py-2 text-sm border border-[#D6CEBE] rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#44403C] mb-1">
                  Employee / Principal ID (Barcode)
                </label>
                <input
                  type="text"
                  value={principalCard.staffCode}
                  onChange={(e) =>
                    setPrincipalCard({ ...principalCard, staffCode: e.target.value })
                  }
                  className="w-full px-3 py-2 text-sm border border-[#D6CEBE] rounded-lg font-mono-tabular"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#44403C] mb-1">
                  PRAN Number *
                </label>
                <input
                  type="text"
                  required
                  value={principalCard.pranNumber}
                  onChange={(e) =>
                    setPrincipalCard({ ...principalCard, pranNumber: e.target.value })
                  }
                  placeholder="e.g. 110045829301"
                  className="w-full px-3 py-2 text-sm border border-[#D6CEBE] rounded-lg font-mono-tabular"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#44403C] mb-1">
                  Date of Joining (DD/MM/YYYY) *
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={10}
                  required
                  value={principalCard.dateOfJoining}
                  onChange={(e) => {
                    const val = formatDateInputDdMmYyyy(
                      e.target.value,
                      principalCard.dateOfJoining
                    );
                    setPrincipalCard({
                      ...principalCard,
                      dateOfJoining: val,
                      joiningYear: extractYearFromDdMmYyyy(val, principalCard.joiningYear),
                    });
                  }}
                  placeholder="DD/MM/YYYY"
                  className="w-full px-3 py-2 text-sm border border-[#D6CEBE] rounded-lg font-mono-tabular"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#44403C] mb-1">
                  Date of Birth (DD/MM/YYYY)
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={10}
                  value={principalCard.dob}
                  onChange={(e) =>
                    setPrincipalCard({
                      ...principalCard,
                      dob: formatDateInputDdMmYyyy(e.target.value, principalCard.dob),
                    })
                  }
                  placeholder="DD/MM/YYYY (Optional)"
                  className="w-full px-3 py-2 text-sm border border-[#D6CEBE] rounded-lg font-mono-tabular"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#44403C] mb-1">
                  Cadre Type
                </label>
                <CadreTypeField
                  value={principalCard.teacherType || 'District'}
                  onChange={(next) => setPrincipalCard({ ...principalCard, teacherType: next })}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#44403C] mb-1">
                  Blood Group
                </label>
                <BloodGroupField
                  value={principalCard.bloodGroup}
                  onChange={(next) => setPrincipalCard({ ...principalCard, bloodGroup: next })}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#44403C] mb-1">
                  Mobile Number *
                </label>
                <input
                  type="tel"
                  required
                  value={principalCard.mobile}
                  onChange={(e) => setPrincipalCard({ ...principalCard, mobile: e.target.value })}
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
                  value={principalCard.alternateMobile}
                  onChange={(e) =>
                    setPrincipalCard({ ...principalCard, alternateMobile: e.target.value })
                  }
                  placeholder="Optional 10-digit mobile"
                  className="w-full px-3 py-2 text-sm border border-[#D6CEBE] rounded-lg font-mono-tabular"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-[#44403C] mb-1">
                  Principal Email ID (Optional · Back Side)
                </label>
                <input
                  type="email"
                  value={principalCard.email}
                  onChange={(e) => setPrincipalCard({ ...principalCard, email: e.target.value })}
                  placeholder="Optional email ID"
                  className="w-full px-3 py-2 text-sm border border-[#D6CEBE] rounded-lg font-mono-tabular"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-[#44403C] mb-1">
                  Correspondence Address (Back Side)
                </label>
                <input
                  type="text"
                  value={principalCard.correspondenceAddress}
                  onChange={(e) =>
                    setPrincipalCard({
                      ...principalCard,
                      correspondenceAddress: e.target.value,
                    })
                  }
                  placeholder="At & PO - Gangauli, Block - Simri, Buxar, Bihar"
                  className="w-full px-3 py-2 text-sm border border-[#D6CEBE] rounded-lg"
                />
              </div>
              <div className="sm:col-span-2 p-2.5 rounded-lg bg-[#EFF6FF] border border-[#BFDBFE] text-[11px] text-[#1E3A8A]">
                <span className="font-bold">Employer Address (Fixed on Back Side): </span>
                <span className="text-[#1C1917]">{EMPLOYER_DEO_ADDRESS}</span>
              </div>

              {principalCardSuccess && (
                <div className="sm:col-span-2 px-3 py-2 rounded-lg bg-[#F0FDF4] border border-[#BBF7D0] text-xs font-semibold text-[#15803D] flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>{principalCardSuccess}</span>
                </div>
              )}

              {principalCardError && (
                <div className="sm:col-span-2 px-3 py-2 rounded-lg bg-[#FEF2F2] border border-[#FECACA] text-xs font-semibold text-[#B91C1C]">
                  {principalCardError}
                </div>
              )}

              <div className="sm:col-span-2 flex flex-wrap items-center justify-between gap-2 pt-2">
                <label className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-[#1C1917] bg-[#FBF9F5] border border-[#D6CEBE] rounded-lg cursor-pointer hover:bg-[#F2EDE4]">
                  <Upload className="w-4 h-4" />
                  <span>Upload Principal Photo</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => handlePhotoUpload(e, 'principal-id')}
                    className="hidden"
                  />
                </label>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={savingPrincipalCard}
                    onClick={handleSavePrincipalCardRequest}
                    className="submit-finger-btn inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#15803D] rounded-lg hover:bg-[#166534] disabled:opacity-60"
                  >
                    <Save className="w-4 h-4" />
                    <span>
                      {savingPrincipalCard
                        ? 'Saving...'
                        : isAdmin && activePrincipalRecord
                        ? 'Update Principal I-Card'
                        : 'Register Principal & Save I-Card'}
                    </span>
                    <SubmitFingerTap disabled={savingPrincipalCard} />
                  </button>
                  <DocumentExportButtons
                    compact
                    primaryTone="terracotta"
                    locked={!isPrincipalCardApproved}
                    onDownloadJpg={() => handleDownloadPrincipalCard('jpg')}
                    onDownloadPdf={() => handleDownloadPrincipalCard('pdf')}
                    onPrint={() => handleDownloadPrincipalCard('print')}
                  />
                </div>
              </div>
            </div>
          </form>

          {/* Printable Principal Front + Back ID Card Preview */}
          <div className="xl:col-span-7">
            <ProtectedDocumentFrame
              isApproved={isPrincipalCardApproved}
              isAdmin={isAdmin}
              approvalStatus={principalCardApprovalStatus}
              documentLabel="Principal I-Card (प्राचार्य पहचान-पत्र)"
              referenceText={
                principalCard.name ? `${principalCard.staffCode} · ${principalCard.name}` : undefined
              }
            >
              <StaffIdentityCardPair
                card={principalCard}
                settings={settings}
                logoUrl={logoUrl}
                isApproved={isPrincipalCardApproved}
                isPrincipalCard
                cardPairRef={principalCardPairRef}
              />
            </ProtectedDocumentFrame>
          </div>
        </div>
      )}
    </div>
  );
};

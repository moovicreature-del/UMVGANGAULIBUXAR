import React, { useState } from 'react';
import { CheckCircle2, Save, Upload, X } from 'lucide-react';
import { AdmissionRecord, ApprovalStatus, StaffMember, TeacherType } from '../types';
import {
  BloodGroupField,
  CadreTypeField,
  StaffDesignationField,
} from './BloodGroupAndCadreFields';
import { compressImageFile } from '../utils/imageCompress';
import {
  extractYearFromDdMmYyyy,
  formatAnyDateToDdMmYyyy,
  formatDateInputDdMmYyyy,
  formatIsoToDdMmYyyyIfPresent,
  isValidDateDdMmYyyy,
  isValidMobile10,
  isValidOptionalEmail,
  isValidOptionalMobile,
} from '../utils/formValidation';
import { SCHOOL_IMAGES } from '../data/vidyalayaData2';
import { SubmitFingerTap } from './SubmitFingerTap';

const CLASS_OPTIONS = [
  'Class 6',
  'Class 7',
  'Class 8',
  'Class 9',
  'Class 10',
  'Class 11',
  'Class 12',
];

const STREAM_OPTIONS = ['General', 'Science', 'Arts', 'Commerce'];

export type AdminIcardQuickEditTarget =
  | { kind: 'student'; record: AdmissionRecord }
  | { kind: 'staff'; record: StaffMember };

interface AdminIcardQuickEditModalProps {
  target: AdminIcardQuickEditTarget;
  schoolAddress: string;
  onClose: () => void;
  onSaveStudent: (updated: AdmissionRecord) => Promise<unknown>;
  onSaveStaff: (updated: StaffMember) => Promise<unknown>;
  onNotifySuccess: (msg: string) => void;
}

export const AdminIcardQuickEditModal: React.FC<AdminIcardQuickEditModalProps> = ({
  target,
  schoolAddress,
  onClose,
  onSaveStudent,
  onSaveStaff,
  onNotifySuccess,
}) => {
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  // Student draft
  const [stuDraft, setStuDraft] = useState(() => {
    const r = target.kind === 'student' ? target.record : null;
    return {
      admissionNo: r?.admissionNo || '',
      studentName: r?.studentName || '',
      fatherName: r?.fatherName || '',
      motherName: r?.motherName || '',
      dob: formatIsoToDdMmYyyyIfPresent(r?.dob),
      gender: (r?.gender || 'Male') as AdmissionRecord['gender'],
      className: r?.className || 'Class 10',
      stream: r?.stream || 'General',
      rollNo: r?.rollNo || '',
      category: (r?.category || 'OBC') as AdmissionRecord['category'],
      phone: r?.phone || '',
      alternatePhone: r?.alternatePhone || '',
      email: r?.email || '',
      bloodGroup: r?.bloodGroup || '',
      address: r?.address || schoolAddress,
      academicYear: r?.academicYear || '2026-27',
      photoDataUrl: r?.photoDataUrl || '',
    };
  });

  // Staff / Principal draft
  const [stfDraft, setStfDraft] = useState(() => {
    const s = target.kind === 'staff' ? target.record : null;
    const isPrincipal =
      s?.id === 'staff-1' ||
      s?.id === 'staff-1797426061360-9qe79' ||
      s?.teacherType?.trim().toLowerCase() === 'principal' ||
      s?.designation?.trim().toLowerCase().includes('principal') ||
      s?.designation?.trim().toLowerCase().includes('pradhanaadhyapak');
    const initialCadre: TeacherType =
      !s?.teacherType || s.teacherType.trim().toLowerCase() === 'principal'
        ? 'District'
        : s.teacherType;
    return {
      staffCode: s?.staffCode || '',
      name: s?.name || '',
      nameHi: s?.nameHi || '',
      designation:
        s?.designation ||
        (isPrincipal ? 'Principal (BPSC)' : 'TGT (BPSC TRE 1)'),
      subject: s?.subject || '',
      qualification: s?.qualification || '',
      teacherType: initialCadre,
      joiningYear: s?.joiningYear || '2026',
      dateOfJoining: s ? formatAnyDateToDdMmYyyy(s.dateOfJoining, s.joiningYear || '2026') : '',
      dob: formatIsoToDdMmYyyyIfPresent(s?.dob),
      pranNumber: s?.pranNumber || '',
      mobileForIdCard: s?.mobileForIdCard || '',
      alternateMobile: s?.alternateMobile || '',
      bloodGroup: s?.bloodGroup || '',
      email: s?.email || '',
      correspondenceAddress: s?.correspondenceAddress || schoolAddress,
      photoDataUrl: s?.photoDataUrl || '',
      assignedClass: s?.isClassTeacher && s.assignedClass ? s.assignedClass : '',
    };
  });

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const input = e.currentTarget;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    try {
      const url = await compressImageFile(file, 380, 380, 0.8);
      if (target.kind === 'student') {
        setStuDraft((p) => ({ ...p, photoDataUrl: url }));
      } else {
        setStfDraft((p) => ({ ...p, photoDataUrl: url }));
      }
      setErrorMsg('');
    } catch {
      setErrorMsg('Unable to process selected photo.');
    }
  };

  const handleSave = async (approveOnSave: boolean) => {
    setErrorMsg('');
    if (target.kind === 'student') {
      if (!stuDraft.studentName.trim() || !stuDraft.fatherName.trim()) {
        setErrorMsg("Student Name and Father's Name are required.");
        return;
      }
      if (!isValidMobile10(stuDraft.phone)) {
        setErrorMsg('Please enter a valid 10-digit mandatory Mobile Number.');
        return;
      }
      if (!isValidOptionalMobile(stuDraft.alternatePhone)) {
        setErrorMsg('Alternate Mobile Number must be 10 digits (or leave blank).');
        return;
      }
      if (!isValidOptionalEmail(stuDraft.email)) {
        setErrorMsg('Please enter a valid Email ID (or leave blank).');
        return;
      }

      const orig = target.record;
      const existingStatus: ApprovalStatus =
        orig.approvalStatus === 'Approved' || orig.status === 'Approved'
          ? 'Approved'
          : orig.approvalStatus === 'Rejected' || orig.status === 'Rejected'
          ? 'Rejected'
          : 'Pending';
      const nextStatus: ApprovalStatus = approveOnSave ? 'Approved' : existingStatus;

      setSaving(true);
      try {
        await onSaveStudent({
          ...orig,
          admissionNo: stuDraft.admissionNo.trim() || orig.admissionNo,
          studentName: stuDraft.studentName.trim(),
          fatherName: stuDraft.fatherName.trim(),
          motherName: stuDraft.motherName.trim() || orig.motherName || 'Guardian',
          dob: stuDraft.dob.trim() || orig.dob || '2010-01-01',
          gender: stuDraft.gender,
          className: stuDraft.className,
          stream: stuDraft.stream.trim() || 'General',
          rollNo: stuDraft.rollNo.trim(),
          category: stuDraft.category,
          phone: stuDraft.phone.trim(),
          alternatePhone: stuDraft.alternatePhone.trim(),
          email: stuDraft.email.trim(),
          bloodGroup: stuDraft.bloodGroup.trim(),
          address: stuDraft.address.trim() || orig.address || schoolAddress,
          academicYear: stuDraft.academicYear.trim() || orig.academicYear || '2026-27',
          photoDataUrl: stuDraft.photoDataUrl || orig.photoDataUrl || SCHOOL_IMAGES.classroom,
          status: nextStatus,
          approvalStatus: nextStatus,
          downloadApproved: nextStatus === 'Approved',
        });
        onNotifySuccess(
          approveOnSave
            ? `Saved & Approved Student I-Card: ${stuDraft.studentName.trim()}`
            : `Updated Student I-Card Details: ${stuDraft.studentName.trim()}`
        );
        onClose();
      } catch {
        setErrorMsg('Could not save Student I-Card details. Please try again.');
      } finally {
        setSaving(false);
      }
      return;
    }

    // Staff / Principal save
    if (!stfDraft.name.trim() || !stfDraft.designation.trim()) {
      setErrorMsg('Full Name and Designation are required.');
      return;
    }
    if (!stfDraft.pranNumber.trim() || stfDraft.pranNumber.trim().length < 4) {
      setErrorMsg('Mandatory PRAN Number is required.');
      return;
    }
    if (!isValidDateDdMmYyyy(stfDraft.dateOfJoining)) {
      setErrorMsg('Date of Joining must be in mandatory DD/MM/YYYY format.');
      return;
    }
    if (!isValidMobile10(stfDraft.mobileForIdCard)) {
      setErrorMsg('Please enter a valid 10-digit mandatory Mobile Number.');
      return;
    }
    if (!isValidOptionalMobile(stfDraft.alternateMobile)) {
      setErrorMsg('Alternate Mobile Number must be 10 digits (or leave blank).');
      return;
    }
    if (!isValidOptionalEmail(stfDraft.email)) {
      setErrorMsg('Please enter a valid Email ID (or leave blank).');
      return;
    }

    const orig = target.record;
    const existingStatus: ApprovalStatus =
      orig.approvalStatus === 'Approved' || (orig.downloadApproved ?? true)
        ? 'Approved'
        : orig.approvalStatus === 'Rejected'
        ? 'Rejected'
        : 'Pending';
    const nextStatus: ApprovalStatus = approveOnSave ? 'Approved' : existingStatus;
    const cleanYear = extractYearFromDdMmYyyy(
      stfDraft.dateOfJoining,
      stfDraft.joiningYear || orig.joiningYear || '2026'
    );
    const cleanAssignedCls = stfDraft.assignedClass.trim();

    setSaving(true);
    try {
      await onSaveStaff({
        ...orig,
        staffCode: stfDraft.staffCode.trim() || orig.staffCode,
        name: stfDraft.name.trim(),
        nameHi: stfDraft.nameHi.trim(),
        designation: stfDraft.designation.trim(),
        subject: stfDraft.subject.trim() || 'General',
        qualification: stfDraft.qualification.trim(),
        teacherType: (stfDraft.teacherType || 'District').trim() || 'District',
        joiningYear: cleanYear,
        dateOfJoining: stfDraft.dateOfJoining.trim(),
        dob: stfDraft.dob.trim(),
        pranNumber: stfDraft.pranNumber.trim(),
        mobileForIdCard: stfDraft.mobileForIdCard.trim(),
        alternateMobile: stfDraft.alternateMobile.trim(),
        bloodGroup: stfDraft.bloodGroup.trim(),
        email: stfDraft.email.trim(),
        correspondenceAddress:
          stfDraft.correspondenceAddress.trim() || orig.correspondenceAddress || schoolAddress,
        photoDataUrl: stfDraft.photoDataUrl || orig.photoDataUrl || SCHOOL_IMAGES.teacherMale,
        isClassTeacher: Boolean(cleanAssignedCls),
        assignedClass: cleanAssignedCls,
        approvalStatus: nextStatus,
        downloadApproved: nextStatus === 'Approved',
      });
      onNotifySuccess(
        approveOnSave
          ? `Saved & Approved I-Card: ${stfDraft.name.trim()}`
          : `Updated I-Card Details: ${stfDraft.name.trim()}`
      );
      onClose();
    } catch {
      setErrorMsg('Could not save I-Card details. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const isStaffPrincipal =
    target.kind === 'staff' &&
    (target.record.id === 'staff-1' ||
      target.record.id === 'staff-1797426061360-9qe79' ||
      stfDraft.designation.toLowerCase().includes('principal') ||
      stfDraft.designation.toLowerCase().includes('pradhanaadhyapak'));

  return (
    <div className="fixed inset-0 z-[70] bg-black/60 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4">
      <div className="bg-white border border-[#D6CEBE] rounded-2xl max-w-3xl w-full max-h-[90vh] flex flex-col overflow-hidden shadow-2xl">
        <div className="px-5 py-3.5 border-b border-[#E5E0D8] bg-[#FBF9F5] flex items-center justify-between gap-3">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-wider text-[#9A3412]">
              Admin I-Card Editor · आई-कार्ड विवरण संपादन
            </p>
            <h3 className="font-display text-lg font-bold text-[#1C1917]">
              {target.kind === 'student'
                ? `Edit Student I-Card — ${target.record.studentName}`
                : isStaffPrincipal
                ? `Edit Principal I-Card — ${target.record.name}`
                : `Edit Staff I-Card — ${target.record.name}`}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close I-Card Editor"
            className="p-1.5 rounded-lg hover:bg-[#F2EDE4] text-[#1C1917]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form
          autoComplete="off"
          onSubmit={(e) => {
            e.preventDefault();
            void handleSave(false);
          }}
          className="flex-1 overflow-y-auto p-5 space-y-4 text-xs"
        >
          {errorMsg && (
            <div className="px-3 py-2 rounded-lg bg-[#FEF2F2] border border-[#FECACA] text-xs font-semibold text-[#B91C1C]">
              {errorMsg}
            </div>
          )}

          {target.kind === 'student' ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              <div>
                <label className="block font-semibold text-[#44403C] mb-1">Student Name *</label>
                <input
                  type="text"
                  required
                  value={stuDraft.studentName}
                  onChange={(e) => setStuDraft({ ...stuDraft, studentName: e.target.value })}
                  className="w-full px-3 py-2 border border-[#D6CEBE] rounded-lg"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#44403C] mb-1">Father&apos;s Name *</label>
                <input
                  type="text"
                  required
                  value={stuDraft.fatherName}
                  onChange={(e) => setStuDraft({ ...stuDraft, fatherName: e.target.value })}
                  className="w-full px-3 py-2 border border-[#D6CEBE] rounded-lg"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#44403C] mb-1">Mother&apos;s Name</label>
                <input
                  type="text"
                  value={stuDraft.motherName}
                  onChange={(e) => setStuDraft({ ...stuDraft, motherName: e.target.value })}
                  className="w-full px-3 py-2 border border-[#D6CEBE] rounded-lg"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#44403C] mb-1">Admission No</label>
                <input
                  type="text"
                  value={stuDraft.admissionNo}
                  onChange={(e) => setStuDraft({ ...stuDraft, admissionNo: e.target.value })}
                  className="w-full px-3 py-2 border border-[#D6CEBE] rounded-lg font-mono-tabular"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#44403C] mb-1">Class</label>
                <select
                  value={stuDraft.className}
                  onChange={(e) => setStuDraft({ ...stuDraft, className: e.target.value })}
                  className="w-full px-3 py-2 border border-[#D6CEBE] rounded-lg bg-white"
                >
                  {CLASS_OPTIONS.map((cls) => (
                    <option key={cls} value={cls}>
                      {cls}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-semibold text-[#44403C] mb-1">Stream</label>
                <select
                  value={stuDraft.stream}
                  onChange={(e) => setStuDraft({ ...stuDraft, stream: e.target.value })}
                  className="w-full px-3 py-2 border border-[#D6CEBE] rounded-lg bg-white"
                >
                  {STREAM_OPTIONS.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-semibold text-[#44403C] mb-1">Roll No</label>
                <input
                  type="text"
                  value={stuDraft.rollNo}
                  onChange={(e) => setStuDraft({ ...stuDraft, rollNo: e.target.value })}
                  className="w-full px-3 py-2 border border-[#D6CEBE] rounded-lg font-mono-tabular"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#44403C] mb-1">
                  Date of Birth (DD/MM/YYYY)
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={10}
                  value={stuDraft.dob}
                  onChange={(e) =>
                    setStuDraft({
                      ...stuDraft,
                      dob: formatDateInputDdMmYyyy(e.target.value, stuDraft.dob),
                    })
                  }
                  placeholder="DD/MM/YYYY"
                  className="w-full px-3 py-2 border border-[#D6CEBE] rounded-lg font-mono-tabular"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#44403C] mb-1">Blood Group</label>
                <BloodGroupField
                  value={stuDraft.bloodGroup}
                  onChange={(next) => setStuDraft({ ...stuDraft, bloodGroup: next })}
                  className="w-full px-3 py-2 text-xs border border-[#D6CEBE] rounded-lg bg-white"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#44403C] mb-1">Mobile Number *</label>
                <input
                  type="tel"
                  required
                  value={stuDraft.phone}
                  onChange={(e) => setStuDraft({ ...stuDraft, phone: e.target.value })}
                  className="w-full px-3 py-2 border border-[#D6CEBE] rounded-lg font-mono-tabular"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#44403C] mb-1">Alternate Mobile</label>
                <input
                  type="tel"
                  value={stuDraft.alternatePhone}
                  onChange={(e) => setStuDraft({ ...stuDraft, alternatePhone: e.target.value })}
                  className="w-full px-3 py-2 border border-[#D6CEBE] rounded-lg font-mono-tabular"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#44403C] mb-1">Email ID</label>
                <input
                  type="email"
                  value={stuDraft.email}
                  onChange={(e) => setStuDraft({ ...stuDraft, email: e.target.value })}
                  className="w-full px-3 py-2 border border-[#D6CEBE] rounded-lg"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#44403C] mb-1">Academic Session</label>
                <input
                  type="text"
                  value={stuDraft.academicYear}
                  onChange={(e) => setStuDraft({ ...stuDraft, academicYear: e.target.value })}
                  className="w-full px-3 py-2 border border-[#D6CEBE] rounded-lg font-mono-tabular"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block font-semibold text-[#44403C] mb-1">Address</label>
                <input
                  type="text"
                  value={stuDraft.address}
                  onChange={(e) => setStuDraft({ ...stuDraft, address: e.target.value })}
                  className="w-full px-3 py-2 border border-[#D6CEBE] rounded-lg"
                />
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              <div>
                <label className="block font-semibold text-[#44403C] mb-1">
                  Full Name (English) *
                </label>
                <input
                  type="text"
                  required
                  value={stfDraft.name}
                  onChange={(e) => setStfDraft({ ...stfDraft, name: e.target.value })}
                  className="w-full px-3 py-2 border border-[#D6CEBE] rounded-lg"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#44403C] mb-1">Hindi Name</label>
                <input
                  type="text"
                  value={stfDraft.nameHi}
                  onChange={(e) => setStfDraft({ ...stfDraft, nameHi: e.target.value })}
                  className="w-full px-3 py-2 border border-[#D6CEBE] rounded-lg"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#44403C] mb-1">
                  Employee ID (Barcode)
                </label>
                <input
                  type="text"
                  value={stfDraft.staffCode}
                  onChange={(e) => setStfDraft({ ...stfDraft, staffCode: e.target.value })}
                  className="w-full px-3 py-2 border border-[#D6CEBE] rounded-lg font-mono-tabular"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block font-semibold text-[#44403C] mb-1">
                  Designation &amp; Category *
                </label>
                {isStaffPrincipal ? (
                  <input
                    type="text"
                    required
                    value={stfDraft.designation}
                    onChange={(e) => setStfDraft({ ...stfDraft, designation: e.target.value })}
                    placeholder="Principal (BPSC)"
                    className="w-full px-3 py-2 border border-[#D6CEBE] rounded-lg"
                  />
                ) : (
                  <StaffDesignationField
                    required
                    value={stfDraft.designation}
                    onChange={(next) => setStfDraft({ ...stfDraft, designation: next })}
                    className="px-3 py-2 text-xs border border-[#D6CEBE] rounded-lg bg-white"
                    selectClassName="px-2 py-2 text-xs border border-[#D6CEBE] rounded-lg bg-[#FBF9F5] shrink-0"
                  />
                )}
              </div>
              <div>
                <label className="block font-semibold text-[#44403C] mb-1">Subject / Dept.</label>
                <input
                  type="text"
                  value={stfDraft.subject}
                  onChange={(e) => setStfDraft({ ...stfDraft, subject: e.target.value })}
                  className="w-full px-3 py-2 border border-[#D6CEBE] rounded-lg"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#44403C] mb-1">Cadre Type</label>
                <CadreTypeField
                  value={stfDraft.teacherType}
                  onChange={(next) => setStfDraft({ ...stfDraft, teacherType: next })}
                  className="px-3 py-2 text-xs border border-[#D6CEBE] rounded-lg bg-white"
                  selectClassName="px-2 py-2 text-xs border border-[#D6CEBE] rounded-lg bg-[#FBF9F5] shrink-0"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#44403C] mb-1">PRAN Number *</label>
                <input
                  type="text"
                  required
                  value={stfDraft.pranNumber}
                  onChange={(e) => setStfDraft({ ...stfDraft, pranNumber: e.target.value })}
                  className="w-full px-3 py-2 border border-[#D6CEBE] rounded-lg font-mono-tabular"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#44403C] mb-1">
                  Date of Joining (DD/MM/YYYY) *
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={10}
                  required
                  value={stfDraft.dateOfJoining}
                  onChange={(e) => {
                    const nextVal = formatDateInputDdMmYyyy(
                      e.target.value,
                      stfDraft.dateOfJoining
                    );
                    setStfDraft({
                      ...stfDraft,
                      dateOfJoining: nextVal,
                      joiningYear: extractYearFromDdMmYyyy(nextVal, stfDraft.joiningYear),
                    });
                  }}
                  placeholder="DD/MM/YYYY"
                  className="w-full px-3 py-2 border border-[#D6CEBE] rounded-lg font-mono-tabular"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#44403C] mb-1">
                  Date of Birth (DD/MM/YYYY)
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={10}
                  value={stfDraft.dob}
                  onChange={(e) =>
                    setStfDraft({
                      ...stfDraft,
                      dob: formatDateInputDdMmYyyy(e.target.value, stfDraft.dob),
                    })
                  }
                  placeholder="DD/MM/YYYY"
                  className="w-full px-3 py-2 border border-[#D6CEBE] rounded-lg font-mono-tabular"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#44403C] mb-1">Blood Group</label>
                <BloodGroupField
                  value={stfDraft.bloodGroup}
                  onChange={(next) => setStfDraft({ ...stfDraft, bloodGroup: next })}
                  className="w-full px-3 py-2 text-xs border border-[#D6CEBE] rounded-lg bg-white"
                />
              </div>
              {!isStaffPrincipal && (
                <div>
                  <label className="block font-semibold text-[#44403C] mb-1">
                    कक्षाध्यापक (Class Teacher Assign)
                  </label>
                  <select
                    aria-label="कक्षाध्यापक (Class Teacher)"
                    value={stfDraft.assignedClass}
                    onChange={(e) => setStfDraft({ ...stfDraft, assignedClass: e.target.value })}
                    className="w-full px-3 py-2 text-xs border border-[#15803D] rounded-lg bg-[#F0FDF4] font-semibold text-[#166534]"
                  >
                    <option value="">Not Assigned (कक्षाध्यापक नहीं)</option>
                    {CLASS_OPTIONS.map((cls) => (
                      <option key={cls} value={cls}>
                        कक्षाध्यापक (Class Teacher): {cls}
                      </option>
                    ))}
                  </select>
                </div>
              )}
              <div>
                <label className="block font-semibold text-[#44403C] mb-1">Mobile Number *</label>
                <input
                  type="tel"
                  required
                  value={stfDraft.mobileForIdCard}
                  onChange={(e) =>
                    setStfDraft({ ...stfDraft, mobileForIdCard: e.target.value })
                  }
                  className="w-full px-3 py-2 border border-[#D6CEBE] rounded-lg font-mono-tabular"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#44403C] mb-1">Alternate Mobile</label>
                <input
                  type="tel"
                  value={stfDraft.alternateMobile}
                  onChange={(e) =>
                    setStfDraft({ ...stfDraft, alternateMobile: e.target.value })
                  }
                  className="w-full px-3 py-2 border border-[#D6CEBE] rounded-lg font-mono-tabular"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#44403C] mb-1">Email ID</label>
                <input
                  type="email"
                  value={stfDraft.email}
                  onChange={(e) => setStfDraft({ ...stfDraft, email: e.target.value })}
                  className="w-full px-3 py-2 border border-[#D6CEBE] rounded-lg"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#44403C] mb-1">Qualification</label>
                <input
                  type="text"
                  value={stfDraft.qualification}
                  onChange={(e) => setStfDraft({ ...stfDraft, qualification: e.target.value })}
                  className="w-full px-3 py-2 border border-[#D6CEBE] rounded-lg"
                />
              </div>
              <div className="sm:col-span-2 lg:col-span-3">
                <label className="block font-semibold text-[#44403C] mb-1">
                  Correspondence Address (Back Side)
                </label>
                <input
                  type="text"
                  value={stfDraft.correspondenceAddress}
                  onChange={(e) =>
                    setStfDraft({ ...stfDraft, correspondenceAddress: e.target.value })
                  }
                  className="w-full px-3 py-2 border border-[#D6CEBE] rounded-lg"
                />
              </div>
            </div>
          )}

          {/* Photo upload + Save actions */}
          <div className="pt-3 border-t border-[#E5E0D8] flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              {(target.kind === 'student' ? stuDraft.photoDataUrl : stfDraft.photoDataUrl) && (
                <img
                  src={target.kind === 'student' ? stuDraft.photoDataUrl : stfDraft.photoDataUrl}
                  alt="I-Card Photo Preview"
                  className="w-10 h-11 rounded object-cover border border-[#D6CEBE]"
                />
              )}
              <label className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-[#1C1917] bg-[#FBF9F5] border border-[#D6CEBE] rounded-lg cursor-pointer hover:bg-[#F2EDE4]">
                <Upload className="w-3.5 h-3.5" />
                <span>Change Photo</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handlePhotoUpload}
                  className="hidden"
                />
              </label>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-3.5 py-2 text-xs font-semibold text-[#44403C] bg-[#FBF9F5] border border-[#D6CEBE] rounded-lg hover:bg-[#F2EDE4]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="submit-finger-btn inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#1E3A8A] rounded-lg hover:bg-[#172554] disabled:opacity-60"
              >
                <Save className="w-3.5 h-3.5" />
                <span>{saving ? 'Saving...' : 'Save Changes'}</span>
                <SubmitFingerTap disabled={saving} />
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => void handleSave(true)}
                className="submit-finger-btn inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#15803D] rounded-lg hover:bg-[#166534] disabled:opacity-60"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>{saving ? 'Saving...' : 'Save & Approve'}</span>
                <SubmitFingerTap disabled={saving} />
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};

import React, { useMemo } from 'react';
import { ApprovalStatus, SchoolSettings } from '../types';
import { SCHOOL_IMAGES } from '../data/vidyalayaData2';
import {
  buildStudentIcardQrPayload,
  StudentIcardQrInput,
} from '../utils/documentQrPayloads';
import { DocumentQrBlock, DocumentQrInspector } from './DocumentQrBlock';
import {
  IcardClassTeacherSignBlock,
  IcardRibbonCutSlot,
  IcardSchoolMastheadTitle,
  IcardSignStampBlock,
} from './IcardDesignElements';
import { SchoolLogoEmblem } from './SchoolLogoEmblem';
import { DEFAULT_ICARD_LOGO } from '../data/logoDefaults';

export type StudentIdentityCardData = StudentIcardQrInput & {
  photoDataUrl?: string;
  approvalStatus?: ApprovalStatus | string;
  downloadApproved?: boolean;
  status?: ApprovalStatus | string;
};

interface StudentIdentityCardProps {
  student: StudentIdentityCardData;
  settings: SchoolSettings;
  logoUrl: string;
  cardRef?: React.Ref<HTMLDivElement>;
  approvalStatus?: ApprovalStatus | string;
  classTeacherNameOverride?: string;
  classTeacherRoleLabel?: string;
  showQrInspector?: boolean;
  className?: string;
}

export const StudentIdentityCard: React.FC<StudentIdentityCardProps> = ({
  student,
  settings,
  logoUrl: _logoUrl,
  cardRef,
  approvalStatus,
  classTeacherNameOverride,
  classTeacherRoleLabel,
  showQrInspector = false,
  className = '',
}) => {
  const effectiveStatus =
    approvalStatus ||
    student.approvalStatus ||
    student.status ||
    (student.downloadApproved ? 'Approved' : 'Pending');

  const qrPayload = useMemo(
    () =>
      buildStudentIcardQrPayload(
        student,
        settings,
        effectiveStatus,
        classTeacherNameOverride
      ),
    [student, settings, effectiveStatus, classTeacherNameOverride]
  );

  const cardNode = (
    <div
      ref={cardRef}
      className={`print-only-area w-full max-w-[360px] bg-white border-2 border-[#1E3A8A] rounded-xl overflow-hidden shadow-md antialiased flex flex-col justify-between ${className}`}
    >
      <div>
        <IcardRibbonCutSlot accentBorderColor="#1E3A8A" />
        <div className="bg-[#1E3A8A] text-white px-2.5 py-2.5 flex items-center gap-2">
          <SchoolLogoEmblem
            src={DEFAULT_ICARD_LOGO}
            alt="Shiksha Vibhag Bihar Official I-Card Logo"
            variant="icard-front"
          />
          <div className="min-w-0 flex-1 flex flex-col items-center justify-center text-center space-y-0.5">
            <p className="text-[8px] font-semibold uppercase tracking-[0.12em] text-[#FDE68A]">
              Govt. of Bihar · Education Department
            </p>
            <IcardSchoolMastheadTitle
              schoolNameEn={settings.schoolNameEn}
              schoolNameHi={settings.schoolNameHi}
              subtitleColorClass="text-[#EEF2FF]"
              hindiColorClass="text-[#DBEAFE]"
            />
          </div>
        </div>

        <div className="bg-[#9A3412] text-white text-center py-1 text-[10.5px] font-bold tracking-wider uppercase">
          Student Identity Card · {student.academicYear || '2026-27'} · UDISE {settings.udiseCode}
        </div>

        <div className="p-4 flex flex-col items-center space-y-3">
          <div className="h-[128px] w-full flex items-center justify-center shrink-0">
            <div className="inline-flex rounded-lg overflow-hidden border-2 border-[#1E3A8A] bg-white shadow-xs">
              <img
                src={student.photoDataUrl || SCHOOL_IMAGES.classroom}
                alt={student.studentName || 'Student Photo'}
                style={{ filter: 'contrast(1.04) saturate(1.06)' }}
                className="block w-auto h-auto max-w-[140px] max-h-[122px]"
              />
            </div>
          </div>

          <div className="text-center">
            <h4 className="font-display text-base font-bold text-[#0F172A] leading-snug">
              {student.studentName || '____________________'}
            </h4>
            <p className="text-xs font-bold text-[#1E3A8A]">
              {student.className} ({student.stream || 'General'}) · Roll No:{' '}
              <span className="font-mono-tabular">{student.rollNo || '—'}</span>
            </p>
          </div>

          <dl className="w-full text-[11px] space-y-1 border-t border-[#D6CEBE] pt-2.5">
            <div className="flex justify-between gap-2">
              <dt className="font-medium text-[#44403C]">Admission No:</dt>
              <dd className="font-bold font-mono-tabular text-[#0F172A]">
                {student.admissionNo || '—'}
              </dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="font-medium text-[#44403C]">Father&apos;s Name:</dt>
              <dd className="font-semibold text-[#0F172A] text-right">
                {student.fatherName || '—'}
              </dd>
            </div>
            {student.motherName && (
              <div className="flex justify-between gap-2">
                <dt className="font-medium text-[#44403C]">Mother&apos;s Name:</dt>
                <dd className="font-semibold text-[#0F172A] text-right">
                  {student.motherName}
                </dd>
              </div>
            )}
            <div className="flex justify-between gap-2">
              <dt className="font-medium text-[#44403C]">Date of Birth:</dt>
              <dd className="font-semibold font-mono-tabular text-[#0F172A]">{student.dob || '—'}</dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="font-medium text-[#44403C]">Blood Group:</dt>
              <dd className="font-bold text-[#9A3412]">
                {student.bloodGroup?.trim() || '—'}
              </dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="font-medium text-[#44403C]">Contact:</dt>
              <dd className="font-semibold font-mono-tabular text-[#0F172A] text-right">
                <span>{student.phone || '—'}</span>
                {student.alternatePhone && (
                  <span className="block text-[9.5px] text-[#292524]">
                    Alt: {student.alternatePhone}
                  </span>
                )}
              </dd>
            </div>
            {student.email && (
              <div className="flex justify-between gap-2">
                <dt className="font-medium text-[#44403C] shrink-0">Email:</dt>
                <dd className="font-semibold font-mono-tabular text-[#0F172A] text-right break-all">
                  {student.email}
                </dd>
              </div>
            )}
            <div className="flex justify-between gap-2">
              <dt className="font-medium text-[#44403C] shrink-0">Address:</dt>
              <dd className="font-medium text-[#0F172A] text-right">
                {student.address || settings.address}
              </dd>
            </div>
          </dl>
        </div>
      </div>

      {/* Bottom Footer: Left Class Teacher Sign + Center Verification QR + Right Principal Stamp & Sign */}
      <div className="px-2.5 pb-2.5 pt-2 border-t border-[#D6CEBE] bg-[#FBF9F5] flex items-end justify-between gap-1.5">
        <IcardClassTeacherSignBlock
          settings={settings}
          nameOverride={classTeacherNameOverride}
          roleLabel={classTeacherRoleLabel}
        />
        <DocumentQrBlock
          payload={qrPayload}
          sizePx={66}
          alt={`QR Verification Code for ${student.studentName || student.admissionNo}`}
          borderColor="#1E3A8A"
          accentColor="#1E3A8A"
        />
        <IcardSignStampBlock settings={settings} roleLabel="Issuing Authority · Principal" />
      </div>
    </div>
  );

  if (!showQrInspector) {
    return cardNode;
  }

  return (
    <div className="w-full flex flex-col items-center space-y-3">
      {cardNode}
      <div className="w-full max-w-[440px]">
        <DocumentQrInspector
          payload={qrPayload}
          title="Student I-Card QR Verification Ready (Scan to View All Details)"
        />
      </div>
    </div>
  );
};

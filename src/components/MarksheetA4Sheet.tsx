import React, { useMemo } from 'react';
import { MarksheetRecord, SchoolSettings } from '../types';
import { buildMarksheetQrPayload } from '../utils/documentQrPayloads';
import { DocumentQrBlock, DocumentQrInspector } from './DocumentQrBlock';
import { ClassTeacherSignBlock, PrincipalSignStampBlock } from './PrincipalSignStampBlock';
import { SchoolLogoEmblem } from './SchoolLogoEmblem';

export interface MarksheetA4SheetProps {
  marksheet: Omit<MarksheetRecord, 'id'> & { id?: string };
  settings: SchoolSettings;
  logoUrl: string;
  sheetRef?: React.Ref<HTMLDivElement>;
  classTeacherNameOverride?: string;
  classTeacherRoleLabel?: string;
  qrInspectorTitle?: string;
}

/**
 * Standardized ISO A4 Portrait (210mm x 297mm) Official School Marksheet sheet.
 * Preserves full A4 proportions on screen, print, JPG export, and PDF export.
 */
export const MarksheetA4Sheet: React.FC<MarksheetA4SheetProps> = ({
  marksheet,
  settings,
  logoUrl,
  sheetRef,
  classTeacherNameOverride,
  classTeacherRoleLabel = 'Class Teacher Signature (कक्षाध्यापक)',
  qrInspectorTitle = 'Marksheet Verification QR Embedded (All Subjects, Marks & Student Details)',
}) => {
  const qrPayload = useMemo(
    () => buildMarksheetQrPayload(marksheet, settings, classTeacherNameOverride),
    [marksheet, settings, classTeacherNameOverride]
  );

  return (
    <div className="space-y-3">
      <div className="overflow-x-auto pb-2">
        <div
          ref={sheetRef}
          className="print-only-area print-marksheet-a4 relative w-full min-w-[740px] max-w-[794px] mx-auto aspect-[210/297] bg-white border-2 border-[#1C1917] rounded-xl p-7 sm:p-8 flex flex-col justify-between gap-5"
        >
          <div className="space-y-5">
            {/* School Masthead & Verification QR */}
            <div className="flex flex-row items-center gap-4 border-b-2 border-[#1C1917] pb-4">
              <SchoolLogoEmblem
                src={logoUrl}
                alt={`${settings.schoolNameEn} Logo`}
                variant="marksheet"
              />
              <div className="flex-1 text-center space-y-1">
                <p className="text-xs uppercase tracking-widest text-[#9A3412] font-semibold">
                  Department of Education · Government of Bihar · BSEB Code {marksheet.rollCode}
                </p>
                <h3 className="font-display text-xl sm:text-2xl font-bold text-[#1C1917] leading-tight">
                  {settings.schoolNameEn}
                </h3>
                <p className="text-base font-semibold text-[#1E3A8A]">{settings.schoolNameHi}</p>
                <p className="text-sm font-bold uppercase tracking-wider text-[#1C1917] pt-1">
                  School Statement of Marks · {marksheet.examName} ({marksheet.session})
                </p>
              </div>
              <div className="shrink-0 flex flex-col items-center gap-1 font-mono-tabular text-[10px] text-[#57534E]">
                <DocumentQrBlock
                  payload={qrPayload}
                  sizePx={68}
                  label="Scan · Verify"
                  alt={`QR Verification Code for Marksheet ${marksheet.rollNo || marksheet.studentName}`}
                  borderColor="#1C1917"
                  accentColor="#1E3A8A"
                />
                <p className="font-semibold text-[#1C1917]">UDISE: {settings.udiseCode}</p>
              </div>
            </div>

            {/* Student Particulars Grid */}
            <dl className="grid grid-cols-3 gap-x-5 gap-y-2.5 text-sm border-b border-[#E5E0D8] pb-4">
              <div>
                <dt className="text-xs text-[#78716C]">Student Name</dt>
                <dd className="font-bold text-[#1C1917]">
                  {marksheet.studentName || '____________________'}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-[#78716C]">Roll Code / Roll No</dt>
                <dd className="font-bold font-mono-tabular text-[#1E3A8A]">
                  {marksheet.rollCode} / {marksheet.rollNo || '______'}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-[#78716C]">Class &amp; Stream</dt>
                <dd className="font-semibold text-[#1C1917]">
                  {marksheet.className} ({marksheet.stream || 'General'})
                </dd>
              </div>
              <div>
                <dt className="text-xs text-[#78716C]">Father&apos;s Name</dt>
                <dd className="text-[#1C1917]">{marksheet.fatherName || '—'}</dd>
              </div>
              <div>
                <dt className="text-xs text-[#78716C]">Mother&apos;s Name</dt>
                <dd className="text-[#1C1917]">{marksheet.motherName || '—'}</dd>
              </div>
              <div>
                <dt className="text-xs text-[#78716C]">Registration No</dt>
                <dd className="font-mono-tabular text-[#1C1917]">
                  {marksheet.registrationNo || '—'}
                </dd>
              </div>
            </dl>

            {/* Subject-wise Marks Table */}
            <div>
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b-2 border-[#1C1917] text-xs uppercase text-[#44403C]">
                    <th className="py-2 pr-3">Code</th>
                    <th className="py-2 pr-3">Subject</th>
                    <th className="py-2 pr-3 text-right">Full Marks</th>
                    <th className="py-2 pr-3 text-right">Pass</th>
                    <th className="py-2 pr-3 text-right">Theory</th>
                    <th className="py-2 pr-3 text-right">Practical</th>
                    <th className="py-2 pr-3 text-right">Total</th>
                    <th className="py-2 text-right">Grade</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5E0D8] font-mono-tabular">
                  {marksheet.subjects.map((sub, i) => (
                    <tr key={i}>
                      <td className="py-2.5 pr-3 text-xs text-[#57534E]">{sub.code}</td>
                      <td className="py-2.5 pr-3 font-sans font-medium text-[#1C1917]">{sub.name}</td>
                      <td className="py-2.5 pr-3 text-right">{sub.maxMarks}</td>
                      <td className="py-2.5 pr-3 text-right">{sub.passMarks}</td>
                      <td className="py-2.5 pr-3 text-right">{sub.theoryMarks}</td>
                      <td className="py-2.5 pr-3 text-right">{sub.practicalMarks}</td>
                      <td className="py-2.5 pr-3 text-right font-bold text-[#1C1917]">
                        {sub.totalMarks}
                      </td>
                      <td className="py-2.5 text-right font-semibold">{sub.grade}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Aggregate Marks Summary */}
            <div className="grid grid-cols-4 gap-4 p-4 rounded-lg bg-[#FBF9F5] border border-[#E5E0D8]">
              <div>
                <p className="text-xs text-[#78716C]">Aggregate Marks</p>
                <p className="text-lg font-bold font-mono-tabular text-[#1C1917]">
                  {marksheet.totalObtained} / {marksheet.totalMax}
                </p>
              </div>
              <div>
                <p className="text-xs text-[#78716C]">Percentage</p>
                <p className="text-lg font-bold font-mono-tabular text-[#1E3A8A]">
                  {marksheet.percentage}%
                </p>
              </div>
              <div>
                <p className="text-xs text-[#78716C]">Division</p>
                <p className="text-base font-bold text-[#1C1917]">{marksheet.division}</p>
              </div>
              <div>
                <p className="text-xs text-[#78716C]">Final Result</p>
                <p
                  className={`text-base font-bold ${
                    marksheet.resultStatus === 'PASS' ? 'text-[#15803D]' : 'text-[#B91C1C]'
                  }`}
                >
                  {marksheet.resultStatus}
                </p>
              </div>
            </div>
          </div>

          {/* Signatures & Official Stamp Footer */}
          <div className="pt-4 border-t border-[#E5E0D8] space-y-4 text-xs text-[#57534E]">
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono-tabular">
              <p>Date of Issue: {new Date().toLocaleDateString('en-IN')}</p>
              <p>UDISE Code: {settings.udiseCode}</p>
            </div>

            <div className="flex flex-wrap items-start justify-between gap-6">
              <ClassTeacherSignBlock
                settings={settings}
                variant="marksheet"
                nameOverride={classTeacherNameOverride}
                roleLabel={classTeacherRoleLabel}
              />
              <PrincipalSignStampBlock
                settings={settings}
                variant="marksheet"
                roleLabel="Issuing Authority · Pradhanaadhyapak (Principal)"
                subLabel={settings.schoolNameEn}
              />
            </div>
          </div>
        </div>
      </div>

      <DocumentQrInspector payload={qrPayload} title={qrInspectorTitle} />
    </div>
  );
};

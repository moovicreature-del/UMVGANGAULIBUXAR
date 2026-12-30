import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckSquare,
  CreditCard,
  Eye,
  FileDown,
  FileImage,
  Filter,
  Loader2,
  Search,
  Square,
  Users,
  X,
} from 'lucide-react';
import { AdmissionRecord, SchoolSettings, StaffMember } from '../types';
import { SCHOOL_IMAGES } from '../data/vidyalayaData2';
import { resolveApprovalStatus } from '../hooks/useVidyalayaDataStore9';
import { formatAnyDateToDdMmYyyy } from '../utils/formValidation';
import {
  captureElementToJpegDataUrl,
  capturePvcCardPdfPages,
  PVC_CARD_PX_PER_MM,
  sanitizeFileBaseName,
} from '../utils/documentExport';
import {
  buildPdfFromJpegPages,
  dataUrlToUint8Array,
  PdfJpegPageInput,
  triggerBlobDownload,
  triggerDataUrlDownload,
} from '../utils/pdfPosterBuilder';
import { StaffIdCardData, StaffIdentityCardPair } from './StaffIdentityCardPair4';
import { StudentIdentityCard } from './StudentIdentityCard';

type BulkTarget = 'staff' | 'students';
type ApprovalFilter = 'all' | 'Approved' | 'Pending' | 'Rejected';
type PdfLayoutMode = 'sheet' | 'single';

interface BulkIcardDownloadPanelProps {
  settings: SchoolSettings;
  logoUrl: string;
  staffList: StaffMember[];
  admissions: AdmissionRecord[];
  initialTarget?: BulkTarget;
}

type CaptureStageState =
  | {
      key: string;
      kind: 'staff';
      mode: 'single' | 'sheet';
      staffBatch: StaffMember[];
    }
  | {
      key: string;
      kind: 'student';
      mode: 'single' | 'sheet';
      studentBatch: AdmissionRecord[];
    };

function mapStaffToCardData(member: StaffMember, settings: SchoolSettings): StaffIdCardData {
  return {
    staffCode: member.staffCode,
    name: member.name,
    nameHi: member.nameHi || '',
    designation: member.designation,
    subject: member.subject,
    teacherType: member.teacherType,
    joiningYear: member.joiningYear || '2024',
    dateOfJoining: formatAnyDateToDdMmYyyy(member.dateOfJoining, member.joiningYear || '2024'),
    dob: member.dob || '',
    pranNumber: member.pranNumber || '',
    bloodGroup: member.bloodGroup || '',
    mobile: member.mobileForIdCard || settings.phone,
    alternateMobile: member.alternateMobile || '',
    email: member.email || '',
    correspondenceAddress: member.correspondenceAddress || settings.address,
    photoDataUrl: member.photoDataUrl || SCHOOL_IMAGES.teacherMale,
  };
}

function chunkArray<T>(items: T[], size: number): T[][] {
  const result: T[][] = [];
  for (let i = 0; i < items.length; i += size) {
    result.push(items.slice(i, i + size));
  }
  return result;
}

export const BulkIcardDownloadPanel: React.FC<BulkIcardDownloadPanelProps> = ({
  settings,
  logoUrl,
  staffList,
  admissions,
  initialTarget = 'staff',
}) => {
  const [target, setTarget] = useState<BulkTarget>(initialTarget);
  const [searchQuery, setSearchQuery] = useState('');
  const [approvalFilter, setApprovalFilter] = useState<ApprovalFilter>('all');
  const [cadreFilter, setCadreFilter] = useState<string>('all');
  const [classFilter, setClassFilter] = useState<string>('all');
  const [pdfLayout, setPdfLayout] = useState<PdfLayoutMode>('sheet');

  const [selectedStaffIds, setSelectedStaffIds] = useState<Set<string>>(
    () =>
      new Set(
        staffList
          .filter((s) => resolveApprovalStatus(s.approvalStatus, s.downloadApproved ?? true) === 'Approved')
          .map((s) => s.id)
      )
  );
  const [selectedStudentIds, setSelectedStudentIds] = useState<Set<string>>(
    () =>
      new Set(
        admissions
          .filter(
            (a) =>
              resolveApprovalStatus(a.approvalStatus || a.status, a.downloadApproved ?? a.status === 'Approved') ===
              'Approved'
          )
          .map((a) => a.id)
      )
  );

  const [previewStaff, setPreviewStaff] = useState<StaffMember | null>(null);
  const [previewStudent, setPreviewStudent] = useState<AdmissionRecord | null>(null);

  const [isExporting, setIsExporting] = useState(false);
  const [progressText, setProgressText] = useState('');
  const [progressPct, setProgressPct] = useState(0);
  const [exportMessage, setExportMessage] = useState('');
  const [exportError, setExportError] = useState('');

  const [captureStage, setCaptureStage] = useState<CaptureStageState | null>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const stageReadyResolveRef = useRef<{ key: string; resolve: () => void } | null>(null);
  const cancelRef = useRef(false);

  useEffect(() => {
    setTarget(initialTarget);
  }, [initialTarget]);

  // Keep selections valid if records are deleted
  useEffect(() => {
    const validIds = new Set(staffList.map((s) => s.id));
    setSelectedStaffIds((prev) => {
      const next = new Set([...prev].filter((id) => validIds.has(id)));
      return next.size === prev.size ? prev : next;
    });
  }, [staffList]);

  useEffect(() => {
    const validIds = new Set(admissions.map((a) => a.id));
    setSelectedStudentIds((prev) => {
      const next = new Set([...prev].filter((id) => validIds.has(id)));
      return next.size === prev.size ? prev : next;
    });
  }, [admissions]);

  // Wait for offscreen capture stage images + async QR codes before rasterizing
  useEffect(() => {
    if (!captureStage) return;
    let active = true;
    const targetKey = captureStage.key;
    const expectedQrCount =
      captureStage.kind === 'staff'
        ? captureStage.staffBatch.length
        : captureStage.studentBatch.length;

    const waitUntilReady = async () => {
      const deadline = Date.now() + 2600;
      while (active && Date.now() < deadline) {
        const el = stageRef.current;
        if (el && el.dataset.stageKey === targetKey) {
          const imgs = Array.from(el.querySelectorAll('img')) as HTMLImageElement[];
          const allImgsLoaded = imgs.every((img) => img.complete && img.naturalWidth > 0);
          const inkImgs = Array.from(
            el.querySelectorAll('img[data-ink-darken]')
          ) as HTMLImageElement[];
          const allInkReady = inkImgs.every((img) => img.dataset.inkReady === '1');

          let qrReady = true;
          if (expectedQrCount > 0) {
            const qrImgs = el.querySelectorAll('img[alt^="QR Verification Code"]');
            const hasPlaceholder = (el.textContent || '').includes('QR...');
            qrReady = qrImgs.length >= expectedQrCount && !hasPlaceholder;
          }

          if (allImgsLoaded && allInkReady && qrReady) {
            await new Promise((r) => setTimeout(r, 70));
            break;
          }
        }
        await new Promise((r) => setTimeout(r, 45));
      }

      if (active && stageReadyResolveRef.current?.key === targetKey) {
        const res = stageReadyResolveRef.current.resolve;
        stageReadyResolveRef.current = null;
        res();
      }
    };

    void waitUntilReady();
    return () => {
      active = false;
    };
  }, [captureStage]);

  const cadreOptions = useMemo(() => {
    const set = new Set<string>();
    staffList.forEach((s) => {
      if (s.teacherType?.trim()) set.add(s.teacherType.trim());
    });
    return Array.from(set);
  }, [staffList]);

  const classOptions = useMemo(() => {
    const base = ['Class 6', 'Class 7', 'Class 8', 'Class 9', 'Class 10', 'Class 11', 'Class 12'];
    const set = new Set(base);
    admissions.forEach((a) => {
      if (a.className?.trim()) set.add(a.className.trim());
    });
    return Array.from(set);
  }, [admissions]);

  const filteredStaff = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return staffList.filter((s) => {
      const status = resolveApprovalStatus(s.approvalStatus, s.downloadApproved ?? true);
      if (approvalFilter !== 'all' && status !== approvalFilter) return false;
      if (cadreFilter !== 'all' && (s.teacherType || '').trim() !== cadreFilter) return false;
      if (q) {
        const hay = `${s.name} ${s.nameHi || ''} ${s.staffCode} ${s.pranNumber || ''} ${s.designation} ${s.subject} ${s.mobileForIdCard || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [staffList, approvalFilter, cadreFilter, searchQuery]);

  const filteredStudents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return admissions.filter((a) => {
      const status = resolveApprovalStatus(
        a.approvalStatus || a.status,
        a.downloadApproved ?? a.status === 'Approved'
      );
      if (approvalFilter !== 'all' && status !== approvalFilter) return false;
      if (classFilter !== 'all' && a.className !== classFilter) return false;
      if (q) {
        const hay = `${a.studentName} ${a.fatherName} ${a.admissionNo} ${a.rollNo || ''} ${a.className} ${a.phone}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [admissions, approvalFilter, classFilter, searchQuery]);

  const selectedStaffList = useMemo(
    () => staffList.filter((s) => selectedStaffIds.has(s.id)),
    [staffList, selectedStaffIds]
  );

  const selectedStudentList = useMemo(
    () => admissions.filter((a) => selectedStudentIds.has(a.id)),
    [admissions, selectedStudentIds]
  );

  const activeSelectedCount =
    target === 'staff' ? selectedStaffList.length : selectedStudentList.length;

  const toggleStaffSelection = (id: string) => {
    setSelectedStaffIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleStudentSelection = (id: string) => {
    setSelectedStudentIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleSelectAllFiltered = () => {
    if (target === 'staff') {
      setSelectedStaffIds((prev) => {
        const next = new Set(prev);
        filteredStaff.forEach((s) => next.add(s.id));
        return next;
      });
    } else {
      setSelectedStudentIds((prev) => {
        const next = new Set(prev);
        filteredStudents.forEach((a) => next.add(a.id));
        return next;
      });
    }
  };

  const handleClearSelection = () => {
    if (target === 'staff') {
      setSelectedStaffIds(new Set());
    } else {
      setSelectedStudentIds(new Set());
    }
  };

  const renderStageAndCapture = async (stageData: CaptureStageState) => {
    await new Promise<void>((resolve) => {
      stageReadyResolveRef.current = { key: stageData.key, resolve };
      setCaptureStage(stageData);
    });
    if (!stageRef.current) {
      throw new Error('Capture stage not mounted');
    }
    return captureElementToJpegDataUrl(stageRef.current);
  };

  const runBulkExport = async (mode: 'pdf' | 'jpg-sheet' | 'jpg-individual') => {
    const count = target === 'staff' ? selectedStaffList.length : selectedStudentList.length;
    if (count === 0) {
      setExportError(
        target === 'staff'
          ? 'Please select at least 1 Staff member to download I-Cards.'
          : 'Please select at least 1 Student to download I-Cards.'
      );
      return;
    }

    setExportError('');
    setExportMessage('');
    setIsExporting(true);
    setProgressPct(2);
    cancelRef.current = false;

    const runId = Date.now();
    const useSheetMode = mode === 'jpg-sheet' || (mode === 'pdf' && pdfLayout === 'sheet');

    try {
      if (target === 'staff') {
        const batches = useSheetMode
          ? chunkArray(selectedStaffList, 2)
          : selectedStaffList.map((s) => [s]);

        const pdfPages: PdfJpegPageInput[] = [];

        for (let i = 0; i < batches.length; i++) {
          if (cancelRef.current) break;
          const batch = batches[i];
          setProgressPct(Math.round(((i + 0.3) / batches.length) * 100));
          setProgressText(
            useSheetMode
              ? `Rendering Staff Sheet ${i + 1} of ${batches.length} (${batch.map((b) => b.name).join(', ')})...`
              : `Rendering Staff I-Card ${i + 1} of ${batches.length}: ${batch[0].name}...`
          );

          if (mode === 'pdf' && !useSheetMode) {
            // Wait for stage DOM to mount cleanly, then capture Front & Back as exact CR80 PVC (54×85.6mm) pages
            await new Promise<void>((resolve) => {
              stageReadyResolveRef.current = { key: `staff-${runId}-${i}`, resolve };
              setCaptureStage({
                key: `staff-${runId}-${i}`,
                kind: 'staff',
                mode: 'single',
                staffBatch: batch,
              });
            });
            if (cancelRef.current || !stageRef.current) break;
            const pvcPages = await capturePvcCardPdfPages(stageRef.current);
            if (pvcPages.length > 0) {
              pdfPages.push(...pvcPages);
            } else {
              const captured = await captureElementToJpegDataUrl(stageRef.current);
              pdfPages.push({
                jpegBytes: dataUrlToUint8Array(captured.dataUrl),
                widthPx: captured.widthPx,
                heightPx: captured.heightPx,
                overlays: captured.overlays,
              });
            }
          } else {
            const captured = await renderStageAndCapture({
              key: `staff-${runId}-${i}`,
              kind: 'staff',
              mode: useSheetMode ? 'sheet' : 'single',
              staffBatch: batch,
            });

            if (cancelRef.current) break;

            if (mode === 'pdf') {
              // Place exact CR80-sized (54×85.6mm) 2-pair print sheet centered on true A4 (210×297mm)
              const stageWidthCss = stageRef.current?.offsetWidth || 790;
              const stageHeightCss = stageRef.current?.offsetHeight || Math.round((stageWidthCss * captured.heightPx) / captured.widthPx);
              const rawWmm = stageWidthCss / PVC_CARD_PX_PER_MM;
              const rawHmm = stageHeightCss / PVC_CARD_PX_PER_MM;
              const fitRatio = Math.min(1, 198 / Math.max(1, rawWmm), 285 / Math.max(1, rawHmm));
              const drawWmm = rawWmm * fitRatio;
              const drawHmm = rawHmm * fitRatio;
              pdfPages.push({
                jpegBytes: dataUrlToUint8Array(captured.dataUrl),
                widthPx: captured.widthPx,
                heightPx: captured.heightPx,
                overlays: captured.overlays,
                pageWidthMm: 210,
                pageHeightMm: 297,
                imageRectMm: {
                  x: (210 - drawWmm) / 2,
                  y: (297 - drawHmm) / 2,
                  w: drawWmm,
                  h: drawHmm,
                },
              });
            } else {
              const fileName = useSheetMode
                ? `umvg-staff-icards-pvc-sheet-${i + 1}-of-${batches.length}.jpg`
                : `${sanitizeFileBaseName(`umvg-staff-icard-${batch[0].staffCode}-${batch[0].name}-pvc`)}.jpg`;
              triggerDataUrlDownload(captured.dataUrl, fileName);
              if (i < batches.length - 1) {
                await new Promise((r) => setTimeout(r, 280));
              }
            }
          }
          setProgressPct(Math.round(((i + 1) / batches.length) * 100));
        }

        if (!cancelRef.current && mode === 'pdf' && pdfPages.length > 0) {
          setProgressText('Compiling Bulk CR80 PVC Staff I-Card PDF...');
          const pdfBlob = buildPdfFromJpegPages(pdfPages);
          triggerBlobDownload(
            pdfBlob,
            useSheetMode
              ? `umvg-staff-icards-a4-pvc-54x85mm-${selectedStaffList.length}.pdf`
              : `umvg-staff-icards-pvc-54x85mm-${selectedStaffList.length}.pdf`
          );
        }

        if (cancelRef.current) {
          setExportMessage('Bulk Staff I-Card export cancelled.');
        } else {
          setExportMessage(
            mode === 'pdf'
              ? useSheetMode
                ? `Downloaded A4 PDF with ${selectedStaffList.length} Staff I-Card(s) at exact 54×85.6mm PVC size (${pdfPages.length} page(s)).`
                : `Downloaded CR80 PVC PDF (${selectedStaffList.length} Staff · ${pdfPages.length} Front/Back pages at 54×85.6mm).`
              : `Downloaded ${batches.length} Staff I-Card JPG file(s) for ${selectedStaffList.length} staff member(s).`
          );
        }
      } else {
        const batches = useSheetMode
          ? chunkArray(selectedStudentList, 4)
          : selectedStudentList.map((a) => [a]);

        const pdfPages: PdfJpegPageInput[] = [];

        for (let i = 0; i < batches.length; i++) {
          if (cancelRef.current) break;
          const batch = batches[i];
          setProgressPct(Math.round(((i + 0.3) / batches.length) * 100));
          setProgressText(
            useSheetMode
              ? `Rendering Student Sheet ${i + 1} of ${batches.length} (${batch.length} cards)...`
              : `Rendering Student I-Card ${i + 1} of ${batches.length}: ${batch[0].studentName}...`
          );

          const captured = await renderStageAndCapture({
            key: `stu-${runId}-${i}`,
            kind: 'student',
            mode: useSheetMode ? 'sheet' : 'single',
            studentBatch: batch,
          });

          if (cancelRef.current) break;

          if (mode === 'pdf') {
            pdfPages.push({
              jpegBytes: dataUrlToUint8Array(captured.dataUrl),
              widthPx: captured.widthPx,
              heightPx: captured.heightPx,
              overlays: captured.overlays,
            });
          } else {
            const fileName = useSheetMode
              ? `umvg-student-icards-sheet-${i + 1}-of-${batches.length}.jpg`
              : `${sanitizeFileBaseName(`umvg-student-icard-${batch[0].admissionNo}-${batch[0].studentName}`)}.jpg`;
            triggerDataUrlDownload(captured.dataUrl, fileName);
            if (i < batches.length - 1) {
              await new Promise((r) => setTimeout(r, 280));
            }
          }
          setProgressPct(Math.round(((i + 1) / batches.length) * 100));
        }

        if (!cancelRef.current && mode === 'pdf' && pdfPages.length > 0) {
          setProgressText('Compiling Bulk Student I-Card PDF...');
          const pdfBlob = buildPdfFromJpegPages(pdfPages);
          triggerBlobDownload(
            pdfBlob,
            `umvg-student-icards-bulk-${selectedStudentList.length}.pdf`
          );
        }

        if (cancelRef.current) {
          setExportMessage('Bulk Student I-Card export cancelled.');
        } else {
          setExportMessage(
            mode === 'pdf'
              ? `Downloaded Bulk PDF with ${selectedStudentList.length} Student I-Card(s) across ${pdfPages.length} page(s).`
              : `Downloaded ${batches.length} Student I-Card JPG file(s) for ${selectedStudentList.length} student(s).`
          );
        }
      }
    } catch (err) {
      console.error('Bulk I-Card export error:', err);
      setExportError('Failed to generate bulk I-Card export. Please try fewer items or try again.');
    } finally {
      setCaptureStage(null);
      setIsExporting(false);
      setProgressText('');
    }
  };

  return (
    <div className="space-y-5">
      {/* Header & Target Switcher */}
      <div className="bg-white border border-[#E5E0D8] rounded-xl p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-[#E5E0D8] pb-4">
          <div>
            <p className="text-[11px] uppercase tracking-widest text-[#9A3412] font-bold">
              Admin Bulk Export Center · थोक पहचान-पत्र डाउनलोड
            </p>
            <h3 className="font-display text-lg sm:text-xl font-bold text-[#1C1917]">
              Bulk Staff &amp; Student I-Card Download (JPG &amp; PDF)
            </h3>
            <p className="text-xs text-[#57534E] mt-0.5">
              Select Staff or Students below and download all I-Cards together in one Multi-Page PDF
              or as printable JPG Sheets / Individual JPG files with official Stamp &amp; Signatures.
            </p>
          </div>

          <div className="inline-flex rounded-lg border border-[#D6CEBE] bg-[#FBF9F5] p-1 shrink-0">
            <button
              type="button"
              disabled={isExporting}
              onClick={() => {
                setTarget('staff');
                setExportMessage('');
                setExportError('');
              }}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-md transition-colors ${
                target === 'staff'
                  ? 'bg-[#9A3412] text-white shadow-xs'
                  : 'text-[#44403C] hover:bg-white'
              }`}
            >
              <Users className="w-3.5 h-3.5" />
              <span>Staff I-Cards ({staffList.length})</span>
            </button>
            <button
              type="button"
              disabled={isExporting}
              onClick={() => {
                setTarget('students');
                setExportMessage('');
                setExportError('');
              }}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-md transition-colors ${
                target === 'students'
                  ? 'bg-[#1E3A8A] text-white shadow-xs'
                  : 'text-[#44403C] hover:bg-white'
              }`}
            >
              <CreditCard className="w-3.5 h-3.5" />
              <span>Student I-Cards ({admissions.length})</span>
            </button>
          </div>
        </div>

        {/* Filter Toolbar */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-[#78716C] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={
                target === 'staff'
                  ? 'Search Name, Staff Code, PRAN, Mobile...'
                  : 'Search Student, Roll, Admission No...'
              }
              className="w-full pl-8 pr-3 py-2 text-xs border border-[#D6CEBE] rounded-lg bg-[#FBF9F5] focus:bg-white"
            />
          </div>

          <div className="flex items-center gap-2">
            <Filter className="w-3.5 h-3.5 text-[#78716C] shrink-0" />
            <select
              aria-label="Filter by Approval Status"
              value={approvalFilter}
              onChange={(e) => setApprovalFilter(e.target.value as ApprovalFilter)}
              className="w-full px-3 py-2 text-xs border border-[#D6CEBE] rounded-lg bg-white"
            >
              <option value="all">All Status (सभी)</option>
              <option value="Approved">Approved Only (स्वीकृत)</option>
              <option value="Pending">Pending Only (लंबित)</option>
              <option value="Rejected">Rejected Only</option>
            </select>
          </div>

          {target === 'staff' ? (
            <select
              aria-label="Filter by Cadre"
              value={cadreFilter}
              onChange={(e) => setCadreFilter(e.target.value)}
              className="w-full px-3 py-2 text-xs border border-[#D6CEBE] rounded-lg bg-white"
            >
              <option value="all">All Cadres (सभी संवर्ग)</option>
              {cadreOptions.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          ) : (
            <select
              aria-label="Filter by Class"
              value={classFilter}
              onChange={(e) => setClassFilter(e.target.value)}
              className="w-full px-3 py-2 text-xs border border-[#D6CEBE] rounded-lg bg-white"
            >
              <option value="all">All Classes (सभी कक्षाएँ)</option>
              {classOptions.map((cls) => (
                <option key={cls} value={cls}>
                  {cls}
                </option>
              ))}
            </select>
          )}

          <select
            aria-label="PDF Layout Mode"
            value={pdfLayout}
            onChange={(e) => setPdfLayout(e.target.value as PdfLayoutMode)}
            className="w-full px-3 py-2 text-xs border border-[#D6CEBE] rounded-lg bg-white font-medium"
          >
            <option value="sheet">
              {target === 'staff'
                ? 'A4 Print Sheet: 2 Staff Pairs (Exact 54×85.6mm PVC)'
                : 'PDF Sheet: 4 Student Cards / Page (2×2)'}
            </option>
            <option value="single">
              {target === 'staff'
                ? 'CR80 PVC Card: 2 Pages / Staff (54×85.6mm Front+Back)'
                : 'PDF Single: 1 Student Card / Page'}
            </option>
          </select>
        </div>

        {/* Selection + Export Action Bar */}
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3 bg-[#FBF9F5] border border-[#E5E0D8] rounded-xl p-3.5">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="px-2.5 py-1 rounded-md bg-white border border-[#D6CEBE] font-bold text-[#1C1917]">
              Selected: {activeSelectedCount}
            </span>
            <button
              type="button"
              disabled={isExporting}
              onClick={handleSelectAllFiltered}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 font-semibold text-[#1E3A8A] bg-white border border-[#BFDBFE] rounded-md hover:bg-[#EFF6FF] disabled:opacity-50"
            >
              <CheckSquare className="w-3.5 h-3.5" />
              <span>
                Select All Filtered ({target === 'staff' ? filteredStaff.length : filteredStudents.length})
              </span>
            </button>
            <button
              type="button"
              disabled={isExporting || activeSelectedCount === 0}
              onClick={handleClearSelection}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 font-semibold text-[#57534E] bg-white border border-[#D6CEBE] rounded-md hover:bg-[#F2EDE4] disabled:opacity-50"
            >
              <Square className="w-3.5 h-3.5" />
              <span>Clear</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={isExporting || activeSelectedCount === 0}
              onClick={() => runBulkExport('pdf')}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-[#9A3412] rounded-lg hover:bg-[#7C2D12] disabled:opacity-50"
            >
              <FileDown className="w-4 h-4" />
              <span>Download Bulk PDF ({activeSelectedCount})</span>
            </button>
            <button
              type="button"
              disabled={isExporting || activeSelectedCount === 0}
              onClick={() => runBulkExport('jpg-sheet')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold text-white bg-[#1E3A8A] rounded-lg hover:bg-[#172554] disabled:opacity-50"
            >
              <FileImage className="w-4 h-4" />
              <span>Download JPG Sheets</span>
            </button>
            <button
              type="button"
              disabled={isExporting || activeSelectedCount === 0}
              onClick={() => runBulkExport('jpg-individual')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#1C1917] bg-white border border-[#D6CEBE] rounded-lg hover:bg-[#F2EDE4] disabled:opacity-50"
            >
              <FileImage className="w-4 h-4 text-[#15803D]" />
              <span>Individual JPGs ({activeSelectedCount})</span>
            </button>
          </div>
        </div>

        {/* Live Progress / Feedback Banners */}
        {isExporting && (
          <div className="p-3.5 rounded-xl bg-[#EFF6FF] border border-[#BFDBFE] space-y-2">
            <div className="flex items-center justify-between gap-2 text-xs font-semibold text-[#1E3A8A]">
              <span className="inline-flex items-center gap-2">
                <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                <span>{progressText || 'Preparing bulk I-Cards...'}</span>
              </span>
              <button
                type="button"
                onClick={() => {
                  cancelRef.current = true;
                }}
                className="px-2.5 py-1 text-[11px] font-bold text-[#B91C1C] bg-white border border-[#FECACA] rounded hover:bg-[#FEF2F2]"
              >
                Cancel
              </button>
            </div>
            <div className="w-full h-2 bg-[#DBEAFE] rounded-full overflow-hidden">
              <div
                className="h-full bg-[#1E3A8A] transition-all duration-200"
                style={{ width: `${Math.max(4, progressPct)}%` }}
              />
            </div>
          </div>
        )}

        {exportMessage && !isExporting && (
          <div className="px-3.5 py-2.5 rounded-lg bg-[#F0FDF4] border border-[#BBF7D0] text-xs font-semibold text-[#15803D]">
            {exportMessage}
          </div>
        )}

        {exportError && (
          <div className="px-3.5 py-2.5 rounded-lg bg-[#FEF2F2] border border-[#FECACA] text-xs font-semibold text-[#B91C1C]">
            {exportError}
          </div>
        )}
      </div>

      {/* Checklist Table */}
      <div className="bg-white border border-[#E5E0D8] rounded-xl p-4 sm:p-5 overflow-x-auto">
        {target === 'staff' ? (
          filteredStaff.length === 0 ? (
            <p className="text-xs text-[#57534E] text-center py-6">
              No staff records match the current search/filter.
            </p>
          ) : (
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-[#E5E0D8] uppercase text-[#78716C]">
                  <th className="py-2 pr-3 w-8">Select</th>
                  <th className="py-2 pr-3">Staff Name &amp; Designation</th>
                  <th className="py-2 pr-3">Emp ID / PRAN / Cadre</th>
                  <th className="py-2 pr-3">Blood &amp; Mobile</th>
                  <th className="py-2 pr-3">Status</th>
                  <th className="py-2 text-right">Preview</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E0D8]">
                {filteredStaff.map((st) => {
                  const status = resolveApprovalStatus(st.approvalStatus, st.downloadApproved ?? true);
                  const checked = selectedStaffIds.has(st.id);
                  return (
                    <tr
                      key={st.id}
                      onClick={() => !isExporting && toggleStaffSelection(st.id)}
                      className={`cursor-pointer transition-colors ${
                        checked ? 'bg-[#FFFBF5]' : 'hover:bg-[#FBF9F5]'
                      }`}
                    >
                      <td className="py-2.5 pr-3" onClick={(e) => e.stopPropagation()}>
                        <input
                          type="checkbox"
                          checked={checked}
                          disabled={isExporting}
                          aria-label={`Select ${st.name}`}
                          onChange={() => toggleStaffSelection(st.id)}
                          className="w-4 h-4 accent-[#9A3412] rounded cursor-pointer"
                        />
                      </td>
                      <td className="py-2.5 pr-3">
                        <div className="flex items-center gap-2.5">
                          <img
                            src={st.photoDataUrl || SCHOOL_IMAGES.teacherMale}
                            alt={st.name}
                            className="w-9 h-10 rounded bg-white object-contain object-top border border-[#D6CEBE] shrink-0 p-[1px]"
                          />
                          <div>
                            <p className="font-semibold text-[#1C1917]">{st.name}</p>
                            <p className="text-[11px] text-[#57534E]">
                              {st.designation} · {st.subject}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="py-2.5 pr-3 font-mono-tabular">
                        <p className="font-semibold text-[#1C1917]">{st.staffCode}</p>
                        <p className="text-[11px] text-[#1E3A8A]">
                          {st.teacherType} {st.pranNumber ? `· PRAN ${st.pranNumber}` : ''}
                        </p>
                      </td>
                      <td className="py-2.5 pr-3 font-mono-tabular">
                        <span className="font-semibold text-[#9A3412]">
                          {st.bloodGroup?.trim() || '—'}
                        </span>
                        <span className="block text-[11px] text-[#57534E]">
                          {st.mobileForIdCard || settings.phone}
                        </span>
                      </td>
                      <td className="py-2.5 pr-3 whitespace-nowrap">
                        <span
                          className={`inline-block px-2 py-0.5 rounded text-[10.5px] font-semibold ${
                            status === 'Approved'
                              ? 'bg-[#F0FDF4] text-[#15803D] border border-[#BBF7D0]'
                              : status === 'Rejected'
                              ? 'bg-[#FEF2F2] text-[#B91C1C] border border-[#FECACA]'
                              : 'bg-[#FFFBEB] text-[#B45309] border border-[#FDE68A]'
                          }`}
                        >
                          {status}
                        </span>
                      </td>
                      <td className="py-2.5 text-right" onClick={(e) => e.stopPropagation()}>
                        <button
                          type="button"
                          onClick={() => {
                            setPreviewStudent(null);
                            setPreviewStaff(st);
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-[#1E3A8A] bg-[#EFF6FF] border border-[#BFDBFE] rounded hover:bg-[#DBEAFE]"
                        >
                          <Eye className="w-3 h-3" />
                          <span>Preview</span>
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )
        ) : filteredStudents.length === 0 ? (
          <p className="text-xs text-[#57534E] text-center py-6">
            No student records match the current search/filter.
          </p>
        ) : (
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-[#E5E0D8] uppercase text-[#78716C]">
                <th className="py-2 pr-3 w-8">Select</th>
                <th className="py-2 pr-3">Student Name &amp; Father</th>
                <th className="py-2 pr-3">Admission No / Class / Roll</th>
                <th className="py-2 pr-3">Blood &amp; Mobile</th>
                <th className="py-2 pr-3">Status</th>
                <th className="py-2 text-right">Preview</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E0D8]">
              {filteredStudents.map((adm) => {
                const status = resolveApprovalStatus(
                  adm.approvalStatus || adm.status,
                  adm.downloadApproved ?? adm.status === 'Approved'
                );
                const checked = selectedStudentIds.has(adm.id);
                return (
                  <tr
                    key={adm.id}
                    onClick={() => !isExporting && toggleStudentSelection(adm.id)}
                    className={`cursor-pointer transition-colors ${
                      checked ? 'bg-[#F5F8FF]' : 'hover:bg-[#FBF9F5]'
                    }`}
                  >
                    <td className="py-2.5 pr-3" onClick={(e) => e.stopPropagation()}>
                      <input
                        type="checkbox"
                        checked={checked}
                        disabled={isExporting}
                        aria-label={`Select ${adm.studentName}`}
                        onChange={() => toggleStudentSelection(adm.id)}
                        className="w-4 h-4 accent-[#1E3A8A] rounded cursor-pointer"
                      />
                    </td>
                    <td className="py-2.5 pr-3">
                      <div className="flex items-center gap-2.5">
                        <img
                          src={adm.photoDataUrl || SCHOOL_IMAGES.classroom}
                          alt={adm.studentName}
                          className="w-9 h-10 rounded bg-white object-contain object-top border border-[#D6CEBE] shrink-0 p-[1px]"
                        />
                        <div>
                          <p className="font-semibold text-[#1C1917]">{adm.studentName}</p>
                          <p className="text-[11px] text-[#57534E]">S/o {adm.fatherName}</p>
                        </div>
                      </div>
                    </td>
                    <td className="py-2.5 pr-3 font-mono-tabular">
                      <p className="font-semibold text-[#1C1917]">{adm.admissionNo}</p>
                      <p className="text-[11px] text-[#1E3A8A]">
                        {adm.className} ({adm.stream || 'General'})
                        {adm.rollNo ? ` · Roll ${adm.rollNo}` : ''}
                      </p>
                    </td>
                    <td className="py-2.5 pr-3 font-mono-tabular">
                      <span className="font-semibold text-[#9A3412]">
                        {adm.bloodGroup?.trim() || '—'}
                      </span>
                      <span className="block text-[11px] text-[#57534E]">{adm.phone}</span>
                    </td>
                    <td className="py-2.5 pr-3 whitespace-nowrap">
                      <span
                        className={`inline-block px-2 py-0.5 rounded text-[10.5px] font-semibold ${
                          status === 'Approved'
                            ? 'bg-[#F0FDF4] text-[#15803D] border border-[#BBF7D0]'
                            : status === 'Rejected'
                            ? 'bg-[#FEF2F2] text-[#B91C1C] border border-[#FECACA]'
                            : 'bg-[#FFFBEB] text-[#B45309] border border-[#FDE68A]'
                        }`}
                      >
                        {status}
                      </span>
                    </td>
                    <td className="py-2.5 text-right" onClick={(e) => e.stopPropagation()}>
                      <button
                        type="button"
                        onClick={() => {
                          setPreviewStaff(null);
                          setPreviewStudent(adm);
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-[#1E3A8A] bg-[#EFF6FF] border border-[#BFDBFE] rounded hover:bg-[#DBEAFE]"
                      >
                        <Eye className="w-3 h-3" />
                        <span>Preview</span>
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      {/* Live Single Preview Modal Overlay */}
      {(previewStaff || previewStudent) && (
        <div className="fixed inset-0 z-[60] bg-black/60 flex items-center justify-center p-3">
          <div className="bg-white border border-[#D6CEBE] rounded-2xl max-w-4xl w-full max-h-[90vh] flex flex-col overflow-hidden shadow-2xl">
            <div className="px-4 py-3 border-b border-[#E5E0D8] flex items-center justify-between">
              <h4 className="font-display text-base font-bold text-[#1C1917]">
                {previewStaff
                  ? `Staff I-Card Preview: ${previewStaff.name}`
                  : `Student I-Card Preview: ${previewStudent?.studentName}`}
              </h4>
              <button
                type="button"
                onClick={() => {
                  setPreviewStaff(null);
                  setPreviewStudent(null);
                }}
                aria-label="Close I-Card Preview"
                className="p-1.5 rounded-lg hover:bg-[#F2EDE4] text-[#1C1917]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 sm:p-6 overflow-y-auto flex justify-center bg-[#FBF9F5]">
              {previewStaff && (
                <StaffIdentityCardPair
                  card={mapStaffToCardData(previewStaff, settings)}
                  settings={settings}
                  logoUrl={logoUrl}
                  isApproved={
                    resolveApprovalStatus(
                      previewStaff.approvalStatus,
                      previewStaff.downloadApproved ?? true
                    ) === 'Approved'
                  }
                />
              )}
              {previewStudent && (
                <StudentIdentityCard
                  student={previewStudent}
                  settings={settings}
                  logoUrl={logoUrl}
                />
              )}
            </div>
          </div>
        </div>
      )}

      {/* Offscreen Fixed-Width Rasterization Stage (1 Batch/Card at a Time) */}
      {captureStage && (
        <div
          aria-hidden="true"
          className="fixed -left-[16000px] top-0 pointer-events-none select-none opacity-100"
        >
          <div
            ref={stageRef}
            data-stage-key={captureStage.key}
            className={`bg-white ${
              captureStage.kind === 'staff'
                ? 'w-[790px] p-4 space-y-5'
                : captureStage.mode === 'sheet'
                ? 'w-[790px] p-5 space-y-4'
                : 'w-[400px] p-5 flex justify-center'
            }`}
          >
            {captureStage.mode === 'sheet' && (
              <div className="flex items-center justify-between border-b border-[#D6CEBE] pb-2 text-[11px] font-semibold text-[#44403C]">
                <span>
                  {settings.schoolNameEn} ({settings.schoolNameHi})
                </span>
                <span className="font-mono-tabular text-[#9A3412]">
                  {captureStage.kind === 'staff'
                    ? 'OFFICIAL STAFF I-CARD PRINT SHEET'
                    : 'OFFICIAL STUDENT I-CARD PRINT SHEET'}
                </span>
              </div>
            )}

            {captureStage.kind === 'staff' && (
              <div className="space-y-5">
                {captureStage.staffBatch.map((st, idx) => (
                  <div
                    key={st.id}
                    className={
                      captureStage.mode === 'sheet' && idx > 0
                        ? 'pt-4 border-t-2 border-dashed border-[#D6CEBE]'
                        : ''
                    }
                  >
                    <StaffIdentityCardPair
                      card={mapStaffToCardData(st, settings)}
                      settings={settings}
                      logoUrl={logoUrl}
                      forceTwoColumn
                      isApproved={
                        resolveApprovalStatus(st.approvalStatus, st.downloadApproved ?? true) ===
                        'Approved'
                      }
                    />
                  </div>
                ))}
              </div>
            )}

            {captureStage.kind === 'student' && (
              <div
                className={
                  captureStage.mode === 'sheet'
                    ? 'grid grid-cols-2 gap-5 justify-items-center'
                    : 'flex justify-center'
                }
              >
                {captureStage.studentBatch.map((adm) => (
                  <StudentIdentityCard
                    key={adm.id}
                    student={adm}
                    settings={settings}
                    logoUrl={logoUrl}
                    className="w-[360px]"
                  />
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

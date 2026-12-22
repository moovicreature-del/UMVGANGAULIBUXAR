import React, { useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ClipboardPaste,
  Copy,
  Download,
  ExternalLink,
  FileSpreadsheet,
  GraduationCap,
  Loader2,
  ShieldCheck,
  Upload,
  Users,
} from 'lucide-react';
import { useLanguage } from '../contexts/LanguageContext';
import { AdmissionRecord, PortalSection, SchoolSettings } from '../types';
import { SaveApprovalOptions } from '../hooks/useVidyalayaDataStore9';
import { triggerBlobDownload } from '../utils/pdfPosterBuilder';
import { getCurrentFinancialYearInfo } from '../types/tdsForm';

const ESHIKSHAKOSH_LOGIN_URL = 'https://eshikshakosh.bihar.gov.in/login';

interface EShikshakoshPortalProps {
  settings: SchoolSettings;
  admissions: AdmissionRecord[];
  liveAdmissions?: AdmissionRecord[];
  activeClasses?: string[];
  isClassActive?: (className: string) => boolean;
  isAdmin: boolean;
  onSubmitAdmission: (
    record: Omit<AdmissionRecord, 'id' | 'status'>,
    options?: SaveApprovalOptions
  ) => Promise<AdmissionRecord | void>;
  onNavigate: (section: PortalSection) => void;
  onBackToHome?: () => void;
}

interface ParsedStudentRow {
  tempId: string;
  admissionNo: string;
  studentName: string;
  fatherName: string;
  motherName: string;
  dob: string;
  gender: 'Male' | 'Female' | 'Other';
  className: string;
  stream: string;
  rollNo: string;
  category: 'General' | 'OBC' | 'EBC' | 'SC' | 'ST';
  aadharLast4: string;
  apaarId: string;
  phone: string;
  address: string;
  bloodGroup: string;
  academicYear: string;
  isDuplicate: boolean;
}

const CLASS_ORDER = [
  'Class 1',
  'Class 2',
  'Class 3',
  'Class 4',
  'Class 5',
  'Class 6',
  'Class 7',
  'Class 8',
  'Class 9',
  'Class 10',
  'Class 11',
  'Class 12',
];

function normalizeClassLabel(raw: string, fallbackClass: string): string {
  const cleaned = raw.trim().toUpperCase().replace(/[^A-Z0-9\s]/g, ' ').replace(/\s+/g, ' ');
  if (!cleaned) return fallbackClass;

  const romanMap: Record<string, string> = {
    I: 'Class 1',
    II: 'Class 2',
    III: 'Class 3',
    IV: 'Class 4',
    V: 'Class 5',
    VI: 'Class 6',
    VII: 'Class 7',
    VIII: 'Class 8',
    IX: 'Class 9',
    X: 'Class 10',
    XI: 'Class 11',
    XII: 'Class 12',
  };

  const numMatch = cleaned.match(/\b(1[0-2]|[1-9])(?:ST|ND|RD|TH)?\b/);
  if (numMatch) return `Class ${numMatch[1]}`;

  for (const token of cleaned.split(' ')) {
    if (romanMap[token]) return romanMap[token];
  }

  return raw.trim() || fallbackClass;
}

function normalizeGender(raw: string): 'Male' | 'Female' | 'Other' {
  const g = raw.trim().toLowerCase();
  if (g.startsWith('f') || g.includes('girl') || g.includes('महिला') || g.includes('बालिका')) {
    return 'Female';
  }
  if (g.startsWith('m') || g.includes('boy') || g.includes('पुरुष') || g.includes('बालक')) {
    return 'Male';
  }
  return 'Other';
}

function normalizeCategory(raw: string): 'General' | 'OBC' | 'EBC' | 'SC' | 'ST' {
  const c = raw.trim().toUpperCase();
  if (c.includes('EBC') || c.includes('BC-1') || c.includes('BC-I') || c.includes('BC1') || c.includes('अत्यंत')) {
    return 'EBC';
  }
  if (c.includes('OBC') || c.includes('BC-2') || c.includes('BC-II') || c.includes('BC2') || c === 'BC' || c.includes('पिछड़ा')) {
    return 'OBC';
  }
  if (c.includes('ST') || c.includes('जनजाति')) return 'ST';
  if (c.includes('SC') || c.includes('जाति')) return 'SC';
  return 'General';
}

function normalizeDob(raw: string): string {
  const val = raw.trim();
  if (!val) return '';
  const iso = val.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/);
  if (iso) {
    return `${iso[3].padStart(2, '0')}/${iso[2].padStart(2, '0')}/${iso[1]}`;
  }
  const dmy = val.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/);
  if (dmy) {
    return `${dmy[1].padStart(2, '0')}/${dmy[2].padStart(2, '0')}/${dmy[3]}`;
  }
  return val;
}

function splitDelimitedLine(line: string, delimiter: string): string[] {
  const cells: string[] = [];
  let current = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === delimiter && !inQuotes) {
      cells.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  cells.push(current.trim());
  return cells;
}

function detectDelimiter(sampleLine: string): string {
  const tabs = (sampleLine.match(/\t/g) || []).length;
  const commas = (sampleLine.match(/,/g) || []).length;
  const semis = (sampleLine.match(/;/g) || []).length;
  if (tabs >= commas && tabs >= semis && tabs > 0) return '\t';
  if (semis > commas && semis > 0) return ';';
  return ',';
}

function matchHeaderKey(header: string): keyof Omit<ParsedStudentRow, 'tempId' | 'isDuplicate'> | null {
  const h = header.toLowerCase().trim().replace(/[^a-z0-9\u0900-\u097f]+/g, ' ');
  if (!h) return null;
  if (h.includes('apaar') || h.includes('pen') || h.includes('अपार')) return 'apaarId';
  if (h.includes('aadhar') || h.includes('aadhaar') || h.includes('आधार') || h.includes('uid')) return 'aadharLast4';
  if (h.includes('father') || h.includes('पिता')) return 'fatherName';
  if (h.includes('mother') || h.includes('माता')) return 'motherName';
  if (h.includes('student name') || h === 'name' || h.includes('pupil') || h.includes('छात्र') || h.includes('नाम')) return 'studentName';
  if (h.includes('admission') || h.includes('adm') || h.includes('reg') || h.includes('नामांकन') || h.includes('student id') || h.includes('unique id')) return 'admissionNo';
  if (h.includes('roll') || h.includes('क्रमांक') || h.includes('रोल')) return 'rollNo';
  if (h.includes('class') || h.includes('grade') || h.includes('std') || h.includes('कक्षा')) return 'className';
  if (h.includes('stream') || h.includes('subject') || h.includes('faculty') || h.includes('संकाय')) return 'stream';
  if (h.includes('dob') || h.includes('birth') || h.includes('जन्म')) return 'dob';
  if (h.includes('gender') || h.includes('sex') || h.includes('लिंग')) return 'gender';
  if (h.includes('category') || h.includes('caste') || h.includes('social') || h.includes('कोटि') || h.includes('जाति')) return 'category';
  if (h.includes('mobile') || h.includes('phone') || h.includes('contact') || h.includes('मोबाइल')) return 'phone';
  if (h.includes('address') || h.includes('village') || h.includes('पता') || h.includes('ग्राम')) return 'address';
  if (h.includes('blood') || h.includes('रक्त')) return 'bloodGroup';
  if (h.includes('session') || h.includes('year') || h.includes('सत्र')) return 'academicYear';
  return null;
}

export const EShikshakoshPortal: React.FC<EShikshakoshPortalProps> = ({
  settings,
  admissions,
  liveAdmissions,
  isClassActive,
  isAdmin,
  onSubmitAdmission,
  onNavigate,
  onBackToHome,
}) => {
  const { t } = useLanguage();
  const currentFy = useMemo(() => getCurrentFinancialYearInfo(), []);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [copiedUdise, setCopiedUdise] = useState(false);
  const [rawText, setRawText] = useState('');
  const [defaultClass, setDefaultClass] = useState('Class 9');
  const [defaultStream, setDefaultStream] = useState('General');
  const [defaultSession, setDefaultSession] = useState(currentFy.fyShort);
  const [previewClassFilter, setPreviewClassFilter] = useState<string>('ALL');
  const [fileName, setFileName] = useState('');
  const [skipDuplicates, setSkipDuplicates] = useState(true);
  const [isImporting, setIsImporting] = useState(false);
  const [importStatus, setImportStatus] = useState('');
  const [importError, setImportError] = useState('');
  const [importedCount, setImportedCount] = useState<number | null>(null);

  const displayedAdmissions = liveAdmissions ?? admissions;

  const existingClassCounts = useMemo(() => {
    const map = new Map<string, { live: number; total: number }>();
    ['Class 9', 'Class 10', 'Class 11', 'Class 12'].forEach((cls) => {
      map.set(cls, { live: 0, total: 0 });
    });
    admissions.forEach((a) => {
      const cls = normalizeClassLabel(a.className || '', 'Other');
      const entry = map.get(cls) || { live: 0, total: 0 };
      entry.total += 1;
      map.set(cls, entry);
    });
    displayedAdmissions.forEach((a) => {
      const cls = normalizeClassLabel(a.className || '', 'Other');
      const entry = map.get(cls) || { live: 0, total: 0 };
      entry.live += 1;
      map.set(cls, entry);
    });
    return Array.from(map.entries()).sort((a, b) => {
      const ia = CLASS_ORDER.indexOf(a[0]);
      const ib = CLASS_ORDER.indexOf(b[0]);
      if (ia !== -1 && ib !== -1) return ia - ib;
      if (ia !== -1) return -1;
      if (ib !== -1) return 1;
      return a[0].localeCompare(b[0]);
    });
  }, [admissions, displayedAdmissions]);

  const parsedRows = useMemo<ParsedStudentRow[]>(() => {
    const trimmed = rawText.trim();
    if (!trimmed) return [];

    const lines = trimmed
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    if (lines.length === 0) return [];

    const delimiter = detectDelimiter(lines[0]);
    const firstCells = splitDelimitedLine(lines[0], delimiter);
    const mappedHeaders = firstCells.map((c) => matchHeaderKey(c));
    const hasHeaderRow = mappedHeaders.filter(Boolean).length >= 2;

    const existingAdmNos = new Set(
      admissions.map((a) => (a.admissionNo || '').trim().toLowerCase()).filter(Boolean)
    );
    const existingKeys = new Set(
      admissions.map(
        (a) =>
          `${(a.studentName || '').trim().toLowerCase()}|${(a.fatherName || '')
            .trim()
            .toLowerCase()}|${normalizeClassLabel(a.className || '', '').toLowerCase()}`
      )
    );

    const dataLines = hasHeaderRow ? lines.slice(1) : lines;
    const rows: ParsedStudentRow[] = [];

    dataLines.forEach((line, idx) => {
      const cols = splitDelimitedLine(line, delimiter);
      if (cols.every((c) => !c)) return;

      const draft: Record<string, string> = {};
      if (hasHeaderRow) {
        mappedHeaders.forEach((key, cIdx) => {
          if (key && cols[cIdx] !== undefined) {
            draft[key] = cols[cIdx];
          }
        });
      } else {
        // Fallback positional format: Name, Father, Mother, Class, Roll, AdmNo, DOB, Gender, Category, Mobile, Address
        draft.studentName = cols[0] || '';
        draft.fatherName = cols[1] || '';
        draft.motherName = cols[2] || '';
        draft.className = cols[3] || '';
        draft.rollNo = cols[4] || '';
        draft.admissionNo = cols[5] || '';
        draft.dob = cols[6] || '';
        draft.gender = cols[7] || '';
        draft.category = cols[8] || '';
        draft.phone = cols[9] || '';
        draft.address = cols[10] || '';
      }

      const studentName = (draft.studentName || '').trim();
      if (!studentName) return;

      const fatherName = (draft.fatherName || '').trim();
      const className = normalizeClassLabel(draft.className || '', defaultClass);
      const admRaw = (draft.admissionNo || '').trim();
      const admissionNo =
        admRaw ||
        `ESK-${className.replace(/\D+/g, '') || '0'}-${Date.now().toString().slice(-4)}-${idx + 1}`;
      const aadharClean = (draft.aadharLast4 || '').replace(/\D+/g, '').slice(-4);
      const phoneClean = (draft.phone || '').replace(/\D+/g, '').slice(-10);

      const isDuplicate =
        (Boolean(admRaw) && existingAdmNos.has(admRaw.toLowerCase())) ||
        existingKeys.has(
          `${studentName.toLowerCase()}|${fatherName.toLowerCase()}|${className.toLowerCase()}`
        );

      rows.push({
        tempId: `${idx}-${studentName}`,
        admissionNo,
        studentName,
        fatherName,
        motherName: (draft.motherName || '').trim(),
        dob: normalizeDob(draft.dob || ''),
        gender: normalizeGender(draft.gender || ''),
        className,
        stream: (draft.stream || '').trim() || defaultStream,
        rollNo: (draft.rollNo || '').trim(),
        category: normalizeCategory(draft.category || ''),
        aadharLast4: aadharClean,
        apaarId: (draft.apaarId || '').trim(),
        phone: phoneClean,
        address: (draft.address || '').trim() || settings.address,
        bloodGroup: (draft.bloodGroup || '').trim(),
        academicYear: (draft.academicYear || '').trim() || defaultSession,
        isDuplicate,
      });
    });

    return rows;
  }, [rawText, admissions, defaultClass, defaultStream, defaultSession, settings.address]);

  const classWisePreviewCounts = useMemo(() => {
    const map = new Map<string, { total: number; fresh: number; dup: number }>();
    parsedRows.forEach((r) => {
      const entry = map.get(r.className) || { total: 0, fresh: 0, dup: 0 };
      entry.total += 1;
      if (r.isDuplicate) entry.dup += 1;
      else entry.fresh += 1;
      map.set(r.className, entry);
    });
    return Array.from(map.entries()).sort((a, b) => {
      const ia = CLASS_ORDER.indexOf(a[0]);
      const ib = CLASS_ORDER.indexOf(b[0]);
      if (ia !== -1 && ib !== -1) return ia - ib;
      if (ia !== -1) return -1;
      if (ib !== -1) return 1;
      return a[0].localeCompare(b[0]);
    });
  }, [parsedRows]);

  const visiblePreviewRows = useMemo(() => {
    if (previewClassFilter === 'ALL') return parsedRows;
    return parsedRows.filter((r) => r.className === previewClassFilter);
  }, [parsedRows, previewClassFilter]);

  const rowsToImport = useMemo(
    () => (skipDuplicates ? parsedRows.filter((r) => !r.isDuplicate) : parsedRows),
    [parsedRows, skipDuplicates]
  );

  const handleCopyUdise = async () => {
    try {
      await navigator.clipboard.writeText(settings.udiseCode || '');
      setCopiedUdise(true);
      window.setTimeout(() => setCopiedUdise(false), 2000);
    } catch {
      setCopiedUdise(false);
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImportError('');
    setImportedCount(null);
    setFileName(file.name);
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setRawText(reader.result);
        setPreviewClassFilter('ALL');
      }
    };
    reader.onerror = () => {
      setImportError(
        t('Could not read file. Please upload a .csv or .txt file.', 'फ़ाइल पढ़ने में समस्या आई। कृपया .csv या .txt फ़ाइल चुनें।')
      );
    };
    reader.readAsText(file);
  };

  const handleDownloadSampleCsv = () => {
    const sample = [
      'Student Name,Father Name,Mother Name,Class,Stream,Roll No,Admission No,APAAR ID,DOB,Gender,Category,Mobile,Address',
      `Sample Student Name,Father Name,Mother Name,Class 9,General,1,ADM-2026-001,,15/08/2011,Male,OBC,,${settings.address.replace(/,/g, ' ')}`,
    ].join('\n');
    const blob = new Blob([sample], { type: 'text/csv;charset=utf-8;' });
    triggerBlobDownload(blob, 'e-shikshakosh-student-import-template.csv');
  };

  const handleImportClassWise = async () => {
    if (rowsToImport.length === 0) return;
    setIsImporting(true);
    setImportError('');
    setImportedCount(null);
    let success = 0;

    try {
      for (let i = 0; i < rowsToImport.length; i++) {
        const r = rowsToImport[i];
        setImportStatus(
          t(
            `Copying student ${i + 1} of ${rowsToImport.length} (${r.className})...`,
            `छात्र ${i + 1} / ${rowsToImport.length} (${r.className}) कॉपी हो रहा है...`
          )
        );
        await onSubmitAdmission(
          {
            admissionNo: r.admissionNo,
            studentName: r.studentName,
            fatherName: r.fatherName || '-',
            motherName: r.motherName || '-',
            dob: r.dob || '',
            gender: r.gender,
            className: r.className,
            stream: r.stream || 'General',
            rollNo: r.rollNo || '',
            category: r.category,
            aadharLast4: r.aadharLast4 || '',
            apaarId: r.apaarId || '',
            phone: r.phone || '',
            address: r.address || settings.address,
            bloodGroup: r.bloodGroup || '',
            previousSchool: 'e-Shikshakosh Bihar',
            academicYear: r.academicYear || defaultSession,
          },
          { forcePending: true }
        );
        success += 1;
      }

      setImportedCount(success);
      setImportStatus(
        t(
          `${success} students uploaded class-wise as Pending. Open Admin Login → Class Data Live/Off to approve & activate each class so it goes live.`,
          `${success} छात्र कक्षा-वार Pending के रूप में सेव हो गए हैं। डेटा लाइव करने के लिए एडमिन लॉगिन → कक्षा-वार छात्र लाइव/बंद (Class Data Live/Off) से कक्षा को Approve & Activate करें।`
        )
      );
      setRawText('');
      setFileName('');
      setPreviewClassFilter('ALL');
    } catch (err) {
      console.error('e-Shikshakosh import error:', err);
      setImportError(
        t(
          'Some students could not be saved. Please check your internet connection and retry.',
          'कुछ छात्रों का डेटा सेव नहीं हो पाया। कृपया इंटरनेट जाँचें और पुनः प्रयास करें।'
        )
      );
    } finally {
      setIsImporting(false);
    }
  };

  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      {/* Hero / Official e-Shikshakosh Login Card */}
      <div className="bg-white border border-[#E5E0D8] rounded-xl overflow-hidden">
        <div className="bg-[#172554] text-white px-6 py-6 sm:px-8 sm:py-7 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <p className="text-xs uppercase tracking-widest text-[#FDE68A] font-bold">
              {t('Bihar Education Department · Official Portal', 'बिहार शिक्षा विभाग · आधिकारिक पोर्टल')}
            </p>
            <h1 className="font-display text-2xl sm:text-3xl font-bold leading-tight">
              {t('e-Shikshakosh Bihar Login & Student Sync', 'ई-शिक्षाकोष बिहार लॉगिन एवं कक्षा-वार छात्र डेटा सिंक')}
            </h1>
            <p className="text-sm text-[#DBEAFE] leading-relaxed">
              {t(
                'Open the official e-Shikshakosh Bihar School Login portal safely, then upload or paste your exported student list to organize all students class-wise inside this school software.',
                'आधिकारिक ई-शिक्षाकोष बिहार स्कूल लॉगिन पोर्टल सुरक्षित रूप से खोलें, फिर वहाँ से डाउनलोड की गई छात्र सूची (CSV/Excel) यहाँ अपलोड या पेस्ट करके सभी छात्रों को एक क्लिक में कक्षा-वार इस सॉफ्टवेयर में कॉपी करें।'
              )}
            </p>
          </div>

          <div className="flex flex-col sm:flex-row lg:flex-col items-stretch sm:items-center lg:items-end gap-3 shrink-0">
            <a
              href={ESHIKSHAKOSH_LOGIN_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-bold rounded-lg bg-[#FDE68A] text-[#172554] hover:bg-[#FCD34D] transition-colors whitespace-nowrap"
            >
              <ExternalLink className="w-4 h-4" />
              <span>{t('Open e-Shikshakosh Login', 'ई-शिक्षाकोष लॉगिन खोलें')}</span>
            </a>

            <button
              type="button"
              onClick={handleCopyUdise}
              className="inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg border border-[#93C5FD]/50 bg-[#1E3A8A] text-white hover:bg-[#1D4ED8] transition-colors whitespace-nowrap font-mono-tabular"
            >
              {copiedUdise ? <CheckCircle2 className="w-3.5 h-3.5 text-[#86EFAC]" /> : <Copy className="w-3.5 h-3.5" />}
              <span>
                {copiedUdise
                  ? t(`Copied UDISE: ${settings.udiseCode}`, `UDISE कॉपी हुआ: ${settings.udiseCode}`)
                  : t(`Copy UDISE: ${settings.udiseCode}`, `UDISE कॉपी करें: ${settings.udiseCode}`)}
              </span>
            </button>
          </div>
        </div>

        {/* Security & Direct API Transparency Notice */}
        <div className="px-6 py-4 bg-[#FFFBEB] border-t border-[#FDE68A] flex items-start gap-3">
          <ShieldCheck className="w-5 h-5 text-[#92400E] shrink-0 mt-0.5" />
          <p className="text-xs sm:text-sm text-[#78350F] leading-relaxed">
            <strong>{t('Important Security Note:', 'महत्वपूर्ण सुरक्षा सूचना:')}</strong>{' '}
            {t(
              'Because eshikshakosh.bihar.gov.in is a protected government portal (with Captcha, private login session, and no public sync API), this website never asks for your e-Shikshakosh password and cannot automatically read data after login. Use the official Login button above, export your class-wise student CSV/Excel sheet, and import it securely below.',
              'eshikshakosh.bihar.gov.in एक सुरक्षित बिहार सरकारी पोर्टल है (जिसमें कैप्चा, प्राइवेट सेशन और कोई पब्लिक API नहीं है), इसलिए यह वेबसाइट आपका ई-शिक्षाकोष पासवर्ड नहीं माँगती और सीधे लॉगिन से डेटा स्वतः नहीं खींच सकती। ऊपर दिए गए आधिकारिक लॉगिन बटन से स्कूल लॉगिन करें, छात्र सूची (CSV/Excel) डाउनलोड करें, और नीचे 1 क्लिक में कक्षा-वार कॉपी करें।'
            )}
          </p>
        </div>
      </div>

      {/* Current Software Class-Wise Student Counts */}
      <div className="bg-white border border-[#E5E0D8] rounded-xl p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Users className="w-5 h-5 text-[#1E3A8A]" />
            <div>
              <h2 className="font-display text-lg font-bold text-[#1C1917]">
                {t('Current Students in Portal (Class-Wise)', 'सॉफ्टवेयर में वर्तमान छात्र संख्या (कक्षा-वार)')}
              </h2>
              <p className="text-xs text-[#57534E]">
                {isAdmin
                  ? t(
                      `${displayedAdmissions.length} Live / ${admissions.length} Total uploaded. Only Admin-approved & activated classes appear live to users.`,
                      `${displayedAdmissions.length} लाइव / कुल ${admissions.length} अपलोड। केवल एडमिन द्वारा अनुमोदित एवं सक्रिय कक्षाएँ ही लाइव दिखेंगी।`
                    )
                  : t(
                      `${displayedAdmissions.length} approved live student records across activated classes.`,
                      `सक्रिय व अनुमोदित कक्षाओं में कुल ${displayedAdmissions.length} लाइव छात्र रिकॉर्ड।`
                    )}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onNavigate('admission-id')}
            className="px-3.5 py-2 text-xs font-semibold rounded-lg border border-[#1E3A8A] text-[#1E3A8A] bg-white hover:bg-[#EFF6FF]"
          >
            {t('View Student Records & I-Cards →', 'छात्र रिकॉर्ड व आई-कार्ड देखें →')}
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-3">
          {existingClassCounts.length === 0 ? (
            <p className="col-span-full text-xs text-[#78716C]">
              {t('No student records found yet.', 'अभी कोई छात्र रिकॉर्ड उपलब्ध नहीं है।')}
            </p>
          ) : (
            existingClassCounts.map(([cls, info]) => {
              const active = isClassActive ? isClassActive(cls) : true;
              return (
                <div
                  key={cls}
                  className={`rounded-lg px-3.5 py-3 flex flex-col gap-1 border ${
                    active
                      ? 'bg-[#F0FDF4] border-[#BBF7D0]'
                      : 'bg-[#FBF9F5] border-[#E5E0D8]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-[#1C1917]">{cls}</span>
                    <span className="text-sm font-extrabold font-mono-tabular text-[#1E3A8A]">
                      {info.live}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-[10px] font-semibold">
                    <span className={active ? 'text-[#15803D]' : 'text-[#B91C1C]'}>
                      {active ? t('LIVE', 'सक्रिय') : t('OFF / Pending', 'बंद / लंबित')}
                    </span>
                    {isAdmin && info.total !== info.live && (
                      <span className="text-[#92400E]">
                        ({info.total} {t('uploaded', 'कुल')})
                      </span>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* 3-Step Class-Wise Student Importer */}
      <div className="bg-white border border-[#E5E0D8] rounded-xl p-6 space-y-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <h2 className="font-display text-xl font-bold text-[#1C1917] flex items-center gap-2">
              <FileSpreadsheet className="w-5 h-5 text-[#15803D]" />
              <span>
                {t(
                  'Copy / Import Students Class-Wise from e-Shikshakosh',
                  'ई-शिक्षाकोष से कक्षा-वार छात्र डेटा कॉपी / इम्पोर्ट करें'
                )}
              </span>
            </h2>
            <p className="text-xs sm:text-sm text-[#57534E]">
              {t(
                'Upload the exported CSV/TXT file or directly copy-paste rows from Excel / e-Shikshakosh table. Classes (9, IX, 10, X, 11, XI, 12, XII) are automatically detected and grouped.',
                'ई-शिक्षाकोष से डाउनलोड CSV फ़ाइल अपलोड करें या Excel/तालिका की पंक्तियाँ सीधे कॉपी-पेस्ट करें। कक्षाएँ (9, IX, 10, X, 11, XI, 12, XII) अपने-आप पहचानकर अलग-अलग व्यवस्थित हो जाएँगी।'
              )}
            </p>
          </div>
          <button
            type="button"
            onClick={handleDownloadSampleCsv}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg border border-[#D6CEBE] bg-white text-[#1C1917] hover:bg-[#F5F0E6]"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{t('Sample CSV Template', 'सैंपल CSV टेम्पलेट')}</span>
          </button>
        </div>

        {/* Defaults Row */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 bg-[#FBF9F5] border border-[#E5E0D8] rounded-xl p-4">
          <div>
            <label className="block text-xs font-semibold text-[#44403C] mb-1">
              {t('Default Class (if column missing)', 'डिफ़ॉल्ट कक्षा (यदि कॉलम न हो)')}
            </label>
            <select
              value={defaultClass}
              onChange={(e) => setDefaultClass(e.target.value)}
              className="w-full px-3 py-2 text-sm bg-white border border-[#D6CEBE] rounded-lg text-[#1C1917]"
            >
              {CLASS_ORDER.map((cls) => (
                <option key={cls} value={cls}>
                  {cls}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#44403C] mb-1">
              {t('Default Stream', 'डिफ़ॉल्ट संकाय (Stream)')}
            </label>
            <select
              value={defaultStream}
              onChange={(e) => setDefaultStream(e.target.value)}
              className="w-full px-3 py-2 text-sm bg-white border border-[#D6CEBE] rounded-lg text-[#1C1917]"
            >
              <option value="General">General</option>
              <option value="Science">Science</option>
              <option value="Arts">Arts</option>
              <option value="Commerce">Commerce</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#44403C] mb-1">
              {t('Academic Session', 'शैक्षणिक सत्र')}
            </label>
            <input
              type="text"
              value={defaultSession}
              onChange={(e) => setDefaultSession(e.target.value)}
              className="w-full px-3 py-2 text-sm bg-white border border-[#D6CEBE] rounded-lg text-[#1C1917]"
              placeholder={currentFy.fyShort}
            />
          </div>
        </div>

        {/* File Upload + Paste Box */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-4 space-y-3">
            <label className="flex flex-col items-center justify-center text-center gap-2 border-2 border-dashed border-[#93C5FD] bg-[#EFF6FF]/60 hover:bg-[#EFF6FF] rounded-xl p-6 cursor-pointer transition-colors h-full min-h-[180px]">
              <Upload className="w-7 h-7 text-[#1E3A8A]" />
              <span className="text-sm font-bold text-[#1E3A8A]">
                {t('Upload CSV / Excel-Exported File', 'CSV / Excel-एक्सपोर्ट फ़ाइल चुनें')}
              </span>
              <span className="text-xs text-[#57534E]">
                {t(
                  'Tip: In Excel, save as "CSV UTF-8 (.csv)" for Hindi/English names.',
                  'टिप: Excel फ़ाइल को "CSV UTF-8 (.csv)" के रूप में सेव करके चुनें।'
                )}
              </span>
              {fileName && (
                <span className="mt-1 text-xs font-semibold text-[#15803D] break-all">
                  {fileName}
                </span>
              )}
              <input
                ref={fileInputRef}
                type="file"
                accept=".csv,.tsv,.txt,text/csv,text/plain"
                className="hidden"
                onChange={handleFileUpload}
              />
            </label>
          </div>

          <div className="lg:col-span-8 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <label className="text-xs font-bold text-[#1C1917] inline-flex items-center gap-1.5">
                <ClipboardPaste className="w-4 h-4 text-[#1E3A8A]" />
                <span>
                  {t(
                    'Or Paste Copied Rows from e-Shikshakosh / Excel',
                    'या ई-शिक्षाकोष / Excel से कॉपी की गई पंक्तियाँ यहाँ पेस्ट करें'
                  )}
                </span>
              </label>
              {rawText && (
                <button
                  type="button"
                  onClick={() => {
                    setRawText('');
                    setFileName('');
                    setPreviewClassFilter('ALL');
                    setImportError('');
                    if (fileInputRef.current) fileInputRef.current.value = '';
                  }}
                  className="text-xs font-semibold text-[#991B1B] hover:underline"
                >
                  {t('Clear', 'साफ़ करें')}
                </button>
              )}
            </div>
            <textarea
              rows={7}
              value={rawText}
              onChange={(e) => {
                setRawText(e.target.value);
                setImportedCount(null);
              }}
              placeholder={t(
                'Paste header + student rows here (comma or tab separated)...\nExample:\nStudent Name,Father Name,Mother Name,Class,Roll No,Admission No,DOB,Gender,Category,Mobile\nRahul Kumar,Suresh Prasad,Sunita Devi,Class 9,1,ADM101,12/05/2011,Male,OBC,9876543210',
                'यहाँ हेडर सहित छात्र डेटा पेस्ट करें (CSV या Excel कॉपी-पेस्ट)...\nउदाहरण:\nStudent Name,Father Name,Mother Name,Class,Roll No,Admission No,DOB,Gender,Category,Mobile'
              )}
              className="w-full p-3 text-xs font-mono-tabular bg-white border border-[#D6CEBE] rounded-xl text-[#1C1917] focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]/25 focus:border-[#1E3A8A]"
            />
          </div>
        </div>

        {/* Status / Errors */}
        {importError && (
          <div className="flex items-start gap-2.5 p-3.5 rounded-lg bg-[#FEF2F2] border border-[#FCA5A5] text-xs font-semibold text-[#991B1B]">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{importError}</span>
          </div>
        )}

        {importStatus && !importError && (
          <div className="flex items-center gap-2.5 p-3.5 rounded-lg bg-[#ECFDF5] border border-[#86EFAC] text-xs font-semibold text-[#166534]">
            {isImporting ? (
              <Loader2 className="w-4 h-4 animate-spin shrink-0" />
            ) : (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            )}
            <span>{importStatus}</span>
            {importedCount !== null && !isImporting && (
              <button
                type="button"
                onClick={() => onNavigate('admission-id')}
                className="ml-auto px-3 py-1 rounded bg-[#15803D] text-white text-[11px] font-bold"
              >
                {t('Open Student Records →', 'छात्र सूची खोलें →')}
              </button>
            )}
          </div>
        )}

        {/* Live Class-Wise Preview & Import Action */}
        {parsedRows.length > 0 && (
          <div className="space-y-4 pt-4 border-t border-[#E5E0D8]">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="space-y-0.5">
                <h3 className="text-sm font-bold text-[#1E3A8A] flex items-center gap-1.5">
                  <GraduationCap className="w-4 h-4" />
                  <span>
                    {t(
                      `Class-Wise Preview (${parsedRows.length} rows detected · ${rowsToImport.length} ready to copy)`,
                      `कक्षा-वार प्रीव्यू (${parsedRows.length} छात्र मिले · ${rowsToImport.length} कॉपी के लिए तैयार)`
                    )}
                  </span>
                </h3>
                <label className="inline-flex items-center gap-2 text-xs text-[#44403C] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={skipDuplicates}
                    onChange={(e) => setSkipDuplicates(e.target.checked)}
                    className="rounded border-[#1E3A8A]"
                  />
                  <span>
                    {t(
                      'Skip students who already exist in this portal (by Admission No. or Name+Father+Class)',
                      'जो छात्र पहले से सॉफ्टवेयर में मौजूद हैं उन्हें छोड़ दें (डुप्लीकेट से बचें)'
                    )}
                  </span>
                </label>
              </div>

              <button
                type="button"
                disabled={isImporting || rowsToImport.length === 0}
                onClick={handleImportClassWise}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-bold rounded-lg bg-[#15803D] text-white hover:bg-[#166534] disabled:opacity-60 transition-colors"
              >
                {isImporting ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Users className="w-4 h-4" />
                )}
                <span>
                  {isImporting
                    ? t('Copying Class-Wise...', 'कक्षा-वार कॉपी हो रहा है...')
                    : t(
                        `Copy ${rowsToImport.length} Students Class-Wise`,
                        `${rowsToImport.length} छात्र कक्षा-वार कॉपी करें`
                      )}
                </span>
              </button>
            </div>

            {/* Class-Wise Filter Chips */}
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setPreviewClassFilter('ALL')}
                className={`px-3 py-1.5 text-xs font-semibold rounded-lg border ${
                  previewClassFilter === 'ALL'
                    ? 'bg-[#1E3A8A] text-white border-[#1E3A8A]'
                    : 'bg-white text-[#44403C] border-[#D6CEBE] hover:bg-[#F5F0E6]'
                }`}
              >
                {t('All Classes', 'सभी कक्षाएँ')} ({parsedRows.length})
              </button>
              {classWisePreviewCounts.map(([cls, info]) => (
                <button
                  key={cls}
                  type="button"
                  onClick={() => setPreviewClassFilter(cls)}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-lg border ${
                    previewClassFilter === cls
                      ? 'bg-[#1E3A8A] text-white border-[#1E3A8A]'
                      : 'bg-white text-[#44403C] border-[#D6CEBE] hover:bg-[#F5F0E6]'
                  }`}
                >
                  {cls}: {info.fresh} {t('new', 'नए')}
                  {info.dup > 0 ? ` · ${info.dup} ${t('dup', 'डुप्लीकेट')}` : ''}
                </button>
              ))}
            </div>

            <div className="overflow-x-auto border border-[#D6CEBE] rounded-lg max-h-[360px] overflow-y-auto">
              <table className="w-full text-xs border-collapse">
                <thead className="bg-[#F5F0E6] sticky top-0">
                  <tr>
                    <th className="p-2 border-b border-r border-[#D6CEBE] text-left">Class</th>
                    <th className="p-2 border-b border-r border-[#D6CEBE] text-left">Adm / Reg No</th>
                    <th className="p-2 border-b border-r border-[#D6CEBE] text-left">Student Name</th>
                    <th className="p-2 border-b border-r border-[#D6CEBE] text-left">Father Name</th>
                    <th className="p-2 border-b border-r border-[#D6CEBE] text-left">DOB</th>
                    <th className="p-2 border-b border-r border-[#D6CEBE] text-left">Gender / Cat.</th>
                    <th className="p-2 border-b border-r border-[#D6CEBE] text-left">Mobile</th>
                    <th className="p-2 border-b border-[#D6CEBE] text-left">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {visiblePreviewRows.slice(0, 150).map((row) => (
                    <tr
                      key={row.tempId}
                      className={`border-b border-[#E5E0D8] ${
                        row.isDuplicate ? 'bg-[#FFFBEB]' : 'bg-white'
                      }`}
                    >
                      <td className="p-2 border-r border-[#E5E0D8] font-bold whitespace-nowrap">
                        {row.className}
                      </td>
                      <td className="p-2 border-r border-[#E5E0D8] font-mono-tabular whitespace-nowrap">
                        {row.admissionNo}
                      </td>
                      <td className="p-2 border-r border-[#E5E0D8] font-semibold">
                        {row.studentName}
                      </td>
                      <td className="p-2 border-r border-[#E5E0D8]">{row.fatherName || '-'}</td>
                      <td className="p-2 border-r border-[#E5E0D8] font-mono-tabular whitespace-nowrap">
                        {row.dob || '-'}
                      </td>
                      <td className="p-2 border-r border-[#E5E0D8] whitespace-nowrap">
                        {row.gender} / {row.category}
                      </td>
                      <td className="p-2 border-r border-[#E5E0D8] font-mono-tabular whitespace-nowrap">
                        {row.phone || '-'}
                      </td>
                      <td className="p-2 font-semibold whitespace-nowrap">
                        {row.isDuplicate ? (
                          <span className="text-[#92400E]">{t('Already Exists', 'पहले से मौजूद')}</span>
                        ) : (
                          <span className="text-[#15803D]">{t('Ready', 'तैयार')}</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {visiblePreviewRows.length > 150 && (
              <p className="text-[11px] text-[#78716C]">
                {t(
                  `Showing first 150 of ${visiblePreviewRows.length} rows in preview — all ${rowsToImport.length} valid rows will be copied.`,
                  `प्रीव्यू में पहले 150 छात्र दिख रहे हैं — सभी ${rowsToImport.length} मान्य छात्र कॉपी किए जाएँगे।`
                )}
              </p>
            )}
          </div>
        )}

        {/* Footer Back Button */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-[#E5E0D8]">
          {onBackToHome ? (
            <button
              type="button"
              onClick={onBackToHome}
              className="px-4 py-2 text-xs font-semibold rounded-lg border border-[#D6CEBE] bg-white text-[#1C1917] hover:bg-[#F5F0E6]"
            >
              ← {t('Back to Home', 'पीछे (होम पेज)')}
            </button>
          ) : (
            <span />
          )}
          <a
            href={ESHIKSHAKOSH_LOGIN_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1E3A8A] hover:underline"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            <span>{t('eshikshakosh.bihar.gov.in/login', 'eshikshakosh.bihar.gov.in/login')}</span>
          </a>
        </div>
      </div>
    </section>
  );
};

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Calculator,
  Copy,
  Download,
  Eye,
  FileSpreadsheet,
  FileText,
  Loader2,
  Printer,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  User,
} from 'lucide-react';
import { useLanguage } from '../contexts/LanguageContext';
import {
  MonthlyAutoRates,
  TdsFormData,
  TdsMonthlyRow,
  applyFinancialYearToFormData,
  applyRatePatchToMonthlyRow,
  buildFinancialYearInfo,
  buildQuartersFromMonthlyRows,
  computeTdsCalculations,
  createBlankTdsFormData,
  createDefaultMonthlyAutoRates,
  extractRatePatchFromInputs,
  formatAppliedRatesBadge,
  formatIndianAmount,
  formatRatePatchSummaryHi,
  getCurrentFinancialYearInfo,
  hasAnyValue,
  isRegularMonthRow,
  numberToIndianWords,
  parseFinancialYearStart,
  parseNum,
  recalculateRowFromAppliedRates,
  sanitizeRateNumberString,
} from '../types/tdsForm';
import {
  TdsPage1Schedule,
  TdsPage2Form16PartA,
  TdsPage3Form16PartB1,
  TdsPage4Form16PartB2,
  TdsPage5MonthlyStatement,
} from './TdsPdfSheets';
import { captureElementToJpegDataUrl, sanitizeFileBaseName } from '../utils/documentExport';
import {
  buildPdfFromJpegPages,
  dataUrlToUint8Array,
  triggerBlobDownload,
} from '../utils/pdfPosterBuilder';
import { formatDateInputDdMmYyyy } from '../utils/formValidation';

type TdsTab = 'basic' | 'monthly' | 'schedule' | 'part-a' | 'part-b' | 'preview';

interface TdsFormPortalProps {
  onBackToHome?: () => void;
}

const LEGACY_TDS_RATES_STORAGE_KEY = 'umvg_tds_auto_rates_v4';

export const TdsFormPortal: React.FC<TdsFormPortalProps> = ({ onBackToHome }) => {
  const { t } = useLanguage();
  const currentFy = useMemo(() => getCurrentFinancialYearInfo(), []);
  const fyOptions = useMemo(
    () => [
      buildFinancialYearInfo(currentFy.startYear - 2),
      buildFinancialYearInfo(currentFy.startYear - 1),
      currentFy,
      buildFinancialYearInfo(currentFy.startYear + 1),
    ],
    [currentFy]
  );
  const [formData, setFormData] = useState<TdsFormData>(() => createBlankTdsFormData());
  const [monthlyRates, setMonthlyRates] = useState<MonthlyAutoRates>(() =>
    createDefaultMonthlyAutoRates()
  );
  const [rangeFromIdx, setRangeFromIdx] = useState<number>(0);
  const [rangeToIdx, setRangeToIdx] = useState<number>(11);
  const [rateWarning, setRateWarning] = useState<string>('');
  const [rateSuccess, setRateSuccess] = useState<string>('');
  const [activeTab, setActiveTab] = useState<TdsTab>('basic');
  const [autoCalculate, setAutoCalculate] = useState<boolean>(true);
  const [isExportingPdf, setIsExportingPdf] = useState<boolean>(false);
  const [exportStatus, setExportStatus] = useState<string>('');
  const [confirmClear, setConfirmClear] = useState<boolean>(false);

  // Clear legacy saved default rates so boxes always open completely blank
  useEffect(() => {
    try {
      window.localStorage.removeItem(LEGACY_TDS_RATES_STORAGE_KEY);
    } catch {
      // ignore storage errors
    }
  }, []);

  const selectableMonths = useMemo(
    () =>
      formData.monthlyRows
        .map((row, idx) => ({ idx, label: row.monthLabel.replace(/,/g, '').trim() }))
        .filter((_, idx) => isRegularMonthRow(formData.monthlyRows[idx], idx)),
    [formData.monthlyRows]
  );

  // Offscreen exact-size A4 sheet refs for crisp pixel-exact PDF export from any tab
  const p1Ref = useRef<HTMLDivElement>(null);
  const p2Ref = useRef<HTMLDivElement>(null);
  const p3Ref = useRef<HTMLDivElement>(null);
  const p4Ref = useRef<HTMLDivElement>(null);
  const p5Ref = useRef<HTMLDivElement>(null);

  const computed = useMemo(
    () => computeTdsCalculations(formData, autoCalculate),
    [formData, autoCalculate]
  );

  const updateField = <K extends keyof TdsFormData>(key: K, value: TdsFormData[K]) => {
    setFormData((prev) => ({ ...prev, [key]: value }));
  };

  const updateDateField = <K extends keyof TdsFormData>(key: K, raw: string) => {
    setFormData((prev) => ({
      ...prev,
      [key]: formatDateInputDdMmYyyy(raw, String(prev[key] || '')),
    }));
  };

  const handleSelectFinancialYear = (startYear: number) => {
    setFormData((prev) => applyFinancialYearToFormData(prev, startYear));
  };

  const handleFinancialYearInputChange = (raw: string) => {
    const parsedStart = parseFinancialYearStart(raw);
    if (parsedStart !== null && /^\d{4}-\d{2,4}$/.test(raw.trim())) {
      setFormData((prev) => ({
        ...applyFinancialYearToFormData(prev, parsedStart),
        financialYear: raw,
      }));
    } else {
      updateField('financialYear', raw);
    }
  };

  const handleRateChange = (
    key: keyof Omit<MonthlyAutoRates, 'enabled'>,
    rawValue: string
  ) => {
    const isCpf = key === 'cpfPercent';
    const isHra = key === 'hraPercent';
    const isDa = key === 'daPercent';
    const isPercent = isCpf || isHra || isDa;
    const maxVal = isCpf || isHra ? 100 : isDa ? 500 : undefined;

    const sanitizedVal = sanitizeRateNumberString(rawValue, {
      allowDecimal: isPercent,
      max: maxVal,
    });

    if (sanitizedVal === null) {
      if (isCpf) {
        setRateWarning(
          t(
            'CPF / NPS % must be between 0 and 100 only.',
            'CPF / NPS % बॉक्स में केवल 0 से 100 तक की संख्या डालें।'
          )
        );
      } else if (isHra) {
        setRateWarning(
          t(
            'HRA % must be between 0 and 100 only.',
            'HRA % बॉक्स में केवल 0 से 100 तक की संख्या डालें।'
          )
        );
      } else if (isDa) {
        setRateWarning(
          t(
            'Please enter a valid DA % (0 to 500).',
            'कृपया सही DA % (0 से 500) दर्ज करें।'
          )
        );
      }
      window.setTimeout(() => setRateWarning(''), 3000);
      return;
    }

    setRateWarning('');
    setRateSuccess('');
    setMonthlyRates((prev) => ({ ...prev, [key]: sanitizedVal }));
  };

  const handleToggleAutoFillCheckbox = (checked: boolean) => {
    setMonthlyRates((prev) => ({ ...prev, enabled: checked }));
  };

  const applyRatesToSelectedRange = () => {
    setRateSuccess('');
    if (rangeFromIdx > rangeToIdx) {
      setRateWarning('सही अवधि चुनें');
      return;
    }

    const patch = extractRatePatchFromInputs(monthlyRates);
    if (Object.keys(patch).length === 0) {
      setRateWarning('कम से कम एक दर भरें (जो बॉक्स खाली है वह नहीं बदलेगा)।');
      window.setTimeout(() => setRateWarning(''), 3500);
      return;
    }

    const validIndices = selectableMonths
      .filter((m) => m.idx >= rangeFromIdx && m.idx <= rangeToIdx)
      .map((m) => m.idx);

    if (validIndices.length === 0) {
      setRateWarning('सही अवधि चुनें');
      return;
    }

    const validSet = new Set(validIndices);
    const fromLabel = (formData.monthlyRows[rangeFromIdx]?.monthLabel || '').replace(/,/g, '').trim();
    const toLabel = (formData.monthlyRows[rangeToIdx]?.monthLabel || '').replace(/,/g, '').trim();
    const summary = formatRatePatchSummaryHi(patch);

    setFormData((prev) => ({
      ...prev,
      monthlyRows: prev.monthlyRows.map((row, idx) =>
        validSet.has(idx) && isRegularMonthRow(row, idx)
          ? applyRatePatchToMonthlyRow(row, patch)
          : row
      ),
    }));

    setRateWarning('');
    setRateSuccess(`${summary} ${fromLabel} से ${toLabel} तक लागू हो गया`);

    // Clear all 7 input boxes back to blank while keeping checkbox state
    setMonthlyRates((prev) => ({
      ...createDefaultMonthlyAutoRates(),
      enabled: prev.enabled,
    }));

    // Suggest next month range automatically
    const lastSelectableIdx = selectableMonths[selectableMonths.length - 1]?.idx ?? 11;
    const nextStart = selectableMonths.find((m) => m.idx > rangeToIdx)?.idx;
    if (nextStart !== undefined) {
      setRangeFromIdx(nextStart);
      setRangeToIdx(lastSelectableIdx);
    }
  };

  const updateMonthlyCell = (
    idx: number,
    key: keyof TdsMonthlyRow,
    value: string
  ) => {
    setFormData((prev) => {
      const next = prev.monthlyRows.slice();
      let updated: TdsMonthlyRow = { ...next[idx], [key]: value };
      if (monthlyRates.enabled) {
        if (key === 'basicPay') {
          updated = recalculateRowFromAppliedRates(updated);
        } else if (key === 'cityTransport') {
          updated = recalculateRowFromAppliedRates(updated, {
            preserveRowCityTransport: true,
          });
        }
      }
      next[idx] = updated;
      return { ...prev, monthlyRows: next };
    });
  };

  const applyRatesToFilledMonths = () => {
    applyRatesToSelectedRange();
  };

  const syncQuartersFromMonthly = () => {
    setFormData((prev) => ({
      ...prev,
      quarters: buildQuartersFromMonthlyRows(prev.monthlyRows, prev.quarters),
    }));
  };

  const syncBinFromMonthly = () => {
    setFormData((prev) => ({
      ...prev,
      binRows: prev.binRows.map((b, idx) => {
        const tax = prev.monthlyRows[idx]?.incomeTax || '';
        return { ...b, taxDeposited: tax };
      }),
    }));
  };

  const copyFirstMonthToAll12 = () => {
    setFormData((prev) => {
      const first = prev.monthlyRows[0];
      if (!first) return prev;
      const hasFirstRates = Boolean(first.appliedRates && Object.keys(first.appliedRates).length > 0);
      const shouldRecalc = monthlyRates.enabled && hasFirstRates && parseNum(first.basicPay) > 0;
      const next = prev.monthlyRows.map((row, idx) => {
        if (!isRegularMonthRow(row, idx)) return row;
        const copiedRates = first.appliedRates ? { ...first.appliedRates } : undefined;
        const copied: TdsMonthlyRow =
          idx === 0
            ? { ...row, appliedRates: copiedRates }
            : {
                ...row,
                basicPay: first.basicPay,
                da: first.da,
                hra: first.hra,
                medical: first.medical,
                cityTransport: first.cityTransport,
                transportDa: first.transportDa,
                otherAllowance: first.otherAllowance,
                cpfGpf: first.cpfGpf,
                groupInsurance: first.groupInsurance,
                professionalTax: first.professionalTax,
                hbaRecovery: first.hbaRecovery,
                incomeTax: first.incomeTax,
                appliedRates: copiedRates,
              };
        return shouldRecalc ? recalculateRowFromAppliedRates(copied) : copied;
      });
      return { ...prev, monthlyRows: next };
    });
  };

  const handleResetBlank = () => {
    if (!confirmClear) {
      setConfirmClear(true);
      window.setTimeout(() => setConfirmClear(false), 3500);
      return;
    }
    setFormData(createBlankTdsFormData());
    setMonthlyRates(createDefaultMonthlyAutoRates());
    setRangeFromIdx(0);
    setRangeToIdx(11);
    setRateWarning('');
    setRateSuccess('');
    setConfirmClear(false);
    setExportStatus('');
  };

  const handleDownload5PagePdf = async () => {
    const refs = [p1Ref.current, p2Ref.current, p3Ref.current, p4Ref.current, p5Ref.current];
    if (refs.some((r) => !r)) {
      setExportStatus(
        t('Form sheets are not ready yet. Please try again.', 'फॉर्म पेज तैयार नहीं हैं, कृपया पुनः प्रयास करें।')
      );
      return;
    }

    setIsExportingPdf(true);
    try {
      const pages = [];
      for (let i = 0; i < refs.length; i++) {
        setExportStatus(
          t(`Preparing PDF page ${i + 1} of 5...`, `PDF पेज ${i + 1} / 5 तैयार हो रहा है...`)
        );
        const el = refs[i] as HTMLElement;
        const { dataUrl, widthPx, heightPx } = await captureElementToJpegDataUrl(el);
        pages.push({
          jpegBytes: dataUrlToUint8Array(dataUrl),
          widthPx,
          heightPx,
        });
      }

      setExportStatus(t('Building final 5-page PDF...', '5-पेज PDF बन रही है...'));
      const pdfBlob = buildPdfFromJpegPages(pages);
      const nameTag = formData.employeeNameEn || formData.employeeNameHi || 'blank';
      const fileName = `${sanitizeFileBaseName(
        `tds-ay-${formData.assessmentYear || currentFy.assessmentYear}-${nameTag}`,
        `tds-form-ay-${currentFy.assessmentYear}`
      )}.pdf`;
      triggerBlobDownload(pdfBlob, fileName);
      setExportStatus(
        t(
          '5-page PDF saved successfully (Pages 1–4 Portrait, Page 5 Landscape).',
          '5-पेज PDF सफलतापूर्वक सेव हो गई (पेज 1–4 पोर्ट्रेट, पेज 5 लैंडस्केप)।'
        )
      );
    } catch (err) {
      console.error('TDS PDF export failed:', err);
      setExportStatus(
        t('Could not generate PDF. Please try Print → Save as PDF.', 'PDF बनाने में समस्या आई। कृपया प्रिंट → Save as PDF चुनें।')
      );
    } finally {
      setIsExportingPdf(false);
    }
  };

  const handlePrintAllPages = () => {
    setActiveTab('preview');
    window.setTimeout(() => window.print(), 180);
  };

  const autoFillVerificationWords = () => {
    const amt = computed.p2.binTotal + computed.p2.cinTotal + computed.p1.monthlyTaxPaid;
    const words = numberToIndianWords(amt);
    setFormData((prev) => ({
      ...prev,
      verifierTaxAmount: amt === 0 ? '00.00/-' : `${formatIndianAmount(amt, false)}/-`,
      verifierTaxInWords: words,
    }));
  };

  const inputCls =
    'w-full px-3 py-2 text-sm bg-white border border-[#D6CEBE] rounded-lg text-[#1C1917] focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]/25 focus:border-[#1E3A8A]';
  const labelCls = 'block text-xs font-semibold text-[#44403C] mb-1';
  const smallNumInput =
    'w-full min-w-[74px] px-1.5 py-1 text-xs text-right bg-white border border-[#D6CEBE] rounded focus:outline-none focus:border-[#1E3A8A] tabular-nums';

  const tabs: Array<{ id: TdsTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: 'basic', label: t('1. Basic Details', '1. मूल विवरण'), icon: User },
    { id: 'monthly', label: t('2. Salary Sheet (P5)', '2. वेतन विवरणी (पेज 5)'), icon: FileSpreadsheet },
    { id: 'schedule', label: t('3. Schedule (P1)', '3. अनुसूची (पेज 1)'), icon: Calculator },
    { id: 'part-a', label: t('4. Form 16 Part-A (P2)', '4. फॉर्म 16 भाग-A (पेज 2)'), icon: ShieldCheck },
    { id: 'part-b', label: t('5. Form 16 Part-B (P3-4)', '5. फॉर्म 16 भाग-B (पेज 3-4)'), icon: FileText },
    { id: 'preview', label: t('6. PDF Preview (5 Pages)', '6. PDF प्रीव्यू (5 पेज)'), icon: Eye },
  ];

  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      {/* Header Banner */}
      <div className="no-print bg-white border border-[#E5E0D8] rounded-xl p-6 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <p className="text-xs uppercase tracking-widest text-[#9A3412] font-bold">
              {t('Income-Tax · TDS Blank Form Studio', 'आयकर · TDS रिक्त फॉर्म स्टूडियो')}
            </p>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#1C1917]">
              {t(
                `TDS Form (AY ${formData.assessmentYear || currentFy.assessmentYear}) — Exact 5-Page Format`,
                `टीडीएस फॉर्म (कर निर्धारण वर्ष ${formData.assessmentYear || currentFy.assessmentYear}) — हूबहू 5-पेज प्रारूप`
              )}
            </h1>
            <p className="text-sm text-[#57534E]">
              {t(
                'Fill this blank form digitally or download/print it directly as an exact 5-page PDF (Schedule of Income-Tax, Form 16 Part-A & Part-B Portrait, Monthly Salary Statement Landscape).',
                'इस रिक्त फॉर्म को डिजिटल भरें या सीधे हूबहू 5-पेज PDF के रूप में डाउनलोड/प्रिंट करें (पेज 1–4 पोर्ट्रेट, पेज 5 वेतन विवरणी लैंडस्केप)।'
              )}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setAutoCalculate((v) => !v)}
              className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg border transition-colors ${
                autoCalculate
                  ? 'bg-[#ECFDF5] text-[#166534] border-[#86EFAC]'
                  : 'bg-[#F5F0E6] text-[#44403C] border-[#D6CEBE]'
              }`}
            >
              <Calculator className="w-3.5 h-3.5" />
              <span>
                {autoCalculate
                  ? t('Auto-Calc: ON', 'ऑटो-गणना: चालू')
                  : t('Auto-Calc: OFF', 'ऑटो-गणना: बंद')}
              </span>
            </button>

            <button
              type="button"
              onClick={handleResetBlank}
              className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg border transition-colors ${
                confirmClear
                  ? 'bg-[#FEF2F2] text-[#991B1B] border-[#FCA5A5]'
                  : 'bg-white text-[#44403C] border-[#D6CEBE] hover:bg-[#F5F0E6]'
              }`}
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>
                {confirmClear
                  ? t('Click Again to Clear All', 'सब साफ करने हेतु फिर क्लिक करें')
                  : t('Blank / Clear Form', 'फॉर्म खाली करें')}
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                setActiveTab('preview');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg border border-[#0F766E] text-[#0F766E] bg-[#F0FDFA] hover:bg-[#CCFBF1] transition-colors"
            >
              <Eye className="w-3.5 h-3.5" />
              <span>{t('Preview Form', 'प्रीव्यू देखें')}</span>
            </button>

            <button
              type="button"
              onClick={handlePrintAllPages}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg border border-[#1E3A8A] text-[#1E3A8A] bg-white hover:bg-[#EFF6FF] transition-colors"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>{t('Print 5 Pages', 'प्रिंट करें (5 पेज)')}</span>
            </button>

            <button
              type="button"
              disabled={isExportingPdf}
              onClick={handleDownload5PagePdf}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold rounded-lg bg-[#1E3A8A] text-white hover:bg-[#172554] disabled:opacity-60 transition-colors"
            >
              {isExportingPdf ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Download className="w-3.5 h-3.5" />
              )}
              <span>
                {isExportingPdf
                  ? t('Generating PDF...', 'PDF बन रही है...')
                  : t('Download 5-Page PDF', '5-पेज PDF डाउनलोड करें')}
              </span>
            </button>
          </div>
        </div>

        {/* Status Bar / Quick Summary Strip */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[#E5E0D8] text-xs">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[#44403C]">
            <span>
              {t('Gross Income', 'कुल आय')}:{' '}
              <strong className="font-mono-tabular text-[#1C1917]">
                ₹{formatIndianAmount(computed.p1.grossSalary, false) || '0'}
              </strong>
            </span>
            <span>
              {t('Total Deductions', 'कुल कटौती')}:{' '}
              <strong className="font-mono-tabular text-[#9A3412]">
                ₹
                {formatIndianAmount(
                  computed.monthlyTotals.totalDeduction || computed.p1.totalSec16Deduction,
                  false
                ) || '0'}
              </strong>
            </span>
            <span>
              {t('Net Salary', 'शुद्ध वेतन')}:{' '}
              <strong className="font-mono-tabular text-[#15803D]">
                ₹
                {formatIndianAmount(
                  computed.monthlyTotals.totalIncome > 0
                    ? computed.monthlyTotals.netIncome
                    : computed.p1.salaryAfterSec16,
                  false
                ) || '0'}
              </strong>
            </span>
            <span>
              {t('Taxable Income', 'कर योग्य आय')}:{' '}
              <strong className="font-mono-tabular text-[#1C1917]">
                ₹{formatIndianAmount(computed.p1.taxableIncomeRounded, false) || '0'}
              </strong>
            </span>
            <span>
              {t('Tax + 4% Cess', 'कर + 4% उपकर')}:{' '}
              <strong className="font-mono-tabular text-[#1C1917]">
                ₹{formatIndianAmount(computed.p1.totalTaxAndCess, false) || '0'}
              </strong>
            </span>
            <span>
              {t('Net Payable Tax', 'शुद्ध देय कर')}:{' '}
              <strong className="font-mono-tabular text-[#1E3A8A]">
                ₹{formatIndianAmount(computed.p1.finalPayable, false) || '0'}
              </strong>
            </span>
          </div>

          {exportStatus && (
            <div className="text-[#15803D] font-semibold">{exportStatus}</div>
          )}
        </div>
      </div>

      {/* Step Tabs */}
      <div className="no-print flex items-center gap-2 overflow-x-auto pb-1">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-semibold rounded-lg border whitespace-nowrap shrink-0 transition-colors ${
                active
                  ? 'bg-[#1E3A8A] text-white border-[#1E3A8A]'
                  : 'bg-white text-[#44403C] border-[#E5E0D8] hover:bg-[#F5F0E6]'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: BASIC & OFFICE DETAILS */}
      {activeTab === 'basic' && (
        <div className="no-print bg-white border border-[#E5E0D8] rounded-xl p-6 space-y-6">
          <div className="bg-[#FBF9F5] border border-[#E5E0D8] rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-0.5">
              <p className="text-xs font-bold text-[#1E3A8A] uppercase tracking-wider">
                {t('Auto-Synced Financial Year', 'ऑटो-अपडेट वित्तीय वर्ष')}
              </p>
              <p className="text-xs text-[#57534E]">
                {t(
                  `Current FY is ${currentFy.financialYear} (AY ${currentFy.assessmentYear}). Selecting or changing FY automatically updates AY, salary dates, Form 16 period, BIN months & Page 5 months.`,
                  `वर्तमान वित्तीय वर्ष ${currentFy.financialYear} (कर निर्धारण वर्ष ${currentFy.assessmentYear}) है। इसे बदलने पर सभी 5 पेजों के वर्ष, अवधि तिथियाँ और माह अपने-आप अपडेट हो जाते हैं।`
                )}
              </p>
            </div>
            <select
              aria-label={t('Select Financial Year', 'वित्तीय वर्ष चुनें')}
              value={parseFinancialYearStart(formData.financialYear) ?? currentFy.startYear}
              onChange={(e) => handleSelectFinancialYear(Number(e.target.value))}
              className="px-3 py-2 text-xs font-bold bg-white border border-[#1E3A8A] rounded-lg text-[#1E3A8A] shrink-0 focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]/25"
            >
              {fyOptions.map((opt) => (
                <option key={opt.startYear} value={opt.startYear}>
                  FY {opt.financialYear} (AY {opt.assessmentYear})
                  {opt.startYear === currentFy.startYear
                    ? t(' · Current', ' · वर्तमान')
                    : ''}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className={labelCls}>{t('Financial Year (वित्तीय वर्ष)', 'वित्तीय वर्ष')}</label>
              <input
                type="text"
                className={inputCls}
                value={formData.financialYear}
                onChange={(e) => handleFinancialYearInputChange(e.target.value)}
                placeholder={currentFy.financialYear}
              />
            </div>
            <div>
              <label className={labelCls}>
                {t('Assessment Year (कर निर्धारण वर्ष)', 'कर निर्धारण वर्ष')}
              </label>
              <input
                type="text"
                className={inputCls}
                value={formData.assessmentYear}
                onChange={(e) => updateField('assessmentYear', e.target.value)}
                placeholder={currentFy.assessmentYear}
              />
            </div>
            <div>
              <label className={labelCls}>
                {t('Short FY (line 17)', 'संक्षिप्त वित्तीय वर्ष (लाइन 17)')}
              </label>
              <input
                type="text"
                className={inputCls}
                value={formData.fyShort}
                onChange={(e) => updateField('fyShort', e.target.value)}
                placeholder={currentFy.fyShort}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className={labelCls}>
                {t('Taxpayer Name (Hindi)', 'करदाता का नाम (हिंदी में)')}
              </label>
              <input
                type="text"
                className={inputCls}
                value={formData.employeeNameHi}
                onChange={(e) => updateField('employeeNameHi', e.target.value)}
                placeholder={t('Leave blank for printable blank form', 'खाली छोड़ने पर रिक्त फॉर्म बनेगा')}
              />
            </div>
            <div>
              <label className={labelCls}>
                {t('Employee Name (English for Form 16)', 'कर्मचारी का नाम (अंग्रेजी - फॉर्म 16 हेतु)')}
              </label>
              <input
                type="text"
                className={inputCls}
                value={formData.employeeNameEn}
                onChange={(e) => updateField('employeeNameEn', e.target.value)}
              />
            </div>
            <div>
              <label className={labelCls}>
                {t('Designation (Hindi)', 'पदनाम (हिंदी में)')}
              </label>
              <input
                type="text"
                className={inputCls}
                value={formData.designationHi}
                onChange={(e) => updateField('designationHi', e.target.value)}
                placeholder="e.g. विद्यालय अध्यापिका (9-10)"
              />
            </div>
            <div>
              <label className={labelCls}>
                {t('Designation (English for Form 16)', 'पदनाम (अंग्रेजी - फॉर्म 16 हेतु)')}
              </label>
              <input
                type="text"
                className={inputCls}
                value={formData.designationEn}
                onChange={(e) => updateField('designationEn', e.target.value)}
                placeholder="e.g. SCHOOL TEACHER (9-10)"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="md:col-span-2">
              <label className={labelCls}>
                {t('School / Office Name & Address', 'विद्यालय / कार्यालय का नाम एवं पता')}
              </label>
              <input
                type="text"
                className={inputCls}
                value={formData.officeNameHi}
                onChange={(e) => updateField('officeNameHi', e.target.value)}
                placeholder="e.g. उच्च माध्यमिक विद्यालय, गंगौली"
              />
            </div>
            <div>
              <label className={labelCls}>{t('7th Pay Level (वेतन लेवल)', '7वाँ वेतनमान में वेतन लेवल')}</label>
              <input
                type="text"
                className={inputCls}
                value={formData.payLevel}
                onChange={(e) => updateField('payLevel', e.target.value)}
              />
            </div>
            <div>
              <label className={labelCls}>{t('Block (अंचल)', 'अंचल')}</label>
              <input
                type="text"
                className={inputCls}
                value={formData.officeBlock}
                onChange={(e) => updateField('officeBlock', e.target.value)}
              />
            </div>
            <div>
              <label className={labelCls}>{t('District (जिला)', 'जिला')}</label>
              <input
                type="text"
                className={inputCls}
                value={formData.officeDistrict}
                onChange={(e) => updateField('officeDistrict', e.target.value)}
              />
            </div>
            <div>
              <label className={labelCls}>{t('Treasury Name (कोषागार का नाम)', 'कोषागार का नाम')}</label>
              <input
                type="text"
                className={inputCls}
                value={formData.treasuryName}
                onChange={(e) => updateField('treasuryName', e.target.value)}
              />
            </div>
            <div>
              <label className={labelCls}>{t('PAN Number', 'स्थायी लेखा संख्या (PAN)')}</label>
              <input
                type="text"
                className={`${inputCls} uppercase font-mono-tabular`}
                maxLength={10}
                value={formData.pan}
                onChange={(e) => updateField('pan', e.target.value.toUpperCase())}
                placeholder="ABCDE1234F"
              />
            </div>
            <div>
              <label className={labelCls}>
                {t('Salary Period From (DD/MM/YYYY)', 'वेतन अवधि कब से (DD/MM/YYYY)')}
              </label>
              <input
                type="text"
                className={inputCls}
                inputMode="numeric"
                maxLength={10}
                value={formData.payPeriodFrom}
                onChange={(e) => updateDateField('payPeriodFrom', e.target.value)}
                placeholder={currentFy.payPeriodFrom}
              />
            </div>
            <div>
              <label className={labelCls}>
                {t('Salary Period To (DD/MM/YYYY)', 'वेतन अवधि कब तक (DD/MM/YYYY)')}
              </label>
              <input
                type="text"
                className={inputCls}
                inputMode="numeric"
                maxLength={10}
                value={formData.payPeriodTo}
                onChange={(e) => updateDateField('payPeriodTo', e.target.value)}
                placeholder={currentFy.payPeriodTo}
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#E5E0D8]">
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
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setActiveTab('preview');
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg border border-[#0F766E] text-[#0F766E] bg-[#F0FDFA] hover:bg-[#CCFBF1]"
              >
                <Eye className="w-3.5 h-3.5" />
                <span>{t('Preview Form', 'प्रीव्यू देखें')}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setActiveTab('monthly');
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                className="px-5 py-2.5 text-sm font-semibold rounded-lg bg-[#1E3A8A] text-white hover:bg-[#172554]"
              >
                {t('Next: Monthly Salary Sheet →', 'आगे: मासिक वेतन विवरणी →')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: MONTHLY SALARY & DEDUCTIONS (PAGE 5) */}
      {activeTab === 'monthly' && (
        <div className="no-print bg-white border border-[#E5E0D8] rounded-xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-lg font-bold text-[#1C1917]">
                {t(
                  'Page 5 — Monthly Salary & Deductions Statement',
                  'पेज 5 — वेतन स्रोत से आय और कटौतियों की मासिक विवरणी'
                )}
              </h2>
              <p className="text-xs text-[#57534E]">
                {t(
                  'Totals automatically calculate and sync into Page 1 (Schedule of Income-Tax) and Form 16 Part-B when Auto-Calc is ON.',
                  'ऑटो-गणना चालू रहने पर योग अपने-आप पेज 1 (आयकर अनुसूची) और फॉर्म 16 भाग-B में जुड़ जाएगा।'
                )}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={applyRatesToFilledMonths}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg border border-[#15803D] text-[#15803D] bg-[#ECFDF5] hover:bg-[#D1FAE5]"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>
                  {t('Apply % to Filled Rows', 'सभी भरी पंक्तियों पर % लागू करें')}
                </span>
              </button>
              <button
                type="button"
                onClick={copyFirstMonthToAll12}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg border border-[#1E3A8A] text-[#1E3A8A] bg-[#EFF6FF] hover:bg-[#DBEAFE]"
              >
                <Copy className="w-3.5 h-3.5" />
                <span>
                  {t('Copy Row 1 → All 12 Months', 'पहला महीना → सभी 12 माह में कॉपी करें')}
                </span>
              </button>
            </div>
          </div>

          {/* Percentage & Deduction Auto-Calculation Rates Bar (Month Range Wise) */}
          <div className="bg-[#FBF9F5] border border-[#E5E0D8] rounded-lg p-3.5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold text-[#1E3A8A] uppercase tracking-wider">
                {t(
                  'Auto-Calculate Rates (Blank by Default · Month Range Wise)',
                  'ऑटो-गणना दरें (खाली बॉक्स · माह अवधि के अनुसार लागू करें)'
                )}
              </span>
              <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1C1917] cursor-pointer">
                <input
                  type="checkbox"
                  checked={monthlyRates.enabled}
                  onChange={(e) => handleToggleAutoFillCheckbox(e.target.checked)}
                  className="accent-[#1E3A8A]"
                />
                <span>{t('Auto-fill on Basic Pay typing', 'मूल वेतन भरते ही स्वतः गणना')}</span>
              </label>
            </div>

            {/* Month Range Selector Row */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 items-end bg-white border border-[#E5E0D8] rounded-lg p-2.5">
              <div>
                <label className="block text-[11px] font-bold text-[#1E3A8A] mb-0.5">
                  {t('From Month', 'किस माह से')}
                </label>
                <select
                  aria-label="किस माह से"
                  value={rangeFromIdx}
                  onChange={(e) => {
                    setRangeFromIdx(Number(e.target.value));
                    setRateWarning('');
                  }}
                  className="w-full px-2.5 py-1.5 text-xs font-semibold bg-[#FBF9F5] border border-[#D6CEBE] rounded focus:outline-none focus:border-[#1E3A8A]"
                >
                  {selectableMonths.map((m) => (
                    <option key={m.idx} value={m.idx}>
                      {m.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-bold text-[#1E3A8A] mb-0.5">
                  {t('To Month', 'किस माह तक')}
                </label>
                <select
                  aria-label="किस माह तक"
                  value={rangeToIdx}
                  onChange={(e) => {
                    setRangeToIdx(Number(e.target.value));
                    setRateWarning('');
                  }}
                  className="w-full px-2.5 py-1.5 text-xs font-semibold bg-[#FBF9F5] border border-[#D6CEBE] rounded focus:outline-none focus:border-[#1E3A8A]"
                >
                  {selectableMonths.map((m) => (
                    <option key={m.idx} value={m.idx}>
                      {m.label}
                    </option>
                  ))}
                </select>
              </div>
              <button
                type="button"
                onClick={applyRatesToSelectedRange}
                className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-bold rounded-lg bg-[#15803D] hover:bg-[#166534] text-white transition-colors"
              >
                <Sparkles className="w-3.5 h-3.5 shrink-0" />
                <span>इस अवधि पर लागू करें / Apply to Selected Months</span>
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2.5">
              <div>
                <label className="block text-[11px] font-semibold text-[#57534E] mb-0.5">
                  DA % {t('(on Basic & Trans.)', '(मूल वेतन व परि.)')}
                </label>
                <input
                  type="text"
                  inputMode="decimal"
                  value={monthlyRates.daPercent}
                  onChange={(e) => handleRateChange('daPercent', e.target.value)}
                  placeholder="e.g. 63"
                  className="w-full px-2 py-1.5 text-xs bg-white border border-[#D6CEBE] rounded tabular-nums font-semibold"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-[#57534E] mb-0.5">
                  HRA % {t('(on Basic)', '(मूल वेतन पर)')}
                </label>
                <input
                  type="text"
                  inputMode="decimal"
                  value={monthlyRates.hraPercent}
                  onChange={(e) => handleRateChange('hraPercent', e.target.value)}
                  placeholder="e.g. 5"
                  className="w-full px-2 py-1.5 text-xs bg-white border border-[#D6CEBE] rounded tabular-nums font-semibold"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-[#57534E] mb-0.5">
                  CPF / NPS % {t('(Basic+DA)', '(मूल+DA)')}
                </label>
                <input
                  type="text"
                  inputMode="decimal"
                  value={monthlyRates.cpfPercent}
                  onChange={(e) => handleRateChange('cpfPercent', e.target.value)}
                  placeholder="e.g. 10"
                  className="w-full px-2 py-1.5 text-xs bg-white border border-[#D6CEBE] rounded tabular-nums font-semibold"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-[#57534E] mb-0.5">
                  {t('Medical Allowance (₹)', 'चिकित्सा भत्ता (₹)')}
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  value={monthlyRates.defaultMedical}
                  onChange={(e) => handleRateChange('defaultMedical', e.target.value)}
                  placeholder="e.g. 1000"
                  className="w-full px-2 py-1.5 text-xs bg-white border border-[#D6CEBE] rounded tabular-nums font-semibold"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-[#57534E] mb-0.5">
                  {t('City Transport / TA (₹)', 'शहरी परि. / TA (₹)')}
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  value={monthlyRates.defaultCityTransport}
                  onChange={(e) => handleRateChange('defaultCityTransport', e.target.value)}
                  placeholder="e.g. 0"
                  className="w-full px-2 py-1.5 text-xs bg-white border border-[#D6CEBE] rounded tabular-nums font-semibold"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-[#57534E] mb-0.5">
                  {t('Other Allowance (₹)', 'अन्य भत्ता (₹)')}
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  value={monthlyRates.defaultOtherAllowance}
                  onChange={(e) => handleRateChange('defaultOtherAllowance', e.target.value)}
                  placeholder="e.g. 0"
                  className="w-full px-2 py-1.5 text-xs bg-white border border-[#D6CEBE] rounded tabular-nums font-semibold"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-[#57534E] mb-0.5">
                  {t('Group Insurance (₹)', 'ग्रुप बीमा (₹)')}
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  value={monthlyRates.defaultGroupInsurance}
                  onChange={(e) => handleRateChange('defaultGroupInsurance', e.target.value)}
                  placeholder="e.g. 30"
                  className="w-full px-2 py-1.5 text-xs bg-white border border-[#D6CEBE] rounded tabular-nums font-semibold"
                />
              </div>
            </div>
            <p className="text-[10.5px] text-[#57534E]">
              {t(
                'Note: Blank boxes are ignored (existing values stay untouched). Enter explicit 0 only when you want ₹0 / 0%.',
                'नोट: जो बॉक्स खाली छोड़ा जाएगा वह कॉलम नहीं बदलेगा। 0 तभी लागू होगा जब आप खुद 0 लिखेंगे।'
              )}
            </p>
            {rateWarning && (
              <p role="alert" className="text-[11px] font-bold text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] rounded px-2.5 py-1.5">
                {rateWarning}
              </p>
            )}
            {rateSuccess && (
              <p role="status" className="text-[11px] font-bold text-[#166534] bg-[#DCFCE7] border border-[#86EFAC] rounded px-2.5 py-1.5">
                {rateSuccess}
              </p>
            )}
          </div>

          <div className="overflow-x-auto border border-[#D6CEBE] rounded-lg">
            <table className="w-full text-[11px] border-collapse">
              <thead className="bg-[#F5F0E6] text-[#1C1917]">
                <tr>
                  <th className="sticky left-0 z-10 bg-[#F5F0E6] p-2 border-b border-r border-[#D6CEBE] text-left min-w-[104px]">
                    माह एवं वर्ष
                  </th>
                  <th className="p-1.5 border-b border-r border-[#D6CEBE]">मूल वेतन</th>
                  <th className="p-1.5 border-b border-r border-[#D6CEBE]">महँगाई भत्ता</th>
                  <th className="p-1.5 border-b border-r border-[#D6CEBE]">HRA</th>
                  <th className="p-1.5 border-b border-r border-[#D6CEBE]">चिकित्सा</th>
                  <th className="p-1.5 border-b border-r border-[#D6CEBE]">शहरी परि.</th>
                  <th className="p-1.5 border-b border-r border-[#D6CEBE]">परि. DA</th>
                  <th className="p-1.5 border-b border-r border-[#D6CEBE]">अन्य भत्ता</th>
                  <th className="p-1.5 border-b border-r border-[#D6CEBE] bg-[#EFF6FF]">
                    कुल आय
                  </th>
                  <th className="p-1.5 border-b border-r border-[#D6CEBE]">CPF/GPF</th>
                  <th className="p-1.5 border-b border-r border-[#D6CEBE]">ग्रुप बीमा</th>
                  <th className="p-1.5 border-b border-r border-[#D6CEBE]">पेशाकर</th>
                  <th className="p-1.5 border-b border-r border-[#D6CEBE]">गृह नि.अ.</th>
                  <th className="p-1.5 border-b border-r border-[#D6CEBE] bg-[#FEF3C7]">
                    कुल कटौती
                  </th>
                  <th className="p-1.5 border-b border-r border-[#D6CEBE] bg-[#ECFDF5]">
                    शुद्ध आय
                  </th>
                  <th className="p-1.5 border-b border-[#D6CEBE]">आयकर</th>
                </tr>
              </thead>
              <tbody>
                {formData.monthlyRows.map((row, idx) => {
                  const rc = computed.monthlyRowCalcs[idx];
                  return (
                    <tr key={row.id} className="border-b border-[#E5E0D8]">
                      <td className="sticky left-0 z-10 bg-white p-1 border-r border-[#E5E0D8] align-top">
                        <input
                          type="text"
                          value={row.monthLabel}
                          onChange={(e) => updateMonthlyCell(idx, 'monthLabel', e.target.value)}
                          placeholder="Row label"
                          className="w-full min-w-[104px] px-1.5 py-1 text-[11px] font-semibold bg-white border border-[#E5E0D8] rounded"
                        />
                        {isRegularMonthRow(row, idx) && formatAppliedRatesBadge(row.appliedRates) && (
                          <div className="mt-0.5 px-1 text-[9px] leading-tight text-[#64748B] font-medium max-w-[140px]">
                            {formatAppliedRatesBadge(row.appliedRates)}
                          </div>
                        )}
                      </td>
                      {(
                        [
                          'basicPay',
                          'da',
                          'hra',
                          'medical',
                          'cityTransport',
                          'transportDa',
                          'otherAllowance',
                        ] as const
                      ).map((field) => (
                        <td key={field} className="p-1 border-r border-[#E5E0D8]">
                          <input
                            type="text"
                            inputMode="numeric"
                            value={row[field]}
                            onChange={(e) => updateMonthlyCell(idx, field, e.target.value)}
                            className={smallNumInput}
                          />
                        </td>
                      ))}
                      <td className="p-1.5 border-r border-[#E5E0D8] text-right font-bold tabular-nums bg-[#EFF6FF]/60">
                        {rc.hasData && rc.totalIncome > 0
                          ? formatIndianAmount(rc.totalIncome, false)
                          : ''}
                      </td>
                      {(
                        [
                          'cpfGpf',
                          'groupInsurance',
                          'professionalTax',
                          'hbaRecovery',
                        ] as const
                      ).map((field) => (
                        <td key={field} className="p-1 border-r border-[#E5E0D8]">
                          <input
                            type="text"
                            inputMode="numeric"
                            value={row[field]}
                            onChange={(e) => updateMonthlyCell(idx, field, e.target.value)}
                            className={smallNumInput}
                          />
                        </td>
                      ))}
                      <td className="p-1.5 border-r border-[#E5E0D8] text-right font-bold tabular-nums bg-[#FEF3C7]/60">
                        {rc.hasData && rc.totalDeduction > 0
                          ? formatIndianAmount(rc.totalDeduction, false)
                          : ''}
                      </td>
                      <td className="p-1.5 border-r border-[#E5E0D8] text-right font-bold tabular-nums bg-[#ECFDF5]/60">
                        {rc.hasData && rc.netIncome !== 0
                          ? formatIndianAmount(rc.netIncome, false)
                          : ''}
                      </td>
                      <td className="p-1">
                        <input
                          type="text"
                          inputMode="numeric"
                          value={row.incomeTax}
                          onChange={(e) => updateMonthlyCell(idx, 'incomeTax', e.target.value)}
                          className={smallNumInput}
                        />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot className="bg-[#F5F0E6] font-bold text-[#1C1917] tabular-nums">
                <tr>
                  <td className="sticky left-0 z-10 bg-[#F5F0E6] p-2 border-r border-[#D6CEBE]">कुल योग</td>
                  <td className="p-2 border-r border-[#D6CEBE] text-right">
                    {formatIndianAmount(computed.monthlyTotals.basicPay, false)}
                  </td>
                  <td className="p-2 border-r border-[#D6CEBE] text-right">
                    {formatIndianAmount(computed.monthlyTotals.da, false)}
                  </td>
                  <td className="p-2 border-r border-[#D6CEBE] text-right">
                    {formatIndianAmount(computed.monthlyTotals.hra, false)}
                  </td>
                  <td className="p-2 border-r border-[#D6CEBE] text-right">
                    {formatIndianAmount(computed.monthlyTotals.medical, false)}
                  </td>
                  <td className="p-2 border-r border-[#D6CEBE] text-right">
                    {formatIndianAmount(computed.monthlyTotals.cityTransport, false)}
                  </td>
                  <td className="p-2 border-r border-[#D6CEBE] text-right">
                    {formatIndianAmount(computed.monthlyTotals.transportDa, false)}
                  </td>
                  <td className="p-2 border-r border-[#D6CEBE] text-right">
                    {formatIndianAmount(computed.monthlyTotals.otherAllowance, false)}
                  </td>
                  <td className="p-2 border-r border-[#D6CEBE] text-right bg-[#DBEAFE]">
                    {formatIndianAmount(computed.monthlyTotals.totalIncome, false)}
                  </td>
                  <td className="p-2 border-r border-[#D6CEBE] text-right">
                    {formatIndianAmount(computed.monthlyTotals.cpfGpf, false)}
                  </td>
                  <td className="p-2 border-r border-[#D6CEBE] text-right">
                    {formatIndianAmount(computed.monthlyTotals.groupInsurance, false)}
                  </td>
                  <td className="p-2 border-r border-[#D6CEBE] text-right">
                    {formatIndianAmount(computed.monthlyTotals.professionalTax, false)}
                  </td>
                  <td className="p-2 border-r border-[#D6CEBE] text-right">
                    {formatIndianAmount(computed.monthlyTotals.hbaRecovery, false)}
                  </td>
                  <td className="p-2 border-r border-[#D6CEBE] text-right bg-[#FDE68A]">
                    {formatIndianAmount(computed.monthlyTotals.totalDeduction, false)}
                  </td>
                  <td className="p-2 border-r border-[#D6CEBE] text-right bg-[#BBF7D0]">
                    {formatIndianAmount(computed.monthlyTotals.netIncome, false)}
                  </td>
                  <td className="p-2 text-right">
                    {formatIndianAmount(computed.monthlyTotals.incomeTax, false)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#E5E0D8]">
            <button
              type="button"
              onClick={() => {
                setActiveTab('basic');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="px-4 py-2 text-xs font-semibold rounded-lg border border-[#D6CEBE] bg-white text-[#1C1917] hover:bg-[#F5F0E6]"
            >
              ← {t('Back', 'पीछे')}
            </button>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setActiveTab('preview');
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg border border-[#0F766E] text-[#0F766E] bg-[#F0FDFA] hover:bg-[#CCFBF1]"
              >
                <Eye className="w-3.5 h-3.5" />
                <span>{t('Preview Form', 'प्रीव्यू देखें')}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setActiveTab('schedule');
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                className="px-5 py-2.5 text-sm font-semibold rounded-lg bg-[#1E3A8A] text-white hover:bg-[#172554]"
              >
                {t('Next: Schedule (P1) →', 'आगे: अनुसूची (पेज 1) →')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: SCHEDULE (क) / (ख) OVERRIDES (PAGE 1) */}
      {activeTab === 'schedule' && (
        <div className="no-print bg-white border border-[#E5E0D8] rounded-xl p-6 space-y-6">
          <div className="space-y-1">
            <h2 className="font-display text-lg font-bold text-[#1C1917]">
              {t('Page 1 — Schedule of Income-Tax (Overrides & Extras)', 'पेज 1 — आयकर की अनुसूची (अतिरिक्त आय एवं छूट)')}
            </h2>
            <p className="text-xs text-[#57534E]">
              {t(
                'Leave salary fields blank to automatically pull totals from Page 5 Monthly Statement.',
                'वेतन कॉलम खाली छोड़ने पर पेज 5 (मासिक विवरणी) से कुल योग स्वतः आ जाएगा।'
              )}
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {(
              [
                ['p1BasicSalary', '1. वेतन (Basic Salary)', computed.monthlyTotals.basicPay],
                [
                  'p1Da',
                  '2. महँगाई भत्ता (DA)',
                  computed.monthlyTotals.da - computed.p1.daArrear > 0
                    ? computed.p1.da
                    : computed.monthlyTotals.da,
                ],
                ['p1Hra', '3. मकान किराया भत्ता (HRA)', computed.monthlyTotals.hra],
                ['p1Medical', '4. चिकित्सा भत्ता (Medical)', computed.monthlyTotals.medical],
                ['p1Transport', '5. परिवहन भत्ता (Transport)', computed.monthlyTotals.cityTransport],
                ['p1TransportDa', '6. परिवहन भत्ता पर DA', computed.monthlyTotals.transportDa],
                ['p1SpecialBonus', '7. विशेष वेतन / बोनस / मानदेय', computed.monthlyTotals.otherAllowance],
                ['p1DaArrear', '8. महँगाई भत्ता की बकाया राशि (DA Arrear)', computed.p1.daArrear],
                ['p1PayArrear', '9. बकाया वेतन एवं भत्ते की राशि (Pay Arrear)', 0],
                ['p1StdDeduction', 'मानक कटौती u/s 16(ia) (Default 75000)', computed.p1.stdDeduction],
                ['p1ProfessionalTax', 'पेशाकर (Professional Tax)', computed.p1.professionalTax],
                ['p1OtherSourcesIncome', 'अन्य स्रोतों से आय (+)', 0],
                ['p1HousePropertyIncome', 'गृह सम्पत्ति से आय (+)', 0],
                ['p1SavingsInterest', 'बचत खाता ब्याज (+)', 0],
                ['p1FdRdInterest', 'F.D./R.D. ब्याज (+)', 0],
                ['p1Rebate87AOverride', 'धारा 87A छूट (Override — Auto Calc)', computed.p1.rebate87A],
                ['p1MonthlyTaxPaid', 'प्रतिमाह वेतन से भुगतान कर (–)', computed.p1.monthlyTaxPaid],
                ['p1ChallanTaxPaid', 'चालान द्वारा जमा आयकर (–)', computed.p1.challanTaxPaid],
                ['p1ChallanNo', 'चालान नं. / चेक नं.', -1],
              ] as Array<[keyof TdsFormData, string, number]>
            ).map(([key, label, autoVal]) => (
              <div key={key}>
                <label className={labelCls}>{label}</label>
                <input
                  type="text"
                  className={`${inputCls} tabular-nums`}
                  value={String(formData[key] || '')}
                  onChange={(e) => updateField(key, e.target.value as never)}
                  placeholder={
                    autoVal > 0 && autoCalculate
                      ? `${t('Auto', 'ऑटो')}: ₹${formatIndianAmount(autoVal, false)}`
                      : t('Auto / Blank', 'ऑटो / रिक्त')
                  }
                />
              </div>
            ))}
            <div>
              <label className={labelCls}>चालान दिनांक (DD/MM/YYYY)</label>
              <input
                type="text"
                inputMode="numeric"
                maxLength={10}
                className={inputCls}
                value={formData.p1ChallanDate}
                onChange={(e) => updateDateField('p1ChallanDate', e.target.value)}
                placeholder="DD/MM/YYYY"
              />
            </div>
          </div>

          {/* Live Auto-Calculation Tax Breakdown Panel (Page 1) */}
          <div className="bg-[#FBF9F5] border border-[#D6CEBE] rounded-xl p-4 space-y-3">
            <h3 className="text-sm font-bold text-[#1E3A8A]">
              {t(
                'Live Auto-Calculation Summary (Page 1 — New Regime)',
                'लाइव ऑटो-गणना सारांश (पेज 1 — नई कर व्यवस्था)'
              )}
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              <div className="space-y-1.5 bg-white border border-[#E5E0D8] rounded-lg p-3">
                {[
                  ['10. वेतन स्रोत से प्राप्त कुल आय (Gross Salary)', computed.p1.grossSalary, false],
                  ['(ख) 2. कुल कटौती u/s 16 (मानक + पेशाकर)', computed.p1.totalSec16Deduction, false],
                  ['(ख) 3. सकल कुल आय (वेतन - धारा 16)', computed.p1.salaryAfterSec16, false],
                  ['(ख) 8. सकल प्राप्त आय (Gross Total Income)', computed.p1.grossTotalIncome, false],
                  ['(ख) 9. कर योग्य आय (Rs. 10 के गुणांक में)', computed.p1.taxableIncomeRounded, true],
                  ['(ख) 10. कुल स्लैब आयकर (Gross Tax)', computed.p1.slabTotalTax, false],
                  ['(ख) 11. धारा 87A छूट / Marginal Relief (–)', computed.p1.rebate87A, false],
                  ['(ख) 12. शुद्ध देय आयकर (उपकर से पूर्व)', computed.p1.netTaxBeforeCess, false],
                  ['(ख) 13. स्वास्थ्य एवं शिक्षा उपकर @ 4% (+)', computed.p1.healthCess, false],
                  ['(ख) 14. कुल देय आयकर एवं उपकर', computed.p1.totalTaxAndCess, true],
                  ['(ख) 15–16. पूर्व भुगतान (वेतन + चालान) (–)', computed.p1.monthlyTaxPaid + computed.p1.challanTaxPaid, false],
                  ['(ख) 17. अंतिम भुगतेय राशि (Net Tax Payable)', computed.p1.finalPayable, true],
                ].map(([lbl, val, bold]) => (
                  <div
                    key={String(lbl)}
                    className={`flex items-center justify-between gap-2 py-0.5 ${
                      bold ? 'font-bold text-[#1E3A8A] border-t border-[#E5E0D8] pt-1' : 'text-[#44403C]'
                    }`}
                  >
                    <span>{lbl}</span>
                    <span className="font-mono-tabular">
                      ₹{formatIndianAmount(Number(val), false) || '0'}
                    </span>
                  </div>
                ))}
              </div>

              <div className="space-y-1.5 bg-white border border-[#E5E0D8] rounded-lg p-3">
                <div className="font-bold text-[#1C1917] mb-1">
                  {t('Tax Slab Breakdown (New Regime)', 'आयकर स्लैब विवरण (नई कर व्यवस्था)')}
                </div>
                {[
                  ['(i) प्रथम ₹4,00,000', '0%'],
                  ['(ii) ₹4,00,001 – ₹8,00,000', '5%'],
                  ['(iii) ₹8,00,001 – ₹12,00,000', '10%'],
                  ['(iv) ₹12,00,001 – ₹16,00,000', '15%'],
                  ['(v) ₹16,00,001 – ₹20,00,000', '20%'],
                  ['(vi) ₹20,00,001 – ₹24,00,000', '25%'],
                  ['(vii) ₹24,00,001 से अधिक', '30%'],
                ].map(([range, rate], idx) => {
                  const s = computed.p1.slabs[idx];
                  return (
                    <div
                      key={range}
                      className="flex items-center justify-between gap-2 py-0.5 text-[#44403C]"
                    >
                      <span>
                        {range} <span className="text-[#9A3412] font-semibold">({rate})</span>
                      </span>
                      <span className="font-mono-tabular">
                        ₹{formatIndianAmount(s?.taxableBase || 0, false) || '0'} →{' '}
                        <strong className="text-[#1C1917]">
                          ₹{formatIndianAmount(s?.tax || 0, false) || '0'}
                        </strong>
                      </span>
                    </div>
                  );
                })}
                <div className="flex items-center justify-between border-t border-[#E5E0D8] pt-1 font-bold text-[#1E3A8A]">
                  <span>{t('Total Slab Tax', 'कुल स्लैब कर')}</span>
                  <span className="font-mono-tabular">
                    ₹{formatIndianAmount(computed.p1.slabTotalTax, false) || '0'}
                  </span>
                </div>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#E5E0D8]">
            <button
              type="button"
              onClick={() => {
                setActiveTab('monthly');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="px-4 py-2 text-xs font-semibold rounded-lg border border-[#D6CEBE] bg-white text-[#1C1917] hover:bg-[#F5F0E6]"
            >
              ← {t('Back', 'पीछे')}
            </button>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setActiveTab('preview');
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg border border-[#0F766E] text-[#0F766E] bg-[#F0FDFA] hover:bg-[#CCFBF1]"
              >
                <Eye className="w-3.5 h-3.5" />
                <span>{t('Preview Form', 'प्रीव्यू देखें')}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setActiveTab('part-a');
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                className="px-5 py-2.5 text-sm font-semibold rounded-lg bg-[#1E3A8A] text-white hover:bg-[#172554]"
              >
                {t('Next: Form 16 Part-A (P2) →', 'आगे: फॉर्म 16 भाग-A (पेज 2) →')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: FORM 16 PART-A (PAGE 2) */}
      {activeTab === 'part-a' && (
        <div className="no-print bg-white border border-[#E5E0D8] rounded-xl p-6 space-y-6">
          <h2 className="font-display text-lg font-bold text-[#1C1917]">
            {t('Page 2 — Form No. 16 Part-A Details', 'पेज 2 — फॉर्म नं. 16 भाग-A विवरण')}
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="md:col-span-2">
              <label className={labelCls}>Name and address of the Employer</label>
              <textarea
                rows={2}
                className={inputCls}
                value={formData.employerNameAddress}
                onChange={(e) => updateField('employerNameAddress', e.target.value)}
                placeholder="e.g. DISTRICT EDUCATION OFFICER, BUXAR"
              />
            </div>
            <div>
              <label className={labelCls}>PAN or Aadhar Number of the Deductor</label>
              <input
                type="text"
                className={`${inputCls} uppercase`}
                value={formData.deductorPanOrAadhaar}
                onChange={(e) => updateField('deductorPanOrAadhaar', e.target.value.toUpperCase())}
              />
            </div>
            <div>
              <label className={labelCls}>TAN of the Deductor</label>
              <input
                type="text"
                className={`${inputCls} uppercase`}
                value={formData.deductorTan}
                onChange={(e) => updateField('deductorTan', e.target.value.toUpperCase())}
              />
            </div>
            <div>
              <label className={labelCls}>Employee Reference No. (if available)</label>
              <input
                type="text"
                className={inputCls}
                value={formData.employeeRefNo}
                onChange={(e) => updateField('employeeRefNo', e.target.value)}
              />
            </div>
            <div>
              <label className={labelCls}>CIT (TDS) Address</label>
              <input
                type="text"
                className={inputCls}
                value={formData.citAddress}
                onChange={(e) => updateField('citAddress', e.target.value)}
              />
            </div>
            <div>
              <label className={labelCls}>CIT (TDS) City</label>
              <input
                type="text"
                className={inputCls}
                value={formData.citCity}
                onChange={(e) => updateField('citCity', e.target.value)}
              />
            </div>
            <div>
              <label className={labelCls}>CIT (TDS) Pin Code</label>
              <input
                type="text"
                className={inputCls}
                value={formData.citPinCode}
                onChange={(e) => updateField('citPinCode', e.target.value)}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div>
              <label className={labelCls}>Period From (Month)</label>
              <input
                type="text"
                className={inputCls}
                value={formData.periodFromMonth}
                onChange={(e) => updateField('periodFromMonth', e.target.value)}
                placeholder="March"
              />
            </div>
            <div>
              <label className={labelCls}>Period From (Year)</label>
              <input
                type="text"
                className={inputCls}
                value={formData.periodFromYear}
                onChange={(e) => updateField('periodFromYear', e.target.value)}
                placeholder={currentFy.periodFromYear}
              />
            </div>
            <div>
              <label className={labelCls}>Period To (Month)</label>
              <input
                type="text"
                className={inputCls}
                value={formData.periodToMonth}
                onChange={(e) => updateField('periodToMonth', e.target.value)}
                placeholder="February"
              />
            </div>
            <div>
              <label className={labelCls}>Period To (Year)</label>
              <input
                type="text"
                className={inputCls}
                value={formData.periodToYear}
                onChange={(e) => updateField('periodToYear', e.target.value)}
                placeholder={currentFy.periodToYear}
              />
            </div>
          </div>

          {/* Quarter Summary (Q1–Q4) */}
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-[#1C1917]">
                {t('Quarterly TDS Summary (Q1–Q4)', 'त्रैमासिक TDS सारांश (Q1–Q4)')}
              </h3>
              <button
                type="button"
                onClick={syncQuartersFromMonthly}
                className="px-3 py-1.5 text-xs font-semibold rounded-lg border border-[#1E3A8A] text-[#1E3A8A] bg-[#EFF6FF] hover:bg-[#DBEAFE]"
              >
                {t('Auto-Fill Q1–Q4 from Page 5', 'पेज 5 से Q1–Q4 ऑटो-भरें')}
              </button>
            </div>
            <div className="overflow-x-auto border border-[#D6CEBE] rounded-lg">
              <table className="w-full text-xs border-collapse">
                <thead className="bg-[#F5F0E6]">
                  <tr>
                    <th className="p-2 border-b border-r border-[#D6CEBE]">Quarter</th>
                    <th className="p-2 border-b border-r border-[#D6CEBE]">Receipt No.</th>
                    <th className="p-2 border-b border-r border-[#D6CEBE]">Amount Paid/Credited</th>
                    <th className="p-2 border-b border-r border-[#D6CEBE]">Tax Deducted (Rs.)</th>
                    <th className="p-2 border-b border-[#D6CEBE]">Tax Deposited (Rs.)</th>
                  </tr>
                </thead>
                <tbody>
                  {formData.quarters.map((q, idx) => (
                    <tr key={q.quarter} className="border-b border-[#E5E0D8]">
                      <td className="p-1.5 border-r border-[#E5E0D8] font-semibold whitespace-nowrap">
                        {q.quarter}
                      </td>
                      <td className="p-1 border-r border-[#E5E0D8]">
                        <input
                          type="text"
                          className="w-full px-1.5 py-1 text-xs border border-[#D6CEBE] rounded"
                          value={q.receiptNo}
                          onChange={(e) =>
                            setFormData((prev) => {
                              const next = prev.quarters.slice();
                              next[idx] = { ...next[idx], receiptNo: e.target.value };
                              return { ...prev, quarters: next };
                            })
                          }
                        />
                      </td>
                      <td className="p-1 border-r border-[#E5E0D8]">
                        <input
                          type="text"
                          inputMode="numeric"
                          className={smallNumInput}
                          value={q.amountPaid}
                          onChange={(e) =>
                            setFormData((prev) => {
                              const next = prev.quarters.slice();
                              next[idx] = { ...next[idx], amountPaid: e.target.value };
                              return { ...prev, quarters: next };
                            })
                          }
                        />
                      </td>
                      <td className="p-1 border-r border-[#E5E0D8]">
                        <input
                          type="text"
                          inputMode="numeric"
                          className={smallNumInput}
                          value={q.taxDeducted}
                          onChange={(e) =>
                            setFormData((prev) => {
                              const next = prev.quarters.slice();
                              next[idx] = { ...next[idx], taxDeducted: e.target.value };
                              return { ...prev, quarters: next };
                            })
                          }
                        />
                      </td>
                      <td className="p-1">
                        <input
                          type="text"
                          inputMode="numeric"
                          className={smallNumInput}
                          value={q.taxDeposited}
                          onChange={(e) =>
                            setFormData((prev) => {
                              const next = prev.quarters.slice();
                              next[idx] = { ...next[idx], taxDeposited: e.target.value };
                              return { ...prev, quarters: next };
                            })
                          }
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot className="bg-[#F5F0E6] font-bold tabular-nums">
                  <tr>
                    <td className="p-2 border-r border-[#D6CEBE]" colSpan={2}>
                      Total (Rs.)
                    </td>
                    <td className="p-2 border-r border-[#D6CEBE] text-right">
                      {formatIndianAmount(computed.p2.qAmountPaidTotal, false) || '0'}
                    </td>
                    <td className="p-2 border-r border-[#D6CEBE] text-right">
                      {formatIndianAmount(computed.p2.qTaxDeductedTotal, false) || '0'}
                    </td>
                    <td className="p-2 text-right">
                      {formatIndianAmount(computed.p2.qTaxDepositedTotal, false) || '0'}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>

          {/* BIN Table */}
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-[#1C1917]">
                I. Book Adjustment (BIN) — Monthly Details
              </h3>
              <button
                type="button"
                onClick={syncBinFromMonthly}
                className="px-3 py-1.5 text-xs font-semibold rounded-lg border border-[#1E3A8A] text-[#1E3A8A] bg-[#EFF6FF] hover:bg-[#DBEAFE]"
              >
                {t('Sync Monthly Tax from Page 5', 'पेज 5 से मासिक कर लाएँ')}
              </button>
            </div>
            <div className="overflow-x-auto border border-[#D6CEBE] rounded-lg">
              <table className="w-full text-xs border-collapse">
                <thead className="bg-[#F5F0E6]">
                  <tr>
                    <th className="p-2 border-b border-r border-[#D6CEBE]">Month</th>
                    <th className="p-2 border-b border-r border-[#D6CEBE]">Tax Deposited (Rs.)</th>
                    <th className="p-2 border-b border-r border-[#D6CEBE]">Receipt No. 24G</th>
                    <th className="p-2 border-b border-r border-[#D6CEBE]">DDO Serial No.</th>
                    <th className="p-2 border-b border-r border-[#D6CEBE]">Date (DD/MM/YYYY)</th>
                    <th className="p-2 border-b border-[#D6CEBE]">Matching Status</th>
                  </tr>
                </thead>
                <tbody>
                  {formData.binRows.map((row, idx) => (
                    <tr key={row.sno} className="border-b border-[#E5E0D8]">
                      <td className="p-1.5 border-r border-[#E5E0D8] font-semibold whitespace-nowrap">
                        {row.sno}. {row.monthLabel}
                      </td>
                      <td className="p-1 border-r border-[#E5E0D8]">
                        <input
                          type="text"
                          className={smallNumInput}
                          value={row.taxDeposited}
                          onChange={(e) =>
                            setFormData((prev) => {
                              const next = prev.binRows.slice();
                              next[idx] = { ...next[idx], taxDeposited: e.target.value };
                              return { ...prev, binRows: next };
                            })
                          }
                        />
                      </td>
                      <td className="p-1 border-r border-[#E5E0D8]">
                        <input
                          type="text"
                          className="w-full px-1.5 py-1 text-xs border border-[#D6CEBE] rounded"
                          value={row.receipt24G}
                          onChange={(e) =>
                            setFormData((prev) => {
                              const next = prev.binRows.slice();
                              next[idx] = { ...next[idx], receipt24G: e.target.value };
                              return { ...prev, binRows: next };
                            })
                          }
                        />
                      </td>
                      <td className="p-1 border-r border-[#E5E0D8]">
                        <input
                          type="text"
                          className="w-full px-1.5 py-1 text-xs border border-[#D6CEBE] rounded"
                          value={row.ddoSerial}
                          onChange={(e) =>
                            setFormData((prev) => {
                              const next = prev.binRows.slice();
                              next[idx] = { ...next[idx], ddoSerial: e.target.value };
                              return { ...prev, binRows: next };
                            })
                          }
                        />
                      </td>
                      <td className="p-1 border-r border-[#E5E0D8]">
                        <input
                          type="text"
                          inputMode="numeric"
                          maxLength={10}
                          placeholder="DD/MM/YYYY"
                          className="w-full px-1.5 py-1 text-xs border border-[#D6CEBE] rounded"
                          value={row.voucherDate}
                          onChange={(e) =>
                            setFormData((prev) => {
                              const next = prev.binRows.slice();
                              next[idx] = {
                                ...next[idx],
                                voucherDate: formatDateInputDdMmYyyy(
                                  e.target.value,
                                  next[idx].voucherDate
                                ),
                              };
                              return { ...prev, binRows: next };
                            })
                          }
                        />
                      </td>
                      <td className="p-1">
                        <input
                          type="text"
                          className="w-full px-1.5 py-1 text-xs border border-[#D6CEBE] rounded"
                          value={row.matchingStatus}
                          onChange={(e) =>
                            setFormData((prev) => {
                              const next = prev.binRows.slice();
                              next[idx] = { ...next[idx], matchingStatus: e.target.value };
                              return { ...prev, binRows: next };
                            })
                          }
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot className="bg-[#F5F0E6] font-bold tabular-nums">
                  <tr>
                    <td className="p-2 border-r border-[#D6CEBE]">Total (Rs.)</td>
                    <td className="p-2 border-r border-[#D6CEBE] text-right">
                      {formatIndianAmount(computed.p2.binTotal, false) || '0'}
                    </td>
                    <td className="p-2" colSpan={4} />
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>

          {/* CIN Challan Table */}
          <div className="space-y-2">
            <h3 className="text-sm font-bold text-[#1C1917]">
              II. Challan Deposit (CIN) — Auto-Synced to Page 1 Line 16
            </h3>
            <div className="overflow-x-auto border border-[#D6CEBE] rounded-lg">
              <table className="w-full text-xs border-collapse">
                <thead className="bg-[#F5F0E6]">
                  <tr>
                    <th className="p-2 border-b border-r border-[#D6CEBE]">S.No.</th>
                    <th className="p-2 border-b border-r border-[#D6CEBE]">Tax Deposited (Rs.)</th>
                    <th className="p-2 border-b border-r border-[#D6CEBE]">BSR Code</th>
                    <th className="p-2 border-b border-r border-[#D6CEBE]">Date (DD/MM/YYYY)</th>
                    <th className="p-2 border-b border-r border-[#D6CEBE]">Challan Serial No.</th>
                    <th className="p-2 border-b border-[#D6CEBE]">OLTAS Status</th>
                  </tr>
                </thead>
                <tbody>
                  {formData.cinRows.map((row, idx) => (
                    <tr key={row.sno} className="border-b border-[#E5E0D8]">
                      <td className="p-1.5 border-r border-[#E5E0D8] font-semibold text-center">
                        {row.sno}.
                      </td>
                      <td className="p-1 border-r border-[#E5E0D8]">
                        <input
                          type="text"
                          inputMode="numeric"
                          className={smallNumInput}
                          value={row.taxDeposited}
                          onChange={(e) =>
                            setFormData((prev) => {
                              const next = prev.cinRows.slice();
                              next[idx] = { ...next[idx], taxDeposited: e.target.value };
                              return { ...prev, cinRows: next };
                            })
                          }
                        />
                      </td>
                      <td className="p-1 border-r border-[#E5E0D8]">
                        <input
                          type="text"
                          className="w-full px-1.5 py-1 text-xs border border-[#D6CEBE] rounded"
                          value={row.bsrCode}
                          onChange={(e) =>
                            setFormData((prev) => {
                              const next = prev.cinRows.slice();
                              next[idx] = { ...next[idx], bsrCode: e.target.value };
                              return { ...prev, cinRows: next };
                            })
                          }
                        />
                      </td>
                      <td className="p-1 border-r border-[#E5E0D8]">
                        <input
                          type="text"
                          inputMode="numeric"
                          maxLength={10}
                          placeholder="DD/MM/YYYY"
                          className="w-full px-1.5 py-1 text-xs border border-[#D6CEBE] rounded"
                          value={row.depositDate}
                          onChange={(e) =>
                            setFormData((prev) => {
                              const next = prev.cinRows.slice();
                              next[idx] = {
                                ...next[idx],
                                depositDate: formatDateInputDdMmYyyy(
                                  e.target.value,
                                  next[idx].depositDate
                                ),
                              };
                              return { ...prev, cinRows: next };
                            })
                          }
                        />
                      </td>
                      <td className="p-1 border-r border-[#E5E0D8]">
                        <input
                          type="text"
                          className="w-full px-1.5 py-1 text-xs border border-[#D6CEBE] rounded"
                          value={row.challanSerial}
                          onChange={(e) =>
                            setFormData((prev) => {
                              const next = prev.cinRows.slice();
                              next[idx] = { ...next[idx], challanSerial: e.target.value };
                              return { ...prev, cinRows: next };
                            })
                          }
                        />
                      </td>
                      <td className="p-1">
                        <input
                          type="text"
                          className="w-full px-1.5 py-1 text-xs border border-[#D6CEBE] rounded"
                          value={row.matchingStatus}
                          onChange={(e) =>
                            setFormData((prev) => {
                              const next = prev.cinRows.slice();
                              next[idx] = { ...next[idx], matchingStatus: e.target.value };
                              return { ...prev, cinRows: next };
                            })
                          }
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot className="bg-[#F5F0E6] font-bold tabular-nums">
                  <tr>
                    <td className="p-2 border-r border-[#D6CEBE]">Total</td>
                    <td className="p-2 border-r border-[#D6CEBE] text-right">
                      {formatIndianAmount(computed.p2.cinTotal, false) || '0'}
                    </td>
                    <td className="p-2" colSpan={4} />
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>

          {/* Verification Block (Shared across Pages 2 & 4) */}
          <div className="border-t border-[#E5E0D8] pt-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-[#1C1917]">
                {t(
                  'Verification Section (Pages 2 & 4)',
                  'सत्यापन विवरण (पेज 2 और पेज 4 हेतु)'
                )}
              </h3>
              <button
                type="button"
                onClick={autoFillVerificationWords}
                className="px-3 py-1.5 text-xs font-semibold rounded-lg border border-[#1E3A8A] text-[#1E3A8A] bg-[#EFF6FF] hover:bg-[#DBEAFE]"
              >
                {t('Auto-Fill Tax Amount & Words', 'कर राशि व शब्दों में ऑटो-भरें')}
              </button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className={labelCls}>Full Name of Verifier (DDO)</label>
                <input
                  type="text"
                  className={inputCls}
                  value={formData.verifierName}
                  onChange={(e) => updateField('verifierName', e.target.value)}
                />
              </div>
              <div>
                <label className={labelCls}>Son / Daughter of</label>
                <input
                  type="text"
                  className={inputCls}
                  value={formData.verifierParentName}
                  onChange={(e) => updateField('verifierParentName', e.target.value)}
                />
              </div>
              <div>
                <label className={labelCls}>Designation</label>
                <input
                  type="text"
                  className={inputCls}
                  value={formData.verifierDesignation}
                  onChange={(e) => updateField('verifierDesignation', e.target.value)}
                />
              </div>
              <div>
                <label className={labelCls}>Certified Tax Amount (Rs.)</label>
                <input
                  type="text"
                  className={inputCls}
                  value={formData.verifierTaxAmount}
                  onChange={(e) => updateField('verifierTaxAmount', e.target.value)}
                />
              </div>
              <div className="md:col-span-2">
                <label className={labelCls}>Amount in Words</label>
                <input
                  type="text"
                  className={inputCls}
                  value={formData.verifierTaxInWords}
                  onChange={(e) => updateField('verifierTaxInWords', e.target.value)}
                />
              </div>
              <div>
                <label className={labelCls}>Place</label>
                <input
                  type="text"
                  className={inputCls}
                  value={formData.verifierPlace}
                  onChange={(e) => updateField('verifierPlace', e.target.value)}
                />
              </div>
              <div>
                <label className={labelCls}>Date (DD/MM/YYYY)</label>
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={10}
                  className={inputCls}
                  value={formData.verifierDate}
                  onChange={(e) => updateDateField('verifierDate', e.target.value)}
                  placeholder="DD/MM/YYYY"
                />
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#E5E0D8]">
            <button
              type="button"
              onClick={() => {
                setActiveTab('schedule');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="px-4 py-2 text-xs font-semibold rounded-lg border border-[#D6CEBE] bg-white text-[#1C1917] hover:bg-[#F5F0E6]"
            >
              ← {t('Back', 'पीछे')}
            </button>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setActiveTab('preview');
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg border border-[#0F766E] text-[#0F766E] bg-[#F0FDFA] hover:bg-[#CCFBF1]"
              >
                <Eye className="w-3.5 h-3.5" />
                <span>{t('Preview Form', 'प्रीव्यू देखें')}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setActiveTab('part-b');
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                className="px-5 py-2.5 text-sm font-semibold rounded-lg bg-[#1E3A8A] text-white hover:bg-[#172554]"
              >
                {t('Next: Form 16 Part-B (P3-4) →', 'आगे: फॉर्म 16 भाग-B (पेज 3-4) →')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* TAB 5: FORM 16 PART-B (PAGES 3 & 4) */}
      {activeTab === 'part-b' && (
        <div className="no-print bg-white border border-[#E5E0D8] rounded-xl p-6 space-y-6">
          <div className="space-y-1">
            <h2 className="font-display text-lg font-bold text-[#1C1917]">
              {t('Pages 3 & 4 — Form 16 Part-B Exemptions & Chapter VI-A', 'पेज 3 व 4 — फॉर्म 16 भाग-B छूट एवं अध्याय VI-A कटौतियाँ')}
            </h2>
            <p className="text-xs text-[#57534E]">
              {t(
                'Most salary rows automatically sync from Page 1 & Page 5. Fill optional Chapter VI-A deductions or exemptions below if applicable.',
                'वेतन राशि स्वतः पेज 1 व पेज 5 से जुड़ जाएगी। आवश्यक हो तो अतिरिक्त छूट व कटौतियाँ नीचे भरें।'
              )}
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {(
              [
                ['p3Salary17_1', '1(a) Salary u/s 17(1) (Override)', computed.p3.s17_1],
                ['p3Perquisites17_2', '1(b) Perquisites u/s 17(2)', 0],
                ['p3ProfitsInLieu17_3', '1(c) Profits in lieu u/s 17(3)', 0],
                ['p3OtherEmployerSalary', '1(e) Other Employer Salary', 0],
                ['p3Exempt10_5', '2(a) Sec 10(5) LTC', 0],
                ['p3Exempt10_10Gratuity', '2(b) Sec 10(10) Gratuity', 0],
                ['p3Exempt10_10ACommute', '2(c) Sec 10(10A) Commuted Pension', 0],
                ['p3Exempt10_10AALeave', '2(d) Sec 10(10AA) Leave Encashment', 0],
                ['p3Exempt10_13AHra', '2(e) Sec 10(13A) HRA Exempt', 0],
                ['p3Exempt10_14Other', '2(f) Sec 10(14) Special Allowance', 0],
                ['p3StdDeduction16ia', '4(a) Std Deduction u/s 16(ia)', computed.p3.stdDeduction4a],
                ['p3EntertainmentAllowance', '4(b) Entertainment Allowance', 0],
                ['p3ProfTax16iii', '4(c) Professional Tax u/s 16(iii)', computed.p3.profTax4c],
                ['p3OtherHouseProperty', '7(a) House Property Income (Override)', computed.p3.otherHouseProp7a],
                ['p3OtherSources', '7(b) Other Sources Income (Override)', computed.p3.otherSources7b],
                ['p4Sec80CDeductible', '10(a) Sec 80C (Deductible)', 0],
                ['p4Sec80CCCDeductible', '10(b) Sec 80CCC (Deductible)', 0],
                ['p4Sec80CCD1Deductible', '10(c) Sec 80CCD(1) (Deductible)', 0],
                ['p4Sec80CCD1BDeductible', '10(e) Sec 80CCD(1B) (Deductible)', 0],
                ['p4Sec80CCD2Deductible', '10(f) Sec 80CCD(2) (Deductible)', 0],
                ['p4Sec80DDeductible', '10(g) Sec 80D Health Insurance', 0],
                ['p4Sec80EDeductible', '10(h) Sec 80E Education Loan', 0],
                ['p4Sec80GDeductible', '10(i) Sec 80G Donation', 0],
                ['p4Sec80TTADeductible', '10(j) Sec 80TTA Savings Interest', 0],
                ['p4Surcharge', '15. Surcharge', 0],
                ['p4Relief89', '18. Relief u/s 89', 0],
                ['p4Tds12BAA', '19. TDS Form 12BAA', 0],
                ['p4Tcs12BAA', '20. TCS Form 12BAA', 0],
              ] as Array<[keyof TdsFormData, string, number]>
            ).map(([key, label, autoVal]) => (
              <div key={key}>
                <label className={labelCls}>{label}</label>
                <input
                  type="text"
                  inputMode="numeric"
                  className={`${inputCls} tabular-nums`}
                  value={String(formData[key] || '')}
                  onChange={(e) => {
                    const val = e.target.value;
                    setFormData((prev) => {
                      const next = { ...prev, [key]: val };
                      // Keep Chapter VI-A Gross/Qualifying in sync when entering Deductible
                      if (key === 'p4Sec80CDeductible' && !hasAnyValue(prev.p4Sec80CGross)) {
                        next.p4Sec80CGross = val;
                      }
                      return next;
                    });
                  }}
                  placeholder={
                    autoVal > 0 && autoCalculate
                      ? `${t('Auto', 'ऑटो')}: ₹${formatIndianAmount(autoVal, false)}`
                      : t('Blank / Auto', 'रिक्त / ऑटो')
                  }
                />
              </div>
            ))}
          </div>

          {/* Live Part-B Auto-Calculation Summary */}
          <div className="bg-[#FBF9F5] border border-[#D6CEBE] rounded-xl p-4">
            <h3 className="text-sm font-bold text-[#1E3A8A] mb-2.5">
              {t(
                'Live Form 16 Part-B Auto-Calculation Summary (Pages 3 & 4)',
                'लाइव फॉर्म 16 भाग-B ऑटो-गणना सारांश (पेज 3 और 4)'
              )}
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-6 gap-y-1.5 text-xs">
              {[
                ['1(d) Gross Salary', computed.p3.grossTotal1d, false],
                ['2(i) Total Exemption u/s 10', computed.p3.totalExempt2i, false],
                ['3. Current Employer Salary', computed.p3.currentEmployerSalary3, false],
                ['5. Total Deductions u/s 16', computed.p3.totalSec16_5, false],
                ['6. Income under Salaries', computed.p3.incomeHeadSalaries6, false],
                ['8. Total Other Income', computed.p3.totalOtherIncome8, false],
                ['9. Gross Total Income', computed.p3.grossTotalIncome9, true],
                ['10(d) Total 80C/CCC/CCD(1)', computed.p4.total80CBlock10d, false],
                ['11. Total Ch. VI-A Deductions', computed.p4.aggregateVia11, false],
                ['12. Total Taxable Income', computed.p4.taxableIncome12, true],
                ['13. Tax on Total Income', computed.p4.taxOnIncome13, false],
                ['14. Rebate u/s 87A (–)', computed.p4.rebate87A14, false],
                ['16. Health & Edu Cess @ 4% (+)', computed.p4.cess16, false],
                ['17. Tax Payable', computed.p4.taxPayable17, true],
                ['21. Net Tax Payable', computed.p4.netTaxPayable21, true],
              ].map(([lbl, val, bold]) => (
                <div
                  key={String(lbl)}
                  className={`flex items-center justify-between gap-2 py-1 px-2 rounded ${
                    bold
                      ? 'bg-[#EFF6FF] font-bold text-[#1E3A8A]'
                      : 'bg-white border border-[#E5E0D8] text-[#44403C]'
                  }`}
                >
                  <span>{lbl}</span>
                  <span className="font-mono-tabular">
                    ₹{formatIndianAmount(Number(val), false) || '0'}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#E5E0D8]">
            <button
              type="button"
              onClick={() => {
                setActiveTab('part-a');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="px-4 py-2 text-xs font-semibold rounded-lg border border-[#D6CEBE] bg-white text-[#1C1917] hover:bg-[#F5F0E6]"
            >
              ← {t('Back', 'पीछे')}
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveTab('preview');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="inline-flex items-center gap-1.5 px-5 py-2.5 text-sm font-bold rounded-lg bg-[#0F766E] text-white hover:bg-[#115E59]"
            >
              <Eye className="w-4 h-4" />
              <span>{t('Next: Preview & Download PDF →', 'आगे: प्रीव्यू व PDF डाउनलोड →')}</span>
            </button>
          </div>
        </div>
      )}

      {/* TAB 6: LIVE 5-PAGE EXACT PREVIEW */}
      {activeTab === 'preview' && (
        <div className="space-y-8">
          <div className="no-print bg-[#EFF6FF] border border-[#BFDBFE] rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs sm:text-sm font-semibold text-[#1E3A8A]">
              {t(
                'Preview Ready — Check all 5 pages below, then Print or Download exact 5-page PDF.',
                'प्रीव्यू तैयार है — नीचे सभी 5 पेज जाँच लें, फिर प्रिंट या 5-पेज PDF डाउनलोड करें।'
              )}
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setActiveTab('basic');
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                className="px-3.5 py-2 text-xs font-semibold rounded-lg border border-[#D6CEBE] text-[#1C1917] bg-white hover:bg-[#F5F0E6]"
              >
                ← {t('Edit Form', 'फॉर्म एडिट करें')}
              </button>
              <button
                type="button"
                onClick={handlePrintAllPages}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg border border-[#1E3A8A] text-[#1E3A8A] bg-white hover:bg-[#DBEAFE]"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>{t('Print 5 Pages', 'प्रिंट करें')}</span>
              </button>
              <button
                type="button"
                disabled={isExportingPdf}
                onClick={handleDownload5PagePdf}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold rounded-lg bg-[#1E3A8A] text-white hover:bg-[#172554] disabled:opacity-60"
              >
                {isExportingPdf ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Download className="w-3.5 h-3.5" />
                )}
                <span>
                  {isExportingPdf
                    ? t('Generating PDF...', 'PDF बन रही है...')
                    : t('Download Exact 5-Page PDF', '5-पेज PDF डाउनलोड करें')}
                </span>
              </button>
            </div>
          </div>

          {[
            { label: 'Page 1 of 5 — Portrait A4: Schedule of Income-Tax (आयकर की अनुसूची)', node: <TdsPage1Schedule data={formData} computed={computed} />, wide: false },
            { label: 'Page 2 of 5 — Portrait A4: FORM NO. 16 (PART-A)', node: <TdsPage2Form16PartA data={formData} computed={computed} />, wide: false },
            { label: 'Page 3 of 5 — Portrait A4: PART B (Annexure) Items 1–9', node: <TdsPage3Form16PartB1 data={formData} computed={computed} />, wide: false },
            { label: 'Page 4 of 5 — Portrait A4: PART B (Annexure) Items 10–21 & Verification', node: <TdsPage4Form16PartB2 data={formData} computed={computed} />, wide: false },
            { label: 'Page 5 of 5 — Landscape A4: Monthly Salary & Deductions Statement', node: <TdsPage5MonthlyStatement data={formData} computed={computed} />, wide: true },
          ].map((page) => (
            <div key={page.label} className="space-y-2">
              <div className="no-print text-xs font-bold uppercase tracking-wider text-[#57534E]">
                {page.label}
              </div>
              <div className="overflow-x-auto pb-2">
                <div className={`mx-auto shadow-lg border border-[#D6CEBE] bg-white ${page.wide ? 'w-[1123px]' : 'w-[794px]'}`}>
                  {page.node}
                </div>
              </div>
            </div>
          ))}

          {/* Bottom Preview Download Bar */}
          <div className="no-print bg-white border border-[#D6CEBE] rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => {
                setActiveTab('part-b');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="px-4 py-2 text-xs font-semibold rounded-lg border border-[#D6CEBE] bg-white hover:bg-[#F5F0E6]"
            >
              ← {t('Back to Edit', 'वापस एडिट करें')}
            </button>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handlePrintAllPages}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg border border-[#1E3A8A] text-[#1E3A8A] bg-white hover:bg-[#EFF6FF]"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>{t('Print 5 Pages', 'प्रिंट करें (5 पेज)')}</span>
              </button>
              <button
                type="button"
                disabled={isExportingPdf}
                onClick={handleDownload5PagePdf}
                className="inline-flex items-center gap-1.5 px-5 py-2.5 text-sm font-bold rounded-lg bg-[#1E3A8A] text-white hover:bg-[#172554] disabled:opacity-60"
              >
                {isExportingPdf ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Download className="w-4 h-4" />
                )}
                <span>
                  {isExportingPdf
                    ? t('Generating PDF...', 'PDF बन रही है...')
                    : t('Download Exact 5-Page PDF', '5-पेज PDF डाउनलोड करें')}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Always-mounted offscreen exact-size A4 sheets for 1-click PDF capture from any tab */}
      <div
        aria-hidden="true"
        className="no-print pointer-events-none"
        style={{
          position: 'fixed',
          left: '-99999px',
          top: 0,
          opacity: 1,
          zIndex: -1,
        }}
      >
        <TdsPage1Schedule ref={p1Ref} data={formData} computed={computed} />
        <TdsPage2Form16PartA ref={p2Ref} data={formData} computed={computed} />
        <TdsPage3Form16PartB1 ref={p3Ref} data={formData} computed={computed} />
        <TdsPage4Form16PartB2 ref={p4Ref} data={formData} computed={computed} />
        <TdsPage5MonthlyStatement ref={p5Ref} data={formData} computed={computed} />
      </div>
    </section>
  );
};

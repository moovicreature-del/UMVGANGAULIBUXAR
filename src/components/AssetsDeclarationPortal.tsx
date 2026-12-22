import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Building2,
  Download,
  Eye,
  FileCheck2,
  Loader2,
  Printer,
  RotateCcw,
  ShieldAlert,
  Sparkles,
  Upload,
  User,
  Wallet,
  X,
} from 'lucide-react';
import { useLanguage } from '../contexts/LanguageContext';
import {
  AssetOwnerValues,
  AssetsDeclarationData,
  LiabilityEntry,
  applyFinancialYearToAssetsData,
  createBlankAssetsDeclarationData,
  fillBlankLiabilityWithNA,
  fillBlankOwnerRowWithNil,
  getCurrentDateDdMmYyyy,
} from '../types/assetsDeclaration';
import {
  buildFinancialYearInfo,
  getCurrentFinancialYearInfo,
  parseFinancialYearStart,
} from '../types/tdsForm';
import {
  AssetsPage1EmployeeInfo,
  AssetsPage2Movable,
  AssetsPage3ImmovableAndLiabilities1,
  AssetsPage4Liabilities2AndPersonal,
} from './AssetsDeclarationPdfSheets';
import { captureElementToJpegDataUrl, sanitizeFileBaseName } from '../utils/documentExport';
import {
  buildPdfFromJpegPages,
  dataUrlToUint8Array,
  triggerBlobDownload,
} from '../utils/pdfPosterBuilder';
import { formatDateInputDdMmYyyy } from '../utils/formValidation';

type AssetsTab = 'basic' | 'movable' | 'immovable' | 'liabilities' | 'preview';

type MovableKey =
  | 'movableCash'
  | 'movableBankDeposits'
  | 'movableBondsShares'
  | 'movableOtherFinancial'
  | 'movableVehicles'
  | 'movableJewellery'
  | 'movableOtherAssets';

type ImmovableKey =
  | 'immovableAgriLand'
  | 'immovableNonAgriLand'
  | 'immovableBuildings'
  | 'immovableHouses'
  | 'immovableOthers';

type LiabilityKey =
  | 'liabBankLoans'
  | 'liabFinancialLoans'
  | 'liabGovtAccommodation'
  | 'liabWater'
  | 'liabElectricity'
  | 'liabTelephone'
  | 'liabGovtTransport'
  | 'liabOtherDues'
  | 'liabIncomeTax'
  | 'liabWealthTax'
  | 'liabSalesTax'
  | 'liabPropertyTax';

interface AssetsDeclarationPortalProps {
  onBackToHome?: () => void;
}

export const AssetsDeclarationPortal: React.FC<AssetsDeclarationPortalProps> = ({
  onBackToHome,
}) => {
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

  const [formData, setFormData] = useState<AssetsDeclarationData>(() =>
    createBlankAssetsDeclarationData()
  );
  const [activeTab, setActiveTab] = useState<AssetsTab>('basic');
  const [autoCurrentDate, setAutoCurrentDate] = useState<boolean>(true);
  const [signatureMode, setSignatureMode] = useState<'manual' | 'upload'>('manual');
  const [isExportingPdf, setIsExportingPdf] = useState<boolean>(false);
  const [exportStatus, setExportStatus] = useState<string>('');
  const [confirmClear, setConfirmClear] = useState<boolean>(false);

  const p1Ref = useRef<HTMLDivElement>(null);
  const p2Ref = useRef<HTMLDivElement>(null);
  const p3Ref = useRef<HTMLDivElement>(null);
  const p4Ref = useRef<HTMLDivElement>(null);

  // Keep liabilitiesAsOnDate & declarationDate automatically synced to today's IST date
  useEffect(() => {
    if (!autoCurrentDate) return;
    const syncToday = () => {
      const today = getCurrentDateDdMmYyyy();
      setFormData((prev) => {
        if (prev.declarationDate === today && prev.liabilitiesAsOnDate === today) {
          return prev;
        }
        return {
          ...prev,
          declarationDate: today,
          liabilitiesAsOnDate: today,
        };
      });
    };
    syncToday();
    const timer = window.setInterval(syncToday, 60000);
    const onVisibility = () => {
      if (document.visibilityState === 'visible') syncToday();
    };
    window.addEventListener('focus', syncToday);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('focus', syncToday);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [autoCurrentDate]);

  const updateField = <K extends keyof AssetsDeclarationData>(
    key: K,
    value: AssetsDeclarationData[K]
  ) => {
    setFormData((prev) => ({ ...prev, [key]: value }));
  };

  const updateDateField = <K extends keyof AssetsDeclarationData>(key: K, raw: string) => {
    setFormData((prev) => ({
      ...prev,
      [key]: formatDateInputDdMmYyyy(raw, String(prev[key] || '')),
    }));
  };

  const updateOwnerCell = (
    rowKey: MovableKey | ImmovableKey,
    owner: keyof AssetOwnerValues,
    value: string
  ) => {
    setFormData((prev) => ({
      ...prev,
      [rowKey]: {
        ...prev[rowKey],
        [owner]: value,
      },
    }));
  };

  const updateLiability = (
    key: LiabilityKey,
    field: keyof LiabilityEntry,
    value: string
  ) => {
    setFormData((prev) => ({
      ...prev,
      [key]: {
        ...prev[key],
        [field]: value,
      },
    }));
  };

  const fillMovableBlanksWithNil = () => {
    setFormData((prev) => ({
      ...prev,
      movableCash: fillBlankOwnerRowWithNil(prev.movableCash),
      movableBankDeposits: fillBlankOwnerRowWithNil(prev.movableBankDeposits),
      movableBondsShares: fillBlankOwnerRowWithNil(prev.movableBondsShares),
      movableOtherFinancial: fillBlankOwnerRowWithNil(prev.movableOtherFinancial),
      movableVehicles: fillBlankOwnerRowWithNil(prev.movableVehicles),
      movableJewellery: fillBlankOwnerRowWithNil(prev.movableJewellery),
      movableOtherAssets: fillBlankOwnerRowWithNil(prev.movableOtherAssets),
    }));
  };

  const fillImmovableBlanksWithNil = () => {
    setFormData((prev) => ({
      ...prev,
      immovableAgriLand: fillBlankOwnerRowWithNil(prev.immovableAgriLand),
      immovableNonAgriLand: fillBlankOwnerRowWithNil(prev.immovableNonAgriLand),
      immovableBuildings: fillBlankOwnerRowWithNil(prev.immovableBuildings),
      immovableHouses: fillBlankOwnerRowWithNil(prev.immovableHouses),
      immovableOthers: fillBlankOwnerRowWithNil(prev.immovableOthers),
    }));
  };

  const fillLiabilitiesBlanksWithNA = () => {
    setFormData((prev) => ({
      ...prev,
      liabBankLoans: fillBlankLiabilityWithNA(prev.liabBankLoans),
      liabFinancialLoans: fillBlankLiabilityWithNA(prev.liabFinancialLoans),
      liabGovtAccommodation: fillBlankLiabilityWithNA(prev.liabGovtAccommodation),
      liabWater: fillBlankLiabilityWithNA(prev.liabWater),
      liabElectricity: fillBlankLiabilityWithNA(prev.liabElectricity),
      liabTelephone: fillBlankLiabilityWithNA(prev.liabTelephone),
      liabGovtTransport: fillBlankLiabilityWithNA(prev.liabGovtTransport),
      liabOtherDues: fillBlankLiabilityWithNA(prev.liabOtherDues),
      liabIncomeTax: {
        institution:
          prev.liabIncomeTax.institution.trim() ||
          (prev.pan.trim()
            ? `Assessment Year ${prev.assessmentYear}\n${prev.pan.toUpperCase()}`
            : '-N.A.-'),
        amount: prev.liabIncomeTax.amount.trim() || '-Nil-',
      },
      liabWealthTax: fillBlankLiabilityWithNA(prev.liabWealthTax),
      liabSalesTax: fillBlankLiabilityWithNA(prev.liabSalesTax),
      liabPropertyTax: fillBlankLiabilityWithNA(prev.liabPropertyTax),
    }));
  };

  const handleSignatureUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setSignatureMode('upload');
        updateField('signatureDataUrl', reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleDownloadSignature = () => {
    if (!formData.signatureDataUrl) return;
    const link = document.createElement('a');
    link.href = formData.signatureDataUrl;
    const nameTag = sanitizeFileBaseName(formData.employeeName.trim() || 'employee', 'employee');
    link.download = `signature-${nameTag}.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleSetCurrentDateNow = () => {
    const today = getCurrentDateDdMmYyyy();
    setAutoCurrentDate(true);
    setFormData((prev) => ({
      ...prev,
      declarationDate: today,
      liabilitiesAsOnDate: today,
    }));
  };

  const handleResetBlank = () => {
    if (!confirmClear) {
      setConfirmClear(true);
      window.setTimeout(() => setConfirmClear(false), 3500);
      return;
    }
    setFormData(createBlankAssetsDeclarationData());
    setAutoCurrentDate(true);
    setSignatureMode('manual');
    setConfirmClear(false);
    setExportStatus('');
  };

  const handleDownload4PagePdf = async () => {
    const refs = [p1Ref.current, p2Ref.current, p3Ref.current, p4Ref.current];
    if (refs.some((r) => !r)) {
      setExportStatus(
        t('Form pages are not ready yet. Please try again.', 'फॉर्म पेज तैयार नहीं हैं, कृपया पुनः प्रयास करें।')
      );
      return;
    }

    setIsExportingPdf(true);
    try {
      const pages = [];
      for (let i = 0; i < refs.length; i++) {
        setExportStatus(
          t(`Preparing PDF page ${i + 1} of 4...`, `PDF पेज ${i + 1} / 4 तैयार हो रहा है...`)
        );
        const { dataUrl, widthPx, heightPx } = await captureElementToJpegDataUrl(
          refs[i] as HTMLElement
        );
        pages.push({
          jpegBytes: dataUrlToUint8Array(dataUrl),
          widthPx,
          heightPx,
        });
      }
      setExportStatus(t('Building final 4-page PDF...', '4-पेज PDF बन रही है...'));
      const blob = buildPdfFromJpegPages(pages);
      const nameTag = formData.employeeName.trim() || 'blank';
      const fileName = `${sanitizeFileBaseName(
        `assets-declaration-${formData.financialYearShort}-${nameTag}`,
        `assets-declaration-${formData.financialYearShort}`
      )}.pdf`;
      triggerBlobDownload(blob, fileName);
      setExportStatus(
        t(
          '4-page PDF downloaded successfully (Page 1 Landscape, Pages 2–4 Portrait).',
          '4-पेज PDF सफलतापूर्वक डाउनलोड हो गई (पेज 1 लैंडस्केप, पेज 2–4 पोर्ट्रेट)।'
        )
      );
    } catch (err) {
      console.error('Assets Declaration PDF export error:', err);
      setExportStatus(
        t('Could not generate PDF. Please use Print → Save as PDF.', 'PDF बनाने में समस्या आई। कृपया प्रिंट → Save as PDF चुनें।')
      );
    } finally {
      setIsExportingPdf(false);
    }
  };

  const handlePrintAllPages = () => {
    setActiveTab('preview');
    window.setTimeout(() => window.print(), 200);
  };

  const inputCls =
    'w-full px-3 py-2 text-sm bg-white border border-[#D6CEBE] rounded-lg text-[#1C1917] focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]/25 focus:border-[#1E3A8A]';
  const labelCls = 'block text-xs font-semibold text-[#44403C] mb-1';
  const cellTextareaCls =
    'w-full min-w-[115px] px-2 py-1.5 text-xs bg-white border border-[#D6CEBE] rounded focus:outline-none focus:border-[#1E3A8A] resize-y';

  const ownerCols: Array<{ key: keyof AssetOwnerValues; label: string }> = [
    { key: 'self', label: t('Self', 'स्वयं (Self)') },
    { key: 'spouse', label: formData.relationName.trim() || t('Spouse', 'जीवनसाथी') },
    { key: 'dependant1', label: formData.dependant1Name.trim() || 'Dependant-1' },
    { key: 'dependant2', label: formData.dependant2Name.trim() || 'Dependant-2' },
    { key: 'dependant3', label: formData.dependant3Name.trim() || 'Dependant-3 Etc.' },
  ];

  const tabs: Array<{
    id: AssetsTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    { id: 'basic', label: t('1. Basic & Office (P1)', '1. मूल विवरण (पेज 1)'), icon: User },
    { id: 'movable', label: t('2. Movable Assets (P2)', '2. चल संपत्ति (पेज 2)'), icon: Wallet },
    { id: 'immovable', label: t('3. Immovable Assets (P3)', '3. अचल संपत्ति (पेज 3)'), icon: Building2 },
    { id: 'liabilities', label: t('4. Liabilities & Sign (P3-4)', '4. देयताएँ व हस्ताक्षर (पेज 3-4)'), icon: ShieldAlert },
    { id: 'preview', label: t('5. Print Preview & PDF', '5. प्रिंट प्रीव्यू व PDF'), icon: Eye },
  ];

  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      {/* Header Toolbar */}
      <div className="no-print bg-white border border-[#E5E0D8] rounded-xl p-6 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <p className="text-xs uppercase tracking-widest text-[#9A3412] font-bold">
              {t('Annual Assets & Liabilities · चल-अचल संपत्ति घोषणा पत्र', 'वार्षिक चल-अचल संपत्ति एवं देयता घोषणा पत्र')}
            </p>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#1C1917]">
              {t(
                `Current Assets Declaration (${formData.financialYearShort})`,
                `वर्तमान संपत्ति घोषणा पत्र (${formData.financialYearShort})`
              )}
            </h1>
            <p className="text-sm text-[#57534E]">
              {t(
                'Fill this blank form digitally, preview all 4 auto-aligned pages (Page 1 Landscape, Pages 2–4 Portrait), then print or download the exact PDF.',
                'इस रिक्त फॉर्म को डिजिटल भरें, सभी 4 ऑटो-अलाइन पेज का प्रिंट प्रीव्यू देखें और हूबहू PDF डाउनलोड या प्रिंट करें।'
              )}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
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
              <span>{t('Print 4 Pages', 'प्रिंट (4 पेज)')}</span>
            </button>

            <button
              type="button"
              disabled={isExportingPdf}
              onClick={handleDownload4PagePdf}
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
                  : t('Download 4-Page PDF', '4-पेज PDF डाउनलोड करें')}
              </span>
            </button>
          </div>
        </div>

        {exportStatus && (
          <div className="pt-2 border-t border-[#E5E0D8] text-xs font-semibold text-[#15803D]">
            {exportStatus}
          </div>
        )}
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
                {t('Auto-Synced Declaration Year', 'ऑटो-अपडेट घोषणा वर्ष')}
              </p>
              <p className="text-xs text-[#57534E]">
                {t(
                  `Defaulted to current Financial Year ${currentFy.financialYear} (AY ${currentFy.assessmentYear}).`,
                  `वर्तमान वित्तीय वर्ष ${currentFy.financialYear} (कर निर्धारण वर्ष ${currentFy.assessmentYear}) स्वतः सेट है।`
                )}
              </p>
            </div>
            <select
              value={parseFinancialYearStart(formData.financialYearShort) ?? currentFy.startYear}
              onChange={(e) =>
                setFormData((prev) =>
                  applyFinancialYearToAssetsData(prev, Number(e.target.value))
                )
              }
              className="px-3 py-2 text-xs font-bold bg-white border border-[#1E3A8A] rounded-lg text-[#1E3A8A] shrink-0"
            >
              {fyOptions.map((opt) => (
                <option key={opt.startYear} value={opt.startYear}>
                  FY {opt.financialYear} (AY {opt.assessmentYear})
                  {opt.startYear === currentFy.startYear ? t(' · Current', ' · वर्तमान') : ''}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="md:col-span-3">
              <label className={labelCls}>
                {t('Page 1 Top Heading (Optional Override)', 'पेज 1 शीर्षक (खाली छोड़ने पर स्वतः बनेगा)')}
              </label>
              <input
                type="text"
                className={inputCls}
                value={formData.officeHeaderTitle}
                onChange={(e) => updateField('officeHeaderTitle', e.target.value)}
                placeholder={`OFFICE OF THE BLOCK EDUCATION OFFICER ... EMPLOYEE INFORMATION FOR ASSETS AND LIABILITIES ${formData.financialYearShort}`}
              />
            </div>

            <div>
              <label className={labelCls}>Block (प्रखंड)</label>
              <input
                type="text"
                className={inputCls}
                value={formData.block}
                onChange={(e) => updateField('block', e.target.value)}
                placeholder="e.g. Simri"
              />
            </div>
            <div>
              <label className={labelCls}>District (जिला)</label>
              <input
                type="text"
                className={inputCls}
                value={formData.district}
                onChange={(e) => updateField('district', e.target.value)}
                placeholder="e.g. Buxar"
              />
            </div>
            <div>
              <label className={labelCls}>Treasury (कोषागार)</label>
              <input
                type="text"
                className={inputCls}
                value={formData.treasury}
                onChange={(e) => updateField('treasury', e.target.value)}
              />
            </div>
            <div>
              <label className={labelCls}>DDO Code</label>
              <input
                type="text"
                className={`${inputCls} uppercase`}
                value={formData.ddoCode}
                onChange={(e) => updateField('ddoCode', e.target.value.toUpperCase())}
              />
            </div>
            <div>
              <label className={labelCls}>DDO Designation</label>
              <input
                type="text"
                className={inputCls}
                value={formData.ddoDesignation}
                onChange={(e) => updateField('ddoDesignation', e.target.value)}
                placeholder="e.g. DPO Establishment Buxar"
              />
            </div>
            <div>
              <label className={labelCls}>PAN No.</label>
              <input
                type="text"
                maxLength={10}
                className={`${inputCls} uppercase font-mono-tabular`}
                value={formData.pan}
                onChange={(e) => updateField('pan', e.target.value.toUpperCase())}
                placeholder="ABCDE1234F"
              />
            </div>

            <div>
              <label className={labelCls}>Name of the Employee</label>
              <input
                type="text"
                className={inputCls}
                value={formData.employeeName}
                onChange={(e) => updateField('employeeName', e.target.value)}
              />
            </div>
            <div>
              <label className={labelCls}>Relation Type</label>
              <select
                className={inputCls}
                value={formData.relationType}
                onChange={(e) =>
                  updateField(
                    'relationType',
                    e.target.value as AssetsDeclarationData['relationType']
                  )
                }
              >
                <option value="wife of">wife of</option>
                <option value="son of">son of</option>
                <option value="daughter of">daughter of</option>
                <option value="spouse of">spouse of</option>
              </select>
            </div>
            <div>
              <label className={labelCls}>
                Spouse / Father&apos;s Name (Also Page 2–3 Column 2)
              </label>
              <input
                type="text"
                className={inputCls}
                value={formData.relationName}
                onChange={(e) => updateField('relationName', e.target.value)}
              />
            </div>

            <div>
              <label className={labelCls}>Age (Years)</label>
              <input
                type="text"
                inputMode="numeric"
                className={inputCls}
                value={formData.age}
                onChange={(e) => updateField('age', e.target.value)}
              />
            </div>
            <div>
              <label className={labelCls}>Employee&apos;s Designation</label>
              <input
                type="text"
                className={inputCls}
                value={formData.designation}
                onChange={(e) => updateField('designation', e.target.value)}
                placeholder="e.g. School Teacher, TGT (Hindi)"
              />
            </div>
            <div>
              <label className={labelCls}>Employee&apos;s Department</label>
              <input
                type="text"
                className={inputCls}
                value={formData.department}
                onChange={(e) => updateField('department', e.target.value)}
                placeholder="e.g. Education"
              />
            </div>
            <div className="md:col-span-2">
              <label className={labelCls}>Name of the Office / School</label>
              <input
                type="text"
                className={inputCls}
                value={formData.officeName}
                onChange={(e) => updateField('officeName', e.target.value)}
                placeholder="e.g. Ucchaya Madhyamik Vidyalaya, Gangauli, Simri, Buxar"
              />
            </div>
            <div>
              <label className={labelCls}>GPF / CPF / PRAN No.</label>
              <input
                type="text"
                className={`${inputCls} font-mono-tabular`}
                value={formData.gpfCpfPran}
                onChange={(e) => updateField('gpfCpfPran', e.target.value)}
              />
            </div>

            <div>
              <label className={labelCls}>Gender</label>
              <select
                className={inputCls}
                value={formData.gender}
                onChange={(e) => updateField('gender', e.target.value)}
              >
                <option value="">-- Select --</option>
                <option value="Male">Male</option>
                <option value="Female">Female</option>
                <option value="Other">Other</option>
              </select>
            </div>
            <div>
              <label className={labelCls}>Date of Birth (DD/MM/YYYY)</label>
              <input
                type="text"
                inputMode="numeric"
                maxLength={10}
                className={inputCls}
                value={formData.dob}
                onChange={(e) => updateDateField('dob', e.target.value)}
                placeholder="DD/MM/YYYY"
              />
            </div>
            <div>
              <label className={labelCls}>Cadre</label>
              <input
                type="text"
                className={inputCls}
                value={formData.cadre}
                onChange={(e) => updateField('cadre', e.target.value)}
                placeholder="e.g. District / State"
              />
            </div>
            <div>
              <label className={labelCls}>Class / Group</label>
              <input
                type="text"
                className={inputCls}
                value={formData.employeeClass}
                onChange={(e) => updateField('employeeClass', e.target.value)}
                placeholder="e.g. III / C"
              />
            </div>
            <div>
              <label className={labelCls}>Home District</label>
              <input
                type="text"
                className={inputCls}
                value={formData.homeDistrict}
                onChange={(e) => updateField('homeDistrict', e.target.value)}
              />
            </div>
          </div>

          {/* Dependant Column Headings */}
          <div className="border-t border-[#E5E0D8] pt-5 space-y-3">
            <h3 className="text-sm font-bold text-[#1C1917]">
              {t(
                'Dependants Column Headers (Auto-applied to Pages 2 & 3)',
                'आश्रितों के नाम (पेज 2 और पेज 3 टेबल में स्वतः जुड़ेंगे)'
              )}
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className={labelCls}>Dependant-1 Name</label>
                <input
                  type="text"
                  className={inputCls}
                  value={formData.dependant1Name}
                  onChange={(e) => updateField('dependant1Name', e.target.value)}
                />
              </div>
              <div>
                <label className={labelCls}>Dependant-2 Name</label>
                <input
                  type="text"
                  className={inputCls}
                  value={formData.dependant2Name}
                  onChange={(e) => updateField('dependant2Name', e.target.value)}
                />
              </div>
              <div>
                <label className={labelCls}>Dependant-3 Etc. Name</label>
                <input
                  type="text"
                  className={inputCls}
                  value={formData.dependant3Name}
                  onChange={(e) => updateField('dependant3Name', e.target.value)}
                />
              </div>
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
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg border border-[#0F766E] text-[#0F766E] bg-[#F0FDFA] hover:bg-[#CCFBF1]"
              >
                <Eye className="w-3.5 h-3.5" />
                <span>{t('Preview Form', 'प्रीव्यू देखें')}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setActiveTab('movable');
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                className="px-5 py-2.5 text-sm font-semibold rounded-lg bg-[#1E3A8A] text-white hover:bg-[#172554]"
              >
                {t('Next: Movable Assets →', 'आगे: चल संपत्ति →')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: MOVABLE ASSETS (PAGE 2) */}
      {activeTab === 'movable' && (
        <div className="no-print bg-white border border-[#E5E0D8] rounded-xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-lg font-bold text-[#1C1917]">
                {t('Page 2 — Details of Movable Assets', 'पेज 2 — चल संपत्ति का विवरण')}
              </h2>
              <p className="text-xs text-[#57534E]">
                {t(
                  'Cells wrap and auto-adjust height cleanly inside the PDF table.',
                  'PDF में टेक्स्ट और स्पेस अपने-आप एडजस्ट हो जाएगा।'
                )}
              </p>
            </div>
            <button
              type="button"
              onClick={fillMovableBlanksWithNil}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg border border-[#15803D] text-[#15803D] bg-[#ECFDF5] hover:bg-[#D1FAE5]"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>{t('Fill Empty Cells with -Nil-', 'खाली बॉक्स में -Nil- भरें')}</span>
            </button>
          </div>

          <div className="overflow-x-auto border border-[#D6CEBE] rounded-lg">
            <table className="w-full text-xs border-collapse">
              <thead className="bg-[#F5F0E6]">
                <tr>
                  <th className="p-2 border-b border-r border-[#D6CEBE] w-[52px]">Sr.</th>
                  <th className="p-2 border-b border-r border-[#D6CEBE] text-left min-w-[200px]">
                    Description
                  </th>
                  {ownerCols.map((c) => (
                    <th key={c.key} className="p-2 border-b border-r last:border-r-0 border-[#D6CEBE]">
                      {c.label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {(
                  [
                    ['(i)', 'Cash', 'movableCash'],
                    [
                      '(ii)',
                      'Deposits in Banks, Financial Institutions & NBFCs',
                      'movableBankDeposits',
                    ],
                    [
                      '(iii)',
                      'Bonds, Debentures and Shares in companies',
                      'movableBondsShares',
                    ],
                    [
                      '(iv)',
                      'NSS, Postal Savings, LIC Policies, etc.',
                      'movableOtherFinancial',
                    ],
                    ['(v)', 'Motor Vehicles (details of make, etc.)', 'movableVehicles'],
                    ['(vi)', 'Jewellery (weight and value)', 'movableJewellery'],
                    [
                      '(vii)',
                      'Other assets (claims / interests)',
                      'movableOtherAssets',
                    ],
                  ] as Array<[string, string, MovableKey]>
                ).map(([sr, desc, key]) => (
                  <tr key={key} className="border-b border-[#E5E0D8]">
                    <td className="p-2 border-r border-[#E5E0D8] text-center font-semibold">
                      {sr}
                    </td>
                    <td className="p-2 border-r border-[#E5E0D8] font-medium">{desc}</td>
                    {ownerCols.map((c) => (
                      <td key={c.key} className="p-1.5 border-r last:border-r-0 border-[#E5E0D8]">
                        <textarea
                          rows={2}
                          className={cellTextareaCls}
                          value={formData[key][c.key]}
                          onChange={(e) => updateOwnerCell(key, c.key, e.target.value)}
                          placeholder="-Nil-"
                        />
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
            <button
              type="button"
              onClick={() => {
                setActiveTab('basic');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="px-4 py-2 text-xs font-semibold rounded-lg border border-[#D6CEBE] bg-white hover:bg-[#F5F0E6]"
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
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg border border-[#0F766E] text-[#0F766E] bg-[#F0FDFA] hover:bg-[#CCFBF1]"
              >
                <Eye className="w-3.5 h-3.5" />
                <span>{t('Preview Form', 'प्रीव्यू देखें')}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setActiveTab('immovable');
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                className="px-5 py-2.5 text-sm font-semibold rounded-lg bg-[#1E3A8A] text-white hover:bg-[#172554]"
              >
                {t('Next: Immovable Assets →', 'आगे: अचल संपत्ति →')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: IMMOVABLE ASSETS (PAGE 3) */}
      {activeTab === 'immovable' && (
        <div className="no-print bg-white border border-[#E5E0D8] rounded-xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-lg font-bold text-[#1C1917]">
                {t('Page 3 — Details of Immovable Assets', 'पेज 3 — अचल संपत्ति का विवरण')}
              </h2>
              <p className="text-xs text-[#57534E]">
                {t(
                  'Include location, survey/door no., extent/area, and current market value where applicable.',
                  'लागू होने पर स्थान, खसरा/होल्डिंग नं., रकबा और वर्तमान बाजार मूल्य लिखें।'
                )}
              </p>
            </div>
            <button
              type="button"
              onClick={fillImmovableBlanksWithNil}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg border border-[#15803D] text-[#15803D] bg-[#ECFDF5] hover:bg-[#D1FAE5]"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>{t('Fill Empty Cells with -Nil-', 'खाली बॉक्स में -Nil- भरें')}</span>
            </button>
          </div>

          <div className="overflow-x-auto border border-[#D6CEBE] rounded-lg">
            <table className="w-full text-xs border-collapse">
              <thead className="bg-[#F5F0E6]">
                <tr>
                  <th className="p-2 border-b border-r border-[#D6CEBE] w-[52px]">Sr.</th>
                  <th className="p-2 border-b border-r border-[#D6CEBE] text-left min-w-[210px]">
                    Description
                  </th>
                  {ownerCols.map((c) => (
                    <th key={c.key} className="p-2 border-b border-r last:border-r-0 border-[#D6CEBE]">
                      {c.label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {(
                  [
                    ['(i)', 'Agricultural Land (Location, Survey No., Area, Value)', 'immovableAgriLand'],
                    ['(ii)', 'Non-Agricultural Land (Location, Survey No., Area, Value)', 'immovableNonAgriLand'],
                    ['(iii)', 'Buildings — Commercial & Residential', 'immovableBuildings'],
                    ['(iv)', 'Houses / Apartments, etc.', 'immovableHouses'],
                    ['(v)', 'Others (such as interest in property)', 'immovableOthers'],
                  ] as Array<[string, string, ImmovableKey]>
                ).map(([sr, desc, key]) => (
                  <tr key={key} className="border-b border-[#E5E0D8]">
                    <td className="p-2 border-r border-[#E5E0D8] text-center font-semibold">
                      {sr}
                    </td>
                    <td className="p-2 border-r border-[#E5E0D8] font-medium">{desc}</td>
                    {ownerCols.map((c) => (
                      <td key={c.key} className="p-1.5 border-r last:border-r-0 border-[#E5E0D8]">
                        <textarea
                          rows={2}
                          className={cellTextareaCls}
                          value={formData[key][c.key]}
                          onChange={(e) => updateOwnerCell(key, c.key, e.target.value)}
                          placeholder="-Nil-"
                        />
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
            <button
              type="button"
              onClick={() => {
                setActiveTab('movable');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="px-4 py-2 text-xs font-semibold rounded-lg border border-[#D6CEBE] bg-white hover:bg-[#F5F0E6]"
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
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg border border-[#0F766E] text-[#0F766E] bg-[#F0FDFA] hover:bg-[#CCFBF1]"
              >
                <Eye className="w-3.5 h-3.5" />
                <span>{t('Preview Form', 'प्रीव्यू देखें')}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setActiveTab('liabilities');
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                className="px-5 py-2.5 text-sm font-semibold rounded-lg bg-[#1E3A8A] text-white hover:bg-[#172554]"
              >
                {t('Next: Liabilities & Signature →', 'आगे: देयताएँ व हस्ताक्षर →')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: LIABILITIES & SIGNATURE (PAGES 3 & 4) */}
      {activeTab === 'liabilities' && (
        <div className="no-print bg-white border border-[#E5E0D8] rounded-xl p-6 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-lg font-bold text-[#1C1917]">
                {t('Pages 3 & 4 — Liabilities, Taxes & Declaration', 'पेज 3 व 4 — देयताएँ, कर एवं घोषणा')}
              </h2>
            </div>
            <button
              type="button"
              onClick={fillLiabilitiesBlanksWithNA}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg border border-[#15803D] text-[#15803D] bg-[#ECFDF5] hover:bg-[#D1FAE5]"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>{t('Fill Blanks with -N.A.- / -Nil-', 'खाली बॉक्स में -N.A.- / -Nil- भरें')}</span>
            </button>
          </div>

          <div className="bg-[#FBF9F5] border border-[#E5E0D8] rounded-xl p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="inline-flex items-center gap-2 text-xs font-bold text-[#1E3A8A] cursor-pointer">
                <input
                  type="checkbox"
                  checked={autoCurrentDate}
                  onChange={(e) => {
                    const checked = e.target.checked;
                    setAutoCurrentDate(checked);
                    if (checked) handleSetCurrentDateNow();
                  }}
                  className="rounded border-[#1E3A8A] text-[#1E3A8A]"
                />
                <span>
                  {t(
                    `Auto-update Current Date (${getCurrentDateDdMmYyyy()})`,
                    `वर्तमान तिथि स्वतः अपडेट रखें (${getCurrentDateDdMmYyyy()})`
                  )}
                </span>
              </label>
              <button
                type="button"
                onClick={handleSetCurrentDateNow}
                className="px-2.5 py-1 text-[11px] font-semibold rounded border border-[#1E3A8A] text-[#1E3A8A] bg-white hover:bg-[#EFF6FF]"
              >
                {t('Reset to Today', 'आज की तिथि सेट करें')}
              </button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className={labelCls}>Amount Outstanding As On (DD/MM/YYYY)</label>
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={10}
                  className={inputCls}
                  value={formData.liabilitiesAsOnDate}
                  onChange={(e) => {
                    setAutoCurrentDate(false);
                    updateDateField('liabilitiesAsOnDate', e.target.value);
                  }}
                  placeholder={getCurrentDateDdMmYyyy()}
                />
              </div>
              <div>
                <label className={labelCls}>Place</label>
                <input
                  type="text"
                  className={inputCls}
                  value={formData.place}
                  onChange={(e) => updateField('place', e.target.value)}
                  placeholder={formData.district || 'e.g. Buxar'}
                />
              </div>
              <div>
                <label className={labelCls}>Declaration Date (DD/MM/YYYY)</label>
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={10}
                  className={inputCls}
                  value={formData.declarationDate}
                  onChange={(e) => {
                    setAutoCurrentDate(false);
                    updateDateField('declarationDate', e.target.value);
                  }}
                  placeholder={getCurrentDateDdMmYyyy()}
                />
              </div>
            </div>
          </div>

          <div className="overflow-x-auto border border-[#D6CEBE] rounded-lg">
            <table className="w-full text-xs border-collapse">
              <thead className="bg-[#F5F0E6]">
                <tr>
                  <th className="p-2 border-b border-r border-[#D6CEBE] text-left min-w-[240px]">
                    Liability / Due Description
                  </th>
                  <th className="p-2 border-b border-r border-[#D6CEBE] text-left">
                    Name &amp; Address of Bank / Dept.
                  </th>
                  <th className="p-2 border-b border-[#D6CEBE] text-left w-[180px]">
                    Amount Outstanding
                  </th>
                </tr>
              </thead>
              <tbody>
                {(
                  [
                    ['(a)(i) Loans from Banks', 'liabBankLoans'],
                    ['(a)(ii) Loans from Financial Institutions', 'liabFinancialLoans'],
                    ['(a)(iii)(a) Govt Accommodation Dues', 'liabGovtAccommodation'],
                    ['(a)(iii)(b) Water Supply Dues', 'liabWater'],
                    ['(a)(iii)(c) Electricity Dues', 'liabElectricity'],
                    ['(a)(iii)(d) Telephone Dues', 'liabTelephone'],
                    ['(a)(iii)(e) Govt Transport Dues', 'liabGovtTransport'],
                    ['(a)(iii)(f) Other Dues', 'liabOtherDues'],
                    ['(b)(i) Income Tax (AY & PAN)', 'liabIncomeTax'],
                    ['(b)(ii) Wealth Tax', 'liabWealthTax'],
                    ['(b)(iii) Sales Tax', 'liabSalesTax'],
                    ['(b)(iv) Property Tax', 'liabPropertyTax'],
                  ] as Array<[string, LiabilityKey]>
                ).map(([label, key]) => (
                  <tr key={key} className="border-b border-[#E5E0D8]">
                    <td className="p-2 border-r border-[#E5E0D8] font-medium">{label}</td>
                    <td className="p-1.5 border-r border-[#E5E0D8]">
                      <input
                        type="text"
                        className="w-full px-2 py-1.5 text-xs border border-[#D6CEBE] rounded"
                        value={formData[key].institution}
                        onChange={(e) => updateLiability(key, 'institution', e.target.value)}
                        placeholder={
                          key === 'liabIncomeTax' && formData.pan
                            ? `AY ${formData.assessmentYear} / ${formData.pan}`
                            : '-N.A.-'
                        }
                      />
                    </td>
                    <td className="p-1.5">
                      <input
                        type="text"
                        className="w-full px-2 py-1.5 text-xs border border-[#D6CEBE] rounded"
                        value={formData[key].amount}
                        onChange={(e) => updateLiability(key, 'amount', e.target.value)}
                        placeholder="-Nil-"
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* A. Personal Detail & Declaration Footer (Synced with Tab 1 & Page 4 Preview) */}
          <div className="bg-[#FBF9F5] border border-[#D6CEBE] rounded-xl p-5 space-y-4">
            <div className="space-y-0.5">
              <h3 className="text-sm font-bold text-[#1E3A8A]">
                {t(
                  'A. Personal Detail & Employee Footer (Page 4 Preview)',
                  'A. Personal Detail एवं घोषणा विवरण (पेज 4 प्रीव्यू)'
                )}
              </h3>
              <p className="text-xs text-[#57534E]">
                {t(
                  'Auto-synced with Step 1 — edit here or in Step 1; all fields appear cleanly on Page 4.',
                  'स्टेप 1 से स्वतः जुड़ा है — यहाँ या स्टेप 1 में भरें, ये सभी विवरण पेज 4 के प्रीव्यू में दिखेंगे।'
                )}
              </p>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className={labelCls}>GPF / CPF / PRAN No.</label>
                <input
                  type="text"
                  className={`${inputCls} font-mono-tabular`}
                  value={formData.gpfCpfPran}
                  onChange={(e) => updateField('gpfCpfPran', e.target.value)}
                />
              </div>
              <div>
                <label className={labelCls}>Gender</label>
                <select
                  className={inputCls}
                  value={formData.gender}
                  onChange={(e) => updateField('gender', e.target.value)}
                >
                  <option value="">-- Select --</option>
                  <option value="Male">Male</option>
                  <option value="Female">Female</option>
                  <option value="Other">Other</option>
                </select>
              </div>
              <div>
                <label className={labelCls}>Date of Birth (DD/MM/YYYY)</label>
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={10}
                  className={inputCls}
                  value={formData.dob}
                  onChange={(e) => updateDateField('dob', e.target.value)}
                  placeholder="DD/MM/YYYY"
                />
              </div>
              <div>
                <label className={labelCls}>Class / Group</label>
                <input
                  type="text"
                  className={inputCls}
                  value={formData.employeeClass}
                  onChange={(e) => updateField('employeeClass', e.target.value)}
                  placeholder="e.g. III / C"
                />
              </div>
              <div>
                <label className={labelCls}>Cadre</label>
                <input
                  type="text"
                  className={inputCls}
                  value={formData.cadre}
                  onChange={(e) => updateField('cadre', e.target.value)}
                  placeholder="e.g. District / State"
                />
              </div>
              <div>
                <label className={labelCls}>Home District</label>
                <input
                  type="text"
                  className={inputCls}
                  value={formData.homeDistrict}
                  onChange={(e) => updateField('homeDistrict', e.target.value)}
                />
              </div>
              <div>
                <label className={labelCls}>Name of Employee</label>
                <input
                  type="text"
                  className={inputCls}
                  value={formData.employeeName}
                  onChange={(e) => updateField('employeeName', e.target.value)}
                />
              </div>
              <div>
                <label className={labelCls}>Designation</label>
                <input
                  type="text"
                  className={inputCls}
                  value={formData.designation}
                  onChange={(e) => updateField('designation', e.target.value)}
                  placeholder="e.g. School Teacher, TGT (Hindi)"
                />
              </div>
              <div>
                <label className={labelCls}>Department</label>
                <input
                  type="text"
                  className={inputCls}
                  value={formData.department}
                  onChange={(e) => updateField('department', e.target.value)}
                  placeholder="e.g. Education"
                />
              </div>
            </div>
          </div>

          {/* Optional Signature Mode (Manual vs Upload/Download) */}
          <div className="bg-[#FBF9F5] border border-[#E5E0D8] rounded-xl p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="space-y-0.5">
                <p className="text-xs font-bold text-[#1C1917] flex items-center gap-1.5">
                  <FileCheck2 className="w-4 h-4 text-[#1E3A8A]" />
                  <span>{t('Signature Option (Optional)', 'हस्ताक्षर विकल्प (वैकल्पिक)')}</span>
                </p>
                <p className="text-xs text-[#57534E]">
                  {t(
                    'Choose Manual to keep the line blank for pen signing after printing, or upload a digital signature image.',
                    'प्रिंट के बाद पेन से हस्ताक्षर करने हेतु Manual चुनें, या अपनी हस्ताक्षर फोटो अपलोड करें।'
                  )}
                </p>
              </div>
              <div className="inline-flex rounded-lg border border-[#D6CEBE] bg-white p-0.5">
                <button
                  type="button"
                  onClick={() => {
                    setSignatureMode('manual');
                    updateField('signatureDataUrl', '');
                  }}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors ${
                    signatureMode === 'manual'
                      ? 'bg-[#1E3A8A] text-white'
                      : 'text-[#44403C] hover:bg-[#F5F0E6]'
                  }`}
                >
                  {t('Manual (Pen Sign)', 'मैनुअल (पेन से हस्ताक्षर)')}
                </button>
                <button
                  type="button"
                  onClick={() => setSignatureMode('upload')}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors ${
                    signatureMode === 'upload'
                      ? 'bg-[#1E3A8A] text-white'
                      : 'text-[#44403C] hover:bg-[#F5F0E6]'
                  }`}
                >
                  {t('Upload Image', 'फोटो अपलोड')}
                </button>
              </div>
            </div>

            {signatureMode === 'upload' && (
              <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-[#E5E0D8]">
                {formData.signatureDataUrl && (
                  <div className="relative border border-[#D6CEBE] bg-white rounded-lg px-2 py-1">
                    <img
                      src={formData.signatureDataUrl}
                      alt="Signature preview"
                      className="h-9 max-w-[140px] object-contain"
                    />
                    <button
                      type="button"
                      aria-label="Remove signature"
                      onClick={() => updateField('signatureDataUrl', '')}
                      className="absolute -top-2 -right-2 w-5 h-5 rounded-full bg-[#991B1B] text-white flex items-center justify-center"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                )}
                <label className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg border border-[#1E3A8A] text-[#1E3A8A] bg-white hover:bg-[#EFF6FF] cursor-pointer">
                  <Upload className="w-3.5 h-3.5" />
                  <span>
                    {formData.signatureDataUrl
                      ? t('Change Signature', 'हस्ताक्षर बदलें')
                      : t('Choose Signature', 'हस्ताक्षर चुनें')}
                  </span>
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={handleSignatureUpload}
                  />
                </label>
                {formData.signatureDataUrl && (
                  <button
                    type="button"
                    onClick={handleDownloadSignature}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg border border-[#0F766E] text-[#0F766E] bg-[#F0FDFA] hover:bg-[#CCFBF1]"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>{t('Download Signature', 'हस्ताक्षर डाउनलोड करें')}</span>
                  </button>
                )}
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
            <button
              type="button"
              onClick={() => {
                setActiveTab('immovable');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="px-4 py-2 text-xs font-semibold rounded-lg border border-[#D6CEBE] bg-white hover:bg-[#F5F0E6]"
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

      {/* TAB 5: PRINT PREVIEW & PDF DOWNLOAD (4 PAGES) */}
      {activeTab === 'preview' && (
        <div className="space-y-8">
          <div className="no-print bg-[#EFF6FF] border border-[#BFDBFE] rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs sm:text-sm font-semibold text-[#1E3A8A]">
              {t(
                'Preview Ready — Check all 4 auto-aligned pages below, then Print or Download exact 4-page PDF.',
                'प्रीव्यू तैयार है — नीचे सभी 4 पेज जाँच लें, फिर प्रिंट या 4-पेज PDF डाउनलोड करें।'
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
                <span>{t('Print 4 Pages', 'प्रिंट करें')}</span>
              </button>
              <button
                type="button"
                disabled={isExportingPdf}
                onClick={handleDownload4PagePdf}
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
                    : t('Download Exact 4-Page PDF', '4-पेज PDF डाउनलोड करें')}
                </span>
              </button>
            </div>
          </div>

          {[
            {
              label: 'Page 1 of 4 — Landscape A4: Employee Information for Assets and Liabilities',
              node: <AssetsPage1EmployeeInfo data={formData} />,
              wide: true,
            },
            {
              label: 'Page 2 of 4 — Portrait A4: Declaration & Details of Movable Assets',
              node: <AssetsPage2Movable data={formData} />,
              wide: false,
            },
            {
              label: 'Page 3 of 4 — Portrait A4: Details of Immovable Assets & Liabilities (Part 1)',
              node: <AssetsPage3ImmovableAndLiabilities1 data={formData} />,
              wide: false,
            },
            {
              label: 'Page 4 of 4 — Portrait A4: Liabilities (Part 2), Personal Detail & Declaration',
              node: <AssetsPage4Liabilities2AndPersonal data={formData} />,
              wide: false,
            },
          ].map((page) => (
            <div key={page.label} className="space-y-2">
              <div className="no-print text-xs font-bold uppercase tracking-wider text-[#57534E]">
                {page.label}
              </div>
              <div className="overflow-x-auto pb-2">
                <div
                  className={`mx-auto shadow-lg border border-[#D6CEBE] bg-white ${
                    page.wide ? 'w-[1123px]' : 'w-[794px]'
                  }`}
                >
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
                setActiveTab('liabilities');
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
                <span>{t('Print 4 Pages', 'प्रिंट करें (4 पेज)')}</span>
              </button>
              <button
                type="button"
                disabled={isExportingPdf}
                onClick={handleDownload4PagePdf}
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
                    : t('Download Exact 4-Page PDF', '4-पेज PDF डाउनलोड करें')}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Always-mounted offscreen exact-size A4 sheets for 1-click PDF capture */}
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
        <AssetsPage1EmployeeInfo ref={p1Ref} data={formData} />
        <AssetsPage2Movable ref={p2Ref} data={formData} />
        <AssetsPage3ImmovableAndLiabilities1 ref={p3Ref} data={formData} />
        <AssetsPage4Liabilities2AndPersonal ref={p4Ref} data={formData} />
      </div>
    </section>
  );
};

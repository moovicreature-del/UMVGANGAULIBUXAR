export interface MonthlyAppliedRates {
  daPercent?: string;
  hraPercent?: string;
  cpfPercent?: string;
  medical?: string;
  cityTransport?: string;
  otherAllowance?: string;
  groupInsurance?: string;
}

export interface TdsMonthlyRow {
  id: string;
  monthLabel: string;
  basicPay: string;
  da: string;
  hra: string;
  medical: string;
  cityTransport: string;
  transportDa: string;
  otherAllowance: string;
  cpfGpf: string;
  groupInsurance: string;
  professionalTax: string;
  hbaRecovery: string;
  incomeTax: string;
  appliedRates?: MonthlyAppliedRates;
}

export interface TdsQuarterRow {
  quarter: string;
  receiptNo: string;
  amountPaid: string;
  taxDeducted: string;
  taxDeposited: string;
}

export interface TdsBinRow {
  sno: number;
  monthLabel: string;
  taxDeposited: string;
  receipt24G: string;
  ddoSerial: string;
  voucherDate: string;
  matchingStatus: string;
}

export interface TdsCinRow {
  sno: number;
  taxDeposited: string;
  bsrCode: string;
  depositDate: string;
  challanSerial: string;
  matchingStatus: string;
}

export interface TdsClauseRow {
  label: string;
  amount: string;
}

export interface TdsChapterViaOtherRow {
  section: string;
  grossAmount: string;
  qualifyingAmount: string;
  deductibleAmount: string;
}

export interface TdsFormData {
  // Header / Financial & Assessment Year
  financialYear: string; // e.g. '2025-2026'
  assessmentYear: string; // e.g. '2026-2027'
  fyShort: string; // e.g. '2025-26'
  regimeHeading: string; // 'नई कर व्यवस्था के तहत'

  // Basic Employee & Office Details (Shared across Pages 1, 2, 5)
  employeeNameHi: string;
  employeeNameEn: string;
  designationHi: string;
  designationEn: string;
  officeNameHi: string;
  officeBlock: string;
  officeDistrict: string;
  pan: string;
  treasuryName: string;
  payLevel: string;
  payPeriodFrom: string;
  payPeriodTo: string;

  // Page 1 Section (क) — Income from Salary (blank overrides when autoCalculate OFF or custom entry)
  p1BasicSalary: string;
  p1Da: string;
  p1Hra: string;
  p1Medical: string;
  p1Transport: string;
  p1TransportDa: string;
  p1SpecialBonus: string;
  p1DaArrear: string;
  p1PayArrear: string;

  // Page 1 Section (ख) — Tax Computation Extras
  p1StdDeduction: string; // default '75000' or blank
  p1ProfessionalTax: string;
  p1OtherSourcesIncome: string;
  p1HousePropertyIncome: string;
  p1SavingsInterest: string;
  p1FdRdInterest: string;
  p1Rebate87AOverride: string;
  p1MonthlyTaxPaid: string;
  p1ChallanTaxPaid: string;
  p1ChallanNo: string;
  p1ChallanDate: string;

  // Page 2 — Form No. 16 Part-A
  employerNameAddress: string;
  deductorPanOrAadhaar: string;
  deductorTan: string;
  employeeRefNo: string;
  citAddress: string;
  citCity: string;
  citPinCode: string;
  periodFromMonth: string;
  periodFromYear: string;
  periodToMonth: string;
  periodToYear: string;
  quarters: TdsQuarterRow[];
  binRows: TdsBinRow[];
  cinRows: TdsCinRow[];

  // Verification (Shared default for Pages 2 & 4, with optional separate fields)
  verifierName: string;
  verifierParentName: string;
  verifierDesignation: string;
  verifierTaxAmount: string;
  verifierTaxInWords: string;
  verifierPlace: string;
  verifierDate: string;

  // Page 3 — Part B (Annexure) Items 1 to 9
  p3Salary17_1: string;
  p3Perquisites17_2: string;
  p3ProfitsInLieu17_3: string;
  p3OtherEmployerSalary: string;
  p3Exempt10_5: string;
  p3Exempt10_10Gratuity: string;
  p3Exempt10_10ACommute: string;
  p3Exempt10_10AALeave: string;
  p3Exempt10_13AHra: string;
  p3Exempt10_14Other: string;
  p3ExemptOtherClauses: TdsClauseRow[];
  p3StdDeduction16ia: string;
  p3EntertainmentAllowance: string;
  p3ProfTax16iii: string;
  p3OtherHouseProperty: string;
  p3OtherSources: string;

  // Page 4 — Part B (Annexure) Items 10 to 21
  p4Sec80CGross: string;
  p4Sec80CDeductible: string;
  p4Sec80CCCGross: string;
  p4Sec80CCCDeductible: string;
  p4Sec80CCD1Gross: string;
  p4Sec80CCD1Deductible: string;
  p4Sec80CCD1BGross: string;
  p4Sec80CCD1BDeductible: string;
  p4Sec80CCD2Gross: string;
  p4Sec80CCD2Deductible: string;
  p4Sec80DGross: string;
  p4Sec80DDeductible: string;
  p4Sec80EGross: string;
  p4Sec80EDeductible: string;
  p4Sec80GGross: string;
  p4Sec80GQualifying: string;
  p4Sec80GDeductible: string;
  p4Sec80TTAGross: string;
  p4Sec80TTAQualifying: string;
  p4Sec80TTADeductible: string;
  p4OtherChapterVia: TdsChapterViaOtherRow[];
  p4Surcharge: string;
  p4Relief89: string;
  p4Tds12BAA: string;
  p4Tcs12BAA: string;

  // Page 5 — Monthly Salary Statement (12 months + DA Arrear + 3 blank rows)
  monthlyRows: TdsMonthlyRow[];
}

export interface FinancialYearInfo {
  startYear: number;
  endYear: number;
  financialYear: string; // e.g. '2026-2027'
  fyShort: string; // e.g. '2026-27'
  assessmentYear: string; // e.g. '2027-2028'
  ayShort: string; // e.g. '2027-28'
  payPeriodFrom: string; // e.g. '01/03/2026'
  payPeriodTo: string; // e.g. '28/02/2027' (leap-year aware)
  periodFromMonth: string; // 'March'
  periodFromYear: string; // '2026'
  periodToMonth: string; // 'February'
  periodToYear: string; // '2027'
  monthlyLabelsHi: string[];
  binMonthLabelsEn: string[];
}

function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

export function buildFinancialYearInfo(startYear: number): FinancialYearInfo {
  const sy = Math.floor(startYear);
  const ey = sy + 1;
  const eyShort = String(ey).slice(-2);
  const ayEnd = ey + 1;
  const ayEndShort = String(ayEnd).slice(-2);
  const febLastDay = isLeapYear(ey) ? '29' : '28';

  return {
    startYear: sy,
    endYear: ey,
    financialYear: `${sy}-${ey}`,
    fyShort: `${sy}-${eyShort}`,
    assessmentYear: `${ey}-${ayEnd}`,
    ayShort: `${ey}-${ayEndShort}`,
    payPeriodFrom: `01/03/${sy}`,
    payPeriodTo: `${febLastDay}/02/${ey}`,
    periodFromMonth: 'March',
    periodFromYear: String(sy),
    periodToMonth: 'February',
    periodToYear: String(ey),
    monthlyLabelsHi: [
      `मार्च, ${sy}`,
      `अप्रैल, ${sy}`,
      `मई, ${sy}`,
      `जून, ${sy}`,
      `जुलाई, ${sy}`,
      `अगस्त, ${sy}`,
      `सितम्बर, ${sy}`,
      `अक्टूबर, ${sy}`,
      `नवम्बर, ${sy}`,
      `दिसम्बर, ${sy}`,
      `जनवरी, ${ey}`,
      `फरवरी, ${ey}`,
      'DA Arrear',
      '',
      '',
      '',
    ],
    binMonthLabelsEn: [
      `March ${sy}`,
      `April ${sy}`,
      `May ${sy}`,
      `June ${sy}`,
      `July ${sy}`,
      `August ${sy}`,
      `September ${sy}`,
      `October ${sy}`,
      `November ${sy}`,
      `December ${sy}`,
      `January ${ey}`,
      `February ${ey}`,
    ],
  };
}

/**
 * Computes the active Indian Financial Year from a Date (defaults to today):
 * April–December -> currentYear to currentYear+1
 * January–March  -> currentYear-1 to currentYear
 */
export function getCurrentFinancialYearInfo(date: Date = new Date()): FinancialYearInfo {
  const year = date.getFullYear();
  const month = date.getMonth();
  const startYear = month >= 3 ? year : year - 1;
  return buildFinancialYearInfo(startYear);
}

/**
 * Parses the starting 4-digit year from strings like "2026-2027" or "2026-27".
 */
export function parseFinancialYearStart(raw: string): number | null {
  const match = String(raw || '').trim().match(/^(\d{4})/);
  if (!match) return null;
  const yr = Number(match[1]);
  if (!Number.isFinite(yr) || yr < 1990 || yr > 2100) return null;
  return yr;
}

/**
 * Syncs all year-dependent fields (AY, short FY, salary period dates,
 * Hindi monthly rows & English BIN rows) while preserving entered amounts.
 */
export function applyFinancialYearToFormData(
  prev: TdsFormData,
  startYear: number
): TdsFormData {
  const fy = buildFinancialYearInfo(startYear);
  return {
    ...prev,
    financialYear: fy.financialYear,
    assessmentYear: fy.assessmentYear,
    fyShort: fy.fyShort,
    payPeriodFrom: fy.payPeriodFrom,
    payPeriodTo: fy.payPeriodTo,
    periodFromMonth: fy.periodFromMonth,
    periodFromYear: fy.periodFromYear,
    periodToMonth: fy.periodToMonth,
    periodToYear: fy.periodToYear,
    monthlyRows: prev.monthlyRows.map((row, idx) =>
      idx < 12 ? { ...row, monthLabel: fy.monthlyLabelsHi[idx] } : row
    ),
    binRows: prev.binRows.map((row, idx) =>
      idx < 12 ? { ...row, monthLabel: fy.binMonthLabelsEn[idx] } : row
    ),
  };
}

export function createBlankMonthlyRows(startYear?: number): TdsMonthlyRow[] {
  const fy =
    startYear != null ? buildFinancialYearInfo(startYear) : getCurrentFinancialYearInfo();
  return fy.monthlyLabelsHi.map((monthLabel, idx) => ({
    id: `m-${idx + 1}`,
    monthLabel,
    basicPay: '',
    da: '',
    hra: '',
    medical: '',
    cityTransport: '',
    transportDa: '',
    otherAllowance: '',
    cpfGpf: '',
    groupInsurance: '',
    professionalTax: '',
    hbaRecovery: '',
    incomeTax: '',
  }));
}

export function createBlankTdsFormData(startYear?: number): TdsFormData {
  const fy =
    startYear != null ? buildFinancialYearInfo(startYear) : getCurrentFinancialYearInfo();
  return {
    financialYear: fy.financialYear,
    assessmentYear: fy.assessmentYear,
    fyShort: fy.fyShort,
    regimeHeading: 'नई कर व्यवस्था के तहत',

    employeeNameHi: '',
    employeeNameEn: '',
    designationHi: '',
    designationEn: '',
    officeNameHi: '',
    officeBlock: '',
    officeDistrict: '',
    pan: '',
    treasuryName: '',
    payLevel: '',
    payPeriodFrom: fy.payPeriodFrom,
    payPeriodTo: fy.payPeriodTo,

    p1BasicSalary: '',
    p1Da: '',
    p1Hra: '',
    p1Medical: '',
    p1Transport: '',
    p1TransportDa: '',
    p1SpecialBonus: '',
    p1DaArrear: '',
    p1PayArrear: '',

    p1StdDeduction: '',
    p1ProfessionalTax: '',
    p1OtherSourcesIncome: '',
    p1HousePropertyIncome: '',
    p1SavingsInterest: '',
    p1FdRdInterest: '',
    p1Rebate87AOverride: '',
    p1MonthlyTaxPaid: '',
    p1ChallanTaxPaid: '',
    p1ChallanNo: '',
    p1ChallanDate: '',

    employerNameAddress: '',
    deductorPanOrAadhaar: '',
    deductorTan: '',
    employeeRefNo: '',
    citAddress: '',
    citCity: '',
    citPinCode: '',
    periodFromMonth: fy.periodFromMonth,
    periodFromYear: fy.periodFromYear,
    periodToMonth: fy.periodToMonth,
    periodToYear: fy.periodToYear,
    quarters: [1, 2, 3, 4].map((q) => ({
      quarter: `Quarter ${q}`,
      receiptNo: '',
      amountPaid: '',
      taxDeducted: '',
      taxDeposited: '',
    })),
    binRows: fy.binMonthLabelsEn.map((monthLabel, idx) => ({
      sno: idx + 1,
      monthLabel,
      taxDeposited: '',
      receipt24G: '',
      ddoSerial: '',
      voucherDate: '',
      matchingStatus: '',
    })),
    cinRows: [1, 2, 3, 4].map((sno) => ({
      sno,
      taxDeposited: '',
      bsrCode: '',
      depositDate: '',
      challanSerial: '',
      matchingStatus: '',
    })),

    verifierName: '',
    verifierParentName: '',
    verifierDesignation: '',
    verifierTaxAmount: '',
    verifierTaxInWords: '',
    verifierPlace: '',
    verifierDate: '',

    p3Salary17_1: '',
    p3Perquisites17_2: '',
    p3ProfitsInLieu17_3: '',
    p3OtherEmployerSalary: '',
    p3Exempt10_5: '',
    p3Exempt10_10Gratuity: '',
    p3Exempt10_10ACommute: '',
    p3Exempt10_10AALeave: '',
    p3Exempt10_13AHra: '',
    p3Exempt10_14Other: '',
    p3ExemptOtherClauses: Array.from({ length: 6 }, () => ({ label: '', amount: '' })),
    p3StdDeduction16ia: '',
    p3EntertainmentAllowance: '',
    p3ProfTax16iii: '',
    p3OtherHouseProperty: '',
    p3OtherSources: '',

    p4Sec80CGross: '',
    p4Sec80CDeductible: '',
    p4Sec80CCCGross: '',
    p4Sec80CCCDeductible: '',
    p4Sec80CCD1Gross: '',
    p4Sec80CCD1Deductible: '',
    p4Sec80CCD1BGross: '',
    p4Sec80CCD1BDeductible: '',
    p4Sec80CCD2Gross: '',
    p4Sec80CCD2Deductible: '',
    p4Sec80DGross: '',
    p4Sec80DDeductible: '',
    p4Sec80EGross: '',
    p4Sec80EDeductible: '',
    p4Sec80GGross: '',
    p4Sec80GQualifying: '',
    p4Sec80GDeductible: '',
    p4Sec80TTAGross: '',
    p4Sec80TTAQualifying: '',
    p4Sec80TTADeductible: '',
    p4OtherChapterVia: Array.from({ length: 7 }, () => ({
      section: '',
      grossAmount: '',
      qualifyingAmount: '',
      deductibleAmount: '',
    })),
    p4Surcharge: '',
    p4Relief89: '',
    p4Tds12BAA: '',
    p4Tcs12BAA: '',

    monthlyRows: createBlankMonthlyRows(),
  };
}

export function parseNum(val: string | number | undefined | null): number {
  if (typeof val === 'number') return Number.isFinite(val) ? val : 0;
  const cleaned = String(val || '').replace(/[^0-9.\-]/g, '');
  if (!cleaned) return 0;
  const parsed = Number(cleaned);
  return Number.isFinite(parsed) ? parsed : 0;
}

export function hasAnyValue(val: string | number | undefined | null): boolean {
  return String(val ?? '').trim() !== '';
}

export function formatIndianAmount(num: number, showNilWhenZero = false): string {
  if (!Number.isFinite(num)) return '';
  const rounded = Math.round(num);
  if (rounded === 0) return showNilWhenZero ? '-Nil-' : '';
  return rounded.toLocaleString('en-IN');
}

export function formatIndianRs(num: number, showNilWhenZero = false): string {
  if (!Number.isFinite(num)) return '';
  const rounded = Math.round(num);
  if (rounded === 0) return showNilWhenZero ? '-Nil-' : '';
  return `${rounded.toLocaleString('en-IN')}/-`;
}

export function numberToIndianWords(num: number): string {
  const n = Math.round(Math.abs(num));
  if (n === 0) return 'Zero';
  const ones = [
    '',
    'One',
    'Two',
    'Three',
    'Four',
    'Five',
    'Six',
    'Seven',
    'Eight',
    'Nine',
    'Ten',
    'Eleven',
    'Twelve',
    'Thirteen',
    'Fourteen',
    'Fifteen',
    'Sixteen',
    'Seventeen',
    'Eighteen',
    'Nineteen',
  ];
  const tens = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];

  const twoDigits = (x: number): string => {
    if (x < 20) return ones[x];
    const t = Math.floor(x / 10);
    const o = x % 10;
    return o ? `${tens[t]} ${ones[o]}` : tens[t];
  };

  const threeDigits = (x: number): string => {
    const h = Math.floor(x / 100);
    const rem = x % 100;
    if (h && rem) return `${ones[h]} Hundred ${twoDigits(rem)}`;
    if (h) return `${ones[h]} Hundred`;
    return twoDigits(rem);
  };

  const parts: string[] = [];
  const crore = Math.floor(n / 10000000);
  const lakh = Math.floor((n % 10000000) / 100000);
  const thousand = Math.floor((n % 100000) / 1000);
  const rest = n % 1000;

  if (crore) parts.push(`${twoDigits(crore)} Crore`);
  if (lakh) parts.push(`${twoDigits(lakh)} Lakh`);
  if (thousand) parts.push(`${twoDigits(thousand)} Thousand`);
  if (rest) parts.push(threeDigits(rest));
  return parts.join(' ');
}

export interface MonthlyAutoRates {
  enabled: boolean;
  daPercent: string; // default '66'
  hraPercent: string; // default '5'
  cpfPercent: string; // default '10' (0-100, on Basic + DA)
  defaultMedical: string; // default '1000'
  defaultCityTransport: string; // default '0'
  defaultOtherAllowance: string; // default '0'
  defaultGroupInsurance: string; // default '30'
}

export const DEFAULT_MONTHLY_AUTO_RATES: MonthlyAutoRates = {
  enabled: true,
  daPercent: '',
  hraPercent: '',
  cpfPercent: '',
  defaultMedical: '',
  defaultCityTransport: '',
  defaultOtherAllowance: '',
  defaultGroupInsurance: '',
};

export function createDefaultMonthlyAutoRates(): MonthlyAutoRates {
  return { ...DEFAULT_MONTHLY_AUTO_RATES };
}

/**
 * Checks whether a monthly row is a regular selectable salary month (indices 0-11,
 * non-empty label, and not a DA Arrear row).
 */
export function isRegularMonthRow(row: TdsMonthlyRow, idx: number): boolean {
  return (
    idx >= 0 &&
    idx < 12 &&
    hasAnyValue(row.monthLabel) &&
    !row.monthLabel.toLowerCase().includes('arrear')
  );
}

/**
 * Sanitizes a raw numeric/percent string for input fields.
 * For percent fields, rejects values outside [0, maxPercent].
 */
export function sanitizeRateNumberString(
  raw: string,
  options: { allowDecimal?: boolean; max?: number } = {}
): string | null {
  const { allowDecimal = true, max } = options;
  let cleaned = String(raw ?? '').replace(allowDecimal ? /[^0-9.]/g : /[^0-9]/g, '');
  if (allowDecimal) {
    const firstDot = cleaned.indexOf('.');
    if (firstDot !== -1) {
      cleaned = cleaned.slice(0, firstDot + 1) + cleaned.slice(firstDot + 1).replace(/\./g, '');
    }
  }
  if (cleaned === '') return '';
  if (cleaned === '.') return '0.';
  const num = Number(cleaned);
  if (!Number.isFinite(num) || num < 0) return null;
  if (typeof max === 'number' && num > max) return null;
  return cleaned;
}

/**
 * Extracts only the non-blank fields entered by the user into a partial
 * MonthlyAppliedRates patch. Blank is ignored (never treated as 0).
 * Explicit "0" IS kept as "0".
 */
export function extractRatePatchFromInputs(rates: MonthlyAutoRates): MonthlyAppliedRates {
  const patch: MonthlyAppliedRates = {};
  const addPct = (val: string, max: number): string | undefined => {
    const s = String(val ?? '').trim();
    if (!s) return undefined;
    const n = Number(s);
    if (!Number.isFinite(n) || n < 0 || n > max) return undefined;
    return String(n);
  };
  const addAmt = (val: string): string | undefined => {
    const s = String(val ?? '').trim();
    if (!s) return undefined;
    const n = Number(s);
    if (!Number.isFinite(n) || n < 0) return undefined;
    return String(Math.round(n));
  };

  const da = addPct(rates.daPercent, 500);
  if (da !== undefined) patch.daPercent = da;
  const hra = addPct(rates.hraPercent, 100);
  if (hra !== undefined) patch.hraPercent = hra;
  const cpf = addPct(rates.cpfPercent, 100);
  if (cpf !== undefined) patch.cpfPercent = cpf;
  const med = addAmt(rates.defaultMedical);
  if (med !== undefined) patch.medical = med;
  const ta = addAmt(rates.defaultCityTransport);
  if (ta !== undefined) patch.cityTransport = ta;
  const oth = addAmt(rates.defaultOtherAllowance);
  if (oth !== undefined) patch.otherAllowance = oth;
  const gis = addAmt(rates.defaultGroupInsurance);
  if (gis !== undefined) patch.groupInsurance = gis;

  return patch;
}

/**
 * Formats a compact screen-only badge text summarizing the rates applied to a month.
 */
export function formatAppliedRatesBadge(rates?: MonthlyAppliedRates): string {
  if (!rates) return '';
  const parts: string[] = [];
  if (rates.daPercent !== undefined) parts.push(`DA ${rates.daPercent}%`);
  if (rates.hraPercent !== undefined) parts.push(`HRA ${rates.hraPercent}%`);
  if (rates.cpfPercent !== undefined) parts.push(`CPF ${rates.cpfPercent}%`);
  if (rates.medical !== undefined) parts.push(`Med ₹${formatIndianAmount(Number(rates.medical), false) || '0'}`);
  if (rates.cityTransport !== undefined) parts.push(`TA ₹${formatIndianAmount(Number(rates.cityTransport), false) || '0'}`);
  if (rates.otherAllowance !== undefined) parts.push(`Oth ₹${formatIndianAmount(Number(rates.otherAllowance), false) || '0'}`);
  if (rates.groupInsurance !== undefined) parts.push(`Ins ₹${formatIndianAmount(Number(rates.groupInsurance), false) || '0'}`);
  return parts.join(' • ');
}

/**
 * Formats a human-readable Hindi summary of a newly applied rate patch.
 */
export function formatRatePatchSummaryHi(patch: MonthlyAppliedRates): string {
  const parts: string[] = [];
  if (patch.daPercent !== undefined) parts.push(`DA ${patch.daPercent}%`);
  if (patch.hraPercent !== undefined) parts.push(`HRA ${patch.hraPercent}%`);
  if (patch.cpfPercent !== undefined) parts.push(`CPF ${patch.cpfPercent}%`);
  if (patch.medical !== undefined) parts.push(`Medical ₹${formatIndianAmount(Number(patch.medical), false) || '0'}`);
  if (patch.cityTransport !== undefined) parts.push(`TA ₹${formatIndianAmount(Number(patch.cityTransport), false) || '0'}`);
  if (patch.otherAllowance !== undefined) parts.push(`Other ₹${formatIndianAmount(Number(patch.otherAllowance), false) || '0'}`);
  if (patch.groupInsurance !== undefined) parts.push(`Insurance ₹${formatIndianAmount(Number(patch.groupInsurance), false) || '0'}`);
  return parts.join(', ');
}

/**
 * Applies a partial rate patch to a single monthly row, preserving any columns
 * not present in the patch. Saves merged rates on `row.appliedRates` even if
 * Basic Pay is not yet entered, so future Basic Pay entry auto-fills with them.
 */
export function applyRatePatchToMonthlyRow(
  row: TdsMonthlyRow,
  patch: MonthlyAppliedRates
): TdsMonthlyRow {
  const mergedRates: MonthlyAppliedRates = { ...(row.appliedRates || {}), ...patch };
  const next: TdsMonthlyRow = { ...row, appliedRates: mergedRates };
  const basic = parseNum(row.basicPay);

  if (basic <= 0) {
    return next;
  }

  let daChanged = false;

  if (patch.daPercent !== undefined) {
    const daPct = parseNum(patch.daPercent);
    next.da = String(Math.round((basic * daPct) / 100));
    daChanged = true;
  }

  if (patch.hraPercent !== undefined) {
    const hraPct = parseNum(patch.hraPercent);
    next.hra = String(Math.round((basic * hraPct) / 100));
  }

  if (patch.medical !== undefined) {
    next.medical = String(Math.round(Math.max(0, parseNum(patch.medical))));
  }

  if (patch.cityTransport !== undefined) {
    next.cityTransport = String(Math.round(Math.max(0, parseNum(patch.cityTransport))));
  }

  if (patch.daPercent !== undefined || patch.cityTransport !== undefined) {
    const effectiveDaPct =
      mergedRates.daPercent !== undefined ? parseNum(mergedRates.daPercent) : undefined;
    const effectiveTa = Math.max(0, parseNum(next.cityTransport));
    if (effectiveTa === 0 && (patch.cityTransport !== undefined || hasAnyValue(next.cityTransport))) {
      next.transportDa = '0';
    } else if (effectiveDaPct !== undefined && effectiveTa > 0) {
      next.transportDa = String(Math.round((effectiveTa * effectiveDaPct) / 100));
    } else if (patch.cityTransport !== undefined && effectiveTa === 0) {
      next.transportDa = '0';
    }
  }

  if (patch.otherAllowance !== undefined) {
    next.otherAllowance = String(Math.round(Math.max(0, parseNum(patch.otherAllowance))));
  }

  if (patch.cpfPercent !== undefined || (daChanged && mergedRates.cpfPercent !== undefined)) {
    const cpfPct = Math.min(100, Math.max(0, parseNum(mergedRates.cpfPercent)));
    const effectiveDa = parseNum(next.da);
    next.cpfGpf = String(Math.round(((basic + effectiveDa) * cpfPct) / 100));
  }

  if (patch.groupInsurance !== undefined) {
    next.groupInsurance = String(Math.round(Math.max(0, parseNum(patch.groupInsurance))));
  }

  return next;
}

/**
 * Recalculates a row using ONLY its own saved `appliedRates`.
 * Used when the user types/updates Basic Pay (or City Transport) on a row
 * while "Auto-fill on Basic Pay typing" is ON.
 * Blank Basic Pay clears auto-calculated columns so no stale total appears.
 */
export function recalculateRowFromAppliedRates(
  row: TdsMonthlyRow,
  options?: { preserveRowCityTransport?: boolean }
): TdsMonthlyRow {
  const rates = row.appliedRates;
  const basic = parseNum(row.basicPay);
  const isArrearRow = row.monthLabel.toLowerCase().includes('arrear');
  const next: TdsMonthlyRow = { ...row };

  if (!rates || Object.keys(rates).length === 0) {
    if (!isArrearRow && (!hasAnyValue(row.basicPay) || basic <= 0) && !options?.preserveRowCityTransport) {
      return next;
    }
    return next;
  }

  if (basic > 0) {
    if (rates.daPercent !== undefined) {
      next.da = String(Math.round((basic * parseNum(rates.daPercent)) / 100));
    }
    if (rates.hraPercent !== undefined) {
      next.hra = String(Math.round((basic * parseNum(rates.hraPercent)) / 100));
    }
    if (rates.medical !== undefined) {
      next.medical = String(Math.round(Math.max(0, parseNum(rates.medical))));
    }
    if (!options?.preserveRowCityTransport && rates.cityTransport !== undefined) {
      next.cityTransport = String(Math.round(Math.max(0, parseNum(rates.cityTransport))));
    }
    const effectiveTa = Math.max(0, parseNum(next.cityTransport));
    if (rates.daPercent !== undefined && (hasAnyValue(next.cityTransport) || rates.cityTransport !== undefined)) {
      next.transportDa = String(Math.round((effectiveTa * parseNum(rates.daPercent)) / 100));
    }
    if (rates.otherAllowance !== undefined) {
      next.otherAllowance = String(Math.round(Math.max(0, parseNum(rates.otherAllowance))));
    }
    if (rates.cpfPercent !== undefined) {
      const cpfPct = Math.min(100, Math.max(0, parseNum(rates.cpfPercent)));
      next.cpfGpf = String(Math.round(((basic + parseNum(next.da)) * cpfPct) / 100));
    }
    if (rates.groupInsurance !== undefined) {
      next.groupInsurance = String(Math.round(Math.max(0, parseNum(rates.groupInsurance))));
    }
    return next;
  }

  // Regular month row with Basic Pay cleared -> clear only auto-controlled cells
  if (!isArrearRow && (!hasAnyValue(row.basicPay) || basic <= 0)) {
    if (options?.preserveRowCityTransport) {
      const ct = Math.max(0, parseNum(row.cityTransport));
      if (rates.daPercent !== undefined) {
        next.transportDa = ct > 0 ? String(Math.round((ct * parseNum(rates.daPercent)) / 100)) : '';
      }
      return next;
    }
    if (rates.daPercent !== undefined) {
      next.da = '';
      next.transportDa = '';
    }
    if (rates.hraPercent !== undefined) next.hra = '';
    if (rates.medical !== undefined) next.medical = '';
    if (rates.cityTransport !== undefined) {
      next.cityTransport = '';
      next.transportDa = '';
    }
    if (rates.otherAllowance !== undefined) next.otherAllowance = '';
    if (rates.cpfPercent !== undefined) next.cpfGpf = '';
    if (rates.groupInsurance !== undefined) next.groupInsurance = '';
    return next;
  }

  return next;
}

export function buildQuartersFromMonthlyRows(
  rows: TdsMonthlyRow[],
  existingQuarters: TdsQuarterRow[]
): TdsQuarterRow[] {
  const sumRange = (indices: number[]) => {
    let gross = 0;
    let tax = 0;
    indices.forEach((idx) => {
      const r = rows[idx];
      if (!r) return;
      gross +=
        parseNum(r.basicPay) +
        parseNum(r.da) +
        parseNum(r.hra) +
        parseNum(r.medical) +
        parseNum(r.cityTransport) +
        parseNum(r.transportDa) +
        parseNum(r.otherAllowance);
      tax += parseNum(r.incomeTax);
    });
    return { gross, tax };
  };

  // Matches Bihar FY March–February cycle so Q1+Q2+Q3+Q4 = exact annual Page 5 total
  const extraIndices = rows.map((_, i) => i).filter((i) => i >= 12);
  const groups = [
    sumRange([0, 1, 2]),
    sumRange([3, 4, 5]),
    sumRange([6, 7, 8]),
    sumRange([9, 10, 11, ...extraIndices]),
  ];

  return groups.map((g, idx) => ({
    quarter: existingQuarters[idx]?.quarter || `Quarter ${idx + 1}`,
    receiptNo: existingQuarters[idx]?.receiptNo || '',
    amountPaid: g.gross > 0 ? String(Math.round(g.gross)) : '',
    taxDeducted: g.tax > 0 ? String(Math.round(g.tax)) : '',
    taxDeposited: g.tax > 0 ? String(Math.round(g.tax)) : '',
  }));
}

export interface MonthlyRowCalc {
  totalIncome: number;
  totalDeduction: number;
  netIncome: number;
  hasData: boolean;
}

export interface TaxSlabResult {
  taxableBase: number;
  tax: number;
}

export interface TdsComputed {
  hasAnyIncomeData: boolean;
  monthlyRowCalcs: MonthlyRowCalc[];
  monthlyTotals: {
    basicPay: number;
    da: number;
    hra: number;
    medical: number;
    cityTransport: number;
    transportDa: number;
    otherAllowance: number;
    totalIncome: number;
    cpfGpf: number;
    groupInsurance: number;
    professionalTax: number;
    hbaRecovery: number;
    totalDeduction: number;
    netIncome: number;
    incomeTax: number;
  };
  // Page 1 Section (क)
  p1: {
    basicSalary: number;
    da: number;
    hra: number;
    medical: number;
    transport: number;
    transportDa: number;
    specialBonus: number;
    daArrear: number;
    payArrear: number;
    grossSalary: number;
    // Section (ख)
    stdDeduction: number;
    professionalTax: number;
    totalSec16Deduction: number;
    salaryAfterSec16: number;
    otherSourcesIncome: number;
    housePropertyIncome: number;
    savingsInterest: number;
    fdRdInterest: number;
    grossTotalIncome: number;
    taxableIncomeRounded: number;
    slabs: TaxSlabResult[]; // 7 slabs
    slabTotalTax: number;
    rebate87A: number;
    netTaxBeforeCess: number;
    healthCess: number;
    totalTaxAndCess: number;
    monthlyTaxPaid: number;
    challanTaxPaid: number;
    finalPayable: number;
  };
  // Page 2 Part-A totals
  p2: {
    qAmountPaidTotal: number;
    qTaxDeductedTotal: number;
    qTaxDepositedTotal: number;
    binTotal: number;
    cinTotal: number;
  };
  // Page 3 Part-B (1-9)
  p3: {
    s17_1: number;
    s17_2: number;
    s17_3: number;
    grossTotal1d: number;
    otherEmployer1e: number;
    exemptOtherTotal2h: number;
    totalExempt2i: number;
    currentEmployerSalary3: number;
    stdDeduction4a: number;
    entertainment4b: number;
    profTax4c: number;
    totalSec16_5: number;
    incomeHeadSalaries6: number;
    otherHouseProp7a: number;
    otherSources7b: number;
    totalOtherIncome8: number;
    grossTotalIncome9: number;
  };
  // Page 4 Part-B (10-21)
  p4: {
    total80CBlock10d: number;
    totalOtherViaGross10l: number;
    totalOtherViaQual10l: number;
    totalOtherViaDed10l: number;
    aggregateVia11: number;
    taxableIncome12: number;
    taxOnIncome13: number;
    rebate87A14: number;
    surcharge15: number;
    cess16: number;
    taxPayable17: number;
    relief89_18: number;
    tds12BAA_19: number;
    tcs12BAA_20: number;
    netTaxPayable21: number;
  };
}

function roundToNearest10(val: number): number {
  if (val <= 0) return 0;
  return Math.round(val / 10) * 10;
}

/**
 * Computes New Tax Regime (FY 2025-26 / AY 2026-27) income tax slabs,
 * Section 87A rebate (max Rs. 60,000 up to Rs. 12,00,000 taxable income + marginal relief),
 * and 4% Health & Education Cess.
 */
function computeNewRegimeTaxFY2526(taxableIncome: number): {
  slabs: TaxSlabResult[];
  slabTotalTax: number;
  rebate87A: number;
  netTaxBeforeCess: number;
  healthCess: number;
} {
  const inc = Math.max(0, taxableIncome);
  const slabDefs = [
    { min: 0, max: 400000, rate: 0 },
    { min: 400000, max: 800000, rate: 0.05 },
    { min: 800000, max: 1200000, rate: 0.1 },
    { min: 1200000, max: 1600000, rate: 0.15 },
    { min: 1600000, max: 2000000, rate: 0.2 },
    { min: 2000000, max: 2400000, rate: 0.25 },
    { min: 2400000, max: Infinity, rate: 0.3 },
  ];

  const slabs: TaxSlabResult[] = slabDefs.map((s) => {
    const portion = inc > s.min ? Math.min(inc, s.max) - s.min : 0;
    const tax = Math.round(portion * s.rate);
    return { taxableBase: portion, tax };
  });

  const slabTotalTax = slabs.reduce((acc, s) => acc + s.tax, 0);

  let rebate87A = 0;
  if (inc <= 1200000) {
    rebate87A = Math.min(slabTotalTax, 60000);
  } else {
    // Marginal relief under New Regime for FY 2025-26: tax cannot exceed income over 12L
    const excessOver12L = inc - 1200000;
    if (slabTotalTax > excessOver12L) {
      rebate87A = slabTotalTax - excessOver12L;
    }
  }

  const netTaxBeforeCess = Math.max(0, slabTotalTax - rebate87A);
  const healthCess = netTaxBeforeCess > 0 ? Math.round(netTaxBeforeCess * 0.04) : 0;

  return { slabs, slabTotalTax, rebate87A, netTaxBeforeCess, healthCess };
}

export function computeTdsCalculations(
  data: TdsFormData,
  autoCalculate: boolean
): TdsComputed {
  const monthlyTotals = {
    basicPay: 0,
    da: 0,
    hra: 0,
    medical: 0,
    cityTransport: 0,
    transportDa: 0,
    otherAllowance: 0,
    totalIncome: 0,
    cpfGpf: 0,
    groupInsurance: 0,
    professionalTax: 0,
    hbaRecovery: 0,
    totalDeduction: 0,
    netIncome: 0,
    incomeTax: 0,
  };

  let daArrearRowDa = 0;
  let normalDaSum = 0;

  const monthlyRowCalcs: MonthlyRowCalc[] = data.monthlyRows.map((row) => {
    const bp = parseNum(row.basicPay);
    const da = parseNum(row.da);
    const hra = parseNum(row.hra);
    const med = parseNum(row.medical);
    const ct = parseNum(row.cityTransport);
    const tda = parseNum(row.transportDa);
    const oth = parseNum(row.otherAllowance);
    const totalIncome = bp + da + hra + med + ct + tda + oth;

    const cpf = parseNum(row.cpfGpf);
    const gi = parseNum(row.groupInsurance);
    const pt = parseNum(row.professionalTax);
    const hba = parseNum(row.hbaRecovery);
    const totalDeduction = cpf + gi + pt + hba;
    const netIncome = totalIncome - totalDeduction;
    const itax = parseNum(row.incomeTax);

    const hasData =
      hasAnyValue(row.basicPay) ||
      hasAnyValue(row.da) ||
      hasAnyValue(row.hra) ||
      hasAnyValue(row.medical) ||
      hasAnyValue(row.cityTransport) ||
      hasAnyValue(row.transportDa) ||
      hasAnyValue(row.otherAllowance) ||
      hasAnyValue(row.cpfGpf) ||
      hasAnyValue(row.groupInsurance) ||
      hasAnyValue(row.professionalTax) ||
      hasAnyValue(row.hbaRecovery) ||
      hasAnyValue(row.incomeTax);

    monthlyTotals.basicPay += bp;
    monthlyTotals.da += da;
    monthlyTotals.hra += hra;
    monthlyTotals.medical += med;
    monthlyTotals.cityTransport += ct;
    monthlyTotals.transportDa += tda;
    monthlyTotals.otherAllowance += oth;
    monthlyTotals.totalIncome += totalIncome;
    monthlyTotals.cpfGpf += cpf;
    monthlyTotals.groupInsurance += gi;
    monthlyTotals.professionalTax += pt;
    monthlyTotals.hbaRecovery += hba;
    monthlyTotals.totalDeduction += totalDeduction;
    monthlyTotals.netIncome += netIncome;
    monthlyTotals.incomeTax += itax;

    if (row.monthLabel.toLowerCase().includes('arrear')) {
      daArrearRowDa += da;
    } else {
      normalDaSum += da;
    }

    return { totalIncome, totalDeduction, netIncome, hasData };
  });

  const hasMonthlyIncome = monthlyTotals.totalIncome > 0;

  // Page 1 Section (क)
  const basicSalary =
    hasAnyValue(data.p1BasicSalary) || !autoCalculate
      ? parseNum(data.p1BasicSalary)
      : monthlyTotals.basicPay;
  const da =
    hasAnyValue(data.p1Da) || !autoCalculate ? parseNum(data.p1Da) : normalDaSum;
  const hra =
    hasAnyValue(data.p1Hra) || !autoCalculate ? parseNum(data.p1Hra) : monthlyTotals.hra;
  const medical =
    hasAnyValue(data.p1Medical) || !autoCalculate
      ? parseNum(data.p1Medical)
      : monthlyTotals.medical;
  const transport =
    hasAnyValue(data.p1Transport) || !autoCalculate
      ? parseNum(data.p1Transport)
      : monthlyTotals.cityTransport;
  const transportDa =
    hasAnyValue(data.p1TransportDa) || !autoCalculate
      ? parseNum(data.p1TransportDa)
      : monthlyTotals.transportDa;
  const specialBonus =
    hasAnyValue(data.p1SpecialBonus) || !autoCalculate
      ? parseNum(data.p1SpecialBonus)
      : monthlyTotals.otherAllowance;
  const daArrear =
    hasAnyValue(data.p1DaArrear) || !autoCalculate
      ? parseNum(data.p1DaArrear)
      : daArrearRowDa;
  const payArrear = parseNum(data.p1PayArrear);

  const grossSalary =
    basicSalary +
    da +
    hra +
    medical +
    transport +
    transportDa +
    specialBonus +
    daArrear +
    payArrear;

  const hasAnyIncomeData = grossSalary > 0 || hasMonthlyIncome;

  // Page 1 Section (ख)
  const stdDeduction = hasAnyValue(data.p1StdDeduction)
    ? parseNum(data.p1StdDeduction)
    : autoCalculate && grossSalary > 0
    ? 75000
    : 0;
  const professionalTax =
    hasAnyValue(data.p1ProfessionalTax) || !autoCalculate
      ? parseNum(data.p1ProfessionalTax)
      : monthlyTotals.professionalTax;
  const totalSec16Deduction = stdDeduction + professionalTax;
  const salaryAfterSec16 = Math.max(0, grossSalary - totalSec16Deduction);

  const otherSourcesIncome = parseNum(data.p1OtherSourcesIncome);
  const housePropertyIncome = parseNum(data.p1HousePropertyIncome);
  const savingsInterest = parseNum(data.p1SavingsInterest);
  const fdRdInterest = parseNum(data.p1FdRdInterest);

  const grossTotalIncome =
    salaryAfterSec16 +
    otherSourcesIncome +
    housePropertyIncome +
    savingsInterest +
    fdRdInterest;

  const taxableIncomeRounded = autoCalculate
    ? roundToNearest10(grossTotalIncome)
    : grossTotalIncome;

  const taxCalc = computeNewRegimeTaxFY2526(taxableIncomeRounded);
  const rebate87A = hasAnyValue(data.p1Rebate87AOverride)
    ? parseNum(data.p1Rebate87AOverride)
    : autoCalculate
    ? taxCalc.rebate87A
    : 0;
  const netTaxBeforeCess = Math.max(0, taxCalc.slabTotalTax - rebate87A);
  const healthCess =
    autoCalculate && netTaxBeforeCess > 0 ? Math.round(netTaxBeforeCess * 0.04) : 0;
  const totalTaxAndCess = netTaxBeforeCess + healthCess;

  // Page 2 Part-A totals
  const qAmountPaidTotal = data.quarters.reduce((a, q) => a + parseNum(q.amountPaid), 0);
  const qTaxDeductedTotal = data.quarters.reduce((a, q) => a + parseNum(q.taxDeducted), 0);
  const qTaxDepositedTotal = data.quarters.reduce((a, q) => a + parseNum(q.taxDeposited), 0);
  const binTotal = data.binRows.reduce((a, r) => a + parseNum(r.taxDeposited), 0);
  const cinTotal = data.cinRows.reduce((a, r) => a + parseNum(r.taxDeposited), 0);

  const monthlyTaxPaid =
    hasAnyValue(data.p1MonthlyTaxPaid) || !autoCalculate
      ? parseNum(data.p1MonthlyTaxPaid)
      : monthlyTotals.incomeTax > 0
      ? monthlyTotals.incomeTax
      : binTotal;
  const challanTaxPaid =
    hasAnyValue(data.p1ChallanTaxPaid) || !autoCalculate
      ? parseNum(data.p1ChallanTaxPaid)
      : cinTotal;
  const finalPayable = Math.max(0, totalTaxAndCess - monthlyTaxPaid - challanTaxPaid);

  // Page 3 Part-B (1-9)
  const s17_1 =
    hasAnyValue(data.p3Salary17_1) || !autoCalculate
      ? parseNum(data.p3Salary17_1)
      : grossSalary;
  const s17_2 = parseNum(data.p3Perquisites17_2);
  const s17_3 = parseNum(data.p3ProfitsInLieu17_3);
  const grossTotal1d = s17_1 + s17_2 + s17_3;
  const otherEmployer1e = parseNum(data.p3OtherEmployerSalary);

  const exemptOtherTotal2h = data.p3ExemptOtherClauses.reduce(
    (a, c) => a + parseNum(c.amount),
    0
  );
  const totalExempt2i =
    parseNum(data.p3Exempt10_5) +
    parseNum(data.p3Exempt10_10Gratuity) +
    parseNum(data.p3Exempt10_10ACommute) +
    parseNum(data.p3Exempt10_10AALeave) +
    parseNum(data.p3Exempt10_13AHra) +
    parseNum(data.p3Exempt10_14Other) +
    exemptOtherTotal2h;

  const currentEmployerSalary3 = Math.max(0, grossTotal1d - totalExempt2i);
  const stdDeduction4a =
    hasAnyValue(data.p3StdDeduction16ia) || !autoCalculate
      ? parseNum(data.p3StdDeduction16ia)
      : stdDeduction;
  const entertainment4b = parseNum(data.p3EntertainmentAllowance);
  const profTax4c =
    hasAnyValue(data.p3ProfTax16iii) || !autoCalculate
      ? parseNum(data.p3ProfTax16iii)
      : professionalTax;
  const totalSec16_5 = stdDeduction4a + entertainment4b + profTax4c;
  const incomeHeadSalaries6 = Math.max(0, currentEmployerSalary3 + otherEmployer1e - totalSec16_5);

  const otherHouseProp7a =
    hasAnyValue(data.p3OtherHouseProperty) || !autoCalculate
      ? parseNum(data.p3OtherHouseProperty)
      : housePropertyIncome;
  const otherSources7b =
    hasAnyValue(data.p3OtherSources) || !autoCalculate
      ? parseNum(data.p3OtherSources)
      : otherSourcesIncome + savingsInterest + fdRdInterest;
  const totalOtherIncome8 = otherHouseProp7a + otherSources7b;
  const grossTotalIncome9 = incomeHeadSalaries6 + totalOtherIncome8;

  // Page 4 Part-B (10-21)
  const total80CBlock10d =
    parseNum(data.p4Sec80CDeductible) +
    parseNum(data.p4Sec80CCCDeductible) +
    parseNum(data.p4Sec80CCD1Deductible);
  const totalOtherViaGross10l = data.p4OtherChapterVia.reduce(
    (a, r) => a + parseNum(r.grossAmount),
    0
  );
  const totalOtherViaQual10l = data.p4OtherChapterVia.reduce(
    (a, r) => a + parseNum(r.qualifyingAmount),
    0
  );
  const totalOtherViaDed10l = data.p4OtherChapterVia.reduce(
    (a, r) => a + parseNum(r.deductibleAmount),
    0
  );
  const aggregateVia11 =
    total80CBlock10d +
    parseNum(data.p4Sec80CCD1BDeductible) +
    parseNum(data.p4Sec80CCD2Deductible) +
    parseNum(data.p4Sec80DDeductible) +
    parseNum(data.p4Sec80EDeductible) +
    parseNum(data.p4Sec80GDeductible) +
    parseNum(data.p4Sec80TTADeductible) +
    totalOtherViaDed10l;

  const taxableIncome12 = autoCalculate
    ? roundToNearest10(Math.max(0, grossTotalIncome9 - aggregateVia11))
    : Math.max(0, grossTotalIncome9 - aggregateVia11);

  const p4TaxCalc = computeNewRegimeTaxFY2526(taxableIncome12);
  const taxOnIncome13 = autoCalculate ? p4TaxCalc.slabTotalTax : 0;
  const rebate87A14 = autoCalculate ? p4TaxCalc.rebate87A : 0;
  const surcharge15 = parseNum(data.p4Surcharge);
  const cess16 =
    autoCalculate && Math.max(0, taxOnIncome13 + surcharge15 - rebate87A14) > 0
      ? Math.round(Math.max(0, taxOnIncome13 + surcharge15 - rebate87A14) * 0.04)
      : 0;
  const taxPayable17 = Math.max(0, taxOnIncome13 + surcharge15 + cess16 - rebate87A14);
  const relief89_18 = parseNum(data.p4Relief89);
  const tds12BAA_19 = parseNum(data.p4Tds12BAA);
  const tcs12BAA_20 = parseNum(data.p4Tcs12BAA);
  const netTaxPayable21 = Math.max(0, taxPayable17 - relief89_18 - tds12BAA_19 - tcs12BAA_20);

  return {
    hasAnyIncomeData,
    monthlyRowCalcs,
    monthlyTotals,
    p1: {
      basicSalary,
      da,
      hra,
      medical,
      transport,
      transportDa,
      specialBonus,
      daArrear,
      payArrear,
      grossSalary,
      stdDeduction,
      professionalTax,
      totalSec16Deduction,
      salaryAfterSec16,
      otherSourcesIncome,
      housePropertyIncome,
      savingsInterest,
      fdRdInterest,
      grossTotalIncome,
      taxableIncomeRounded,
      slabs: taxCalc.slabs,
      slabTotalTax: taxCalc.slabTotalTax,
      rebate87A,
      netTaxBeforeCess,
      healthCess,
      totalTaxAndCess,
      monthlyTaxPaid,
      challanTaxPaid,
      finalPayable,
    },
    p2: {
      qAmountPaidTotal,
      qTaxDeductedTotal,
      qTaxDepositedTotal,
      binTotal,
      cinTotal,
    },
    p3: {
      s17_1,
      s17_2,
      s17_3,
      grossTotal1d,
      otherEmployer1e,
      exemptOtherTotal2h,
      totalExempt2i,
      currentEmployerSalary3,
      stdDeduction4a,
      entertainment4b,
      profTax4c,
      totalSec16_5,
      incomeHeadSalaries6,
      otherHouseProp7a,
      otherSources7b,
      totalOtherIncome8,
      grossTotalIncome9,
    },
    p4: {
      total80CBlock10d,
      totalOtherViaGross10l,
      totalOtherViaQual10l,
      totalOtherViaDed10l,
      aggregateVia11,
      taxableIncome12,
      taxOnIncome13,
      rebate87A14,
      surcharge15,
      cess16,
      taxPayable17,
      relief89_18,
      tds12BAA_19,
      tcs12BAA_20,
      netTaxPayable21,
    },
  };
}

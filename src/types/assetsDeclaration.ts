import { buildFinancialYearInfo, getCurrentFinancialYearInfo } from './tdsForm';

export interface AssetOwnerValues {
  self: string;
  spouse: string;
  dependant1: string;
  dependant2: string;
  dependant3: string;
}

export interface LiabilityEntry {
  institution: string;
  amount: string;
}

export interface AssetsDeclarationData {
  // Year metadata (auto-synced from current Financial Year)
  financialYearShort: string; // e.g. '2026-27'
  financialYearSpaced: string; // e.g. '2026 - 2027'
  assessmentYear: string; // e.g. '2027-2028'
  liabilitiesAsOnDate: string; // DD/MM/YYYY

  // Header Office Details (Page 1)
  officeHeaderTitle: string; // Optional override; auto-builds if blank
  block: string;
  district: string;
  treasury: string;
  ddoCode: string;
  ddoDesignation: string;

  // Employee Details (Shared across Pages 1, 2, 4)
  pan: string;
  employeeName: string;
  relationType: 'wife of' | 'son of' | 'daughter of' | 'spouse of';
  relationName: string; // Also used as Spouse column header if entered
  age: string;
  designation: string;
  department: string;
  officeName: string;
  gpfCpfPran: string;
  gender: string;
  dob: string; // DD/MM/YYYY
  cadre: string;
  employeeClass: string;
  homeDistrict: string;

  // Family / Dependant Column Names (Pages 2 & 3)
  dependant1Name: string;
  dependant2Name: string;
  dependant3Name: string;

  // Page 2 — Movable Assets (i)-(vii)
  movableCash: AssetOwnerValues;
  movableBankDeposits: AssetOwnerValues;
  movableBondsShares: AssetOwnerValues;
  movableOtherFinancial: AssetOwnerValues;
  movableVehicles: AssetOwnerValues;
  movableJewellery: AssetOwnerValues;
  movableOtherAssets: AssetOwnerValues;

  // Page 3 — Immovable Assets (i)-(v)
  immovableAgriLand: AssetOwnerValues;
  immovableNonAgriLand: AssetOwnerValues;
  immovableBuildings: AssetOwnerValues;
  immovableHouses: AssetOwnerValues;
  immovableOthers: AssetOwnerValues;

  // Pages 3 & 4 — Liabilities (2)
  liabBankLoans: LiabilityEntry;
  liabFinancialLoans: LiabilityEntry;
  liabGovtAccommodation: LiabilityEntry;
  liabWater: LiabilityEntry;
  liabElectricity: LiabilityEntry;
  liabTelephone: LiabilityEntry;
  liabGovtTransport: LiabilityEntry;
  liabOtherDues: LiabilityEntry;
  liabIncomeTax: LiabilityEntry;
  liabWealthTax: LiabilityEntry;
  liabSalesTax: LiabilityEntry;
  liabPropertyTax: LiabilityEntry;

  // Footer Declaration (Page 4)
  place: string;
  declarationDate: string; // DD/MM/YYYY
  signatureDataUrl: string; // Optional uploaded signature image
}

export function createEmptyOwnerRow(): AssetOwnerValues {
  return {
    self: '',
    spouse: '',
    dependant1: '',
    dependant2: '',
    dependant3: '',
  };
}

export function createEmptyLiability(): LiabilityEntry {
  return {
    institution: '',
    amount: '',
  };
}

export function getCurrentDateDdMmYyyy(date: Date = new Date()): string {
  try {
    const parts = new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Asia/Kolkata',
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    }).formatToParts(date);
    const dd = parts.find((p) => p.type === 'day')?.value ?? '01';
    const mm = parts.find((p) => p.type === 'month')?.value ?? '01';
    const yyyy = parts.find((p) => p.type === 'year')?.value ?? String(date.getFullYear());
    return `${dd}/${mm}/${yyyy}`;
  } catch {
    const dd = String(date.getDate()).padStart(2, '0');
    const mm = String(date.getMonth() + 1).padStart(2, '0');
    const yyyy = String(date.getFullYear());
    return `${dd}/${mm}/${yyyy}`;
  }
}

export function createBlankAssetsDeclarationData(
  startYear?: number
): AssetsDeclarationData {
  const fy =
    startYear != null ? buildFinancialYearInfo(startYear) : getCurrentFinancialYearInfo();
  const today = getCurrentDateDdMmYyyy();

  return {
    financialYearShort: fy.fyShort,
    financialYearSpaced: `${fy.startYear} - ${fy.endYear}`,
    assessmentYear: fy.assessmentYear,
    liabilitiesAsOnDate: today,

    officeHeaderTitle: '',
    block: '',
    district: '',
    treasury: '',
    ddoCode: '',
    ddoDesignation: '',

    pan: '',
    employeeName: '',
    relationType: 'wife of',
    relationName: '',
    age: '',
    designation: '',
    department: '',
    officeName: '',
    gpfCpfPran: '',
    gender: '',
    dob: '',
    cadre: '',
    employeeClass: '',
    homeDistrict: '',

    dependant1Name: '',
    dependant2Name: '',
    dependant3Name: '',

    movableCash: createEmptyOwnerRow(),
    movableBankDeposits: createEmptyOwnerRow(),
    movableBondsShares: createEmptyOwnerRow(),
    movableOtherFinancial: createEmptyOwnerRow(),
    movableVehicles: createEmptyOwnerRow(),
    movableJewellery: createEmptyOwnerRow(),
    movableOtherAssets: createEmptyOwnerRow(),

    immovableAgriLand: createEmptyOwnerRow(),
    immovableNonAgriLand: createEmptyOwnerRow(),
    immovableBuildings: createEmptyOwnerRow(),
    immovableHouses: createEmptyOwnerRow(),
    immovableOthers: createEmptyOwnerRow(),

    liabBankLoans: createEmptyLiability(),
    liabFinancialLoans: createEmptyLiability(),
    liabGovtAccommodation: createEmptyLiability(),
    liabWater: createEmptyLiability(),
    liabElectricity: createEmptyLiability(),
    liabTelephone: createEmptyLiability(),
    liabGovtTransport: createEmptyLiability(),
    liabOtherDues: createEmptyLiability(),
    liabIncomeTax: createEmptyLiability(),
    liabWealthTax: createEmptyLiability(),
    liabSalesTax: createEmptyLiability(),
    liabPropertyTax: createEmptyLiability(),

    place: '',
    declarationDate: today,
    signatureDataUrl: '',
  };
}

export function applyFinancialYearToAssetsData(
  prev: AssetsDeclarationData,
  startYear: number
): AssetsDeclarationData {
  const fy = buildFinancialYearInfo(startYear);
  return {
    ...prev,
    financialYearShort: fy.fyShort,
    financialYearSpaced: `${fy.startYear} - ${fy.endYear}`,
    assessmentYear: fy.assessmentYear,
  };
}

export function fillBlankOwnerRowWithNil(row: AssetOwnerValues): AssetOwnerValues {
  return {
    self: row.self.trim() ? row.self : '-Nil-',
    spouse: row.spouse.trim() ? row.spouse : '-Nil-',
    dependant1: row.dependant1.trim() ? row.dependant1 : '-Nil-',
    dependant2: row.dependant2.trim() ? row.dependant2 : '-Nil-',
    dependant3: row.dependant3.trim() ? row.dependant3 : '-Nil-',
  };
}

export function fillBlankLiabilityWithNA(entry: LiabilityEntry): LiabilityEntry {
  return {
    institution: entry.institution.trim() ? entry.institution : '-N.A.-',
    amount: entry.amount.trim() ? entry.amount : '-Nil-',
  };
}

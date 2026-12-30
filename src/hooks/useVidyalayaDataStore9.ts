import { useEffect, useState, useCallback, useMemo, useRef } from 'react';
import { User, onAuthStateChanged } from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  getDocsFromServer,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  deleteDoc,
  where,
} from 'firebase/firestore';
import {
  auth,
  db,
  isAdminEmail,
  sha256MobilePassId,
  signInWithGoogle,
  signOutUser,
} from '../firebase';
import {
  AdmissionRecord,
  AppreciationCertificate,
  ApprovalStatus,
  ExamSchedule,
  HolidayEntry,
  LeadershipProfile,
  MarksheetRecord,
  OccasionPhoto,
  RegisteredMobileUser,
  SchoolLogoEntry,
  SchoolNotice,
  SchoolSettings,
  StaffMember,
  SyllabusEntry,
  TeacherType,
} from '../types';
import {
  DAY_SHIFT_PERIODS,
  DEFAULT_ADMISSIONS,
  DEFAULT_EXAM_SCHEDULES,
  DEFAULT_HOLIDAYS,
  DEFAULT_MARKSHEETS,
  DEFAULT_NOTICES,
  DEFAULT_PRINCIPAL_NAME,
  DEFAULT_PRINCIPAL_NAME_HI,
  DEFAULT_PRINCIPAL_SIGNATURE_URL,
  DEFAULT_PRINCIPAL_STAMP_URL,
  DEFAULT_SCHOOL_SETTINGS,
  DEFAULT_STAFF,
  DEFAULT_SYLLABUS,
  SCHOOL_IMAGES,
} from '../data/vidyalayaData2';
import { DEFAULT_OCCASIONS } from '../data/occasionDefaults2';
import { DEFAULT_LEADERSHIP } from '../data/leadershipDefaults';
import { DEFAULT_ICARD_LOGO, DEFAULT_SCHOOL_LOGO } from '../data/logoDefaults';
import { DEFAULT_CERTIFICATES } from '../data/certificateDefaults2';
import {
  DEFAULT_REGISTERED_MOBILES,
  normalizeMobileNumber,
} from '../data/registeredMobileDefaults';
import {
  claimFirstRunAdmin,
  clearAdminBearerToken,
  getAdminBearerToken,
  loginAdminWithCredentials,
  resetAdminCredentialsOnServer,
} from '../utils/adminAuthClient';
import {
  claimStaffPassword,
  clearStaffBearerToken,
  deleteStaffRecordOnServer,
  loginStaffWithCredentials,
  setStaffPasswordByAdmin,
  syncMobileChangesToServer,
  syncStaffProfileToServer,
} from '../utils/staffAuthClient';
import { REMOVED_ASSET_SENTINEL } from '../components/PrincipalSignStampBlock';
import {
  extractYearFromDdMmYyyy,
  formatAnyDateToDdMmYyyy,
  normalizeMobileDigits,
} from '../utils/formValidation';

export interface SaveApprovalOptions {
  forcePending?: boolean;
}

export interface StudentCardRequestInput {
  admissionNo: string;
  studentName: string;
  fatherName: string;
  motherName?: string;
  dob?: string;
  gender?: 'Male' | 'Female' | 'Other';
  className: string;
  stream: string;
  rollNo?: string;
  phone: string;
  alternatePhone?: string;
  email?: string;
  bloodGroup?: string;
  address: string;
  academicYear: string;
  photoDataUrl?: string;
}

export interface StaffCardRequestInput {
  staffCode: string;
  name: string;
  nameHi?: string;
  designation: string;
  subject: string;
  teacherType: TeacherType;
  dateOfJoining: string;
  joiningYear?: string;
  dob?: string;
  pranNumber: string;
  mobile: string;
  alternateMobile?: string;
  bloodGroup?: string;
  email?: string;
  correspondenceAddress?: string;
  photoDataUrl?: string;
  assignedClass?: string;
}

export function resolveApprovalStatus(
  explicitStatus?: ApprovalStatus | string,
  downloadApproved?: boolean
): ApprovalStatus {
  if (explicitStatus === 'Approved' || explicitStatus === 'Rejected' || explicitStatus === 'Pending') {
    return explicitStatus;
  }
  return downloadApproved ? 'Approved' : 'Pending';
}

const DEFAULT_CLASS_TEACHER_MAP: Record<string, string> = {
  'staff-1797061081099-at5y8': 'Class 9',
  'staff-1797425405138-7fzhn': 'Class 11',
};

const SEEDED_EXTRA_ADMISSIONS: AdmissionRecord[] = [
  {
    id: 'adm-3',
    admissionNo: 'UMVG-2026-003',
    studentName: 'Rohan Kumar Yadav',
    fatherName: 'Suresh Prasad Yadav',
    motherName: 'Kiran Devi',
    dob: '2011-02-18',
    gender: 'Male',
    className: 'Class 9',
    stream: 'General',
    rollNo: '260091',
    category: 'OBC',
    aadharLast4: '6342',
    apaarId: '519084112340',
    phone: '9431852105',
    alternatePhone: '',
    email: 'rohan.yadav.umvg@gmail.com',
    address: 'Village Gangauli, Post Gangauli, Block Simri, District Buxar, Bihar',
    bloodGroup: 'A+',
    previousSchool: 'Middle School Gangauli',
    academicYear: '2026-27',
    photoDataUrl: SCHOOL_IMAGES.classroom,
    status: 'Approved',
    approvalStatus: 'Approved',
    downloadApproved: true,
  },
];

const SEEDED_EXTRA_MARKSHEETS: MarksheetRecord[] = [
  {
    id: 'ms-3',
    rollCode: '75389',
    rollNo: '260091',
    registrationNo: '75389-00912-26',
    studentName: 'Rohan Kumar Yadav',
    fatherName: 'Suresh Prasad Yadav',
    motherName: 'Kiran Devi',
    dob: '2011-02-18',
    className: 'Class 9',
    stream: 'General',
    examName: 'Annual Examination 2026',
    session: '2026-27',
    subjects: [
      { name: 'Hindi', code: '091', maxMarks: 100, passMarks: 30, theoryMarks: 76, practicalMarks: 0, totalMarks: 76, grade: 'A' },
      { name: 'Sanskrit', code: '092', maxMarks: 100, passMarks: 30, theoryMarks: 72, practicalMarks: 0, totalMarks: 72, grade: 'A' },
      { name: 'Mathematics', code: '093', maxMarks: 100, passMarks: 30, theoryMarks: 84, practicalMarks: 0, totalMarks: 84, grade: 'A+' },
      { name: 'Science', code: '094', maxMarks: 100, passMarks: 30, theoryMarks: 60, practicalMarks: 18, totalMarks: 78, grade: 'A' },
      { name: 'Social Science', code: '095', maxMarks: 100, passMarks: 30, theoryMarks: 62, practicalMarks: 17, totalMarks: 79, grade: 'A' },
    ],
    totalObtained: 389,
    totalMax: 500,
    percentage: 77.8,
    division: '1st Division',
    resultStatus: 'PASS',
    isPublished: true,
    downloadApproved: true,
    approvalStatus: 'Approved',
  },
];

function makeId(prefix: string) {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

function normalizePrincipalNameValue(name?: string): string {
  const trimmed = name?.trim();
  if (!trimmed || trimmed === 'Smt. Sunita Kumari') {
    return DEFAULT_PRINCIPAL_NAME;
  }
  return trimmed;
}

function normalizeSchoolNameEn(name?: string): string {
  const trimmed = name?.trim();
  if (!trimmed) return DEFAULT_SCHOOL_SETTINGS.schoolNameEn;
  return trimmed
    .replace(/\bUCHH\b/g, 'UCHCH')
    .replace(/\bUchh\b/g, 'Uchch')
    .replace(/\buchh\b/g, 'uchch');
}

function normalizeUdiseCode(code?: string): string {
  const trimmed = code?.trim();
  if (!trimmed || trimmed === '10301104202') return DEFAULT_SCHOOL_SETTINGS.udiseCode;
  return trimmed;
}

function normalizeBsebCode(code?: string): string {
  const trimmed = code?.trim();
  if (!trimmed || trimmed === '74042') return DEFAULT_SCHOOL_SETTINGS.bsebCode;
  return trimmed;
}

function stripRemovedHelpline(phone?: string): string {
  const trimmed = (phone || '').trim();
  if (!trimmed) return '';
  if (normalizeMobileDigits(trimmed) === '9835411204') return '';
  return trimmed;
}

function normalizeDayShiftTimings(raw: SchoolSettings): SchoolSettings {
  const isDayShift = (raw.currentShift || 'Day') === 'Day';
  const rawNote = raw.timingsNote || '';
  const updatedNote = rawNote
    .replace(/09:00 AM to 04:00 PM/g, '09:30 AM to 04:00 PM')
    .replace(/09:00 AM - 04:00 PM/g, '09:30 AM to 04:00 PM');
  const periods =
    Array.isArray(raw.periods) && raw.periods.length > 0
      ? raw.periods
      : DEFAULT_SCHOOL_SETTINGS.periods;
  const isOldDaySchedule = isDayShift && periods[0]?.time === '09:00 AM - 09:30 AM';
  return {
    ...raw,
    timingsNote: updatedNote || DEFAULT_SCHOOL_SETTINGS.timingsNote,
    periods: isOldDaySchedule ? DAY_SHIFT_PERIODS : periods,
  };
}

const LEADERSHIP_CACHE_KEY = 'umvg_leadership_cache_v1';
const LEADERSHIP_DELETED_KEY = 'umvg_leadership_deleted_v1';
const LEADERSHIP_OVERRIDES_KEY = 'umvg_leadership_overrides_v1';
const SETTINGS_CACHE_KEY = 'umvg_settings_cache_v1';
const SETTINGS_PENDING_KEY = 'umvg_settings_pending_v1';
const SETTINGS_UPDATED_AT_KEY = 'umvg_settings_updated_at_v1';
const LOGOS_CACHE_KEY = 'umvg_logos_cache_v2';
const LOGOS_OVERRIDES_KEY = 'umvg_logos_overrides_v1';
const LEGACY_LOGO_CUTOFF_MS = Date.parse('2026-12-15T07:32:00Z');
const DEFAULT_STAFF_ICARD_LOGO_ID = 'default-staff-icard-logo';
const ADMISSIONS_CACHE_KEY = 'umvg_admissions_cache_v1';
const STAFF_CACHE_KEY = 'umvg_staff_cache_v2';
const CANONICAL_STAFF_SEED_CUTOFF_MS = Date.parse('2026-12-16T14:30:00Z');
const CANONICAL_STAFF_IDS = new Set<string>([
  'staff-1797426061360-9qe79',
  'staff-1797061081099-at5y8',
  'staff-1797425405138-7fzhn',
]);
const LEGACY_OBSOLETE_STAFF_IDS = new Set<string>([
  'staff-1',
  'staff-2',
  'staff-3',
  'staff-4',
  'staff-5',
  'staff-1797423466489-9gat6',
  'staff-1797420530197-tgvp7',
]);
const MARKSHEETS_CACHE_KEY = 'umvg_marksheets_cache_v1';
const MARKSHEETS_OVERRIDES_KEY = 'umvg_marksheets_overrides_v1';
const CERTIFICATES_CACHE_KEY = 'umvg_certificates_cache_v1';
const CERTIFICATES_OVERRIDES_KEY = 'umvg_certificates_overrides_v1';
const OCCASIONS_CACHE_KEY = 'umvg_occasions_cache_v1';
const OCCASIONS_DELETED_KEY = 'umvg_occasions_deleted_v1';
const OCCASIONS_OVERRIDES_KEY = 'umvg_occasions_overrides_v1';
const NOTICES_CACHE_KEY = 'umvg_notices_cache_v1';
const NOTICES_OVERRIDES_KEY = 'umvg_notices_overrides_v1';
const HOLIDAYS_CACHE_KEY = 'umvg_holidays_cache_v2_2027';
const HOLIDAYS_OVERRIDES_KEY = 'umvg_holidays_overrides_v1';
const SYLLABUS_CACHE_KEY = 'umvg_syllabus_cache_v1';
const SYLLABUS_OVERRIDES_KEY = 'umvg_syllabus_overrides_v1';
const EXAMS_CACHE_KEY = 'umvg_exams_cache_v1';
const EXAMS_OVERRIDES_KEY = 'umvg_exams_overrides_v1';

const PORTAL_DELETED_CACHE_KEY = 'umvg_portal_deleted_registry_v1';
const PORTAL_DELETED_PENDING_KEY = 'umvg_portal_deleted_pending_v1';

const STAFF_OVERRIDES_KEY = 'umvg_staff_overrides_v1';
const STAFF_DELETED_KEY = 'umvg_staff_deleted_v1';
const ADM_OVERRIDES_KEY = 'umvg_adm_overrides_v1';
const ADM_DELETED_KEY = 'umvg_adm_deleted_v1';
const REG_MOBILES_CACHE_KEY = 'umvg_registered_mobiles_cache_v2';
const REG_MOBILES_OVERRIDES_KEY = 'umvg_registered_mobiles_overrides_v1';
const REG_MOBILES_DELETED_KEY = 'umvg_registered_mobiles_deleted_v1';
const REPLACED_MOBILES_KEY = 'umvg_replaced_mobiles_v1';

interface StoredOverride<T> {
  data: T;
  updatedAtMs: number;
  pendingCloudSync?: boolean;
}

function readCachedArray<T>(key: string): T[] | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length > 0 ? (parsed as T[]) : null;
  } catch {
    return null;
  }
}

function writeCachedArray<T>(key: string, items: T[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(key, JSON.stringify(items));
  } catch {
    // ignore storage quota errors
  }
}

function readOverridesMap<T>(key: string): Record<string, StoredOverride<T>> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, StoredOverride<T>>) : {};
  } catch {
    return {};
  }
}

function writeOverridesMap<T>(key: string, map: Record<string, StoredOverride<T>>): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(key, JSON.stringify(map));
  } catch {
    // ignore storage quota errors
  }
}

function saveOverrideRecord<T>(key: string, id: string, data: T, pendingCloudSync: boolean, updatedAtMs = Date.now()): void {
  const map = readOverridesMap<T>(key);
  map[id] = { data, updatedAtMs, pendingCloudSync };
  writeOverridesMap(key, map);
}

function removeOverrideRecord<T>(key: string, id: string): void {
  const map = readOverridesMap<T>(key);
  if (id in map) {
    delete map[id];
    writeOverridesMap(key, map);
  }
}

function readStringSet(key: string): Set<string> {
  if (typeof window === 'undefined') return new Set();
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? new Set(parsed.map(String)) : new Set();
  } catch {
    return new Set();
  }
}

function writeStringSet(key: string, set: Set<string>): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(key, JSON.stringify(Array.from(set)));
  } catch {
    // ignore storage quota errors
  }
}

function readFlag(key: string): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem(key) === '1';
  } catch {
    return false;
  }
}

function writeFlag(key: string, value: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    if (value) {
      window.localStorage.setItem(key, '1');
    } else {
      window.localStorage.removeItem(key);
    }
  } catch {
    // ignore storage quota errors
  }
}

function readNumber(key: string): number {
  if (typeof window === 'undefined') return 0;
  try {
    const val = Number(window.localStorage.getItem(key) || '0');
    return Number.isFinite(val) ? val : 0;
  } catch {
    return 0;
  }
}

function writeNumber(key: string, value: number): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(key, String(value));
  } catch {
    // ignore storage quota errors
  }
}

function getEffectiveDeletedSet(extraKey?: string): Set<string> {
  const combined = readStringSet(PORTAL_DELETED_CACHE_KEY);
  if (extraKey) {
    readStringSet(extraKey).forEach((id) => combined.add(id));
  }
  return combined;
}

function getAllLocalDeletedIds(): Set<string> {
  const combined = readStringSet(PORTAL_DELETED_CACHE_KEY);
  [
    STAFF_DELETED_KEY,
    ADM_DELETED_KEY,
    LEADERSHIP_DELETED_KEY,
    OCCASIONS_DELETED_KEY,
    REG_MOBILES_DELETED_KEY,
  ].forEach((key) => {
    readStringSet(key).forEach((id) => combined.add(id));
  });
  return combined;
}

function clearNonPendingOverrides(overridesKey: string): void {
  const map = readOverridesMap<unknown>(overridesKey);
  let changed = false;
  for (const [id, loc] of Object.entries(map)) {
    if (!loc?.pendingCloudSync) {
      delete map[id];
      changed = true;
    }
  }
  if (changed) {
    writeOverridesMap(overridesKey, map);
  }
}

function countPendingOverrideEntries(): number {
  const keys = [
    STAFF_OVERRIDES_KEY,
    ADM_OVERRIDES_KEY,
    REG_MOBILES_OVERRIDES_KEY,
    MARKSHEETS_OVERRIDES_KEY,
    CERTIFICATES_OVERRIDES_KEY,
    OCCASIONS_OVERRIDES_KEY,
    NOTICES_OVERRIDES_KEY,
    HOLIDAYS_OVERRIDES_KEY,
    SYLLABUS_OVERRIDES_KEY,
    EXAMS_OVERRIDES_KEY,
    LEADERSHIP_OVERRIDES_KEY,
    LOGOS_OVERRIDES_KEY,
  ];
  let count = 0;
  for (const key of keys) {
    const map = readOverridesMap<unknown>(key);
    for (const entry of Object.values(map)) {
      if (entry?.pendingCloudSync) count += 1;
    }
  }
  if (readFlag(SETTINGS_PENDING_KEY)) count += 1;
  if (readFlag(PORTAL_DELETED_PENDING_KEY)) count += 1;
  return count;
}

function mergeGenericCollections<T extends { id: string }>(
  baseItems: T[],
  cloudItems: Array<{ item: T; updatedAtMs: number }>,
  overridesKey: string,
  extraDeletedKey?: string
): T[] {
  const deletedIds = getEffectiveDeletedSet(extraDeletedKey);
  const localOverrides = readOverridesMap<T>(overridesKey);
  const map = new Map<string, { item: T; updatedAtMs: number }>();

  for (const item of baseItems) {
    if (!deletedIds.has(item.id)) {
      map.set(item.id, { item, updatedAtMs: 0 });
    }
  }

  for (const c of cloudItems) {
    if (!deletedIds.has(c.item.id)) {
      map.set(c.item.id, { item: c.item, updatedAtMs: c.updatedAtMs });
    }
  }

  // Only unsynced local edits (pendingCloudSync === true) overlay Cloud Firestore
  for (const [id, loc] of Object.entries(localOverrides)) {
    if (deletedIds.has(id) || !loc?.data || !loc.pendingCloudSync) continue;
    map.set(id, { item: { ...loc.data, id }, updatedAtMs: loc.updatedAtMs });
  }

  return Array.from(map.values()).map((x) => x.item);
}

function isPrincipalStaffRole(m: {
  id?: string;
  teacherType?: string;
  designation?: string;
}): boolean {
  const t = (m.teacherType || '').trim().toLowerCase();
  const d = (m.designation || '').trim().toLowerCase();
  return (
    m.id === 'staff-1' ||
    m.id === 'staff-1797426061360-9qe79' ||
    t === 'principal' ||
    d.includes('principal') ||
    d.includes('pradhanaadhyapak')
  );
}

function normalizeStaffRecord(raw: StaffMember): StaffMember {
  const defaultCls = DEFAULT_CLASS_TEACHER_MAP[raw.id] || '';
  const isPrincipalRow = isPrincipalStaffRole(raw);
  const needsPrincipalFix = isPrincipalRow && raw.name === 'Smt. Sunita Kumari';
  const resolvedDoj = formatAnyDateToDdMmYyyy(raw.dateOfJoining, raw.joiningYear || '2024');
  const cleanedMobile =
    normalizeMobileDigits(raw.mobileForIdCard) === '9835411204'
      ? '+91 94318 52104'
      : (raw.mobileForIdCard || '').trim();
  const hasExplicitFlag = typeof raw.isClassTeacher === 'boolean';
  const resolvedIsClassTeacher = hasExplicitFlag
    ? Boolean(raw.isClassTeacher)
    : Boolean(defaultCls);
  const resolvedAssignedClass =
    typeof raw.assignedClass === 'string'
      ? raw.assignedClass
      : resolvedIsClassTeacher
      ? defaultCls
      : '';
  const hasExplicitApproval =
    raw.approvalStatus === 'Approved' ||
    raw.approvalStatus === 'Pending' ||
    raw.approvalStatus === 'Rejected' ||
    typeof raw.downloadApproved === 'boolean';
  const approved = hasExplicitApproval
    ? raw.downloadApproved ?? raw.approvalStatus === 'Approved'
    : true;
  const approvalStatus = resolveApprovalStatus(raw.approvalStatus, approved);

  const rawDesig = (raw.designation || '').trim();
  const normalizedDesignation = isPrincipalRow
    ? !rawDesig ||
      rawDesig.toLowerCase() === 'principal' ||
      rawDesig.toLowerCase() === 'pradhanaadhyapak (principal)'
      ? 'Principal (BPSC)'
      : /bpsc/i.test(rawDesig)
      ? rawDesig
      : `${rawDesig} (BPSC)`
    : rawDesig || 'Assistant Teacher';

  const rawType = (raw.teacherType || '').trim();
  const normalizedTeacherType = isPrincipalRow
    ? !rawType || rawType.toLowerCase() === 'principal'
      ? 'District'
      : rawType.slice(0, 60)
    : (rawType || 'District').slice(0, 60);

  return {
    ...raw,
    name: needsPrincipalFix ? DEFAULT_PRINCIPAL_NAME : raw.name,
    nameHi: needsPrincipalFix ? DEFAULT_PRINCIPAL_NAME_HI : raw.nameHi,
    designation: normalizedDesignation,
    dateOfJoining: resolvedDoj,
    joiningYear: extractYearFromDdMmYyyy(resolvedDoj, raw.joiningYear || '2024'),
    dob: (raw.dob || '').trim().slice(0, 30),
    teacherType: normalizedTeacherType,
    bloodGroup: (raw.bloodGroup || '').trim().slice(0, 10),
    pranNumber: (raw.pranNumber || '').trim(),
    mobileForIdCard: cleanedMobile,
    alternateMobile: stripRemovedHelpline(raw.alternateMobile),
    email: (raw.email || '').trim(),
    isActive: raw.isActive ?? true,
    downloadApproved: approvalStatus === 'Approved',
    approvalStatus,
    isClassTeacher: Boolean(resolvedIsClassTeacher && resolvedAssignedClass.trim()),
    assignedClass: resolvedAssignedClass.trim(),
  };
}

function normalizeAdmissionItem(raw: AdmissionRecord): AdmissionRecord {
  const status = resolveApprovalStatus(
    raw.approvalStatus || raw.status,
    raw.downloadApproved ?? raw.status === 'Approved'
  );
  return {
    ...raw,
    alternatePhone: (raw.alternatePhone || '').trim(),
    email: (raw.email || '').trim(),
    bloodGroup: (raw.bloodGroup || '').trim(),
    stream: (raw.stream || 'General').trim(),
    status,
    approvalStatus: status,
    downloadApproved: status === 'Approved',
  };
}

function mergeStaffCollections(
  baseItems: StaffMember[],
  cloudItems: Array<{ member: StaffMember; updatedAtMs: number }>
): StaffMember[] {
  const deletedIds = getEffectiveDeletedSet(STAFF_DELETED_KEY);
  const localOverrides = readOverridesMap<StaffMember>(STAFF_OVERRIDES_KEY);
  const map = new Map<string, { member: StaffMember; updatedAtMs: number }>();

  for (const item of baseItems) {
    if (!deletedIds.has(item.id) && !LEGACY_OBSOLETE_STAFF_IDS.has(item.id)) {
      map.set(item.id, { member: normalizeStaffRecord(item), updatedAtMs: 0 });
    }
  }

  for (const c of cloudItems) {
    if (deletedIds.has(c.member.id)) continue;
    // Ignore old placeholder defaults or pre-fix duplicate Anil drafts unless updated after cutoff
    if (
      LEGACY_OBSOLETE_STAFF_IDS.has(c.member.id) &&
      c.updatedAtMs < CANONICAL_STAFF_SEED_CUTOFF_MS
    ) {
      continue;
    }
    // Preserve clean canonical DEFAULT_STAFF fields when pre-fix Firestore snapshots are stale
    if (
      CANONICAL_STAFF_IDS.has(c.member.id) &&
      map.has(c.member.id) &&
      c.updatedAtMs < CANONICAL_STAFF_SEED_CUTOFF_MS
    ) {
      continue;
    }
    map.set(c.member.id, { member: normalizeStaffRecord(c.member), updatedAtMs: c.updatedAtMs });
  }

  // Only unsynced local edits overlay Cloud Firestore
  for (const [id, loc] of Object.entries(localOverrides)) {
    if (deletedIds.has(id) || !loc?.data || !loc.pendingCloudSync) continue;
    if (
      LEGACY_OBSOLETE_STAFF_IDS.has(id) &&
      loc.updatedAtMs < CANONICAL_STAFF_SEED_CUTOFF_MS
    ) {
      continue;
    }
    map.set(id, { member: normalizeStaffRecord({ ...loc.data, id }), updatedAtMs: loc.updatedAtMs });
  }

  return Array.from(map.values())
    .map((x) => x.member)
    .sort((a, b) => (a.order ?? 99) - (b.order ?? 99));
}

function mergeAdmissionsCollections(
  baseItems: AdmissionRecord[],
  cloudItems: Array<{ record: AdmissionRecord; updatedAtMs: number }>
): AdmissionRecord[] {
  const deletedIds = getEffectiveDeletedSet(ADM_DELETED_KEY);
  const localOverrides = readOverridesMap<AdmissionRecord>(ADM_OVERRIDES_KEY);
  const map = new Map<string, { record: AdmissionRecord; updatedAtMs: number }>();

  for (const item of baseItems) {
    if (!deletedIds.has(item.id)) {
      map.set(item.id, { record: normalizeAdmissionItem(item), updatedAtMs: 0 });
    }
  }

  for (const c of cloudItems) {
    if (!deletedIds.has(c.record.id)) {
      map.set(c.record.id, { record: normalizeAdmissionItem(c.record), updatedAtMs: c.updatedAtMs });
    }
  }

  // Only unsynced local edits overlay Cloud Firestore
  for (const [id, loc] of Object.entries(localOverrides)) {
    if (deletedIds.has(id) || !loc?.data || !loc.pendingCloudSync) continue;
    map.set(id, { record: normalizeAdmissionItem({ ...loc.data, id }), updatedAtMs: loc.updatedAtMs });
  }

  return Array.from(map.values()).map((x) => x.record);
}

function mergeRegisteredMobilesCollections(
  baseItems: RegisteredMobileUser[],
  cloudItems: Array<{ entry: RegisteredMobileUser; updatedAtMs: number }>
): RegisteredMobileUser[] {
  const deletedIds = getEffectiveDeletedSet(REG_MOBILES_DELETED_KEY);
  const localOverrides = readOverridesMap<RegisteredMobileUser>(REG_MOBILES_OVERRIDES_KEY);
  const map = new Map<string, { entry: RegisteredMobileUser; updatedAtMs: number }>();

  for (const item of baseItems) {
    if (!deletedIds.has(item.id)) {
      map.set(item.id, { entry: item, updatedAtMs: 0 });
    }
  }

  for (const c of cloudItems) {
    if (!deletedIds.has(c.entry.id)) {
      map.set(c.entry.id, { entry: c.entry, updatedAtMs: c.updatedAtMs });
    }
  }

  // Only unsynced local edits overlay Cloud Firestore
  for (const [id, loc] of Object.entries(localOverrides)) {
    if (deletedIds.has(id) || !loc?.data || !loc.pendingCloudSync) continue;
    map.set(id, { entry: { ...loc.data, id }, updatedAtMs: loc.updatedAtMs });
  }

  return Array.from(map.values()).map((x) => x.entry);
}

function buildStaffFirestoreFields(member: StaffMember) {
  const cleanDoj = formatAnyDateToDdMmYyyy(member.dateOfJoining, member.joiningYear || '2024');
  const derivedYear = extractYearFromDdMmYyyy(cleanDoj, member.joiningYear || '2024');
  const cleanTeacherType = ((member.teacherType || 'BPSC TRE').trim() || 'BPSC TRE').slice(0, 60);
  const cleanBloodGroup = (member.bloodGroup || '').trim().slice(0, 10);
  const assignedCls = (member.assignedClass || '').trim();
  const isCt = Boolean(assignedCls);
  const nextStatus = resolveApprovalStatus(member.approvalStatus, member.downloadApproved ?? true);
  const cleanMob = (member.mobileForIdCard || '').trim();
  const cleanPran = (member.pranNumber || '').trim();
  const safeName = member.name.trim().length >= 2 ? member.name.trim().slice(0, 100) : 'Staff Member';
  const safeCode = member.staffCode.trim().length >= 2 ? member.staffCode.trim().slice(0, 40) : 'UMVG-STF';
  const safeDesig = member.designation.trim().length >= 2 ? member.designation.trim().slice(0, 100) : 'Teacher';
  const safeSubject = member.subject.trim().length >= 1 ? member.subject.trim().slice(0, 100) : 'General';

  return {
    staffCode: safeCode,
    name: safeName,
    nameHi: (member.nameHi || '').slice(0, 100),
    designation: safeDesig,
    subject: safeSubject,
    qualification: (member.qualification || '').slice(0, 120),
    teacherType: cleanTeacherType.length >= 2 ? cleanTeacherType : 'BPSC TRE',
    joiningYear: derivedYear.slice(0, 20),
    dateOfJoining: cleanDoj.slice(0, 15),
    dob: (member.dob || '').trim().slice(0, 30),
    pranNumber: (cleanPran.length >= 4 ? cleanPran : '110000000000').slice(0, 30),
    photoDataUrl: (member.photoDataUrl || '').slice(0, 240000),
    isActive: Boolean(member.isActive),
    downloadApproved: nextStatus === 'Approved',
    approvalStatus: nextStatus,
    isClassTeacher: isCt,
    assignedClass: assignedCls.slice(0, 30),
    order: typeof member.order === 'number' ? member.order : 99,
    mobileForIdCard: (cleanMob.length >= 10 ? cleanMob : '7979826534').slice(0, 30),
    alternateMobile: (member.alternateMobile || '').trim().slice(0, 20),
    bloodGroup: cleanBloodGroup,
    correspondenceAddress: (member.correspondenceAddress || '').slice(0, 250),
    email: (member.email || '').trim().slice(0, 120),
  };
}

function buildAdmissionFirestoreFields(record: AdmissionRecord) {
  const nextStatus = resolveApprovalStatus(
    record.approvalStatus || record.status,
    record.downloadApproved ?? record.status === 'Approved'
  );
  const safeAdmNo = record.admissionNo.trim().length >= 2 ? record.admissionNo.trim().slice(0, 40) : 'UMVG-2026-000';
  const safeStu = record.studentName.trim().length >= 2 ? record.studentName.trim().slice(0, 100) : 'Student';
  const safeFather = record.fatherName.trim().length >= 2 ? record.fatherName.trim().slice(0, 100) : 'Guardian';
  const safeMother = (record.motherName || '').trim().length >= 2 ? record.motherName.trim().slice(0, 100) : 'Guardian';
  const safeDob = (record.dob || '').trim().length >= 4 ? record.dob.trim().slice(0, 30) : '2010-01-01';
  const safeAddr = (record.address || '').trim().length >= 3 ? record.address.trim().slice(0, 250) : 'Village Gangauli, Block Simri, District Buxar';
  const safePhone = (record.phone || '').trim().length >= 10 ? record.phone.trim().slice(0, 20) : '7979826534';

  return {
    admissionNo: safeAdmNo,
    studentName: safeStu,
    fatherName: safeFather,
    motherName: safeMother,
    dob: safeDob,
    gender: record.gender || 'Male',
    className: (record.className || 'Class 10').slice(0, 20),
    stream: (record.stream || 'General').slice(0, 30),
    rollNo: (record.rollNo || '').slice(0, 20),
    category: record.category || 'OBC',
    aadharLast4: (record.aadharLast4 || '').slice(0, 16),
    apaarId: (record.apaarId || '').slice(0, 30),
    phone: safePhone,
    alternatePhone: (record.alternatePhone || '').trim().slice(0, 20),
    email: (record.email || '').trim().slice(0, 120),
    address: safeAddr,
    bloodGroup: (record.bloodGroup || '').trim().slice(0, 10),
    previousSchool: (record.previousSchool || '').slice(0, 150),
    academicYear: (record.academicYear || '2026-27').slice(0, 20),
    photoDataUrl: (record.photoDataUrl || '').slice(0, 240000),
    status: nextStatus,
    approvalStatus: nextStatus,
    downloadApproved: nextStatus === 'Approved',
  };
}

function buildSettingsFirestoreFields(normalized: SchoolSettings) {
  return {
    schoolNameEn: normalized.schoolNameEn.slice(0, 150),
    schoolNameHi: normalized.schoolNameHi.slice(0, 150),
    udiseCode: (normalized.udiseCode || '').slice(0, 30),
    bsebCode: (normalized.bsebCode || '').slice(0, 80),
    email: (normalized.email || '').slice(0, 120),
    phone: (normalized.phone || '').slice(0, 40),
    alternatePhone: (normalized.alternatePhone || '').slice(0, 40),
    address: (normalized.address || '').slice(0, 250),
    principalName: (normalized.principalName || '').slice(0, 100),
    classTeacherName: (normalized.classTeacherName || '').slice(0, 100),
    principalSignatureUrl: (normalized.principalSignatureUrl || '').slice(0, 195000),
    principalStampUrl: (normalized.principalStampUrl || '').slice(0, 195000),
    classTeacherSignatureUrl: (normalized.classTeacherSignatureUrl || '').slice(0, 195000),
    currentShift: normalized.currentShift,
    effectiveDate: (normalized.effectiveDate || '').slice(0, 40),
    timingsNote: (normalized.timingsNote || '').slice(0, 300),
    periods: normalized.periods.slice(0, 15),
  };
}

function buildNoticeFirestoreFields(notice: Omit<SchoolNotice, 'id'>) {
  return {
    title: (notice.title.trim().length >= 2 ? notice.title.trim() : 'School Notice').slice(0, 180),
    titleHi: (notice.titleHi || '').slice(0, 180),
    category: notice.category,
    noticeNumber: (notice.noticeNumber || '').slice(0, 50),
    publishDate: (notice.publishDate.trim().length >= 4 ? notice.publishDate.trim() : '2026-01-01').slice(0, 30),
    summary: (notice.summary.trim().length >= 2 ? notice.summary.trim() : 'School circular update').slice(0, 1200),
    isUrgent: Boolean(notice.isUrgent),
  };
}

function buildHolidayFirestoreFields(holiday: Omit<HolidayEntry, 'id'>) {
  const days = Math.max(1, Math.min(60, Number(holiday.daysCount) || 1));
  return {
    title: (holiday.title.trim().length >= 2 ? holiday.title.trim() : 'School Holiday').slice(0, 120),
    titleHi: (holiday.titleHi || '').slice(0, 120),
    startDate: (holiday.startDate.trim().length >= 4 ? holiday.startDate.trim() : '2026-01-01').slice(0, 30),
    endDate: (holiday.endDate.trim().length >= 4 ? holiday.endDate.trim() : '2026-01-01').slice(0, 30),
    daysCount: days,
    category: holiday.category,
    orderSource: (holiday.orderSource || '').slice(0, 120),
  };
}

function buildSyllabusFirestoreFields(entry: Omit<SyllabusEntry, 'id'>) {
  return {
    className: (entry.className.trim() || 'Class 10').slice(0, 30),
    stream: (entry.stream || 'General').slice(0, 30),
    subject: (entry.subject.trim().length >= 2 ? entry.subject.trim() : 'Subject').slice(0, 80),
    subjectCode: (entry.subjectCode || '').slice(0, 20),
    medium: (entry.medium || 'Hindi / English').slice(0, 30),
    bookName: (entry.bookName || '').slice(0, 120),
    chaptersSummary: (entry.chaptersSummary.trim().length >= 2 ? entry.chaptersSummary.trim() : 'Course syllabus').slice(0, 1500),
    academicYear: (entry.academicYear.trim().length >= 4 ? entry.academicYear.trim() : '2026-27').slice(0, 20),
  };
}

function buildExamFirestoreFields(schedule: Omit<ExamSchedule, 'id'>) {
  const nextStatus = resolveApprovalStatus(schedule.approvalStatus, schedule.downloadApproved ?? false);
  return {
    title: (schedule.title.trim().length >= 2 ? schedule.title.trim() : 'Exam Schedule').slice(0, 150),
    examType: schedule.examType,
    className: (schedule.className.trim() || 'Class 10').slice(0, 30),
    session: (schedule.session.trim().length >= 4 ? schedule.session.trim() : '2026-27').slice(0, 20),
    startDate: (schedule.startDate || '').slice(0, 30),
    endDate: (schedule.endDate || '').slice(0, 30),
    attachmentName: (schedule.attachmentName || '').slice(0, 150),
    attachmentDataUrl: (schedule.attachmentDataUrl || '').slice(0, 340000),
    entries: Array.isArray(schedule.entries) ? schedule.entries.slice(0, 20) : [],
    downloadApproved: nextStatus === 'Approved',
    approvalStatus: nextStatus,
  };
}

function buildMarksheetFirestoreFields(record: Omit<MarksheetRecord, 'id'>) {
  const nextStatus = resolveApprovalStatus(record.approvalStatus, record.downloadApproved ?? record.isPublished);
  return {
    rollCode: (record.rollCode.trim().length >= 2 ? record.rollCode.trim() : '75389').slice(0, 20),
    rollNo: (record.rollNo.trim() || '1001').slice(0, 30),
    registrationNo: (record.registrationNo || '').slice(0, 40),
    studentName: (record.studentName.trim().length >= 2 ? record.studentName.trim() : 'Student').slice(0, 100),
    fatherName: (record.fatherName.trim().length >= 2 ? record.fatherName.trim() : 'Guardian').slice(0, 100),
    motherName: (record.motherName || '').slice(0, 100),
    dob: (record.dob || '').slice(0, 30),
    className: (record.className.trim() || 'Class 10').slice(0, 20),
    stream: (record.stream || 'General').slice(0, 30),
    examName: (record.examName.trim().length >= 2 ? record.examName.trim() : 'Annual Exam').slice(0, 100),
    session: (record.session.trim().length >= 4 ? record.session.trim() : '2026-27').slice(0, 20),
    subjects: Array.isArray(record.subjects) && record.subjects.length > 0 ? record.subjects.slice(0, 10) : [{ name: 'General', code: '001', maxMarks: 100, passMarks: 30, theoryMarks: 0, practicalMarks: 0, totalMarks: 0, grade: 'C' }],
    totalObtained: Number(record.totalObtained) || 0,
    totalMax: Number(record.totalMax) || 500,
    percentage: Number(record.percentage) || 0,
    division: (record.division || '').slice(0, 30),
    resultStatus: record.resultStatus,
    isPublished: Boolean(record.isPublished),
    downloadApproved: nextStatus === 'Approved',
    approvalStatus: nextStatus,
    mobile: (record.mobile || '').slice(0, 20),
    alternateMobile: (record.alternateMobile || '').slice(0, 20),
    email: (record.email || '').slice(0, 120),
  };
}

function buildCertificateFirestoreFields(cert: Omit<AppreciationCertificate, 'id'>) {
  const nextStatus = resolveApprovalStatus(cert.approvalStatus, cert.downloadApproved ?? false);
  return {
    certificateNo: (cert.certificateNo.trim().length >= 2 ? cert.certificateNo.trim() : 'CERT-001').slice(0, 50),
    recipientRole: cert.recipientRole,
    recipientName: (cert.recipientName.trim().length >= 2 ? cert.recipientName.trim() : 'Recipient').slice(0, 100),
    recipientNameHi: (cert.recipientNameHi || '').slice(0, 100),
    designationOrClass: (cert.designationOrClass.trim().length >= 2 ? cert.designationOrClass.trim() : 'Student').slice(0, 140),
    awardTitle: (cert.awardTitle.trim().length >= 2 ? cert.awardTitle.trim() : 'Appreciation Award').slice(0, 140),
    awardTitleHi: (cert.awardTitleHi || '').slice(0, 140),
    citation: (cert.citation.trim().length >= 2 ? cert.citation.trim() : 'Awarded for excellence.').slice(0, 600),
    occasion: (cert.occasion || '').slice(0, 140),
    issueDate: (cert.issueDate.trim().length >= 4 ? cert.issueDate.trim() : '2026-01-01').slice(0, 30),
    session: (cert.session || '').slice(0, 20),
    themeStyle: cert.themeStyle,
    photoDataUrl: (cert.photoDataUrl || '').slice(0, 240000),
    signatoryLeftLabel: (cert.signatoryLeftLabel || '').slice(0, 100),
    signatoryRightLabel: (cert.signatoryRightLabel || '').slice(0, 100),
    downloadApproved: nextStatus === 'Approved',
    approvalStatus: nextStatus,
    mobile: (cert.mobile || '').slice(0, 20),
    alternateMobile: (cert.alternateMobile || '').slice(0, 20),
    email: (cert.email || '').slice(0, 120),
  };
}

function buildOccasionFirestoreFields(occ: Omit<OccasionPhoto, 'id'>) {
  return {
    title: (occ.title.trim().length >= 2 ? occ.title.trim() : 'School Gallery Photo').slice(0, 140),
    titleHi: (occ.titleHi || '').slice(0, 140),
    category: occ.category,
    eventDate: (occ.eventDate.trim().length >= 4 ? occ.eventDate.trim() : '2026-01-01').slice(0, 30),
    caption: (occ.caption || '').slice(0, 400),
    photoDataUrl: (occ.photoDataUrl || SCHOOL_IMAGES.campusHero).slice(0, 290000),
  };
}

function buildLeadershipFirestoreFields(leader: Omit<LeadershipProfile, 'id'>) {
  return {
    seniorityRank: Math.max(1, Math.min(20, Number(leader.seniorityRank) || 1)),
    authorityLevel: leader.authorityLevel,
    name: (leader.name.trim().length >= 2 ? leader.name.trim() : 'Official').slice(0, 100),
    nameHi: (leader.nameHi || '').slice(0, 100),
    designation: (leader.designation.trim().length >= 2 ? leader.designation.trim() : 'Designation').slice(0, 140),
    designationHi: (leader.designationHi || '').slice(0, 140),
    photoDataUrl: (leader.photoDataUrl || '').slice(0, 240000),
    mobile: (leader.mobile || '').slice(0, 20),
    alternateMobile: (leader.alternateMobile || '').slice(0, 20),
    email: (leader.email || '').slice(0, 120),
  };
}

function readCachedLeadership(): LeadershipProfile[] | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(LEADERSHIP_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.length === 0) return null;
    return [...parsed].sort((a, b) => (a.seniorityRank ?? 99) - (b.seniorityRank ?? 99));
  } catch {
    return null;
  }
}

function saveCachedLeadership(list: LeadershipProfile[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(LEADERSHIP_CACHE_KEY, JSON.stringify(list));
  } catch {
    // ignore storage quota errors
  }
}

function readDeletedLeadershipIds(): Set<string> {
  if (typeof window === 'undefined') return new Set();
  try {
    const raw = window.localStorage.getItem(LEADERSHIP_DELETED_KEY);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? new Set(parsed.map(String)) : new Set();
  } catch {
    return new Set();
  }
}

function writeDeletedLeadershipIds(ids: Set<string>): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(LEADERSHIP_DELETED_KEY, JSON.stringify(Array.from(ids)));
  } catch {
    // ignore storage errors
  }
}

function readCachedSettings(): SchoolSettings | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(SETTINGS_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object'
      ? normalizeDayShiftTimings({ ...DEFAULT_SCHOOL_SETTINGS, ...(parsed as SchoolSettings) })
      : null;
  } catch {
    return null;
  }
}

function saveCachedSettings(next: SchoolSettings): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(SETTINGS_CACHE_KEY, JSON.stringify(next));
  } catch {
    // ignore storage errors
  }
}

function readCachedLogos(): SchoolLogoEntry[] | null {
  if (typeof window === 'undefined') return null;
  try {
    window.localStorage.removeItem('umvg_logos_cache_v1');
    const raw = window.localStorage.getItem(LOGOS_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return null;
    return (parsed as SchoolLogoEntry[]).filter(
      (l) =>
        Boolean(l?.logoDataUrl) &&
        !l.logoDataUrl.includes('IMG_65fcd7d3') &&
        !l.logoDataUrl.includes('Meta_AI_gangauli_simri_school_logo_cutout_20261215_125211_e7a9806d')
    );
  } catch {
    return null;
  }
}

function saveCachedLogos(logos: SchoolLogoEntry[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(LOGOS_CACHE_KEY, JSON.stringify(logos));
  } catch {
    // ignore storage errors
  }
}

function readCachedOccasions(): OccasionPhoto[] | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(OCCASIONS_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as OccasionPhoto[]) : null;
  } catch {
    return null;
  }
}

function saveCachedOccasions(list: OccasionPhoto[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(OCCASIONS_CACHE_KEY, JSON.stringify(list));
  } catch {
    // ignore storage quota errors
  }
}

function readDeletedOccasionIds(): Set<string> {
  if (typeof window === 'undefined') return new Set();
  try {
    const raw = window.localStorage.getItem(OCCASIONS_DELETED_KEY);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? new Set(parsed.map(String)) : new Set();
  } catch {
    return new Set();
  }
}

function writeDeletedOccasionIds(ids: Set<string>): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(OCCASIONS_DELETED_KEY, JSON.stringify(Array.from(ids)));
  } catch {
    // ignore storage errors
  }
}

export function useSchoolData() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [adminSessionId, setAdminSessionId] = useState<string | null>(null);
  const [loggedInStaffId, setLoggedInStaffId] = useState<string | null>(null);

  const hasFirestoreAdmin = Boolean(user && user.emailVerified && isAdminEmail(user.email));
  const isAdmin = Boolean(adminSessionId) || hasFirestoreAdmin;

  const [settings, setSettings] = useState<SchoolSettings>(
    () => readCachedSettings() ?? DEFAULT_SCHOOL_SETTINGS
  );
  const [staffList, setStaffList] = useState<StaffMember[]>(() => {
    const cached = readCachedArray<StaffMember>(STAFF_CACHE_KEY);
    return mergeStaffCollections(cached ?? DEFAULT_STAFF, []);
  });
  const [admissions, setAdmissions] = useState<AdmissionRecord[]>(() => {
    const cached = readCachedArray<AdmissionRecord>(ADMISSIONS_CACHE_KEY);
    const defaults = [...DEFAULT_ADMISSIONS, ...SEEDED_EXTRA_ADMISSIONS];
    return mergeAdmissionsCollections(cached ?? defaults, []);
  });
  const [examSchedules, setExamSchedules] = useState<ExamSchedule[]>(() => {
    const cached = readCachedArray<ExamSchedule>(EXAMS_CACHE_KEY);
    const base = (cached ?? DEFAULT_EXAM_SCHEDULES).map((e) => {
      const approved = e.downloadApproved ?? true;
      return {
        ...e,
        downloadApproved: approved,
        approvalStatus: resolveApprovalStatus(e.approvalStatus, approved),
      };
    });
    return mergeGenericCollections(base, [], EXAMS_OVERRIDES_KEY);
  });
  const [marksheets, setMarksheets] = useState<MarksheetRecord[]>(() => {
    const cached = readCachedArray<MarksheetRecord>(MARKSHEETS_CACHE_KEY);
    const source = cached ?? [...DEFAULT_MARKSHEETS, ...SEEDED_EXTRA_MARKSHEETS];
    const base = source.map((m) => {
      const approved = m.downloadApproved ?? m.isPublished;
      return {
        ...m,
        downloadApproved: approved,
        approvalStatus: resolveApprovalStatus(m.approvalStatus, approved),
      };
    });
    return mergeGenericCollections(base, [], MARKSHEETS_OVERRIDES_KEY);
  });
  const [notices, setNotices] = useState<SchoolNotice[]>(() => {
    const cached = readCachedArray<SchoolNotice>(NOTICES_CACHE_KEY);
    return mergeGenericCollections(cached ?? DEFAULT_NOTICES, [], NOTICES_OVERRIDES_KEY);
  });
  const [holidays, setHolidays] = useState<HolidayEntry[]>(() => {
    const cached = readCachedArray<HolidayEntry>(HOLIDAYS_CACHE_KEY);
    return mergeGenericCollections(cached ?? DEFAULT_HOLIDAYS, [], HOLIDAYS_OVERRIDES_KEY).sort(
      (a, b) => a.startDate.localeCompare(b.startDate)
    );
  });
  const [syllabusList, setSyllabusList] = useState<SyllabusEntry[]>(() => {
    const cached = readCachedArray<SyllabusEntry>(SYLLABUS_CACHE_KEY);
    return mergeGenericCollections(cached ?? DEFAULT_SYLLABUS, [], SYLLABUS_OVERRIDES_KEY);
  });
  const [occasions, setOccasions] = useState<OccasionPhoto[]>(() => {
    const cached = readCachedOccasions();
    return mergeGenericCollections(
      cached ?? DEFAULT_OCCASIONS,
      [],
      OCCASIONS_OVERRIDES_KEY,
      OCCASIONS_DELETED_KEY
    ).sort((a, b) => b.eventDate.localeCompare(a.eventDate));
  });
  const [cachedLeadership] = useState<LeadershipProfile[] | null>(() => readCachedLeadership());
  const [leadershipList, setLeadershipList] = useState<LeadershipProfile[]>(() =>
    mergeGenericCollections<LeadershipProfile>(
      cachedLeadership ?? DEFAULT_LEADERSHIP,
      [],
      LEADERSHIP_OVERRIDES_KEY,
      LEADERSHIP_DELETED_KEY
    ).sort((a, b) => a.seniorityRank - b.seniorityRank)
  );
  const [leadershipReady, setLeadershipReady] = useState<boolean>(() => cachedLeadership !== null);
  const [schoolLogos, setSchoolLogos] = useState<SchoolLogoEntry[]>(() =>
    mergeGenericCollections(readCachedLogos() ?? [], [], LOGOS_OVERRIDES_KEY)
  );
  const [defaultStaffIcardLogoDeleted, setDefaultStaffIcardLogoDeleted] = useState<boolean>(() =>
    getAllLocalDeletedIds().has(DEFAULT_STAFF_ICARD_LOGO_ID)
  );
  const [legacyLogoIds, setLegacyLogoIds] = useState<string[]>([]);
  const [certificates, setCertificates] = useState<AppreciationCertificate[]>(() => {
    const cached = readCachedArray<AppreciationCertificate>(CERTIFICATES_CACHE_KEY);
    const source = cached ?? DEFAULT_CERTIFICATES;
    const base = source.map((c) => {
      const approved = c.downloadApproved ?? true;
      return {
        ...c,
        downloadApproved: approved,
        approvalStatus: resolveApprovalStatus(c.approvalStatus, approved),
      };
    });
    return mergeGenericCollections(base, [], CERTIFICATES_OVERRIDES_KEY);
  });
  const [registeredMobiles, setRegisteredMobiles] = useState<RegisteredMobileUser[]>(() => {
    const cached = readCachedArray<RegisteredMobileUser>(REG_MOBILES_CACHE_KEY);
    return mergeRegisteredMobilesCollections(cached ?? DEFAULT_REGISTERED_MOBILES, []);
  });
  const [verifiedDownloadUser, setVerifiedDownloadUser] = useState<{
    fullName: string;
    mobile: string;
    role: string;
  } | null>(null);

  const [cloudNotice, setCloudNotice] = useState<string>('');
  const [pendingCloudCount, setPendingCloudCount] = useState<number>(() =>
    countPendingOverrideEntries()
  );
  const [lastCloudSyncAt, setLastCloudSyncAt] = useState<number>(0);

  const recalculatePendingCount = useCallback(() => {
    setPendingCloudCount(countPendingOverrideEntries());
  }, []);

  const staffListRef = useRef<StaffMember[]>(staffList);
  const admissionsRef = useRef<AdmissionRecord[]>(admissions);
  const registeredMobilesRef = useRef<RegisteredMobileUser[]>(registeredMobiles);
  const certificatesRef = useRef<AppreciationCertificate[]>(certificates);
  const marksheetsRef = useRef<MarksheetRecord[]>(marksheets);
  const settingsRef = useRef<SchoolSettings>(settings);
  const leadershipRef = useRef<LeadershipProfile[]>(leadershipList);
  const occasionsRef = useRef<OccasionPhoto[]>(occasions);
  const noticesRef = useRef<SchoolNotice[]>(notices);
  const holidaysRef = useRef<HolidayEntry[]>(holidays);
  const syllabusRef = useRef<SyllabusEntry[]>(syllabusList);
  const examsRef = useRef<ExamSchedule[]>(examSchedules);
  const logosRef = useRef<SchoolLogoEntry[]>(schoolLogos);

  useEffect(() => {
    staffListRef.current = staffList;
    admissionsRef.current = admissions;
    registeredMobilesRef.current = registeredMobiles;
    certificatesRef.current = certificates;
    marksheetsRef.current = marksheets;
    settingsRef.current = settings;
    leadershipRef.current = leadershipList;
    occasionsRef.current = occasions;
    noticesRef.current = notices;
    holidaysRef.current = holidays;
    syllabusRef.current = syllabusList;
    examsRef.current = examSchedules;
    logosRef.current = schoolLogos;
  }, [
    staffList,
    admissions,
    registeredMobiles,
    certificates,
    marksheets,
    settings,
    leadershipList,
    occasions,
    notices,
    holidays,
    syllabusList,
    examSchedules,
    schoolLogos,
  ]);

  const loggedInStaff = useMemo(
    () => (loggedInStaffId ? staffList.find((s) => s.id === loggedInStaffId) || null : null),
    [loggedInStaffId, staffList]
  );

  const portalSchoolLogos = useMemo(
    () => schoolLogos.filter((l) => l.target !== 'staff-icard'),
    [schoolLogos]
  );

  const staffIcardLogos = useMemo(
    () => schoolLogos.filter((l) => l.target === 'staff-icard'),
    [schoolLogos]
  );

  const activeLogoUrl = useMemo(() => {
    const active = portalSchoolLogos.find((l) => l.isActive);
    return active?.logoDataUrl || DEFAULT_SCHOOL_LOGO;
  }, [portalSchoolLogos]);

  const activeStaffIcardLogoUrl = useMemo(() => {
    const active = staffIcardLogos.find((l) => l.isActive);
    if (active?.logoDataUrl) return active.logoDataUrl;
    if (defaultStaffIcardLogoDeleted) return '';
    return DEFAULT_ICARD_LOGO;
  }, [staffIcardLogos, defaultStaffIcardLogoDeleted]);

  useEffect(() => {
    writeCachedArray(STAFF_CACHE_KEY, staffList);
  }, [staffList]);

  useEffect(() => {
    writeCachedArray(ADMISSIONS_CACHE_KEY, admissions);
  }, [admissions]);

  useEffect(() => {
    writeCachedArray(REG_MOBILES_CACHE_KEY, registeredMobiles);
  }, [registeredMobiles]);

  useEffect(() => {
    writeCachedArray(MARKSHEETS_CACHE_KEY, marksheets);
  }, [marksheets]);

  useEffect(() => {
    writeCachedArray(CERTIFICATES_CACHE_KEY, certificates);
  }, [certificates]);

  useEffect(() => {
    writeCachedArray(NOTICES_CACHE_KEY, notices);
  }, [notices]);

  useEffect(() => {
    writeCachedArray(HOLIDAYS_CACHE_KEY, holidays);
  }, [holidays]);

  useEffect(() => {
    writeCachedArray(SYLLABUS_CACHE_KEY, syllabusList);
  }, [syllabusList]);

  useEffect(() => {
    writeCachedArray(EXAMS_CACHE_KEY, examSchedules);
  }, [examSchedules]);

  useEffect(() => {
    saveCachedOccasions(occasions);
  }, [occasions]);

  useEffect(() => {
    saveCachedLogos(schoolLogos);
  }, [schoolLogos]);

  const recordDeletedIds = useCallback(
    async (ids: string[]) => {
      const cleanIds = ids.map((x) => String(x || '').trim()).filter(Boolean);
      if (cleanIds.length === 0) return;
      const set = getAllLocalDeletedIds();
      cleanIds.forEach((id) => set.add(id));
      writeStringSet(PORTAL_DELETED_CACHE_KEY, set);
      writeFlag(PORTAL_DELETED_PENDING_KEY, true);
      recalculatePendingCount();

      if (hasFirestoreAdmin && user) {
        try {
          await setDoc(doc(db, 'portal_sync', 'deleted_records'), {
            deletedIds: Array.from(set).slice(-300),
            updatedAt: serverTimestamp(),
            updatedBy: user.uid,
          });
          writeFlag(PORTAL_DELETED_PENDING_KEY, false);
          setLastCloudSyncAt(Date.now());
        } catch (err) {
          console.warn('Firestore delete registry sync note:', err);
          writeFlag(PORTAL_DELETED_PENDING_KEY, true);
        } finally {
          recalculatePendingCount();
        }
      }
    },
    [hasFirestoreAdmin, user, recalculatePendingCount]
  );

  const unrecordDeletedIds = useCallback(
    async (ids: string[]) => {
      const toRemove = new Set(ids.map((x) => String(x || '').trim()).filter(Boolean));
      if (toRemove.size === 0) return;
      const set = getAllLocalDeletedIds();
      toRemove.forEach((id) => set.delete(id));
      writeStringSet(PORTAL_DELETED_CACHE_KEY, set);
      writeFlag(PORTAL_DELETED_PENDING_KEY, true);
      recalculatePendingCount();

      if (hasFirestoreAdmin && user) {
        try {
          await setDoc(doc(db, 'portal_sync', 'deleted_records'), {
            deletedIds: Array.from(set).slice(-300),
            updatedAt: serverTimestamp(),
            updatedBy: user.uid,
          });
          writeFlag(PORTAL_DELETED_PENDING_KEY, false);
          setLastCloudSyncAt(Date.now());
        } catch (err) {
          console.warn('Firestore delete registry restore note:', err);
          writeFlag(PORTAL_DELETED_PENDING_KEY, true);
        } finally {
          recalculatePendingCount();
        }
      }
    },
    [hasFirestoreAdmin, user, recalculatePendingCount]
  );

  const syncMobilePassesForNumbers = useCallback(
    async (
      digitsList: string[],
      snapshots?: {
        staffSnapshot?: StaffMember[];
        admSnapshot?: AdmissionRecord[];
        mobSnapshot?: RegisteredMobileUser[];
        certSnapshot?: AppreciationCertificate[];
        msSnapshot?: MarksheetRecord[];
      }
    ) => {
      if (!hasFirestoreAdmin || !user) return;
      const uniqueDigits = Array.from(
        new Set(digitsList.map((d) => normalizeMobileDigits(d)).filter((d) => d.length === 10))
      );
      if (uniqueDigits.length === 0) return;

      const admSource = snapshots?.admSnapshot ?? admissions;
      const stSource = snapshots?.staffSnapshot ?? staffList;
      const mobSource = snapshots?.mobSnapshot ?? registeredMobiles;
      const certSource = snapshots?.certSnapshot ?? certificates;
      const msSource = snapshots?.msSnapshot ?? marksheets;
      const deletedSet = getEffectiveDeletedSet();

      for (const digits of uniqueDigits) {
        try {
          const matchingAdmissions = admSource
            .filter(
              (a) =>
                !deletedSet.has(a.id) &&
                (a.status === 'Approved' || a.downloadApproved) &&
                (normalizeMobileDigits(a.phone) === digits ||
                  (a.alternatePhone && normalizeMobileDigits(a.alternatePhone) === digits))
            )
            .slice(0, 10);

          const matchingStaff = stSource.find(
            (s) =>
              !deletedSet.has(s.id) &&
              s.approvalStatus !== 'Rejected' &&
              (s.approvalStatus === 'Approved' || s.downloadApproved) &&
              (normalizeMobileDigits(s.mobileForIdCard) === digits ||
                (s.alternateMobile && normalizeMobileDigits(s.alternateMobile) === digits))
          );

          const matchingCert = certSource.find((c) => {
            if (deletedSet.has(c.id)) return false;
            const st = resolveApprovalStatus(c.approvalStatus, c.downloadApproved ?? false);
            return (
              st === 'Approved' &&
              (normalizeMobileDigits(c.mobile) === digits ||
                (c.alternateMobile && normalizeMobileDigits(c.alternateMobile) === digits))
            );
          });

          const matchingMs = msSource.find((m) => {
            if (deletedSet.has(m.id)) return false;
            const st = resolveApprovalStatus(m.approvalStatus, m.downloadApproved ?? m.isPublished);
            return (
              st === 'Approved' &&
              (normalizeMobileDigits(m.mobile) === digits ||
                (m.alternateMobile && normalizeMobileDigits(m.alternateMobile) === digits))
            );
          });

          const matchingMob = mobSource.find(
            (m) =>
              !deletedSet.has(m.id) &&
              (normalizeMobileDigits(m.mobile) === digits ||
                (m.alternateMobile && normalizeMobileDigits(m.alternateMobile) === digits))
          );

          const isActive =
            matchingAdmissions.length > 0 ||
            Boolean(matchingStaff) ||
            Boolean(matchingCert) ||
            Boolean(matchingMs) ||
            Boolean(matchingMob && matchingMob.isActive);

          const fullName =
            matchingAdmissions[0]?.studentName ||
            matchingStaff?.name ||
            matchingCert?.recipientName ||
            matchingMs?.studentName ||
            matchingMob?.fullName ||
            'School Portal User';

          const role: RegisteredMobileUser['role'] = matchingAdmissions.length
            ? 'Student'
            : matchingStaff
            ? isPrincipalStaffRole(matchingStaff)
              ? 'Principal'
              : 'Teacher'
            : matchingCert
            ? matchingCert.recipientRole
            : matchingMs
            ? 'Student'
            : matchingMob?.role || 'Student';

          const passKey = await sha256MobilePassId(digits);
          await setDoc(doc(db, 'mobile_passes', passKey), {
            isActive,
            fullName: fullName.slice(0, 100),
            role,
            approvedAdmissions: matchingAdmissions.map((a) => ({
              id: a.id,
              ...buildAdmissionFirestoreFields(a),
            })),
            updatedAt: serverTimestamp(),
            updatedBy: user.uid,
          });
        } catch (err) {
          console.warn('Mobile pass sync note:', err);
        }
      }
    },
    [hasFirestoreAdmin, user, admissions, staffList, registeredMobiles, certificates, marksheets]
  );

  // Firebase Auth listener
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (u) => {
      setUser(u);
      setAuthReady(true);
    });
    return unsub;
  }, []);

  // Load & subscribe to public Firestore collections
  useEffect(() => {
    const unsubs: Array<() => void> = [];

    unsubs.push(
      onSnapshot(
        doc(db, 'portal_sync', 'deleted_records'),
        (snap) => {
          if (!snap.exists()) return;
          const raw = snap.data() as { deletedIds?: unknown };
          const cloudDeleted = Array.isArray(raw?.deletedIds) ? raw.deletedIds.map(String) : [];
          if (cloudDeleted.length === 0) return;

          const nextSet = readStringSet(PORTAL_DELETED_CACHE_KEY);
          cloudDeleted.forEach((id) => nextSet.add(id));
          writeStringSet(PORTAL_DELETED_CACHE_KEY, nextSet);

          setStaffList((prev) => prev.filter((item) => !nextSet.has(item.id)));
          setAdmissions((prev) => prev.filter((item) => !nextSet.has(item.id)));
          setNotices((prev) => prev.filter((item) => !nextSet.has(item.id)));
          setHolidays((prev) => prev.filter((item) => !nextSet.has(item.id)));
          setSyllabusList((prev) => prev.filter((item) => !nextSet.has(item.id)));
          setExamSchedules((prev) => prev.filter((item) => !nextSet.has(item.id)));
          setMarksheets((prev) => prev.filter((item) => !nextSet.has(item.id)));
          setOccasions((prev) => prev.filter((item) => !nextSet.has(item.id)));
          setLeadershipList((prev) => prev.filter((item) => !nextSet.has(item.id)));
          setCertificates((prev) => prev.filter((item) => !nextSet.has(item.id)));
          setRegisteredMobiles((prev) => prev.filter((item) => !nextSet.has(item.id)));
          setSchoolLogos((prev) => prev.filter((item) => !nextSet.has(item.id)));
          setDefaultStaffIcardLogoDeleted(cloudDeleted.includes(DEFAULT_STAFF_ICARD_LOGO_ID));
        },
        (err) => console.warn('Deleted registry sync note:', err.message)
      )
    );

    unsubs.push(
      onSnapshot(
        doc(db, 'school_settings', 'main'),
        (snap) => {
          if (snap.exists()) {
            const raw = snap.data() as SchoolSettings & {
              updatedAt?: { toMillis?: () => number } | null;
            };
            const cloudUpdatedAtMs =
              typeof raw.updatedAt?.toMillis === 'function' ? raw.updatedAt.toMillis() : 0;
            const localUpdatedAtMs = readNumber(SETTINGS_UPDATED_AT_KEY);
            if (readFlag(SETTINGS_PENDING_KEY)) {
              if (cloudUpdatedAtMs > localUpdatedAtMs) {
                writeFlag(SETTINGS_PENDING_KEY, false);
                recalculatePendingCount();
              } else {
                return;
              }
            }
            const data = raw as SchoolSettings;
            const resolvedSig =
              data.principalSignatureUrl === REMOVED_ASSET_SENTINEL
                ? REMOVED_ASSET_SENTINEL
                : data.principalSignatureUrl?.trim() || DEFAULT_PRINCIPAL_SIGNATURE_URL;
            const resolvedStamp =
              data.principalStampUrl === REMOVED_ASSET_SENTINEL
                ? REMOVED_ASSET_SENTINEL
                : data.principalStampUrl?.trim() || DEFAULT_PRINCIPAL_STAMP_URL;

            const normalizedSettings: SchoolSettings = normalizeDayShiftTimings({
              ...DEFAULT_SCHOOL_SETTINGS,
              ...data,
              id: snap.id,
              schoolNameEn: normalizeSchoolNameEn(data.schoolNameEn),
              udiseCode: normalizeUdiseCode(data.udiseCode),
              bsebCode: normalizeBsebCode(data.bsebCode),
              phone: stripRemovedHelpline(data.phone) || DEFAULT_SCHOOL_SETTINGS.phone,
              alternatePhone: stripRemovedHelpline(data.alternatePhone),
              principalName: normalizePrincipalNameValue(data.principalName),
              principalSignatureUrl: resolvedSig,
              principalStampUrl: resolvedStamp,
            });
            setSettings(normalizedSettings);
            saveCachedSettings(normalizedSettings);
          }
        },
        (err) => console.warn('Settings sync note:', err.message)
      )
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, 'staff_public'), limit(150)),
        (snap) => {
          clearNonPendingOverrides(STAFF_OVERRIDES_KEY);
          const cloudItems: Array<{ member: StaffMember; updatedAtMs: number }> = snap.docs.map((d) => {
            const raw = d.data() as Omit<StaffMember, 'id'> & {
              updatedAt?: { toMillis?: () => number } | null;
            };
            const updatedAtMs =
              typeof raw.updatedAt?.toMillis === 'function' ? raw.updatedAt.toMillis() : 0;
            return {
              member: normalizeStaffRecord({ ...raw, id: d.id }),
              updatedAtMs,
            };
          });
          setStaffList(mergeStaffCollections(DEFAULT_STAFF, cloudItems));
          recalculatePendingCount();
        },
        (err) => console.warn('Staff sync note:', err.message)
      )
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, 'notices'), limit(100)),
        (snap) => {
          clearNonPendingOverrides(NOTICES_OVERRIDES_KEY);
          const cloudItems = snap.docs.map((d) => {
            const raw = d.data() as Omit<SchoolNotice, 'id'> & {
              updatedAt?: { toMillis?: () => number } | null;
            };
            return {
              item: { ...raw, id: d.id },
              updatedAtMs: typeof raw.updatedAt?.toMillis === 'function' ? raw.updatedAt.toMillis() : 0,
            };
          });
          setNotices(mergeGenericCollections(DEFAULT_NOTICES, cloudItems, NOTICES_OVERRIDES_KEY));
        },
        (err) => console.warn('Notices sync note:', err.message)
      )
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, 'holidays'), limit(120)),
        (snap) => {
          clearNonPendingOverrides(HOLIDAYS_OVERRIDES_KEY);
          const cloudItems = snap.docs.map((d) => {
            const raw = d.data() as Omit<HolidayEntry, 'id'> & {
              updatedAt?: { toMillis?: () => number } | null;
            };
            return {
              item: { ...raw, id: d.id },
              updatedAtMs: typeof raw.updatedAt?.toMillis === 'function' ? raw.updatedAt.toMillis() : 0,
            };
          });
          const merged = mergeGenericCollections(
            DEFAULT_HOLIDAYS,
            cloudItems,
            HOLIDAYS_OVERRIDES_KEY
          );
          merged.sort((a, b) => a.startDate.localeCompare(b.startDate));
          setHolidays(merged);
        },
        (err) => console.warn('Holidays sync note:', err.message)
      )
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, 'syllabus'), limit(120)),
        (snap) => {
          clearNonPendingOverrides(SYLLABUS_OVERRIDES_KEY);
          const cloudItems = snap.docs.map((d) => {
            const raw = d.data() as Omit<SyllabusEntry, 'id'> & {
              updatedAt?: { toMillis?: () => number } | null;
            };
            return {
              item: { ...raw, id: d.id },
              updatedAtMs: typeof raw.updatedAt?.toMillis === 'function' ? raw.updatedAt.toMillis() : 0,
            };
          });
          setSyllabusList(
            mergeGenericCollections(DEFAULT_SYLLABUS, cloudItems, SYLLABUS_OVERRIDES_KEY)
          );
        },
        (err) => console.warn('Syllabus sync note:', err.message)
      )
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, 'exam_schedules'), limit(100)),
        (snap) => {
          clearNonPendingOverrides(EXAMS_OVERRIDES_KEY);
          const cloudItems = snap.docs.map((d) => {
            const raw = d.data() as Omit<ExamSchedule, 'id'> & {
              updatedAt?: { toMillis?: () => number } | null;
            };
            const approved = raw.downloadApproved ?? true;
            const approvalStatus = resolveApprovalStatus(raw.approvalStatus, approved);
            return {
              item: {
                ...raw,
                id: d.id,
                downloadApproved: approvalStatus === 'Approved',
                approvalStatus,
              },
              updatedAtMs: typeof raw.updatedAt?.toMillis === 'function' ? raw.updatedAt.toMillis() : 0,
            };
          });
          setExamSchedules(
            mergeGenericCollections(DEFAULT_EXAM_SCHEDULES, cloudItems, EXAMS_OVERRIDES_KEY)
          );
        },
        (err) => console.warn('Exam schedules sync note:', err.message)
      )
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, 'occasions'), limit(100)),
        (snap) => {
          clearNonPendingOverrides(OCCASIONS_OVERRIDES_KEY);
          const cloudItems = snap.docs.map((d) => {
            const raw = d.data() as Omit<OccasionPhoto, 'id'> & {
              updatedAt?: { toMillis?: () => number } | null;
            };
            return {
              item: { ...raw, id: d.id },
              updatedAtMs: typeof raw.updatedAt?.toMillis === 'function' ? raw.updatedAt.toMillis() : 0,
            };
          });
          const items = mergeGenericCollections(
            DEFAULT_OCCASIONS,
            cloudItems,
            OCCASIONS_OVERRIDES_KEY,
            OCCASIONS_DELETED_KEY
          ).sort((a, b) => b.eventDate.localeCompare(a.eventDate));
          setOccasions(items);
          saveCachedOccasions(items);
        },
        (err) => console.warn('Occasions sync note:', err.message)
      )
    );

    const leadershipFallbackTimer = setTimeout(() => {
      setLeadershipReady(true);
    }, 3000);

    unsubs.push(
      onSnapshot(
        query(collection(db, 'leadership'), limit(30)),
        (snap) => {
          clearNonPendingOverrides(LEADERSHIP_OVERRIDES_KEY);
          const cloudItems = snap.docs.map((d) => {
            const raw = d.data() as Omit<LeadershipProfile, 'id'> & {
              updatedAt?: { toMillis?: () => number } | null;
            };
            const isPrincipalLeader =
              d.id === 'leader-principal' || raw.authorityLevel === 'Principal';
            const needsPrincipalFix = isPrincipalLeader && raw.name === 'Smt. Sunita Kumari';
            return {
              item: {
                ...raw,
                id: d.id,
                name: needsPrincipalFix ? DEFAULT_PRINCIPAL_NAME : raw.name,
                nameHi: needsPrincipalFix ? DEFAULT_PRINCIPAL_NAME_HI : raw.nameHi,
              },
              updatedAtMs: typeof raw.updatedAt?.toMillis === 'function' ? raw.updatedAt.toMillis() : 0,
            };
          });
          const sorted = mergeGenericCollections(
            DEFAULT_LEADERSHIP,
            cloudItems,
            LEADERSHIP_OVERRIDES_KEY,
            LEADERSHIP_DELETED_KEY
          ).sort((a, b) => a.seniorityRank - b.seniorityRank);
          setLeadershipList(sorted);
          saveCachedLeadership(sorted);
          setLeadershipReady(true);
        },
        (err) => {
          console.warn('Leadership sync note:', err.message);
          setLeadershipReady(true);
        }
      )
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, 'school_logos'), limit(40)),
        (snap) => {
          clearNonPendingOverrides(LOGOS_OVERRIDES_KEY);
          const logos: Array<{ item: SchoolLogoEntry; updatedAtMs: number }> = [];
          const staleIds: string[] = [];
          snap.docs.forEach((d) => {
            const raw = d.data() as Omit<SchoolLogoEntry, 'id'> & {
              createdAt?: { toMillis?: () => number } | null;
              updatedAt?: { toMillis?: () => number } | null;
            };
            const createdAtMs =
              typeof raw.createdAt?.toMillis === 'function' ? raw.createdAt.toMillis() : 0;
            const updatedAtMs =
              typeof raw.updatedAt?.toMillis === 'function' ? raw.updatedAt.toMillis() : createdAtMs;
            const isLegacyLogo =
              !raw.logoDataUrl ||
              raw.logoDataUrl.includes('IMG_65fcd7d3') ||
              raw.logoDataUrl.includes(
                'Meta_AI_gangauli_simri_school_logo_cutout_20261215_125211_e7a9806d'
              ) ||
              (!d.metadata.hasPendingWrites &&
                ((createdAtMs > 0 && createdAtMs < LEGACY_LOGO_CUTOFF_MS) ||
                  createdAtMs === 0));
            if (isLegacyLogo) {
              staleIds.push(d.id);
            } else {
              logos.push({
                item: {
                  label: raw.label,
                  logoDataUrl: raw.logoDataUrl,
                  isActive: raw.isActive,
                  target: raw.target === 'staff-icard' ? 'staff-icard' : 'school',
                  id: d.id,
                },
                updatedAtMs,
              });
            }
          });
          setLegacyLogoIds(staleIds);
          const merged = mergeGenericCollections([], logos, LOGOS_OVERRIDES_KEY);
          setSchoolLogos(merged);
          saveCachedLogos(merged);
        },
        (err) => console.warn('School logos sync note:', err.message)
      )
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, 'certificates'), limit(150)),
        (snap) => {
          clearNonPendingOverrides(CERTIFICATES_OVERRIDES_KEY);
          const cloudItems = snap.docs.map((d) => {
            const raw = d.data() as Omit<AppreciationCertificate, 'id'> & {
              updatedAt?: { toMillis?: () => number } | null;
            };
            const needsPrincipalFix =
              raw.recipientRole === 'Principal' && raw.recipientName === 'Smt. Sunita Kumari';
            const approved = raw.downloadApproved ?? true;
            const approvalStatus = resolveApprovalStatus(raw.approvalStatus, approved);
            return {
              item: {
                ...raw,
                id: d.id,
                recipientName: needsPrincipalFix ? DEFAULT_PRINCIPAL_NAME : raw.recipientName,
                recipientNameHi: needsPrincipalFix ? DEFAULT_PRINCIPAL_NAME_HI : raw.recipientNameHi,
                downloadApproved: approvalStatus === 'Approved',
                approvalStatus,
              },
              updatedAtMs: typeof raw.updatedAt?.toMillis === 'function' ? raw.updatedAt.toMillis() : 0,
            };
          });
          const defaultCerts = DEFAULT_CERTIFICATES.map((c) => ({
            ...c,
            downloadApproved: true,
            approvalStatus: 'Approved' as ApprovalStatus,
          }));
          setCertificates(
            mergeGenericCollections(defaultCerts, cloudItems, CERTIFICATES_OVERRIDES_KEY)
          );
        },
        (err) => console.warn('Certificates sync note:', err.message)
      )
    );

    return () => {
      clearTimeout(leadershipFallbackTimer);
      unsubs.forEach((fn) => fn());
    };
  }, [recalculatePendingCount]);

  // Auth-gated Firestore listeners
  useEffect(() => {
    if (!authReady) return;

    const marksheetsQ = hasFirestoreAdmin
      ? query(collection(db, 'marksheets'), limit(150))
      : query(collection(db, 'marksheets'), where('isPublished', '==', true), limit(150));

    const unsubMarksheets = onSnapshot(
      marksheetsQ,
      (snap) => {
        clearNonPendingOverrides(MARKSHEETS_OVERRIDES_KEY);
        const cloudItems = snap.docs.map((d) => {
          const raw = d.data() as Omit<MarksheetRecord, 'id'> & {
            updatedAt?: { toMillis?: () => number } | null;
          };
          const approved = raw.downloadApproved ?? raw.isPublished;
          const approvalStatus = resolveApprovalStatus(raw.approvalStatus, approved);
          return {
            item: {
              ...raw,
              id: d.id,
              downloadApproved: approvalStatus === 'Approved',
              approvalStatus,
            },
            updatedAtMs: typeof raw.updatedAt?.toMillis === 'function' ? raw.updatedAt.toMillis() : 0,
          };
        });
        const baseMarksheets = [
          ...DEFAULT_MARKSHEETS.map((m) => {
            const approved = m.downloadApproved ?? m.isPublished;
            return {
              ...m,
              downloadApproved: approved,
              approvalStatus: resolveApprovalStatus(m.approvalStatus, approved),
            };
          }),
          ...SEEDED_EXTRA_MARKSHEETS,
        ];
        setMarksheets(
          mergeGenericCollections(baseMarksheets, cloudItems, MARKSHEETS_OVERRIDES_KEY)
        );
      },
      (err) => console.warn('Marksheets sync note:', err.message)
    );

    let unsubAdmissions = () => {};
    if (user && user.emailVerified) {
      const admQ = hasFirestoreAdmin
        ? query(collection(db, 'admissions'), limit(200))
        : query(collection(db, 'admissions'), where('createdBy', '==', user.uid), limit(100));
      unsubAdmissions = onSnapshot(
        admQ,
        (snap) => {
          clearNonPendingOverrides(ADM_OVERRIDES_KEY);
          const cloudItems = snap.docs.map((d) => {
            const raw = d.data() as Omit<AdmissionRecord, 'id'> & {
              updatedAt?: { toMillis?: () => number } | null;
            };
            const updatedAtMs =
              typeof raw.updatedAt?.toMillis === 'function' ? raw.updatedAt.toMillis() : 0;
            return {
              record: normalizeAdmissionItem({ ...raw, id: d.id }),
              updatedAtMs,
            };
          });
          setAdmissions((prev) => {
            const base = hasFirestoreAdmin
              ? [...DEFAULT_ADMISSIONS, ...SEEDED_EXTRA_ADMISSIONS]
              : prev;
            return mergeAdmissionsCollections(base, cloudItems);
          });
          recalculatePendingCount();
        },
        (err) => console.warn('Admissions sync note:', err.message)
      );
    }

    let unsubMobiles = () => {};
    if (hasFirestoreAdmin) {
      unsubMobiles = onSnapshot(
        query(collection(db, 'registered_mobiles'), limit(200)),
        (snap) => {
          clearNonPendingOverrides(REG_MOBILES_OVERRIDES_KEY);
          const cloudItems = snap.docs.map((d) => {
            const raw = d.data() as Omit<RegisteredMobileUser, 'id'> & {
              updatedAt?: { toMillis?: () => number } | null;
            };
            const updatedAtMs =
              typeof raw.updatedAt?.toMillis === 'function' ? raw.updatedAt.toMillis() : 0;
            return {
              entry: { ...raw, id: d.id },
              updatedAtMs,
            };
          });
          setRegisteredMobiles((prev) =>
            mergeRegisteredMobilesCollections(
              prev.length > 0 ? prev : DEFAULT_REGISTERED_MOBILES,
              cloudItems
            )
          );
          recalculatePendingCount();
        },
        (err) => console.warn('Registered mobiles sync note:', err.message)
      );
    }

    return () => {
      unsubMarksheets();
      unsubAdmissions();
      unsubMobiles();
    };
  }, [authReady, user, hasFirestoreAdmin, recalculatePendingCount]);

  // Retry any offline pending public submissions automatically when back online
  useEffect(() => {
    const flushPublicPending = async () => {
      if (typeof navigator !== 'undefined' && !navigator.onLine) return;
      const creatorId = user?.emailVerified ? user.uid : 'public-portal';

      const pendingAdm = readOverridesMap<AdmissionRecord>(ADM_OVERRIDES_KEY);
      for (const [id, item] of Object.entries(pendingAdm)) {
        if (!item?.pendingCloudSync || !item.data || item.data.status !== 'Pending') continue;
        try {
          const fsFields = buildAdmissionFirestoreFields({
            ...item.data,
            status: 'Pending',
            approvalStatus: 'Pending',
            downloadApproved: false,
          });
          await setDoc(doc(db, 'admissions', id), {
            ...fsFields,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
            createdBy: creatorId,
          });
          saveOverrideRecord(ADM_OVERRIDES_KEY, id, item.data, false, item.updatedAtMs);
        } catch {
          // retry later
        }
      }

      const pendingStaff = readOverridesMap<StaffMember>(STAFF_OVERRIDES_KEY);
      for (const [id, item] of Object.entries(pendingStaff)) {
        if (
          !item?.pendingCloudSync ||
          !item.data ||
          item.data.approvalStatus !== 'Pending' ||
          item.data.isActive
        ) {
          continue;
        }
        try {
          const fsFields = buildStaffFirestoreFields({
            ...item.data,
            isActive: false,
            downloadApproved: false,
            approvalStatus: 'Pending',
          });
          await setDoc(doc(db, 'staff_public', id), {
            ...fsFields,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
            createdBy: creatorId,
          });
          saveOverrideRecord(STAFF_OVERRIDES_KEY, id, item.data, false, item.updatedAtMs);
        } catch {
          // retry later
        }
      }

      const pendingExams = readOverridesMap<ExamSchedule>(EXAMS_OVERRIDES_KEY);
      for (const [id, item] of Object.entries(pendingExams)) {
        if (!item?.pendingCloudSync || !item.data || item.data.approvalStatus !== 'Pending') continue;
        try {
          const fsFields = buildExamFirestoreFields({
            ...item.data,
            downloadApproved: false,
            approvalStatus: 'Pending',
          });
          await setDoc(doc(db, 'exam_schedules', id), {
            ...fsFields,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
            createdBy: creatorId,
          });
          saveOverrideRecord(EXAMS_OVERRIDES_KEY, id, item.data, false, item.updatedAtMs);
        } catch {
          // retry later
        }
      }

      const pendingMs = readOverridesMap<MarksheetRecord>(MARKSHEETS_OVERRIDES_KEY);
      for (const [id, item] of Object.entries(pendingMs)) {
        if (
          !item?.pendingCloudSync ||
          !item.data ||
          item.data.isPublished ||
          item.data.approvalStatus !== 'Pending'
        ) {
          continue;
        }
        try {
          const fsFields = buildMarksheetFirestoreFields({
            ...item.data,
            isPublished: false,
            downloadApproved: false,
            approvalStatus: 'Pending',
          });
          await setDoc(doc(db, 'marksheets', id), {
            ...fsFields,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
            createdBy: creatorId,
          });
          saveOverrideRecord(MARKSHEETS_OVERRIDES_KEY, id, item.data, false, item.updatedAtMs);
        } catch {
          // retry later
        }
      }

      const pendingCerts = readOverridesMap<AppreciationCertificate>(CERTIFICATES_OVERRIDES_KEY);
      for (const [id, item] of Object.entries(pendingCerts)) {
        if (!item?.pendingCloudSync || !item.data || item.data.approvalStatus !== 'Pending') continue;
        try {
          const fsFields = buildCertificateFirestoreFields({
            ...item.data,
            downloadApproved: false,
            approvalStatus: 'Pending',
          });
          await setDoc(doc(db, 'certificates', id), {
            ...fsFields,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
            createdBy: creatorId,
          });
          saveOverrideRecord(CERTIFICATES_OVERRIDES_KEY, id, item.data, false, item.updatedAtMs);
        } catch {
          // retry later
        }
      }
    };

    const timer = setTimeout(() => {
      flushPublicPending();
    }, 1200);
    window.addEventListener('online', flushPublicPending);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('online', flushPublicPending);
    };
  }, [user]);

  const pushPendingChangesInternal = useCallback(
    async (opts?: { includeAllVisibleRecords?: boolean }) => {
      if (!hasFirestoreAdmin || !user) {
        return {
          success: false,
          syncedCount: 0,
          error: 'Google Admin (moovicreature@gmail.com) लॉगिन आवश्यक है।',
        };
      }
      let syncedCount = 0;
      const allDeletedIds = getAllLocalDeletedIds();

      if (readFlag(PORTAL_DELETED_PENDING_KEY) || allDeletedIds.size > 0) {
        try {
          const cloudDeletedSnap = await getDoc(doc(db, 'portal_sync', 'deleted_records'));
          const existingDeleted = cloudDeletedSnap.exists()
            ? ((cloudDeletedSnap.data()?.deletedIds as unknown[]) || []).map(String)
            : [];
          const mergedDeleted = new Set<string>([...existingDeleted, ...Array.from(allDeletedIds)]);
          writeStringSet(PORTAL_DELETED_CACHE_KEY, mergedDeleted);
          await setDoc(doc(db, 'portal_sync', 'deleted_records'), {
            deletedIds: Array.from(mergedDeleted).slice(-300),
            updatedAt: serverTimestamp(),
            updatedBy: user.uid,
          });
          writeFlag(PORTAL_DELETED_PENDING_KEY, false);
          if (allDeletedIds.size > 0) syncedCount += 1;
        } catch {
          // retry next session
        }
      }

      if (readFlag(SETTINGS_PENDING_KEY) || opts?.includeAllVisibleRecords) {
        const sourceS = readCachedSettings() ?? settingsRef.current;
        if (sourceS) {
          try {
            await setDoc(doc(db, 'school_settings', 'main'), {
              ...buildSettingsFirestoreFields(sourceS),
              updatedAt: serverTimestamp(),
              updatedBy: user.uid,
            });
            writeFlag(SETTINGS_PENDING_KEY, false);
            writeNumber(SETTINGS_UPDATED_AT_KEY, Date.now());
            syncedCount += 1;
          } catch {
            // retry next session
          }
        }
      }

      const upsertOne = async <T extends { id: string }>(
        collectionName: string,
        item: T,
        buildFields: (it: T) => Record<string, any>
      ) => {
        const ref = doc(db, collectionName, item.id);
        const snap = await getDoc(ref);
        const fields = buildFields(item);
        if (snap.exists()) {
          await updateDoc(ref, {
            ...fields,
            updatedAt: serverTimestamp(),
          });
        } else {
          await setDoc(ref, {
            ...fields,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
            createdBy: user.uid,
          });
        }
      };

      const upsertPendingOrAll = async <T extends { id: string }>(
        overridesKey: string,
        collectionName: string,
        buildFields: (item: T) => Record<string, any>,
        visibleItems: T[]
      ) => {
        const pendingMap = readOverridesMap<T>(overridesKey);
        const handled = new Set<string>();
        for (const [id, entry] of Object.entries(pendingMap)) {
          if (!entry?.pendingCloudSync || !entry.data || allDeletedIds.has(id)) continue;
          try {
            await upsertOne(collectionName, entry.data, buildFields);
            saveOverrideRecord(overridesKey, id, entry.data, false, entry.updatedAtMs);
            handled.add(id);
            syncedCount += 1;
          } catch {
            // keep pendingCloudSync true for retry
          }
        }
        if (opts?.includeAllVisibleRecords) {
          for (const item of visibleItems) {
            if (handled.has(item.id) || allDeletedIds.has(item.id)) continue;
            try {
              await upsertOne(collectionName, item, buildFields);
              saveOverrideRecord(overridesKey, item.id, item, false, Date.now());
              syncedCount += 1;
            } catch {
              // ignore individual doc errors and continue
            }
          }
        }
      };

      await upsertPendingOrAll<StaffMember>(
        STAFF_OVERRIDES_KEY,
        'staff_public',
        buildStaffFirestoreFields,
        staffListRef.current
      );
      if (opts?.includeAllVisibleRecords) {
        const visibleStaffIds = new Set(staffListRef.current.map((s) => s.id));
        for (const legacyId of LEGACY_OBSOLETE_STAFF_IDS) {
          if (visibleStaffIds.has(legacyId)) continue;
          try {
            await deleteDoc(doc(db, 'staff_public', legacyId));
          } catch {
            // ignore if already absent
          }
        }
      }
      await upsertPendingOrAll<AdmissionRecord>(
        ADM_OVERRIDES_KEY,
        'admissions',
        buildAdmissionFirestoreFields,
        admissionsRef.current
      );
      await upsertPendingOrAll<SchoolNotice>(
        NOTICES_OVERRIDES_KEY,
        'notices',
        buildNoticeFirestoreFields,
        noticesRef.current
      );
      await upsertPendingOrAll<HolidayEntry>(
        HOLIDAYS_OVERRIDES_KEY,
        'holidays',
        buildHolidayFirestoreFields,
        holidaysRef.current
      );
      await upsertPendingOrAll<SyllabusEntry>(
        SYLLABUS_OVERRIDES_KEY,
        'syllabus',
        buildSyllabusFirestoreFields,
        syllabusRef.current
      );
      await upsertPendingOrAll<ExamSchedule>(
        EXAMS_OVERRIDES_KEY,
        'exam_schedules',
        buildExamFirestoreFields,
        examsRef.current
      );
      await upsertPendingOrAll<MarksheetRecord>(
        MARKSHEETS_OVERRIDES_KEY,
        'marksheets',
        buildMarksheetFirestoreFields,
        marksheetsRef.current
      );
      await upsertPendingOrAll<AppreciationCertificate>(
        CERTIFICATES_OVERRIDES_KEY,
        'certificates',
        buildCertificateFirestoreFields,
        certificatesRef.current
      );
      await upsertPendingOrAll<OccasionPhoto>(
        OCCASIONS_OVERRIDES_KEY,
        'occasions',
        buildOccasionFirestoreFields,
        occasionsRef.current
      );
      await upsertPendingOrAll<LeadershipProfile>(
        LEADERSHIP_OVERRIDES_KEY,
        'leadership',
        buildLeadershipFirestoreFields,
        leadershipRef.current
      );

      const pendingLogos = readOverridesMap<SchoolLogoEntry>(LOGOS_OVERRIDES_KEY);
      const handledLogoIds = new Set<string>();
      for (const [id, entry] of Object.entries(pendingLogos)) {
        if (!entry?.pendingCloudSync || !entry.data || allDeletedIds.has(id)) continue;
        try {
          const ref = doc(db, 'school_logos', id);
          const snap = await getDoc(ref);
          const logoFields = {
            label: entry.data.label.slice(0, 100),
            logoDataUrl: entry.data.logoDataUrl.slice(0, 250000),
            isActive: Boolean(entry.data.isActive),
            target: entry.data.target === 'staff-icard' ? 'staff-icard' : 'school',
          };
          if (snap.exists()) {
            await updateDoc(ref, { ...logoFields, updatedAt: serverTimestamp() });
          } else {
            await setDoc(ref, {
              ...logoFields,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
              createdBy: user.uid,
            });
          }
          saveOverrideRecord(LOGOS_OVERRIDES_KEY, id, entry.data, false, entry.updatedAtMs);
          handledLogoIds.add(id);
          syncedCount += 1;
        } catch {
          // keep pending
        }
      }
      if (opts?.includeAllVisibleRecords) {
        for (const logo of logosRef.current) {
          if (handledLogoIds.has(logo.id) || allDeletedIds.has(logo.id)) continue;
          try {
            const ref = doc(db, 'school_logos', logo.id);
            const snap = await getDoc(ref);
            const logoFields = {
              label: logo.label.slice(0, 100),
              logoDataUrl: logo.logoDataUrl.slice(0, 250000),
              isActive: Boolean(logo.isActive),
              target: logo.target === 'staff-icard' ? 'staff-icard' : 'school',
            };
            if (snap.exists()) {
              await updateDoc(ref, { ...logoFields, updatedAt: serverTimestamp() });
            } else {
              await setDoc(ref, {
                ...logoFields,
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp(),
                createdBy: user.uid,
              });
            }
            syncedCount += 1;
          } catch {
            // continue
          }
        }
      }

      const pendingMobs = readOverridesMap<RegisteredMobileUser>(REG_MOBILES_OVERRIDES_KEY);
      const handledMobIds = new Set<string>();
      const writeOneMob = async (m: RegisteredMobileUser) => {
        await setDoc(doc(db, 'registered_mobiles', m.id), {
          fullName: m.fullName.slice(0, 100),
          mobile: normalizeMobileNumber(m.mobile).slice(0, 20),
          alternateMobile: m.alternateMobile ? normalizeMobileNumber(m.alternateMobile).slice(0, 20) : '',
          email: (m.email || '').slice(0, 120),
          role: m.role,
          referenceCode: (m.referenceCode || '').slice(0, 40),
          isActive: Boolean(m.isActive),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
          createdBy: user.uid,
        });
      };
      for (const [id, item] of Object.entries(pendingMobs)) {
        if (!item?.pendingCloudSync || !item.data || allDeletedIds.has(id)) continue;
        try {
          await writeOneMob(item.data);
          saveOverrideRecord(REG_MOBILES_OVERRIDES_KEY, id, item.data, false, item.updatedAtMs);
          handledMobIds.add(id);
          syncedCount += 1;
        } catch {
          // keep pendingCloudSync true
        }
      }
      if (opts?.includeAllVisibleRecords) {
        for (const m of registeredMobilesRef.current) {
          if (handledMobIds.has(m.id) || allDeletedIds.has(m.id)) continue;
          try {
            await writeOneMob(m);
            syncedCount += 1;
          } catch {
            // continue
          }
        }
      }

      // Propagate local deletions across Firestore collections
      const deleteCollections: Array<[string, string]> = [
        [STAFF_DELETED_KEY, 'staff_public'],
        [ADM_DELETED_KEY, 'admissions'],
        [REG_MOBILES_DELETED_KEY, 'registered_mobiles'],
        [LEADERSHIP_DELETED_KEY, 'leadership'],
        [OCCASIONS_DELETED_KEY, 'occasions'],
      ];
      for (const [delKey, colName] of deleteCollections) {
        const delSet = readStringSet(delKey);
        for (const id of delSet) {
          try {
            await deleteDoc(doc(db, colName, id));
          } catch {
            // ignore
          }
        }
      }

      // Sync SHA-256 mobile verification passes
      const allNumbers = new Set<string>();
      admissionsRef.current.forEach((a) => {
        if (a.phone) allNumbers.add(a.phone);
        if (a.alternatePhone) allNumbers.add(a.alternatePhone);
      });
      registeredMobilesRef.current.forEach((m) => {
        if (m.mobile) allNumbers.add(m.mobile);
        if (m.alternateMobile) allNumbers.add(m.alternateMobile);
      });
      staffListRef.current.forEach((s) => {
        if (s.mobileForIdCard) allNumbers.add(s.mobileForIdCard);
        if (s.alternateMobile) allNumbers.add(s.alternateMobile);
      });
      await syncMobilePassesForNumbers(Array.from(allNumbers), {
        staffSnapshot: staffListRef.current,
        admSnapshot: admissionsRef.current,
        mobSnapshot: registeredMobilesRef.current,
        certSnapshot: certificatesRef.current,
        msSnapshot: marksheetsRef.current,
      });

      setLastCloudSyncAt(Date.now());
      recalculatePendingCount();
      return { success: true, syncedCount };
    },
    [hasFirestoreAdmin, user, recalculatePendingCount, syncMobilePassesForNumbers]
  );

  // Flush pending local/Admin-credential edits automatically whenever Google Admin is active
  useEffect(() => {
    if (!hasFirestoreAdmin || !user) return;
    let cancelled = false;

    pushPendingChangesInternal({ includeAllVisibleRecords: false }).then((res) => {
      if (!cancelled && res.success && res.syncedCount > 0) {
        setCloudNotice(
          `Synced ${res.syncedCount} pending change(s) to Cloud Firestore! सभी बदलाव क्लाउड पर सिंक हो गए हैं।`
        );
      }
    });

    return () => {
      cancelled = true;
    };
  }, [hasFirestoreAdmin, user, pushPendingChangesInternal]);

  useEffect(() => {
    if (!hasFirestoreAdmin || legacyLogoIds.length === 0) return;
    legacyLogoIds.forEach((legacyId) => {
      deleteDoc(doc(db, 'school_logos', legacyId)).catch(() => {});
    });
  }, [hasFirestoreAdmin, legacyLogoIds]);

  const [authErrorInfo, setAuthErrorInfo] = useState<{
    code: string;
    domain?: string;
    message: string;
  } | null>(null);

  const clearAuthErrorInfo = useCallback(() => setAuthErrorInfo(null), []);

  // Admin Auth methods
  const loginWithGoogle = useCallback(async (): Promise<{
    success: boolean;
    error?: string;
    errorCode?: string;
    unauthorizedDomain?: string;
  }> => {
    try {
      setAuthErrorInfo(null);
      await signInWithGoogle();
      setCloudNotice('Signed in with Google successfully. Cloud Auto-Sync is active.');
      return { success: true };
    } catch (err: any) {
      const code = String(err?.code || '');
      const hostname = typeof window !== 'undefined' ? window.location.hostname : '';
      if (code === 'auth/unauthorized-domain') {
        const msg = `Firebase Authentication में यह डोमेन (${hostname}) Authorized Domain के रूप में जुड़ा नहीं है। Firebase Console → Authentication → Settings → Authorized domains में "${hostname}" जोड़ें।`;
        setAuthErrorInfo({ code, domain: hostname, message: msg });
        setCloudNotice(msg);
        return { success: false, error: msg, errorCode: code, unauthorizedDomain: hostname };
      }
      if (code === 'auth/popup-closed-by-user') {
        const msg = 'Google Sign-In popup was closed before completing.';
        setCloudNotice(msg);
        return { success: false, error: msg, errorCode: code };
      }
      const msg = err?.message || 'Google sign in failed.';
      setAuthErrorInfo({ code: code || 'auth/error', message: msg });
      setCloudNotice(msg);
      return { success: false, error: msg, errorCode: code };
    }
  }, []);

  const syncAllToCloud = useCallback(
    async (options?: { includeVisibleRecords?: boolean }) => {
      if (!hasFirestoreAdmin || !user) {
        return {
          success: false,
          syncedCount: 0,
          error:
            'Cloud Sync के लिए पहले "Sign In with Google (moovicreature@gmail.com)" से लॉगिन करें।',
        };
      }
      const res = await pushPendingChangesInternal({
        includeAllVisibleRecords: options?.includeVisibleRecords ?? true,
      });
      if (res.success) {
        setCloudNotice(
          `Synced ${res.syncedCount} record(s) to Cloud Firestore! अब सभी URL, GitHub, AI Studio और App पर एक ही लाइव डेटा दिखेगा।`
        );
      }
      return res;
    },
    [hasFirestoreAdmin, user, pushPendingChangesInternal]
  );

  const refreshFromCloud = useCallback(async () => {
    try {
      const overrideKeys = [
        STAFF_OVERRIDES_KEY,
        ADM_OVERRIDES_KEY,
        REG_MOBILES_OVERRIDES_KEY,
        MARKSHEETS_OVERRIDES_KEY,
        CERTIFICATES_OVERRIDES_KEY,
        OCCASIONS_OVERRIDES_KEY,
        NOTICES_OVERRIDES_KEY,
        HOLIDAYS_OVERRIDES_KEY,
        SYLLABUS_OVERRIDES_KEY,
        EXAMS_OVERRIDES_KEY,
        LEADERSHIP_OVERRIDES_KEY,
        LOGOS_OVERRIDES_KEY,
      ];
      overrideKeys.forEach((k) => writeOverridesMap(k, {}));
      [
        STAFF_DELETED_KEY,
        ADM_DELETED_KEY,
        LEADERSHIP_DELETED_KEY,
        OCCASIONS_DELETED_KEY,
        REG_MOBILES_DELETED_KEY,
      ].forEach((k) => writeStringSet(k, new Set()));
      writeFlag(SETTINGS_PENDING_KEY, false);
      writeFlag(PORTAL_DELETED_PENDING_KEY, false);

      const deletedSnap = await getDocFromServer(doc(db, 'portal_sync', 'deleted_records')).catch(
        () => getDoc(doc(db, 'portal_sync', 'deleted_records'))
      );
      if (deletedSnap.exists()) {
        const raw = deletedSnap.data() as { deletedIds?: unknown };
        const cloudDeleted = Array.isArray(raw?.deletedIds) ? raw.deletedIds.map(String) : [];
        writeStringSet(PORTAL_DELETED_CACHE_KEY, new Set(cloudDeleted));
      } else {
        writeStringSet(PORTAL_DELETED_CACHE_KEY, new Set());
      }

      const settingsSnap = await getDocFromServer(doc(db, 'school_settings', 'main')).catch(() =>
        getDoc(doc(db, 'school_settings', 'main'))
      );
      if (settingsSnap.exists()) {
        const data = settingsSnap.data() as SchoolSettings;
        const resolvedSig =
          data.principalSignatureUrl === REMOVED_ASSET_SENTINEL
            ? REMOVED_ASSET_SENTINEL
            : data.principalSignatureUrl?.trim() || DEFAULT_PRINCIPAL_SIGNATURE_URL;
        const resolvedStamp =
          data.principalStampUrl === REMOVED_ASSET_SENTINEL
            ? REMOVED_ASSET_SENTINEL
            : data.principalStampUrl?.trim() || DEFAULT_PRINCIPAL_STAMP_URL;
        const normalizedSettings: SchoolSettings = normalizeDayShiftTimings({
          ...DEFAULT_SCHOOL_SETTINGS,
          ...data,
          id: settingsSnap.id,
          schoolNameEn: normalizeSchoolNameEn(data.schoolNameEn),
          udiseCode: normalizeUdiseCode(data.udiseCode),
          bsebCode: normalizeBsebCode(data.bsebCode),
          phone: stripRemovedHelpline(data.phone) || DEFAULT_SCHOOL_SETTINGS.phone,
          alternatePhone: stripRemovedHelpline(data.alternatePhone),
          principalName: normalizePrincipalNameValue(data.principalName),
          principalSignatureUrl: resolvedSig,
          principalStampUrl: resolvedStamp,
        });
        setSettings(normalizedSettings);
        saveCachedSettings(normalizedSettings);
      }

      const fetchCol = async (qRef: ReturnType<typeof query>) => {
        try {
          return await getDocsFromServer(qRef);
        } catch {
          return await getDocs(qRef);
        }
      };

      const [staffSnap, noticesSnap, holSnap, sylSnap, examSnap, occSnap, leadSnap, certSnap, msSnap] =
        await Promise.all([
          fetchCol(query(collection(db, 'staff_public'), limit(150))),
          fetchCol(query(collection(db, 'notices'), limit(100))),
          fetchCol(query(collection(db, 'holidays'), limit(120))),
          fetchCol(query(collection(db, 'syllabus'), limit(120))),
          fetchCol(query(collection(db, 'exam_schedules'), limit(100))),
          fetchCol(query(collection(db, 'occasions'), limit(100))),
          fetchCol(query(collection(db, 'leadership'), limit(30))),
          fetchCol(query(collection(db, 'certificates'), limit(150))),
          fetchCol(
            hasFirestoreAdmin
              ? query(collection(db, 'marksheets'), limit(150))
              : query(collection(db, 'marksheets'), where('isPublished', '==', true), limit(150))
          ),
        ]);

      setStaffList(
        mergeStaffCollections(
          DEFAULT_STAFF,
          staffSnap.docs.map((d) => {
            const raw = d.data() as Omit<StaffMember, 'id'> & {
              updatedAt?: { toMillis?: () => number } | null;
            };
            const updatedAtMs =
              typeof raw.updatedAt?.toMillis === 'function' ? raw.updatedAt.toMillis() : 0;
            return {
              member: normalizeStaffRecord({ ...raw, id: d.id }),
              updatedAtMs,
            };
          })
        )
      );
      setNotices(
        mergeGenericCollections(
          DEFAULT_NOTICES,
          noticesSnap.docs.map((d) => ({
            item: { ...(d.data() as Omit<SchoolNotice, 'id'>), id: d.id },
            updatedAtMs: Date.now(),
          })),
          NOTICES_OVERRIDES_KEY
        )
      );
      setHolidays(
        mergeGenericCollections(
          DEFAULT_HOLIDAYS,
          holSnap.docs.map((d) => ({
            item: { ...(d.data() as Omit<HolidayEntry, 'id'>), id: d.id },
            updatedAtMs: Date.now(),
          })),
          HOLIDAYS_OVERRIDES_KEY
        ).sort((a, b) => a.startDate.localeCompare(b.startDate))
      );
      setSyllabusList(
        mergeGenericCollections(
          DEFAULT_SYLLABUS,
          sylSnap.docs.map((d) => ({
            item: { ...(d.data() as Omit<SyllabusEntry, 'id'>), id: d.id },
            updatedAtMs: Date.now(),
          })),
          SYLLABUS_OVERRIDES_KEY
        )
      );
      setExamSchedules(
        mergeGenericCollections(
          DEFAULT_EXAM_SCHEDULES,
          examSnap.docs.map((d) => {
            const raw = d.data() as Omit<ExamSchedule, 'id'>;
            const approvalStatus = resolveApprovalStatus(
              raw.approvalStatus,
              raw.downloadApproved ?? true
            );
            return {
              item: {
                ...raw,
                id: d.id,
                downloadApproved: approvalStatus === 'Approved',
                approvalStatus,
              },
              updatedAtMs: Date.now(),
            };
          }),
          EXAMS_OVERRIDES_KEY
        )
      );
      const nextOcc = mergeGenericCollections(
        DEFAULT_OCCASIONS,
        occSnap.docs.map((d) => ({
          item: { ...(d.data() as Omit<OccasionPhoto, 'id'>), id: d.id },
          updatedAtMs: Date.now(),
        })),
        OCCASIONS_OVERRIDES_KEY
      ).sort((a, b) => b.eventDate.localeCompare(a.eventDate));
      setOccasions(nextOcc);
      saveCachedOccasions(nextOcc);

      const nextLead = mergeGenericCollections(
        DEFAULT_LEADERSHIP,
        leadSnap.docs.map((d) => ({
          item: { ...(d.data() as Omit<LeadershipProfile, 'id'>), id: d.id },
          updatedAtMs: Date.now(),
        })),
        LEADERSHIP_OVERRIDES_KEY
      ).sort((a, b) => a.seniorityRank - b.seniorityRank);
      setLeadershipList(nextLead);
      saveCachedLeadership(nextLead);

      setCertificates(
        mergeGenericCollections(
          DEFAULT_CERTIFICATES.map((c) => ({
            ...c,
            downloadApproved: true,
            approvalStatus: 'Approved' as ApprovalStatus,
          })),
          certSnap.docs.map((d) => {
            const raw = d.data() as Omit<AppreciationCertificate, 'id'>;
            const approvalStatus = resolveApprovalStatus(
              raw.approvalStatus,
              raw.downloadApproved ?? true
            );
            return {
              item: {
                ...raw,
                id: d.id,
                downloadApproved: approvalStatus === 'Approved',
                approvalStatus,
              },
              updatedAtMs: Date.now(),
            };
          }),
          CERTIFICATES_OVERRIDES_KEY
        )
      );

      setMarksheets(
        mergeGenericCollections(
          [
            ...DEFAULT_MARKSHEETS.map((m) => ({
              ...m,
              downloadApproved: m.downloadApproved ?? m.isPublished,
              approvalStatus: resolveApprovalStatus(m.approvalStatus, m.downloadApproved ?? m.isPublished),
            })),
            ...SEEDED_EXTRA_MARKSHEETS,
          ],
          msSnap.docs.map((d) => {
            const raw = d.data() as Omit<MarksheetRecord, 'id'>;
            const approvalStatus = resolveApprovalStatus(
              raw.approvalStatus,
              raw.downloadApproved ?? raw.isPublished
            );
            return {
              item: {
                ...raw,
                id: d.id,
                downloadApproved: approvalStatus === 'Approved',
                approvalStatus,
              },
              updatedAtMs: Date.now(),
            };
          }),
          MARKSHEETS_OVERRIDES_KEY
        )
      );

      if (hasFirestoreAdmin) {
        const [admSnap, mobSnap] = await Promise.all([
          fetchCol(query(collection(db, 'admissions'), limit(200))),
          fetchCol(query(collection(db, 'registered_mobiles'), limit(200))),
        ]);
        setAdmissions(
          mergeAdmissionsCollections(
            [...DEFAULT_ADMISSIONS, ...SEEDED_EXTRA_ADMISSIONS],
            admSnap.docs.map((d) => ({
              record: normalizeAdmissionItem({
                ...(d.data() as Omit<AdmissionRecord, 'id'>),
                id: d.id,
              }),
              updatedAtMs: Date.now(),
            }))
          )
        );
        setRegisteredMobiles(
          mergeRegisteredMobilesCollections(
            DEFAULT_REGISTERED_MOBILES,
            mobSnap.docs.map((d) => ({
              entry: { ...(d.data() as Omit<RegisteredMobileUser, 'id'>), id: d.id },
              updatedAtMs: Date.now(),
            }))
          )
        );
      }

      setLastCloudSyncAt(Date.now());
      recalculatePendingCount();
      setCloudNotice('Latest live data pulled directly from Cloud Firestore! क्लाउड से ताज़ा डेटा अपडेट हो गया।');
      return { success: true };
    } catch (err: any) {
      const msg = err?.message || 'Unable to pull latest data from Cloud.';
      setCloudNotice(msg);
      return { success: false, error: msg };
    }
  }, [hasFirestoreAdmin, recalculatePendingCount]);

  const exportPortalSnapshot = useCallback(() => {
    const payload = {
      version: 1,
      exportedAt: new Date().toISOString(),
      origin: typeof window !== 'undefined' ? window.location.origin : '',
      settings: settingsRef.current,
      staffList: staffListRef.current,
      leadershipList: leadershipRef.current,
      admissions: admissionsRef.current,
      occasions: occasionsRef.current,
      notices: noticesRef.current,
      holidays: holidaysRef.current,
      syllabusList: syllabusRef.current,
      examSchedules: examsRef.current,
      marksheets: marksheetsRef.current,
      certificates: certificatesRef.current,
      registeredMobiles: registeredMobilesRef.current,
      schoolLogos: logosRef.current,
      deletedIds: Array.from(getAllLocalDeletedIds()),
    };
    return JSON.stringify(payload, null, 2);
  }, []);

  const importAndSyncPortalSnapshot = useCallback(
    async (rawJson: string) => {
      if (!isAdmin) {
        return { success: false, error: 'Admin permission required.' };
      }
      try {
        const parsed = JSON.parse(rawJson);
        if (!parsed || typeof parsed !== 'object') {
          return { success: false, error: 'Invalid backup JSON format.' };
        }
        const nowMs = Date.now();

        const importedDeleted = Array.isArray(parsed.deletedIds)
          ? parsed.deletedIds.map(String)
          : [];
        const delSet = new Set<string>(importedDeleted);

        // Remove any explicitly present IDs from deletion registry
        const presentIds: string[] = [];
        const collectIds = (arr: any) => {
          if (Array.isArray(arr)) {
            arr.forEach((x) => {
              if (x && typeof x.id === 'string') {
                presentIds.push(x.id);
                delSet.delete(x.id);
              }
            });
          }
        };
        [
          parsed.staffList,
          parsed.leadershipList,
          parsed.admissions,
          parsed.occasions,
          parsed.notices,
          parsed.holidays,
          parsed.syllabusList,
          parsed.examSchedules,
          parsed.marksheets,
          parsed.certificates,
          parsed.registeredMobiles,
          parsed.schoolLogos,
        ].forEach(collectIds);

        writeStringSet(PORTAL_DELETED_CACHE_KEY, delSet);
        writeFlag(PORTAL_DELETED_PENDING_KEY, true);

        if (parsed.settings && typeof parsed.settings === 'object') {
          const normS = normalizeDayShiftTimings({
            ...DEFAULT_SCHOOL_SETTINGS,
            ...(parsed.settings as SchoolSettings),
          });
          setSettings(normS);
          saveCachedSettings(normS);
          writeFlag(SETTINGS_PENDING_KEY, true);
          writeNumber(SETTINGS_UPDATED_AT_KEY, nowMs);
        }

        const stageCollection = <T extends { id: string }>(
          arr: unknown,
          overrideKey: string,
          setter: (list: T[]) => void,
          norm?: (x: T) => T
        ) => {
          if (!Array.isArray(arr)) return;
          const items = (arr as T[])
            .filter((x) => x && typeof x.id === 'string')
            .map((x) => (norm ? norm(x) : x));
          setter(items);
          items.forEach((it) => saveOverrideRecord(overrideKey, it.id, it, true, nowMs));
        };

        stageCollection<StaffMember>(
          parsed.staffList,
          STAFF_OVERRIDES_KEY,
          setStaffList,
          normalizeStaffRecord
        );
        stageCollection<LeadershipProfile>(
          parsed.leadershipList,
          LEADERSHIP_OVERRIDES_KEY,
          (list) => setLeadershipList([...list].sort((a, b) => a.seniorityRank - b.seniorityRank))
        );
        stageCollection<AdmissionRecord>(
          parsed.admissions,
          ADM_OVERRIDES_KEY,
          setAdmissions,
          normalizeAdmissionItem
        );
        stageCollection<OccasionPhoto>(parsed.occasions, OCCASIONS_OVERRIDES_KEY, setOccasions);
        stageCollection<SchoolNotice>(parsed.notices, NOTICES_OVERRIDES_KEY, setNotices);
        stageCollection<HolidayEntry>(parsed.holidays, HOLIDAYS_OVERRIDES_KEY, setHolidays);
        stageCollection<SyllabusEntry>(parsed.syllabusList, SYLLABUS_OVERRIDES_KEY, setSyllabusList);
        stageCollection<ExamSchedule>(parsed.examSchedules, EXAMS_OVERRIDES_KEY, setExamSchedules);
        stageCollection<MarksheetRecord>(
          parsed.marksheets,
          MARKSHEETS_OVERRIDES_KEY,
          setMarksheets
        );
        stageCollection<AppreciationCertificate>(
          parsed.certificates,
          CERTIFICATES_OVERRIDES_KEY,
          setCertificates
        );
        stageCollection<RegisteredMobileUser>(
          parsed.registeredMobiles,
          REG_MOBILES_OVERRIDES_KEY,
          setRegisteredMobiles
        );
        stageCollection<SchoolLogoEntry>(parsed.schoolLogos, LOGOS_OVERRIDES_KEY, setSchoolLogos);

        recalculatePendingCount();

        if (hasFirestoreAdmin && user) {
          const res = await pushPendingChangesInternal({ includeAllVisibleRecords: true });
          setCloudNotice(
            `Imported ${presentIds.length} records & synced ${res.syncedCount} changes to Cloud Firestore!`
          );
          return { success: true, syncedToCloud: true, count: presentIds.length };
        }

        setCloudNotice(
          `Imported ${presentIds.length} records locally. Sign in with Google Admin to push to all URLs.`
        );
        return { success: true, syncedToCloud: false, count: presentIds.length };
      } catch (err: any) {
        return { success: false, error: err?.message || 'Failed to parse backup JSON.' };
      }
    },
    [isAdmin, hasFirestoreAdmin, user, pushPendingChangesInternal, recalculatePendingCount]
  );

  const claimAdminCredentials = useCallback(async (userId: string, password: string) => {
    const res = await claimFirstRunAdmin(userId, password);
    if (res.success && res.userId) {
      setAdminSessionId(res.userId);
      setCloudNotice(`Admin Control Activated for ID ${res.userId}. Full website access unlocked.`);
    }
    return res;
  }, []);

  const loginWithAdminCredentials = useCallback(async (userId: string, password: string) => {
    const res = await loginAdminWithCredentials(userId, password);
    if (res.success && res.userId) {
      setAdminSessionId(res.userId);
      setCloudNotice(`Admin logged in (${res.userId}). Full edit, delete & approval controls active.`);
    }
    return res;
  }, []);

  const resetAdminCredentials = useCallback(
    async (newUserId: string, newPassword: string) => {
      if (!isAdmin) {
        return { success: false, error: 'Admin permission required.' };
      }
      const res = await resetAdminCredentialsOnServer(newUserId, newPassword);
      if (res.success && res.userId) {
        setAdminSessionId(res.userId);
        setCloudNotice(`Admin User ID & Password reset successfully (New ID: ${res.userId}).`);
      }
      return res;
    },
    [isAdmin]
  );

  const logout = useCallback(async () => {
    clearAdminBearerToken();
    setAdminSessionId(null);
    if (user) {
      await signOutUser();
    }
    setCloudNotice('Signed out from Admin Control.');
  }, [user]);

  // Staff Login / First-Time Password / Logout
  const loginStaff = useCallback(
    async (identifier: string, password: string) => {
      const res = await loginStaffWithCredentials(identifier, password, staffList);
      if (res.success && res.staff) {
        setLoggedInStaffId(res.staff.staffId);
        const roleLabel =
          res.staff.isClassTeacher && res.staff.assignedClass
            ? `Class Teacher (${res.staff.assignedClass})`
            : 'Registered Staff';
        setCloudNotice(`Welcome ${res.staff.name} — Signed in as ${roleLabel}.`);
      }
      return res;
    },
    [staffList]
  );

  const claimStaffFirstTimePassword = useCallback(
    async (staffCode: string, mobile: string, password: string) => {
      const res = await claimStaffPassword(staffCode, mobile, password, staffList);
      if (res.success && res.staff) {
        setLoggedInStaffId(res.staff.staffId);
        setCloudNotice(`Staff portal password activated for ${res.staff.name}.`);
      }
      return res;
    },
    [staffList]
  );

  const logoutStaff = useCallback(() => {
    clearStaffBearerToken();
    setLoggedInStaffId(null);
    setCloudNotice('Signed out from Staff Portal.');
  }, []);

  // Helper: check if a 10-digit mobile is still active on any OTHER approved record
  const isMobileUsedElsewhere = useCallback(
    (
      digits: string,
      opts: {
        excludeStaffId?: string;
        excludeAdmId?: string;
        excludeMobId?: string;
        staffSnapshot?: StaffMember[];
        admSnapshot?: AdmissionRecord[];
        mobSnapshot?: RegisteredMobileUser[];
      }
    ): boolean => {
      if (digits.length !== 10) return false;
      const stList = opts.staffSnapshot ?? staffList;
      const admList = opts.admSnapshot ?? admissions;
      const mobList = opts.mobSnapshot ?? registeredMobiles;

      if (
        stList.some((s) => {
          if (opts.excludeStaffId && s.id === opts.excludeStaffId) return false;
          const st = resolveApprovalStatus(s.approvalStatus, s.downloadApproved ?? true);
          return (
            st === 'Approved' &&
            (normalizeMobileDigits(s.mobileForIdCard) === digits ||
              normalizeMobileDigits(s.alternateMobile) === digits)
          );
        })
      ) {
        return true;
      }

      if (
        admList.some((a) => {
          if (opts.excludeAdmId && a.id === opts.excludeAdmId) return false;
          const st = resolveApprovalStatus(a.approvalStatus || a.status, a.downloadApproved ?? a.status === 'Approved');
          return (
            st === 'Approved' &&
            (normalizeMobileDigits(a.phone) === digits ||
              normalizeMobileDigits(a.alternatePhone) === digits)
          );
        })
      ) {
        return true;
      }

      if (
        mobList.some((m) => {
          if (opts.excludeMobId && m.id === opts.excludeMobId) return false;
          return (
            m.isActive &&
            (normalizeMobileDigits(m.mobile) === digits ||
              normalizeMobileDigits(m.alternateMobile) === digits)
          );
        })
      ) {
        return true;
      }

      if (
        certificates.some((c) => {
          const st = resolveApprovalStatus(c.approvalStatus, c.downloadApproved ?? true);
          return (
            st === 'Approved' &&
            (normalizeMobileDigits(c.mobile) === digits ||
              normalizeMobileDigits(c.alternateMobile) === digits)
          );
        })
      ) {
        return true;
      }

      if (
        marksheets.some((m) => {
          const st = resolveApprovalStatus(m.approvalStatus, m.downloadApproved ?? m.isPublished);
          return (
            st === 'Approved' &&
            (normalizeMobileDigits(m.mobile) === digits ||
              normalizeMobileDigits(m.alternateMobile) === digits)
          );
        })
      ) {
        return true;
      }

      return false;
    },
    [staffList, admissions, registeredMobiles, certificates, marksheets]
  );

  // Sync Registered Mobile Directory & Replaced-Number Blocklist whenever a Staff or Student mobile/status changes
  const syncEntityMobileDirectory = useCallback(
    async (params: {
      entityType: 'staff' | 'student';
      entityId: string;
      refCode: string;
      fullName: string;
      role: RegisteredMobileUser['role'];
      email?: string;
      prevPrimary: string;
      prevAlt: string;
      nextPrimary: string;
      nextAlt: string;
      isApproved: boolean;
      deleted?: boolean;
      nextStaffList?: StaffMember[];
      nextAdmissions?: AdmissionRecord[];
    }) => {
      const prevNums = Array.from(
        new Set(
          [normalizeMobileDigits(params.prevPrimary), normalizeMobileDigits(params.prevAlt)].filter(
            (d) => d.length === 10
          )
        )
      );
      const nextNums = params.deleted
        ? []
        : Array.from(
            new Set(
              [normalizeMobileDigits(params.nextPrimary), normalizeMobileDigits(params.nextAlt)].filter(
                (d) => d.length === 10
              )
            )
          );

      const targetId = `mob-${params.entityType}-${params.entityId}`;
      const refLower = params.refCode.trim().toLowerCase();
      const seededMobId =
        params.entityId === 'adm-1'
          ? 'mob-student-demo'
          : params.entityId === 'staff-1' || params.entityId === 'staff-1797426061360-9qe79'
          ? 'mob-office'
          : '';

      const matchesPersonMob = (m: RegisteredMobileUser): boolean => {
        if (m.id === targetId) return true;
        if (seededMobId && m.id === seededMobId) return true;
        if (refLower && (m.referenceCode || '').trim().toLowerCase() === refLower) return true;
        const mDig = normalizeMobileDigits(m.mobile);
        return prevNums.includes(mDig) && m.fullName.toLowerCase().includes(params.fullName.trim().toLowerCase().split(' ')[0] || '__');
      };

      const matchedIds = registeredMobiles.filter(matchesPersonMob).map((m) => m.id);
      const excludeMobId = matchedIds[0] || targetId;

      const updatedMobilesList = (() => {
        if (params.deleted) {
          return registeredMobiles.filter((m) => !matchedIds.includes(m.id));
        }
        const primaryDigits = normalizeMobileDigits(params.nextPrimary);
        const altDigits = normalizeMobileDigits(params.nextAlt);
        if (primaryDigits.length !== 10) {
          return registeredMobiles.map((m) =>
            matchedIds.includes(m.id) ? { ...m, isActive: false } : m
          );
        }
        const updatedEntry: RegisteredMobileUser = {
          id: matchedIds[0] || targetId,
          fullName: params.fullName,
          mobile: primaryDigits,
          alternateMobile: altDigits,
          email: (params.email || '').trim(),
          role: params.role,
          referenceCode: params.refCode,
          isActive: params.isApproved,
        };
        if (matchedIds.length > 0) {
          let replacedFirst = false;
          return registeredMobiles
            .filter((m) => {
              if (!matchedIds.includes(m.id)) return true;
              if (!replacedFirst) {
                replacedFirst = true;
                return true;
              }
              return false;
            })
            .map((m) => (m.id === updatedEntry.id ? updatedEntry : m));
        }
        if (params.isApproved) {
          return [updatedEntry, ...registeredMobiles];
        }
        return registeredMobiles;
      })();

      setRegisteredMobiles(updatedMobilesList);

      const nowMs = Date.now();
      if (params.deleted) {
        const delMobSet = readStringSet(REG_MOBILES_DELETED_KEY);
        matchedIds.forEach((mid) => {
          delMobSet.add(mid);
          removeOverrideRecord(REG_MOBILES_OVERRIDES_KEY, mid);
          if (hasFirestoreAdmin) {
            deleteDoc(doc(db, 'registered_mobiles', mid)).catch(() => {});
          }
        });
        writeStringSet(REG_MOBILES_DELETED_KEY, delMobSet);
      } else {
        const updatedEntry = updatedMobilesList.find((m) => m.id === (matchedIds[0] || targetId));
        if (updatedEntry) {
          saveOverrideRecord(REG_MOBILES_OVERRIDES_KEY, updatedEntry.id, updatedEntry, !hasFirestoreAdmin, nowMs);
          if (hasFirestoreAdmin && user) {
            setDoc(doc(db, 'registered_mobiles', updatedEntry.id), {
              fullName: updatedEntry.fullName.slice(0, 100),
              mobile: updatedEntry.mobile.slice(0, 20),
              alternateMobile: (updatedEntry.alternateMobile || '').slice(0, 20),
              email: (updatedEntry.email || '').slice(0, 120),
              role: updatedEntry.role,
              referenceCode: (updatedEntry.referenceCode || '').slice(0, 40),
              isActive: Boolean(updatedEntry.isActive),
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
              createdBy: user.uid,
            })
              .then(() => saveOverrideRecord(REG_MOBILES_OVERRIDES_KEY, updatedEntry.id, updatedEntry, false, nowMs))
              .catch(() => {});
          }
        }
      }

      const replacedSet = readStringSet(REPLACED_MOBILES_KEY);
      if (params.isApproved && !params.deleted) {
        nextNums.forEach((n) => replacedSet.delete(n));
      } else {
        nextNums.forEach((n) => {
          if (
            !isMobileUsedElsewhere(n, {
              excludeStaffId: params.entityType === 'staff' ? params.entityId : undefined,
              excludeAdmId: params.entityType === 'student' ? params.entityId : undefined,
              excludeMobId,
              staffSnapshot: params.nextStaffList,
              admSnapshot: params.nextAdmissions,
              mobSnapshot: updatedMobilesList,
            })
          ) {
            replacedSet.add(n);
          }
        });
      }

      const removedNums = prevNums.filter((n) => !nextNums.includes(n));
      for (const oldNum of removedNums) {
        if (
          !isMobileUsedElsewhere(oldNum, {
            excludeStaffId: params.entityType === 'staff' ? params.entityId : undefined,
            excludeAdmId: params.entityType === 'student' ? params.entityId : undefined,
            excludeMobId,
            staffSnapshot: params.nextStaffList,
            admSnapshot: params.nextAdmissions,
            mobSnapshot: updatedMobilesList,
          })
        ) {
          replacedSet.add(oldNum);
        }
      }
      writeStringSet(REPLACED_MOBILES_KEY, replacedSet);

      if (verifiedDownloadUser) {
        const curVerified = normalizeMobileDigits(verifiedDownloadUser.mobile);
        if (
          removedNums.includes(curVerified) ||
          ((params.deleted || !params.isApproved) && prevNums.includes(curVerified))
        ) {
          setVerifiedDownloadUser(null);
        }
      }

      syncMobileChangesToServer({
        id: targetId,
        fullName: params.fullName,
        role: params.role,
        isActive: params.isApproved && !params.deleted,
        prevMobiles: prevNums,
        nextMobiles: nextNums,
      }).catch(() => {});

      const affectedNums = Array.from(new Set([...prevNums, ...nextNums]));
      if (params.deleted && matchedIds.length > 0) {
        recordDeletedIds(matchedIds).catch(() => {});
      }
      if (hasFirestoreAdmin && user && affectedNums.length > 0) {
        syncMobilePassesForNumbers(affectedNums, {
          staffSnapshot: params.nextStaffList,
          admSnapshot: params.nextAdmissions,
          mobSnapshot: updatedMobilesList,
        }).catch(() => {});
      }
    },
    [
      registeredMobiles,
      hasFirestoreAdmin,
      user,
      isMobileUsedElsewhere,
      verifiedDownloadUser,
      recordDeletedIds,
      syncMobilePassesForNumbers,
    ]
  );

  // Registered Mobile Verification for Downloads (checks live records, SHA-256 cloud mobile passes & blocklist)
  const verifyMobileForDownload = useCallback(
    async (
      mobileInput: string
    ): Promise<{
      verified: boolean;
      user?: { fullName: string; mobile: string; role: string };
      error?: string;
    }> => {
      const mobile = normalizeMobileDigits(mobileInput) || normalizeMobileNumber(mobileInput);
      if (mobile.length !== 10) {
        return { verified: false, error: 'Please enter a valid 10-digit registered mobile number.' };
      }

      const inAdmissions = admissions.find(
        (a) =>
          (a.status === 'Approved' || a.downloadApproved) &&
          (normalizeMobileDigits(a.phone) === mobile ||
            (a.alternatePhone && normalizeMobileDigits(a.alternatePhone) === mobile))
      );
      if (inAdmissions) {
        const verifiedObj = {
          fullName: inAdmissions.studentName,
          mobile,
          role: 'Student / Parent',
        };
        setVerifiedDownloadUser(verifiedObj);
        return { verified: true, user: verifiedObj };
      }

      const inStaff = staffList.find(
        (s) =>
          s.approvalStatus !== 'Rejected' &&
          (s.approvalStatus === 'Approved' || s.downloadApproved) &&
          (normalizeMobileDigits(s.mobileForIdCard) === mobile ||
            (s.alternateMobile && normalizeMobileDigits(s.alternateMobile) === mobile))
      );
      if (inStaff) {
        const verifiedObj = {
          fullName: inStaff.name,
          mobile,
          role: inStaff.designation,
        };
        setVerifiedDownloadUser(verifiedObj);
        return { verified: true, user: verifiedObj };
      }

      const inCertificates = certificates.find((c) => {
        const st = resolveApprovalStatus(c.approvalStatus, c.downloadApproved ?? false);
        return (
          st === 'Approved' &&
          (normalizeMobileDigits(c.mobile) === mobile ||
            (c.alternateMobile && normalizeMobileDigits(c.alternateMobile) === mobile))
        );
      });
      if (inCertificates) {
        const verifiedObj = {
          fullName: inCertificates.recipientName,
          mobile,
          role: inCertificates.recipientRole,
        };
        setVerifiedDownloadUser(verifiedObj);
        return { verified: true, user: verifiedObj };
      }

      const inMarksheets = marksheets.find((m) => {
        const st = resolveApprovalStatus(m.approvalStatus, m.downloadApproved ?? m.isPublished);
        return (
          st === 'Approved' &&
          (normalizeMobileDigits(m.mobile) === mobile ||
            (m.alternateMobile && normalizeMobileDigits(m.alternateMobile) === mobile))
        );
      });
      if (inMarksheets) {
        const verifiedObj = {
          fullName: inMarksheets.studentName,
          mobile,
          role: 'Student',
        };
        setVerifiedDownloadUser(verifiedObj);
        return { verified: true, user: verifiedObj };
      }

      const inRegistry = registeredMobiles.find(
        (m) =>
          normalizeMobileDigits(m.mobile) === mobile ||
          (m.alternateMobile && normalizeMobileDigits(m.alternateMobile) === mobile)
      );
      if (inRegistry) {
        if (!inRegistry.isActive) {
          return {
            verified: false,
            error:
              'यह मोबाइल नंबर अब निष्क्रिय या बदल दिया गया है। कृपया नया रजिस्टर्ड मोबाइल नंबर दर्ज करें।',
          };
        }
        const verifiedObj = {
          fullName: inRegistry.fullName,
          mobile,
          role: inRegistry.role,
        };
        setVerifiedDownloadUser(verifiedObj);
        return { verified: true, user: verifiedObj };
      }

      // Check Firestore SHA-256 mobile pass lookup (works across ais-dev, ais-pre & PWA without PII listing)
      try {
        const passKey = await sha256MobilePassId(mobile);
        const passSnap = await getDoc(doc(db, 'mobile_passes', passKey));
        if (passSnap.exists()) {
          const passData = passSnap.data() as {
            isActive?: boolean;
            fullName?: string;
            role?: string;
            approvedAdmissions?: Array<AdmissionRecord>;
          };
          if (passData.isActive === false) {
            return {
              verified: false,
              error:
                'यह मोबाइल नंबर अब निष्क्रिय या बदल दिया गया है। कृपया नया रजिस्टर्ड मोबाइल नंबर दर्ज करें।',
            };
          }
          if (passData.isActive) {
            if (Array.isArray(passData.approvedAdmissions) && passData.approvedAdmissions.length > 0) {
              const cloudAdmissions = passData.approvedAdmissions.map((a) =>
                normalizeAdmissionItem(a)
              );
              setAdmissions((prev) => {
                const map = new Map(prev.map((item) => [item.id, item]));
                cloudAdmissions.forEach((item) => map.set(item.id, item));
                return Array.from(map.values());
              });
            }
            const verifiedObj = {
              fullName: passData.fullName || 'School Portal User',
              mobile,
              role: passData.role || 'Student',
            };
            setVerifiedDownloadUser(verifiedObj);
            return { verified: true, user: verifiedObj };
          }
        }
      } catch {
        // Continue to local blocklist & server fallback
      }

      // Check local replaced/deactivated blocklist before consulting server fallback
      const replacedSet = readStringSet(REPLACED_MOBILES_KEY);
      if (replacedSet.has(mobile)) {
        return {
          verified: false,
          error:
            'यह पुराना मोबाइल नंबर बदल दिया गया है या हटा दिया गया है। कृपया नया रजिस्टर्ड मोबाइल नंबर दर्ज करें।',
        };
      }

      try {
        const res = await fetch('/api/download/verify', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ mobile }),
        });
        const ctype = res.headers.get('content-type') || '';
        if (res.ok && ctype.includes('application/json')) {
          const data = await res.json();
          if (data?.verified && data.user) {
            setVerifiedDownloadUser(data.user);
            return { verified: true, user: data.user };
          }
        }
      } catch {
        // Fallback already checked above
      }

      return {
        verified: false,
        error:
          'यह मोबाइल नंबर रजिस्टर्ड नहीं है या अभी Admin Approval लंबित है। कृपया Admin के अप्रूवल के बाद पुनः प्रयास करें।',
      };
    },
    [registeredMobiles, admissions, staffList, certificates, marksheets]
  );

  const clearVerifiedDownloadUser = useCallback(() => {
    setVerifiedDownloadUser(null);
  }, []);

  // Registered Mobile CRUD (Admin)
  const saveRegisteredMobile = useCallback(
    async (entry: Omit<RegisteredMobileUser, 'id'> & { id?: string }) => {
      if (!isAdmin) return;
      const cleanMobile = normalizeMobileNumber(entry.mobile);
      const cleanAlt = entry.alternateMobile ? normalizeMobileNumber(entry.alternateMobile) : '';
      const cleanEmail = (entry.email || '').trim();
      const id = entry.id || makeId('mob');
      const existing = registeredMobiles.find((m) => m.id === id);
      const full: RegisteredMobileUser = {
        ...entry,
        id,
        mobile: cleanMobile,
        alternateMobile: cleanAlt,
        email: cleanEmail,
      };
      const nextList = existing
        ? registeredMobiles.map((m) => (m.id === id ? full : m))
        : [full, ...registeredMobiles];
      setRegisteredMobiles(nextList);

      const nowMs = Date.now();
      const delSet = readStringSet(REG_MOBILES_DELETED_KEY);
      delSet.delete(id);
      writeStringSet(REG_MOBILES_DELETED_KEY, delSet);
      saveOverrideRecord(REG_MOBILES_OVERRIDES_KEY, id, full, !hasFirestoreAdmin, nowMs);

      const prevNums = existing
        ? [normalizeMobileDigits(existing.mobile), normalizeMobileDigits(existing.alternateMobile)].filter((d) => d.length === 10)
        : [];
      const nextNums = [normalizeMobileDigits(cleanMobile), normalizeMobileDigits(cleanAlt)].filter((d) => d.length === 10);
      const replacedSet = readStringSet(REPLACED_MOBILES_KEY);
      if (full.isActive) {
        nextNums.forEach((n) => replacedSet.delete(n));
      }
      prevNums
        .filter((n) => !nextNums.includes(n) || !full.isActive)
        .forEach((n) => {
          if (!isMobileUsedElsewhere(n, { excludeMobId: id, mobSnapshot: nextList })) {
            replacedSet.add(n);
          }
        });
      writeStringSet(REPLACED_MOBILES_KEY, replacedSet);

      syncMobileChangesToServer({
        id,
        fullName: full.fullName,
        role: full.role,
        isActive: Boolean(full.isActive),
        prevMobiles: prevNums,
        nextMobiles: nextNums,
      }).catch(() => {});

      const token = getAdminBearerToken();
      if (token) {
        fetch('/api/admin/registered-mobiles', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify(full),
        }).catch(() => {});
      }

      if (hasFirestoreAdmin && user) {
        try {
          await setDoc(doc(db, 'registered_mobiles', id), {
            fullName: full.fullName.slice(0, 100),
            mobile: cleanMobile.slice(0, 20),
            alternateMobile: cleanAlt.slice(0, 20),
            email: cleanEmail.slice(0, 120),
            role: full.role,
            referenceCode: (full.referenceCode || '').slice(0, 40),
            isActive: Boolean(full.isActive),
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
            createdBy: user.uid,
          });
          saveOverrideRecord(REG_MOBILES_OVERRIDES_KEY, id, full, false, nowMs);
          await syncMobilePassesForNumbers([...prevNums, ...nextNums], { mobSnapshot: nextList });
        } catch (err) {
          console.warn(`Firestore write note (registered_mobiles/${id}):`, err);
        }
      }
      recalculatePendingCount();
      setCloudNotice(`Registered mobile ${cleanMobile} saved.`);
      return full;
    },
    [
      isAdmin,
      hasFirestoreAdmin,
      user,
      registeredMobiles,
      isMobileUsedElsewhere,
      syncMobilePassesForNumbers,
      recalculatePendingCount,
    ]
  );

  const deleteRegisteredMobile = useCallback(
    async (id: string, mobile?: string) => {
      if (!isAdmin) return;
      const existing = registeredMobiles.find((m) => m.id === id);
      const nextList = registeredMobiles.filter((m) => m.id !== id);
      setRegisteredMobiles(nextList);

      const delSet = readStringSet(REG_MOBILES_DELETED_KEY);
      delSet.add(id);
      writeStringSet(REG_MOBILES_DELETED_KEY, delSet);
      removeOverrideRecord(REG_MOBILES_OVERRIDES_KEY, id);
      await recordDeletedIds([id]);

      const removedDigits = Array.from(
        new Set(
          [
            normalizeMobileDigits(mobile),
            normalizeMobileDigits(existing?.mobile),
            normalizeMobileDigits(existing?.alternateMobile),
          ].filter((d) => d.length === 10)
        )
      );
      const replacedSet = readStringSet(REPLACED_MOBILES_KEY);
      removedDigits.forEach((d) => {
        if (!isMobileUsedElsewhere(d, { excludeMobId: id, mobSnapshot: nextList })) {
          replacedSet.add(d);
        }
      });
      writeStringSet(REPLACED_MOBILES_KEY, replacedSet);

      if (verifiedDownloadUser && removedDigits.includes(normalizeMobileDigits(verifiedDownloadUser.mobile))) {
        setVerifiedDownloadUser(null);
      }

      const token = getAdminBearerToken();
      if (token && (mobile || existing?.mobile)) {
        const targetMob = normalizeMobileNumber(mobile || existing?.mobile || '');
        if (targetMob) {
          fetch(`/api/admin/registered-mobiles/${targetMob}`, {
            method: 'DELETE',
            headers: { Authorization: `Bearer ${token}` },
          }).catch(() => {});
        }
      }
      if (hasFirestoreAdmin) {
        try {
          await deleteDoc(doc(db, 'registered_mobiles', id));
        } catch {
          // ignore local-only default
        }
        await syncMobilePassesForNumbers(removedDigits, { mobSnapshot: nextList });
      }
      recalculatePendingCount();
      setCloudNotice('Registered mobile removed.');
    },
    [
      isAdmin,
      hasFirestoreAdmin,
      registeredMobiles,
      isMobileUsedElsewhere,
      verifiedDownloadUser,
      recordDeletedIds,
      syncMobilePassesForNumbers,
      recalculatePendingCount,
    ]
  );

  // Staff CRUD + 3-State Approval + Class Teacher Assignment + Login Password
  const registerStaffMember = useCallback(
    async (member: Omit<StaffMember, 'id' | 'isActive'>, options?: SaveApprovalOptions) => {
      const id = makeId('staff');
      const cleanDoj = formatAnyDateToDdMmYyyy(member.dateOfJoining, member.joiningYear || '2026');
      const derivedYear = extractYearFromDdMmYyyy(cleanDoj, member.joiningYear || '2026');
      const cleanMobile = (member.mobileForIdCard || '').trim();
      const cleanAlt = (member.alternateMobile || '').trim();
      const cleanPran = (member.pranNumber || '').trim();
      const cleanEmail = (member.email || '').trim();
      const assignedCls = (member.assignedClass || '').trim();
      const isCt = Boolean(assignedCls);

      const forcePending = Boolean(options?.forcePending);
      const nextStatus: ApprovalStatus = forcePending
        ? 'Pending'
        : isAdmin
        ? resolveApprovalStatus(member.approvalStatus, member.downloadApproved ?? true)
        : 'Pending';
      const approvedBool = nextStatus === 'Approved';

      const cleanTeacherType = ((member.teacherType || 'District').trim() || 'District').slice(0, 60);
      const cleanBloodGroup = (member.bloodGroup || '').trim().slice(0, 10);

      const newMember: StaffMember = normalizeStaffRecord({
        ...member,
        id,
        teacherType: cleanTeacherType,
        bloodGroup: cleanBloodGroup,
        dateOfJoining: cleanDoj,
        joiningYear: derivedYear,
        dob: (member.dob || '').trim().slice(0, 30),
        pranNumber: cleanPran,
        mobileForIdCard: cleanMobile,
        alternateMobile: cleanAlt,
        email: cleanEmail,
        isActive: !forcePending || isAdmin ? true : false,
        downloadApproved: approvedBool,
        approvalStatus: nextStatus,
        isClassTeacher: isCt,
        assignedClass: assignedCls,
        order: staffList.length + 1,
      });
      const nextStaffList = [...staffList, newMember];
      setStaffList(nextStaffList);

      const nowMs = Date.now();
      const deletedStaff = readStringSet(STAFF_DELETED_KEY);
      deletedStaff.delete(id);
      writeStringSet(STAFF_DELETED_KEY, deletedStaff);
      saveOverrideRecord(STAFF_OVERRIDES_KEY, id, newMember, !hasFirestoreAdmin, nowMs);

      if (isAdmin && !forcePending) {
        syncStaffProfileToServer(newMember, [], nowMs).catch(() => {});
        syncEntityMobileDirectory({
          entityType: 'staff',
          entityId: id,
          refCode: newMember.staffCode,
          fullName: newMember.name,
          role: isPrincipalStaffRole(newMember) ? 'Principal' : 'Teacher',
          email: newMember.email,
          prevPrimary: '',
          prevAlt: '',
          nextPrimary: newMember.mobileForIdCard || '',
          nextAlt: newMember.alternateMobile || '',
          isApproved: approvedBool,
          nextStaffList,
        }).catch(() => {});
      }

      const cloudApproved = hasFirestoreAdmin && !forcePending ? approvedBool : false;
      const cloudStatus: ApprovalStatus = cloudApproved ? 'Approved' : 'Pending';
      const cloudIsActive = hasFirestoreAdmin && !forcePending;
      const creatorId = user?.emailVerified ? user.uid : 'public-portal';

      saveOverrideRecord(STAFF_OVERRIDES_KEY, id, newMember, true, nowMs);

      let savedToCloud = false;
      if (hasFirestoreAdmin || cloudStatus === 'Pending') {
        try {
          const fsFields = buildStaffFirestoreFields({
            ...newMember,
            isActive: cloudIsActive,
            downloadApproved: cloudApproved,
            approvalStatus: cloudStatus,
          });
          await setDoc(doc(db, 'staff_public', id), {
            ...fsFields,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
            createdBy: creatorId,
          });
          savedToCloud = true;
          saveOverrideRecord(STAFF_OVERRIDES_KEY, id, newMember, !hasFirestoreAdmin && approvedBool, nowMs);
          if (hasFirestoreAdmin && cloudApproved) {
            syncMobilePassesForNumbers([newMember.mobileForIdCard || '', newMember.alternateMobile || ''], {
              staffSnapshot: nextStaffList,
            }).catch(() => {});
          }
          setCloudNotice(
            cloudApproved
              ? 'Staff member saved & synced to Cloud.'
              : 'Staff I-Card form submitted & synced to Cloud — Pending for Admin Approval.'
          );
        } catch (err) {
          console.warn(`Firestore create note (staff_public/${id}):`, err);
          setCloudNotice('Staff I-Card form submitted & saved — Pending for Admin Approval.');
        }
      } else {
        setCloudNotice(
          approvedBool
            ? 'Staff member saved locally (Google Sign-In se Cloud Auto-Sync hoga).'
            : 'Staff I-Card form saved locally.'
        );
      }
      recalculatePendingCount();
      return { savedToCloud, member: newMember };
    },
    [
      user,
      isAdmin,
      hasFirestoreAdmin,
      staffList,
      syncEntityMobileDirectory,
      syncMobilePassesForNumbers,
      recalculatePendingCount,
    ]
  );

  const submitStaffCardRequest = useCallback(
    async (card: StaffCardRequestInput) => {
      const cleanDoj = formatAnyDateToDdMmYyyy(card.dateOfJoining, card.joiningYear || '2026');
      const derivedYear = extractYearFromDdMmYyyy(cleanDoj, card.joiningYear || '2026');
      return registerStaffMember(
        {
          staffCode: card.staffCode.trim() || `UMVG-STF-${Math.floor(100 + Math.random() * 900)}`,
          name: card.name.trim(),
          nameHi: (card.nameHi || '').trim(),
          designation: card.designation.trim() || 'Assistant Teacher',
          subject: card.subject.trim() || 'General',
          teacherType: ((card.teacherType || 'District').trim() || 'District').slice(0, 60),
          dateOfJoining: cleanDoj,
          joiningYear: derivedYear,
          dob: (card.dob || '').trim().slice(0, 30),
          pranNumber: card.pranNumber.trim(),
          mobileForIdCard: card.mobile.trim(),
          alternateMobile: (card.alternateMobile || '').trim(),
          bloodGroup: (card.bloodGroup || '').trim().slice(0, 10),
          correspondenceAddress: (card.correspondenceAddress || '').trim(),
          email: (card.email || '').trim(),
          photoDataUrl: card.photoDataUrl || '',
          assignedClass: (card.assignedClass || '').trim(),
        },
        { forcePending: true }
      );
    },
    [registerStaffMember]
  );

  const updateStaffMember = useCallback(
    async (updated: StaffMember) => {
      if (!isAdmin) return;
      const existing = staffList.find((s) => s.id === updated.id);
      const cleanDoj = formatAnyDateToDdMmYyyy(updated.dateOfJoining, updated.joiningYear || '2026');
      const derivedYear = extractYearFromDdMmYyyy(cleanDoj, updated.joiningYear || '2026');
      const assignedCls = (updated.assignedClass || '').trim();
      const isCt = Boolean(assignedCls);
      const nextStatus = resolveApprovalStatus(updated.approvalStatus, updated.downloadApproved ?? true);
      const cleanTeacherType = ((updated.teacherType || 'District').trim() || 'District').slice(0, 60);
      const cleanBloodGroup = (updated.bloodGroup || '').trim().slice(0, 10);
      const normalizedUpdated: StaffMember = normalizeStaffRecord({
        ...existing,
        ...updated,
        teacherType: cleanTeacherType,
        bloodGroup: cleanBloodGroup,
        dateOfJoining: cleanDoj,
        joiningYear: derivedYear,
        dob: (updated.dob !== undefined ? updated.dob : existing?.dob || '').trim().slice(0, 30),
        pranNumber: (updated.pranNumber || '').trim(),
        mobileForIdCard: (updated.mobileForIdCard || '').trim(),
        alternateMobile: (updated.alternateMobile || '').trim(),
        email: (updated.email || '').trim(),
        isClassTeacher: isCt,
        assignedClass: assignedCls,
        approvalStatus: nextStatus,
        downloadApproved: nextStatus === 'Approved',
      });

      const nextStaffList = staffList.some((s) => s.id === updated.id)
        ? staffList.map((s) => (s.id === updated.id ? normalizedUpdated : s))
        : [...staffList, normalizedUpdated];
      setStaffList(nextStaffList);

      const nowMs = Date.now();
      const deletedStaff = readStringSet(STAFF_DELETED_KEY);
      deletedStaff.delete(updated.id);
      writeStringSet(STAFF_DELETED_KEY, deletedStaff);
      saveOverrideRecord(STAFF_OVERRIDES_KEY, updated.id, normalizedUpdated, !hasFirestoreAdmin, nowMs);

      const prevMobiles = [
        existing?.mobileForIdCard || '',
        existing?.alternateMobile || '',
      ].filter(Boolean);
      syncStaffProfileToServer(normalizedUpdated, prevMobiles, nowMs).catch(() => {});

      await syncEntityMobileDirectory({
        entityType: 'staff',
        entityId: updated.id,
        refCode: normalizedUpdated.staffCode,
        fullName: normalizedUpdated.name,
        role: isPrincipalStaffRole(normalizedUpdated) ? 'Principal' : 'Teacher',
        email: normalizedUpdated.email,
        prevPrimary: existing?.mobileForIdCard || '',
        prevAlt: existing?.alternateMobile || '',
        nextPrimary: normalizedUpdated.mobileForIdCard || '',
        nextAlt: normalizedUpdated.alternateMobile || '',
        isApproved: nextStatus === 'Approved',
        nextStaffList,
      });

      if (hasFirestoreAdmin && user) {
        try {
          const ref = doc(db, 'staff_public', updated.id);
          const snap = await getDoc(ref);
          const fsFields = buildStaffFirestoreFields(normalizedUpdated);
          if (snap.exists()) {
            await updateDoc(ref, {
              ...fsFields,
              updatedAt: serverTimestamp(),
            });
          } else {
            await setDoc(ref, {
              ...fsFields,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
              createdBy: user.uid,
            });
          }
          saveOverrideRecord(STAFF_OVERRIDES_KEY, updated.id, normalizedUpdated, false, nowMs);
        } catch (err) {
          console.warn(`Firestore update note (staff_public/${updated.id}):`, err);
          saveOverrideRecord(STAFF_OVERRIDES_KEY, updated.id, normalizedUpdated, true, nowMs);
        }
      }
      recalculatePendingCount();
      setCloudNotice(`Updated staff profile: ${normalizedUpdated.name}`);
    },
    [
      isAdmin,
      hasFirestoreAdmin,
      user,
      staffList,
      syncEntityMobileDirectory,
      recalculatePendingCount,
    ]
  );

  const assignClassTeacher = useCallback(
    async (staffId: string, assignedClass: string) => {
      if (!isAdmin) return;
      const cleanCls = assignedClass.trim();
      const isCt = Boolean(cleanCls);
      const target = staffList.find((s) => s.id === staffId);
      if (!target) return;

      const updated: StaffMember = {
        ...target,
        isClassTeacher: isCt,
        assignedClass: cleanCls,
      };
      setStaffList((prev) => prev.map((s) => (s.id === staffId ? updated : s)));

      const nowMs = Date.now();
      saveOverrideRecord(STAFF_OVERRIDES_KEY, staffId, updated, !hasFirestoreAdmin, nowMs);
      syncStaffProfileToServer(updated, [], nowMs).catch(() => {});

      if (hasFirestoreAdmin && user) {
        try {
          const ref = doc(db, 'staff_public', staffId);
          const snap = await getDoc(ref);
          if (snap.exists()) {
            await updateDoc(ref, {
              isClassTeacher: isCt,
              assignedClass: cleanCls.slice(0, 30),
              updatedAt: serverTimestamp(),
            });
          } else {
            const fsFields = buildStaffFirestoreFields(updated);
            await setDoc(ref, {
              ...fsFields,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
              createdBy: user.uid,
            });
          }
          saveOverrideRecord(STAFF_OVERRIDES_KEY, staffId, updated, false, nowMs);
        } catch (err) {
          console.warn(`Firestore update note (staff_public/${staffId}):`, err);
          saveOverrideRecord(STAFF_OVERRIDES_KEY, staffId, updated, true, nowMs);
        }
      }
      recalculatePendingCount();
      setCloudNotice(
        isCt
          ? `${target.name} assigned as Class Teacher for ${cleanCls}.`
          : `Removed Class Teacher assignment from ${target.name}.`
      );
    },
    [isAdmin, hasFirestoreAdmin, user, staffList, recalculatePendingCount]
  );

  const setStaffLoginPassword = useCallback(
    async (staffId: string, password: string, reset = false) => {
      if (!isAdmin) {
        return { success: false, error: 'Admin permission required.' };
      }
      const target = staffList.find((s) => s.id === staffId);
      const res = await setStaffPasswordByAdmin(staffId, password, reset, {
        staffMeta: target,
        hasFirestoreAdmin,
      });
      if (res.success) {
        setCloudNotice(
          reset
            ? `Login password cleared for ${target?.name || 'staff member'}.`
            : `Login password updated for ${target?.name || 'staff member'}.`
        );
      }
      return res;
    },
    [isAdmin, hasFirestoreAdmin, staffList]
  );

  const setStaffApprovalStatus = useCallback(
    async (id: string, nextStatus: ApprovalStatus) => {
      if (!isAdmin) return;
      const existing = staffList.find((s) => s.id === id);
      const approved = nextStatus === 'Approved';
      const updatedMember: StaffMember | null = existing
        ? {
            ...existing,
            downloadApproved: approved,
            approvalStatus: nextStatus,
            isActive: approved ? true : existing.isActive,
          }
        : null;
      const nextStaffList = updatedMember
        ? staffList.map((s) => (s.id === id ? updatedMember : s))
        : staffList;
      setStaffList(nextStaffList);

      const nowMs = Date.now();
      if (updatedMember) {
        saveOverrideRecord(STAFF_OVERRIDES_KEY, id, updatedMember, !hasFirestoreAdmin, nowMs);
        syncStaffProfileToServer(updatedMember, [], nowMs).catch(() => {});
        await syncEntityMobileDirectory({
          entityType: 'staff',
          entityId: id,
          refCode: updatedMember.staffCode,
          fullName: updatedMember.name,
          role: isPrincipalStaffRole(updatedMember) ? 'Principal' : 'Teacher',
          email: updatedMember.email,
          prevPrimary: updatedMember.mobileForIdCard || '',
          prevAlt: updatedMember.alternateMobile || '',
          nextPrimary: updatedMember.mobileForIdCard || '',
          nextAlt: updatedMember.alternateMobile || '',
          isApproved: approved,
          nextStaffList,
        });
      }

      if (hasFirestoreAdmin && user) {
        try {
          const ref = doc(db, 'staff_public', id);
          const snap = await getDoc(ref);
          if (snap.exists()) {
            await updateDoc(ref, {
              downloadApproved: approved,
              approvalStatus: nextStatus,
              ...(approved ? { isActive: true } : {}),
              updatedAt: serverTimestamp(),
            });
          } else if (updatedMember) {
            const fsFields = buildStaffFirestoreFields(updatedMember);
            await setDoc(ref, {
              ...fsFields,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
              createdBy: user.uid,
            });
          }
          if (updatedMember) {
            saveOverrideRecord(STAFF_OVERRIDES_KEY, id, updatedMember, false, nowMs);
          }
        } catch (err) {
          console.warn(`Firestore update note (staff_public/${id}):`, err);
          if (updatedMember) {
            saveOverrideRecord(STAFF_OVERRIDES_KEY, id, updatedMember, true, nowMs);
          }
        }
      }
      recalculatePendingCount();
      setCloudNotice(
        nextStatus === 'Approved'
          ? 'Staff I-Card approved for download.'
          : nextStatus === 'Rejected'
          ? 'Staff I-Card request rejected by Admin.'
          : 'Staff I-Card moved to Pending.'
      );
    },
    [isAdmin, hasFirestoreAdmin, user, staffList, syncEntityMobileDirectory, recalculatePendingCount]
  );

  const toggleStaffDownloadApproval = useCallback(
    async (id: string, nextApproved: boolean) => {
      return setStaffApprovalStatus(id, nextApproved ? 'Approved' : 'Pending');
    },
    [setStaffApprovalStatus]
  );

  const deleteStaffMember = useCallback(
    async (id: string) => {
      if (!isAdmin) return;
      const existing = staffList.find((s) => s.id === id);
      const nextStaffList = staffList.filter((s) => s.id !== id);
      setStaffList(nextStaffList);

      const deletedStaff = readStringSet(STAFF_DELETED_KEY);
      deletedStaff.add(id);
      writeStringSet(STAFF_DELETED_KEY, deletedStaff);
      removeOverrideRecord(STAFF_OVERRIDES_KEY, id);
      await recordDeletedIds([id]);

      if (loggedInStaffId === id) {
        clearStaffBearerToken();
        setLoggedInStaffId(null);
      }
      deleteStaffRecordOnServer(id).catch(() => {});

      if (existing) {
        await syncEntityMobileDirectory({
          entityType: 'staff',
          entityId: id,
          refCode: existing.staffCode,
          fullName: existing.name,
          role: isPrincipalStaffRole(existing) ? 'Principal' : 'Teacher',
          email: existing.email,
          prevPrimary: existing.mobileForIdCard || '',
          prevAlt: existing.alternateMobile || '',
          nextPrimary: '',
          nextAlt: '',
          isApproved: false,
          deleted: true,
          nextStaffList,
        });
      }

      if (hasFirestoreAdmin) {
        try {
          await deleteDoc(doc(db, 'staff_public', id));
        } catch {
          // local default
        }
      }
      recalculatePendingCount();
      setCloudNotice('Staff profile / I-Card deleted.');
    },
    [
      isAdmin,
      hasFirestoreAdmin,
      loggedInStaffId,
      staffList,
      syncEntityMobileDirectory,
      recordDeletedIds,
      recalculatePendingCount,
    ]
  );

  // Student Admission & Student I-Card Request CRUD + 3-State Approval
  const submitAdmission = useCallback(
    async (
      record: Omit<AdmissionRecord, 'id' | 'status'>,
      options?: SaveApprovalOptions
    ) => {
      const id = makeId('adm');
      const forcePending = Boolean(options?.forcePending);
      const nextStatus: ApprovalStatus = forcePending
        ? 'Pending'
        : isAdmin
        ? 'Approved'
        : 'Pending';
      const approvedBool = nextStatus === 'Approved';

      const fullRecord: AdmissionRecord = normalizeAdmissionItem({
        ...record,
        id,
        alternatePhone: (record.alternatePhone || '').trim(),
        email: (record.email || '').trim(),
        status: nextStatus,
        approvalStatus: nextStatus,
        downloadApproved: approvedBool,
        createdBy: user?.uid,
      });
      const nextAdmList = [fullRecord, ...admissions];
      setAdmissions(nextAdmList);

      const nowMs = Date.now();
      const deletedAdm = readStringSet(ADM_DELETED_KEY);
      deletedAdm.delete(id);
      writeStringSet(ADM_DELETED_KEY, deletedAdm);
      saveOverrideRecord(ADM_OVERRIDES_KEY, id, fullRecord, !hasFirestoreAdmin, nowMs);

      if (isAdmin && !forcePending && approvedBool) {
        syncEntityMobileDirectory({
          entityType: 'student',
          entityId: id,
          refCode: fullRecord.admissionNo,
          fullName: fullRecord.studentName,
          role: 'Student',
          email: fullRecord.email,
          prevPrimary: '',
          prevAlt: '',
          nextPrimary: fullRecord.phone,
          nextAlt: fullRecord.alternatePhone || '',
          isApproved: true,
          nextAdmissions: nextAdmList,
        }).catch(() => {});
      }

      const creatorId = user?.emailVerified ? user.uid : 'public-portal';
      const cloudApproved = hasFirestoreAdmin && !forcePending;
      const cloudStatus: ApprovalStatus = cloudApproved ? 'Approved' : 'Pending';

      saveOverrideRecord(ADM_OVERRIDES_KEY, id, fullRecord, true, nowMs);

      let savedToCloud = false;
      if (hasFirestoreAdmin || cloudStatus === 'Pending') {
        try {
          const fsFields = buildAdmissionFirestoreFields({
            ...fullRecord,
            status: cloudStatus,
            approvalStatus: cloudStatus,
            downloadApproved: cloudApproved,
          });
          await setDoc(doc(db, 'admissions', id), {
            ...fsFields,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
            createdBy: creatorId,
          });
          savedToCloud = true;
          saveOverrideRecord(ADM_OVERRIDES_KEY, id, fullRecord, !hasFirestoreAdmin && approvedBool, nowMs);
          if (hasFirestoreAdmin && cloudApproved) {
            syncMobilePassesForNumbers([fullRecord.phone, fullRecord.alternatePhone || ''], {
              admSnapshot: nextAdmList,
            }).catch(() => {});
          }
          setCloudNotice(
            cloudApproved
              ? 'Admission record saved & synced to Cloud.'
              : 'Admission form submitted & synced to Cloud — Pending for Admin Approval.'
          );
        } catch (err) {
          console.warn(`Firestore create note (admissions/${id}):`, err);
          setCloudNotice('Admission form submitted & saved — Pending for Admin Approval.');
        }
      } else {
        setCloudNotice('Student admission saved locally (Google Sign-In se Cloud Auto-Sync hoga).');
      }
      recalculatePendingCount();
      return { savedToCloud, record: fullRecord };
    },
    [
      user,
      isAdmin,
      hasFirestoreAdmin,
      admissions,
      syncEntityMobileDirectory,
      syncMobilePassesForNumbers,
      recalculatePendingCount,
    ]
  );

  const submitStudentCardRequest = useCallback(
    async (card: StudentCardRequestInput) => {
      return submitAdmission(
        {
          admissionNo:
            card.admissionNo.trim() || `UMVG-ID-${Math.floor(1000 + Math.random() * 9000)}`,
          studentName: card.studentName.trim(),
          fatherName: card.fatherName.trim(),
          motherName: (card.motherName || 'Parent / Guardian').trim(),
          dob: card.dob?.trim() || '2010-01-01',
          gender: card.gender || 'Male',
          className: card.className,
          stream: card.stream || 'General',
          rollNo: (card.rollNo || '').trim(),
          category: 'General',
          phone: card.phone.trim(),
          alternatePhone: (card.alternatePhone || '').trim(),
          email: (card.email || '').trim(),
          address: card.address.trim() || 'Village Gangauli, Block Simri, District Buxar, Bihar',
          bloodGroup: (card.bloodGroup || '').trim().slice(0, 10),
          academicYear: card.academicYear || '2026-27',
          photoDataUrl: card.photoDataUrl || SCHOOL_IMAGES.classroom,
        },
        { forcePending: true }
      );
    },
    [submitAdmission]
  );

  const updateAdmission = useCallback(
    async (updated: AdmissionRecord) => {
      if (!isAdmin) return;
      const existing = admissions.find((a) => a.id === updated.id);
      const nextStatus = resolveApprovalStatus(
        updated.approvalStatus || updated.status,
        updated.downloadApproved ?? updated.status === 'Approved'
      );
      const normalizedUpdated: AdmissionRecord = normalizeAdmissionItem({
        ...existing,
        ...updated,
        status: nextStatus,
        approvalStatus: nextStatus,
        downloadApproved: nextStatus === 'Approved',
      });
      const nextAdmList = admissions.some((a) => a.id === updated.id)
        ? admissions.map((a) => (a.id === updated.id ? normalizedUpdated : a))
        : [normalizedUpdated, ...admissions];
      setAdmissions(nextAdmList);

      const nowMs = Date.now();
      const deletedAdm = readStringSet(ADM_DELETED_KEY);
      deletedAdm.delete(updated.id);
      writeStringSet(ADM_DELETED_KEY, deletedAdm);
      saveOverrideRecord(ADM_OVERRIDES_KEY, updated.id, normalizedUpdated, !hasFirestoreAdmin, nowMs);

      await syncEntityMobileDirectory({
        entityType: 'student',
        entityId: updated.id,
        refCode: normalizedUpdated.admissionNo,
        fullName: normalizedUpdated.studentName,
        role: 'Student',
        email: normalizedUpdated.email,
        prevPrimary: existing?.phone || '',
        prevAlt: existing?.alternatePhone || '',
        nextPrimary: normalizedUpdated.phone,
        nextAlt: normalizedUpdated.alternatePhone || '',
        isApproved: nextStatus === 'Approved',
        nextAdmissions: nextAdmList,
      });

      if (hasFirestoreAdmin && user) {
        try {
          const ref = doc(db, 'admissions', updated.id);
          const snap = await getDoc(ref);
          const fsFields = buildAdmissionFirestoreFields(normalizedUpdated);
          if (snap.exists()) {
            await updateDoc(ref, {
              ...fsFields,
              updatedAt: serverTimestamp(),
            });
          } else {
            await setDoc(ref, {
              ...fsFields,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
              createdBy: user.uid,
            });
          }
          saveOverrideRecord(ADM_OVERRIDES_KEY, updated.id, normalizedUpdated, false, nowMs);
        } catch (err) {
          console.warn(`Firestore update note (admissions/${updated.id}):`, err);
          saveOverrideRecord(ADM_OVERRIDES_KEY, updated.id, normalizedUpdated, true, nowMs);
        }
      }
      recalculatePendingCount();
      setCloudNotice(`Updated student details: ${normalizedUpdated.studentName}`);
    },
    [isAdmin, hasFirestoreAdmin, user, admissions, syncEntityMobileDirectory, recalculatePendingCount]
  );

  const approveAdmission = useCallback(
    async (id: string, rollNo: string) => {
      if (!isAdmin) return;
      const existing = admissions.find((a) => a.id === id);
      const updatedRecord: AdmissionRecord | null = existing
        ? {
            ...existing,
            status: 'Approved',
            approvalStatus: 'Approved',
            downloadApproved: true,
            rollNo,
          }
        : null;
      const nextAdmList = updatedRecord
        ? admissions.map((a) => (a.id === id ? updatedRecord : a))
        : admissions;
      setAdmissions(nextAdmList);

      const nowMs = Date.now();
      if (updatedRecord) {
        saveOverrideRecord(ADM_OVERRIDES_KEY, id, updatedRecord, !hasFirestoreAdmin, nowMs);
        await syncEntityMobileDirectory({
          entityType: 'student',
          entityId: id,
          refCode: updatedRecord.admissionNo,
          fullName: updatedRecord.studentName,
          role: 'Student',
          email: updatedRecord.email,
          prevPrimary: updatedRecord.phone,
          prevAlt: updatedRecord.alternatePhone || '',
          nextPrimary: updatedRecord.phone,
          nextAlt: updatedRecord.alternatePhone || '',
          isApproved: true,
          nextAdmissions: nextAdmList,
        });
      }

      if (hasFirestoreAdmin && user) {
        try {
          const ref = doc(db, 'admissions', id);
          const snap = await getDoc(ref);
          if (snap.exists()) {
            await updateDoc(ref, {
              status: 'Approved',
              approvalStatus: 'Approved',
              downloadApproved: true,
              rollNo: rollNo.slice(0, 20),
              updatedAt: serverTimestamp(),
            });
          } else if (updatedRecord) {
            const fsFields = buildAdmissionFirestoreFields(updatedRecord);
            await setDoc(ref, {
              ...fsFields,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
              createdBy: user.uid,
            });
          }
          if (updatedRecord) {
            saveOverrideRecord(ADM_OVERRIDES_KEY, id, updatedRecord, false, nowMs);
          }
        } catch (err) {
          console.warn(`Firestore update note (admissions/${id}):`, err);
        }
      }
      setCloudNotice('Student admission & ID download approved.');
    },
    [isAdmin, hasFirestoreAdmin, user, admissions, syncEntityMobileDirectory]
  );

  const setAdmissionApprovalStatus = useCallback(
    async (id: string, nextStatus: ApprovalStatus) => {
      if (!isAdmin) return;
      const existing = admissions.find((a) => a.id === id);
      const approved = nextStatus === 'Approved';
      const updatedRecord: AdmissionRecord | null = existing
        ? {
            ...existing,
            status: nextStatus,
            approvalStatus: nextStatus,
            downloadApproved: approved,
          }
        : null;
      const nextAdmList = updatedRecord
        ? admissions.map((a) => (a.id === id ? updatedRecord : a))
        : admissions;
      setAdmissions(nextAdmList);

      const nowMs = Date.now();
      if (updatedRecord) {
        saveOverrideRecord(ADM_OVERRIDES_KEY, id, updatedRecord, !hasFirestoreAdmin, nowMs);
        await syncEntityMobileDirectory({
          entityType: 'student',
          entityId: id,
          refCode: updatedRecord.admissionNo,
          fullName: updatedRecord.studentName,
          role: 'Student',
          email: updatedRecord.email,
          prevPrimary: updatedRecord.phone,
          prevAlt: updatedRecord.alternatePhone || '',
          nextPrimary: updatedRecord.phone,
          nextAlt: updatedRecord.alternatePhone || '',
          isApproved: approved,
          nextAdmissions: nextAdmList,
        });
      }

      if (hasFirestoreAdmin && user) {
        try {
          const ref = doc(db, 'admissions', id);
          const snap = await getDoc(ref);
          if (snap.exists()) {
            await updateDoc(ref, {
              status: nextStatus,
              approvalStatus: nextStatus,
              downloadApproved: approved,
              updatedAt: serverTimestamp(),
            });
          } else if (updatedRecord) {
            const fsFields = buildAdmissionFirestoreFields(updatedRecord);
            await setDoc(ref, {
              ...fsFields,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
              createdBy: user.uid,
            });
          }
          if (updatedRecord) {
            saveOverrideRecord(ADM_OVERRIDES_KEY, id, updatedRecord, false, nowMs);
          }
        } catch (err) {
          console.warn(`Firestore update note (admissions/${id}):`, err);
        }
      }
      setCloudNotice(
        nextStatus === 'Approved'
          ? 'Student Admission & I-Card approved for download.'
          : nextStatus === 'Rejected'
          ? 'Student Admission / I-Card rejected by Admin.'
          : 'Student Admission / I-Card set to Pending.'
      );
    },
    [isAdmin, hasFirestoreAdmin, user, admissions, syncEntityMobileDirectory]
  );

  const toggleAdmissionDownloadApproval = useCallback(
    async (id: string, nextApproved: boolean) => {
      return setAdmissionApprovalStatus(id, nextApproved ? 'Approved' : 'Pending');
    },
    [setAdmissionApprovalStatus]
  );

  const deleteAdmission = useCallback(
    async (id: string) => {
      if (!isAdmin) return;
      const existing = admissions.find((a) => a.id === id);
      const nextAdmList = admissions.filter((a) => a.id !== id);
      setAdmissions(nextAdmList);

      const deletedAdm = readStringSet(ADM_DELETED_KEY);
      deletedAdm.add(id);
      writeStringSet(ADM_DELETED_KEY, deletedAdm);
      removeOverrideRecord(ADM_OVERRIDES_KEY, id);
      await recordDeletedIds([id]);

      if (existing) {
        await syncEntityMobileDirectory({
          entityType: 'student',
          entityId: id,
          refCode: existing.admissionNo,
          fullName: existing.studentName,
          role: 'Student',
          email: existing.email,
          prevPrimary: existing.phone,
          prevAlt: existing.alternatePhone || '',
          nextPrimary: '',
          nextAlt: '',
          isApproved: false,
          deleted: true,
          nextAdmissions: nextAdmList,
        });
      }

      if (hasFirestoreAdmin) {
        try {
          await deleteDoc(doc(db, 'admissions', id));
        } catch {
          // local default
        }
      }
      recalculatePendingCount();
      setCloudNotice('Student admission / I-Card record deleted.');
    },
    [isAdmin, hasFirestoreAdmin, admissions, syncEntityMobileDirectory, recordDeletedIds, recalculatePendingCount]
  );

  // Occasions / Photo Gallery CRUD
  const addOccasionPhoto = useCallback(
    async (occasion: Omit<OccasionPhoto, 'id'>) => {
      const id = makeId('occ');
      const full: OccasionPhoto = {
        ...occasion,
        id,
        title: occasion.title.trim() || 'School Gallery Photo',
      };
      setOccasions((prev) => [full, ...prev]);
      const nowMs = Date.now();
      saveOverrideRecord(OCCASIONS_OVERRIDES_KEY, id, full, true, nowMs);

      let savedToCloud = false;
      if (hasFirestoreAdmin && user) {
        try {
          await setDoc(doc(db, 'occasions', id), {
            ...buildOccasionFirestoreFields(full),
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
            createdBy: user.uid,
          });
          savedToCloud = true;
          saveOverrideRecord(OCCASIONS_OVERRIDES_KEY, id, full, false, nowMs);
          setCloudNotice('Gallery photo uploaded and published to Cloud.');
        } catch (err) {
          console.warn(`Firestore create note (occasions/${id}):`, err);
          setCloudNotice('Gallery photo saved locally (will sync to Cloud on Admin login).');
        }
      } else {
        setCloudNotice('Gallery photo uploaded (Sign in with Google Admin for Cloud Sync).');
      }
      return { savedToCloud, occasion: full };
    },
    [hasFirestoreAdmin, user]
  );

  const updateOccasionPhoto = useCallback(
    async (updated: OccasionPhoto) => {
      if (!isAdmin) return;
      const normalized: OccasionPhoto = {
        ...updated,
        title: updated.title.trim() || 'School Gallery Photo',
      };
      setOccasions((prev) => prev.map((o) => (o.id === normalized.id ? normalized : o)));
      const nowMs = Date.now();
      saveOverrideRecord(OCCASIONS_OVERRIDES_KEY, normalized.id, normalized, !hasFirestoreAdmin, nowMs);

      if (hasFirestoreAdmin && user) {
        try {
          const ref = doc(db, 'occasions', normalized.id);
          const snap = await getDoc(ref);
          const fields = buildOccasionFirestoreFields(normalized);
          if (snap.exists()) {
            await updateDoc(ref, {
              ...fields,
              updatedAt: serverTimestamp(),
            });
          } else {
            await setDoc(ref, {
              ...fields,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
              createdBy: user.uid,
            });
          }
          saveOverrideRecord(OCCASIONS_OVERRIDES_KEY, normalized.id, normalized, false, nowMs);
        } catch (err) {
          console.warn(`Firestore update note (occasions/${normalized.id}):`, err);
          saveOverrideRecord(OCCASIONS_OVERRIDES_KEY, normalized.id, normalized, true, nowMs);
        }
      }
      setCloudNotice(`Updated gallery photo: ${normalized.title}`);
    },
    [isAdmin, hasFirestoreAdmin, user]
  );

  const deleteOccasionPhoto = useCallback(
    async (id: string) => {
      if (!isAdmin) return;
      const deletedIds = readDeletedOccasionIds();
      deletedIds.add(id);
      writeDeletedOccasionIds(deletedIds);
      removeOverrideRecord(OCCASIONS_OVERRIDES_KEY, id);
      await recordDeletedIds([id]);

      setOccasions((prev) => prev.filter((o) => o.id !== id));
      if (hasFirestoreAdmin) {
        try {
          await deleteDoc(doc(db, 'occasions', id));
        } catch {
          // local default item
        }
      }
      setCloudNotice('Gallery photo deleted.');
    },
    [isAdmin, hasFirestoreAdmin, recordDeletedIds]
  );

  // Notices / News CRUD
  const addNotice = useCallback(
    async (notice: Omit<SchoolNotice, 'id'>) => {
      const id = makeId('not');
      const full: SchoolNotice = { ...notice, id };
      setNotices((prev) => [full, ...prev]);
      const nowMs = Date.now();
      saveOverrideRecord(NOTICES_OVERRIDES_KEY, id, full, true, nowMs);

      let savedToCloud = false;
      if (hasFirestoreAdmin && user) {
        try {
          await setDoc(doc(db, 'notices', id), {
            ...buildNoticeFirestoreFields(full),
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
            createdBy: user.uid,
          });
          savedToCloud = true;
          saveOverrideRecord(NOTICES_OVERRIDES_KEY, id, full, false, nowMs);
        } catch (err) {
          console.warn(`Firestore create note (notices/${id}):`, err);
        }
      }
      setCloudNotice(savedToCloud ? 'News / Notice published to Cloud.' : 'News / Notice saved locally.');
      return { savedToCloud, notice: full };
    },
    [hasFirestoreAdmin, user]
  );

  const updateNotice = useCallback(
    async (updated: SchoolNotice) => {
      if (!isAdmin) return;
      setNotices((prev) => prev.map((n) => (n.id === updated.id ? updated : n)));
      const nowMs = Date.now();
      saveOverrideRecord(NOTICES_OVERRIDES_KEY, updated.id, updated, !hasFirestoreAdmin, nowMs);

      if (hasFirestoreAdmin && user) {
        try {
          const ref = doc(db, 'notices', updated.id);
          const snap = await getDoc(ref);
          const fields = buildNoticeFirestoreFields(updated);
          if (snap.exists()) {
            await updateDoc(ref, {
              ...fields,
              updatedAt: serverTimestamp(),
            });
          } else {
            await setDoc(ref, {
              ...fields,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
              createdBy: user.uid,
            });
          }
          saveOverrideRecord(NOTICES_OVERRIDES_KEY, updated.id, updated, false, nowMs);
        } catch (err) {
          console.warn(`Firestore update note (notices/${updated.id}):`, err);
          saveOverrideRecord(NOTICES_OVERRIDES_KEY, updated.id, updated, true, nowMs);
        }
      }
      setCloudNotice(`Updated notice: ${updated.title}`);
    },
    [isAdmin, hasFirestoreAdmin, user]
  );

  const deleteNotice = useCallback(
    async (id: string) => {
      if (!isAdmin) return;
      setNotices((prev) => prev.filter((n) => n.id !== id));
      removeOverrideRecord(NOTICES_OVERRIDES_KEY, id);
      await recordDeletedIds([id]);
      if (hasFirestoreAdmin) {
        try {
          await deleteDoc(doc(db, 'notices', id));
        } catch {
          // local default
        }
      }
      setCloudNotice('Notice deleted.');
    },
    [isAdmin, hasFirestoreAdmin, recordDeletedIds]
  );

  // Calendar / Holidays CRUD + School Settings
  const addHoliday = useCallback(
    async (holiday: Omit<HolidayEntry, 'id'>) => {
      const id = makeId('hol');
      const full: HolidayEntry = { ...holiday, id };
      setHolidays((prev) => [...prev, full].sort((a, b) => a.startDate.localeCompare(b.startDate)));
      const nowMs = Date.now();
      saveOverrideRecord(HOLIDAYS_OVERRIDES_KEY, id, full, true, nowMs);

      let savedToCloud = false;
      if (hasFirestoreAdmin && user) {
        try {
          await setDoc(doc(db, 'holidays', id), {
            ...buildHolidayFirestoreFields(full),
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
            createdBy: user.uid,
          });
          savedToCloud = true;
          saveOverrideRecord(HOLIDAYS_OVERRIDES_KEY, id, full, false, nowMs);
        } catch (err) {
          console.warn(`Firestore create note (holidays/${id}):`, err);
        }
      }
      setCloudNotice(savedToCloud ? 'Holiday added to Cloud calendar.' : 'Holiday saved locally.');
      return { savedToCloud, holiday: full };
    },
    [hasFirestoreAdmin, user]
  );

  const updateHoliday = useCallback(
    async (updated: HolidayEntry) => {
      if (!isAdmin) return;
      setHolidays((prev) =>
        prev
          .map((h) => (h.id === updated.id ? updated : h))
          .sort((a, b) => a.startDate.localeCompare(b.startDate))
      );
      const nowMs = Date.now();
      saveOverrideRecord(HOLIDAYS_OVERRIDES_KEY, updated.id, updated, !hasFirestoreAdmin, nowMs);

      if (hasFirestoreAdmin && user) {
        try {
          const ref = doc(db, 'holidays', updated.id);
          const snap = await getDoc(ref);
          const fields = buildHolidayFirestoreFields(updated);
          if (snap.exists()) {
            await updateDoc(ref, {
              ...fields,
              updatedAt: serverTimestamp(),
            });
          } else {
            await setDoc(ref, {
              ...fields,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
              createdBy: user.uid,
            });
          }
          saveOverrideRecord(HOLIDAYS_OVERRIDES_KEY, updated.id, updated, false, nowMs);
        } catch (err) {
          console.warn(`Firestore update note (holidays/${updated.id}):`, err);
          saveOverrideRecord(HOLIDAYS_OVERRIDES_KEY, updated.id, updated, true, nowMs);
        }
      }
      setCloudNotice(`Updated calendar entry: ${updated.title}`);
    },
    [isAdmin, hasFirestoreAdmin, user]
  );

  const deleteHoliday = useCallback(
    async (id: string) => {
      if (!isAdmin) return;
      setHolidays((prev) => prev.filter((h) => h.id !== id));
      removeOverrideRecord(HOLIDAYS_OVERRIDES_KEY, id);
      await recordDeletedIds([id]);
      if (hasFirestoreAdmin) {
        try {
          await deleteDoc(doc(db, 'holidays', id));
        } catch {
          // local default
        }
      }
      setCloudNotice('Calendar holiday deleted.');
    },
    [isAdmin, hasFirestoreAdmin, recordDeletedIds]
  );

  const updateSchoolTimings = useCallback(
    async (nextSettings: SchoolSettings) => {
      const normalized: SchoolSettings = {
        ...nextSettings,
        schoolNameEn: normalizeSchoolNameEn(nextSettings.schoolNameEn),
        udiseCode: normalizeUdiseCode(nextSettings.udiseCode),
        bsebCode: normalizeBsebCode(nextSettings.bsebCode),
        principalName: normalizePrincipalNameValue(nextSettings.principalName),
        phone: stripRemovedHelpline(nextSettings.phone) || DEFAULT_SCHOOL_SETTINGS.phone,
        alternatePhone: stripRemovedHelpline(nextSettings.alternatePhone),
      };
      setSettings(normalized);
      saveCachedSettings(normalized);
      const settingsNowMs = Date.now();
      writeFlag(SETTINGS_PENDING_KEY, true);
      writeNumber(SETTINGS_UPDATED_AT_KEY, settingsNowMs);

      let savedToCloud = false;
      if (hasFirestoreAdmin && user) {
        try {
          await setDoc(doc(db, 'school_settings', 'main'), {
            ...buildSettingsFirestoreFields(normalized),
            updatedAt: serverTimestamp(),
            updatedBy: user.uid,
          });
          savedToCloud = true;
          writeFlag(SETTINGS_PENDING_KEY, false);
        } catch (err) {
          console.warn('Firestore write note (school_settings/main):', err);
        }
      }
      recalculatePendingCount();
      setCloudNotice(
        savedToCloud
          ? 'School profile, contact details, signatures & timings synced to Cloud.'
          : 'Settings saved locally (Google Admin Sign-In se सभी जगह Cloud Sync होगा).'
      );
      return { savedToCloud };
    },
    [hasFirestoreAdmin, user, recalculatePendingCount]
  );

  // Syllabus CRUD
  const addSyllabus = useCallback(
    async (entry: Omit<SyllabusEntry, 'id'>) => {
      const id = makeId('syl');
      const full: SyllabusEntry = { ...entry, id };
      setSyllabusList((prev) => [full, ...prev]);
      const nowMs = Date.now();
      saveOverrideRecord(SYLLABUS_OVERRIDES_KEY, id, full, true, nowMs);

      let savedToCloud = false;
      if (hasFirestoreAdmin && user) {
        try {
          await setDoc(doc(db, 'syllabus', id), {
            ...buildSyllabusFirestoreFields(full),
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
            createdBy: user.uid,
          });
          savedToCloud = true;
          saveOverrideRecord(SYLLABUS_OVERRIDES_KEY, id, full, false, nowMs);
        } catch (err) {
          console.warn(`Firestore create note (syllabus/${id}):`, err);
        }
      }
      setCloudNotice(savedToCloud ? 'Syllabus saved to Cloud.' : 'Syllabus saved locally.');
      return { savedToCloud, entry: full };
    },
    [hasFirestoreAdmin, user]
  );

  const deleteSyllabus = useCallback(
    async (id: string) => {
      if (!isAdmin) return;
      setSyllabusList((prev) => prev.filter((s) => s.id !== id));
      removeOverrideRecord(SYLLABUS_OVERRIDES_KEY, id);
      await recordDeletedIds([id]);
      if (hasFirestoreAdmin) {
        try {
          await deleteDoc(doc(db, 'syllabus', id));
        } catch {
          // local default
        }
      }
      setCloudNotice('Syllabus entry deleted.');
    },
    [isAdmin, hasFirestoreAdmin, recordDeletedIds]
  );

  // Exam Schedules CRUD + 3-State Approval
  const addExamSchedule = useCallback(
    async (schedule: Omit<ExamSchedule, 'id'>, options?: SaveApprovalOptions) => {
      const id = makeId('exam');
      const forcePending = Boolean(options?.forcePending);
      const nextStatus: ApprovalStatus = forcePending
        ? 'Pending'
        : isAdmin
        ? resolveApprovalStatus(schedule.approvalStatus, schedule.downloadApproved ?? true)
        : 'Pending';
      const approvedBool = nextStatus === 'Approved';

      const full: ExamSchedule = {
        ...schedule,
        id,
        downloadApproved: approvedBool,
        approvalStatus: nextStatus,
      };
      setExamSchedules((prev) => [full, ...prev]);
      const nowMs = Date.now();
      saveOverrideRecord(EXAMS_OVERRIDES_KEY, id, full, true, nowMs);

      const cloudApproved = hasFirestoreAdmin && !forcePending ? approvedBool : false;
      const cloudStatus: ApprovalStatus = cloudApproved ? 'Approved' : 'Pending';
      const creatorId = user?.emailVerified ? user.uid : 'public-portal';

      let savedToCloud = false;
      if (hasFirestoreAdmin || cloudStatus === 'Pending') {
        try {
          await setDoc(doc(db, 'exam_schedules', id), {
            ...buildExamFirestoreFields({
              ...full,
              downloadApproved: cloudApproved,
              approvalStatus: cloudStatus,
            }),
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
            createdBy: creatorId,
          });
          savedToCloud = true;
          saveOverrideRecord(EXAMS_OVERRIDES_KEY, id, full, !hasFirestoreAdmin && approvedBool, nowMs);
        } catch (err) {
          console.warn(`Firestore create note (exam_schedules/${id}):`, err);
        }
      }
      setCloudNotice(
        approvedBool
          ? 'Exam schedule saved.'
          : 'Exam schedule submitted & synced to Cloud — Pending for Admin Approval.'
      );
      return { savedToCloud, schedule: full };
    },
    [isAdmin, hasFirestoreAdmin, user]
  );

  const setExamApprovalStatus = useCallback(
    async (id: string, nextStatus: ApprovalStatus) => {
      if (!isAdmin) return;
      const approved = nextStatus === 'Approved';
      const existing = examSchedules.find((e) => e.id === id);
      const updatedItem: ExamSchedule | null = existing
        ? { ...existing, downloadApproved: approved, approvalStatus: nextStatus }
        : null;

      setExamSchedules((prev) =>
        prev.map((e) =>
          e.id === id ? { ...e, downloadApproved: approved, approvalStatus: nextStatus } : e
        )
      );
      const nowMs = Date.now();
      if (updatedItem) {
        saveOverrideRecord(EXAMS_OVERRIDES_KEY, id, updatedItem, !hasFirestoreAdmin, nowMs);
      }

      if (hasFirestoreAdmin && user) {
        try {
          const ref = doc(db, 'exam_schedules', id);
          const snap = await getDoc(ref);
          if (snap.exists()) {
            await updateDoc(ref, {
              downloadApproved: approved,
              approvalStatus: nextStatus,
              updatedAt: serverTimestamp(),
            });
          } else if (updatedItem) {
            await setDoc(ref, {
              ...buildExamFirestoreFields(updatedItem),
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
              createdBy: user.uid,
            });
          }
          if (updatedItem) {
            saveOverrideRecord(EXAMS_OVERRIDES_KEY, id, updatedItem, false, nowMs);
          }
        } catch (err) {
          console.warn(`Firestore update note (exam_schedules/${id}):`, err);
          if (updatedItem) {
            saveOverrideRecord(EXAMS_OVERRIDES_KEY, id, updatedItem, true, nowMs);
          }
        }
      }
      setCloudNotice(
        nextStatus === 'Approved'
          ? 'Exam schedule download approved.'
          : nextStatus === 'Rejected'
          ? 'Exam schedule rejected by Admin.'
          : 'Exam schedule moved to Pending.'
      );
    },
    [isAdmin, hasFirestoreAdmin, user, examSchedules]
  );

  const toggleExamDownloadApproval = useCallback(
    async (id: string, nextApproved: boolean) => {
      return setExamApprovalStatus(id, nextApproved ? 'Approved' : 'Pending');
    },
    [setExamApprovalStatus]
  );

  const deleteExamSchedule = useCallback(
    async (id: string) => {
      if (!isAdmin) return;
      setExamSchedules((prev) => prev.filter((e) => e.id !== id));
      removeOverrideRecord(EXAMS_OVERRIDES_KEY, id);
      await recordDeletedIds([id]);
      if (hasFirestoreAdmin) {
        try {
          await deleteDoc(doc(db, 'exam_schedules', id));
        } catch {
          // local default
        }
      }
      setCloudNotice('Exam schedule deleted.');
    },
    [isAdmin, hasFirestoreAdmin, recordDeletedIds]
  );

  // Marksheets CRUD + Class Teacher Scoped Publishing & Entry + 3-State Approval
  const saveMarksheet = useCallback(
    async (
      record: Omit<MarksheetRecord, 'id'> & { id?: string },
      options?: SaveApprovalOptions
    ) => {
      const forcePending = Boolean(options?.forcePending);
      const isAssignedTeacherForClass = Boolean(
        loggedInStaff?.isClassTeacher &&
          loggedInStaff.assignedClass &&
          loggedInStaff.assignedClass === record.className
      );
      if (!forcePending && !isAdmin && loggedInStaff && !isAssignedTeacherForClass) {
        setCloudNotice(
          `Class Teacher permission restricted to ${loggedInStaff.assignedClass || 'assigned class'}.`
        );
        return undefined;
      }

      const canPublish = !forcePending && (isAdmin || isAssignedTeacherForClass);
      const effectivePublished = canPublish ? Boolean(record.isPublished) : false;
      const effectiveApproved = forcePending
        ? false
        : canPublish
        ? record.downloadApproved ?? effectivePublished
        : false;
      const nextStatus: ApprovalStatus = forcePending
        ? 'Pending'
        : resolveApprovalStatus(record.approvalStatus, effectiveApproved);

      const id = record.id || makeId('ms');
      const full: MarksheetRecord = {
        ...record,
        id,
        mobile: (record.mobile || '').trim(),
        alternateMobile: (record.alternateMobile || '').trim(),
        email: (record.email || '').trim(),
        isPublished: effectivePublished,
        downloadApproved: effectiveApproved,
        approvalStatus: nextStatus,
      };
      const nextList = marksheets.some((m) => m.id === id)
        ? marksheets.map((m) => (m.id === id ? full : m))
        : [full, ...marksheets];
      setMarksheets(nextList);

      const nowMs = Date.now();
      saveOverrideRecord(MARKSHEETS_OVERRIDES_KEY, id, full, true, nowMs);

      const creatorId = user?.emailVerified ? user.uid : 'public-portal';
      let savedToCloud = false;

      if (hasFirestoreAdmin || (forcePending && !record.id)) {
        try {
          const ref = doc(db, 'marksheets', id);
          const fields = buildMarksheetFirestoreFields({
            ...full,
            isPublished: hasFirestoreAdmin && !forcePending ? effectivePublished : false,
            downloadApproved: hasFirestoreAdmin && !forcePending ? Boolean(effectiveApproved) : false,
            approvalStatus: hasFirestoreAdmin && !forcePending ? nextStatus : 'Pending',
          });
          if (hasFirestoreAdmin && user && record.id) {
            const snap = await getDoc(ref);
            if (snap.exists()) {
              await updateDoc(ref, {
                ...fields,
                updatedAt: serverTimestamp(),
              });
            } else {
              await setDoc(ref, {
                ...fields,
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp(),
                createdBy: creatorId,
              });
            }
          } else {
            await setDoc(ref, {
              ...fields,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
              createdBy: creatorId,
            });
          }
          savedToCloud = true;
          saveOverrideRecord(MARKSHEETS_OVERRIDES_KEY, id, full, !hasFirestoreAdmin && effectiveApproved, nowMs);
          if (hasFirestoreAdmin && effectiveApproved && (full.mobile || full.alternateMobile)) {
            syncMobilePassesForNumbers([full.mobile || '', full.alternateMobile || ''], {
              msSnapshot: nextList,
            }).catch(() => {});
          }
        } catch (err) {
          console.warn(`Firestore write note (marksheets/${id}):`, err);
        }
      }
      setCloudNotice(
        forcePending
          ? `Marksheet for ${full.studentName} submitted & synced to Cloud — Pending for Admin Approval.`
          : effectivePublished
          ? `Marksheet published for ${full.studentName} (${full.className}).`
          : 'Marksheet draft saved.'
      );
      return { savedToCloud, marksheet: full };
    },
    [isAdmin, loggedInStaff, hasFirestoreAdmin, user, marksheets, syncMobilePassesForNumbers]
  );

  const togglePublishMarksheet = useCallback(
    async (id: string, nextPublished: boolean) => {
      const target = marksheets.find((m) => m.id === id);
      const isAssignedTeacherForClass = Boolean(
        target &&
          loggedInStaff?.isClassTeacher &&
          loggedInStaff.assignedClass &&
          loggedInStaff.assignedClass === target.className
      );
      if (!isAdmin && !isAssignedTeacherForClass) return;

      const nextStatus: ApprovalStatus = nextPublished ? 'Approved' : 'Pending';
      const updatedItem: MarksheetRecord | null = target
        ? {
            ...target,
            isPublished: nextPublished,
            downloadApproved: nextPublished,
            approvalStatus: nextStatus,
          }
        : null;
      const nextList = updatedItem
        ? marksheets.map((m) => (m.id === id ? updatedItem : m))
        : marksheets;
      setMarksheets(nextList);

      const nowMs = Date.now();
      if (updatedItem) {
        saveOverrideRecord(MARKSHEETS_OVERRIDES_KEY, id, updatedItem, !hasFirestoreAdmin, nowMs);
      }

      if (hasFirestoreAdmin && user) {
        try {
          const ref = doc(db, 'marksheets', id);
          const snap = await getDoc(ref);
          if (snap.exists()) {
            await updateDoc(ref, {
              isPublished: nextPublished,
              downloadApproved: nextPublished,
              approvalStatus: nextStatus,
              updatedAt: serverTimestamp(),
            });
          } else if (updatedItem) {
            await setDoc(ref, {
              ...buildMarksheetFirestoreFields(updatedItem),
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
              createdBy: user.uid,
            });
          }
          if (updatedItem) {
            saveOverrideRecord(MARKSHEETS_OVERRIDES_KEY, id, updatedItem, false, nowMs);
            if (updatedItem.mobile || updatedItem.alternateMobile) {
              syncMobilePassesForNumbers(
                [updatedItem.mobile || '', updatedItem.alternateMobile || ''],
                { msSnapshot: nextList }
              ).catch(() => {});
            }
          }
        } catch (err) {
          console.warn(`Firestore update note (marksheets/${id}):`, err);
          if (updatedItem) {
            saveOverrideRecord(MARKSHEETS_OVERRIDES_KEY, id, updatedItem, true, nowMs);
          }
        }
      }
      setCloudNotice(
        nextPublished
          ? `Marksheet published for ${target?.studentName || 'student'}.`
          : `Marksheet unpublished for ${target?.studentName || 'student'}.`
      );
    },
    [isAdmin, loggedInStaff, marksheets, hasFirestoreAdmin, user, syncMobilePassesForNumbers]
  );

  const setMarksheetApprovalStatus = useCallback(
    async (id: string, nextStatus: ApprovalStatus) => {
      if (!isAdmin) return;
      const approved = nextStatus === 'Approved';
      const target = marksheets.find((m) => m.id === id);
      const updatedItem: MarksheetRecord | null = target
        ? {
            ...target,
            downloadApproved: approved,
            approvalStatus: nextStatus,
            isPublished: approved ? true : nextStatus === 'Rejected' ? false : target.isPublished,
          }
        : null;
      const nextList = updatedItem
        ? marksheets.map((m) => (m.id === id ? updatedItem : m))
        : marksheets;
      setMarksheets(nextList);

      const nowMs = Date.now();
      if (updatedItem) {
        saveOverrideRecord(MARKSHEETS_OVERRIDES_KEY, id, updatedItem, !hasFirestoreAdmin, nowMs);
      }

      if (hasFirestoreAdmin && user) {
        try {
          const ref = doc(db, 'marksheets', id);
          const snap = await getDoc(ref);
          if (snap.exists()) {
            await updateDoc(ref, {
              downloadApproved: approved,
              approvalStatus: nextStatus,
              ...(approved ? { isPublished: true } : {}),
              ...(nextStatus === 'Rejected' ? { isPublished: false } : {}),
              updatedAt: serverTimestamp(),
            });
          } else if (updatedItem) {
            await setDoc(ref, {
              ...buildMarksheetFirestoreFields(updatedItem),
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
              createdBy: user.uid,
            });
          }
          if (updatedItem) {
            saveOverrideRecord(MARKSHEETS_OVERRIDES_KEY, id, updatedItem, false, nowMs);
            if (updatedItem.mobile || updatedItem.alternateMobile) {
              syncMobilePassesForNumbers(
                [updatedItem.mobile || '', updatedItem.alternateMobile || ''],
                { msSnapshot: nextList }
              ).catch(() => {});
            }
          }
        } catch (err) {
          console.warn(`Firestore update note (marksheets/${id}):`, err);
          if (updatedItem) {
            saveOverrideRecord(MARKSHEETS_OVERRIDES_KEY, id, updatedItem, true, nowMs);
          }
        }
      }
      setCloudNotice(
        nextStatus === 'Approved'
          ? 'Marksheet approved & unlocked for download.'
          : nextStatus === 'Rejected'
          ? 'Marksheet rejected by Admin.'
          : 'Marksheet moved to Pending.'
      );
    },
    [isAdmin, hasFirestoreAdmin, user, marksheets, syncMobilePassesForNumbers]
  );

  const toggleMarksheetDownloadApproval = useCallback(
    async (id: string, nextApproved: boolean) => {
      return setMarksheetApprovalStatus(id, nextApproved ? 'Approved' : 'Pending');
    },
    [setMarksheetApprovalStatus]
  );

  const deleteMarksheet = useCallback(
    async (id: string) => {
      if (!isAdmin) return;
      const target = marksheets.find((m) => m.id === id);
      const nextList = marksheets.filter((m) => m.id !== id);
      setMarksheets(nextList);
      removeOverrideRecord(MARKSHEETS_OVERRIDES_KEY, id);
      await recordDeletedIds([id]);
      if (hasFirestoreAdmin) {
        try {
          await deleteDoc(doc(db, 'marksheets', id));
        } catch {
          // local default
        }
        if (target?.mobile || target?.alternateMobile) {
          syncMobilePassesForNumbers([target.mobile || '', target.alternateMobile || ''], {
            msSnapshot: nextList,
          }).catch(() => {});
        }
      }
      setCloudNotice('Marksheet deleted.');
    },
    [isAdmin, hasFirestoreAdmin, marksheets, recordDeletedIds, syncMobilePassesForNumbers]
  );

  // Certificates CRUD + 3-State Approval
  const saveCertificate = useCallback(
    async (
      cert: Omit<AppreciationCertificate, 'id'> & { id?: string },
      options?: SaveApprovalOptions
    ) => {
      const forcePending = Boolean(options?.forcePending);
      const isSample = cert.id?.startsWith('cert-');
      const id = cert.id && !isSample && !forcePending ? cert.id : makeId('cawd');
      const nextStatus: ApprovalStatus = forcePending
        ? 'Pending'
        : isAdmin
        ? resolveApprovalStatus(cert.approvalStatus, cert.downloadApproved ?? true)
        : 'Pending';
      const approvedBool = nextStatus === 'Approved';

      const full: AppreciationCertificate = {
        ...cert,
        id,
        mobile: (cert.mobile || '').trim(),
        alternateMobile: (cert.alternateMobile || '').trim(),
        email: (cert.email || '').trim(),
        downloadApproved: approvedBool,
        approvalStatus: nextStatus,
      };

      const nextList = certificates.some((c) => c.id === id)
        ? certificates.map((c) => (c.id === id ? full : c))
        : [full, ...certificates];
      setCertificates(nextList);

      const nowMs = Date.now();
      saveOverrideRecord(CERTIFICATES_OVERRIDES_KEY, id, full, true, nowMs);

      const cloudApproved = hasFirestoreAdmin && !forcePending ? approvedBool : false;
      const cloudStatus: ApprovalStatus = cloudApproved ? 'Approved' : 'Pending';
      const creatorId = user?.emailVerified ? user.uid : 'public-portal';

      let savedToCloud = false;
      if (hasFirestoreAdmin || forcePending) {
        try {
          const ref = doc(db, 'certificates', id);
          const payload = buildCertificateFirestoreFields({
            ...full,
            downloadApproved: cloudApproved,
            approvalStatus: cloudStatus,
          });
          if (hasFirestoreAdmin && user && cert.id && !isSample) {
            const snap = await getDoc(ref);
            if (snap.exists()) {
              await updateDoc(ref, {
                ...payload,
                updatedAt: serverTimestamp(),
              });
            } else {
              await setDoc(ref, {
                ...payload,
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp(),
                createdBy: creatorId,
              });
            }
          } else {
            await setDoc(ref, {
              ...payload,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
              createdBy: creatorId,
            });
          }
          savedToCloud = true;
          saveOverrideRecord(CERTIFICATES_OVERRIDES_KEY, id, full, !hasFirestoreAdmin && approvedBool, nowMs);
          if (hasFirestoreAdmin && cloudApproved && (full.mobile || full.alternateMobile)) {
            syncMobilePassesForNumbers([full.mobile || '', full.alternateMobile || ''], {
              certSnapshot: nextList,
            }).catch(() => {});
          }
        } catch (err) {
          console.warn(`Firestore write note (certificates/${id}):`, err);
        }
      }
      setCloudNotice(
        approvedBool
          ? 'Appreciation Certificate saved & approved for download.'
          : 'Certificate submitted & synced to Cloud — Pending for Admin Approval.'
      );
      return { savedToCloud, certificate: full };
    },
    [isAdmin, hasFirestoreAdmin, user, certificates, syncMobilePassesForNumbers]
  );

  const setCertificateApprovalStatus = useCallback(
    async (id: string, nextStatus: ApprovalStatus) => {
      if (!isAdmin) return;
      const approved = nextStatus === 'Approved';
      const target = certificates.find((c) => c.id === id);
      const updatedItem: AppreciationCertificate | null = target
        ? { ...target, downloadApproved: approved, approvalStatus: nextStatus }
        : null;
      const nextList = updatedItem
        ? certificates.map((c) => (c.id === id ? updatedItem : c))
        : certificates;
      setCertificates(nextList);

      const nowMs = Date.now();
      if (updatedItem) {
        saveOverrideRecord(CERTIFICATES_OVERRIDES_KEY, id, updatedItem, !hasFirestoreAdmin, nowMs);
      }

      if (hasFirestoreAdmin && user) {
        try {
          const ref = doc(db, 'certificates', id);
          const snap = await getDoc(ref);
          if (snap.exists()) {
            await updateDoc(ref, {
              downloadApproved: approved,
              approvalStatus: nextStatus,
              updatedAt: serverTimestamp(),
            });
          } else if (updatedItem) {
            await setDoc(ref, {
              ...buildCertificateFirestoreFields(updatedItem),
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
              createdBy: user.uid,
            });
          }
          if (updatedItem) {
            saveOverrideRecord(CERTIFICATES_OVERRIDES_KEY, id, updatedItem, false, nowMs);
            if (updatedItem.mobile || updatedItem.alternateMobile) {
              syncMobilePassesForNumbers(
                [updatedItem.mobile || '', updatedItem.alternateMobile || ''],
                { certSnapshot: nextList }
              ).catch(() => {});
            }
          }
        } catch (err) {
          console.warn(`Firestore update note (certificates/${id}):`, err);
          if (updatedItem) {
            saveOverrideRecord(CERTIFICATES_OVERRIDES_KEY, id, updatedItem, true, nowMs);
          }
        }
      }
      setCloudNotice(
        nextStatus === 'Approved'
          ? 'Appreciation Certificate approved for download.'
          : nextStatus === 'Rejected'
          ? 'Appreciation Certificate rejected by Admin.'
          : 'Appreciation Certificate moved to Pending.'
      );
    },
    [isAdmin, hasFirestoreAdmin, user, certificates, syncMobilePassesForNumbers]
  );

  const toggleCertificateDownloadApproval = useCallback(
    async (id: string, nextApproved: boolean) => {
      return setCertificateApprovalStatus(id, nextApproved ? 'Approved' : 'Pending');
    },
    [setCertificateApprovalStatus]
  );

  const deleteCertificate = useCallback(
    async (id: string) => {
      if (!isAdmin) return;
      const target = certificates.find((c) => c.id === id);
      const nextList = certificates.filter((c) => c.id !== id);
      setCertificates(nextList);
      removeOverrideRecord(CERTIFICATES_OVERRIDES_KEY, id);
      await recordDeletedIds([id]);
      if (hasFirestoreAdmin) {
        try {
          await deleteDoc(doc(db, 'certificates', id));
        } catch (err) {
          console.warn(`Firestore delete note (certificates/${id}):`, err);
        }
        if (target?.mobile || target?.alternateMobile) {
          syncMobilePassesForNumbers([target.mobile || '', target.alternateMobile || ''], {
            certSnapshot: nextList,
          }).catch(() => {});
        }
      }
      setCloudNotice('Certificate deleted.');
    },
    [isAdmin, hasFirestoreAdmin, certificates, recordDeletedIds, syncMobilePassesForNumbers]
  );

  // Leadership Profiles CRUD
  const saveLeadershipProfile = useCallback(
    async (leader: Omit<LeadershipProfile, 'id'> & { id?: string }) => {
      const id = leader.id || makeId('leader');
      const full: LeadershipProfile = {
        ...leader,
        id,
        mobile: (leader.mobile || '').trim(),
        alternateMobile: (leader.alternateMobile || '').trim(),
        email: (leader.email || '').trim(),
        seniorityRank: Math.max(1, Math.min(20, Number(leader.seniorityRank) || 1)),
      };

      const deletedIds = readDeletedLeadershipIds();
      if (deletedIds.has(id)) {
        deletedIds.delete(id);
        writeDeletedLeadershipIds(deletedIds);
      }

      setLeadershipList((prev) => {
        const exists = prev.some((l) => l.id === id);
        const updated = exists ? prev.map((l) => (l.id === id ? full : l)) : [...prev, full];
        const sorted = [...updated].sort((a, b) => a.seniorityRank - b.seniorityRank);
        saveCachedLeadership(sorted);
        return sorted;
      });
      setLeadershipReady(true);

      const nowMs = Date.now();
      saveOverrideRecord(LEADERSHIP_OVERRIDES_KEY, id, full, !hasFirestoreAdmin, nowMs);

      let savedToCloud = false;
      if (hasFirestoreAdmin && user) {
        try {
          const ref = doc(db, 'leadership', id);
          const snap = await getDoc(ref);
          const commonFields = buildLeadershipFirestoreFields(full);
          if (snap.exists()) {
            await updateDoc(ref, {
              ...commonFields,
              updatedAt: serverTimestamp(),
            });
          } else {
            await setDoc(ref, {
              ...commonFields,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
              createdBy: user.uid,
            });
          }
          savedToCloud = true;
          saveOverrideRecord(LEADERSHIP_OVERRIDES_KEY, id, full, false, nowMs);
        } catch (err) {
          console.warn(`Firestore write note (leadership/${id}):`, err);
          saveOverrideRecord(LEADERSHIP_OVERRIDES_KEY, id, full, true, nowMs);
        }
      }
      setCloudNotice('Leadership profile & seniority updated.');
      return { savedToCloud, leader: full };
    },
    [hasFirestoreAdmin, user]
  );

  const deleteLeadershipProfile = useCallback(
    async (id: string) => {
      if (!isAdmin) return;
      const deletedIds = readDeletedLeadershipIds();
      deletedIds.add(id);
      writeDeletedLeadershipIds(deletedIds);
      removeOverrideRecord(LEADERSHIP_OVERRIDES_KEY, id);
      await recordDeletedIds([id]);

      setLeadershipList((prev) => {
        const next = prev.filter((l) => l.id !== id);
        saveCachedLeadership(next);
        return next;
      });
      if (hasFirestoreAdmin) {
        try {
          await deleteDoc(doc(db, 'leadership', id));
        } catch {
          // default item
        }
      }
      setCloudNotice('Leadership profile deleted.');
    },
    [isAdmin, hasFirestoreAdmin, recordDeletedIds]
  );

  // Logos CRUD (supports independent 'school' and 'staff-icard' targets)
  const uploadSchoolLogo = useCallback(
    async (label: string, logoDataUrl: string, target: 'school' | 'staff-icard' = 'school') => {
      if (!isAdmin) return;
      const id = makeId(target === 'staff-icard' ? 'icardlogo' : 'logo');
      const normalizedTarget: 'school' | 'staff-icard' =
        target === 'staff-icard' ? 'staff-icard' : 'school';
      const entry: SchoolLogoEntry = {
        id,
        label,
        logoDataUrl,
        isActive: true,
        target: normalizedTarget,
      };
      const sameTarget = (l: SchoolLogoEntry) =>
        (l.target === 'staff-icard' ? 'staff-icard' : 'school') === normalizedTarget;

      const updatedExisting = schoolLogos.map((l) =>
        sameTarget(l) ? { ...l, isActive: false } : l
      );
      setSchoolLogos([...updatedExisting, entry]);

      const nowMs = Date.now();
      updatedExisting.forEach((l) => {
        if (sameTarget(l)) {
          saveOverrideRecord(LOGOS_OVERRIDES_KEY, l.id, l, !hasFirestoreAdmin, nowMs);
        }
      });
      saveOverrideRecord(LOGOS_OVERRIDES_KEY, id, entry, !hasFirestoreAdmin, nowMs);

      if (hasFirestoreAdmin && user) {
        try {
          for (const existing of schoolLogos) {
            if (sameTarget(existing) && existing.isActive) {
              const ref = doc(db, 'school_logos', existing.id);
              const snap = await getDoc(ref);
              if (snap.exists()) {
                await updateDoc(ref, {
                  label: existing.label.slice(0, 100),
                  logoDataUrl: existing.logoDataUrl.slice(0, 250000),
                  isActive: false,
                  target: normalizedTarget,
                  updatedAt: serverTimestamp(),
                });
              }
              saveOverrideRecord(
                LOGOS_OVERRIDES_KEY,
                existing.id,
                { ...existing, isActive: false, target: normalizedTarget },
                false,
                nowMs
              );
            }
          }
          await setDoc(doc(db, 'school_logos', id), {
            label: label.slice(0, 100),
            logoDataUrl: logoDataUrl.slice(0, 250000),
            isActive: true,
            target: normalizedTarget,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
            createdBy: user.uid,
          });
          saveOverrideRecord(LOGOS_OVERRIDES_KEY, id, entry, false, nowMs);
        } catch (err) {
          console.warn(`Firestore create note (school_logos/${id}):`, err);
        }
      }
      setCloudNotice(
        normalizedTarget === 'staff-icard'
          ? 'New Staff I-Card logo uploaded & activated.'
          : 'New school logo uploaded & activated.'
      );
    },
    [isAdmin, hasFirestoreAdmin, user, schoolLogos]
  );

  const activateSchoolLogo = useCallback(
    async (id: string | 'default', target: 'school' | 'staff-icard' = 'school') => {
      if (!isAdmin) return;
      const normalizedTarget: 'school' | 'staff-icard' =
        target === 'staff-icard' ? 'staff-icard' : 'school';
      const sameTarget = (l: SchoolLogoEntry) =>
        (l.target === 'staff-icard' ? 'staff-icard' : 'school') === normalizedTarget;

      if (id === 'default' && normalizedTarget === 'staff-icard') {
        setDefaultStaffIcardLogoDeleted(false);
        await unrecordDeletedIds([DEFAULT_STAFF_ICARD_LOGO_ID]);
      }

      const updatedLogos = schoolLogos.map((l) =>
        sameTarget(l) ? { ...l, isActive: id !== 'default' && l.id === id } : l
      );
      setSchoolLogos(updatedLogos);

      const nowMs = Date.now();
      updatedLogos.forEach((l) => {
        if (sameTarget(l)) {
          saveOverrideRecord(LOGOS_OVERRIDES_KEY, l.id, l, !hasFirestoreAdmin, nowMs);
        }
      });

      if (hasFirestoreAdmin && user) {
        try {
          for (const existing of schoolLogos) {
            if (!sameTarget(existing)) continue;
            const shouldBeActive = id !== 'default' && existing.id === id;
            if (existing.isActive !== shouldBeActive) {
              const ref = doc(db, 'school_logos', existing.id);
              const snap = await getDoc(ref);
              if (snap.exists()) {
                await updateDoc(ref, {
                  label: existing.label.slice(0, 100),
                  logoDataUrl: existing.logoDataUrl.slice(0, 250000),
                  isActive: shouldBeActive,
                  target: normalizedTarget,
                  updatedAt: serverTimestamp(),
                });
              } else {
                await setDoc(ref, {
                  label: existing.label.slice(0, 100),
                  logoDataUrl: existing.logoDataUrl.slice(0, 250000),
                  isActive: shouldBeActive,
                  target: normalizedTarget,
                  createdAt: serverTimestamp(),
                  updatedAt: serverTimestamp(),
                  createdBy: user.uid,
                });
              }
              saveOverrideRecord(
                LOGOS_OVERRIDES_KEY,
                existing.id,
                { ...existing, isActive: shouldBeActive, target: normalizedTarget },
                false,
                nowMs
              );
            }
          }
        } catch (err) {
          console.warn(`Firestore update note (school_logos/${id}):`, err);
        }
      }
      setCloudNotice(
        normalizedTarget === 'staff-icard'
          ? id === 'default'
            ? 'Restored official Bihar Shiksha Vibhag Staff I-Card logo.'
            : 'Selected Staff I-Card logo activated.'
          : id === 'default'
          ? 'Restored official UMV Gangauli school crest.'
          : 'Selected logo activated across portal.'
      );
    },
    [isAdmin, hasFirestoreAdmin, user, schoolLogos, unrecordDeletedIds]
  );

  const deleteSchoolLogo = useCallback(
    async (id: string) => {
      if (!isAdmin) return;
      setSchoolLogos((prev) => prev.filter((l) => l.id !== id));
      removeOverrideRecord(LOGOS_OVERRIDES_KEY, id);
      await recordDeletedIds([id]);
      if (hasFirestoreAdmin) {
        try {
          await deleteDoc(doc(db, 'school_logos', id));
        } catch (err) {
          console.warn(`Firestore delete note (school_logos/${id}):`, err);
        }
      }
      setCloudNotice('Old uploaded logo deleted.');
    },
    [isAdmin, hasFirestoreAdmin, recordDeletedIds]
  );

  const deleteDefaultStaffIcardLogo = useCallback(async () => {
    if (!isAdmin) return;
    setDefaultStaffIcardLogoDeleted(true);
    await recordDeletedIds([DEFAULT_STAFF_ICARD_LOGO_ID]);
    setCloudNotice('Default Staff I-Card logo deleted. Upload a new logo or restore anytime.');
  }, [isAdmin, recordDeletedIds]);

  return {
    user,
    authReady,
    adminSessionId,
    isAdmin,
    hasFirestoreAdmin,
    pendingCloudCount,
    lastCloudSyncAt,
    authErrorInfo,
    clearAuthErrorInfo,
    loginWithGoogle,
    syncAllToCloud,
    refreshFromCloud,
    exportPortalSnapshot,
    importAndSyncPortalSnapshot,
    claimAdminCredentials,
    loginWithAdminCredentials,
    resetAdminCredentials,
    logout,
    loggedInStaff,
    loginStaff,
    claimStaffFirstTimePassword,
    logoutStaff,
    cloudNotice,
    setCloudNotice,
    settings,
    staffList,
    admissions,
    examSchedules,
    marksheets,
    notices,
    holidays,
    syllabusList,
    occasions,
    leadershipList,
    leadershipReady,
    schoolLogos: portalSchoolLogos,
    staffIcardLogos,
    activeLogoUrl,
    activeStaffIcardLogoUrl,
    defaultStaffIcardLogoDeleted,
    certificates,
    registeredMobiles,
    verifiedDownloadUser,
    verifyMobileForDownload,
    clearVerifiedDownloadUser,
    saveRegisteredMobile,
    deleteRegisteredMobile,
    registerStaffMember,
    submitStaffCardRequest,
    updateStaffMember,
    assignClassTeacher,
    setStaffLoginPassword,
    setStaffApprovalStatus,
    toggleStaffDownloadApproval,
    deleteStaffMember,
    submitAdmission,
    submitStudentCardRequest,
    updateAdmission,
    approveAdmission,
    setAdmissionApprovalStatus,
    toggleAdmissionDownloadApproval,
    deleteAdmission,
    addOccasionPhoto,
    updateOccasionPhoto,
    deleteOccasionPhoto,
    addNotice,
    updateNotice,
    deleteNotice,
    addHoliday,
    updateHoliday,
    deleteHoliday,
    updateSchoolTimings,
    addSyllabus,
    deleteSyllabus,
    addExamSchedule,
    setExamApprovalStatus,
    toggleExamDownloadApproval,
    deleteExamSchedule,
    saveMarksheet,
    togglePublishMarksheet,
    setMarksheetApprovalStatus,
    toggleMarksheetDownloadApproval,
    deleteMarksheet,
    saveCertificate,
    setCertificateApprovalStatus,
    toggleCertificateDownloadApproval,
    deleteCertificate,
    saveLeadershipProfile,
    deleteLeadershipProfile,
    uploadSchoolLogo,
    activateSchoolLogo,
    deleteSchoolLogo,
    deleteDefaultStaffIcardLogo,
  };
}

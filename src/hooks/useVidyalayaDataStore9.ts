import { useEffect, useState, useCallback, useMemo } from 'react';
import { User, onAuthStateChanged } from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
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
import { DEFAULT_SCHOOL_LOGO } from '../data/logoDefaults';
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
} from '../utils/adminAuthClient';
import {
  claimStaffPassword,
  clearStaffBearerToken,
  deleteStaffRecordOnServer,
  loginStaffWithCredentials,
  setStaffPasswordByAdmin,
  syncStaffRecordToServer,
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
  pranNumber: string;
  mobile: string;
  alternateMobile?: string;
  bloodGroup?: string;
  email?: string;
  correspondenceAddress?: string;
  photoDataUrl?: string;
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
  'staff-2': 'Class 10',
  'staff-3': 'Class 9',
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
const SETTINGS_CACHE_KEY = 'umvg_settings_cache_v1';
const LOGOS_CACHE_KEY = 'umvg_logos_cache_v2';
const LEGACY_LOGO_CUTOFF_MS = Date.parse('2026-12-15T07:32:00Z');
const ADMISSIONS_CACHE_KEY = 'umvg_admissions_cache_v1';
const STAFF_CACHE_KEY = 'umvg_staff_cache_v1';
const MARKSHEETS_CACHE_KEY = 'umvg_marksheets_cache_v1';
const CERTIFICATES_CACHE_KEY = 'umvg_certificates_cache_v1';
const OCCASIONS_CACHE_KEY = 'umvg_occasions_cache_v1';
const OCCASIONS_DELETED_KEY = 'umvg_occasions_deleted_v1';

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
      (l) => Boolean(l?.logoDataUrl) && !l.logoDataUrl.includes('IMG_65fcd7d3')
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
    const source = cached ?? DEFAULT_STAFF;
    return source.map((s) => {
      const defaultCls = DEFAULT_CLASS_TEACHER_MAP[s.id] || '';
      const hasExplicitApproval =
        s.approvalStatus === 'Approved' ||
        s.approvalStatus === 'Pending' ||
        s.approvalStatus === 'Rejected' ||
        typeof s.downloadApproved === 'boolean';
      const approved = hasExplicitApproval ? s.downloadApproved ?? s.approvalStatus === 'Approved' : true;
      return {
        ...s,
        downloadApproved: approved,
        approvalStatus: resolveApprovalStatus(s.approvalStatus, approved),
        isClassTeacher: s.isClassTeacher ?? Boolean(defaultCls),
        assignedClass: s.assignedClass ?? defaultCls,
      };
    });
  });
  const [admissions, setAdmissions] = useState<AdmissionRecord[]>(() => {
    const cached = readCachedArray<AdmissionRecord>(ADMISSIONS_CACHE_KEY);
    if (cached) {
      return cached.map((a) => {
        const status = resolveApprovalStatus(
          a.approvalStatus || a.status,
          a.downloadApproved ?? a.status === 'Approved'
        );
        return {
          ...a,
          status,
          approvalStatus: status,
          downloadApproved: status === 'Approved',
        };
      });
    }
    return [
      ...DEFAULT_ADMISSIONS.map((a) => {
        const status = resolveApprovalStatus(a.approvalStatus || a.status, a.downloadApproved ?? a.status === 'Approved');
        return {
          ...a,
          status,
          approvalStatus: status,
          downloadApproved: status === 'Approved',
        };
      }),
      ...SEEDED_EXTRA_ADMISSIONS,
    ];
  });
  const [examSchedules, setExamSchedules] = useState<ExamSchedule[]>(
    DEFAULT_EXAM_SCHEDULES.map((e) => {
      const approved = e.downloadApproved ?? true;
      return {
        ...e,
        downloadApproved: approved,
        approvalStatus: resolveApprovalStatus(e.approvalStatus, approved),
      };
    })
  );
  const [marksheets, setMarksheets] = useState<MarksheetRecord[]>(() => {
    const cached = readCachedArray<MarksheetRecord>(MARKSHEETS_CACHE_KEY);
    if (cached) {
      return cached.map((m) => {
        const approved = m.downloadApproved ?? m.isPublished;
        return {
          ...m,
          downloadApproved: approved,
          approvalStatus: resolveApprovalStatus(m.approvalStatus, approved),
        };
      });
    }
    return [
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
  });
  const [notices, setNotices] = useState<SchoolNotice[]>(DEFAULT_NOTICES);
  const [holidays, setHolidays] = useState<HolidayEntry[]>(DEFAULT_HOLIDAYS);
  const [syllabusList, setSyllabusList] = useState<SyllabusEntry[]>(DEFAULT_SYLLABUS);
  const [occasions, setOccasions] = useState<OccasionPhoto[]>(() => {
    const cached = readCachedOccasions();
    if (cached !== null) return cached;
    const deletedIds = readDeletedOccasionIds();
    return DEFAULT_OCCASIONS.filter((o) => !deletedIds.has(o.id));
  });
  const [cachedLeadership] = useState<LeadershipProfile[] | null>(() => readCachedLeadership());
  const [leadershipList, setLeadershipList] = useState<LeadershipProfile[]>(
    () => cachedLeadership ?? DEFAULT_LEADERSHIP
  );
  const [leadershipReady, setLeadershipReady] = useState<boolean>(() => cachedLeadership !== null);
  const [schoolLogos, setSchoolLogos] = useState<SchoolLogoEntry[]>(() => readCachedLogos() ?? []);
  const [legacyLogoIds, setLegacyLogoIds] = useState<string[]>([]);
  const [certificates, setCertificates] = useState<AppreciationCertificate[]>(() => {
    const cached = readCachedArray<AppreciationCertificate>(CERTIFICATES_CACHE_KEY);
    const source = cached ?? DEFAULT_CERTIFICATES;
    return source.map((c) => {
      const approved = c.downloadApproved ?? true;
      return {
        ...c,
        downloadApproved: approved,
        approvalStatus: resolveApprovalStatus(c.approvalStatus, approved),
      };
    });
  });
  const [registeredMobiles, setRegisteredMobiles] = useState<RegisteredMobileUser[]>(
    DEFAULT_REGISTERED_MOBILES
  );

  const [verifiedDownloadUser, setVerifiedDownloadUser] = useState<{
    fullName: string;
    mobile: string;
    role: string;
  } | null>(null);

  const [cloudNotice, setCloudNotice] = useState<string>('');

  const loggedInStaff = useMemo(
    () => (loggedInStaffId ? staffList.find((s) => s.id === loggedInStaffId) || null : null),
    [loggedInStaffId, staffList]
  );

  const activeLogoUrl = useMemo(() => {
    const active = schoolLogos.find((l) => l.isActive);
    return active?.logoDataUrl || DEFAULT_SCHOOL_LOGO;
  }, [schoolLogos]);

  useEffect(() => {
    writeCachedArray(STAFF_CACHE_KEY, staffList);
  }, [staffList]);

  useEffect(() => {
    writeCachedArray(ADMISSIONS_CACHE_KEY, admissions);
  }, [admissions]);

  useEffect(() => {
    writeCachedArray(MARKSHEETS_CACHE_KEY, marksheets);
  }, [marksheets]);

  useEffect(() => {
    writeCachedArray(CERTIFICATES_CACHE_KEY, certificates);
  }, [certificates]);

  useEffect(() => {
    saveCachedOccasions(occasions);
  }, [occasions]);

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
        doc(db, 'school_settings', 'main'),
        (snap) => {
          if (snap.exists()) {
            const data = snap.data() as SchoolSettings;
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
        query(collection(db, 'staff_public'), limit(50)),
        (snap) => {
          if (!snap.empty) {
            const items: StaffMember[] = snap.docs.map((d) => {
              const raw = d.data() as Omit<StaffMember, 'id'>;
              const isPrincipalRow = d.id === 'staff-1' || raw.teacherType === 'Principal';
              const needsPrincipalFix = isPrincipalRow && raw.name === 'Smt. Sunita Kumari';
              const resolvedDoj = formatAnyDateToDdMmYyyy(raw.dateOfJoining, raw.joiningYear);
              const cleanedMobile =
                normalizeMobileDigits(raw.mobileForIdCard) === '9835411204'
                  ? '+91 94318 52104'
                  : raw.mobileForIdCard;
              const defaultCls = DEFAULT_CLASS_TEACHER_MAP[d.id] || '';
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
              const approved =
                typeof raw.downloadApproved === 'boolean'
                  ? raw.downloadApproved
                  : raw.approvalStatus === 'Approved'
                  ? true
                  : raw.isActive === true;
              const approvalStatus = resolveApprovalStatus(raw.approvalStatus, approved);

              return {
                ...raw,
                id: d.id,
                name: needsPrincipalFix ? DEFAULT_PRINCIPAL_NAME : raw.name,
                nameHi: needsPrincipalFix ? DEFAULT_PRINCIPAL_NAME_HI : raw.nameHi,
                dateOfJoining: resolvedDoj,
                joiningYear: extractYearFromDdMmYyyy(resolvedDoj, raw.joiningYear || '2024'),
                teacherType: (raw.teacherType || 'BPSC TRE').trim(),
                bloodGroup: (raw.bloodGroup || '').trim(),
                pranNumber: raw.pranNumber || '',
                mobileForIdCard: cleanedMobile,
                alternateMobile: stripRemovedHelpline(raw.alternateMobile),
                email: raw.email || '',
                downloadApproved: approvalStatus === 'Approved',
                approvalStatus,
                isClassTeacher: resolvedIsClassTeacher,
                assignedClass: resolvedAssignedClass,
              };
            });
            items.sort((a, b) => (a.order ?? 99) - (b.order ?? 99));
            setStaffList(items);
          }
        },
        (err) => console.warn('Staff sync note:', err.message)
      )
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, 'notices'), limit(50)),
        (snap) => {
          if (!snap.empty) {
            setNotices(
              snap.docs.map((d) => ({ ...(d.data() as Omit<SchoolNotice, 'id'>), id: d.id }))
            );
          }
        },
        (err) => console.warn('Notices sync note:', err.message)
      )
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, 'holidays'), limit(60)),
        (snap) => {
          if (!snap.empty) {
            const items = snap.docs.map((d) => ({
              ...(d.data() as Omit<HolidayEntry, 'id'>),
              id: d.id,
            }));
            items.sort((a, b) => a.startDate.localeCompare(b.startDate));
            setHolidays(items);
          }
        },
        (err) => console.warn('Holidays sync note:', err.message)
      )
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, 'syllabus'), limit(60)),
        (snap) => {
          if (!snap.empty) {
            setSyllabusList(
              snap.docs.map((d) => ({ ...(d.data() as Omit<SyllabusEntry, 'id'>), id: d.id }))
            );
          }
        },
        (err) => console.warn('Syllabus sync note:', err.message)
      )
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, 'exam_schedules'), limit(40)),
        (snap) => {
          if (!snap.empty) {
            setExamSchedules(
              snap.docs.map((d) => {
                const raw = d.data() as Omit<ExamSchedule, 'id'>;
                const approved = raw.downloadApproved ?? true;
                const approvalStatus = resolveApprovalStatus(raw.approvalStatus, approved);
                return {
                  ...raw,
                  id: d.id,
                  downloadApproved: approvalStatus === 'Approved',
                  approvalStatus,
                };
              })
            );
          }
        },
        (err) => console.warn('Exam schedules sync note:', err.message)
      )
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, 'occasions'), limit(40)),
        (snap) => {
          const deletedIds = readDeletedOccasionIds();
          if (!snap.empty) {
            const merged = new Map<string, OccasionPhoto>();
            DEFAULT_OCCASIONS.forEach((d) => {
              if (!deletedIds.has(d.id)) merged.set(d.id, d);
            });
            snap.docs.forEach((d) => {
              if (!deletedIds.has(d.id)) {
                merged.set(d.id, {
                  ...(d.data() as Omit<OccasionPhoto, 'id'>),
                  id: d.id,
                });
              }
            });
            const items = Array.from(merged.values()).sort((a, b) =>
              b.eventDate.localeCompare(a.eventDate)
            );
            setOccasions(items);
            saveCachedOccasions(items);
          } else if (readCachedOccasions() === null) {
            setOccasions(DEFAULT_OCCASIONS.filter((d) => !deletedIds.has(d.id)));
          }
        },
        (err) => console.warn('Occasions sync note:', err.message)
      )
    );

    const leadershipFallbackTimer = setTimeout(() => {
      setLeadershipReady(true);
    }, 3000);

    unsubs.push(
      onSnapshot(
        query(collection(db, 'leadership'), limit(20)),
        (snap) => {
          const deletedIds = readDeletedLeadershipIds();
          if (!snap.empty) {
            const cloudMap = new Map<string, LeadershipProfile>();
            snap.docs.forEach((d) => {
              const raw = d.data() as Omit<LeadershipProfile, 'id'>;
              const isPrincipalLeader =
                d.id === 'leader-principal' || raw.authorityLevel === 'Principal';
              const needsPrincipalFix = isPrincipalLeader && raw.name === 'Smt. Sunita Kumari';
              cloudMap.set(d.id, {
                ...raw,
                id: d.id,
                name: needsPrincipalFix ? DEFAULT_PRINCIPAL_NAME : raw.name,
                nameHi: needsPrincipalFix ? DEFAULT_PRINCIPAL_NAME_HI : raw.nameHi,
              });
            });
            const merged = new Map<string, LeadershipProfile>();
            DEFAULT_LEADERSHIP.forEach((d) => {
              if (!deletedIds.has(d.id)) merged.set(d.id, d);
            });
            cloudMap.forEach((val, key) => merged.set(key, val));
            const sorted = Array.from(merged.values()).sort(
              (a, b) => a.seniorityRank - b.seniorityRank
            );
            setLeadershipList(sorted);
            saveCachedLeadership(sorted);
          } else if (!readCachedLeadership()) {
            const defaults = DEFAULT_LEADERSHIP.filter((d) => !deletedIds.has(d.id));
            setLeadershipList(defaults);
          }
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
        query(collection(db, 'school_logos'), limit(25)),
        (snap) => {
          const logos: SchoolLogoEntry[] = [];
          const staleIds: string[] = [];
          snap.docs.forEach((d) => {
            const raw = d.data() as Omit<SchoolLogoEntry, 'id'> & {
              createdAt?: { toMillis?: () => number } | null;
            };
            const createdAtMs =
              typeof raw.createdAt?.toMillis === 'function' ? raw.createdAt.toMillis() : 0;
            const isLegacyLogo =
              !raw.logoDataUrl ||
              raw.logoDataUrl.includes('IMG_65fcd7d3') ||
              (!d.metadata.hasPendingWrites &&
                ((createdAtMs > 0 && createdAtMs < LEGACY_LOGO_CUTOFF_MS) ||
                  createdAtMs === 0));
            if (isLegacyLogo) {
              staleIds.push(d.id);
            } else {
              logos.push({
                label: raw.label,
                logoDataUrl: raw.logoDataUrl,
                isActive: raw.isActive,
                id: d.id,
              });
            }
          });
          setLegacyLogoIds(staleIds);
          setSchoolLogos(logos);
          saveCachedLogos(logos);
        },
        (err) => console.warn('School logos sync note:', err.message)
      )
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, 'certificates'), limit(50)),
        (snap) => {
          if (!snap.empty) {
            const cloudItems: AppreciationCertificate[] = snap.docs.map((d) => {
              const raw = d.data() as Omit<AppreciationCertificate, 'id'>;
              const needsPrincipalFix =
                raw.recipientRole === 'Principal' && raw.recipientName === 'Smt. Sunita Kumari';
              const approved = raw.downloadApproved ?? true;
              const approvalStatus = resolveApprovalStatus(raw.approvalStatus, approved);
              return {
                ...raw,
                id: d.id,
                recipientName: needsPrincipalFix ? DEFAULT_PRINCIPAL_NAME : raw.recipientName,
                recipientNameHi: needsPrincipalFix ? DEFAULT_PRINCIPAL_NAME_HI : raw.recipientNameHi,
                downloadApproved: approvalStatus === 'Approved',
                approvalStatus,
              };
            });
            setCertificates([
              ...cloudItems,
              ...DEFAULT_CERTIFICATES.map((c) => ({
                ...c,
                downloadApproved: true,
                approvalStatus: 'Approved' as ApprovalStatus,
              })),
            ]);
          }
        },
        (err) => console.warn('Certificates sync note:', err.message)
      )
    );

    return () => {
      clearTimeout(leadershipFallbackTimer);
      unsubs.forEach((fn) => fn());
    };
  }, []);

  // Auth-gated Firestore listeners
  useEffect(() => {
    if (!authReady) return;

    const marksheetsQ = hasFirestoreAdmin
      ? query(collection(db, 'marksheets'), limit(50))
      : query(collection(db, 'marksheets'), where('isPublished', '==', true), limit(50));

    const unsubMarksheets = onSnapshot(
      marksheetsQ,
      (snap) => {
        if (!snap.empty) {
          setMarksheets(
            snap.docs.map((d) => {
              const raw = d.data() as Omit<MarksheetRecord, 'id'>;
              const approved = raw.downloadApproved ?? raw.isPublished;
              const approvalStatus = resolveApprovalStatus(raw.approvalStatus, approved);
              return {
                ...raw,
                id: d.id,
                downloadApproved: approvalStatus === 'Approved',
                approvalStatus,
              };
            })
          );
        }
      },
      (err) => console.warn('Marksheets sync note:', err.message)
    );

    let unsubAdmissions = () => {};
    if (user && user.emailVerified) {
      const admQ = hasFirestoreAdmin
        ? query(collection(db, 'admissions'), limit(50))
        : query(collection(db, 'admissions'), where('createdBy', '==', user.uid), limit(50));
      unsubAdmissions = onSnapshot(
        admQ,
        (snap) => {
          if (!snap.empty) {
            setAdmissions(
              snap.docs.map((d) => {
                const raw = d.data() as Omit<AdmissionRecord, 'id'>;
                const status = resolveApprovalStatus(
                  raw.approvalStatus || raw.status,
                  raw.downloadApproved ?? raw.status === 'Approved'
                );
                return {
                  ...raw,
                  id: d.id,
                  status,
                  approvalStatus: status,
                  downloadApproved: status === 'Approved',
                };
              })
            );
          }
        },
        (err) => console.warn('Admissions sync note:', err.message)
      );
    }

    let unsubMobiles = () => {};
    if (hasFirestoreAdmin) {
      unsubMobiles = onSnapshot(
        query(collection(db, 'registered_mobiles'), limit(100)),
        (snap) => {
          if (!snap.empty) {
            setRegisteredMobiles(
              snap.docs.map((d) => ({
                ...(d.data() as Omit<RegisteredMobileUser, 'id'>),
                id: d.id,
              }))
            );
          }
        },
        (err) => console.warn('Registered mobiles sync note:', err.message)
      );
    }

    return () => {
      unsubMarksheets();
      unsubAdmissions();
      unsubMobiles();
    };
  }, [authReady, user, hasFirestoreAdmin]);

  useEffect(() => {
    if (!hasFirestoreAdmin || legacyLogoIds.length === 0) return;
    legacyLogoIds.forEach((legacyId) => {
      deleteDoc(doc(db, 'school_logos', legacyId)).catch(() => {});
    });
  }, [hasFirestoreAdmin, legacyLogoIds]);

  // Admin Auth methods
  const loginWithGoogle = useCallback(async () => {
    try {
      await signInWithGoogle();
      setCloudNotice('Signed in with Google successfully.');
    } catch (err: any) {
      setCloudNotice(err?.message || 'Google sign in failed.');
    }
  }, []);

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

  // Registered Mobile Verification for Downloads (checks primary & optional alternate numbers)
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
        // Fallback to registered directory & approved student/staff records
      }

      const inRegistry = registeredMobiles.find(
        (m) =>
          m.isActive &&
          (normalizeMobileDigits(m.mobile) === mobile ||
            (m.alternateMobile && normalizeMobileDigits(m.alternateMobile) === mobile))
      );
      if (inRegistry) {
        const verifiedObj = {
          fullName: inRegistry.fullName,
          mobile,
          role: inRegistry.role,
        };
        setVerifiedDownloadUser(verifiedObj);
        return { verified: true, user: verifiedObj };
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
      const full: RegisteredMobileUser = {
        ...entry,
        id,
        mobile: cleanMobile,
        alternateMobile: cleanAlt,
        email: cleanEmail,
      };
      setRegisteredMobiles((prev) => {
        const exists = prev.some((m) => m.id === id);
        return exists ? prev.map((m) => (m.id === id ? full : m)) : [full, ...prev];
      });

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
        } catch (err) {
          console.warn(`Firestore write note (registered_mobiles/${id}):`, err);
        }
      }
      setCloudNotice(`Registered mobile ${cleanMobile} saved.`);
      return full;
    },
    [isAdmin, hasFirestoreAdmin, user]
  );

  const deleteRegisteredMobile = useCallback(
    async (id: string, mobile?: string) => {
      if (!isAdmin) return;
      setRegisteredMobiles((prev) => prev.filter((m) => m.id !== id));
      const token = getAdminBearerToken();
      if (token && mobile) {
        fetch(`/api/admin/registered-mobiles/${normalizeMobileNumber(mobile)}`, {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${token}` },
        }).catch(() => {});
      }
      if (hasFirestoreAdmin) {
        try {
          await deleteDoc(doc(db, 'registered_mobiles', id));
        } catch {
          // ignore local-only default
        }
      }
      setCloudNotice('Registered mobile removed.');
    },
    [isAdmin, hasFirestoreAdmin]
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

      const cleanTeacherType = ((member.teacherType || 'BPSC TRE').trim() || 'BPSC TRE').slice(0, 60);
      const cleanBloodGroup = (member.bloodGroup || '').trim().slice(0, 10);

      const newMember: StaffMember = {
        ...member,
        id,
        teacherType: cleanTeacherType,
        bloodGroup: cleanBloodGroup,
        dateOfJoining: cleanDoj,
        joiningYear: derivedYear,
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
      };
      setStaffList((prev) => [...prev, newMember]);

      if (isAdmin && !forcePending) {
        syncStaffRecordToServer(newMember).catch(() => {});
      }

      if (!user || !user.emailVerified) {
        setCloudNotice(
          approvedBool
            ? 'Staff member added & synced for Staff Portal login.'
            : 'Staff I-Card request saved. Pending for Admin Approval.'
        );
        return { savedToCloud: false, member: newMember };
      }

      const cloudApproved = hasFirestoreAdmin && !forcePending ? approvedBool : false;
      const cloudStatus: ApprovalStatus = cloudApproved ? 'Approved' : 'Pending';
      const cloudIsActive = hasFirestoreAdmin && !forcePending;

      let savedToCloud = false;
      try {
        await setDoc(doc(db, 'staff_public', id), {
          staffCode: member.staffCode.slice(0, 40),
          name: member.name.slice(0, 100),
          nameHi: (member.nameHi || '').slice(0, 100),
          designation: member.designation.slice(0, 100),
          subject: member.subject.slice(0, 100),
          qualification: (member.qualification || '').slice(0, 120),
          teacherType: cleanTeacherType,
          joiningYear: derivedYear.slice(0, 20),
          dateOfJoining: cleanDoj.slice(0, 15),
          pranNumber: cleanPran.slice(0, 30),
          photoDataUrl: (member.photoDataUrl || '').slice(0, 240000),
          isActive: cloudIsActive,
          downloadApproved: cloudApproved,
          approvalStatus: cloudStatus,
          isClassTeacher: isCt,
          assignedClass: assignedCls.slice(0, 30),
          order: staffList.length + 1,
          mobileForIdCard: cleanMobile.slice(0, 30),
          alternateMobile: cleanAlt.slice(0, 20),
          bloodGroup: cleanBloodGroup,
          correspondenceAddress: (member.correspondenceAddress || '').slice(0, 250),
          email: cleanEmail.slice(0, 120),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
          createdBy: user.uid,
        });
        savedToCloud = hasFirestoreAdmin;
        setCloudNotice(
          cloudApproved
            ? 'Staff member saved.'
            : 'Staff I-Card form submitted & saved — Pending for Admin Approval.'
        );
      } catch (err) {
        console.warn(`Firestore create note (staff_public/${id}):`, err);
        setCloudNotice('Staff I-Card form submitted & saved — Pending for Admin Approval.');
      }
      return { savedToCloud, member: newMember };
    },
    [user, isAdmin, hasFirestoreAdmin, staffList.length]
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
          teacherType: ((card.teacherType || 'BPSC TRE').trim() || 'BPSC TRE').slice(0, 60),
          dateOfJoining: cleanDoj,
          joiningYear: derivedYear,
          pranNumber: card.pranNumber.trim(),
          mobileForIdCard: card.mobile.trim(),
          alternateMobile: (card.alternateMobile || '').trim(),
          bloodGroup: (card.bloodGroup || '').trim().slice(0, 10),
          correspondenceAddress: (card.correspondenceAddress || '').trim(),
          email: (card.email || '').trim(),
          photoDataUrl: card.photoDataUrl || '',
        },
        { forcePending: true }
      );
    },
    [registerStaffMember]
  );

  const updateStaffMember = useCallback(
    async (updated: StaffMember) => {
      if (!isAdmin) return;
      const cleanDoj = formatAnyDateToDdMmYyyy(updated.dateOfJoining, updated.joiningYear || '2026');
      const derivedYear = extractYearFromDdMmYyyy(cleanDoj, updated.joiningYear || '2026');
      const assignedCls = (updated.assignedClass || '').trim();
      const isCt = Boolean(assignedCls);
      const nextStatus = resolveApprovalStatus(updated.approvalStatus, updated.downloadApproved ?? true);
      const cleanTeacherType = ((updated.teacherType || 'BPSC TRE').trim() || 'BPSC TRE').slice(0, 60);
      const cleanBloodGroup = (updated.bloodGroup || '').trim().slice(0, 10);
      const normalizedUpdated: StaffMember = {
        ...updated,
        teacherType: cleanTeacherType,
        bloodGroup: cleanBloodGroup,
        dateOfJoining: cleanDoj,
        joiningYear: derivedYear,
        pranNumber: (updated.pranNumber || '').trim(),
        mobileForIdCard: (updated.mobileForIdCard || '').trim(),
        alternateMobile: (updated.alternateMobile || '').trim(),
        email: (updated.email || '').trim(),
        isClassTeacher: isCt,
        assignedClass: assignedCls,
        approvalStatus: nextStatus,
        downloadApproved: nextStatus === 'Approved',
      };
      setStaffList((prev) => prev.map((s) => (s.id === updated.id ? normalizedUpdated : s)));
      syncStaffRecordToServer(normalizedUpdated).catch(() => {});

      if (hasFirestoreAdmin) {
        try {
          const ref = doc(db, 'staff_public', updated.id);
          const snap = await getDoc(ref);
          if (snap.exists()) {
            await updateDoc(ref, {
              staffCode: normalizedUpdated.staffCode.slice(0, 40),
              name: normalizedUpdated.name.slice(0, 100),
              nameHi: (normalizedUpdated.nameHi || '').slice(0, 100),
              designation: normalizedUpdated.designation.slice(0, 100),
              subject: normalizedUpdated.subject.slice(0, 100),
              qualification: (normalizedUpdated.qualification || '').slice(0, 120),
              teacherType: cleanTeacherType,
              joiningYear: derivedYear.slice(0, 20),
              dateOfJoining: cleanDoj.slice(0, 15),
              pranNumber: (normalizedUpdated.pranNumber || '').slice(0, 30),
              photoDataUrl: (normalizedUpdated.photoDataUrl || '').slice(0, 240000),
              isActive: Boolean(normalizedUpdated.isActive),
              downloadApproved: nextStatus === 'Approved',
              approvalStatus: nextStatus,
              isClassTeacher: isCt,
              assignedClass: assignedCls.slice(0, 30),
              mobileForIdCard: (normalizedUpdated.mobileForIdCard || '').slice(0, 30),
              alternateMobile: (normalizedUpdated.alternateMobile || '').slice(0, 20),
              bloodGroup: cleanBloodGroup,
              correspondenceAddress: (normalizedUpdated.correspondenceAddress || '').slice(0, 250),
              email: (normalizedUpdated.email || '').slice(0, 120),
              updatedAt: serverTimestamp(),
            });
          }
        } catch (err) {
          console.warn(`Firestore update note (staff_public/${updated.id}):`, err);
        }
      }
      setCloudNotice(`Updated staff profile: ${normalizedUpdated.name}`);
    },
    [isAdmin, hasFirestoreAdmin]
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
      syncStaffRecordToServer(updated).catch(() => {});

      if (hasFirestoreAdmin) {
        try {
          const ref = doc(db, 'staff_public', staffId);
          const snap = await getDoc(ref);
          if (snap.exists()) {
            await updateDoc(ref, {
              isClassTeacher: isCt,
              assignedClass: cleanCls.slice(0, 30),
              updatedAt: serverTimestamp(),
            });
          }
        } catch (err) {
          console.warn(`Firestore update note (staff_public/${staffId}):`, err);
        }
      }
      setCloudNotice(
        isCt
          ? `${target.name} assigned as Class Teacher for ${cleanCls}.`
          : `Removed Class Teacher assignment from ${target.name}.`
      );
    },
    [isAdmin, hasFirestoreAdmin, staffList]
  );

  const setStaffLoginPassword = useCallback(
    async (staffId: string, password: string, reset = false) => {
      if (!isAdmin) {
        return { success: false, error: 'Admin permission required.' };
      }
      const res = await setStaffPasswordByAdmin(staffId, password, reset);
      if (res.success) {
        const target = staffList.find((s) => s.id === staffId);
        setCloudNotice(
          reset
            ? `Login password cleared for ${target?.name || 'staff member'}.`
            : `Login password updated for ${target?.name || 'staff member'}.`
        );
      }
      return res;
    },
    [isAdmin, staffList]
  );

  const setStaffApprovalStatus = useCallback(
    async (id: string, nextStatus: ApprovalStatus) => {
      if (!isAdmin) return;
      const approved = nextStatus === 'Approved';
      setStaffList((prev) =>
        prev.map((s) =>
          s.id === id
            ? {
                ...s,
                downloadApproved: approved,
                approvalStatus: nextStatus,
                isActive: approved ? true : s.isActive,
              }
            : s
        )
      );
      if (hasFirestoreAdmin) {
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
          }
        } catch (err) {
          console.warn(`Firestore update note (staff_public/${id}):`, err);
        }
      }
      setCloudNotice(
        nextStatus === 'Approved'
          ? 'Staff I-Card approved for download.'
          : nextStatus === 'Rejected'
          ? 'Staff I-Card request rejected by Admin.'
          : 'Staff I-Card moved to Pending.'
      );
    },
    [isAdmin, hasFirestoreAdmin]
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
      setStaffList((prev) => prev.filter((s) => s.id !== id));
      if (loggedInStaffId === id) {
        clearStaffBearerToken();
        setLoggedInStaffId(null);
      }
      deleteStaffRecordOnServer(id).catch(() => {});
      if (hasFirestoreAdmin) {
        try {
          await deleteDoc(doc(db, 'staff_public', id));
        } catch {
          // local default
        }
      }
      setCloudNotice('Staff profile / I-Card deleted.');
    },
    [isAdmin, hasFirestoreAdmin, loggedInStaffId]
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

      const fullRecord: AdmissionRecord = {
        ...record,
        id,
        alternatePhone: (record.alternatePhone || '').trim(),
        email: (record.email || '').trim(),
        status: nextStatus,
        approvalStatus: nextStatus,
        downloadApproved: approvedBool,
        createdBy: user?.uid,
      };
      setAdmissions((prev) => [fullRecord, ...prev]);

      if (!user || !user.emailVerified) {
        setCloudNotice(
          approvedBool
            ? 'Student admission saved & approved.'
            : 'Admission form submitted & saved! Pending for Admin Approval.'
        );
        return { savedToCloud: false, record: fullRecord };
      }

      const cloudApproved = hasFirestoreAdmin && !forcePending;
      const cloudStatus: ApprovalStatus = cloudApproved ? 'Approved' : 'Pending';

      let savedToCloud = false;
      try {
        await setDoc(doc(db, 'admissions', id), {
          admissionNo: record.admissionNo.slice(0, 40),
          studentName: record.studentName.slice(0, 100),
          fatherName: record.fatherName.slice(0, 100),
          motherName: record.motherName.slice(0, 100),
          dob: record.dob.slice(0, 30),
          gender: record.gender,
          className: record.className.slice(0, 20),
          stream: (record.stream || 'General').slice(0, 30),
          rollNo: (record.rollNo || '').slice(0, 20),
          category: record.category,
          aadharLast4: (record.aadharLast4 || '').slice(0, 16),
          apaarId: (record.apaarId || '').slice(0, 30),
          phone: record.phone.slice(0, 20),
          alternatePhone: (record.alternatePhone || '').slice(0, 20),
          email: (record.email || '').slice(0, 120),
          address: record.address.slice(0, 250),
          bloodGroup: (record.bloodGroup || '').slice(0, 10),
          previousSchool: (record.previousSchool || '').slice(0, 150),
          academicYear: record.academicYear.slice(0, 20),
          photoDataUrl: (record.photoDataUrl || '').slice(0, 240000),
          status: cloudStatus,
          approvalStatus: cloudStatus,
          downloadApproved: cloudApproved,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
          createdBy: user.uid,
        });
        savedToCloud = true;
        setCloudNotice(
          cloudApproved
            ? 'Admission record saved.'
            : 'Admission form submitted & saved — Pending for Admin Approval.'
        );
      } catch (err) {
        console.warn(`Firestore create note (admissions/${id}):`, err);
        setCloudNotice('Admission form submitted & saved — Pending for Admin Approval.');
      }
      return { savedToCloud, record: fullRecord };
    },
    [user, isAdmin, hasFirestoreAdmin]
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
      const nextStatus = resolveApprovalStatus(
        updated.approvalStatus || updated.status,
        updated.downloadApproved ?? updated.status === 'Approved'
      );
      const normalizedUpdated: AdmissionRecord = {
        ...updated,
        status: nextStatus,
        approvalStatus: nextStatus,
        downloadApproved: nextStatus === 'Approved',
      };
      setAdmissions((prev) =>
        prev.map((a) => (a.id === updated.id ? normalizedUpdated : a))
      );
      if (hasFirestoreAdmin) {
        try {
          const ref = doc(db, 'admissions', updated.id);
          const snap = await getDoc(ref);
          if (snap.exists()) {
            await updateDoc(ref, {
              admissionNo: updated.admissionNo.slice(0, 40),
              studentName: updated.studentName.slice(0, 100),
              fatherName: updated.fatherName.slice(0, 100),
              motherName: updated.motherName.slice(0, 100),
              dob: updated.dob.slice(0, 30),
              gender: updated.gender,
              className: updated.className.slice(0, 20),
              stream: (updated.stream || 'General').slice(0, 30),
              rollNo: (updated.rollNo || '').slice(0, 20),
              category: updated.category,
              aadharLast4: (updated.aadharLast4 || '').slice(0, 16),
              apaarId: (updated.apaarId || '').slice(0, 30),
              phone: updated.phone.slice(0, 20),
              alternatePhone: (updated.alternatePhone || '').slice(0, 20),
              email: (updated.email || '').slice(0, 120),
              address: updated.address.slice(0, 250),
              bloodGroup: (updated.bloodGroup || '').slice(0, 10),
              previousSchool: (updated.previousSchool || '').slice(0, 150),
              academicYear: updated.academicYear.slice(0, 20),
              photoDataUrl: (updated.photoDataUrl || '').slice(0, 240000),
              status: nextStatus,
              approvalStatus: nextStatus,
              downloadApproved: nextStatus === 'Approved',
              updatedAt: serverTimestamp(),
            });
          }
        } catch (err) {
          console.warn(`Firestore update note (admissions/${updated.id}):`, err);
        }
      }
      setCloudNotice(`Updated student details: ${updated.studentName}`);
    },
    [isAdmin, hasFirestoreAdmin]
  );

  const approveAdmission = useCallback(
    async (id: string, rollNo: string) => {
      if (!isAdmin) return;
      setAdmissions((prev) =>
        prev.map((a) =>
          a.id === id
            ? {
                ...a,
                status: 'Approved',
                approvalStatus: 'Approved',
                downloadApproved: true,
                rollNo,
              }
            : a
        )
      );
      if (hasFirestoreAdmin) {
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
          }
        } catch (err) {
          console.warn(`Firestore update note (admissions/${id}):`, err);
        }
      }
      setCloudNotice('Student admission & ID download approved.');
    },
    [isAdmin, hasFirestoreAdmin]
  );

  const setAdmissionApprovalStatus = useCallback(
    async (id: string, nextStatus: ApprovalStatus) => {
      if (!isAdmin) return;
      const approved = nextStatus === 'Approved';
      setAdmissions((prev) =>
        prev.map((a) =>
          a.id === id
            ? {
                ...a,
                status: nextStatus,
                approvalStatus: nextStatus,
                downloadApproved: approved,
              }
            : a
        )
      );
      if (hasFirestoreAdmin) {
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
    [isAdmin, hasFirestoreAdmin]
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
      setAdmissions((prev) => prev.filter((a) => a.id !== id));
      if (hasFirestoreAdmin) {
        try {
          await deleteDoc(doc(db, 'admissions', id));
        } catch {
          // local default
        }
      }
      setCloudNotice('Student admission / I-Card record deleted.');
    },
    [isAdmin, hasFirestoreAdmin]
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

      if (!user || !user.emailVerified) {
        setCloudNotice('Gallery photo uploaded and added to Home page gallery.');
        return { savedToCloud: false, occasion: full };
      }

      let savedToCloud = false;
      try {
        await setDoc(doc(db, 'occasions', id), {
          title: full.title.slice(0, 140),
          titleHi: (full.titleHi || '').slice(0, 140),
          category: full.category,
          eventDate: full.eventDate.slice(0, 30),
          caption: (full.caption || '').slice(0, 400),
          photoDataUrl: full.photoDataUrl.slice(0, 290000),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
          createdBy: user.uid,
        });
        savedToCloud = true;
        setCloudNotice('Gallery photo uploaded and published to Home page gallery.');
      } catch (err) {
        console.warn(`Firestore create note (occasions/${id}):`, err);
        setCloudNotice('Gallery photo uploaded to Home page gallery.');
      }
      return { savedToCloud, occasion: full };
    },
    [user]
  );

  const updateOccasionPhoto = useCallback(
    async (updated: OccasionPhoto) => {
      if (!isAdmin) return;
      const normalized: OccasionPhoto = {
        ...updated,
        title: updated.title.trim() || 'School Gallery Photo',
      };
      setOccasions((prev) => prev.map((o) => (o.id === normalized.id ? normalized : o)));
      if (hasFirestoreAdmin && user) {
        try {
          const ref = doc(db, 'occasions', normalized.id);
          const snap = await getDoc(ref);
          if (snap.exists()) {
            await updateDoc(ref, {
              title: normalized.title.slice(0, 140),
              titleHi: (normalized.titleHi || '').slice(0, 140),
              category: normalized.category,
              eventDate: normalized.eventDate.slice(0, 30),
              caption: (normalized.caption || '').slice(0, 400),
              photoDataUrl: normalized.photoDataUrl.slice(0, 290000),
              updatedAt: serverTimestamp(),
            });
          } else {
            await setDoc(ref, {
              title: normalized.title.slice(0, 140),
              titleHi: (normalized.titleHi || '').slice(0, 140),
              category: normalized.category,
              eventDate: normalized.eventDate.slice(0, 30),
              caption: (normalized.caption || '').slice(0, 400),
              photoDataUrl: normalized.photoDataUrl.slice(0, 290000),
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
              createdBy: user.uid,
            });
          }
        } catch (err) {
          console.warn(`Firestore update note (occasions/${normalized.id}):`, err);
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
    [isAdmin, hasFirestoreAdmin]
  );

  // Notices / News CRUD
  const addNotice = useCallback(
    async (notice: Omit<SchoolNotice, 'id'>) => {
      const id = makeId('not');
      const full: SchoolNotice = { ...notice, id };
      setNotices((prev) => [full, ...prev]);
      let savedToCloud = false;
      if (hasFirestoreAdmin && user) {
        try {
          await setDoc(doc(db, 'notices', id), {
            title: notice.title.slice(0, 180),
            titleHi: (notice.titleHi || '').slice(0, 180),
            category: notice.category,
            noticeNumber: (notice.noticeNumber || '').slice(0, 50),
            publishDate: notice.publishDate.slice(0, 30),
            summary: notice.summary.slice(0, 1200),
            isUrgent: Boolean(notice.isUrgent),
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
            createdBy: user.uid,
          });
          savedToCloud = true;
        } catch (err) {
          console.warn(`Firestore create note (notices/${id}):`, err);
        }
      }
      setCloudNotice('News / Notice published.');
      return { savedToCloud, notice: full };
    },
    [hasFirestoreAdmin, user]
  );

  const updateNotice = useCallback(
    async (updated: SchoolNotice) => {
      if (!isAdmin) return;
      setNotices((prev) => prev.map((n) => (n.id === updated.id ? updated : n)));
      if (hasFirestoreAdmin) {
        try {
          const ref = doc(db, 'notices', updated.id);
          const snap = await getDoc(ref);
          if (snap.exists()) {
            await updateDoc(ref, {
              title: updated.title.slice(0, 180),
              titleHi: (updated.titleHi || '').slice(0, 180),
              category: updated.category,
              noticeNumber: (updated.noticeNumber || '').slice(0, 50),
              publishDate: updated.publishDate.slice(0, 30),
              summary: updated.summary.slice(0, 1200),
              isUrgent: Boolean(updated.isUrgent),
              updatedAt: serverTimestamp(),
            });
          }
        } catch (err) {
          console.warn(`Firestore update note (notices/${updated.id}):`, err);
        }
      }
      setCloudNotice(`Updated notice: ${updated.title}`);
    },
    [isAdmin, hasFirestoreAdmin]
  );

  const deleteNotice = useCallback(
    async (id: string) => {
      if (!isAdmin) return;
      setNotices((prev) => prev.filter((n) => n.id !== id));
      if (hasFirestoreAdmin) {
        try {
          await deleteDoc(doc(db, 'notices', id));
        } catch {
          // local default
        }
      }
      setCloudNotice('Notice deleted.');
    },
    [isAdmin, hasFirestoreAdmin]
  );

  // Calendar / Holidays CRUD + School Settings
  const addHoliday = useCallback(
    async (holiday: Omit<HolidayEntry, 'id'>) => {
      const id = makeId('hol');
      const full: HolidayEntry = { ...holiday, id };
      setHolidays((prev) => [...prev, full].sort((a, b) => a.startDate.localeCompare(b.startDate)));
      let savedToCloud = false;
      if (hasFirestoreAdmin && user) {
        try {
          await setDoc(doc(db, 'holidays', id), {
            title: holiday.title.slice(0, 120),
            titleHi: (holiday.titleHi || '').slice(0, 120),
            startDate: holiday.startDate.slice(0, 30),
            endDate: holiday.endDate.slice(0, 30),
            daysCount: Number(holiday.daysCount),
            category: holiday.category,
            orderSource: (holiday.orderSource || '').slice(0, 120),
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
            createdBy: user.uid,
          });
          savedToCloud = true;
        } catch (err) {
          console.warn(`Firestore create note (holidays/${id}):`, err);
        }
      }
      setCloudNotice('Holiday added to school calendar.');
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
      if (hasFirestoreAdmin) {
        try {
          const ref = doc(db, 'holidays', updated.id);
          const snap = await getDoc(ref);
          if (snap.exists()) {
            await updateDoc(ref, {
              title: updated.title.slice(0, 120),
              titleHi: (updated.titleHi || '').slice(0, 120),
              startDate: updated.startDate.slice(0, 30),
              endDate: updated.endDate.slice(0, 30),
              daysCount: Number(updated.daysCount),
              category: updated.category,
              orderSource: (updated.orderSource || '').slice(0, 120),
              updatedAt: serverTimestamp(),
            });
          }
        } catch (err) {
          console.warn(`Firestore update note (holidays/${updated.id}):`, err);
        }
      }
      setCloudNotice(`Updated calendar entry: ${updated.title}`);
    },
    [isAdmin, hasFirestoreAdmin]
  );

  const deleteHoliday = useCallback(
    async (id: string) => {
      if (!isAdmin) return;
      setHolidays((prev) => prev.filter((h) => h.id !== id));
      if (hasFirestoreAdmin) {
        try {
          await deleteDoc(doc(db, 'holidays', id));
        } catch {
          // local default
        }
      }
      setCloudNotice('Calendar holiday deleted.');
    },
    [isAdmin, hasFirestoreAdmin]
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
      let savedToCloud = false;
      if (hasFirestoreAdmin && user) {
        try {
          await setDoc(doc(db, 'school_settings', 'main'), {
            schoolNameEn: normalized.schoolNameEn.slice(0, 150),
            schoolNameHi: normalized.schoolNameHi.slice(0, 150),
            udiseCode: normalized.udiseCode.slice(0, 30),
            bsebCode: normalized.bsebCode.slice(0, 80),
            email: (normalized.email || '').slice(0, 120),
            phone: normalized.phone.slice(0, 40),
            alternatePhone: (normalized.alternatePhone || '').slice(0, 40),
            address: normalized.address.slice(0, 250),
            principalName: normalized.principalName.slice(0, 100),
            classTeacherName: (normalized.classTeacherName || '').slice(0, 100),
            principalSignatureUrl: (normalized.principalSignatureUrl || '').slice(0, 195000),
            principalStampUrl: (normalized.principalStampUrl || '').slice(0, 195000),
            classTeacherSignatureUrl: (normalized.classTeacherSignatureUrl || '').slice(0, 195000),
            currentShift: normalized.currentShift,
            effectiveDate: normalized.effectiveDate.slice(0, 40),
            timingsNote: normalized.timingsNote.slice(0, 300),
            periods: normalized.periods.slice(0, 15),
            updatedAt: serverTimestamp(),
            updatedBy: user.uid,
          });
          savedToCloud = true;
        } catch (err) {
          console.warn('Firestore write note (school_settings/main):', err);
        }
      }
      setCloudNotice('School profile, contact details, signatures & timings updated.');
      return { savedToCloud };
    },
    [hasFirestoreAdmin, user]
  );

  // Syllabus CRUD
  const addSyllabus = useCallback(
    async (entry: Omit<SyllabusEntry, 'id'>) => {
      const id = makeId('syl');
      const full: SyllabusEntry = { ...entry, id };
      setSyllabusList((prev) => [full, ...prev]);
      let savedToCloud = false;
      if (hasFirestoreAdmin && user) {
        try {
          await setDoc(doc(db, 'syllabus', id), {
            className: entry.className.slice(0, 30),
            stream: (entry.stream || 'General').slice(0, 30),
            subject: entry.subject.slice(0, 80),
            subjectCode: (entry.subjectCode || '').slice(0, 20),
            medium: (entry.medium || 'Hindi / English').slice(0, 30),
            bookName: (entry.bookName || '').slice(0, 120),
            chaptersSummary: entry.chaptersSummary.slice(0, 1500),
            academicYear: entry.academicYear.slice(0, 20),
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
            createdBy: user.uid,
          });
          savedToCloud = true;
        } catch (err) {
          console.warn(`Firestore create note (syllabus/${id}):`, err);
        }
      }
      setCloudNotice('Syllabus saved.');
      return { savedToCloud, entry: full };
    },
    [hasFirestoreAdmin, user]
  );

  const deleteSyllabus = useCallback(
    async (id: string) => {
      if (!isAdmin) return;
      setSyllabusList((prev) => prev.filter((s) => s.id !== id));
      if (hasFirestoreAdmin) {
        try {
          await deleteDoc(doc(db, 'syllabus', id));
        } catch {
          // local default
        }
      }
      setCloudNotice('Syllabus entry deleted.');
    },
    [isAdmin, hasFirestoreAdmin]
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

      let savedToCloud = false;
      if (user && user.emailVerified && (hasFirestoreAdmin || nextStatus === 'Pending')) {
        try {
          await setDoc(doc(db, 'exam_schedules', id), {
            title: schedule.title.slice(0, 150),
            examType: schedule.examType,
            className: schedule.className.slice(0, 30),
            session: schedule.session.slice(0, 20),
            startDate: (schedule.startDate || '').slice(0, 30),
            endDate: (schedule.endDate || '').slice(0, 30),
            attachmentName: (schedule.attachmentName || '').slice(0, 150),
            attachmentDataUrl: (schedule.attachmentDataUrl || '').slice(0, 340000),
            entries: schedule.entries.slice(0, 20),
            downloadApproved: hasFirestoreAdmin && !forcePending ? approvedBool : false,
            approvalStatus: hasFirestoreAdmin && !forcePending ? nextStatus : 'Pending',
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
            createdBy: user.uid,
          });
          savedToCloud = hasFirestoreAdmin;
        } catch (err) {
          console.warn(`Firestore create note (exam_schedules/${id}):`, err);
        }
      }
      setCloudNotice(
        approvedBool
          ? 'Exam schedule saved.'
          : 'Exam schedule submitted & saved — Pending for Admin Approval.'
      );
      return { savedToCloud, schedule: full };
    },
    [isAdmin, hasFirestoreAdmin, user]
  );

  const setExamApprovalStatus = useCallback(
    async (id: string, nextStatus: ApprovalStatus) => {
      if (!isAdmin) return;
      const approved = nextStatus === 'Approved';
      setExamSchedules((prev) =>
        prev.map((e) =>
          e.id === id ? { ...e, downloadApproved: approved, approvalStatus: nextStatus } : e
        )
      );
      if (hasFirestoreAdmin) {
        try {
          const ref = doc(db, 'exam_schedules', id);
          const snap = await getDoc(ref);
          if (snap.exists()) {
            await updateDoc(ref, {
              downloadApproved: approved,
              approvalStatus: nextStatus,
              updatedAt: serverTimestamp(),
            });
          }
        } catch (err) {
          console.warn(`Firestore update note (exam_schedules/${id}):`, err);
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
    [isAdmin, hasFirestoreAdmin]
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
      if (hasFirestoreAdmin) {
        try {
          await deleteDoc(doc(db, 'exam_schedules', id));
        } catch {
          // local default
        }
      }
      setCloudNotice('Exam schedule deleted.');
    },
    [isAdmin, hasFirestoreAdmin]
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
      setMarksheets((prev) => {
        const exists = prev.some((m) => m.id === id);
        return exists ? prev.map((m) => (m.id === id ? full : m)) : [full, ...prev];
      });
      let savedToCloud = false;
      if (user && user.emailVerified && (hasFirestoreAdmin || (forcePending && !record.id))) {
        try {
          await setDoc(doc(db, 'marksheets', id), {
            rollCode: record.rollCode.slice(0, 20),
            rollNo: record.rollNo.slice(0, 30),
            registrationNo: (record.registrationNo || '').slice(0, 40),
            studentName: record.studentName.slice(0, 100),
            fatherName: record.fatherName.slice(0, 100),
            motherName: (record.motherName || '').slice(0, 100),
            dob: (record.dob || '').slice(0, 30),
            className: record.className.slice(0, 20),
            stream: (record.stream || 'General').slice(0, 30),
            examName: record.examName.slice(0, 100),
            session: record.session.slice(0, 20),
            subjects: record.subjects.slice(0, 10),
            totalObtained: Number(record.totalObtained),
            totalMax: Number(record.totalMax),
            percentage: Number(record.percentage),
            division: record.division.slice(0, 30),
            resultStatus: record.resultStatus,
            isPublished: hasFirestoreAdmin && !forcePending ? effectivePublished : false,
            downloadApproved: hasFirestoreAdmin && !forcePending ? Boolean(effectiveApproved) : false,
            approvalStatus: hasFirestoreAdmin && !forcePending ? nextStatus : 'Pending',
            mobile: (record.mobile || '').slice(0, 20),
            alternateMobile: (record.alternateMobile || '').slice(0, 20),
            email: (record.email || '').slice(0, 120),
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
            createdBy: user.uid,
          });
          savedToCloud = hasFirestoreAdmin;
        } catch (err) {
          console.warn(`Firestore write note (marksheets/${id}):`, err);
        }
      }
      setCloudNotice(
        forcePending
          ? `Marksheet for ${full.studentName} submitted & saved — Pending for Admin Approval.`
          : effectivePublished
          ? `Marksheet published for ${full.studentName} (${full.className}).`
          : 'Marksheet draft saved.'
      );
      return { savedToCloud, marksheet: full };
    },
    [isAdmin, loggedInStaff, hasFirestoreAdmin, user]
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
      setMarksheets((prev) =>
        prev.map((m) =>
          m.id === id
            ? {
                ...m,
                isPublished: nextPublished,
                downloadApproved: nextPublished,
                approvalStatus: nextStatus,
              }
            : m
        )
      );
      if (hasFirestoreAdmin) {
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
          }
        } catch (err) {
          console.warn(`Firestore update note (marksheets/${id}):`, err);
        }
      }
      setCloudNotice(
        nextPublished
          ? `Marksheet published for ${target?.studentName || 'student'}.`
          : `Marksheet unpublished for ${target?.studentName || 'student'}.`
      );
    },
    [isAdmin, loggedInStaff, marksheets, hasFirestoreAdmin]
  );

  const setMarksheetApprovalStatus = useCallback(
    async (id: string, nextStatus: ApprovalStatus) => {
      if (!isAdmin) return;
      const approved = nextStatus === 'Approved';
      setMarksheets((prev) =>
        prev.map((m) =>
          m.id === id
            ? {
                ...m,
                downloadApproved: approved,
                approvalStatus: nextStatus,
                isPublished: approved ? true : nextStatus === 'Rejected' ? false : m.isPublished,
              }
            : m
        )
      );
      if (hasFirestoreAdmin) {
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
          }
        } catch (err) {
          console.warn(`Firestore update note (marksheets/${id}):`, err);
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
    [isAdmin, hasFirestoreAdmin]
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
      setMarksheets((prev) => prev.filter((m) => m.id !== id));
      if (hasFirestoreAdmin) {
        try {
          await deleteDoc(doc(db, 'marksheets', id));
        } catch {
          // local default
        }
      }
      setCloudNotice('Marksheet deleted.');
    },
    [isAdmin, hasFirestoreAdmin]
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

      setCertificates((prev) => {
        const exists = prev.some((c) => c.id === id);
        return exists ? prev.map((c) => (c.id === id ? full : c)) : [full, ...prev];
      });

      let savedToCloud = false;
      if (user && user.emailVerified && (hasFirestoreAdmin || forcePending)) {
        try {
          const ref = doc(db, 'certificates', id);
          const snap = await getDoc(ref);
          const cloudApproved = hasFirestoreAdmin && !forcePending ? approvedBool : false;
          const cloudStatus: ApprovalStatus = hasFirestoreAdmin && !forcePending ? nextStatus : 'Pending';
          const payload = {
            certificateNo: cert.certificateNo.slice(0, 50),
            recipientRole: cert.recipientRole,
            recipientName: cert.recipientName.slice(0, 100),
            recipientNameHi: (cert.recipientNameHi || '').slice(0, 100),
            designationOrClass: cert.designationOrClass.slice(0, 140),
            awardTitle: cert.awardTitle.slice(0, 140),
            awardTitleHi: (cert.awardTitleHi || '').slice(0, 140),
            citation: cert.citation.slice(0, 600),
            occasion: (cert.occasion || '').slice(0, 140),
            issueDate: cert.issueDate.slice(0, 30),
            session: (cert.session || '').slice(0, 20),
            themeStyle: cert.themeStyle,
            photoDataUrl: (cert.photoDataUrl || '').slice(0, 240000),
            signatoryLeftLabel: (cert.signatoryLeftLabel || '').slice(0, 100),
            signatoryRightLabel: (cert.signatoryRightLabel || '').slice(0, 100),
            downloadApproved: Boolean(cloudApproved),
            approvalStatus: cloudStatus,
            mobile: (cert.mobile || '').slice(0, 20),
            alternateMobile: (cert.alternateMobile || '').slice(0, 20),
            email: (cert.email || '').slice(0, 120),
            updatedAt: serverTimestamp(),
          };
          if (snap.exists() && hasFirestoreAdmin) {
            await updateDoc(ref, payload);
            savedToCloud = true;
          } else if (!snap.exists()) {
            await setDoc(ref, {
              ...payload,
              createdAt: serverTimestamp(),
              createdBy: user.uid,
            });
            savedToCloud = hasFirestoreAdmin;
          }
        } catch (err) {
          console.warn(`Firestore write note (certificates/${id}):`, err);
        }
      }
      setCloudNotice(
        approvedBool
          ? 'Appreciation Certificate saved & approved for download.'
          : 'Certificate submitted & saved — Pending for Admin Approval.'
      );
      return { savedToCloud, certificate: full };
    },
    [isAdmin, hasFirestoreAdmin, user]
  );

  const setCertificateApprovalStatus = useCallback(
    async (id: string, nextStatus: ApprovalStatus) => {
      if (!isAdmin) return;
      const approved = nextStatus === 'Approved';
      setCertificates((prev) =>
        prev.map((c) =>
          c.id === id ? { ...c, downloadApproved: approved, approvalStatus: nextStatus } : c
        )
      );
      if (hasFirestoreAdmin && !id.startsWith('cert-')) {
        try {
          const ref = doc(db, 'certificates', id);
          const snap = await getDoc(ref);
          if (snap.exists()) {
            await updateDoc(ref, {
              downloadApproved: approved,
              approvalStatus: nextStatus,
              updatedAt: serverTimestamp(),
            });
          }
        } catch (err) {
          console.warn(`Firestore update note (certificates/${id}):`, err);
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
    [isAdmin, hasFirestoreAdmin]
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
      setCertificates((prev) => prev.filter((c) => c.id !== id));
      if (hasFirestoreAdmin && !id.startsWith('cert-')) {
        try {
          await deleteDoc(doc(db, 'certificates', id));
        } catch (err) {
          console.warn(`Firestore delete note (certificates/${id}):`, err);
        }
      }
      setCloudNotice('Certificate deleted.');
    },
    [isAdmin, hasFirestoreAdmin]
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

      let savedToCloud = false;
      if (hasFirestoreAdmin && user) {
        try {
          const ref = doc(db, 'leadership', id);
          const snap = await getDoc(ref);
          const commonFields = {
            seniorityRank: full.seniorityRank,
            authorityLevel: full.authorityLevel,
            name: full.name.slice(0, 100),
            nameHi: (full.nameHi || '').slice(0, 100),
            designation: full.designation.slice(0, 140),
            designationHi: (full.designationHi || '').slice(0, 140),
            photoDataUrl: (full.photoDataUrl || '').slice(0, 240000),
            mobile: (full.mobile || '').slice(0, 20),
            alternateMobile: (full.alternateMobile || '').slice(0, 20),
            email: (full.email || '').slice(0, 120),
            updatedAt: serverTimestamp(),
          };
          if (snap.exists()) {
            await updateDoc(ref, commonFields);
          } else {
            await setDoc(ref, {
              ...commonFields,
              createdAt: serverTimestamp(),
              createdBy: user.uid,
            });
          }
          savedToCloud = true;
        } catch (err) {
          console.warn(`Firestore write note (leadership/${id}):`, err);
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
    [isAdmin, hasFirestoreAdmin]
  );

  // Logos CRUD
  const uploadSchoolLogo = useCallback(
    async (label: string, logoDataUrl: string) => {
      if (!isAdmin) return;
      const id = makeId('logo');
      const entry: SchoolLogoEntry = { id, label, logoDataUrl, isActive: true };
      setSchoolLogos((prev) => [
        ...prev.map((l) => ({ ...l, isActive: false })),
        entry,
      ]);

      if (hasFirestoreAdmin && user) {
        try {
          for (const existing of schoolLogos) {
            if (existing.isActive) {
              await updateDoc(doc(db, 'school_logos', existing.id), {
                label: existing.label.slice(0, 100),
                logoDataUrl: existing.logoDataUrl.slice(0, 250000),
                isActive: false,
                updatedAt: serverTimestamp(),
              });
            }
          }
          await setDoc(doc(db, 'school_logos', id), {
            label: label.slice(0, 100),
            logoDataUrl: logoDataUrl.slice(0, 250000),
            isActive: true,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
            createdBy: user.uid,
          });
        } catch (err) {
          console.warn(`Firestore create note (school_logos/${id}):`, err);
        }
      }
      setCloudNotice('New school logo uploaded & activated.');
    },
    [isAdmin, hasFirestoreAdmin, user, schoolLogos]
  );

  const activateSchoolLogo = useCallback(
    async (id: string | 'default') => {
      if (!isAdmin) return;
      setSchoolLogos((prev) =>
        prev.map((l) => ({ ...l, isActive: id !== 'default' && l.id === id }))
      );
      if (hasFirestoreAdmin) {
        try {
          for (const existing of schoolLogos) {
            const shouldBeActive = id !== 'default' && existing.id === id;
            if (existing.isActive !== shouldBeActive) {
              await updateDoc(doc(db, 'school_logos', existing.id), {
                label: existing.label.slice(0, 100),
                logoDataUrl: existing.logoDataUrl.slice(0, 250000),
                isActive: shouldBeActive,
                updatedAt: serverTimestamp(),
              });
            }
          }
        } catch (err) {
          console.warn(`Firestore update note (school_logos/${id}):`, err);
        }
      }
      setCloudNotice(
        id === 'default'
          ? 'Restored official Shiksha Vibhag Bihar logo.'
          : 'Selected logo activated across portal.'
      );
    },
    [isAdmin, hasFirestoreAdmin, schoolLogos]
  );

  const deleteSchoolLogo = useCallback(
    async (id: string) => {
      if (!isAdmin) return;
      setSchoolLogos((prev) => prev.filter((l) => l.id !== id));
      if (hasFirestoreAdmin) {
        try {
          await deleteDoc(doc(db, 'school_logos', id));
        } catch (err) {
          console.warn(`Firestore delete note (school_logos/${id}):`, err);
        }
      }
      setCloudNotice('Old uploaded logo deleted.');
    },
    [isAdmin, hasFirestoreAdmin]
  );

  return {
    user,
    authReady,
    adminSessionId,
    isAdmin,
    hasFirestoreAdmin,
    loginWithGoogle,
    claimAdminCredentials,
    loginWithAdminCredentials,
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
    schoolLogos,
    activeLogoUrl,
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
  };
}

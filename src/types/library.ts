export type LibrarianAccountStatus = 'Pending' | 'Approved' | 'Rejected' | 'Deactivated';

export interface LibrarianAccount {
  id: string; // normalized lowercase userId key
  userId: string;
  fullName: string;
  staffCode: string;
  mobile: string;
  email: string;
  qualification: string;
  designation: string;
  passwordSalt: string;
  passwordHash: string;
  status: LibrarianAccountStatus;
  isActive: boolean;
  createdAtMs: number;
  updatedAtMs: number;
  approvedBy: string;
  note: string;
}

export type BookSource = 'Purchase' | 'Donation' | 'Specimen';
export type BookSection = 'General' | 'Book Bank' | 'Reference';
export type BookStatus =
  | 'Available'
  | 'Issued'
  | 'Reserved'
  | 'Damaged'
  | 'Weeded Out'
  | 'Lost';

export interface LibraryBook {
  id: string;
  accessionNo: string;
  source: BookSource;
  billNo: string;
  billDate: string; // DD/MM/YYYY
  vendor: string;
  price: number;
  title: string;
  author: string;
  publisher: string;
  edition: string;
  pubYear: string;
  subject: string;
  ddcCallNo: string;
  isbn: string;
  shelfNo: string;
  language: string;
  section: BookSection;
  status: BookStatus;
  condition: 'Good' | 'Fair' | 'Damaged' | 'Poor';
  barcodeValue: string;
  createdAtMs: number;
  note: string;
}

export type MemberType = 'Student' | 'Staff';
export type MemberStatus = 'Active' | 'Promoted' | 'Pass-Out' | 'Inactive';

export interface LibraryMember {
  id: string;
  memberCode: string;
  memberType: MemberType;
  name: string;
  fatherName: string;
  className: string;
  stream: string;
  rollNo: string;
  phone: string;
  session: string;
  status: MemberStatus;
  maxBooksAllowed: number;
  photoDataUrl?: string;
  createdAtMs: number;
}

export type CirculationType = 'Regular' | 'Book Bank';
export type CirculationStatus = 'Issued' | 'Returned' | 'Lost';

export interface LibraryCirculation {
  id: string;
  bookId: string;
  accessionNo: string;
  bookTitle: string;
  memberId: string;
  memberCode: string;
  memberName: string;
  memberType: MemberType;
  className: string;
  issueType: CirculationType;
  issueDate: string; // YYYY-MM-DD
  dueDate: string; // YYYY-MM-DD
  returnDate: string; // YYYY-MM-DD or ''
  renewCount: number;
  finePerDay: number;
  fineAmount: number;
  lostCharge: number;
  finePaid: boolean;
  status: CirculationStatus;
  issuedBy: string;
  note: string;
}

export type PeriodicalType = 'Newspaper' | 'Magazine' | 'Journal';
export type PeriodicalFrequency = 'Daily' | 'Weekly' | 'Monthly' | 'Quarterly';
export type PeriodicalStatus = 'Received' | 'Pending' | 'Bound';

export interface LibraryPeriodical {
  id: string;
  type: PeriodicalType;
  name: string;
  publisher: string;
  frequency: PeriodicalFrequency;
  issueNumber: string;
  issueDate: string; // YYYY-MM-DD
  receivedDate: string; // YYYY-MM-DD
  copies: number;
  cost: number;
  vendor: string;
  status: PeriodicalStatus;
  note: string;
}

export interface LibraryAuditRecord {
  id: string;
  sessionYear: string;
  auditDate: string; // YYYY-MM-DD
  auditorName: string;
  totalExpected: number;
  matchedAccessionNos: string[];
  missingAccessionNos: string[];
  damagedAccessionNos: string[];
  notes: string;
}

export function normalizeLibrarianUserId(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_.-]/g, '')
    .slice(0, 48);
}

export function generatePasswordSalt(): string {
  const arr = new Uint8Array(16);
  if (typeof window !== 'undefined' && window.crypto?.getRandomValues) {
    window.crypto.getRandomValues(arr);
  } else {
    for (let i = 0; i < arr.length; i++) {
      arr[i] = Math.floor(Math.random() * 256);
    }
  }
  return Array.from(arr)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export async function hashLibraryPassword(password: string, salt: string): Promise<string> {
  const input = `umvg_lib_v1::${salt}::${password}`;
  if (typeof window !== 'undefined' && window.crypto?.subtle) {
    const encoded = new TextEncoder().encode(input);
    const buf = await window.crypto.subtle.digest('SHA-256', encoded);
    return Array.from(new Uint8Array(buf))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  // Minimal deterministic fallback only if SubtleCrypto is unavailable
  let h1 = 0xdeadbeef ^ input.length;
  let h2 = 0x41c6ce57 ^ input.length;
  for (let i = 0; i < input.length; i++) {
    const ch = input.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return `${(h1 >>> 0).toString(16).padStart(8, '0')}${(h2 >>> 0).toString(16).padStart(8, '0')}`.repeat(4);
}

export function getTodayIsoDate(): string {
  try {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Kolkata',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(new Date());
    const y = parts.find((p) => p.type === 'year')?.value ?? '2026';
    const m = parts.find((p) => p.type === 'month')?.value ?? '01';
    const d = parts.find((p) => p.type === 'day')?.value ?? '01';
    return `${y}-${m}-${d}`;
  } catch {
    return new Date().toISOString().slice(0, 10);
  }
}

export function addDaysToIso(isoDate: string, days: number): string {
  const d = new Date(`${isoDate}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return isoDate;
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export function calcOverdueDays(dueDateIso: string, returnDateIso?: string): number {
  const ref = returnDateIso && returnDateIso.trim() ? returnDateIso.trim() : getTodayIsoDate();
  const due = new Date(`${dueDateIso}T00:00:00Z`);
  const end = new Date(`${ref}T00:00:00Z`);
  if (Number.isNaN(due.getTime()) || Number.isNaN(end.getTime())) return 0;
  const diffMs = end.getTime() - due.getTime();
  return diffMs > 0 ? Math.ceil(diffMs / (1000 * 60 * 60 * 24)) : 0;
}

export function makeLibraryId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

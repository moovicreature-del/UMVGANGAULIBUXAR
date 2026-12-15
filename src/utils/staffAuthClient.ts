import { getAdminBearerToken } from './adminAuthClient';
import { StaffMember } from '../types';
import { normalizeMobileDigits } from './formValidation';

export interface StaffSessionInfo {
  staffId: string;
  staffCode: string;
  name: string;
  isClassTeacher: boolean;
  assignedClass: string;
}

export interface StaffAccountStatus {
  found: boolean;
  staffId?: string;
  staffCode?: string;
  name?: string;
  isClassTeacher?: boolean;
  assignedClass?: string;
  hasPassword?: boolean;
  error?: string;
}

interface PreviewStaffCred {
  saltHex: string;
  hashHex: string;
}

let inMemoryStaffBearerToken: string | null = null;
const previewStaffCredentials = new Map<string, PreviewStaffCred>();

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

async function derivePbkdf2Hex(password: string, saltHex: string): Promise<string> {
  const enc = new TextEncoder();
  const keyMat = await crypto.subtle.importKey(
    'raw',
    enc.encode(password),
    { name: 'PBKDF2' },
    false,
    ['deriveBits']
  );
  const saltBytes = new Uint8Array(
    (saltHex.match(/.{1,2}/g) || []).map((h) => parseInt(h, 16))
  );
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt: saltBytes, iterations: 100000, hash: 'SHA-256' },
    keyMat,
    256
  );
  return bytesToHex(new Uint8Array(bits));
}

export function getStaffBearerToken(): string | null {
  return inMemoryStaffBearerToken;
}

export function clearStaffBearerToken(): void {
  inMemoryStaffBearerToken = null;
}

export async function checkStaffAccountStatus(
  identifier: string,
  staffList: StaffMember[]
): Promise<StaffAccountStatus> {
  const cleanId = identifier.trim();
  if (!cleanId) {
    return { found: false, error: 'Please enter Staff Code or Registered Mobile Number.' };
  }

  try {
    const res = await fetch('/api/staff/status', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ identifier: cleanId }),
    });
    const ctype = res.headers.get('content-type') || '';
    if (ctype.includes('application/json')) {
      const data = await res.json();
      if (!res.ok) {
        return { found: false, error: data?.error || 'Staff account not found.' };
      }
      return {
        found: true,
        staffId: data.staffId,
        staffCode: data.staffCode,
        name: data.name,
        isClassTeacher: Boolean(data.isClassTeacher),
        assignedClass: data.assignedClass || '',
        hasPassword: Boolean(data.hasPassword),
      };
    }
  } catch {
    // Fallback below only if backend is unreachable
  }

  const cleanDigits = normalizeMobileDigits(cleanId);
  const local = staffList.find(
    (s) =>
      s.isActive &&
      (s.staffCode.trim().toLowerCase() === cleanId.toLowerCase() ||
        (cleanDigits.length === 10 &&
          (normalizeMobileDigits(s.mobileForIdCard) === cleanDigits ||
            normalizeMobileDigits(s.alternateMobile) === cleanDigits)))
  );
  if (!local) {
    return { found: false, error: 'No active registered staff found for this ID or mobile.' };
  }
  return {
    found: true,
    staffId: local.id,
    staffCode: local.staffCode,
    name: local.name,
    isClassTeacher: Boolean(local.isClassTeacher),
    assignedClass: local.assignedClass || '',
    hasPassword: previewStaffCredentials.has(local.id),
  };
}

export async function claimStaffPassword(
  staffCode: string,
  mobile: string,
  password: string,
  staffList: StaffMember[]
): Promise<{ success: boolean; staff?: StaffSessionInfo; error?: string }> {
  const cleanCode = staffCode.trim();
  const cleanMobile = normalizeMobileDigits(mobile);
  const cleanPass = password.trim();

  if (!cleanCode || cleanMobile.length !== 10 || cleanPass.length < 4) {
    return {
      success: false,
      error: 'Staff Code, 10-digit Registered Mobile, and Password (min 4 chars) are required.',
    };
  }

  try {
    const res = await fetch('/api/staff/claim-password', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ staffCode: cleanCode, mobile: cleanMobile, password: cleanPass }),
    });
    const ctype = res.headers.get('content-type') || '';
    if (ctype.includes('application/json')) {
      const data = await res.json();
      if (!res.ok) {
        return { success: false, error: data?.error || 'Could not activate staff login.' };
      }
      inMemoryStaffBearerToken = data.token || null;
      return {
        success: true,
        staff: {
          staffId: data.staff.id,
          staffCode: data.staff.staffCode,
          name: data.staff.name,
          isClassTeacher: Boolean(data.staff.isClassTeacher),
          assignedClass: data.staff.assignedClass || '',
        },
      };
    }
  } catch {
    // Fallback below only if backend is unreachable
  }

  const matched = staffList.find(
    (s) =>
      s.isActive &&
      s.staffCode.trim().toLowerCase() === cleanCode.toLowerCase() &&
      (normalizeMobileDigits(s.mobileForIdCard) === cleanMobile ||
        normalizeMobileDigits(s.alternateMobile) === cleanMobile)
  );
  if (!matched) {
    return {
      success: false,
      error: 'Staff Code and Registered Mobile Number do not match any active staff record.',
    };
  }
  if (previewStaffCredentials.has(matched.id)) {
    return {
      success: false,
      error: 'Password already set for this staff member. Please log in directly.',
    };
  }

  const salt = crypto.getRandomValues(new Uint8Array(16));
  const saltHex = bytesToHex(salt);
  const hashHex = await derivePbkdf2Hex(cleanPass, saltHex);
  previewStaffCredentials.set(matched.id, { saltHex, hashHex });
  inMemoryStaffBearerToken = `preview-staff-${matched.id}`;
  return {
    success: true,
    staff: {
      staffId: matched.id,
      staffCode: matched.staffCode,
      name: matched.name,
      isClassTeacher: Boolean(matched.isClassTeacher),
      assignedClass: matched.assignedClass || '',
    },
  };
}

export async function loginStaffWithCredentials(
  identifier: string,
  password: string,
  staffList: StaffMember[]
): Promise<{
  success: boolean;
  needsPasswordSetup?: boolean;
  staff?: StaffSessionInfo;
  error?: string;
}> {
  const cleanId = identifier.trim();
  const cleanPass = password.trim();
  if (!cleanId || !cleanPass) {
    return { success: false, error: 'Please enter Staff Code / Mobile Number and Password.' };
  }

  try {
    const res = await fetch('/api/staff/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ identifier: cleanId, password: cleanPass }),
    });
    const ctype = res.headers.get('content-type') || '';
    if (ctype.includes('application/json')) {
      const data = await res.json();
      if (!res.ok) {
        return {
          success: false,
          needsPasswordSetup: Boolean(data?.needsPasswordSetup),
          error: data?.error || 'Invalid Staff ID or Password.',
        };
      }
      inMemoryStaffBearerToken = data.token || null;
      return {
        success: true,
        staff: {
          staffId: data.staff.id,
          staffCode: data.staff.staffCode,
          name: data.staff.name,
          isClassTeacher: Boolean(data.staff.isClassTeacher),
          assignedClass: data.staff.assignedClass || '',
        },
      };
    }
  } catch {
    // Fallback below only if backend is unreachable
  }

  const cleanDigits = normalizeMobileDigits(cleanId);
  const matched = staffList.find(
    (s) =>
      s.isActive &&
      (s.staffCode.trim().toLowerCase() === cleanId.toLowerCase() ||
        (cleanDigits.length === 10 &&
          (normalizeMobileDigits(s.mobileForIdCard) === cleanDigits ||
            normalizeMobileDigits(s.alternateMobile) === cleanDigits)))
  );
  if (!matched) {
    return { success: false, error: 'Active staff account not found.' };
  }
  const cred = previewStaffCredentials.get(matched.id);
  if (!cred) {
    return {
      success: false,
      needsPasswordSetup: true,
      error: 'Password not set yet. Use "First-Time Password Setup" with your Staff Code & Mobile.',
    };
  }
  const candidate = await derivePbkdf2Hex(cleanPass, cred.saltHex);
  if (candidate !== cred.hashHex) {
    return { success: false, error: 'Invalid Password.' };
  }
  inMemoryStaffBearerToken = `preview-staff-${matched.id}`;
  return {
    success: true,
    staff: {
      staffId: matched.id,
      staffCode: matched.staffCode,
      name: matched.name,
      isClassTeacher: Boolean(matched.isClassTeacher),
      assignedClass: matched.assignedClass || '',
    },
  };
}

export async function fetchServerStaffDirectory(): Promise<{
  overrides: Record<string, { data: StaffMember; updatedAtMs: number }>;
  deletedIds: string[];
} | null> {
  try {
    const res = await fetch('/api/public/staff-directory');
    const ctype = res.headers.get('content-type') || '';
    if (res.ok && ctype.includes('application/json')) {
      const data = await res.json();
      return {
        overrides: data?.overrides && typeof data.overrides === 'object' ? data.overrides : {},
        deletedIds: Array.isArray(data?.deletedIds) ? data.deletedIds.map(String) : [],
      };
    }
  } catch {
    // ignore offline/preview network error
  }
  return null;
}

export async function syncStaffProfileToServer(
  member: StaffMember,
  prevMobiles: string[] = [],
  updatedAtMs = Date.now()
): Promise<void> {
  const token = getAdminBearerToken();
  if (!token) return;
  try {
    await fetch('/api/admin/staff-profile', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ member, prevMobiles, updatedAtMs }),
    });
  } catch {
    // ignore offline/preview network error
  }
}

export async function syncMobileChangesToServer(params: {
  id: string;
  fullName: string;
  role: string;
  isActive: boolean;
  prevMobiles: string[];
  nextMobiles: string[];
}): Promise<void> {
  const token = getAdminBearerToken();
  if (!token) return;
  try {
    await fetch('/api/admin/mobile-sync', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(params),
    });
  } catch {
    // ignore offline/preview network error
  }
}

export async function syncStaffRecordToServer(member: StaffMember): Promise<void> {
  const token = getAdminBearerToken();
  if (!token) return;
  try {
    await fetch('/api/admin/staff-sync', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        id: member.id,
        staffCode: member.staffCode,
        name: member.name,
        mobileForIdCard: member.mobileForIdCard || '',
        alternateMobile: member.alternateMobile || '',
        isActive: member.isActive,
        isClassTeacher: Boolean(member.isClassTeacher),
        assignedClass: member.assignedClass || '',
      }),
    });
  } catch {
    // ignore offline/preview network error
  }
}

export async function deleteStaffRecordOnServer(id: string): Promise<void> {
  const token = getAdminBearerToken();
  if (!token) return;
  try {
    await fetch(`/api/admin/staff-sync/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    });
  } catch {
    // ignore offline/preview network error
  }
}

export async function setStaffPasswordByAdmin(
  staffId: string,
  password: string,
  reset = false
): Promise<{ success: boolean; error?: string }> {
  const token = getAdminBearerToken();
  if (token) {
    try {
      const res = await fetch('/api/admin/staff-password', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ staffId, password, reset }),
      });
      const ctype = res.headers.get('content-type') || '';
      if (ctype.includes('application/json')) {
        const data = await res.json();
        if (!res.ok) return { success: false, error: data?.error || 'Failed to update password.' };
        return { success: true };
      }
    } catch {
      // Fallback below if network fails
    }
  }

  if (reset) {
    previewStaffCredentials.delete(staffId);
    return { success: true };
  }
  const cleanPass = password.trim();
  if (cleanPass.length < 4) {
    return { success: false, error: 'Password must be at least 4 characters.' };
  }
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const saltHex = bytesToHex(salt);
  const hashHex = await derivePbkdf2Hex(cleanPass, saltHex);
  previewStaffCredentials.set(staffId, { saltHex, hashHex });
  return { success: true };
}

import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import { auth, db } from '../firebase';
import { getRealServerAdminToken } from './adminAuthClient';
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

interface CloudStaffCred {
  staffId: string;
  staffCode: string;
  saltHex: string;
  hashHex: string;
  isReset: boolean;
  updatedAtMs: number;
}

interface PreviewStaffCred {
  saltHex: string;
  hashHex: string;
  updatedAtMs: number;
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

function findLocalActiveStaff(identifier: string, staffList: StaffMember[]): StaffMember | undefined {
  const cleanId = identifier.trim();
  if (!cleanId) return undefined;
  const cleanDigits = normalizeMobileDigits(cleanId);
  return staffList.find(
    (s) =>
      s.isActive &&
      (s.staffCode.trim().toLowerCase() === cleanId.toLowerCase() ||
        (cleanDigits.length === 10 &&
          (normalizeMobileDigits(s.mobileForIdCard) === cleanDigits ||
            normalizeMobileDigits(s.alternateMobile) === cleanDigits)))
  );
}

async function readCloudStaffCredential(staffId: string): Promise<CloudStaffCred | null> {
  if (!staffId || !/^[a-zA-Z0-9_-]{1,128}$/.test(staffId)) return null;
  try {
    const snap = await getDoc(doc(db, 'staff_credentials', staffId));
    if (!snap.exists()) return null;
    const d = snap.data() as Record<string, unknown>;
    return {
      staffId: String(d.staffId || staffId),
      staffCode: String(d.staffCode || ''),
      saltHex: String(d.saltHex || ''),
      hashHex: String(d.hashHex || ''),
      isReset: Boolean(d.isReset),
      updatedAtMs: typeof d.updatedAtMs === 'number' ? d.updatedAtMs : 0,
    };
  } catch {
    return null;
  }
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

  let serverStatus: StaffAccountStatus | null = null;
  try {
    const res = await fetch('/api/staff/status', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ identifier: cleanId }),
    });
    const ctype = res.headers.get('content-type') || '';
    if (ctype.includes('application/json')) {
      const data = await res.json();
      if (res.ok) {
        serverStatus = {
          found: true,
          staffId: data.staffId,
          staffCode: data.staffCode,
          name: data.name,
          isClassTeacher: Boolean(data.isClassTeacher),
          assignedClass: data.assignedClass || '',
          hasPassword: Boolean(data.hasPassword),
        };
      }
    }
  } catch {
    // Fallback below
  }

  const local = findLocalActiveStaff(cleanId, staffList);
  const staffId = serverStatus?.staffId || local?.id;
  const cloudCred = staffId ? await readCloudStaffCredential(staffId) : null;
  const localCred = staffId ? previewStaffCredentials.get(staffId) : undefined;

  if (serverStatus) {
    const hasCloudPass = Boolean(cloudCred && !cloudCred.isReset && cloudCred.hashHex);
    return {
      ...serverStatus,
      hasPassword: Boolean(serverStatus.hasPassword || hasCloudPass || localCred),
    };
  }

  if (!local) {
    return { found: false, error: 'No active registered staff found for this ID or mobile.' };
  }
  const hasCloudPass = Boolean(cloudCred && !cloudCred.isReset && cloudCred.hashHex);
  return {
    found: true,
    staffId: local.id,
    staffCode: local.staffCode,
    name: local.name,
    isClassTeacher: Boolean(local.isClassTeacher),
    assignedClass: local.assignedClass || '',
    hasPassword: Boolean(hasCloudPass || localCred),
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

  const matchedLocal = staffList.find(
    (s) =>
      s.isActive &&
      s.staffCode.trim().toLowerCase() === cleanCode.toLowerCase() &&
      (normalizeMobileDigits(s.mobileForIdCard) === cleanMobile ||
        normalizeMobileDigits(s.alternateMobile) === cleanMobile)
  );

  // Prevent overriding a password that Admin already set on Firestore
  if (matchedLocal) {
    const cloudCred = await readCloudStaffCredential(matchedLocal.id);
    if (cloudCred && !cloudCred.isReset && cloudCred.hashHex) {
      return {
        success: false,
        error: 'Staff password is already activated. Please log in directly or contact Admin to reset.',
      };
    }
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
      if (res.ok) {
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
      // If server explicitly rejected because password already set, honor that
      if (res.status === 403 && !matchedLocal) {
        return { success: false, error: data?.error || 'Could not activate staff login.' };
      }
      if (res.status === 403 && String(data?.error || '').toLowerCase().includes('already activated')) {
        return { success: false, error: data.error };
      }
    }
  } catch {
    // Fallback below if backend is unreachable
  }

  if (!matchedLocal) {
    return {
      success: false,
      error: 'Staff Code and Registered Mobile Number do not match any active staff record.',
    };
  }
  if (previewStaffCredentials.has(matchedLocal.id)) {
    return {
      success: false,
      error: 'Password already set for this staff member. Please log in directly.',
    };
  }

  const salt = crypto.getRandomValues(new Uint8Array(16));
  const saltHex = bytesToHex(salt);
  const hashHex = await derivePbkdf2Hex(cleanPass, saltHex);
  previewStaffCredentials.set(matchedLocal.id, { saltHex, hashHex, updatedAtMs: Date.now() });
  inMemoryStaffBearerToken = `preview-staff-${matchedLocal.id}`;
  return {
    success: true,
    staff: {
      staffId: matchedLocal.id,
      staffCode: matchedLocal.staffCode,
      name: matchedLocal.name,
      isClassTeacher: Boolean(matchedLocal.isClassTeacher),
      assignedClass: matchedLocal.assignedClass || '',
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

  const matchedLocal = findLocalActiveStaff(cleanId, staffList);

  // Query BOTH Server and Firestore so whichever Admin mode set/reset the password latest ALWAYS wins
  let serverResult: {
    status: number;
    ok: boolean;
    needsPasswordSetup: boolean;
    updatedAtMs: number;
    token?: string;
    staff?: StaffSessionInfo;
    error?: string;
    staffId?: string;
  } | null = null;

  try {
    const res = await fetch('/api/staff/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ identifier: cleanId, password: cleanPass }),
    });
    const ctype = res.headers.get('content-type') || '';
    if (ctype.includes('application/json')) {
      const data = await res.json();
      serverResult = {
        status: res.status,
        ok: res.ok,
        needsPasswordSetup: Boolean(data?.needsPasswordSetup),
        updatedAtMs: typeof data?.updatedAtMs === 'number' ? data.updatedAtMs : 0,
        token: data?.token,
        staffId: data?.staffId || data?.staff?.id,
        staff: res.ok && data?.staff
          ? {
              staffId: data.staff.id,
              staffCode: data.staff.staffCode,
              name: data.staff.name,
              isClassTeacher: Boolean(data.staff.isClassTeacher),
              assignedClass: data.staff.assignedClass || '',
            }
          : undefined,
        error: data?.error,
      };
    }
  } catch {
    serverResult = null;
  }

  const lookupStaffId = matchedLocal?.id || serverResult?.staffId || '';
  const cloudCred = lookupStaffId ? await readCloudStaffCredential(lookupStaffId) : null;
  const serverUpdatedAtMs = serverResult?.updatedAtMs ?? -1;
  const cloudUpdatedAtMs = cloudCred?.updatedAtMs ?? -1;

  // Case 1: Firestore credential exists and is newer than (or equal to when server missing/stale) Server credential
  if (cloudCred && cloudUpdatedAtMs >= serverUpdatedAtMs) {
    if (cloudCred.isReset) {
      return {
        success: false,
        needsPasswordSetup: true,
        error: 'Password was reset by Admin. Use "First-Time Password Setup" with your Staff Code & Mobile.',
      };
    }
    if (cloudCred.saltHex && cloudCred.hashHex) {
      const candidate = await derivePbkdf2Hex(cleanPass, cloudCred.saltHex);
      if (candidate === cloudCred.hashHex) {
        if (!matchedLocal && !serverResult?.staff) {
          return { success: false, error: 'Active staff account not found.' };
        }
        const info: StaffSessionInfo = matchedLocal
          ? {
              staffId: matchedLocal.id,
              staffCode: matchedLocal.staffCode,
              name: matchedLocal.name,
              isClassTeacher: Boolean(matchedLocal.isClassTeacher),
              assignedClass: matchedLocal.assignedClass || '',
            }
          : (serverResult!.staff as StaffSessionInfo);
        inMemoryStaffBearerToken = serverResult?.token || `cloud-staff-${info.staffId}`;
        return { success: true, staff: info };
      }
      // If cloud has a newer reset hash and password didn't match it, do NOT fall back to older server hash
      if (cloudUpdatedAtMs > serverUpdatedAtMs) {
        return { success: false, error: 'Invalid Staff password.' };
      }
    }
  }

  // Case 2: Server responded and is newer (or cloud credential didn't exist)
  if (serverResult) {
    if (serverResult.ok && serverResult.staff) {
      inMemoryStaffBearerToken = serverResult.token || null;
      return { success: true, staff: serverResult.staff };
    }
    // If server returned 404 (staff added only in Firestore, not synced to server yet), check preview fallback below
    if (serverResult.status !== 404) {
      return {
        success: false,
        needsPasswordSetup: serverResult.needsPasswordSetup,
        error: serverResult.error || 'Invalid Staff ID or Password.',
      };
    }
  }

  // Case 3: Local fallback when backend doesn't have the staff record or is unreachable
  if (!matchedLocal) {
    return {
      success: false,
      error: serverResult?.error || 'No active registered staff found for this ID or mobile.',
    };
  }
  const localCred = previewStaffCredentials.get(matchedLocal.id);
  if (!localCred) {
    return {
      success: false,
      needsPasswordSetup: true,
      error: 'Password not set yet. Use "First-Time Password Setup" with your Staff Code & Mobile.',
    };
  }
  const candidate = await derivePbkdf2Hex(cleanPass, localCred.saltHex);
  if (candidate !== localCred.hashHex) {
    return { success: false, error: 'Invalid Password.' };
  }
  inMemoryStaffBearerToken = `preview-staff-${matchedLocal.id}`;
  return {
    success: true,
    staff: {
      staffId: matchedLocal.id,
      staffCode: matchedLocal.staffCode,
      name: matchedLocal.name,
      isClassTeacher: Boolean(matchedLocal.isClassTeacher),
      assignedClass: matchedLocal.assignedClass || '',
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
  const token = getRealServerAdminToken();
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
  const token = getRealServerAdminToken();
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
  const token = getRealServerAdminToken();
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
  const token = getRealServerAdminToken();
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
  reset = false,
  options?: {
    staffMeta?: StaffMember;
    hasFirestoreAdmin?: boolean;
  }
): Promise<{ success: boolean; error?: string }> {
  const cleanPass = password.trim();
  if (!reset && cleanPass.length < 4) {
    return { success: false, error: 'Password must be at least 4 characters.' };
  }

  const nowMs = Date.now();
  const token = getRealServerAdminToken();
  let savedServer = false;
  let serverError = '';

  if (token) {
    try {
      const m = options?.staffMeta;
      const res = await fetch('/api/admin/staff-password', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          staffId,
          password: cleanPass,
          reset,
          updatedAtMs: nowMs,
          staffMeta: m
            ? {
                staffCode: m.staffCode,
                name: m.name,
                mobileForIdCard: m.mobileForIdCard || '',
                alternateMobile: m.alternateMobile || '',
                isActive: m.isActive,
                isClassTeacher: Boolean(m.isClassTeacher),
                assignedClass: m.assignedClass || '',
              }
            : undefined,
        }),
      });
      const ctype = res.headers.get('content-type') || '';
      if (ctype.includes('application/json')) {
        const data = await res.json();
        if (res.ok) {
          savedServer = true;
        } else {
          serverError = data?.error || 'Failed to update password on server.';
        }
      }
    } catch {
      serverError = 'Could not reach server to update staff password.';
    }
  }

  // Persist hashed PBKDF2-SHA256 credential to Firestore when Google Admin is signed in
  let savedCloud = false;
  let cloudError = '';
  let localSalt = '';
  let localHash = '';

  if (!reset) {
    const salt = crypto.getRandomValues(new Uint8Array(16));
    localSalt = bytesToHex(salt);
    localHash = await derivePbkdf2Hex(cleanPass, localSalt);
  }

  if (options?.hasFirestoreAdmin && auth.currentUser && /^[a-zA-Z0-9_-]{1,128}$/.test(staffId)) {
    try {
      await setDoc(doc(db, 'staff_credentials', staffId), {
        staffId,
        staffCode: (options.staffMeta?.staffCode || staffId).slice(0, 40),
        saltHex: reset ? '' : localSalt,
        hashHex: reset ? '' : localHash,
        isReset: reset,
        updatedAtMs: nowMs,
        updatedAt: serverTimestamp(),
        updatedBy: auth.currentUser.uid,
      });
      savedCloud = true;
    } catch (err: any) {
      cloudError = err?.message || 'Could not save staff password to cloud.';
    }
  }

  if (savedServer || savedCloud) {
    if (reset) {
      previewStaffCredentials.delete(staffId);
    } else if (localSalt && localHash) {
      previewStaffCredentials.set(staffId, { saltHex: localSalt, hashHex: localHash, updatedAtMs: nowMs });
    }
    return { success: true };
  }

  return {
    success: false,
    error:
      cloudError ||
      serverError ||
      'Admin session could not persist the password. Please sign in again via Admin ID/Password or Google Admin.',
  };
}


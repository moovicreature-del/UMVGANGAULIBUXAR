import { useCallback, useEffect, useState } from 'react';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  setDoc,
  updateDoc,
  serverTimestamp,
} from 'firebase/firestore';
import { db, auth } from '../firebase';
import { getRealServerAdminToken } from '../utils/adminAuthClient';
import {
  LibrarianAccount,
  LibrarianAccountStatus,
  LibraryAuditRecord,
  LibraryBook,
  LibraryCirculation,
  LibraryMember,
  LibraryPeriodical,
  generatePasswordSalt,
  hashLibraryPassword,
  normalizeLibrarianUserId,
} from '../types/library';

const KEYS = {
  accounts: 'umvg_lib_accounts_v1',
  session: 'umvg_lib_session_v1',
  books: 'umvg_lib_books_v1',
  members: 'umvg_lib_members_v1',
  circulations: 'umvg_lib_circulations_v1',
  periodicals: 'umvg_lib_periodicals_v1',
  audits: 'umvg_lib_audits_v1',
};

function readList<T>(key: string): T[] {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as T[]) : [];
  } catch {
    return [];
  }
}

function writeList<T>(key: string, items: T[]) {
  try {
    window.localStorage.setItem(key, JSON.stringify(items));
  } catch {
    // ignore quota errors
  }
}

function mapDocToLibrarian(id: string, d: Record<string, unknown>): LibrarianAccount {
  const status: LibrarianAccountStatus = ['Pending', 'Approved', 'Rejected', 'Deactivated'].includes(
    String(d.status)
  )
    ? (String(d.status) as LibrarianAccountStatus)
    : 'Pending';
  return {
    id,
    userId: String(d.userId || id),
    fullName: String(d.fullName || ''),
    staffCode: String(d.staffCode || ''),
    mobile: String(d.mobile || ''),
    email: String(d.email || ''),
    qualification: String(d.qualification || ''),
    designation: String(d.designation || 'Librarian'),
    passwordSalt: String(d.passwordSalt || ''),
    passwordHash: String(d.passwordHash || ''),
    status,
    isActive: Boolean(d.isActive && status === 'Approved'),
    createdAtMs: typeof d.createdAtMs === 'number' ? d.createdAtMs : Date.now(),
    updatedAtMs: typeof d.updatedAtMs === 'number' ? d.updatedAtMs : 0,
    approvedBy: String(d.approvedBy || ''),
    note: String(d.note || ''),
  };
}

function sanitizeSessionLibrarian(acc: LibrarianAccount): LibrarianAccount {
  return {
    ...acc,
    passwordSalt: '',
    passwordHash: '',
  };
}

function mergeAccountLists(
  base: LibrarianAccount[],
  incoming: LibrarianAccount[],
  deletedIds?: Set<string>
): LibrarianAccount[] {
  const map = new Map<string, LibrarianAccount>();
  for (const a of base) {
    if (deletedIds?.has(a.id)) continue;
    map.set(a.id, a);
  }
  for (const inc of incoming) {
    if (deletedIds?.has(inc.id)) continue;
    const prev = map.get(inc.id);
    if (!prev) {
      map.set(inc.id, inc);
      continue;
    }
    const useIncoming = inc.updatedAtMs >= prev.updatedAtMs;
    const winner = useIncoming ? inc : prev;
    const fallback = useIncoming ? prev : inc;
    map.set(inc.id, {
      ...winner,
      passwordSalt: winner.passwordSalt || fallback.passwordSalt || '',
      passwordHash: winner.passwordHash || fallback.passwordHash || '',
    });
  }
  return Array.from(map.values()).sort((a, b) => b.createdAtMs - a.createdAtMs);
}

export interface RegisterLibrarianInput {
  fullName: string;
  staffCode: string;
  mobile: string;
  email: string;
  qualification: string;
  designation: string;
  userId: string;
  password: string;
}

export interface LibraryActionResult {
  ok: boolean;
  messageEn: string;
  messageHi: string;
}

export function useLibraryStore(isAdmin: boolean) {
  const [accounts, setAccounts] = useState<LibrarianAccount[]>(() =>
    readList<LibrarianAccount>(KEYS.accounts)
  );
  const [loggedInLibrarian, setLoggedInLibrarian] = useState<LibrarianAccount | null>(() => {
    try {
      const raw = window.localStorage.getItem(KEYS.session);
      return raw ? (JSON.parse(raw) as LibrarianAccount) : null;
    } catch {
      return null;
    }
  });

  const [books, setBooks] = useState<LibraryBook[]>(() => readList<LibraryBook>(KEYS.books));
  const [members, setMembers] = useState<LibraryMember[]>(() =>
    readList<LibraryMember>(KEYS.members)
  );
  const [circulations, setCirculations] = useState<LibraryCirculation[]>(() =>
    readList<LibraryCirculation>(KEYS.circulations)
  );
  const [periodicals, setPeriodicals] = useState<LibraryPeriodical[]>(() =>
    readList<LibraryPeriodical>(KEYS.periodicals)
  );
  const [audits, setAudits] = useState<LibraryAuditRecord[]>(() =>
    readList<LibraryAuditRecord>(KEYS.audits)
  );

  useEffect(() => writeList(KEYS.books, books), [books]);
  useEffect(() => writeList(KEYS.members, members), [members]);
  useEffect(() => writeList(KEYS.circulations, circulations), [circulations]);
  useEffect(() => writeList(KEYS.periodicals, periodicals), [periodicals]);
  useEffect(() => writeList(KEYS.audits, audits), [audits]);
  useEffect(() => writeList(KEYS.accounts, accounts), [accounts]);

  // Admin sync from BOTH Server (/api/admin/librarians) AND Firestore (librarian_accounts)
  useEffect(() => {
    if (!isAdmin) return;
    let cancelled = false;
    const token = getRealServerAdminToken();

    if (token) {
      const loadServerLibrarians = async () => {
        try {
          const res = await fetch('/api/admin/librarians', {
            headers: { Authorization: `Bearer ${token}` },
          });
          const ctype = res.headers.get('content-type') || '';
          if (!res.ok || !ctype.includes('application/json') || cancelled) return;
          const data = await res.json();
          const serverList: LibrarianAccount[] = Array.isArray(data?.accounts)
            ? data.accounts.map((item: Record<string, unknown>) =>
                mapDocToLibrarian(String(item.id || item.userId || ''), item)
              )
            : [];
          const deletedSet = new Set<string>(
            Array.isArray(data?.deletedIds) ? data.deletedIds.map(String) : []
          );
          if (!cancelled) {
            setAccounts((prev) => mergeAccountLists(prev, serverList, deletedSet));
          }
        } catch {
          // ignore transient network error
        }
      };
      loadServerLibrarians();
    }

    if (!auth.currentUser) return;
    const unsub = onSnapshot(
      collection(db, 'librarian_accounts'),
      (snap) => {
        const cloud: LibrarianAccount[] = snap.docs.map((docSnap) =>
          mapDocToLibrarian(docSnap.id, docSnap.data() as Record<string, unknown>)
        );
        setAccounts((prev) => mergeAccountLists(prev, cloud));
      },
      (err) => {
        console.warn('Librarian accounts sync note:', err.message);
      }
    );
    return () => {
      cancelled = true;
      unsub();
    };
  }, [isAdmin, auth.currentUser?.uid]);

  // Keep active librarian session synced with latest deactivation status from Server & Firestore
  useEffect(() => {
    if (!loggedInLibrarian || loggedInLibrarian.id === 'admin_override') return;
    let cancelled = false;
    const verify = async () => {
      let serverCheck: { status: string; isActive: boolean; updatedAtMs: number } | null = null;
      let cloudCheck: { status: string; isActive: boolean; updatedAtMs: number } | null = null;

      try {
        const res = await fetch('/api/library/status-check', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ id: loggedInLibrarian.id }),
        });
        const ctype = res.headers.get('content-type') || '';
        if (res.ok && ctype.includes('application/json')) {
          const data = await res.json();
          if (data?.found) {
            serverCheck = {
              status: String(data.status || 'Pending'),
              isActive: Boolean(data.isActive),
              updatedAtMs: typeof data.updatedAtMs === 'number' ? data.updatedAtMs : 0,
            };
          }
        }
      } catch {
        // ignore
      }

      try {
        const snap = await getDoc(doc(db, 'librarian_accounts', loggedInLibrarian.id));
        if (snap.exists()) {
          const latest = mapDocToLibrarian(
            snap.id,
            snap.data() as Record<string, unknown>
          );
          cloudCheck = {
            status: latest.status,
            isActive: latest.isActive,
            updatedAtMs: latest.updatedAtMs,
          };
        }
      } catch {
        // ignore
      }

      if (cancelled) return;
      const chosen =
        serverCheck && cloudCheck
          ? serverCheck.updatedAtMs >= cloudCheck.updatedAtMs
            ? serverCheck
            : cloudCheck
          : serverCheck || cloudCheck;

      if (chosen && (!chosen.isActive || chosen.status !== 'Approved')) {
        setLoggedInLibrarian(null);
        try {
          window.localStorage.removeItem(KEYS.session);
        } catch {
          // ignore
        }
      }
    };
    verify();
    return () => {
      cancelled = true;
    };
  }, [loggedInLibrarian?.id]);

  const registerLibrarian = useCallback(
    async (input: RegisterLibrarianInput): Promise<LibraryActionResult> => {
      const id = normalizeLibrarianUserId(input.userId);
      const cleanPassword = input.password.trim();
      if (id.length < 4) {
        return {
          ok: false,
          messageEn: 'User ID must be at least 4 characters (letters, digits, _, ., -).',
          messageHi: 'User ID कम से कम 4 अक्षर/अंक का होना चाहिए।',
        };
      }
      if (cleanPassword.length < 6) {
        return {
          ok: false,
          messageEn: 'Password must be at least 6 characters.',
          messageHi: 'पासवर्ड कम से कम 6 अक्षर/अंक का होना चाहिए।',
        };
      }
      const mobileDigits = input.mobile.replace(/\D+/g, '').slice(-10);
      if (mobileDigits.length !== 10) {
        return {
          ok: false,
          messageEn: 'Please enter a valid 10-digit mobile number.',
          messageHi: 'कृपया 10 अंकों का सही मोबाइल नंबर दर्ज करें।',
        };
      }

      // Check duplicate on Server & Firestore
      try {
        const snap = await getDoc(doc(db, 'librarian_accounts', id));
        if (snap.exists()) {
          return {
            ok: false,
            messageEn: `User ID "${id}" is already registered. Please choose another User ID.`,
            messageHi: `User ID "${id}" पहले से पंजीकृत है। कृपया दूसरा User ID चुनें।`,
          };
        }
      } catch {
        // continue
      }

      const salt = generatePasswordSalt();
      const passwordHash = await hashLibraryPassword(cleanPassword, salt);
      const now = Date.now();
      const account: LibrarianAccount = {
        id,
        userId: input.userId.trim(),
        fullName: input.fullName.trim(),
        staffCode: input.staffCode.trim(),
        mobile: mobileDigits,
        email: input.email.trim(),
        qualification: input.qualification.trim(),
        designation: input.designation.trim() || 'Librarian',
        passwordSalt: salt,
        passwordHash,
        status: 'Pending',
        isActive: false,
        createdAtMs: now,
        updatedAtMs: now,
        approvedBy: '',
        note: '',
      };

      let savedServer = false;
      let duplicateServerError = '';
      try {
        const res = await fetch('/api/library/register', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            userId: account.userId,
            fullName: account.fullName,
            staffCode: account.staffCode,
            mobile: account.mobile,
            email: account.email,
            qualification: account.qualification,
            designation: account.designation,
            password: cleanPassword,
            passwordSalt: salt,
            createdAtMs: now,
          }),
        });
        const ctype = res.headers.get('content-type') || '';
        if (ctype.includes('application/json')) {
          const data = await res.json();
          if (res.ok) {
            savedServer = true;
          } else if (res.status === 409) {
            duplicateServerError = data?.error || `User ID "${id}" is already registered.`;
          }
        }
      } catch {
        // continue to Firestore
      }

      if (duplicateServerError) {
        return {
          ok: false,
          messageEn: duplicateServerError,
          messageHi: `User ID "${id}" पहले से पंजीकृत है। कृपया दूसरा User ID चुनें।`,
        };
      }

      let savedCloud = false;
      try {
        await setDoc(doc(db, 'librarian_accounts', id), {
          userId: account.userId,
          fullName: account.fullName,
          staffCode: account.staffCode,
          mobile: account.mobile,
          email: account.email,
          qualification: account.qualification,
          designation: account.designation,
          passwordSalt: account.passwordSalt,
          passwordHash: account.passwordHash,
          status: 'Pending',
          isActive: false,
          createdAtMs: now,
          updatedAtMs: now,
          approvedBy: '',
          note: '',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        savedCloud = true;
      } catch (err) {
        console.warn('Firestore librarian register note:', err);
      }

      if (!savedServer && !savedCloud) {
        return {
          ok: false,
          messageEn: 'Could not save registration right now. Please check your connection and try again.',
          messageHi: 'अभी पंजीकरण सेव नहीं हो सका। कृपया इंटरनेट जांचें और पुनः प्रयास करें।',
        };
      }

      setAccounts((prev) => [account, ...prev.filter((a) => a.id !== id)]);

      return {
        ok: true,
        messageEn: `Registration submitted for User ID "${account.userId}". Login will activate after Admin approval.`,
        messageHi: `User ID "${account.userId}" का पंजीकरण सफल! एडमिन लॉगिन से अनुमोदन (Approval) मिलने के बाद ही आपका User ID और Password सक्रिय होगा।`,
      };
    },
    []
  );

  const loginLibrarian = useCallback(
    async (rawUserId: string, password: string): Promise<LibraryActionResult> => {
      const id = normalizeLibrarianUserId(rawUserId);
      const cleanPassword = password.trim();
      if (!id || !cleanPassword) {
        return {
          ok: false,
          messageEn: 'Enter both User ID and Password.',
          messageHi: 'कृपया User ID और Password दोनों दर्ज करें।',
        };
      }

      // Query BOTH Server and Firestore so whichever Admin mode approved/reset latest ALWAYS wins
      let serverRes: {
        status: number;
        ok: boolean;
        code: string;
        updatedAtMs: number;
        account?: LibrarianAccount;
      } | null = null;
      try {
        const res = await fetch('/api/library/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ userId: id, password: cleanPassword }),
        });
        const ctype = res.headers.get('content-type') || '';
        if (ctype.includes('application/json')) {
          const data = await res.json();
          serverRes = {
            status: res.status,
            ok: Boolean(res.ok && data?.ok),
            code: String(data?.code || ''),
            updatedAtMs: typeof data?.updatedAtMs === 'number' ? data.updatedAtMs : -1,
            account:
              res.ok && data?.account
                ? mapDocToLibrarian(String(data.account.id || id), data.account as Record<string, unknown>)
                : undefined,
          };
        }
      } catch {
        serverRes = null;
      }

      let cloudAcc: LibrarianAccount | null = null;
      try {
        const snap = await getDoc(doc(db, 'librarian_accounts', id));
        if (snap.exists()) {
          cloudAcc = mapDocToLibrarian(snap.id, snap.data() as Record<string, unknown>);
        }
      } catch {
        cloudAcc = null;
      }

      const serverFound = Boolean(serverRes && serverRes.status !== 404);
      const serverTs = serverFound ? serverRes!.updatedAtMs : -1;
      const cloudTs = cloudAcc ? cloudAcc.updatedAtMs : -1;

      // Helper to evaluate a Firestore/local account object
      const evaluateAccount = async (found: LibrarianAccount): Promise<LibraryActionResult> => {
        const candidateHash = await hashLibraryPassword(cleanPassword, found.passwordSalt);
        if (candidateHash !== found.passwordHash) {
          return {
            ok: false,
            messageEn: 'Incorrect Password. Please try again.',
            messageHi: 'गलत पासवर्ड! कृपया सही पासवर्ड दर्ज करें।',
          };
        }
        if (found.status === 'Pending') {
          return {
            ok: false,
            messageEn: 'Your account is Pending Admin Approval. Please contact the Principal/Admin.',
            messageHi: 'आपका User ID अभी एडमिन अनुमोदन (Admin Approval) की प्रतीक्षा में है।',
          };
        }
        if (found.status === 'Rejected') {
          return {
            ok: false,
            messageEn: 'Your Librarian registration was rejected by Admin.',
            messageHi: 'आपका लाइब्रेरियन पंजीकरण एडमिन द्वारा अस्वीकृत कर दिया गया है।',
          };
        }
        if (!found.isActive || found.status === 'Deactivated') {
          return {
            ok: false,
            messageEn: 'This Librarian User ID has been Deactivated by Admin.',
            messageHi: 'यह लाइब्रेरियन User ID एडमिन द्वारा निष्क्रिय (Deactivated) कर दिया गया है।',
          };
        }
        const safeSession = sanitizeSessionLibrarian(found);
        setLoggedInLibrarian(safeSession);
        try {
          window.localStorage.setItem(KEYS.session, JSON.stringify(safeSession));
        } catch {
          // ignore
        }
        return {
          ok: true,
          messageEn: `Welcome, ${found.fullName}!`,
          messageHi: `स्वागत है, ${found.fullName}!`,
        };
      };

      const evaluateServerCode = (code: string): LibraryActionResult => {
        if (code === 'wrong_password') {
          return {
            ok: false,
            messageEn: 'Incorrect Password. Please try again.',
            messageHi: 'गलत पासवर्ड! कृपया सही पासवर्ड दर्ज करें।',
          };
        }
        if (code === 'pending') {
          return {
            ok: false,
            messageEn: 'Your account is Pending Admin Approval. Please contact the Principal/Admin.',
            messageHi: 'आपका User ID अभी एडमिन अनुमोदन (Admin Approval) की प्रतीक्षा में है।',
          };
        }
        if (code === 'rejected') {
          return {
            ok: false,
            messageEn: 'Your Librarian registration was rejected by Admin.',
            messageHi: 'आपका लाइब्रेरियन पंजीकरण एडमिन द्वारा अस्वीकृत कर दिया गया है।',
          };
        }
        if (code === 'deactivated') {
          return {
            ok: false,
            messageEn: 'This Librarian User ID has been Deactivated by Admin.',
            messageHi: 'यह लाइब्रेरियन User ID एडमिन द्वारा निष्क्रिय (Deactivated) कर दिया गया है।',
          };
        }
        return {
          ok: false,
          messageEn: 'Librarian User ID not found. Please register first.',
          messageHi: 'यह लाइब्रेरियन User ID नहीं मिला। कृपया पहले पंजीकरण करें।',
        };
      };

      // Choose the NEWEST record between Server and Firestore
      if (serverFound && (!cloudAcc || serverTs >= cloudTs)) {
        if (serverRes!.ok && serverRes!.account) {
          const safeSession = sanitizeSessionLibrarian(serverRes!.account);
          setLoggedInLibrarian(safeSession);
          try {
            window.localStorage.setItem(KEYS.session, JSON.stringify(safeSession));
          } catch {
            // ignore
          }
          return {
            ok: true,
            messageEn: `Welcome, ${safeSession.fullName}!`,
            messageHi: `स्वागत है, ${safeSession.fullName}!`,
          };
        }
        // Only fall through to cloudAcc if timestamps are literally equal (rare race)
        if (cloudAcc && cloudTs === serverTs && serverRes!.code === 'pending') {
          return evaluateAccount(cloudAcc);
        }
        return evaluateServerCode(serverRes!.code);
      }

      if (cloudAcc) {
        return evaluateAccount(cloudAcc);
      }

      // Final local cache fallback (only if neither server nor Firestore had it)
      const localFound = accounts.find((a) => a.id === id);
      if (localFound && localFound.passwordSalt && localFound.passwordHash) {
        return evaluateAccount(localFound);
      }

      return {
        ok: false,
        messageEn: 'Librarian User ID not found. Please register first.',
        messageHi: 'यह लाइब्रेरियन User ID नहीं मिला। कृपया पहले पंजीकरण करें।',
      };
    },
    [accounts]
  );

  const loginAsAdminOverride = useCallback((adminName: string) => {
    const now = Date.now();
    const session: LibrarianAccount = {
      id: 'admin_override',
      userId: 'ADMIN',
      fullName: adminName || 'Principal / Admin',
      staffCode: 'ADMIN',
      mobile: '',
      email: '',
      qualification: '',
      designation: 'Administrator',
      passwordSalt: '',
      passwordHash: '',
      status: 'Approved',
      isActive: true,
      createdAtMs: now,
      updatedAtMs: now,
      approvedBy: 'ADMIN',
      note: '',
    };
    setLoggedInLibrarian(session);
    try {
      window.localStorage.setItem(KEYS.session, JSON.stringify(session));
    } catch {
      // ignore
    }
  }, []);

  const logoutLibrarian = useCallback(() => {
    setLoggedInLibrarian(null);
    try {
      window.localStorage.removeItem(KEYS.session);
    } catch {
      // ignore
    }
  }, []);

  const updateLibrarianStatus = useCallback(
    async (
      id: string,
      status: LibrarianAccountStatus,
      note?: string
    ): Promise<LibraryActionResult> => {
      if (!isAdmin) {
        return {
          ok: false,
          messageEn: 'Admin permission required.',
          messageHi: 'एडमिन अनुमति आवश्यक है।',
        };
      }
      const target = accounts.find((a) => a.id === id);
      const isActive = status === 'Approved';
      const now = Date.now();
      const approver = auth.currentUser?.email || 'Admin';
      const token = getRealServerAdminToken();

      let savedServer = false;
      let serverErr = '';
      if (token) {
        try {
          const res = await fetch('/api/admin/librarians/status', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${token}`,
            },
            body: JSON.stringify({
              id,
              status,
              note,
              updatedAtMs: now,
              approvedBy: approver,
              account: target && target.passwordSalt && target.passwordHash ? target : undefined,
            }),
          });
          const ctype = res.headers.get('content-type') || '';
          if (ctype.includes('application/json')) {
            const data = await res.json();
            if (res.ok) {
              savedServer = true;
            } else {
              serverErr = data?.error || 'Could not update librarian status on server.';
            }
          }
        } catch {
          serverErr = 'Server unreachable while updating librarian status.';
        }
      }

      let savedCloud = false;
      let cloudErr = '';
      if (auth.currentUser) {
        try {
          await updateDoc(doc(db, 'librarian_accounts', id), {
            status,
            isActive,
            updatedAtMs: now,
            approvedBy: approver,
            note: note ?? target?.note ?? '',
            updatedAt: serverTimestamp(),
          });
          savedCloud = true;
        } catch (err: any) {
          cloudErr = err?.message || 'Could not update librarian status in cloud.';
        }
      }

      if (!savedServer && !savedCloud) {
        return {
          ok: false,
          messageEn:
            cloudErr ||
            serverErr ||
            'Could not save status change. Please sign in again via Admin ID/Password or Google Admin.',
          messageHi: 'स्टेटस अपडेट सेव नहीं हो सका। कृपया पुनः एडमिन लॉगिन करें।',
        };
      }

      setAccounts((prev) =>
        prev.map((a) =>
          a.id === id
            ? {
                ...a,
                status,
                isActive,
                updatedAtMs: now,
                approvedBy: approver,
                note: note ?? a.note,
              }
            : a
        )
      );

      if (loggedInLibrarian?.id === id && !isActive) {
        logoutLibrarian();
      }

      const label =
        status === 'Approved'
          ? 'Approved & Activated'
          : status === 'Deactivated'
          ? 'Deactivated'
          : status === 'Rejected'
          ? 'Rejected'
          : 'Moved to Pending';
      return {
        ok: true,
        messageEn: `Librarian ID "${target?.userId || id}" — ${label}.`,
        messageHi: `लाइब्रेरियन ID "${target?.userId || id}" — ${label}।`,
      };
    },
    [isAdmin, accounts, loggedInLibrarian?.id, logoutLibrarian]
  );

  const deleteLibrarianAccount = useCallback(
    async (id: string): Promise<LibraryActionResult> => {
      if (!isAdmin) {
        return {
          ok: false,
          messageEn: 'Admin permission required.',
          messageHi: 'एडमिन अनुमति आवश्यक है।',
        };
      }
      const token = getRealServerAdminToken();
      let deletedServer = false;
      let deletedCloud = false;

      if (token) {
        try {
          const res = await fetch(`/api/admin/librarians/${encodeURIComponent(id)}`, {
            method: 'DELETE',
            headers: { Authorization: `Bearer ${token}` },
          });
          if (res.ok) deletedServer = true;
        } catch {
          // ignore
        }
      }
      if (auth.currentUser) {
        try {
          await deleteDoc(doc(db, 'librarian_accounts', id));
          deletedCloud = true;
        } catch {
          // ignore
        }
      }

      if (!deletedServer && !deletedCloud) {
        return {
          ok: false,
          messageEn: 'Could not delete Librarian account right now. Please sign in again and retry.',
          messageHi: 'लाइब्रेरियन खाता हटाया नहीं जा सका। कृपया पुनः प्रयास करें।',
        };
      }

      setAccounts((prev) => prev.filter((a) => a.id !== id));
      if (loggedInLibrarian?.id === id) {
        logoutLibrarian();
      }
      return {
        ok: true,
        messageEn: `Deleted Librarian ID "${id}".`,
        messageHi: `लाइब्रेरियन ID "${id}" हटा दिया गया।`,
      };
    },
    [isAdmin, loggedInLibrarian?.id, logoutLibrarian]
  );

  const resetLibrarianCredentials = useCallback(
    async (
      oldId: string,
      newUserIdRaw: string,
      newPasswordRaw: string
    ): Promise<LibraryActionResult> => {
      if (!isAdmin) {
        return {
          ok: false,
          messageEn: 'Admin permission required.',
          messageHi: 'एडमिन अनुमति आवश्यक है।',
        };
      }
      const target = accounts.find((a) => a.id === oldId);
      if (!target) {
        return {
          ok: false,
          messageEn: 'Librarian account not found.',
          messageHi: 'लाइब्रेरियन खाता नहीं मिला।',
        };
      }

      const nextUserIdDisplay = newUserIdRaw.trim() || target.userId;
      const newId = normalizeLibrarianUserId(nextUserIdDisplay);
      if (newId.length < 4) {
        return {
          ok: false,
          messageEn: 'New User ID must be at least 4 characters (letters, digits, _, ., -).',
          messageHi: 'नया User ID कम से कम 4 अक्षर/अंक का होना चाहिए।',
        };
      }

      const nextPassword = newPasswordRaw.trim();
      if (nextPassword && nextPassword.length < 6) {
        return {
          ok: false,
          messageEn: 'New Password must be at least 6 characters (or leave blank to keep current password).',
          messageHi: 'नया पासवर्ड कम से कम 6 अक्षर/अंक का होना चाहिए।',
        };
      }

      if (newId !== oldId) {
        if (accounts.some((a) => a.id === newId)) {
          return {
            ok: false,
            messageEn: `User ID "${newId}" is already used by another librarian.`,
            messageHi: `User ID "${newId}" पहले से उपयोग में है।`,
          };
        }
        if (auth.currentUser) {
          try {
            const existsSnap = await getDoc(doc(db, 'librarian_accounts', newId));
            if (existsSnap.exists()) {
              return {
                ok: false,
                messageEn: `User ID "${newId}" already exists on cloud.`,
                messageHi: `User ID "${newId}" पहले से सर्वर पर मौजूद है।`,
              };
            }
          } catch {
            // continue
          }
        }
      }

      const nextSalt = nextPassword ? generatePasswordSalt() : target.passwordSalt;
      const nextHash = nextPassword
        ? await hashLibraryPassword(nextPassword, nextSalt)
        : target.passwordHash;
      const now = Date.now();
      const approver = auth.currentUser?.email || 'Admin';
      const token = getRealServerAdminToken();

      let savedServer = false;
      let serverErr = '';
      if (token) {
        try {
          const res = await fetch('/api/admin/librarians/reset-credentials', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${token}`,
            },
            body: JSON.stringify({
              oldId,
              newUserId: nextUserIdDisplay,
              newPassword: nextPassword,
              updatedAtMs: now,
              approvedBy: approver,
              account: target.passwordSalt && target.passwordHash ? target : undefined,
            }),
          });
          const ctype = res.headers.get('content-type') || '';
          if (ctype.includes('application/json')) {
            const data = await res.json();
            if (res.ok) {
              savedServer = true;
            } else {
              serverErr = data?.error || 'Could not reset librarian credentials on server.';
            }
          }
        } catch {
          serverErr = 'Server unreachable while resetting librarian credentials.';
        }
      }

      const updated: LibrarianAccount = {
        ...target,
        id: newId,
        userId: nextUserIdDisplay,
        passwordSalt: nextSalt,
        passwordHash: nextHash,
        updatedAtMs: now,
        approvedBy: approver,
      };

      let savedCloud = false;
      let cloudErr = '';
      if (auth.currentUser) {
        try {
          if (newId === oldId) {
            await updateDoc(doc(db, 'librarian_accounts', oldId), {
              userId: updated.userId,
              passwordSalt: updated.passwordSalt,
              passwordHash: updated.passwordHash,
              updatedAtMs: now,
              approvedBy: approver,
              updatedAt: serverTimestamp(),
            });
          } else {
            await setDoc(doc(db, 'librarian_accounts', newId), {
              userId: updated.userId,
              fullName: updated.fullName,
              staffCode: updated.staffCode,
              mobile: updated.mobile,
              email: updated.email,
              qualification: updated.qualification,
              designation: updated.designation,
              passwordSalt: updated.passwordSalt,
              passwordHash: updated.passwordHash,
              status: updated.status,
              isActive: updated.isActive,
              createdAtMs: updated.createdAtMs,
              updatedAtMs: now,
              approvedBy: approver,
              note: updated.note,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
            await deleteDoc(doc(db, 'librarian_accounts', oldId));
          }
          savedCloud = true;
        } catch (err: any) {
          cloudErr = err?.message || 'Could not reset librarian credentials in cloud.';
        }
      }

      if (!savedServer && !savedCloud) {
        return {
          ok: false,
          messageEn:
            cloudErr ||
            serverErr ||
            'Could not save new credentials. Please sign in again via Admin ID/Password or Google Admin.',
          messageHi: 'नया User ID / पासवर्ड सेव नहीं हो सका। कृपया पुनः एडमिन लॉगिन करें।',
        };
      }

      setAccounts((prev) => prev.map((a) => (a.id === oldId ? updated : a)));
      if (loggedInLibrarian?.id === oldId) {
        logoutLibrarian();
      }

      return {
        ok: true,
        messageEn: nextPassword
          ? `Credentials reset for ${target.fullName} (User ID: ${updated.userId}).`
          : `User ID updated to "${updated.userId}" for ${target.fullName}.`,
        messageHi: nextPassword
          ? `${target.fullName} का User ID (${updated.userId}) व पासवर्ड रीसेट हो गया।`
          : `${target.fullName} का User ID बदलकर "${updated.userId}" किया गया।`,
      };
    },
    [isAdmin, accounts, loggedInLibrarian?.id, logoutLibrarian]
  );

  return {
    accounts,
    loggedInLibrarian,
    registerLibrarian,
    loginLibrarian,
    loginAsAdminOverride,
    logoutLibrarian,
    updateLibrarianStatus,
    deleteLibrarianAccount,
    resetLibrarianCredentials,
    books,
    setBooks,
    members,
    setMembers,
    circulations,
    setCirculations,
    periodicals,
    setPeriodicals,
    audits,
    setAudits,
  };
}

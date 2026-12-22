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
    status: (['Pending', 'Approved', 'Rejected', 'Deactivated'].includes(String(d.status))
      ? String(d.status)
      : 'Pending') as LibrarianAccountStatus,
    isActive: Boolean(d.isActive),
    createdAtMs:
      typeof d.createdAtMs === 'number' ? d.createdAtMs : Date.now(),
    updatedAtMs:
      typeof d.updatedAtMs === 'number' ? d.updatedAtMs : Date.now(),
    approvedBy: String(d.approvedBy || ''),
    note: String(d.note || ''),
  };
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

  // Persist local library collections cleanly
  useEffect(() => writeList(KEYS.books, books), [books]);
  useEffect(() => writeList(KEYS.members, members), [members]);
  useEffect(() => writeList(KEYS.circulations, circulations), [circulations]);
  useEffect(() => writeList(KEYS.periodicals, periodicals), [periodicals]);
  useEffect(() => writeList(KEYS.audits, audits), [audits]);
  useEffect(() => writeList(KEYS.accounts, accounts), [accounts]);

  // Admin live subscription to Firestore librarian_accounts (cross-device approval & deactivation)
  useEffect(() => {
    if (!isAdmin || !auth.currentUser) return;
    const unsub = onSnapshot(
      collection(db, 'librarian_accounts'),
      (snap) => {
        const cloud: LibrarianAccount[] = snap.docs.map((docSnap) =>
          mapDocToLibrarian(docSnap.id, docSnap.data() as Record<string, unknown>)
        );
        cloud.sort((a, b) => b.createdAtMs - a.createdAtMs);
        setAccounts((prev) => {
          const map = new Map<string, LibrarianAccount>();
          prev.forEach((p) => map.set(p.id, p));
          cloud.forEach((c) => map.set(c.id, c));
          return Array.from(map.values()).sort((a, b) => b.createdAtMs - a.createdAtMs);
        });
      },
      (err) => {
        console.warn('Librarian accounts sync note:', err.message);
      }
    );
    return () => unsub();
  }, [isAdmin]);

  // Keep active librarian session synced with deactivation status on Firestore
  useEffect(() => {
    if (!loggedInLibrarian || loggedInLibrarian.id === 'admin_override') return;
    let cancelled = false;
    const verify = async () => {
      try {
        const snap = await getDoc(doc(db, 'librarian_accounts', loggedInLibrarian.id));
        if (cancelled) return;
        if (snap.exists()) {
          const latest = mapDocToLibrarian(
            snap.id,
            snap.data() as Record<string, unknown>
          );
          if (!latest.isActive || latest.status !== 'Approved') {
            setLoggedInLibrarian(null);
            window.localStorage.removeItem(KEYS.session);
          }
        }
      } catch {
        // Offline or rules pending — rely on current session
      }
    };
    verify();
    return () => {
      cancelled = true;
    };
  }, [loggedInLibrarian?.id]);

  const registerLibrarian = useCallback(
    async (
      input: RegisterLibrarianInput
    ): Promise<{ ok: boolean; messageHi: string; messageEn: string }> => {
      const id = normalizeLibrarianUserId(input.userId);
      if (id.length < 4) {
        return {
          ok: false,
          messageEn: 'User ID must be at least 4 characters (letters, digits, _, ., -).',
          messageHi: 'User ID कम से कम 4 अक्षर/अंक का होना चाहिए।',
        };
      }
      if (input.password.length < 6) {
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

      // Check duplicate locally & on Firestore
      if (accounts.some((a) => a.id === id)) {
        return {
          ok: false,
          messageEn: `User ID "${id}" is already registered. Please choose another User ID.`,
          messageHi: `User ID "${id}" पहले से पंजीकृत है। कृपया दूसरा User ID चुनें।`,
        };
      }
      try {
        const existingSnap = await getDoc(doc(db, 'librarian_accounts', id));
        if (existingSnap.exists()) {
          return {
            ok: false,
            messageEn: `User ID "${id}" is already registered on the server.`,
            messageHi: `User ID "${id}" पहले से सर्वर पर पंजीकृत है। कृपया दूसरा User ID चुनें।`,
          };
        }
      } catch {
        // Proceed with local save if offline/rules pending
      }

      const salt = generatePasswordSalt();
      const passwordHash = await hashLibraryPassword(input.password, salt);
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

      setAccounts((prev) => [account, ...prev.filter((a) => a.id !== id)]);

      return {
        ok: true,
        messageEn: savedCloud
          ? `Registration submitted for User ID "${account.userId}". Login will activate after Admin approval.`
          : `Registration saved locally for User ID "${account.userId}". Login will activate after Admin approval.`,
        messageHi: `User ID "${account.userId}" का पंजीकरण सफल! एडमिन लॉगिन से अनुमोदन (Approval) मिलने के बाद ही आपका User ID और Password सक्रिय होगा।`,
      };
    },
    [accounts]
  );

  const loginLibrarian = useCallback(
    async (
      rawUserId: string,
      password: string
    ): Promise<{ ok: boolean; messageEn: string; messageHi: string }> => {
      const id = normalizeLibrarianUserId(rawUserId);
      if (!id || !password) {
        return {
          ok: false,
          messageEn: 'Enter both User ID and Password.',
          messageHi: 'कृपया User ID और Password दोनों दर्ज करें।',
        };
      }

      let found: LibrarianAccount | null = null;
      try {
        const snap = await getDoc(doc(db, 'librarian_accounts', id));
        if (snap.exists()) {
          found = mapDocToLibrarian(snap.id, snap.data() as Record<string, unknown>);
        }
      } catch {
        // Fallback to local cache
      }
      if (!found) {
        found = accounts.find((a) => a.id === id) || null;
      }
      if (!found) {
        return {
          ok: false,
          messageEn: 'Librarian User ID not found. Please register first.',
          messageHi: 'यह लाइब्रेरियन User ID नहीं मिला। कृपया पहले पंजीकरण करें।',
        };
      }

      const candidateHash = await hashLibraryPassword(password, found.passwordSalt);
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

      setLoggedInLibrarian(found);
      try {
        window.localStorage.setItem(KEYS.session, JSON.stringify(found));
      } catch {
        // ignore
      }
      return {
        ok: true,
        messageEn: `Welcome, ${found.fullName}!`,
        messageHi: `स्वागत है, ${found.fullName}!`,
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
    ) => {
      if (!isAdmin) return;
      const isActive = status === 'Approved';
      const now = Date.now();
      const approver = auth.currentUser?.email || 'Admin';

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

      if (auth.currentUser) {
        try {
          await updateDoc(doc(db, 'librarian_accounts', id), {
            status,
            isActive,
            updatedAtMs: now,
            approvedBy: approver,
            note: note ?? '',
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          console.warn('Firestore librarian status update note:', err);
        }
      }
    },
    [isAdmin, loggedInLibrarian?.id, logoutLibrarian]
  );

  const deleteLibrarianAccount = useCallback(
    async (id: string) => {
      if (!isAdmin) return;
      setAccounts((prev) => prev.filter((a) => a.id !== id));
      if (loggedInLibrarian?.id === id) {
        logoutLibrarian();
      }
      if (auth.currentUser) {
        try {
          await deleteDoc(doc(db, 'librarian_accounts', id));
        } catch (err) {
          console.warn('Firestore librarian delete note:', err);
        }
      }
    },
    [isAdmin, loggedInLibrarian?.id, logoutLibrarian]
  );

  const resetLibrarianCredentials = useCallback(
    async (
      oldId: string,
      newUserIdRaw: string,
      newPasswordRaw: string
    ): Promise<{ ok: boolean; messageEn: string; messageHi: string }> => {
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
                messageEn: `User ID "${newId}" already exists on server.`,
                messageHi: `User ID "${newId}" पहले से सर्वर पर मौजूद है।`,
              };
            }
          } catch {
            // continue with local update if offline
          }
        }
      }

      const nextSalt = nextPassword ? generatePasswordSalt() : target.passwordSalt;
      const nextHash = nextPassword
        ? await hashLibraryPassword(nextPassword, nextSalt)
        : target.passwordHash;
      const now = Date.now();
      const approver = auth.currentUser?.email || 'Admin';

      const updated: LibrarianAccount = {
        ...target,
        id: newId,
        userId: nextUserIdDisplay,
        passwordSalt: nextSalt,
        passwordHash: nextHash,
        updatedAtMs: now,
        approvedBy: approver,
      };

      setAccounts((prev) =>
        prev.map((a) => (a.id === oldId ? updated : a))
      );

      if (loggedInLibrarian?.id === oldId) {
        logoutLibrarian();
      }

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
        } catch (err) {
          console.warn('Firestore librarian credential reset note:', err);
        }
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

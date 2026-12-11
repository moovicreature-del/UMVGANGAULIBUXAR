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
  OperationType,
  handleFirestoreError,
} from '../firebase';
import {
  AdmissionRecord,
  AppreciationCertificate,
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
} from '../types';
import {
  DEFAULT_ADMISSIONS,
  DEFAULT_EXAM_SCHEDULES,
  DEFAULT_HOLIDAYS,
  DEFAULT_MARKSHEETS,
  DEFAULT_NOTICES,
  DEFAULT_SCHOOL_SETTINGS,
  DEFAULT_STAFF,
  DEFAULT_SYLLABUS,
} from '../data/vidyalayaData';
import { DEFAULT_OCCASIONS } from '../data/occasionDefaults';
import { DEFAULT_LEADERSHIP } from '../data/leadershipDefaults';
import { DEFAULT_SCHOOL_LOGO } from '../data/logoDefaults';
import { DEFAULT_CERTIFICATES } from '../data/certificateDefaults';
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

function makeId(prefix: string) {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

export function useSchoolData() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [adminSessionId, setAdminSessionId] = useState<string | null>(null);

  const hasFirestoreAdmin = Boolean(user && user.emailVerified && isAdminEmail(user.email));
  const isAdmin = Boolean(adminSessionId) || hasFirestoreAdmin;

  const [settings, setSettings] = useState<SchoolSettings>(DEFAULT_SCHOOL_SETTINGS);
  const [staffList, setStaffList] = useState<StaffMember[]>(
    DEFAULT_STAFF.map((s) => ({ ...s, downloadApproved: s.downloadApproved ?? true }))
  );
  const [admissions, setAdmissions] = useState<AdmissionRecord[]>(
    DEFAULT_ADMISSIONS.map((a) => ({
      ...a,
      downloadApproved: a.downloadApproved ?? a.status === 'Approved',
    }))
  );
  const [examSchedules, setExamSchedules] = useState<ExamSchedule[]>(
    DEFAULT_EXAM_SCHEDULES.map((e) => ({ ...e, downloadApproved: e.downloadApproved ?? true }))
  );
  const [marksheets, setMarksheets] = useState<MarksheetRecord[]>(
    DEFAULT_MARKSHEETS.map((m) => ({
      ...m,
      downloadApproved: m.downloadApproved ?? m.isPublished,
    }))
  );
  const [notices, setNotices] = useState<SchoolNotice[]>(DEFAULT_NOTICES);
  const [holidays, setHolidays] = useState<HolidayEntry[]>(DEFAULT_HOLIDAYS);
  const [syllabusList, setSyllabusList] = useState<SyllabusEntry[]>(DEFAULT_SYLLABUS);
  const [occasions, setOccasions] = useState<OccasionPhoto[]>(DEFAULT_OCCASIONS);
  const [leadershipList, setLeadershipList] = useState<LeadershipProfile[]>(DEFAULT_LEADERSHIP);
  const [schoolLogos, setSchoolLogos] = useState<SchoolLogoEntry[]>([]);
  const [certificates, setCertificates] = useState<AppreciationCertificate[]>(
    DEFAULT_CERTIFICATES.map((c) => ({ ...c, downloadApproved: c.downloadApproved ?? true }))
  );
  const [registeredMobiles, setRegisteredMobiles] = useState<RegisteredMobileUser[]>(
    DEFAULT_REGISTERED_MOBILES
  );

  const [verifiedDownloadUser, setVerifiedDownloadUser] = useState<{
    fullName: string;
    mobile: string;
    role: string;
  } | null>(null);

  const [cloudNotice, setCloudNotice] = useState<string>('');

  const activeLogoUrl = useMemo(() => {
    const active = schoolLogos.find((l) => l.isActive);
    return active?.logoDataUrl || DEFAULT_SCHOOL_LOGO;
  }, [schoolLogos]);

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
            setSettings({ ...DEFAULT_SCHOOL_SETTINGS, ...data, id: snap.id });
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
              return {
                ...raw,
                id: d.id,
                downloadApproved: raw.downloadApproved ?? true,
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
                return { ...raw, id: d.id, downloadApproved: raw.downloadApproved ?? true };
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
          if (!snap.empty) {
            const items: OccasionPhoto[] = snap.docs.map((d) => ({
              ...(d.data() as Omit<OccasionPhoto, 'id'>),
              id: d.id,
            }));
            items.sort((a, b) => b.eventDate.localeCompare(a.eventDate));
            setOccasions(items);
          }
        },
        (err) => console.warn('Occasions sync note:', err.message)
      )
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, 'leadership'), limit(20)),
        (snap) => {
          if (!snap.empty) {
            const cloudMap = new Map<string, LeadershipProfile>();
            snap.docs.forEach((d) => {
              cloudMap.set(d.id, {
                ...(d.data() as Omit<LeadershipProfile, 'id'>),
                id: d.id,
              });
            });
            const merged = new Map<string, LeadershipProfile>();
            DEFAULT_LEADERSHIP.forEach((d) => merged.set(d.id, d));
            cloudMap.forEach((val, key) => merged.set(key, val));
            const sorted = Array.from(merged.values()).sort(
              (a, b) => a.seniorityRank - b.seniorityRank
            );
            setLeadershipList(sorted);
          }
        },
        (err) => console.warn('Leadership sync note:', err.message)
      )
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, 'school_logos'), limit(25)),
        (snap) => {
          setSchoolLogos(
            snap.docs.map((d) => ({ ...(d.data() as Omit<SchoolLogoEntry, 'id'>), id: d.id }))
          );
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
              return { ...raw, id: d.id, downloadApproved: raw.downloadApproved ?? true };
            });
            setCertificates([
              ...cloudItems,
              ...DEFAULT_CERTIFICATES.map((c) => ({ ...c, downloadApproved: true })),
            ]);
          }
        },
        (err) => console.warn('Certificates sync note:', err.message)
      )
    );

    return () => {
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
              return {
                ...raw,
                id: d.id,
                downloadApproved: raw.downloadApproved ?? raw.isPublished,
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
                return {
                  ...raw,
                  id: d.id,
                  downloadApproved: raw.downloadApproved ?? raw.status === 'Approved',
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

  // Auth methods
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

  // Registered Mobile Verification for Downloads
  const verifyMobileForDownload = useCallback(
    async (
      mobileInput: string
    ): Promise<{ verified: boolean; user?: { fullName: string; mobile: string; role: string }; error?: string }> => {
      const mobile = normalizeMobileNumber(mobileInput);
      if (mobile.length !== 10) {
        return { verified: false, error: 'Please enter a valid 10-digit registered mobile number.' };
      }

      // Check server endpoint when Express auth route is mounted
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
        (m) => m.isActive && normalizeMobileNumber(m.mobile) === mobile
      );
      if (inRegistry) {
        const verifiedObj = {
          fullName: inRegistry.fullName,
          mobile: inRegistry.mobile,
          role: inRegistry.role,
        };
        setVerifiedDownloadUser(verifiedObj);
        return { verified: true, user: verifiedObj };
      }

      const inAdmissions = admissions.find(
        (a) =>
          (a.status === 'Approved' || a.downloadApproved) &&
          normalizeMobileNumber(a.phone) === mobile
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
        (s) => s.isActive && normalizeMobileNumber(s.mobileForIdCard || '') === mobile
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

      return {
        verified: false,
        error:
          'यह मोबाइल नंबर रजिस्टर्ड नहीं है या निष्क्रिय है। कृपया Admin से अपना मोबाइल नंबर रजिस्टर कराएं।',
      };
    },
    [registeredMobiles, admissions, staffList]
  );

  const clearVerifiedDownloadUser = useCallback(() => {
    setVerifiedDownloadUser(null);
  }, []);

  // Registered Mobile CRUD (Admin)
  const saveRegisteredMobile = useCallback(
    async (entry: Omit<RegisteredMobileUser, 'id'> & { id?: string }) => {
      if (!isAdmin) return;
      const cleanMobile = normalizeMobileNumber(entry.mobile);
      const id = entry.id || makeId('mob');
      const full: RegisteredMobileUser = {
        ...entry,
        id,
        mobile: cleanMobile,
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
            role: full.role,
            referenceCode: (full.referenceCode || '').slice(0, 40),
            isActive: Boolean(full.isActive),
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
            createdBy: user.uid,
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.WRITE, `registered_mobiles/${id}`);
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

  // Staff CRUD + Download Approval
  const registerStaffMember = useCallback(
    async (member: Omit<StaffMember, 'id' | 'isActive'>) => {
      const id = makeId('staff');
      const newMember: StaffMember = {
        ...member,
        id,
        isActive: true,
        downloadApproved: isAdmin ? member.downloadApproved ?? true : false,
        order: staffList.length + 1,
      };
      setStaffList((prev) => [...prev, newMember]);

      if (!user || !user.emailVerified) {
        setCloudNotice(
          isAdmin
            ? 'Staff member added & approved for Home slide & I-Card.'
            : 'Staff profile added in preview. Admin approval required before I-Card download.'
        );
        return { savedToCloud: false, member: newMember };
      }

      try {
        await setDoc(doc(db, 'staff_public', id), {
          staffCode: member.staffCode.slice(0, 40),
          name: member.name.slice(0, 100),
          nameHi: (member.nameHi || '').slice(0, 100),
          designation: member.designation.slice(0, 100),
          subject: member.subject.slice(0, 100),
          qualification: (member.qualification || '').slice(0, 120),
          teacherType: member.teacherType,
          joiningYear: (member.joiningYear || '2026').slice(0, 20),
          photoDataUrl: (member.photoDataUrl || '').slice(0, 240000),
          isActive: hasFirestoreAdmin,
          downloadApproved: hasFirestoreAdmin,
          order: staffList.length + 1,
          mobileForIdCard: (member.mobileForIdCard || '').slice(0, 30),
          bloodGroup: (member.bloodGroup || '').slice(0, 10),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
          createdBy: user.uid,
        });
        setCloudNotice('Staff member saved.');
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `staff_public/${id}`);
      }
      return { savedToCloud: hasFirestoreAdmin, member: newMember };
    },
    [user, isAdmin, hasFirestoreAdmin, staffList.length]
  );

  const updateStaffMember = useCallback(
    async (updated: StaffMember) => {
      if (!isAdmin) return;
      setStaffList((prev) => prev.map((s) => (s.id === updated.id ? updated : s)));
      if (hasFirestoreAdmin) {
        try {
          const ref = doc(db, 'staff_public', updated.id);
          const snap = await getDoc(ref);
          if (snap.exists()) {
            await updateDoc(ref, {
              staffCode: updated.staffCode.slice(0, 40),
              name: updated.name.slice(0, 100),
              nameHi: (updated.nameHi || '').slice(0, 100),
              designation: updated.designation.slice(0, 100),
              subject: updated.subject.slice(0, 100),
              qualification: (updated.qualification || '').slice(0, 120),
              teacherType: updated.teacherType,
              joiningYear: (updated.joiningYear || '2026').slice(0, 20),
              photoDataUrl: (updated.photoDataUrl || '').slice(0, 240000),
              isActive: Boolean(updated.isActive),
              downloadApproved: Boolean(updated.downloadApproved ?? true),
              mobileForIdCard: (updated.mobileForIdCard || '').slice(0, 30),
              bloodGroup: (updated.bloodGroup || '').slice(0, 10),
              updatedAt: serverTimestamp(),
            });
          }
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, `staff_public/${updated.id}`);
        }
      }
      setCloudNotice(`Updated staff profile: ${updated.name}`);
    },
    [isAdmin, hasFirestoreAdmin]
  );

  const toggleStaffDownloadApproval = useCallback(
    async (id: string, nextApproved: boolean) => {
      if (!isAdmin) return;
      setStaffList((prev) =>
        prev.map((s) => (s.id === id ? { ...s, downloadApproved: nextApproved } : s))
      );
      if (hasFirestoreAdmin) {
        try {
          const ref = doc(db, 'staff_public', id);
          const snap = await getDoc(ref);
          if (snap.exists()) {
            await updateDoc(ref, {
              downloadApproved: nextApproved,
              updatedAt: serverTimestamp(),
            });
          }
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, `staff_public/${id}`);
        }
      }
      setCloudNotice(
        nextApproved ? 'Staff I-Card download approved.' : 'Staff I-Card download held by Admin.'
      );
    },
    [isAdmin, hasFirestoreAdmin]
  );

  const deleteStaffMember = useCallback(
    async (id: string) => {
      if (!isAdmin) return;
      setStaffList((prev) => prev.filter((s) => s.id !== id));
      if (hasFirestoreAdmin) {
        try {
          await deleteDoc(doc(db, 'staff_public', id));
        } catch {
          // local default
        }
      }
      setCloudNotice('Staff profile deleted.');
    },
    [isAdmin, hasFirestoreAdmin]
  );

  // Student Admission CRUD + Approval
  const submitAdmission = useCallback(
    async (record: Omit<AdmissionRecord, 'id' | 'status'>) => {
      const id = makeId('adm');
      const fullRecord: AdmissionRecord = {
        ...record,
        id,
        status: isAdmin ? 'Approved' : 'Pending',
        downloadApproved: isAdmin ? true : false,
        createdBy: user?.uid,
      };
      setAdmissions((prev) => [fullRecord, ...prev]);

      if (!user || !user.emailVerified) {
        setCloudNotice(
          isAdmin
            ? 'Student admission saved & approved.'
            : 'Admission form submitted! Admin approval is required before ID card / receipt download.'
        );
        return { savedToCloud: false, record: fullRecord };
      }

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
          address: record.address.slice(0, 250),
          bloodGroup: (record.bloodGroup || '').slice(0, 10),
          previousSchool: (record.previousSchool || '').slice(0, 150),
          academicYear: record.academicYear.slice(0, 20),
          photoDataUrl: (record.photoDataUrl || '').slice(0, 240000),
          status: hasFirestoreAdmin ? 'Approved' : 'Pending',
          downloadApproved: hasFirestoreAdmin,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
          createdBy: user.uid,
        });
        setCloudNotice('Admission record saved.');
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `admissions/${id}`);
      }
      return { savedToCloud: true, record: fullRecord };
    },
    [user, isAdmin, hasFirestoreAdmin]
  );

  const updateAdmission = useCallback(
    async (updated: AdmissionRecord) => {
      if (!isAdmin) return;
      setAdmissions((prev) => prev.map((a) => (a.id === updated.id ? updated : a)));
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
              address: updated.address.slice(0, 250),
              bloodGroup: (updated.bloodGroup || '').slice(0, 10),
              previousSchool: (updated.previousSchool || '').slice(0, 150),
              academicYear: updated.academicYear.slice(0, 20),
              photoDataUrl: (updated.photoDataUrl || '').slice(0, 240000),
              status: updated.status,
              downloadApproved: Boolean(updated.downloadApproved ?? updated.status === 'Approved'),
              updatedAt: serverTimestamp(),
            });
          }
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, `admissions/${updated.id}`);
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
          a.id === id ? { ...a, status: 'Approved', downloadApproved: true, rollNo } : a
        )
      );
      if (hasFirestoreAdmin) {
        try {
          const ref = doc(db, 'admissions', id);
          const snap = await getDoc(ref);
          if (snap.exists()) {
            await updateDoc(ref, {
              status: 'Approved',
              downloadApproved: true,
              rollNo: rollNo.slice(0, 20),
              updatedAt: serverTimestamp(),
            });
          }
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, `admissions/${id}`);
        }
      }
      setCloudNotice('Student admission & ID download approved.');
    },
    [isAdmin, hasFirestoreAdmin]
  );

  const toggleAdmissionDownloadApproval = useCallback(
    async (id: string, nextApproved: boolean) => {
      if (!isAdmin) return;
      setAdmissions((prev) =>
        prev.map((a) =>
          a.id === id
            ? {
                ...a,
                downloadApproved: nextApproved,
                status: nextApproved ? 'Approved' : a.status,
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
              downloadApproved: nextApproved,
              updatedAt: serverTimestamp(),
            });
          }
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, `admissions/${id}`);
        }
      }
      setCloudNotice(
        nextApproved
          ? 'Student Receipt & I-Card download approved.'
          : 'Student download held by Admin.'
      );
    },
    [isAdmin, hasFirestoreAdmin]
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
      setCloudNotice('Student admission record deleted.');
    },
    [isAdmin, hasFirestoreAdmin]
  );

  // Occasions CRUD
  const addOccasionPhoto = useCallback(
    async (occasion: Omit<OccasionPhoto, 'id'>) => {
      const id = makeId('occ');
      const full: OccasionPhoto = { ...occasion, id };
      setOccasions((prev) => [full, ...prev]);

      if (!user || !user.emailVerified) {
        setCloudNotice('Occasion photo added to Home page slide.');
        return { savedToCloud: false, occasion: full };
      }

      try {
        await setDoc(doc(db, 'occasions', id), {
          title: occasion.title.slice(0, 140),
          titleHi: (occasion.titleHi || '').slice(0, 140),
          category: occasion.category,
          eventDate: occasion.eventDate.slice(0, 30),
          caption: (occasion.caption || '').slice(0, 400),
          photoDataUrl: occasion.photoDataUrl.slice(0, 290000),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
          createdBy: user.uid,
        });
        setCloudNotice('Occasion photo published to Home page slide.');
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `occasions/${id}`);
      }
      return { savedToCloud: true, occasion: full };
    },
    [user]
  );

  const updateOccasionPhoto = useCallback(
    async (updated: OccasionPhoto) => {
      if (!isAdmin) return;
      setOccasions((prev) => prev.map((o) => (o.id === updated.id ? updated : o)));
      if (hasFirestoreAdmin) {
        try {
          const ref = doc(db, 'occasions', updated.id);
          const snap = await getDoc(ref);
          if (snap.exists()) {
            await updateDoc(ref, {
              title: updated.title.slice(0, 140),
              titleHi: (updated.titleHi || '').slice(0, 140),
              category: updated.category,
              eventDate: updated.eventDate.slice(0, 30),
              caption: (updated.caption || '').slice(0, 400),
              photoDataUrl: updated.photoDataUrl.slice(0, 290000),
              updatedAt: serverTimestamp(),
            });
          }
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, `occasions/${updated.id}`);
        }
      }
      setCloudNotice(`Updated occasion: ${updated.title}`);
    },
    [isAdmin, hasFirestoreAdmin]
  );

  const deleteOccasionPhoto = useCallback(
    async (id: string) => {
      if (!isAdmin) return;
      setOccasions((prev) => prev.filter((o) => o.id !== id));
      if (hasFirestoreAdmin) {
        try {
          await deleteDoc(doc(db, 'occasions', id));
        } catch {
          // local item
        }
      }
      setCloudNotice('Occasion photo deleted.');
    },
    [isAdmin, hasFirestoreAdmin]
  );

  // Notices / News CRUD
  const addNotice = useCallback(
    async (notice: Omit<SchoolNotice, 'id'>) => {
      const id = makeId('not');
      const full: SchoolNotice = { ...notice, id };
      setNotices((prev) => [full, ...prev]);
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
        } catch (err) {
          handleFirestoreError(err, OperationType.CREATE, `notices/${id}`);
        }
      }
      setCloudNotice('News / Notice published.');
      return { savedToCloud: hasFirestoreAdmin, notice: full };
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
          handleFirestoreError(err, OperationType.UPDATE, `notices/${updated.id}`);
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
        } catch (err) {
          handleFirestoreError(err, OperationType.CREATE, `holidays/${id}`);
        }
      }
      setCloudNotice('Holiday added to school calendar.');
      return { savedToCloud: hasFirestoreAdmin, holiday: full };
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
          handleFirestoreError(err, OperationType.UPDATE, `holidays/${updated.id}`);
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
      setSettings(nextSettings);
      if (hasFirestoreAdmin && user) {
        try {
          await setDoc(doc(db, 'school_settings', 'main'), {
            schoolNameEn: nextSettings.schoolNameEn.slice(0, 150),
            schoolNameHi: nextSettings.schoolNameHi.slice(0, 150),
            udiseCode: nextSettings.udiseCode.slice(0, 30),
            bsebCode: nextSettings.bsebCode.slice(0, 30),
            email: nextSettings.email.slice(0, 120),
            phone: nextSettings.phone.slice(0, 40),
            address: nextSettings.address.slice(0, 250),
            principalName: nextSettings.principalName.slice(0, 100),
            currentShift: nextSettings.currentShift,
            effectiveDate: nextSettings.effectiveDate.slice(0, 40),
            timingsNote: nextSettings.timingsNote.slice(0, 300),
            periods: nextSettings.periods.slice(0, 15),
            updatedAt: serverTimestamp(),
            updatedBy: user.uid,
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.WRITE, 'school_settings/main');
        }
      }
      setCloudNotice('School profile & timings updated.');
      return { savedToCloud: hasFirestoreAdmin };
    },
    [hasFirestoreAdmin, user]
  );

  // Syllabus CRUD
  const addSyllabus = useCallback(
    async (entry: Omit<SyllabusEntry, 'id'>) => {
      const id = makeId('syl');
      const full: SyllabusEntry = { ...entry, id };
      setSyllabusList((prev) => [full, ...prev]);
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
        } catch (err) {
          handleFirestoreError(err, OperationType.CREATE, `syllabus/${id}`);
        }
      }
      setCloudNotice('Syllabus saved.');
      return { savedToCloud: hasFirestoreAdmin, entry: full };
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

  // Exam Schedules CRUD + Download Approval
  const addExamSchedule = useCallback(
    async (schedule: Omit<ExamSchedule, 'id'>) => {
      const id = makeId('exam');
      const full: ExamSchedule = {
        ...schedule,
        id,
        downloadApproved: isAdmin ? schedule.downloadApproved ?? true : false,
      };
      setExamSchedules((prev) => [full, ...prev]);
      if (hasFirestoreAdmin && user) {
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
            downloadApproved: true,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
            createdBy: user.uid,
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.CREATE, `exam_schedules/${id}`);
        }
      }
      setCloudNotice('Exam schedule saved.');
      return { savedToCloud: hasFirestoreAdmin, schedule: full };
    },
    [isAdmin, hasFirestoreAdmin, user]
  );

  const toggleExamDownloadApproval = useCallback(
    async (id: string, nextApproved: boolean) => {
      if (!isAdmin) return;
      setExamSchedules((prev) =>
        prev.map((e) => (e.id === id ? { ...e, downloadApproved: nextApproved } : e))
      );
      if (hasFirestoreAdmin) {
        try {
          const ref = doc(db, 'exam_schedules', id);
          const snap = await getDoc(ref);
          if (snap.exists()) {
            await updateDoc(ref, {
              downloadApproved: nextApproved,
              updatedAt: serverTimestamp(),
            });
          }
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, `exam_schedules/${id}`);
        }
      }
      setCloudNotice(
        nextApproved ? 'Exam schedule download approved.' : 'Exam schedule download held.'
      );
    },
    [isAdmin, hasFirestoreAdmin]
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

  // Marksheets CRUD + Download Approval
  const saveMarksheet = useCallback(
    async (record: Omit<MarksheetRecord, 'id'> & { id?: string }) => {
      const id = record.id || makeId('ms');
      const full: MarksheetRecord = {
        ...record,
        id,
        downloadApproved: isAdmin ? record.downloadApproved ?? record.isPublished : false,
      };
      setMarksheets((prev) => {
        const exists = prev.some((m) => m.id === id);
        return exists ? prev.map((m) => (m.id === id ? full : m)) : [full, ...prev];
      });
      if (hasFirestoreAdmin && user) {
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
            isPublished: Boolean(record.isPublished),
            downloadApproved: Boolean(full.downloadApproved),
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
            createdBy: user.uid,
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.WRITE, `marksheets/${id}`);
        }
      }
      setCloudNotice(record.isPublished ? 'Marksheet published.' : 'Marksheet draft saved.');
      return { savedToCloud: hasFirestoreAdmin, marksheet: full };
    },
    [isAdmin, hasFirestoreAdmin, user]
  );

  const togglePublishMarksheet = useCallback(
    async (id: string, nextPublished: boolean) => {
      if (!isAdmin) return;
      setMarksheets((prev) =>
        prev.map((m) =>
          m.id === id ? { ...m, isPublished: nextPublished, downloadApproved: nextPublished } : m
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
              updatedAt: serverTimestamp(),
            });
          }
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, `marksheets/${id}`);
        }
      }
    },
    [isAdmin, hasFirestoreAdmin]
  );

  const toggleMarksheetDownloadApproval = useCallback(
    async (id: string, nextApproved: boolean) => {
      if (!isAdmin) return;
      setMarksheets((prev) =>
        prev.map((m) => (m.id === id ? { ...m, downloadApproved: nextApproved } : m))
      );
      if (hasFirestoreAdmin) {
        try {
          const ref = doc(db, 'marksheets', id);
          const snap = await getDoc(ref);
          if (snap.exists()) {
            await updateDoc(ref, {
              downloadApproved: nextApproved,
              updatedAt: serverTimestamp(),
            });
          }
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, `marksheets/${id}`);
        }
      }
      setCloudNotice(
        nextApproved ? 'Marksheet download approved.' : 'Marksheet download held by Admin.'
      );
    },
    [isAdmin, hasFirestoreAdmin]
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

  // Certificates CRUD + Download Approval
  const saveCertificate = useCallback(
    async (cert: Omit<AppreciationCertificate, 'id'> & { id?: string }) => {
      const isSample = cert.id?.startsWith('cert-');
      const id = cert.id && !isSample ? cert.id : makeId('cawd');
      const full: AppreciationCertificate = {
        ...cert,
        id,
        downloadApproved: isAdmin ? cert.downloadApproved ?? true : false,
      };

      setCertificates((prev) => {
        const exists = prev.some((c) => c.id === id);
        return exists ? prev.map((c) => (c.id === id ? full : c)) : [full, ...prev];
      });

      if (hasFirestoreAdmin && user) {
        try {
          const ref = doc(db, 'certificates', id);
          const snap = await getDoc(ref);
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
            downloadApproved: Boolean(full.downloadApproved),
            updatedAt: serverTimestamp(),
          };
          if (snap.exists()) {
            await updateDoc(ref, payload);
          } else {
            await setDoc(ref, {
              ...payload,
              createdAt: serverTimestamp(),
              createdBy: user.uid,
            });
          }
        } catch (err) {
          handleFirestoreError(err, OperationType.WRITE, `certificates/${id}`);
        }
      }
      setCloudNotice(
        isAdmin
          ? 'Appreciation Certificate saved & approved for download.'
          : 'Certificate saved as draft. Admin approval required before download.'
      );
      return { savedToCloud: hasFirestoreAdmin, certificate: full };
    },
    [isAdmin, hasFirestoreAdmin, user]
  );

  const toggleCertificateDownloadApproval = useCallback(
    async (id: string, nextApproved: boolean) => {
      if (!isAdmin) return;
      setCertificates((prev) =>
        prev.map((c) => (c.id === id ? { ...c, downloadApproved: nextApproved } : c))
      );
      if (hasFirestoreAdmin && !id.startsWith('cert-')) {
        try {
          const ref = doc(db, 'certificates', id);
          const snap = await getDoc(ref);
          if (snap.exists()) {
            await updateDoc(ref, {
              downloadApproved: nextApproved,
              updatedAt: serverTimestamp(),
            });
          }
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, `certificates/${id}`);
        }
      }
      setCloudNotice(
        nextApproved
          ? 'Appreciation Certificate approved for download.'
          : 'Certificate download held by Admin.'
      );
    },
    [isAdmin, hasFirestoreAdmin]
  );

  const deleteCertificate = useCallback(
    async (id: string) => {
      if (!isAdmin) return;
      setCertificates((prev) => prev.filter((c) => c.id !== id));
      if (hasFirestoreAdmin && !id.startsWith('cert-')) {
        try {
          await deleteDoc(doc(db, 'certificates', id));
        } catch (err) {
          handleFirestoreError(err, OperationType.DELETE, `certificates/${id}`);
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
        seniorityRank: Math.max(1, Math.min(20, Number(leader.seniorityRank) || 1)),
      };

      setLeadershipList((prev) => {
        const exists = prev.some((l) => l.id === id);
        const updated = exists ? prev.map((l) => (l.id === id ? full : l)) : [...prev, full];
        return [...updated].sort((a, b) => a.seniorityRank - b.seniorityRank);
      });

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
        } catch (err) {
          handleFirestoreError(err, OperationType.WRITE, `leadership/${id}`);
        }
      }
      setCloudNotice('Leadership profile & seniority updated.');
      return { savedToCloud: hasFirestoreAdmin, leader: full };
    },
    [hasFirestoreAdmin, user]
  );

  const deleteLeadershipProfile = useCallback(
    async (id: string) => {
      if (!isAdmin) return;
      setLeadershipList((prev) => prev.filter((l) => l.id !== id));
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
          handleFirestoreError(err, OperationType.CREATE, `school_logos/${id}`);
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
          handleFirestoreError(err, OperationType.UPDATE, `school_logos/${id}`);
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
          handleFirestoreError(err, OperationType.DELETE, `school_logos/${id}`);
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
    updateStaffMember,
    toggleStaffDownloadApproval,
    deleteStaffMember,
    submitAdmission,
    updateAdmission,
    approveAdmission,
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
    toggleExamDownloadApproval,
    deleteExamSchedule,
    saveMarksheet,
    togglePublishMarksheet,
    toggleMarksheetDownloadApproval,
    deleteMarksheet,
    saveCertificate,
    toggleCertificateDownloadApproval,
    deleteCertificate,
    saveLeadershipProfile,
    deleteLeadershipProfile,
    uploadSchoolLogo,
    activateSchoolLogo,
    deleteSchoolLogo,
  };
}

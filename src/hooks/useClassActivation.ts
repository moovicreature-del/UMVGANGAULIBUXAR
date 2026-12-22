import { useCallback, useEffect, useMemo, useState } from 'react';
import { doc, onSnapshot, serverTimestamp, setDoc } from 'firebase/firestore';
import { auth, db } from '../firebase';

const STORAGE_KEY = 'umvg_class_activation_v1';
const DOC_REF_COLLECTION = 'class_activation';
const DOC_REF_ID = 'main';

export const DEFAULT_SCHOOL_CLASSES = [
  'Class 6',
  'Class 7',
  'Class 8',
  'Class 9',
  'Class 10',
  'Class 11',
  'Class 12',
];

export const ALL_CLASS_ORDER = [
  'Class 1',
  'Class 2',
  'Class 3',
  'Class 4',
  'Class 5',
  'Class 6',
  'Class 7',
  'Class 8',
  'Class 9',
  'Class 10',
  'Class 11',
  'Class 12',
];

export function normalizeClassKey(raw: string): string {
  const cleaned = (raw || '')
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ');
  if (!cleaned) return 'Other';

  const romanMap: Record<string, string> = {
    I: 'Class 1',
    II: 'Class 2',
    III: 'Class 3',
    IV: 'Class 4',
    V: 'Class 5',
    VI: 'Class 6',
    VII: 'Class 7',
    VIII: 'Class 8',
    IX: 'Class 9',
    X: 'Class 10',
    XI: 'Class 11',
    XII: 'Class 12',
  };

  const numMatch = cleaned.match(/\b(1[0-2]|[1-9])(?:ST|ND|RD|TH)?\b/);
  if (numMatch) return `Class ${numMatch[1]}`;

  for (const token of cleaned.split(' ')) {
    if (romanMap[token]) return romanMap[token];
  }

  return raw.trim() || 'Other';
}

function readLocalActiveClasses(): string[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return Array.from(new Set(parsed.map((c) => normalizeClassKey(String(c)))));
  } catch {
    return [];
  }
}

function writeLocalActiveClasses(list: string[]) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
  } catch {
    // ignore storage quota errors
  }
}

export function useClassActivation(isAdmin: boolean) {
  const [activeClasses, setActiveClasses] = useState<string[]>(() =>
    readLocalActiveClasses()
  );

  // Persist local cache
  useEffect(() => {
    writeLocalActiveClasses(activeClasses);
  }, [activeClasses]);

  // Live Firestore subscription for all clients so Admin Activate/Deactivate reflects everywhere
  useEffect(() => {
    const unsub = onSnapshot(
      doc(db, DOC_REF_COLLECTION, DOC_REF_ID),
      (snap) => {
        if (!snap.exists()) return;
        const data = snap.data() as { activeClasses?: unknown };
        if (Array.isArray(data.activeClasses)) {
          const normalized = Array.from(
            new Set(
              data.activeClasses
                .map((v) => normalizeClassKey(String(v)))
                .filter(Boolean)
            )
          );
          setActiveClasses(normalized);
        }
      },
      (err) => {
        console.warn('Class activation sync note:', err.message);
      }
    );
    return () => unsub();
  }, []);

  const persistToCloud = useCallback(
    async (next: string[]) => {
      if (!isAdmin || !auth.currentUser) return;
      try {
        await setDoc(doc(db, DOC_REF_COLLECTION, DOC_REF_ID), {
          activeClasses: next.slice(0, 30),
          updatedAt: serverTimestamp(),
          updatedBy: auth.currentUser.uid,
        });
      } catch (err) {
        console.warn('Firestore class_activation update note:', err);
      }
    },
    [isAdmin]
  );

  const activeSet = useMemo(() => new Set(activeClasses), [activeClasses]);

  const isClassActive = useCallback(
    (className: string): boolean => activeSet.has(normalizeClassKey(className)),
    [activeSet]
  );

  const setClassActive = useCallback(
    async (className: string, active: boolean) => {
      if (!isAdmin) return;
      const key = normalizeClassKey(className);
      setActiveClasses((prev) => {
        const set = new Set(prev);
        if (active) set.add(key);
        else set.delete(key);
        const next = Array.from(set);
        void persistToCloud(next);
        return next;
      });
    },
    [isAdmin, persistToCloud]
  );

  const setManyClassesActive = useCallback(
    async (classNames: string[], active: boolean) => {
      if (!isAdmin) return;
      const keys = classNames.map((c) => normalizeClassKey(c));
      setActiveClasses((prev) => {
        const set = new Set(prev);
        keys.forEach((k) => {
          if (active) set.add(k);
          else set.delete(k);
        });
        const next = Array.from(set);
        void persistToCloud(next);
        return next;
      });
    },
    [isAdmin, persistToCloud]
  );

  return {
    activeClasses,
    isClassActive,
    setClassActive,
    setManyClassesActive,
  };
}

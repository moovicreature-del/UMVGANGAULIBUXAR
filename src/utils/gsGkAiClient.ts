import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  where,
} from 'firebase/firestore';
import { OperationType, auth, db, handleFirestoreError, isAdminEmail } from '../firebase';
import type { GsGkBookId, GsGkQuestion, GsGkSectionCode } from '../data/gsGkData';

export const GSGK_AI_TARGET_PER_SECTION = 300;
export const GSGK_AI_BATCH_SIZE = 50;
export const GSGK_AI_CONCURRENCY = 4;

const AI_IDB_NAME = 'umvg_gsgk_ai_bank_db_v1';
const AI_IDB_STORE = 'books';
const AI_IDB_VERSION = 1;

const AI_FIRESTORE_COLLECTION = 'gsgk_ai_sections';
const AI_FIRESTORE_META_COLLECTION = 'gsgk_ai_meta';
const AI_FIRESTORE_META_DOC = 'summary';
const MAX_PAYLOAD_JSON_LEN = 640000;
const MAX_COUNTS_JSON_LEN = 7800;

const ALL_BOOK_IDS: GsGkBookId[] = [
  'bihar-special',
  'mahesh-barnwal',
  'lucent',
  'current-affairs',
];

export interface GsGkAiBankSummary {
  capPerSection: number;
  counts: Record<GsGkBookId, Record<string, number>>;
  grandTotal: number;
  cloudSynced?: boolean;
}

export interface GsGkAiGenerateResponse {
  ok: boolean;
  alreadyFull?: boolean;
  added?: number;
  skippedDuplicates?: number;
  totalInSection?: number;
  capPerSection?: number;
  batchFocusHi?: string;
  model?: string;
  items?: GsGkQuestion[];
  error?: string;
}

export interface CloudSaveResult {
  saved: boolean;
  reason?: 'auth-required' | 'size-limit' | 'error';
  uploadedSections?: number;
  uploadedQuestions?: number;
  errorMessage?: string;
}

/**
 * Safely converts any error value (string, { code, message }, Error, etc.)
 * into a plain user-facing string so React Error #31 can never occur.
 */
export function coerceSafeErrorString(raw: unknown, fallback: string): string {
  if (typeof raw === 'string') {
    const trimmed = raw.trim();
    if (!trimmed) return fallback;
    if (trimmed.startsWith('{')) {
      try {
        const parsed = JSON.parse(trimmed);
        return coerceSafeErrorString(parsed, fallback);
      } catch {
        // plain string starting with brace
      }
    }
    return trimmed;
  }
  if (raw && typeof raw === 'object') {
    const obj = raw as Record<string, unknown>;
    if (obj.error !== undefined && obj.error !== raw) {
      return coerceSafeErrorString(obj.error, fallback);
    }
    const msg = typeof obj.message === 'string' ? obj.message.trim() : '';
    const code = typeof obj.code === 'string' ? obj.code.trim().toLowerCase() : '';
    const lower = `${code} ${msg}`.toLowerCase();

    if (
      code === 'too_many_requests' ||
      lower.includes('rate limit') ||
      lower.includes('resource_exhausted') ||
      lower.includes('quota')
    ) {
      return lower.includes('per day') || lower.includes('daily')
        ? 'फ्री-टियर दैनिक API कोटा सीमा पूरी हो गई है। कृपया कोटा रीसेट होने पर प्रयास करें या Settings > Secrets में billing-enabled कुंजी चुनें।'
        : 'API कोटा सीमा अस्थायी रूप से पूरी हो गई है। कृपया कुछ देर बाद पुनः प्रयास करें।';
    }
    if (
      code === 'permission_denied' ||
      code === 'api_key_invalid' ||
      lower.includes('api key not valid')
    ) {
      return 'Gemini API कुंजी अमान्य है या अनुमति उपलब्ध नहीं है। कृपया Settings > Secrets में GEMINI_API_KEY जाँचें।';
    }
    if (msg) return msg;
    if (code) return `त्रुटि कोड: ${code}`;
  }
  return fallback;
}

const VALID_SECTIONS = new Set<string>(['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H']);

function toPlainString(val: unknown): string {
  if (typeof val === 'string') return val.trim();
  if (typeof val === 'number' || typeof val === 'boolean') return String(val);
  return '';
}

export function sanitizeAiQuestionItem(
  raw: unknown,
  bookId: GsGkBookId
): GsGkQuestion | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const id = toPlainString(obj.id);
  const secRaw = toPlainString(obj.section).toUpperCase();
  const question = toPlainString(obj.question);
  const answer = toPlainString(obj.answer);
  if (!id || !VALID_SECTIONS.has(secRaw) || question.length < 3 || !answer) {
    return null;
  }
  const tag = toPlainString(obj.tag) || 'AI • परीक्षा पैटर्न';
  const publishedAt = toPlainString(obj.publishedAt);
  const aiBatchFocus = toPlainString(obj.aiBatchFocus);

  const item: GsGkQuestion = {
    id,
    section: secRaw as GsGkSectionCode,
    question,
    answer,
    tag,
    isAiGenerated: true,
  };
  if (aiBatchFocus) item.aiBatchFocus = aiBatchFocus;
  if (publishedAt) item.publishedAt = publishedAt;
  if (bookId === 'current-affairs' && publishedAt) {
    const ms = Date.parse(publishedAt);
    const cutoff = new Date();
    cutoff.setHours(0, 0, 0, 0);
    cutoff.setMonth(cutoff.getMonth() - 18);
    if (Number.isFinite(ms) && ms < cutoff.getTime()) return null;
  }
  return item;
}

function normalizeKey(text: string): string {
  return text
    .toLowerCase()
    .replace(/[\s\p{P}\p{S}]+/gu, '')
    .trim();
}

export function mergeAiQuestionLists(
  primary: GsGkQuestion[],
  secondary: GsGkQuestion[],
  capPerSection = GSGK_AI_TARGET_PER_SECTION
): GsGkQuestion[] {
  const seenIds = new Set<string>();
  const seenQ = new Set<string>();
  const countBySec: Record<string, number> = {};
  const merged: GsGkQuestion[] = [];

  for (const item of [...primary, ...secondary]) {
    if (!item || !item.id || !item.question || !item.answer) continue;
    const secCount = countBySec[item.section] || 0;
    if (secCount >= capPerSection) continue;
    const qKey = `${item.section}:${normalizeKey(item.question)}`;
    if (seenIds.has(item.id) || (qKey.length > 2 && seenQ.has(qKey))) continue;
    seenIds.add(item.id);
    seenQ.add(qKey);
    countBySec[item.section] = secCount + 1;
    merged.push(item);
  }
  return merged;
}

export function buildCountsFromItems(items: GsGkQuestion[]): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const item of items) {
    counts[item.section] = (counts[item.section] || 0) + 1;
  }
  return counts;
}

function createEmptyCounts(): Record<GsGkBookId, Record<string, number>> {
  return {
    'bihar-special': {},
    'mahesh-barnwal': {},
    lucent: {},
    'current-affairs': {},
  };
}

function computeGrandTotal(counts: Record<GsGkBookId, Record<string, number>>): number {
  let grandTotal = 0;
  for (const id of ALL_BOOK_IDS) {
    Object.values(counts[id] || {}).forEach((n) => {
      grandTotal += Number(n) || 0;
    });
  }
  return grandTotal;
}

function isFirestoreWriteReady(isAdminHint?: boolean): boolean {
  const user = auth.currentUser;
  if (!user || !user.emailVerified) return false;
  return Boolean(isAdminHint || isAdminEmail(user.email));
}

function compactItemForCloud(item: GsGkQuestion) {
  const out: Record<string, string | boolean> = {
    id: item.id,
    section: item.section,
    question: item.question,
    answer: item.answer,
    tag: item.tag || 'AI • परीक्षा पैटर्न',
    isAiGenerated: true,
  };
  if (item.aiBatchFocus) out.aiBatchFocus = item.aiBatchFocus;
  if (item.publishedAt) out.publishedAt = item.publishedAt;
  return out;
}

function openAiDb(): Promise<IDBDatabase | null> {
  if (typeof window === 'undefined' || !window.indexedDB) return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const req = window.indexedDB.open(AI_IDB_NAME, AI_IDB_VERSION);
      req.onupgradeneeded = () => {
        const dbInst = req.result;
        if (!dbInst.objectStoreNames.contains(AI_IDB_STORE)) {
          dbInst.createObjectStore(AI_IDB_STORE);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function loadAiBookFromBrowserDb(bookId: GsGkBookId): Promise<GsGkQuestion[]> {
  const dbInst = await openAiDb();
  if (!dbInst) return [];
  return new Promise((resolve) => {
    try {
      const tx = dbInst.transaction(AI_IDB_STORE, 'readonly');
      const req = tx.objectStore(AI_IDB_STORE).get(bookId);
      req.onsuccess = () => {
        const raw = req.result;
        if (!Array.isArray(raw)) {
          resolve([]);
          return;
        }
        const cleaned: GsGkQuestion[] = [];
        for (const r of raw) {
          const s = sanitizeAiQuestionItem(r, bookId);
          if (s) cleaned.push(s);
        }
        resolve(cleaned);
      };
      req.onerror = () => resolve([]);
    } catch {
      resolve([]);
    } finally {
      dbInst.close();
    }
  });
}

export async function saveAiBookToBrowserDb(
  bookId: GsGkBookId,
  items: GsGkQuestion[]
): Promise<void> {
  const dbInst = await openAiDb();
  if (!dbInst) return;
  return new Promise((resolve) => {
    try {
      const tx = dbInst.transaction(AI_IDB_STORE, 'readwrite');
      tx.objectStore(AI_IDB_STORE).put(items, bookId);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    } finally {
      dbInst.close();
    }
  });
}

/**
 * Reads compact AI bank summary from Firestore (1 single read unit!).
 */
async function loadAiSummaryFromFirestore(): Promise<Record<GsGkBookId, Record<string, number>> | null> {
  const path = `${AI_FIRESTORE_META_COLLECTION}/${AI_FIRESTORE_META_DOC}`;
  try {
    const snap = await getDoc(doc(db, AI_FIRESTORE_META_COLLECTION, AI_FIRESTORE_META_DOC));
    if (!snap.exists()) return null;
    const data = snap.data();
    const countsJson = typeof data?.countsJson === 'string' ? data.countsJson : '';
    if (!countsJson) return null;
    const parsed = JSON.parse(countsJson) as Partial<Record<GsGkBookId, Record<string, number>>>;
    const result = createEmptyCounts();
    for (const id of ALL_BOOK_IDS) {
      const secMap = parsed?.[id];
      if (!secMap || typeof secMap !== 'object') continue;
      Object.entries(secMap).forEach(([sec, val]) => {
        if (VALID_SECTIONS.has(sec)) {
          result[id][sec] = Math.max(0, Math.min(GSGK_AI_TARGET_PER_SECTION, Number(val) || 0));
        }
      });
    }
    return result;
  } catch (err) {
    try {
      handleFirestoreError(err, OperationType.GET, path);
    } catch {
      // keep portal resilient offline or before rules propagate
    }
    return null;
  }
}

/**
 * Reads all AI section documents for one book from Firestore (max 7–8 reads).
 */
async function loadAiBookFromFirestore(bookId: GsGkBookId): Promise<GsGkQuestion[]> {
  const path = AI_FIRESTORE_COLLECTION;
  try {
    const q = query(
      collection(db, AI_FIRESTORE_COLLECTION),
      where('bookId', '==', bookId),
      limit(10)
    );
    const snap = await getDocs(q);
    const collected: GsGkQuestion[] = [];
    snap.forEach((docSnap) => {
      const data = docSnap.data();
      const rawJson = typeof data?.payloadJson === 'string' ? data.payloadJson : '';
      if (!rawJson) return;
      try {
        const parsed = JSON.parse(rawJson);
        if (!Array.isArray(parsed)) return;
        for (const r of parsed) {
          const cleaned = sanitizeAiQuestionItem(r, bookId);
          if (cleaned) collected.push(cleaned);
        }
      } catch {
        // skip corrupted doc payload
      }
    });
    return collected;
  } catch (err) {
    try {
      handleFirestoreError(err, OperationType.LIST, path);
    } catch {
      // keep portal resilient offline or before rules propagate
    }
    return [];
  }
}

/**
 * Writes the compact summary counts doc to Firestore (Admin only).
 */
async function saveAiMetaSummaryToFirestore(
  counts: Record<GsGkBookId, Record<string, number>>
): Promise<void> {
  const user = auth.currentUser;
  if (!user) return;
  const countsJson = JSON.stringify(counts);
  if (countsJson.length > MAX_COUNTS_JSON_LEN) return;
  const grandTotal = Math.min(10000, computeGrandTotal(counts));
  const path = `${AI_FIRESTORE_META_COLLECTION}/${AI_FIRESTORE_META_DOC}`;
  try {
    await setDoc(doc(db, AI_FIRESTORE_META_COLLECTION, AI_FIRESTORE_META_DOC), {
      countsJson,
      grandTotal,
      updatedAtMs: Date.now(),
      updatedAt: serverTimestamp(),
      updatedBy: user.uid,
    });
  } catch (err) {
    try {
      handleFirestoreError(err, OperationType.WRITE, path);
    } catch {
      // handled silently for caller resilience
    }
  }
}

/**
 * Saves one GS/GK section's AI Q&A permanently to Firestore (Admin only).
 */
export async function saveAiSectionToFirestore(
  bookId: GsGkBookId,
  section: GsGkSectionCode,
  sectionItems: GsGkQuestion[],
  allBookCounts?: Record<GsGkBookId, Record<string, number>>,
  isAdminHint?: boolean
): Promise<CloudSaveResult> {
  if (!isFirestoreWriteReady(isAdminHint)) {
    return { saved: false, reason: 'auth-required' };
  }
  const user = auth.currentUser!;
  const bounded = sectionItems.slice(0, GSGK_AI_TARGET_PER_SECTION);
  const compact = bounded.map(compactItemForCloud);
  let payloadJson = JSON.stringify(compact);
  while (payloadJson.length > MAX_PAYLOAD_JSON_LEN && compact.length > 0) {
    compact.pop();
    payloadJson = JSON.stringify(compact);
  }
  if (payloadJson.length > MAX_PAYLOAD_JSON_LEN) {
    return { saved: false, reason: 'size-limit' };
  }

  const docId = `${bookId}__${section}`;
  const path = `${AI_FIRESTORE_COLLECTION}/${docId}`;
  try {
    await setDoc(doc(db, AI_FIRESTORE_COLLECTION, docId), {
      bookId,
      section,
      questionCount: compact.length,
      payloadJson,
      updatedAtMs: Date.now(),
      updatedAt: serverTimestamp(),
      updatedBy: user.uid,
    });
    if (allBookCounts) {
      await saveAiMetaSummaryToFirestore(allBookCounts);
    }
    return { saved: true, uploadedSections: 1, uploadedQuestions: compact.length };
  } catch (err) {
    try {
      handleFirestoreError(err, OperationType.WRITE, path);
    } catch {
      // non-fatal for local UI; return error status cleanly
    }
    return {
      saved: false,
      reason: 'error',
      errorMessage: coerceSafeErrorString(err, 'Firestore में सुरक्षित नहीं हो सका।'),
    };
  }
}

/**
 * Merges Firestore + IndexedDB + Server counts cleanly (Firestore meta = 1 read).
 */
export async function fetchAiBankSummary(): Promise<GsGkAiBankSummary | null> {
  const counts = createEmptyCounts();
  let cloudSynced = false;

  const [localLists, cloudMeta] = await Promise.all([
    Promise.all(ALL_BOOK_IDS.map((id) => loadAiBookFromBrowserDb(id))),
    loadAiSummaryFromFirestore(),
  ]);

  ALL_BOOK_IDS.forEach((id, idx) => {
    counts[id] = buildCountsFromItems(localLists[idx]);
  });

  if (cloudMeta) {
    cloudSynced = true;
    for (const id of ALL_BOOK_IDS) {
      Object.entries(cloudMeta[id] || {}).forEach(([sec, val]) => {
        const num = Number(val) || 0;
        counts[id][sec] = Math.max(counts[id][sec] || 0, num);
      });
    }
  }

  try {
    const res = await fetch('/api/gsgk/ai-bank/summary', {
      headers: { Accept: 'application/json' },
    });
    if (res.ok) {
      const data = (await res.json()) as Partial<GsGkAiBankSummary> & { ok?: boolean };
      if (data?.ok && data.counts && typeof data.counts === 'object') {
        for (const id of ALL_BOOK_IDS) {
          const serverMap = data.counts[id];
          if (!serverMap || typeof serverMap !== 'object') continue;
          const mergedMap: Record<string, number> = { ...counts[id] };
          Object.entries(serverMap).forEach(([sec, val]) => {
            const num = Number(val) || 0;
            mergedMap[sec] = Math.max(mergedMap[sec] || 0, num);
          });
          counts[id] = mergedMap;
        }
      }
    }
  } catch {
    // offline or server unavailable — keep Firestore + IndexedDB counts
  }

  return {
    capPerSection: GSGK_AI_TARGET_PER_SECTION,
    counts,
    grandTotal: computeGrandTotal(counts),
    cloudSynced,
  };
}

/**
 * Merges Firestore + IndexedDB + Server items for one book and caches into IndexedDB.
 */
export async function fetchAiBankBookItems(
  bookId: GsGkBookId
): Promise<{ items: GsGkQuestion[]; counts: Record<string, number>; cloudHasItems: boolean } | null> {
  const [localItems, cloudItems, serverItems] = await Promise.all([
    loadAiBookFromBrowserDb(bookId),
    loadAiBookFromFirestore(bookId),
    (async () => {
      try {
        const res = await fetch(`/api/gsgk/ai-bank?bookId=${encodeURIComponent(bookId)}`, {
          headers: { Accept: 'application/json' },
        });
        if (!res.ok) return [] as GsGkQuestion[];
        const data = (await res.json()) as { ok?: boolean; items?: unknown[] };
        if (!data?.ok || !Array.isArray(data.items)) return [] as GsGkQuestion[];
        const out: GsGkQuestion[] = [];
        for (const r of data.items) {
          const cleaned = sanitizeAiQuestionItem(r, bookId);
          if (cleaned) out.push(cleaned);
        }
        return out;
      } catch {
        return [] as GsGkQuestion[];
      }
    })(),
  ]);

  let merged = mergeAiQuestionLists(cloudItems, localItems, GSGK_AI_TARGET_PER_SECTION);
  merged = mergeAiQuestionLists(merged, serverItems, GSGK_AI_TARGET_PER_SECTION);

  if (merged.length > localItems.length) {
    await saveAiBookToBrowserDb(bookId, merged);
  }
  return {
    items: merged,
    counts: buildCountsFromItems(merged),
    cloudHasItems: cloudItems.length > 0,
  };
}

/**
 * Uploads all locally stored / server-cached AI Q&A across all 4 books into Firestore (Admin only).
 * Merges with existing Firestore items first so no question is ever overwritten or dropped.
 */
export async function syncAllLocalAiToFirestore(
  memoryItemsByBook?: Partial<Record<GsGkBookId, GsGkQuestion[]>>,
  isAdminHint?: boolean
): Promise<CloudSaveResult> {
  if (!isFirestoreWriteReady(isAdminHint)) {
    return { saved: false, reason: 'auth-required' };
  }
  const counts = createEmptyCounts();
  let uploadedSections = 0;
  let uploadedQuestions = 0;
  let anyError = '';

  for (const bookId of ALL_BOOK_IDS) {
    const [cloudItems, localItems, serverRes] = await Promise.all([
      loadAiBookFromFirestore(bookId),
      loadAiBookFromBrowserDb(bookId),
      (async () => {
        try {
          const res = await fetch(`/api/gsgk/ai-bank?bookId=${encodeURIComponent(bookId)}`, {
            headers: { Accept: 'application/json' },
          });
          if (!res.ok) return [] as GsGkQuestion[];
          const data = (await res.json()) as { ok?: boolean; items?: unknown[] };
          if (!data?.ok || !Array.isArray(data.items)) return [] as GsGkQuestion[];
          const out: GsGkQuestion[] = [];
          for (const r of data.items) {
            const cleaned = sanitizeAiQuestionItem(r, bookId);
            if (cleaned) out.push(cleaned);
          }
          return out;
        } catch {
          return [] as GsGkQuestion[];
        }
      })(),
    ]);

    const memItems = memoryItemsByBook?.[bookId] || [];
    let merged = mergeAiQuestionLists(cloudItems, localItems, GSGK_AI_TARGET_PER_SECTION);
    merged = mergeAiQuestionLists(merged, serverRes, GSGK_AI_TARGET_PER_SECTION);
    merged = mergeAiQuestionLists(merged, memItems, GSGK_AI_TARGET_PER_SECTION);

    counts[bookId] = buildCountsFromItems(merged);
    if (merged.length > 0) {
      await saveAiBookToBrowserDb(bookId, merged);
    }

    const bySection = new Map<GsGkSectionCode, GsGkQuestion[]>();
    const cloudCountBySec: Record<string, number> = buildCountsFromItems(cloudItems);
    for (const item of merged) {
      const list = bySection.get(item.section) || [];
      list.push(item);
      bySection.set(item.section, list);
    }

    for (const [sec, secItems] of bySection.entries()) {
      // Skip no-op writes if cloud already has at least as many items for this section
      if ((cloudCountBySec[sec] || 0) >= secItems.length) continue;
      const res = await saveAiSectionToFirestore(bookId, sec, secItems, undefined, isAdminHint);
      if (res.saved) {
        uploadedSections += 1;
        uploadedQuestions += res.uploadedQuestions || secItems.length;
      } else if (res.errorMessage) {
        anyError = res.errorMessage;
      }
    }
  }

  if (uploadedSections > 0 || computeGrandTotal(counts) > 0) {
    await saveAiMetaSummaryToFirestore(counts);
  }

  if (anyError && uploadedSections === 0) {
    return { saved: false, reason: 'error', errorMessage: anyError };
  }
  return {
    saved: true,
    uploadedSections,
    uploadedQuestions,
  };
}

export async function generateAiExamBatch(payload: {
  bookId: GsGkBookId;
  bookTitleHi: string;
  section: GsGkSectionCode;
  sectionTitleHi: string;
  sectionDescHi: string;
  count?: number;
  batchIndex?: number;
  examTarget?: string;
  existingQuestionsSample?: string[];
  signal?: AbortSignal;
}): Promise<GsGkAiGenerateResponse> {
  const { signal, ...body } = payload;
  const fallbackErr = 'AI प्रश्न जनरेट करने में त्रुटि हुई। कृपया पुनः प्रयास करें।';
  try {
    const res = await fetch('/api/gsgk/ai-generate', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify(body),
      signal,
    });
    const contentType = res.headers.get('content-type') || '';
    if (!contentType.includes('application/json')) {
      return {
        ok: false,
        error: 'AI सेवा से सही उत्तर नहीं मिला। कृपया पुनः प्रयास करें।',
      };
    }
    const data = (await res.json()) as Record<string, unknown>;
    if (!res.ok || data?.ok !== true) {
      return {
        ok: false,
        error: coerceSafeErrorString(data?.error ?? data, fallbackErr),
      };
    }

    const rawItems = Array.isArray(data.items) ? data.items : [];
    const safeItems: GsGkQuestion[] = [];
    for (const r of rawItems) {
      const cleaned = sanitizeAiQuestionItem(r, payload.bookId);
      if (cleaned) safeItems.push(cleaned);
    }

    return {
      ok: true,
      alreadyFull: Boolean(data.alreadyFull),
      added: Number(data.added) || safeItems.length,
      skippedDuplicates: Number(data.skippedDuplicates) || 0,
      totalInSection: Number(data.totalInSection) || safeItems.length,
      capPerSection: Number(data.capPerSection) || GSGK_AI_TARGET_PER_SECTION,
      batchFocusHi: toPlainString(data.batchFocusHi),
      model: toPlainString(data.model),
      items: safeItems,
    };
  } catch (err: any) {
    if (err?.name === 'AbortError') {
      return { ok: false, error: 'ABORTED' };
    }
    return {
      ok: false,
      error: coerceSafeErrorString(
        err,
        'नेटवर्क समस्या के कारण AI प्रश्न जोड़े नहीं जा सके। कृपया पुनः प्रयास करें।'
      ),
    };
  }
}

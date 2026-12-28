import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  Bookmark,
  Check,
  Copy,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  Library,
  Plus,
  Printer,
  RefreshCw,
  Search,
  Sparkles,
  Square,
  Upload,
} from 'lucide-react';
import {
  GSGK_AI_BATCH_SIZE,
  GSGK_AI_CONCURRENCY,
  GSGK_AI_TARGET_PER_SECTION,
  buildCountsFromItems,
  coerceSafeErrorString,
  fetchAiBankBookItems,
  fetchAiBankSummary,
  generateAiExamBatch,
  mergeAiQuestionLists,
  saveAiBookToBrowserDb,
  saveAiSectionToFirestore,
  syncAllLocalAiToFirestore,
  type GsGkAiBankSummary,
} from '../utils/gsGkAiClient';
import {
  downloadGsGkQuestionsPdf,
  type GsGkExportOptions,
} from '../utils/gsGkExport';
import { GsGkPrintPreviewModal } from './GsGkPrintPreviewModal';
import {
  GSGK_BOOKMARKS_KEY,
  GsGkBookId,
  GsGkQuestion,
  GsGkSectionCode,
  buildBuiltinEdition,
  filterCurrentAffairsToLast18Months,
  formatBiharAutoUpdatesAsQuestions,
  formatCurrentAffairsLiveAsQuestions,
  getAutoPublicationYear,
  getCurrentAffairs18MonthWindow,
  loadAndAutoPruneGsGkStore,
  loadBiharAutoUpdates,
  loadCurrentAffairsAutoUpdates,
  publishNewGsGkEdition,
  saveBiharAutoUpdates,
  saveCurrentAffairsAutoUpdates,
  saveGsGkStoreSnapshot,
  type BiharAutoUpdatesCache,
  type BiharRuleLiveUpdate,
  type CurrentAffairsAutoUpdatesCache,
  type GsGkStoreSnapshot,
} from '../data/gsGkData';
import { useLanguage } from '../contexts/LanguageContext';

interface GsGkPortalProps {
  isAdmin: boolean;
  onBackToHome: () => void;
  onOpenLibrary?: () => void;
}

const VALID_SECTIONS: GsGkSectionCode[] = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'];
const AUTO_SYNC_INTERVAL_MS = 6 * 60 * 60 * 1000;

function safeText(val: unknown): string {
  if (typeof val === 'string') return val;
  if (typeof val === 'number' || typeof val === 'boolean') return String(val);
  return '';
}

function parseCsvOrLinesToQuestions(
  rawText: string,
  defaultSection: GsGkSectionCode,
  bookId: GsGkBookId,
  year: number
): GsGkQuestion[] {
  const trimmed = rawText.trim();
  if (!trimmed) return [];

  // Try JSON array first
  if (trimmed.startsWith('[')) {
    try {
      const parsed = JSON.parse(trimmed) as Array<Partial<GsGkQuestion>>;
      if (Array.isArray(parsed)) {
        return parsed
          .filter((item) => item && item.question && item.answer)
          .map((item, idx) => {
            const sec = String(item.section || defaultSection).trim().toUpperCase() as GsGkSectionCode;
            return {
              id: `${bookId}-${year}-u-${Date.now()}-${idx}`,
              section: VALID_SECTIONS.includes(sec) ? sec : defaultSection,
              question: String(item.question).trim(),
              answer: String(item.answer).trim(),
              tag: item.tag ? String(item.tag).trim() : undefined,
            };
          });
      }
    } catch {
      // fall through to line parser
    }
  }

  // Pipe / tab / comma separated line parser: Section | Question | Answer
  const lines = trimmed
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  const out: GsGkQuestion[] = [];
  lines.forEach((line, idx) => {
    const parts = line.includes('|')
      ? line.split('|')
      : line.includes('\t')
      ? line.split('\t')
      : line.split(',');
    if (parts.length >= 3 && VALID_SECTIONS.includes(parts[0].trim().toUpperCase() as GsGkSectionCode)) {
      const sec = parts[0].trim().toUpperCase() as GsGkSectionCode;
      const question = parts[1].trim();
      const answer = parts.slice(2).join(', ').trim();
      if (question && answer) {
        out.push({
          id: `${bookId}-${year}-u-${Date.now()}-${idx}`,
          section: sec,
          question,
          answer,
        });
      }
    } else if (parts.length >= 2) {
      const question = parts[0].trim();
      const answer = parts.slice(1).join(', ').trim();
      if (question && answer) {
        out.push({
          id: `${bookId}-${year}-u-${Date.now()}-${idx}`,
          section: defaultSection,
          question,
          answer,
        });
      }
    }
  });
  return out;
}

export const GsGkPortal: React.FC<GsGkPortalProps> = ({
  isAdmin,
  onBackToHome,
  onOpenLibrary,
}) => {
  const { t } = useLanguage();
  const [store, setStore] = useState<GsGkStoreSnapshot>(() => loadAndAutoPruneGsGkStore());
  const [selectedBookId, setSelectedBookId] = useState<GsGkBookId | null>('bihar-special');
  const [selectedSection, setSelectedSection] = useState<GsGkSectionCode | 'ALL'>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [historyEraFilter, setHistoryEraFilter] = useState<
    'ALL' | '1600-1772' | '1773-1857' | '1858-1918' | '1919-1947'
  >('ALL');
  const [visibleLimit, setVisibleLimit] = useState(120);
  const [quizMode, setQuizMode] = useState(false);
  const [revealedIds, setRevealedIds] = useState<Record<string, boolean>>({});
  const [showBookmarksOnly, setShowBookmarksOnly] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [bookmarks, setBookmarks] = useState<string[]>(() => {
    if (typeof window === 'undefined') return [];
    try {
      const raw = window.localStorage.getItem(GSGK_BOOKMARKS_KEY);
      const parsed = raw ? (JSON.parse(raw) as string[]) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });

  // Admin edition publisher state
  const [showAdminPublisher, setShowAdminPublisher] = useState(false);
  const [pubBookId, setPubBookId] = useState<GsGkBookId>('bihar-special');
  const [pubYear, setPubYear] = useState<string>(() => String(getAutoPublicationYear() + 1));
  const [pubDefaultSec, setPubDefaultSec] = useState<GsGkSectionCode>('A');
  const [pubMode, setPubMode] = useState<'replace' | 'merge'>('merge');
  const [pubText, setPubText] = useState('');
  const [pubMessage, setPubMessage] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  // Automatic live Bihar rules / exam updates state
  const [biharLiveUpdates, setBiharLiveUpdates] = useState<BiharAutoUpdatesCache>(() =>
    loadBiharAutoUpdates()
  );
  const [isSyncingUpdates, setIsSyncingUpdates] = useState(false);
  const [syncNotice, setSyncNotice] = useState<string | null>(null);

  // Automatic rolling 18-month Current Affairs live updates state
  const [caLiveUpdates, setCaLiveUpdates] = useState<CurrentAffairsAutoUpdatesCache>(() =>
    loadCurrentAffairsAutoUpdates()
  );
  const [isSyncingCa, setIsSyncingCa] = useState(false);
  const [caSyncNotice, setCaSyncNotice] = useState<string | null>(null);
  const caWindow = useMemo(() => getCurrentAffairs18MonthWindow(), [store.lastCheckedDate]);

  // Print preview & PDF export state
  const [showPrintPreview, setShowPrintPreview] = useState(false);
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const [pdfProgress, setPdfProgress] = useState<{ current: number; total: number } | null>(null);
  const [exportNotice, setExportNotice] = useState<{ kind: 'ok' | 'info' | 'err'; text: string } | null>(
    null
  );

  // AI Exam-Pattern Extra Questions (+300 per section via server-side Gemini Interactions API)
  const [aiSummary, setAiSummary] = useState<GsGkAiBankSummary | null>(null);
  const [aiItemsByBook, setAiItemsByBook] = useState<Partial<Record<GsGkBookId, GsGkQuestion[]>>>({});
  const [showAiOnly, setShowAiOnly] = useState(false);
  const [aiExamTarget, setAiExamTarget] = useState('BPSC / TRE / BSSC / SSC / Railway');
  const [isGeneratingAi, setIsGeneratingAi] = useState(false);
  const [isSyncingAiCloud, setIsSyncingAiCloud] = useState(false);
  const [aiRunLabel, setAiRunLabel] = useState('');
  const [aiNotice, setAiNotice] = useState<{ kind: 'ok' | 'err' | 'info'; text: string } | null>(null);
  const aiControllersRef = useRef<Set<AbortController>>(new Set());
  const aiStopRequestedRef = useRef(false);
  const aiItemsRef = useRef<Partial<Record<GsGkBookId, GsGkQuestion[]>>>({});
  const autoSyncedAdminRef = useRef(false);

  const handleSyncAiToCloud = async (silent = false) => {
    if (isSyncingAiCloud) return;
    setIsSyncingAiCloud(true);
    try {
      const res = await syncAllLocalAiToFirestore(aiItemsRef.current, isAdmin);
      if (res.saved) {
        const refreshed = await fetchAiBankSummary();
        if (refreshed) setAiSummary(refreshed);
        if (selectedBookId) await loadAiBook(selectedBookId);
        if (!silent || (res.uploadedQuestions || 0) > 0) {
          setAiNotice({
            kind: 'ok',
            text:
              (res.uploadedQuestions || 0) > 0
                ? `${res.uploadedQuestions} AI प्रश्न स्थायी रूप से क्लाउड (Firestore) में सुरक्षित कर दिए गए — अब सभी डिवाइस पर हमेशा दिखेंगे।`
                : 'सभी AI प्रश्न क्लाउड (Firestore) में पहले से सुरक्षित और सिंक हैं।',
          });
        }
      } else if (!silent) {
        setAiNotice({
          kind: res.reason === 'auth-required' ? 'info' : 'err',
          text:
            res.reason === 'auth-required'
              ? 'क्लाउड (Firestore) में स्थायी बैकअप के लिए कृपया ऊपर Admin Login से साइन-इन करें।'
              : coerceSafeErrorString(res.errorMessage, 'क्लाउड सिंक पूरा नहीं हो सका।'),
        });
      }
    } finally {
      setIsSyncingAiCloud(false);
    }
  };

  const loadAiBook = async (bookId: GsGkBookId) => {
    const res = await fetchAiBankBookItems(bookId);
    if (!res) return;
    const mergedWithRef = mergeAiQuestionLists(
      aiItemsRef.current[bookId] || [],
      res.items,
      GSGK_AI_TARGET_PER_SECTION
    );
    aiItemsRef.current[bookId] = mergedWithRef;
    const mergedCounts = buildCountsFromItems(mergedWithRef);
    setAiItemsByBook((prev) => ({ ...prev, [bookId]: mergedWithRef }));
    setAiSummary((prev) => {
      const counts = prev
        ? { ...prev.counts, [bookId]: mergedCounts }
        : ({
            'bihar-special': {},
            'mahesh-barnwal': {},
            lucent: {},
            'current-affairs': {},
            [bookId]: res.counts,
          } as Record<GsGkBookId, Record<string, number>>);
      let grandTotal = 0;
      (Object.values(counts) as Array<Record<string, number>>).forEach((secMap) => {
        Object.values(secMap || {}).forEach((n) => {
          grandTotal += Number(n) || 0;
        });
      });
      return {
        capPerSection: prev?.capPerSection || GSGK_AI_TARGET_PER_SECTION,
        counts,
        grandTotal,
      };
    });
  };

  const syncBiharUpdates = async (force = false) => {
    setIsSyncingUpdates(true);
    try {
      const res = await fetch(`/api/bihar-special/updates${force ? '?force=1' : ''}`, {
        headers: { Accept: 'application/json' },
      });
      const contentType = res.headers.get('content-type') || '';
      if (!res.ok || !contentType.includes('application/json')) {
        if (force) setSyncNotice('अभी लाइव अपडेट सेवा उपलब्ध नहीं है — 400 संकलित प्रश्न सक्रिय हैं।');
        return;
      }
      const data = (await res.json()) as {
        ok?: boolean;
        lastSyncedAt?: string;
        items?: BiharRuleLiveUpdate[];
      };
      if (data?.ok && Array.isArray(data.items) && data.items.length > 0) {
        const nextCache: BiharAutoUpdatesCache = {
          lastSyncedAt: data.lastSyncedAt || new Date().toISOString(),
          items: data.items,
        };
        saveBiharAutoUpdates(nextCache);
        setBiharLiveUpdates(nextCache);
        if (force) {
          setSyncNotice(`${data.items.length} ताज़ा बिहार नियम / परीक्षा अपडेट सिंक हो गए (सेक्शन H)।`);
        }
      } else if (force) {
        setSyncNotice('कोई नया लाइव अपडेट नहीं मिला — 400 मुख्य प्रश्न अद्यतन हैं।');
      }
    } catch {
      if (force) setSyncNotice('ऑफ़लाइन मोड — 400 संकलित प्रश्न उपलब्ध हैं।');
    } finally {
      setIsSyncingUpdates(false);
    }
  };

  const syncCurrentAffairsUpdates = async (force = false) => {
    setIsSyncingCa(true);
    const now = new Date();
    const todayStr = now.toISOString().slice(0, 10);
    const win = getCurrentAffairs18MonthWindow(now);
    try {
      const res = await fetch(`/api/current-affairs/updates${force ? '?force=1' : ''}`, {
        headers: { Accept: 'application/json' },
      });
      const contentType = res.headers.get('content-type') || '';
      if (!res.ok || !contentType.includes('application/json')) {
        if (force) {
          setCaSyncNotice(
            `अभी लाइव अपडेट सेवा उपलब्ध नहीं है — ${win.rangeLabelHi} के संकलित प्रश्न सक्रिय हैं।`
          );
        }
        return;
      }
      const data = (await res.json()) as {
        ok?: boolean;
        syncedDate?: string;
        cutoffDate?: string;
        lastSyncedAt?: string;
        items?: BiharRuleLiveUpdate[];
      };
      const prevCache = loadCurrentAffairsAutoUpdates(now);
      if (data?.ok && Array.isArray(data.items) && data.items.length > 0) {
        const freshItems = data.items.filter((item) => {
          if (!item.publishedAt) return true;
          const ms = Date.parse(item.publishedAt);
          return Number.isFinite(ms) && ms >= win.cutoffMs;
        });
        const droppedNow = data.items.length - freshItems.length;
        const nextCache: CurrentAffairsAutoUpdatesCache = {
          lastSyncedDate: data.syncedDate || todayStr,
          lastSyncedAt: data.lastSyncedAt || now.toISOString(),
          cutoffDate: win.cutoffDate,
          purgedOlderCount: prevCache.purgedOlderCount + droppedNow,
          items: freshItems,
        };
        saveCurrentAffairsAutoUpdates(nextCache);
        setCaLiveUpdates(nextCache);
        if (force) {
          setCaSyncNotice(
            `${freshItems.length} ताज़ा करेंट अफेयर्स अपडेट सिंक हुए (${win.rangeLabelHi}) — 18 माह से पुराना डेटा स्वतः साफ़ किया गया।`
          );
        }
      } else if (force) {
        setCaSyncNotice(
          `कोई नया लाइव अपडेट नहीं मिला — ${win.rangeLabelHi} के प्रश्न अद्यतन हैं।`
        );
      }
    } catch {
      if (force) {
        setCaSyncNotice(`ऑफ़लाइन मोड — ${win.rangeLabelHi} के संकलित प्रश्न उपलब्ध हैं।`);
      }
    } finally {
      setIsSyncingCa(false);
    }
  };

  useEffect(() => {
    // Re-check automatic edition rollover & 18-month pruning on mount
    setStore(loadAndAutoPruneGsGkStore());
    // Auto-sync live Bihar rule updates if stale (> 6 hours)
    const cached = loadBiharAutoUpdates();
    const lastMs = cached.lastSyncedAt ? Date.parse(cached.lastSyncedAt) : 0;
    if (!lastMs || Date.now() - lastMs > AUTO_SYNC_INTERVAL_MS) {
      void syncBiharUpdates(false);
    }
    // Auto-sync live Current Affairs updates automatically when date rolls over or stale (> 6 hours)
    const caCached = loadCurrentAffairsAutoUpdates();
    setCaLiveUpdates(caCached);
    const todayStr = new Date().toISOString().slice(0, 10);
    const caLastMs = caCached.lastSyncedAt ? Date.parse(caCached.lastSyncedAt) : 0;
    if (
      caCached.lastSyncedDate !== todayStr ||
      !caLastMs ||
      Date.now() - caLastMs > AUTO_SYNC_INTERVAL_MS
    ) {
      void syncCurrentAffairsUpdates(false);
    }
    // Load AI extra question bank summary counts on mount
    void fetchAiBankSummary().then((s) => {
      if (s) setAiSummary(s);
    });
  }, []);

  useEffect(() => {
    if (selectedBookId) {
      void loadAiBook(selectedBookId);
    }
  }, [selectedBookId]);

  useEffect(() => {
    if (!isAdmin) {
      autoSyncedAdminRef.current = false;
      return;
    }
    if (autoSyncedAdminRef.current) return;
    autoSyncedAdminRef.current = true;
    void handleSyncAiToCloud(true);
  }, [isAdmin]);

  useEffect(() => {
    return () => {
      aiStopRequestedRef.current = true;
      aiControllersRef.current.forEach((ctrl) => ctrl.abort());
      aiControllersRef.current.clear();
    };
  }, []);

  useEffect(() => {
    try {
      window.localStorage.setItem(GSGK_BOOKMARKS_KEY, JSON.stringify(bookmarks));
    } catch {
      // ignore storage errors
    }
  }, [bookmarks]);

  const bsBook = store.books['bihar-special'];
  const mbBook = store.books['mahesh-barnwal'];
  const luBook = store.books.lucent;
  const caBook = store.books['current-affairs'];

  const liveBiharQuestions = useMemo(
    () => formatBiharAutoUpdatesAsQuestions(biharLiveUpdates.items),
    [biharLiveUpdates.items]
  );

  const liveCurrentAffairsQuestions = useMemo(
    () => formatCurrentAffairsLiveAsQuestions(caLiveUpdates.items),
    [caLiveUpdates.items]
  );

  const getBookAiTotal = (bookId: GsGkBookId): number => {
    const secMap = aiSummary?.counts?.[bookId] as Record<string, number> | undefined;
    if (!secMap) return (aiItemsByBook[bookId] || []).length;
    return Object.values(secMap).reduce<number>((sum, n) => sum + (Number(n) || 0), 0);
  };

  const activeBook = useMemo(() => {
    if (!selectedBookId) return null;
    const base = store.books[selectedBookId];
    const aiExtraRaw = aiItemsByBook[selectedBookId] || [];
    const aiExtra =
      selectedBookId === 'current-affairs'
        ? filterCurrentAffairsToLast18Months(aiExtraRaw).kept
        : aiExtraRaw;

    let combined = base.questions;
    if (selectedBookId === 'bihar-special' && liveBiharQuestions.length > 0) {
      const existingIds = new Set(combined.map((q) => q.id));
      const freshLive = liveBiharQuestions.filter((q) => !existingIds.has(q.id));
      if (freshLive.length > 0) combined = [...combined, ...freshLive];
    }
    if (selectedBookId === 'current-affairs') {
      const { kept } = filterCurrentAffairsToLast18Months(combined);
      const existingIds = new Set(kept.map((q) => q.id));
      const freshLive = liveCurrentAffairsQuestions.filter((q) => !existingIds.has(q.id));
      combined = freshLive.length > 0 ? [...kept, ...freshLive] : kept;
    }
    if (aiExtra.length > 0) {
      const existingIds = new Set(combined.map((q) => q.id));
      const freshAi = aiExtra.filter((q) => !existingIds.has(q.id));
      if (freshAi.length > 0) combined = [...combined, ...freshAi];
    }
    return combined === base.questions ? base : { ...base, questions: combined };
  }, [
    selectedBookId,
    store.books,
    liveBiharQuestions,
    liveCurrentAffairsQuestions,
    aiItemsByBook,
  ]);

  const sectionCounts = useMemo(() => {
    const counts: Record<GsGkSectionCode, number> = {
      A: 0,
      B: 0,
      C: 0,
      D: 0,
      E: 0,
      F: 0,
      G: 0,
      H: 0,
    };
    if (!activeBook) return counts;
    activeBook.questions.forEach((q) => {
      if (counts[q.section] !== undefined) counts[q.section] += 1;
    });
    return counts;
  }, [activeBook]);

  const isHistorySectionView =
    (selectedBookId === 'mahesh-barnwal' && selectedSection === 'F') ||
    (selectedBookId === 'lucent' && selectedSection === 'A');

  const historyEraCounts = useMemo(() => {
    const counts = {
      ALL: 0,
      '1600-1772': 0,
      '1773-1857': 0,
      '1858-1918': 0,
      '1919-1947': 0,
    };
    if (!activeBook || !isHistorySectionView) return counts;
    const histSec = selectedBookId === 'mahesh-barnwal' ? 'F' : 'A';
    activeBook.questions.forEach((item) => {
      if (item.section !== histSec) return;
      counts.ALL += 1;
      const m = item.tag?.match(/^(\d{4})\s*•/);
      if (!m) return;
      const yr = Number(m[1]);
      if (yr >= 1600 && yr <= 1772) counts['1600-1772'] += 1;
      else if (yr >= 1773 && yr <= 1857) counts['1773-1857'] += 1;
      else if (yr >= 1858 && yr <= 1918) counts['1858-1918'] += 1;
      else if (yr >= 1919 && yr <= 1947) counts['1919-1947'] += 1;
    });
    return counts;
  }, [activeBook, isHistorySectionView, selectedBookId]);

  const filteredQuestions = useMemo(() => {
    if (!activeBook) return [];
    const qLower = searchQuery.trim().toLowerCase();
    const eraBounds =
      isHistorySectionView && historyEraFilter !== 'ALL'
        ? historyEraFilter.split('-').map(Number)
        : null;
    return activeBook.questions.filter((item) => {
      if (selectedSection !== 'ALL' && item.section !== selectedSection) return false;
      if (eraBounds) {
        const m = item.tag?.match(/^(\d{4})\s*•/);
        if (!m) return false;
        const yr = Number(m[1]);
        if (yr < eraBounds[0] || yr > eraBounds[1]) return false;
      }
      if (showBookmarksOnly && !bookmarks.includes(item.id)) return false;
      if (showAiOnly && !item.isAiGenerated) return false;
      if (!qLower) return true;
      return (
        item.question.toLowerCase().includes(qLower) ||
        item.answer.toLowerCase().includes(qLower) ||
        (item.tag || '').toLowerCase().includes(qLower)
      );
    });
  }, [
    activeBook,
    selectedSection,
    isHistorySectionView,
    historyEraFilter,
    searchQuery,
    showBookmarksOnly,
    showAiOnly,
    bookmarks,
  ]);

  const activeAiCount = useMemo(() => {
    if (!activeBook) return 0;
    return activeBook.questions.filter(
      (q) =>
        Boolean(q.isAiGenerated) &&
        (selectedSection === 'ALL' || q.section === selectedSection)
    ).length;
  }, [activeBook, selectedSection]);

  const visibleQuestions = useMemo(
    () => filteredQuestions.slice(0, visibleLimit),
    [filteredQuestions, visibleLimit]
  );

  useEffect(() => {
    setVisibleLimit(120);
  }, [
    selectedBookId,
    selectedSection,
    historyEraFilter,
    searchQuery,
    showBookmarksOnly,
    showAiOnly,
  ]);

  const toggleBookmark = (id: string) => {
    setBookmarks((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const toggleReveal = (id: string) => {
    setRevealedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const handleCopyQA = async (item: GsGkQuestion, num: number) => {
    const text = `${num}. ${item.question}\nउत्तर: ${item.answer}`;
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const area = document.createElement('textarea');
      area.value = text;
      area.style.position = 'fixed';
      area.style.left = '-9999px';
      document.body.appendChild(area);
      area.select();
      document.execCommand('copy');
      document.body.removeChild(area);
    }
    setCopiedId(item.id);
    window.setTimeout(() => setCopiedId(null), 1800);
  };

  const handleStopAiGeneration = () => {
    aiStopRequestedRef.current = true;
    aiControllersRef.current.forEach((ctrl) => ctrl.abort());
    aiControllersRef.current.clear();
    setAiRunLabel('');
    setAiNotice({ kind: 'info', text: 'AI प्रश्न जोड़ने की प्रक्रिया रोक दी गई। अब तक जोड़े गए प्रश्न सुरक्षित हैं।' });
  };

  const handleGenerateAi = async (mode: 'single-batch' | 'fill-300') => {
    if (!activeBook || !selectedBookId || isGeneratingAi) return;
    const bookId = selectedBookId;
    const targetSections =
      selectedSection === 'ALL'
        ? activeBook.sections
        : activeBook.sections.filter((s) => s.code === selectedSection);
    if (targetSections.length === 0) return;

    aiStopRequestedRef.current = false;
    setIsGeneratingAi(true);
    setAiNotice(null);

    const cap = GSGK_AI_TARGET_PER_SECTION;
    let totalAddedNow = 0;
    let encounteredError = '';
    const sectionCountMap = new Map<GsGkSectionCode, number>();
    const sampleBySection = new Map<GsGkSectionCode, string[]>();
    const touchedSections = new Set<GsGkSectionCode>();

    for (const secMeta of targetSections) {
      const existingAiLen = (aiItemsByBook[bookId] || []).filter(
        (q) => q.section === secMeta.code
      ).length;
      sectionCountMap.set(secMeta.code, existingAiLen);
      sampleBySection.set(
        secMeta.code,
        activeBook.questions
          .filter((q) => q.section === secMeta.code)
          .slice(-20)
          .map((q) => q.question)
      );
    }

    const applyNewItems = (
      secCode: GsGkSectionCode,
      newItems: GsGkQuestion[],
      reportedTotal: number
    ) => {
      const currentArr = aiItemsRef.current[bookId] || aiItemsByBook[bookId] || [];
      const mergedArr = mergeAiQuestionLists(currentArr, newItems, cap);
      const actuallyAdded = Math.max(0, mergedArr.length - currentArr.length);
      aiItemsRef.current[bookId] = mergedArr;
      touchedSections.add(secCode);
      void saveAiBookToBrowserDb(bookId, mergedArr);

      const mergedCounts = buildCountsFromItems(mergedArr);
      const secTotal = Math.max(reportedTotal, mergedCounts[secCode] || 0);
      totalAddedNow += actuallyAdded > 0 ? actuallyAdded : newItems.length;
      sectionCountMap.set(secCode, secTotal);

      setAiItemsByBook((prev) => ({ ...prev, [bookId]: mergedArr }));
      setAiSummary((prev) => {
        const nextSecCounts = {
          ...(prev?.counts?.[bookId] || {}),
          ...mergedCounts,
          [secCode]: secTotal,
        };
        const nextCounts = {
          ...(prev?.counts || {
            'bihar-special': {},
            'mahesh-barnwal': {},
            lucent: {},
            'current-affairs': {},
          }),
          [bookId]: nextSecCounts,
        };
        let grandTotal = 0;
        (Object.values(nextCounts) as Array<Record<string, number>>).forEach((m) => {
          Object.values(m || {}).forEach((n) => {
            grandTotal += Number(n) || 0;
          });
        });
        return { capPerSection: cap, counts: nextCounts, grandTotal };
      });
    };

    type BatchTask = {
      secMeta: (typeof targetSections)[number];
      batchCount: number;
      batchIndex: number;
    };

    const runWave = async (tasks: BatchTask[], waveLabel: string) => {
      let nextIdx = 0;
      let activeWorkers = 0;
      const workerCount = Math.min(GSGK_AI_CONCURRENCY, tasks.length);

      const updateStatus = (lastSec?: string) => {
        const doneSum = Array.from(sectionCountMap.values()).reduce((a, b) => a + b, 0);
        const goalSum = targetSections.length * cap;
        setAiRunLabel(
          `${activeWorkers}× तेज़ समानांतर मोड (${waveLabel})${lastSec ? ` • सेक्शन ${lastSec}` : ''} • ${doneSum}/${goalSum} (+${totalAddedNow} नए जोड़े गए)...`
        );
      };

      const runWorker = async () => {
        while (!aiStopRequestedRef.current) {
          const i = nextIdx++;
          if (i >= tasks.length) return;
          const task = tasks[i];
          const curCount = sectionCountMap.get(task.secMeta.code) || 0;
          if (curCount >= cap) continue;

          const countToAsk = Math.min(task.batchCount, cap - curCount);
          const controller = new AbortController();
          aiControllersRef.current.add(controller);
          activeWorkers += 1;
          updateStatus(task.secMeta.code);

          try {
            const res = await generateAiExamBatch({
              bookId,
              bookTitleHi: activeBook.titleHi,
              section: task.secMeta.code,
              sectionTitleHi: task.secMeta.titleHi,
              sectionDescHi: task.secMeta.descriptionHi,
              count: countToAsk,
              batchIndex: task.batchIndex,
              examTarget: aiExamTarget,
              existingQuestionsSample: sampleBySection.get(task.secMeta.code) || [],
              signal: controller.signal,
            });

            if (!res.ok) {
              if (res.error === 'ABORTED') {
                aiStopRequestedRef.current = true;
                return;
              }
              encounteredError = coerceSafeErrorString(
                res.error,
                'AI प्रश्न जनरेट नहीं हो सके।'
              );
              aiStopRequestedRef.current = true;
              aiControllersRef.current.forEach((ctrl) => ctrl.abort());
              return;
            }

            if (res.alreadyFull) {
              sectionCountMap.set(task.secMeta.code, cap);
              continue;
            }

            const newItems = Array.isArray(res.items) ? res.items : [];
            if (newItems.length > 0) {
              const latestTotal =
                Number(res.totalInSection) ||
                (sectionCountMap.get(task.secMeta.code) || 0) + newItems.length;
              applyNewItems(task.secMeta.code, newItems, latestTotal);
            }
          } finally {
            aiControllersRef.current.delete(controller);
            activeWorkers -= 1;
            updateStatus(task.secMeta.code);
          }
        }
      };

      await Promise.all(Array.from({ length: workerCount }, () => runWorker()));
    };

    try {
      const maxWaves = mode === 'single-batch' ? 1 : 3;
      for (let wave = 0; wave < maxWaves; wave++) {
        if (aiStopRequestedRef.current || encounteredError) break;

        const tasks: BatchTask[] = [];
        for (const secMeta of targetSections) {
          const cur = sectionCountMap.get(secMeta.code) || 0;
          const remaining = cap - cur;
          if (remaining <= 0) continue;

          if (mode === 'single-batch') {
            tasks.push({
              secMeta,
              batchCount: Math.min(GSGK_AI_BATCH_SIZE, remaining),
              batchIndex: Math.floor(cur / GSGK_AI_BATCH_SIZE) + 1,
            });
          } else {
            const batchesNeeded = Math.ceil(remaining / GSGK_AI_BATCH_SIZE);
            const startIdx = Math.floor(cur / GSGK_AI_BATCH_SIZE) + 1 + wave * 6;
            for (let b = 0; b < batchesNeeded; b++) {
              tasks.push({
                secMeta,
                batchCount: Math.min(
                  GSGK_AI_BATCH_SIZE,
                  remaining - b * GSGK_AI_BATCH_SIZE
                ),
                batchIndex: startIdx + b,
              });
            }
          }
        }

        if (tasks.length === 0) break;
        const addedBeforeWave = totalAddedNow;
        await runWave(tasks, wave === 0 ? 'बैच 1' : `पूरा करने का चरण ${wave + 1}`);
        if (mode === 'fill-300' && totalAddedNow === addedBeforeWave) break;
      }

      let cloudSavedCount = 0;
      let cloudNeedsAuth = false;
      if (touchedSections.size > 0) {
        const latestBookArr = aiItemsRef.current[bookId] || [];
        const latestCounts: Record<GsGkBookId, Record<string, number>> = {
          'bihar-special': aiSummary?.counts?.['bihar-special'] || {},
          'mahesh-barnwal': aiSummary?.counts?.['mahesh-barnwal'] || {},
          lucent: aiSummary?.counts?.lucent || {},
          'current-affairs': aiSummary?.counts?.['current-affairs'] || {},
          [bookId]: buildCountsFromItems(latestBookArr),
        };
        const touchedList = Array.from(touchedSections);
        for (let idx = 0; idx < touchedList.length; idx += 1) {
          const secCode = touchedList[idx];
          const secItems = latestBookArr.filter((q) => q.section === secCode);
          const saveRes = await saveAiSectionToFirestore(
            bookId,
            secCode,
            secItems,
            idx === touchedList.length - 1 ? latestCounts : undefined,
            isAdmin
          );
          if (saveRes.saved) {
            cloudSavedCount += saveRes.uploadedQuestions || secItems.length;
          } else if (saveRes.reason === 'auth-required') {
            cloudNeedsAuth = true;
            break;
          }
        }
      }

      if (encounteredError) {
        setAiNotice({
          kind: 'err',
          text:
            totalAddedNow > 0
              ? `${totalAddedNow} प्रश्न जोड़े गए, फिर त्रुटि आई: ${encounteredError}`
              : encounteredError,
        });
      } else if (!aiStopRequestedRef.current) {
        const cloudNote =
          cloudSavedCount > 0
            ? ' क्लाउड (Firestore) में भी स्थायी रूप से सुरक्षित!'
            : cloudNeedsAuth
            ? ' (स्थायी क्लाउड बैकअप के लिए Admin Login करें।)'
            : '';
        setAiNotice({
          kind: 'ok',
          text:
            totalAddedNow > 0
              ? `तेज़ समानांतर AI मोड ने ${totalAddedNow} नए परीक्षा-पैटर्न वन-लाइनर प्रश्न-उत्तर जोड़े।${cloudNote}`
              : 'चयनित सेक्शन पहले से ही 300/300 AI अतिरिक्त प्रश्नों के लक्ष्य तक पहुँच चुके हैं।',
        });
      }
    } finally {
      aiControllersRef.current.clear();
      setIsGeneratingAi(false);
      setAiRunLabel('');
    }
  };

  const handleOpenBook = (bookId: GsGkBookId) => {
    if (isGeneratingAi) handleStopAiGeneration();
    setSelectedBookId(bookId);
    setSelectedSection(bookId === 'bihar-special' || bookId === 'current-affairs' ? 'ALL' : 'A');
    setHistoryEraFilter('ALL');
    setVisibleLimit(120);
    setSearchQuery('');
    setShowBookmarksOnly(false);
    setShowAiOnly(false);
    setAiNotice(null);
    setRevealedIds({});
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handlePublishEdition = (e: React.FormEvent) => {
    e.preventDefault();
    const parsedYear = Number(pubYear);
    if (!Number.isFinite(parsedYear) || parsedYear < store.books[pubBookId].editionYear) {
      setPubMessage({
        kind: 'err',
        text: `नया प्रकाशन वर्ष कम से कम ${store.books[pubBookId].editionYear} या उससे अधिक होना चाहिए।`,
      });
      return;
    }

    const uploadedQuestions = parseCsvOrLinesToQuestions(
      pubText,
      pubDefaultSec,
      pubBookId,
      parsedYear
    );

    if (uploadedQuestions.length === 0 && pubMode === 'replace') {
      setPubMessage({
        kind: 'err',
        text: 'कृपया कम से कम एक सही प्रश्न-उत्तर दर्ज करें (प्रारूप: A | प्रश्न | उत्तर या JSON)।',
      });
      return;
    }

    const currentQuestions = store.books[pubBookId].questions;
    const finalQuestions =
      pubMode === 'merge' ? [...uploadedQuestions, ...currentQuestions] : uploadedQuestions;

    const updated = publishNewGsGkEdition(store, pubBookId, parsedYear, finalQuestions);
    setStore(updated);
    setPubText('');
    setPubMessage({
      kind: 'ok',
      text: `नया प्रकाशन ${parsedYear} सफलतापूर्वक अपडेट हो गया (${finalQuestions.length} प्रश्न)। पुराना संस्करण स्वतः हटा दिया गया।`,
    });
  };

  const handleResetBuiltinLatest = () => {
    const year = getAutoPublicationYear();
    const next: GsGkStoreSnapshot = {
      activeYear: year,
      lastCheckedDate: new Date().toISOString().slice(0, 10),
      purgedEditionYears: [],
      books: {
        'bihar-special': buildBuiltinEdition('bihar-special', year),
        'mahesh-barnwal': buildBuiltinEdition('mahesh-barnwal', year),
        lucent: buildBuiltinEdition('lucent', year),
        'current-affairs': buildBuiltinEdition('current-affairs', year),
      },
    };
    saveGsGkStoreSnapshot(next);
    setStore(next);
    setPubMessage({
      kind: 'ok',
      text: `डिफ़ॉल्ट नवीनतम संस्करण (${year}) पुनर्स्थापित हो गया।`,
    });
  };

  const activeSectionMeta =
    activeBook && selectedSection !== 'ALL'
      ? activeBook.sections.find((s) => s.code === selectedSection)
      : null;

  const buildExportOptions = (): GsGkExportOptions | null => {
    if (!activeBook || filteredQuestions.length === 0) return null;
    const lastSecCode = activeBook.sections[activeBook.sections.length - 1]?.code || 'G';
    const sectionLabelHi = activeSectionMeta
      ? `${activeSectionMeta.code}. ${activeSectionMeta.titleHi}`
      : `सभी विषय (A–${lastSecCode})`;
    const sectionFileSlug = activeSectionMeta
      ? `section-${activeSectionMeta.code.toLowerCase()}`
      : 'all';
    return {
      bookId: activeBook.id,
      bookTitleHi: activeBook.titleHi,
      bookSubtitleHi: activeBook.subtitleHi,
      editionYear: activeBook.editionYear,
      publisherLabelHi: activeBook.publisherLabelHi,
      sectionLabelHi,
      sectionFileSlug,
      questions: filteredQuestions,
      quizMode,
      revealedIds,
    };
  };

  const handleOpenPrintPreview = () => {
    if (!activeBook || filteredQuestions.length === 0) {
      setExportNotice({ kind: 'err', text: 'प्रिंट प्रीव्यू के लिए कोई प्रश्न उपलब्ध नहीं है।' });
      return;
    }
    setExportNotice(null);
    setShowPrintPreview(true);
  };

  const handleDownloadPdf = async () => {
    const opts = buildExportOptions();
    if (!opts) {
      setExportNotice({ kind: 'err', text: 'PDF बनाने के लिए कोई प्रश्न उपलब्ध नहीं है।' });
      return;
    }
    setIsExportingPdf(true);
    setPdfProgress({ current: 0, total: Math.max(1, Math.ceil(opts.questions.length / 16)) });
    setExportNotice(null);
    try {
      const ok = await downloadGsGkQuestionsPdf(opts, (current, total) => {
        setPdfProgress({ current, total });
      });
      if (ok) {
        setExportNotice({
          kind: 'ok',
          text: `${opts.questions.length} प्रश्नों की PDF सफलतापूर्वक डाउनलोड हो गई (${opts.sectionLabelHi})।`,
        });
      } else {
        setExportNotice({
          kind: 'err',
          text: 'PDF बनाने में समस्या आई। कृपया पुनः प्रयास करें।',
        });
      }
    } catch {
      setExportNotice({
        kind: 'err',
        text: 'PDF डाउनलोड नहीं हो सकी। कृपया किसी एक सेक्शन (A–G) को चुनकर प्रयास करें।',
      });
    } finally {
      setIsExportingPdf(false);
      setPdfProgress(null);
    }
  };

  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-5">
      {/* Top Green Hero Header */}
      <div className="no-print bg-gradient-to-r from-[#14532D] via-[#15803D] to-[#166534] text-white rounded-2xl p-5 sm:p-6 shadow-sm border border-[#16A34A]/40">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="w-12 h-12 rounded-xl bg-white/15 border border-white/25 flex items-center justify-center shrink-0">
              <BookOpen className="w-6 h-6 text-[#FEF08A]" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="font-display text-xl sm:text-2xl font-bold tracking-tight">
                  GS/GK वन-लाइनर अध्ययन केंद्र
                </h1>
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#FEF08A] text-[#14532D] text-[11px] font-bold">
                  <Sparkles className="w-3 h-3" />
                  <span>नवीनतम संस्करण {store.activeYear}</span>
                </span>
              </div>
              <p className="text-xs sm:text-sm text-[#DCFCE7] mt-1">
                बिहार विशेष ({bsBook.questions.length} प्रश्न), करेंट अफेयर्स 18 माह ({caBook.questions.length} प्रश्न), महेश वर्णवाल ({mbBook.editionYear}) A–G एवं लुसेंट (LUCENT {luBook.editionYear}) वन-लाइनर प्रश्नोत्तर
              </p>
              <p className="text-[11px] text-[#BBF7D0] mt-1 flex items-center gap-1.5">
                <RefreshCw className="w-3 h-3 shrink-0" />
                <span>
                  ऑटो-अपडेट सक्रिय: नया संस्करण व करेंट अफेयर्स रोज़ स्वतः अपडेट होते हैं और पुराना डेटा अपने-आप हट जाता है।
                </span>
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onBackToHome}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-white/15 hover:bg-white/25 border border-white/30 rounded-lg transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>{t('Home', 'होम')}</span>
            </button>
            {onOpenLibrary && (
              <button
                type="button"
                onClick={onOpenLibrary}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-white text-[#14532D] hover:bg-[#F0FDF4] rounded-lg transition-colors"
              >
                <Library className="w-3.5 h-3.5" />
                <span>{t('School Library', 'स्कूल लाइब्रेरी')}</span>
              </button>
            )}
            {isAdmin && (
              <button
                type="button"
                onClick={() => setShowAdminPublisher((v) => !v)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold bg-[#FEF08A] text-[#14532D] hover:bg-[#FDE047] rounded-lg transition-colors"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>नया प्रकाशन अपडेट करें</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Admin Auto-Edition Publisher Panel */}
      {isAdmin && showAdminPublisher && (
        <form
          onSubmit={handlePublishEdition}
          className="no-print bg-[#F0FDF4] border-2 border-[#86EFAC] rounded-xl p-4 sm:p-5 space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold text-[#14532D]">
                नया प्रकाशन (Edition) अपलोड / अपडेट करें — पुराना संस्करण स्वतः हटेगा
              </h2>
              <p className="text-[11px] text-[#166534]">
                नया वर्ष या नए प्रश्न डालें (प्रारूप: <code>A | प्रश्न | उत्तर</code> प्रति पंक्ति या JSON array)।
                {store.purgedEditionYears.length > 0 && (
                  <span className="ml-1 font-semibold">
                    हटाए गए पुराने वर्ष: {store.purgedEditionYears.join(', ')}
                  </span>
                )}
              </p>
            </div>
            <button
              type="button"
              onClick={handleResetBuiltinLatest}
              className="px-3 py-1.5 text-[11px] font-semibold bg-white border border-[#86EFAC] text-[#166534] rounded-lg hover:bg-[#DCFCE7]"
            >
              डिफ़ॉल्ट {getAutoPublicationYear()} पर रीसेट करें
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <div>
              <label className="block text-[11px] font-semibold text-[#14532D] mb-1">पुस्तक चुनें</label>
              <select
                value={pubBookId}
                onChange={(e) => setPubBookId(e.target.value as GsGkBookId)}
                className="w-full px-2.5 py-2 text-xs bg-white border border-[#86EFAC] rounded-lg"
              >
                <option value="bihar-special">बिहार विशेष ({bsBook.questions.length} प्रश्न)</option>
                <option value="current-affairs">करेंट अफेयर्स 18 माह ({caBook.questions.length} प्रश्न)</option>
                <option value="mahesh-barnwal">महेश वर्णवाल (A–G)</option>
                <option value="lucent">लुसेंट (LUCENT)</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-[#14532D] mb-1">नया प्रकाशन वर्ष</label>
              <input
                type="number"
                min={store.books[pubBookId].editionYear}
                max={2100}
                value={pubYear}
                onChange={(e) => setPubYear(e.target.value)}
                className="w-full px-2.5 py-2 text-xs bg-white border border-[#86EFAC] rounded-lg font-semibold"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-[#14532D] mb-1">डिफ़ॉल्ट सेक्शन</label>
              <select
                value={pubDefaultSec}
                onChange={(e) => setPubDefaultSec(e.target.value as GsGkSectionCode)}
                className="w-full px-2.5 py-2 text-xs bg-white border border-[#86EFAC] rounded-lg"
              >
                {VALID_SECTIONS.map((sec) => (
                  <option key={sec} value={sec}>
                    Section {sec}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-[#14532D] mb-1">अपडेट मोड</label>
              <select
                value={pubMode}
                onChange={(e) => setPubMode(e.target.value as 'replace' | 'merge')}
                className="w-full px-2.5 py-2 text-xs bg-white border border-[#86EFAC] rounded-lg"
              >
                <option value="merge">नए प्रश्न जोड़ें (Merge)</option>
                <option value="replace">पूरा पुराना कंटेंट बदलें (Replace)</option>
              </select>
            </div>
          </div>

          <textarea
            rows={4}
            value={pubText}
            onChange={(e) => setPubText(e.target.value)}
            placeholder={'A | भारतीय संविधान दिवस कब मनाया जाता है? | 26 नवम्बर को\nB | भारत का सबसे ऊँचा बाँध कौन-सा है? | टिहरी बाँध (भागीरथी नदी)'}
            className="w-full p-2.5 text-xs bg-white border border-[#86EFAC] rounded-lg font-mono"
          />

          <div className="flex flex-wrap items-center justify-between gap-2">
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-[#15803D] hover:bg-[#166534] rounded-lg"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>नया प्रकाशन लागू करें (पुराना हटाएं)</span>
            </button>
            {pubMessage && (
              <span
                className={`text-xs font-bold ${
                  pubMessage.kind === 'ok' ? 'text-[#15803D]' : 'text-[#B91C1C]'
                }`}
              >
                {safeText(pubMessage.text)}
              </span>
            )}
          </div>
        </form>
      )}

      {/* VIEW 1: FOUR BOOKS SELECTION */}
      {!activeBook && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {/* Book 1: Bihar Special 300 */}
            <button
              type="button"
              onClick={() => handleOpenBook('bihar-special')}
              className="text-left group bg-white border-2 border-[#B45309]/40 hover:border-[#B45309] rounded-2xl p-6 shadow-sm hover:shadow-md transition-all flex flex-col justify-between gap-5 cursor-pointer"
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="w-12 h-12 rounded-xl bg-[#FEF3C7] text-[#B45309] flex items-center justify-center shrink-0">
                    <BookOpen className="w-6 h-6" />
                  </div>
                  <span className="px-2.5 py-1 rounded-full bg-[#B45309] text-white text-[11px] font-bold">
                    {bsBook.questions.length} प्रश्न • {bsBook.editionYear}
                  </span>
                </div>
                <div>
                  <h2 className="font-display text-xl font-bold text-[#92400E] group-hover:underline">
                    बिहार विशेष (Bihar Special) {bsBook.editionYear}
                  </h2>
                  <p className="text-xs sm:text-sm text-[#57534E] mt-1">
                    {bsBook.questions.length} महत्वपूर्ण वन-लाइनर प्रश्नोत्तर — इतिहास, भूगोल, राजव्यवस्था, अर्थव्यवस्था, कला-संस्कृति व जनगणना
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2 gap-1.5 pt-2">
                  {bsBook.sections.map((sec) => (
                    <div
                      key={sec.code}
                      className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-[#FFFBEB] border border-[#FDE68A] text-xs font-semibold text-[#92400E]"
                    >
                      <span className="w-5 h-5 rounded bg-[#B45309] text-white text-[10px] font-bold flex items-center justify-center shrink-0">
                        {sec.code}
                      </span>
                      <span className="truncate">{sec.titleHi}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="pt-3 border-t border-[#E5E0D8] flex items-center justify-between text-xs font-bold text-[#B45309]">
                <span>बिहार विशेष पढ़ें →</span>
                <span>
                  {bsBook.questions.length + getBookAiTotal('bihar-special')} Q&amp;A
                  {getBookAiTotal('bihar-special') > 0 ? ` (+${getBookAiTotal('bihar-special')} AI)` : ''}
                </span>
              </div>
            </button>

            {/* Book 2: Mahesh Barnwal */}
            <button
              type="button"
              onClick={() => handleOpenBook('mahesh-barnwal')}
              className="text-left group bg-white border-2 border-[#15803D]/35 hover:border-[#15803D] rounded-2xl p-6 shadow-sm hover:shadow-md transition-all flex flex-col justify-between gap-5 cursor-pointer"
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="w-12 h-12 rounded-xl bg-[#DCFCE7] text-[#15803D] flex items-center justify-center shrink-0">
                    <BookOpen className="w-6 h-6" />
                  </div>
                  <span className="px-2.5 py-1 rounded-full bg-[#15803D] text-white text-[11px] font-bold">
                    संस्करण {mbBook.editionYear}
                  </span>
                </div>
                <div>
                  <h2 className="font-display text-xl font-bold text-[#14532D] group-hover:underline">
                    महेश वर्णवाल {mbBook.editionYear} — वन-लाइनर (GS/GK)
                  </h2>
                  <p className="text-xs sm:text-sm text-[#57534E] mt-1">
                    {mbBook.questions.length} महत्वपूर्ण वन-लाइनर — A–G विषय (इतिहास में आधुनिक भारत 1600–1947 वर्षवार 800 प्रश्नों सहित कुल 1,000)
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 pt-2">
                  {mbBook.sections.map((sec) => (
                    <div
                      key={sec.code}
                      className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-[#F0FDF4] border border-[#BBF7D0] text-xs font-semibold text-[#166534]"
                    >
                      <span className="w-5 h-5 rounded bg-[#15803D] text-white text-[10px] font-bold flex items-center justify-center shrink-0">
                        {sec.code}
                      </span>
                      <span className="truncate">{sec.titleHi}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="pt-3 border-t border-[#E5E0D8] flex items-center justify-between text-xs font-bold text-[#15803D]">
                <span>खोलने के लिए क्लिक करें (A–G विषय) →</span>
                <span>
                  {mbBook.questions.length + getBookAiTotal('mahesh-barnwal')} Q&amp;A
                  {getBookAiTotal('mahesh-barnwal') > 0 ? ` (+${getBookAiTotal('mahesh-barnwal')} AI)` : ''}
                </span>
              </div>
            </button>

            {/* Book 2: LUCENT */}
            <button
              type="button"
              onClick={() => handleOpenBook('lucent')}
              className="text-left group bg-white border-2 border-[#1E3A8A]/30 hover:border-[#1E3A8A] rounded-2xl p-6 shadow-sm hover:shadow-md transition-all flex flex-col justify-between gap-5 cursor-pointer"
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="w-12 h-12 rounded-xl bg-[#EFF6FF] text-[#1E3A8A] flex items-center justify-center shrink-0">
                    <BookOpen className="w-6 h-6" />
                  </div>
                  <span className="px-2.5 py-1 rounded-full bg-[#1E3A8A] text-white text-[11px] font-bold">
                    संस्करण {luBook.editionYear}
                  </span>
                </div>
                <div>
                  <h2 className="font-display text-xl font-bold text-[#1E3A8A] group-hover:underline">
                    लुसेंट (LUCENT) {luBook.editionYear} — सामान्य ज्ञान
                  </h2>
                  <p className="text-xs sm:text-sm text-[#57534E] mt-1">
                    {luBook.questions.length} चयनित वन-लाइनर — इतिहास में आधुनिक भारत 1600–1947 वर्षवार 800 सहित कुल 1,000 प्रश्न
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 pt-2">
                  {luBook.sections.map((sec) => (
                    <div
                      key={sec.code}
                      className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-[#EFF6FF] border border-[#BFDBFE] text-xs font-semibold text-[#1E3A8A]"
                    >
                      <span className="w-5 h-5 rounded bg-[#1E3A8A] text-white text-[10px] font-bold flex items-center justify-center shrink-0">
                        {sec.code}
                      </span>
                      <span className="truncate">{sec.titleHi}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="pt-3 border-t border-[#E5E0D8] flex items-center justify-between text-xs font-bold text-[#1E3A8A]">
                <span>LUCENT पढ़ने के लिए क्लिक करें →</span>
                <span>
                  {luBook.questions.length + getBookAiTotal('lucent')} Q&amp;A
                  {getBookAiTotal('lucent') > 0 ? ` (+${getBookAiTotal('lucent')} AI)` : ''}
                </span>
              </div>
            </button>

            {/* Book 4: Current Affairs (Rolling 18 Months) */}
            <button
              type="button"
              onClick={() => handleOpenBook('current-affairs')}
              className="text-left group bg-white border-2 border-[#0F766E]/40 hover:border-[#0F766E] rounded-2xl p-6 shadow-sm hover:shadow-md transition-all flex flex-col justify-between gap-5 cursor-pointer"
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="w-12 h-12 rounded-xl bg-[#CCFBF1] text-[#0F766E] flex items-center justify-center shrink-0">
                    <Sparkles className="w-6 h-6" />
                  </div>
                  <span className="px-2.5 py-1 rounded-full bg-[#0F766E] text-white text-[11px] font-bold">
                    {caBook.questions.length} प्रश्न • 18 माह
                  </span>
                </div>
                <div>
                  <h2 className="font-display text-xl font-bold text-[#115E59] group-hover:underline">
                    करेंट अफेयर्स (Current Affairs — 18 माह)
                  </h2>
                  <p className="text-xs sm:text-sm text-[#57534E] mt-1">
                    {caWindow.rangeLabelHi} • {caBook.questions.length} वन-लाइनर प्रश्नोत्तर — हर नई तारीख पर स्वतः अपडेट और 18 माह से पुराना डेटा स्वतः साफ़
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 pt-2">
                  {caBook.sections.map((sec) => (
                    <div
                      key={sec.code}
                      className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-[#F0FDFA] border border-[#99F6E4] text-xs font-semibold text-[#115E59]"
                    >
                      <span className="w-5 h-5 rounded bg-[#0F766E] text-white text-[10px] font-bold flex items-center justify-center shrink-0">
                        {sec.code}
                      </span>
                      <span className="truncate">{sec.titleHi}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="pt-3 border-t border-[#E5E0D8] flex items-center justify-between text-xs font-bold text-[#0F766E]">
                <span>करेंट अफेयर्स पढ़ें (ऑटो-अपडेट) →</span>
                <span>
                  {caBook.questions.length + liveCurrentAffairsQuestions.length + getBookAiTotal('current-affairs')} Q&amp;A
                  {getBookAiTotal('current-affairs') > 0 ? ` (+${getBookAiTotal('current-affairs')} AI)` : ''}
                </span>
              </div>
            </button>
          </div>

          <p className="text-center text-[11px] text-[#57534E]">
            प्रतियोगी परीक्षाओं के लिए संकलित मौलिक वन-लाइनर अध्ययन नोट्स — नवीनतम {store.activeYear} संस्करण पाठ्यक्रम पर आधारित।
          </p>
        </div>
      )}

      {/* VIEW 2: SELECTED BOOK — A TO G SECTIONS & ONE-LINER READER */}
      {activeBook && (
        <div className="space-y-5">
          {/* Book Switcher Bar */}
          <div className="no-print flex flex-wrap items-center justify-between gap-3 bg-white border border-[#E5E0D8] rounded-xl p-3.5">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setSelectedBookId(null)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-[#1C1917] bg-[#FBF9F5] border border-[#D6CEBE] rounded-lg hover:bg-[#F2EDE4]"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>सभी पुस्तकें</span>
              </button>
              <button
                type="button"
                onClick={() => handleOpenBook('bihar-special')}
                className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-colors ${
                  selectedBookId === 'bihar-special'
                    ? 'bg-[#B45309] text-white'
                    : 'bg-[#FFFBEB] text-[#92400E] border border-[#FDE68A] hover:bg-[#FEF3C7]'
                }`}
              >
                बिहार विशेष ({bsBook.questions.length})
              </button>
              <button
                type="button"
                onClick={() => handleOpenBook('mahesh-barnwal')}
                className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-colors ${
                  selectedBookId === 'mahesh-barnwal'
                    ? 'bg-[#15803D] text-white'
                    : 'bg-[#F0FDF4] text-[#166534] border border-[#BBF7D0] hover:bg-[#DCFCE7]'
                }`}
              >
                महेश वर्णवाल {mbBook.editionYear}
              </button>
              <button
                type="button"
                onClick={() => handleOpenBook('lucent')}
                className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-colors ${
                  selectedBookId === 'lucent'
                    ? 'bg-[#1E3A8A] text-white'
                    : 'bg-[#EFF6FF] text-[#1E3A8A] border border-[#BFDBFE] hover:bg-[#DBEAFE]'
                }`}
              >
                LUCENT {luBook.editionYear}
              </button>
              <button
                type="button"
                onClick={() => handleOpenBook('current-affairs')}
                className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-colors ${
                  selectedBookId === 'current-affairs'
                    ? 'bg-[#0F766E] text-white'
                    : 'bg-[#F0FDFA] text-[#115E59] border border-[#99F6E4] hover:bg-[#CCFBF1]'
                }`}
              >
                करेंट अफेयर्स ({caBook.questions.length + liveCurrentAffairsQuestions.length})
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setQuizMode((v) => !v);
                  setRevealedIds({});
                }}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-lg border transition-colors ${
                  quizMode
                    ? 'bg-[#B45309] text-white border-[#B45309]'
                    : 'bg-white text-[#44403C] border-[#D6CEBE] hover:bg-[#F5F0E6]'
                }`}
              >
                {quizMode ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                <span>{quizMode ? 'उत्तर छिपाना चालू' : 'क्विज़ मोड (उत्तर छिपाएं)'}</span>
              </button>
              <button
                type="button"
                onClick={() => setShowBookmarksOnly((v) => !v)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-lg border transition-colors ${
                  showBookmarksOnly
                    ? 'bg-[#FEF3C7] text-[#92400E] border-[#F59E0B]'
                    : 'bg-white text-[#44403C] border-[#D6CEBE] hover:bg-[#F5F0E6]'
                }`}
              >
                <Bookmark className="w-3.5 h-3.5" />
                <span>बुकमार्क ({bookmarks.length})</span>
              </button>
              {selectedBookId === 'bihar-special' && (
                <button
                  type="button"
                  onClick={() => void syncBiharUpdates(true)}
                  disabled={isSyncingUpdates}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-[#14532D] bg-[#DCFCE7] border border-[#86EFAC] hover:bg-[#BBF7D0] disabled:opacity-60 rounded-lg transition-colors"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isSyncingUpdates ? 'animate-spin' : ''}`} />
                  <span>{isSyncingUpdates ? 'सिंक हो रहा है...' : 'नए नियम सिंक करें'}</span>
                </button>
              )}
              {selectedBookId === 'current-affairs' && (
                <button
                  type="button"
                  onClick={() => void syncCurrentAffairsUpdates(true)}
                  disabled={isSyncingCa}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-[#134E4A] bg-[#CCFBF1] border border-[#5EEAD4] hover:bg-[#99F6E4] disabled:opacity-60 rounded-lg transition-colors"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isSyncingCa ? 'animate-spin' : ''}`} />
                  <span>{isSyncingCa ? 'अपडेट हो रहा है...' : 'ताज़ा करें (18 माह)'}</span>
                </button>
              )}
              <button
                type="button"
                onClick={handleOpenPrintPreview}
                disabled={isExportingPdf || filteredQuestions.length === 0}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-white bg-[#1C1917] hover:bg-[#292524] disabled:opacity-60 rounded-lg transition-colors cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>प्रिंट करें</span>
              </button>
              <button
                type="button"
                onClick={() => void handleDownloadPdf()}
                disabled={isExportingPdf || filteredQuestions.length === 0}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-white bg-[#15803D] hover:bg-[#166534] disabled:opacity-60 rounded-lg transition-colors cursor-pointer"
              >
                <Download className={`w-3.5 h-3.5 ${isExportingPdf ? 'animate-bounce' : ''}`} />
                <span>
                  {isExportingPdf
                    ? `PDF बन रही है${pdfProgress ? ` (${pdfProgress.current}/${pdfProgress.total})` : '...'}`
                    : 'PDF डाउनलोड'}
                </span>
              </button>
            </div>
          </div>

          {exportNotice && (
            <div
              className={`no-print flex flex-wrap items-center justify-between gap-2 px-3.5 py-2 rounded-lg border text-[11px] font-semibold ${
                exportNotice.kind === 'ok'
                  ? 'bg-[#F0FDF4] border-[#86EFAC] text-[#14532D]'
                  : exportNotice.kind === 'err'
                  ? 'bg-[#FEF2F2] border-[#FECACA] text-[#991B1B]'
                  : 'bg-[#EFF6FF] border-[#BFDBFE] text-[#1E3A8A]'
              }`}
            >
              <span>{safeText(exportNotice.text)}</span>
              <button
                type="button"
                onClick={() => setExportNotice(null)}
                className="text-[11px] font-bold underline cursor-pointer"
              >
                बंद करें
              </button>
            </div>
          )}

          {selectedBookId === 'bihar-special' && (syncNotice || biharLiveUpdates.lastSyncedAt) && (
            <div className="no-print flex flex-wrap items-center justify-between gap-2 px-3.5 py-2 rounded-lg bg-[#FFFBEB] border border-[#FDE68A] text-[11px] font-semibold text-[#92400E]">
              <span>
                {safeText(syncNotice) ||
                  `ऑटो-अपडेट सक्रिय: ${bsBook.questions.length} मुख्य प्रश्न${
                    liveBiharQuestions.length > 0 ? ` + ${liveBiharQuestions.length} ताज़ा लाइव नियम अपडेट (सेक्शन H)` : ''
                  }`}
              </span>
              {biharLiveUpdates.lastSyncedAt && (
                <span className="opacity-80">
                  अंतिम जांच: {new Date(biharLiveUpdates.lastSyncedAt).toLocaleString('hi-IN')}
                </span>
              )}
            </div>
          )}

          {selectedBookId === 'current-affairs' && (
            <div className="no-print flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 rounded-lg bg-[#F0FDFA] border border-[#5EEAD4] text-[11px] font-semibold text-[#115E59]">
              <span>
                {safeText(caSyncNotice) ||
                  `रोलिंग 18-माह विंडो सक्रिय (${caWindow.rangeLabelHi}): ${caBook.questions.length} संकलित प्रश्न${
                    liveCurrentAffairsQuestions.length > 0
                      ? ` + ${liveCurrentAffairsQuestions.length} ताज़ा लाइव अपडेट (सेक्शन H)`
                      : ''
                  }${
                    caLiveUpdates.purgedOlderCount > 0
                      ? ` • ${caLiveUpdates.purgedOlderCount} पुराने (>18 माह) आइटम स्वतः हटाए गए`
                      : ''
                  }`}
              </span>
              <span className="opacity-85">
                {caLiveUpdates.lastSyncedAt
                  ? `अंतिम अपडेट: ${new Date(caLiveUpdates.lastSyncedAt).toLocaleString('hi-IN')}`
                  : `कटऑफ़ तिथि: ${caWindow.cutoffDate}`}
              </span>
            </div>
          )}

          {/* Section Cards (A–H for Bihar Special & Current Affairs, A–G for others) */}
          <div
            className={`no-print grid grid-cols-2 sm:grid-cols-4 gap-2 ${
              activeBook.sections.length === 8 ? 'lg:grid-cols-9' : 'lg:grid-cols-8'
            }`}
          >
            {activeBook.sections.map((sec) => {
              const active = selectedSection === sec.code;
              const isGreen = selectedBookId === 'mahesh-barnwal';
              const isAmber = selectedBookId === 'bihar-special';
              const isTeal = selectedBookId === 'current-affairs';
              return (
                <button
                  key={sec.code}
                  type="button"
                  onClick={() => {
                    setSelectedSection(sec.code);
                    setHistoryEraFilter('ALL');
                    setShowAiOnly(false);
                  }}
                  className={`p-2.5 rounded-xl border-2 text-left transition-all cursor-pointer ${
                    active
                      ? isAmber
                        ? 'bg-[#B45309] border-[#B45309] text-white shadow-sm'
                        : isGreen
                        ? 'bg-[#15803D] border-[#15803D] text-white shadow-sm'
                        : isTeal
                        ? 'bg-[#0F766E] border-[#0F766E] text-white shadow-sm'
                        : 'bg-[#1E3A8A] border-[#1E3A8A] text-white shadow-sm'
                      : 'bg-white border-[#E5E0D8] text-[#1C1917] hover:border-[#15803D]/60'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1 mb-1">
                    <span
                      className={`w-6 h-6 rounded-md text-xs font-extrabold flex items-center justify-center ${
                        active
                          ? isAmber
                            ? 'bg-white text-[#92400E]'
                            : isGreen
                            ? 'bg-white text-[#14532D]'
                            : isTeal
                            ? 'bg-white text-[#0F766E]'
                            : 'bg-white text-[#1E3A8A]'
                          : isAmber
                          ? 'bg-[#FEF3C7] text-[#B45309]'
                          : isGreen
                          ? 'bg-[#DCFCE7] text-[#15803D]'
                          : isTeal
                          ? 'bg-[#CCFBF1] text-[#0F766E]'
                          : 'bg-[#EFF6FF] text-[#1E3A8A]'
                      }`}
                    >
                      {sec.code}
                    </span>
                    <span className="text-[10px] font-bold opacity-80">
                      {sectionCounts[sec.code]}
                    </span>
                  </div>
                  <div className="text-[11px] font-bold leading-snug line-clamp-2">
                    {sec.titleHi}
                  </div>
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => {
                setSelectedSection('ALL');
                setShowAiOnly(false);
              }}
              className={`p-2.5 rounded-xl border-2 text-left transition-all cursor-pointer ${
                selectedSection === 'ALL'
                  ? 'bg-[#0F766E] border-[#0F766E] text-white shadow-sm'
                  : 'bg-white border-[#E5E0D8] text-[#1C1917] hover:border-[#0F766E]/60'
              }`}
            >
              <div className="flex items-center justify-between gap-1 mb-1">
                <span
                  className={`px-1.5 h-6 rounded-md text-[10px] font-extrabold flex items-center justify-center ${
                    selectedSection === 'ALL'
                      ? 'bg-white text-[#0F766E]'
                      : 'bg-[#CCFBF1] text-[#0F766E]'
                  }`}
                >
                  ALL
                </span>
                <span className="text-[10px] font-bold opacity-80">
                  {activeBook.questions.length}
                </span>
              </div>
              <div className="text-[11px] font-bold leading-snug">
                सभी विषय (A–{activeBook.sections[activeBook.sections.length - 1]?.code || 'G'})
              </div>
            </button>
          </div>

          {/* Search & Heading */}
          <div className="bg-white border border-[#E5E0D8] rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-lg font-bold text-[#14532D]">
                {activeBook.titleHi}
                {activeSectionMeta ? ` — ${activeSectionMeta.code}. ${activeSectionMeta.titleHi}` : ` — सभी विषय (${activeBook.questions.length} प्रश्न)`}
              </h2>
              <p className="text-xs text-[#57534E]">
                {activeSectionMeta ? activeSectionMeta.descriptionHi : activeBook.subtitleHi}
                {searchQuery.trim() ||
                showBookmarksOnly ||
                showAiOnly ||
                (isHistorySectionView && historyEraFilter !== 'ALL')
                  ? ` • दिखाई दे रहे हैं: ${filteredQuestions.length}`
                  : ''}
              </p>
            </div>
            <div className="no-print relative w-full sm:w-72 shrink-0">
              <Search className="w-4 h-4 text-[#78716C] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="प्रश्न या उत्तर खोजें..."
                className="w-full pl-9 pr-3 py-2 text-xs bg-[#FBF9F5] border border-[#D6CEBE] rounded-lg focus:outline-none focus:border-[#15803D]"
              />
            </div>
          </div>

          {/* AI Exam-Pattern Extra Questions (+300 per section) Booster Panel */}
          {(() => {
            const targetTotal =
              selectedSection === 'ALL'
                ? activeBook.sections.length * GSGK_AI_TARGET_PER_SECTION
                : GSGK_AI_TARGET_PER_SECTION;
            const pct = Math.min(100, Math.round((activeAiCount / Math.max(1, targetTotal)) * 100));
            const isFull = activeAiCount >= targetTotal;
            return (
              <div className="no-print bg-[#F0FDF4] border border-[#86EFAC] rounded-xl p-3.5 sm:p-4 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-start gap-2.5 min-w-0">
                    <div className="w-8 h-8 rounded-lg bg-[#14532D] text-[#FEF08A] flex items-center justify-center shrink-0 mt-0.5">
                      <Sparkles className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs sm:text-sm font-bold text-[#14532D]">
                          AI परीक्षा-पैटर्न अतिरिक्त प्रश्न (+300 प्रति सेक्शन)
                        </span>
                        <span className="text-[11px] font-extrabold font-mono-tabular px-2 py-0.5 rounded bg-white border border-[#86EFAC] text-[#15803D]">
                          {activeAiCount} / {targetTotal}
                        </span>
                      </div>
                      <p className="text-[11px] text-[#166534] mt-0.5">
                        {isGeneratingAi && aiRunLabel
                          ? aiRunLabel
                          : selectedSection === 'ALL'
                          ? `इस पुस्तक के सभी ${activeBook.sections.length} सेक्शन में AI की मदद से 300-300 नवीनतम पैटर्न प्रश्न जोड़ें।`
                          : `सेक्शन ${selectedSection} के लिए आधुनिक प्रतियोगी परीक्षा पैटर्न (2025–2027) पर आधारित अतिरिक्त 300 महत्वपूर्ण प्रश्न जोड़ें।`}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      value={aiExamTarget}
                      disabled={isGeneratingAi}
                      onChange={(e) => setAiExamTarget(e.target.value)}
                      aria-label="प्रतियोगी परीक्षा पैटर्न चुनें"
                      className="px-2.5 py-1.5 text-[11px] font-semibold bg-white border border-[#86EFAC] rounded-lg text-[#14532D] disabled:opacity-60"
                    >
                      <option value="BPSC / TRE / BSSC / SSC / Railway">सभी मुख्य परीक्षाएँ (BPSC/SSC/Railway)</option>
                      <option value="BPSC CCE, BPSC TRE 3.0/4.0, BSSC, Bihar SI">बिहार परीक्षाएँ (BPSC / TRE / BSSC / SI)</option>
                      <option value="SSC CGL, CHSL, CPO, Railway NTPC, Group D">केंद्रीय परीक्षाएँ (SSC / Railway)</option>
                      <option value="UPPSC, State PCS, CTET/STET, Police Exams">UPPSC / राज्य PCS / शिक्षक भर्ती</option>
                    </select>

                    {activeAiCount > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          setShowAiOnly((v) => !v);
                          setVisibleLimit(200);
                        }}
                        className={`px-2.5 py-1.5 text-[11px] font-bold rounded-lg border transition-colors cursor-pointer ${
                          showAiOnly
                            ? 'bg-[#14532D] text-white border-[#14532D]'
                            : 'bg-white text-[#14532D] border-[#86EFAC] hover:bg-[#DCFCE7]'
                        }`}
                      >
                        {showAiOnly ? `केवल AI चालू (${activeAiCount})` : `AI प्रश्न देखें (${activeAiCount})`}
                      </button>
                    )}

                    {isAdmin && (
                      <button
                        type="button"
                        disabled={isSyncingAiCloud || isGeneratingAi}
                        onClick={() => void handleSyncAiToCloud(false)}
                        title="सभी AI प्रश्नों को स्थायी क्लाउड (Firestore) से सिंक करें"
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-bold bg-white text-[#1E3A8A] border border-[#BFDBFE] hover:bg-[#EFF6FF] rounded-lg disabled:opacity-60 cursor-pointer"
                      >
                        <RefreshCw className={`w-3 h-3 ${isSyncingAiCloud ? 'animate-spin' : ''}`} />
                        <span>{isSyncingAiCloud ? 'सिंक...' : 'क्लाउड सिंक'}</span>
                      </button>
                    )}

                    {isGeneratingAi ? (
                      <button
                        type="button"
                        onClick={handleStopAiGeneration}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-bold text-[#991B1B] bg-[#FEF2F2] border border-[#FCA5A5] hover:bg-[#FEE2E2] rounded-lg transition-colors cursor-pointer"
                      >
                        <Square className="w-3 h-3 fill-current" />
                        <span>रोकें</span>
                      </button>
                    ) : (
                      !isFull && (
                        <>
                          <button
                            type="button"
                            onClick={() => void handleGenerateAi('single-batch')}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-bold text-[#14532D] bg-white border border-[#15803D] hover:bg-[#DCFCE7] rounded-lg transition-colors cursor-pointer"
                          >
                            <Plus className="w-3.5 h-3.5" />
                            <span>
                              {selectedSection === 'ALL' ? 'सभी में +50' : '+50 AI प्रश्न जोड़ें'}
                            </span>
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleGenerateAi('fill-300')}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-bold text-white bg-[#15803D] hover:bg-[#166534] rounded-lg transition-colors cursor-pointer"
                          >
                            <Sparkles className="w-3.5 h-3.5" />
                            <span>
                              {selectedSection === 'ALL' ? 'सभी सेक्शन 300-300 करें' : 'पूरे 300 तक जोड़ें'}
                            </span>
                          </button>
                        </>
                      )
                    )}
                  </div>
                </div>

                <div className="w-full h-1.5 bg-[#DCFCE7] rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${
                      isGeneratingAi ? 'bg-[#0F766E] animate-pulse' : 'bg-[#15803D]'
                    }`}
                    style={{ width: `${pct}%` }}
                  />
                </div>

                {aiNotice && (
                  <div
                    className={`flex flex-wrap items-center justify-between gap-2 px-3 py-1.5 rounded-lg border text-[11px] font-semibold ${
                      aiNotice.kind === 'ok'
                        ? 'bg-white border-[#86EFAC] text-[#14532D]'
                        : aiNotice.kind === 'err'
                        ? 'bg-[#FEF2F2] border-[#FECACA] text-[#991B1B]'
                        : 'bg-[#FFFBEB] border-[#FDE68A] text-[#92400E]'
                    }`}
                  >
                    <span>{coerceSafeErrorString(aiNotice.text, 'AI सूचना लोड करने में समस्या आई।')}</span>
                    <div className="flex items-center gap-3">
                      {activeAiCount > 0 && !showAiOnly && (
                        <button
                          type="button"
                          onClick={() => {
                            setShowAiOnly(true);
                            setVisibleLimit(200);
                          }}
                          className="underline font-extrabold text-[#14532D] cursor-pointer"
                        >
                          अभी AI प्रश्न देखें ({activeAiCount})
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setAiNotice(null)}
                        className="underline font-bold cursor-pointer"
                      >
                        बंद करें
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })()}

          {isHistorySectionView && (
            <div className="no-print flex flex-wrap items-center gap-2 bg-white border border-[#E5E0D8] rounded-xl px-3.5 py-2.5">
              <span className="text-[11px] font-bold text-[#44403C] mr-1">
                वर्षवार अवधि (आधुनिक भारत):
              </span>
              {(
                [
                  { id: 'ALL', label: `सभी इतिहास (${historyEraCounts.ALL})` },
                  { id: '1600-1772', label: `1600–1772 (${historyEraCounts['1600-1772']})` },
                  { id: '1773-1857', label: `1773–1857 (${historyEraCounts['1773-1857']})` },
                  { id: '1858-1918', label: `1858–1918 (${historyEraCounts['1858-1918']})` },
                  { id: '1919-1947', label: `1919–1947 (${historyEraCounts['1919-1947']})` },
                ] as const
              ).map((era) => {
                const active = historyEraFilter === era.id;
                const activeCls =
                  selectedBookId === 'mahesh-barnwal'
                    ? 'bg-[#15803D] text-white border-[#15803D]'
                    : 'bg-[#1E3A8A] text-white border-[#1E3A8A]';
                const idleCls =
                  selectedBookId === 'mahesh-barnwal'
                    ? 'bg-[#F0FDF4] text-[#166534] border-[#BBF7D0] hover:bg-[#DCFCE7]'
                    : 'bg-[#EFF6FF] text-[#1E3A8A] border-[#BFDBFE] hover:bg-[#DBEAFE]';
                return (
                  <button
                    key={era.id}
                    type="button"
                    onClick={() => setHistoryEraFilter(era.id)}
                    className={`px-2.5 py-1 text-[11px] font-bold rounded-lg border transition-colors cursor-pointer ${
                      active ? activeCls : idleCls
                    }`}
                  >
                    {era.label}
                  </button>
                );
              })}
            </div>
          )}

          {/* One-Liner Q&A Cards */}
          {filteredQuestions.length === 0 ? (
            <div className="bg-white border border-[#E5E0D8] rounded-xl p-8 text-center text-sm text-[#57534E]">
              कोई प्रश्न नहीं मिला। कृपया खोज शब्द या फ़िल्टर बदलें।
            </div>
          ) : (
            <div className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {visibleQuestions.map((item, idx) => {
                const isBookmarked = bookmarks.includes(item.id);
                const isRevealed = !quizMode || Boolean(revealedIds[item.id]);
                return (
                  <article
                    key={item.id}
                    className="bg-white border border-[#E5E0D8] rounded-xl p-4 flex flex-col justify-between gap-2.5 shadow-2xs break-inside-avoid"
                  >
                    <div className="space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span
                            className={`inline-flex items-center justify-center px-2 py-0.5 rounded text-white text-[10px] font-bold font-mono-tabular ${
                              selectedBookId === 'current-affairs' ? 'bg-[#0F766E]' : 'bg-[#15803D]'
                            }`}
                          >
                            {item.section}-{idx + 1}
                          </span>
                          {item.tag && (
                            <span
                              className={`text-[10px] font-semibold px-2 py-0.5 rounded border ${
                                item.isAiGenerated
                                  ? 'bg-[#FEF3C7] border-[#FCD34D] text-[#92400E]'
                                  : selectedBookId === 'current-affairs'
                                  ? 'bg-[#F0FDFA] border-[#99F6E4] text-[#115E59]'
                                  : 'bg-[#F0FDF4] border-[#BBF7D0] text-[#166534]'
                              }`}
                            >
                              {safeText(item.tag)}
                            </span>
                          )}
                          {selectedBookId === 'current-affairs' && item.publishedAt && (
                            <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-[#F5F5F4] border border-[#E7E5E4] text-[#57534E] font-mono-tabular">
                              {item.publishedAt.slice(0, 10)}
                            </span>
                          )}
                        </div>
                        <div className="no-print flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => toggleBookmark(item.id)}
                            title={isBookmarked ? 'बुकमार्क हटाएं' : 'महत्वपूर्ण चिह्नित करें'}
                            className={`p-1 rounded-md transition-colors ${
                              isBookmarked
                                ? 'bg-[#FEF3C7] text-[#B45309]'
                                : 'text-[#78716C] hover:bg-[#F5F0E6]'
                            }`}
                          >
                            <Bookmark className="w-3.5 h-3.5" fill={isBookmarked ? 'currentColor' : 'none'} />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleCopyQA(item, idx + 1)}
                            title="प्रश्न-उत्तर कॉपी करें"
                            className="p-1 rounded-md text-[#78716C] hover:bg-[#F5F0E6]"
                          >
                            {copiedId === item.id ? (
                              <Check className="w-3.5 h-3.5 text-[#15803D]" />
                            ) : (
                              <Copy className="w-3.5 h-3.5" />
                            )}
                          </button>
                        </div>
                      </div>

                      <h3 className="text-sm font-bold text-[#1C1917] leading-snug">
                        {safeText(item.question)}
                      </h3>

                      {isRevealed ? (
                        <div className="space-y-1.5">
                          <div
                            className={`text-xs sm:text-sm font-semibold border-l-4 px-3 py-2 rounded-r-lg leading-relaxed ${
                              selectedBookId === 'current-affairs'
                                ? 'text-[#134E4A] bg-[#F0FDFA] border-[#0F766E]'
                                : 'text-[#14532D] bg-[#F0FDF4] border-[#15803D]'
                            }`}
                          >
                            <span className="font-extrabold">उत्तर: </span>
                            {safeText(item.answer)}
                          </div>
                          {item.sourceUrl && (
                            <a
                              href={item.sourceUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="no-print inline-flex items-center gap-1 text-[11px] font-bold text-[#1E3A8A] hover:underline"
                            >
                              <ExternalLink className="w-3 h-3" />
                              <span>आधिकारिक समाचार / नियम विवरण देखें</span>
                            </a>
                          )}
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => toggleReveal(item.id)}
                          className="w-full text-center text-xs font-bold text-[#B45309] bg-[#FFFBEB] border border-dashed border-[#F59E0B] px-3 py-2 rounded-lg hover:bg-[#FEF3C7]"
                        >
                          उत्तर देखने के लिए यहाँ टैप करें
                        </button>
                      )}
                    </div>
                  </article>
                );
              })}
              </div>
              {filteredQuestions.length > visibleLimit && (
                <div className="no-print flex flex-wrap items-center justify-center gap-2.5 pt-2">
                  <button
                    type="button"
                    onClick={() => setVisibleLimit((v) => v + 120)}
                    className="px-4 py-2 text-xs font-bold text-white bg-[#15803D] hover:bg-[#166534] rounded-lg transition-colors cursor-pointer"
                  >
                    अगले 120 प्रश्न दिखाएँ ({visibleQuestions.length} / {filteredQuestions.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setVisibleLimit(filteredQuestions.length)}
                    className="px-4 py-2 text-xs font-bold text-[#14532D] bg-[#F0FDF4] border border-[#86EFAC] hover:bg-[#DCFCE7] rounded-lg transition-colors cursor-pointer"
                  >
                    सभी {filteredQuestions.length} प्रश्न दिखाएँ
                  </button>
                </div>
              )}
            </div>
          )}

          <p className="text-center text-[11px] text-[#57534E]">
            {activeBook.publisherLabelHi} • मौलिक संकलित प्रतियोगी परीक्षा अध्ययन नोट्स
          </p>
        </div>
      )}

      <GsGkPrintPreviewModal
        open={showPrintPreview}
        onClose={() => setShowPrintPreview(false)}
        exportOptions={buildExportOptions()}
      />
    </section>
  );
};

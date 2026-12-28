import type { GsGkBookId, GsGkQuestion, GsGkSectionCode } from '../data/gsGkData';

export const GSGK_AI_TARGET_PER_SECTION = 300;
export const GSGK_AI_BATCH_SIZE = 50;
export const GSGK_AI_CONCURRENCY = 4;

export interface GsGkAiBankSummary {
  capPerSection: number;
  counts: Record<GsGkBookId, Record<string, number>>;
  grandTotal: number;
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

export async function fetchAiBankSummary(): Promise<GsGkAiBankSummary | null> {
  try {
    const res = await fetch('/api/gsgk/ai-bank/summary', {
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) return null;
    const data = (await res.json()) as Partial<GsGkAiBankSummary> & { ok?: boolean };
    if (!data?.ok || !data.counts) return null;
    return {
      capPerSection: Number(data.capPerSection) || GSGK_AI_TARGET_PER_SECTION,
      counts: data.counts,
      grandTotal: Number(data.grandTotal) || 0,
    };
  } catch {
    return null;
  }
}

export async function fetchAiBankBookItems(
  bookId: GsGkBookId
): Promise<{ items: GsGkQuestion[]; counts: Record<string, number> } | null> {
  try {
    const res = await fetch(`/api/gsgk/ai-bank?bookId=${encodeURIComponent(bookId)}`, {
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) return null;
    const data = (await res.json()) as {
      ok?: boolean;
      items?: GsGkQuestion[];
      counts?: Record<string, number>;
    };
    if (!data?.ok || !Array.isArray(data.items)) return null;
    return {
      items: data.items,
      counts: data.counts || {},
    };
  } catch {
    return null;
  }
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
    const data = (await res.json()) as GsGkAiGenerateResponse;
    if (!res.ok || !data.ok) {
      return {
        ok: false,
        error: data?.error || 'AI प्रश्न जनरेट करने में त्रुटि हुई।',
      };
    }
    return data;
  } catch (err: any) {
    if (err?.name === 'AbortError') {
      return { ok: false, error: 'ABORTED' };
    }
    return {
      ok: false,
      error: 'नेटवर्क समस्या के कारण AI प्रश्न जोड़े नहीं जा सके। कृपया पुनः प्रयास करें।',
    };
  }
}

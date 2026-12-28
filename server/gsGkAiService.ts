import fs from "fs";
import path from "path";
import crypto from "crypto";
import { GoogleGenAI } from "@google/genai";

export type GsGkBookId =
  | "bihar-special"
  | "mahesh-barnwal"
  | "lucent"
  | "current-affairs";

export type GsGkSectionCode = "A" | "B" | "C" | "D" | "E" | "F" | "G" | "H";

export interface GsGkAiStoredItem {
  id: string;
  section: GsGkSectionCode;
  question: string;
  answer: string;
  tag?: string;
  publishedAt?: string;
  isAiGenerated: true;
  aiBatchFocus?: string;
  createdAt: string;
}

type BankStore = Record<
  GsGkBookId,
  Partial<Record<GsGkSectionCode, GsGkAiStoredItem[]>>
>;

export const GSGK_AI_CAP_PER_SECTION = 300;
const GSGK_AI_MODEL = "gemini-3.5-flash-lite";
const GSGK_AI_FALLBACK_MODEL = "gemini-helium";
const GSGK_AI_BANK_FILE = path.resolve(
  process.cwd(),
  ".umvg-gsgk-ai-bank.json"
);

const VALID_BOOKS = new Set<GsGkBookId>([
  "bihar-special",
  "mahesh-barnwal",
  "lucent",
  "current-affairs",
]);

const VALID_SECTIONS_BY_BOOK: Record<GsGkBookId, GsGkSectionCode[]> = {
  "bihar-special": ["A", "B", "C", "D", "E", "F", "G", "H"],
  "mahesh-barnwal": ["A", "B", "C", "D", "E", "F", "G"],
  lucent: ["A", "B", "C", "D", "E", "F", "G"],
  "current-affairs": ["A", "B", "C", "D", "E", "F", "G", "H"],
};

const COMPETITIVE_EXAM_BATCH_THEMES: string[] = [
  "अवधारणा एवं कथन आधारित प्रमुख तथ्य (Statement / Assertion पैटर्न)",
  "प्रमुख अनुच्छेद, अधिनियम, संशोधन एवं संस्थागत नियम",
  "कालक्रम, मिलान एवं श्रेणी-क्रम आधारित महत्वपूर्ण प्रश्न",
  "भारत एवं बिहार के विशिष्ट अपवाद, प्रथम एवं सर्वोच्च तथ्य",
  "करेंट-लिंक्ड स्टैटिक GK (समसामयिक रिपोर्ट, योजनाएँ व पहल)",
  "आयोग, समितियाँ, सिद्धांत, नियम एवं प्रमुख शब्दावली",
  "उच्च-महत्व विगत वर्ष प्रश्न-प्रवृत्ति एवं भ्रमित करने वाले परीक्षा बिंदु",
  "तुलनात्मक एवं अंतर-आधारित सटीक वन-लाइनर (A बनाम B)",
  "प्रमुख स्थल, संस्थान, मुख्यालय, नदियाँ एवं मानचित्र-आधारित तथ्य",
  "महत्वपूर्ण आँकड़े, सूचकांक, बजट, जनगणना एवं नीतिगत लक्ष्य",
  "व्यावहारिक अनुप्रयोग, विज्ञान-प्रौद्योगिकी, पर्यावरण एवं नवाचार तथ्य",
  "अंतिम पुनरावृत्ति: सर्वाधिक संभावित हाई-यील्ड परीक्षा प्रश्न",
];

let memoryBank: BankStore | null = null;

function createEmptyBank(): BankStore {
  return {
    "bihar-special": {},
    "mahesh-barnwal": {},
    lucent: {},
    "current-affairs": {},
  };
}

function get18MonthCutoffMs(now: Date = new Date()): number {
  const cutoff = new Date(now.getTime());
  cutoff.setHours(0, 0, 0, 0);
  cutoff.setMonth(cutoff.getMonth() - 18);
  return cutoff.getTime();
}

function loadBank(): BankStore {
  if (memoryBank) return memoryBank;
  const fresh = createEmptyBank();
  try {
    if (fs.existsSync(GSGK_AI_BANK_FILE)) {
      const raw = fs.readFileSync(GSGK_AI_BANK_FILE, "utf8");
      const parsed = JSON.parse(raw) as Partial<BankStore>;
      for (const bookId of VALID_BOOKS) {
        const bookData = parsed?.[bookId];
        if (!bookData || typeof bookData !== "object") continue;
        for (const sec of VALID_SECTIONS_BY_BOOK[bookId]) {
          const arr = bookData[sec];
          if (!Array.isArray(arr)) continue;
          fresh[bookId][sec] = arr
            .filter(
              (item): item is GsGkAiStoredItem =>
                Boolean(item) &&
                typeof item.id === "string" &&
                typeof item.question === "string" &&
                typeof item.answer === "string"
            )
            .slice(0, GSGK_AI_CAP_PER_SECTION);
        }
      }
    }
  } catch {
    // start clean if file is corrupt/unreadable
  }
  memoryBank = fresh;
  return memoryBank;
}

function saveBank(bank: BankStore): void {
  try {
    const tmp = `${GSGK_AI_BANK_FILE}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(bank), "utf8");
    fs.renameSync(tmp, GSGK_AI_BANK_FILE);
  } catch {
    // ignore read-only fs errors; memory cache still serves current process
  }
}

function pruneExpiredCurrentAffairs(bank: BankStore): boolean {
  const cutoffMs = get18MonthCutoffMs();
  let changed = false;
  const caData = bank["current-affairs"];
  for (const sec of VALID_SECTIONS_BY_BOOK["current-affairs"]) {
    const arr = caData[sec];
    if (!arr || arr.length === 0) continue;
    const kept = arr.filter((item) => {
      if (!item.publishedAt) return true;
      const ms = Date.parse(item.publishedAt);
      if (!Number.isFinite(ms)) return true;
      return ms >= cutoffMs;
    });
    if (kept.length !== arr.length) {
      caData[sec] = kept;
      changed = true;
    }
  }
  return changed;
}

function normalizeQuestionKey(text: string): string {
  return String(text || "")
    .toLowerCase()
    .replace(/[\s\p{P}\p{S}]+/gu, "")
    .trim();
}

export function isValidBookId(raw: string): raw is GsGkBookId {
  return VALID_BOOKS.has(raw as GsGkBookId);
}

export function isValidSectionForBook(
  bookId: GsGkBookId,
  raw: string
): raw is GsGkSectionCode {
  return VALID_SECTIONS_BY_BOOK[bookId].includes(raw as GsGkSectionCode);
}

export function getAiBankSummary() {
  const bank = loadBank();
  if (pruneExpiredCurrentAffairs(bank)) {
    saveBank(bank);
  }
  const counts: Record<GsGkBookId, Record<string, number>> = {
    "bihar-special": {},
    "mahesh-barnwal": {},
    lucent: {},
    "current-affairs": {},
  };
  let grandTotal = 0;
  for (const bookId of VALID_BOOKS) {
    for (const sec of VALID_SECTIONS_BY_BOOK[bookId]) {
      const len = bank[bookId][sec]?.length || 0;
      counts[bookId][sec] = len;
      grandTotal += len;
    }
  }
  return {
    capPerSection: GSGK_AI_CAP_PER_SECTION,
    counts,
    grandTotal,
  };
}

export function getAiBankItems(
  bookId: GsGkBookId,
  section?: GsGkSectionCode
): { items: GsGkAiStoredItem[]; counts: Record<string, number> } {
  const bank = loadBank();
  if (bookId === "current-affairs" && pruneExpiredCurrentAffairs(bank)) {
    saveBank(bank);
  }
  const counts: Record<string, number> = {};
  const items: GsGkAiStoredItem[] = [];
  for (const sec of VALID_SECTIONS_BY_BOOK[bookId]) {
    const arr = bank[bookId][sec] || [];
    counts[sec] = arr.length;
    if (!section || section === sec) {
      items.push(...arr);
    }
  }
  return { items, counts };
}

export function clearAiBank(bookId?: GsGkBookId, section?: GsGkSectionCode) {
  const bank = loadBank();
  if (!bookId) {
    memoryBank = createEmptyBank();
    saveBank(memoryBank);
    return getAiBankSummary();
  }
  if (section) {
    bank[bookId][section] = [];
  } else {
    bank[bookId] = {};
  }
  saveBank(bank);
  return getAiBankSummary();
}

export interface GenerateBatchParams {
  bookId: GsGkBookId;
  bookTitleHi: string;
  section: GsGkSectionCode;
  sectionTitleHi: string;
  sectionDescHi: string;
  count: number;
  batchIndex?: number;
  examTarget?: string;
  existingQuestionsSample?: string[];
}

interface RawAiQuestion {
  question?: unknown;
  answer?: unknown;
  tag?: unknown;
  publishedAt?: unknown;
}

const aiRateLimiter = new Map<string, number[]>();
export function checkAiRateLimit(clientKey: string): boolean {
  const now = Date.now();
  const windowMs = 60_000;
  const maxPerMin = 60;
  const hits = (aiRateLimiter.get(clientKey) || []).filter(
    (t) => now - t < windowMs
  );
  if (hits.length >= maxPerMin) {
    aiRateLimiter.set(clientKey, hits);
    return false;
  }
  hits.push(now);
  aiRateLimiter.set(clientKey, hits);
  return true;
}

function getSafePublishedDateForCurrentAffairs(
  raw: unknown,
  now: Date
): string {
  const cutoffMs = get18MonthCutoffMs(now);
  const nowMs = now.getTime();
  if (typeof raw === "string" && raw.trim()) {
    const parsed = Date.parse(raw.trim());
    if (Number.isFinite(parsed) && parsed >= cutoffMs && parsed <= nowMs) {
      return new Date(parsed).toISOString().slice(0, 10);
    }
  }
  return now.toISOString().slice(0, 10);
}

function extractJsonArray(rawText: string): RawAiQuestion[] {
  const trimmed = String(rawText || "").trim();
  if (!trimmed) return [];
  const unfenced = trimmed
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();
  try {
    const parsed = JSON.parse(unfenced);
    if (Array.isArray(parsed)) return parsed;
    if (parsed && Array.isArray((parsed as any).items)) {
      return (parsed as any).items;
    }
  } catch {
    const start = unfenced.indexOf("[");
    const end = unfenced.lastIndexOf("]");
    if (start !== -1 && end > start) {
      const slice = unfenced.slice(start, end + 1);
      const parsed = JSON.parse(slice);
      if (Array.isArray(parsed)) return parsed;
    }
  }
  return [];
}

function extractErrText(err: any): string {
  if (!err) return "Unknown Gemini API error";
  if (typeof err === "string") return err;
  if (typeof err.message === "string" && err.message.trim()) return err.message;
  if (err.error && typeof err.error === "object" && typeof err.error.message === "string") {
    return err.error.message;
  }
  if (typeof err.error === "string") return err.error;
  try {
    return JSON.stringify(err);
  } catch {
    return "Unknown Gemini API error";
  }
}

function isDailyQuotaError(err: any): boolean {
  const msg = extractErrText(err).toLowerCase();
  return msg.includes("per day") || msg.includes("daily");
}

function isQuotaError(err: any): boolean {
  const status = Number(err?.status || err?.statusCode || err?.code || 0);
  const msg = extractErrText(err).toLowerCase();
  return (
    status === 429 ||
    msg.includes("resource_exhausted") ||
    msg.includes("too_many_requests") ||
    msg.includes("quota") ||
    msg.includes("rate limit")
  );
}

function isRetryableUpstreamError(err: any): boolean {
  if (isDailyQuotaError(err)) return false;
  const status = Number(err?.status || err?.statusCode || err?.code || 0);
  const msg = extractErrText(err).toLowerCase();
  return (
    status === 429 ||
    status === 500 ||
    status === 502 ||
    status === 503 ||
    msg.includes("overloaded") ||
    msg.includes("temporarily unavailable") ||
    msg.includes("timeout")
  );
}

function formatFriendlyGeminiError(err: any): { status: number; message: string } {
  const rawStatus = Number(err?.status || err?.statusCode || err?.code || 0);
  const msg = extractErrText(err);
  const lower = msg.toLowerCase();

  if (
    rawStatus === 403 ||
    lower.includes("permission_denied") ||
    lower.includes("api_key_invalid") ||
    lower.includes("api key not valid")
  ) {
    return {
      status: 403,
      message:
        "Gemini API कुंजी अमान्य है या अनुमति उपलब्ध नहीं है। कृपया Settings > Secrets में GEMINI_API_KEY जाँचें।",
    };
  }
  if (isQuotaError(err)) {
    return {
      status: 429,
      message: isDailyQuotaError(err)
        ? "फ्री-टियर दैनिक API कोटा सीमा पूरी हो गई है। कृपया कोटा रीसेट होने पर प्रयास करें या Settings > Secrets में billing-enabled कुंजी चुनें।"
        : "API कोटा सीमा अस्थायी रूप से पूरी हो गई है। कृपया कुछ देर बाद पुनः प्रयास करें या Settings > Secrets में billing-enabled कुंजी चुनें।",
    };
  }
  if (rawStatus === 404 || lower.includes("not_found")) {
    return {
      status: 502,
      message: `मॉडल "${GSGK_AI_MODEL}" उपलब्ध नहीं हो सका। कृपया पुनः प्रयास करें।`,
    };
  }
  return {
    status: 502,
    message: `AI प्रश्न निर्माण में समस्या आई: ${msg.slice(0, 180)}`,
  };
}

let cachedClient: GoogleGenAI | null = null;
function getInteractionsClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return null;
  if (!cachedClient) {
    cachedClient = new GoogleGenAI({
      apiKey,
      httpOptions: { headers: { "User-Agent": "aistudio-build" } },
    });
  }
  return cachedClient;
}

export async function generateAndStoreAiQuestions(
  params: GenerateBatchParams
) {
  const ai = getInteractionsClient();
  if (!ai) {
    return {
      ok: false as const,
      status: 503,
      error:
        "सर्वर पर GEMINI_API_KEY कॉन्फ़िगर नहीं है। कृपया Settings > Secrets में API कुंजी सेट करें।",
    };
  }

  const bank = loadBank();
  if (params.bookId === "current-affairs") {
    pruneExpiredCurrentAffairs(bank);
  }
  const existingArr = bank[params.bookId][params.section] || [];
  const remaining = GSGK_AI_CAP_PER_SECTION - existingArr.length;
  if (remaining <= 0) {
    return {
      ok: true as const,
      alreadyFull: true,
      added: 0,
      skippedDuplicates: 0,
      totalInSection: existingArr.length,
      capPerSection: GSGK_AI_CAP_PER_SECTION,
      batchFocusHi: "300/300 लक्ष्य पूर्ण",
      model: GSGK_AI_MODEL,
      items: [] as GsGkAiStoredItem[],
    };
  }

  const targetCount = Math.max(5, Math.min(60, Math.min(params.count, remaining)));
  const batchIdx =
    typeof params.batchIndex === "number" && params.batchIndex > 0
      ? params.batchIndex
      : Math.floor(existingArr.length / 50) + 1;
  const batchFocusHi =
    COMPETITIVE_EXAM_BATCH_THEMES[
      (batchIdx - 1) % COMPETITIVE_EXAM_BATCH_THEMES.length
    ];

  const examTarget = String(
    params.examTarget ||
      "BPSC, BPSC TRE, BSSC, Bihar SI, SSC CGL/CHSL, Railway NTPC/Group D, UPPSC"
  )
    .trim()
    .slice(0, 140);

  const now = new Date();
  const todayStr = now.toISOString().slice(0, 10);
  const cutoffDate = new Date(get18MonthCutoffMs(now))
    .toISOString()
    .slice(0, 10);

  const sampleForPrompt: string[] = [];
  for (const s of (params.existingQuestionsSample || []).slice(0, 20)) {
    const clean = String(s || "").trim();
    if (!clean) continue;
    sampleForPrompt.push(clean.slice(0, 72));
  }
  for (const item of existingArr.slice(-15)) {
    sampleForPrompt.push(item.question.slice(0, 72));
  }
  const uniqueSample = Array.from(new Set(sampleForPrompt)).slice(-25);

  const systemInstruction = `आप भारत और बिहार की शीर्ष प्रतियोगी परीक्षाओं (${examTarget}) के वरिष्ठ हिंदी प्रश्न-पत्र विशेषज्ञ हैं।
आपको केवल शुद्ध, तथ्यपरक, परीक्षा-उपयोगी हिंदी (Devanagari) में वन-लाइनर प्रश्न और सटीक संक्षिप्त उत्तर बनाने हैं।
कठोर नियम:
1. सभी प्रश्न वर्तमान प्रतियोगी परीक्षा पैटर्न (2025–2027) पर आधारित, अत्यंत महत्वपूर्ण और उच्च-संभावना (High-Yield) वाले हों।
2. कोई भी प्रश्न दोहराया न जाए और उत्तर 100% तथ्यात्मक, स्पष्ट व एक-से-दो पंक्ति का सटीक हो।
3. मनगढ़ंत आँकड़े या अपुष्ट दावे बिल्कुल न लिखें। केवल मानक व प्रमाणिक तथ्य शामिल करें।
4. tag में छोटा विषय-टैग (2–3 शब्द) लिखें, जैसे "अनुच्छेद 280", "बक्सर युद्ध", "ISRO मिशन" आदि।
5. ठीक दिए गए JSON Array स्कीमा में उत्तर दें।`;

  const isCurrentAffairs = params.bookId === "current-affairs";
  const isHistory =
    (params.bookId === "mahesh-barnwal" && params.section === "F") ||
    (params.bookId === "lucent" && params.section === "A");

  const extraScopeNote = isCurrentAffairs
    ? `विशेष नियम (करेंट अफेयर्स): केवल ${cutoffDate} से ${todayStr} के बीच (पिछले 18 माह) के महत्वपूर्ण व प्रमाणिक राष्ट्रीय/अंतर्राष्ट्रीय/बिहार करेंट अफेयर्स प्रश्न बनाएँ और प्रत्येक में publishedAt ("YYYY-MM-DD") अवश्य दें।`
    : isHistory
    ? `विशेष नियम (इतिहास): प्राचीन, मध्यकालीन व आधुनिक भारत (विशेषकर 1600–1947 के सुधार, आंदोलन, संधियाँ, अधिनियम, पत्र-पत्रिकाएँ, कांग्रेस अधिवेशन व जनजातीय/किसान विद्रोह) के उच्च-स्तरीय परीक्षा प्रश्न शामिल करें।`
    : params.bookId === "bihar-special"
    ? `विशेष नियम (बिहार विशेष): बिहार की BPSC/TRE/BSSC परीक्षाओं के नवीनतम पैटर्न के अनुरूप गहन, विशिष्ट व तथ्य-समृद्ध प्रश्न बनाएँ।`
    : "";

  const userPrompt = `पुस्तक: ${params.bookTitleHi}
सेक्शन ${params.section}: ${params.sectionTitleHi}
पाठ्यक्रम विवरण: ${params.sectionDescHi}
वर्तमान तिथि: ${todayStr}
बैच फोकस (#${batchIdx}): ${batchFocusHi}
${extraScopeNote}

कृपया ठीक ${targetCount} बिल्कुल नए, अनोखे और अत्यंत महत्वपूर्ण वन-लाइनर प्रश्न-उत्तर बनाएँ जो आधुनिक प्रतियोगी परीक्षाओं के पैटर्न (${examTarget}) पर आधारित हों।

इन पहले से मौजूद प्रश्नों को दोहराने से बचें (नमूना):
${uniqueSample.length > 0 ? uniqueSample.map((q) => `- ${q}`).join("\n") : "- (अभी कोई अतिरिक्त AI प्रश्न नहीं है)"}`;

  let interaction: any = null;
  let lastErr: any = null;
  let usedModel = GSGK_AI_MODEL;
  const candidateModels = [GSGK_AI_MODEL, GSGK_AI_FALLBACK_MODEL];

  outerLoop: for (const modelName of candidateModels) {
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        interaction = await ai.interactions.create({
          model: modelName,
          system_instruction: systemInstruction,
          input: userPrompt,
          generation_config: { thinking_level: "minimal" },
          store: false,
          response_format: {
            type: "text",
            mime_type: "application/json",
            schema: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  question: {
                    type: "string",
                    description: "Clear, exam-pattern one-liner question in Hindi.",
                  },
                  answer: {
                    type: "string",
                    description: "Precise, factually accurate concise Hindi answer.",
                  },
                  tag: {
                    type: "string",
                    description: "Short 2-3 word Hindi sub-topic tag.",
                  },
                  publishedAt: {
                    type: "string",
                    description:
                      "Optional YYYY-MM-DD date string (required for Current Affairs within last 18 months).",
                  },
                },
                required: ["question", "answer", "tag"],
              },
            },
          },
        });
        usedModel = modelName;
        lastErr = null;
        break outerLoop;
      } catch (err: any) {
        lastErr = err;
        if (attempt === 0 && isRetryableUpstreamError(err)) {
          await new Promise((r) => setTimeout(r, 700));
          continue;
        }
        // Try fallback model on quota or transient errors
        if (isQuotaError(err) || Number(err?.status || err?.code || 0) >= 500) {
          break;
        }
        break outerLoop;
      }
    }
  }

  if (lastErr || !interaction) {
    const mapped = formatFriendlyGeminiError(lastErr);
    return {
      ok: false as const,
      status: mapped.status,
      error: mapped.message,
    };
  }

  let parsedRows: RawAiQuestion[] = [];
  try {
    parsedRows = extractJsonArray(interaction.output_text || "");
  } catch {
    return {
      ok: false as const,
      status: 502,
      error:
        "AI से प्राप्त डेटा सही JSON प्रारूप में नहीं था। कृपया इस बैच को पुनः चलाएँ।",
    };
  }

  // Re-read the latest array right before merging (synchronous section — safe for parallel batches)
  const latestBank = loadBank();
  const latestArr = latestBank[params.bookId][params.section] || [];
  const mergedKeys = new Set<string>();
  for (const item of latestArr) {
    mergedKeys.add(normalizeQuestionKey(item.question));
  }
  for (const s of params.existingQuestionsSample || []) {
    const nk = normalizeQuestionKey(String(s || ""));
    if (nk) mergedKeys.add(nk);
  }

  const nowIso = now.toISOString();
  const addedItems: GsGkAiStoredItem[] = [];
  let skippedDuplicates = 0;

  for (const row of parsedRows) {
    if (latestArr.length + addedItems.length >= GSGK_AI_CAP_PER_SECTION) {
      break;
    }
    const q = String(row?.question || "").replace(/\s+/g, " ").trim();
    const a = String(row?.answer || "").replace(/\s+/g, " ").trim();
    const tagRaw = String(row?.tag || "").replace(/\s+/g, " ").trim().slice(0, 48);
    if (q.length < 8 || a.length < 1) continue;

    const normKey = normalizeQuestionKey(q);
    if (!normKey || mergedKeys.has(normKey)) {
      skippedDuplicates += 1;
      continue;
    }
    mergedKeys.add(normKey);

    const idHash = crypto
      .createHash("sha1")
      .update(`${params.bookId}:${params.section}:${normKey}`)
      .digest("hex")
      .slice(0, 10);
    const seqNum = latestArr.length + addedItems.length + 1;

    const item: GsGkAiStoredItem = {
      id: `ai-${params.bookId}-${params.section.toLowerCase()}-${seqNum}-${idHash}`,
      section: params.section,
      question: q,
      answer: a,
      tag: tagRaw ? `AI • ${tagRaw}` : "AI • परीक्षा पैटर्न",
      isAiGenerated: true,
      aiBatchFocus: batchFocusHi,
      createdAt: nowIso,
      ...(isCurrentAffairs
        ? {
            publishedAt: getSafePublishedDateForCurrentAffairs(
              row?.publishedAt,
              now
            ),
          }
        : {}),
    };
    addedItems.push(item);
  }

  const updatedArr = [...latestArr, ...addedItems].slice(
    0,
    GSGK_AI_CAP_PER_SECTION
  );
  latestBank[params.bookId][params.section] = updatedArr;
  saveBank(latestBank);

  return {
    ok: true as const,
    alreadyFull: false,
    added: addedItems.length,
    skippedDuplicates,
    totalInSection: updatedArr.length,
    capPerSection: GSGK_AI_CAP_PER_SECTION,
    batchFocusHi,
    model: usedModel,
    items: addedItems,
  };
}

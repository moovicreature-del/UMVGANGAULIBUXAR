import { BIHAR_SPECIAL_QUESTIONS, BIHAR_SPECIAL_SECTIONS } from './biharSpecialData';
import { MB_EXTRA_A, MB_EXTRA_B } from './mbPartAB';
import { MB_EXTRA_C, MB_EXTRA_D } from './mbPartCD';
import { MB_EXTRA_E, MB_EXTRA_F } from './mbPartEF';
import { MB_EXTRA_G } from './mbPartG';
import { LU_EXTRA_A, LU_EXTRA_B } from './luPartAB';
import { LU_EXTRA_C, LU_EXTRA_D } from './luPartCD';
import { LU_EXTRA_E, LU_EXTRA_F } from './luPartEF';
import { LU_EXTRA_G } from './luPartG';
import { MB_EXTRA2_A } from './mb2PartA';
import { MB_EXTRA2_B } from './mb2PartB';
import { MB_EXTRA2_C } from './mb2PartC';
import { MB_EXTRA2_D } from './mb2PartD';
import { MB_EXTRA2_E } from './mb2PartE';
import { MB_EXTRA2_F } from './mb2PartF';
import { MB_EXTRA2_G } from './mb2PartG';
import { LU_EXTRA2_A } from './lu2PartA';
import { LU_EXTRA2_B } from './lu2PartB';
import { LU_EXTRA2_C } from './lu2PartC';
import { LU_EXTRA2_D } from './lu2PartD';
import { LU_EXTRA2_E } from './lu2PartE';
import { LU_EXTRA2_F } from './lu2PartF';
import { LU_EXTRA2_G } from './lu2PartG';
import { CA_PART_A } from './caPartA';
import { CA_PART_B } from './caPartB';
import { CA_PART_C } from './caPartC';
import { CA_PART_D } from './caPartD';
import { CA_PART_E } from './caPartE';
import { CA_PART_F } from './caPartF';
import { CA_PART_G } from './caPartG';
import { buildModernHistoryQuestions } from './modHistIndex';

export type GsGkBookId = 'bihar-special' | 'mahesh-barnwal' | 'lucent' | 'current-affairs';

export type GsGkSectionCode = 'A' | 'B' | 'C' | 'D' | 'E' | 'F' | 'G' | 'H';

export interface GsGkQuestion {
  id: string;
  section: GsGkSectionCode;
  question: string;
  answer: string;
  tag?: string;
  sourceUrl?: string;
  publishedAt?: string;
  isAutoUpdate?: boolean;
  isAiGenerated?: boolean;
  aiBatchFocus?: string;
}

export interface GsGkSectionMeta {
  code: GsGkSectionCode;
  titleHi: string;
  titleEn: string;
  descriptionHi: string;
}

export interface GsGkBookEdition {
  bookId: GsGkBookId;
  editionYear: number;
  updatedAt: string;
  titleHi: string;
  subtitleHi: string;
  publisherLabelHi: string;
  sections: GsGkSectionMeta[];
  questions: GsGkQuestion[];
  source: 'builtin' | 'admin-upload';
}

export interface GsGkStoreSnapshot {
  activeYear: number;
  lastCheckedDate: string;
  purgedEditionYears: number[];
  books: Record<GsGkBookId, GsGkBookEdition>;
}

/**
 * Automatically determines the latest publication edition year:
 * - Oct–Dec rolls forward to the upcoming year's edition (e.g., Dec 2026 -> 2027)
 * - Jan–Sep uses the current year's edition (e.g., Jan 2027 -> 2027, Jan 2028 -> 2028)
 */
export function getAutoPublicationYear(date: Date = new Date()): number {
  const year = date.getFullYear();
  const month = date.getMonth(); // 0-indexed: 9=Oct, 10=Nov, 11=Dec
  const target = month >= 9 ? year + 1 : year;
  return Math.max(2027, target);
}

export const MAHESH_BARNWAL_SECTIONS: GsGkSectionMeta[] = [
  {
    code: 'A',
    titleHi: 'भारतीय राजव्यवस्था',
    titleEn: 'Indian Polity',
    descriptionHi: 'संविधान, मौलिक अधिकार, संसद, न्यायपालिका व पंचायती राज',
  },
  {
    code: 'B',
    titleHi: 'भूगोल',
    titleEn: 'Geography',
    descriptionHi: 'भारत एवं विश्व का भूगोल, नदियाँ, पर्वत, जलवायु व मानचित्र',
  },
  {
    code: 'C',
    titleHi: 'पर्यावरण',
    titleEn: 'Environment & Ecology',
    descriptionHi: 'पारिस्थितिकी, जैव विविधता, राष्ट्रीय उद्यान व जलवायु परिवर्तन',
  },
  {
    code: 'D',
    titleHi: 'विज्ञान',
    titleEn: 'General Science',
    descriptionHi: 'भौतिक, रसायन एवं जीव विज्ञान के महत्वपूर्ण वन-लाइनर',
  },
  {
    code: 'E',
    titleHi: 'विज्ञान एवं प्रौद्योगिकी',
    titleEn: 'Science & Technology',
    descriptionHi: 'अंतरिक्ष (ISRO), रक्षा, सूचना प्रौद्योगिकी एवं जैव प्रौद्योगिकी',
  },
  {
    code: 'F',
    titleHi: 'इतिहास',
    titleEn: 'History',
    descriptionHi: 'प्राचीन, मध्यकालीन व आधुनिक भारत (1600–1947 वर्षवार 800 प्रश्नों सहित कुल 1,000 प्रश्न)',
  },
  {
    code: 'G',
    titleHi: 'भारतीय अर्थव्यवस्था',
    titleEn: 'Indian Economy',
    descriptionHi: 'बजट, बैंकिंग, RBI, राष्ट्रीय आय, योजनाएँ एवं कर प्रणाली',
  },
];

export const LUCENT_SECTIONS: GsGkSectionMeta[] = [
  {
    code: 'A',
    titleHi: 'इतिहास (प्राचीन, मध्यकालीन, आधुनिक)',
    titleEn: 'History',
    descriptionHi: 'सिंधु घाटी से 1947 तक — आधुनिक भारत (1600–1947 वर्षवार 800 सहित कुल 1,000 प्रश्न)',
  },
  {
    code: 'B',
    titleHi: 'भूगोल (भारत एवं विश्व)',
    titleEn: 'Geography',
    descriptionHi: 'सौरमंडल, महाद्वीप, भारत की सीमाएँ, नदियाँ एवं प्रमुख दर्रे',
  },
  {
    code: 'C',
    titleHi: 'भारतीय संविधान व राजव्यवस्था',
    titleEn: 'Indian Constitution',
    descriptionHi: 'प्रमुख अनुच्छेद, अनुसूचियाँ, संशोधन एवं संवैधानिक पद',
  },
  {
    code: 'D',
    titleHi: 'भारतीय अर्थव्यवस्था',
    titleEn: 'Indian Economy',
    descriptionHi: 'आर्थिक सुधार, पंचवर्षीय योजनाएँ, वित्तीय संस्थाएँ एवं कृषि',
  },
  {
    code: 'E',
    titleHi: 'सामान्य विज्ञान',
    titleEn: 'General Science',
    descriptionHi: 'भौतिक सूत्र, रासायनिक नाम, विटामिन, रोग एवं मानव शरीर',
  },
  {
    code: 'F',
    titleHi: 'प्रौद्योगिकी एवं कंप्यूटर',
    titleEn: 'Tech & Computer',
    descriptionHi: 'कंप्यूटर आधारभूत तथ्य, शॉर्टकट, इंटरनेट व अंतरिक्ष अभियान',
  },
  {
    code: 'G',
    titleHi: 'विविध सामान्य ज्ञान',
    titleEn: 'Miscellaneous GK',
    descriptionHi: 'प्रमुख दिवस, पुरस्कार, खेल, संगठन, बिहार व भारत प्रथम',
  },
];

export const CURRENT_AFFAIRS_SECTIONS: GsGkSectionMeta[] = [
  {
    code: 'A',
    titleHi: 'राष्ट्रीय घटनाक्रम व योजनाएँ',
    titleEn: 'National & Schemes',
    descriptionHi: 'केंद्रीय योजनाएँ, विधिक सुधार, संसद, बुनियादी ढाँचा व राष्ट्रीय नीतियाँ',
  },
  {
    code: 'B',
    titleHi: 'अंतर्राष्ट्रीय घटनाक्रम व सम्मेलन',
    titleEn: 'International & Summits',
    descriptionHi: 'BRICS, G-20, COP, संयुक्त राष्ट्र, द्विपक्षीय संबंध एवं वैश्विक संगठन',
  },
  {
    code: 'C',
    titleHi: 'अर्थव्यवस्था, बैंकिंग व बजट',
    titleEn: 'Economy, Banking & Budget',
    descriptionHi: 'केंद्रीय बजट, RBI, कर प्रणाली, डिजिटल भुगतान व वित्तीय सूचकांक',
  },
  {
    code: 'D',
    titleHi: 'विज्ञान, अंतरिक्ष (ISRO) व रक्षा',
    titleEn: 'Science, ISRO & Defence',
    descriptionHi: 'अंतरिक्ष अभियान, मिसाइलें, युद्धपोत, सैन्य अभ्यास एवं AI/क्वांटम तकनीक',
  },
  {
    code: 'E',
    titleHi: 'पुरस्कार, सम्मान एवं नियुक्तियाँ',
    titleEn: 'Awards & Appointments',
    descriptionHi: 'भारत रत्न, नोबेल, पद्म, ज्ञानपीठ, प्रमुख राष्ट्रीय व वैश्विक नियुक्तियाँ',
  },
  {
    code: 'F',
    titleHi: 'खेलकूद, सूचकांक एवं रिपोर्ट',
    titleEn: 'Sports, Indices & Reports',
    descriptionHi: 'क्रिकेट, ओलंपिक, पैरालंपिक, शतरंज, विश्व रैंकिंग एवं पर्यावरण रिपोर्ट',
  },
  {
    code: 'G',
    titleHi: 'बिहार, राज्य विशेष व दिवस/पुस्तकें',
    titleEn: 'Bihar, States & Misc',
    descriptionHi: 'बिहार बजट/योजनाएँ, राज्यों की पहल, प्रमुख दिवस, पुस्तकें व ऑपरेशन',
  },
  {
    code: 'H',
    titleHi: 'दैनिक लाइव अपडेट (ऑटो-सिंक)',
    titleEn: 'Daily Live Updates',
    descriptionHi: 'हर नई तारीख पर ऑटोमेटिकली अपडेट होने वाले ताज़ा करेंट अफेयर्स समाचार',
  },
];

const HI_MONTH_NAMES = [
  'जनवरी',
  'फरवरी',
  'मार्च',
  'अप्रैल',
  'मई',
  'जून',
  'जुलाई',
  'अगस्त',
  'सितम्बर',
  'अक्टूबर',
  'नवम्बर',
  'दिसम्बर',
];

export interface CurrentAffairsWindowInfo {
  cutoffDate: string; // YYYY-MM-DD
  cutoffMs: number;
  startLabelHi: string;
  endLabelHi: string;
  rangeLabelHi: string;
}

/**
 * Dynamically calculates the rolling previous 18-month window from `now`.
 * Example: on 2026-12-27 -> cutoff 2025-06-27 -> "जुलाई 2025 – दिसम्बर 2026".
 * On 2027-01-01 -> cutoff 2025-07-01 -> "जुलाई 2025 – जनवरी 2027" (and auto-drops pre-July 2025 entries).
 */
export function getCurrentAffairs18MonthWindow(now: Date = new Date()): CurrentAffairsWindowInfo {
  const cutoff = new Date(now.getTime());
  cutoff.setHours(0, 0, 0, 0);
  cutoff.setMonth(cutoff.getMonth() - 18);

  const labelStart = new Date(cutoff.getFullYear(), cutoff.getMonth() + (cutoff.getDate() > 15 ? 1 : 0), 1);
  const startLabelHi = `${HI_MONTH_NAMES[labelStart.getMonth()]} ${labelStart.getFullYear()}`;
  const endLabelHi = `${HI_MONTH_NAMES[now.getMonth()]} ${now.getFullYear()}`;
  const yyyy = cutoff.getFullYear();
  const mm = String(cutoff.getMonth() + 1).padStart(2, '0');
  const dd = String(cutoff.getDate()).padStart(2, '0');

  return {
    cutoffDate: `${yyyy}-${mm}-${dd}`,
    cutoffMs: cutoff.getTime(),
    startLabelHi,
    endLabelHi,
    rangeLabelHi: `${startLabelHi} – ${endLabelHi}`,
  };
}

export function isWithinLast18Months(publishedAt: string | undefined, now: Date = new Date()): boolean {
  if (!publishedAt) return true;
  const parsedMs = Date.parse(publishedAt);
  if (!Number.isFinite(parsedMs)) return true;
  return parsedMs >= getCurrentAffairs18MonthWindow(now).cutoffMs;
}

export function filterCurrentAffairsToLast18Months(
  questions: GsGkQuestion[],
  now: Date = new Date()
): { kept: GsGkQuestion[]; removedCount: number } {
  const cutoffMs = getCurrentAffairs18MonthWindow(now).cutoffMs;
  const kept: GsGkQuestion[] = [];
  let removedCount = 0;
  for (const q of questions) {
    if (q.publishedAt) {
      const ms = Date.parse(q.publishedAt);
      if (Number.isFinite(ms) && ms < cutoffMs) {
        removedCount += 1;
        continue;
      }
    }
    kept.push(q);
  }
  return { kept, removedCount };
}

const MAHESH_BARNWAL_QUESTIONS: GsGkQuestion[] = [
  // A. भारतीय राजव्यवस्था (12)
  {
    id: 'mb-a-1',
    section: 'A',
    question: 'भारतीय संविधान को संविधान सभा द्वारा कब अंगीकृत किया गया था?',
    answer: '26 नवम्बर 1949 को (पूर्णतः लागू 26 जनवरी 1950 को)।',
    tag: 'संविधान',
  },
  {
    id: 'mb-a-2',
    section: 'A',
    question: 'भारतीय संविधान की प्रारूप समिति के अध्यक्ष कौन थे?',
    answer: 'डॉ. भीमराव अम्बेडकर (कुल 7 सदस्यीय समिति)।',
    tag: 'संविधान सभा',
  },
  {
    id: 'mb-a-3',
    section: 'A',
    question: 'संविधान के किस अनुच्छेद को डॉ. अम्बेडकर ने "संविधान की आत्मा" कहा?',
    answer: 'अनुच्छेद 32 (संवैधानिक उपचारों का अधिकार)।',
    tag: 'मौलिक अधिकार',
  },
  {
    id: 'mb-a-4',
    section: 'A',
    question: 'भारत में संसदीय शासन प्रणाली किस देश के संविधान से प्रेरित है?',
    answer: 'ब्रिटेन (United Kingdom)।',
    tag: 'संविधान के स्रोत',
  },
  {
    id: 'mb-a-5',
    section: 'A',
    question: 'मौलिक कर्तव्य संविधान के किस भाग और अनुच्छेद में जोड़े गए हैं?',
    answer: 'भाग 4(क), अनुच्छेद 51(क) — 42वें संशोधन 1976 द्वारा (वर्तमान में 11 कर्तव्य)।',
    tag: 'मौलिक कर्तव्य',
  },
  {
    id: 'mb-a-6',
    section: 'A',
    question: 'संसद के दोनों सदनों की संयुक्त बैठक की अध्यक्षता कौन करता है?',
    answer: 'लोकसभा अध्यक्ष (संयुक्त बैठक बुलाते हैं राष्ट्रपति, अनुच्छेद 108)।',
    tag: 'संसद',
  },
  {
    id: 'mb-a-7',
    section: 'A',
    question: 'धन विधेयक (Money Bill) की परिभाषा किस अनुच्छेद में दी गई है?',
    answer: 'अनुच्छेद 110 (केवल लोकसभा में ही पेश किया जा सकता है)।',
    tag: 'संसद',
  },
  {
    id: 'mb-a-8',
    section: 'A',
    question: 'भारत के राष्ट्रपति का निर्वाचन किस पद्धति से होता है?',
    answer: 'आनुपातिक प्रतिनिधित्व प्रणाली के अनुसार एकल संक्रमणीय मत पद्धति द्वारा।',
    tag: 'राष्ट्रपति',
  },
  {
    id: 'mb-a-9',
    section: 'A',
    question: 'पंचायती राज व्यवस्था को संवैधानिक दर्जा किस संशोधन से मिला?',
    answer: '73वाँ संविधान संशोधन अधिनियम, 1992 (11वीं अनुसूची)।',
    tag: 'पंचायती राज',
  },
  {
    id: 'mb-a-10',
    section: 'A',
    question: 'वित्त आयोग का गठन किस अनुच्छेद के अंतर्गत किया जाता है?',
    answer: 'अनुच्छेद 280 (प्रत्येक 5 वर्ष में राष्ट्रपति द्वारा)।',
    tag: 'आयोग',
  },
  {
    id: 'mb-a-11',
    section: 'A',
    question: 'सर्वोच्च न्यायालय के न्यायाधीशों की सेवानिवृत्ति आयु कितनी होती है?',
    answer: '65 वर्ष (उच्च न्यायालय के न्यायाधीशों की 62 वर्ष)।',
    tag: 'न्यायपालिका',
  },
  {
    id: 'mb-a-12',
    section: 'A',
    question: 'दल-बदल विरोधी कानून संविधान की किस अनुसूची में वर्णित है?',
    answer: '10वीं अनुसूची (52वाँ संशोधन, 1985)।',
    tag: 'अनुसूचियाँ',
  },

  // B. भूगोल (12)
  {
    id: 'mb-b-1',
    section: 'B',
    question: 'कर्क रेखा भारत के कितने राज्यों से होकर गुजरती है?',
    answer: '8 राज्यों से (गुजरात, राजस्थान, मध्य प्रदेश, छत्तीसगढ़, झारखंड, पश्चिम बंगाल, त्रिपुरा, मिजोरम)।',
    tag: 'भारत का भूगोल',
  },
  {
    id: 'mb-b-2',
    section: 'B',
    question: 'भारत की मानक समय रेखा (82°30′ पूर्व देशांतर) किस शहर के पास से गुजरती है?',
    answer: 'नैनी / मिर्जापुर (प्रयागराज, उत्तर प्रदेश) — GMT से 5 घंटे 30 मिनट आगे।',
    tag: 'मानक समय',
  },
  {
    id: 'mb-b-3',
    section: 'B',
    question: 'भारत की सबसे लंबी नदी कौन-सी है?',
    answer: 'गंगा नदी (लगभग 2,525 किमी)।',
    tag: 'नदियाँ',
  },
  {
    id: 'mb-b-4',
    section: 'B',
    question: 'बिहार में गंगा नदी किस जिले से प्रवेश करती है?',
    answer: 'बक्सर जिले (चौसा) के पास से।',
    tag: 'बिहार भूगोल',
  },
  {
    id: 'mb-b-5',
    section: 'B',
    question: 'दक्षिण भारत की सबसे ऊँची चोटी कौन-सी है?',
    answer: 'अनाइमुडी (2,695 मीटर, केरल की अन्नामलाई पहाड़ियों में)।',
    tag: 'पर्वत',
  },
  {
    id: 'mb-b-6',
    section: 'B',
    question: 'नर्मदा और ताप्ती नदियाँ किस सागर में गिरती हैं?',
    answer: 'अरब सागर में (पश्चिम की ओर बहती हैं और ज्वारनदमुख/एस्चुरी बनाती हैं)।',
    tag: 'नदियाँ',
  },
  {
    id: 'mb-b-7',
    section: 'B',
    question: 'भारत में सबसे अधिक वर्षा कहाँ होती है?',
    answer: 'मासिनराम (मेघालय, खासी पहाड़ियाँ)।',
    tag: 'जलवायु',
  },
  {
    id: 'mb-b-8',
    section: 'B',
    question: 'काली मिट्टी (रेगुर मिट्टी) किस फसल की खेती के लिए सर्वाधिक उपयुक्त है?',
    answer: 'कपास (Cotton)।',
    tag: 'मिट्टी',
  },
  {
    id: 'mb-b-9',
    section: 'B',
    question: 'विश्व की सबसे गहरी झील कौन-सी है?',
    answer: 'बैकाल झील (रूस / साइबेरिया)।',
    tag: 'विश्व भूगोल',
  },
  {
    id: 'mb-b-10',
    section: 'B',
    question: 'पृथ्वी के वायुमंडल की किस परत में ओज़ोन परत पाई जाती है?',
    answer: 'समताप मंडल (Stratosphere)।',
    tag: 'वायुमंडल',
  },
  {
    id: 'mb-b-11',
    section: 'B',
    question: 'स्वेज नहर किन दो सागरों को जोड़ती है?',
    answer: 'भूमध्य सागर और लाल सागर को।',
    tag: 'विश्व भूगोल',
  },
  {
    id: 'mb-b-12',
    section: 'B',
    question: 'पाक जलडमरूमध्य किन दो देशों को अलग करता है?',
    answer: 'भारत और श्रीलंका को।',
    tag: 'सीमाएँ',
  },

  // C. पर्यावरण (12)
  {
    id: 'mb-c-1',
    section: 'C',
    question: 'पारिस्थितिकी तंत्र (Ecosystem) शब्द का प्रयोग सबसे पहले किसने किया था?',
    answer: 'ए. जी. टैन्सले (1935 में)।',
    tag: 'पारिस्थितिकी',
  },
  {
    id: 'mb-c-2',
    section: 'C',
    question: 'विश्व पर्यावरण दिवस प्रतिवर्ष कब मनाया जाता है?',
    answer: '5 जून को (1972 स्टॉकहोम सम्मेलन की स्मृति में)।',
    tag: 'पर्यावरण दिवस',
  },
  {
    id: 'mb-c-3',
    section: 'C',
    question: 'भारत का प्रथम राष्ट्रीय उद्यान कौन-सा है?',
    answer: 'जिम कॉर्बेट राष्ट्रीय उद्यान, उत्तराखंड (स्थापना 1936, पूर्व नाम हेली)।',
    tag: 'राष्ट्रीय उद्यान',
  },
  {
    id: 'mb-c-4',
    section: 'C',
    question: 'बिहार का एकमात्र राष्ट्रीय उद्यान कौन-सा है?',
    answer: 'वाल्मीकि राष्ट्रीय उद्यान (पश्चिम चम्पारण जिला)।',
    tag: 'बिहार पर्यावरण',
  },
  {
    id: 'mb-c-5',
    section: 'C',
    question: 'भारत में प्रोजेक्ट टाइगर (Project Tiger) कब शुरू किया गया था?',
    answer: '1 अप्रैल 1973 को।',
    tag: 'संरक्षण',
  },
  {
    id: 'mb-c-6',
    section: 'C',
    question: 'चिपको आंदोलन किस राज्य से प्रारंभ हुआ और इसके प्रमुख नेता कौन थे?',
    answer: 'उत्तराखंड (तत्कालीन यूपी), प्रमुख नेता सुंदरलाल बहुगुणा व चंडी प्रसाद भट्ट।',
    tag: 'आंदोलन',
  },
  {
    id: 'mb-c-7',
    section: 'C',
    question: 'मॉन्ट्रियल प्रोटोकॉल (1987) का संबंध किससे है?',
    answer: 'ओज़ोन परत के संरक्षण से (CFC जैसी ओज़ोन-क्षयकारी गैसों पर नियंत्रण)।',
    tag: 'अंतर्राष्ट्रीय संधि',
  },
  {
    id: 'mb-c-8',
    section: 'C',
    question: 'आर्द्रभूमि संरक्षण के लिए रामसर सम्मेलन किस वर्ष और कहाँ हुआ था?',
    answer: '2 फरवरी 1971 को ईरान के रामसर शहर में।',
    tag: 'आर्द्रभूमि',
  },
  {
    id: 'mb-c-9',
    section: 'C',
    question: 'ग्रीनहाउस प्रभाव के लिए सर्वाधिक उत्तरदायी प्रमुख गैस कौन-सी है?',
    answer: 'कार्बन डाइऑक्साइड (CO₂) एवं जलवाष्प (साथ में मीथेन, N₂O)।',
    tag: 'जलवायु परिवर्तन',
  },
  {
    id: 'mb-c-10',
    section: 'C',
    question: 'रेड डेटा बुक (Red Data Book) कौन-सी संस्था प्रकाशित करती है?',
    answer: 'IUCN (International Union for Conservation of Nature)।',
    tag: 'जैव विविधता',
  },
  {
    id: 'mb-c-11',
    section: 'C',
    question: 'वायु प्रदूषण का प्राकृतिक सूचक (Indicator) किसे माना जाता है?',
    answer: 'लाइकेन (Lichen — SO₂ के प्रति अत्यंत संवेदनशील)।',
    tag: 'प्रदूषण',
  },
  {
    id: 'mb-c-12',
    section: 'C',
    question: 'खाद्य श्रृंखला में ऊर्जा प्रवाह के "10 प्रतिशत नियम" के प्रतिपादक कौन थे?',
    answer: 'रेमंड लिंडेमैन (1942 में)।',
    tag: 'पारिस्थितिकी',
  },

  // D. विज्ञान (12)
  {
    id: 'mb-d-1',
    section: 'D',
    question: 'प्रकाश वर्ष (Light Year) किस भौतिक राशि का मात्रक है?',
    answer: 'दूरी का मात्रक (प्रकाश द्वारा एक वर्ष में तय की गई दूरी)।',
    tag: 'भौतिक विज्ञान',
  },
  {
    id: 'mb-d-2',
    section: 'D',
    question: 'ध्वनि की चाल किस माध्यम में सर्वाधिक होती है?',
    answer: 'ठोस में (निर्वात में ध्वनि गमन नहीं करती)।',
    tag: 'भौतिक विज्ञान',
  },
  {
    id: 'mb-d-3',
    section: 'D',
    question: 'बल (Force) का SI मात्रक क्या है?',
    answer: 'न्यूटन (N) — F = m × a।',
    tag: 'भौतिक विज्ञान',
  },
  {
    id: 'mb-d-4',
    section: 'D',
    question: 'विद्युत बल्ब का तंतु (फिलामेंट) किस धातु का बना होता है?',
    answer: 'टंगस्टन (उच्च गलनांक लगभग 3,422°C)।',
    tag: 'भौतिक विज्ञान',
  },
  {
    id: 'mb-d-5',
    section: 'D',
    question: 'शुद्ध जल का pH मान कितना होता है?',
    answer: '7 (उदासीन; 7 से कम अम्लीय और 7 से अधिक क्षारीय)।',
    tag: 'रसायन विज्ञान',
  },
  {
    id: 'mb-d-6',
    section: 'D',
    question: 'खाने का सोडा (बेकिंग सोडा) का रासायनिक नाम एवं सूत्र क्या है?',
    answer: 'सोडियम बाइकार्बोनेट (NaHCO₃)।',
    tag: 'रसायन विज्ञान',
  },
  {
    id: 'mb-d-7',
    section: 'D',
    question: 'सबसे हल्की धातु और सबसे भारी प्राकृतिक धातु कौन-सी हैं?',
    answer: 'सबसे हल्की: लिथियम (Li); सबसे भारी: ऑस्मियम (Os)।',
    tag: 'रसायन विज्ञान',
  },
  {
    id: 'mb-d-8',
    section: 'D',
    question: 'शुष्क बर्फ (Dry Ice) किसे कहते हैं?',
    answer: 'ठोस कार्बन डाइऑक्साइड (CO₂) को।',
    tag: 'रसायन विज्ञान',
  },
  {
    id: 'mb-d-9',
    section: 'D',
    question: 'कोशिका का "पावर हाउस" (ऊर्जा गृह) किसे कहा जाता है?',
    answer: 'माइटोकॉन्ड्रिया को (ATP के रूप में ऊर्जा निर्माण)।',
    tag: 'जीव विज्ञान',
  },
  {
    id: 'mb-d-10',
    section: 'D',
    question: 'मनुष्य के शरीर की सबसे बड़ी ग्रंथि कौन-सी है?',
    answer: 'यकृत (Liver)।',
    tag: 'जीव विज्ञान',
  },
  {
    id: 'mb-d-11',
    section: 'D',
    question: 'किस रक्त समूह को "सर्वदाता" (Universal Donor) कहा जाता है?',
    answer: 'O निगेटिव (O⁻), और सर्वग्राही AB पॉज़िटिव (AB⁺)।',
    tag: 'जीव विज्ञान',
  },
  {
    id: 'mb-d-12',
    section: 'D',
    question: 'इंसुलिन हार्मोन की कमी से कौन-सा रोग होता है?',
    answer: 'मधुमेह (Diabetes — यह अग्न्याशय की बीटा कोशिकाओं से स्रावित होता है)।',
    tag: 'जीव विज्ञान',
  },

  // E. विज्ञान एवं प्रौद्योगिकी (12)
  {
    id: 'mb-e-1',
    section: 'E',
    question: 'भारतीय अंतरिक्ष अनुसंधान संगठन (ISRO) की स्थापना कब और मुख्यालय कहाँ है?',
    answer: '15 अगस्त 1969; मुख्यालय: बेंगलुरु (कर्नाटक)।',
    tag: 'अंतरिक्ष',
  },
  {
    id: 'mb-e-2',
    section: 'E',
    question: 'भारत का पहला कृत्रिम उपग्रह कौन-सा था और कब प्रक्षेपित किया गया?',
    answer: 'आर्यभट्ट (19 अप्रैल 1975 को सोवियत संघ के सहयोग से)।',
    tag: 'अंतरिक्ष',
  },
  {
    id: 'mb-e-3',
    section: 'E',
    question: 'चंद्रयान-3 का लैंडर (विक्रम) चंद्रमा के दक्षिणी ध्रुव के पास कब उतरा?',
    answer: '23 अगस्त 2023 (इसी दिन राष्ट्रीय अंतरिक्ष दिवस मनाया जाता है)।',
    tag: 'अंतरिक्ष',
  },
  {
    id: 'mb-e-4',
    section: 'E',
    question: 'आदित्य-L1 मिशन किसके अध्ययन के लिए लॉन्च किया गया है?',
    answer: 'सूर्य के कोरोना और सौर वातावरण के अध्ययन के लिए।',
    tag: 'अंतरिक्ष',
  },
  {
    id: 'mb-e-5',
    section: 'E',
    question: 'भारत के "मिसाइल मैन" किसे कहा जाता है?',
    answer: 'डॉ. ए. पी. जे. अब्दुल कलाम को।',
    tag: 'रक्षा प्रौद्योगिकी',
  },
  {
    id: 'mb-e-6',
    section: 'E',
    question: 'DRDO (रक्षा अनुसंधान एवं विकास संगठन) की स्थापना कब हुई?',
    answer: '1958 में (मुख्यालय: नई दिल्ली)।',
    tag: 'रक्षा प्रौद्योगिकी',
  },
  {
    id: 'mb-e-7',
    section: 'E',
    question: 'भारत का पहला स्वदेशी विमानवाहक पोत कौन-सा है?',
    answer: 'INS विक्रांत।',
    tag: 'रक्षा प्रौद्योगिकी',
  },
  {
    id: 'mb-e-8',
    section: 'E',
    question: 'DNA की द्विकुंडली (Double Helix) संरचना किसने प्रस्तुत की थी?',
    answer: 'जेम्स वाटसन एवं फ्रांसिस क्रिक (1953 में)।',
    tag: 'जैव प्रौद्योगिकी',
  },
  {
    id: 'mb-e-9',
    section: 'E',
    question: 'CRISPR-Cas9 तकनीक का उपयोग किस क्षेत्र में होता है?',
    answer: 'जीन एडिटिंग (आनुवंशिक संरचना में सटीक परिवर्तन)।',
    tag: 'जैव प्रौद्योगिकी',
  },
  {
    id: 'mb-e-10',
    section: 'E',
    question: 'भारत का पहला सुपर कंप्यूटर कौन-सा है?',
    answer: 'परम 8000 (C-DAC पुणे द्वारा 1991 में निर्मित)।',
    tag: 'सूचना प्रौद्योगिकी',
  },
  {
    id: 'mb-e-11',
    section: 'E',
    question: 'भारत में परमाणु ऊर्जा आयोग के प्रथम अध्यक्ष कौन थे?',
    answer: 'डॉ. होमी जहाँगीर भाभा।',
    tag: 'परमाणु ऊर्जा',
  },
  {
    id: 'mb-e-12',
    section: 'E',
    question: 'UPI (Unified Payments Interface) किस संस्था द्वारा विकसित किया गया?',
    answer: 'NPCI (National Payments Corporation of India, 2016 में लॉन्च)।',
    tag: 'डिजिटल इंडिया',
  },

  // F. इतिहास (12)
  {
    id: 'mb-f-1',
    section: 'F',
    question: 'हड़प्पा सभ्यता का प्रसिद्ध स्थल मोहनजोदड़ो किस नदी के किनारे स्थित है?',
    answer: 'सिंधु नदी (वर्तमान में पाकिस्तान के लरकाना जिले में)।',
    tag: 'प्राचीन भारत',
  },
  {
    id: 'mb-f-2',
    section: 'F',
    question: 'गौतम बुद्ध को ज्ञान (बुद्धत्व) की प्राप्ति किस स्थान पर हुई थी?',
    answer: 'बोधगया (बिहार) — निरंजना (फल्गु) नदी के तट पर पीपल वृक्ष के नीचे।',
    tag: 'बौद्ध धर्म',
  },
  {
    id: 'mb-f-3',
    section: 'F',
    question: 'मौर्य साम्राज्य के संस्थापक कौन थे और उनकी राजधानी कहाँ थी?',
    answer: 'चंद्रगुप्त मौर्य (कौटिल्य की सहायता से); राजधानी: पाटलिपुत्र।',
    tag: 'प्राचीन भारत',
  },
  {
    id: 'mb-f-4',
    section: 'F',
    question: 'नालंदा विश्वविद्यालय की स्थापना किस गुप्त शासक ने करवाई थी?',
    answer: 'कुमारगुप्त प्रथम ने (5वीं शताब्दी ई. में)।',
    tag: 'बिहार इतिहास',
  },
  {
    id: 'mb-f-5',
    section: 'F',
    question: 'तराइन का प्रथम और द्वितीय युद्ध कब व किनके बीच हुआ?',
    answer: '1191 व 1192 में पृथ्वीराज चौहान और मुहम्मद गोरी के बीच।',
    tag: 'मध्यकालीन भारत',
  },
  {
    id: 'mb-f-6',
    section: 'F',
    question: 'पानीपत का प्रथम युद्ध कब हुआ और इससे किस साम्राज्य की नींव पड़ी?',
    answer: '21 अप्रैल 1526 (बाबर व इब्राहिम लोदी) — मुगल साम्राज्य की नींव।',
    tag: 'मध्यकालीन भारत',
  },
  {
    id: 'mb-f-7',
    section: 'F',
    question: 'शेरशाह सूरी का मकबरा कहाँ स्थित है?',
    answer: 'सासाराम (रोहतास जिला, बिहार)।',
    tag: 'बिहार इतिहास',
  },
  {
    id: 'mb-f-8',
    section: 'F',
    question: '1857 की क्रांति में बिहार का नेतृत्व किसने किया था?',
    answer: 'बाबू वीर कुँवर सिंह (जगदीशपुर, भोजपुर/आरा)।',
    tag: 'आधुनिक भारत',
  },
  {
    id: 'mb-f-9',
    section: 'F',
    question: 'भारतीय राष्ट्रीय कांग्रेस की स्थापना कब और किसने की थी?',
    answer: '28 दिसम्बर 1885, मुम्बई; संस्थापक: ए. ओ. ह्यूम (प्रथम अध्यक्ष: डब्ल्यू. सी. बनर्जी)।',
    tag: 'आधुनिक भारत',
  },
  {
    id: 'mb-f-10',
    section: 'F',
    question: 'चम्पारण सत्याग्रह किस वर्ष हुआ और इसका मुख्य कारण क्या था?',
    answer: '1917 में — नील की खेती की "तिनकठिया प्रणाली" के विरुद्ध गांधीजी का प्रथम सत्याग्रह।',
    tag: 'बिहार इतिहास',
  },
  {
    id: 'mb-f-11',
    section: 'F',
    question: 'जलियाँवाला बाग हत्याकांड कब हुआ था?',
    answer: '13 अप्रैल 1919 को अमृतसर (पंजाब) में।',
    tag: 'स्वतंत्रता संग्राम',
  },
  {
    id: 'mb-f-12',
    section: 'F',
    question: 'भारत छोड़ो आंदोलन के दौरान महात्मा गांधी ने कौन-सा नारा दिया?',
    answer: '"करो या मरो" (8 अगस्त 1942)।',
    tag: 'स्वतंत्रता संग्राम',
  },

  // G. भारतीय अर्थव्यवस्था (12)
  {
    id: 'mb-g-1',
    section: 'G',
    question: 'भारतीय रिज़र्व बैंक (RBI) की स्थापना कब और राष्ट्रीयकरण कब हुआ?',
    answer: 'स्थापना: 1 अप्रैल 1935; राष्ट्रीयकरण: 1 जनवरी 1949 (मुख्यालय: मुम्बई)।',
    tag: 'बैंकिंग',
  },
  {
    id: 'mb-g-2',
    section: 'G',
    question: 'नीति आयोग (NITI Aayog) का गठन कब हुआ और इसका पदेन अध्यक्ष कौन होता है?',
    answer: '1 जनवरी 2015 को; पदेन अध्यक्ष: भारत के प्रधानमंत्री।',
    tag: 'नियोजन',
  },
  {
    id: 'mb-g-3',
    section: 'G',
    question: 'भारत में वस्तु एवं सेवा कर (GST) कब से लागू किया गया?',
    answer: '1 जुलाई 2017 (101वाँ संविधान संशोधन)।',
    tag: 'कर प्रणाली',
  },
  {
    id: 'mb-g-4',
    section: 'G',
    question: 'भारत की राष्ट्रीय आय का अनुमान किस संस्था द्वारा लगाया जाता है?',
    answer: 'राष्ट्रीय सांख्यिकी कार्यालय (NSO)।',
    tag: 'राष्ट्रीय आय',
  },
  {
    id: 'mb-g-5',
    section: 'G',
    question: 'भारत में हरित क्रांति (Green Revolution) के जनक किसे माना जाता है?',
    answer: 'डॉ. एम. एस. स्वामीनाथन (विश्व में नॉर्मन बोरलॉग)।',
    tag: 'कृषि',
  },
  {
    id: 'mb-g-6',
    section: 'G',
    question: 'रेपो दर (Repo Rate) किसे कहते हैं?',
    answer: 'जिस ब्याज दर पर RBI वाणिज्यिक बैंकों को अल्पकालिक ऋण देता है।',
    tag: 'मौद्रिक नीति',
  },
  {
    id: 'mb-g-7',
    section: 'G',
    question: 'भारत में 14 प्रमुख बैंकों का राष्ट्रीयकरण पहली बार कब किया गया?',
    answer: '19 जुलाई 1969 को।',
    tag: 'बैंकिंग',
  },
  {
    id: 'mb-g-8',
    section: 'G',
    question: 'NABARD (राष्ट्रीय कृषि और ग्रामीण विकास बैंक) की स्थापना कब हुई?',
    answer: '12 जुलाई 1982 को (शिवरामन समिति की सिफारिश पर)।',
    tag: 'ग्रामीण विकास',
  },
  {
    id: 'mb-g-9',
    section: 'G',
    question: 'संविधान के किस अनुच्छेद में "वार्षिक वित्तीय विवरण (बजट)" का उल्लेख है?',
    answer: 'अनुच्छेद 112 (केंद्र) एवं अनुच्छेद 202 (राज्य)।',
    tag: 'बजट',
  },
  {
    id: 'mb-g-10',
    section: 'G',
    question: 'मुद्रास्फीति (Inflation) का अर्थ क्या होता है?',
    answer: 'वस्तुओं व सेवाओं के सामान्य मूल्य स्तर में निरंतर वृद्धि और मुद्रा की क्रय शक्ति में कमी।',
    tag: 'मैक्रो इकोनॉमी',
  },
  {
    id: 'mb-g-11',
    section: 'G',
    question: 'SEBI (भारतीय प्रतिभूति और विनिमय बोर्ड) का मुख्य कार्य क्या है?',
    answer: 'शेयर बाजार और पूँजी बाजार का नियमन तथा निवेशकों के हितों की रक्षा (वैधानिक दर्जा 1992)।',
    tag: 'पूँजी बाजार',
  },
  {
    id: 'mb-g-12',
    section: 'G',
    question: 'मनरेगा (MGNREGA) योजना के तहत ग्रामीण परिवार को कितने दिन का रोजगार मिलता है?',
    answer: 'एक वित्तीय वर्ष में कम से कम 100 दिन का गारंटीकृत अकुशल रोजगार।',
    tag: 'योजनाएँ',
  },
];

const LUCENT_QUESTIONS: GsGkQuestion[] = [
  // A. इतिहास (10)
  {
    id: 'lu-a-1',
    section: 'A',
    question: 'सबसे प्राचीन वेद कौन-सा है?',
    answer: 'ऋग्वेद (कुल 10 मंडल एवं 1,028 सूक्त)।',
  },
  {
    id: 'lu-a-2',
    section: 'A',
    question: 'अर्थशास्त्र नामक ग्रंथ के लेखक कौन थे?',
    answer: 'कौटिल्य (चाणक्य / विष्णुगुप्त)।',
  },
  {
    id: 'lu-a-3',
    section: 'A',
    question: 'अशोक ने कलिंग युद्ध किस वर्ष लड़ा था?',
    answer: '261 ईसा पूर्व (अपने राज्याभिषेक के 8वें वर्ष)।',
  },
  {
    id: 'lu-a-4',
    section: 'A',
    question: 'मेगास्थनीज किसके शासनकाल में भारत आया था और उसकी पुस्तक का नाम क्या था?',
    answer: 'चंद्रगुप्त मौर्य के समय; पुस्तक: "इंडिका"।',
  },
  {
    id: 'lu-a-5',
    section: 'A',
    question: 'दिल्ली सल्तनत की पहली एवं एकमात्र महिला शासिका कौन थीं?',
    answer: 'रज़िया सुल्तान (1236–1240 ई.)।',
  },
  {
    id: 'lu-a-6',
    section: 'A',
    question: 'अकबर ने "दीन-ए-इलाही" धर्म की स्थापना कब की थी?',
    answer: '1582 ई. में।',
  },
  {
    id: 'lu-a-7',
    section: 'A',
    question: 'प्लासी का युद्ध कब हुआ था?',
    answer: '23 जून 1757 को (रॉबर्ट क्लाइव और सिराजुद्दौला के मध्य)।',
  },
  {
    id: 'lu-a-8',
    section: 'A',
    question: 'बक्सर का युद्ध कब और कहाँ हुआ था?',
    answer: '22 अक्टूबर 1764 को बक्सर (बिहार) में।',
  },
  {
    id: 'lu-a-9',
    section: 'A',
    question: 'ब्रह्म समाज और आर्य समाज के संस्थापक क्रमशः कौन थे?',
    answer: 'राजा राममोहन राय (1828) और स्वामी दयानंद सरस्वती (1875)।',
  },
  {
    id: 'lu-a-10',
    section: 'A',
    question: 'भारतीय संविधान सभा की पहली बैठक कब हुई थी?',
    answer: '9 दिसम्बर 1946 (अस्थायी अध्यक्ष: डॉ. सच्चिदानंद सिन्हा, स्थायी: डॉ. राजेंद्र प्रसाद)।',
  },

  // B. भूगोल (10)
  {
    id: 'lu-b-1',
    section: 'B',
    question: 'सौरमंडल का सबसे बड़ा और सबसे छोटा ग्रह कौन-से हैं?',
    answer: 'सबसे बड़ा: बृहस्पति; सबसे छोटा: बुध।',
  },
  {
    id: 'lu-b-2',
    section: 'B',
    question: 'किस ग्रह को "भोर का तारा" और "साँझ का तारा" कहा जाता है?',
    answer: 'शुक्र (Venus — सबसे गर्म ग्रह)।',
  },
  {
    id: 'lu-b-3',
    section: 'B',
    question: 'क्षेत्रफल की दृष्टि से भारत का विश्व में कौन-सा स्थान है?',
    answer: '7वाँ स्थान (कुल क्षेत्रफल लगभग 32,87,263 वर्ग किमी)।',
  },
  {
    id: 'lu-b-4',
    section: 'B',
    question: 'भारत की सबसे लंबी स्थलीय सीमा किस देश के साथ लगती है?',
    answer: 'बांग्लादेश के साथ (लगभग 4,096 किमी)।',
  },
  {
    id: 'lu-b-5',
    section: 'B',
    question: 'विश्व का सबसे ऊँचा जलप्रपात कौन-सा है?',
    answer: 'एंजेल जलप्रपात (वेनेजुएला)।',
  },
  {
    id: 'lu-b-6',
    section: 'B',
    question: 'हीराकुंड बाँध किस नदी और राज्य में स्थित है?',
    answer: 'महानदी पर, ओडिशा राज्य में।',
  },
  {
    id: 'lu-b-7',
    section: 'B',
    question: 'भारत का सबसे बड़ा मीठे पानी का झील कौन-सा है?',
    answer: 'वुलर झील (जम्मू एवं कश्मीर)।',
  },
  {
    id: 'lu-b-8',
    section: 'B',
    question: 'विश्व का सबसे बड़ा मरुस्थल कौन-सा है?',
    answer: 'सहारा मरुस्थल (अफ्रीका महाद्वीप)।',
  },
  {
    id: 'lu-b-9',
    section: 'B',
    question: 'जोजीला दर्रा किस राज्य / केंद्रशासित प्रदेश में स्थित है?',
    answer: 'लद्दाख (श्रीनगर को लेह से जोड़ता है)।',
  },
  {
    id: 'lu-b-10',
    section: 'B',
    question: 'पृथ्वी पर दिन और रात किस गति के कारण होते हैं?',
    answer: 'पृथ्वी की घूर्णन (दैनिक) गति के कारण।',
  },

  // C. भारतीय संविधान व राजव्यवस्था (10)
  {
    id: 'lu-c-1',
    section: 'C',
    question: 'मूल संविधान में कितने अनुच्छेद, भाग और अनुसूचियाँ थीं?',
    answer: '395 अनुच्छेद, 22 भाग और 8 अनुसूचियाँ (वर्तमान में 12 अनुसूचियाँ)।',
  },
  {
    id: 'lu-c-2',
    section: 'C',
    question: 'अनुच्छेद 17 किससे संबंधित है?',
    answer: 'अस्पृश्यता (छुआछूत) का अंत।',
  },
  {
    id: 'lu-c-3',
    section: 'C',
    question: 'राज्यसभा के सदस्यों का कार्यकाल कितने वर्ष का होता है?',
    answer: '6 वर्ष (एक-तिहाई सदस्य प्रत्येक 2 वर्ष में सेवानिवृत्त होते हैं)।',
  },
  {
    id: 'lu-c-4',
    section: 'C',
    question: 'भारत के प्रथम राष्ट्रपति और प्रथम उपराष्ट्रपति कौन थे?',
    answer: 'डॉ. राजेंद्र प्रसाद (राष्ट्रपति) और डॉ. सर्वपल्ली राधाकृष्णन (उपराष्ट्रपति)।',
  },
  {
    id: 'lu-c-5',
    section: 'C',
    question: 'संविधान के किस संशोधन को "लघु संविधान" (Mini Constitution) कहा जाता है?',
    answer: '42वाँ संविधान संशोधन अधिनियम, 1976।',
  },
  {
    id: 'lu-c-6',
    section: 'C',
    question: 'शिक्षा का अधिकार (6–14 वर्ष) किस अनुच्छेद में शामिल है?',
    answer: 'अनुच्छेद 21(क) — 86वाँ संशोधन, 2002।',
  },
  {
    id: 'lu-c-7',
    section: 'C',
    question: 'भारतीय निर्वाचन आयोग की स्थापना कब हुई और किस अनुच्छेद में है?',
    answer: '25 जनवरी 1950; अनुच्छेद 324 (25 जनवरी = राष्ट्रीय मतदाता दिवस)।',
  },
  {
    id: 'lu-c-8',
    section: 'C',
    question: 'लोकसभा का सदस्य बनने की न्यूनतम आयु कितनी है?',
    answer: '25 वर्ष (राज्यसभा हेतु 30 वर्ष, राष्ट्रपति/राज्यपाल हेतु 35 वर्ष)।',
  },
  {
    id: 'lu-c-9',
    section: 'C',
    question: 'महान्यायवादी (Attorney General) की नियुक्ति किस अनुच्छेद के तहत होती है?',
    answer: 'अनुच्छेद 76 (भारत सरकार का प्रथम विधि अधिकारी)।',
  },
  {
    id: 'lu-c-10',
    section: 'C',
    question: 'आपातकाल (राष्ट्रीय आपात) का प्रावधान किस अनुच्छेद में है?',
    answer: 'अनुच्छेद 352 (राष्ट्रपति शासन: 356; वित्तीय आपात: 360)।',
  },

  // D. भारतीय अर्थव्यवस्था (10)
  {
    id: 'lu-d-1',
    section: 'D',
    question: 'भारत में प्रथम पंचवर्षीय योजना (1951–56) किस मॉडल पर आधारित थी?',
    answer: 'हैरोड-डोमर मॉडल (प्राथमिकता: कृषि एवं सिंचाई)।',
  },
  {
    id: 'lu-d-2',
    section: 'D',
    question: 'द्वितीय पंचवर्षीय योजना किस मॉडल पर आधारित थी?',
    answer: 'पी. सी. महालनोबिस मॉडल (प्राथमिकता: भारी उद्योग)।',
  },
  {
    id: 'lu-d-3',
    section: 'D',
    question: 'भारत में श्वेत क्रांति (दूध उत्पादन) के जनक कौन थे?',
    answer: 'डॉ. वर्गीज़ कुरियन (ऑपरेशन फ्लड)।',
  },
  {
    id: 'lu-d-4',
    section: 'D',
    question: 'नई आर्थिक नीति (LPG सुधार) भारत में किस वर्ष लागू की गई?',
    answer: '1991 में (उदारीकरण, निजीकरण, वैश्वीकरण)।',
  },
  {
    id: 'lu-d-5',
    section: 'D',
    question: 'मानव विकास सूचकांक (HDI) कौन-सी संस्था जारी करती है?',
    answer: 'संयुक्त राष्ट्र विकास कार्यक्रम (UNDP)।',
  },
  {
    id: 'lu-d-6',
    section: 'D',
    question: 'बैंकों का बैंक किसे कहा जाता है?',
    answer: 'भारतीय रिज़र्व बैंक (RBI) को।',
  },
  {
    id: 'lu-d-7',
    section: 'D',
    question: 'भारत का सबसे बड़ा सार्वजनिक क्षेत्र का बैंक कौन-सा है?',
    answer: 'भारतीय स्टेट बैंक (SBI, गठन 1 जुलाई 1955)।',
  },
  {
    id: 'lu-d-8',
    section: 'D',
    question: 'मिश्रित अर्थव्यवस्था (Mixed Economy) का क्या अर्थ है?',
    answer: 'सार्वजनिक (सरकारी) और निजी क्षेत्रों का सह-अस्तित्व।',
  },
  {
    id: 'lu-d-9',
    section: 'D',
    question: 'GDP (सकल घरेलू उत्पाद) का पूर्ण रूप क्या है?',
    answer: 'Gross Domestic Product — एक वर्ष में देश की सीमा के भीतर उत्पादित अंतिम वस्तुओं व सेवाओं का मूल्य।',
  },
  {
    id: 'lu-d-10',
    section: 'D',
    question: 'भारतीय मुद्रा रुपया का नया प्रतीक चिह्न (₹) किसने डिज़ाइन किया था?',
    answer: 'डी. उदय कुमार ने (2010 में स्वीकृत)।',
  },

  // E. सामान्य विज्ञान (10)
  {
    id: 'lu-e-1',
    section: 'E',
    question: 'विटामिन C का रासायनिक नाम और कमी से होने वाला रोग क्या है?',
    answer: 'एस्कॉर्बिक अम्ल; कमी से स्कर्वी रोग।',
  },
  {
    id: 'lu-e-2',
    section: 'E',
    question: 'विटामिन A और D की कमी से क्रमशः कौन-से रोग होते हैं?',
    answer: 'विटामिन A: रतौंधी; विटामिन D: रिकेट्स (सूखा रोग)।',
  },
  {
    id: 'lu-e-3',
    section: 'E',
    question: 'मनुष्य के शरीर में कुल कितनी हड्डियाँ होती हैं?',
    answer: 'वयस्क में 206 हड्डियाँ।',
  },
  {
    id: 'lu-e-4',
    section: 'E',
    question: 'जल में घुलनशील विटामिन कौन-से हैं?',
    answer: 'विटामिन B और C (वसा में घुलनशील: A, D, E, K)।',
  },
  {
    id: 'lu-e-5',
    section: 'E',
    question: 'साधारण नमक का रासायनिक नाम एवं सूत्र क्या है?',
    answer: 'सोडियम क्लोराइड (NaCl)।',
  },
  {
    id: 'lu-e-6',
    section: 'E',
    question: 'लाफिंग गैस (हँसाने वाली गैस) का रासायनिक नाम क्या है?',
    answer: 'नाइट्रस ऑक्साइड (N₂O)।',
  },
  {
    id: 'lu-e-7',
    section: 'E',
    question: 'सूर्य से ऊर्जा किस अभिक्रिया द्वारा उत्पन्न होती है?',
    answer: 'नाभिकीय संलयन (Nuclear Fusion)।',
  },
  {
    id: 'lu-e-8',
    section: 'E',
    question: 'विद्युत धारा को मापने का यंत्र कौन-सा है?',
    answer: 'अमीटर (Ammeter — विभवांतर के लिए वोल्टमीटर)।',
  },
  {
    id: 'lu-e-9',
    section: 'E',
    question: 'रक्त का लाल रंग किस वर्णक के कारण होता है?',
    answer: 'हीमोग्लोबिन के कारण (इसमें लोहा / Iron पाया जाता है)।',
  },
  {
    id: 'lu-e-10',
    section: 'E',
    question: 'पृथ्वी के वायुमंडल में सर्वाधिक मात्रा में कौन-सी गैस पाई जाती है?',
    answer: 'नाइट्रोजन (लगभग 78%), ऑक्सीजन (लगभग 21%)।',
  },

  // F. प्रौद्योगिकी एवं कंप्यूटर (10)
  {
    id: 'lu-f-1',
    section: 'F',
    question: 'कंप्यूटर का जनक (Father of Computer) किसे कहा जाता है?',
    answer: 'चार्ल्स बैबेज को।',
  },
  {
    id: 'lu-f-2',
    section: 'F',
    question: 'CPU का पूरा नाम क्या है?',
    answer: 'Central Processing Unit (कंप्यूटर का मस्तिष्क)।',
  },
  {
    id: 'lu-f-3',
    section: 'F',
    question: '1 बाइट (Byte) में कितने बिट्स (Bits) होते हैं?',
    answer: '8 बिट्स (और 1 किलोबाइट = 1,024 बाइट्स)।',
  },
  {
    id: 'lu-f-4',
    section: 'F',
    question: 'RAM और ROM में मुख्य अंतर क्या है?',
    answer: 'RAM अस्थायी (Volatile) मेमोरी है, जबकि ROM स्थायी (Non-Volatile) मेमोरी है।',
  },
  {
    id: 'lu-f-5',
    section: 'F',
    question: 'WWW (World Wide Web) के आविष्कारक कौन थे?',
    answer: 'टिम बर्नर्स-ली (1989 में)।',
  },
  {
    id: 'lu-f-6',
    section: 'F',
    question: 'HTTP और URL का पूर्ण रूप क्या है?',
    answer: 'HTTP: HyperText Transfer Protocol; URL: Uniform Resource Locator।',
  },
  {
    id: 'lu-f-7',
    section: 'F',
    question: 'इंटरनेट पर प्रत्येक डिवाइस की विशिष्ट पहचान संख्या क्या कहलाती है?',
    answer: 'IP Address (Internet Protocol Address)।',
  },
  {
    id: 'lu-f-8',
    section: 'F',
    question: 'Ctrl + C और Ctrl + V शॉर्टकट का उपयोग क्रमशः किसलिए होता है?',
    answer: 'Ctrl + C: Copy (प्रतिलिपि बनाना), Ctrl + V: Paste (चिपकाना)।',
  },
  {
    id: 'lu-f-9',
    section: 'F',
    question: 'PDF का पूर्ण रूप क्या होता है?',
    answer: 'Portable Document Format।',
  },
  {
    id: 'lu-f-10',
    section: 'F',
    question: 'भारत का पहला स्वदेशी GPS आधारित नेविगेशन सिस्टम कौन-सा है?',
    answer: 'NavIC (Navigation with Indian Constellation)।',
  },

  // G. विविध सामान्य ज्ञान (10)
  {
    id: 'lu-g-1',
    section: 'G',
    question: 'भारत का राष्ट्रीय खेल दिवस कब और किसकी जयंती पर मनाया जाता है?',
    answer: '29 अगस्त — हॉकी के जादूगर मेजर ध्यानचंद की जयंती पर।',
  },
  {
    id: 'lu-g-2',
    section: 'G',
    question: 'शिक्षक दिवस (भारत) और अंतर्राष्ट्रीय महिला दिवस कब मनाए जाते हैं?',
    answer: 'शिक्षक दिवस: 5 सितम्बर; अंतर्राष्ट्रीय महिला दिवस: 8 मार्च।',
  },
  {
    id: 'lu-g-3',
    section: 'G',
    question: 'संयुक्त राष्ट्र संघ (UNO) की स्थापना कब और मुख्यालय कहाँ है?',
    answer: '24 अक्टूबर 1945; मुख्यालय: न्यूयॉर्क (USA)।',
  },
  {
    id: 'lu-g-4',
    section: 'G',
    question: 'विश्व स्वास्थ्य संगठन (WHO) का मुख्यालय कहाँ स्थित है?',
    answer: 'जिनेवा (स्विट्जरलैंड)।',
  },
  {
    id: 'lu-g-5',
    section: 'G',
    question: 'भारत का सर्वोच्च नागरिक सम्मान कौन-सा है?',
    answer: 'भारत रत्न (स्थापना 1954)।',
  },
  {
    id: 'lu-g-6',
    section: 'G',
    question: 'साहित्य के क्षेत्र में नोबेल पुरस्कार पाने वाले प्रथम भारतीय कौन थे?',
    answer: 'रवींद्रनाथ टैगोर (1913, "गीतांजलि" के लिए)।',
  },
  {
    id: 'lu-g-7',
    section: 'G',
    question: 'भारत का राष्ट्रीय गीत "वन्दे मातरम्" किस उपन्यास से लिया गया है?',
    answer: '"आनन्दमठ" (रचयिता: बंकिम चंद्र चट्टोपाध्याय)।',
  },
  {
    id: 'lu-g-8',
    section: 'G',
    question: 'बिहार दिवस प्रतिवर्ष कब मनाया जाता है?',
    answer: '22 मार्च को (1912 में बंगाल से अलग होने की स्मृति में)।',
  },
  {
    id: 'lu-g-9',
    section: 'G',
    question: 'भारत का क्षेत्रफल के अनुसार सबसे बड़ा और सबसे छोटा राज्य कौन-से हैं?',
    answer: 'सबसे बड़ा: राजस्थान; सबसे छोटा: गोवा।',
  },
  {
    id: 'lu-g-10',
    section: 'G',
    question: 'ओलंपिक में व्यक्तिगत स्वर्ण पदक जीतने वाले प्रथम भारतीय कौन थे?',
    answer: 'अभिनव बिंद्रा (2008 बीजिंग ओलंपिक, निशानेबाजी)।',
  },
];

export function getSectionsForBook(bookId: GsGkBookId): GsGkSectionMeta[] {
  if (bookId === 'bihar-special') return BIHAR_SPECIAL_SECTIONS;
  if (bookId === 'mahesh-barnwal') return MAHESH_BARNWAL_SECTIONS;
  if (bookId === 'current-affairs') return CURRENT_AFFAIRS_SECTIONS;
  return LUCENT_SECTIONS;
}

const SECTION_ORDER: Record<GsGkSectionCode, number> = {
  A: 1,
  B: 2,
  C: 3,
  D: 4,
  E: 5,
  F: 6,
  G: 7,
  H: 8,
};

function sortBySectionAndId(list: GsGkQuestion[]): GsGkQuestion[] {
  return [...list].sort((x, y) => {
    const secDiff = SECTION_ORDER[x.section] - SECTION_ORDER[y.section];
    if (secDiff !== 0) return secDiff;
    const nx = Number(x.id.split('-').pop()) || 0;
    const ny = Number(y.id.split('-').pop()) || 0;
    return nx - ny;
  });
}

const ALL_MAHESH_BARNWAL_QUESTIONS: GsGkQuestion[] = sortBySectionAndId([
  ...MAHESH_BARNWAL_QUESTIONS,
  ...MB_EXTRA_A,
  ...MB_EXTRA_B,
  ...MB_EXTRA_C,
  ...MB_EXTRA_D,
  ...MB_EXTRA_E,
  ...MB_EXTRA_F,
  ...MB_EXTRA_G,
  ...MB_EXTRA2_A,
  ...MB_EXTRA2_B,
  ...MB_EXTRA2_C,
  ...MB_EXTRA2_D,
  ...MB_EXTRA2_E,
  ...MB_EXTRA2_F,
  ...MB_EXTRA2_G,
  ...buildModernHistoryQuestions('F', 'mb-f', 201),
]);

const ALL_LUCENT_QUESTIONS: GsGkQuestion[] = sortBySectionAndId([
  ...LUCENT_QUESTIONS,
  ...LU_EXTRA_A,
  ...LU_EXTRA_B,
  ...LU_EXTRA_C,
  ...LU_EXTRA_D,
  ...LU_EXTRA_E,
  ...LU_EXTRA_F,
  ...LU_EXTRA_G,
  ...LU_EXTRA2_A,
  ...LU_EXTRA2_B,
  ...LU_EXTRA2_C,
  ...LU_EXTRA2_D,
  ...LU_EXTRA2_E,
  ...LU_EXTRA2_F,
  ...LU_EXTRA2_G,
  ...buildModernHistoryQuestions('A', 'lu-a', 201),
]);

const ALL_CURRENT_AFFAIRS_QUESTIONS: GsGkQuestion[] = sortBySectionAndId([
  ...CA_PART_A,
  ...CA_PART_B,
  ...CA_PART_C,
  ...CA_PART_D,
  ...CA_PART_E,
  ...CA_PART_F,
  ...CA_PART_G,
]);

export function buildBuiltinEdition(
  bookId: GsGkBookId,
  editionYear: number = getAutoPublicationYear()
): GsGkBookEdition {
  const now = new Date();
  const nowIso = now.toISOString();
  if (bookId === 'bihar-special') {
    return {
      bookId: 'bihar-special',
      editionYear,
      updatedAt: nowIso,
      titleHi: `बिहार विशेष (Bihar Special) ${editionYear} — ${BIHAR_SPECIAL_QUESTIONS.length} वन-लाइनर`,
      subtitleHi: `BPSC, TRE, BSSC व बिहार प्रतियोगी परीक्षाओं हेतु ${BIHAR_SPECIAL_QUESTIONS.length} वन-लाइनर प्रश्नोत्तर + नए नियम ऑटो-अपडेट`,
      publisherLabelHi: `नवीनतम बिहार विशेष ${editionYear} संग्रह (${BIHAR_SPECIAL_QUESTIONS.length} प्रश्न)`,
      sections: BIHAR_SPECIAL_SECTIONS,
      questions: BIHAR_SPECIAL_QUESTIONS,
      source: 'builtin',
    };
  }
  if (bookId === 'mahesh-barnwal') {
    const historyCount = ALL_MAHESH_BARNWAL_QUESTIONS.filter((q) => q.section === 'F').length;
    return {
      bookId: 'mahesh-barnwal',
      editionYear,
      updatedAt: nowIso,
      titleHi: `महेश वर्णवाल ${editionYear} — ${ALL_MAHESH_BARNWAL_QUESTIONS.length} वन-लाइनर`,
      subtitleHi: `कुल ${ALL_MAHESH_BARNWAL_QUESTIONS.length} प्रश्न (इतिहास F: ${historyCount} — आधुनिक भारत 1600–1947 वर्षवार 800 सहित • अन्य विषय: 200-200)`,
      publisherLabelHi: `नवीनतम ${editionYear} पाठ्यक्रम आधारित (${ALL_MAHESH_BARNWAL_QUESTIONS.length} प्रश्न)`,
      sections: MAHESH_BARNWAL_SECTIONS,
      questions: ALL_MAHESH_BARNWAL_QUESTIONS,
      source: 'builtin',
    };
  }
  if (bookId === 'current-affairs') {
    const win = getCurrentAffairs18MonthWindow(now);
    const { kept } = filterCurrentAffairsToLast18Months(ALL_CURRENT_AFFAIRS_QUESTIONS, now);
    return {
      bookId: 'current-affairs',
      editionYear,
      updatedAt: nowIso,
      titleHi: `करेंट अफेयर्स (पिछले 18 माह) — ${kept.length} वन-लाइनर`,
      subtitleHi: `अवधि: ${win.rangeLabelHi} • हर नई तारीख पर स्वतः अपडेट (18 माह से पुराना डेटा ऑटो-हटता है)`,
      publisherLabelHi: `रोलिंग 18-माह करेंट अफेयर्स (${win.rangeLabelHi} • ${kept.length} प्रश्न)`,
      sections: CURRENT_AFFAIRS_SECTIONS,
      questions: kept,
      source: 'builtin',
    };
  }
  const historyCount = ALL_LUCENT_QUESTIONS.filter((q) => q.section === 'A').length;
  return {
    bookId: 'lucent',
    editionYear,
    updatedAt: nowIso,
    titleHi: `लुसेंट (LUCENT) ${editionYear} — ${ALL_LUCENT_QUESTIONS.length} वन-लाइनर`,
    subtitleHi: `कुल ${ALL_LUCENT_QUESTIONS.length} प्रश्न (इतिहास A: ${historyCount} — आधुनिक भारत 1600–1947 वर्षवार 800 सहित • अन्य विषय: 200-200)`,
    publisherLabelHi: `नवीनतम ${editionYear} संस्करण आधारित (${ALL_LUCENT_QUESTIONS.length} प्रश्न)`,
    sections: LUCENT_SECTIONS,
    questions: ALL_LUCENT_QUESTIONS,
    source: 'builtin',
  };
}

export const GSGK_STORAGE_KEY = 'umvg_gsgk_latest_edition_v1';
export const GSGK_BOOKMARKS_KEY = 'umvg_gsgk_bookmarks_v1';
export const BIHAR_AUTO_UPDATES_KEY = 'umvg_bihar_special_auto_updates_v1';
export const CURRENT_AFFAIRS_AUTO_UPDATES_KEY = 'umvg_current_affairs_auto_updates_v1';

export interface BiharRuleLiveUpdate {
  id: string;
  title: string;
  source: string;
  publishedAt: string;
  url: string;
}

export interface BiharAutoUpdatesCache {
  lastSyncedAt: string;
  items: BiharRuleLiveUpdate[];
}

export function loadBiharAutoUpdates(): BiharAutoUpdatesCache {
  if (typeof window === 'undefined') return { lastSyncedAt: '', items: [] };
  try {
    const raw = window.localStorage.getItem(BIHAR_AUTO_UPDATES_KEY);
    if (!raw) return { lastSyncedAt: '', items: [] };
    const parsed = JSON.parse(raw) as Partial<BiharAutoUpdatesCache>;
    return {
      lastSyncedAt: typeof parsed.lastSyncedAt === 'string' ? parsed.lastSyncedAt : '',
      items: Array.isArray(parsed.items)
        ? parsed.items.filter(
            (i) => i && typeof i.id === 'string' && typeof i.title === 'string' && typeof i.url === 'string'
          )
        : [],
    };
  } catch {
    return { lastSyncedAt: '', items: [] };
  }
}

export function saveBiharAutoUpdates(cache: BiharAutoUpdatesCache): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(BIHAR_AUTO_UPDATES_KEY, JSON.stringify(cache));
  } catch {
    // ignore storage errors
  }
}

export function formatBiharAutoUpdatesAsQuestions(items: BiharRuleLiveUpdate[]): GsGkQuestion[] {
  return items.slice(0, 20).map((item) => {
    let dateLabel = 'ताज़ा अपडेट';
    if (item.publishedAt) {
      const ms = Date.parse(item.publishedAt);
      if (Number.isFinite(ms)) {
        dateLabel = new Date(ms).toLocaleDateString('hi-IN', {
          day: '2-digit',
          month: 'short',
          year: 'numeric',
        });
      }
    }
    return {
      id: item.id,
      section: 'H',
      question: `नवीनतम बिहार अपडेट (${dateLabel}): ${item.title}`,
      answer: `स्रोत: ${item.source} — आधिकारिक विवरण व नियम देखने के लिए नीचे दिए लिंक पर क्लिक करें।`,
      tag: 'ऑटो-अपडेट',
      sourceUrl: item.url,
      publishedAt: item.publishedAt,
      isAutoUpdate: true,
    };
  });
}

export interface CurrentAffairsAutoUpdatesCache {
  lastSyncedDate: string; // YYYY-MM-DD
  lastSyncedAt: string;
  cutoffDate: string;
  purgedOlderCount: number;
  items: BiharRuleLiveUpdate[];
}

export function loadCurrentAffairsAutoUpdates(now: Date = new Date()): CurrentAffairsAutoUpdatesCache {
  const win = getCurrentAffairs18MonthWindow(now);
  const empty: CurrentAffairsAutoUpdatesCache = {
    lastSyncedDate: '',
    lastSyncedAt: '',
    cutoffDate: win.cutoffDate,
    purgedOlderCount: 0,
    items: [],
  };
  if (typeof window === 'undefined') return empty;
  try {
    const raw = window.localStorage.getItem(CURRENT_AFFAIRS_AUTO_UPDATES_KEY);
    if (!raw) return empty;
    const parsed = JSON.parse(raw) as Partial<CurrentAffairsAutoUpdatesCache>;
    const validItems = Array.isArray(parsed.items)
      ? parsed.items.filter(
          (i) => i && typeof i.id === 'string' && typeof i.title === 'string' && typeof i.url === 'string'
        )
      : [];
    const freshItems: BiharRuleLiveUpdate[] = [];
    let newlyPurged = 0;
    for (const item of validItems) {
      if (isWithinLast18Months(item.publishedAt, now)) {
        freshItems.push(item);
      } else {
        newlyPurged += 1;
      }
    }
    const nextCache: CurrentAffairsAutoUpdatesCache = {
      lastSyncedDate: typeof parsed.lastSyncedDate === 'string' ? parsed.lastSyncedDate : '',
      lastSyncedAt: typeof parsed.lastSyncedAt === 'string' ? parsed.lastSyncedAt : '',
      cutoffDate: win.cutoffDate,
      purgedOlderCount: (typeof parsed.purgedOlderCount === 'number' ? parsed.purgedOlderCount : 0) + newlyPurged,
      items: freshItems,
    };
    if (newlyPurged > 0) {
      window.localStorage.setItem(CURRENT_AFFAIRS_AUTO_UPDATES_KEY, JSON.stringify(nextCache));
    }
    return nextCache;
  } catch {
    return empty;
  }
}

export function saveCurrentAffairsAutoUpdates(cache: CurrentAffairsAutoUpdatesCache): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(CURRENT_AFFAIRS_AUTO_UPDATES_KEY, JSON.stringify(cache));
  } catch {
    // ignore storage errors
  }
}

export function formatCurrentAffairsLiveAsQuestions(
  items: BiharRuleLiveUpdate[],
  now: Date = new Date()
): GsGkQuestion[] {
  return items
    .filter((item) => isWithinLast18Months(item.publishedAt, now))
    .slice(0, 40)
    .map((item) => {
      let dateLabel = 'ताज़ा अपडेट';
      if (item.publishedAt) {
        const ms = Date.parse(item.publishedAt);
        if (Number.isFinite(ms)) {
          dateLabel = new Date(ms).toLocaleDateString('hi-IN', {
            day: '2-digit',
            month: 'short',
            year: 'numeric',
          });
        }
      }
      return {
        id: item.id,
        section: 'H',
        question: `करेंट अफेयर्स अपडेट (${dateLabel}): ${item.title}`,
        answer: `स्रोत: ${item.source} — पूरा समाचार व परीक्षा-उपयोगी तथ्य देखने हेतु नीचे दिए लिंक पर क्लिक करें।`,
        tag: 'दैनिक अपडेट',
        sourceUrl: item.url,
        publishedAt: item.publishedAt,
        isAutoUpdate: true,
      };
    });
}

/**
 * Loads the latest GS/GK editions and AUTOMATICALLY:
 * - Upgrades to the newest calendar publication year when rolled over
 * - Refreshes built-in editions whenever question banks expand (e.g., 300 -> 400)
 * - Purges any older edition years so only the single latest edition remains
 */
export function loadAndAutoPruneGsGkStore(): GsGkStoreSnapshot {
  const targetYear = getAutoPublicationYear();
  const today = new Date().toISOString().slice(0, 10);

  const freshSnapshot: GsGkStoreSnapshot = {
    activeYear: targetYear,
    lastCheckedDate: today,
    purgedEditionYears: [],
    books: {
      'bihar-special': buildBuiltinEdition('bihar-special', targetYear),
      'mahesh-barnwal': buildBuiltinEdition('mahesh-barnwal', targetYear),
      lucent: buildBuiltinEdition('lucent', targetYear),
      'current-affairs': buildBuiltinEdition('current-affairs', targetYear),
    },
  };

  if (typeof window === 'undefined') return freshSnapshot;

  try {
    // Purge any legacy versioned edition keys automatically
    for (let i = window.localStorage.length - 1; i >= 0; i--) {
      const k = window.localStorage.key(i);
      if (k && k.startsWith('umvg_gsgk_edition_') && k !== GSGK_STORAGE_KEY) {
        window.localStorage.removeItem(k);
      }
    }

    const raw = window.localStorage.getItem(GSGK_STORAGE_KEY);
    if (!raw) {
      window.localStorage.setItem(GSGK_STORAGE_KEY, JSON.stringify(freshSnapshot));
      return freshSnapshot;
    }

    const parsed = JSON.parse(raw) as Partial<GsGkStoreSnapshot>;
    const purged = new Set<number>(
      Array.isArray(parsed.purgedEditionYears) ? parsed.purgedEditionYears : []
    );

    const resolveBook = (bookId: GsGkBookId): GsGkBookEdition => {
      const saved = parsed.books?.[bookId];
      const latestBuiltin = buildBuiltinEdition(bookId, targetYear);
      if (!saved || typeof saved.editionYear !== 'number' || !Array.isArray(saved.questions)) {
        return latestBuiltin;
      }
      // If saved edition is older than the current auto publication year -> purge old & auto-upgrade!
      if (saved.editionYear < targetYear) {
        purged.add(saved.editionYear);
        return latestBuiltin;
      }
      // If this is a built-in book whose official built-in bank expanded (e.g. 300 -> 400) -> refresh!
      if (
        saved.source === 'builtin' &&
        (bookId === 'current-affairs' || saved.questions.length !== latestBuiltin.questions.length)
      ) {
        return latestBuiltin;
      }
      // For admin-uploaded current-affairs, automatically purge anything older than 18 months
      if (bookId === 'current-affairs') {
        const { kept } = filterCurrentAffairsToLast18Months(saved.questions);
        const win = getCurrentAffairs18MonthWindow();
        return {
          ...saved,
          subtitleHi: `अवधि: ${win.rangeLabelHi} • हर नई तारीख पर स्वतः अपडेट (18 माह से पुराना डेटा ऑटो-हटता है)`,
          sections: getSectionsForBook(bookId),
          questions: kept,
        };
      }
      // Keep newer/current admin-published edition intact with latest section labels
      return {
        ...saved,
        sections: getSectionsForBook(bookId),
      };
    };

    const bsBook = resolveBook('bihar-special');
    const mbBook = resolveBook('mahesh-barnwal');
    const luBook = resolveBook('lucent');
    const caBook = resolveBook('current-affairs');
    const highestYear = Math.max(
      targetYear,
      bsBook.editionYear,
      mbBook.editionYear,
      luBook.editionYear,
      caBook.editionYear
    );

    const nextSnapshot: GsGkStoreSnapshot = {
      activeYear: highestYear,
      lastCheckedDate: today,
      purgedEditionYears: Array.from(purged).filter((y) => y < highestYear).sort((a, b) => a - b),
      books: {
        'bihar-special': bsBook,
        'mahesh-barnwal': mbBook,
        lucent: luBook,
        'current-affairs': caBook,
      },
    };

    window.localStorage.setItem(GSGK_STORAGE_KEY, JSON.stringify(nextSnapshot));
    return nextSnapshot;
  } catch {
    return freshSnapshot;
  }
}

export function saveGsGkStoreSnapshot(snapshot: GsGkStoreSnapshot): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(GSGK_STORAGE_KEY, JSON.stringify(snapshot));
  } catch {
    // ignore storage quota errors
  }
}

export function publishNewGsGkEdition(
  current: GsGkStoreSnapshot,
  bookId: GsGkBookId,
  newYear: number,
  questions: GsGkQuestion[]
): GsGkStoreSnapshot {
  const previousBook = current.books[bookId];
  const purged = new Set<number>(current.purgedEditionYears);
  if (previousBook.editionYear < newYear) {
    purged.add(previousBook.editionYear);
  }
  const base = buildBuiltinEdition(bookId, newYear);
  const updatedBook: GsGkBookEdition = {
    ...base,
    editionYear: newYear,
    updatedAt: new Date().toISOString(),
    questions,
    source: 'admin-upload',
  };
  const nextBooks: Record<GsGkBookId, GsGkBookEdition> = {
    ...current.books,
    [bookId]: updatedBook,
  };
  const nextActiveYear = Math.max(
    current.activeYear,
    nextBooks['bihar-special'].editionYear,
    nextBooks['mahesh-barnwal'].editionYear,
    nextBooks.lucent.editionYear,
    nextBooks['current-affairs'].editionYear
  );
  const next: GsGkStoreSnapshot = {
    activeYear: nextActiveYear,
    lastCheckedDate: new Date().toISOString().slice(0, 10),
    purgedEditionYears: Array.from(purged).filter((y) => y < nextActiveYear).sort((a, b) => a - b),
    books: nextBooks,
  };
  saveGsGkStoreSnapshot(next);
  return next;
}

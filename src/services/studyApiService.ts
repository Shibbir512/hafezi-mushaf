import { getStudyCache, putStudyCache } from '../db/mushafDb';

const FAWAZ_JSDELIVR = 'https://cdn.jsdelivr.net/gh/fawazahmed0/quran-api@1/editions';
const FAWAZ_RAW = 'https://raw.githubusercontent.com/fawazahmed0/quran-api/1/editions';

const SPA5K_JSDELIVR = 'https://cdn.jsdelivr.net/gh/spa5k/tafsir_api@main/tafsir';
const SPA5K_RAW = 'https://raw.githubusercontent.com/spa5k/tafsir_api/main/tafsir';

const QURANPEDIA_API = 'https://api.quranpedia.net';

// Exact verified slugs from fawazahmed0/quran-api `editions.min.json`
export type BnTranslationEdition = 'ben-muhiuddinkhan' | 'ben-zohurulhoque';

export interface TranslationEditionConfig {
  id: BnTranslationEdition;
  shortBn: string;
  authorBn: string;
  sourceName: string;
}

export const BN_TRANSLATION_EDITIONS: readonly TranslationEditionConfig[] = [
  {
    id: 'ben-muhiuddinkhan',
    shortBn: 'মুহিউদ্দীন খান',
    authorBn: 'মাওলানা মুহিউদ্দীন খান',
    sourceName: 'fawazahmed0/quran-api',
  },
  {
    id: 'ben-zohurulhoque',
    shortBn: 'ড. জহুরুল হক',
    authorBn: 'ড. জহুরুল হক',
    sourceName: 'fawazahmed0/quran-api',
  },
];

// Exact verified slugs from spa5k/tafsir_api `editions.json`
// (Note upstream spellings: `bn-tafseer-ibn-e-kaseer` & `bn-tafisr-fathul-majid`)
export type TafsirSlug =
  | 'bn-tafseer-ibn-e-kaseer'
  | 'bn-tafisr-fathul-majid'
  | 'bn-tafsir-ahsanul-bayaan'
  | 'ar-tafsir-al-jalalayn'
  | 'ar-tafsir-ibn-kathir';

export interface TafsirEditionConfig {
  slug: TafsirSlug;
  shortLabel: string;
  fullLabel: string;
  authorLabel: string;
  language: 'bn' | 'ar';
  sourceName: string;
}

export const TAFSIR_EDITIONS: readonly TafsirEditionConfig[] = [
  {
    slug: 'bn-tafseer-ibn-e-kaseer',
    shortLabel: 'ইবনে কাসীর',
    fullLabel: 'তাফসিরে ইবনে কাসীর (বাংলা)',
    authorLabel: 'হাফিয ইবনে কাসীর (তাওহীদ পাবলিকেশন)',
    language: 'bn',
    sourceName: 'spa5k/tafsir_api',
  },
  {
    slug: 'bn-tafisr-fathul-majid',
    shortLabel: 'ফাতহুল মাজীদ',
    fullLabel: 'তাফসিরে ফাতহুল মাজীদ (বাংলা)',
    authorLabel: 'আবদুর রহমান ইবনে হাসান',
    language: 'bn',
    sourceName: 'spa5k/tafsir_api',
  },
  {
    slug: 'bn-tafsir-ahsanul-bayaan',
    shortLabel: 'আহসানুল বায়ান',
    fullLabel: 'তাফসিরে আহসানুল বায়ান (বাংলা)',
    authorLabel: 'বায়ান ফাউন্ডেশন',
    language: 'bn',
    sourceName: 'spa5k/tafsir_api',
  },
  {
    slug: 'ar-tafsir-al-jalalayn',
    shortLabel: 'الجلالين',
    fullLabel: 'تفسير الجلالين',
    authorLabel: 'المحلي والسيوطي',
    language: 'ar',
    sourceName: 'spa5k/tafsir_api',
  },
  {
    slug: 'ar-tafsir-ibn-kathir',
    shortLabel: 'ابن كثير',
    fullLabel: 'تفسير ابن كثير',
    authorLabel: 'الحافظ ابن كثير',
    language: 'ar',
    sourceName: 'spa5k/tafsir_api',
  },
];

export type StudyTabId = 'translation' | 'tafsir' | 'words' | 'irab' | 'qiraat-waqf';

export interface StudyFetchResult<T> {
  data: T;
  fromCache: boolean;
  fetchedAt: number;
}

export class StudyOfflineError extends Error {
  constructor(message = 'অফলাইন — প্রথমবার লোড করতে ইন্টারনেট সংযোগ প্রয়োজন') {
    super(message);
    this.name = 'StudyOfflineError';
  }
}

export interface HybridTranslationData {
  surah: number;
  ayah: number;
  edition: BnTranslationEdition;
  text: string;
  sourceUrl: string;
}

export interface HybridTafsirData {
  surah: number;
  ayah: number;
  slug: TafsirSlug;
  text: string;
  sourceUrl: string;
}

export interface StudyWordSegment {
  text: string;
  role: string;
  partOfSpeech: string;
  partOfSpeechAr: string;
  descriptionAr: string;
  features: Record<string, string | number | boolean | undefined>;
}

export interface StudyWordEntry {
  position: number;
  text: string;
  translationEn: string;
  transliteration: string;
  root: string | null;
  lemma: string | null;
  segments: StudyWordSegment[];
}

export interface StudyGharibWord {
  text: string;
  meaning: string;
}

export interface StudyGharibBook {
  bookId: number;
  nameAr: string;
  authorAr: string;
  words: StudyGharibWord[];
}

export interface WordDetailsData {
  key: string;
  words: StudyWordEntry[];
  gharibBooks: StudyGharibBook[];
}

export interface StudySyntaxToken {
  token: number;
  text: string;
  partOfSpeechAr: string;
  relationAr: string | null;
  headKey: string | null;
  headPosition: number | null;
  phrase: string | null;
}

export interface StudySyntaxWord {
  position: number;
  text: string;
  tokens: StudySyntaxToken[];
}

export interface StudyProseIrab {
  bookId: number;
  nameAr: string;
  authorAr: string;
  text: string;
  url?: string;
}

export interface IrabAndSarfData {
  key: string;
  syntaxClauses: StudySyntaxWord[][];
  words: StudyWordEntry[];
  proseIrab: StudyProseIrab | null;
}

export interface StudyQiraatRiwayah {
  riwayah: string;
  nameEn: string;
  nameAr: string;
}

export interface StudyQiraatReading {
  text: string;
  riwayahs: StudyQiraatRiwayah[];
}

export interface StudyQiraatEntry {
  word: string;
  readings: StudyQiraatReading[];
}

export interface IndopakWaqfSignInfo {
  codePoint: string;
  glyph: string;
  nameAr: string;
  nameBn: string;
  rulingBn: string;
  count: number;
  sampleWords: string[];
}

export interface NumberingSystemEntry {
  system: string;
  nameAr: string;
  numbers: number[];
  mergedWithPrevious: boolean;
  mergedWithNext: boolean;
}

export interface StudyReflectionEntry {
  id: number;
  text: string;
  authorAr: string;
  sourceNameAr?: string;
  url?: string;
}

export interface StudyWaqfBookRef {
  id: number;
  nameAr: string;
  authorAr: string;
  url?: string;
}

export interface QiraatAndWaqfData {
  key: string;
  qiraatEntries: StudyQiraatEntry[];
  waqfSigns: IndopakWaqfSignInfo[];
  hasNumberingDifferences: boolean;
  numberingSystems: NumberingSystemEntry[];
  reflections: StudyReflectionEntry[];
  waqfBooks: StudyWaqfBookRef[];
}

/**
 * Normalize Arabic text solely for matching tapped Indo-Pak tokens against Uthmani/API words.
 * Never mutates displayed Arabic text.
 */
export function normalizeArabicForMatch(input: string): string {
  return input
    .replace(/[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g, '')
    .replace(/[إأآٱٲٳ]/g, 'ا')
    .replace(/ى|ی/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/ک/g, 'ك')
    .replace(/[^\u0621-\u064A]/g, '')
    .trim();
}

const INDOPAK_WAQF_SIGN_DEFS: ReadonlyArray<{
  char: string;
  codePoint: string;
  nameAr: string;
  nameBn: string;
  rulingBn: string;
}> = [
  {
    char: '\u06D8',
    codePoint: 'U+06D8',
    nameAr: 'وقف لازم (مـ)',
    nameBn: 'ওয়াকফে লাযিম (মীম)',
    rulingBn: 'এখানে থামা আবশ্যক; না থামলে অর্থ বদলে যাওয়ার আশঙ্কা থাকে।',
  },
  {
    char: '\u0615',
    codePoint: 'U+0615',
    nameAr: 'وقف مطلق (ط)',
    nameBn: 'ওয়াকফে মুতলাক (ত্বা)',
    rulingBn: 'এখানে অর্থ পূর্ণ হয়েছে; থামা উত্তম ও নিরাপদ।',
  },
  {
    char: '\u06DA',
    codePoint: 'U+06DA',
    nameAr: 'وقف جائز (ج)',
    nameBn: 'ওয়াকফে জায়িয (জীম)',
    rulingBn: 'থামা ও মিলিয়ে পড়া—উভয়ই জায়েয; তবে থামা কিছুটা উত্তম।',
  },
  {
    char: '\u0617',
    codePoint: 'U+0617',
    nameAr: 'وقف مجوّز (ز)',
    nameBn: 'ওয়াকফে মুজাওয়াজ (যা)',
    rulingBn: 'থামা বৈধ, তবে না থেমে মিলিয়ে পড়া উত্তম।',
  },
  {
    char: '\u06D6',
    codePoint: 'U+06D6',
    nameAr: 'الوصل أولى (صلے)',
    nameBn: 'আল-ওয়াসল আওলা (সিলি)',
    rulingBn: 'মিলিয়ে পড়া উত্তম; প্রয়োজন হলে থামা যাবে।',
  },
  {
    char: '\u06D7',
    codePoint: 'U+06D7',
    nameAr: 'الوقف أولى (قلے)',
    nameBn: 'আল-ওয়াকফ আওলা (ক্বিলি)',
    rulingBn: 'থামা উত্তম; তবে মিলিয়ে পড়াও বৈধ।',
  },
  {
    char: '\u06D9',
    codePoint: 'U+06D9',
    nameAr: 'لا تقف (لا)',
    nameBn: 'লা তাক্বিফ (লা)',
    rulingBn: 'এখানে থামবেন না; থামলে পূর্বের শব্দের সাথে পুনরায় শুরু করতে হবে।',
  },
  {
    char: '\u06DB',
    codePoint: 'U+06DB',
    nameAr: 'وقف معانقة (؞)',
    nameBn: 'ওয়াকফে মুআনাকাহ (তিন নুকতা)',
    rulingBn: 'দুটি চিহ্নের যেকোনো একটিতে থামুন; দুটোতেই থামবেন না।',
  },
  {
    char: '\u06DC',
    codePoint: 'U+06DC',
    nameAr: 'سكتة (س)',
    nameBn: 'সাকতাহ (সীন)',
    rulingBn: 'শ্বাস না ছেড়ে সামান্য বিরতি দিয়ে পরবর্তী শব্দ পড়ুন।',
  },
];

export function detectIndopakWaqfSigns(indopakWords: string[]): IndopakWaqfSignInfo[] {
  const results: IndopakWaqfSignInfo[] = [];
  for (const def of INDOPAK_WAQF_SIGN_DEFS) {
    let count = 0;
    const sampleWords: string[] = [];
    for (const word of indopakWords) {
      if (word.includes(def.char)) {
        count += 1;
        if (sampleWords.length < 3 && !sampleWords.includes(word)) {
          sampleWords.push(word);
        }
      }
    }
    if (count > 0) {
      results.push({
        codePoint: def.codePoint,
        glyph: def.char,
        nameAr: def.nameAr,
        nameBn: def.nameBn,
        rulingBn: def.rulingBn,
        count,
        sampleWords,
      });
    }
  }
  return results;
}

const inFlightRequests = new Map<string, Promise<StudyFetchResult<unknown>>>();

async function fetchJson<T>(url: string): Promise<T> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    throw new StudyOfflineError();
  }
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`HTTP ${response.status} for ${url}`);
  }
  return (await response.json()) as T;
}

async function fetchWithFallback<T>(
  primaryUrl: string,
  fallbackUrl: string,
): Promise<{ json: T; usedUrl: string }> {
  try {
    const json = await fetchJson<T>(primaryUrl);
    return { json, usedUrl: primaryUrl };
  } catch (err) {
    if (err instanceof StudyOfflineError) throw err;
    const json = await fetchJson<T>(fallbackUrl);
    return { json, usedUrl: fallbackUrl };
  }
}

async function cachedFetch<T>(
  cacheKey: string,
  loader: () => Promise<T>,
): Promise<StudyFetchResult<T>> {
  try {
    const cached = await getStudyCache<T>(cacheKey);
    if (cached) {
      return {
        data: cached.data,
        fromCache: true,
        fetchedAt: cached.fetchedAt,
      };
    }
  } catch {
    // Proceed to network if IndexedDB cache read fails.
  }

  const existing = inFlightRequests.get(cacheKey);
  if (existing) {
    return existing as Promise<StudyFetchResult<T>>;
  }

  const promise = (async (): Promise<StudyFetchResult<T>> => {
    try {
      const data = await loader();
      const fetchedAt = Date.now();
      await putStudyCache(cacheKey, data).catch(() => {});
      return { data, fromCache: false, fetchedAt };
    } catch (error) {
      if (error instanceof StudyOfflineError) {
        throw error;
      }
      if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        throw new StudyOfflineError();
      }
      if (error instanceof TypeError) {
        throw new StudyOfflineError(
          'অফলাইন — প্রথমবার লোড করতে ইন্টারনেট সংযোগ প্রয়োজন',
        );
      }
      throw error;
    } finally {
      inFlightRequests.delete(cacheKey);
    }
  })();

  inFlightRequests.set(cacheKey, promise as Promise<StudyFetchResult<unknown>>);
  return promise;
}

function cleanFormattedText(raw: string): string {
  return raw
    .replace(/\r\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/**
 * A. Bengali Translations — `fawazahmed0/quran-api` (jsDelivr CDN -> GitHub raw fallback)
 * Cache key: `surah:ayah:fawaz:edition`
 */
export function fetchHybridTranslation(
  surah: number,
  ayah: number,
  edition: BnTranslationEdition,
): Promise<StudyFetchResult<HybridTranslationData>> {
  const cacheKey = `${surah}:${ayah}:fawaz:${edition}`;

  return cachedFetch(cacheKey, async () => {
    const primary = `${FAWAZ_JSDELIVR}/${edition}/${surah}/${ayah}.json`;
    const fallback = `${FAWAZ_RAW}/${edition}/${surah}/${ayah}.json`;
    const { json, usedUrl } = await fetchWithFallback<{
      chapter?: number;
      verse?: number;
      text?: string;
    }>(primary, fallback);

    return {
      surah: json.chapter ?? surah,
      ayah: json.verse ?? ayah,
      edition,
      text: cleanFormattedText(json.text ?? ''),
      sourceUrl: usedUrl,
    };
  });
}

/**
 * B. Bengali & Arabic Tafsirs — `spa5k/tafsir_api` (jsDelivr CDN -> GitHub raw fallback)
 * Cache key: `surah:ayah:spa5k:slug`
 */
export function fetchHybridTafsir(
  surah: number,
  ayah: number,
  slug: TafsirSlug,
): Promise<StudyFetchResult<HybridTafsirData>> {
  const cacheKey = `${surah}:${ayah}:spa5k:${slug}`;

  return cachedFetch(cacheKey, async () => {
    const primary = `${SPA5K_JSDELIVR}/${slug}/${surah}/${ayah}.json`;
    const fallback = `${SPA5K_RAW}/${slug}/${surah}/${ayah}.json`;
    const { json, usedUrl } = await fetchWithFallback<{
      ayah?: number;
      surah?: number;
      text?: string;
    }>(primary, fallback);

    return {
      surah: json.surah ?? surah,
      ayah: json.ayah ?? ayah,
      slug,
      text: cleanFormattedText(json.text ?? ''),
      sourceUrl: usedUrl,
    };
  });
}

interface RawWordItem {
  position: number;
  text: string;
  translation_en?: string;
  transliteration?: string;
  root?: string | null;
  lemma?: string | null;
  segments?: Array<{
    text: string;
    role?: string;
    part_of_speech?: string;
    part_of_speech_ar?: string;
    description_ar?: string;
    features?: Record<string, string | number | boolean | undefined>;
  }>;
}

/**
 * C1. Word-by-Word & Gharib al-Quran — `api.quranpedia.net` v2
 * Cache key: `surah:ayah:quranpedia:words`
 */
export function fetchWordDetails(
  surah: number,
  ayah: number,
): Promise<StudyFetchResult<WordDetailsData>> {
  const key = `${surah}:${ayah}`;
  const cacheKey = `${key}:quranpedia:words`;

  return cachedFetch(cacheKey, async () => {
    const [wordsJson, meaningsJson] = await Promise.all([
      fetchJson<{ data?: RawWordItem[] }>(`${QURANPEDIA_API}/v2/ayahs/${key}/words`),
      fetchJson<{
        data?: Array<{
          book?: { id?: number; name_ar?: string; author_ar?: string };
          words?: Array<{ text?: string; meaning?: string }>;
        }>;
      }>(`${QURANPEDIA_API}/v2/ayahs/${key}/word-meanings`).catch(() => ({ data: [] })),
    ]);

    const words: StudyWordEntry[] = (wordsJson.data ?? []).map((w) => ({
      position: w.position,
      text: w.text,
      translationEn: w.translation_en ?? '',
      transliteration: w.transliteration ?? '',
      root: w.root ?? null,
      lemma: w.lemma ?? null,
      segments: (w.segments ?? []).map((seg) => ({
        text: seg.text,
        role: seg.role ?? '',
        partOfSpeech: seg.part_of_speech ?? '',
        partOfSpeechAr: seg.part_of_speech_ar ?? '',
        descriptionAr: seg.description_ar ?? '',
        features: seg.features ?? {},
      })),
    }));

    const gharibBooks: StudyGharibBook[] = (meaningsJson.data ?? [])
      .map((entry) => ({
        bookId: entry.book?.id ?? 0,
        nameAr: entry.book?.name_ar ?? 'غريب القرآن',
        authorAr: entry.book?.author_ar ?? '',
        words: (entry.words ?? [])
          .filter((w) => Boolean(w.text && w.meaning))
          .map((w) => ({
            text: (w.text ?? '').trim(),
            meaning: (w.meaning ?? '').trim(),
          })),
      }))
      .filter((b) => b.words.length > 0);

    return { key, words, gharibBooks };
  });
}

/**
 * C2. I'rab & Sarf — `api.quranpedia.net` v2
 * Cache key: `surah:ayah:quranpedia:irab`
 */
export function fetchIrabAndSarf(
  surah: number,
  ayah: number,
): Promise<StudyFetchResult<IrabAndSarfData>> {
  const key = `${surah}:${ayah}`;
  const cacheKey = `${key}:quranpedia:irab`;

  return cachedFetch(cacheKey, async () => {
    const [syntaxJson, wordsResult, proseJson] = await Promise.all([
      fetchJson<{
        data?: Array<{
          words?: Array<{
            position: number;
            text: string;
            tokens?: Array<{
              token: number;
              text: string;
              part_of_speech_ar?: string | null;
              relation_ar?: string | null;
              head?: { key?: string; position?: number } | null;
              phrase?: string | null;
            }>;
          }>;
        }>;
      }>(`${QURANPEDIA_API}/v2/ayahs/${key}/syntax`).catch(() => ({ data: [] })),
      fetchWordDetails(surah, ayah).catch(() => null),
      fetchJson<{
        data?: Array<{ text?: string; url?: string }>;
        meta?: { book?: { id?: number; name_ar?: string; author_ar?: string } };
      }>(`${QURANPEDIA_API}/v2/ayahs/${key}/books/318`).catch(() => ({
        data: [] as Array<{ text?: string; url?: string }>,
        meta: undefined,
      })),
    ]);

    const syntaxClauses: StudySyntaxWord[][] = (syntaxJson.data ?? []).map((clause) =>
      (clause.words ?? []).map((w) => ({
        position: w.position,
        text: w.text,
        tokens: (w.tokens ?? []).map((t) => ({
          token: t.token,
          text: t.text,
          partOfSpeechAr: t.part_of_speech_ar ?? '',
          relationAr: t.relation_ar ?? null,
          headKey: t.head?.key ?? null,
          headPosition: t.head?.position ?? null,
          phrase: t.phrase ?? null,
        })),
      })),
    );

    const proseItem = proseJson.data?.[0];
    const proseIrab: StudyProseIrab | null =
      proseItem?.text && proseItem.text.trim().length > 0
        ? {
            bookId: proseJson.meta?.book?.id ?? 318,
            nameAr: proseJson.meta?.book?.name_ar ?? 'إعراب القرآن',
            authorAr: proseJson.meta?.book?.author_ar ?? 'ابن النحاس',
            text: cleanFormattedText(proseItem.text),
            url: proseItem.url,
          }
        : null;

    return {
      key,
      syntaxClauses,
      words: wordsResult?.data.words ?? [],
      proseIrab,
    };
  });
}

/**
 * C3. Ten Qira'at & Waqf-Ibtida — `api.quranpedia.net` v2 + local Indo-Pak Waqf detector
 * Cache key: `surah:ayah:quranpedia:qiraat-waqf`
 */
export function fetchQiraatAndWaqf(
  surah: number,
  ayah: number,
  indopakWords: string[],
): Promise<StudyFetchResult<QiraatAndWaqfData>> {
  const key = `${surah}:${ayah}`;
  const cacheKey = `${key}:quranpedia:qiraat-waqf`;

  return cachedFetch(cacheKey, async () => {
    const [qiraatJson, numberingJson, reflectionsJson, booksJson] = await Promise.all([
      fetchJson<{
        data?: Array<{
          word?: string;
          readings?: Array<{
            text?: string;
            riwayahs?: Array<{
              riwayah?: string;
              name_en?: string;
              name_ar?: string;
            }>;
          }>;
        }>;
      }>(`${QURANPEDIA_API}/v2/ayahs/${key}/qiraahs`).catch(() => ({ data: [] })),
      fetchJson<{
        data?: {
          has_differences?: boolean;
          systems?: Array<{
            system?: string;
            name_ar?: string;
            numbers?: number[];
            merged_with_previous?: boolean;
            merged_with_next?: boolean;
          }>;
        };
      }>(`${QURANPEDIA_API}/v2/ayahs/${key}/numbering`).catch(() => ({ data: undefined })),
      fetchJson<{
        data?: Array<{
          id?: number;
          text?: string;
          author_ar?: string;
          source?: { name_ar?: string };
          url?: string;
        }>;
      }>(`${QURANPEDIA_API}/v2/ayahs/${key}/reflections`).catch(() => ({ data: [] })),
      fetchJson<{
        data?: Array<{
          id?: number;
          name_ar?: string;
          name_en?: string;
          author_ar?: string;
          url?: string;
        }>;
      }>(`${QURANPEDIA_API}/v2/ayahs/${key}/books`).catch(() => ({ data: [] })),
    ]);

    const qiraatEntries: StudyQiraatEntry[] = (qiraatJson.data ?? []).map((item) => ({
      word: item.word ?? '',
      readings: (item.readings ?? []).map((reading) => ({
        text: reading.text ?? '',
        riwayahs: (reading.riwayahs ?? []).map((rw) => ({
          riwayah: rw.riwayah ?? '',
          nameEn: rw.name_en ?? '',
          nameAr: rw.name_ar ?? rw.name_en ?? '',
        })),
      })),
    }));

    const waqfSigns = detectIndopakWaqfSigns(indopakWords);

    const numberingSystems: NumberingSystemEntry[] = (
      numberingJson.data?.systems ?? []
    ).map((sys) => ({
      system: sys.system ?? '',
      nameAr: sys.name_ar ?? sys.system ?? '',
      numbers: sys.numbers ?? [],
      mergedWithPrevious: Boolean(sys.merged_with_previous),
      mergedWithNext: Boolean(sys.merged_with_next),
    }));

    const reflections: StudyReflectionEntry[] = (reflectionsJson.data ?? [])
      .filter((item) => Boolean(item.text?.trim()))
      .slice(0, 6)
      .map((item) => ({
        id: item.id ?? 0,
        text: (item.text ?? '').trim(),
        authorAr: item.author_ar ?? '',
        sourceNameAr: item.source?.name_ar,
        url: item.url,
      }));

    const waqfBooks: StudyWaqfBookRef[] = (booksJson.data ?? [])
      .filter((b) =>
        /وقف|ابتداء|وقوف|waqf/i.test(`${b.name_ar ?? ''} ${b.name_en ?? ''}`),
      )
      .map((b) => ({
        id: b.id ?? 0,
        nameAr: b.name_ar ?? '',
        authorAr: b.author_ar ?? '',
        url: b.url,
      }));

    return {
      key,
      qiraatEntries,
      waqfSigns,
      hasNumberingDifferences: Boolean(numberingJson.data?.has_differences),
      numberingSystems,
      reflections,
      waqfBooks,
    };
  });
}

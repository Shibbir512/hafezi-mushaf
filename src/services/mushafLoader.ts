import type {
  MushafIndexManifest,
  MushafPageData,
  MushafPageSummary,
  MushafParaChunk,
  MushafParaInfo,
  MushafSurahInfo,
} from '../types/mushaf';

const BASE_PATH = `${import.meta.env.BASE_URL}data/mushaf`;
const CACHE_NAME = 'mushaf-data-chunks-v2';

let manifestCache: MushafIndexManifest | null = null;
let manifestPromise: Promise<MushafIndexManifest> | null = null;

const paraChunkCache = new Map<number, MushafParaChunk>();
const paraChunkPromises = new Map<number, Promise<MushafParaChunk>>();
const pageSummaryByOnline = new Map<number, MushafPageSummary>();
const pageSummaryByPrint = new Map<number, MushafPageSummary>();

async function fetchJsonWithOfflineCache<T>(
  url: string,
  validate?: (data: T) => boolean,
): Promise<T> {
  if (typeof caches !== 'undefined') {
    let cache: Cache | null = null;
    try {
      cache = await caches.open(CACHE_NAME);
      const cached = await cache.match(url);
      if (cached) {
        try {
          const parsed = (await cached.json()) as T;
          if (!validate || validate(parsed)) {
            return parsed;
          }
        } catch {
          // Corrupted cache entry — evict and re-fetch fresh below.
        }
        await cache.delete(url);
      }
    } catch {
      // Cache API unavailable; fall through to direct fetch.
    }

    try {
      const response = await fetch(url, { cache: 'no-cache' });
      if (!response.ok) {
        throw new Error(`HTTP ${response.status} loading ${url}`);
      }
      const clone = response.clone();
      const parsed = (await response.json()) as T;
      if (validate && !validate(parsed)) {
        throw new Error(`Invalid JSON payload from ${url}`);
      }
      if (cache) {
        void cache.put(url, clone).catch(() => {});
      }
      return parsed;
    } catch {
      // Fall back to plain fetch below if cache handling threw.
    }
  }

  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`HTTP ${response.status} loading ${url}`);
  }
  const parsed = (await response.json()) as T;
  if (validate && !validate(parsed)) {
    throw new Error(`Invalid JSON payload from ${url}`);
  }
  return parsed;
}

export async function loadMushafIndex(): Promise<MushafIndexManifest> {
  if (manifestCache) return manifestCache;
  if (manifestPromise) return manifestPromise;

  manifestPromise = fetchJsonWithOfflineCache<MushafIndexManifest>(
    `${BASE_PATH}/index.json`,
    (m) => Boolean(m && Array.isArray(m.pages) && m.pages.length === 610),
  ).then((manifest) => {
    manifestCache = manifest;
    pageSummaryByOnline.clear();
    pageSummaryByPrint.clear();
    for (const summary of manifest.pages) {
      pageSummaryByOnline.set(summary.onlinePage, summary);
      pageSummaryByPrint.set(summary.printPage, summary);
    }
    return manifest;
  });

  return manifestPromise;
}

export function getCachedIndex(): MushafIndexManifest | null {
  return manifestCache;
}

async function fetchParaChunk(para: number): Promise<MushafParaChunk> {
  const safePara = Math.max(1, Math.min(30, para));
  const cached = paraChunkCache.get(safePara);
  if (cached) return cached;

  const existingPromise = paraChunkPromises.get(safePara);
  if (existingPromise) return existingPromise;

  const padded = String(safePara).padStart(2, '0');
  const promise = fetchJsonWithOfflineCache<MushafParaChunk>(
    `${BASE_PATH}/para-${padded}.json`,
    (c) => Boolean(c && Array.isArray(c.pages) && c.pages.length > 0),
  )
    .then((chunk) => {
      paraChunkCache.set(safePara, chunk);
      paraChunkPromises.delete(safePara);
      return chunk;
    })
    .catch((error) => {
      paraChunkPromises.delete(safePara);
      throw error;
    });

  paraChunkPromises.set(safePara, promise);
  return promise;
}

function prefetchNeighboringParas(summary: MushafPageSummary, manifest: MushafIndexManifest) {
  const paraInfo = manifest.paras[summary.para - 1];
  if (!paraInfo) return;

  // Within 2 pages of end of Para → prefetch next Para
  if (paraInfo.endOnlinePage - summary.onlinePage <= 2 && summary.para < 30) {
    void fetchParaChunk(summary.para + 1).catch(() => {});
  }
  // Within 2 pages of start of Para → prefetch previous Para
  if (summary.onlinePage - paraInfo.startOnlinePage <= 2 && summary.para > 1) {
    void fetchParaChunk(summary.para - 1).catch(() => {});
  }
}

export async function getPageByOnlineNumber(onlinePage: number): Promise<MushafPageData> {
  const manifest = await loadMushafIndex();
  const numeric = Number(onlinePage);
  if (!Number.isFinite(numeric)) {
    throw new Error(`Invalid onlinePage=${String(onlinePage)}`);
  }
  const clamped = Math.max(1, Math.min(manifest.totalPages, Math.floor(numeric)));
  const summary = pageSummaryByOnline.get(clamped) ?? manifest.pages[clamped - 1];
  if (!summary) {
    throw new Error(`No page summary found for onlinePage=${clamped}`);
  }

  const chunk = await fetchParaChunk(summary.para);
  const page = chunk.pages.find((p) => Number(p.onlinePage) === clamped);
  if (!page || !Array.isArray(page.lines) || page.lines.length === 0) {
    throw new Error(`Page ${clamped} missing inside para-${summary.para} chunk`);
  }

  prefetchNeighboringParas(summary, manifest);
  return page;
}

export function getPageSummaryByOnline(onlinePage: number): MushafPageSummary | null {
  return pageSummaryByOnline.get(onlinePage) ?? null;
}

export function getPageSummaryByPrint(printPage: number): MushafPageSummary | null {
  return pageSummaryByPrint.get(printPage) ?? null;
}

export function getPageSummaryByParaAndPage(
  para: number,
  pageInPara: number,
): MushafPageSummary | null {
  const manifest = manifestCache;
  if (!manifest) return null;
  const info = manifest.paras[para - 1];
  if (!info) return null;
  // Support exact Para 1 pageInPara (-1, 0, 1..19) as well as standard 1..N
  for (let o = info.startOnlinePage; o <= info.endOnlinePage; o += 1) {
    const s = pageSummaryByOnline.get(o);
    if (s && s.pageInPara === pageInPara) return s;
  }
  const fallbackOnline = info.startOnlinePage + Math.max(0, Math.min(info.pageCount - 1, pageInPara - 1));
  return pageSummaryByOnline.get(fallbackOnline) ?? null;
}

function compareSurahAyah(s1: number, a1: number, s2: number, a2: number): number {
  if (s1 !== s2) return s1 - s2;
  return a1 - a2;
}

export function getPageSummaryByAyah(
  surah: number,
  ayah: number,
): MushafPageSummary | null {
  const manifest = manifestCache;
  if (!manifest) return null;

  // Binary search over ordered page summaries (610 items)
  const pages = manifest.pages;
  let lo = 0;
  let hi = pages.length - 1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    const p = pages[mid];
    const cmpStart = compareSurahAyah(surah, ayah, p.startSurah, p.startAyah);
    const cmpEnd = compareSurahAyah(surah, ayah, p.endSurah, p.endAyah);
    if (cmpStart >= 0 && cmpEnd <= 0) {
      return p;
    }
    if (cmpStart < 0) {
      hi = mid - 1;
    } else {
      lo = mid + 1;
    }
  }

  // Fallback: check linear scan if an ayah sits between boundaries (rare edge)
  return (
    pages.find(
      (p) =>
        compareSurahAyah(surah, ayah, p.startSurah, p.startAyah) >= 0 &&
        compareSurahAyah(surah, ayah, p.endSurah, p.endAyah) <= 0,
    ) ?? null
  );
}

export function getParaInfo(para: number): MushafParaInfo | null {
  return manifestCache?.paras[para - 1] ?? null;
}

export function getSurahInfo(surahNumber: number): MushafSurahInfo | null {
  return manifestCache?.surahs[surahNumber - 1] ?? null;
}

export async function getPageByParaAndPage(
  para: number,
  pageInPara: number,
): Promise<MushafPageData> {
  await loadMushafIndex();
  const summary = getPageSummaryByParaAndPage(para, pageInPara);
  return getPageByOnlineNumber(summary?.onlinePage ?? 1);
}

export async function getPageByPrintNumber(printPage: number): Promise<MushafPageData> {
  await loadMushafIndex();
  const summary = getPageSummaryByPrint(printPage);
  return getPageByOnlineNumber(summary?.onlinePage ?? Math.max(1, printPage - 1));
}

export async function getPageByAyah(surah: number, ayah: number): Promise<MushafPageData> {
  await loadMushafIndex();
  const summary = getPageSummaryByAyah(surah, ayah);
  return getPageByOnlineNumber(summary?.onlinePage ?? 1);
}

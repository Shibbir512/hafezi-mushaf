import type {
  AyahMutashabihatData,
  MushafIndexManifest,
  MutashabihatIndexManifest,
  MutashabihatParaChunk,
  MutashabihatRangePair,
} from '../types/mushaf';

const BASE_PATH = `${import.meta.env.BASE_URL}data/mutashabihat`;
const CACHE_NAME = 'mutashabihat-chunks-v2';

let indexCache: MutashabihatIndexManifest | null = null;
let indexPromise: Promise<MutashabihatIndexManifest> | null = null;

const paraCache = new Map<number, MutashabihatParaChunk>();
const paraPromises = new Map<number, Promise<MutashabihatParaChunk>>();

async function fetchJsonWithCache<T>(url: string): Promise<T> {
  if (typeof caches !== 'undefined') {
    try {
      const cache = await caches.open(CACHE_NAME);
      const cached = await cache.match(url);
      if (cached) {
        return (await cached.json()) as T;
      }
      const response = await fetch(url);
      if (!response.ok) {
        throw new Error(`HTTP ${response.status} loading ${url}`);
      }
      await cache.put(url, response.clone());
      return (await response.json()) as T;
    } catch {
      // Fall back to direct fetch if Cache API fails.
    }
  }

  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`HTTP ${response.status} loading ${url}`);
  }
  return (await response.json()) as T;
}

export async function loadMutashabihatIndex(): Promise<MutashabihatIndexManifest> {
  if (indexCache) return indexCache;
  if (indexPromise) return indexPromise;

  indexPromise = fetchJsonWithCache<MutashabihatIndexManifest>(
    `${BASE_PATH}/index.json`,
  ).then((manifest) => {
    indexCache = manifest;
    return manifest;
  });

  return indexPromise;
}

export function getPageMutashabihatCount(onlinePage: number): number {
  return indexCache?.pageCounts[String(onlinePage)] ?? 0;
}

export async function loadMutashabihatParaChunk(
  para: number,
): Promise<MutashabihatParaChunk> {
  const safePara = Math.max(1, Math.min(30, para));
  const cached = paraCache.get(safePara);
  if (cached) return cached;

  const existing = paraPromises.get(safePara);
  if (existing) return existing;

  const padded = String(safePara).padStart(2, '0');
  const promise = fetchJsonWithCache<MutashabihatParaChunk>(
    `${BASE_PATH}/para-${padded}.json`,
  )
    .then((chunk) => {
      paraCache.set(safePara, chunk);
      paraPromises.delete(safePara);
      return chunk;
    })
    .catch((error) => {
      paraPromises.delete(safePara);
      throw error;
    });

  paraPromises.set(safePara, promise);
  return promise;
}

export async function getMutashabihatForAyah(
  surah: number,
  ayah: number,
  sourcePara: number,
): Promise<AyahMutashabihatData | null> {
  const chunk = await loadMutashabihatParaChunk(sourcePara);
  return chunk.ayahs[`${surah}:${ayah}`] ?? null;
}

export async function getMutashabihatForPage(
  onlinePage: number,
  para: number,
): Promise<AyahMutashabihatData[]> {
  const chunk = await loadMutashabihatParaChunk(para);
  const results: AyahMutashabihatData[] = [];
  for (const item of Object.values(chunk.ayahs)) {
    if (item.onlinePage === onlinePage) {
      results.push(item);
    }
  }
  results.sort((a, b) => a.surah - b.surah || a.ayah - b.ayah);
  return results;
}

export function makeCanonicalPairKey(
  s1: number,
  a1: number,
  s2: number,
  a2: number,
): string {
  const k1 = `${s1}:${a1}`;
  const k2 = `${s2}:${a2}`;
  return k1 < k2 ? `${k1}|${k2}` : `${k2}|${k1}`;
}

export async function getMutashabihatForPageRange(
  startOnlinePage: number,
  endOnlinePage: number,
  mushafManifest: MushafIndexManifest,
): Promise<MutashabihatRangePair[]> {
  const startSummary = mushafManifest.pages[startOnlinePage - 1];
  const endSummary = mushafManifest.pages[endOnlinePage - 1];
  if (!startSummary || !endSummary) return [];

  const parasToLoad: number[] = [];
  for (let p = startSummary.para; p <= endSummary.para; p += 1) {
    parasToLoad.push(p);
  }

  const chunks = await Promise.all(parasToLoad.map((p) => loadMutashabihatParaChunk(p)));
  const seenPairs = new Set<string>();
  const pairs: MutashabihatRangePair[] = [];

  for (const chunk of chunks) {
    for (const src of Object.values(chunk.ayahs)) {
      if (src.onlinePage < startOnlinePage || src.onlinePage > endOnlinePage) continue;

      for (const match of src.matches) {
        const pairKey = makeCanonicalPairKey(src.surah, src.ayah, match.surah, match.ayah);
        if (seenPairs.has(pairKey)) continue;
        seenPairs.add(pairKey);

        const isIntraNight =
          match.onlinePage >= startOnlinePage && match.onlinePage <= endOnlinePage;

        pairs.push({
          pairKey,
          source: src,
          match,
          isIntraNight,
        });
      }
    }
  }

  return pairs;
}

import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const ROOT_DIR = process.cwd();
const RAW_DIR = path.join(ROOT_DIR, 'raw-data');
const MUSHAF_DIR = path.join(ROOT_DIR, 'public', 'data', 'mushaf');
const OUT_DIR = path.join(ROOT_DIR, 'public', 'data', 'mutashabihat');

const SIMILAR_GZ = path.join(RAW_DIR, 'similar.json.gz');
const SIMILAR_JSON = path.join(RAW_DIR, 'similar.json');

/** Strip Arabic diacritics & unify letter shapes strictly for comparison only. */
function normalizeArabic(str) {
  return str
    .replace(/[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g, '')
    .replace(/[\u0622\u0623\u0625\u0671]/g, '\u0627') // alef variants -> ا
    .replace(/[\u0649\u06CC]/g, '\u064A') // ى / ی -> ي
    .replace(/\u0629/g, '\u0647') // ة -> ه
    .replace(/\u0624/g, '\u0648') // ؤ -> و
    .replace(/\u0626/g, '\u064A') // ئ -> ي
    .replace(/[^\u0621-\u064A]/g, '')
    .trim();
}

function cleanNoteText(rawNote) {
  if (!rawNote || typeof rawNote !== 'string') return '';
  return rawNote
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Compute word-level diff indices between sourceWords and targetWords
 * using normalized tokens (ignoring diacritics/alef shapes only during comparison).
 * Never mutates displayed Indo-Pak word text.
 */
function computePairDiff(sourceWords, targetWords) {
  const sNorm = sourceWords.map(normalizeArabic);
  const tNorm = targetWords.map(normalizeArabic);

  // LCS-based alignment keeps sequential phrase matches accurate even with repeated words
  const m = sNorm.length;
  const n = tNorm.length;

  // Guard against extremely long ayahs (e.g., 2:282) using frequency fallback if m*n is huge
  let sMatched;
  let tMatched;
  let sharedCount = 0;

  if (m * n <= 6400) {
    const dp = Array.from({ length: m + 1 }, () => new Uint16Array(n + 1));
    for (let i = m - 1; i >= 0; i -= 1) {
      const si = sNorm[i];
      for (let j = n - 1; j >= 0; j -= 1) {
        if (si && si === tNorm[j]) {
          dp[i][j] = dp[i + 1][j + 1] + 1;
        } else {
          dp[i][j] = dp[i + 1][j] >= dp[i][j + 1] ? dp[i + 1][j] : dp[i][j + 1];
        }
      }
    }

    sMatched = new Uint8Array(m);
    tMatched = new Uint8Array(n);
    let i = 0;
    let j = 0;
    while (i < m && j < n) {
      if (sNorm[i] && sNorm[i] === tNorm[j]) {
        sMatched[i] = 1;
        tMatched[j] = 1;
        sharedCount += 1;
        i += 1;
        j += 1;
      } else if (dp[i + 1][j] >= dp[i][j + 1]) {
        i += 1;
      } else {
        j += 1;
      }
    }
  } else {
    const sSet = new Set(sNorm.filter(Boolean));
    const tSet = new Set(tNorm.filter(Boolean));
    sMatched = new Uint8Array(m);
    tMatched = new Uint8Array(n);
    for (let i = 0; i < m; i += 1) {
      if (sNorm[i] && tSet.has(sNorm[i])) {
        sMatched[i] = 1;
        sharedCount += 1;
      }
    }
    for (let j = 0; j < n; j += 1) {
      if (tNorm[j] && sSet.has(tNorm[j])) {
        tMatched[j] = 1;
      }
    }
  }

  const sourceDiffIdx = [];
  const targetDiffIdx = [];
  for (let i = 0; i < m; i += 1) {
    if (!sMatched[i] && sNorm[i]) sourceDiffIdx.push(i);
  }
  for (let j = 0; j < n; j += 1) {
    if (!tMatched[j] && tNorm[j]) targetDiffIdx.push(j);
  }

  // Flag minor single-word similarities accurately (when only <= 1 word matches)
  const isSingleWordMatch = sharedCount <= 1;

  return { sourceDiffIdx, targetDiffIdx, isSingleWordMatch, sharedCount };
}

function main() {
  console.log('1) Loading Phase 4 Mushaf index & all 30 Para chunks...');
  const mushafIndex = JSON.parse(fs.readFileSync(path.join(MUSHAF_DIR, 'index.json'), 'utf8'));
  const surahByNum = new Map();
  for (const s of mushafIndex.surahs) surahByNum.set(s.number, s);

  // Build authentic Indo-Pak ayah lookup: "surah:ayah" -> { surah, ayah, onlinePage, printPage, para, pageInPara, surahName, words[] }
  const ayahMap = new Map();
  for (let p = 1; p <= 30; p += 1) {
    const chunk = JSON.parse(
      fs.readFileSync(path.join(MUSHAF_DIR, `para-${String(p).padStart(2, '0')}.json`), 'utf8'),
    );
    for (const page of chunk.pages) {
      for (const line of page.lines) {
        if (line.type !== 'ayah-line') continue;
        for (const token of line.tokens) {
          if (token.kind !== 'word') continue;
          const key = `${token.surah}:${token.ayah}`;
          let rec = ayahMap.get(key);
          if (!rec) {
            const surahMeta = surahByNum.get(token.surah);
            rec = {
              key,
              surah: token.surah,
              ayah: token.ayah,
              onlinePage: page.onlinePage,
              printPage: page.printPage,
              para: page.para,
              pageInPara: page.pageInPara,
              ...(page.pageInParaLabel ? { pageInParaLabel: page.pageInParaLabel } : {}),
              surahName: surahMeta ? `সূরা ${surahMeta.bengaliName}` : `সূরা ${token.surah}`,
              words: [],
            };
            ayahMap.set(key, rec);
          }
          rec.words.push(token.text);
        }
      }
    }
  }
  console.log(`   Indexed ${ayahMap.size} authentic Indo-Pak ayahs.`);

  // Locate & decompress Mutashabihat source file
  console.log('2) Reading Mutashabihat dataset...');
  let rawJsonText;
  if (fs.existsSync(SIMILAR_GZ)) {
    rawJsonText = zlib.gunzipSync(fs.readFileSync(SIMILAR_GZ)).toString('utf8');
    console.log('   Decompressed raw-data/similar.json.gz');
  } else if (fs.existsSync(SIMILAR_JSON)) {
    rawJsonText = fs.readFileSync(SIMILAR_JSON, 'utf8');
    console.log('   Read raw-data/similar.json');
  } else {
    throw new Error('Could not find similar.json.gz or similar.json in raw-data/');
  }

  const parsed = JSON.parse(rawJsonText);
  const items = Array.isArray(parsed) ? parsed : parsed.data;
  if (!Array.isArray(items)) {
    throw new Error('Unexpected Mutashabihat dataset shape');
  }

  // Enforce TRUE BIDIRECTIONALITY using undirected adjacency map:
  // adjacency.get("s1:a1").set("s2:a2", bestNote)
  const adjacency = new Map();
  let skippedInvalidRefs = 0;

  const ensureAdj = (key) => {
    let m = adjacency.get(key);
    if (!m) {
      m = new Map();
      adjacency.set(key, m);
    }
    return m;
  };

  for (const item of items) {
    const groups = Array.isArray(item.similar) ? item.similar : [];
    for (const group of groups) {
      const note = cleanNoteText(group.notes);
      const memberKeys = [];
      const seen = new Set();

      const ayahs = Array.isArray(group.ayahs) ? group.ayahs : [];
      for (const a of ayahs) {
        const sNum = Number(a?.info?.surah_id);
        const aNum = Number(a?.info?.number);
        if (!sNum || !aNum) continue;
        const key = `${sNum}:${aNum}`;
        if (!ayahMap.has(key)) {
          skippedInvalidRefs += 1;
          continue;
        }
        if (!seen.has(key)) {
          seen.add(key);
          memberKeys.push(key);
        }
      }

      // Connect every pair symmetrically (A <-> B)
      for (let i = 0; i < memberKeys.length; i += 1) {
        const kA = memberKeys[i];
        const mapA = ensureAdj(kA);
        for (let j = i + 1; j < memberKeys.length; j += 1) {
          const kB = memberKeys[j];
          const mapB = ensureAdj(kB);
          const prevNoteA = mapA.get(kB) || '';
          const bestNote = !prevNoteA || (note && note.length < prevNoteA.length) ? note : prevNoteA;
          mapA.set(kB, bestNote);
          mapB.set(kA, bestNote);
        }
      }
    }
  }

  console.log(`   Built symmetric adjacency for ${adjacency.size} ayahs (skipped ${skippedInvalidRefs} invalid refs).`);

  // Prepare 30 per-Para chunk buckets
  const paraBuckets = Array.from({ length: 30 }, () => ({}));
  const pageAyahCount = new Map();
  let totalPairsDirected = 0;
  let singleWordPairs = 0;

  for (const [srcKey, targetsMap] of adjacency.entries()) {
    const src = ayahMap.get(srcKey);
    if (!src) continue;

    const matches = [];
    for (const [tgtKey, note] of targetsMap.entries()) {
      const tgt = ayahMap.get(tgtKey);
      if (!tgt) continue;

      const { sourceDiffIdx, targetDiffIdx, isSingleWordMatch } = computePairDiff(
        src.words,
        tgt.words,
      );
      if (isSingleWordMatch) singleWordPairs += 1;
      totalPairsDirected += 1;

      const matchObj = {
        surah: tgt.surah,
        ayah: tgt.ayah,
        onlinePage: tgt.onlinePage,
        printPage: tgt.printPage,
        para: tgt.para,
        pageInPara: tgt.pageInPara,
        ...(tgt.pageInParaLabel ? { pageInParaLabel: tgt.pageInParaLabel } : {}),
        surahName: tgt.surahName,
        text: tgt.words.join(' '),
        isSingleWordMatch,
        sourceDiffIdx,
        targetDiffIdx,
      };
      if (note) matchObj.note = note;
      matches.push(matchObj);
    }

    if (matches.length === 0) continue;

    // Sort matches cleanly by Para -> PageInPara -> Surah -> Ayah
    matches.sort(
      (a, b) =>
        a.para - b.para ||
        a.pageInPara - b.pageInPara ||
        a.surah - b.surah ||
        a.ayah - b.ayah,
    );

    paraBuckets[src.para - 1][srcKey] = {
      surah: src.surah,
      ayah: src.ayah,
      onlinePage: src.onlinePage,
      printPage: src.printPage,
      para: src.para,
      pageInPara: src.pageInPara,
      ...(src.pageInParaLabel ? { pageInParaLabel: src.pageInParaLabel } : {}),
      surahName: src.surahName,
      text: src.words.join(' '),
      matches,
    };

    pageAyahCount.set(src.onlinePage, (pageAyahCount.get(src.onlinePage) ?? 0) + 1);
  }

  fs.mkdirSync(OUT_DIR, { recursive: true });

  const paraStats = [];
  for (let p = 1; p <= 30; p += 1) {
    const bucket = paraBuckets[p - 1];
    const ayahCount = Object.keys(bucket).length;
    const outFile = path.join(OUT_DIR, `para-${String(p).padStart(2, '0')}.json`);
    fs.writeFileSync(outFile, JSON.stringify({ para: p, ayahCount, ayahs: bucket }), 'utf8');
    const sizeKb = (fs.statSync(outFile).size / 1024).toFixed(1);
    paraStats.push({ para: p, ayahCount, sizeKb: Number(sizeKb) });
  }

  // Build compact index manifest (onlinePage -> count of ayahs with Mutashabihat)
  const pageCountsObj = {};
  const sortedPages = [...pageAyahCount.entries()].sort((a, b) => a[0] - b[0]);
  for (const [pageNum, count] of sortedPages) {
    pageCountsObj[pageNum] = count;
  }

  const indexManifest = {
    source: 'Quranpedia (similar.json.gz) — Bidirectional Indo-Pak Normalized',
    totalAyahs: adjacency.size,
    totalUniquePairs: Math.round(totalPairsDirected / 2),
    totalSingleWordPairs: Math.round(singleWordPairs / 2),
    pagesWithMatches: sortedPages.length,
    generatedAt: new Date().toISOString(),
    pageCounts: pageCountsObj,
    paras: paraStats,
  };

  fs.writeFileSync(path.join(OUT_DIR, 'index.json'), JSON.stringify(indexManifest), 'utf8');
  const idxSizeKb = (fs.statSync(path.join(OUT_DIR, 'index.json')).size / 1024).toFixed(1);

  console.log('3) Generation complete!');
  console.log(`   Unique ayahs with Mutashabihat: ${indexManifest.totalAyahs}`);
  console.log(`   Unique bidirectional pairs: ${indexManifest.totalUniquePairs}`);
  console.log(`   Single-word similarity pairs: ${indexManifest.totalSingleWordPairs}`);
  console.log(`   Pages with matches: ${indexManifest.pagesWithMatches}/610`);
  console.log(`   index.json size: ${idxSizeKb} KB`);
  console.log(
    `   Para chunk sizes: min=${Math.min(...paraStats.map((s) => s.sizeKb))} KB, max=${Math.max(...paraStats.map((s) => s.sizeKb))} KB`,
  );
  console.log('   Verify bidirectionality on sample pair:');
  const p1Ayahs = paraBuckets[0];
  const firstKey = Object.keys(p1Ayahs)[0];
  if (firstKey) {
    const first = p1Ayahs[firstKey];
    const target = first.matches[0];
    const revBucket = paraBuckets[target.para - 1];
    const revEntry = revBucket[`${target.surah}:${target.ayah}`];
    const hasReverse = revEntry?.matches.some(
      (m) => m.surah === first.surah && m.ayah === first.ayah,
    );
    console.log(`     ${firstKey} (P${first.para} p.${first.pageInPara}) <-> ${target.surah}:${target.ayah} (P${target.para} p.${target.pageInPara}) | reverse exists: ${hasReverse}`);
  }
}

main();

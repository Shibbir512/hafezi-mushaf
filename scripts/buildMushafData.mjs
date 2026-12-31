import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

const ROOT_DIR = process.cwd();
const RAW_DIR = path.join(ROOT_DIR, 'raw-data');
const OUT_DIR = path.join(ROOT_DIR, 'public', 'data', 'mushaf');

const DB_PATH = path.join(RAW_DIR, 'qudratullah-indopak-15-lines.db');
const META_PATH = path.join(RAW_DIR, 'mushaf_pages_15line.json');
const WBW_PATH = path.join(RAW_DIR, 'Indopak Nastaleeq script - Word by Word.json');

/** Standard 30-Para (Juz) start boundaries (surah, ayah) for Hafs / Indo-Pak 15-line Mushaf */
const PARA_STARTS = [
  [1, 1],
  [2, 142],
  [2, 253],
  [3, 92],
  [4, 24],
  [4, 148],
  [5, 82],
  [6, 111],
  [7, 88],
  [8, 41],
  [9, 93],
  [11, 6],
  [12, 53],
  [15, 1],
  [17, 1],
  [18, 75],
  [21, 1],
  [23, 1],
  [25, 21],
  [27, 56],
  [29, 46],
  [33, 31],
  [36, 28],
  [39, 32],
  [41, 47],
  [46, 1],
  [51, 31],
  [58, 1],
  [67, 1],
  [78, 1],
];

/** Complete 114-Surah directory: [arabicName, bengaliName, revelationType, ayahCount] */
const SURAH_METADATA = [
  ['سُورَةُ الْفَاتِحَةِ', 'আল-ফাতিহা', 'مكية', 7],
  ['سُورَةُ الْبَقَرَةِ', 'আল-বাকারা', 'مدنية', 286],
  ['سُورَةُ آلِ عِمْرَانَ', 'আলে-ইমরান', 'مدنية', 200],
  ['سُورَةُ النِّسَاءِ', 'আন-নিসা', 'مدنية', 176],
  ['سُورَةُ الْمَائِدَةِ', 'আল-মায়িদাহ', 'مدنية', 120],
  ['سُورَةُ الْأَنْعَامِ', 'আল-আনআম', 'مكية', 165],
  ['سُورَةُ الْأَعْرَافِ', 'আল-আরাফ', 'مكية', 206],
  ['سُورَةُ الْأَنْفَالِ', 'আল-আনফাল', 'مدنية', 75],
  ['سُورَةُ التَّوْبَةِ', 'আত-তাওবাহ', 'مدنية', 129],
  ['سُورَةُ يُونُسَ', 'ইউনুস', 'مكية', 109],
  ['سُورَةُ هُودٍ', 'হুদ', 'مكية', 123],
  ['سُورَةُ يُوسُفَ', 'ইউসুফ', 'مكية', 111],
  ['سُورَةُ الرَّعْدِ', 'আর-রাদ', 'مدنية', 43],
  ['سُورَةُ إِبْرَاهِيمَ', 'ইবরাহীম', 'مكية', 52],
  ['سُورَةُ الْحِجْرِ', 'আল-হিজর', 'مكية', 99],
  ['سُورَةُ النَّحْلِ', 'আন-নাহল', 'مكية', 128],
  ['سُورَةُ الْإِسْرَاءِ', 'বনী ইসরাঈল', 'مكية', 111],
  ['سُورَةُ الْكَهْفِ', 'আল-কাহফ', 'مكية', 110],
  ['سُورَةُ مَرْيَمَ', 'মারইয়াম', 'مكية', 98],
  ['سُورَةُ طٰهٰ', 'ত্ব-হা', 'مكية', 135],
  ['سُورَةُ الْأَنْبِيَاءِ', 'আল-আম্বিয়া', 'مكية', 112],
  ['سُورَةُ الْحَجِّ', 'আল-হাজ্জ', 'مدنية', 78],
  ['سُورَةُ الْمُؤْمِنُونَ', 'আল-মুমিনূন', 'مكية', 118],
  ['سُورَةُ النُّورِ', 'আন-নূর', 'مدنية', 64],
  ['سُورَةُ الْفُرْقَانِ', 'আল-ফুরকান', 'مكية', 77],
  ['سُورَةُ الشُّعَرَاءِ', 'আশ-শুআরা', 'مكية', 227],
  ['سُورَةُ النَّمْلِ', 'আন-নামল', 'مكية', 93],
  ['سُورَةُ الْقَصَصِ', 'আল-কাসাস', 'مكية', 88],
  ['سُورَةُ الْعَنْكَبُوتِ', 'আল-আনকাবূত', 'مكية', 69],
  ['سُورَةُ الرُّومِ', 'আর-রূম', 'مكية', 60],
  ['سُورَةُ لُقْمَانَ', 'লুকমান', 'مكية', 34],
  ['سُورَةُ السَّجْدَةِ', 'আস-সাজদাহ', 'مكية', 30],
  ['سُورَةُ الْأَحْزَابِ', 'আল-আহযাব', 'مدنية', 73],
  ['سُورَةُ سَبَإٍ', 'সাবা', 'مكية', 54],
  ['سُورَةُ فَاطِرٍ', 'ফাতির', 'مكية', 45],
  ['سُورَةُ يٰسٓ', 'ইয়াসীন', 'مكية', 83],
  ['سُورَةُ الصَّافَّاتِ', 'আস-সাফফাত', 'مكية', 182],
  ['سُورَةُ صٓ', 'সোয়াদ', 'مكية', 88],
  ['سُورَةُ الزُّمَرِ', 'আয-যুমার', 'مكية', 75],
  ['سُورَةُ غَافِرٍ', 'গাফির (মুমিন)', 'مكية', 85],
  ['سُورَةُ فُصِّلَتْ', 'হা-মীম সাজদাহ', 'مكية', 54],
  ['سُورَةُ الشُّورٰى', 'আশ-শূরা', 'مكية', 53],
  ['سُورَةُ الزُّخْرُفِ', 'আয-যুখরুফ', 'مكية', 89],
  ['سُورَةُ الدُّخَانِ', 'আদ-দুখান', 'مكية', 59],
  ['سُورَةُ الْجَاثِيَةِ', 'আল-জাসিয়াহ', 'مكية', 37],
  ['سُورَةُ الْأَحْقَافِ', 'আল-আহকাফ', 'مكية', 35],
  ['سُورَةُ مُحَمَّدٍ', 'মুহাম্মাদ', 'مدنية', 38],
  ['سُورَةُ الْفَتْحِ', 'আল-ফাতহ', 'مدنية', 29],
  ['سُورَةُ الْحُجُرَاتِ', 'আল-হুজুরাত', 'مدنية', 18],
  ['سُورَةُ قٓ', 'ক্বাফ', 'مكية', 45],
  ['سُورَةُ الذَّارِيَاتِ', 'আয-যারিয়াত', 'مكية', 60],
  ['سُورَةُ الطُّورِ', 'আত-তূর', 'مكية', 49],
  ['سُورَةُ النَّجْمِ', 'আন-নাজম', 'مكية', 62],
  ['سُورَةُ الْقَمَرِ', 'আল-কামার', 'مكية', 55],
  ['سُورَةُ الرَّحْمٰنِ', 'আর-রাহমান', 'مدنية', 78],
  ['سُورَةُ الْوَاقِعَةِ', 'আল-ওয়াকিয়াহ', 'مكية', 96],
  ['سُورَةُ الْحَدِيدِ', 'আল-হাদীদ', 'مدنية', 29],
  ['سُورَةُ الْمُجَادِلَةِ', 'আল-মুজাদালাহ', 'مدنية', 22],
  ['سُورَةُ الْحَشْرِ', 'আল-হাশর', 'مدنية', 24],
  ['سُورَةُ الْمُمْتَحَنَةِ', 'আল-মুমতাহিনাহ', 'مدنية', 13],
  ['سُورَةُ الصَّفِّ', 'আস-সাফ', 'مدنية', 14],
  ['سُورَةُ الْجُمُعَةِ', 'আল-জুমুআহ', 'مدنية', 11],
  ['سُورَةُ الْمُنَافِقُونَ', 'আল-মুনাফিকুন', 'مدنية', 11],
  ['سُورَةُ التَّغَابُنِ', 'আত-তাগাবুন', 'مدنية', 18],
  ['سُورَةُ الطَّلَاقِ', 'আত-তালাক', 'مدنية', 12],
  ['سُورَةُ التَّحْرِيمِ', 'আত-তাহরীম', 'مدنية', 12],
  ['سُورَةُ الْمُلْكِ', 'আল-মুলক', 'مكية', 30],
  ['سُورَةُ الْقَلَمِ', 'আল-কালাম', 'مكية', 52],
  ['سُورَةُ الْحَاقَّةِ', 'আল-হাক্কাহ', 'مكية', 52],
  ['سُورَةُ الْمَعَارِجِ', 'আল-মাআরিজ', 'مكية', 44],
  ['سُورَةُ نُوحٍ', 'নূহ', 'مكية', 28],
  ['سُورَةُ الْجِنِّ', 'আল-জিন', 'مكية', 28],
  ['سُورَةُ الْمُزَّمِّلِ', 'আল-মুযযাম্মিল', 'مكية', 20],
  ['سُورَةُ الْمُدَّثِّرِ', 'আল-মুদ্দাসসির', 'مكية', 56],
  ['سُورَةُ الْقِيَامَةِ', 'আল-কিয়ামাহ', 'مكية', 40],
  ['سُورَةُ الدَّهْرِ', 'আদ-দাহর (ইনসান)', 'مدنية', 31],
  ['سُورَةُ الْمُرْسَلَاتِ', 'আল-মুরসালাত', 'مكية', 50],
  ['سُورَةُ النَّبَإِ', 'আন-নাবা', 'مكية', 40],
  ['سُورَةُ النَّازِعَاتِ', 'আন-নাযিআত', 'مكية', 46],
  ['سُورَةُ عَبَسَ', 'আবাসা', 'مكية', 42],
  ['سُورَةُ التَّكْوِيرِ', 'আত-তাকভীর', 'مكية', 29],
  ['سُورَةُ الْإِنْفِطَارِ', 'আল-ইনফিতার', 'مكية', 19],
  ['سُورَةُ الْمُطَفِّفِينَ', 'আল-মুতাফফিফীন', 'مكية', 36],
  ['سُورَةُ الْإِنْشِقَاقِ', 'আল-ইনশিকাক', 'مكية', 25],
  ['سُورَةُ الْبُرُوجِ', 'আল-বুরূজ', 'مكية', 22],
  ['سُورَةُ الطَّارِقِ', 'আত-তারিক', 'مكية', 17],
  ['سُورَةُ الْأَعْلٰى', 'আল-আলা', 'مكية', 19],
  ['سُورَةُ الْغَاشِيَةِ', 'আল-গাশিয়াহ', 'مكية', 26],
  ['سُورَةُ الْفَجْرِ', 'আল-ফাজর', 'مكية', 30],
  ['سُورَةُ الْبَلَدِ', 'আল-বালাদ', 'مكية', 20],
  ['سُورَةُ الشَّمْسِ', 'আশ-শামস', 'مكية', 15],
  ['سُورَةُ اللَّيْلِ', 'আল-লাইল', 'مكية', 21],
  ['سُورَةُ الضُّحٰى', 'আদ-দুহা', 'مكية', 11],
  ['سُورَةُ الْإِنْشِرَاحِ', 'আলাম নাশরাহ', 'مكية', 8],
  ['سُورَةُ التِّينِ', 'আত-তীন', 'مكية', 8],
  ['سُورَةُ الْعَلَقِ', 'আল-আলাক', 'مكية', 19],
  ['سُورَةُ الْقَدْرِ', 'আল-কাদর', 'مكية', 5],
  ['سُورَةُ الْبَيِّنَةِ', 'আল-বাইয়্যিনাহ', 'مدنية', 8],
  ['سُورَةُ الزِّلْزَالِ', 'আয-যিলযাল', 'مدنية', 8],
  ['سُورَةُ الْعَادِيَاتِ', 'আল-আদিয়াত', 'مكية', 11],
  ['سُورَةُ الْقَارِعَةِ', 'আল-কারিআহ', 'مكية', 11],
  ['سُورَةُ التَّكَاثُرِ', 'আত-তাকাসুর', 'مكية', 8],
  ['سُورَةُ الْعَصْرِ', 'আল-আসর', 'مكية', 3],
  ['سُورَةُ الْهُمَزَةِ', 'আল-হুমাযাহ', 'مكية', 9],
  ['سُورَةُ الْفِيلِ', 'আল-ফীল', 'مكية', 5],
  ['سُورَةُ قُرَيْشٍ', 'কুরাইশ', 'مكية', 4],
  ['سُورَةُ الْمَاعُونِ', 'আল-মাঊন', 'مكية', 7],
  ['سُورَةُ الْكَوْثَرِ', 'আল-কাওসার', 'مكية', 3],
  ['سُورَةُ الْكَافِرُونَ', 'আল-কাফিরূন', 'مكية', 6],
  ['سُورَةُ النَّصْرِ', 'আন-নাসর', 'مدنية', 3],
  ['سُورَةُ اللَّهَبِ', 'আল-লাহাব', 'مكية', 5],
  ['سُورَةُ الْإِخْلَاصِ', 'আল-ইখলাস', 'مكية', 4],
  ['سُورَةُ الْفَلَقِ', 'আল-ফালাক', 'مكية', 5],
  ['سُورَةُ النَّاسِ', 'আন-নাস', 'مكية', 6],
];

const EXACT_WORD_OVERRIDES = {
  '18:19:34': 'وَلْيَتَلَطَّفْ',
  '73:20:8': 'ثُلُثَيِ',
  '21:88:7': 'نُنْجِي',
  '52:21:16': 'امْرِئٍۢ',
};

const PUA_LIGATURE_MAP = {
  '\uF61F': 'ا',
  '\uF664': 'نْثٰی',
  '\uF665': 'نْثٰى',
  '\uF667': 'لّٰـِٔیْ',
  '\uF668': 'فّٰى',
  '\uF669': 'كّٰى',
  '\uF653': 'یَ',
};

const PUA_REGEX = /[\uE000-\uF8FF]/g;

function normalizeWordText(location, rawText) {
  if (EXACT_WORD_OVERRIDES[location]) {
    return EXACT_WORD_OVERRIDES[location];
  }
  let text = rawText;
  for (const [puaChar, replacement] of Object.entries(PUA_LIGATURE_MAP)) {
    if (text.includes(puaChar)) {
      text = text.replaceAll(puaChar, replacement);
    }
  }
  // Remove remaining font-specific PUA marks (waqf/tajweed hints tied to the proprietary font)
  text = text.replace(PUA_REGEX, '').trim();
  // Collapse redundant spaces left behind after stripping trailing PUA glyph
  text = text.replace(/\s+/g, ' ');
  return text;
}

function compareSurahAyah(s1, a1, s2, a2) {
  if (s1 !== s2) return s1 - s2;
  return a1 - a2;
}

function getParaForSurahAyah(surah, ayah) {
  let para = 1;
  for (let i = 0; i < PARA_STARTS.length; i += 1) {
    const [ps, pa] = PARA_STARTS[i];
    if (compareSurahAyah(surah, ayah, ps, pa) >= 0) {
      para = i + 1;
    } else {
      break;
    }
  }
  return para;
}

function main() {
  console.log('1) Reading raw Mushaf files...');
  const db = new DatabaseSync(DB_PATH);
  const rawMeta = JSON.parse(fs.readFileSync(META_PATH, 'utf8'));
  const rawWbw = JSON.parse(fs.readFileSync(WBW_PATH, 'utf8'));

  // Build printPage lookup by online_page (ignoring corrupted ayah_range values)
  const printPageByOnline = new Map();
  const metaList = Array.isArray(rawMeta) ? rawMeta : rawMeta.pages;
  for (const row of metaList) {
    printPageByOnline.set(Number(row.online_page), Number(row.print_page));
  }

  // Index word-by-word data by numeric id & track each ayah's last (marker) word id
  const wordById = new Map();
  const lastWordIdByAyah = new Map();
  for (const entry of Object.values(rawWbw)) {
    const id = Number(entry.id);
    const surah = Number(entry.surah);
    const ayah = Number(entry.ayah);
    const position = Number(entry.word);
    wordById.set(id, { id, surah, ayah, position, location: entry.location, text: entry.text });

    const ayahKey = `${surah}:${ayah}`;
    const prev = lastWordIdByAyah.get(ayahKey);
    if (!prev || position > prev.position) {
      lastWordIdByAyah.set(ayahKey, { id, position });
    }
  }
  console.log(`   Loaded ${wordById.size} word tokens across ${lastWordIdByAyah.size} ayahs.`);

  // Query all layout rows ordered strictly by page_number, line_number
  const rows = db
    .prepare(
      'SELECT page_number, line_number, line_type, is_centered, first_word_id, last_word_id, surah_number FROM pages ORDER BY page_number, line_number',
    )
    .all();

  const rowsByPage = new Map();
  for (const row of rows) {
    const p = Number(row.page_number);
    if (!rowsByPage.has(p)) rowsByPage.set(p, []);
    rowsByPage.get(p).push(row);
  }
  console.log(`   Loaded ${rows.length} line rows across ${rowsByPage.size} pages.`);

  fs.mkdirSync(OUT_DIR, { recursive: true });

  const allPages = [];
  const surahStartPage = new Map();
  let missingWordCount = 0;
  let emptyAyahLineCount = 0;
  let remainingPuaCount = 0;

  for (let onlinePage = 1; onlinePage <= 610; onlinePage += 1) {
    const pageRows = rowsByPage.get(onlinePage) || [];
    if (pageRows.length === 0) {
      throw new Error(`Missing layout rows for onlinePage=${onlinePage}`);
    }

    const lines = [];
    let firstRealWord = null;
    let lastRealWord = null;
    const surahsOnPageSet = new Set();

    for (const row of pageRows) {
      const lineNumber = Number(row.line_number);
      const lineType = String(row.line_type);
      const isCentered = Number(row.is_centered) === 1;

      if (lineType === 'surah_name') {
        const surahNumber = Number(row.surah_number);
        const meta = SURAH_METADATA[surahNumber - 1];
        if (!meta) throw new Error(`Missing metadata for surah ${surahNumber}`);
        if (!surahStartPage.has(surahNumber)) {
          surahStartPage.set(surahNumber, onlinePage);
        }
        surahsOnPageSet.add(surahNumber);
        lines.push({
          lineNumber,
          type: 'surah-header',
          isCentered: true,
          surahNumber,
          arabicName: meta[0],
          bengaliName: meta[1],
          revelationType: meta[2],
          ayahCount: meta[3],
        });
        continue;
      }

      if (lineType === 'basmallah') {
        lines.push({
          lineNumber,
          type: 'bismillah',
          isCentered: true,
          text: 'بِسْمِ اللّٰهِ الرَّحْمٰنِ الرَّحِیْمِ',
        });
        continue;
      }

      // Ayah line: assemble words & ayah-end rosette tokens
      const firstId = Number(row.first_word_id);
      const lastId = Number(row.last_word_id);
      const tokens = [];

      for (let wid = firstId; wid <= lastId; wid += 1) {
        const w = wordById.get(wid);
        if (!w) {
          missingWordCount += 1;
          continue;
        }
        if (!firstRealWord) firstRealWord = w;
        lastRealWord = w;
        surahsOnPageSet.add(w.surah);

        const ayahEndInfo = lastWordIdByAyah.get(`${w.surah}:${w.ayah}`);
        const isAyahMarker = ayahEndInfo && ayahEndInfo.id === w.id;

        if (isAyahMarker) {
          tokens.push({
            kind: 'ayah-end',
            id: `${w.surah}:${w.ayah}:end`,
            surah: w.surah,
            ayah: w.ayah,
          });
        } else {
          const cleanText = normalizeWordText(w.location, w.text);
          if (/[\uE000-\uF8FF]/.test(cleanText)) remainingPuaCount += 1;
          if (!cleanText) continue;
          tokens.push({
            kind: 'word',
            id: `${w.surah}:${w.ayah}:${w.position}`,
            surah: w.surah,
            ayah: w.ayah,
            position: w.position,
            text: cleanText,
          });
        }
      }

      if (tokens.length === 0) {
        emptyAyahLineCount += 1;
      }

      lines.push({
        lineNumber,
        type: 'ayah-line',
        isCentered,
        tokens,
      });
    }

    if (!firstRealWord || !lastRealWord) {
      throw new Error(`Page ${onlinePage} has no words!`);
    }

    const printPage = printPageByOnline.get(onlinePage) ?? onlinePage + 1;
    // Use the first word on the page to assign Para, matching standard 15-line printed Hafezi Mushaf
    const para = getParaForSurahAyah(firstRealWord.surah, firstRealWord.ayah);
    const surahsOnPage = Array.from(surahsOnPageSet).sort((a, b) => a - b);
    const primarySurah = surahsOnPage[0];
    const primarySurahMeta = SURAH_METADATA[primarySurah - 1];

    allPages.push({
      id: `p${onlinePage}`,
      onlinePage,
      printPage,
      para,
      pageInPara: 0, // populated right after grouping
      startSurah: firstRealWord.surah,
      startAyah: firstRealWord.ayah,
      endSurah: lastRealWord.surah,
      endAyah: lastRealWord.ayah,
      ayahRange: `${firstRealWord.surah}:${firstRealWord.ayah}-${lastRealWord.surah}:${lastRealWord.ayah}`,
      surahsOnPage,
      primarySurah,
      surahNameArabic: primarySurahMeta[0],
      surahNameBengali: primarySurahMeta[1],
      lineCount: lines.length,
      lines,
    });
  }

  // Group pages by Para and assign sequential 1-based pageInPara
  const pagesByPara = Array.from({ length: 30 }, () => []);
  for (const page of allPages) {
    pagesByPara[page.para - 1].push(page);
  }

  const paraDirectory = [];
  for (let p = 1; p <= 30; p += 1) {
    const list = pagesByPara[p - 1];
    list.forEach((page, idx) => {
      if (p === 1) {
        if (idx === 0) {
          page.pageInPara = -1;
          page.pageInParaLabel = 'ফাতিহা';
        } else if (idx === 1) {
          page.pageInPara = 0;
          page.pageInParaLabel = 'আলিফ-লাম-মীম';
        } else {
          page.pageInPara = idx - 1;
        }
      } else {
        page.pageInPara = idx + 1;
      }
    });
    const outFile = path.join(OUT_DIR, `para-${String(p).padStart(2, '0')}.json`);
    fs.writeFileSync(
      outFile,
      JSON.stringify({ para: p, pageCount: list.length, pages: list }),
      'utf8',
    );
    paraDirectory.push({
      para: p,
      startOnlinePage: list[0]?.onlinePage ?? 1,
      endOnlinePage: list[list.length - 1]?.onlinePage ?? 1,
      pageCount: list.length,
    });
  }

  const surahDirectory = SURAH_METADATA.map((meta, idx) => ({
    number: idx + 1,
    arabicName: meta[0],
    bengaliName: meta[1],
    revelationType: meta[2],
    ayahCount: meta[3],
    startOnlinePage: surahStartPage.get(idx + 1) ?? 1,
  }));

  const pageSummaries = allPages.map((p) => {
    const summary = {
      onlinePage: p.onlinePage,
      printPage: p.printPage,
      para: p.para,
      pageInPara: p.pageInPara,
      startSurah: p.startSurah,
      startAyah: p.startAyah,
      endSurah: p.endSurah,
      endAyah: p.endAyah,
      ayahRange: p.ayahRange,
      surahsOnPage: p.surahsOnPage,
      primarySurah: p.primarySurah,
      surahNameBengali: p.surahNameBengali,
    };
    if (p.pageInParaLabel) summary.pageInParaLabel = p.pageInParaLabel;
    return summary;
  });

  const indexManifest = {
    edition: 'Qudratullah Indo-Pak 15-Line Hafezi Mushaf',
    totalPages: allPages.length,
    totalParas: 30,
    totalSurahs: 114,
    generatedAt: new Date().toISOString(),
    paras: paraDirectory,
    surahs: surahDirectory,
    pages: pageSummaries,
  };

  fs.writeFileSync(path.join(OUT_DIR, 'index.json'), JSON.stringify(indexManifest), 'utf8');

  console.log('2) Generation complete!');
  console.log(`   Pages: ${allPages.length}`);
  console.log(`   Missing words: ${missingWordCount}`);
  console.log(`   Empty ayah lines: ${emptyAyahLineCount}`);
  console.log(`   Remaining PUA glyphs: ${remainingPuaCount}`);
  console.log('   Verify corrupted source pages:');
  for (const checkPage of [416, 423, 461]) {
    const p = allPages[checkPage - 1];
    console.log(
      `     onlinePage ${checkPage} (print ${p.printPage}): Para ${p.para} p.${p.pageInPara} | ${p.ayahRange} | ${p.surahNameBengali}`,
    );
  }
  console.log('   Verify Para 1, 27, 30 page counts:');
  for (const p of [1, 2, 6, 23, 27, 30]) {
    const d = paraDirectory[p - 1];
    console.log(`     Para ${p}: ${d.pageCount} pages (${d.startOnlinePage}..${d.endOnlinePage})`);
  }
  const idxSize = fs.statSync(path.join(OUT_DIR, 'index.json')).size;
  console.log(`   index.json size: ${(idxSize / 1024).toFixed(1)} KB`);
}

main();

import { getPageSummaryByAyah } from '../services/mushafLoader';

export interface SajdahLocation {
  id: string;
  surahNumber: number;
  surahNameBn: string;
  surahNameAr: string;
  ayahNumber: number;
  noteBn?: string;
}

export interface ResolvedSajdahLocation extends SajdahLocation {
  onlinePage: number;
  printPage: number;
  para: number;
  pageInPara: number;
}

/**
 * Standard 14 Hanafi / Indo-Pak Hafezi Quran Sajdah Tilawah positions
 * verified via Bada'i' al-Sana'i' (1/193–194) & Sharh al-Wiqayah (2/171–172).
 * Exact onlinePage/para/pageInPara are resolved dynamically from index.json.
 */
export const SAJDAH_LOCATIONS: readonly SajdahLocation[] = [
  { id: 'saj-7-206', surahNumber: 7, surahNameBn: 'সূরা আল-আরাফ', surahNameAr: 'الأعراف', ayahNumber: 206, noteBn: 'সূরার শেষ আয়াত' },
  { id: 'saj-13-15', surahNumber: 13, surahNameBn: 'সূরা আর-রাদ', surahNameAr: 'الرعد', ayahNumber: 15 },
  { id: 'saj-16-50', surahNumber: 16, surahNameBn: 'সূরা আন-নাহল', surahNameAr: 'النحل', ayahNumber: 50 },
  { id: 'saj-17-109', surahNumber: 17, surahNameBn: 'সূরা বনী ইসরাঈল', surahNameAr: 'الإسراء', ayahNumber: 109 },
  { id: 'saj-19-58', surahNumber: 19, surahNameBn: 'সূরা মারইয়াম', surahNameAr: 'مريم', ayahNumber: 58 },
  { id: 'saj-22-18', surahNumber: 22, surahNameBn: 'সূরা আল-হাজ্জ', surahNameAr: 'الحج', ayahNumber: 18, noteBn: 'হানাফি মতে প্রথম সিজদাহ' },
  { id: 'saj-25-60', surahNumber: 25, surahNameBn: 'সূরা আল-ফুরকান', surahNameAr: 'الفرقان', ayahNumber: 60 },
  { id: 'saj-27-26', surahNumber: 27, surahNameBn: 'সূরা আন-নামল', surahNameAr: 'النمل', ayahNumber: 26 },
  { id: 'saj-32-15', surahNumber: 32, surahNameBn: 'সূরা আস-সাজদাহ', surahNameAr: 'السجدة', ayahNumber: 15 },
  { id: 'saj-38-24', surahNumber: 38, surahNameBn: 'সূরা সোয়াদ', surahNameAr: 'ص', ayahNumber: 24, noteBn: 'হানাফি মতে ওয়াজিব সিজদাহ' },
  { id: 'saj-41-38', surahNumber: 41, surahNameBn: 'সূরা হা-মীম সাজদাহ', surahNameAr: 'فصلت', ayahNumber: 38, noteBn: '“وَهُمْ لَا يَسْأَمُونَ” পর্যন্ত' },
  { id: 'saj-53-62', surahNumber: 53, surahNameBn: 'সূরা আন-নাজম', surahNameAr: 'النجم', ayahNumber: 62, noteBn: 'সূরার শেষ আয়াত' },
  { id: 'saj-84-21', surahNumber: 84, surahNameBn: 'সূরা আল-ইনশিকাক', surahNameAr: 'الانشقاق', ayahNumber: 21 },
  { id: 'saj-96-19', surahNumber: 96, surahNameBn: 'সূরা আল-আলাক', surahNameAr: 'العلق', ayahNumber: 19, noteBn: 'সূরার শেষ আয়াত' },
];

export function resolveSajdahsInOnlineRange(
  startOnline: number,
  endOnline: number,
): ResolvedSajdahLocation[] {
  const results: ResolvedSajdahLocation[] = [];
  for (const item of SAJDAH_LOCATIONS) {
    const summary = getPageSummaryByAyah(item.surahNumber, item.ayahNumber);
    if (!summary) continue;
    if (summary.onlinePage >= startOnline && summary.onlinePage <= endOnline) {
      results.push({
        ...item,
        onlinePage: summary.onlinePage,
        printPage: summary.printPage,
        para: summary.para,
        pageInPara: summary.pageInPara,
      });
    }
  }
  return results;
}

export type ThemeMode = 'white' | 'ivory' | 'dark';

export type ZoomPercent = number;

export const MIN_ZOOM_PERCENT = 100;
export const MAX_ZOOM_PERCENT = 220;

export const ZOOM_STEPS: readonly number[] = [100, 115, 130, 150, 175, 200];

export type FontScale = ZoomPercent;

export type AppView = 'mushaf' | 'heatmap' | 'tarawih';

export type LukmaTestMode = 'full' | 'first-word' | 'weak-only';

export type WordMarkType = 'harakat' | 'harf' | 'word' | 'lukma';

export type WordMarkStatus = 'active' | 'improving' | 'archived';

export interface WordMarkRecord {
  wordId: string;
  pageId: string;
  para: number;
  pageInPara: number;
  pageInParaLabel?: string;
  onlinePage?: number;
  markType: WordMarkType;
  status: WordMarkStatus;
  correctStreak: number;
  requiredStreak: number;
  recurringCount: number;
  updatedAt: number;
}

export interface ParaRevisionLog {
  para: number;
  lastRevisedAt: number | null;
  revisionCount: number;
}

export type TarawihScheduleMode = '27-night' | 'custom';

export type CoHafizSplit = 'full' | 'first-10' | 'last-10' | '4-4-odd' | '4-4-even';

export interface TarawihStateRecord {
  id: 'default';
  scheduleMode: TarawihScheduleMode;
  customNights: number;
  currentNight: number;
  coHafizSplit: CoHafizSplit;
  checkedMutashabihatIds: string[];
  pinnedMutashabihatIds: string[];
}

export interface MarkMeta {
  type: WordMarkType;
  labelBn: string;
  shortDescBn: string;
  requiredStreak: number;
  color: string;
  colorDark: string;
  bgSoft: string;
}

export interface MushafWordToken {
  kind: 'word';
  id: string;
  surah: number;
  ayah: number;
  position: number;
  text: string;
}

export interface MushafAyahEndToken {
  kind: 'ayah-end';
  id: string;
  surah: number;
  ayah: number;
}

export type MushafLineToken = MushafWordToken | MushafAyahEndToken;

export interface RukuAnnotation {
  numberInSurah: number;
  totalInSurah: number;
  labelBn: string;
}

export interface SurahHeaderLine {
  lineNumber: number;
  type: 'surah-header';
  isCentered?: boolean;
  surahNumber: number;
  arabicName: string;
  bengaliName: string;
  revelationType: 'مكية' | 'مدنية';
  ayahCount: number;
  ruku?: RukuAnnotation;
}

export interface BismillahLine {
  lineNumber: number;
  type: 'bismillah';
  isCentered?: boolean;
  text: string;
  ruku?: RukuAnnotation;
}

export interface AyahLine {
  lineNumber: number;
  type: 'ayah-line';
  isCentered?: boolean;
  tokens: MushafLineToken[];
  ruku?: RukuAnnotation;
}

export type MushafLine = SurahHeaderLine | BismillahLine | AyahLine;

export interface MushafPageData {
  id: string;
  onlinePage: number;
  printPage: number;
  para: number;
  pageInPara: number;
  pageInParaLabel?: string;
  startSurah: number;
  startAyah: number;
  endSurah: number;
  endAyah: number;
  ayahRange: string;
  surahsOnPage: number[];
  primarySurah: number;
  surahNameArabic: string;
  surahNameBengali: string;
  lineCount: number;
  lines: MushafLine[];
}

export interface MushafParaInfo {
  para: number;
  startOnlinePage: number;
  endOnlinePage: number;
  pageCount: number;
}

export interface MushafSurahInfo {
  number: number;
  arabicName: string;
  bengaliName: string;
  revelationType: 'مكية' | 'مدنية';
  ayahCount: number;
  startOnlinePage: number;
}

export interface MushafPageSummary {
  onlinePage: number;
  printPage: number;
  para: number;
  pageInPara: number;
  pageInParaLabel?: string;
  startSurah: number;
  startAyah: number;
  endSurah: number;
  endAyah: number;
  ayahRange: string;
  surahsOnPage: number[];
  primarySurah: number;
  surahNameBengali: string;
}

export interface MushafIndexManifest {
  edition: string;
  totalPages: number;
  totalParas: number;
  totalSurahs: number;
  generatedAt: string;
  paras: MushafParaInfo[];
  surahs: MushafSurahInfo[];
  pages: MushafPageSummary[];
}

export interface MushafParaChunk {
  para: number;
  pageCount: number;
  pages: MushafPageData[];
}

export interface MutashabihatMatch {
  surah: number;
  ayah: number;
  onlinePage: number;
  printPage: number;
  para: number;
  pageInPara: number;
  pageInParaLabel?: string;
  surahName: string;
  text: string;
  isSingleWordMatch: boolean;
  sourceDiffIdx: number[];
  targetDiffIdx: number[];
  note?: string;
}

export interface AyahMutashabihatData {
  surah: number;
  ayah: number;
  onlinePage: number;
  printPage: number;
  para: number;
  pageInPara: number;
  pageInParaLabel?: string;
  surahName: string;
  text: string;
  matches: MutashabihatMatch[];
}

export interface MutashabihatParaChunk {
  para: number;
  ayahCount: number;
  ayahs: Record<string, AyahMutashabihatData>;
}

export interface MutashabihatIndexManifest {
  source: string;
  totalAyahs: number;
  totalUniquePairs: number;
  totalSingleWordPairs: number;
  pagesWithMatches: number;
  generatedAt: string;
  pageCounts: Record<string, number>;
  paras: Array<{ para: number; ayahCount: number; sizeKb: number }>;
}

export interface MutashabihatRangePair {
  pairKey: string;
  source: AyahMutashabihatData;
  match: MutashabihatMatch;
  isIntraNight: boolean;
}

export interface ReturnStackEntry {
  onlinePage: number;
  paraNumber: number;
  pageInPara: number;
  pageInParaLabel?: string;
  highlightedAyah?: number | null;
  fromView?: AppView;
}

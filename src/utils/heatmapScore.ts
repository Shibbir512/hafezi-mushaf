import type { ParaRevisionLog, WordMarkRecord, WordMarkType } from '../types/mushaf';

export type HeatmapStatus = 'strong' | 'stale' | 'moderate' | 'high-risk';
export type HeatmapFilter = 'all' | 'lukma' | 'harakat-harf' | 'stale';

export interface ParaHeatmapSummary {
  para: number;
  weightedScore: number;
  activeCount: number;
  improvingCount: number;
  archivedCount: number;
  lukmaCount: number;
  wordCount: number;
  harfCount: number;
  harakatCount: number;
  daysSinceRevision: number | null;
  revisionCount: number;
  lastRevisedAt: number | null;
  isStale: boolean;
  status: HeatmapStatus;
  pageMarks: Record<number, WordMarkRecord[]>;
}

const DAY_MS = 24 * 60 * 60 * 1000;
const STALE_THRESHOLD_DAYS = 21;

const MARK_WEIGHTS: Record<WordMarkType, number> = {
  lukma: 4,
  word: 3,
  harf: 1.5,
  harakat: 1,
};

export function computeParaSummaries(
  marks: Record<string, WordMarkRecord>,
  paraLogs: Record<number, ParaRevisionLog>,
  now = Date.now(),
): ParaHeatmapSummary[] {
  const buckets: Array<Record<number, WordMarkRecord[]>> = Array.from(
    { length: 31 },
    () => ({}),
  );
  const scoreByPara = new Array<number>(31).fill(0);
  const activeCount = new Array<number>(31).fill(0);
  const improvingCount = new Array<number>(31).fill(0);
  const archivedCount = new Array<number>(31).fill(0);
  const lukmaCount = new Array<number>(31).fill(0);
  const wordCount = new Array<number>(31).fill(0);
  const harfCount = new Array<number>(31).fill(0);
  const harakatCount = new Array<number>(31).fill(0);

  for (const mark of Object.values(marks)) {
    if (mark.para < 1 || mark.para > 30) continue;
    const p = mark.para;

    if (mark.status === 'archived') {
      archivedCount[p] += 1;
      continue;
    }

    const factor = mark.status === 'improving' ? 0.5 : 1;
    scoreByPara[p] += MARK_WEIGHTS[mark.markType] * factor;

    if (mark.status === 'improving') {
      improvingCount[p] += 1;
    } else {
      activeCount[p] += 1;
    }

    if (mark.markType === 'lukma') lukmaCount[p] += 1;
    else if (mark.markType === 'word') wordCount[p] += 1;
    else if (mark.markType === 'harf') harfCount[p] += 1;
    else if (mark.markType === 'harakat') harakatCount[p] += 1;

    if (!buckets[p][mark.pageInPara]) {
      buckets[p][mark.pageInPara] = [];
    }
    buckets[p][mark.pageInPara].push(mark);
  }

  const summaries: ParaHeatmapSummary[] = [];

  for (let para = 1; para <= 30; para += 1) {
    const log = paraLogs[para];
    const lastRevisedAt = log?.lastRevisedAt ?? null;
    const revisionCount = log?.revisionCount ?? 0;
    const daysSinceRevision =
      lastRevisedAt === null ? null : Math.max(0, Math.floor((now - lastRevisedAt) / DAY_MS));
    const isStale = daysSinceRevision === null || daysSinceRevision > STALE_THRESHOLD_DAYS;
    const weightedScore = Math.round(scoreByPara[para] * 10) / 10;

    let status: HeatmapStatus = 'strong';
    if (lukmaCount[para] > 0 || wordCount[para] > 0 || weightedScore >= 3.5) {
      status = 'high-risk';
    } else if (harfCount[para] > 0 || harakatCount[para] > 0 || weightedScore > 0) {
      status = 'moderate';
    } else if (isStale) {
      status = 'stale';
    }

    summaries.push({
      para,
      weightedScore,
      activeCount: activeCount[para],
      improvingCount: improvingCount[para],
      archivedCount: archivedCount[para],
      lukmaCount: lukmaCount[para],
      wordCount: wordCount[para],
      harfCount: harfCount[para],
      harakatCount: harakatCount[para],
      daysSinceRevision,
      revisionCount,
      lastRevisedAt,
      isStale,
      status,
      pageMarks: buckets[para],
    });
  }

  return summaries;
}

export function matchesHeatmapFilter(
  summary: ParaHeatmapSummary,
  filter: HeatmapFilter,
): boolean {
  if (filter === 'all') return true;
  if (filter === 'lukma') return summary.lukmaCount > 0 || summary.wordCount > 0;
  if (filter === 'harakat-harf') return summary.harakatCount > 0 || summary.harfCount > 0;
  if (filter === 'stale') return summary.isStale;
  return true;
}

export function getHeatmapTileColors(status: HeatmapStatus, isDark: boolean) {
  if (status === 'high-risk') {
    return isDark
      ? { bg: 'rgba(190, 18, 60, 0.24)', border: 'rgba(244, 63, 94, 0.5)', accent: '#FB7185' }
      : { bg: 'rgba(190, 18, 60, 0.09)', border: 'rgba(190, 18, 60, 0.42)', accent: '#BE123C' };
  }
  if (status === 'moderate') {
    return isDark
      ? { bg: 'rgba(217, 119, 6, 0.22)', border: 'rgba(245, 158, 11, 0.48)', accent: '#FBBF24' }
      : { bg: 'rgba(217, 119, 6, 0.10)', border: 'rgba(217, 119, 6, 0.42)', accent: '#B45309' };
  }
  if (status === 'stale') {
    return isDark
      ? { bg: 'rgba(148, 163, 184, 0.14)', border: 'rgba(148, 163, 184, 0.35)', accent: '#94A3B8' }
      : { bg: 'rgba(148, 163, 184, 0.14)', border: 'rgba(100, 116, 139, 0.35)', accent: '#475569' };
  }
  return isDark
    ? { bg: 'rgba(20, 184, 166, 0.16)', border: 'rgba(20, 184, 166, 0.42)', accent: '#2DD4BF' }
    : { bg: 'rgba(15, 92, 122, 0.08)', border: 'rgba(15, 92, 122, 0.32)', accent: '#0F5C7A' };
}

export const HEATMAP_STATUS_LABELS_BN: Record<HeatmapStatus, string> = {
  strong: 'মজবুত',
  stale: 'দীর্ঘদিন পড়া হয়নি',
  moderate: 'হরকত/হরফ',
  'high-risk': 'লুকমা/ঝুঁকিপূর্ণ',
};

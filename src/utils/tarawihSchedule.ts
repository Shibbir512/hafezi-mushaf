import type {
  CoHafizSplit,
  MushafIndexManifest,
  MushafPageSummary,
  TarawihScheduleMode,
} from '../types/mushaf';
import { formatParaPage, toBengaliDigits } from './numerals';

export interface RakaatSlot {
  rakaat: number;
  start: MushafPageSummary;
  end: MushafPageSummary;
  assignedToUser: boolean;
}

export interface TarawihNightPlan {
  night: number;
  totalNights: number;
  startOnline: number;
  endOnline: number;
  totalPages: number;
  start: MushafPageSummary;
  end: MushafPageSummary;
  paraLabel: string;
  rakaatSlots: RakaatSlot[];
  assignedPages: Array<{ start: MushafPageSummary; end: MushafPageSummary; rakaatRangeLabel: string }>;
  assignedOnlineRanges: Array<{ start: number; end: number }>;
}

export function formatSummaryParaPage(summary: MushafPageSummary): string {
  return formatParaPage(summary.para, summary.pageInPara, summary.pageInParaLabel);
}

export function isRakaatAssigned(rakaat: number, split: CoHafizSplit): boolean {
  if (split === 'full') return true;
  if (split === 'first-10') return rakaat <= 10;
  if (split === 'last-10') return rakaat >= 11;
  const blockIndex = Math.floor((rakaat - 1) / 4); // 0..4 (1-4, 5-8, 9-12, 13-16, 17-20)
  if (split === '4-4-odd') return blockIndex % 2 === 0;
  return blockIndex % 2 === 1;
}

/**
 * Computes exact real onlinePage range (1..610) using the live Mushaf index manifest.
 *
 * Bangladesh 27-Night Standard:
 *   - Nights 1–6: 1.5 Para/night (covering Paras 1–9 cleanly via real Para boundaries)
 *   - Nights 7–27: 1.0 Para/night (covering Paras 10–30 cleanly via real Para boundaries)
 *
 * Custom Nights:
 *   Distributes all 610 pages evenly across customNights so the last night ends at Page 610.
 */
export function getNightRange(
  manifest: MushafIndexManifest,
  scheduleMode: TarawihScheduleMode,
  customNights: number,
  night: number,
): { totalNights: number; startOnline: number; endOnline: number } {
  const totalPagesAll = manifest.totalPages; // 610

  if (scheduleMode === '27-night') {
    const totalNights = 27;
    const safeNight = Math.max(1, Math.min(totalNights, night));

    if (safeNight <= 6) {
      const p9End = manifest.paras[8]?.endOnlinePage ?? 181;
      const startOnline = Math.floor(((safeNight - 1) * p9End) / 6) + 1;
      const endOnline = safeNight === 6 ? p9End : Math.floor((safeNight * p9End) / 6);
      return { totalNights, startOnline, endOnline };
    }

    // Nights 7..27 map 1-to-1 to real Paras 10..30!
    const targetPara = safeNight + 3; // 7->10, 24->27, 27->30
    const paraInfo = manifest.paras[targetPara - 1];
    return {
      totalNights,
      startOnline: paraInfo?.startOnlinePage ?? 1,
      endOnline: paraInfo?.endOnlinePage ?? totalPagesAll,
    };
  }

  const totalNights = Math.max(5, Math.min(60, Math.round(customNights || 20)));
  const safeNight = Math.max(1, Math.min(totalNights, night));
  const startOnline = Math.floor(((safeNight - 1) * totalPagesAll) / totalNights) + 1;
  const endOnline =
    safeNight === totalNights
      ? totalPagesAll
      : Math.floor((safeNight * totalPagesAll) / totalNights);
  return { totalNights, startOnline, endOnline };
}

export function buildTarawihNightPlan(
  manifest: MushafIndexManifest,
  scheduleMode: TarawihScheduleMode,
  customNights: number,
  night: number,
  coHafizSplit: CoHafizSplit,
): TarawihNightPlan {
  const { totalNights, startOnline, endOnline } = getNightRange(
    manifest,
    scheduleMode,
    customNights,
    night,
  );
  const totalPages = endOnline - startOnline + 1;
  const start = manifest.pages[startOnline - 1] ?? manifest.pages[0];
  const end = manifest.pages[endOnline - 1] ?? manifest.pages[manifest.pages.length - 1];

  const paraRatio =
    scheduleMode === '27-night' ? (night <= 6 ? 1.5 : 1) : totalPages / 20;
  const paraLabel = Number.isInteger(paraRatio)
    ? `${toBengaliDigits(paraRatio)} পারা`
    : `${toBengaliDigits(paraRatio.toFixed(1))} পারা`;

  const rakaatSlots: RakaatSlot[] = [];
  for (let r = 1; r <= 20; r += 1) {
    const relStart = Math.floor(((r - 1) * totalPages) / 20);
    const relEnd = Math.max(relStart, Math.floor((r * totalPages) / 20) - 1);
    const sOnline = Math.min(endOnline, startOnline + relStart);
    const eOnline = Math.min(endOnline, startOnline + relEnd);
    rakaatSlots.push({
      rakaat: r,
      start: manifest.pages[sOnline - 1] ?? start,
      end: manifest.pages[eOnline - 1] ?? end,
      assignedToUser: isRakaatAssigned(r, coHafizSplit),
    });
  }

  const assignedPages: TarawihNightPlan['assignedPages'] = [];
  const assignedOnlineRanges: Array<{ start: number; end: number }> = [];

  let blockStart: number | null = null;
  for (let i = 0; i <= rakaatSlots.length; i += 1) {
    const slot = rakaatSlots[i];
    if (slot?.assignedToUser && blockStart === null) {
      blockStart = i;
    } else if ((!slot || !slot.assignedToUser) && blockStart !== null) {
      const first = rakaatSlots[blockStart];
      const last = rakaatSlots[i - 1];
      assignedPages.push({
        start: first.start,
        end: last.end,
        rakaatRangeLabel: `রাকাত ${toBengaliDigits(first.rakaat)}–${toBengaliDigits(last.rakaat)}`,
      });
      assignedOnlineRanges.push({
        start: first.start.onlinePage,
        end: last.end.onlinePage,
      });
      blockStart = null;
    }
  }

  return {
    night: Math.max(1, Math.min(totalNights, night)),
    totalNights,
    startOnline,
    endOnline,
    totalPages,
    start,
    end,
    paraLabel,
    rakaatSlots,
    assignedPages,
    assignedOnlineRanges,
  };
}

export function isOnlinePageInRanges(
  onlinePage: number,
  ranges: Array<{ start: number; end: number }>,
): boolean {
  return ranges.some((range) => onlinePage >= range.start && onlinePage <= range.end);
}

export const CO_HAFIZ_OPTIONS: readonly { value: CoHafizSplit; labelBn: string }[] = [
  { value: 'full', labelBn: 'পুরো ২০ রাকাত' },
  { value: 'first-10', labelBn: 'প্রথম ১০ রাকাত' },
  { value: 'last-10', labelBn: 'শেষ ১০ রাকাত' },
  { value: '4-4-odd', labelBn: '৪-৪ পালা (১ম)' },
  { value: '4-4-even', labelBn: '৪-৪ পালা (২য়)' },
];

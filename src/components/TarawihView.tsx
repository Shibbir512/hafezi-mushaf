import { memo, useEffect, useMemo, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  ChevronUp,
  Pin,
  Check,
  ArrowUpRight,
  Sparkles,
  Plus,
  X,
  AlertTriangle,
  BookOpen,
} from 'lucide-react';
import { useTheme } from '../context/ThemeContext';
import { MARK_META_LIST } from '../data/markMeta';
import { resolveSajdahsInOnlineRange } from '../data/sajdahList';
import { getMutashabihatForPageRange } from '../services/mutashabihatLoader';
import type {
  CoHafizSplit,
  MushafIndexManifest,
  MutashabihatRangePair,
  TarawihStateRecord,
  WordMarkRecord,
  WordMarkType,
} from '../types/mushaf';
import { formatPageInPara, formatParaPage, toBengaliDigits } from '../utils/numerals';
import {
  buildTarawihNightPlan,
  CO_HAFIZ_OPTIONS,
  formatSummaryParaPage,
  isOnlinePageInRanges,
} from '../utils/tarawihSchedule';

interface TarawihViewProps {
  manifest: MushafIndexManifest;
  tarawihState: TarawihStateRecord;
  marks: Record<string, WordMarkRecord>;
  onUpdateTarawihState: (next: TarawihStateRecord) => void;
  onJumpToOnlinePage: (onlinePage: number, ayahNumber?: number) => void;
  onQuickLogMark: (para: number, pageInPara: number, onlinePage: number, markType: WordMarkType) => void;
}

interface BriefingCardItem {
  pair: MutashabihatRangePair;
  priority: number;
  reasonBn: string;
  isPinned: boolean;
}

function renderIndexedDiff(text: string, diffIdx: number[], variant: 'source' | 'target') {
  const diffSet = new Set(diffIdx);
  const words = text.split(/\s+/);
  const cls = variant === 'source' ? 'diff-token-source' : 'diff-token-target';

  return (
    <p
      className="arabic-script text-right text-[18px] leading-[1.85]"
      dir="rtl"
      style={{ color: 'var(--color-text)' }}
    >
      {words.map((word, idx) => (
        <span key={`${idx}-${word}`}>
          {diffSet.has(idx) ? <span className={cls}>{word}</span> : <span>{word}</span>}
          {idx < words.length - 1 ? ' ' : ''}
        </span>
      ))}
    </p>
  );
}

const DECK_PAGE_SIZE = 15;

export const TarawihView = memo(function TarawihView({
  manifest,
  tarawihState,
  marks,
  onUpdateTarawihState,
  onJumpToOnlinePage,
  onQuickLogMark,
}: TarawihViewProps) {
  const { theme } = useTheme();
  const isDark = theme === 'dark';

  const [showRakaatBreakdown, setShowRakaatBreakdown] = useState(false);
  const [isQuickLogOpen, setIsQuickLogOpen] = useState(false);
  const [includeSingleWord, setIncludeSingleWord] = useState(false);
  const [visibleLimit, setVisibleLimit] = useState(DECK_PAGE_SIZE);
  const [rangePairs, setRangePairs] = useState<MutashabihatRangePair[]>([]);
  const [isLoadingDeck, setIsLoadingDeck] = useState(false);

  const [logPara, setLogPara] = useState<number>(1);
  const [logPage, setLogPage] = useState<number>(1);
  const [logType, setLogType] = useState<WordMarkType>('lukma');

  const plan = useMemo(
    () =>
      buildTarawihNightPlan(
        manifest,
        tarawihState.scheduleMode,
        tarawihState.customNights,
        tarawihState.currentNight,
        tarawihState.coHafizSplit,
      ),
    [
      manifest,
      tarawihState.scheduleMode,
      tarawihState.customNights,
      tarawihState.currentNight,
      tarawihState.coHafizSplit,
    ],
  );

  // Load real offline Mutashabihat pairs for tonight's range
  useEffect(() => {
    let active = true;
    setIsLoadingDeck(true);
    setVisibleLimit(DECK_PAGE_SIZE);

    getMutashabihatForPageRange(plan.startOnline, plan.endOnline, manifest)
      .then((pairs) => {
        if (!active) return;
        setRangePairs(pairs);
        setIsLoadingDeck(false);
      })
      .catch((error) => {
        console.error('Failed to load Tarawih Mutashabihat:', error);
        if (active) {
          setRangePairs([]);
          setIsLoadingDeck(false);
        }
      });

    return () => {
      active = false;
    };
  }, [plan.startOnline, plan.endOnline, manifest]);

  const tonightSajdahs = useMemo(() => {
    const allInNight = resolveSajdahsInOnlineRange(plan.startOnline, plan.endOnline);
    return allInNight.filter((s) =>
      isOnlinePageInRanges(s.onlinePage, plan.assignedOnlineRanges),
    );
  }, [plan.startOnline, plan.endOnline, plan.assignedOnlineRanges]);

  // Prioritize:
  // 1. Intra-night similarities (both source & target inside assigned ranges)
  // 2. Linked to active lukma/word marks in IndexedDB
  // 3. User-pinned alerts
  const briefingDeck = useMemo<BriefingCardItem[]>(() => {
    const pinnedSet = new Set(tarawihState.pinnedMutashabihatIds);
    const weakAyahKeys = new Set<string>();
    const weakOnlinePages = new Set<number>();

    for (const mark of Object.values(marks)) {
      if (mark.status === 'archived') continue;
      if (mark.markType === 'lukma' || mark.markType === 'word') {
        if (mark.onlinePage) weakOnlinePages.add(mark.onlinePage);
        const parts = mark.wordId.split(':');
        if (parts.length >= 2 && !Number.isNaN(Number(parts[0]))) {
          weakAyahKeys.add(`${parts[0]}:${parts[1]}`);
        }
      }
    }

    const items: BriefingCardItem[] = [];
    for (const pair of rangePairs) {
      if (!includeSingleWord && pair.match.isSingleWordMatch) continue;

      const srcInAssigned = isOnlinePageInRanges(pair.source.onlinePage, plan.assignedOnlineRanges);
      const tgtInAssigned = isOnlinePageInRanges(pair.match.onlinePage, plan.assignedOnlineRanges);
      if (!srcInAssigned && !tgtInAssigned) continue;

      const isPinned = pinnedSet.has(pair.pairKey);
      const isIntraNight = srcInAssigned && tgtInAssigned;
      const srcKey = `${pair.source.surah}:${pair.source.ayah}`;
      const tgtKey = `${pair.match.surah}:${pair.match.ayah}`;
      const hasWeakMark =
        weakAyahKeys.has(srcKey) ||
        weakAyahKeys.has(tgtKey) ||
        weakOnlinePages.has(pair.source.onlinePage) ||
        weakOnlinePages.has(pair.match.onlinePage);

      let priority = 4;
      let reasonBn = 'আজকের অংশে অন্তর্ভুক্ত';
      if (isIntraNight) {
        priority = 1;
        reasonBn = 'একই রাতে একাধিক মিল';
      } else if (hasWeakMark) {
        priority = 2;
        reasonBn = 'পূর্বের লুকমা/শব্দ সম্পর্কিত';
      } else if (isPinned) {
        priority = 3;
        reasonBn = 'তারাবীহ সতর্কতা';
      }

      items.push({ pair, priority, reasonBn, isPinned });
    }

    return items.sort(
      (a, b) =>
        a.priority - b.priority ||
        a.pair.source.onlinePage - b.pair.source.onlinePage ||
        a.pair.source.ayah - b.pair.source.ayah,
    );
  }, [
    rangePairs,
    includeSingleWord,
    plan.assignedOnlineRanges,
    marks,
    tarawihState.pinnedMutashabihatIds,
  ]);

  const checkedSet = useMemo(
    () => new Set(tarawihState.checkedMutashabihatIds),
    [tarawihState.checkedMutashabihatIds],
  );
  const completedCount = briefingDeck.filter((item) => checkedSet.has(item.pair.pairKey)).length;
  const progressPercent =
    briefingDeck.length > 0 ? Math.round((completedCount / briefingDeck.length) * 100) : 0;

  const setNight = (nextNight: number) => {
    const clamped = Math.max(1, Math.min(plan.totalNights, nextNight));
    onUpdateTarawihState({ ...tarawihState, currentNight: clamped });
  };

  const toggleChecked = (pairKey: string) => {
    const exists = checkedSet.has(pairKey);
    const nextIds = exists
      ? tarawihState.checkedMutashabihatIds.filter((id) => id !== pairKey)
      : [...tarawihState.checkedMutashabihatIds, pairKey];
    onUpdateTarawihState({ ...tarawihState, checkedMutashabihatIds: nextIds });
  };

  const togglePinned = (pairKey: string) => {
    const exists = tarawihState.pinnedMutashabihatIds.includes(pairKey);
    const nextIds = exists
      ? tarawihState.pinnedMutashabihatIds.filter((id) => id !== pairKey)
      : [...tarawihState.pinnedMutashabihatIds, pairKey];
    onUpdateTarawihState({ ...tarawihState, pinnedMutashabihatIds: nextIds });
  };

  const openQuickLogModal = () => {
    const firstRange = plan.assignedOnlineRanges[0];
    const startSummary = manifest.pages[(firstRange?.start ?? plan.startOnline) - 1] ?? plan.start;
    setLogPara(startSummary.para);
    setLogPage(startSummary.pageInPara);
    setLogType('lukma');
    setIsQuickLogOpen(true);
  };

  const assignedParaOptions = useMemo(() => {
    const set = new Set<number>();
    for (const range of plan.assignedOnlineRanges) {
      const s = manifest.pages[range.start - 1]?.para ?? 1;
      const e = manifest.pages[range.end - 1]?.para ?? s;
      for (let p = s; p <= e; p += 1) {
        set.add(p);
      }
    }
    return Array.from(set).sort((a, b) => a - b);
  }, [manifest.pages, plan.assignedOnlineRanges]);

  const logParaInfo = manifest.paras[logPara - 1];
  const logParaPages = useMemo(() => {
    if (!logParaInfo) return [];
    const list = [];
    for (let o = logParaInfo.startOnlinePage; o <= logParaInfo.endOnlinePage; o += 1) {
      const s = manifest.pages[o - 1];
      if (s) list.push(s);
    }
    return list;
  }, [logParaInfo, manifest.pages]);
  const visibleDeck = briefingDeck.slice(0, visibleLimit);

  return (
    <section aria-label="তারাবীহ ও খতম প্রস্তুতি মোড" className="flex flex-col gap-3 pb-4">
      {/* Schedule Mode & Night Control Card */}
      <div
        className="rounded-2xl border p-4"
        style={{
          backgroundColor: 'var(--color-surface)',
          borderColor: 'var(--color-accent-border-soft)',
        }}
      >
        <div className="flex items-start justify-between gap-2">
          <div>
            <h2 className="text-[16px] font-bold leading-snug">তারাবীহ ও খতম প্রস্তুতি</h2>
            <p className="mt-0.5 text-[11px]" style={{ color: 'var(--color-text-muted)' }}>
              {tarawihState.scheduleMode === '27-night'
                ? '২৭ রাত: রাত ১–৬ (১.৫ পারা) · রাত ৭–২৭ (১ পারা) — ৬১০ পৃষ্ঠা'
                : `কাস্টম খতম: ${toBengaliDigits(plan.totalNights)} রাতে ৬১০ পৃষ্ঠা`}
            </p>
          </div>
          <button
            type="button"
            onClick={openQuickLogModal}
            className="inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1.5 text-[11px] font-semibold leading-none transition-opacity hover:opacity-90 active:scale-95"
            style={{
              backgroundColor: 'var(--color-cartouche-bg)',
              color: 'var(--color-cartouche-text)',
            }}
          >
            <Plus className="h-3.5 w-3.5" strokeWidth={2.2} />
            <span>দ্রুত ভুল লগ</span>
          </button>
        </div>

        {/* Mode Switcher */}
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() =>
              onUpdateTarawihState({
                ...tarawihState,
                scheduleMode: '27-night',
                currentNight: Math.min(27, tarawihState.currentNight),
              })
            }
            aria-pressed={tarawihState.scheduleMode === '27-night'}
            className="rounded-full border px-3 py-1 text-[11.5px] font-medium transition-colors"
            style={{
              backgroundColor:
                tarawihState.scheduleMode === '27-night'
                  ? 'var(--color-accent-soft)'
                  : 'var(--color-surface-subtle)',
              borderColor:
                tarawihState.scheduleMode === '27-night'
                  ? 'var(--color-accent)'
                  : 'var(--color-accent-border-soft)',
              color:
                tarawihState.scheduleMode === '27-night'
                  ? 'var(--color-accent)'
                  : 'var(--color-text-muted)',
            }}
          >
            ২৭ রাত (স্ট্যান্ডার্ড)
          </button>

          <button
            type="button"
            onClick={() =>
              onUpdateTarawihState({
                ...tarawihState,
                scheduleMode: 'custom',
                currentNight: Math.min(tarawihState.customNights, tarawihState.currentNight),
              })
            }
            aria-pressed={tarawihState.scheduleMode === 'custom'}
            className="rounded-full border px-3 py-1 text-[11.5px] font-medium transition-colors"
            style={{
              backgroundColor:
                tarawihState.scheduleMode === 'custom'
                  ? 'var(--color-accent-soft)'
                  : 'var(--color-surface-subtle)',
              borderColor:
                tarawihState.scheduleMode === 'custom'
                  ? 'var(--color-accent)'
                  : 'var(--color-accent-border-soft)',
              color:
                tarawihState.scheduleMode === 'custom'
                  ? 'var(--color-accent)'
                  : 'var(--color-text-muted)',
            }}
          >
            কাস্টম রাত
          </button>

          {tarawihState.scheduleMode === 'custom' ? (
            <div
              className="inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px]"
              style={{ borderColor: 'var(--color-accent-border-soft)' }}
            >
              <button
                type="button"
                aria-label="রাত কমান"
                onClick={() =>
                  onUpdateTarawihState({
                    ...tarawihState,
                    customNights: Math.max(5, tarawihState.customNights - 1),
                    currentNight: Math.min(
                      Math.max(5, tarawihState.customNights - 1),
                      tarawihState.currentNight,
                    ),
                  })
                }
                className="px-1 font-bold"
              >
                −
              </button>
              <span className="font-semibold tabular-nums">
                {toBengaliDigits(tarawihState.customNights)} রাত
              </span>
              <button
                type="button"
                aria-label="রাত বাড়ান"
                onClick={() =>
                  onUpdateTarawihState({
                    ...tarawihState,
                    customNights: Math.min(60, tarawihState.customNights + 1),
                  })
                }
                className="px-1 font-bold"
              >
                +
              </button>
            </div>
          ) : null}
        </div>

        {/* Night Stepper */}
        <div
          className="mt-3 flex items-center justify-between rounded-xl border p-2.5"
          style={{
            backgroundColor: 'var(--color-surface-subtle)',
            borderColor: 'var(--color-accent-border-soft)',
          }}
        >
          <button
            type="button"
            disabled={plan.night <= 1}
            onClick={() => setNight(plan.night - 1)}
            aria-label="পূর্ববর্তী রাত"
            className="inline-flex h-8 w-8 items-center justify-center rounded-full border disabled:opacity-30"
            style={{
              borderColor: 'var(--color-accent-border-soft)',
              color: 'var(--color-accent)',
            }}
          >
            <ChevronLeft className="h-4 w-4" />
          </button>

          <div className="text-center">
            <div className="text-[13.5px] font-bold" style={{ color: 'var(--color-text)' }}>
              {toBengaliDigits(plan.night)}তম রাত ({plan.paraLabel} ·{' '}
              {toBengaliDigits(plan.totalPages)} পৃ.)
            </div>
            <div className="mt-0.5 text-[11.5px] font-medium" style={{ color: 'var(--color-accent)' }}>
              {formatSummaryParaPage(plan.start)} → {formatSummaryParaPage(plan.end)}
            </div>
          </div>

          <button
            type="button"
            disabled={plan.night >= plan.totalNights}
            onClick={() => setNight(plan.night + 1)}
            aria-label="পরবর্তী রাত"
            className="inline-flex h-8 w-8 items-center justify-center rounded-full border disabled:opacity-30"
            style={{
              borderColor: 'var(--color-accent-border-soft)',
              color: 'var(--color-accent)',
            }}
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>

        {/* Direct Jump to Tonight's Start Page */}
        <button
          type="button"
          onClick={() => onJumpToOnlinePage(plan.assignedOnlineRanges[0]?.start ?? plan.startOnline)}
          className="mt-2.5 flex w-full items-center justify-center gap-1.5 rounded-xl border py-2 text-[12px] font-semibold transition-colors"
          style={{
            backgroundColor: 'var(--color-accent-soft)',
            borderColor: 'var(--color-accent-border)',
            color: 'var(--color-accent)',
          }}
        >
          <BookOpen className="h-3.5 w-3.5" />
          <span>
            আজকের অংশ মুসহাফে খুলুন (অনলাইন{' '}
            {toBengaliDigits(plan.assignedOnlineRanges[0]?.start ?? plan.startOnline)})
          </span>
        </button>

        {/* Co-Hafiz Split Selector */}
        <div className="mt-3">
          <div
            className="mb-1.5 text-[11.5px] font-semibold"
            style={{ color: 'var(--color-text-muted)' }}
          >
            দুই হাফেজের ভাগাভাগি
          </div>
          <div className="flex flex-wrap gap-1.5">
            {CO_HAFIZ_OPTIONS.map((option) => {
              const isSelected = tarawihState.coHafizSplit === option.value;
              return (
                <button
                  key={option.value}
                  type="button"
                  onClick={() =>
                    onUpdateTarawihState({
                      ...tarawihState,
                      coHafizSplit: option.value as CoHafizSplit,
                    })
                  }
                  aria-pressed={isSelected}
                  className="rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors"
                  style={{
                    backgroundColor: isSelected
                      ? 'var(--color-cartouche-bg)'
                      : 'var(--color-surface-subtle)',
                    borderColor: isSelected
                      ? 'var(--color-cartouche-bg)'
                      : 'var(--color-accent-border-soft)',
                    color: isSelected
                      ? 'var(--color-cartouche-text)'
                      : 'var(--color-text-muted)',
                  }}
                >
                  {option.labelBn}
                </button>
              );
            })}
          </div>
        </div>

        {/* User's Assigned Range Highlight */}
        {tarawihState.coHafizSplit !== 'full' ? (
          <div
            className="mt-2.5 rounded-xl border px-3 py-2 text-[11px]"
            style={{
              backgroundColor: 'var(--color-accent-soft)',
              borderColor: 'var(--color-accent-border)',
            }}
          >
            <span className="font-semibold" style={{ color: 'var(--color-accent)' }}>
              আপনার নির্ধারিত অংশ:{' '}
            </span>
            {plan.assignedPages.map((block, idx) => (
              <span key={block.rakaatRangeLabel}>
                {idx > 0 ? ' · ' : ''}
                {block.rakaatRangeLabel} ({formatSummaryParaPage(block.start)}–
                {formatSummaryParaPage(block.end)})
              </span>
            ))}
          </div>
        ) : null}

        {/* Collapsible 20-Rakaat Breakdown */}
        <button
          type="button"
          onClick={() => setShowRakaatBreakdown((prev) => !prev)}
          className="mt-3 flex w-full items-center justify-between rounded-xl border px-3 py-2 text-[11.5px] font-semibold"
          style={{
            borderColor: 'var(--color-accent-border-soft)',
            color: 'var(--color-text)',
          }}
        >
          <span>২০ রাকাত বণ্টন দেখুন</span>
          {showRakaatBreakdown ? (
            <ChevronUp className="h-4 w-4" style={{ color: 'var(--color-accent)' }} />
          ) : (
            <ChevronDown className="h-4 w-4" style={{ color: 'var(--color-accent)' }} />
          )}
        </button>

        {showRakaatBreakdown ? (
          <div className="mt-2 grid grid-cols-2 gap-1.5">
            {plan.rakaatSlots.map((slot) => (
              <button
                key={slot.rakaat}
                type="button"
                onClick={() => onJumpToOnlinePage(slot.start.onlinePage)}
                className="flex items-center justify-between rounded-lg border px-2 py-1.5 text-[10.5px] transition-opacity hover:opacity-90"
                style={{
                  backgroundColor: slot.assignedToUser
                    ? 'var(--color-accent-soft)'
                    : 'var(--color-surface-subtle)',
                  borderColor: slot.assignedToUser
                    ? 'var(--color-accent-border)'
                    : 'var(--color-accent-border-soft)',
                  opacity: slot.assignedToUser ? 1 : 0.52,
                }}
              >
                <span className="font-semibold">রাকাত {toBengaliDigits(slot.rakaat)}</span>
                <span style={{ color: 'var(--color-text-muted)' }}>
                  {toBengaliDigits(slot.start.para)}:{formatPageInPara(slot.start.pageInPara, slot.start.pageInParaLabel)}–
                  {toBengaliDigits(slot.end.para)}:{formatPageInPara(slot.end.pageInPara, slot.end.pageInParaLabel)}
                </span>
              </button>
            ))}
          </div>
        ) : null}
      </div>

      {/* Sajdah Tilawah Alert */}
      {tonightSajdahs.length > 0 ? (
        <div
          className="rounded-2xl border p-3.5"
          style={{
            backgroundColor: isDark ? 'rgba(217, 119, 6, 0.14)' : 'rgba(217, 119, 6, 0.08)',
            borderColor: isDark ? 'rgba(245, 158, 11, 0.45)' : 'rgba(217, 119, 6, 0.38)',
          }}
        >
          <div
            className="flex items-center gap-2 text-[12.5px] font-bold"
            style={{ color: isDark ? '#FBBF24' : '#B45309' }}
          >
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span>সিজদায়ে তিলাওয়াত সতর্কতা ({toBengaliDigits(tonightSajdahs.length)})</span>
          </div>
          <div className="mt-2 space-y-1.5">
            {tonightSajdahs.map((s) => (
              <div
                key={s.id}
                className="flex flex-wrap items-center justify-between gap-1 text-[11.5px]"
              >
                <span className="font-medium">
                  {s.surahNameBn} · আয়াত {toBengaliDigits(s.ayahNumber)}
                  {s.noteBn ? (
                    <span className="text-[10.5px]" style={{ color: 'var(--color-text-muted)' }}>
                      {' '}
                      ({s.noteBn})
                    </span>
                  ) : null}
                </span>
                <button
                  type="button"
                  onClick={() => onJumpToOnlinePage(s.onlinePage, s.ayahNumber)}
                  className="rounded-full border px-2 py-0.5 text-[10.5px] font-semibold"
                  style={{
                    borderColor: isDark ? 'rgba(245, 158, 11, 0.45)' : 'rgba(217, 119, 6, 0.4)',
                    color: isDark ? '#FCD34D' : '#92400E',
                  }}
                >
                  পারা {toBengaliDigits(s.para)} · পৃ. {toBengaliDigits(s.pageInPara)} ↗
                </button>
              </div>
            ))}
          </div>
        </div>
      ) : null}

      {/* Real Offline Tonight's Special Mutashabihat Deck */}
      <div
        className="rounded-2xl border p-4"
        style={{
          backgroundColor: 'var(--color-surface)',
          borderColor: 'var(--color-accent-border-soft)',
        }}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <Sparkles className="h-4 w-4" style={{ color: 'var(--color-accent)' }} />
            <h3 className="text-[14px] font-bold">আজকের বিশেষ মুতাশাবিহাত</h3>
          </div>
          <span
            className="text-[11px] font-semibold tabular-nums"
            style={{ color: 'var(--color-accent)' }}
          >
            {toBengaliDigits(completedCount)}/{toBengaliDigits(briefingDeck.length)} ঝালাই সম্পন্ন
          </span>
        </div>

        <div className="mt-2 flex items-center justify-between gap-2">
          <div
            className="h-2 flex-1 overflow-hidden rounded-full"
            style={{ backgroundColor: 'var(--color-surface-subtle)' }}
            role="progressbar"
            aria-valuenow={progressPercent}
            aria-valuemin={0}
            aria-valuemax={100}
          >
            <div
              className="h-full rounded-full transition-[width] duration-300"
              style={{
                width: `${progressPercent}%`,
                backgroundColor: 'var(--color-accent)',
              }}
            />
          </div>

          <label className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 text-[11px] font-medium select-none">
            <input
              type="checkbox"
              checked={includeSingleWord}
              onChange={(event) => setIncludeSingleWord(event.target.checked)}
              className="h-3.5 w-3.5 accent-[#0F5C7A]"
            />
            <span>১ শব্দসহ</span>
          </label>
        </div>

        {isLoadingDeck ? (
          <div className="mt-3 space-y-2">
            {Array.from({ length: 3 }, (_, idx) => (
              <div
                key={idx}
                className="h-24 w-full animate-pulse rounded-xl"
                style={{ backgroundColor: 'var(--color-surface-subtle)' }}
              />
            ))}
          </div>
        ) : visibleDeck.length === 0 ? (
          <p
            className="mt-3 rounded-xl border border-dashed p-4 text-center text-[12px]"
            style={{
              borderColor: 'var(--color-accent-border-soft)',
              color: 'var(--color-text-muted)',
            }}
          >
            আজকের নির্ধারিত অংশে কোনো মুতাশাবিহাত পাওয়া যায়নি।
          </p>
        ) : (
          <div className="mt-3 space-y-2.5">
            {visibleDeck.map(({ pair, reasonBn, isPinned }) => {
              const isChecked = checkedSet.has(pair.pairKey);

              return (
                <article
                  key={pair.pairKey}
                  className="rounded-xl border p-3 transition-opacity"
                  style={{
                    backgroundColor: 'var(--color-surface-subtle)',
                    borderColor: isChecked
                      ? 'var(--color-secondary)'
                      : 'var(--color-accent-border-soft)',
                    opacity: isChecked ? 0.78 : 1,
                  }}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className="rounded-full px-2 py-0.5 text-[10px] font-semibold"
                        style={{
                          backgroundColor: 'var(--color-accent-soft)',
                          color: 'var(--color-accent)',
                        }}
                      >
                        {reasonBn}
                      </span>
                      {pair.match.isSingleWordMatch ? (
                        <span
                          className="rounded-full px-1.5 py-0.5 text-[9.5px]"
                          style={{
                            backgroundColor: 'var(--color-page)',
                            color: 'var(--color-text-muted)',
                          }}
                        >
                          ১ শব্দ
                        </span>
                      ) : null}
                    </div>

                    <button
                      type="button"
                      onClick={() => togglePinned(pair.pairKey)}
                      aria-pressed={isPinned}
                      aria-label={isPinned ? 'পিন সরান' : 'তারাবীহ সতর্কতায় পিন করুন'}
                      className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full border"
                      style={{
                        borderColor: isPinned
                          ? 'var(--color-accent)'
                          : 'var(--color-accent-border-soft)',
                        backgroundColor: isPinned ? 'var(--color-accent-soft)' : 'transparent',
                        color: isPinned ? 'var(--color-accent)' : 'var(--color-text-muted)',
                      }}
                    >
                      <Pin className="h-3.5 w-3.5" strokeWidth={1.9} />
                    </button>
                  </div>

                  {/* Source */}
                  <div
                    className="mt-2 rounded-lg border p-2"
                    style={{
                      backgroundColor: 'var(--color-page)',
                      borderColor: 'var(--color-accent-border-soft)',
                    }}
                  >
                    <div className="mb-1 flex items-center justify-between text-[10.5px]">
                      <span className="font-semibold" style={{ color: 'var(--color-accent)' }}>
                        উৎস: {formatParaPage(pair.source.para, pair.source.pageInPara, pair.source.pageInParaLabel)} ({pair.source.surahName}:
                        {toBengaliDigits(pair.source.ayah)})
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          onJumpToOnlinePage(pair.source.onlinePage, pair.source.ayah)
                        }
                        className="inline-flex items-center gap-0.5 font-semibold"
                        style={{ color: 'var(--color-accent)' }}
                      >
                        <span>যান</span>
                        <ArrowUpRight className="h-3 w-3" />
                      </button>
                    </div>
                    {renderIndexedDiff(pair.source.text, pair.match.sourceDiffIdx, 'source')}
                  </div>

                  {/* Target */}
                  <div
                    className="mt-1.5 rounded-lg border p-2"
                    style={{
                      backgroundColor: 'var(--color-page)',
                      borderColor: 'var(--color-accent-border-soft)',
                    }}
                  >
                    <div className="mb-1 flex items-center justify-between text-[10.5px]">
                      <span style={{ color: 'var(--color-text-muted)' }} className="font-semibold">
                        {formatParaPage(pair.match.para, pair.match.pageInPara, pair.match.pageInParaLabel)} ({pair.match.surahName}:
                        {toBengaliDigits(pair.match.ayah)})
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          onJumpToOnlinePage(pair.match.onlinePage, pair.match.ayah)
                        }
                        className="inline-flex items-center gap-0.5 font-semibold"
                        style={{ color: 'var(--color-accent)' }}
                      >
                        <span>যান</span>
                        <ArrowUpRight className="h-3 w-3" />
                      </button>
                    </div>
                    {renderIndexedDiff(pair.match.text, pair.match.targetDiffIdx, 'target')}
                  </div>

                  <button
                    type="button"
                    onClick={() => toggleChecked(pair.pairKey)}
                    aria-pressed={isChecked}
                    className="mt-2.5 flex w-full items-center justify-center gap-1.5 rounded-lg border py-1.5 text-[11.5px] font-semibold transition-colors"
                    style={{
                      backgroundColor: isChecked ? 'var(--color-cartouche-bg)' : 'transparent',
                      borderColor: isChecked
                        ? 'var(--color-cartouche-bg)'
                        : 'var(--color-accent-border)',
                      color: isChecked ? 'var(--color-cartouche-text)' : 'var(--color-accent)',
                    }}
                  >
                    <Check className="h-3.5 w-3.5" strokeWidth={2.3} />
                    <span>{isChecked ? 'ঝালাই সম্পন্ন ✓' : 'ঝালাই সম্পন্ন চিহ্নিত করুন'}</span>
                  </button>
                </article>
              );
            })}

            {briefingDeck.length > visibleLimit ? (
              <button
                type="button"
                onClick={() => setVisibleLimit((prev) => prev + DECK_PAGE_SIZE)}
                className="w-full rounded-xl border py-2 text-[12px] font-semibold"
                style={{
                  borderColor: 'var(--color-accent-border)',
                  color: 'var(--color-accent)',
                }}
              >
                আরও দেখুন ({toBengaliDigits(briefingDeck.length - visibleLimit)}টি বাকি)
              </button>
            ) : null}
          </div>
        )}
      </div>

      {/* Post-Tarawih Quick Log Modal */}
      {isQuickLogOpen ? (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-3 backdrop-blur-[2px] sm:items-center"
          onClick={() => setIsQuickLogOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-labelledby="quick-log-title"
        >
          <div
            className="sheet-enter w-full max-w-[420px] rounded-2xl border p-4"
            style={{
              backgroundColor: 'var(--color-surface)',
              borderColor: 'var(--color-accent-border)',
              color: 'var(--color-text)',
            }}
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 id="quick-log-title" className="text-[15px] font-bold">
                দ্রুত ভুল লগ (নামাজ-পরবর্তী)
              </h3>
              <button
                type="button"
                onClick={() => setIsQuickLogOpen(false)}
                aria-label="বন্ধ করুন"
                className="inline-flex h-8 w-8 items-center justify-center rounded-full border"
                style={{
                  borderColor: 'var(--color-accent-border-soft)',
                  color: 'var(--color-text-muted)',
                }}
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-3 grid grid-cols-2 gap-2.5">
              <label className="flex flex-col gap-1 text-[11.5px] font-medium">
                <span style={{ color: 'var(--color-text-muted)' }}>পারা</span>
                <select
                  value={logPara}
                  onChange={(e) => {
                    const nextPara = Number(e.target.value);
                    setLogPara(nextPara);
                    const nextInfo = manifest.paras[nextPara - 1];
                    const firstSummary = nextInfo ? manifest.pages[nextInfo.startOnlinePage - 1] : null;
                    setLogPage(firstSummary?.pageInPara ?? 1);
                  }}
                  className="rounded-xl border px-2.5 py-2 text-[12.5px]"
                  style={{
                    backgroundColor: 'var(--color-surface-subtle)',
                    borderColor: 'var(--color-accent-border-soft)',
                    color: 'var(--color-text)',
                  }}
                >
                  {assignedParaOptions.map((p) => (
                    <option key={p} value={p}>
                      পারা {toBengaliDigits(p)}
                    </option>
                  ))}
                </select>
              </label>

              <label className="flex flex-col gap-1 text-[11.5px] font-medium">
                <span style={{ color: 'var(--color-text-muted)' }}>
                  পৃষ্ঠা ({toBengaliDigits(logParaPages.length)}টি)
                </span>
                <select
                  value={logPage}
                  onChange={(e) => setLogPage(Number(e.target.value))}
                  className="rounded-xl border px-2.5 py-2 text-[12.5px]"
                  style={{
                    backgroundColor: 'var(--color-surface-subtle)',
                    borderColor: 'var(--color-accent-border-soft)',
                    color: 'var(--color-text)',
                  }}
                >
                  {logParaPages.map((pgSummary) => (
                    <option key={pgSummary.onlinePage} value={pgSummary.pageInPara}>
                      {formatPageInPara(pgSummary.pageInPara, pgSummary.pageInParaLabel)}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="mt-3">
              <div className="mb-1.5 text-[11.5px] font-medium" style={{ color: 'var(--color-text-muted)' }}>
                ভুলের ধরন
              </div>
              <div className="grid grid-cols-4 gap-1.5">
                {MARK_META_LIST.map((meta) => {
                  const selected = logType === meta.type;
                  const c = isDark ? meta.colorDark : meta.color;
                  return (
                    <button
                      key={meta.type}
                      type="button"
                      onClick={() => setLogType(meta.type)}
                      className="rounded-xl border py-2 text-[11.5px] font-semibold"
                      style={{
                        backgroundColor: selected ? meta.bgSoft : 'var(--color-surface-subtle)',
                        borderColor: selected ? c : 'var(--color-accent-border-soft)',
                        color: selected ? c : 'var(--color-text)',
                      }}
                    >
                      {meta.labelBn}
                    </button>
                  );
                })}
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                const match = logParaPages.find((p) => p.pageInPara === logPage);
                const onlinePage = match?.onlinePage ?? logParaInfo?.startOnlinePage ?? 1;
                onQuickLogMark(logPara, logPage, onlinePage, logType);
                setIsQuickLogOpen(false);
              }}
              className="mt-4 w-full rounded-xl py-2.5 text-[12.5px] font-semibold"
              style={{
                backgroundColor: 'var(--color-cartouche-bg)',
                color: 'var(--color-cartouche-text)',
              }}
            >
              সংরক্ষণ করুন
            </button>
          </div>
        </div>
      ) : null}
    </section>
  );
});

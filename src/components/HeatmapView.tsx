import { memo, useEffect, useMemo, useState } from 'react';
import { CheckCircle2, X, Clock, AlertCircle, BookOpen } from 'lucide-react';
import { useTheme } from '../context/ThemeContext';
import { MARK_META_MAP } from '../data/markMeta';
import type {
  MushafIndexManifest,
  ParaRevisionLog,
  WordMarkRecord,
} from '../types/mushaf';
import {
  computeParaSummaries,
  getHeatmapTileColors,
  HEATMAP_STATUS_LABELS_BN,
  matchesHeatmapFilter,
  type HeatmapFilter,
  type ParaHeatmapSummary,
} from '../utils/heatmapScore';
import { formatPageInPara, toBengaliDigits } from '../utils/numerals';

interface HeatmapViewProps {
  manifest: MushafIndexManifest;
  marks: Record<string, WordMarkRecord>;
  paraLogs: Record<number, ParaRevisionLog>;
  onMarkParaRevised: (para: number) => void;
  onOpenOnlinePage: (onlinePage: number) => void;
}

const FILTER_OPTIONS: readonly { value: HeatmapFilter; labelBn: string }[] = [
  { value: 'all', labelBn: 'সব' },
  { value: 'lukma', labelBn: 'শুধু লুকমা' },
  { value: 'harakat-harf', labelBn: 'হরকত-হরফ' },
  { value: 'stale', labelBn: 'দীর্ঘদিন পড়া হয়নি' },
];

function formatDaysAgoBn(days: number | null): string {
  if (days === null) return 'কখনো দোহরানো হয়নি';
  if (days === 0) return 'আজ';
  if (days === 1) return 'গতকাল';
  return `${toBengaliDigits(days)} দিন আগে`;
}

export const HeatmapView = memo(function HeatmapView({
  manifest,
  marks,
  paraLogs,
  onMarkParaRevised,
  onOpenOnlinePage,
}: HeatmapViewProps) {
  const { theme } = useTheme();
  const isDark = theme === 'dark';
  const [filter, setFilter] = useState<HeatmapFilter>('all');
  const [selectedPara, setSelectedPara] = useState<number | null>(null);

  const summaries = useMemo(
    () => computeParaSummaries(marks, paraLogs),
    [marks, paraLogs],
  );

  const stats = useMemo(() => {
    let strong = 0;
    let stale = 0;
    let moderate = 0;
    let highRisk = 0;
    for (const s of summaries) {
      if (s.status === 'strong') strong += 1;
      else if (s.status === 'stale') stale += 1;
      else if (s.status === 'moderate') moderate += 1;
      else highRisk += 1;
    }
    return { strong, stale, moderate, highRisk };
  }, [summaries]);

  const filteredSummaries = useMemo(
    () => summaries.filter((s) => matchesHeatmapFilter(s, filter)),
    [summaries, filter],
  );

  const selectedSummary: ParaHeatmapSummary | null =
    selectedPara !== null ? summaries[selectedPara - 1] ?? null : null;
  const selectedParaInfo =
    selectedPara !== null ? manifest.paras[selectedPara - 1] ?? null : null;

  useEffect(() => {
    if (selectedPara === null) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setSelectedPara(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedPara]);

  return (
    <section
      aria-label="৩০ পারা রিভিশন হিটম্যাপ"
      className="flex flex-col gap-3 pb-4"
    >
      {/* Header Card */}
      <div
        className="rounded-2xl border p-4"
        style={{
          backgroundColor: 'var(--color-surface)',
          borderColor: 'var(--color-accent-border-soft)',
        }}
      >
        <div className="flex items-start justify-between gap-2">
          <div>
            <h2 className="text-[16px] font-bold leading-snug" style={{ color: 'var(--color-text)' }}>
              ৩০ পারা হিটম্যাপ
            </h2>
            <p className="mt-0.5 text-[11.5px]" style={{ color: 'var(--color-text-muted)' }}>
              ৬১০ পৃষ্ঠার সম্পূর্ণ কুরআন · ভুলের গুরুত্ব ও সময়ের ভিত্তিতে
            </p>
          </div>
          <span
            className="rounded-full border px-2.5 py-0.5 text-[11px] font-semibold"
            style={{
              borderColor: 'var(--color-accent-border)',
              color: 'var(--color-accent)',
              backgroundColor: 'var(--color-accent-soft)',
            }}
          >
            {toBengaliDigits(filteredSummaries.length)}/৩০
          </span>
        </div>

        {/* Summary Counters */}
        <div className="mt-3 grid grid-cols-4 gap-1.5 text-center">
          {(
            [
              { label: 'মজবুত', count: stats.strong, status: 'strong' as const },
              { label: 'হরকত-হরফ', count: stats.moderate, status: 'moderate' as const },
              { label: 'ঝুঁকিপূর্ণ', count: stats.highRisk, status: 'high-risk' as const },
              { label: 'বাকি', count: stats.stale, status: 'stale' as const },
            ]
          ).map((item) => {
            const colors = getHeatmapTileColors(item.status, isDark);
            return (
              <div
                key={item.status}
                className="rounded-xl border px-1 py-2"
                style={{
                  backgroundColor: colors.bg,
                  borderColor: colors.border,
                }}
              >
                <div
                  className="text-[15px] font-bold leading-none tabular-nums"
                  style={{ color: colors.accent }}
                >
                  {toBengaliDigits(item.count)}
                </div>
                <div
                  className="mt-1 text-[10px] font-medium leading-none"
                  style={{ color: 'var(--color-text-muted)' }}
                >
                  {item.label}
                </div>
              </div>
            );
          })}
        </div>

        {/* Quick Filter Pills */}
        <div className="mt-3 flex flex-wrap gap-1.5" role="group" aria-label="হিটম্যাপ ফিল্টার">
          {FILTER_OPTIONS.map((option) => {
            const isSelected = filter === option.value;
            return (
              <button
                key={option.value}
                type="button"
                onClick={() => setFilter(option.value)}
                aria-pressed={isSelected}
                className="rounded-full border px-2.5 py-1 text-[11px] font-medium leading-none transition-colors"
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

      {/* 30-Para Grid (5x6 on mobile, 6x5 on sm+) */}
      <div
        className="rounded-2xl border p-3 sm:p-4"
        style={{
          backgroundColor: 'var(--color-surface)',
          borderColor: 'var(--color-accent-border-soft)',
        }}
      >
        {filteredSummaries.length === 0 ? (
          <p
            className="rounded-xl border border-dashed p-6 text-center text-[12px]"
            style={{
              borderColor: 'var(--color-accent-border-soft)',
              color: 'var(--color-text-muted)',
            }}
          >
            এই ফিল্টারে কোনো পারা পাওয়া যায়নি।
          </p>
        ) : (
          <div className="grid grid-cols-5 gap-2 sm:grid-cols-6">
            {filteredSummaries.map((summary) => {
              const colors = getHeatmapTileColors(summary.status, isDark);
              const totalErrors = summary.activeCount + summary.improvingCount;

              return (
                <button
                  key={summary.para}
                  type="button"
                  onClick={() => setSelectedPara(summary.para)}
                  aria-label={`পারা ${summary.para}, ${HEATMAP_STATUS_LABELS_BN[summary.status]}, ${totalErrors}টি সক্রিয় চিহ্ন`}
                  className="flex min-h-[60px] flex-col items-center justify-between rounded-xl border p-1.5 transition-transform active:scale-95"
                  style={{
                    backgroundColor: colors.bg,
                    borderColor: colors.border,
                  }}
                >
                  <span
                    className="text-[10px] font-medium leading-none"
                    style={{ color: 'var(--color-text-muted)' }}
                  >
                    পারা
                  </span>
                  <span
                    className="text-[17px] font-bold leading-none tabular-nums"
                    style={{ color: colors.accent }}
                  >
                    {toBengaliDigits(summary.para)}
                  </span>
                  <div className="flex items-center justify-center gap-1 min-h-[10px]">
                    {totalErrors > 0 ? (
                      <span
                        className="rounded-full px-1 text-[9px] font-semibold leading-tight"
                        style={{
                          backgroundColor: colors.accent,
                          color: isDark ? '#090E17' : '#FFFFFF',
                        }}
                      >
                        {toBengaliDigits(totalErrors)}
                      </span>
                    ) : summary.isStale ? (
                      <Clock className="h-2.5 w-2.5" style={{ color: colors.accent }} />
                    ) : (
                      <span
                        className="h-1.5 w-1.5 rounded-full"
                        style={{ backgroundColor: colors.accent }}
                      />
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        )}

        {/* Calm Legend */}
        <div
          className="mt-3 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-[10.5px]"
          style={{ color: 'var(--color-text-muted)' }}
        >
          {(
            [
              { status: 'strong' as const, label: 'মজবুত' },
              { status: 'moderate' as const, label: 'হরকত/হরফ' },
              { status: 'high-risk' as const, label: 'লুকমা/শব্দ' },
              { status: 'stale' as const, label: '২১+ দিন বাকি' },
            ]
          ).map((item) => {
            const c = getHeatmapTileColors(item.status, isDark);
            return (
              <span key={item.status} className="inline-flex items-center gap-1">
                <span
                  className="inline-block h-2.5 w-2.5 rounded-[3px] border"
                  style={{ backgroundColor: c.bg, borderColor: c.border }}
                />
                <span>{item.label}</span>
              </span>
            );
          })}
        </div>
      </div>

      {/* Real Page-in-Para Drill-Down Modal (exact pageCount from index.json) */}
      {selectedSummary && selectedParaInfo ? (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-2.5 backdrop-blur-[2px] sm:items-center sm:p-4"
          onClick={() => setSelectedPara(null)}
          role="dialog"
          aria-modal="true"
          aria-labelledby="para-drilldown-title"
        >
          <div
            className="sheet-enter flex max-h-[88vh] w-full max-w-[440px] flex-col rounded-2xl border p-4"
            style={{
              backgroundColor: 'var(--color-surface)',
              borderColor: 'var(--color-accent-border)',
              color: 'var(--color-text)',
            }}
            onClick={(event) => event.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 id="para-drilldown-title" className="text-[16px] font-bold">
                  পারা {toBengaliDigits(selectedSummary.para)} —{' '}
                  {toBengaliDigits(selectedParaInfo.pageCount)} পৃষ্ঠার বিবরণ
                </h3>
                <p className="mt-0.5 text-[11.5px]" style={{ color: 'var(--color-text-muted)' }}>
                  শেষ দোহরানো: {formatDaysAgoBn(selectedSummary.daysSinceRevision)} · মোট{' '}
                  {toBengaliDigits(selectedSummary.revisionCount)} বার
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedPara(null)}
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

            {/* Para Weakness Score Breakdown */}
            <div
              className="mt-3 flex flex-wrap items-center gap-2 rounded-xl border px-3 py-2 text-[11px]"
              style={{
                backgroundColor: 'var(--color-surface-subtle)',
                borderColor: 'var(--color-accent-border-soft)',
              }}
            >
              <span className="inline-flex items-center gap-1 font-semibold">
                <AlertCircle className="h-3.5 w-3.5" style={{ color: 'var(--color-accent)' }} />
                <span>স্কোর: {toBengaliDigits(selectedSummary.weightedScore)}</span>
              </span>
              <span style={{ color: 'var(--color-text-muted)' }}>
                · লুকমা {toBengaliDigits(selectedSummary.lukmaCount)}
              </span>
              <span style={{ color: 'var(--color-text-muted)' }}>
                · শব্দ {toBengaliDigits(selectedSummary.wordCount)}
              </span>
              <span style={{ color: 'var(--color-text-muted)' }}>
                · হরফ {toBengaliDigits(selectedSummary.harfCount)}
              </span>
              <span style={{ color: 'var(--color-text-muted)' }}>
                · হরকত {toBengaliDigits(selectedSummary.harakatCount)}
              </span>
            </div>

            {/* Real Pages Grid (Para 1: ফাতিহা, আলিফ-লাম-মীম, পৃ. ১–১৯; Paras 2–30: পৃ. ১–N) */}
            <div className="mt-3 grid grid-cols-5 gap-1.5 overflow-y-auto pr-0.5">
              {Array.from({ length: selectedParaInfo.pageCount }, (_, i) => {
                const onlinePage = selectedParaInfo.startOnlinePage + i;
                const summary = manifest.pages[onlinePage - 1];
                const pageInPara = summary?.pageInPara ?? i + 1;
                const pageLabel = formatPageInPara(pageInPara, summary?.pageInParaLabel);
                const pageMarks = selectedSummary.pageMarks[pageInPara] ?? [];

                return (
                  <button
                    key={onlinePage}
                    type="button"
                    onClick={() => {
                      onOpenOnlinePage(onlinePage);
                      setSelectedPara(null);
                    }}
                    className="flex min-h-[54px] flex-col items-center justify-between rounded-xl border p-1 transition-transform active:scale-95"
                    style={{
                      backgroundColor:
                        pageMarks.length > 0
                          ? 'var(--color-accent-soft)'
                          : 'var(--color-surface-subtle)',
                      borderColor:
                        pageMarks.length > 0
                          ? 'var(--color-accent)'
                          : 'var(--color-accent-border-soft)',
                    }}
                  >
                    <span
                      className={`text-center font-semibold leading-tight tabular-nums ${
                        pageInPara <= 0 ? 'text-[9px]' : 'text-[11px]'
                      }`}
                      style={{ color: 'var(--color-text)' }}
                    >
                      {pageLabel}
                    </span>

                    {pageMarks.length > 0 ? (
                      <div className="flex flex-wrap items-center justify-center gap-0.5">
                        {pageMarks.slice(0, 4).map((mark) => {
                          const meta = MARK_META_MAP[mark.markType];
                          return (
                            <span
                              key={mark.wordId}
                              className="h-2 w-2 rounded-full"
                              style={{
                                backgroundColor: isDark ? meta.colorDark : meta.color,
                                opacity: mark.status === 'improving' ? 0.5 : 1,
                              }}
                              title={meta.labelBn}
                            />
                          );
                        })}
                      </div>
                    ) : (
                      <BookOpen
                        className="h-3 w-3 opacity-45"
                        style={{ color: 'var(--color-accent)' }}
                      />
                    )}
                  </button>
                );
              })}
            </div>

            <p className="mt-2 text-center text-[10.5px]" style={{ color: 'var(--color-text-muted)' }}>
              যেকোনো পৃষ্ঠায় ট্যাপ করলেই সরাসরি মূল মুসহাফ খোলা যাবে।
            </p>

            {/* Mark Revised Today CTA */}
            <button
              type="button"
              onClick={() => onMarkParaRevised(selectedSummary.para)}
              className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-xl py-2.5 text-[12.5px] font-semibold transition-opacity hover:opacity-90 active:scale-[0.99]"
              style={{
                backgroundColor: 'var(--color-cartouche-bg)',
                color: 'var(--color-cartouche-text)',
              }}
            >
              <CheckCircle2 className="h-4 w-4" strokeWidth={2.1} />
              <span>আজ দোহরানো হয়েছে ✓</span>
            </button>
          </div>
        </div>
      ) : null}
    </section>
  );
});

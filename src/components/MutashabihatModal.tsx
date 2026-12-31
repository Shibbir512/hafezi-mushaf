import { memo, useEffect, useMemo, useState } from 'react';
import { GitFork, X, ArrowLeft, ArrowUpRight, Pin, ChevronRight } from 'lucide-react';
import {
  getMutashabihatForPage,
  makeCanonicalPairKey,
} from '../services/mutashabihatLoader';
import type {
  AyahMutashabihatData,
  MushafPageData,
  MutashabihatMatch,
} from '../types/mushaf';
import { formatParaPage, toBengaliDigits } from '../utils/numerals';

interface MutashabihatModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentPage: MushafPageData;
  selectedSurah?: number | null;
  selectedAyah?: number | null;
  pinnedIds: string[];
  onTogglePin: (pinKey: string) => void;
  onJumpToTarget: (target: {
    onlinePage: number;
    ayah: number;
    para: number;
    pageInPara: number;
    pageInParaLabel?: string;
    surahName: string;
  }) => void;
}

function renderIndexedDiff(
  text: string,
  diffIndices: number[],
  variant: 'source' | 'target',
) {
  const diffSet = new Set(diffIndices);
  const words = text.split(/\s+/);
  const tokenClass = variant === 'source' ? 'diff-token-source' : 'diff-token-target';

  return (
    <p
      className="arabic-script text-right text-[19px] sm:text-[20px] leading-[1.95]"
      dir="rtl"
      style={{ color: 'var(--color-text)' }}
    >
      {words.map((word, index) => (
        <span key={`${index}-${word}`}>
          {diffSet.has(index) ? <span className={tokenClass}>{word}</span> : <span>{word}</span>}
          {index < words.length - 1 ? ' ' : ''}
        </span>
      ))}
    </p>
  );
}

export const MutashabihatModal = memo(function MutashabihatModal({
  isOpen,
  onClose,
  currentPage,
  selectedSurah,
  selectedAyah,
  pinnedIds,
  onTogglePin,
  onJumpToTarget,
}: MutashabihatModalProps) {
  const [includeSingleWord, setIncludeSingleWord] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [pageAyahs, setPageAyahs] = useState<AyahMutashabihatData[]>([]);
  const [activeKey, setActiveKey] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  useEffect(() => {
    if (!isOpen) return;
    let active = true;
    setIsLoading(true);

    getMutashabihatForPage(currentPage.onlinePage, currentPage.para)
      .then((items) => {
        if (!active) return;
        setPageAyahs(items);
        if (selectedSurah != null && selectedAyah != null) {
          const hit = items.find(
            (i) => i.surah === selectedSurah && i.ayah === selectedAyah,
          );
          setActiveKey(hit ? `${hit.surah}:${hit.ayah}` : null);
        } else {
          setActiveKey(null);
        }
        setIsLoading(false);
      })
      .catch((error) => {
        console.error('Failed to load page Mutashabihat:', error);
        if (active) {
          setPageAyahs([]);
          setIsLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [isOpen, currentPage.onlinePage, currentPage.para, selectedSurah, selectedAyah]);

  const pinnedSet = useMemo(() => new Set(pinnedIds), [pinnedIds]);

  const activeAyahData = useMemo(() => {
    if (!activeKey) return null;
    return pageAyahs.find((item) => `${item.surah}:${item.ayah}` === activeKey) ?? null;
  }, [activeKey, pageAyahs]);

  const filteredMatches = useMemo<MutashabihatMatch[]>(() => {
    if (!activeAyahData) return [];
    if (includeSingleWord) return activeAyahData.matches;
    return activeAyahData.matches.filter((m) => !m.isSingleWordMatch);
  }, [activeAyahData, includeSingleWord]);

  const singleWordHiddenCount = useMemo(() => {
    if (!activeAyahData || includeSingleWord) return 0;
    return activeAyahData.matches.filter((m) => m.isSingleWordMatch).length;
  }, [activeAyahData, includeSingleWord]);

  const visiblePageAyahs = useMemo(() => {
    if (includeSingleWord) return pageAyahs;
    return pageAyahs.filter((item) => item.matches.some((m) => !m.isSingleWordMatch));
  }, [pageAyahs, includeSingleWord]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-2.5 backdrop-blur-[2px] sm:items-center sm:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="mutashabihat-modal-title"
    >
      <div
        className="sheet-enter flex max-h-[88vh] w-full max-w-[460px] flex-col rounded-2xl border"
        style={{
          backgroundColor: 'var(--color-surface)',
          borderColor: 'var(--color-accent-border)',
          color: 'var(--color-text)',
        }}
        onClick={(event) => event.stopPropagation()}
      >
        {/* Modal Header */}
        <div
          className="flex shrink-0 items-start justify-between gap-3 border-b px-4 py-3.5"
          style={{ borderColor: 'var(--color-accent-border-soft)' }}
        >
          <div className="flex items-center gap-2.5">
            <span
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl"
              style={{
                backgroundColor: 'var(--color-accent-soft)',
                color: 'var(--color-accent)',
              }}
            >
              <GitFork className="h-4.5 w-4.5" strokeWidth={1.9} />
            </span>
            <div>
              <h3
                id="mutashabihat-modal-title"
                className="text-[15px] font-bold leading-snug"
              >
                মুতাশাবিহাত ম্যাপ
              </h3>
              <p className="text-[11px]" style={{ color: 'var(--color-text-muted)' }}>
                {activeAyahData
                  ? `উৎস: ${formatParaPage(activeAyahData.para, activeAyahData.pageInPara, activeAyahData.pageInParaLabel)} (${activeAyahData.surahName} · আয়াত ${toBengaliDigits(activeAyahData.ayah)})`
                  : `${formatParaPage(currentPage.para, currentPage.pageInPara, currentPage.pageInParaLabel)} (${currentPage.surahNameBengali})`}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="বন্ধ করুন"
            className="inline-flex h-8 w-8 items-center justify-center rounded-full border transition-colors"
            style={{
              borderColor: 'var(--color-accent-border-soft)',
              color: 'var(--color-text-muted)',
            }}
          >
            <X className="h-4 w-4" strokeWidth={1.8} />
          </button>
        </div>

        {/* Filter & Navigation Sub-bar */}
        <div
          className="flex shrink-0 items-center justify-between gap-2 border-b px-4 py-2.5"
          style={{
            borderColor: 'var(--color-accent-border-soft)',
            backgroundColor: 'var(--color-surface-subtle)',
          }}
        >
          {activeAyahData ? (
            <button
              type="button"
              onClick={() => setActiveKey(null)}
              className="inline-flex items-center gap-1 text-[11.5px] font-semibold"
              style={{ color: 'var(--color-accent)' }}
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>পৃষ্ঠার সব আয়াত ({toBengaliDigits(visiblePageAyahs.length)})</span>
            </button>
          ) : (
            <span className="text-[11.5px] font-medium" style={{ color: 'var(--color-text-muted)' }}>
              মিলযুক্ত আয়াত: {toBengaliDigits(visiblePageAyahs.length)}
            </span>
          )}

          <label className="inline-flex cursor-pointer items-center gap-1.5 text-[11.5px] font-medium select-none">
            <input
              type="checkbox"
              checked={includeSingleWord}
              onChange={(event) => setIncludeSingleWord(event.target.checked)}
              className="h-3.5 w-3.5 accent-[#0F5C7A]"
            />
            <span>সব মিল (১ শব্দসহ)</span>
          </label>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 space-y-3 overflow-y-auto p-4">
          {isLoading ? (
            <div className="space-y-2.5 py-2">
              {Array.from({ length: 3 }, (_, idx) => (
                <div
                  key={idx}
                  className="h-20 w-full animate-pulse rounded-xl"
                  style={{ backgroundColor: 'var(--color-surface-subtle)' }}
                />
              ))}
            </div>
          ) : activeAyahData ? (
            <>
              {/* Pinned SOURCE Card */}
              <article
                className="rounded-xl border p-3"
                style={{
                  backgroundColor: 'var(--color-accent-soft)',
                  borderColor: 'var(--color-accent-border)',
                }}
              >
                <div className="mb-1.5 flex items-center justify-between gap-2 text-[11px]">
                  <span
                    className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-semibold"
                    style={{
                      backgroundColor: 'var(--color-cartouche-bg)',
                      color: 'var(--color-cartouche-text)',
                    }}
                  >
                    উৎস: {formatParaPage(activeAyahData.para, activeAyahData.pageInPara, activeAyahData.pageInParaLabel)}
                  </span>
                  <span style={{ color: 'var(--color-text-muted)' }}>
                    {activeAyahData.surahName} · আয়াত {toBengaliDigits(activeAyahData.ayah)}
                  </span>
                </div>
                {renderIndexedDiff(
                  activeAyahData.text,
                  filteredMatches[0]?.sourceDiffIdx ?? [],
                  'source',
                )}
              </article>

              {/* Stacked TARGET Match Cards */}
              {filteredMatches.length === 0 ? (
                <p
                  className="rounded-xl border border-dashed p-4 text-center text-[12px]"
                  style={{
                    borderColor: 'var(--color-accent-border-soft)',
                    color: 'var(--color-text-muted)',
                  }}
                >
                  {singleWordHiddenCount > 0
                    ? `শুধু ১ শব্দের ${toBengaliDigits(singleWordHiddenCount)}টি মিল আছে — দেখতে “সব মিল (১ শব্দসহ)” চালু করুন।`
                    : 'এই আয়াতের জন্য কোনো মিল পাওয়া যায়নি।'}
                </p>
              ) : (
                <div
                  className="space-y-2.5 border-l-2 pl-2.5"
                  style={{ borderColor: 'var(--color-accent-border-soft)' }}
                >
                  {filteredMatches.map((target) => {
                    const pinKey = makeCanonicalPairKey(
                      activeAyahData.surah,
                      activeAyahData.ayah,
                      target.surah,
                      target.ayah,
                    );
                    const isPinned = pinnedSet.has(pinKey);

                    return (
                      <article
                        key={`${target.surah}:${target.ayah}`}
                        className="rounded-xl border p-3 transition-colors"
                        style={{
                          backgroundColor: 'var(--color-surface-subtle)',
                          borderColor: 'var(--color-accent-border-soft)',
                        }}
                      >
                        <div className="mb-1.5 flex items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                            <span
                              className="rounded-full border px-2 py-0.5 font-semibold"
                              style={{
                                borderColor: 'var(--color-accent-border)',
                                color: 'var(--color-accent)',
                              }}
                            >
                              {formatParaPage(target.para, target.pageInPara, target.pageInParaLabel)}
                            </span>
                            <span style={{ color: 'var(--color-text-muted)' }}>
                              {target.surahName} · আয়াত {toBengaliDigits(target.ayah)}
                            </span>
                            {target.isSingleWordMatch ? (
                              <span
                                className="rounded-full px-1.5 py-0.5 text-[9.5px] font-medium"
                                style={{
                                  backgroundColor: 'var(--color-accent-soft)',
                                  color: 'var(--color-text-muted)',
                                }}
                              >
                                ১ শব্দ
                              </span>
                            ) : null}
                          </div>

                          <div className="flex shrink-0 items-center gap-1">
                            <button
                              type="button"
                              onClick={() => onTogglePin(pinKey)}
                              aria-pressed={isPinned}
                              aria-label={isPinned ? 'তারাবীহ সতর্কতা সরান' : 'তারাবীহ সতর্কতায় পিন করুন'}
                              title={isPinned ? 'তারাবীহ সতর্কতায় পিন আছে' : 'তারাবীহ সতর্কতা'}
                              className="inline-flex h-7 w-7 items-center justify-center rounded-full border"
                              style={{
                                borderColor: isPinned
                                  ? 'var(--color-accent)'
                                  : 'var(--color-accent-border-soft)',
                                backgroundColor: isPinned ? 'var(--color-accent-soft)' : 'transparent',
                                color: isPinned ? 'var(--color-accent)' : 'var(--color-text-muted)',
                              }}
                            >
                              <Pin className="h-3 w-3" strokeWidth={2} />
                            </button>

                            <button
                              type="button"
                              onClick={() =>
                                onJumpToTarget({
                                  onlinePage: target.onlinePage,
                                  ayah: target.ayah,
                                  para: target.para,
                                  pageInPara: target.pageInPara,
                                  pageInParaLabel: target.pageInParaLabel,
                                  surahName: target.surahName,
                                })
                              }
                              className="inline-flex items-center gap-0.5 rounded-full px-2.5 py-1 text-[11px] font-semibold leading-none transition-opacity hover:opacity-90 active:scale-95"
                              style={{
                                backgroundColor: 'var(--color-cartouche-bg)',
                                color: 'var(--color-cartouche-text)',
                              }}
                            >
                              <span>যান</span>
                              <ArrowUpRight className="h-3 w-3" strokeWidth={2.2} />
                            </button>
                          </div>
                        </div>

                        {renderIndexedDiff(target.text, target.targetDiffIdx, 'target')}

                        {target.note ? (
                          <p
                            className="arabic-script mt-1.5 rounded-lg px-2 py-1 text-right text-[12px] leading-relaxed"
                            dir="rtl"
                            style={{
                              backgroundColor: 'var(--color-page)',
                              color: 'var(--color-text-muted)',
                            }}
                          >
                            {target.note}
                          </p>
                        ) : null}
                      </article>
                    );
                  })}
                </div>
              )}
            </>
          ) : visiblePageAyahs.length === 0 ? (
            <p
              className="rounded-xl border border-dashed p-5 text-center text-[12px]"
              style={{
                borderColor: 'var(--color-accent-border-soft)',
                color: 'var(--color-text-muted)',
              }}
            >
              {pageAyahs.length > 0
                ? 'এই পৃষ্ঠায় শুধু ১ শব্দের মিল রয়েছে — দেখতে “সব মিল (১ শব্দসহ)” চালু করুন।'
                : 'এই পৃষ্ঠার আয়াতগুলোতে কোনো মুতাশাবিহাত পাওয়া যায়নি।'}
            </p>
          ) : (
            <div className="space-y-2">
              <p className="text-[11.5px]" style={{ color: 'var(--color-text-muted)' }}>
                এই পৃষ্ঠার যে আয়াতের সাদৃশ্য দেখতে চান তাতে ট্যাপ করুন:
              </p>
              {visiblePageAyahs.map((item) => {
                const count = includeSingleWord
                  ? item.matches.length
                  : item.matches.filter((m) => !m.isSingleWordMatch).length;
                return (
                  <button
                    key={`${item.surah}:${item.ayah}`}
                    type="button"
                    onClick={() => setActiveKey(`${item.surah}:${item.ayah}`)}
                    className="flex w-full items-center justify-between gap-2 rounded-xl border p-3 text-left transition-colors"
                    style={{
                      backgroundColor: 'var(--color-surface-subtle)',
                      borderColor: 'var(--color-accent-border-soft)',
                    }}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 text-[11.5px]">
                        <span className="font-bold" style={{ color: 'var(--color-accent)' }}>
                          {item.surahName} · আয়াত {toBengaliDigits(item.ayah)}
                        </span>
                        <span
                          className="rounded-full px-2 py-0.5 text-[10px] font-semibold"
                          style={{
                            backgroundColor: 'var(--color-accent-soft)',
                            color: 'var(--color-accent)',
                          }}
                        >
                          {toBengaliDigits(count)}টি মিল
                        </span>
                      </div>
                      <p
                        className="arabic-script mt-1 truncate text-right text-[16px]"
                        dir="rtl"
                        style={{ color: 'var(--color-text)' }}
                      >
                        {item.text}
                      </p>
                    </div>
                    <ChevronRight className="h-4 w-4 shrink-0" style={{ color: 'var(--color-text-muted)' }} />
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Footer */}
        <div
          className="shrink-0 border-t px-4 py-3"
          style={{ borderColor: 'var(--color-accent-border-soft)' }}
        >
          <button
            type="button"
            onClick={onClose}
            className="flex w-full items-center justify-center gap-1.5 rounded-xl border py-2 text-[12px] font-semibold transition-colors"
            style={{
              borderColor: 'var(--color-accent-border)',
              color: 'var(--color-accent)',
              backgroundColor: 'transparent',
            }}
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>পাঠে ফিরে যান</span>
          </button>
        </div>
      </div>
    </div>
  );
});

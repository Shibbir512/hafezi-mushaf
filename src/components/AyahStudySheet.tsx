import { memo, useCallback, useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  Check,
  Copy,
  FileText,
  Languages,
  Network,
  RefreshCw,
  ScrollText,
  WifiOff,
  X,
} from 'lucide-react';
import { copyTextToClipboard, formatAyahForCopy } from '../utils/clipboard';
import {
  BN_TRANSLATION_EDITIONS,
  StudyOfflineError,
  TAFSIR_EDITIONS,
  detectIndopakWaqfSigns,
  fetchHybridTafsir,
  fetchHybridTranslation,
  fetchIrabAndSarf,
  fetchQiraatAndWaqf,
  fetchWordDetails,
  normalizeArabicForMatch,
  type BnTranslationEdition,
  type HybridTafsirData,
  type HybridTranslationData,
  type IrabAndSarfData,
  type QiraatAndWaqfData,
  type StudyTabId,
  type TafsirSlug,
  type WordDetailsData,
} from '../services/studyApiService';
import { toBengaliDigits } from '../utils/numerals';

interface AyahStudySheetProps {
  isOpen: boolean;
  onClose: () => void;
  surahNumber: number;
  surahNameBn: string;
  surahNameAr: string;
  ayahNumber: number;
  tappedWordText: string;
  tappedWordPosition: number;
  indopakAyahWords: string[];
}

interface TabConfig {
  id: StudyTabId;
  labelBn: string;
  icon: typeof BookOpen;
}

const STUDY_TABS: readonly TabConfig[] = [
  { id: 'translation', labelBn: 'অনুবাদ', icon: FileText },
  { id: 'tafsir', labelBn: 'তাফসির', icon: BookOpen },
  { id: 'words', labelBn: 'শব্দার্থ (গরীব)', icon: Languages },
  { id: 'irab', labelBn: "ই'রাব ও সরফ", icon: Network },
  { id: 'qiraat-waqf', labelBn: 'কিরাত ও ওয়াকফ', icon: ScrollText },
];

type TabState<T> = {
  loading: boolean;
  data: T | null;
  fromCache: boolean;
  error: string | null;
  isOffline: boolean;
};

function makeEmptyTabState<T>(): TabState<T> {
  return {
    loading: false,
    data: null,
    fromCache: false,
    error: null,
    isOffline: false,
  };
}

const SkeletonCards = memo(function SkeletonCards({ rows = 2 }: { rows?: number }) {
  return (
    <div className="space-y-3 py-1" aria-label="তথ্য লোড হচ্ছে">
      {Array.from({ length: rows }, (_, i) => (
        <div
          key={i}
          className="animate-pulse rounded-2xl border p-3.5"
          style={{
            borderColor: 'var(--color-accent-border-soft)',
            backgroundColor: 'var(--color-surface-subtle)',
          }}
        >
          <div
            className="mb-2.5 h-3.5 w-1/3 rounded"
            style={{ backgroundColor: 'var(--color-accent-soft)' }}
          />
          <div
            className="mb-2 h-3 w-full rounded"
            style={{ backgroundColor: 'var(--color-accent-soft)' }}
          />
          <div
            className="h-3 w-4/5 rounded"
            style={{ backgroundColor: 'var(--color-accent-soft)' }}
          />
        </div>
      ))}
    </div>
  );
});

const ErrorFallback = memo(function ErrorFallback({
  message,
  isOffline,
  onRetry,
}: {
  message: string;
  isOffline: boolean;
  onRetry: () => void;
}) {
  return (
    <div
      className="flex flex-col items-center justify-center gap-2.5 rounded-2xl border px-4 py-8 text-center"
      style={{
        borderColor: 'var(--color-accent-border-soft)',
        backgroundColor: 'var(--color-surface-subtle)',
      }}
    >
      <WifiOff
        className="h-6 w-6"
        style={{ color: isOffline ? 'var(--color-text-muted)' : 'var(--color-accent)' }}
      />
      <p className="text-[12.5px] leading-relaxed" style={{ color: 'var(--color-text)' }}>
        {message}
      </p>
      <button
        type="button"
        onClick={onRetry}
        className="inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-[11.5px] font-semibold transition-opacity hover:opacity-85 active:scale-95"
        style={{
          borderColor: 'var(--color-accent-border)',
          color: 'var(--color-accent)',
          backgroundColor: 'var(--color-page)',
        }}
      >
        <RefreshCw className="h-3.5 w-3.5" />
        <span>আবার চেষ্টা করুন</span>
      </button>
    </div>
  );
});

export const AyahStudySheet = memo(function AyahStudySheet({
  isOpen,
  onClose,
  surahNumber,
  surahNameBn,
  surahNameAr,
  ayahNumber,
  tappedWordText,
  tappedWordPosition,
  indopakAyahWords,
}: AyahStudySheetProps) {
  const [activeTab, setActiveTab] = useState<StudyTabId>('translation');
  const [selectedEdition, setSelectedEdition] =
    useState<BnTranslationEdition>('ben-muhiuddinkhan');
  const [selectedTafsir, setSelectedTafsir] =
    useState<TafsirSlug>('bn-tafseer-ibn-e-kaseer');
  const [tafsirRoomy, setTafsirRoomy] = useState(false);
  const [showProseIrab, setShowProseIrab] = useState(false);
  const [copiedAyah, setCopiedAyah] = useState(false);

  // Per-edition / per-slug in-session state maps
  const [translationMap, setTranslationMap] = useState<
    Partial<Record<BnTranslationEdition, TabState<HybridTranslationData>>>
  >({});
  const [tafsirMap, setTafsirMap] = useState<
    Partial<Record<TafsirSlug, TabState<HybridTafsirData>>>
  >({});
  const [wordsState, setWordsState] = useState<TabState<WordDetailsData>>(
    makeEmptyTabState,
  );
  const [irabState, setIrabState] = useState<TabState<IrabAndSarfData>>(
    makeEmptyTabState,
  );
  const [qiraatWaqfState, setQiraatWaqfState] = useState<TabState<QiraatAndWaqfData>>(
    makeEmptyTabState,
  );

  const ayahKey = `${surahNumber}:${ayahNumber}`;
  const normalizedTapped = useMemo(
    () => normalizeArabicForMatch(tappedWordText),
    [tappedWordText],
  );
  const localWaqfSigns = useMemo(
    () => detectIndopakWaqfSigns(indopakAyahWords),
    [indopakAyahWords],
  );

  const bnTafsirs = useMemo(
    () => TAFSIR_EDITIONS.filter((t) => t.language === 'bn'),
    [],
  );
  const arTafsirs = useMemo(
    () => TAFSIR_EDITIONS.filter((t) => t.language === 'ar'),
    [],
  );

  // Reset per-ayah states when ayah changes
  useEffect(() => {
    setTranslationMap({});
    setTafsirMap({});
    setWordsState(makeEmptyTabState());
    setIrabState(makeEmptyTabState());
    setQiraatWaqfState(makeEmptyTabState());
    setShowProseIrab(false);
    setActiveTab('translation');
  }, [ayahKey]);

  // Escape key closes the sheet
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  const toErrorState = <T,>(err: unknown): TabState<T> => {
    const isOffline = err instanceof StudyOfflineError;
    return {
      loading: false,
      data: null,
      fromCache: false,
      error: isOffline
        ? err.message
        : 'তথ্য লোড করা যায়নি — একটু পরে আবার চেষ্টা করুন',
      isOffline,
    };
  };

  const loadTranslation = useCallback(
    (edition: BnTranslationEdition, force = false) => {
      const existing = translationMap[edition];
      if (!force && (existing?.loading || existing?.data)) return;
      setTranslationMap((prev) => ({
        ...prev,
        [edition]: {
          loading: true,
          data: null,
          fromCache: false,
          error: null,
          isOffline: false,
        },
      }));
      fetchHybridTranslation(surahNumber, ayahNumber, edition)
        .then((res) =>
          setTranslationMap((prev) => ({
            ...prev,
            [edition]: {
              loading: false,
              data: res.data,
              fromCache: res.fromCache,
              error: null,
              isOffline: false,
            },
          })),
        )
        .catch((err) =>
          setTranslationMap((prev) => ({
            ...prev,
            [edition]: toErrorState<HybridTranslationData>(err),
          })),
        );
    },
    [surahNumber, ayahNumber, translationMap],
  );

  const loadTafsir = useCallback(
    (slug: TafsirSlug, force = false) => {
      const existing = tafsirMap[slug];
      if (!force && (existing?.loading || existing?.data)) return;
      setTafsirMap((prev) => ({
        ...prev,
        [slug]: {
          loading: true,
          data: null,
          fromCache: false,
          error: null,
          isOffline: false,
        },
      }));
      fetchHybridTafsir(surahNumber, ayahNumber, slug)
        .then((res) =>
          setTafsirMap((prev) => ({
            ...prev,
            [slug]: {
              loading: false,
              data: res.data,
              fromCache: res.fromCache,
              error: null,
              isOffline: false,
            },
          })),
        )
        .catch((err) =>
          setTafsirMap((prev) => ({
            ...prev,
            [slug]: toErrorState<HybridTafsirData>(err),
          })),
        );
    },
    [surahNumber, ayahNumber, tafsirMap],
  );

  const loadOtherTab = useCallback(
    (tab: 'words' | 'irab' | 'qiraat-waqf', force = false) => {
      if (tab === 'words') {
        if (!force && (wordsState.loading || wordsState.data)) return;
        setWordsState((s) => ({ ...s, loading: true, error: null, isOffline: false }));
        fetchWordDetails(surahNumber, ayahNumber)
          .then((res) =>
            setWordsState({
              loading: false,
              data: res.data,
              fromCache: res.fromCache,
              error: null,
              isOffline: false,
            }),
          )
          .catch((err) => setWordsState(toErrorState<WordDetailsData>(err)));
        return;
      }

      if (tab === 'irab') {
        if (!force && (irabState.loading || irabState.data)) return;
        setIrabState((s) => ({ ...s, loading: true, error: null, isOffline: false }));
        fetchIrabAndSarf(surahNumber, ayahNumber)
          .then((res) =>
            setIrabState({
              loading: false,
              data: res.data,
              fromCache: res.fromCache,
              error: null,
              isOffline: false,
            }),
          )
          .catch((err) => setIrabState(toErrorState<IrabAndSarfData>(err)));
        return;
      }

      if (!force && (qiraatWaqfState.loading || qiraatWaqfState.data)) return;
      setQiraatWaqfState((s) => ({ ...s, loading: true, error: null, isOffline: false }));
      fetchQiraatAndWaqf(surahNumber, ayahNumber, indopakAyahWords)
        .then((res) =>
          setQiraatWaqfState({
            loading: false,
            data: res.data,
            fromCache: res.fromCache,
            error: null,
            isOffline: false,
          }),
        )
        .catch((err) => setQiraatWaqfState(toErrorState<QiraatAndWaqfData>(err)));
    },
    [
      surahNumber,
      ayahNumber,
      indopakAyahWords,
      wordsState.loading,
      wordsState.data,
      irabState.loading,
      irabState.data,
      qiraatWaqfState.loading,
      qiraatWaqfState.data,
    ],
  );

  // Lazy-fetch only active tab / edition / tafsir when sheet is open
  useEffect(() => {
    if (!isOpen) return;
    if (activeTab === 'translation') {
      loadTranslation(selectedEdition);
    } else if (activeTab === 'tafsir') {
      loadTafsir(selectedTafsir);
    } else {
      loadOtherTab(activeTab);
    }
  }, [
    isOpen,
    activeTab,
    selectedEdition,
    selectedTafsir,
    loadTranslation,
    loadTafsir,
    loadOtherTab,
  ]);

  if (!isOpen) return null;

  const activeTranslationState = translationMap[selectedEdition] ?? makeEmptyTabState();
  const activeTafsirState = tafsirMap[selectedTafsir] ?? makeEmptyTabState();
  const handleCopyFullAyah = useCallback(() => {
    const rawText = indopakAyahWords.join(' ').trim();
    if (!rawText) return;
    const formatted = formatAyahForCopy(rawText, surahNameBn, ayahNumber);
    void copyTextToClipboard(formatted).then((ok) => {
      if (!ok) return;
      setCopiedAyah(true);
      window.setTimeout(() => setCopiedAyah(false), 1800);
    });
  }, [indopakAyahWords, surahNameBn, ayahNumber]);

  const activeEditionMeta =
    BN_TRANSLATION_EDITIONS.find((e) => e.id === selectedEdition) ??
    BN_TRANSLATION_EDITIONS[0];
  const activeTafsirMeta =
    TAFSIR_EDITIONS.find((t) => t.slug === selectedTafsir) ?? TAFSIR_EDITIONS[0];

  const activeCacheFlag =
    activeTab === 'translation'
      ? activeTranslationState.fromCache
      : activeTab === 'tafsir'
        ? activeTafsirState.fromCache
        : activeTab === 'words'
          ? wordsState.fromCache
          : activeTab === 'irab'
            ? irabState.fromCache
            : qiraatWaqfState.fromCache;

  const matchedWordEntry = wordsState.data?.words.find(
    (w) =>
      (normalizedTapped && normalizeArabicForMatch(w.text) === normalizedTapped) ||
      w.position === tappedWordPosition,
  );

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/45 p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={`${surahNameBn} আয়াত ${toBengaliDigits(ayahNumber)} — অর্থ ও বিশ্লেষণ`}
      onClick={onClose}
    >
      <div
        className="sheet-enter flex max-h-[82vh] w-full max-w-[640px] flex-col overflow-hidden rounded-t-3xl sm:rounded-3xl border"
        style={{
          backgroundColor: 'var(--color-page)',
          borderColor: 'var(--color-accent-border)',
          color: 'var(--color-text)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Drag handle */}
        <div className="flex shrink-0 justify-center pt-2.5 pb-1">
          <div
            className="h-1 w-10 rounded-full"
            style={{ backgroundColor: 'var(--color-accent-border-soft)' }}
            aria-hidden="true"
          />
        </div>

        {/* Sticky Header */}
        <div
          className="shrink-0 border-b px-4 pb-3 pt-1"
          style={{ borderColor: 'var(--color-accent-border-soft)' }}
        >
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2
                  className="text-[14.5px] font-bold leading-snug"
                  style={{ color: 'var(--color-accent)' }}
                >
                  {surahNameBn} · আয়াত {toBengaliDigits(ayahNumber)}
                </h2>
                <span
                  className="arabic-script text-[15px] leading-none"
                  style={{ color: 'var(--color-text-muted)' }}
                >
                  {surahNameAr}
                </span>
                {activeCacheFlag ? (
                  <span
                    className="rounded-full px-2 py-0.5 text-[10px] font-medium"
                    style={{
                      backgroundColor: 'rgba(20, 184, 166, 0.14)',
                      color: 'var(--color-accent)',
                    }}
                  >
                    অফলাইন ক্যাশ
                  </span>
                ) : null}
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-1.5">
              {indopakAyahWords.length > 0 ? (
                <button
                  type="button"
                  onClick={handleCopyFullAyah}
                  aria-label="পুরো আয়াত কপি করুন"
                  className="inline-flex h-8 items-center gap-1 rounded-full border px-2.5 text-[11px] font-semibold leading-none transition-opacity hover:opacity-85 active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-accent)]"
                  style={{
                    borderColor: copiedAyah
                      ? 'var(--color-accent)'
                      : 'var(--color-accent-border-soft)',
                    color: copiedAyah ? 'var(--color-cartouche-text)' : 'var(--color-accent)',
                    backgroundColor: copiedAyah
                      ? 'var(--color-cartouche-bg)'
                      : 'var(--color-surface-subtle)',
                  }}
                >
                  {copiedAyah ? (
                    <Check className="h-3.5 w-3.5" strokeWidth={2.3} />
                  ) : (
                    <Copy className="h-3.5 w-3.5" strokeWidth={2} />
                  )}
                  <span>{copiedAyah ? 'কপি হয়েছে' : 'কপি'}</span>
                </button>
              ) : null}

              <button
                type="button"
                onClick={onClose}
                aria-label="বিশ্লেষণ প্যানেল বন্ধ করুন"
                className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border transition-opacity hover:opacity-80 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-accent)]"
                style={{
                  borderColor: 'var(--color-accent-border-soft)',
                  color: 'var(--color-text-muted)',
                  backgroundColor: 'var(--color-surface-subtle)',
                }}
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Full Arabic Ayah with tapped word highlighted in Soft Teal */}
          {indopakAyahWords.length > 0 ? (
            <div
              dir="rtl"
              className="arabic-script mt-2.5 max-h-[88px] overflow-y-auto rounded-xl px-3 py-2 text-[19px] sm:text-[21px] leading-[1.9]"
              style={{
                backgroundColor: 'var(--color-surface-subtle)',
                color: 'var(--color-text)',
              }}
            >
              {indopakAyahWords.map((word, idx) => {
                const isTapped =
                  normalizedTapped.length > 0 &&
                  normalizeArabicForMatch(word) === normalizedTapped;
                return (
                  <span key={`${word}-${idx}`}>
                    <span
                      className={isTapped ? 'rounded-md px-1.5 py-0.5' : undefined}
                      style={
                        isTapped
                          ? {
                              backgroundColor: 'rgba(20, 184, 166, 0.22)',
                              boxShadow: 'inset 0 -2px 0 rgba(15, 92, 122, 0.5)',
                            }
                          : undefined
                      }
                    >
                      {word}
                    </span>{' '}
                  </span>
                );
              })}
            </div>
          ) : null}

          {/* 5 Pill Tabs (all fit on desktop cleanly without a scrollbar) */}
          <div
            className="mt-3 flex items-center gap-1.5 overflow-x-auto pb-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
            role="tablist"
            aria-label="আয়াত বিশ্লেষণ ট্যাব"
          >
            {STUDY_TABS.map((tab) => {
              const Icon = tab.icon;
              const isSelected = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => setActiveTab(tab.id)}
                  className="inline-flex shrink-0 items-center gap-1 rounded-full border px-2.5 py-1.5 text-[11px] font-semibold leading-none whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-accent)]"
                  style={{
                    backgroundColor: isSelected
                      ? 'var(--color-cartouche-bg)'
                      : 'var(--color-surface-subtle)',
                    borderColor: isSelected
                      ? 'var(--color-cartouche-bg)'
                      : 'var(--color-accent-border-soft)',
                    color: isSelected
                      ? 'var(--color-cartouche-text)'
                      : 'var(--color-text)',
                  }}
                >
                  <Icon className="h-3.5 w-3.5 shrink-0" strokeWidth={1.9} />
                  <span>{tab.labelBn}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Scrollable Content Body */}
        <div className="flex-1 overflow-y-auto px-4 py-3.5 space-y-3.5">
          {/* TAB 1: অনুবাদ (fawazahmed0/quran-api CDN) */}
          {activeTab === 'translation' ? (
            <div className="space-y-3">
              <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
                {BN_TRANSLATION_EDITIONS.map((ed) => {
                  const isChosen = selectedEdition === ed.id;
                  return (
                    <button
                      key={ed.id}
                      type="button"
                      onClick={() => setSelectedEdition(ed.id)}
                      className="shrink-0 rounded-full border px-3 py-1 text-[11.5px] font-semibold whitespace-nowrap transition-colors"
                      style={{
                        borderColor: isChosen
                          ? 'var(--color-accent)'
                          : 'var(--color-accent-border-soft)',
                        backgroundColor: isChosen
                          ? 'var(--color-accent-soft)'
                          : 'transparent',
                        color: isChosen
                          ? 'var(--color-accent)'
                          : 'var(--color-text-muted)',
                      }}
                    >
                      {ed.shortBn}
                    </button>
                  );
                })}
              </div>

              {activeTranslationState.loading ? (
                <SkeletonCards rows={1} />
              ) : activeTranslationState.error ? (
                <ErrorFallback
                  message={activeTranslationState.error}
                  isOffline={activeTranslationState.isOffline}
                  onRetry={() => loadTranslation(selectedEdition, true)}
                />
              ) : activeTranslationState.data ? (
                <article
                  className="rounded-2xl border p-4"
                  style={{
                    borderColor: 'var(--color-accent-border-soft)',
                    backgroundColor: 'var(--color-surface-subtle)',
                  }}
                >
                  <p
                    className="font-bn whitespace-pre-line text-[14.5px] leading-[1.9]"
                    style={{ color: 'var(--color-text)' }}
                  >
                    {activeTranslationState.data.text}
                  </p>
                  <div
                    className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t pt-2 text-[10.5px]"
                    style={{
                      borderColor: 'var(--color-accent-border-soft)',
                      color: 'var(--color-text-muted)',
                    }}
                  >
                    <span>অনুবাদক: {activeEditionMeta?.authorBn}</span>
                    <span>সূত্র: fawazahmed0/quran-api</span>
                  </div>
                </article>
              ) : null}
            </div>
          ) : null}

          {/* TAB 2: তাফসির (spa5k/tafsir_api CDN — Bengali + Arabic) */}
          {activeTab === 'tafsir' ? (
            <div className="space-y-3">
              {/* Bengali Tafsirs */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span
                    className="text-[11px] font-semibold"
                    style={{ color: 'var(--color-text-muted)' }}
                  >
                    বাংলা তাফসির
                  </span>
                  <button
                    type="button"
                    onClick={() => setTafsirRoomy((prev) => !prev)}
                    className="rounded-full border px-2 py-0.5 text-[10.5px] font-medium"
                    style={{
                      borderColor: 'var(--color-accent-border-soft)',
                      color: 'var(--color-accent)',
                      backgroundColor: 'var(--color-surface-subtle)',
                    }}
                  >
                    লাইন স্পেসিং: {tafsirRoomy ? 'আরামদায়ক' : 'স্বাভাবিক'}
                  </button>
                </div>
                <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
                  {bnTafsirs.map((tf) => {
                    const isChosen = selectedTafsir === tf.slug;
                    return (
                      <button
                        key={tf.slug}
                        type="button"
                        onClick={() => setSelectedTafsir(tf.slug)}
                        className="shrink-0 rounded-full border px-2.5 py-1 text-[11px] font-semibold whitespace-nowrap transition-colors"
                        style={{
                          borderColor: isChosen
                            ? 'var(--color-accent)'
                            : 'var(--color-accent-border-soft)',
                          backgroundColor: isChosen
                            ? 'var(--color-accent-soft)'
                            : 'transparent',
                          color: isChosen
                            ? 'var(--color-accent)'
                            : 'var(--color-text-muted)',
                        }}
                      >
                        {tf.shortLabel}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Arabic Tafsirs */}
              <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
                <span
                  className="shrink-0 text-[11px] font-semibold"
                  style={{ color: 'var(--color-text-muted)' }}
                >
                  আরবি:
                </span>
                {arTafsirs.map((tf) => {
                  const isChosen = selectedTafsir === tf.slug;
                  return (
                    <button
                      key={tf.slug}
                      type="button"
                      onClick={() => setSelectedTafsir(tf.slug)}
                      dir="rtl"
                      className="arabic-classical shrink-0 rounded-full border px-3 py-0.5 text-[13px] font-bold whitespace-nowrap transition-colors"
                      style={{
                        borderColor: isChosen
                          ? 'var(--color-accent)'
                          : 'var(--color-accent-border-soft)',
                        backgroundColor: isChosen
                          ? 'var(--color-accent-soft)'
                          : 'transparent',
                        color: isChosen
                          ? 'var(--color-accent)'
                          : 'var(--color-text-muted)',
                      }}
                    >
                      {tf.shortLabel}
                    </button>
                  );
                })}
              </div>

              {activeTafsirState.loading ? (
                <SkeletonCards rows={2} />
              ) : activeTafsirState.error ? (
                <ErrorFallback
                  message={activeTafsirState.error}
                  isOffline={activeTafsirState.isOffline}
                  onRetry={() => loadTafsir(selectedTafsir, true)}
                />
              ) : activeTafsirState.data ? (
                <article
                  className="rounded-2xl border p-4"
                  style={{
                    borderColor: 'var(--color-accent-border-soft)',
                    backgroundColor: 'var(--color-page)',
                  }}
                >
                  <div className="mb-2.5 flex flex-wrap items-baseline justify-between gap-2">
                    <h3
                      className={
                        activeTafsirMeta?.language === 'ar'
                          ? 'arabic-classical text-[15px] font-bold'
                          : 'text-[12.5px] font-bold'
                      }
                      dir={activeTafsirMeta?.language === 'ar' ? 'rtl' : 'ltr'}
                      style={{ color: 'var(--color-accent)' }}
                    >
                      {activeTafsirMeta?.fullLabel}
                    </h3>
                    <span
                      className={
                        activeTafsirMeta?.language === 'ar'
                          ? 'arabic-classical text-[12px]'
                          : 'text-[11px]'
                      }
                      dir={activeTafsirMeta?.language === 'ar' ? 'rtl' : 'ltr'}
                      style={{ color: 'var(--color-text-muted)' }}
                    >
                      {activeTafsirMeta?.authorLabel}
                    </span>
                  </div>

                  <p
                    dir={activeTafsirMeta?.language === 'ar' ? 'rtl' : 'ltr'}
                    className={
                      activeTafsirMeta?.language === 'ar'
                        ? `arabic-classical whitespace-pre-line text-[16.5px] ${
                            tafsirRoomy ? 'leading-[2.25]' : 'leading-[1.95]'
                          }`
                        : `font-bn whitespace-pre-line text-[13.5px] ${
                            tafsirRoomy ? 'leading-[2.15]' : 'leading-[1.85]'
                          }`
                    }
                    style={{ color: 'var(--color-text)' }}
                  >
                    {activeTafsirState.data.text}
                  </p>

                  <div
                    className="mt-3 flex items-center justify-end border-t pt-2 text-[10.5px]"
                    style={{
                      borderColor: 'var(--color-accent-border-soft)',
                      color: 'var(--color-text-muted)',
                    }}
                  >
                    <span>সূত্র: spa5k/tafsir_api</span>
                  </div>
                </article>
              ) : null}
            </div>
          ) : null}

          {/* TAB 3: শব্দার্থ (গরীবুল কুরআন) — api.quranpedia.net */}
          {activeTab === 'words' ? (
            wordsState.loading ? (
              <SkeletonCards rows={3} />
            ) : wordsState.error ? (
              <ErrorFallback
                message={wordsState.error}
                isOffline={wordsState.isOffline}
                onRetry={() => loadOtherTab('words', true)}
              />
            ) : wordsState.data ? (
              <div className="space-y-3.5">
                {matchedWordEntry ? (
                  <div
                    className="rounded-2xl border p-3.5"
                    style={{
                      borderColor: 'var(--color-accent)',
                      backgroundColor: 'rgba(20, 184, 166, 0.08)',
                    }}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span
                        className="text-[10.5px] font-semibold"
                        style={{ color: 'var(--color-accent)' }}
                      >
                        নির্বাচিত শব্দ
                      </span>
                      {matchedWordEntry.root ? (
                        <span
                          dir="rtl"
                          className="arabic-classical rounded-full px-2 py-0.5 text-[11px] font-semibold"
                          style={{
                            backgroundColor: 'var(--color-page)',
                            color: 'var(--color-accent)',
                          }}
                        >
                          الجذر: {matchedWordEntry.root}
                        </span>
                      ) : null}
                    </div>
                    <div className="mt-1.5 flex items-baseline justify-between gap-3">
                      <span
                        dir="rtl"
                        className="arabic-classical text-[24px] font-bold leading-snug"
                        style={{ color: 'var(--color-text)' }}
                      >
                        {matchedWordEntry.text}
                      </span>
                      <div className="text-right">
                        <div
                          className="text-[12.5px] font-semibold"
                          style={{ color: 'var(--color-text)' }}
                        >
                          {matchedWordEntry.translationEn}
                        </div>
                        <div
                          className="text-[10.5px]"
                          style={{ color: 'var(--color-text-muted)' }}
                        >
                          {matchedWordEntry.transliteration}
                        </div>
                      </div>
                    </div>
                  </div>
                ) : null}

                {wordsState.data.gharibBooks.length > 0 ? (
                  <div className="space-y-2.5">
                    <h3
                      className="text-[12px] font-bold"
                      style={{ color: 'var(--color-accent)' }}
                    >
                      গরীবুল কুরআন (কঠিন শব্দের ব্যাখ্যা)
                    </h3>
                    {wordsState.data.gharibBooks.map((book) => (
                      <article
                        key={book.bookId}
                        className="rounded-2xl border p-3.5 space-y-2"
                        style={{
                          borderColor: 'var(--color-accent-border-soft)',
                          backgroundColor: 'var(--color-page)',
                        }}
                      >
                        <div
                          dir="rtl"
                          className="arabic-classical flex flex-wrap items-baseline justify-between gap-1 border-b pb-1.5 text-[12px]"
                          style={{
                            borderColor: 'var(--color-accent-border-soft)',
                            color: 'var(--color-accent)',
                          }}
                        >
                          <span className="font-bold">{book.nameAr}</span>
                          {book.authorAr ? (
                            <span style={{ color: 'var(--color-text-muted)' }}>
                              {book.authorAr}
                            </span>
                          ) : null}
                        </div>
                        <div className="space-y-2">
                          {book.words.map((gw, idx) => (
                            <div
                              key={`${book.bookId}-${idx}`}
                              dir="rtl"
                              className="arabic-classical rounded-xl px-2.5 py-2 text-[14.5px] leading-[1.8]"
                              style={{ backgroundColor: 'var(--color-surface-subtle)' }}
                            >
                              <span
                                className="font-bold"
                                style={{ color: 'var(--color-accent)' }}
                              >
                                {gw.text}:
                              </span>{' '}
                              <span style={{ color: 'var(--color-text)' }}>
                                {gw.meaning}
                              </span>
                            </div>
                          ))}
                        </div>
                      </article>
                    ))}
                  </div>
                ) : null}

                {wordsState.data.words.length > 0 ? (
                  <div className="space-y-2">
                    <h3
                      className="text-[12px] font-bold"
                      style={{ color: 'var(--color-accent)' }}
                    >
                      শব্দভিত্তিক তালিকা ({toBengaliDigits(wordsState.data.words.length)}টি শব্দ)
                    </h3>
                    <div className="grid grid-cols-2 gap-2">
                      {wordsState.data.words.map((w) => {
                        const isMatch = matchedWordEntry?.position === w.position;
                        return (
                          <div
                            key={w.position}
                            className="rounded-xl border p-2.5"
                            style={{
                              borderColor: isMatch
                                ? 'var(--color-accent)'
                                : 'var(--color-accent-border-soft)',
                              backgroundColor: isMatch
                                ? 'rgba(20, 184, 166, 0.10)'
                                : 'var(--color-surface-subtle)',
                            }}
                          >
                            <div
                              dir="rtl"
                              className="arabic-classical text-[18px] font-bold leading-snug"
                              style={{ color: 'var(--color-text)' }}
                            >
                              {w.text}
                            </div>
                            <div
                              className="mt-0.5 text-[11.5px] leading-snug"
                              style={{ color: 'var(--color-text)' }}
                            >
                              {w.translationEn}
                            </div>
                            {w.root ? (
                              <div
                                dir="rtl"
                                className="arabic-classical mt-1 text-[10.5px]"
                                style={{ color: 'var(--color-text-muted)' }}
                              >
                                মূল: {w.root}
                              </div>
                            ) : null}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ) : null}

                <p className="text-right text-[10.5px]" style={{ color: 'var(--color-text-muted)' }}>
                  সূত্র: api.quranpedia.net
                </p>
              </div>
            ) : null
          ) : null}

          {/* TAB 4: ই'রাব ও সরফ — api.quranpedia.net */}
          {activeTab === 'irab' ? (
            irabState.loading ? (
              <SkeletonCards rows={3} />
            ) : irabState.error ? (
              <ErrorFallback
                message={irabState.error}
                isOffline={irabState.isOffline}
                onRetry={() => loadOtherTab('irab', true)}
              />
            ) : irabState.data ? (
              <div className="space-y-3.5">
                {irabState.data.proseIrab ? (
                  <div
                    className="rounded-2xl border p-3.5"
                    style={{
                      borderColor: 'var(--color-accent-border-soft)',
                      backgroundColor: 'var(--color-surface-subtle)',
                    }}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <span
                          className="text-[12px] font-bold"
                          style={{ color: 'var(--color-accent)' }}
                        >
                          কিতাবি ই'রাব
                        </span>
                        <span
                          dir="rtl"
                          className="arabic-classical ml-2 text-[12px]"
                          style={{ color: 'var(--color-text-muted)' }}
                        >
                          {irabState.data.proseIrab.nameAr} — {irabState.data.proseIrab.authorAr}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => setShowProseIrab((p) => !p)}
                        className="rounded-full border px-2.5 py-0.5 text-[11px] font-semibold"
                        style={{
                          borderColor: 'var(--color-accent-border)',
                          color: 'var(--color-accent)',
                          backgroundColor: 'var(--color-page)',
                        }}
                      >
                        {showProseIrab ? 'সংক্ষিপ্ত করুন' : 'সম্পূর্ণ পড়ুন'}
                      </button>
                    </div>
                    {showProseIrab ? (
                      <p
                        dir="rtl"
                        className="arabic-classical mt-2.5 whitespace-pre-line text-[15.5px] leading-[1.95]"
                        style={{ color: 'var(--color-text)' }}
                      >
                        {irabState.data.proseIrab.text}
                      </p>
                    ) : null}
                  </div>
                ) : null}

                {irabState.data.syntaxClauses.length > 0 ? (
                  <div className="space-y-2.5">
                    <h3
                      className="text-[12px] font-bold"
                      style={{ color: 'var(--color-accent)' }}
                    >
                      বাক্যতাত্ত্বিক বিশ্লেষণ (الشجرة الإعرابية)
                    </h3>
                    <div className="space-y-2">
                      {irabState.data.syntaxClauses.flat().map((sw) => {
                        const isMatch =
                          normalizedTapped.length > 0 &&
                          normalizeArabicForMatch(sw.text) === normalizedTapped;
                        return (
                          <div
                            key={`${sw.position}-${sw.text}`}
                            dir="rtl"
                            className="rounded-xl border p-2.5"
                            style={{
                              borderColor: isMatch
                                ? 'var(--color-accent)'
                                : 'var(--color-accent-border-soft)',
                              backgroundColor: isMatch
                                ? 'rgba(20, 184, 166, 0.10)'
                                : 'var(--color-page)',
                            }}
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span
                                className="arabic-classical text-[17px] font-bold"
                                style={{ color: 'var(--color-text)' }}
                              >
                                {sw.text}
                              </span>
                              <div className="flex flex-wrap gap-1">
                                {sw.tokens.map((tok) => (
                                  <span
                                    key={tok.token}
                                    className="arabic-classical rounded-full px-2 py-0.5 text-[11px]"
                                    style={{
                                      backgroundColor: 'var(--color-surface-subtle)',
                                      color: 'var(--color-accent)',
                                    }}
                                  >
                                    {tok.text}: {tok.partOfSpeechAr}
                                    {tok.relationAr ? ` (${tok.relationAr})` : ''}
                                  </span>
                                ))}
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ) : null}

                {irabState.data.words.length > 0 ? (
                  <div className="space-y-2.5">
                    <h3
                      className="text-[12px] font-bold"
                      style={{ color: 'var(--color-accent)' }}
                    >
                      সরফ ও মূল ধাতু (الصرف والجذر)
                    </h3>
                    <div className="space-y-2">
                      {irabState.data.words.map((w) => {
                        const isMatch =
                          normalizedTapped.length > 0 &&
                          normalizeArabicForMatch(w.text) === normalizedTapped;
                        return (
                          <div
                            key={w.position}
                            dir="rtl"
                            className="rounded-xl border p-2.5"
                            style={{
                              borderColor: isMatch
                                ? 'var(--color-accent)'
                                : 'var(--color-accent-border-soft)',
                              backgroundColor: isMatch
                                ? 'rgba(20, 184, 166, 0.10)'
                                : 'var(--color-surface-subtle)',
                            }}
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span
                                className="arabic-classical text-[17px] font-bold"
                                style={{ color: 'var(--color-text)' }}
                              >
                                {w.text}
                              </span>
                              <div className="arabic-classical flex flex-wrap items-center gap-1.5 text-[11px]">
                                {w.root ? (
                                  <span
                                    className="rounded-full px-2 py-0.5 font-semibold"
                                    style={{
                                      backgroundColor: 'var(--color-page)',
                                      color: 'var(--color-accent)',
                                    }}
                                  >
                                    الجذر: {w.root}
                                  </span>
                                ) : null}
                                {w.lemma ? (
                                  <span style={{ color: 'var(--color-text-muted)' }}>
                                    الأصل: {w.lemma}
                                  </span>
                                ) : null}
                              </div>
                            </div>
                            <div className="mt-1.5 space-y-1">
                              {w.segments.map((seg, idx) => (
                                <div
                                  key={`${w.position}-s-${idx}`}
                                  className="arabic-classical text-[12.5px] leading-snug"
                                  style={{ color: 'var(--color-text-muted)' }}
                                >
                                  <span
                                    className="font-bold"
                                    style={{ color: 'var(--color-text)' }}
                                  >
                                    {seg.text}
                                  </span>{' '}
                                  — {seg.descriptionAr || seg.partOfSpeechAr}
                                </div>
                              ))}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ) : null}

                <p className="text-right text-[10.5px]" style={{ color: 'var(--color-text-muted)' }}>
                  সূত্র: api.quranpedia.net
                </p>
              </div>
            ) : null
          ) : null}

          {/* TAB 5: কিরাত ও ওয়াকফ — api.quranpedia.net + Indo-Pak Waqf Detector */}
          {activeTab === 'qiraat-waqf' ? (
            <div className="space-y-4">
              {/* Instant Local Indo-Pak Waqf Signs */}
              <div className="space-y-2">
                <h3
                  className="text-[12px] font-bold"
                  style={{ color: 'var(--color-accent)' }}
                >
                  এই আয়াতে ব্যবহৃত ইন্দো-পাক ওয়াকফ চিহ্ন
                </h3>
                {localWaqfSigns.length === 0 ? (
                  <p
                    className="rounded-xl border px-3 py-2.5 text-[12px]"
                    style={{
                      borderColor: 'var(--color-accent-border-soft)',
                      backgroundColor: 'var(--color-surface-subtle)',
                      color: 'var(--color-text-muted)',
                    }}
                  >
                    এই আয়াতের মাঝখানে কোনো বিশেষ ওয়াকফ চিহ্ন নেই; শ্বাস শেষ না হলে আয়াত শেষেই ওয়াকফ করুন।
                  </p>
                ) : (
                  <div className="space-y-2">
                    {localWaqfSigns.map((sign) => (
                      <div
                        key={sign.codePoint}
                        className="rounded-2xl border p-3"
                        style={{
                          borderColor: 'var(--color-accent-border-soft)',
                          backgroundColor: 'var(--color-surface-subtle)',
                        }}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span
                              className="arabic-script inline-flex h-8 w-8 items-center justify-center rounded-full border text-[19px]"
                              style={{
                                borderColor: 'var(--color-accent-border)',
                                backgroundColor: 'var(--color-page)',
                                color: 'var(--color-accent)',
                              }}
                            >
                              {sign.glyph}
                            </span>
                            <div>
                              <div
                                className="text-[12.5px] font-bold"
                                style={{ color: 'var(--color-text)' }}
                              >
                                {sign.nameBn}
                              </div>
                              <div
                                dir="rtl"
                                className="arabic-classical text-[11px]"
                                style={{ color: 'var(--color-text-muted)' }}
                              >
                                {sign.nameAr}
                              </div>
                            </div>
                          </div>
                          <span
                            className="rounded-full px-2 py-0.5 text-[10.5px] font-semibold"
                            style={{
                              backgroundColor: 'var(--color-accent-soft)',
                              color: 'var(--color-accent)',
                            }}
                          >
                            {toBengaliDigits(sign.count)} বার
                          </span>
                        </div>
                        <p
                          className="mt-2 text-[12px] leading-relaxed"
                          style={{ color: 'var(--color-text)' }}
                        >
                          {sign.rulingBn}
                        </p>
                        {sign.sampleWords.length > 0 ? (
                          <div
                            dir="rtl"
                            className="arabic-script mt-1.5 flex flex-wrap gap-1.5 text-[17px]"
                          >
                            {sign.sampleWords.map((sw) => (
                              <span
                                key={sw}
                                className="rounded-md px-2 py-0.5"
                                style={{
                                  backgroundColor: 'var(--color-page)',
                                  color: 'var(--color-accent)',
                                }}
                              >
                                {sw}
                              </span>
                            ))}
                          </div>
                        ) : null}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Remote Ten Qira'at + Numbering + Reflections */}
              {qiraatWaqfState.loading ? (
                <SkeletonCards rows={2} />
              ) : qiraatWaqfState.error ? (
                <ErrorFallback
                  message={qiraatWaqfState.error}
                  isOffline={qiraatWaqfState.isOffline}
                  onRetry={() => loadOtherTab('qiraat-waqf', true)}
                />
              ) : qiraatWaqfState.data ? (
                <div className="space-y-4">
                  {/* Ten Qira'at */}
                  <div className="space-y-2">
                    <h3
                      className="text-[12px] font-bold"
                      style={{ color: 'var(--color-accent)' }}
                    >
                      দশ কিরাত (القراءات العشر)
                    </h3>
                    {qiraatWaqfState.data.qiraatEntries.length === 0 ? (
                      <div
                        className="rounded-xl border px-3 py-2.5 text-[12px]"
                        style={{
                          borderColor: 'var(--color-accent-border-soft)',
                          backgroundColor: 'var(--color-surface-subtle)',
                          color: 'var(--color-text-muted)',
                        }}
                      >
                        এই আয়াতে দশ কিরাতের মধ্যে উল্লেখযোগ্য ফরশি পাঠ-পার্থক্য নেই।
                      </div>
                    ) : (
                      qiraatWaqfState.data.qiraatEntries.map((entry, idx) => (
                        <article
                          key={`${entry.word}-${idx}`}
                          dir="rtl"
                          className="rounded-2xl border p-3.5 space-y-2.5"
                          style={{
                            borderColor: 'var(--color-accent-border-soft)',
                            backgroundColor: 'var(--color-page)',
                          }}
                        >
                          <div
                            className="arabic-classical text-[19px] font-bold"
                            style={{ color: 'var(--color-accent)' }}
                          >
                            {entry.word}
                          </div>
                          <div className="space-y-2">
                            {entry.readings.map((reading, rIdx) => (
                              <div
                                key={rIdx}
                                className="rounded-xl p-2.5 space-y-2"
                                style={{ backgroundColor: 'var(--color-surface-subtle)' }}
                              >
                                <p
                                  className="arabic-classical text-[15px] leading-[1.8]"
                                  style={{ color: 'var(--color-text)' }}
                                >
                                  {reading.text}
                                </p>
                                <div className="flex flex-wrap gap-1.5">
                                  {reading.riwayahs.map((rw) => (
                                    <span
                                      key={`${rIdx}-${rw.riwayah}`}
                                      className="arabic-classical rounded-full border px-2 py-0.5 text-[11px] font-medium"
                                      style={{
                                        borderColor: 'var(--color-accent-border-soft)',
                                        backgroundColor: 'var(--color-page)',
                                        color: 'var(--color-accent)',
                                      }}
                                    >
                                      {rw.nameAr}
                                    </span>
                                  ))}
                                </div>
                              </div>
                            ))}
                          </div>
                        </article>
                      ))
                    )}
                  </div>

                  {/* Six Counting Schools */}
                  {qiraatWaqfState.data.numberingSystems.length > 0 ? (
                    <div
                      className="rounded-2xl border p-3.5"
                      style={{
                        borderColor: 'var(--color-accent-border-soft)',
                        backgroundColor: 'var(--color-page)',
                      }}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <h3
                          className="text-[12px] font-bold"
                          style={{ color: 'var(--color-accent)' }}
                        >
                          আয়াত সমাপ্তির গণনা (عدّ الآي)
                        </h3>
                        <span
                          className="text-[10.5px] font-medium"
                          style={{ color: 'var(--color-text-muted)' }}
                        >
                          {qiraatWaqfState.data.hasNumberingDifferences
                            ? 'মাযহাবভেদে পার্থক্য আছে'
                            : 'সর্বসম্মত'}
                        </span>
                      </div>
                      <div className="mt-2 grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                        {qiraatWaqfState.data.numberingSystems.map((sys) => (
                          <div
                            key={sys.system}
                            dir="rtl"
                            className="arabic-classical rounded-lg border px-2 py-1.5 text-center text-[12px]"
                            style={{
                              borderColor: 'var(--color-accent-border-soft)',
                              backgroundColor: 'var(--color-surface-subtle)',
                            }}
                          >
                            <div style={{ color: 'var(--color-text-muted)' }}>
                              {sys.nameAr}
                            </div>
                            <div
                              className="font-bold"
                              style={{ color: 'var(--color-accent)' }}
                            >
                              {sys.numbers.join(' / ')}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  ) : null}

                  {/* Tadabburiyyah Stops */}
                  {qiraatWaqfState.data.reflections.length > 0 ? (
                    <div className="space-y-2">
                      <h3
                        className="text-[12px] font-bold"
                        style={{ color: 'var(--color-accent)' }}
                      >
                        তাদাব্বুরী ওয়াকফাহ (الوقفات التدبرية)
                      </h3>
                      {qiraatWaqfState.data.reflections.map((ref) => (
                        <article
                          key={ref.id}
                          dir="rtl"
                          className="rounded-2xl border p-3"
                          style={{
                            borderColor: 'var(--color-accent-border-soft)',
                            backgroundColor: 'var(--color-surface-subtle)',
                          }}
                        >
                          <p
                            className="arabic-classical text-[15px] leading-[1.85]"
                            style={{ color: 'var(--color-text)' }}
                          >
                            {ref.text}
                          </p>
                          <div
                            className="arabic-classical mt-1.5 flex items-center justify-between text-[11px]"
                            style={{ color: 'var(--color-text-muted)' }}
                          >
                            <span>{ref.authorAr}</span>
                            {ref.sourceNameAr ? <span>{ref.sourceNameAr}</span> : null}
                          </div>
                        </article>
                      ))}
                    </div>
                  ) : null}

                  {qiraatWaqfState.data.waqfBooks.length > 0 ? (
                    <div className="space-y-1.5">
                      <h3
                        className="text-[12px] font-bold"
                        style={{ color: 'var(--color-accent)' }}
                      >
                        সংশ্লিষ্ট ওয়াকফ-ইবতিদা কিতাব
                      </h3>
                      {qiraatWaqfState.data.waqfBooks.map((wb) => (
                        <div
                          key={wb.id}
                          dir="rtl"
                          className="arabic-classical rounded-xl border px-3 py-2 text-[13px]"
                          style={{
                            borderColor: 'var(--color-accent-border-soft)',
                            color: 'var(--color-text)',
                          }}
                        >
                          {wb.nameAr} {wb.authorAr ? `— ${wb.authorAr}` : ''}
                        </div>
                      ))}
                    </div>
                  ) : null}

                  <p className="text-right text-[10.5px]" style={{ color: 'var(--color-text-muted)' }}>
                    সূত্র: api.quranpedia.net
                  </p>
                </div>
              ) : null}
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
});

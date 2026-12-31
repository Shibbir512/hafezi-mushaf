import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BookOpen, Copy, ListChecks } from 'lucide-react';
import { copyTextToClipboard, formatAyahForCopy } from '../utils/clipboard';
import { useTheme } from '../context/ThemeContext';
import { MARK_META_MAP } from '../data/markMeta';
import { findRukuEndOnLine } from '../data/rukuLocations';
import {
  deleteWordMark,
  getRequiredStreak,
  loadAndSeedParaLogs,
  loadAndSeedWordMarks,
  loadTarawihState,
  putParaLog,
  putTarawihState,
  putWordMark,
  resetWordMarksToDemo,
} from '../db/mushafDb';
import { getPageByOnlineNumber, loadMushafIndex } from '../services/mushafLoader';
import {
  getMutashabihatForAyah,
  getMutashabihatForPage,
  getPageMutashabihatCount,
  loadMutashabihatIndex,
} from '../services/mutashabihatLoader';
import { downloadBackupJson, restoreBackupFromFile } from '../services/backupService';
import { OfflineStatusBadge, usePwaStatus } from './PwaPrompt';
import {
  MAX_ZOOM_PERCENT,
  MIN_ZOOM_PERCENT,
  type AppView,
  type LukmaTestMode,
  type MushafIndexManifest,
  type MushafPageData,
  type MushafWordToken,
  type ParaRevisionLog,
  type ReturnStackEntry,
  type TarawihStateRecord,
  type WordMarkRecord,
  type WordMarkType,
  type ZoomPercent,
} from '../types/mushaf';
import { formatParaPage, toBengaliDigits } from '../utils/numerals';
import { AppTabBar } from './AppTabBar';
import { LukmaTestBar } from './LukmaTestBar';
import { MarkActionBar } from './MarkActionBar';
import { MushafHeader, TopUtilityBar } from './MushafHeader';
import { MushafLineRow, MushafReflowBody } from './MushafLineRow';
import { RevisionToolbar } from './RevisionToolbar';
import { useMushafSwipe, type PageTransitionDir } from '../hooks/useMushafSwipe';
import { usePinchZoom } from '../hooks/usePinchZoom';
import {
  BorderSideCenterSvg,
  BorderTopCenterSvg,
  FooterWingSvg,
} from './MushafOrnaments';
import { RukuMarker } from './ornaments/RukuMarker';

const HeatmapView = lazy(() =>
  import('./HeatmapView').then((m) => ({ default: m.HeatmapView })),
);
const TarawihView = lazy(() =>
  import('./TarawihView').then((m) => ({ default: m.TarawihView })),
);
const QuickJumpModal = lazy(() =>
  import('./QuickJumpModal').then((m) => ({ default: m.QuickJumpModal })),
);
const MutashabihatModal = lazy(() =>
  import('./MutashabihatModal').then((m) => ({ default: m.MutashabihatModal })),
);
const PageMenuSheet = lazy(() =>
  import('./PageMenuSheet').then((m) => ({ default: m.PageMenuSheet })),
);
const AyahStudySheet = lazy(() =>
  import('./AyahStudySheet').then((m) => ({ default: m.AyahStudySheet })),
);

const LAST_PAGE_STORAGE_KEY = 'mushaf-last-online-page';
const ZOOM_STORAGE_KEY = 'mushaf-zoom-percent';

function readInitialZoom(): ZoomPercent {
  try {
    const raw = window.localStorage.getItem(ZOOM_STORAGE_KEY);
    const parsed = raw ? Number.parseInt(raw, 10) : NaN;
    if (Number.isFinite(parsed) && parsed >= MIN_ZOOM_PERCENT && parsed <= MAX_ZOOM_PERCENT) {
      return parsed;
    }
  } catch {
    // Ignore storage errors.
  }
  return MIN_ZOOM_PERCENT;
}

function readLastOnlinePage(): number {
  try {
    const raw = window.localStorage.getItem(LAST_PAGE_STORAGE_KEY);
    const parsed = raw ? Number.parseInt(raw, 10) : NaN;
    if (!Number.isNaN(parsed) && parsed >= 1 && parsed <= 610) {
      return parsed;
    }
  } catch {
    // Ignore storage errors.
  }
  return 1;
}

function createEmptyParaLogs(): Record<number, ParaRevisionLog> {
  const map: Record<number, ParaRevisionLog> = {};
  for (let p = 1; p <= 30; p += 1) {
    map[p] = { para: p, lastRevisedAt: null, revisionCount: 0 };
  }
  return map;
}

export function MushafPage() {
  const { theme, setTheme } = useTheme();
  const { canInstall, isOffline, promptInstall, dismissPrompt } = usePwaStatus();
  const [backupError, setBackupError] = useState<string | null>(null);
  const [activeView, setActiveView] = useState<AppView>('mushaf');
  const [manifest, setManifest] = useState<MushafIndexManifest | null>(null);
  const [currentOnlinePage, setCurrentOnlinePage] = useState<number>(readLastOnlinePage);
  const [currentPage, setCurrentPage] = useState<MushafPageData | null>(null);
  const [isLoadingPage, setIsLoadingPage] = useState<boolean>(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [zoomPercent, setZoomPercent] = useState<ZoomPercent>(readInitialZoom);
  const [bodyBox, setBodyBox] = useState<{ width: number; height: number }>({
    width: 340,
    height: 540,
  });
  const bodyContainerRef = useRef<HTMLDivElement | null>(null);
  const mushafFrameRef = useRef<HTMLElement | null>(null);
  const [selectedWordId, setSelectedWordId] = useState<string | null>(null);
  const [selectedRange, setSelectedRange] = useState<{
    startKey: string;
    endKey: string;
  } | null>(null);
  const [isRangeMode, setIsRangeMode] = useState(false);
  const [isFullAyahSelected, setIsFullAyahSelected] = useState(false);
  const [marks, setMarks] = useState<Record<string, WordMarkRecord>>({});
  const [paraLogs, setParaLogs] = useState<Record<number, ParaRevisionLog>>(createEmptyParaLogs);
  const [tarawihState, setTarawihState] = useState<TarawihStateRecord>({
    id: 'default',
    scheduleMode: '27-night',
    customNights: 20,
    currentNight: 1,
    coHafizSplit: 'full',
    checkedMutashabihatIds: [],
    pinnedMutashabihatIds: ['group-jannat-naeem'],
  });

  const [isMutashabihatOpen, setIsMutashabihatOpen] = useState(false);
  const [isStudySheetOpen, setIsStudySheetOpen] = useState(false);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isQuickJumpOpen, setIsQuickJumpOpen] = useState(false);
  const [returnStack, setReturnStack] = useState<ReturnStackEntry[]>([]);
  const [highlightedAyah, setHighlightedAyah] = useState<number | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [selectedAyahMatchCount, setSelectedAyahMatchCount] = useState<number | null>(null);
  const [mutashabihatIndexReady, setMutashabihatIndexReady] = useState(false);

  // Phase 6: Solo Revision "Lukma Test" state
  const [isLukmaTestActive, setIsLukmaTestActive] = useState(false);
  const [lukmaTestMode, setLukmaTestMode] = useState<LukmaTestMode>('full');
  const [revealedWordIds, setRevealedWordIds] = useState<Set<string>>(() => new Set());
  const [isPeeking, setIsPeeking] = useState(false);
  const [sessionLukmaCount, setSessionLukmaCount] = useState(0);
  const [pageMutashabihatAyahKeys, setPageMutashabihatAyahKeys] = useState<Set<string>>(
    () => new Set(),
  );

  const [pageTransitionDir, setPageTransitionDir] = useState<PageTransitionDir | null>(null);
  const [pageFlipPill, setPageFlipPill] = useState<{
    key: number;
    label: string;
  } | null>(null);
  const hasMountedPageRef = useRef(false);
  const pageFlipTimerRef = useRef<number | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const highlightTimerRef = useRef<number | null>(null);

  const totalPages = manifest?.totalPages ?? 610;
  const canGoPrev = currentOnlinePage > 1;
  const canGoNext = currentOnlinePage < totalPages;
  const returnEntry = returnStack.length > 0 ? returnStack[returnStack.length - 1] : null;

  // Hydrate manifest + all 3 IndexedDB stores in parallel on boot
  useEffect(() => {
    let active = true;
    Promise.all([
      loadMushafIndex(),
      loadMutashabihatIndex(),
      loadAndSeedWordMarks(),
      loadAndSeedParaLogs(),
      loadTarawihState(),
    ])
      .then(([loadedManifest, , loadedMarks, loadedLogs, loadedTarawih]) => {
        if (!active) return;
        setManifest(loadedManifest);
        setMutashabihatIndexReady(true);
        setMarks(loadedMarks);
        setParaLogs(loadedLogs);
        setTarawihState(loadedTarawih);
      })
      .catch((error) => {
        console.error('Failed to initialize Mushaf Companion:', error);
        if (active) setLoadError('মুসহাফের তথ্য লোড করা যায়নি।');
      });

    return () => {
      active = false;
    };
  }, []);

  // Load current page from per-Para JSON chunk whenever currentOnlinePage changes
  useEffect(() => {
    let active = true;
    const targetPage = Math.max(1, Math.min(totalPages, Math.floor(Number(currentOnlinePage) || 1)));
    setIsLoadingPage(true);
    setLoadError(null);
    // Clear stale previous page immediately so header/body/footer stay in lockstep
    setCurrentPage((prev) => (prev && prev.onlinePage === targetPage ? prev : null));

    getPageByOnlineNumber(targetPage)
      .then((pageData) => {
        if (!active) return;
        setCurrentPage(pageData);
        setIsLoadingPage(false);
        try {
          window.localStorage.setItem(LAST_PAGE_STORAGE_KEY, String(pageData.onlinePage));
        } catch {
          // Ignore storage errors.
        }
      })
      .catch((error) => {
        console.error('Failed to load Mushaf page chunk:', error);
        if (!active) return;
        setCurrentPage(null);
        setLoadError(`পৃষ্ঠা ${toBengaliDigits(targetPage)} লোড করা যায়নি।`);
        setIsLoadingPage(false);
      });

    return () => {
      active = false;
    };
  }, [currentOnlinePage, totalPages]);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
      if (highlightTimerRef.current !== null) window.clearTimeout(highlightTimerRef.current);
      if (pageFlipTimerRef.current !== null) window.clearTimeout(pageFlipTimerRef.current);
    };
  }, []);

  const showToast = useCallback((message: string, durationMs = 2600) => {
    setToastMessage(message);
    if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => {
      setToastMessage(null);
      toastTimerRef.current = null;
    }, durationMs);
  }, []);

  const triggerAyahHighlight = useCallback((ayahNumber: number | null) => {
    setHighlightedAyah(ayahNumber);
    if (highlightTimerRef.current !== null) {
      window.clearTimeout(highlightTimerRef.current);
      highlightTimerRef.current = null;
    }
    if (ayahNumber != null) {
      highlightTimerRef.current = window.setTimeout(() => {
        setHighlightedAyah(null);
        highlightTimerRef.current = null;
      }, 2600);
    }
  }, []);

  const navigateToOnlinePage = useCallback(
    (onlinePage: number, ayahNumber?: number | null) => {
      const numeric = Math.floor(Number(onlinePage));
      if (!Number.isFinite(numeric)) return;
      const clamped = Math.max(1, Math.min(totalPages, numeric));
      setCurrentOnlinePage(clamped);
      setActiveView('mushaf');
      setSelectedWordId(null);
      setSelectedRange(null);
      setIsRangeMode(false);
      setIsFullAyahSelected(false);
      triggerAyahHighlight(ayahNumber ?? null);
    },
    [totalPages, triggerAyahHighlight],
  );

  const triggerPageHaptic = useCallback(() => {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      try {
        navigator.vibrate(12);
      } catch {
        // Ignore browsers/WebViews that restrict vibrate.
      }
    }
  }, []);

  const handlePrevPage = useCallback(
    (dir: PageTransitionDir = 'prev-h') => {
      if (!canGoPrev) return;
      triggerPageHaptic();
      setPageTransitionDir(dir);
      navigateToOnlinePage(currentOnlinePage - 1);
    },
    [canGoPrev, currentOnlinePage, navigateToOnlinePage, triggerPageHaptic],
  );

  const handleNextPage = useCallback(
    (dir: PageTransitionDir = 'next-h') => {
      if (!canGoNext) return;
      triggerPageHaptic();
      setPageTransitionDir(dir);
      navigateToOnlinePage(currentOnlinePage + 1);
    },
    [canGoNext, currentOnlinePage, navigateToOnlinePage, triggerPageHaptic],
  );

  const orderedPageWords = useMemo(() => {
    const list: MushafWordToken[] = [];
    if (!currentPage) return list;
    for (const line of currentPage.lines) {
      if (line.type !== 'ayah-line') continue;
      for (const token of line.tokens) {
        if (token.kind === 'word') list.push(token);
      }
    }
    return list;
  }, [currentPage]);

  const wordLookup = useMemo(() => {
    const map = new Map<string, MushafWordToken>();
    for (const token of orderedPageWords) {
      map.set(token.id, token);
    }
    return map;
  }, [orderedPageWords]);

  const selectedRangeIds = useMemo(() => {
    const set = new Set<string>();
    if (!selectedRange) return set;
    const startIdx = orderedPageWords.findIndex((w) => w.id === selectedRange.startKey);
    const endIdx = orderedPageWords.findIndex((w) => w.id === selectedRange.endKey);
    if (startIdx === -1 || endIdx === -1) return set;
    const lo = Math.min(startIdx, endIdx);
    const hi = Math.max(startIdx, endIdx);
    for (let i = lo; i <= hi; i += 1) {
      set.add(orderedPageWords[i].id);
    }
    return set;
  }, [selectedRange, orderedPageWords]);

  const selectedWord = selectedWordId ? wordLookup.get(selectedWordId) ?? null : null;
  const selectedMark = selectedWordId ? marks[selectedWordId] ?? null : null;
  const visibleSelectedMark =
    selectedMark && selectedMark.status !== 'archived' ? selectedMark : null;
  const activeMarkType = visibleSelectedMark ? visibleSelectedMark.markType : null;

  // Update toolbar `ম্যাপ (X)` count for selected ayah (or fall back to instant page count)
  useEffect(() => {
    if (!selectedWord || !currentPage) {
      setSelectedAyahMatchCount(null);
      return;
    }
    let active = true;
    getMutashabihatForAyah(selectedWord.surah, selectedWord.ayah, currentPage.para)
      .then((data) => {
        if (!active) return;
        const nonSingle = data ? data.matches.filter((m) => !m.isSingleWordMatch).length : 0;
        setSelectedAyahMatchCount(nonSingle);
      })
      .catch(() => {
        if (active) setSelectedAyahMatchCount(null);
      });
    return () => {
      active = false;
    };
  }, [selectedWord, currentPage]);

  const mapBadgeCount = mutashabihatIndexReady
    ? selectedAyahMatchCount !== null
      ? selectedAyahMatchCount
      : getPageMutashabihatCount(currentOnlinePage)
    : 0;

  const persistMark = useCallback((record: WordMarkRecord) => {
    putWordMark(record).catch((error) => {
      console.error('Failed to persist word mark:', error);
    });
  }, []);

  const handleChangeZoom = useCallback((nextZoom: ZoomPercent) => {
    const clamped = Math.max(
      MIN_ZOOM_PERCENT,
      Math.min(MAX_ZOOM_PERCENT, Math.round(nextZoom)),
    );
    setZoomPercent(clamped);
    try {
      window.localStorage.setItem(ZOOM_STORAGE_KEY, String(clamped));
    } catch {
      // Ignore storage errors.
    }
  }, []);

  const handleLivePinchZoom = useCallback((nextZoom: ZoomPercent) => {
    setZoomPercent(nextZoom);
  }, []);

  const handlePinchZoomEnd = useCallback((finalZoom: ZoomPercent) => {
    try {
      window.localStorage.setItem(ZOOM_STORAGE_KEY, String(finalZoom));
    } catch {
      // Ignore storage errors.
    }
  }, []);

  // Measure the available Mushaf body box dynamically for true Fit-to-Any-Screen 15-line sizing
  useEffect(() => {
    if (activeView !== 'mushaf') return;
    const node = bodyContainerRef.current;
    if (!node || typeof ResizeObserver === 'undefined') return;

    const update = () => {
      const rect = node.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        setBodyBox((prev) => {
          const w = Math.round(rect.width);
          const h = Math.round(rect.height);
          if (Math.abs(prev.width - w) <= 1 && Math.abs(prev.height - h) <= 1) {
            return prev;
          }
          return { width: w, height: h };
        });
      }
    };

    update();
    const observer = new ResizeObserver(update);
    observer.observe(node);
    return () => observer.disconnect();
  }, [activeView, isLoadingPage, isLukmaTestActive]);

  // Reset revealed words & peek whenever page turns or test mode changes (keeping test mode ON)
  useEffect(() => {
    setRevealedWordIds(new Set());
    setIsPeeking(false);
  }, [currentOnlinePage, lukmaTestMode]);

  // Load current page's Mutashabihat ayah keys for `শুধু দুর্বল` weak-spot drill
  useEffect(() => {
    if (!currentPage || !isLukmaTestActive) return;
    let active = true;
    getMutashabihatForPage(currentPage.onlinePage, currentPage.para)
      .then((items) => {
        if (!active) return;
        const set = new Set<string>();
        for (const item of items) {
          if (item.matches.some((m) => !m.isSingleWordMatch)) {
            set.add(`${item.surah}:${item.ayah}`);
          }
        }
        setPageMutashabihatAyahKeys(set);
      })
      .catch(() => {
        if (active) setPageMutashabihatAyahKeys(new Set());
      });
    return () => {
      active = false;
    };
  }, [currentPage, isLukmaTestActive]);

  // Compute testable ayah lines & reveal progress for the Lukma Test control strip
  const lukmaLineStats = useMemo(() => {
    if (!currentPage) {
      return {
        totalTestableLines: 0,
        revealedLinesCount: 0,
        allRevealed: false,
        hasWeakTargets: false,
        hiddenWordIdsByLine: [] as string[][],
      };
    }

    let hasWeakTargets = false;
    const hiddenWordIdsByLine: string[][] = [];
    let totalTestableLines = 0;
    let revealedLinesCount = 0;

    for (const line of currentPage.lines) {
      if (line.type !== 'ayah-line') continue;
      const wordTokens = line.tokens.filter((t): t is MushafWordToken => t.kind === 'word');
      if (wordTokens.length === 0) continue;

      const firstId = wordTokens[0].id;
      const eligibleIds: string[] = [];

      for (const token of wordTokens) {
        const mark = marks[token.id];
        const isMarked = Boolean(mark && mark.status !== 'archived');
        const isWeak = isMarked || pageMutashabihatAyahKeys.has(`${token.surah}:${token.ayah}`);
        if (isWeak) hasWeakTargets = true;

        if (lukmaTestMode === 'full') {
          eligibleIds.push(token.id);
        } else if (lukmaTestMode === 'first-word') {
          if (token.id !== firstId) eligibleIds.push(token.id);
        } else if (isWeak) {
          eligibleIds.push(token.id);
        }
      }

      if (eligibleIds.length === 0) continue;
      totalTestableLines += 1;

      const stillHidden = eligibleIds.filter((id) => !revealedWordIds.has(id));
      if (stillHidden.length === 0) {
        revealedLinesCount += 1;
      } else {
        hiddenWordIdsByLine.push(stillHidden);
      }
    }

    return {
      totalTestableLines,
      revealedLinesCount,
      allRevealed: totalTestableLines > 0 && revealedLinesCount === totalTestableLines,
      hasWeakTargets,
      hiddenWordIdsByLine,
    };
  }, [currentPage, marks, pageMutashabihatAyahKeys, lukmaTestMode, revealedWordIds]);

  const handleToggleLukmaTest = useCallback(() => {
    setIsLukmaTestActive((prev) => {
      const next = !prev;
      setRevealedWordIds(new Set());
      setIsPeeking(false);
      if (next) setSessionLukmaCount(0);
      return next;
    });
  }, []);

  const handleRevealNextLine = useCallback(() => {
    const nextHiddenLine = lukmaLineStats.hiddenWordIdsByLine[0];
    if (!nextHiddenLine || nextHiddenLine.length === 0) return;
    setRevealedWordIds((prev) => {
      const next = new Set(prev);
      for (const id of nextHiddenLine) next.add(id);
      return next;
    });
  }, [lukmaLineStats.hiddenWordIdsByLine]);

  const handleReblurAll = useCallback(() => {
    setRevealedWordIds(new Set());
    setIsPeeking(false);
    setSelectedWordId(null);
  }, []);

  const handlePeekStart = useCallback(() => setIsPeeking(true), []);
  const handlePeekEnd = useCallback(() => setIsPeeking(false), []);

  // Desktop keyboard shortcuts for Lukma Test mode (`Space` / `ArrowDown` reveal next line)
  useEffect(() => {
    if (
      activeView !== 'mushaf' ||
      !isLukmaTestActive ||
      isMenuOpen ||
      isMutashabihatOpen ||
      isQuickJumpOpen ||
      isStudySheetOpen
    ) {
      return;
    }
    const onKeyDown = (event: KeyboardEvent) => {
      const tag = (event.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || tag === 'BUTTON') return;
      if (event.key === 'ArrowDown' || event.key === ' ') {
        event.preventDefault();
        handleRevealNextLine();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    activeView,
    isLukmaTestActive,
    isMenuOpen,
    isMutashabihatOpen,
    isQuickJumpOpen,
    isStudySheetOpen,
    handleRevealNextLine,
  ]);

  const handleSelectWord = useCallback(
    (wordId: string, wasBlurred?: boolean, shiftKey?: boolean) => {
      if (wasBlurred) {
        // Reveal blurred word AND select it so the Hafiz can log a mark in 1 tap
        setRevealedWordIds((prev) => {
          const next = new Set(prev);
          next.add(wordId);
          return next;
        });
        setSelectedWordId(wordId);
        setSelectedRange(null);
        setIsRangeMode(false);
        setIsFullAyahSelected(false);
        return;
      }

      // Multi-word range selection via desktop Shift+Click or mobile `একাধিক শব্দ` mode
      if ((shiftKey || isRangeMode) && selectedWordId && selectedWordId !== wordId) {
        setSelectedRange({ startKey: selectedWordId, endKey: wordId });
        setIsRangeMode(false);
        setIsFullAyahSelected(false);
        return;
      }

      setSelectedRange(null);
      setIsRangeMode(false);
      setIsFullAyahSelected(false);
      setSelectedWordId((prev) => (prev === wordId ? null : wordId));
    },
    [isRangeMode, selectedWordId],
  );

  const handleToggleRangeMode = useCallback(() => {
    if (!selectedWordId) return;
    setIsRangeMode((prev) => {
      const next = !prev;
      if (next) {
        setIsFullAyahSelected(false);
        showToast('দ্বিতীয় শব্দে ট্যাপ করলে মাঝের সব শব্দ নির্বাচন হবে', 2200);
      }
      return next;
    });
  }, [selectedWordId, showToast]);

  const handleSelectFullAyah = useCallback(() => {
    if (!selectedWord) return;
    const ayahWords = orderedPageWords.filter(
      (w) => w.surah === selectedWord.surah && w.ayah === selectedWord.ayah,
    );
    if (ayahWords.length === 0) return;
    setSelectedRange({
      startKey: ayahWords[0].id,
      endKey: ayahWords[ayahWords.length - 1].id,
    });
    setIsRangeMode(false);
    setIsFullAyahSelected(true);
    showToast(`পুরো আয়াত নির্বাচিত (${toBengaliDigits(ayahWords.length)}টি শব্দ)`, 1800);
  }, [selectedWord, orderedPageWords, showToast]);

  const handleCopySelection = useCallback(async () => {
    if (!selectedWord || !currentPage) return;

    // Full Ayah copy: assemble across previous/next page boundaries if split
    if (isFullAyahSelected) {
      const targetSurah = selectedWord.surah;
      const targetAyah = selectedWord.ayah;
      const wordsMap = new Map<number, string>();

      for (const w of orderedPageWords) {
        if (w.surah === targetSurah && w.ayah === targetAyah) {
          wordsMap.set(w.position, w.text);
        }
      }

      // Check previous page if ayah starts at the very beginning of currentPage
      const firstPageWord = orderedPageWords[0];
      if (
        firstPageWord &&
        firstPageWord.surah === targetSurah &&
        firstPageWord.ayah === targetAyah &&
        firstPageWord.position > 1 &&
        currentPage.onlinePage > 1
      ) {
        try {
          const prevPage = await getPageByOnlineNumber(currentPage.onlinePage - 1);
          for (const line of prevPage.lines) {
            if (line.type !== 'ayah-line') continue;
            for (const tok of line.tokens) {
              if (
                tok.kind === 'word' &&
                tok.surah === targetSurah &&
                tok.ayah === targetAyah
              ) {
                wordsMap.set(tok.position, tok.text);
              }
            }
          }
        } catch {
          // Keep words available on current page.
        }
      }

      // Check next page if ayah runs past the end of currentPage without an ayah-end token
      const hasAyahEndOnCurrent = currentPage.lines.some(
        (line) =>
          line.type === 'ayah-line' &&
          line.tokens.some(
            (tok) =>
              tok.kind === 'ayah-end' &&
              tok.surah === targetSurah &&
              tok.ayah === targetAyah,
          ),
      );
      if (!hasAyahEndOnCurrent && currentPage.onlinePage < totalPages) {
        try {
          const nextPage = await getPageByOnlineNumber(currentPage.onlinePage + 1);
          for (const line of nextPage.lines) {
            if (line.type !== 'ayah-line') continue;
            for (const tok of line.tokens) {
              if (
                tok.kind === 'word' &&
                tok.surah === targetSurah &&
                tok.ayah === targetAyah
              ) {
                wordsMap.set(tok.position, tok.text);
              }
            }
          }
        } catch {
          // Keep words available on current page.
        }
      }

      const fullArabic = [...wordsMap.entries()]
        .sort((a, b) => a[0] - b[0])
        .map((entry) => entry[1])
        .join(' ');
      const surahBn =
        manifest?.surahs[targetSurah - 1]?.bengaliName ?? currentPage.surahNameBengali;
      const formatted = formatAyahForCopy(fullArabic, surahBn, targetAyah);
      const ok = await copyTextToClipboard(formatted);
      showToast(ok ? 'কপি হয়েছে ✓' : 'কপি করা যায়নি', 1800);
      return;
    }

    // Single word or multi-word range copy
    const textToCopy =
      selectedRangeIds.size > 1
        ? orderedPageWords
            .filter((w) => selectedRangeIds.has(w.id))
            .map((w) => w.text)
            .join(' ')
        : selectedWord.text;

    const ok = await copyTextToClipboard(textToCopy);
    showToast(ok ? 'কপি হয়েছে ✓' : 'কপি করা যায়নি', 1800);
  }, [
    selectedWord,
    currentPage,
    isFullAyahSelected,
    orderedPageWords,
    totalPages,
    manifest,
    selectedRangeIds,
    showToast,
  ]);

  const handleToggleMark = useCallback(
    (type: WordMarkType) => {
      if (!selectedWordId || !currentPage) {
        showToast('চিহ্নিত করতে প্রথমে যেকোনো আরবি শব্দে ট্যাপ করুন');
        return;
      }

      setMarks((prev) => {
        const existing = prev[selectedWordId];
        const requiredStreak = getRequiredStreak(type);

        if (existing && existing.status !== 'archived' && existing.markType === type) {
          const next = { ...prev };
          delete next[selectedWordId];
          deleteWordMark(selectedWordId).catch((error) => {
            console.error('Failed to delete word mark:', error);
          });
          showToast(`${MARK_META_MAP[type].labelBn} চিহ্ন সরানো হয়েছে`);
          return next;
        }

        const isRecurring = existing?.status === 'archived';
        const recurringCount = isRecurring
          ? (existing.recurringCount ?? 0) + 1
          : existing?.recurringCount ?? 0;

        const nextRecord: WordMarkRecord = {
          wordId: selectedWordId,
          pageId: currentPage.id,
          onlinePage: currentPage.onlinePage,
          para: currentPage.para,
          pageInPara: currentPage.pageInPara,
          pageInParaLabel: currentPage.pageInParaLabel,
          markType: type,
          status: 'active',
          correctStreak: 0,
          requiredStreak,
          recurringCount,
          updatedAt: Date.now(),
        };

        persistMark(nextRecord);
        if (isLukmaTestActive && type === 'lukma') {
          setSessionLukmaCount((count) => count + 1);
        }
        showToast(
          isRecurring
            ? `${MARK_META_MAP[type].labelBn} পুনরায় চিহ্নিত (আগেও আটকেছিলেন)`
            : `${MARK_META_MAP[type].labelBn} চিহ্নিত করা হয়েছে`,
        );
        return { ...prev, [selectedWordId]: nextRecord };
      });
    },
    [selectedWordId, currentPage, persistMark, showToast, isLukmaTestActive],
  );

  const handleIncrementStreak = useCallback(() => {
    if (!selectedWordId) return;

    setMarks((prev) => {
      const existing = prev[selectedWordId];
      if (!existing || existing.status === 'archived') return prev;

      const nextStreak = existing.correctStreak + 1;
      const isNowArchived = nextStreak >= existing.requiredStreak;
      const nextRecord: WordMarkRecord = {
        ...existing,
        correctStreak: nextStreak,
        status: isNowArchived ? 'archived' : 'improving',
        updatedAt: Date.now(),
      };

      persistMark(nextRecord);
      showToast(
        isNowArchived
          ? `${MARK_META_MAP[existing.markType].labelBn} সম্পূর্ণ হয়েছে (${toBengaliDigits(nextStreak)}/${toBengaliDigits(existing.requiredStreak)})`
          : `উন্নতি হয়েছে: ${toBengaliDigits(nextStreak)}/${toBengaliDigits(existing.requiredStreak)}`,
      );
      return { ...prev, [selectedWordId]: nextRecord };
    });
  }, [selectedWordId, persistMark, showToast]);

  const handleDeleteSelectedMark = useCallback(() => {
    if (!selectedWordId) return;

    setMarks((prev) => {
      const existing = prev[selectedWordId];
      if (!existing) return prev;
      const next = { ...prev };
      delete next[selectedWordId];
      deleteWordMark(selectedWordId).catch((error) => {
        console.error('Failed to delete word mark:', error);
      });
      showToast(`${MARK_META_MAP[existing.markType].labelBn} চিহ্ন মুছে ফেলা হয়েছে`);
      return next;
    });
  }, [selectedWordId, showToast]);

  const handleResetMarks = useCallback(() => {
    resetWordMarksToDemo()
      .then((seeded) => {
        setMarks(seeded);
        setSelectedWordId(null);
        showToast('নমুনা চিহ্নগুলো পুনরায় সেট করা হয়েছে');
      })
      .catch((error) => {
        console.error('Failed to reset word marks:', error);
      });
  }, [showToast]);

  const handleMarkParaRevised = useCallback(
    (para: number) => {
      setParaLogs((prev) => {
        const existing = prev[para] ?? { para, lastRevisedAt: null, revisionCount: 0 };
        const updated: ParaRevisionLog = {
          para,
          lastRevisedAt: Date.now(),
          revisionCount: existing.revisionCount + 1,
        };
        putParaLog(updated).catch((error) => {
          console.error('Failed to save para revision log:', error);
        });
        return { ...prev, [para]: updated };
      });
      showToast(`পারা ${toBengaliDigits(para)} আজ দোহরানো হয়েছে ✓`);
    },
    [showToast],
  );

  const handleUpdateTarawihState = useCallback((next: TarawihStateRecord) => {
    setTarawihState(next);
    putTarawihState(next).catch((error) => {
      console.error('Failed to save tarawih state:', error);
    });
  }, []);

  const handleQuickLogMark = useCallback(
    (para: number, pageInPara: number, onlinePage: number, markType: WordMarkType) => {
      const timestamp = Date.now();
      const pageId = `p${onlinePage}`;
      const wordId = `qlog:${para}:${pageInPara}:${timestamp}`;
      const pageSummary = manifest?.pages[onlinePage - 1];
      const record: WordMarkRecord = {
        wordId,
        pageId,
        onlinePage,
        para,
        pageInPara,
        pageInParaLabel: pageSummary?.pageInParaLabel,
        markType,
        status: 'active',
        correctStreak: 0,
        requiredStreak: getRequiredStreak(markType),
        recurringCount: 0,
        updatedAt: timestamp,
      };
      setMarks((prev) => ({ ...prev, [wordId]: record }));
      persistMark(record);
      showToast(
        `${formatParaPage(para, pageInPara, pageSummary?.pageInParaLabel)}-এ ${MARK_META_MAP[markType].labelBn} লগ হয়েছে`,
      );
    },
    [persistMark, showToast, manifest],
  );

  const handleOpenPageFromHeatmap = useCallback(
    (onlinePage: number) => {
      if (currentPage) {
        setReturnStack((prev) => [
          ...prev,
          {
            onlinePage: currentPage.onlinePage,
            paraNumber: currentPage.para,
            pageInPara: currentPage.pageInPara,
            pageInParaLabel: currentPage.pageInParaLabel,
            fromView: 'heatmap',
          },
        ]);
      }
      navigateToOnlinePage(onlinePage);
    },
    [currentPage, navigateToOnlinePage],
  );

  const handleJumpFromTarawih = useCallback(
    (onlinePage: number, ayahNumber?: number) => {
      if (currentPage) {
        setReturnStack((prev) => [
          ...prev,
          {
            onlinePage: currentPage.onlinePage,
            paraNumber: currentPage.para,
            pageInPara: currentPage.pageInPara,
            pageInParaLabel: currentPage.pageInParaLabel,
            fromView: 'tarawih',
          },
        ]);
      }
      navigateToOnlinePage(onlinePage, ayahNumber ?? null);
    },
    [currentPage, navigateToOnlinePage],
  );

  const handleTogglePinMutashabihat = useCallback((pinKey: string) => {
    setTarawihState((prev) => {
      const exists = prev.pinnedMutashabihatIds.includes(pinKey);
      const nextIds = exists
        ? prev.pinnedMutashabihatIds.filter((id) => id !== pinKey)
        : [...prev.pinnedMutashabihatIds, pinKey];
      const next = { ...prev, pinnedMutashabihatIds: nextIds };
      putTarawihState(next).catch((error) => {
        console.error('Failed to persist pinned Mutashabihat:', error);
      });
      return next;
    });
  }, []);

  const handleJumpToTarget = useCallback(
    (target: {
      onlinePage: number;
      ayah: number;
      para: number;
      pageInPara: number;
      pageInParaLabel?: string;
      surahName: string;
    }) => {
      if (currentPage) {
        setReturnStack((prev) => [
          ...prev,
          {
            onlinePage: currentPage.onlinePage,
            paraNumber: currentPage.para,
            pageInPara: currentPage.pageInPara,
            pageInParaLabel: currentPage.pageInParaLabel,
            highlightedAyah: selectedWord?.ayah ?? null,
            fromView: 'mushaf',
          },
        ]);
      }
      setIsMutashabihatOpen(false);
      navigateToOnlinePage(target.onlinePage, target.ayah);
      showToast(
        `${formatParaPage(target.para, target.pageInPara, target.pageInParaLabel)} — ${target.surahName} (${toBengaliDigits(target.ayah)})`,
      );
    },
    [currentPage, selectedWord, navigateToOnlinePage, showToast],
  );

  const handleReturnJump = useCallback(() => {
    setReturnStack((prev) => {
      if (prev.length === 0) return prev;
      const target = prev[prev.length - 1];
      setCurrentOnlinePage(target.onlinePage);
      setActiveView(target.fromView ?? 'mushaf');
      setSelectedWordId(null);
      triggerAyahHighlight(target.highlightedAyah ?? null);
      return prev.slice(0, -1);
    });
  }, [triggerAyahHighlight]);

  const handleJumpToWord = useCallback((wordId: string) => {
    setSelectedWordId(wordId);
  }, []);

  const handleOpenMenu = useCallback(() => {
    setBackupError(null);
    setIsMenuOpen(true);
  }, []);
  const handleCloseMenu = useCallback(() => {
    setBackupError(null);
    setIsMenuOpen(false);
  }, []);
  const handleBackupDownload = useCallback(async () => {
    setBackupError(null);
    try {
      await downloadBackupJson({
        theme,
        lastOnlinePage: currentOnlinePage,
        zoomPercent,
      });
      showToast('ব্যাকআপ ডাউনলোড হয়েছে ✓', 2400);
    } catch (error) {
      console.error('Failed to export backup:', error);
      setBackupError('ব্যাকআপ তৈরি করতে সমস্যা হয়েছে। আবার চেষ্টা করুন।');
    }
  }, [theme, currentOnlinePage, zoomPercent, showToast]);

  const handleBackupRestoreFile = useCallback(
    async (file: File) => {
      setBackupError(null);
      try {
        const res = await restoreBackupFromFile(file);
        setMarks(res.wordMarks);
        setParaLogs(res.paraLogs);
        setTarawihState(res.tarawihState);
        setZoomPercent(res.preferences.zoomPercent);
        setTheme(res.preferences.theme);
        navigateToOnlinePage(res.preferences.lastOnlinePage);
        setIsMenuOpen(false);
        showToast(
          `ব্যাকআপ রিস্টোর সম্পন্ন হয়েছে (${toBengaliDigits(res.marksCount)}টি চিহ্ন) ✓`,
          3000,
        );
      } catch (error) {
        console.error('Failed to restore backup:', error);
        const msg =
          error instanceof Error
            ? error.message
            : 'ব্যাকআপ ফাইল রিস্টোর করা যায়নি।';
        setBackupError(msg);
      }
    },
    [setTheme, navigateToOnlinePage, showToast],
  );

  const handleInstallApp = useCallback(() => {
    void promptInstall().then((accepted) => {
      if (accepted) {
        showToast('হোম স্ক্রিনে ইনস্টল হয়েছে ✓', 2400);
      }
    });
  }, [promptInstall, showToast]);
  const handleOpenQuickJump = useCallback(() => setIsQuickJumpOpen(true), []);
  const handleCloseQuickJump = useCallback(() => setIsQuickJumpOpen(false), []);
  const handleOpenMutashabihat = useCallback(() => setIsMutashabihatOpen(true), []);
  const handleCloseMutashabihat = useCallback(() => setIsMutashabihatOpen(false), []);
  const handleOpenStudySheet = useCallback(() => setIsStudySheetOpen(true), []);
  const handleCloseStudySheet = useCallback(() => setIsStudySheetOpen(false), []);

  const selectedAyahIndopakWords = useMemo(() => {
    if (!currentPage || !selectedWord) return [] as string[];
    const list: string[] = [];
    for (const line of currentPage.lines) {
      if (line.type !== 'ayah-line') continue;
      for (const tok of line.tokens) {
        if (
          tok.kind === 'word' &&
          tok.surah === selectedWord.surah &&
          tok.ayah === selectedWord.ayah
        ) {
          list.push(tok.text);
        }
      }
    }
    return list;
  }, [currentPage, selectedWord]);

  const selectedWordSurahMeta = useMemo(() => {
    if (!selectedWord) return null;
    const found = manifest?.surahs[selectedWord.surah - 1];
    return {
      bengaliName: found?.bengaliName ?? currentPage?.surahNameBengali ?? '',
      arabicName: found?.arabicName ?? currentPage?.surahNameArabic ?? '',
    };
  }, [selectedWord, manifest, currentPage]);

  const cornerClass =
    'pointer-events-none absolute z-[1] h-9 w-9 sm:h-14 sm:w-14 select-none object-contain dark:brightness-95';
  // Single source of truth for header, body, AND footer (never mix stale page metadata)
  const syncedPage =
    currentPage && currentPage.onlinePage === currentOnlinePage ? currentPage : null;
  const fallbackSummary = manifest?.pages[currentOnlinePage - 1] ?? null;

  const headerPara = syncedPage?.para ?? fallbackSummary?.para ?? 1;
  const headerPageInPara = syncedPage?.pageInPara ?? fallbackSummary?.pageInPara ?? 1;
  const headerPageInParaLabel =
    syncedPage?.pageInParaLabel ?? fallbackSummary?.pageInParaLabel;
  const headerPrintPage =
    syncedPage?.printPage ?? fallbackSummary?.printPage ?? currentOnlinePage + 1;
  const footerOnlinePage = syncedPage?.onlinePage ?? currentOnlinePage;

  const pageRukus = useMemo(() => {
    if (!syncedPage) return [] as Array<{ lineIdx: number; totalLines: number; rukuNumber: number }>;
    const totalLines = syncedPage.lines.length || 15;
    const found: Array<{ lineIdx: number; totalLines: number; rukuNumber: number }> = [];
    syncedPage.lines.forEach((l, lineIdx) => {
      const num =
        l.ruku?.numberInSurah ??
        (l.type === 'ayah-line' ? findRukuEndOnLine(l.tokens) : null);
      if (num !== null) {
        found.push({ lineIdx, totalLines, rukuNumber: num });
      }
    });
    return found;
  }, [syncedPage]);

  const pageHasRuku = pageRukus.length > 0;

  useEffect(() => {
    if (activeView === 'heatmap') {
      document.title = 'হিটম্যাপ · হাফেজি কুরআন';
    } else if (activeView === 'tarawih') {
      document.title = 'তারাবীহ প্রস্তুতি · হাফেজি কুরআন';
    } else {
      document.title = `${formatParaPage(headerPara, headerPageInPara, headerPageInParaLabel)} · হাফেজি কুরআন`;
    }
  }, [activeView, headerPara, headerPageInPara, headerPageInParaLabel]);

  // Brief floating PageFlipToast indicator on page change (skipped on initial load)
  useEffect(() => {
    if (!hasMountedPageRef.current) {
      hasMountedPageRef.current = true;
      return;
    }
    if (activeView !== 'mushaf') return;
    const label = `পৃষ্ঠা ${toBengaliDigits(footerOnlinePage)} · পারা ${toBengaliDigits(headerPara)}`;
    setPageFlipPill({ key: Date.now(), label });
    if (pageFlipTimerRef.current !== null) {
      window.clearTimeout(pageFlipTimerRef.current);
    }
    pageFlipTimerRef.current = window.setTimeout(() => {
      setPageFlipPill(null);
      pageFlipTimerRef.current = null;
    }, 920);
  }, [footerOnlinePage, headerPara, activeView]);

  const fitMetrics = useMemo(() => {
    const lineCount = currentPage?.lines.length ?? 15;
    const surahHeaderCount =
      currentPage?.lines.filter((l) => l.type === 'surah-header').length ?? 0;
    const bismillahCount =
      currentPage?.lines.filter((l) => l.type === 'bismillah').length ?? 0;
    const ayahLinesCount = Math.max(1, lineCount - surahHeaderCount - bismillahCount);

    // Reserve actual approximate height used by Surah banners & Bismillah lines
    const surahReserve = surahHeaderCount * (bodyBox.width < 360 ? 58 : 74);
    const bismillahReserve = bismillahCount * 26;
    const availHeight = Math.max(240, bodyBox.height - surahReserve - bismillahReserve);
    const rowHeightPx = Math.max(22, availHeight / ayahLinesCount);

    // Optimal base Arabic font size constrained by BOTH height & width so lines NEVER collide vertically
    const maxByHeight = rowHeightPx / 1.72;
    const maxByWidth = bodyBox.width / (9 * 1.5);
    const baseFontSizePx = Math.max(
      14,
      Math.min(26.5, Math.min(maxByHeight, maxByWidth)),
    );
    const baseRosetteSizePx = Math.max(
      20,
      Math.min(31, Math.round(baseFontSizePx * 1.24)),
    );

    const reflowFontSizePx = Math.max(
      18,
      Math.min(64, Math.round(baseFontSizePx * (zoomPercent / 100))),
    );
    const reflowRosetteSizePx = Math.max(
      22,
      Math.min(50, Math.round(baseRosetteSizePx * (zoomPercent / 100))),
    );

    return {
      rowHeightPx,
      baseFontSizePx,
      baseRosetteSizePx,
      reflowFontSizePx,
      reflowRosetteSizePx,
    };
  }, [currentPage, bodyBox.width, bodyBox.height, zoomPercent]);

  const isReflowMode = zoomPercent > 100;
  const anyModalOpen =
    isMenuOpen || isMutashabihatOpen || isQuickJumpOpen || isStudySheetOpen;

  const { isPinchCooldownActive } = usePinchZoom({
    targetRef: mushafFrameRef,
    zoomPercent,
    onZoomChange: handleLivePinchZoom,
    onPinchEnd: handlePinchZoomEnd,
    disabled: activeView !== 'mushaf' || anyModalOpen,
  });

  const { handleTouchStart, handleTouchMove, handleTouchEnd } = useMushafSwipe({
    scrollContainerRef: bodyContainerRef,
    isReflowMode,
    disabled: activeView !== 'mushaf' || anyModalOpen,
    shouldIgnoreGesture: isPinchCooldownActive,
    canGoNext,
    canGoPrev,
    blockArrowDownForLukma:
      isLukmaTestActive && lukmaLineStats.hiddenWordIdsByLine.length > 0,
    onNextPage: handleNextPage,
    onPrevPage: handlePrevPage,
  });

  const handleButtonPrevPage = useCallback(() => handlePrevPage('prev-h'), [handlePrevPage]);
  const handleButtonNextPage = useCallback(() => handleNextPage('next-h'), [handleNextPage]);

  const pageEnterClass =
    pageTransitionDir === 'next-h'
      ? 'page-enter-next-h'
      : pageTransitionDir === 'prev-h'
        ? 'page-enter-prev-h'
        : pageTransitionDir === 'next-v'
          ? 'page-enter-next-v'
          : pageTransitionDir === 'prev-v'
            ? 'page-enter-prev-v'
            : '';

  return (
    <main
      className={`w-full max-w-full overflow-x-hidden transition-colors ${
        activeView === 'mushaf'
          ? 'flex h-[100dvh] flex-col overflow-hidden px-1 py-1 sm:px-5 sm:py-2.5'
          : 'min-h-[100dvh] px-3 py-2 sm:px-6 sm:py-4'
      }`}
      style={{ backgroundColor: 'var(--color-canvas)' }}
    >
      <div
        className={`mx-auto flex w-full max-w-[580px] flex-col ${
          activeView === 'mushaf' ? 'min-h-0 flex-1' : ''
        }`}
      >
        {/* Desktop/Tablet 3-Tab Shell (on mobile < 640px it's merged into the single slim TopUtilityBar) */}
        <div className="hidden sm:block shrink-0">
          <AppTabBar activeView={activeView} onChangeView={setActiveView} />
        </div>

        {/* Single Slim Top Bar on Mobile (< 640px) / Utility Bar on Desktop */}
        <TopUtilityBar
          activeView={activeView}
          onChangeView={setActiveView}
          zoomPercent={zoomPercent}
          onChangeZoom={handleChangeZoom}
          onOpenMenu={handleOpenMenu}
          isLukmaTestActive={isLukmaTestActive}
          onToggleLukmaTest={handleToggleLukmaTest}
          canGoPrev={canGoPrev}
          canGoNext={canGoNext}
          onPrevPage={handleButtonPrevPage}
          onNextPage={handleButtonNextPage}
          showPageControls={activeView === 'mushaf'}
        />

        {/* Calm offline indicator (shown only when device is offline) */}
        {isOffline ? (
          <div className="mb-1 flex justify-center shrink-0">
            <OfflineStatusBadge />
          </div>
        ) : null}

        {/* Compact Lukma Test Control Strip (shown only when active in Mushaf view) */}
        {activeView === 'mushaf' && isLukmaTestActive ? (
          <LukmaTestBar
            mode={lukmaTestMode}
            onChangeMode={setLukmaTestMode}
            revealedLinesCount={lukmaLineStats.revealedLinesCount}
            totalTestableLines={lukmaLineStats.totalTestableLines}
            allRevealed={lukmaLineStats.allRevealed}
            hasWeakTargets={lukmaLineStats.hasWeakTargets}
            sessionLukmaCount={sessionLukmaCount}
            isPeeking={isPeeking}
            onRevealNextLine={handleRevealNextLine}
            onReblurAll={handleReblurAll}
            onPeekStart={handlePeekStart}
            onPeekEnd={handlePeekEnd}
            onMarkParaRevised={() => handleMarkParaRevised(headerPara)}
          />
        ) : null}

        {/* Shared transient toast when outside Mushaf view */}
        {activeView !== 'mushaf' && toastMessage ? (
          <div className="mb-2 flex justify-center">
            <div
              role="status"
              aria-live="polite"
              className="toast-enter rounded-full border px-3 py-1 text-[11.5px] font-medium"
              style={{
                backgroundColor: 'var(--color-surface)',
                borderColor: 'var(--color-accent-border)',
                color: 'var(--color-accent)',
              }}
            >
              {toastMessage}
            </div>
          </div>
        ) : null}

        {activeView === 'mushaf' ? (
          <>
            {/* OUTER PAPER CARD WITH MINIMAL MOBILE MARGIN */}
            <div
              className="flex min-h-0 flex-1 w-full flex-col rounded-[4px] border p-1 sm:p-3 transition-colors"
              style={{
                backgroundColor: 'var(--mushaf-surface)',
                borderColor: 'var(--mushaf-border)',
              }}
            >
              {/* CRISP DOUBLE-LINE MUSHAF FRAME WITH 4 ARABESQUE CORNER MOTIFS */}
              <section
                ref={mushafFrameRef}
                aria-label={
                  currentPage
                    ? `${currentPage.surahNameBengali} — ১৫ লাইনের মুসহাফ পৃষ্ঠা`
                    : '১৫ লাইনের মুসহাফ পৃষ্ঠা'
                }
                className="mushaf-outer-frame flex min-h-0 flex-1 w-full flex-col rounded-[2px]"
                style={{ touchAction: 'pan-y' }}
                onTouchStart={handleTouchStart}
                onTouchMove={handleTouchMove}
                onTouchEnd={handleTouchEnd}
              >
                {/* Centered top & side double-border finials */}
                <BorderTopCenterSvg className="pointer-events-none absolute -top-[9px] left-1/2 z-10 -translate-x-1/2" />
                {!pageHasRuku && !isReflowMode ? (
                  <BorderSideCenterSvg className="pointer-events-none absolute -left-[9px] top-1/2 z-10 -translate-y-1/2" />
                ) : null}
                <BorderSideCenterSvg className="pointer-events-none absolute -right-[9px] top-1/2 z-10 -translate-y-1/2" />

                {/* Left-border Ruku markers rendered outside overflow-hidden inner frame so they never clip */}
                {!isReflowMode && pageRukus.length > 0 ? (
                  <div
                    className="pointer-events-none absolute -left-[14px] sm:-left-[17px] top-[58px] sm:top-[72px] bottom-[64px] sm:bottom-[72px] z-30"
                    aria-hidden="true"
                  >
                    {pageRukus.map(({ lineIdx, totalLines, rukuNumber }) => (
                      <div
                        key={`ruku-${syncedPage?.onlinePage}-${lineIdx}-${rukuNumber}`}
                        className="absolute left-0 -translate-y-1/2"
                        style={{ top: `${((lineIdx + 0.5) / totalLines) * 100}%` }}
                      >
                        <RukuMarker rukuNumber={rukuNumber} label={`রুকু ${rukuNumber}`} />
                      </div>
                    ))}
                  </div>
                ) : null}

                {/* Inline Bottom Footer breaking the bottom double-line border cleanly */}
                <footer
                  className="absolute -bottom-[10px] left-1/2 z-20 flex -translate-x-1/2 items-center gap-2 px-2 text-[11px] sm:text-[11.5px] font-semibold"
                  style={{
                    backgroundColor: 'var(--mushaf-surface)',
                    color: 'var(--mushaf-accent)',
                  }}
                  aria-label={`অনলাইন পৃষ্ঠা ${footerOnlinePage}`}
                >
                  <FooterWingSvg className="h-3 w-[44px] sm:w-[66px]" />
                  <span
                    key={footerOnlinePage}
                    className="page-num-pulse tabular-nums whitespace-nowrap"
                  >
                    পৃষ্ঠা {toBengaliDigits(footerOnlinePage)}
                  </span>
                  <FooterWingSvg mirror className="h-3 w-[44px] sm:w-[66px]" />
                </footer>

                <div className="mushaf-inner-frame relative flex min-h-0 flex-1 flex-col overflow-hidden px-2.5 pb-2 pt-2.5 sm:px-6 sm:pb-3.5 sm:pt-4">
                  {/* Brief non-blocking PageFlipToast centered near top of Mushaf frame */}
                  {pageFlipPill ? (
                    <div
                      key={pageFlipPill.key}
                      role="status"
                      aria-live="polite"
                      className="page-flip-toast pointer-events-none absolute left-1/2 top-14 sm:top-16 z-40 rounded-full px-3 py-1 text-[11px] font-semibold leading-none whitespace-nowrap"
                      style={{
                        backgroundColor: 'rgba(15, 92, 122, 0.92)',
                        color: '#FFFFFF',
                      }}
                    >
                      {pageFlipPill.label}
                    </div>
                  ) : null}
                  {/* 4 Symmetrical Arabesque Corner Motifs anchored inside the inner frame */}
                  <picture className="contents">
                    <source srcSet={`${import.meta.env.BASE_URL}assets/mushaf/corner-motif.webp`} type="image/webp" />
                    <img
                      src={`${import.meta.env.BASE_URL}assets/mushaf/corner-motif.png`}
                      alt=""
                      aria-hidden="true"
                      decoding="async"
                      className={`${cornerClass} top-0 left-0`}
                    />
                  </picture>
                  <picture className="contents">
                    <source srcSet={`${import.meta.env.BASE_URL}assets/mushaf/corner-motif.webp`} type="image/webp" />
                    <img
                      src={`${import.meta.env.BASE_URL}assets/mushaf/corner-motif.png`}
                      alt=""
                      aria-hidden="true"
                      decoding="async"
                      className={`${cornerClass} top-0 right-0`}
                      style={{ transform: 'scaleX(-1)' }}
                    />
                  </picture>
                  <picture className="contents">
                    <source srcSet={`${import.meta.env.BASE_URL}assets/mushaf/corner-motif.webp`} type="image/webp" />
                    <img
                      src={`${import.meta.env.BASE_URL}assets/mushaf/corner-motif.png`}
                      alt=""
                      aria-hidden="true"
                      decoding="async"
                      className={`${cornerClass} bottom-0 left-0`}
                      style={{ transform: 'scaleY(-1)' }}
                    />
                  </picture>
                  <picture className="contents">
                    <source srcSet={`${import.meta.env.BASE_URL}assets/mushaf/corner-motif.webp`} type="image/webp" />
                    <img
                      src={`${import.meta.env.BASE_URL}assets/mushaf/corner-motif.png`}
                      alt=""
                      aria-hidden="true"
                      decoding="async"
                      className={`${cornerClass} bottom-0 right-0`}
                      style={{ transform: 'scale(-1, -1)' }}
                    />
                  </picture>

                  {/* PAGE HEADER ROW seated INSIDE the top of the double-line border */}
                  <MushafHeader
                    paraNumber={headerPara}
                    pageInPara={headerPageInPara}
                    pageInParaLabel={headerPageInParaLabel}
                    printedGlobalPage={headerPrintPage}
                    onOpenQuickJump={handleOpenQuickJump}
                    onOpenMenu={handleOpenMenu}
                    returnEntry={returnEntry}
                    onReturnJump={handleReturnJump}
                  />

                {loadError ? (
                  <div className="flex flex-1 flex-col items-center justify-center gap-2 text-center text-[13px]" style={{ color: 'var(--color-text-muted)' }}>
                    <p>{loadError}</p>
                    <button
                      type="button"
                      onClick={() => navigateToOnlinePage(currentOnlinePage)}
                      className="rounded-full border px-4 py-1.5 text-[12px] font-semibold"
                      style={{ borderColor: 'var(--color-accent)', color: 'var(--color-accent)' }}
                    >
                      আবার চেষ্টা করুন
                    </button>
                  </div>
                ) : !currentPage || isLoadingPage ? (
                  <div className="flex flex-1 flex-col justify-between gap-2 py-2" aria-label="পৃষ্ঠা লোড হচ্ছে">
                    {Array.from({ length: 15 }, (_, idx) => (
                      <div
                        key={idx}
                        className="h-5 w-full animate-pulse rounded-md"
                        style={{ backgroundColor: 'var(--color-surface-subtle)' }}
                      />
                    ))}
                  </div>
                ) : (
                  <div
                    key={currentPage.id}
                    ref={bodyContainerRef}
                    className={`relative z-10 min-h-0 flex-1 w-full max-w-full overflow-x-hidden overflow-y-auto ${pageEnterClass} ${
                      isReflowMode
                        ? 'block pr-0.5 pt-1 pb-4'
                        : 'flex flex-col justify-between pb-4'
                    }`}
                    style={{ touchAction: 'pan-y', WebkitOverflowScrolling: 'touch' }}
                    data-total-lines={currentPage.lines.length}
                    data-online-page={currentPage.onlinePage}
                    data-ayah-range={currentPage.ayahRange}
                    data-zoom-mode={isReflowMode ? 'reflow' : 'fit'}
                    data-zoom-percent={zoomPercent}
                  >
                    {isReflowMode ? (
                      <MushafReflowBody
                        lines={currentPage.lines}
                        fontSizePx={fitMetrics.reflowFontSizePx}
                        rosetteSizePx={fitMetrics.reflowRosetteSizePx}
                        zoomPercent={zoomPercent}
                        onResetZoom={() => handleChangeZoom(100)}
                        theme={theme}
                        marks={marks}
                        selectedWordId={selectedWordId}
                        selectedRangeIds={selectedRangeIds}
                        highlightedAyah={highlightedAyah}
                        isLukmaTestActive={isLukmaTestActive}
                        isPeeking={isPeeking}
                        lukmaTestMode={lukmaTestMode}
                        revealedWordIds={revealedWordIds}
                        weakAyahKeys={pageMutashabihatAyahKeys}
                        onSelectWord={handleSelectWord}
                      />
                    ) : (
                      currentPage.lines.map((line) => (
                        <MushafLineRow
                          key={`${currentPage.id}-${line.lineNumber}`}
                          line={line}
                          fitFontSizePx={fitMetrics.baseFontSizePx}
                          fitRosetteSizePx={fitMetrics.baseRosetteSizePx}
                          rowHeightPx={fitMetrics.rowHeightPx}
                          theme={theme}
                          marks={marks}
                          selectedWordId={selectedWordId}
                          selectedRangeIds={selectedRangeIds}
                          highlightedAyah={highlightedAyah}
                          isLukmaTestActive={isLukmaTestActive}
                          isPeeking={isPeeking}
                          lukmaTestMode={lukmaTestMode}
                          revealedWordIds={revealedWordIds}
                          weakAyahKeys={pageMutashabihatAyahKeys}
                          onSelectWord={handleSelectWord}
                        />
                      ))
                    )}
                  </div>
                )}

                {/* BOTTOM DOCK (shrink-0, solid surface, NEVER overlaps Arabic text lines) */}
                <div
                  className="relative z-20 shrink-0 space-y-1.5 border-t pt-2 pb-1"
                  style={{
                    backgroundColor: 'var(--mushaf-surface)',
                    borderColor: 'rgba(20, 184, 166, 0.16)',
                  }}
                >
                  {visibleSelectedMark && selectedWord ? (
                    <MarkActionBar
                      mark={visibleSelectedMark}
                      wordText={selectedWord.text}
                      theme={theme}
                      onIncrementStreak={handleIncrementStreak}
                      onDelete={handleDeleteSelectedMark}
                      onOpenStudy={handleOpenStudySheet}
                      onCopy={() => void handleCopySelection()}
                      onSelectFullAyah={handleSelectFullAyah}
                    />
                  ) : toastMessage ? (
                    <div className="flex justify-center">
                      <div
                        role="status"
                        aria-live="polite"
                        className="toast-enter rounded-full border px-2.5 py-0.5 text-[11px] font-medium"
                        style={{
                          backgroundColor: 'var(--color-surface-subtle)',
                          borderColor: 'var(--color-accent-border-soft)',
                          color: 'var(--color-accent)',
                        }}
                      >
                        {toastMessage}
                      </div>
                    </div>
                  ) : selectedWord ? (
                    <div className="flex justify-center">
                      <div
                        className="inline-flex flex-wrap items-center justify-center gap-1 text-[10.5px]"
                        style={{ color: 'var(--color-text-muted)' }}
                      >
                        {selectedRangeIds.size > 1 ? (
                          <span className="font-semibold" style={{ color: 'var(--color-accent)' }}>
                            {isFullAyahSelected
                              ? `পুরো আয়াত ${toBengaliDigits(selectedWord.ayah)}`
                              : `${toBengaliDigits(selectedRangeIds.size)}টি শব্দ`}
                          </span>
                        ) : (
                          <>
                            <span
                              className="arabic-script text-[15px] leading-none"
                              style={{ color: 'var(--color-text)' }}
                            >
                              {selectedWord.text}
                            </span>
                            <span>({toBengaliDigits(selectedWord.ayah)})</span>
                          </>
                        )}
                        {selectedMark?.status === 'archived' && selectedRangeIds.size <= 1 ? (
                          <span style={{ color: 'var(--color-accent)' }} className="font-medium">
                            · সংরক্ষিত
                          </span>
                        ) : null}

                        <button
                          type="button"
                          onClick={handleToggleRangeMode}
                          aria-pressed={isRangeMode}
                          className="inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold leading-none transition-colors active:scale-95"
                          style={{
                            borderColor: isRangeMode
                              ? 'var(--color-accent)'
                              : 'var(--color-accent-border-soft)',
                            backgroundColor: isRangeMode
                              ? 'var(--color-accent-soft)'
                              : 'var(--color-page)',
                            color: 'var(--color-accent)',
                          }}
                          title="একাধিক শব্দ নির্বাচন (Shift+Click অথবা দ্বিতীয় শব্দে ট্যাপ করুন)"
                        >
                          <ListChecks className="h-3 w-3 shrink-0" strokeWidth={2} />
                          <span>একাধিক শব্দ</span>
                        </button>

                        <button
                          type="button"
                          onClick={handleSelectFullAyah}
                          aria-pressed={isFullAyahSelected}
                          className="inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-semibold leading-none transition-colors active:scale-95"
                          style={{
                            borderColor: isFullAyahSelected
                              ? 'var(--color-accent)'
                              : 'var(--color-accent-border-soft)',
                            backgroundColor: isFullAyahSelected
                              ? 'var(--color-accent-soft)'
                              : 'var(--color-page)',
                            color: 'var(--color-accent)',
                          }}
                        >
                          <span>পুরো আয়াত</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => void handleCopySelection()}
                          aria-label="নির্বাচিত অংশ কপি করুন"
                          className="inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold leading-none transition-opacity hover:opacity-85 active:scale-95"
                          style={{
                            borderColor: 'var(--color-accent-border-soft)',
                            backgroundColor: 'var(--color-page)',
                            color: 'var(--color-accent)',
                          }}
                        >
                          <Copy className="h-3 w-3 shrink-0" strokeWidth={2} />
                          <span>কপি</span>
                        </button>

                        <button
                          type="button"
                          onClick={handleOpenStudySheet}
                          className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[10.5px] font-semibold leading-none transition-opacity hover:opacity-90 active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-accent)]"
                          style={{
                            backgroundColor: 'var(--color-cartouche-bg)',
                            color: 'var(--color-cartouche-text)',
                          }}
                        >
                          <BookOpen className="h-3 w-3 shrink-0" strokeWidth={2} />
                          <span>অর্থ ও বিশ্লেষণ</span>
                        </button>
                      </div>
                    </div>
                  ) : null}

                  <RevisionToolbar
                    theme={theme}
                    activeMarkType={activeMarkType}
                    hasSelectedWord={Boolean(selectedWord)}
                    mapMatchCount={mapBadgeCount}
                    onToggleMark={handleToggleMark}
                    onOpenMutashabihat={handleOpenMutashabihat}
                  />
                </div>
              </div>
              </section>
            </div>
            <div className="h-1.5 sm:h-2 shrink-0" aria-hidden="true" />
          </>
        ) : activeView === 'heatmap' && manifest ? (
          <Suspense
            fallback={
              <div className="py-12 text-center text-[13px]" style={{ color: 'var(--color-text-muted)' }}>
                হিটম্যাপ লোড হচ্ছে...
              </div>
            }
          >
            <HeatmapView
              manifest={manifest}
              marks={marks}
              paraLogs={paraLogs}
              onMarkParaRevised={handleMarkParaRevised}
              onOpenOnlinePage={handleOpenPageFromHeatmap}
            />
          </Suspense>
        ) : manifest ? (
          <Suspense
            fallback={
              <div className="py-12 text-center text-[13px]" style={{ color: 'var(--color-text-muted)' }}>
                তারাবীহ প্রস্তুতি লোড হচ্ছে...
              </div>
            }
          >
            <TarawihView
              manifest={manifest}
              tarawihState={tarawihState}
              marks={marks}
              onUpdateTarawihState={handleUpdateTarawihState}
              onJumpToOnlinePage={handleJumpFromTarawih}
              onQuickLogMark={handleQuickLogMark}
            />
          </Suspense>
        ) : (
          <div className="py-12 text-center text-[13px]" style={{ color: 'var(--color-text-muted)' }}>
            তথ্য লোড হচ্ছে...
          </div>
        )}
      </div>

      {/* Quick Jump Modal (Para+Page, 114 Surahs, Printed/Online Page Number) */}
      {manifest && isQuickJumpOpen ? (
        <Suspense fallback={null}>
          <QuickJumpModal
            isOpen={isQuickJumpOpen}
            onClose={handleCloseQuickJump}
            manifest={manifest}
            currentOnlinePage={currentOnlinePage}
            currentPara={headerPara}
            currentPageInPara={headerPageInPara}
            currentPageInParaLabel={headerPageInParaLabel}
            onJumpToOnlinePage={navigateToOnlinePage}
          />
        </Suspense>
      ) : null}

      {/* Full Bidirectional Mutashabihat Map Modal */}
      {currentPage && isMutashabihatOpen ? (
        <Suspense fallback={null}>
          <MutashabihatModal
            isOpen={isMutashabihatOpen}
            onClose={handleCloseMutashabihat}
            currentPage={currentPage}
            selectedSurah={selectedWord?.surah ?? null}
            selectedAyah={selectedWord?.ayah ?? null}
            pinnedIds={tarawihState.pinnedMutashabihatIds}
            onTogglePin={handleTogglePinMutashabihat}
            onJumpToTarget={handleJumpToTarget}
          />
        </Suspense>
      ) : null}

      {/* Minimal page menu / theme / mark summary drawer */}
      {currentPage && isMenuOpen ? (
        <Suspense fallback={null}>
          <PageMenuSheet
            isOpen={isMenuOpen}
            onClose={handleCloseMenu}
            currentPage={currentPage}
            zoomPercent={zoomPercent}
            onChangeZoom={handleChangeZoom}
            marks={marks}
            wordLookup={wordLookup}
            onJumpToWord={handleJumpToWord}
            onOpenQuickJump={handleOpenQuickJump}
            onResetMarks={handleResetMarks}
            canInstall={canInstall}
            onInstallApp={handleInstallApp}
            onDismissInstall={dismissPrompt}
            onBackupDownload={() => void handleBackupDownload()}
            onBackupFileSelected={(file) => void handleBackupRestoreFile(file)}
            backupError={backupError}
          />
        </Suspense>
      ) : null}

      {/* Phase 8: Lazy-loaded Quranpedia v2 Scholarly Study Sheet */}
      {selectedWord && selectedWordSurahMeta && isStudySheetOpen ? (
        <Suspense fallback={null}>
          <AyahStudySheet
            isOpen={isStudySheetOpen}
            onClose={handleCloseStudySheet}
            surahNumber={selectedWord.surah}
            surahNameBn={selectedWordSurahMeta.bengaliName}
            surahNameAr={selectedWordSurahMeta.arabicName}
            ayahNumber={selectedWord.ayah}
            tappedWordText={selectedWord.text}
            tappedWordPosition={selectedWord.position}
            indopakAyahWords={selectedAyahIndopakWords}
          />
        </Suspense>
      ) : null}
    </main>
  );
}

import { memo } from 'react';
import {
  Menu,
  Moon,
  Sun,
  BookOpen,
  Type,
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
} from 'lucide-react';
import { useTheme } from '../context/ThemeContext';
import type { AppView, ReturnStackEntry, ZoomPercent } from '../types/mushaf';
import { formatParaPage, toBengaliDigits } from '../utils/numerals';
import { AppTabBar } from './AppTabBar';
import { IconBackSvg } from './MushafOrnaments';

interface TopUtilityBarProps {
  activeView?: AppView;
  onChangeView?: (view: AppView) => void;
  zoomPercent: ZoomPercent;
  onChangeZoom: (zoom: ZoomPercent) => void;
  onOpenMenu: () => void;
  isLukmaTestActive: boolean;
  onToggleLukmaTest: () => void;
  canGoPrev: boolean;
  canGoNext: boolean;
  onPrevPage: () => void;
  onNextPage: () => void;
  showPageControls?: boolean;
}

/**
 * Slim utility bar sitting cleanly ABOVE the double-line Mushaf border.
 * On mobile (< 640px), merges compact tabs + essential icons into ONE slim row (h-9).
 * The `T` pill displays live pinch-zoom scale and resets straight to 100% (Fit) in 1 tap when zoomed.
 */
export const TopUtilityBar = memo(function TopUtilityBar({
  activeView = 'mushaf',
  onChangeView,
  zoomPercent,
  onChangeZoom,
  onOpenMenu,
  isLukmaTestActive,
  onToggleLukmaTest,
  canGoPrev,
  canGoNext,
  onPrevPage,
  onNextPage,
  showPageControls = true,
}: TopUtilityBarProps) {
  const { theme, cycleTheme, themeLabelBn } = useTheme();
  const isZoomed = zoomPercent > 100;

  return (
    <div className="mb-1 sm:mb-1.5 flex h-9 sm:h-auto shrink-0 items-center justify-between gap-1 sm:gap-1.5">
      {/* Mobile-only compact tabs merged into the single slim top bar */}
      {onChangeView ? (
        <div className="flex sm:hidden items-center">
          <AppTabBar activeView={activeView} onChangeView={onChangeView} compact />
        </div>
      ) : null}

      {/* Utility icons (compact on mobile, roomy on desktop) */}
      <div className="flex items-center gap-1">
        <button
          type="button"
          onClick={onOpenMenu}
          aria-label="পৃষ্ঠার মেনু ও সারসংক্ষেপ খুলুন"
          title="মেনু ও সূচি"
          className="inline-flex h-7 w-7 items-center justify-center rounded-full border transition-colors"
          style={{
            borderColor: 'var(--color-accent-border-soft)',
            color: 'var(--color-accent)',
            backgroundColor: 'var(--color-surface)',
          }}
        >
          <Menu className="h-3.5 w-3.5" strokeWidth={1.85} />
        </button>

        <button
          type="button"
          onClick={cycleTheme}
          aria-label={`থিম পরিবর্তন করুন (বর্তমান: ${themeLabelBn})`}
          title={`থিম: ${themeLabelBn}`}
          className="hidden sm:inline-flex h-7 w-7 items-center justify-center rounded-full border transition-colors"
          style={{
            borderColor: 'var(--color-accent-border-soft)',
            color: 'var(--color-accent)',
            backgroundColor: 'var(--color-surface)',
          }}
        >
          {theme === 'white' ? (
            <Sun className="h-3.5 w-3.5" strokeWidth={1.85} />
          ) : theme === 'ivory' ? (
            <BookOpen className="h-3.5 w-3.5" strokeWidth={1.85} />
          ) : (
            <Moon className="h-3.5 w-3.5" strokeWidth={1.85} />
          )}
        </button>

        {/* Simplified `T` live zoom pill: 1-tap resets to 100% (ফিট) when zoomed in */}
        <button
          type="button"
          onClick={() => onChangeZoom(isZoomed ? 100 : 135)}
          aria-label={
            isZoomed
              ? `বর্তমান জুম ${toBengaliDigits(zoomPercent)}% — ১০০% ফিট মোডে ফিরতে ট্যাপ করুন`
              : 'দুই আঙুলে পিঞ্চ করে জুম করুন অথবা ট্যাপ করে বড় করুন'
          }
          title={
            isZoomed
              ? `ফিট (১০০%)-এ ফিরুন (বর্তমান: ${toBengaliDigits(zoomPercent)}%)`
              : 'দুই আঙুলে পিঞ্চ জুম (ট্যাপ: ১৩৫%)'
          }
          className="inline-flex h-7 items-center justify-center gap-0.5 sm:gap-1 rounded-full border px-1.5 sm:px-2 text-[10px] sm:text-[10.5px] font-semibold leading-none transition-colors active:scale-95"
          style={{
            borderColor: isZoomed
              ? 'var(--color-accent)'
              : 'var(--color-accent-border-soft)',
            color: isZoomed
              ? 'var(--color-cartouche-text)'
              : 'var(--color-accent)',
            backgroundColor: isZoomed
              ? 'var(--color-cartouche-bg)'
              : 'var(--color-surface)',
          }}
        >
          <Type className="h-3 w-3 shrink-0" strokeWidth={2} />
          <span className="tabular-nums whitespace-nowrap">
            {toBengaliDigits(zoomPercent)}%
          </span>
          {isZoomed ? (
            <span className="hidden min-[430px]:inline text-[9.5px] opacity-90">
              · ফিট
            </span>
          ) : null}
        </button>

        <button
          type="button"
          onClick={onToggleLukmaTest}
          aria-pressed={isLukmaTestActive}
          aria-label={isLukmaTestActive ? 'লুকমা টেস্ট বন্ধ করুন' : 'লুকমা টেস্ট চালু করুন'}
          title="লুকমা টেস্ট"
          className="inline-flex h-7 w-7 sm:w-auto items-center justify-center gap-1 rounded-full border px-0 sm:px-2.5 text-[10.5px] font-semibold leading-none transition-colors"
          style={{
            borderColor: isLukmaTestActive
              ? 'var(--color-cartouche-bg)'
              : 'var(--color-accent-border-soft)',
            backgroundColor: isLukmaTestActive
              ? 'var(--color-cartouche-bg)'
              : 'var(--color-surface)',
            color: isLukmaTestActive ? 'var(--color-cartouche-text)' : 'var(--color-accent)',
          }}
        >
          {isLukmaTestActive ? (
            <EyeOff className="h-3.5 w-3.5" strokeWidth={1.9} />
          ) : (
            <Eye className="h-3.5 w-3.5" strokeWidth={1.9} />
          )}
          <span className="hidden sm:inline">লুকমা টেস্ট</span>
        </button>
      </div>

      {/* Right compact prev/next arrows (desktop/tablet; mobile uses 4-direction swipe) */}
      {showPageControls ? (
        <div className="hidden sm:flex items-center gap-1">
          <button
            type="button"
            onClick={onPrevPage}
            disabled={!canGoPrev}
            aria-label="পূর্ববর্তী পৃষ্ঠা"
            title="পূর্ববর্তী পৃষ্ঠা"
            className="inline-flex h-7 w-7 items-center justify-center rounded-full border transition-opacity disabled:opacity-30"
            style={{
              borderColor: 'var(--color-accent-border-soft)',
              color: 'var(--color-accent)',
              backgroundColor: 'var(--color-surface)',
            }}
          >
            <ChevronLeft className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={onNextPage}
            disabled={!canGoNext}
            aria-label="পরবর্তী পৃষ্ঠা"
            title="পরবর্তী পৃষ্ঠা"
            className="inline-flex h-7 w-7 items-center justify-center rounded-full border transition-opacity disabled:opacity-30"
            style={{
              borderColor: 'var(--color-accent-border-soft)',
              color: 'var(--color-accent)',
              backgroundColor: 'var(--color-surface)',
            }}
          >
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
        </div>
      ) : null}
    </div>
  );
});

interface PageFrameHeaderProps {
  paraNumber: number;
  pageInPara: number;
  pageInParaLabel?: string;
  printedGlobalPage: number;
  onOpenQuickJump: () => void;
  onOpenMenu: () => void;
  returnEntry: ReturnStackEntry | null;
  onReturnJump: () => void;
}

/**
 * Authentic printed Page Header Row seated INSIDE the top of the double-line Mushaf border:
 *  - Left: circular back/return arrow button (`icon-back.svg`)
 *  - Center: ornate Deep Teal `পারা X · পৃ. Y` cartouche (`para-badge-frame.svg`)
 *  - Right: printed global page number (e.g., `৫২৪`)
 */
export const MushafHeader = memo(function MushafHeader({
  paraNumber,
  pageInPara,
  pageInParaLabel,
  printedGlobalPage,
  onOpenQuickJump,
  onOpenMenu,
  returnEntry,
  onReturnJump,
}: PageFrameHeaderProps) {
  const returnTitle = returnEntry
    ? returnEntry.fromView === 'tarawih'
      ? 'ফিরে যান (তারাবীহ)'
      : returnEntry.fromView === 'heatmap'
        ? 'ফিরে যান (হিটম্যাপ)'
        : `ফিরে যান (${formatParaPage(returnEntry.paraNumber, returnEntry.pageInPara, returnEntry.pageInParaLabel)})`
    : 'মেনু ও সূচি';

  return (
    <header
      className="relative z-20 flex shrink-0 items-center justify-between gap-1.5 sm:gap-2 pb-1.5 sm:pb-2 pt-0.5"
      style={{ backgroundColor: 'var(--mushaf-surface)' }}
    >
      {/* Left: Circular back/return button using icon-back.svg */}
      <div className="flex min-w-[32px] sm:min-w-[48px] items-center justify-start">
        <button
          type="button"
          onClick={returnEntry ? onReturnJump : onOpenMenu}
          aria-label={returnTitle}
          title={returnTitle}
          className="inline-flex h-7 w-7 sm:h-8 sm:w-8 items-center justify-center rounded-full transition-opacity hover:opacity-80 active:scale-95"
          style={{ color: 'var(--mushaf-accent)' }}
        >
          <IconBackSvg className="h-6 w-6 sm:h-7 sm:w-7" />
        </button>
      </div>

      {/* Center: High-res transparent PNG Para badge cartouche */}
      <button
        type="button"
        onClick={onOpenQuickJump}
        className="relative inline-flex shrink-0 items-center justify-center w-[178px] h-[100px] sm:w-[232px] sm:h-[130px] -my-[24px] sm:-my-[32px] px-[21%] text-[10px] sm:text-[12px] font-semibold leading-none transition-opacity hover:opacity-90 active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--mushaf-accent)]"
        style={{ color: '#FFFFFF' }}
        title="দ্রুত যান (পারা / সূরা / পৃষ্ঠা)"
        aria-label={`${formatParaPage(paraNumber, pageInPara, pageInParaLabel)} — দ্রুত যেতে ট্যাপ করুন`}
      >
        <picture className="contents">
          <source srcSet={`${import.meta.env.BASE_URL}assets/mushaf/para-badge-frame.webp`} type="image/webp" />
          <img
            src={`${import.meta.env.BASE_URL}assets/mushaf/para-badge-frame.png`}
            alt=""
            aria-hidden="true"
            decoding="async"
            className="pointer-events-none absolute inset-0 h-full w-full select-none object-contain dark:brightness-95"
          />
        </picture>
        <span className="relative z-10 whitespace-nowrap text-center leading-none">
          {formatParaPage(paraNumber, pageInPara, pageInParaLabel)}
        </span>
      </button>

      {/* Right: Crisp printed global page number */}
      <div className="flex min-w-[36px] sm:min-w-[52px] items-center justify-end pr-0.5 sm:pr-1">
        <span
          key={printedGlobalPage}
          className="page-num-pulse text-[13px] sm:text-[14px] font-semibold tabular-nums"
          style={{ color: 'var(--mushaf-accent)' }}
          title={`মুদ্রিত পৃষ্ঠা ${toBengaliDigits(printedGlobalPage)}`}
          aria-label={`মুদ্রিত পৃষ্ঠা ${printedGlobalPage}`}
        >
          {toBengaliDigits(printedGlobalPage)}
        </span>
      </div>
    </header>
  );
});

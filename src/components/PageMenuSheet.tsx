import { memo, useEffect, useRef } from 'react';
import { X, RotateCcw, Sun, BookOpen, Moon, Compass, Download, Upload } from 'lucide-react';
import { THEME_LABELS_BN, THEME_ORDER, useTheme } from '../context/ThemeContext';
import { MARK_META_LIST, MARK_META_MAP } from '../data/markMeta';
import { PwaInstallBanner } from './PwaPrompt';
import {
  ZOOM_STEPS,
  type MushafPageData,
  type MushafWordToken,
  type ThemeMode,
  type WordMarkRecord,
  type ZoomPercent,
} from '../types/mushaf';
import { formatParaPage, toBengaliDigits } from '../utils/numerals';

interface PageMenuSheetProps {
  isOpen: boolean;
  onClose: () => void;
  currentPage: MushafPageData;
  zoomPercent: ZoomPercent;
  onChangeZoom: (zoom: ZoomPercent) => void;
  marks: Record<string, WordMarkRecord>;
  wordLookup: Map<string, MushafWordToken>;
  onJumpToWord: (wordId: string) => void;
  onOpenQuickJump: () => void;
  onResetMarks: () => void;
  canInstall?: boolean;
  onInstallApp?: () => void;
  onDismissInstall?: () => void;
  onBackupDownload?: () => void;
  onBackupFileSelected?: (file: File) => void;
  backupError?: string | null;
}

const THEME_ICONS: Record<ThemeMode, typeof Sun> = {
  white: Sun,
  ivory: BookOpen,
  dark: Moon,
};

export const PageMenuSheet = memo(function PageMenuSheet({
  isOpen,
  onClose,
  currentPage,
  zoomPercent,
  onChangeZoom,
  marks,
  wordLookup,
  onJumpToWord,
  onOpenQuickJump,
  onResetMarks,
  canInstall = false,
  onInstallApp,
  onDismissInstall,
  onBackupDownload,
  onBackupFileSelected,
  backupError = null,
}: PageMenuSheetProps) {
  const { theme, setTheme } = useTheme();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const pageMarks = Object.values(marks)
    .filter(
      (mark) =>
        (mark.pageId === currentPage.id ||
          (mark.para === currentPage.para && mark.pageInPara === currentPage.pageInPara)) &&
        mark.status !== 'archived',
    )
    .sort((a, b) => a.updatedAt - b.updatedAt);

  const archivedCount = Object.values(marks).filter(
    (mark) =>
      (mark.pageId === currentPage.id ||
        (mark.para === currentPage.para && mark.pageInPara === currentPage.pageInPara)) &&
      mark.status === 'archived',
  ).length;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/35 p-3 backdrop-blur-[2px] sm:items-center"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="page-menu-title"
    >
      <div
        className="sheet-enter max-h-[85vh] w-full max-w-[430px] overflow-y-auto rounded-2xl border p-4 sm:p-5"
        style={{
          backgroundColor: 'var(--color-surface)',
          borderColor: 'var(--color-accent-border)',
          color: 'var(--color-text)',
        }}
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 id="page-menu-title" className="text-[15px] font-bold leading-snug">
              {currentPage.surahNameBengali}{' '}
              <span
                className="arabic-script ml-1 text-[16px] font-normal"
                style={{ color: 'var(--color-accent)' }}
              >
                {currentPage.surahNameArabic}
              </span>
            </h3>
            <p className="text-[11.5px]" style={{ color: 'var(--color-text-muted)' }}>
              {formatParaPage(currentPage.para, currentPage.pageInPara, currentPage.pageInParaLabel)}{' '}
              · মুদ্রিত {toBengaliDigits(currentPage.printPage)} · অনলাইন{' '}
              {toBengaliDigits(currentPage.onlinePage)}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="বন্ধ করুন"
            className="inline-flex h-8 w-8 items-center justify-center rounded-full border"
            style={{
              borderColor: 'var(--color-accent-border-soft)',
              color: 'var(--color-text-muted)',
            }}
          >
            <X className="h-4 w-4" strokeWidth={1.8} />
          </button>
        </div>

        {/* PWA Install Banner (only shown when installable & not dismissed) */}
        {canInstall && onInstallApp && onDismissInstall ? (
          <div className="mt-3">
            <PwaInstallBanner onInstall={onInstallApp} onDismiss={onDismissInstall} />
          </div>
        ) : null}

        {/* Quick Jump Shortcut */}
        <button
          type="button"
          onClick={() => {
            onClose();
            onOpenQuickJump();
          }}
          className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl py-2.5 text-[12.5px] font-semibold"
          style={{
            backgroundColor: 'var(--color-cartouche-bg)',
            color: 'var(--color-cartouche-text)',
          }}
        >
          <Compass className="h-4 w-4" />
          <span>দ্রুত যান (পারা · সূরা · ৬১০ পৃষ্ঠা)</span>
        </button>

        {/* Reading Theme Picker */}
        <section className="mt-4">
          <h4
            className="mb-2 text-[12px] font-semibold"
            style={{ color: 'var(--color-text-muted)' }}
          >
            পঠন থিম
          </h4>
          <div className="grid grid-cols-3 gap-2">
            {THEME_ORDER.map((mode) => {
              const Icon = THEME_ICONS[mode];
              const isSelected = theme === mode;
              return (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setTheme(mode)}
                  aria-pressed={isSelected}
                  className="flex flex-col items-center gap-1 rounded-xl border py-2.5 text-[11.5px] font-medium transition-colors"
                  style={{
                    backgroundColor: isSelected
                      ? 'var(--color-accent-soft)'
                      : 'var(--color-surface-subtle)',
                    borderColor: isSelected
                      ? 'var(--color-accent)'
                      : 'var(--color-accent-border-soft)',
                    color: isSelected ? 'var(--color-accent)' : 'var(--color-text)',
                  }}
                >
                  <Icon className="h-4 w-4" strokeWidth={1.8} />
                  <span>{THEME_LABELS_BN[mode]}</span>
                </button>
              );
            })}
          </div>
        </section>

        {/* Zoom & EPUB Reflow Picker */}
        <section className="mt-4">
          <div className="mb-2 flex items-center justify-between gap-2">
            <h4
              className="text-[12px] font-semibold"
              style={{ color: 'var(--color-text-muted)' }}
            >
              জুম ও রিফ্লো ({toBengaliDigits(zoomPercent)}%)
            </h4>
            {zoomPercent > 100 ? (
              <button
                type="button"
                onClick={() => onChangeZoom(100)}
                className="text-[11px] font-semibold"
                style={{ color: 'var(--color-accent)' }}
              >
                ফিট (১০০%)
              </button>
            ) : (
              <span className="text-[10.5px]" style={{ color: 'var(--color-text-muted)' }}>
                ১৫ লাইন ফিট মোড
              </span>
            )}
          </div>
          <div className="grid grid-cols-3 gap-2">
            {ZOOM_STEPS.map((step) => {
              const isSelected = zoomPercent === step;
              return (
                <button
                  key={step}
                  type="button"
                  onClick={() => onChangeZoom(step)}
                  aria-pressed={isSelected}
                  className="rounded-xl border py-2 text-[12px] font-medium tabular-nums transition-colors"
                  style={{
                    backgroundColor: isSelected
                      ? 'var(--color-accent-soft)'
                      : 'var(--color-surface-subtle)',
                    borderColor: isSelected
                      ? 'var(--color-accent)'
                      : 'var(--color-accent-border-soft)',
                    color: isSelected ? 'var(--color-accent)' : 'var(--color-text)',
                  }}
                >
                  {step === 100 ? 'ফিট ১০০%' : `${toBengaliDigits(step)}%`}
                </button>
              );
            })}
          </div>
        </section>

        {/* Marked words summary */}
        <section className="mt-4">
          <div className="mb-2 flex items-center justify-between">
            <h4 className="text-[12px] font-semibold" style={{ color: 'var(--color-text-muted)' }}>
              সক্রিয় চিহ্ন ({toBengaliDigits(pageMarks.length)})
              {archivedCount > 0 ? ` · সংরক্ষিত (${toBengaliDigits(archivedCount)})` : ''}
            </h4>
            <button
              type="button"
              onClick={onResetMarks}
              className="inline-flex items-center gap-1 text-[11px] font-medium"
              style={{ color: 'var(--color-accent)' }}
            >
              <RotateCcw className="h-3 w-3" />
              <span>নমুনা রিসেট</span>
            </button>
          </div>

          {pageMarks.length === 0 ? (
            <p
              className="rounded-xl border border-dashed px-3 py-2.5 text-center text-[11.5px]"
              style={{
                borderColor: 'var(--color-accent-border-soft)',
                color: 'var(--color-text-muted)',
              }}
            >
              এই পৃষ্ঠায় কোনো সক্রিয় চিহ্ন নেই।
            </p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {pageMarks.map((mark) => {
                const token = wordLookup.get(mark.wordId);
                const meta = MARK_META_MAP[mark.markType];
                const color = theme === 'dark' ? meta.colorDark : meta.color;
                return (
                  <button
                    key={mark.wordId}
                    type="button"
                    onClick={() => {
                      if (token) onJumpToWord(mark.wordId);
                      onClose();
                    }}
                    className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11.5px] transition-colors"
                    style={{
                      backgroundColor: meta.bgSoft,
                      borderColor: color,
                      color: 'var(--color-text)',
                    }}
                  >
                    <span
                      className="h-2 w-2 rounded-full"
                      style={{ backgroundColor: color }}
                      aria-hidden="true"
                    />
                    {token ? (
                      <span className="arabic-script text-[14px] leading-none">{token.text}</span>
                    ) : null}
                    <span style={{ color }} className="font-medium">
                      {meta.labelBn} ({toBengaliDigits(mark.correctStreak)}/
                      {toBengaliDigits(mark.requiredStreak)})
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          {/* Legend */}
          <div
            className="mt-3 flex flex-wrap gap-x-3 gap-y-1 text-[10.5px]"
            style={{ color: 'var(--color-text-muted)' }}
          >
            {MARK_META_LIST.map((meta) => {
              const color = theme === 'dark' ? meta.colorDark : meta.color;
              return (
                <span key={meta.type} className="inline-flex items-center gap-1">
                  <span
                    className="inline-block h-[2.5px] w-3 rounded-full"
                    style={{ backgroundColor: color }}
                    aria-hidden="true"
                  />
                  <span>{meta.labelBn}</span>
                </span>
              );
            })}
          </div>
        </section>

        {/* Full Backup & Restore */}
        {onBackupDownload || onBackupFileSelected ? (
          <section className="mt-4 border-t pt-4" style={{ borderColor: 'var(--color-accent-border-soft)' }}>
            <h4
              className="mb-2 text-[12px] font-semibold"
              style={{ color: 'var(--color-text-muted)' }}
            >
              ব্যাকআপ ও রিস্টোর
            </h4>
            <div className="grid grid-cols-2 gap-2">
              {onBackupDownload ? (
                <button
                  type="button"
                  onClick={onBackupDownload}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl border px-2.5 py-2.5 text-[11.5px] font-semibold transition-colors hover:opacity-90 active:scale-[0.99]"
                  style={{
                    backgroundColor: 'var(--color-accent-soft)',
                    borderColor: 'var(--color-accent-border)',
                    color: 'var(--color-accent)',
                  }}
                >
                  <Download className="h-3.5 w-3.5 shrink-0" strokeWidth={2} />
                  <span>ব্যাকআপ ডাউনলোড (JSON)</span>
                </button>
              ) : null}
              {onBackupFileSelected ? (
                <>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".json,application/json"
                    className="sr-only"
                    aria-label="ব্যাকআপ JSON ফাইল নির্বাচন করুন"
                    onChange={(event) => {
                      const file = event.target.files?.[0];
                      event.target.value = '';
                      if (file) onBackupFileSelected(file);
                    }}
                  />
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl border px-2.5 py-2.5 text-[11.5px] font-semibold transition-colors hover:opacity-90 active:scale-[0.99]"
                    style={{
                      backgroundColor: 'var(--color-surface-subtle)',
                      borderColor: 'var(--color-accent-border-soft)',
                      color: 'var(--color-text)',
                    }}
                  >
                    <Upload className="h-3.5 w-3.5 shrink-0" strokeWidth={2} />
                    <span>ব্যাকআপ রিস্টোর</span>
                  </button>
                </>
              ) : null}
            </div>
            {backupError ? (
              <p
                role="alert"
                className="mt-2 rounded-lg border px-2.5 py-1.5 text-[11px] font-medium"
                style={{
                  borderColor: 'rgba(190, 18, 60, 0.35)',
                  backgroundColor: 'rgba(190, 18, 60, 0.08)',
                  color: '#BE123C',
                }}
              >
                {backupError}
              </p>
            ) : null}
          </section>
        ) : null}
      </div>
    </div>
  );
});

import { memo } from 'react';
import { Check, Trash2, AlertTriangle, BookOpen, Copy } from 'lucide-react';
import { MARK_META_MAP } from '../data/markMeta';
import type { ThemeMode, WordMarkRecord } from '../types/mushaf';
import { toBengaliDigits } from '../utils/numerals';

interface MarkActionBarProps {
  mark: WordMarkRecord;
  wordText: string;
  theme: ThemeMode;
  onIncrementStreak: () => void;
  onDelete: () => void;
  onOpenStudy?: () => void;
  onCopy?: () => void;
  onSelectFullAyah?: () => void;
}

/**
 * Compact contextual bar displayed right above the Revision Toolbar
 * when tapping an already-marked word (3-stage clearing + recurring flag).
 */
export const MarkActionBar = memo(function MarkActionBar({
  mark,
  wordText,
  theme,
  onIncrementStreak,
  onDelete,
  onOpenStudy,
  onCopy,
  onSelectFullAyah,
}: MarkActionBarProps) {
  const meta = MARK_META_MAP[mark.markType];
  const accentColor = theme === 'dark' ? meta.colorDark : meta.color;

  return (
    <div
      className="toast-enter flex flex-wrap items-center justify-between gap-2 rounded-xl border px-2.5 py-2"
      style={{
        backgroundColor: 'var(--color-surface-subtle)',
        borderColor: accentColor,
      }}
      role="region"
      aria-label="চিহ্নিত শব্দের অগ্রগতি"
    >
      <div className="flex min-w-0 flex-col gap-0.5">
        <div className="flex flex-wrap items-center gap-1.5 text-[11.5px] leading-tight">
          <span
            className="h-2 w-2 shrink-0 rounded-full"
            style={{ backgroundColor: accentColor }}
            aria-hidden="true"
          />
          <span className="arabic-script text-[14px] font-bold leading-none" style={{ color: 'var(--color-text)' }}>
            {wordText}
          </span>
          <span style={{ color: accentColor }} className="font-semibold">
            {meta.labelBn}
          </span>
          <span style={{ color: 'var(--color-text-muted)' }}>
            • ঠিক হয়েছে {toBengaliDigits(mark.correctStreak)}/{toBengaliDigits(mark.requiredStreak)}
          </span>
        </div>

        {mark.recurringCount > 0 ? (
          <div
            className="inline-flex w-fit items-center gap-1 rounded-full px-1.5 py-0.5 text-[10px] font-medium"
            style={{
              backgroundColor: 'rgba(220, 38, 38, 0.12)',
              color: theme === 'dark' ? '#FCA5A5' : '#B91C1C',
            }}
          >
            <AlertTriangle className="h-2.5 w-2.5 shrink-0" />
            <span>এখানে আগেও আটকেছিলেন</span>
          </div>
        ) : null}
      </div>

      <div className="flex flex-wrap shrink-0 items-center gap-1.5">
        {onSelectFullAyah ? (
          <button
            type="button"
            onClick={onSelectFullAyah}
            className="inline-flex items-center gap-1 rounded-full border px-2 py-1 text-[10.5px] font-medium leading-none transition-opacity hover:opacity-85 active:scale-95"
            style={{
              borderColor: 'var(--color-accent-border-soft)',
              color: 'var(--color-accent)',
              backgroundColor: 'var(--color-page)',
            }}
          >
            <span>পুরো আয়াত</span>
          </button>
        ) : null}

        {onCopy ? (
          <button
            type="button"
            onClick={onCopy}
            className="inline-flex items-center gap-1 rounded-full border px-2 py-1 text-[10.5px] font-semibold leading-none transition-opacity hover:opacity-85 active:scale-95"
            style={{
              borderColor: 'var(--color-accent-border-soft)',
              color: 'var(--color-accent)',
              backgroundColor: 'var(--color-page)',
            }}
            aria-label="নির্বাচিত আরবি শব্দ কপি করুন"
          >
            <Copy className="h-3 w-3" strokeWidth={2} />
            <span>কপি</span>
          </button>
        ) : null}

        {onOpenStudy ? (
          <button
            type="button"
            onClick={onOpenStudy}
            className="inline-flex items-center gap-1 rounded-full border px-2 py-1 text-[11px] font-semibold leading-none transition-opacity hover:opacity-85 active:scale-95"
            style={{
              borderColor: 'var(--color-accent-border)',
              color: 'var(--color-accent)',
              backgroundColor: 'var(--color-page)',
            }}
            aria-label="অর্থ ও বিশ্লেষণ খুলুন"
          >
            <BookOpen className="h-3 w-3" strokeWidth={2} />
            <span>বিশ্লেষণ</span>
          </button>
        ) : null}

        <button
          type="button"
          onClick={onIncrementStreak}
          className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold leading-none transition-opacity hover:opacity-90 active:scale-95"
          style={{
            backgroundColor: 'var(--color-cartouche-bg)',
            color: 'var(--color-cartouche-text)',
          }}
        >
          <Check className="h-3 w-3" strokeWidth={2.3} />
          <span>ঠিক হয়েছে (+১)</span>
        </button>

        <button
          type="button"
          onClick={onDelete}
          aria-label="চিহ্ন মুছুন"
          className="inline-flex items-center gap-1 rounded-full border px-2 py-1 text-[11px] font-medium leading-none transition-colors active:scale-95"
          style={{
            borderColor: 'var(--color-accent-border-soft)',
            color: theme === 'dark' ? '#FCA5A5' : '#B91C1C',
            backgroundColor: 'transparent',
          }}
        >
          <Trash2 className="h-3 w-3" strokeWidth={1.9} />
          <span>মুছুন</span>
        </button>
      </div>
    </div>
  );
});

import { memo } from 'react';
import { ArrowDown, Eye, RotateCcw, CheckCircle2 } from 'lucide-react';
import type { LukmaTestMode } from '../types/mushaf';
import { toBengaliDigits } from '../utils/numerals';

interface LukmaTestBarProps {
  mode: LukmaTestMode;
  onChangeMode: (mode: LukmaTestMode) => void;
  revealedLinesCount: number;
  totalTestableLines: number;
  allRevealed: boolean;
  hasWeakTargets: boolean;
  sessionLukmaCount: number;
  isPeeking: boolean;
  onRevealNextLine: () => void;
  onReblurAll: () => void;
  onPeekStart: () => void;
  onPeekEnd: () => void;
  onMarkParaRevised: () => void;
}

const MODE_OPTIONS: readonly { value: LukmaTestMode; labelBn: string }[] = [
  { value: 'full', labelBn: 'পুরো পাতা' },
  { value: 'first-word', labelBn: 'প্রথম শব্দ' },
  { value: 'weak-only', labelBn: 'শুধু দুর্বল' },
];

export const LukmaTestBar = memo(function LukmaTestBar({
  mode,
  onChangeMode,
  revealedLinesCount,
  totalTestableLines,
  allRevealed,
  hasWeakTargets,
  sessionLukmaCount,
  isPeeking,
  onRevealNextLine,
  onReblurAll,
  onPeekStart,
  onPeekEnd,
  onMarkParaRevised,
}: LukmaTestBarProps) {
  return (
    <div
      role="region"
      aria-label="লুকমা টেস্ট নিয়ন্ত্রণ বার"
      className="toast-enter mb-2 rounded-2xl border p-2.5 transition-colors"
      style={{
        backgroundColor: 'var(--color-surface)',
        borderColor: 'var(--color-accent-border)',
      }}
    >
      {/* Row 1: 3 Test Modes + Live Session Stats */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div
          className="inline-flex rounded-full border p-0.5"
          style={{
            backgroundColor: 'var(--color-surface-subtle)',
            borderColor: 'var(--color-accent-border-soft)',
          }}
          role="group"
          aria-label="লুকমা টেস্ট মোড"
        >
          {MODE_OPTIONS.map((option) => {
            const active = mode === option.value;
            return (
              <button
                key={option.value}
                type="button"
                onClick={() => onChangeMode(option.value)}
                aria-pressed={active}
                className="rounded-full px-2.5 py-1 text-[11px] font-semibold leading-none transition-colors"
                style={{
                  backgroundColor: active ? 'var(--color-cartouche-bg)' : 'transparent',
                  color: active ? 'var(--color-cartouche-text)' : 'var(--color-text-muted)',
                }}
              >
                {option.labelBn}
              </button>
            );
          })}
        </div>

        <div
          className="flex items-center gap-2 text-[10.5px] font-medium tabular-nums"
          style={{ color: 'var(--color-text-muted)' }}
        >
          <span>
            খোলা: {toBengaliDigits(revealedLinesCount)}/{toBengaliDigits(totalTestableLines)} লাইন
          </span>
          {sessionLukmaCount > 0 ? (
            <span
              className="rounded-full px-1.5 py-0.5 font-semibold"
              style={{
                backgroundColor: 'rgba(220, 38, 38, 0.12)',
                color: '#DC2626',
              }}
            >
              লুকমা +{toBengaliDigits(sessionLukmaCount)}
            </span>
          ) : null}
        </div>
      </div>

      {/* Gentle empty weak-spots hint */}
      {mode === 'weak-only' && !hasWeakTargets ? (
        <p
          className="mt-2 rounded-lg border border-dashed px-2.5 py-1.5 text-center text-[11px]"
          style={{
            borderColor: 'var(--color-accent-border-soft)',
            color: 'var(--color-text-muted)',
          }}
        >
          এই পাতায় কোনো দাগানো শব্দ নেই — পুরো পাতা মোড চালু করুন।
        </p>
      ) : null}

      {/* Row 2: Quick Test Actions */}
      <div className="mt-2 flex flex-wrap items-center justify-between gap-1.5">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={onRevealNextLine}
            disabled={allRevealed || (mode === 'weak-only' && !hasWeakTargets)}
            className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold leading-none transition-opacity hover:opacity-90 disabled:opacity-40"
            style={{
              backgroundColor: 'var(--color-cartouche-bg)',
              color: 'var(--color-cartouche-text)',
            }}
            title="পরের লাইন প্রকাশ করুন (Space / ↓)"
          >
            <ArrowDown className="h-3 w-3" strokeWidth={2.2} />
            <span>পরের লাইন ↓</span>
          </button>

          <button
            type="button"
            onPointerDown={onPeekStart}
            onPointerUp={onPeekEnd}
            onPointerLeave={onPeekEnd}
            onPointerCancel={onPeekEnd}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onPeekStart();
              }
            }}
            onKeyUp={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onPeekEnd();
              }
            }}
            aria-pressed={isPeeking}
            className="inline-flex select-none items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-medium leading-none transition-colors"
            style={{
              backgroundColor: isPeeking ? 'var(--color-accent-soft)' : 'transparent',
              borderColor: isPeeking ? 'var(--color-accent)' : 'var(--color-accent-border-soft)',
              color: isPeeking ? 'var(--color-accent)' : 'var(--color-text)',
            }}
            title="চাপে ধরে রেখে পুরো পাতা দেখুন"
          >
            <Eye className="h-3 w-3" strokeWidth={1.9} />
            <span>চোখ বোলান</span>
          </button>

          <button
            type="button"
            onClick={onReblurAll}
            className="inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-medium leading-none transition-colors"
            style={{
              borderColor: 'var(--color-accent-border-soft)',
              color: 'var(--color-text-muted)',
              backgroundColor: 'transparent',
            }}
            title="সব শব্দ আবার ঢাকুন"
          >
            <RotateCcw className="h-3 w-3" strokeWidth={1.9} />
            <span>আবার ঢাকুন</span>
          </button>
        </div>

        {/* One-tap Para Revised button (highlighted once all lines are revealed) */}
        <button
          type="button"
          onClick={onMarkParaRevised}
          className="inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-semibold leading-none transition-colors"
          style={{
            backgroundColor: allRevealed ? 'var(--color-accent-soft)' : 'transparent',
            borderColor: allRevealed ? 'var(--color-accent)' : 'var(--color-accent-border-soft)',
            color: 'var(--color-accent)',
          }}
        >
          <CheckCircle2 className="h-3 w-3" strokeWidth={2.1} />
          <span>পারা দোহরানো ✓</span>
        </button>
      </div>
    </div>
  );
});

import { memo } from 'react';
import { MARK_META_LIST } from '../data/markMeta';
import type { ThemeMode, WordMarkType } from '../types/mushaf';
import { toBengaliDigits } from '../utils/numerals';
import {
  IconHarakatSvg,
  IconHarfSvg,
  IconLukmaSvg,
  IconMapSvg,
  IconWordSvg,
} from './MushafOrnaments';

interface RevisionToolbarProps {
  theme: ThemeMode;
  activeMarkType: WordMarkType | null;
  hasSelectedWord: boolean;
  mapMatchCount?: number;
  onToggleMark: (type: WordMarkType) => void;
  onOpenMutashabihat: () => void;
}

const MARK_ICONS: Record<WordMarkType, typeof IconHarakatSvg> = {
  harakat: IconHarakatSvg,
  harf: IconHarfSvg,
  word: IconWordSvg,
  lukma: IconLukmaSvg,
};

/**
 * Slim single-row pill toolbar docked inside the bottom of the Mushaf frame.
 * Every button displays its bespoke SVG icon and Bengali label side-by-side.
 */
export const RevisionToolbar = memo(function RevisionToolbar({
  theme,
  activeMarkType,
  hasSelectedWord,
  mapMatchCount = 0,
  onToggleMark,
  onOpenMutashabihat,
}: RevisionToolbarProps) {
  return (
    <nav
      aria-label="রিভিশন ও চিহ্নিতকরণ টুলবার"
      className="mx-auto flex w-full items-center justify-between gap-0.5 sm:gap-1 rounded-full border px-1.5 py-1 backdrop-blur-sm transition-colors"
      style={{
        backgroundColor: 'var(--color-toolbar-bg)',
        borderColor: 'var(--color-toolbar-border)',
        boxShadow:
          theme === 'dark'
            ? '0 2px 12px -4px rgba(0, 0, 0, 0.5)'
            : '0 2px 12px -6px rgba(15, 92, 122, 0.14)',
      }}
    >
      {MARK_META_LIST.map((meta) => {
        const Icon = MARK_ICONS[meta.type];
        const isActive = activeMarkType === meta.type;
        const accentColor = theme === 'dark' ? meta.colorDark : meta.color;

        return (
          <button
            key={meta.type}
            type="button"
            onClick={() => onToggleMark(meta.type)}
            aria-pressed={isActive}
            title={
              hasSelectedWord
                ? `${meta.labelBn}: ${meta.shortDescBn}`
                : `প্রথমে একটি শব্দ নির্বাচন করুন (${meta.labelBn})`
            }
            className="flex flex-1 flex-row items-center justify-center gap-1 sm:gap-1.5 rounded-full px-1 sm:px-2 py-1.5 text-[11px] sm:text-xs font-medium leading-none transition-[transform,background-color,color,box-shadow] active:scale-95"
            style={{
              backgroundColor: isActive ? meta.bgSoft : 'transparent',
              color: isActive ? accentColor : 'var(--color-text)',
              boxShadow: isActive ? `inset 0 0 0 1px ${accentColor}` : 'none',
            }}
          >
            <Icon className="h-3.5 w-3.5 sm:h-4 sm:w-4 shrink-0" style={{ color: accentColor }} />
            <span className="whitespace-nowrap">{meta.labelBn}</span>
          </button>
        );
      })}

      <span
        className="mx-0.5 h-4 w-px shrink-0"
        style={{ backgroundColor: 'var(--mushaf-border)' }}
        aria-hidden="true"
      />

      {/* Calm Mutashabihat Map button with Deep Teal compass icon + subtle count badge */}
      <button
        type="button"
        onClick={onOpenMutashabihat}
        title="মুতাশাবিহাত ম্যাপ"
        className="flex flex-1 flex-row items-center justify-center gap-1 sm:gap-1.5 rounded-full px-1.5 sm:px-2.5 py-1.5 text-[11px] sm:text-xs font-medium leading-none transition-[transform,background-color,color,box-shadow] active:scale-95"
        style={{
          backgroundColor: 'transparent',
          color: 'var(--mushaf-accent)',
        }}
      >
        <IconMapSvg className="h-4 w-4 shrink-0" style={{ color: 'var(--mushaf-accent)' }} />
        <span className="whitespace-nowrap">ম্যাপ</span>
        {mapMatchCount > 0 ? (
          <span
            className="inline-flex h-4 min-w-[16px] items-center justify-center rounded-full px-1 text-[9.5px] font-semibold leading-none tabular-nums"
            style={{
              backgroundColor: 'var(--color-accent-soft)',
              color: 'var(--mushaf-accent)',
            }}
          >
            {toBengaliDigits(mapMatchCount)}
          </span>
        ) : null}
      </button>
    </nav>
  );
});

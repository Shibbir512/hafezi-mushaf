import { Fragment, memo } from 'react';
import { MARK_META_MAP } from '../data/markMeta';
import { findRukuEndOnLine } from '../data/rukuLocations';
import type {
  LukmaTestMode,
  MushafLine,
  MushafWordToken,
  ThemeMode,
  WordMarkRecord,
} from '../types/mushaf';
import { AyahRosette } from './ornaments/AyahRosette';
import { BismillahDivider } from './ornaments/BismillahDivider';
import { SurahCartouche } from './ornaments/SurahCartouche';
import { toBengaliDigits } from '../utils/numerals';

interface SharedWordProps {
  token: MushafWordToken;
  fontSizePx: number;
  lineHeight?: number;
  theme: ThemeMode;
  marks: Record<string, WordMarkRecord>;
  selectedWordId: string | null;
  isInRange?: boolean;
  highlightedAyah: number | null;
  isLukmaTestActive: boolean;
  isPeeking: boolean;
  lukmaTestMode: LukmaTestMode;
  isLineFirstWord: boolean;
  revealedWordIds?: Set<string>;
  weakAyahKeys?: Set<string>;
  onSelectWord: (wordId: string, wasBlurred?: boolean, shiftKey?: boolean) => void;
  reflowMode?: boolean;
}

const MushafWordSpan = memo(function MushafWordSpan({
  token,
  fontSizePx,
  lineHeight,
  theme,
  marks,
  selectedWordId,
  isInRange = false,
  highlightedAyah,
  isLukmaTestActive,
  isPeeking,
  lukmaTestMode,
  isLineFirstWord,
  revealedWordIds,
  weakAyahKeys,
  onSelectWord,
  reflowMode = false,
}: SharedWordProps) {
  const mark = marks[token.id];
  const isVisibleMark = Boolean(mark && mark.status !== 'archived');
  const isSelected = selectedWordId === token.id;
  const isJumpHighlighted = highlightedAyah === token.ayah;
  const markMeta = isVisibleMark && mark ? MARK_META_MAP[mark.markType] : undefined;
  const markColor = markMeta
    ? theme === 'dark'
      ? markMeta.colorDark
      : markMeta.color
    : undefined;

  const ayahKey = `${token.surah}:${token.ayah}`;
  const isWeakTarget = isVisibleMark || Boolean(weakAyahKeys?.has(ayahKey));
  const isHiddenByMode =
    isLukmaTestActive &&
    !isPeeking &&
    !revealedWordIds?.has(token.id) &&
    (lukmaTestMode === 'full' ||
      (lukmaTestMode === 'first-word' && !isLineFirstWord) ||
      (lukmaTestMode === 'weak-only' && isWeakTarget));

  const showUnderline =
    isVisibleMark &&
    markColor &&
    (!isHiddenByMode || lukmaTestMode === 'weak-only');

  return (
    <span
      role="button"
      tabIndex={0}
      data-word-id={token.id}
      data-blurred={isHiddenByMode ? 'true' : undefined}
      data-mark-type={isVisibleMark && mark ? mark.markType : undefined}
      data-mark-status={mark?.status ?? undefined}
      aria-pressed={isSelected}
      aria-label={
        isHiddenByMode
          ? 'লুকানো শব্দ — দেখতে ট্যাপ করুন'
          : isVisibleMark && markMeta && mark
            ? `${token.text} — ${markMeta.labelBn} (${mark.correctStreak}/${mark.requiredStreak})`
            : `${token.text}`
      }
      onClick={(event) => onSelectWord(token.id, isHiddenByMode, event.shiftKey)}
      onKeyDown={(event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          onSelectWord(token.id, isHiddenByMode, event.shiftKey);
        }
      }}
      className={`arabic-script word-token min-w-0 cursor-pointer whitespace-nowrap ${
        isSelected ? 'word-token-selected' : isInRange ? 'word-token-range' : ''
      } ${isJumpHighlighted ? 'word-token-jump-highlight' : ''} ${
        isHiddenByMode ? 'word-token-blurred' : ''
      }`}
      style={{
        color: 'var(--color-text)',
        fontSize: `${reflowMode ? Math.round(fontSizePx) : Number(fontSizePx.toFixed(1))}px`,
        lineHeight: lineHeight ?? 1.75,
        display: reflowMode ? 'inline-block' : undefined,
      }}
    >
      {token.text}
      {showUnderline && mark ? (
        <span
          className={`word-mark-bar ${
            mark.status === 'improving' ? 'word-mark-bar-improving' : ''
          }`}
          style={
            mark.status === 'improving'
              ? { borderBottomColor: markColor }
              : { backgroundColor: markColor }
          }
          aria-hidden="true"
        />
      ) : null}
    </span>
  );
});

interface MushafLineRowProps {
  line: MushafLine;
  fitFontSizePx: number;
  fitRosetteSizePx: number;
  rowHeightPx?: number;
  theme: ThemeMode;
  marks: Record<string, WordMarkRecord>;
  selectedWordId: string | null;
  selectedRangeIds?: Set<string>;
  highlightedAyah: number | null;
  isLukmaTestActive?: boolean;
  isPeeking?: boolean;
  lukmaTestMode?: LukmaTestMode;
  revealedWordIds?: Set<string>;
  weakAyahKeys?: Set<string>;
  onSelectWord: (wordId: string, wasBlurred?: boolean, shiftKey?: boolean) => void;
}

/**
 * Strict 15-Line Indo-Pak Mushaf Row (used at 100% Fit-to-Screen mode).
 */
export const MushafLineRow = memo(function MushafLineRow({
  line,
  fitFontSizePx,
  fitRosetteSizePx,
  rowHeightPx,
  theme,
  marks,
  selectedWordId,
  selectedRangeIds,
  highlightedAyah,
  isLukmaTestActive = false,
  isPeeking = false,
  lukmaTestMode = 'full',
  revealedWordIds,
  weakAyahKeys,
  onSelectWord,
}: MushafLineRowProps) {
  if (line.type === 'surah-header') {
    return (
      <div
        data-line-number={line.lineNumber}
        data-line-type="surah-header"
        className="relative flex w-full shrink-0 items-center justify-center py-0.5"
      >
        <SurahCartouche
          arabicName={line.arabicName}
          revelationType={line.revelationType}
          ayahCount={line.ayahCount}
          surahNumber={line.surahNumber}
        />
      </div>
    );
  }

  if (line.type === 'bismillah') {
    return (
      <div
        data-line-number={line.lineNumber}
        data-line-type="bismillah"
        className="relative flex w-full shrink-0 items-center justify-center"
        style={rowHeightPx ? { height: `${Math.max(24, Math.round(rowHeightPx * 0.9))}px` } : undefined}
      >
        <BismillahDivider text={line.text} />
      </div>
    );
  }

  const wordCount = line.tokens.filter((t) => t.kind === 'word').length;
  const tokenCount = line.tokens.length;

  // Dynamically tighten only very dense lines so words never touch/overflow the inner border
  const densityMultiplier =
    tokenCount >= 14 ? 0.8 : tokenCount >= 12 ? 0.86 : tokenCount >= 10 ? 0.93 : 1;
  const lineFontSize = Math.max(12.5, fitFontSizePx * densityMultiplier);
  const lineRosetteSize = Math.max(19, Math.round(fitRosetteSizePx * densityMultiplier));
  const isSparseLine = !line.isCentered && wordCount <= 6;

  // Track the first word token on this ayah line for `প্রথম শব্দ` anchor mode
  const firstWordId = line.tokens.find((t) => t.kind === 'word')?.id ?? null;

  return (
    <div
      data-line-number={line.lineNumber}
      data-line-type="ayah-line"
      className="relative w-full min-w-0 shrink-0"
      style={rowHeightPx ? { height: `${rowHeightPx.toFixed(1)}px` } : undefined}
    >
      <div
        dir="rtl"
        className={`flex h-full w-full max-w-full min-w-0 items-center overflow-hidden ${
          line.isCentered
            ? 'justify-center gap-x-2 sm:gap-x-3 px-2'
            : isSparseLine
              ? 'justify-evenly gap-x-1 sm:gap-x-2 px-1'
              : 'justify-between gap-x-[2px] sm:gap-x-[3px]'
        }`}
      >
        {line.tokens.map((token) => {
          if (token.kind === 'ayah-end') {
            return (
              <AyahRosette
                key={token.id}
                ayahNumber={token.ayah}
                size={lineRosetteSize}
              />
            );
          }

          return (
            <MushafWordSpan
              key={token.id}
              token={token}
              fontSizePx={lineFontSize}
              lineHeight={1.68}
              theme={theme}
              marks={marks}
              selectedWordId={selectedWordId}
              isInRange={Boolean(selectedRangeIds?.has(token.id))}
              highlightedAyah={highlightedAyah}
              isLukmaTestActive={isLukmaTestActive}
              isPeeking={isPeeking}
              lukmaTestMode={lukmaTestMode}
              isLineFirstWord={token.id === firstWordId}
              revealedWordIds={revealedWordIds}
              weakAyahKeys={weakAyahKeys}
              onSelectWord={onSelectWord}
            />
          );
        })}
      </div>
    </div>
  );
});

interface MushafReflowBodyProps {
  lines: MushafLine[];
  fontSizePx: number;
  rosetteSizePx: number;
  zoomPercent?: number;
  onResetZoom?: () => void;
  theme: ThemeMode;
  marks: Record<string, WordMarkRecord>;
  selectedWordId: string | null;
  selectedRangeIds?: Set<string>;
  highlightedAyah: number | null;
  isLukmaTestActive: boolean;
  isPeeking: boolean;
  lukmaTestMode: LukmaTestMode;
  revealedWordIds: Set<string>;
  weakAyahKeys: Set<string>;
  onSelectWord: (wordId: string, wasBlurred?: boolean, shiftKey?: boolean) => void;
}

type ReflowSegment =
  | { kind: 'surah-header'; line: Extract<MushafLine, { type: 'surah-header' }> }
  | { kind: 'bismillah'; line: Extract<MushafLine, { type: 'bismillah' }> }
  | {
      kind: 'ayah-flow';
      key: string;
      items: Array<{
        token: Extract<MushafLine, { type: 'ayah-line' }>['tokens'][number];
        isLineFirstWord: boolean;
        rukuAtEnd: number | null;
      }>;
    };

/**
 * EPUB-style continuous RTL reflow layout (used when zoom > 100%).
 * Wraps naturally inside the Mushaf border with ZERO horizontal overflow.
 */
export const MushafReflowBody = memo(function MushafReflowBody({
  lines,
  fontSizePx,
  rosetteSizePx,
  zoomPercent,
  onResetZoom,
  theme,
  marks,
  selectedWordId,
  selectedRangeIds,
  highlightedAyah,
  isLukmaTestActive,
  isPeeking,
  lukmaTestMode,
  revealedWordIds,
  weakAyahKeys,
  onSelectWord,
}: MushafReflowBodyProps) {
  const segments: ReflowSegment[] = [];
  let currentFlow: Extract<ReflowSegment, { kind: 'ayah-flow' }> | null = null;

  for (const line of lines) {
    if (line.type === 'surah-header') {
      currentFlow = null;
      segments.push({ kind: 'surah-header', line });
    } else if (line.type === 'bismillah') {
      currentFlow = null;
      segments.push({ kind: 'bismillah', line });
    } else {
      if (!currentFlow) {
        currentFlow = {
          kind: 'ayah-flow',
          key: `flow-${line.lineNumber}`,
          items: [],
        };
        segments.push(currentFlow);
      }
      const firstWordId = line.tokens.find((t) => t.kind === 'word')?.id ?? null;
      for (const token of line.tokens) {
        const rukuAtEnd =
          token.kind === 'ayah-end' ? findRukuEndOnLine([token]) : null;
        currentFlow.items.push({
          token,
          isLineFirstWord: token.id === firstWordId,
          rukuAtEnd,
        });
      }
    }
  }

  const roundedFontPx = Math.round(fontSizePx);

  return (
    <div className="block w-full max-w-full pb-4 overflow-x-hidden">
      <div
        className="mb-2 flex w-full items-center justify-between gap-2 rounded-full border px-2.5 py-1 text-[10.5px] font-medium"
        style={{
          borderColor: 'var(--color-accent-border)',
          backgroundColor: 'var(--color-accent-soft)',
          color: 'var(--color-accent)',
        }}
        data-epub-badge="active"
      >
        <span className="truncate">
          ইপাব মোড চালু · {toBengaliDigits(zoomPercent ?? 100)}% · ফন্ট{' '}
          {toBengaliDigits(roundedFontPx)}px
        </span>
        {onResetZoom ? (
          <button
            type="button"
            onClick={onResetZoom}
            className="shrink-0 font-bold underline-offset-2 hover:underline"
            style={{ color: 'var(--color-accent)' }}
          >
            ফিট (১০০%)
          </button>
        ) : null}
      </div>
      {segments.map((seg) => {
        if (seg.kind === 'surah-header') {
          return (
            <div key={`sh-${seg.line.lineNumber}`} className="block w-full my-3">
              <SurahCartouche
                arabicName={seg.line.arabicName}
                revelationType={seg.line.revelationType}
                ayahCount={seg.line.ayahCount}
                surahNumber={seg.line.surahNumber}
              />
            </div>
          );
        }

        if (seg.kind === 'bismillah') {
          return (
            <div key={`bm-${seg.line.lineNumber}`} className="block w-full my-3">
              <BismillahDivider text={seg.line.text} />
            </div>
          );
        }

        return (
          <div
            key={seg.key}
            dir="rtl"
            className="mushaf-reflow-block block w-full max-w-full text-justify overflow-x-hidden whitespace-normal break-words"
            style={{
              display: 'block',
              fontSize: `${Math.round(fontSizePx)}px`,
              lineHeight: 2.05,
              wordSpacing: 'normal',
              letterSpacing: '0px',
            }}
          >
            {seg.items.map(({ token, isLineFirstWord, rukuAtEnd }) => {
              if (token.kind === 'ayah-end') {
                return (
                  <Fragment key={token.id}>
                    <span className="inline-flex items-center gap-1 align-middle">
                      <AyahRosette ayahNumber={token.ayah} size={rosetteSizePx} />
                      {rukuAtEnd !== null ? (
                        <span
                          className="arabic-numeral inline-flex h-5 items-center rounded-full border px-1.5 text-[11px] font-bold leading-none"
                          style={{
                            borderColor: 'var(--color-accent)',
                            color: 'var(--color-accent)',
                            backgroundColor: 'var(--color-accent-soft)',
                          }}
                          title={`রুকু ${rukuAtEnd}`}
                        >
                          ع
                        </span>
                      ) : null}
                    </span>{' '}
                  </Fragment>
                );
              }

              return (
                <Fragment key={token.id}>
                  <MushafWordSpan
                    token={token}
                    fontSizePx={fontSizePx}
                    lineHeight={1.95}
                    theme={theme}
                    marks={marks}
                    selectedWordId={selectedWordId}
                    isInRange={Boolean(selectedRangeIds?.has(token.id))}
                    highlightedAyah={highlightedAyah}
                    isLukmaTestActive={isLukmaTestActive}
                    isPeeking={isPeeking}
                    lukmaTestMode={lukmaTestMode}
                    isLineFirstWord={isLineFirstWord}
                    revealedWordIds={revealedWordIds}
                    weakAyahKeys={weakAyahKeys}
                    onSelectWord={onSelectWord}
                    reflowMode
                  />{' '}
                </Fragment>
              );
            })}
          </div>
        );
      })}
    </div>
  );
});

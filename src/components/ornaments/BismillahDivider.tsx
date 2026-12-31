import { memo } from 'react';

interface BismillahDividerProps {
  text?: string;
  className?: string;
}

/**
 * Symmetrical Bismillah flanked on both sides by bismillah-wing.png.
 * Native PNG has the ornate finial on its RIGHT edge, so:
 *  - Left wing: unflipped (finial points right toward Bismillah)
 *  - Right wing: scaleX(-1) (finial points left toward Bismillah)
 */
export const BismillahDivider = memo(function BismillahDivider({
  text = 'بِسْمِ اللّٰهِ الرَّحْمٰنِ الرَّحِیْمِ',
  className = '',
}: BismillahDividerProps) {
  return (
    <div
      className={`flex w-full items-center justify-center gap-1.5 sm:gap-2.5 select-none ${className}`}
      aria-label={text}
    >
      <picture className="contents">
        <source srcSet={`${import.meta.env.BASE_URL}assets/mushaf/bismillah-wing.webp`} type="image/webp" />
        <img
          src={`${import.meta.env.BASE_URL}assets/mushaf/bismillah-wing.png`}
          alt=""
          aria-hidden="true"
          decoding="async"
          className="pointer-events-none h-auto w-full flex-1 max-w-[82px] sm:max-w-[120px] select-none object-contain dark:brightness-95"
        />
      </picture>
      <span
        className="arabic-script shrink-0 text-[21px] sm:text-[26px] leading-[1.7] whitespace-nowrap"
        style={{ color: 'var(--color-text)' }}
        dir="rtl"
      >
        {text}
      </span>
      <picture className="contents">
        <source srcSet={`${import.meta.env.BASE_URL}assets/mushaf/bismillah-wing.webp`} type="image/webp" />
        <img
          src={`${import.meta.env.BASE_URL}assets/mushaf/bismillah-wing.png`}
          alt=""
          aria-hidden="true"
          decoding="async"
          className="pointer-events-none h-auto w-full flex-1 max-w-[82px] sm:max-w-[120px] select-none object-contain dark:brightness-95"
          style={{ transform: 'scaleX(-1)' }}
        />
      </picture>
    </div>
  );
});

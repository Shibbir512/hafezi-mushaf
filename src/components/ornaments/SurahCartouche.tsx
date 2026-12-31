import { memo } from 'react';
import { toArabicIndicDigits } from '../../utils/numerals';

interface SurahCartoucheProps {
  arabicName: string;
  revelationType: 'مكية' | 'مدنية';
  ayahCount: number;
  surahNumber?: number;
  className?: string;
}

/**
 * Full-width ornate Surah banner backed by surah-cartouche.png (4:1 ratio).
 * Centers Arabic title & concise subtitle strictly inside the solid Deep Teal middle panel
 * (leaving both white-teal circular side medallions untouched).
 */
export const SurahCartouche = memo(function SurahCartouche({
  arabicName,
  revelationType,
  ayahCount,
  surahNumber,
  className = '',
}: SurahCartoucheProps) {
  return (
    <div
      className={`relative flex w-full items-center justify-center select-none ${className}`}
      role="heading"
      aria-level={2}
      aria-label={`${arabicName} ${revelationType} ${ayahCount} آية`}
    >
      <div className="relative flex w-full items-center justify-center aspect-[4/1] max-h-[64px] sm:max-h-[84px]">
        <picture className="contents">
          <source srcSet={`${import.meta.env.BASE_URL}assets/mushaf/surah-cartouche.webp`} type="image/webp" />
          <img
            src={`${import.meta.env.BASE_URL}assets/mushaf/surah-cartouche.png`}
            alt=""
            aria-hidden="true"
            decoding="async"
            className="pointer-events-none h-full w-full select-none object-contain dark:brightness-95"
          />
        </picture>

        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-[23%] pb-[4%] pt-[2%] text-center leading-none">
          <div
            className="arabic-script text-[16px] sm:text-[20px] font-bold leading-[1.25] whitespace-nowrap"
            style={{ color: '#FFFFFF' }}
            dir="rtl"
          >
            {arabicName}
          </div>
          <div
            className="arabic-numeral mt-[1px] flex items-center justify-center gap-1 text-[8.5px] sm:text-[10px] font-normal leading-none whitespace-nowrap"
            style={{ color: '#E2F1F5' }}
            dir="rtl"
          >
            <span>{revelationType}</span>
            <span aria-hidden="true">·</span>
            <span>{toArabicIndicDigits(ayahCount)} آية</span>
            {surahNumber !== undefined ? (
              <>
                <span aria-hidden="true">·</span>
                <span>{toArabicIndicDigits(surahNumber)}</span>
              </>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
});

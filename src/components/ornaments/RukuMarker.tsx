import { memo } from 'react';
import { toArabicIndicDigits } from '../../utils/numerals';

interface RukuMarkerProps {
  rukuNumber?: number;
  label?: string;
  className?: string;
}

/**
 * High-res transparent PNG vertical diamond-medallion frame (ruku-marker.png)
 * enclosing a crisp bold Deep Teal Arabic 'ع' (Ayn) centered inside.
 */
export const RukuMarker = memo(function RukuMarker({
  rukuNumber = 1,
  label,
  className = '',
}: RukuMarkerProps) {
  return (
    <span
      className={`relative inline-flex w-[28px] h-[42px] sm:w-[34px] sm:h-[51px] items-center justify-center select-none ${className}`}
      title={label ?? `রুকু ${rukuNumber}`}
      aria-label={label ?? `রুকু ${rukuNumber}`}
    >
      <picture className="contents">
        <source srcSet={`${import.meta.env.BASE_URL}assets/mushaf/ruku-marker.webp`} type="image/webp" />
        <img
          src={`${import.meta.env.BASE_URL}assets/mushaf/ruku-marker.png`}
          alt=""
          aria-hidden="true"
          decoding="async"
          className="pointer-events-none h-full w-full select-none object-contain dark:brightness-95"
        />
      </picture>
      <span
        className="arabic-numeral pointer-events-none absolute inset-0 flex flex-col items-center justify-center leading-none"
        style={{ color: '#0F5C7A' }}
      >
        <span className="text-[12.5px] sm:text-[15px] font-bold leading-none">ع</span>
        <span className="mt-[1px] text-[7px] sm:text-[8px] font-bold leading-none opacity-85">
          {toArabicIndicDigits(rukuNumber)}
        </span>
      </span>
    </span>
  );
});

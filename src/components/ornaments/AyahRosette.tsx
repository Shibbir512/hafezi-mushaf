import { memo } from 'react';
import { toArabicIndicDigits } from '../../utils/numerals';

interface AyahRosetteProps {
  ayahNumber: number;
  size?: number;
  className?: string;
}

/**
 * High-res transparent PNG scalloped floral medallion (ayah-rosette.png)
 * with bold high-contrast #0F5C7A Arabic-Indic numeral centered on its light inner circle.
 */
export const AyahRosette = memo(function AyahRosette({
  ayahNumber,
  size = 28,
  className = '',
}: AyahRosetteProps) {
  const arabicNum = toArabicIndicDigits(ayahNumber);
  const fontSize =
    ayahNumber >= 100
      ? Math.max(9.5, Math.round(size * 0.34))
      : ayahNumber >= 10
        ? Math.max(10.5, Math.round(size * 0.40))
        : Math.max(11.5, Math.round(size * 0.46));

  return (
    <span
      className={`relative inline-flex shrink-0 items-center justify-center align-middle select-none ${className}`}
      style={{ width: `${size}px`, height: `${size}px` }}
      aria-label={`আয়াত ${ayahNumber}`}
      title={`আয়াত ${ayahNumber}`}
    >
      <picture className="contents">
        <source srcSet={`${import.meta.env.BASE_URL}assets/mushaf/ayah-rosette.webp`} type="image/webp" />
        <img
          src={`${import.meta.env.BASE_URL}assets/mushaf/ayah-rosette.png`}
          alt=""
          aria-hidden="true"
          decoding="async"
          className="pointer-events-none h-full w-full select-none object-contain dark:brightness-95"
        />
      </picture>
      <span
        className="arabic-numeral pointer-events-none absolute inset-0 flex items-center justify-center leading-none"
        style={{
          color: '#0F5C7A',
          fontSize: `${fontSize}px`,
          fontWeight: 700,
          paddingTop: '1px',
        }}
      >
        {arabicNum}
      </span>
    </span>
  );
});

import { memo } from 'react';

interface OrnamentProps {
  className?: string;
  style?: React.CSSProperties;
}

/** 1. border-top-center.svg — Horizontal finial centered along top double-line border */
export const BorderTopCenterSvg = memo(function BorderTopCenterSvg({
  className = '',
}: OrnamentProps) {
  return (
    <svg
      width="88"
      height="18"
      viewBox="0 0 88 18"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={className}
    >
      <rect x="24" y="4" width="40" height="10" fill="var(--mushaf-surface)" />
      <line x1="2" y1="9" x2="26" y2="9" stroke="var(--mushaf-border)" strokeWidth="1" />
      <line x1="62" y1="9" x2="86" y2="9" stroke="var(--mushaf-border)" strokeWidth="1" />
      <circle cx="2" cy="9" r="1.3" fill="var(--mushaf-accent-soft)" />
      <circle cx="86" cy="9" r="1.3" fill="var(--mushaf-accent-soft)" />
      <path
        d="M28 9L32 6L36 9L32 12Z"
        fill="var(--mushaf-accent-soft)"
        fillOpacity="0.28"
        stroke="var(--mushaf-accent)"
        strokeWidth="0.9"
      />
      <path
        d="M52 9L56 6L60 9L56 12Z"
        fill="var(--mushaf-accent-soft)"
        fillOpacity="0.28"
        stroke="var(--mushaf-accent)"
        strokeWidth="0.9"
      />
      <path
        d="M44 2.5L51 9L44 15.5L37 9Z"
        fill="var(--mushaf-surface)"
        stroke="var(--mushaf-accent)"
        strokeWidth="1.1"
      />
      <path
        d="M44 5.4L47.6 9L44 12.6L40.4 9Z"
        fill="var(--mushaf-accent-soft)"
        fillOpacity="0.35"
      />
      <circle cx="44" cy="9" r="1.5" fill="var(--mushaf-accent)" />
    </svg>
  );
});

/** 2. border-side-center.svg — Vertical diamond & dot ornament along left/right borders */
export const BorderSideCenterSvg = memo(function BorderSideCenterSvg({
  className = '',
}: OrnamentProps) {
  return (
    <svg
      width="18"
      height="88"
      viewBox="0 0 18 88"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={className}
    >
      <rect x="4" y="24" width="10" height="40" fill="var(--mushaf-surface)" />
      <line x1="9" y1="2" x2="9" y2="26" stroke="var(--mushaf-border)" strokeWidth="1" />
      <line x1="9" y1="62" x2="9" y2="86" stroke="var(--mushaf-border)" strokeWidth="1" />
      <circle cx="9" cy="2" r="1.3" fill="var(--mushaf-accent-soft)" />
      <circle cx="9" cy="86" r="1.3" fill="var(--mushaf-accent-soft)" />
      <path
        d="M9 28L12 32L9 36L6 32Z"
        fill="var(--mushaf-accent-soft)"
        fillOpacity="0.28"
        stroke="var(--mushaf-accent)"
        strokeWidth="0.9"
      />
      <path
        d="M9 52L12 56L9 60L6 56Z"
        fill="var(--mushaf-accent-soft)"
        fillOpacity="0.28"
        stroke="var(--mushaf-accent)"
        strokeWidth="0.9"
      />
      <path
        d="M9 37L15.5 44L9 51L2.5 44Z"
        fill="var(--mushaf-surface)"
        stroke="var(--mushaf-accent)"
        strokeWidth="1.1"
      />
      <path
        d="M9 40.4L12.6 44L9 47.6L5.4 44Z"
        fill="var(--mushaf-accent-soft)"
        fillOpacity="0.35"
      />
      <circle cx="9" cy="44" r="1.5" fill="var(--mushaf-accent)" />
    </svg>
  );
});

/** 3. footer-wing.svg — Ornamental wing flanking bottom page number */
export const FooterWingSvg = memo(function FooterWingSvg({
  className = '',
  mirror = false,
}: OrnamentProps & { mirror?: boolean }) {
  return (
    <svg
      width="72"
      height="14"
      viewBox="0 0 72 14"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={className}
      style={mirror ? { transform: 'scaleX(-1)' } : undefined}
    >
      <circle cx="3" cy="7" r="1.3" fill="var(--mushaf-accent-soft)" fillOpacity="0.85" />
      <line x1="6" y1="7" x2="48" y2="7" stroke="var(--mushaf-border)" strokeWidth="0.9" />
      <path
        d="M51 7L55.5 3.6L60 7L55.5 10.4Z"
        fill="var(--mushaf-accent-soft)"
        fillOpacity="0.28"
        stroke="var(--mushaf-accent)"
        strokeWidth="0.85"
      />
      <path d="M64 7L67 4.6L70 7L67 9.4Z" fill="var(--mushaf-accent)" />
    </svg>
  );
});

/** 4. icon-back.svg */
export const IconBackSvg = memo(function IconBackSvg({ className = 'h-4 w-4' }: OrnamentProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" className={className} aria-hidden="true">
      <circle cx="12" cy="12" r="9.5" stroke="currentColor" strokeWidth="1.4" strokeOpacity="0.75" />
      <path d="M13.5 8L9.5 12L13.5 16" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
      <line x1="10" y1="12" x2="15.5" y2="12" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
    </svg>
  );
});

/** 5. icon-harakat.svg */
export const IconHarakatSvg = memo(function IconHarakatSvg({ className = 'h-4 w-4', style }: OrnamentProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" className={className} style={style} aria-hidden="true">
      <line x1="5" y1="13" x2="19" y2="13" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
      <path d="M8.5 7.5L15 5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      <path d="M9 19L15.5 16.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeOpacity="0.75" />
      <circle cx="12" cy="9.7" r="1.15" fill="currentColor" />
    </svg>
  );
});

/** 6. icon-harf.svg */
export const IconHarfSvg = memo(function IconHarfSvg({ className = 'h-4 w-4', style }: OrnamentProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" className={className} style={style} aria-hidden="true">
      <circle cx="12" cy="6.5" r="1.4" fill="currentColor" />
      <path
        d="M7.5 11.2C8.8 9.9 10.6 9.5 12.6 10.2L16.5 11.4L12.1 13.8C9 15.4 7.8 18 10.3 19.6C12.3 20.8 15.4 20.3 17.5 18.8"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
});

/** 7. icon-word.svg */
export const IconWordSvg = memo(function IconWordSvg({ className = 'h-4 w-4', style }: OrnamentProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" className={className} style={style} aria-hidden="true">
      <path d="M7.5 6H5.5C4.7 6 4 6.7 4 7.5V16.5C4 17.3 4.7 18 5.5 18H7.5" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M16.5 6H18.5C19.3 6 20 6.7 20 7.5V16.5C20 17.3 19.3 18 18.5 18H16.5" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="9" cy="12" r="1.2" fill="currentColor" fillOpacity="0.8" />
      <circle cx="12" cy="12" r="1.2" fill="currentColor" />
      <circle cx="15" cy="12" r="1.2" fill="currentColor" fillOpacity="0.8" />
    </svg>
  );
});

/** 8. icon-lukma.svg */
export const IconLukmaSvg = memo(function IconLukmaSvg({ className = 'h-4 w-4', style }: OrnamentProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" className={className} style={style} aria-hidden="true">
      <path
        d="M7 4.5C7 3.7 7.7 3 8.5 3H15.5C16.3 3 17 3.7 17 4.5V20.5L12 17L7 20.5V4.5Z"
        fill="currentColor"
        fillOpacity="0.16"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinejoin="round"
      />
      <path d="M10 8.5H14" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
});

/** 9. icon-map.svg */
export const IconMapSvg = memo(function IconMapSvg({ className = 'h-4 w-4', style }: OrnamentProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" className={className} style={style} aria-hidden="true">
      <circle cx="12" cy="12" r="9.2" stroke="currentColor" strokeWidth="1.6" />
      <path
        d="M14.8 9.2L13.1 13.1L9.2 14.8L10.9 10.9Z"
        fill="currentColor"
        fillOpacity="0.28"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
      <circle cx="12" cy="12" r="1.1" fill="currentColor" />
    </svg>
  );
});

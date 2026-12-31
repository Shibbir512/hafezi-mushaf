const BENGALI_DIGITS = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'] as const;
const ARABIC_INDIC_DIGITS = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'] as const;

export function toBengaliDigits(value: number | string): string {
  return String(value).replace(/\d/g, (digit) => BENGALI_DIGITS[Number(digit)] ?? digit);
}

export function toArabicIndicDigits(value: number | string): string {
  return String(value).replace(/\d/g, (digit) => ARABIC_INDIC_DIGITS[Number(digit)] ?? digit);
}

/**
 * Formats the page-in-para segment matching Bangladesh/Indo-Pak 15-line Hafezi convention:
 *  - Para 1, pageInPara -1 -> "ফাতিহা"
 *  - Para 1, pageInPara 0  -> "আলিফ-লাম-মীম"
 *  - Otherwise             -> "পৃ. X"
 */
export function formatPageInPara(pageInPara: number, pageInParaLabel?: string): string {
  if (pageInParaLabel) return pageInParaLabel;
  if (pageInPara === -1) return 'ফাতিহা';
  if (pageInPara === 0) return 'আলিফ-লাম-মীম';
  return `পৃ. ${toBengaliDigits(pageInPara)}`;
}

/**
 * Formats a full Para + Page-in-Para address label (e.g., "পারা ১ · ফাতিহা" or "পারা ১ · পৃ. ১").
 */
export function formatParaPage(
  para: number,
  pageInPara: number,
  pageInParaLabel?: string,
): string {
  return `পারা ${toBengaliDigits(para)} · ${formatPageInPara(pageInPara, pageInParaLabel)}`;
}

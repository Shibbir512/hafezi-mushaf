import { toBengaliDigits } from './numerals';

/**
 * Reliable copy-to-clipboard helper with hidden textarea fallback
 * for mobile browsers, HTTP origins, and Android WebView / APK.
 */
export async function copyTextToClipboard(text: string): Promise<boolean> {
  if (!text) return false;

  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fall through to execCommand fallback.
    }
  }

  if (typeof document === 'undefined') return false;

  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.top = '-9999px';
    textarea.style.left = '-9999px';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.focus();
    textarea.select();
    textarea.setSelectionRange(0, text.length);
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

export function formatAyahForCopy(
  arabicText: string,
  surahNameBn: string,
  ayahNumber: number,
): string {
  const cleanName = surahNameBn.trim();
  const surahLabel = cleanName.startsWith('সূরা') ? cleanName : `সূরা ${cleanName}`;
  return `﴿${arabicText.trim()}﴾ [${surahLabel}: ${toBengaliDigits(ayahNumber)}]`;
}

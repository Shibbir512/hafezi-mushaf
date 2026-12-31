import type { MarkMeta, WordMarkType } from '../types/mushaf';

export const MARK_META_LIST: readonly MarkMeta[] = [
  {
    type: 'harakat',
    labelBn: 'হরকত',
    shortDescBn: 'যের, যবর, পেশ বা তানবীন সংশোধন',
    requiredStreak: 2,
    color: '#D97706',
    colorDark: '#F59E0B',
    bgSoft: 'rgba(217, 119, 6, 0.12)',
  },
  {
    type: 'harf',
    labelBn: 'হরফ',
    shortDescBn: 'অক্ষর বা মাখরাজ সংশোধন',
    requiredStreak: 2,
    color: '#0284C7',
    colorDark: '#38BDF8',
    bgSoft: 'rgba(2, 132, 199, 0.12)',
  },
  {
    type: 'word',
    labelBn: 'শব্দ',
    shortDescBn: 'সম্পূর্ণ শব্দ পরিবর্তন বা বিচ্যুতি',
    requiredStreak: 3,
    color: '#7C3AED',
    colorDark: '#A78BFA',
    bgSoft: 'rgba(124, 58, 237, 0.12)',
  },
  {
    type: 'lukma',
    labelBn: 'লুকমা',
    shortDescBn: 'ভুলে যাওয়া বা আটকে যাওয়া স্থান',
    requiredStreak: 3,
    color: '#DC2626',
    colorDark: '#F87171',
    bgSoft: 'rgba(220, 38, 38, 0.12)',
  },
] as const;

export const MARK_META_MAP: Record<WordMarkType, MarkMeta> = {
  harakat: MARK_META_LIST[0],
  harf: MARK_META_LIST[1],
  word: MARK_META_LIST[2],
  lukma: MARK_META_LIST[3],
};

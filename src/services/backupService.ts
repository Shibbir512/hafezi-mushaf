import {
  DEFAULT_TARAWIH_STATE,
  exportAllUserData,
  getRequiredStreak,
  importUserData,
} from '../db/mushafDb';
import {
  MAX_ZOOM_PERCENT,
  MIN_ZOOM_PERCENT,
  type CoHafizSplit,
  type ParaRevisionLog,
  type TarawihScheduleMode,
  type TarawihStateRecord,
  type ThemeMode,
  type WordMarkRecord,
  type WordMarkStatus,
  type WordMarkType,
} from '../types/mushaf';

export const BACKUP_SCHEMA_VERSION = 1;
const LAST_PAGE_STORAGE_KEY = 'mushaf-last-online-page';
const ZOOM_STORAGE_KEY = 'mushaf-zoom-percent';
const THEME_STORAGE_KEY = 'mushaf-theme';

export interface MushafBackupPreferences {
  theme: ThemeMode;
  lastOnlinePage: number;
  zoomPercent: number;
}

export interface MushafBackupPayload {
  app: 'hafezi-mushaf';
  schemaVersion: number;
  exportedAt: string;
  preferences: MushafBackupPreferences;
  wordMarks: WordMarkRecord[];
  paraLogs: ParaRevisionLog[];
  tarawihState: TarawihStateRecord;
}

export interface RestoreResult {
  marksCount: number;
  paraLogsCount: number;
  wordMarks: Record<string, WordMarkRecord>;
  paraLogs: Record<number, ParaRevisionLog>;
  tarawihState: TarawihStateRecord;
  preferences: MushafBackupPreferences;
}

const VALID_MARK_TYPES = new Set<WordMarkType>(['harakat', 'harf', 'word', 'lukma']);
const VALID_MARK_STATUSES = new Set<WordMarkStatus>(['active', 'improving', 'archived']);
const VALID_THEMES = new Set<ThemeMode>(['white', 'ivory', 'dark']);
const VALID_SCHEDULES = new Set<TarawihScheduleMode>(['27-night', 'custom']);
const VALID_SPLITS = new Set<CoHafizSplit>([
  'full',
  'first-10',
  'last-10',
  '4-4-odd',
  '4-4-even',
]);

function readSafeTheme(fallback: ThemeMode = 'white'): ThemeMode {
  try {
    const raw = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (raw && VALID_THEMES.has(raw as ThemeMode)) return raw as ThemeMode;
  } catch {
    // Ignore storage errors.
  }
  return fallback;
}

function readSafeZoom(): number {
  try {
    const raw = window.localStorage.getItem(ZOOM_STORAGE_KEY);
    const num = raw ? Number.parseInt(raw, 10) : NaN;
    if (Number.isFinite(num) && num >= MIN_ZOOM_PERCENT && num <= MAX_ZOOM_PERCENT) {
      return num;
    }
  } catch {
    // Ignore storage errors.
  }
  return MIN_ZOOM_PERCENT;
}

function readSafePage(): number {
  try {
    const raw = window.localStorage.getItem(LAST_PAGE_STORAGE_KEY);
    const num = raw ? Number.parseInt(raw, 10) : NaN;
    if (Number.isFinite(num) && num >= 1 && num <= 610) return num;
  } catch {
    // Ignore storage errors.
  }
  return 1;
}

export async function createBackupPayload(
  overrides?: Partial<MushafBackupPreferences>,
): Promise<MushafBackupPayload> {
  const dbData = await exportAllUserData();
  return {
    app: 'hafezi-mushaf',
    schemaVersion: BACKUP_SCHEMA_VERSION,
    exportedAt: new Date().toISOString(),
    preferences: {
      theme: overrides?.theme ?? readSafeTheme(),
      lastOnlinePage: overrides?.lastOnlinePage ?? readSafePage(),
      zoomPercent: overrides?.zoomPercent ?? readSafeZoom(),
    },
    wordMarks: dbData.wordMarks,
    paraLogs: dbData.paraLogs,
    tarawihState: dbData.tarawihState,
  };
}

export async function downloadBackupJson(
  overrides?: Partial<MushafBackupPreferences>,
): Promise<{ filename: string; marksCount: number }> {
  const payload = await createBackupPayload(overrides);
  const dateStamp = new Date().toISOString().slice(0, 10);
  const filename = `hafezi-mushaf-backup-${dateStamp}.json`;

  const jsonString = JSON.stringify(payload, null, 2);
  const blob = new Blob([jsonString], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);

  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);

  return { filename, marksCount: payload.wordMarks.length };
}

function sanitizeWordMark(raw: unknown): WordMarkRecord | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  if (typeof r.wordId !== 'string' || !r.wordId.trim()) return null;
  if (typeof r.markType !== 'string' || !VALID_MARK_TYPES.has(r.markType as WordMarkType)) {
    return null;
  }

  const markType = r.markType as WordMarkType;
  const status: WordMarkStatus =
    typeof r.status === 'string' && VALID_MARK_STATUSES.has(r.status as WordMarkStatus)
      ? (r.status as WordMarkStatus)
      : 'active';
  const para = Math.max(1, Math.min(30, Math.floor(Number(r.para) || 1)));
  const pageInPara = Math.floor(Number(r.pageInPara) || 1);
  const onlinePage =
    r.onlinePage !== undefined && Number.isFinite(Number(r.onlinePage))
      ? Math.max(1, Math.min(610, Math.floor(Number(r.onlinePage))))
      : undefined;

  return {
    wordId: r.wordId,
    pageId: typeof r.pageId === 'string' && r.pageId ? r.pageId : `p${onlinePage ?? 1}`,
    para,
    pageInPara,
    pageInParaLabel: typeof r.pageInParaLabel === 'string' ? r.pageInParaLabel : undefined,
    onlinePage,
    markType,
    status,
    correctStreak: Math.max(0, Math.floor(Number(r.correctStreak) || 0)),
    requiredStreak: Math.max(1, Math.floor(Number(r.requiredStreak) || getRequiredStreak(markType))),
    recurringCount: Math.max(0, Math.floor(Number(r.recurringCount) || 0)),
    updatedAt: Number.isFinite(Number(r.updatedAt)) ? Number(r.updatedAt) : Date.now(),
  };
}

function sanitizeParaLog(raw: unknown): ParaRevisionLog | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  const para = Math.floor(Number(r.para));
  if (!Number.isFinite(para) || para < 1 || para > 30) return null;
  return {
    para,
    lastRevisedAt:
      r.lastRevisedAt === null || r.lastRevisedAt === undefined
        ? null
        : Number.isFinite(Number(r.lastRevisedAt))
          ? Number(r.lastRevisedAt)
          : null,
    revisionCount: Math.max(0, Math.floor(Number(r.revisionCount) || 0)),
  };
}

function sanitizeTarawih(raw: unknown): TarawihStateRecord {
  if (!raw || typeof raw !== 'object') return { ...DEFAULT_TARAWIH_STATE };
  const r = raw as Record<string, unknown>;
  return {
    id: 'default',
    scheduleMode:
      typeof r.scheduleMode === 'string' &&
      VALID_SCHEDULES.has(r.scheduleMode as TarawihScheduleMode)
        ? (r.scheduleMode as TarawihScheduleMode)
        : DEFAULT_TARAWIH_STATE.scheduleMode,
    customNights: Math.max(1, Math.min(60, Math.floor(Number(r.customNights) || 20))),
    currentNight: Math.max(1, Math.min(60, Math.floor(Number(r.currentNight) || 1))),
    coHafizSplit:
      typeof r.coHafizSplit === 'string' && VALID_SPLITS.has(r.coHafizSplit as CoHafizSplit)
        ? (r.coHafizSplit as CoHafizSplit)
        : DEFAULT_TARAWIH_STATE.coHafizSplit,
    checkedMutashabihatIds: Array.isArray(r.checkedMutashabihatIds)
      ? r.checkedMutashabihatIds.filter((x): x is string => typeof x === 'string')
      : [],
    pinnedMutashabihatIds: Array.isArray(r.pinnedMutashabihatIds)
      ? r.pinnedMutashabihatIds.filter((x): x is string => typeof x === 'string')
      : [...DEFAULT_TARAWIH_STATE.pinnedMutashabihatIds],
  };
}

export function parseAndValidateBackup(rawText: string): MushafBackupPayload {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    throw new Error('অবৈধ JSON ফাইল — সঠিক ব্যাকআপ ফাইল নির্বাচন করুন।');
  }

  if (!parsed || typeof parsed !== 'object') {
    throw new Error('ব্যাকআপ ফাইলের ফরম্যাট সঠিক নয়।');
  }

  const root = parsed as Record<string, unknown>;
  if (root.app !== undefined && root.app !== 'hafezi-mushaf') {
    throw new Error('এটি হাফেজী মুসহাফের বৈধ ব্যাকআপ ফাইল নয়।');
  }

  if (!Array.isArray(root.wordMarks) && !Array.isArray(root.paraLogs)) {
    throw new Error('ব্যাকআপ ফাইলে কোনো সংরক্ষিত তথ্য পাওয়া যায়নি।');
  }

  const wordMarks = Array.isArray(root.wordMarks)
    ? root.wordMarks.map(sanitizeWordMark).filter((x): x is WordMarkRecord => x !== null)
    : [];
  const paraLogs = Array.isArray(root.paraLogs)
    ? root.paraLogs.map(sanitizeParaLog).filter((x): x is ParaRevisionLog => x !== null)
    : [];
  const tarawihState = sanitizeTarawih(root.tarawihState);

  const prefsRaw =
    root.preferences && typeof root.preferences === 'object'
      ? (root.preferences as Record<string, unknown>)
      : {};

  const theme: ThemeMode =
    typeof prefsRaw.theme === 'string' && VALID_THEMES.has(prefsRaw.theme as ThemeMode)
      ? (prefsRaw.theme as ThemeMode)
      : readSafeTheme();
  const lastOnlinePage = Number.isFinite(Number(prefsRaw.lastOnlinePage))
    ? Math.max(1, Math.min(610, Math.floor(Number(prefsRaw.lastOnlinePage))))
    : readSafePage();
  const zoomPercent = Number.isFinite(Number(prefsRaw.zoomPercent))
    ? Math.max(MIN_ZOOM_PERCENT, Math.min(MAX_ZOOM_PERCENT, Math.round(Number(prefsRaw.zoomPercent))))
    : readSafeZoom();

  return {
    app: 'hafezi-mushaf',
    schemaVersion: Number(root.schemaVersion) || BACKUP_SCHEMA_VERSION,
    exportedAt: typeof root.exportedAt === 'string' ? root.exportedAt : new Date().toISOString(),
    preferences: { theme, lastOnlinePage, zoomPercent },
    wordMarks,
    paraLogs,
    tarawihState,
  };
}

export async function restoreBackupFromFile(file: File): Promise<RestoreResult> {
  const text = await file.text();
  const validated = parseAndValidateBackup(text);

  const restored = await importUserData({
    wordMarks: validated.wordMarks,
    paraLogs: validated.paraLogs,
    tarawihState: validated.tarawihState,
  });

  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, validated.preferences.theme);
    window.localStorage.setItem(
      LAST_PAGE_STORAGE_KEY,
      String(validated.preferences.lastOnlinePage),
    );
    window.localStorage.setItem(
      ZOOM_STORAGE_KEY,
      String(validated.preferences.zoomPercent),
    );
  } catch {
    // Ignore storage errors.
  }

  return {
    marksCount: validated.wordMarks.length,
    paraLogsCount: validated.paraLogs.length,
    wordMarks: restored.wordMarks,
    paraLogs: restored.paraLogs,
    tarawihState: restored.tarawihState,
    preferences: validated.preferences,
  };
}

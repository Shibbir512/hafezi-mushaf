import type {
  ParaRevisionLog,
  TarawihStateRecord,
  WordMarkRecord,
  WordMarkType,
} from '../types/mushaf';

const DB_NAME = 'mushaf-companion-db';
const DB_VERSION = 3;

const STORE_WORD_MARKS = 'word_marks';
const STORE_PARA_LOGS = 'para_revision_logs';
const STORE_TARAWIH = 'tarawih_state';
const STORE_STUDY_CACHE = 'study_cache';

export interface StudyCacheRecord<T = unknown> {
  cacheKey: string;
  data: T;
  fetchedAt: number;
}

const SEEDED_MARKS_KEY = 'mushaf-companion-seeded-v1';
const SEEDED_PARA_LOGS_KEY = 'mushaf-companion-para-logs-seeded-v1';

const DAY_MS = 24 * 60 * 60 * 1000;

export function getRequiredStreak(markType: WordMarkType): number {
  return markType === 'harakat' || markType === 'harf' ? 2 : 3;
}

export const INITIAL_DEMO_MARKS: readonly WordMarkRecord[] = [
  {
    wordId: '52:2:2',
    pageId: 'p523',
    onlinePage: 523,
    para: 27,
    pageInPara: 2,
    markType: 'harakat',
    status: 'active',
    correctStreak: 0,
    requiredStreak: 2,
    recurringCount: 0,
    updatedAt: 1735600000000,
  },
  {
    wordId: '52:9:2',
    pageId: 'p523',
    onlinePage: 523,
    para: 27,
    pageInPara: 2,
    markType: 'lukma',
    status: 'active',
    correctStreak: 0,
    requiredStreak: 3,
    recurringCount: 0,
    updatedAt: 1735600001000,
  },
];

export const DEFAULT_TARAWIH_STATE: TarawihStateRecord = {
  id: 'default',
  scheduleMode: '27-night',
  customNights: 20,
  currentNight: 1,
  coHafizSplit: 'full',
  checkedMutashabihatIds: [],
  pinnedMutashabihatIds: ['group-jannat-naeem'],
};

/**
 * Generates realistic demo revision logs across all 30 paras
 * so the 30-Para Heatmap showcases strong, moderate, stale, and high-risk paras immediately.
 */
function buildDemoParaLogs(now: number): ParaRevisionLog[] {
  const daysAgoMap: Record<number, { days: number | null; count: number }> = {
    1: { days: 2, count: 6 },
    2: { days: 3, count: 5 },
    3: { days: 5, count: 4 },
    4: { days: 8, count: 3 },
    5: { days: 12, count: 3 },
    6: { days: 6, count: 4 },
    7: { days: 24, count: 2 },
    8: { days: 15, count: 2 },
    9: { days: 28, count: 1 },
    10: { days: 4, count: 5 },
    11: { days: 31, count: 1 },
    12: { days: 7, count: 4 },
    13: { days: 10, count: 3 },
    14: { days: 26, count: 2 },
    15: { days: 3, count: 6 },
    16: { days: 18, count: 2 },
    17: { days: null, count: 0 },
    18: { days: 9, count: 3 },
    19: { days: 35, count: 1 },
    20: { days: 6, count: 4 },
    21: { days: 11, count: 3 },
    22: { days: 23, count: 2 },
    23: { days: 5, count: 5 },
    24: { days: 14, count: 2 },
    25: { days: 4, count: 4 },
    26: { days: 1, count: 7 },
    27: { days: 2, count: 6 },
    28: { days: 3, count: 8 },
    29: { days: 1, count: 9 },
    30: { days: 0, count: 12 },
  };

  return Array.from({ length: 30 }, (_, index) => {
    const para = index + 1;
    const preset = daysAgoMap[para] ?? { days: 10, count: 2 };
    return {
      para,
      lastRevisedAt: preset.days === null ? null : now - preset.days * DAY_MS,
      revisionCount: preset.count,
    };
  });
}

let dbPromise: Promise<IDBDatabase> | null = null;

function openDb(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;

  dbPromise = new Promise<IDBDatabase>((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB is not available in this browser'));
      return;
    }

    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_WORD_MARKS)) {
        const markStore = db.createObjectStore(STORE_WORD_MARKS, { keyPath: 'wordId' });
        markStore.createIndex('by_page', 'pageId', { unique: false });
        markStore.createIndex('by_status', 'status', { unique: false });
      }
      if (!db.objectStoreNames.contains(STORE_PARA_LOGS)) {
        db.createObjectStore(STORE_PARA_LOGS, { keyPath: 'para' });
      }
      if (!db.objectStoreNames.contains(STORE_TARAWIH)) {
        db.createObjectStore(STORE_TARAWIH, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORE_STUDY_CACHE)) {
        db.createObjectStore(STORE_STUDY_CACHE, { keyPath: 'cacheKey' });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => {
      dbPromise = null;
      reject(request.error ?? new Error('Failed to open IndexedDB'));
    };
  });

  return dbPromise;
}

function requestToPromise<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('IndexedDB request failed'));
  });
}

function waitForTransaction(tx: IDBTransaction): Promise<void> {
  return new Promise<void>((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('IndexedDB transaction failed'));
    tx.onabort = () => reject(tx.error ?? new Error('IndexedDB transaction aborted'));
  });
}

export async function loadAndSeedWordMarks(): Promise<Record<string, WordMarkRecord>> {
  const db = await openDb();
  const readTx = db.transaction(STORE_WORD_MARKS, 'readonly');
  const existing = await requestToPromise<WordMarkRecord[]>(
    readTx.objectStore(STORE_WORD_MARKS).getAll(),
  );

  let records = existing;
  if (records.length === 0) {
    let alreadySeeded = false;
    try {
      alreadySeeded = window.localStorage.getItem(SEEDED_MARKS_KEY) === 'true';
    } catch {
      alreadySeeded = false;
    }

    if (!alreadySeeded) {
      const writeTx = db.transaction(STORE_WORD_MARKS, 'readwrite');
      const store = writeTx.objectStore(STORE_WORD_MARKS);
      for (const mark of INITIAL_DEMO_MARKS) {
        store.put(mark);
      }
      await waitForTransaction(writeTx);
      records = [...INITIAL_DEMO_MARKS];
      try {
        window.localStorage.setItem(SEEDED_MARKS_KEY, 'true');
      } catch {
        // Ignore storage errors.
      }
    }
  }

  const map: Record<string, WordMarkRecord> = {};
  for (const record of records) {
    map[record.wordId] = record;
  }
  return map;
}

export async function putWordMark(record: WordMarkRecord): Promise<void> {
  const db = await openDb();
  const tx = db.transaction(STORE_WORD_MARKS, 'readwrite');
  tx.objectStore(STORE_WORD_MARKS).put(record);
  await waitForTransaction(tx);
}

export async function deleteWordMark(wordId: string): Promise<void> {
  const db = await openDb();
  const tx = db.transaction(STORE_WORD_MARKS, 'readwrite');
  tx.objectStore(STORE_WORD_MARKS).delete(wordId);
  await waitForTransaction(tx);
}

export async function resetWordMarksToDemo(): Promise<Record<string, WordMarkRecord>> {
  const db = await openDb();
  const tx = db.transaction(STORE_WORD_MARKS, 'readwrite');
  const store = tx.objectStore(STORE_WORD_MARKS);
  store.clear();
  for (const mark of INITIAL_DEMO_MARKS) {
    store.put(mark);
  }
  await waitForTransaction(tx);

  try {
    window.localStorage.setItem(SEEDED_MARKS_KEY, 'true');
  } catch {
    // Ignore storage errors.
  }

  const map: Record<string, WordMarkRecord> = {};
  for (const record of INITIAL_DEMO_MARKS) {
    map[record.wordId] = { ...record };
  }
  return map;
}

/**
 * Loads all 30 para revision logs, seeding realistic demo history ONLY if the store is empty.
 */
export async function loadAndSeedParaLogs(): Promise<Record<number, ParaRevisionLog>> {
  const db = await openDb();
  const readTx = db.transaction(STORE_PARA_LOGS, 'readonly');
  const existing = await requestToPromise<ParaRevisionLog[]>(
    readTx.objectStore(STORE_PARA_LOGS).getAll(),
  );

  let records = existing;
  if (records.length === 0) {
    let alreadySeeded = false;
    try {
      alreadySeeded = window.localStorage.getItem(SEEDED_PARA_LOGS_KEY) === 'true';
    } catch {
      alreadySeeded = false;
    }

    if (!alreadySeeded) {
      const demoLogs = buildDemoParaLogs(Date.now());
      const writeTx = db.transaction(STORE_PARA_LOGS, 'readwrite');
      const store = writeTx.objectStore(STORE_PARA_LOGS);
      for (const log of demoLogs) {
        store.put(log);
      }
      await waitForTransaction(writeTx);
      records = demoLogs;
      try {
        window.localStorage.setItem(SEEDED_PARA_LOGS_KEY, 'true');
      } catch {
        // Ignore storage errors.
      }
    }
  }

  const map: Record<number, ParaRevisionLog> = {};
  for (let p = 1; p <= 30; p += 1) {
    map[p] = { para: p, lastRevisedAt: null, revisionCount: 0 };
  }
  for (const record of records) {
    map[record.para] = record;
  }
  return map;
}

export async function putParaLog(log: ParaRevisionLog): Promise<void> {
  const db = await openDb();
  const tx = db.transaction(STORE_PARA_LOGS, 'readwrite');
  tx.objectStore(STORE_PARA_LOGS).put(log);
  await waitForTransaction(tx);
}

/**
 * Loads single tarawih config record (key: 'default').
 */
export async function loadTarawihState(): Promise<TarawihStateRecord> {
  const db = await openDb();
  const tx = db.transaction(STORE_TARAWIH, 'readonly');
  const existing = await requestToPromise<TarawihStateRecord | undefined>(
    tx.objectStore(STORE_TARAWIH).get('default'),
  );
  if (existing) {
    return existing;
  }
  const writeTx = db.transaction(STORE_TARAWIH, 'readwrite');
  writeTx.objectStore(STORE_TARAWIH).put(DEFAULT_TARAWIH_STATE);
  await waitForTransaction(writeTx);
  return { ...DEFAULT_TARAWIH_STATE };
}

export async function putTarawihState(state: TarawihStateRecord): Promise<void> {
  const db = await openDb();
  const tx = db.transaction(STORE_TARAWIH, 'readwrite');
  tx.objectStore(STORE_TARAWIH).put({ ...state, id: 'default' });
  await waitForTransaction(tx);
}

export async function getStudyCache<T>(
  cacheKey: string,
): Promise<StudyCacheRecord<T> | null> {
  const db = await openDb();
  const tx = db.transaction(STORE_STUDY_CACHE, 'readonly');
  const existing = await requestToPromise<StudyCacheRecord<T> | undefined>(
    tx.objectStore(STORE_STUDY_CACHE).get(cacheKey),
  );
  return existing ?? null;
}

export async function putStudyCache<T>(cacheKey: string, data: T): Promise<void> {
  const db = await openDb();
  const tx = db.transaction(STORE_STUDY_CACHE, 'readwrite');
  const record: StudyCacheRecord<T> = {
    cacheKey,
    data,
    fetchedAt: Date.now(),
  };
  tx.objectStore(STORE_STUDY_CACHE).put(record);
  await waitForTransaction(tx);
}

export interface ExportedDbData {
  wordMarks: WordMarkRecord[];
  paraLogs: ParaRevisionLog[];
  tarawihState: TarawihStateRecord;
}

export async function exportAllUserData(): Promise<ExportedDbData> {
  const db = await openDb();
  const tx = db.transaction(
    [STORE_WORD_MARKS, STORE_PARA_LOGS, STORE_TARAWIH],
    'readonly',
  );
  const [wordMarks, paraLogs, tarawih] = await Promise.all([
    requestToPromise<WordMarkRecord[]>(tx.objectStore(STORE_WORD_MARKS).getAll()),
    requestToPromise<ParaRevisionLog[]>(tx.objectStore(STORE_PARA_LOGS).getAll()),
    requestToPromise<TarawihStateRecord | undefined>(
      tx.objectStore(STORE_TARAWIH).get('default'),
    ),
  ]);

  return {
    wordMarks,
    paraLogs,
    tarawihState: tarawih ?? { ...DEFAULT_TARAWIH_STATE },
  };
}

/**
 * Safely merges restored backup records inside one atomic IndexedDB transaction.
 */
export async function importUserData(data: ExportedDbData): Promise<{
  wordMarks: Record<string, WordMarkRecord>;
  paraLogs: Record<number, ParaRevisionLog>;
  tarawihState: TarawihStateRecord;
}> {
  const db = await openDb();
  const tx = db.transaction(
    [STORE_WORD_MARKS, STORE_PARA_LOGS, STORE_TARAWIH],
    'readwrite',
  );
  const markStore = tx.objectStore(STORE_WORD_MARKS);
  const logStore = tx.objectStore(STORE_PARA_LOGS);
  const tarawihStore = tx.objectStore(STORE_TARAWIH);

  for (const mark of data.wordMarks) {
    markStore.put(mark);
  }
  for (const log of data.paraLogs) {
    logStore.put(log);
  }
  tarawihStore.put({ ...data.tarawihState, id: 'default' });
  await waitForTransaction(tx);

  try {
    window.localStorage.setItem(SEEDED_MARKS_KEY, 'true');
    window.localStorage.setItem(SEEDED_PARA_LOGS_KEY, 'true');
  } catch {
    // Ignore storage errors.
  }

  const readTx = db.transaction(
    [STORE_WORD_MARKS, STORE_PARA_LOGS, STORE_TARAWIH],
    'readonly',
  );
  const [allMarks, allLogs, savedTarawih] = await Promise.all([
    requestToPromise<WordMarkRecord[]>(readTx.objectStore(STORE_WORD_MARKS).getAll()),
    requestToPromise<ParaRevisionLog[]>(readTx.objectStore(STORE_PARA_LOGS).getAll()),
    requestToPromise<TarawihStateRecord | undefined>(
      readTx.objectStore(STORE_TARAWIH).get('default'),
    ),
  ]);

  const marksMap: Record<string, WordMarkRecord> = {};
  for (const m of allMarks) marksMap[m.wordId] = m;

  const logsMap: Record<number, ParaRevisionLog> = {};
  for (let p = 1; p <= 30; p += 1) {
    logsMap[p] = { para: p, lastRevisedAt: null, revisionCount: 0 };
  }
  for (const l of allLogs) logsMap[l.para] = l;

  return {
    wordMarks: marksMap,
    paraLogs: logsMap,
    tarawihState: savedTarawih ?? { ...DEFAULT_TARAWIH_STATE },
  };
}

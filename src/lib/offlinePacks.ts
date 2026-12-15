import {
  buildDailyQuestForChild,
  CURRICULUM_CATALOG,
} from '../data/curriculumCatalog';
import {
  LESSON_IMAGE_ASSETS,
  resolveLessonMedia,
  VideoLessonScene,
} from '../data/lessonMedia';
import {
  ChildProfile,
  CoachingSession,
  CurriculumAssessmentQuestion,
  CurriculumLessonContent,
  CurriculumUnit,
  LevelBand,
  MasteryCheckResult,
} from '../types';

export interface OfflineLessonPack {
  packId: string;
  unitId: string;
  subject: string;
  topic: string;
  levelBand: LevelBand;
  levelLabel: string;
  lessonContent: CurriculumLessonContent;
  questions: CurriculumAssessmentQuestion[];
  mediaImageUrl: string;
  mediaCaption: string;
  videoTitle?: string;
  videoScenes?: VideoLessonScene[];
  cachedAudioCount?: number;
  savedAtIso: string;
}

export interface QueuedOfflineAttempt {
  id: string;
  childId: string;
  unitId: string;
  questionId: string;
  submittedAnswer: string;
  correct: boolean;
  receiptToken?: string;
  recordedAtIso: string;
}

const OFFLINE_PACKS_KEY = 'brightdesk_offline_packs_v1';
const OFFLINE_QUEUE_KEY = 'brightdesk_offline_attempts_v1';
const OFFLINE_CACHE_NAME = 'brightdesk-offline-media-v1';
const IDB_NAME = 'brightdesk_offline_v1';
const IDB_STORE_PACKS = 'packs';
const IDB_STORE_AUDIO = 'scene_audio';
export const MAX_OFFLINE_PACKS = 6;

const memoryFallbackStore = new Map<string, string>();

function safeReadJson<T>(key: string, fallback: T): T {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      const mem = memoryFallbackStore.get(key);
      return mem ? (JSON.parse(mem) as T) : fallback;
    }
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function safeWriteJson(key: string, value: unknown): void {
  try {
    const serialized = JSON.stringify(value);
    if (typeof window === 'undefined' || !window.localStorage) {
      memoryFallbackStore.set(key, serialized);
      return;
    }
    window.localStorage.setItem(key, serialized);
  } catch {
    // Ignore storage quota errors gracefully
  }
}

function openOfflineIdb(): Promise<IDBDatabase | null> {
  if (typeof window === 'undefined' || !('indexedDB' in window)) {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    try {
      const req = window.indexedDB.open(IDB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(IDB_STORE_PACKS)) {
          db.createObjectStore(IDB_STORE_PACKS, { keyPath: 'unitId' });
        }
        if (!db.objectStoreNames.contains(IDB_STORE_AUDIO)) {
          db.createObjectStore(IDB_STORE_AUDIO, { keyPath: 'cacheKey' });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function persistPackToIndexedDb(pack: OfflineLessonPack): Promise<void> {
  const db = await openOfflineIdb();
  if (!db) return;
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE_PACKS, 'readwrite');
      tx.objectStore(IDB_STORE_PACKS).put(pack);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

async function removePackFromIndexedDb(unitId: string): Promise<void> {
  const db = await openOfflineIdb();
  if (!db) return;
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE_PACKS, 'readwrite');
      tx.objectStore(IDB_STORE_PACKS).delete(unitId);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

export async function saveCachedSceneAudio(
  cacheKey: string,
  audioBase64: string
): Promise<void> {
  const db = await openOfflineIdb();
  if (!db || !audioBase64) return;
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE_AUDIO, 'readwrite');
      tx.objectStore(IDB_STORE_AUDIO).put({
        cacheKey,
        audioBase64,
        savedAtIso: new Date().toISOString(),
      });
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

export async function loadCachedSceneAudio(cacheKey: string): Promise<string | null> {
  const db = await openOfflineIdb();
  if (!db) return null;
  return new Promise<string | null>((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE_AUDIO, 'readonly');
      const req = tx.objectStore(IDB_STORE_AUDIO).get(cacheKey);
      req.onsuccess = () => {
        const res = req.result as { audioBase64?: string } | undefined;
        resolve(typeof res?.audioBase64 === 'string' ? res.audioBase64 : null);
      };
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function cacheMediaAssetsInCacheStorage(urls: string[]): Promise<number> {
  if (typeof window === 'undefined' || !('caches' in window)) return 0;
  const uniqueUrls = Array.from(new Set(urls.filter(Boolean)));
  if (uniqueUrls.length === 0) return 0;
  try {
    const cache = await window.caches.open(OFFLINE_CACHE_NAME);
    let stored = 0;
    for (const url of uniqueUrls) {
      try {
        await cache.add(url);
        stored += 1;
      } catch {
        // Ignore individual offline fetch skips
      }
    }
    return stored;
  } catch {
    return 0;
  }
}

export function loadOfflinePacks(): OfflineLessonPack[] {
  const list = safeReadJson<OfflineLessonPack[]>(OFFLINE_PACKS_KEY, []);
  return Array.isArray(list) ? list : [];
}

export async function loadOfflinePacksAsync(): Promise<OfflineLessonPack[]> {
  const db = await openOfflineIdb();
  if (!db) return loadOfflinePacks();
  return new Promise<OfflineLessonPack[]>((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE_PACKS, 'readonly');
      const req = tx.objectStore(IDB_STORE_PACKS).getAll();
      req.onsuccess = () => {
        const items = Array.isArray(req.result) ? (req.result as OfflineLessonPack[]) : [];
        if (items.length > 0) {
          resolve(items);
        } else {
          resolve(loadOfflinePacks());
        }
      };
      req.onerror = () => resolve(loadOfflinePacks());
    } catch {
      resolve(loadOfflinePacks());
    }
  });
}

export function isUnitSavedOffline(unitId: string): boolean {
  return loadOfflinePacks().some((pack) => pack.unitId === unitId);
}

export function saveOfflinePackBundle(unit: CurriculumUnit): OfflineLessonPack[] {
  const media = resolveLessonMedia(unit.subject, unit.topic, unit.coachingLanguage);
  const existing = loadOfflinePacks().filter((p) => p.unitId !== unit.id);

  const newPack: OfflineLessonPack = {
    packId: `pack_${unit.id}`,
    unitId: unit.id,
    subject: unit.subject,
    topic: unit.topic,
    levelBand: unit.levelBand,
    levelLabel: unit.levelLabel,
    lessonContent: unit.lessonContent,
    questions: unit.assessmentQuestions.slice(0, 5),
    mediaImageUrl: media.imageUrl || LESSON_IMAGE_ASSETS.phonicsWords,
    mediaCaption: media.headline || unit.topic,
    videoTitle: media.videoTitle,
    videoScenes: media.videoScenes,
    savedAtIso: new Date().toISOString(),
  };

  const next = [newPack, ...existing].slice(0, MAX_OFFLINE_PACKS);
  safeWriteJson(OFFLINE_PACKS_KEY, next);
  void persistPackToIndexedDb(newPack);

  const sceneUrls = (media.videoScenes ?? []).map((s) => s.imageUrl);
  void cacheMediaAssetsInCacheStorage([newPack.mediaImageUrl, ...sceneUrls]);

  return next;
}

export function saveThreePackBundleForUnitIds(unitIds: string[]): OfflineLessonPack[] {
  let packs = loadOfflinePacks();
  for (const id of unitIds.slice(0, 3)) {
    const unit = CURRICULUM_CATALOG.find((u) => u.id === id);
    if (unit) {
      packs = saveOfflinePackBundle(unit);
    }
  }
  return packs;
}

export async function downloadThreeLessonsOffline(
  child: Pick<ChildProfile, 'id' | 'primaryLevel' | 'gradeLevel' | 'age' | 'assignedTopics'>,
  sessions: CoachingSession[]
): Promise<{ packs: OfflineLessonPack[]; savedUnits: CurriculumUnit[]; cachedAssetCount: number }> {
  const quest = buildDailyQuestForChild(child, sessions);
  const targetIds = quest.slice(0, 3).map((q) => q.unit.id);
  const savedUnits: CurriculumUnit[] = [];
  const assetUrls: string[] = [];

  for (const unitId of targetIds) {
    const unit = CURRICULUM_CATALOG.find((u) => u.id === unitId);
    if (!unit) continue;
    savedUnits.push(unit);
    saveOfflinePackBundle(unit);
    const media = resolveLessonMedia(unit.subject, unit.topic, unit.coachingLanguage);
    if (media.imageUrl) assetUrls.push(media.imageUrl);
    for (const sc of media.videoScenes ?? []) {
      if (sc.imageUrl) assetUrls.push(sc.imageUrl);
    }
  }

  const cachedAssetCount = await cacheMediaAssetsInCacheStorage(assetUrls);
  return {
    packs: loadOfflinePacks(),
    savedUnits,
    cachedAssetCount,
  };
}

export function removeOfflinePack(unitId: string): OfflineLessonPack[] {
  const next = loadOfflinePacks().filter((p) => p.unitId !== unitId);
  safeWriteJson(OFFLINE_PACKS_KEY, next);
  void removePackFromIndexedDb(unitId);
  return next;
}

export function loadQueuedOfflineAttempts(): QueuedOfflineAttempt[] {
  const list = safeReadJson<QueuedOfflineAttempt[]>(OFFLINE_QUEUE_KEY, []);
  return Array.isArray(list) ? list : [];
}

export function queueOfflineAttempt(params: {
  childId: string;
  unitId: string;
  question: CurriculumAssessmentQuestion;
  submittedAnswer: string;
}): { attempt: QueuedOfflineAttempt; localFeedback: string } {
  const cleanSubmitted = params.submittedAnswer.trim().toLowerCase();
  const cleanExpected = params.question.expectedAnswer.trim().toLowerCase();
  const correct = cleanSubmitted === cleanExpected;

  const attempt: QueuedOfflineAttempt = {
    id: `off_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    childId: params.childId,
    unitId: params.unitId,
    questionId: params.question.id,
    submittedAnswer: params.submittedAnswer,
    correct,
    recordedAtIso: new Date().toISOString(),
  };

  const current = loadQueuedOfflineAttempts();
  safeWriteJson(OFFLINE_QUEUE_KEY, [...current.slice(-29), attempt]);

  return {
    attempt,
    localFeedback: correct
      ? `Spot on (saved offline)! ${params.question.explanation}`
      : `Saved offline! Hint: ${params.question.explanation}`,
  };
}

export async function flushOfflineAttempts(
  idToken: string,
  onSynced?: (count: number, syncedReceipts: Array<{ childId: string; masteryCheck: MasteryCheckResult }>) => void
): Promise<number> {
  const queued = loadQueuedOfflineAttempts();
  if (queued.length === 0 || (typeof navigator !== 'undefined' && !navigator.onLine)) {
    return 0;
  }

  const remaining: QueuedOfflineAttempt[] = [];
  const receipts: Array<{ childId: string; masteryCheck: MasteryCheckResult }> = [];
  let syncedCount = 0;

  for (const item of queued) {
    try {
      const resp = await fetch('/api/tutor/assess', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({
          childId: item.childId,
          unitId: item.unitId,
          questionId: item.questionId,
          submittedAnswer: item.submittedAnswer,
        }),
      });
      if (!resp.ok) {
        if (resp.status >= 400 && resp.status < 500) {
          continue;
        }
        remaining.push(item);
        continue;
      }
      const data = (await resp.json()) as { masteryCheck?: MasteryCheckResult };
      if (data.masteryCheck) {
        receipts.push({ childId: item.childId, masteryCheck: data.masteryCheck });
      }
      syncedCount += 1;
    } catch {
      remaining.push(item);
    }
  }

  safeWriteJson(OFFLINE_QUEUE_KEY, remaining);
  if (syncedCount > 0 && onSynced) {
    onSynced(syncedCount, receipts);
  }
  return syncedCount;
}
